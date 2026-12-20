// Offscreen OpenGL 4.1 Core for Apple platforms. Build with make.sh.
#define GL_SILENCE_DEPRECATION
#include <OpenGL/OpenGL.h>
#include <OpenGL/gl3.h>
#include <algorithm>
#include <cstdint>
#include <cstdio>
#include <cstring>
#include <memory>
#include <string>
#include <vector>

// Only the ABI subset used here. No development headers needed.
using Env=struct napi_env__*;
using Val=struct napi_value__*;
using Info=struct napi_callback_info__*;
using Callback=Val(*)(Env,Info);
using Finalizer=void(*)(Env,void*,void*);
using U=unsigned int;
using B=unsigned char;
using Handle=void*;
extern "C" {
int napi_create_function(Env,const char*,size_t,Callback,void*,Val*);
int napi_create_object(Env,Val*);
int napi_set_named_property(Env,Val,const char*,Val);
int napi_get_cb_info(Env,Info,size_t*,Val*,Val*,void**);
int napi_wrap(Env,Val,void*,Finalizer,void*,void**);
int napi_unwrap(Env,Val,void**);
int napi_get_value_double(Env,Val,double*);
int napi_get_value_bool(Env,Val,bool*);
int napi_get_value_string_utf8(Env,Val,char*,size_t,size_t*);
int napi_get_typedarray_info(Env,Val,int*,size_t*,void**,Val*,size_t*);
int napi_create_int32(Env,int32_t,Val*);
int napi_create_string_utf8(Env,const char*,size_t,Val*);
int napi_get_boolean(Env,bool,Val*);
int napi_get_null(Env,Val*);
int napi_strict_equals(Env,Val,Val,bool*);
int napi_create_buffer(Env,size_t,void**,Val*);
int napi_throw_error(Env,const char*,const char*);


}
struct Context {
 int width,height;
 CGLContextObj ctx=nullptr;
 GLuint target=0;
 CGLError error=kCGLNoError;
 bool init(){
    CGLPixelFormatAttribute attrs[]={kCGLPFAOpenGLProfile,CGLPixelFormatAttribute(0x4100),kCGLPFAAllowOfflineRenderers,CGLPixelFormatAttribute(0)};
    CGLPixelFormatObj pf=nullptr;
    GLint count=0;
    error=CGLChoosePixelFormat(attrs,&pf,&count);
    if(error||!pf)return false;
    error=CGLCreateContext(pf,nullptr,&ctx);
    CGLDestroyPixelFormat(pf);
    if(error||!ctx||!makeCurrent())return false;
    GLuint vao=0,cols[2]={};
    glGenVertexArrays(1,&vao);
    glBindVertexArray(vao);
    glGenFramebuffers(1,&target);
    glBindFramebuffer(GL_FRAMEBUFFER,target);
    glGenRenderbuffers(2,cols);
    for(int i=0;i<2;i++){
        glBindRenderbuffer(GL_RENDERBUFFER,cols[i]);
        glRenderbufferStorage(GL_RENDERBUFFER,i?GL_DEPTH_COMPONENT24:GL_RGBA8,width,height);
        glFramebufferRenderbuffer(GL_FRAMEBUFFER,i?GL_DEPTH_ATTACHMENT:GL_COLOR_ATTACHMENT0,GL_RENDERBUFFER,cols[i]);
    }
    glViewport(0,0,width,height);
    glEnable(GL_PROGRAM_POINT_SIZE);
    return glCheckFramebufferStatus(GL_FRAMEBUFFER)==GL_FRAMEBUFFER_COMPLETE && !glGetError();
 }
 bool makeCurrent(){
    if(CGLGetCurrentContext()==ctx)return true;
    error=CGLSetCurrentContext(ctx);return error==kCGLNoError;
 }
 ~Context(){
    if(ctx&&CGLGetCurrentContext()==ctx)CGLSetCurrentContext(nullptr);
    if(ctx)CGLDestroyContext(ctx);
 }
};
struct InputError {const char* message;};
struct Args {
    Env env;
    size_t count=9;
    Val vals[9]{},self;
    void* data=nullptr;
    Args(Env e,Info info):env(e){napi_get_cb_info(e,info,&count,vals,&self,&data);}
    double operator[](int i){
        double x=0;
        if(napi_get_value_double(env,vals[i],&x)!=0){
            bool b=false;
            if(!napi_get_value_bool(env,vals[i],&b)) return b;
        }
        return x;
    }
    std::string str(int i){
        size_t len=0;
        if(napi_get_value_string_utf8(env,vals[i],nullptr,0,&len)) throw InputError{"Expected string"};
        std::string s(len,'\0');
        napi_get_value_string_utf8(env,vals[i],s.data(),len+1,&len);
        return s;
    }
    struct View {void *ptr;size_t bytes;int type;};
    View view(int i){
        static const size_t sizes[]={1,1,1,2,2,4,4,4,8,8,8,2};
        View v{};
        size_t n=0;
        if(napi_get_typedarray_info(env,vals[i],&v.type,&n,&v.ptr,nullptr,nullptr) || v.type<0 || v.type>11)
            throw InputError{"Expected typed array"};
        v.bytes=n*sizes[v.type];
        return v;
    }
    Val number(int n){Val out; napi_create_int32(env,n,&out);return out;}
    Val boolean(bool b){Val out;napi_get_boolean(env,b,&out);return out;}
    Val string(const char* s){Val out;napi_create_string_utf8(env,s?s:"",size_t(-1),&out);return out;}
    Val null(){Val out;napi_get_null(env,&out);return out;}
    Val read(Context& c){
        const size_t stride=size_t(c.width)*4;
        void* buf=nullptr;
        Val out;
        if(napi_create_buffer(env,stride*c.height,&buf,&out)) throw InputError{"Unable to allocate RGBA buffer"};
        auto* pixels=static_cast<B*>(buf);
        glPixelStorei(0x0D05,4);
        glReadPixels(0,0,c.width,c.height,0x1908,0x1401,pixels);
        std::vector<B> temp(stride);
        for(int y=0;y<c.height/2;y++){
            B *a=pixels+y*stride,*b=pixels+(c.height-1-y)*stride;
            memcpy(temp.data(),a,stride);
            memcpy(a,b,stride);
            memcpy(b,temp.data(),stride);
        }
        return out;
    }
};
using Method=Val(*)(Args&,Context&);
struct Entry{const char* name;Method call;};
#define DO(name,...) {#name,[](Args& a,Context& c)->Val{__VA_ARGS__;return nullptr;}}
#define GL1(name,fn) DO(name,fn(a[0]))
#define GL2(name,fn) DO(name,fn(a[0],a[1]))
#define GL3(name,fn) DO(name,fn(a[0],a[1],a[2]))
#define GL4(name,fn) DO(name,fn(a[0],a[1],a[2],a[3]))
static Entry api[]={
    GL4(clearColor,glClearColor),GL1(clear,glClear),GL1(enable,glEnable),GL1(disable,glDisable),
    GL2(blendFunc,glBlendFunc),GL4(blendFuncSeparate,glBlendFuncSeparate),GL1(depthMask,glDepthMask),
    GL1(depthFunc,glDepthFunc),GL1(clearDepth,glClearDepth),GL4(viewport,glViewport),GL4(scissor,glScissor),
    GL1(cullFace,glCullFace),GL1(frontFace,glFrontFace),GL1(lineWidth,glLineWidth),
    DO(createShader,return a.number(glCreateShader(a[0]))),
    DO(shaderSource,auto str=a.str(1); const char* src=str.c_str();glShaderSource(a[0],1,&src,nullptr)),
    GL1(compileShader,glCompileShader),
    DO(getShaderParameter,int v=0;glGetShaderiv(a[0],a[1],&v);return a[1]==0x8B4F?a.number(v):a.boolean(v)),
    DO(getShaderInfoLog,int n=0;glGetShaderiv(a[0],0x8B84,&n);std::vector<char> s(n+1);glGetShaderInfoLog(a[0],n,nullptr,s.data());return a.string(s.data())),
    GL1(deleteShader,glDeleteShader),
    DO(createProgram,return a.number(glCreateProgram())),
    GL2(attachShader,glAttachShader),GL1(linkProgram,glLinkProgram),
    DO(getProgramParameter,int v=0;glGetProgramiv(a[0],a[1],&v);return (a[1]==0x8B82||a[1]==0x8B83||a[1]==0x8B80)?a.boolean(v):a.number(v)),
    DO(getProgramInfoLog,int n=0;glGetProgramiv(a[0],0x8B84,&n);std::vector<char> s(n+1);glGetProgramInfoLog(a[0],n,nullptr,s.data());return a.string(s.data())),
    GL1(useProgram,glUseProgram),GL1(deleteProgram,glDeleteProgram),
    DO(getUniformLocation,int loc=glGetUniformLocation(a[0],a.str(1).c_str());return loc<0?a.null():a.number(loc)),
    DO(getAttribLocation,return a.number(glGetAttribLocation(a[0],a.str(1).c_str()))),
    GL2(uniform1i,glUniform1i),GL2(uniform1f,glUniform1f),
    GL3(uniform2f,glUniform2f),GL4(uniform3f,glUniform3f),
    DO(uniform4f,glUniform4f(a[0],a[1],a[2],a[3],a[4])),
    DO(uniformMatrix4fv,auto v=a.view(2);if(v.type!=7||v.bytes%64!=0)throw InputError{"Expected mat4 data"};glUniformMatrix4fv(a[0],v.bytes/64,a[1],static_cast<float*>(v.ptr))),
    DO(createBuffer,U id;glGenBuffers(1,&id);return a.number(id)),
    GL2(bindBuffer,glBindBuffer),
    DO(bufferData,auto v=a.view(1);glBufferData(a[0],v.bytes,v.ptr,a[2])),
    DO(bufferSubData,auto v=a.view(2);glBufferSubData(a[0],a[1],v.bytes,v.ptr)),
    DO(deleteBuffer,U id=a[0];glDeleteBuffers(1,&id)),
    DO(vertexAttribPointer,glVertexAttribPointer(a[0],a[1],a[2],a[3],a[4],reinterpret_cast<const void*>(uintptr_t(a[5])))),
    GL1(enableVertexAttribArray,glEnableVertexAttribArray),GL1(disableVertexAttribArray,glDisableVertexAttribArray),
    GL3(drawArrays,glDrawArrays),
    DO(blit,
      glBindFramebuffer(GL_READ_FRAMEBUFFER,a[0]);
      glBindFramebuffer(GL_DRAW_FRAMEBUFFER,c.target);
      glBlitFramebuffer(0,0,a[1],a[2],0,0,a[1],a[2],GL_COLOR_BUFFER_BIT|GL_DEPTH_BUFFER_BIT,GL_NEAREST);
      glBindFramebuffer(GL_FRAMEBUFFER,c.target)),
    DO(createFramebuffer,U id=0;glGenFramebuffers(1,&id);return a.number(id)),
    DO(bindFramebuffer,glBindFramebuffer(a[0],a[1]?GLuint(a[1]):c.target)),
    DO(framebufferTexture2D,glFramebufferTexture2D(a[0],a[1],a[2],a[3],a[4])),
    DO(checkFramebufferStatus,return a.number(glCheckFramebufferStatus(a[0]))),
    DO(createTexture,U id;glGenTextures(1,&id);return a.number(id)),
    GL1(activeTexture,glActiveTexture),GL2(bindTexture,glBindTexture),
    GL3(texParameteri,glTexParameteri),
    DO(texImage2D,
       if(a.count!=9||a[3]<0||a[4]<0) throw InputError{"Expected nine arguments with positive texture dimensions"};
       bool alloc=false;
       napi_strict_equals(a.env,a.vals[8],a.null(),&alloc);
       bool rgba=a[6]==0x1908 && a[7]==0x1401;
       bool depth=a[2]==0x81A6 && a[6]==0x1902 && a[7]==0x1405;
       if(alloc && (rgba||depth)) {
           glTexImage2D(a[0],a[1],a[2],a[3],a[4],a[5],a[6],a[7],nullptr);
           return nullptr;
       }
       if(!rgba) throw InputError{"Expected RGBA / UNSIGNED_BYTE or null depth24 storage"};
       auto v=a.view(8);
       if(v.bytes<4*a[3]*a[4]) throw InputError{"Texture data too short"};
       glTexImage2D(a[0],a[1],a[2],a[3],a[4],a[5],a[6],a[7],v.ptr)),
    GL1(generateMipmap,glGenerateMipmap),
    DO(deleteTexture,U id=a[0];glDeleteTextures(1,&id)),
    DO(getError,return a.number(glGetError())),
    DO(getParameter,U key=a[0];if(key==0x1F00||key==0x1F01||key==0x1F02||key==0x8B8C)return a.string(reinterpret_cast<const char*>(glGetString(key)));if(key!=0x0D33&&key!=0x8869&&key!=0x8872)return a.null();int v=0;glGetIntegerv(key,&v);return a.number(v)),
    DO(finish,glFinish()),DO(read,return a.read(c))
};
Val dispatch(Env e,Info info){
    Args a(e,info);
    void *state=nullptr;
    if(napi_unwrap(e,a.self,&state) || !state || !static_cast<Context*>(state)->makeCurrent()){
        napi_throw_error(e,nullptr,"No current CGL context");return nullptr;
    }
    try{return static_cast<Entry*>(a.data)->call(a,*static_cast<Context*>(state));}
    catch(InputError error){napi_throw_error(e,nullptr,error.message);return nullptr;}
}
Val create(Env e,Info info){
    Args a(e,info);
    auto c=std::make_unique<Context>();
    c->width=a[0];c->height=a[1];
    if(!c->init()){
        char msg[128];snprintf(msg,sizeof(msg),"Could not initialize CGL target (CGL error %s)",CGLErrorString(c->error));
        napi_throw_error(e,nullptr,msg);return nullptr;
    }
    Val obj;
    napi_create_object(e,&obj);
    napi_wrap(e,obj,c.release(),[](Env,void* p,void*){delete static_cast<Context*>(p);},nullptr,nullptr);
    for(auto& method:api){
        Val fn;
        napi_create_function(e,method.name,size_t(-1),dispatch,&method,&fn);
        napi_set_named_property(e,obj,method.name,fn);
    }
    return obj;
}
extern "C" Val napi_register_module_v1(Env e,Val exports){
    Val fn;napi_create_function(e,"create",6,create,nullptr,&fn);return fn;
}
