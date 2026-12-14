// 出片：一段一段编码，每段存成一个小文件；中途断了，下次从没做完的那一段接着来
import { Muxer, ArrayBufferTarget } from '../vendor/mp4-muxer.mjs';
import { score, userMusic, wav } from './sound.js';

const LEVELS = ['640034', '640033', '640032', '64002a', '640028', '4d0034', '4d0033', '42e034', '42e033', '42e02a'];
export async function pickEncoder(w, h, fps, bitrate) {
  if (typeof VideoEncoder === 'undefined') return null;
  for (const hw of ['no-preference', 'prefer-software']) for (const c of LEVELS) { const cfg = { codec: `avc1.${c}`, width: w, height: h, framerate: fps, bitrate, bitrateMode: 'variable', latencyMode: 'quality', hardwareAcceleration: hw, avc: { format: 'avc' } }; try { if ((await VideoEncoder.isConfigSupported(cfg)).supported) return cfg; } catch { /* 下一个 */ } }
  return null;
}
export const autoRate = (w, fps) => (w >= 1440 ? 48 : w >= 1080 ? 28 : w >= 720 ? 14 : 8) * (fps >= 50 ? 1 : .62) * 1e6;

export async function segment(film, { from, to, enc, put, path, emit, rest = 0 }) {
  const { w, h, fps, frames } = film, chunks = []; let desc = null, err = null, prev = null; const stats = [];
  const e = new VideoEncoder({ output: (c, m) => { const d = new Uint8Array(c.byteLength); c.copyTo(d); chunks.push({ key: c.type === 'key', ts: c.timestamp, d }); if (m?.decoderConfig?.description && !desc) desc = { codec: m.decoderConfig.codec, color: m.decoderConfig.colorSpace, b: [...new Uint8Array(m.decoderConfig.description)] }; }, error: (x) => { err = x; } });
  e.configure(enc);
  for (let i = from; i < to; i++) {
    if (film.lost()) throw Object.assign(new Error('显卡上下文丢了'), { code: 'gpu' }); if (err) throw Object.assign(new Error(`编码出错：${err.message}`), { code: 'encoder' });
    film.frame(i, { t: film.clock(i) }); const buf = film.yuv(); stats.push(measure(buf, w, h, prev)); prev = stats[stats.length - 1].small;
    const f = new VideoFrame(buf, { format: 'NV12', codedWidth: w, codedHeight: h, timestamp: Math.round(i * 1e6 / fps), duration: Math.round(1e6 / fps), colorSpace: { primaries: 'bt709', transfer: 'bt709', matrix: 'bt709', fullRange: false } });
    e.encode(f, { keyFrame: i === from || i % (fps * 2) === 0 }); f.close(); while (e.encodeQueueSize > 3) await new Promise((r) => setTimeout(r, 2));
    if (i % 5 === 0) emit({ frame: i + 1, frames }); await new Promise((r) => setTimeout(r, rest));
  }
  await e.flush(); e.close(); if (err) throw err; if (chunks.length !== to - from) throw Object.assign(new Error(`这一段少了 ${to - from - chunks.length} 帧`), { code: 'encoder' });
  const head = new TextEncoder().encode(JSON.stringify({ desc, list: chunks.map((c) => [c.key ? 1 : 0, c.ts, c.d.length]), stats: stats.map(({ small, ...s }) => s), first: [...stats[0].small], last: [...prev] })); const len = new Uint8Array(new Uint32Array([head.length]).buffer);
  await put(path, new Blob([len, head, ...chunks.map((c) => c.d)])); return { ok: true };
}
// 每帧顺手量几个数：平均亮度、和上一帧差多少、有多少死白
function measure(buf, w, h, prev) {
  const W = 45, H = 80, s = new Uint8Array(W * H); let sum = 0, white = 0, diff = 0, n = 0; for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const Y = Math.floor((y + .5) * h / H), X = Math.floor((x + .5) * w / W); let v = 0; for (let k = 0; k < 4; k++) v += buf[(Y + (k >> 1) * 3) * w + X + (k & 1) * 3]; v >>= 2; s[y * W + x] = v; sum += v; if (prev) diff += Math.abs(v - prev[y * W + x]); }
  for (let i = 0; i < w * h; i += 37) { n++; if (buf[i] > 228) white++; }
  let core = 0; for (let y = h * .3 | 0; y < h * .7; y += 3) { let run = 0; for (let x = w * .15 | 0; x < w * .85; x++) { if (buf[y * w + x] > 229) { run++; if (run > core) core = run; } else run = 0; } } // 画面中间最宽的一段死白
  return { core: +(core / w).toFixed(4), lum: +(sum / W / H).toFixed(2), diff: prev ? +(diff / W / H).toFixed(3) : null, white: +(white / n).toFixed(4), small: s };
}
export async function soundFor(tl, cfg, base, tail) { if (!cfg.sound.on || cfg.sound.volume === 0) return null; const ch = cfg.sound.file ? await userMusic(`${base}/project/${cfg.sound.file.split('/').map(encodeURIComponent).join('/')}`, tl.T + tail) : await score(tl, { tail }); const v = cfg.sound.volume; for (const c of ch) for (let i = 0; i < c.length; i++) c[i] = Math.max(-.98, Math.min(.98, c[i] * v)); return ch; }
async function encodeAudio(ch, add) {
  if (typeof AudioEncoder === 'undefined') return false; const cfg = { codec: 'mp4a.40.2', sampleRate: 48000, numberOfChannels: 2, bitrate: 224000 }; try { if (!(await AudioEncoder.isConfigSupported(cfg)).supported) return false; } catch { return false; }
  let err = null; const list = [], e = new AudioEncoder({ output: (c, m) => list.push([c, m]), error: (x) => { err = x; } }); e.configure(cfg); const n = ch[0].length;
  for (let i = 0; i < n; i += 4800) { const k = Math.min(4800, n - i), d = new Float32Array(k * 2); d.set(ch[0].subarray(i, i + k)); d.set(ch[1].subarray(i, i + k), k); const a = new AudioData({ format: 'f32-planar', sampleRate: 48000, numberOfFrames: k, numberOfChannels: 2, timestamp: Math.round(i / 48000 * 1e6), data: d }); e.encode(a); a.close(); }
  await e.flush(); e.close(); if (err || !list.length) return false; for (const [c, m] of list) add(c, m); return true;
}
export async function mux({ tl, cfg, w, h, fps, frames, parts, base, put, out, tail }) {
  const ch = await soundFor(tl, cfg, base, tail), aac = ch ? await AudioEncoder?.isConfigSupported({ codec: 'mp4a.40.2', sampleRate: 48000, numberOfChannels: 2, bitrate: 224000 }).then((r) => r.supported, () => false) : false;
  const m = new Muxer({ target: new ArrayBufferTarget(), fastStart: 'in-memory', firstTimestampBehavior: 'offset', video: { codec: 'avc', width: w, height: h, frameRate: fps }, ...(aac && { audio: { codec: 'aac', numberOfChannels: 2, sampleRate: 48000 } }) });
  const stats = []; let first = null, last = null, n = 0, desc0 = null;
  for (const p of parts) { const b = new Uint8Array(await (await fetch(`${base}/${p}`)).arrayBuffer()), L = new DataView(b.buffer).getUint32(0, true), head = JSON.parse(new TextDecoder().decode(b.subarray(4, 4 + L))); let o = 4 + L; const same = JSON.stringify(head.desc.b); if (desc0 && same !== desc0) throw Object.assign(new Error('各段的编码参数不一致'), { code: 'mixed' }); desc0 = same;
    for (const [key, ts, len] of head.list) { m.addVideoChunkRaw(b.subarray(o, o + len), key ? 'key' : 'delta', ts, Math.round(1e6 / fps), n ? undefined : { decoderConfig: { codec: head.desc.codec, codedWidth: w, codedHeight: h, description: new Uint8Array(head.desc.b), colorSpace: { primaries: 'bt709', transfer: 'bt709', matrix: 'bt709', fullRange: false } } }); o += len; n++; }
    if (last) head.stats[0].diff = gap(last, head.first); stats.push(...head.stats); first ||= head.first; last = head.last; }
  let sound = ch ? 'wav' : 'off'; if (aac && await encodeAudio(ch, (c, meta) => { if (c.timestamp < n * 1e6 / fps - 1) m.addAudioChunk(c, meta); })) sound = 'aac'; m.finalize();
  await put(out, new Blob([m.target.buffer], { type: 'video/mp4' })); if (sound === 'wav') await put(out.replace(/\.mp4$/, '.wav'), wav(ch));
  return { frames: n, want: frames, sound, bytes: m.target.buffer.byteLength, loopGap: gap(last, first), stats };
}
const gap = (a, b) => +(a.reduce((s, v, i) => s + Math.abs(v - b[i]), 0) / a.length).toFixed(3);

// 从做好的 mp4 里抽帧拼一张联系表，顺便证明这个文件真的能播
export async function contact(url, { cols = 10, rows = 3, cell = 216 } = {}) {
  const v = document.createElement('video'); v.muted = true; v.preload = 'auto'; v.src = url; await new Promise((r, j) => { v.onloadeddata = r; v.onerror = () => j(new Error('做好的 mp4 打不开')); setTimeout(() => j(new Error('做好的 mp4 30 秒没读出来')), 30000); });
  const n = cols * rows, H = Math.round(cell * v.videoHeight / v.videoWidth), c = new OffscreenCanvas(cols * cell, rows * (H + 22)), x = c.getContext('2d'); x.fillStyle = '#111'; x.fillRect(0, 0, c.width, c.height); x.font = '15px sans-serif';
  for (let i = 0; i < n; i++) { const t = Math.min(v.duration - .02, v.duration * i / (n - 1)); v.currentTime = t; await new Promise((r) => { v.onseeked = r; setTimeout(r, 4000); }); const X = i % cols * cell, Y = (i / cols | 0) * (H + 22); x.drawImage(v, X, Y + 20, cell, H); x.fillStyle = '#ddd'; x.fillText(`${t.toFixed(1)} 秒`, X + 6, Y + 15); x.fillStyle = '#111'; }
  return { canvas: c, duration: v.duration, width: v.videoWidth, height: v.videoHeight };
}

// 自检：编几块纯色再播放出来，看颜色有没有走样、声音编不编得了、显卡行不行
export async function selfTest(canvas, GL, HEAD, YUV, put, base) {
  const g = new GL(canvas), w = 640, h = 640, out = { renderer: g.renderer, soft: /swiftshader|llvmpipe|software|basic render/i.test(g.renderer), maxTexture: g.gl.getParameter(g.gl.MAX_TEXTURE_SIZE) };
  const enc = {}; for (const W of [720, 1080, 1440]) enc[W] = !!(await pickEncoder(W, W * 16 / 9, 60, autoRate(W, 60))); out.encode = enc; out.aac = typeof AudioEncoder !== 'undefined' && await AudioEncoder.isConfigSupported({ codec: 'mp4a.40.2', sampleRate: 48000, numberOfChannels: 2, bitrate: 224000 }).then((r) => r.supported, () => false);
  if (!enc[720] && !enc[1080]) return out;
  g.program('fill', HEAD + 'uniform vec4 uC;void main(){outC=uC;}'); g.program('yuv', HEAD + YUV);
  const patch = [[220, 60, 40], [40, 170, 90], [50, 80, 210], [230, 190, 120], [20, 70, 80], [200, 130, 95], [128, 128, 128], [245, 240, 235], [12, 14, 18]], T = g.target(w, h, false), Y = g.target(w / 4, h, false), C = g.target(w / 4, h / 2, false), N = 213;
  patch.forEach((c, i) => { g.use('fill', { uRes: [w, h], uC: [...c.map((v) => v / 255), 1] }); g.draw(T, w, h, [i % 3 * N, (i / 3 | 0) * N, N + 1, N + 1]); });
  const buf = new Uint8Array(w * h * 3 / 2); g.use('yuv', { uRes: [w, h], tSrc: T.tex, uPart: 0 }); g.draw(Y, w / 4, h); g.gl.readPixels(0, 0, w / 4, h, g.gl.RGBA, g.gl.UNSIGNED_BYTE, buf.subarray(0, w * h)); g.set({ uPart: 1 }); g.draw(C, w / 4, h / 2); g.gl.readPixels(0, 0, w / 4, h / 2, g.gl.RGBA, g.gl.UNSIGNED_BYTE, buf.subarray(w * h));
  const list = []; let meta = null; const e = new VideoEncoder({ output: (c, m) => { const d = new Uint8Array(c.byteLength); c.copyTo(d); list.push([c.type, c.timestamp, d]); meta ||= m?.decoderConfig; }, error: () => {} }); e.configure(await pickEncoder(w, h, 30, 8e6)); for (let i = 0; i < 12; i++) { const f = new VideoFrame(buf, { format: 'NV12', codedWidth: w, codedHeight: h, timestamp: i * 33333, colorSpace: { primaries: 'bt709', transfer: 'bt709', matrix: 'bt709', fullRange: false } }); e.encode(f, { keyFrame: i === 0 }); f.close(); } await e.flush(); e.close();
  const m = new Muxer({ target: new ArrayBufferTarget(), fastStart: 'in-memory', video: { codec: 'avc', width: w, height: h } }); list.forEach(([t, ts, d], i) => m.addVideoChunkRaw(d, t, ts, 33333, i ? undefined : { decoderConfig: { ...meta, colorSpace: { primaries: 'bt709', transfer: 'bt709', matrix: 'bt709', fullRange: false } } })); m.finalize(); await put('work/colortest.mp4', new Blob([m.target.buffer], { type: 'video/mp4' }));
  const v = document.createElement('video'); v.muted = true; v.src = `${base}/work/colortest.mp4`; await new Promise((r, j) => { v.onloadeddata = r; v.onerror = () => j(new Error('测试视频播不出来')); setTimeout(() => j(new Error('测试视频读不出来')), 15000); }); v.currentTime = .2; await new Promise((r) => { v.onseeked = r; setTimeout(r, 3000); });
  const c = new OffscreenCanvas(w, h), x = c.getContext('2d'); x.drawImage(v, 0, 0); let worst = 0; const seen = patch.map((p, i) => { const d = x.getImageData(i % 3 * N + 100, (i / 3 | 0) * N + 100, 1, 1).data; worst = Math.max(worst, ...p.map((q, k) => Math.abs(q - d[k]))); return [...d].slice(0, 3); }); out.color = { patch, seen, worst }; return out;
}
