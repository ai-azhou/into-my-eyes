// 图片的像素活：读、缩放、抠底、对位、补洞。图一律是 { w, h, d }，d 是没乘透明度的 RGBA
import { ramp, clamp } from './timeline.js';

export function canvas(w, h) { const c = new OffscreenCanvas(w, h), x = c.getContext('2d', { willReadFrequently: true, colorSpace: 'srgb' }); x.imageSmoothingQuality = 'high'; return [c, x]; }
export async function open(url) {
  const r = await fetch(url); if (!r.ok) throw Object.assign(new Error('读不到文件'), { code: 'missing' });
  const blob = await r.blob(); const head = new Uint8Array(await blob.slice(0, 16).arrayBuffer());
  const kind = head[0] === 0x89 && head[1] === 0x50 ? 'png' : head[0] === 0xff && head[1] === 0xd8 ? 'jpg' : String.fromCharCode(...head.slice(8, 12)) === 'WEBP' ? 'webp' : 'other';
  let b; try { b = await createImageBitmap(blob); } catch { throw Object.assign(new Error('打不开，不是正常的图片文件'), { code: 'broken' }); }
  return { b, w: b.width, h: b.height, kind };
}
// 从位图里取一块，缩放到 w×h
export function grab(b, w, h, src = [0, 0, b.width, b.height]) {
  w = Math.max(1, Math.round(w)); h = Math.max(1, Math.round(h)); const [, x] = canvas(w, h);
  // 缩小很多时分级缩，不闪不糊
  let s = b, r = src; let kw = src[2] / w;
  while (kw > 2.2) { const tw = Math.ceil(r[2] / 2), th = Math.ceil(r[3] / 2), [c2, x2] = canvas(tw, th); x2.drawImage(s, r[0], r[1], r[2], r[3], 0, 0, tw, th); s = c2; r = [0, 0, tw, th]; kw = tw / w; }
  x.drawImage(s, r[0], r[1], r[2], r[3], 0, 0, w, h); return { w, h, d: x.getImageData(0, 0, w, h).data };
}
export function toCanvas(im) { const [c, x] = canvas(im.w, im.h); x.putImageData(new ImageData(im.d, im.w, im.h), 0, 0); return c; }
export async function encode(im, q = .95) { return toCanvas(im).convertToBlob({ type: 'image/webp', quality: q }); }
export const blank = (w, h) => ({ w, h, d: new Uint8ClampedArray(w * h * 4) });

// 取样（双线性，越界夹住），o 是 4 个数
export function sample(im, x, y, o) {
  const { w, h, d } = im; x = clamp(x - .5, 0, w - 1.001); y = clamp(y - .5, 0, h - 1.001); const i = x | 0, j = y | 0, f = x - i, g = y - j, p = (j * w + i) * 4, q = p + w * 4;
  const a = (1 - f) * (1 - g), b = f * (1 - g), c = (1 - f) * g, e = f * g; for (let k = 0; k < 4; k++) o[k] = d[p + k] * a + d[p + 4 + k] * b + d[q + k] * c + d[q + 4 + k] * e; return o;
}
// 平面浮点图 { w, h, n, a } 的模糊：三遍盒子约等于高斯
export function blur(src, w, h, n, r) {
  r = Math.max(1, Math.round(r)); let a = src, b = new Float32Array(src.length);
  for (let pass = 0; pass < 3; pass++) {
    for (let c = 0; c < n; c++) for (let y = 0; y < h; y++) { // 横
      const o = y * w * n + c; let s = 0; for (let k = -r; k <= r; k++) s += a[o + clamp(k, 0, w - 1) * n];
      for (let x = 0; x < w; x++) { b[o + x * n] = s / (2 * r + 1); s += a[o + Math.min(w - 1, x + r + 1) * n] - a[o + Math.max(0, x - r) * n]; } }
    if (a === src) a = new Float32Array(src.length);
    for (let c = 0; c < n; c++) for (let x = 0; x < w; x++) { // 竖
      const o = x * n + c, W = w * n; let s = 0; for (let k = -r; k <= r; k++) s += b[o + clamp(k, 0, h - 1) * W];
      for (let y = 0; y < h; y++) { a[o + y * W] = s / (2 * r + 1); s += b[o + Math.min(h - 1, y + r + 1) * W] - b[o + Math.max(0, y - r) * W]; } }
  }
  return a;
}
// 拉推补洞：rgb 乘了权重，wt 是权重。已知的地方往未知的地方平滑地铺
export function pushPull(rgb, wt, w, h, n = 3) {
  const L = [{ c: rgb, a: wt, w, h }];
  while (L[L.length - 1].w > 1 || L[L.length - 1].h > 1) {
    const p = L[L.length - 1], W = Math.max(1, (p.w + 1) >> 1), H = Math.max(1, (p.h + 1) >> 1), c = new Float32Array(W * H * n), a = new Float32Array(W * H), k = new Float32Array(W * H);
    for (let y = 0; y < p.h; y++) for (let x = 0; x < p.w; x++) { const i = y * p.w + x, o = (y >> 1) * W + (x >> 1); a[o] += p.a[i]; k[o]++; for (let j = 0; j < n; j++) c[o * n + j] += p.c[i * n + j]; }
    for (let o = 0; o < W * H; o++) { const s = Math.min(1, a[o]) / Math.max(1e-6, a[o]); for (let j = 0; j < n; j++) c[o * n + j] *= s; a[o] = Math.min(1, a[o]); }
    L.push({ c, a, w: W, h: H });
  }
  for (let l = L.length - 2; l >= 0; l--) {
    const p = L[l], q = L[l + 1], v = new Float32Array(n);
    for (let y = 0; y < p.h; y++) for (let x = 0; x < p.w; x++) {
      const i = y * p.w + x; if (p.a[i] >= .999) continue;
      const fx = clamp((x + .5) / 2 - .5, 0, q.w - 1), fy = clamp((y + .5) / 2 - .5, 0, q.h - 1), a = fx | 0, b = fy | 0, A = Math.min(q.w - 1, a + 1), B = Math.min(q.h - 1, b + 1), f = fx - a, g = fy - b;
      const W = [(1 - f) * (1 - g), f * (1 - g), (1 - f) * g, f * g], I = [b * q.w + a, b * q.w + A, B * q.w + a, B * q.w + A]; v.fill(0);
      for (let k = 0; k < 4; k++) for (let j = 0; j < n; j++) v[j] += W[k] * q.c[I[k] * n + j];
      for (let j = 0; j < n; j++) p.c[i * n + j] += (1 - p.a[i]) * v[j]; p.a[i] = 1;
    }
  }
  return L[0].c;
}

// ---- 抠底 ----
const CHECK = '画出来的假棋盘格';
export function matte(im, { additive = false, opaque = false } = {}) {
  const { w, h, d } = im, n = w * h; let soft = 0, haze = 0;
  for (let i = 3; i < d.length; i += 4) { if (d[i] < 250) soft++; if (d[i] > 2 && d[i] < 30) haze++; }
  if (opaque) { if (soft / n > .02) return { im, how: 'alpha', holes: soft / n }; return { im, how: 'solid' }; }
  if (additive) {
    if (soft / n > .02) { for (let i = 0; i < d.length; i += 4) { const a = d[i + 3] / 255; d[i] *= a; d[i + 1] *= a; d[i + 2] *= a; } }
    const m = borderColor(im); if (soft / n <= .02 && Math.max(...m.c) > 40) return { im, how: 'solid', bad: '这一层要纯黑底，现在的底不是黑的' };
    for (let i = 0; i < d.length; i += 4) { const lo = soft / n > .02 ? 0 : 9; let m2 = 0; for (let k = 0; k < 3; k++) { d[i + k] = Math.max(0, d[i + k] - lo) * 255 / (255 - lo); m2 = Math.max(m2, d[i + k]); } const a = m2; if (a > 0) for (let k = 0; k < 3; k++) d[i + k] = d[i + k] * 255 / a; d[i + 3] = a; }
    return { im, how: soft / n > .02 ? 'alpha' : 'black' };
  }
  if (soft / n > .02) {
    if (haze / n > .12) for (let i = 3; i < d.length; i += 4) d[i] = clamp((d[i] - 22) * 255 / 233, 0, 255);
    return { im, how: 'alpha', haze: haze / n > .12 };
  }
  const ck = checker(im); if (ck) return { im, how: 'checker', bad: CHECK };
  const { c, share } = borderColor(im); if (share < .5) return { im, how: 'solid', bad: '整张都是实心的，没有把别的东西去掉' };
  const green = c[1] > c[0] + 45 && c[1] > c[2] + 45, pink = c[0] > c[1] + 60 && c[2] > c[1] + 60;
  if (green || pink) {
    const key = green ? (r, g, b) => g - Math.max(r, b) : (r, g, b) => Math.min(r, b) - g, top = key(...c);
    for (let i = 0; i < d.length; i += 4) {
      const k = key(d[i], d[i + 1], d[i + 2]) / top, a = 1 - ramp(.06, .86, k);
      if (a > .004) for (let j = 0; j < 3; j++) d[i + j] = clamp((d[i + j] - (1 - a) * c[j]) / a, 0, 255);
      if (green) d[i + 1] = Math.min(d[i + 1], Math.max(d[i], d[i + 2]) * 1.02 + 3); else { const m = d[i + 1] * 1.05 + 6; if (a < .98) { d[i] = Math.min(d[i], m + 40); d[i + 2] = Math.min(d[i + 2], m + 40); } }
      d[i + 3] = a * 255;
    }
    return { im, how: green ? 'green' : 'pink' };
  }
  // 纯色底（白、黑、灰）：只从画面边缘往里找连着的底，主体里面同色的地方不会被挖空
  const dist = new Uint8Array(n); for (let i = 0; i < n; i++) dist[i] = Math.min(255, Math.max(Math.abs(d[i * 4] - c[0]), Math.abs(d[i * 4 + 1] - c[1]), Math.abs(d[i * 4 + 2] - c[2])));
  const bg = new Uint8Array(n), st = new Int32Array(n); let sp = 0; const T = 16;
  const push = (i) => { if (!bg[i] && dist[i] < T) { bg[i] = 1; st[sp++] = i; } };
  for (let x = 0; x < w; x++) { push(x); push((h - 1) * w + x); } for (let y = 0; y < h; y++) { push(y * w); push(y * w + w - 1); }
  while (sp) { const i = st[--sp], x = i % w; if (x) push(i - 1); if (x < w - 1) push(i + 1); if (i >= w) push(i - w); if (i < n - w) push(i + w); }
  const R = Math.max(2, Math.round(w / 500)), edge = new Float32Array(n); for (let i = 0; i < n; i++) edge[i] = bg[i]; const near = blur(edge, w, h, 1, R);
  for (let i = 0; i < n; i++) { let a = bg[i] ? 0 : near[i] > .02 ? clamp((dist[i] - 6) / 70) : 1; const o = i * 4; if (a > .01 && a < 1) for (let j = 0; j < 3; j++) d[o + j] = clamp((d[o + j] - (1 - a) * c[j]) / a, 0, 255); d[o + 3] = a * 255; }
  return { im, how: Math.max(...c) < 40 ? 'black' : Math.min(...c) > 215 ? 'white' : 'plain' };
}
function borderColor({ w, h, d }) {
  const B = Math.max(1, Math.round(Math.min(w, h) * .012)), px = []; const step = Math.max(1, Math.round(w / 400));
  for (let y = 0; y < h; y += step) for (let x = 0; x < w; x += step) if (x < B || y < B || x >= w - B || y >= h - B) { const o = (y * w + x) * 4; px.push([d[o], d[o + 1], d[o + 2]]); }
  const bin = new Map(); for (const p of px) { const k = (p[0] >> 4) * 256 + (p[1] >> 4) * 16 + (p[2] >> 4); const e = bin.get(k) || [0, 0, 0, 0]; e[0]++; for (let j = 0; j < 3; j++) e[j + 1] += p[j]; bin.set(k, e); }
  const best = [...bin.values()].sort((a, b) => b[0] - a[0])[0], c = [1, 2, 3].map((j) => best[j] / best[0]);
  return { c, share: px.filter((p) => Math.max(Math.abs(p[0] - c[0]), Math.abs(p[1] - c[1]), Math.abs(p[2] - c[2])) < 22).length / px.length };
}
function checker({ w, h, d }) { // 沿几行看：只有两种灰，并且一格一格有规律地换
  let hit = 0, all = 0;
  for (const fy of [.01, .03, .05, .95, .97, .99]) {
    const y = Math.min(h - 1, Math.floor(h * fy)), v = []; for (let x = 0; x < w; x++) { const o = (y * w + x) * 4; if (Math.max(d[o], d[o + 1], d[o + 2]) - Math.min(d[o], d[o + 1], d[o + 2]) > 14) v.push(-1); else v.push(d[o]); }
    const ok = v.filter((q) => q >= 0); if (ok.length < w * .5) continue; all++;
    const s = [...ok].sort((a, b) => a - b), lo = s[Math.floor(s.length * .2)], hi = s[Math.floor(s.length * .8)]; if (hi - lo < 12) continue;
    const mid = (lo + hi) / 2, runs = []; let k = 1; const near = ok.filter((q) => Math.abs(q - lo) < 12 || Math.abs(q - hi) < 12).length / ok.length;
    for (let x = 1; x < ok.length; x++) { if ((ok[x] > mid) === (ok[x - 1] > mid)) k++; else { runs.push(k); k = 1; } }
    if (runs.length < 6) continue; runs.sort((a, b) => a - b); const med = runs[runs.length >> 1]; if (near > .72 && med >= 3 && runs.filter((r) => Math.abs(r - med) <= Math.max(2, med * .25)).length / runs.length > .6) hit++;
  }
  return all >= 2 && hit >= Math.max(2, all * .5);
}

// ---- 对位：找到让这一层和原图最贴的 平移 + 大小 ----
export function reduce(im, W) { // 乘了透明度的缩小版 Float32 RGBA
  const c = toCanvas(im), H = Math.max(1, Math.round(im.h * W / im.w)), g = grab(c, W, H), a = new Float32Array(W * H * 4);
  for (let i = 0; i < W * H; i++) { const q = g.d[i * 4 + 3] / 255; a[i * 4] = g.d[i * 4]; a[i * 4 + 1] = g.d[i * 4 + 1]; a[i * 4 + 2] = g.d[i * 4 + 2]; a[i * 4 + 3] = q; } return { w: W, h: H, a };
}
// front：已经放好的前面几层盖住了哪里（Float32，和 master 同大小比例）。被盖住的地方不拿来比
export function register(layer, master, { range = .045, scales = [.95, .97, .985, 1, 1.015, 1.03, 1.05], front = null } = {}) {
  let best = { x: 0, y: 0, s: 1, cost: Infinity }, zero = null, seen = 0; const none = { x: 0, y: 0, s: 1, gain: 0, skip: true };
  const run = (W, cands) => {
    const L = reduce(layer, W), M = reduce(master, W), pts = [], cx = W / 2, cy = L.h / 2, F = front ? (x, y) => front.a[Math.min(front.h - 1, (y * front.w / W) | 0) * front.w + Math.min(front.w - 1, (x * front.w / W) | 0)] : () => 0;
    let all = 0; for (let y = 1; y < L.h - 1; y++) for (let x = 1; x < W - 1; x++) { const i = (y * W + x) * 4; if (L.a[i + 3] > .85) { all++; if (F(x, y) < .3) { const g = Math.abs(L.a[i + 5] - L.a[i - 3]) + Math.abs(L.a[i + W * 4 + 1] - L.a[i - W * 4 + 1]); pts.push(x, y, L.a[i], L.a[i + 1], L.a[i + 2], 1 + Math.min(5, g / 8)); } } }
    const n0 = pts.length / 6; seen = n0 / Math.max(1, all); if (n0 < 70 || n0 < all * .015) return null; const step = Math.max(1, Math.round(n0 / 9000)), out = [];
    for (const c of cands) {
      let s = 0, n = 0; for (let k = 0; k < pts.length; k += 6 * step) {
        const w = pts[k + 5], xi = Math.round((pts[k] - cx) * c.s + cx + c.x * W), yi = Math.round((pts[k + 1] - cy) * c.s + cy + c.y * W); n += w;
        if (xi < 0 || yi < 0 || xi >= W || yi >= M.h) { s += 34 * w; continue; } const i = (yi * W + xi) * 4; if (M.a[i + 3] < .3) { s += 46 * w; continue; } if (F(xi, yi) > .3) { s += 20 * w; continue; }
        s += w * Math.min(46, (Math.abs(M.a[i] - pts[k + 2]) + Math.abs(M.a[i + 1] - pts[k + 3]) + Math.abs(M.a[i + 2] - pts[k + 4])) / 3); }
      out.push({ ...c, cost: s / n + 40 * Math.hypot(c.x, c.y) + 20 * Math.abs(c.s - 1) });
    } return out.sort((a, b) => a.cost - b.cost); };
  const id = { x: 0, y: 0, s: 1, id: 1 }, R = 160, K = Math.round(range * R), cand = [id]; for (const s of scales) for (let y = -K; y <= K; y++) for (let x = -K; x <= K; x++) cand.push({ x: x / R, y: y / R, s });
  const a = run(R, cand); if (!a) return none; best = a[0];
  for (const [W, span, ds] of [[480, 1.2 / 160, .008], [1200, 1.2 / 480, .002]]) { const c = [id]; for (let j = -3; j <= 3; j++) for (let i = -3; i <= 3; i++) for (const q of [-1, 0, 1]) c.push({ x: best.x + i * span / 3, y: best.y + j * span / 3, s: best.s + q * ds }); const r = run(W, c); if (!r) return none; best = r.find((v) => !v.id); zero = r.find((v) => v.id).cost; }
  const gain = (zero - best.cost) / Math.max(1, zero); return { x: best.x, y: best.y, s: best.s, cost: best.cost, zero, gain, seen, sure: zero > 5 && zero - best.cost > 1.6 && best.cost < 15 && gain > .16 + 7 * Math.hypot(best.x, best.y) + 5 * Math.abs(best.s - 1) && Math.abs(best.s - 1) < .055 };
}
export function shift(im, r) { const c = toCanvas(im), [o, x] = canvas(im.w, im.h); x.setTransform(r.s, 0, 0, r.s, im.w / 2 * (1 - r.s) + r.x * im.w, im.h / 2 * (1 - r.s) + r.y * im.w); x.drawImage(c, 0, 0); return { w: im.w, h: im.h, d: x.getImageData(0, 0, im.w, im.h).data, c: o }; }
export function bbox({ w, h, d }, t = 8) {
  let x0 = w, y0 = h, x1 = -1, y1 = -1, n = 0, full = 0, any = 0; for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const a = d[(y * w + x) * 4 + 3]; if (a > t) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; if (a > 127) n++; if (a > 250) full++; any++; } }
  return x1 < 0 ? null : { x: x0, y: y0, w: x1 - x0 + 1, h: y1 - y0 + 1, cover: n / (w * h), full: full / (w * h), any };
}
export function crop(im, b) { const o = blank(b.w, b.h); for (let y = 0; y < b.h; y++) o.d.set(im.d.subarray(((y + b.y) * im.w + b.x) * 4, ((y + b.y) * im.w + b.x + b.w) * 4), y * b.w * 4); return o; }

// 放大以后把边缘收紧：沿亮度梯度往两边推（冲击滤波），再平滑锯齿。给没有近景大图的人用
export function sharpenUp(im, rounds = 5, zoom = 3) { // zoom：放大了多少倍，越大抹得越开，原来的像素格才不会露出来
  const { w, h } = im; let a = new Float32Array(w * h * 3); for (let i = 0; i < w * h; i++) for (let k = 0; k < 3; k++) a[i * 3 + k] = im.d[i * 4 + k];
  const rad = Math.max(1, Math.round(zoom * .9)), push = Math.min(1.4, .5 + zoom * .05); if (zoom > 1.5) a = blur(a, w, h, 3, Math.max(1, Math.round(zoom * .5)));
  for (let r = 0; r < rounds; r++) {
    const L = new Float32Array(w * h); for (let i = 0; i < w * h; i++) L[i] = a[i * 3] * .3 + a[i * 3 + 1] * .59 + a[i * 3 + 2] * .11; const G = blur(L, w, h, 1, rad), o = new Float32Array(a);
    for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) { const i = y * w + x, gx = (G[i + 1] - G[i - 1]) / 2, gy = (G[i + w] - G[i - w]) / 2, m = Math.hypot(gx, gy); if (m < .35 / rad) continue;
      const lap = G[i + 1] + G[i - 1] + G[i + w] + G[i - w] - 4 * G[i], s = -Math.sign(lap) * Math.min(1, Math.abs(lap) * 2.2 * rad * rad) * Math.min(1, m * rad / 3) * push, nx = gx / m * s, ny = gy / m * s, X = clamp(x + nx, 0, w - 1.01), Y = clamp(y + ny, 0, h - 1.01), xi = X | 0, yi = Y | 0, f = X - xi, g = Y - yi, p = (yi * w + xi) * 3;
      for (let k = 0; k < 3; k++) o[i * 3 + k] = (a[p + k] * (1 - f) + a[p + 3 + k] * f) * (1 - g) + (a[p + w * 3 + k] * (1 - f) + a[p + w * 3 + 3 + k] * f) * g; }
    a = o;
  }
  if (zoom > 3) a = blur(a, w, h, 3, Math.max(1, Math.round(zoom * .16)));
  const out = blank(w, h); for (let i = 0; i < w * h; i++) { for (let k = 0; k < 3; k++) out.d[i * 4 + k] = a[i * 3 + k]; out.d[i * 4 + 3] = 255; } return out;
}
// 让近景大图的大块明暗和颜色跟原图那一块一致（只动低频，细节不碰）
// 近景大图常常整体偏亮、偏红。差得多的时候先按明暗分布把整张压成原图的调子，再一片片地对
export function matchWhole(big, ref) {
  const W = 320, H = Math.max(8, Math.round(W * big.h / big.w)), px = (im) => { const g = grab(toCanvas(im), W, H), v = new Float32Array(W * H * 3); for (let i = 0; i < W * H; i++) for (let k = 0; k < 3; k++) v[i * 3 + k] = g.d[i * 4 + k]; return blur(v, W, H, 3, 2); }, a = px(big), b = px(ref); let e = 0; for (let i = 0; i < a.length; i++) e += Math.abs(a[i] - b[i]); if (e / a.length < 15) return { im: big, was: e / a.length };
  const K = 24, T = [0, 1, 2].map((k) => { const s = (v) => { const o = new Float32Array(W * H); for (let i = 0; i < W * H; i++) o[i] = v[i * 3 + k]; return o.sort(); }, A = s(a), B = s(b), q = Array.from({ length: K + 1 }, (_, i) => { const j = Math.min(W * H - 1, Math.round((.005 + .99 * i / K) * (W * H - 1))); return [A[j], B[j]]; }), lut = new Float32Array(256); for (let v = 0; v < 256; v++) { let i = 0; while (i < K - 1 && q[i + 1][0] < v) i++; const [x0, y0] = q[i], [x1, y1] = q[i + 1]; lut[v] = v <= q[0][0] ? q[0][1] * v / Math.max(1, q[0][0]) : v >= q[K][0] ? q[K][1] + (255 - q[K][1]) * ((v - q[K][0]) / Math.max(1, 255 - q[K][0])) ** 1.3 : y0 + (y1 - y0) * clamp((v - x0) / Math.max(.5, x1 - x0)); } return blur(lut, 256, 1, 1, 3); }), out = blank(big.w, big.h);
  for (let i = 0; i < big.w * big.h; i++) { for (let k = 0; k < 3; k++) out.d[i * 4 + k] = T[k][big.d[i * 4 + k]]; out.d[i * 4 + 3] = big.d[i * 4 + 3]; } return { im: out, was: e / a.length };
}
export function matchTone(big, ref, r = .03, skipSpots = false) {
  const W = 320, H = Math.max(8, Math.round(W * big.h / big.w)), a = grab(toCanvas(big), W, H), b = grab(toCanvas(ref), W, H), D = new Float32Array(W * H * 3); for (let i = 0; i < W * H; i++) for (let k = 0; k < 3; k++) D[i * 3 + k] = b.d[i * 4 + k] - a.d[i * 4 + k];
  let S; if (!skipSpots) S = blur(D, W, H, 3, Math.max(2, r * W));
  else { // 原图里的亮点、亮线不算进平均色
    const L = new Float32Array(W * H), w = new Float32Array(W * H); for (let i = 0; i < W * H; i++) L[i] = b.d[i * 4] * .3 + b.d[i * 4 + 1] * .59 + b.d[i * 4 + 2] * .11; const g = blur(L, W, H, 1, W * .05); for (let i = 0; i < W * H; i++) w[i] = L[i] - g[i] > 7 ? 1 : 0; const wide = blur(w, W, H, 1, 3); for (let i = 0; i < W * H; i++) { w[i] = wide[i] > .06 ? 0 : 1; for (let k = 0; k < 3; k++) D[i * 3 + k] *= w[i]; } S = blur(pushPull(D, w, W, H), W, H, 3, Math.max(2, r * W)); }
  const out = blank(big.w, big.h);
  for (let y = 0; y < big.h; y++) for (let x = 0; x < big.w; x++) { const fx = clamp((x + .5) * W / big.w - .5, 0, W - 1.01), fy = clamp((y + .5) * H / big.h - .5, 0, H - 1.01), i = fx | 0, j = fy | 0, f = fx - i, g = fy - j, p = (j * W + i) * 3, q = p + W * 3, o = (y * big.w + x) * 4; for (let k = 0; k < 3; k++) out.d[o + k] = big.d[o + k] + (S[p + k] * (1 - f) + S[p + 3 + k] * f) * (1 - g) + (S[q + k] * (1 - f) + S[q + 3 + k] * f) * g; out.d[o + 3] = 255; }
  return out;
}
