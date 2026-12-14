// WebGL2 的薄封装
export class GL {
  constructor(canvas) {
    const gl = canvas.getContext('webgl2', { alpha: false, antialias: false, depth: false, stencil: false, preserveDrawingBuffer: true, powerPreference: 'high-performance' });
    if (!gl) throw new Error('这个浏览器开不了 WebGL2');
    if (!gl.getExtension('EXT_color_buffer_float') && !gl.getExtension('EXT_color_buffer_half_float')) throw new Error('显卡不支持半精度浮点画布');
    gl.getExtension('OES_texture_float_linear');
    this.gl = gl; this.programs = {}; this.vao = gl.createVertexArray(); gl.bindVertexArray(this.vao);
    const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1); gl.pixelStorei(gl.PACK_ALIGNMENT, 1);
    const x = gl.getExtension('WEBGL_debug_renderer_info'); this.renderer = x ? gl.getParameter(x.UNMASKED_RENDERER_WEBGL) : '';
  }
  program(name, frag) {
    const gl = this.gl, vs = `#version 300 es\nprecision highp float;layout(location=0) in vec2 a;out vec2 vPix;uniform vec2 uRes;void main(){vPix=vec2(a.x*.5+.5,a.y*.5+.5)*uRes;gl_Position=vec4(a,0,1);}`;
    const sh = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); return s; };
    const p = gl.createProgram(), v = sh(gl.VERTEX_SHADER, vs), f = sh(gl.FRAGMENT_SHADER, frag);
    gl.attachShader(p, v); gl.attachShader(p, f); gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) {
      const log = gl.getShaderInfoLog(f) || gl.getShaderInfoLog(v) || gl.getProgramInfoLog(p);
      const n = /0:(\d+)/.exec(log || ''); const line = n ? frag.split('\n')[+n[1] - 1] : '';
      throw new Error(`着色器 ${name} 编译失败：${log}\n${line?.slice(0, 300)}`);
    }
    const u = {}, units = {}; let unit = 0; const n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS);
    for (let i = 0; i < n; i++) {
      const a = gl.getActiveUniform(p, i), key = a.name.replace(/\[0\]$/, '');
      u[key] = { loc: gl.getUniformLocation(p, a.name), type: a.type, size: a.size };
      if (a.type === gl.SAMPLER_2D) units[key] = unit++;
    }
    return this.programs[name] = { p, u, units };
  }
  use(name, uniforms) {
    const gl = this.gl, P = this.programs[name]; gl.useProgram(P.p); this.cur = P; this.set(uniforms);
  }
  set(uniforms) {
    const gl = this.gl, P = this.cur;
    for (const k in uniforms) {
      const u = P.u[k]; if (!u) continue; const v = uniforms[k];
      if (u.type === gl.SAMPLER_2D) { const n = P.units[k]; gl.activeTexture(gl.TEXTURE0 + n); gl.bindTexture(gl.TEXTURE_2D, v || this.blank()); gl.uniform1i(u.loc, n); }
      else if (u.type === gl.FLOAT) u.size > 1 ? gl.uniform1fv(u.loc, v) : gl.uniform1f(u.loc, v);
      else if (u.type === gl.INT) gl.uniform1i(u.loc, v);
      else if (u.type === gl.FLOAT_VEC2) gl.uniform2fv(u.loc, v);
      else if (u.type === gl.FLOAT_VEC3) gl.uniform3fv(u.loc, v);
      else if (u.type === gl.FLOAT_VEC4) gl.uniform4fv(u.loc, v);
    }
  }
  blank() { return this._blank ||= this.data(1, 1, new Uint8Array([0, 0, 0, 0])); }
  bindBlank() { const P = this.cur; for (const k in P.units) if (!(k in (this._seen || {}))) this.set({ [k]: null }); }
  draw(target, w, h, scissor) {
    const gl = this.gl; gl.bindFramebuffer(gl.FRAMEBUFFER, target ? target.fb : null); gl.viewport(0, 0, w, h);
    if (scissor) { gl.enable(gl.SCISSOR_TEST); gl.scissor(...scissor); }
    gl.drawArrays(gl.TRIANGLES, 0, 3); if (scissor) gl.disable(gl.SCISSOR_TEST);
  }
  params(wrap, mip) {
    const gl = this.gl, W = { clamp: gl.CLAMP_TO_EDGE, repeat: gl.REPEAT, mirror: gl.MIRRORED_REPEAT }[wrap];
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, W); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, W);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, mip ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR);
  }
  // 图片 → 贴图。透明图先乘好透明度再做缩小级，边缘才不发黑发白
  image(src, { wrap = 'clamp', premultiply = true } = {}) {
    const gl = this.gl, t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, src);
    this.params(wrap, true); gl.generateMipmap(gl.TEXTURE_2D); t.w = src.width; t.h = src.height; return t;
  }
  data(w, h, arr, { wrap = 'clamp', mip = false, kind = 'rgba8' } = {}) {
    const gl = this.gl, t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t);
    if (kind === 'r16f') gl.texImage2D(gl.TEXTURE_2D, 0, gl.R16F, w, h, 0, gl.RED, gl.FLOAT, arr);
    else gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, arr);
    this.params(wrap, mip); if (mip) gl.generateMipmap(gl.TEXTURE_2D); t.w = w; t.h = h; return t;
  }
  target(w, h, float = true, mip = false) {
    const gl = this.gl, t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t);
    const levels = mip ? Math.floor(Math.log2(Math.max(w, h))) + 1 : 1;
    gl.texStorage2D(gl.TEXTURE_2D, levels, float ? gl.RGBA16F : gl.RGBA8, w, h); this.params('clamp', mip);
    const fb = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0);
    if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) throw new Error('显卡建不了画布');
    return { tex: t, fb, w, h };
  }
  clear(target, c = [0, 0, 0, 0]) { const gl = this.gl; gl.bindFramebuffer(gl.FRAMEBUFFER, target.fb); gl.clearColor(...c); gl.clear(gl.COLOR_BUFFER_BIT); }
  blend(mode) { const gl = this.gl; if (!mode) return gl.disable(gl.BLEND); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, mode === 'add' ? gl.ONE : gl.ONE_MINUS_SRC_ALPHA); }
  mip(t) { const gl = this.gl; gl.bindTexture(gl.TEXTURE_2D, t); gl.generateMipmap(gl.TEXTURE_2D); }
  free(t) { if (!t) return; const gl = this.gl; if (t.fb) { gl.deleteFramebuffer(t.fb); gl.deleteTexture(t.tex); } else gl.deleteTexture(t); }
}

// 可重复的随机数
export function rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
export function noiseTexture(g) { const r = rng(851), a = new Uint8Array(1024 * 1024 * 4); for (let i = 0; i < a.length; i++) a[i] = r() * 256; return g.data(1024, 1024, a, { wrap: 'repeat', mip: true }); }

// 光线绕过黑洞的弯曲表（史瓦西时空里光的轨道方程，逐条积分）。横轴是光线离黑洞多远，纵轴是绕了多少角度
export function rayTable(g) {
  const n = 2048, rows = 513, lut = new Float32Array(n * rows), h = 2 * Math.PI / 512 / 2;
  for (let k = 0; k < n; k++) {
    const q = .001 + .999 * k / (n - 1), b = q * q * 100; let u = 0, v = 1 / b, dead = false;
    for (let i = 0; i < rows; i++) {
      lut[i * n + k] = u;
      for (let s = 0; s < 2; s++) {
        const a = 3 * u * u - u, um = u + .5 * h * v, vm = v + .5 * h * a, am = 3 * um * um - um, uw = u + .5 * h * vm, vw = v + .5 * h * am, aw = 3 * uw * uw - uw, ue = u + h * vw;
        u += h / 6 * (v + 2 * vm + 2 * vw + (v + h * aw)); v += h / 6 * (a + 2 * am + 2 * aw + 3 * ue * ue - ue);
        if (u >= .5 || u < 0) { v = 0; dead = true; } u = Math.min(.5, Math.max(-.1, u)); if (dead && u < 0) u = -.0;
      }
    }
  }
  return g.data(n, rows, lut, { kind: 'r16f' });
}
