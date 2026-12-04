// Shared WebGL foil pack program, indexed mesh, baked normal map, and texture upload.

import { PACK_FS, PACK_VS } from '../data/pack-art.js';
import { paintEarth } from './pack-label.js';

const PACK_NU = 44;
const PACK_NV = 72;
const NORMAL_W = 512;
const NORMAL_H = 256;
const NORMAL_SX = 1.3;
const NORMAL_SY = 0.7;
const PACK_UNIFORMS = ['uM', 'uTear', 'uPass', 'uFly', 'uAspect', 'uKappa', 'uScale', 'uTime', 'uAlpha', 'uGlow', 'uTex', 'uTexB', 'uTexE', 'uTexN', 'uSpin'];

let packMeshCache = null;
let normalDataCache = null;

export function isSoftwareGl(gl) {
  try {
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const r = ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER);
    return /swiftshader|llvmpipe|software|mesa offscreen|basic render/i.test(String(r || ''));
  } catch {
    return false;
  }
}

function packMesh() {
  if (packMeshCache) return packMeshCache;
  const cols = PACK_NU + 1;
  const rows = PACK_NV + 1;
  const stride = cols * rows;
  const verts = new Float32Array(stride * 2 * 3);
  let vo = 0;
  for (const side of [1, -1]) {
    for (let j = 0; j <= PACK_NV; j++) {
      const v = j / PACK_NV;
      for (let i = 0; i <= PACK_NU; i++) {
        verts[vo++] = i / PACK_NU;
        verts[vo++] = v;
        verts[vo++] = side;
      }
    }
  }
  const indices = new Uint16Array(PACK_NU * PACK_NV * 2 * 6);
  let io = 0;
  for (let s = 0; s < 2; s++) {
    const base = s * stride;
    for (let j = 0; j < PACK_NV; j++) {
      const r0 = base + j * cols;
      const r1 = r0 + cols;
      for (let i = 0; i < PACK_NU; i++) {
        const a = r0 + i;
        const b = a + 1;
        const c = r1 + i + 1;
        const d = r1 + i;
        indices[io++] = a; indices[io++] = b; indices[io++] = c;
        indices[io++] = a; indices[io++] = c; indices[io++] = d;
      }
    }
  }
  return (packMeshCache = { verts, indices, indexCount: indices.length });
}

function smoothstepVal(e0, e1, x) {
  const t = Math.max(0, Math.min(1, (x - e0) / (e1 - e0)));
  return t * t * (3 - 2 * t);
}

function packNormalData() {
  if (normalDataCache) return normalDataCache;
  const HH = 1.4423;
  const e = 0.0022;
  const inv4e = 1 / (4 * e);
  const inv4eH = 1 / (4 * e * HH);
  const pillowX = u => smoothstepVal(0, 0.14, u) * smoothstepVal(0, 0.14, 1 - u) * Math.pow(Math.max(0, Math.sin(u * Math.PI)), 0.42);
  const pillowY = v => smoothstepVal(0.08, 0.22, v) * smoothstepVal(0.08, 0.22, 1 - v) * Math.pow(Math.max(0, Math.sin(Math.max(0, Math.min(1, (v - 0.08) / 0.84)) * Math.PI)), 0.32);
  const crimpY = v => smoothstepVal(0.095, 0.055, v) + smoothstepVal(0.905, 0.945, v);
  const Xu = new Float32Array(NORMAL_W), dXu = new Float32Array(NORMAL_W);
  const Su = new Float32Array(NORMAL_W), dSu = new Float32Array(NORMAL_W);
  for (let x = 0; x < NORMAL_W; x++) {
    const u = (x + 0.5) / NORMAL_W;
    Xu[x] = pillowX(u);
    dXu[x] = (pillowX(u + e) - pillowX(u - e)) * inv4e;
    Su[x] = Math.sin(u * 185);
    dSu[x] = (Math.sin((u + e) * 185) - Math.sin((u - e) * 185)) * inv4e;
  }
  const Yv = new Float32Array(NORMAL_H), dYv = new Float32Array(NORMAL_H);
  const Cv = new Float32Array(NORMAL_H), dCv = new Float32Array(NORMAL_H);
  for (let y = 0; y < NORMAL_H; y++) {
    const v = (y + 0.5) / NORMAL_H;
    Yv[y] = pillowY(v);
    dYv[y] = -(pillowY(v + e) - pillowY(v - e)) * inv4eH;
    Cv[y] = crimpY(v);
    dCv[y] = -(crimpY(v + e) - crimpY(v - e)) * inv4eH;
  }
  const data = new Uint8Array(NORMAL_W * NORMAL_H * 4);
  let o = 0;
  for (let y = 0; y < NORMAL_H; y++) {
    const v = (y + 0.5) / NORMAL_H;
    const yv = Yv[y], dyv = dYv[y], cv = Cv[y], dcv = dCv[y];
    const v9 = v * 9, v16 = v * 16, vp = v + e, vm = v - e;
    for (let x = 0; x < NORMAL_W; x++) {
      const u = (x + 0.5) / NORMAL_W;
      const up = u + e, um = u - e;
      const rx = (Math.sin(up * 22 + v9) * Math.sin(v16 - up * 7) - Math.sin(um * 22 + v9) * Math.sin(v16 - um * 7)) * inv4e;
      const ry = -(Math.sin(u * 22 + vp * 9) * Math.sin(vp * 16 - u * 7) - Math.sin(u * 22 + vm * 9) * Math.sin(vm * 16 - u * 7)) * inv4eH;
      const hx = 0.27 * dXu[x] * yv + 0.018 * cv * dSu[x] + 0.007 * rx;
      const hy = 0.27 * Xu[x] * dyv + 0.018 * dcv * Su[x] + 0.007 * ry;
      data[o++] = Math.max(0, Math.min(255, Math.round(((hx / NORMAL_SX) * 0.5 + 0.5) * 255)));
      data[o++] = Math.max(0, Math.min(255, Math.round(((hy / NORMAL_SY) * 0.5 + 0.5) * 255)));
      data[o++] = 128;
      data[o++] = 255;
    }
  }
  return (normalDataCache = data);
}

export function createPackGl(canvas, contextOpts) {
  const gl = canvas.getContext('webgl', contextOpts);
  if (!gl) return null;
  const compile = (type, src) => {
    const sh = gl.createShader(type);
    gl.shaderSource(sh, src);
    gl.compileShader(sh);
    return sh;
  };
  const vs = compile(gl.VERTEX_SHADER, PACK_VS);
  const fs = compile(gl.FRAGMENT_SHADER, PACK_FS);
  const prog = gl.createProgram();
  gl.attachShader(prog, vs);
  gl.attachShader(prog, fs);
  gl.bindAttribLocation(prog, 0, 'aP');
  gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
    throw new Error(gl.getProgramInfoLog(prog) || gl.getShaderInfoLog(vs) || gl.getShaderInfoLog(fs));
  }
  gl.useProgram(prog);
  const mesh = packMesh();
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, mesh.verts, gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0);
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, mesh.indices, gl.STATIC_DRAW);

  const u = {};
  for (const name of PACK_UNIFORMS) u[name] = gl.getUniformLocation(prog, name);
  gl.uniform1i(u.uTex, 0);
  gl.uniform1i(u.uTexB, 1);
  gl.uniform1i(u.uTexE, 2);
  gl.uniform1i(u.uTexN, 3);

  const earthTex = gl.createTexture();
  gl.activeTexture(gl.TEXTURE2);
  gl.bindTexture(gl.TEXTURE_2D, earthTex);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, paintEarth());
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);

  const normalTex = gl.createTexture();
  gl.activeTexture(gl.TEXTURE3);
  gl.bindTexture(gl.TEXTURE_2D, normalTex);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, NORMAL_W, NORMAL_H, 0, gl.RGBA, gl.UNSIGNED_BYTE, packNormalData());
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);

  gl.enable(gl.DEPTH_TEST);
  gl.enable(gl.BLEND);
  gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  gl.clearColor(0, 0, 0, 0);
  return { canvas, gl, u, earthTex, normalTex, indexCount: mesh.indexCount };
}

export function uploadPackTexture(gl, tex, source, softwareGl = false) {
  gl.bindTexture(gl.TEXTURE_2D, tex);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, source);
  if (!softwareGl) gl.generateMipmap(gl.TEXTURE_2D);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, softwareGl ? gl.LINEAR : gl.LINEAR_MIPMAP_LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
}
