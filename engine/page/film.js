// 把素材、时间轴、着色器拼成一帧一帧的画面
import { GL, noiseTexture, rayTable } from './gl.js';
import { HEAD, HORIZON, HORIZON_MAIN, VALLEY, BEACON, FINISH, YUV } from './shaders-space.js';
import { LAYER, HERO, LANDER } from './shaders-actor.js';
import { makeTimeline, makeRig, ramp } from './timeline.js';
import { look } from './look.js';

export async function loadBitmap(url, opt = {}) {
  const r = await fetch(url); if (!r.ok) throw new Error(`读不到 ${decodeURIComponent(url.split('/').pop())}`);
  return createImageBitmap(await r.blob(), { premultiplyAlpha: 'premultiply', ...opt });
}
const COSMOS = { gas: 'mirror', arch: 'mirror', stars: 'mirror', disc: 'mirror', strip: 'mirror', nova: 'clamp', wide: 'clamp', relief: 'clamp', cloud0: 'clamp', cloud1: 'clamp', cloud2: 'clamp', cloud3: 'clamp', cloud4: 'clamp', wisp: 'clamp', weave: 'mirror' };
export const cornea = (t) => (t < 8 ? Math.exp(.991 * Math.max(0, t - 5.24) ** 2 + 4.81 * Math.min(.51, Math.max(0, t - 5.856)) ** 2) : 1);

export class Film {
  constructor(canvas) { this.canvas = canvas; this.g = new GL(canvas); this.tex = {}; this.layerTex = []; }
  lost() { return this.g.gl.isContextLost(); }

  async boot(engineUrl) {
    const g = this.g; this.tex.noise = noiseTexture(g); this.tex.ray = rayTable(g);
    await Promise.all(Object.entries(COSMOS).map(async ([n, wrap]) => { const b = await loadBitmap(`${engineUrl}/assets/${n}.webp`); this.tex[n] = g.image(b, { wrap }); b.close(); }));
    const A = HEAD + HORIZON;
    g.program('horizon', A + HORIZON_MAIN); g.program('valley', HEAD + VALLEY); g.program('beacon', HEAD + BEACON);
    g.program('layer', HEAD + LAYER); g.program('hero', A + HERO); g.program('lander', A + LANDER);
    g.program('finish', HEAD + FINISH); g.program('yuv', HEAD + YUV);
    g.program('copy', HEAD + 'uniform sampler2D tSrc;uniform float uK;void main(){outC=texelFetch(tSrc,ivec2(vPix),0)*uK;}');
    g.program('show', HEAD + 'uniform sampler2D tSrc;void main(){outC=texelFetch(tSrc,ivec2(vPix.x,uRes.y-vPix.y),0);}');
    g.program('fill', HEAD + 'uniform vec4 uC;void main(){outC=uC;}');
  }

  // scene 是 prepare 做好的清单，cfg 是校验过、补齐默认值的配置
  async load(scene, cfg, dirUrl) {
    const g = this.g; for (const t of this.layerTex) g.free(t); for (const k of ['hero', 'eye', 'atlas', 'iris', 'shut', 'land', 'near']) g.free(this.tex[k]);
    this.layerTex = await Promise.all(scene.layers.map(async (L) => { const b = await loadBitmap(`${dirUrl}/${L.file}`); const t = g.image(b); b.close(); return t; }));
    for (const k of ['hero', 'eye', 'atlas', 'iris', 'shut', 'land', 'near']) {
      const f = scene.files[k]; if (!f) { this.tex[k] = null; continue; }
      const b = await loadBitmap(`${dirUrl}/${f}`); this.tex[k] = g.image(b, { wrap: k === 'land' ? 'mirror' : 'clamp' }); b.close();
    }
    this.scene = scene; this.configure(cfg);
  }
  configure(cfg) {
    const s = this.scene; this.cfg = cfg; this.look = look(cfg, s.palette);
    this.tl = makeTimeline(cfg, { eye: s.eyes[0].c, look: s.eyes[0].look, iris: s.eyes[0].r, land: s.land.at, faceW: s.faceW, bounds: s.opaque ? s.img : null });
    this.rig = makeRig(this.tl, s.layers, s, cfg); this.fps = cfg.export.fps; this.hold = cfg.export.loop ? 0 : 1; this.frames = Math.round((this.tl.T + this.hold) * this.fps);
  }
  // 第几帧是第几秒。不循环时，最后一秒慢慢停住
  clock(i) { const t = i / this.fps, T = this.tl.T; if (!this.hold) return t; const a = T - .9; if (t <= a) return t; const u = Math.min(1, (t - a) / 1.9); return a + .9 * (1 - (1 - u) ** (1.9 / .9)) * .999; }
  size(w, h) {
    if (this.w === w && this.h === h) return; const g = this.g; this.w = w; this.h = h; this.canvas.width = w; this.canvas.height = h;
    for (const k of ['scene_', 'cosmos', 'sum', 'out', 'yuvY', 'yuvC']) { g.free(this[k]); this[k] = null; }
    this.scene_ = g.target(w, h); this.cosmos = g.target(w, h); this.sum = g.target(w, h, true, true); this.out = g.target(w, h, false);
  }

  // 一个瞬间
  moment(t, opt) {
    const g = this.g, gl = g.gl, { w, h, scene, look: K, tex: X } = this, c = this.tl.camera(t), m = c.m;
    const common = { uRes: [w, h], uT: m, uTau: c.tau, uTravel: c.travel, uRoll: c.roll, uZoom: c.z, tNoise: X.noise, ...K.grade };
    const actor = m < 6.57 || m >= 11.46, S = this.scene_;
    g.blend(null);
    if (m > 5.9 && m < 9.94) {
      g.use('horizon', { ...common, ...K.hole, tGas: X.gas, tArch: X.arch, tStars: X.stars, tDisc: X.disc, tStrip: X.strip, tRay: X.ray });
      g.draw(m < 6.57 ? this.cosmos : S, w, h);
    }
    if (actor) this.actors(t, c, common, opt); else if (m >= 9.94) g.clear(S);
    g.blend('over');
    if (m > 9.01 && m < 11.93) {
      g.use('valley', { ...common, uFog: K.fog, tWide: X.wide, tRelief: X.relief, tC0: X.cloud0, tC1: X.cloud1, tC2: X.cloud2, tC3: X.cloud3, tC4: X.cloud4, tWisp: X.wisp, tNova: X.nova }); g.draw(S, w, h);
    }
    if (m > 9.14 && m < 13.685) {
      const st = this.project(this.landNow(t), c, c.z); g.use('beacon', { ...common, uStar: st, uGlow: [this.cfg.landing.size, this.cfg.landing.glow], tNova: X.nova }); g.draw(S, w, h);
    }
    g.blend(null); return c;
  }
  project(q, c, z) { const x = q[0] - c.x, y = q[1] - c.y, a = Math.cos(c.roll), b = Math.sin(c.roll), k = z / 3264; return [(a * x - b * y) * k, (b * x + a * y) * k]; }
  // 落点跟着头走；推到近处时头的位移已经归零
  owner() { const s = this.scene, i = s.land.layer ? s.layers.findIndex((l) => l.name === s.land.layer) : -1; return i >= 0 && i !== s.heroIndex ? i : -1; } // 落点长在哪一层上，-1 就是头
  landNow(t) {
    const s = this.scene, i = this.owner(); if (i < 0) { const e = this.lookAt(t)[s.land.onEye]; return this.pointNow(t, s.land.at, e ? e[0] - s.land.rest[0] : 0); }
    const a = this.rig.at(i, t, new Float32Array(13)), j = this.joint(a, s.layers[i]), p = s.land.at, P = s.pivot, c = this.tl.camera(t), q = Math.min(1, Math.max(0, (p[0] - j.axis[0]) * j.axis[2] + (p[1] - j.axis[1]) * j.axis[3])), v = 1 - q, at = [0, 1].map((k) => p[k] + 3 * v * v * q * j.a[k] + 3 * v * q * q * j.a[k + 2] + q * q * q * j.b[k] - P[k]), C = Math.cos(a[2]), D = Math.sin(a[2]);
    return [P[0] + a[0] + C * at[0] - D * at[1], P[1] + a[1] + D * at[0] + C * at[1]].map((z, k) => { const o = [c.x, c.y][k]; return o + (z - o) * a[3]; });
  }
  pointNow(t, p, slide = 0) {
    const s = this.scene, H = this.heroPose(t), P = s.pivot, d = this.depthShift(t, p), x = p[0] + d[0] + slide, y = p[1] + d[1], th = H[2], u = x - P[0], v = y - P[1];
    return [P[0] + H[0] + Math.cos(th) * u - Math.sin(th) * v, P[1] + H[1] + Math.sin(th) * u + Math.cos(th) * v];
  }
  heroPose(t) { const i = this.scene.heroIndex, a = [...this.rig.at(i, t)]; if (this.scene.soft) { const k = this.scene.headGain; a[0] *= k; a[1] *= k; a[2] *= k; } return a; }
  depthShift(t, p) { const s = this.scene, H = this.rig.head(t), u = (p[0] - s.head[0]) / s.head[2], v = (p[1] - s.head[1]) / s.head[3], q = 1 - u * u - v * v;
    const b = Math.min(.75, Math.max(-.45, Math.sqrt(Math.max(0, q)) * 1.28 - .5)), k = 16.3 * s.faceW / 1000; return [b * H.yaw * k, b * H.pitch * -.76 * k]; }
  lookAt(t) { const g = this.tl.camera(t).gaze; return this.scene.eyes.map((e) => [e.rest[0] + (e.look[0] - e.rest[0]) * g, e.rest[1] + (e.look[1] - e.rest[1]) * g]); }

  joint(a, L) {
    const r = L.root || [0, 0], e = L.tip || [1, 1], dx = e[0] - r[0], dy = e[1] - r[1], k = 1 / Math.max(1, dx * dx + dy * dy);
    return { box: L.box, pose: [a[0], a[1], a[2], a[3]], axis: [r[0], r[1], dx * k, dy * k], a: [a[4], a[5], a[6], a[7]], b: [a[8], a[9]] };
  }
  jointUniforms(list) { const o = {}; list.forEach((j, i) => { for (const k of ['box', 'pose', 'axis', 'a', 'b']) o[`uJ[${i}].${k}`] = j[k]; }); return o; }
  // 这一层在画面里占哪一块，别的地方不画
  scissor(L, j, c, Z, extra) {
    const { w, h } = this, P = this.scene.pivot, [x, y, bw, bh] = j.box, ed = L.edge || [0, 0, 0, 0], g = extra + Math.max(Math.abs(j.a[0]) + Math.abs(j.a[1]), Math.abs(j.a[2]) + Math.abs(j.a[3]), Math.abs(j.b[0]) + Math.abs(j.b[1])) * 1.2;
    let X0 = 1e9, Y0 = 1e9, X1 = -1e9, Y1 = -1e9;
    const X = [x - g - (ed[0] ? 1200 : 0), x + bw + g + (ed[2] ? 1200 : 0)], Y = [y - g - (ed[1] ? 1200 : 0), y + bh + g + (ed[3] ? 1200 : 0)];
    for (const qx of X) for (const qy of Y) {
      const u = qx - P[0], v = qy - P[1], a = Math.cos(j.pose[2]), b = Math.sin(j.pose[2]);
      const s = this.project([P[0] + j.pose[0] + a * u - b * v, P[1] + j.pose[1] + b * u + a * v], c, Z * j.pose[3]);
      const sx = s[0] * w + w / 2, sy = s[1] * w + h / 2; X0 = Math.min(X0, sx); X1 = Math.max(X1, sx); Y0 = Math.min(Y0, sy); Y1 = Math.max(Y1, sy);
    }
    X0 = Math.max(0, Math.floor(X0)); Y0 = Math.max(0, Math.floor(Y0)); X1 = Math.min(w, Math.ceil(X1)); Y1 = Math.min(h, Math.ceil(Y1));
    return X1 > X0 && Y1 > Y0 ? [X0, Y0, X1 - X0, Y1 - Y0] : null;
  }

  actors(t, c, common, { fake = false, hide = null, only = null } = {}) {
    const g = this.g, { w, h, scene: s, tex: X } = this, m = c.m, Z = c.z * cornea(m), U = s.faceW / 1000;
    const act = ramp(0, .52, Math.min(t, this.tl.T - t)), H = this.rig.head(t), looks = this.lookAt(t);
    const base = { ...common, uCam: [c.x, c.y, Z, c.roll], uPivot: s.pivot, uImg: s.img, uHead: s.head, uDepth: [H.yaw, H.pitch, 16.3 * U, 10 * U], uBreath: [-2.4 * U * H.breath, 0, 0, 0], uSoft: [0, 0, 0, 0] };
    const S = this.scene_, hue = (i) => { const f = (.043 + .618034 * i) % 1, q = [0, .667, .333].map((o) => Math.min(1, Math.max(0, Math.abs(((f + o) % 1) * 6 - 3) - 1))); return [...q.map((v) => .187 + .72 * v), 1]; };
    g.clear(S, this.bare ? [9, 0, 9, 1] : [0, 0, 0, 1]); g.blend('over');
    const poses = s.layers.map((L, i) => this.joint(this.rig.at(i, t, new Float32Array(13)), L));
    const extras = s.layers.map((L, i) => { const a = this.rig.at(i, t); return [a[10], a[11]]; });
    const head = s.heroIndex, zero = { box: [0, 0, 0, 0], pose: [0, 0, 0, 1], axis: [0, 0, 0, 0], a: [0, 0, 0, 0], b: [0, 0] };
    s.layers.forEach((L, i) => {
      if (hide?.includes(L.name) || (only && !only.includes(L.name))) return;
      const j = poses[i], sc = this.scissor(L, j, c, Z, i === head ? 60 * U : 4); if (!sc) return;
      const uFake = fake ? (i === 0 ? [.065, .09, .12, 1] : hue(i)) : [0, 0, 0, 0];
      if (i !== head) {
        const partner = L.kind === 'shadow' ? poses[L.partner] : poses[head];
        if (L.kind === 'shadow' && !partner) return;
        const kind = L.kind === 'cable' ? 1 : L.kind === 'dust' ? 2 : L.kind === 'shadow' ? 3 : (L.role === 'neck' || L.joined) && !s.soft ? 4 : 0;
        g.use('layer', { ...base, tTex: this.layerTex[i], tA: this.layerTex[head], uTexScale: [L.scale, s.layers[head].scale / .667], uEdge: (L.edge || [0, 0, 0, 0]).map(Number), uFake,
          uKind: [kind, act, extras[i][0], 1 - extras[i][1]], ...this.jointUniforms([j, partner || zero, zero]) });
      } else {
        const soft = s.soft, J = { ...j, pose: soft ? [0, 0, 0, 1] : j.pose }, cast = s.casters.map((k) => poses[k]), k0 = s.casters[0], k1 = s.casters[1];
        g.use('hero', { ...base, ...this.eyeUniforms(c, looks, m), tTex: this.layerTex[i], uTexScale: [L.scale, 0], uFake, uSoft: soft ? [j.pose[0] * s.headGain, j.pose[1] * s.headGain, j.pose[2] * s.headGain, 1] : [0, 0, 0, 0],
          tA: this.layerTex[k0], tB: this.layerTex[k1], tGas: X.gas, tDisc: X.disc, tStars: X.stars, tWeave: X.weave, tEye: X.eye, tIris: X.iris, tAtlas: X.atlas, tShut: X.shut, tLand: X.land, tNear: X.near,
          tCosmos: this.cosmos.tex, uGate: m > 5.9 && m < 6.57 ? 1 : 0, ...this.look.hole, uAct: act, ...this.jointUniforms([J, cast[0] || zero, cast[1] || zero]) });
      }
      g.draw(S, w, h, sc);
    });
    const own = this.owner(); if (own >= 0 && !fake && !hide && !only && !this.bare) { const j = poses[own]; g.use('lander', { ...base, ...this.eyeUniforms(c, looks, m), tLand: X.land, tNear: X.near, tWeave: X.weave, tStars: X.stars, ...this.jointUniforms([j, zero, zero]) }); g.draw(S, w, h); }
    g.blend(null);
  }
  eyeUniforms(c, looks, m) {
    const s = this.scene, E = s.eyes, two = (f) => { const a = f(E[0]), b = E[1] ? f(E[1]) : a.map(() => 0); return [...a, ...b]; }, L = s.land;
    return { uEye: two((e) => [e.c[0], e.c[1], e.r, e.pupil]), uTall: [E[0].tall, E[1]?.tall || 1], uGaze: [...looks[0], ...(looks[1] || [0, 0])], uLidX: two((e) => [e.x0, e.dx]), uTop: two((e) => e.top), uBot: two((e) => e.bot), uShut: two((e) => e.shut),
      uGlint: s.glints.flat(), uEyeBox: s.eyeBox, uEyeTex: s.eyeScale, uWidth: s.atlasCell, uDisc: [s.disc.edge, s.disc.pupil, s.disc.size, s.disc.flat || 0], uShutBox: s.shutBox || [0, 0, 0, 0], uLandBox: s.landBox, uNearBox: s.nearBox, uMac: [this.plain ? 0 : 1, s.landScale], uPup: [...(E[0].po || [0, 0]), (s.disc.rim || [0])[0], 0], uTone: s.disc.tone || [1, 1, 1], uRim: (s.disc.rim || [0, 0, 0, 0, 0]).slice(1), uIrisW: 2 * E[0].r * c.z / 3264,
      uBlink: [c.blink, c.bounce, s.shutBox ? 1 : 0, s.shutBox && L.onEye >= 0 ? 1 - ramp(.2, .55, c.blink) : 1], uLand: [L.at[0], L.at[1], c.ls, this.tex.near ? 1 : 0], uLand2: [this.cfg.landing.size, this.cfg.landing.glow, Math.min(12, L.lines.length), L.star * this.cfg.landing.glow],
      uOwn: this.owner() < 0 ? 1 : 0, uLine: pad(L.lines, 12), uNode: pad(L.nodes, 8), uNodes: Math.min(8, L.nodes.length), uSkyTint: this.look.spark };
  }

  // 一帧 = 快门开着的这一小段时间里的几个瞬间取平均
  frame(i, { samples = null, t = null, ...opt } = {}) {
    const g = this.g, gl = g.gl, { w, h } = this, T = this.tl.T, time = t ?? i / this.fps, m = this.tl.stage(time), s60 = this.fps >= 50 ? 1 : 1.35;
    let n = samples ?? (m < 4.1 || m > 12.95 ? 1 : m < 5 ? 4 : m < 8 ? 6 : m < 10 ? 10 : 6); n = Math.max(1, Math.round(samples ? n : n * s60 * (this.cfg.export.quality ?? 1)));
    const shut = .48 / this.fps; let info; g.clear(this.sum);
    for (let k = 0; k < n; k++) {
      const ph = (2 * k + 1) / n - 1, a = ph * .5 * shut * (1 - .891 * ramp(6.88, 8.91, m) * ramp(10.73, 9.31, m));
      let tt = time + a; if (tt < 0) tt += T; if (tt >= T) tt -= T;
      info = this.moment(tt, opt); g.blend('add'); g.use('copy', { uRes: [w, h], tSrc: this.scene_.tex, uK: 1 / n }); g.draw(this.sum, w, h); g.blend(null);
    }
    g.mip(this.sum.tex);
    g.use('finish', { uRes: [w, h], uT: m, tSrc: this.sum.tex, uFin: opt.fake ? [0, 0, 0, 1] : this.look.finish, uFrame: i % this.frames, uScale: Math.max(1, w / 1440) }); g.draw(this.out, w, h);
    return info;
  }
  rgba() { const gl = this.g.gl, a = new Uint8Array(this.w * this.h * 4); gl.bindFramebuffer(gl.FRAMEBUFFER, this.out.fb); gl.readPixels(0, 0, this.w, this.h, gl.RGBA, gl.UNSIGNED_BYTE, a); return a; }
  yuv(buf) {
    const g = this.g, gl = g.gl, { w, h } = this, Y = w * h, C = Y / 4;
    this.yuvY ||= g.target(w / 4, h, false); this.yuvC ||= g.target(w / 4, h / 2, false);
    const out = buf || new Uint8Array(Y + 2 * C);
    g.blend(null); g.use('yuv', { uRes: [w, h], tSrc: this.out.tex, uPart: 0 }); g.draw(this.yuvY, w / 4, h); gl.readPixels(0, 0, w / 4, h, gl.RGBA, gl.UNSIGNED_BYTE, out.subarray(0, Y));
    g.set({ uPart: 1 }); g.draw(this.yuvC, w / 4, h / 2); gl.readPixels(0, 0, w / 4, h / 2, gl.RGBA, gl.UNSIGNED_BYTE, out.subarray(Y, Y + Y / 2)); // UV 交错，正好是 NV12
    return out;
  }
  show() { const g = this.g; g.blend(null); g.use('show', { uRes: [this.w, this.h], tSrc: this.out.tex }); g.draw(null, this.w, this.h); }
}
const pad = (list, n) => { const o = new Float32Array(n * 4); list.slice(0, n).forEach((v, i) => o.set(v.slice(0, 4), i * 4)); return o; };
