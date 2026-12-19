'use strict';
// ES 3.0 subset for the offline frame exporter. See egl.cpp for the build command.
const create = require('./blit.node');
const constants = {
  FALSE:0, TRUE:1, NONE:0, ZERO:0, ONE:1, NO_ERROR:0,
  INVALID_ENUM:0x500, INVALID_VALUE:0x501, INVALID_OPERATION:0x502,
  OUT_OF_MEMORY:0x505, INVALID_FRAMEBUFFER_OPERATION:0x506,
  VENDOR:0x1f00, RENDERER:0x1f01, VERSION:0x1f02, SHADING_LANGUAGE_VERSION:0x8b8c,
  MAX_TEXTURE_SIZE:0xd33, MAX_VERTEX_ATTRIBS:0x8869, MAX_TEXTURE_IMAGE_UNITS:0x8872,
  POINTS:0, LINES:1, LINE_LOOP:2, LINE_STRIP:3, TRIANGLES:4, TRIANGLE_STRIP:5, TRIANGLE_FAN:6,
  COLOR_BUFFER_BIT:0x4000, DEPTH_BUFFER_BIT:0x100, STENCIL_BUFFER_BIT:0x400,
  SRC_COLOR:0x300, ONE_MINUS_SRC_COLOR:0x301, SRC_ALPHA:0x302, ONE_MINUS_SRC_ALPHA:0x303,
  DST_ALPHA:0x304, ONE_MINUS_DST_ALPHA:0x305, DST_COLOR:0x306, ONE_MINUS_DST_COLOR:0x307,
  NEVER:0x200, LESS:0x201, EQUAL:0x202, LEQUAL:0x203, GREATER:0x204, NOTEQUAL:0x205,
  GEQUAL:0x206, ALWAYS:0x207, FRONT:0x404, BACK:0x405, FRONT_AND_BACK:0x408, CW:0x900, CCW:0x901,
  CULL_FACE:0xb44, DEPTH_TEST:0xb71, DITHER:0xbd0, BLEND:0xbe2, SCISSOR_TEST:0xc11,
  BYTE:0x1400, UNSIGNED_BYTE:0x1401, SHORT:0x1402, UNSIGNED_SHORT:0x1403, INT:0x1404,
  UNSIGNED_INT:0x1405, FLOAT:0x1406, HALF_FLOAT:0x140b,
  VERTEX_SHADER:0x8b31, FRAGMENT_SHADER:0x8b30, SHADER_TYPE:0x8b4f, DELETE_STATUS:0x8b80,
  COMPILE_STATUS:0x8b81, LINK_STATUS:0x8b82, VALIDATE_STATUS:0x8b83,
  ATTACHED_SHADERS:0x8b85, ACTIVE_UNIFORMS:0x8b86, ACTIVE_ATTRIBUTES:0x8b89,
  ARRAY_BUFFER:0x8892, ELEMENT_ARRAY_BUFFER:0x8893, STATIC_DRAW:0x88e4, DYNAMIC_DRAW:0x88e8,
  STREAM_DRAW:0x88e0, RGBA:0x1908, RGBA8:0x8058, TEXTURE_2D:0xde1,
  FRAMEBUFFER:0x8d40, COLOR_ATTACHMENT0:0x8ce0, DEPTH_ATTACHMENT:0x8d00,
  FRAMEBUFFER_COMPLETE:0x8cd5, DEPTH_COMPONENT24:0x81a6, DEPTH_COMPONENT:0x1902,
  TEXTURE_COMPARE_MODE:0x884c, COMPARE_REF_TO_TEXTURE:0x884e,
  TEXTURE_MIN_FILTER:0x2801, TEXTURE_MAG_FILTER:0x2800, TEXTURE_WRAP_S:0x2802,
  TEXTURE_WRAP_T:0x2803, TEXTURE_WRAP_R:0x8072, REPEAT:0x2901, CLAMP_TO_EDGE:0x812f,
  MIRRORED_REPEAT:0x8370, NEAREST:0x2600, LINEAR:0x2601,
  NEAREST_MIPMAP_NEAREST:0x2700, LINEAR_MIPMAP_NEAREST:0x2701,
  NEAREST_MIPMAP_LINEAR:0x2702, LINEAR_MIPMAP_LINEAR:0x2703
};
for (let i=0; i<32; i++) constants['TEXTURE'+i]=0x84c0+i;

module.exports = function createGL(width,height) {
  for (const n of [width,height]) {
    if (!Number.isInteger(n) || n <= 0 || n > 16384) throw new RangeError('Invalid framebuffer dimensions');
  }
  const gl = Object.assign(create(width,height), constants, {
    drawingBufferWidth:width, drawingBufferHeight:height, canvas:{width,height}
  });
  // Native uniform locations begin at zero. Keep that first active uniform truthy.
  const lookup = gl.getUniformLocation;
  gl.getUniformLocation = (program, name) => {
    const location=lookup.call(gl,program,name);
    return location===null ? null : {location};
  };
  for (const name of ['uniform1i','uniform1f','uniform2f','uniform3f','uniform4f','uniformMatrix4fv']) {
    const write = gl[name];
    gl[name] = (u,...values) => {
      if (u == null) return;
      if (name === 'uniformMatrix4fv' && !(values[1] instanceof Float32Array))
        values[1]=new Float32Array(values[1]);
      write.call(gl,u.location ?? u,...values);
    };
  }
  const shader=gl.shaderSource;
  gl.shaderSource=(sh,src)=>shader.call(gl,sh,src.replace('#version 300 es','#version 410 core').replace(/precision\s+(lowp|mediump|highp)\s+\w+;/g,'').replace(/\b(lowp|highp|mediump)\b/g,''));
  return gl;
};
