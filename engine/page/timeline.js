// 时间轴：镜头、头部动作、头发摆链。全部按秒算，页面和命令行都能用。
// 「剧本时间」m 是写好的那条 14.98 秒的戏；用户改每段几秒，只改「真实时间 t → 剧本时间 m」的对应关系。
export const STORY = 899 / 60;
export const SEGMENTS = [
  ['opening', 2.9], ['look', 3.5], ['push', 5.5], ['iris', 6.9], ['blackhole', 8.6], ['through', 9.9], ['nebula', 11.5], ['back', STORY]];
const PI2 = Math.PI * 2;
export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const ramp = (a, b, x) => { const u = clamp((x - a) / (b - a)); return u * u * (3 - 2 * u); };
export const step5 = (a, b, x) => { const u = clamp((x - a) / (b - a)); return u * u * u * (10 + u * (6 * u - 15)); };

// 单调三次插值：经过每个点，不过冲，速度连续
export function pchip(xs, ys) {
  const n = xs.length, h = [], d = [], m = new Array(n).fill(0);
  for (let i = 0; i < n - 1; i++) { h[i] = xs[i + 1] - xs[i]; d[i] = (ys[i + 1] - ys[i]) / h[i]; }
  for (let i = 1; i < n - 1; i++) if (d[i - 1] * d[i] > 0) {
    const a = 2 * h[i] + h[i - 1], b = h[i] + 2 * h[i - 1]; m[i] = (a + b) / (a / d[i - 1] + b / d[i]); }
  const edge = (h0, h1, d0, d1) => {
    let v = ((2 * h0 + h1) * d0 - h0 * d1) / (h0 + h1);
    if (Math.sign(v) !== Math.sign(d0)) v = 0; else if (Math.sign(d0) !== Math.sign(d1) && Math.abs(v) > 3 * Math.abs(d0)) v = 3 * d0;
    return v; };
  m[0] = n > 2 ? edge(h[0], h[1], d[0], d[1]) : d[0]; m[n - 1] = n > 2 ? edge(h[n - 2], h[n - 3], d[n - 2], d[n - 3]) : d[0];
  return (x) => {
    let i = 0; while (i < n - 2 && x > xs[i + 1]) i++;
    const u = clamp((x - xs[i]) / h[i]), u2 = u * u, u3 = u2 * u;
    return ys[i] * (1 - 3 * u2 + 2 * u3) + ys[i + 1] * (3 * u2 - 2 * u3) + h[i] * (m[i] * (u - 2 * u2 + u3) + m[i + 1] * (u3 - u2)); };
}

const K_IN = [[0, 1.044], [.65, 1.052], [1.95, 1.116], [2.95, 1.224], [3.48, 1.358], [4.12, 2.04], [4.85, 4.58], [5.52, 9.36], [6.37, 16.85], [7.36, 24.5], [8.08, 32.5], [8.63, 46.5], [9.24, 106], [9.87, 310], [10.8, 1220], [11.56, 4680]];
const K_OUT = [[11.46, 106], [11.74, 65], [12.23, 20], [12.78, 6.14], [13.4, 2.22], [14.06, 1.31], [14.58, 1.084], [STORY, 1.044]];
const goIn = pchip(K_IN.map((k) => k[0]), K_IN.map((k) => Math.log(k[1])));
const goOut = pchip(K_OUT.map((k) => k[0]), K_OUT.map((k) => Math.log(k[1])));
const LOG0 = Math.log(1.044);
export const CUT = 11.46;

// scene: { eye:[x,y], look:[dx,dy], iris, land:[x,y], faceW, bounds }，都是画布单位（画面宽 = 3264）
export function makeTimeline(cfg, scene) {
  const time = cfg.time, names = SEGMENTS.map((s) => s[0]);
  const sum = names.reduce((a, n) => a + time[n], 0), T = time.total || sum, k = T / sum;
  const xs = [0], ys = [0]; names.forEach((n, i) => { xs.push(xs[i] + time[n] * k); ys.push(SEGMENTS[i][1]); });
  const stage = pchip(xs, ys);
  const real = (m) => { let a = 0, b = T; for (let i = 0; i < 40; i++) { const c = (a + b) / 2; if (stage(c) < m) a = c; else b = c; } return (a + b) / 2; };

  // 推进：虹膜占画面多宽由剧本定，所以眼睛大的主角推得慢一点，眼睛小的推得快一点
  const A = 3.2, B = 5.7, STEP = 1 / 240, n = Math.ceil((B - A) / STEP);
  const win = (m) => ramp(A, A + .7, m) * ramp(B, B - .8, m);
  let wsum = 0; for (let i = 0; i < n; i++) { const m = A + (i + .5) * STEP; wsum += (goIn(m + STEP / 2) - goIn(m - STEP / 2)) * win(m); }
  const gain = Math.max(-.82, Math.log(74 / scene.iris) / wsum), extra = [0];
  for (let i = 0; i < n; i++) { const m = A + (i + .5) * STEP; extra.push(extra[i] + (goIn(m + STEP / 2) - goIn(m - STEP / 2)) * win(m) * gain); }
  const extraAt = (m) => { const f = clamp((m - A) / STEP, 0, n), i = Math.min(n - 1, Math.floor(f)); return extra[i] + (extra[i + 1] - extra[i]) * (f - i); };
  const LS = clamp(scene.faceW / 1781, .35, 1.25) * (cfg.landing.size ?? 1) ** .35;

  const blinkList = blinks(cfg, real, T);
  const gaze0 = real(2.916), gaze1 = real(14.61);
  const sway = cfg.motion.breath;

  function camera(t) {
    const m = stage(t), tau = PI2 * t / T, fwd = m < CUT;
    const travel = goIn(Math.min(m, 11.56));
    let lz;
    if (fwd) lz = travel + extraAt(m);
    else { const o = goOut(m); lz = o - Math.log(LS) * (o - LOG0) / (Math.log(106) - LOG0); }
    const z = Math.exp(lz), lock = ramp(.046, 1.12, lz);
    const ax = fwd ? scene.eye[0] + scene.look[0] : scene.land[0], ay = fwd ? scene.eye[1] + scene.look[1] : scene.land[1];
    const hx = 1632 - 28 * Math.sin(tau * 2) * sway, hy = 2912 - 38 * Math.sin(tau) * sway;
    const f = (1 - lock * .96 - .04 * ramp(1.15, 2.35, lz)) * 1.044 / z;
    let x = ax + (hx - ax) * f, y = ay + (hy - ay) * f;
    if (scene.bounds) { // 不透明的整图：镜头别看到图外面
      const b = scene.bounds, hw = 3264 / z / 2 * 1.03, hh = hw * 16 / 9;
      x = inside(x, b[0] + hw, b[2] - hw); y = inside(y, b[1] + hh, b[3] - hh);
    }
    const roll = fwd ? .014 * Math.sin(2 * tau) * sway - .051 * ramp(.2, 2.5, lz) : .061 * ramp(.06, 3, lz) + .014 * Math.sin(tau * 2) * sway;
    const gaze = ramp(gaze0, gaze0 + .2, t) * (.94 + .06 * ramp(gaze0 + .264, gaze0 + .414, t)) * (1 - ramp(gaze1, Math.min(T - .03, gaze1 + .293), t));
    let blink = 0, bounce = 0;
    for (const c of blinkList) {
      blink = Math.max(blink, ramp(c - .115, c - .007, t) * (1 - ramp(c + .006, c + .195, t)));
      const d = t - c - .175; if (d > 0 && d < 1) bounce += Math.exp(-13 * d) * Math.sin(28 * d);
    }
    return { t, m, z, x, y, roll, gaze, blink, bounce, tau, travel, fwd, ls: LS };
  }
  return { T, stage, real, camera, LS, blinks: blinkList, xs, beats: headBeats(stage, real, T, cfg) };
}
const inside = (v, a, b) => { if (a >= b) return (a + b) / 2; const s = (b - a) * .06 + 1e-6;
  const low = (q) => (q > s ? q : s * Math.exp(Math.min(0, q / s - 1))); // 软夹住，速度不跳
  let r = a + low(v - a); r = b - low(b - r); return clamp(r, a, b); };

export function blinks(cfg, real, T) {
  const b = cfg.motion.blinks;
  if (Array.isArray(b)) return b;
  const out = [real(1.86)], open = real(2.9);
  for (let t = out[0] + 2.6; t < open - .35; t += 2.6 + .4 * Math.sin(t * 3)) out.push(t);
  return out;
}

// 头的三下动作：慢慢转来抬头 → 停住 → 回一点 → 看镜头时跟上。单位 1 = 一整下
const turnAt = (m) => step5(0, 1.335, m) - .486 * step5(1.89, 2.91, m) + .642 * step5(3.047, 3.95, m);
const yawAt = (m) => turnAt(m) * (1 - step5(5, 6.71, m)) + .652 * (step5(11.61, 12.92, m) - step5(13.17, 14.42, m)) - .059 * (step5(14.03, 14.51, m) - step5(14.51, 14.96, m));
const pitchAt = (m) => (step5(0, 1.29, m) - .498 * step5(1.96, 2.924, m) + .18 * step5(3.08, 4.17, m)) * (1 - step5(5, 6.71, m)) + .479 * (step5(11.56, 12.8, m) - step5(13.19, 14.56, m));
const rollAt = (m) => (.018 * step5(.06, 1.58, m) - .042 * step5(1.94, 2.87, m) + .029 * step5(3.14, 4.09, m)) * (1 - step5(5, 6.71, m)) + .018 * (step5(11.86, 13.11, m) - step5(13.42, 14.68, m));

export const HZ = 240;
function headBeats(stage, real, T, cfg) {
  const n = Math.round(T * HZ), m = new Float64Array(n), g = cfg.motion.turn;
  for (let i = 0; i < n; i++) m[i] = stage(i / HZ);
  const make = (f) => Float64Array.from(m, (v) => f(v) * g);
  const yaw = make(yawAt), pitch = make(pitchAt), roll = make(rollAt);
  const breath = Float64Array.from({ length: n }, (_, i) => Math.sin(PI2 * Math.max(1, Math.round(T / 4.2)) * i / n) * cfg.motion.breath);
  return { n, m, yaw, pitch, roll, breath, body: delay(yaw, .174), rise: delay(pitch, .166), rollLate: delay(roll, .17) };
}
function delay(a, sec) {
  const n = a.length, d = sec * HZ, out = new Float64Array(n);
  for (let i = 0; i < n; i++) { let x = i - d; x -= Math.floor(x / n) * n; const k = Math.floor(x), f = x - k; out[i] = a[k % n] * (1 - f) + a[(k + 1) % n] * f; }
  return out;
}
function rate(a) { const n = a.length, o = new Float64Array(n); for (let i = 0; i < n; i++) o[i] = .5 * HZ * (a[(i + 1) % n] - a[(i + n - 1) % n]); return o; }

// 一条头发：只由头和身体的速度推动，自己不会乱晃。发中、发梢依次晚一点
function swing(B, freq, damp, lag, bodyGain, soft, real) {
  const { n, yaw, roll, body, pitch } = B, vy = rate(yaw), vr = rate(roll), vb = rate(body), vp = rate(pitch), z = new Float64Array(n);
  freq /= Math.sqrt(soft); damp /= Math.sqrt(soft); lag *= soft;
  const a = real(1.88), b = real(2.34), c = real(2.9), d = real(3.28);
  let x = 0, v = 0;
  for (let r = 0; r < 4; r++) for (let i = 0; i < n; i++) {
    const t = i / HZ; let u = .87 * (vy[i] + .31 * 27 * vr[i] + bodyGain * vb[i]) + .13 * vp[i];
    u *= 1 - .29 * ramp(a, b, t) + .24 * ramp(c, d, t);
    v += ((-u - x) * freq * freq - damp * v) / HZ; x += v / HZ; z[i] = x;
  }
  return { z, mid: delay(z, lag), tail: delay(z, lag * 2.14) };
}
let unit = null; // 标准戏的摆幅，用来把各种时长、各种硬度归到同一个量级
function standardPeak(freq, damp, lag) {
  if (!unit) { const cfg = { motion: { turn: 1, breath: 1 } }; unit = headBeats((t) => t, (m) => m, STORY, cfg); }
  const s = swing(unit, freq, damp, lag, .24, 1, (m) => m); let p = .01;
  for (let i = 0; i < 4 * HZ; i++) p = Math.max(p, Math.abs(s.z[i])); return p;
}

// 给每一层算一条动作曲线。layers: 已经带上角色默认值和自动量出来的根、梢
// 返回 at(层号, 秒) → 12 个数，直接喂给着色器
export function makeRig(tl, layers, scene, cfg) {
  const B = tl.beats, { n, m, yaw, pitch, roll, body, rise, rollLate, breath } = B, U = scene.faceW / 1000;
  const hair = cfg.motion.hair, soft = cfg.motion.softness, W = 13, out = [];
  const bodyJerk = rate(rate(body)), torque = new Float64Array(n);
  { // 身体刹车时，惯性晚一点传到脸前的头发
    let pk = .01; const a = tl.real(0), b = tl.real(1), c = tl.real(1.6), d = tl.real(2.14), w = [], H = 70;
    for (let i = -H; i <= H; i++) w.push(.5 + .5 * Math.cos(Math.PI * i / H)); const ws = w.reduce((p, q) => p + q);
    const raw = Float64Array.from({ length: n }, (_, i) => Math.max(0, -bodyJerk[i]) * step5(a, b, i / HZ) * (1 - step5(c, d, i / HZ)));
    for (let i = 0; i < n; i++) { let s = 0; for (let j = -H; j <= H; j++) s += raw[(i + j + n) % n] * w[j + H]; torque[i] = s / ws; pk = Math.max(pk, torque[i]); }
    const g = Math.min(1.5, Math.abs(cfg.motion.turn)); for (let i = 0; i < n; i++) torque[i] *= g / pk;
  }
  layers.forEach((L, li) => {
    const a = new Float32Array(n * W), hairy = L.kind === 'hair' || L.kind === 'cable';
    let s = null, peak = 1, t1 = null, t2 = null, t3 = null;
    if (hairy) { s = swing(B, L.freq, L.damp, L.lag, L.kind === 'cable' ? .36 : .24, soft, tl.real); peak = standardPeak(L.freq, L.damp, L.lag); }
    const frontHair = L.role.startsWith('hair_front') || L.role === 'strand' && L.follow;
    if (frontHair) { t1 = delay(torque, .225 * soft); t2 = delay(torque, .369 * soft); t3 = delay(torque, .264 * soft); }
    const amp = (L.amp || 0) * U * hair, slide = L.slide * U, lift = (L.lift ?? -.8 * L.slide) * U;
    const base = 46.6 * U, baseY = -37.6 * U;
    for (let i = 0; i < n; i++) {
      const M = m[i], fade = 1 - step5(3.5, 4.67, M) + step5(12.95, 13.7, M), tunnel = step5(3.17, 4.66, M) * (1 - step5(12.96, 14.52, M));
      const exitIn = step5(3.6, 4.95, M) * (M < CUT ? 1 : 0), exitOut = M < CUT ? 0 : 1 - step5(12.5, 13.9, M);
      let dx = 0, dy = 0, th = 0, bx = 0, by = 0, mx = 0, my = 0, tx = 0, ty = 0, depth = L.depth, px = 0;
      const y = yaw[i], p = pitch[i], r = roll[i], bd = body[i], rs = rise[i], br = breath[i];
      switch (L.kind) {
        case 'still': dx = slide * bd; dy = -.64 * slide * rs; th = -.39 * r; break;
        case 'head': case 'shadow': dx = slide * y; dy = lift * p - 1.6 * U * br; th = r; break;
        case 'ear': dx = slide * y; dy = lift * p - 1.6 * U * br; th = r * .7; break;
        case 'neck': dx = slide * y; dy = lift * p - 1.2 * U * br; th = r * .55; tx = -46 * U * bd; ty = 30 * U * rs; mx = .64 * tx; my = .62 * ty; break;
        case 'body': dx = slide * bd; dy = lift * rs - 2.6 * U * br; th = .32 * rollLate[i];
          if (L.joined) { dx = 22 * U * y; dy = -19 * U * p - 1.4 * U * br; th = r * .4; tx = (slide - 20 * U) * bd; ty = (lift + 16 * U) * rs - 1.6 * U * br; mx = .72 * tx; my = .7 * ty; } break;
        case 'front': dx = slide * bd; dy = lift * rs; th = -.64 * rollLate[i]; break;
        case 'hair': {
          dx = base * y; dy = baseY * p - 1.6 * U * br; th = r;
          const s0 = s.z[i] / peak, s1 = s.mid[i] / peak, s2 = s.tail[i] / peak, ys = L.ys;
          bx = .2 * amp * s0 + .24 * y * slide; mx = .67 * amp * s1 + .76 * y * slide; tx = amp * s2 + slide * y;
          by = ys * bx - .04 * Math.abs(bx); my = ys * mx - .112 * Math.abs(mx); ty = ys * tx - .22 * Math.abs(tx);
          if (frontHair) { const q = L.side || -1; mx += q * 73 * U * hair * t1[i]; tx += q * 141 * U * hair * t2[i]; mx += q * 40 * U * tunnel; tx += q * 76 * U * tunnel;
            if (L.role === 'strand') { ty -= 49 * U * hair * t3[i]; my -= 36 * U * hair * t3[i]; } }
          break; }
        case 'cable': {
          dx = 15 * U * bd; dy = -17 * U * p; th = r * .82;
          bx = s.z[i] / peak * amp * .28; mx = s.mid[i] / peak * amp * .69; tx = s.tail[i] / peak * amp;
          by = -.14 * bx; my = .32 * mx; ty = -.23 * tx; break; }
        case 'dust': { const j = (L.index - 1) % 3; depth = .22 + .27 * j; const T = tl.T, t = i / HZ, dr = t - T * step5(8, 11, M);
          dx = (.34 - j * .64) * y * 65 * U + (j % 2 ? -1 : 1) * (j + 1) * 6.2 * U * dr; dy = -.23 * rs * 42 * U - (j + 1) * dr * 5 * U; th = .32 * r; break; }
      }
      if (L.kind !== 'dust') { dx *= fade; dy *= fade; th *= fade; } else { const q = 1 - step5(4.41, 4.82, M) + step5(12.9, 13.67, M); th *= q; }
      px = (L.exitIn || 0) * exitIn + (L.exitOut || 0) * exitOut; // 挡在眼睛或落点前面的东西，推近时往旁边让开
      const o = i * W, f = L.kind === 'hair' && (frontHair) ? 1 : fade;
      a[o] = dx + px; a[o + 1] = dy; a[o + 2] = th; a[o + 3] = 1 + depth * tunnel;
      a[o + 4] = bx * fade; a[o + 5] = by * fade; a[o + 6] = mx * f; a[o + 7] = my * f; a[o + 8] = tx * f; a[o + 9] = ty * f;
      a[o + 10] = Math.max(depth, 0) * 7.2 * step5(3.7, 4.61, M) * (1 - step5(12.95, 13.86, M));
      a[o + 11] = L.kind === 'dust' ? step5(3.71, 4.74, M) * (1 - step5(12.92, 13.7, M)) : 0; a[o + 12] = fade;
    }
    out[li] = a;
  });
  const look = new Float32Array(W);
  const sample = (arr, t, w, buf) => { let x = t * HZ; x -= Math.floor(x / n) * n; const k = Math.floor(x), f = x - k, p = k % n * w, q = (k + 1) % n * w;
    for (let j = 0; j < w; j++) buf[j] = arr[p + j] * (1 - f) + arr[q + j] * f; return buf; };
  return {
    at: (li, t, buf = look) => sample(out[li], t, W, buf),
    head: (t) => { const f = new Float32Array(1), g = (a) => sample(a, t, 1, f)[0];
      const M = tl.stage(t), fade = 1 - step5(3.5, 4.67, M) + step5(12.95, 13.7, M); return { yaw: g(yaw) * fade, pitch: g(pitch) * fade, breath: g(breath) * fade }; },
  };
}
