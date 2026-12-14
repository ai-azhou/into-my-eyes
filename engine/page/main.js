// 页面里能被命令行调用的动作
import { Film, cornea } from './film.js';
import { prepare } from './prep.js';
import { segment, mux, contact, pickEncoder, autoRate, soundFor, selfTest } from './export.js';
import { GL } from './gl.js';
import { HEAD, YUV } from './shaders-space.js';
import { wav } from './sound.js';
import { open, grab, toCanvas, canvas, matte, bbox, blur } from './imaging.js';
import { findEyes, refineEye, gridShot, candidateShot, markShot, doubts } from './mark-tools.js';

const emit = (o) => window.kitEmit?.(JSON.stringify(o));
export const base = new URL('../..', location.href).href.replace(/\/$/, ''); // .../<钥匙>
async function put(path, blob) { const r = await fetch(`${base}/${path}`, { method: 'PUT', body: blob }); if (!r.ok) throw new Error(`写不进 ${path}：${await r.text()}`); }
let film = null, film_ = null;
async function ready(scene, cfg, dir = 'work/scene') {
  if (!film) { const c = document.createElement('canvas'); document.body.append(c); film = new Film(c); await film.boot(`${base}/engine`); }
  const key = scene.stamp; if (film_ !== key) { await film.load(scene, cfg, `${base}/${dir}`); film_ = key; } else film.configure(cfg);
  return film;
}
const jpg = async (c, q = .92, type = 'image/jpeg') => c.convertToBlob({ type, quality: q });
function frameCanvas(f, w, h) { const px = f.rgba(), c = new OffscreenCanvas(f.w, f.h); c.getContext('2d').putImageData(new ImageData(new Uint8ClampedArray(px.buffer), f.w, f.h), 0, 0); if (!w || w === f.w) return c; const o = new OffscreenCanvas(w, h), x = o.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(c, 0, 0, w, h); return o; }

const actions = {
  ping: async () => 'ok',
  selftest: async () => selfTest(document.createElement('canvas'), GL, HEAD, YUV, put, base),
  prepare: async ({ cfg, files, out = 'work/scene' }) => prepare({ cfg, files, assets: `${base}/assets`, engine: `${base}/engine`, out, put }),
  // 出几张静帧：times 是秒
  stills: async ({ scene, cfg, times, width = 540, out, samples = null, opt = {} }) => {
    const f = await ready(scene, cfg); f.size(width, width * 16 / 9); const done = [];
    for (let i = 0; i < times.length; i++) { f.frame(Math.round(times[i] * f.fps), { t: times[i], samples, ...opt }); const p = `${out}${String(i).padStart(3, '0')}.jpg`; await put(p, await jpg(frameCanvas(f))); done.push(p); emit({ at: i + 1, of: times.length }); }
    return { done, T: f.tl.T, renderer: f.g.renderer };
  },
  encoder: async ({ width, fps, bitrate }) => { const h = width * 16 / 9, c = await pickEncoder(width, h, fps, bitrate ? bitrate * 1e6 : autoRate(width, fps)); return c && { ...c }; },
  segment: async ({ scene, cfg, from, to, enc, path, rest }) => { const f = await ready(scene, cfg); f.size(cfg.export.width, cfg.export.width * 16 / 9); return segment(f, { from, to, enc, path, put, emit, rest }); },
  info: async ({ scene, cfg }) => { const f = await ready(scene, cfg); return { T: f.tl.T, frames: f.frames, hold: f.hold, blinks: f.tl.blinks, xs: f.tl.xs, renderer: f.g.renderer }; },
  mux: async ({ scene, cfg, parts, out }) => { const f = await ready(scene, cfg); return mux({ tl: f.tl, cfg, w: cfg.export.width, h: cfg.export.width * 16 / 9, fps: f.fps, frames: f.frames, parts, base, put, out, tail: f.hold }); },
  contact: async ({ file, out, ...o }) => { const r = await contact(`${base}/${file}`, o); await put(out, await jpg(r.canvas, .88)); return { duration: r.duration, width: r.width, height: r.height }; },
  sound: async ({ scene, cfg, out }) => { const f = await ready(scene, cfg), ch = await soundFor(f.tl, cfg, base, f.hold); if (!ch) return { off: true }; await put(out, wav(ch)); const n = ch[0].length, k = Math.floor(n / 60), env = Array.from({ length: 60 }, (_, i) => { let s = 0; for (let j = 0; j < k; j += 7) s += ch[0][i * k + j] ** 2; return +Math.sqrt(s / (k / 7)).toFixed(4); }); let peak = 0; for (const c of ch) for (const v of c) peak = Math.max(peak, Math.abs(v)); return { sec: n / 48000, env, peak }; },
  // ---- 标记 ----
  faces: async ({ file }) => (await import('./face.js')).findFaces(`${base}/${file}`, base),
  doubts: async ({ file, marks, color, on }) => doubts(`${base}/${file}`, marks, color, { base, on }),
  find: async ({ file, out }) => { const r = await findEyes(`${base}/${file}`, base); if (out) await put(out, await jpg(await candidateShot(`${base}/${file}`, r.list))); return r; },
  refine: async ({ file, at }) => { const im = await open(`${base}/${file}`); return (await refineEye(im, ...at, .22)).map((v) => Math.round(v * 10) / 10); },
  grid: async ({ file, out, box }) => { await put(out, await jpg(await gridShot(`${base}/${file}`, box))); return true; },
  marks: async ({ file, scene, marks, out }) => { await put(out, await jpg(await markShot(`${base}/${file}`, scene, marks))); return true; },
  // 落点没标时给个默认：另一只眼睛的高光；只有一只眼睛就用它自己的高光
  spot: async ({ file, eye }) => { const im = await open(`${base}/${file}`), r = eye[2], W = 120, g = grab(im.b, W, W, [eye[0] - r, eye[1] - r, 2 * r, 2 * r]), all = []; let b = [-1, 0, 0]; for (let y = 4; y < W - 4; y++) for (let x = 4; x < W - 4; x++) { if (Math.hypot(x - 60, y - 60) > 54) continue; let v = 0; for (let j = -2; j <= 2; j++) for (let i = -2; i <= 2; i++) { const o = ((y + j) * W + x + i) * 4; v += Math.min(g.d[o], g.d[o + 1], g.d[o + 2]) / 25; } all.push(v); if (v - Math.hypot(x - 60, y - 60) * .16 > b[0]) b = [v - Math.hypot(x - 60, y - 60) * .16, x, y, v]; }
    all.sort((p, q) => p - q); if (b[3] - all[Math.floor(all.length * .8)] < 45) return [Math.round(eye[0] - r * .17), Math.round(eye[1] - r * .19)]; // 眼睛里没有高光：从瞳孔里靠左上的地方出来
    return [Math.round(eye[0] - r + b[1] / W * 2 * r), Math.round(eye[1] - r + b[2] / W * 2 * r)]; },
  // 裁出要发给生图模型的参考图
  refs: async ({ file, list }) => { const im = await open(`${base}/${file}`), done = []; for (const r of list) { let c; if (!r.box) { const k = Math.min(1, 2048 / Math.max(im.w, im.h)); c = toCanvas(grab(im.b, im.w * k, im.h * k)); } else { const W = r.box[2] >= r.box[3] ? 1536 : Math.round(1536 * r.box[2] / r.box[3]), H = Math.round(W * r.box[3] / r.box[2]), [o, x] = canvas(W, H); x.fillStyle = '#000'; x.fillRect(0, 0, W, H); const k = W / r.box[2]; x.drawImage(im.b, -r.box[0] * k, -r.box[1] * k, im.w * k, im.h * k); c = o; } await put(r.out, await c.convertToBlob({ type: 'image/png' })); done.push(r.out); } return done; },
  // 单独抠一张图
  cutout: async ({ file, out, additive }) => { const im = await open(`${base}/${file}`), g = grab(im.b, im.w, im.h), r = matte(g, { additive }); if (r.bad) return { bad: r.bad, how: r.how }; const b = bbox(g); if (!b) return { bad: '抠完什么都不剩', how: r.how }; await put(out, await toCanvas(g).convertToBlob({ type: 'image/png' })); return { how: r.how, cover: b.cover }; },
  // 哪里露了底：用一种不可能出现的颜色垫在最后面，看有没有透出来
  coverage: async ({ scene, cfg, times }) => { const f = await ready(scene, cfg); f.size(216, 384); f.bare = true; const bad = []; try { for (const t of times) { f.frame(0, { t, samples: 1, fake: false }); const gl = f.g.gl, a = new Float32Array(216 * 384 * 4); gl.bindFramebuffer(gl.FRAMEBUFFER, f.scene_.fb); gl.readPixels(0, 0, 216, 384, gl.RGBA, gl.FLOAT, a); let n = 0; for (let i = 0; i < a.length; i += 4) if (a[i] > 3 && a[i + 2] > 3) n++; if (n > 8) bad.push([+t.toFixed(2), +(n / 216 / 384 * 100).toFixed(2)]); } } finally { f.bare = false; } return bad; },
  // 近景大图贴得对不对：同一时刻贴和不贴各画一张，比两张的差。一大块颜色变了（边上就会看得见）、或者挪一挪反而更像（两个影子），就是没贴好
  patches: async ({ scene, cfg, times }) => {
    const f = await ready(scene, cfg), W = 216, H = 384, out = []; f.size(W, H); const keep = f.scene; f.scene = scene; const shot = (t, plain) => { f.plain = plain; f.frame(0, { t, samples: 1 }); const a = f.rgba(), L = new Float32Array(W * H); for (let i = 0; i < W * H; i++) L[i] = a[i * 4] * .3 + a[i * 4 + 1] * .59 + a[i * 4 + 2] * .11; return L; };
    const grad = (L) => { const g = new Float32Array(W * H); for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) { const i = y * W + x; g[i] = Math.min(40, Math.hypot(L[i + 1] - L[i - 1], L[i + W] - L[i - W])); } return g; };
    const like = (A, B, dx, dy, s) => { let a = 0, b = 0, c = 0, ma = 0, mb = 0, n = 0; const v = []; for (let y = 14; y < H - 14; y += 2) for (let x = 14; x < W - 14; x += 2) { const X = Math.round((x - W / 2) * s + W / 2 + dx), Y = Math.round((y - H / 2) * s + H / 2 + dy); if (X < 1 || Y < 1 || X >= W - 1 || Y >= H - 1) continue; const p = A[Y * W + X], q = B[y * W + x]; v.push(p, q); ma += p; mb += q; n++; } ma /= n; mb /= n; for (let i = 0; i < v.length; i += 2) { const p = v[i] - ma, q = v[i + 1] - mb; a += p * q; b += p * p; c += q * q; } return a / Math.sqrt(b * c + 1e-6); };
    try { for (const t of times) { const A = shot(t, true), B = shot(t, false), D = new Float32Array(W * H); let diff = 0; for (let i = 0; i < W * H; i++) { D[i] = B[i] - A[i]; diff += Math.abs(D[i]); } if (diff / W / H < .25) continue;
      const back = f.tl.stage(t) > 11.46, cam = f.tl.camera(t), Z = cam.z * cornea(cam.m), st = f.project(f.pointNow(t, back ? scene.land.at : scene.eyes[0].c), cam, Z), q = back ? [scene.land.at, scene.landBox] : [scene.eyes[0].c, scene.eyeBox], low = blur(D, W, H, 1, 3); let off = 0, n = 0; // 只看贴片边上那一圈：贴得准，那一圈里贴和不贴应该一模一样
      for (let y = 2; y < H - 2; y++) for (let x = 2; x < W - 2; x++) { const u = (q[0][0] + (x / W - .5 - st[0]) * 3264 / Z - q[1][0]) / q[1][2], v = (q[0][1] + ((y - H / 2) / W - st[1]) * 3264 / Z - q[1][1]) / q[1][3], e = Math.max(Math.abs(u - .5), Math.abs(v - .5)); if (e < .36 || e > .52) continue; n++; if (Math.abs(low[y * W + x]) > 12) off++; } off = n > 200 ? off / n : 0;
      const GA = grad(A), GB = grad(B), zero = like(GA, GB, 0, 0, 1); let best = [zero, 0, 0, 1]; for (const s of [.8, .87, .93, 1, 1.07, 1.15, 1.25]) for (let dy = -12; dy <= 12; dy += 3) for (let dx = -12; dx <= 12; dx += 3) { const v = like(GA, GB, dx, dy, s); if (v > best[0]) best = [v, dx, dy, s]; }
      const ghost = best[0] - zero > .07 && best[0] > .32 && (Math.hypot(best[1], best[2]) > 2 || best[3] !== 1); out.push({ t: +t.toFixed(2), off: +off.toFixed(4), zero: +zero.toFixed(3), best: best.map((v) => +v.toFixed(3)), edge: off > .05, ghost }); } } finally { f.plain = false; f.scene = keep; } return out; },
  // 一小段低清视频，看动作用
  clip: async ({ scene, cfg, from, to, width = 360, fps = 30, out, fake = false }) => { const c2 = structuredClone(cfg); c2.export = { ...c2.export, width, fps }; const f = await ready(scene, c2); f.size(width, width * 16 / 9); const { Muxer, ArrayBufferTarget } = await import('../vendor/mp4-muxer.mjs'); const enc = await pickEncoder(width, width * 16 / 9, fps, 5e6); if (!enc) return null; const n = Math.round((to - from) * fps), m = new Muxer({ target: new ArrayBufferTarget(), fastStart: 'in-memory', video: { codec: 'avc', width, height: width * 16 / 9, frameRate: fps } }), list = []; let meta = null; const e = new VideoEncoder({ output: (c, x) => { const d = new Uint8Array(c.byteLength); c.copyTo(d); list.push([c.type, c.timestamp, d]); meta ||= x?.decoderConfig; }, error: () => {} }); e.configure(enc);
    for (let i = 0; i < n; i++) { f.frame(i, { t: from + i / fps, samples: 2, fake }); const v = new VideoFrame(f.yuv(), { format: 'NV12', codedWidth: f.w, codedHeight: f.h, timestamp: Math.round(i * 1e6 / fps), colorSpace: { primaries: 'bt709', transfer: 'bt709', matrix: 'bt709', fullRange: false } }); e.encode(v, { keyFrame: i % 30 === 0 }); v.close(); if (i % 10 === 0) emit({ at: i, of: n }); }
    await e.flush(); e.close(); list.forEach(([t, ts, d], i) => m.addVideoChunkRaw(d, t, ts, Math.round(1e6 / fps), i ? undefined : { decoderConfig: { ...meta, colorSpace: { primaries: 'bt709', transfer: 'bt709', matrix: 'bt709', fullRange: false } } })); m.finalize(); await put(out, new Blob([m.target.buffer], { type: 'video/mp4' })); return { frames: n }; },
  // 预览图：一行「改之前」，一行「现在」
  sheet: async ({ scene, rows, times, cell = 300, out, head = [] }) => {
    const H = Math.round(cell * 16 / 9), pad = 34, c = new OffscreenCanvas(times[0].length * cell, rows.length * (H + pad)), x = c.getContext('2d'); x.fillStyle = '#12161b'; x.fillRect(0, 0, c.width, c.height);
    for (let r = 0; r < rows.length; r++) { const f = await ready(scene, rows[r].cfg); const fw = [360, 540, 720].find((v) => v >= cell * 1.5) || 720; f.size(fw, fw * 16 / 9); x.fillStyle = '#f2f4f6'; x.font = 'bold 20px sans-serif'; x.fillText(rows[r].label, 10, r * (H + pad) + 24); f.plain = !!rows[r].plain; for (let i = 0; i < times[r].length; i++) { f.frame(i, { t: times[r][i], ...(rows[r].opt || {}) }); x.drawImage(frameCanvas(f, cell, H), i * cell, r * (H + pad) + pad); emit({ at: i, of: times[r].length }); } f.plain = false; }
    await put(out, await jpg(c, .9)); return { w: c.width, h: c.height }; },
  // 两套参数差多少：同一段戏里取几帧，量平均差、最亮、最暗
  probe: async ({ scene, a, b, marks: ms }) => { const f = await ready(scene, a), px = []; const go = (cfg) => { f.configure(cfg); f.size(216, 384); return ms.map((m) => { const t = Math.min(f.tl.T - .01, f.tl.real(m)); f.frame(0, { t, samples: 2 }); return f.rgba(); }); }; const A = go(a), B = go(b); return ms.map((m, i) => { let d = 0, w = 0, l = 0; const x = A[i], y = B[i]; for (let k = 0; k < x.length; k += 4) { d += Math.abs(x[k] - y[k]) + Math.abs(x[k + 1] - y[k + 1]) + Math.abs(x[k + 2] - y[k + 2]); const v = y[k] * .3 + y[k + 1] * .6 + y[k + 2] * .1; l += v; if (v > 245) w++; } const n = x.length / 4; return { m, diff: +(d / n / 3).toFixed(2), white: +(w / n).toFixed(3), lum: +(l / n).toFixed(1) }; }); },
  // 动作的量：发梢、耳朵、身体相对脸走了多少（画面宽的百分之几）
  motion: async ({ scene, cfg, from = 0, to }) => { const f = await ready(scene, cfg), out = []; const hero = scene.heroIndex; scene.layers.forEach((L, i) => { if (i === hero || L.kind === 'dust') return; let a = 1e9, b = -1e9; for (let t = from; t < to; t += 1 / 30) { const p = f.rig.at(i, t, new Float32Array(13)), h = f.heroPose(t), v = p[0] + p[8] - h[0]; a = Math.min(a, v); b = Math.max(b, v); } out.push([L.name, +((b - a) / 3264 * 100).toFixed(1)]); }); return out; },
};
window.kit = { call: async (name, arg) => { try { if (!actions[name]) throw new Error(`没有动作 ${name}`); return await actions[name](arg); } catch (e) { return { __error: e.message || String(e), code: e.code, stack: e.stack }; } }, actions, ready, put, base, emit, frameCanvas, jpg, Film };
