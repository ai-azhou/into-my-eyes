// 出片流程：分段、看门狗、断点续录、封装、检查
import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';

const SEG = 60, SILENT = 90000; // 90 秒没动静就当卡死
export async function renderFilm(session, scene, cfg, { say, out = 'film.mp4', onProgress = () => {} }) {
  const p = session.p, guard = (fn) => watched(session, fn, say);
  const enc = await guard(() => session.call('encoder', { width: cfg.export.width, fps: cfg.export.fps, bitrate: cfg.export.bitrate })); if (!enc) throw Object.assign(new Error('这个浏览器编不了 H.264 视频'), { code: 'no-h264' });
  const info = await guard(() => session.call('info', { scene, cfg })), key = createHash('sha256').update(JSON.stringify([p.full(), cfg, enc, engineKey()])).digest('hex').slice(0, 12), dir = path.join(p.work, 'film', key); fs.mkdirSync(dir, { recursive: true });
  const parts = []; for (let a = 0; a < info.frames; a += SEG) parts.push([a, Math.min(info.frames, a + SEG)]); const name = (a) => `work/film/${key}/${String(a).padStart(5, '0')}.seg`, done = (a) => fs.existsSync(path.join(dir, `${String(a).padStart(5, '0')}.seg`));
  const todo = parts.filter(([a]) => !done(a)); if (todo.length < parts.length) say(todo.length ? `接着上次的做：${parts.length} 段里已经有 ${parts.length - todo.length} 段` : '每一段都已经录好，直接封装');
  const t0 = Date.now(); let made = 0, retries = 0;
  for (const [a, b] of todo) for (let tries = 0; ; tries++) {
    try { await watched(session, () => session.call('segment', { scene, cfg, from: a, to: b, enc, path: name(a), rest: 1 }), say, true); made += b - a; onProgress(b, info.frames, (Date.now() - t0) / made); break; }
    catch (e) { retries++; if (tries >= 4) throw e; say(`第 ${a}–${b} 帧没录成（${e.message}），重开浏览器再来一次`); if (process.env.KIT_DEBUG) console.error(e.stackText || e.stack); await restart(session); }
  }
  const r = await guard(() => session.call('mux', { scene, cfg, parts: parts.map(([a]) => name(a)), out: `output/${out}` }));
  return { ...r, T: info.T, hold: info.hold, xs: info.xs, sec: (Date.now() - t0) / 1000, retries, codec: enc.codec, renderer: info.renderer, key };
}
function engineKey() { return 1; }
export async function restart(session) { await session.b.close().catch(() => {}); await session.launch(); }
async function watched(session, fn, say, only = false) {
  session.beat = Date.now(); let timer; const dog = new Promise((_, j) => { timer = setInterval(() => { if (Date.now() - session.beat > SILENT) j(Object.assign(new Error('画面卡住不动了'), { code: 'stuck' })); }, 2000); });
  try { return await Promise.race([fn(), dog]); } catch (e) { if (only || !['stuck', 'gpu'].includes(e.code)) throw e; say('浏览器卡住了，重开再来一次'); await restart(session); return fn(); } finally { clearInterval(timer); }
}
