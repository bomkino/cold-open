import { ditherRank } from '../scrim/raster.ts';
import { paletteHeight, paletteWidth } from './image.ts';
import type { BackdropImage } from './image.ts';

const vertexSource = `#version 300 es
void main() {
  vec2 corner = vec2((gl_VertexID == 1) ? 3.0 : -1.0, (gl_VertexID == 2) ? 3.0 : -1.0);
  gl_Position = vec4(corner, 0.0, 1.0);
}`;

const ranks = Array.from({ length: 64 }, (_, index) => ditherRank(index & 7, index >> 3));
const fragmentSource = `#version 300 es
precision highp float;
precision highp int;
precision highp usampler2D;

uniform usampler2D u_field;
uniform usampler2D u_palette;
uniform int u_height;
out vec4 outputColor;
const uint ranks[64] = uint[64](${ranks.map((rank) => `${rank}u`).join(', ')});

void main() {
  ivec2 pos = ivec2(int(gl_FragCoord.x), u_height - 1 - int(gl_FragCoord.y));
  int tone = int(texelFetch(u_field, pos, 0).r);
  uvec3 rgb = texelFetch(u_palette, ivec2(tone % ${paletteWidth}, tone / ${paletteWidth}), 0).rgb;
  uint rank = ranks[(pos.y & 7) * 8 + (pos.x & 7)];
  outputColor = vec4(vec3((rgb + uvec3(rank)) >> 6u) / 255.0, 1.0);
}`;

interface DrawingState {
  program: WebGLProgram;
  field: WebGLTexture;
  palette: WebGLTexture;
  vao: WebGLVertexArrayObject;
  height: WebGLUniformLocation | null;
}

const states = new WeakMap<WebGL2RenderingContext, DrawingState>();

function compile(gl: WebGL2RenderingContext, type: number, source: string): WebGLShader | null {
  const shader = gl.createShader(type);
  if (!shader) return null;
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (gl.getShaderParameter(shader, gl.COMPILE_STATUS)) return shader;
  gl.deleteShader(shader);
  return null;
}

function openDrawing(gl: WebGL2RenderingContext): DrawingState | null {
  const program = gl.createProgram();
  const vertex = compile(gl, gl.VERTEX_SHADER, vertexSource);
  const fragment = compile(gl, gl.FRAGMENT_SHADER, fragmentSource);
  if (!program || !vertex || !fragment) {
    gl.deleteProgram(program);
    gl.deleteShader(vertex);
    gl.deleteShader(fragment);
    return null;
  }
  gl.attachShader(program, vertex);
  gl.attachShader(program, fragment);
  gl.linkProgram(program);
  gl.deleteShader(vertex);
  gl.deleteShader(fragment);
  const field = gl.createTexture();
  const palette = gl.createTexture();
  const vao = gl.createVertexArray();
  if (!field || !palette || !vao || !gl.getProgramParameter(program, gl.LINK_STATUS)) {
    gl.deleteTexture(field);
    gl.deleteTexture(palette);
    gl.deleteVertexArray(vao);
    gl.deleteProgram(program);
    return null;
  }
  gl.useProgram(program);
  gl.uniform1i(gl.getUniformLocation(program, 'u_field'), 0);
  gl.uniform1i(gl.getUniformLocation(program, 'u_palette'), 1);
  return { program, field, palette, vao, height: gl.getUniformLocation(program, 'u_height') };
}

function bindTexture(gl: WebGL2RenderingContext, unit: number, texture: WebGLTexture): void {
  gl.activeTexture(unit);
  gl.bindTexture(gl.TEXTURE_2D, texture);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
}

export function paintWebGL(gl: WebGL2RenderingContext, image: BackdropImage): boolean {
  const { width, height, field, palette } = image;
  if (gl.isContextLost() || gl.drawingBufferWidth !== width || gl.drawingBufferHeight !== height
    || Math.max(width, height) > gl.getParameter(gl.MAX_TEXTURE_SIZE)) return false;
  let state = states.get(gl);
  if (!state || !gl.isProgram(state.program)) {
    const opened = openDrawing(gl);
    if (!opened) return false;
    state = opened;
    states.set(gl, state);
  }
  gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  gl.bindBuffer(gl.PIXEL_UNPACK_BUFFER, null);
  gl.bindVertexArray(state.vao);
  gl.disable(gl.BLEND);
  gl.disable(gl.CULL_FACE);
  gl.disable(gl.DEPTH_TEST);
  gl.disable(gl.DITHER);
  gl.disable(gl.RASTERIZER_DISCARD);
  gl.disable(gl.SCISSOR_TEST);
  gl.disable(gl.STENCIL_TEST);
  gl.colorMask(true, true, true, true);
  gl.useProgram(state.program);
  gl.viewport(0, 0, width, height);
  gl.uniform1i(state.height, height);
  gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
  gl.pixelStorei(gl.UNPACK_ROW_LENGTH, 0);
  gl.pixelStorei(gl.UNPACK_SKIP_ROWS, 0);
  gl.pixelStorei(gl.UNPACK_SKIP_PIXELS, 0);
  bindTexture(gl, gl.TEXTURE0, state.field);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.R16UI, width, height, 0, gl.RED_INTEGER, gl.UNSIGNED_SHORT, field);
  bindTexture(gl, gl.TEXTURE1, state.palette);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16UI, paletteWidth, paletteHeight, 0, gl.RGBA_INTEGER, gl.UNSIGNED_SHORT, palette);
  gl.drawArrays(gl.TRIANGLES, 0, 3);
  return gl.getError() === gl.NO_ERROR;
}
