// 自带配乐：全部现场合成，不用任何现成录音。起落都跟着剧本时间走，所以改了每段几秒，声音还是对得上画面
import { rng } from './gl.js';
import { clamp } from './timeline.js';
const FS = 48000, TAU = Math.PI * 2, gate = (x) => { const a = clamp(x); return a * a * (3 - 2 * a); };

export async function score(tl, { tail = 0 } = {}) {
  const len = Math.round((tl.T + tail) * FS), dry = [new Float32Array(len), new Float32Array(len)], sub = [new Float32Array(len), new Float32Array(len)], R = rng(2381);
  const STEP = 32, M = new Float32Array(Math.ceil(len / STEP) + 2); for (let i = 0; i < M.length; i++) M[i] = tl.stage(Math.min(tl.T, i * STEP / FS)); const at = (i) => { const k = i / STEP | 0, f = i / STEP - k; return M[k] + (M[k + 1] - M[k]) * f; };
  const pan = (x) => [Math.cos((x + 1) * Math.PI / 4), Math.sin((x + 1) * Math.PI / 4)], span = (a, b) => [Math.max(0, Math.floor(tl.real(Math.max(0, a)) * FS)), Math.min(len, Math.ceil((b >= 14.9 ? tl.T + tail : tl.real(b)) * FS))];
  // 长音：f 频率，在剧本时间 birth 起、release 收
  const soft = (f, birth, fade, release, amp, x) => { for (const i of [-1, 1]) { const p = pan(x + .22 * i), ph0 = R() * TAU, [a, b] = span(birth, release); for (let n = a; n < b; n++) { const t = n / FS, m = at(n), sh = gate((m - birth) / fade) * gate((release - m) / (release - birth - fade)); if (sh <= 0) continue; const ph = TAU * (f + i * .132) * t + ph0 + .107 * Math.sin(1.6 * t + i), v = (Math.sin(ph) + .17 * Math.sin(2 * ph + .4) + .074 * Math.sin(3 * ph - .8) + .031 * Math.sin(4 * ph)) * amp * sh * (.45 + .05 * Math.sin(3 * t + i)); dry[0][n] += v * p[0]; dry[1][n] += v * p[1]; } } };
  // 玻璃音：一颗颗小星亮起来
  const glass = (f, start, amp, x, decay = 1, attack = .024) => { const p = pan(x), s = tl.real(start), a = Math.floor(s * FS), b = Math.min(len, a + Math.ceil(decay * 7 * FS)); for (const [r, w, life] of [[1, 1, 1], [2.003, .192, .61], [3.011, .11, .44], [4.123, .059, .33], [6.612, .019, .16]]) for (let n = a; n < b; n++) { const t = n / FS - s, v = Math.sin(TAU * (f * r * t + .1 * r * (1 - Math.exp(-23 * t))) + .073 * Math.sin(4.5 * t)) * w * amp * gate(t / attack) * Math.exp(-t / (decay * life)); dry[0][n] += v * p[0]; dry[1][n] += v * p[1]; } };
  const noise = (lo, hi) => { const o = new Float32Array(len), q = [biquad('hp', lo, .6), biquad('hp', lo, 1), biquad('lp', hi, .6), biquad('lp', hi, 1)]; let s = 0; for (let n = 0; n < len; n++) { let v = Math.sqrt(-2 * Math.log(R() + 1e-9)) * Math.cos(TAU * R()); for (const f of q) v = f(v); o[n] = v; s += v * v; } const k = 1 / Math.sqrt(s / len); for (let n = 0; n < len; n++) o[n] *= k; return o; };
  const air = (lo, hi, amp, x, env, to = dry) => { const p = pan(x), a = noise(lo, hi); for (let n = 0; n < len; n++) { const v = a[n] * amp * env(at(n), n / FS); to[0][n] += v * p[0]; to[1][n] += v * p[1]; } };

  soft(146.832, .02, 1.3, 6.86, .112, -.16); soft(220, .1, 1.88, 6.6, .066, .21); soft(329.628, .45, 1.69, 5.69, .036, -.3); soft(369.994, 1.51, 1.84, 5.36, .028, .34);
  [[587.33, .051], [880, .024], [739.99, .045], [440, .063], [659.255, .033], [1108.73, .021]].forEach(([f, a], i) => glass(f, .514 + i * .356, a, -.47 + .112 * i, 1.02, .034));
  glass(293.66, 3.077, .089, -.23, 1.2, .043); glass(440, 3.32, .051, .24, 1.53, .095);
  for (const d of [-1, 1]) {
    for (const c of tl.blinks) air(840, 3780, .0027, .63 * d, (m, t) => Math.exp(-(((t - c) / .099) ** 2)));
    air(160, 880, .0058, .86 * d, (m, t) => gate(t / .4) * gate((9.46 - m) / 1.6) * (.51 + .48 * Math.sin(1.6 * t + d)));
    air(850, 5000, .0055, .8 * d, (m) => Math.exp(-(((m - 6.155 - .088 * d) / .96) ** 2)));
    air(151, 635, .012, .86 * d, (m) => Math.exp(-(((m - 8.91 - .121 * d) / .732) ** 2)));
  }
  soft(110, 3.24, 2.33, 8.84, .117, .06); soft(164.814, 3.85, 2.22, 8.29, .071, -.2); soft(246.942, 4.1, 2.52, 8.47, .04, .23); soft(329.628, 4.28, 1.85, 7.64, .032, .17); glass(493.883, 5.871, .041, .34, .91, .164);
  { const p = pan(0), [a, b] = span(3.2, 9.95); let ph = 0; for (let n = a; n < b; n++) { const m = at(n), f = 73.416 - 18.416 * gate((m - 5.3) / 2.04) - 22.297 * gate((m - 7.61) / 1.95); ph += TAU * f / FS; const v = (Math.sin(ph) + .269 * Math.sin(2 * ph + .33) + .112 * Math.sin(3 * ph + 1.1)) * gate((m - 3.24) / 2.99) * (.48 + .61 * gate((m - 7.2) / 2)) * gate((9.9 - m) / .61) * .298; sub[0][n] += v * p[0]; sub[1][n] += v * p[1]; } }
  air(25, 81, .032, 0, (m) => Math.exp(-(((m - 9.07) / .59) ** 2)), sub);
  for (let n = 0; n < len; n++) { const g = gate((9.83 - at(n)) / .75); dry[0][n] *= g; dry[1][n] *= g; }
  glass(587.33, 9.93, .059, .028, 2.14, .17); // 落回那颗星，只留一个音

  // 空间：几个早反射 + 一条衰减的尾巴
  const ctx = new OfflineAudioContext(2, len, FS), hl = Math.floor(FS * 4.8), ir = ctx.createBuffer(1, hl, FS), h = ir.getChannelData(0), q = [biquad('hp', 159, .7), biquad('lp', 3980, .7)]; let e = 0;
  for (let n = 0; n < hl; n++) { let v = Math.sqrt(-2 * Math.log(R() + 1e-9)) * Math.cos(TAU * R()); for (const f of q) v = f(v); h[n] = v * Math.exp(-n / FS * 1.51) * gate((n / FS - .018) / .092); e += h[n] * h[n]; } e = .264 / Math.sqrt(e); for (let n = 0; n < hl; n++) h[n] *= e;
  [[.024, .16], [.041, .133], [.063, .087], [.097, .071], [.154, .061], [.213, .049]].forEach(([d, g]) => { h[Math.floor(FS * (d + (R() - .5) * .006))] += g; });
  const send = ctx.createBuffer(2, len, FS); for (const j of [0, 1]) { const o = send.getChannelData(j); for (let n = 0; n < len; n++) o[n] = dry[j][n] * .67 + dry[1 - j][n] * .33; }
  const src = ctx.createBufferSource(), cv = ctx.createConvolver(); cv.normalize = false; src.buffer = send; cv.buffer = ir; src.connect(cv).connect(ctx.destination); src.start(); const wet = await ctx.startRendering();
  const out = [0, 1].map((j) => { const w = wet.getChannelData(j), o = new Float32Array(len); for (let n = 0; n < len; n++) o[n] = dry[j][n] + sub[j][n] + w[n]; return o; }); finish(out, .15, tail ? 1.4 : .71, .388); return out;
}
function finish(ch, a, b, peak) { const len = ch[0].length; let mx = 1e-6; for (const c of ch) for (let n = 0; n < len; n++) { c[n] *= gate(n / FS / a) * gate((len - n) / FS / b); mx = Math.max(mx, Math.abs(c[n])); } if (peak) for (const c of ch) for (let n = 0; n < len; n++) c[n] *= peak / mx; }
// 用户自己的音乐：从头放，长了剪短，短了接着循环，首尾淡一下
export async function userMusic(url, sec) {
  const r = await fetch(url); if (!r.ok) throw new Error('读不到音乐文件'); let b; try { b = await new OfflineAudioContext(2, FS, FS).decodeAudioData(await r.arrayBuffer()); } catch { throw new Error('这个音乐文件打不开，换成 mp3、wav 或 m4a'); }
  const len = Math.round(sec * FS), ch = [0, 1].map((j) => { const s = b.getChannelData(Math.min(j, b.numberOfChannels - 1)), o = new Float32Array(len); for (let n = 0; n < len; n++) o[n] = s[n % s.length]; return o; }); finish(ch, .05, .6, 0); return ch;
}
function biquad(type, f, Q) { const w = TAU * f / FS, c = Math.cos(w), al = Math.sin(w) / 2 / Q, k = type === 'lp' ? (1 - c) / 2 : (1 + c) / 2, a0 = 1 + al, b0 = k / a0, b1 = (type === 'lp' ? 2 * k : -2 * k) / a0, a1 = -2 * c / a0, a2 = (1 - al) / a0; let x1 = 0, x2 = 0, y1 = 0, y2 = 0; return (x) => { const y = b0 * x + b1 * x1 + b0 * x2 - a1 * y1 - a2 * y2; x2 = x1; x1 = x; y2 = y1; y1 = y; return y; }; }
export function wav(ch) { const n = ch[0].length, b = new ArrayBuffer(44 + n * 4), v = new DataView(b), s = (o, t) => [...t].forEach((c, i) => v.setUint8(o + i, c.charCodeAt(0))); s(0, 'RIFF'); v.setUint32(4, 36 + n * 4, true); s(8, 'WAVEfmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 2, true); v.setUint32(24, FS, true); v.setUint32(28, FS * 4, true); v.setUint16(32, 4, true); v.setUint16(34, 16, true); s(36, 'data'); v.setUint32(40, n * 4, true); for (let i = 0; i < n; i++) for (let j = 0; j < 2; j++) v.setInt16(44 + i * 4 + j * 2, clamp(ch[j][i], -1, 1) * 32767, true); return new Blob([b], { type: 'audio/wav' }); }
