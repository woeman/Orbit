// Minimal, offline ES 3 pbuffer for the Node frame exporter.
// Build: g++ -std=c++17 -O3 -fPIC -shared egl.cpp -o egl.node -l:libEGL.so.1 -l:libGLESv2.so.2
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

Handle eglGetPlatformDisplay(U,Handle,const intptr_t*);
U eglInitialize(Handle,int*,int*);
U eglBindAPI(U);
U eglChooseConfig(Handle,const int*,Handle*,int,int*);
Handle eglCreatePbufferSurface(Handle,Handle,const int*);
Handle eglCreateContext(Handle,Handle,Handle,const int*);
U eglMakeCurrent(Handle,Handle,Handle,Handle);
Handle eglGetCurrentContext();
U eglDestroyContext(Handle,Handle);
U eglDestroySurface(Handle,Handle);
int eglGetError();

void glClearColor(float,float,float,float);
void glClear(U);
void glEnable(U);
void glDisable(U);
void glBlendFunc(U,U);
void glBlendFuncSeparate(U,U,U,U);
void glDepthMask(B);
void glDepthFunc(U);
void glClearDepthf(float);
void glViewport(int,int,int,int);
void glScissor(int,int,int,int);
void glCullFace(U);
void glFrontFace(U);
void glLineWidth(float);
U glCreateShader(U);
void glShaderSource(U,int,const char*const*,const int*);
void glCompileShader(U);
void glGetShaderiv(U,U,int*);
void glGetShaderInfoLog(U,int,int*,char*);
void glDeleteShader(U);
U glCreateProgram();
void glAttachShader(U,U);
void glLinkProgram(U);
void glGetProgramiv(U,U,int*);
void glGetProgramInfoLog(U,int,int*,char*);
void glUseProgram(U);
void glDeleteProgram(U);
int glGetUniformLocation(U,const char*);
int glGetAttribLocation(U,const char*);
void glUniform1i(int,int);
void glUniform1f(int,float);
void glUniform2f(int,float,float);
void glUniform3f(int,float,float,float);
void glUniform4f(int,float,float,float,float);
void glUniformMatrix4fv(int,int,B,const float*);
void glGenBuffers(int,U*);
void glBindBuffer(U,U);
void glBufferData(U,intptr_t,const void*,U);
void glBufferSubData(U,intptr_t,intptr_t,const void*);
void glDeleteBuffers(int,const U*);
void glVertexAttribPointer(U,int,U,B,int,const void*);
void glEnableVertexAttribArray(U);
void glDisableVertexAttribArray(U);
void glDrawArrays(U,int,int);
void glGenFramebuffers(int,U*);
void glBindFramebuffer(U,U);
void glFramebufferTexture2D(U,U,U,U,int);
U glCheckFramebufferStatus(U);
void glGenTextures(int,U*);
void glActiveTexture(U);
void glBindTexture(U,U);
void glTexParameteri(U,U,int);
void glTexImage2D(U,int,int,int,int,int,U,U,const void*);
void glGenerateMipmap(U);
void glDeleteTextures(int,const U*);
void glPixelStorei(U,int);
U glGetError();
const unsigned char* glGetString(U);
void glGetIntegerv(U,int*);
void glReadPixels(int,int,int,int,U,U,void*);
void glFinish();
}

struct Context {
    int width,height;
    Handle dpy=nullptr,surface=nullptr,ctx=nullptr;
    bool init(){
        constexpr int NONE=0x3038;
        dpy=eglGetPlatformDisplay(0x31DD,nullptr,nullptr); // EGL_PLATFORM_SURFACELESS_MESA
        if(!dpy || !eglInitialize(dpy,nullptr,nullptr) || !eglBindAPI(0x30A0)) return false;
        const int attributes[]={
            0x3033,1, 0x3040,0x40, // PBUFFER_BIT, OPENGL_ES3_BIT
            0x3024,8, 0x3023,8, 0x3022,8, 0x3021,8, 0x3025,24, NONE};
        Handle config=nullptr;
        int count=0;
        if(!eglChooseConfig(dpy,attributes,&config,1,&count)||count!=1) return false;
        const int size[]={0x3057,width,0x3056,height,NONE};
        const int version[]={0x3098,3,NONE};
        surface=eglCreatePbufferSurface(dpy,config,size);
        if(!surface) return false;
        ctx=eglCreateContext(dpy,config,nullptr,version);
        return ctx && makeCurrent();
    }
    bool makeCurrent(){
        return eglGetCurrentContext()==ctx || eglMakeCurrent(dpy,surface,surface,ctx);
    }
    ~Context(){
        if(ctx && eglGetCurrentContext()==ctx) eglMakeCurrent(dpy,nullptr,nullptr,nullptr);
        if(ctx) eglDestroyContext(dpy,ctx);
        if(surface) eglDestroySurface(dpy,surface);
        // Display is shared by every renderer in this process.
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
    GL1(depthFunc,glDepthFunc),GL1(clearDepth,glClearDepthf),GL4(viewport,glViewport),GL4(scissor,glScissor),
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
    DO(createFramebuffer,U id=0;glGenFramebuffers(1,&id);return a.number(id)),
    GL2(bindFramebuffer,glBindFramebuffer),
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
        napi_throw_error(e,nullptr,"No current EGL context");return nullptr;
    }
    try{return static_cast<Entry*>(a.data)->call(a,*static_cast<Context*>(state));}
    catch(InputError error){napi_throw_error(e,nullptr,error.message);return nullptr;}
}
Val create(Env e,Info info){
    Args a(e,info);
    auto c=std::make_unique<Context>();
    c->width=a[0];c->height=a[1];
    if(!c->init()){
        char msg[128];snprintf(msg,sizeof(msg),"Could not initialize EGL ES3 pbuffer (EGL error 0x%x)",eglGetError());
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
