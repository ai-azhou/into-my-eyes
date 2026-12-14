// 一次会话：一个工程（配置 + 素材）＋ 一个看不见的浏览器
import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { Browser } from './chrome.mjs';
import { serve } from './server.mjs';
import { parseName } from './roles.mjs';
import { readConfig, validate, ConfigError } from './config.mjs';

export const ENGINE = path.dirname(fileURLToPath(import.meta.url));
export const ROOT = path.dirname(ENGINE);
const IMG = /\.(png|jpe?g|webp)$/i;

export class Project {
  constructor(configFile = path.join(ROOT, 'config.json')) {
    this.file = path.resolve(configFile); this.dir = path.dirname(this.file);
    this.work = path.join(this.dir, 'work'); this.output = path.join(this.dir, 'output');
  }
  // strict: 有错就抛；否则带着 errs 返回
  load({ strict = true } = {}) {
    const { raw, lines } = readConfig(this.file); this.raw = raw; this.lines = lines;
    const first = validate(raw, lines); this.assets = path.resolve(this.dir, first.cfg.project?.assets || 'assets');
    this.files = this.scan(); this.unknown = this.files.filter((f) => !f.extra && !f.role); this.files = this.files.filter((f) => f.extra || f.role);
    const m = this.files.find((f) => f.extra === 'master'); this.size = m ? imageSize(path.join(this.assets, m.file)) : null;
    const r = validate(raw, lines, { size: this.size }); this.cfg = r.cfg; this.errs = r.errs; if (strict && r.errs.length) throw new ConfigError(r.errs); return this;
  }
  scan() {
    if (!fs.existsSync(this.assets)) return []; const out = [], seen = new Map();
    for (const file of fs.readdirSync(this.assets).sort()) { if (!IMG.test(file) || file.startsWith('.')) continue; const name = file.replace(IMG, '').toLowerCase(), p = parseName(name), key = p ? p.extra || `${p.role}_${p.index}` : name;
      if (seen.has(key)) { this.twice = [...(this.twice || []), [seen.get(key), file]]; continue; } seen.set(key, file); const st = fs.statSync(path.join(this.assets, file)); out.push({ name, file, size: st.size, time: Math.round(st.mtimeMs), ...p }); }
    return out;
  }
  // 素材和跟素材有关的设置变了，才需要重新处理图
  stamp() { const c = this.cfg, { confirmed, ...marks } = c.marks; return createHash('sha256').update(JSON.stringify([this.files.map((f) => [f.file, f.size, f.time]), marks, c.layers, c.crops, c.project, c.motion.eye, c.describe.hair, engineStamp()])).digest('hex').slice(0, 16); }
  // 参数变了就变，用来判断成片是不是最新的
  full() { const { describe, ...c } = this.cfg; c.marks = { ...c.marks, confirmed: undefined }; return createHash('sha256').update(JSON.stringify([this.stamp(), c])).digest('hex').slice(0, 16); }
  has(extra) { return this.files.some((f) => f.extra === extra); }
  sceneFile() { return path.join(this.work, 'scene', 'scene.json'); }
  scene() { try { const s = JSON.parse(fs.readFileSync(this.sceneFile(), 'utf8')); return s.stamp === this.stamp() ? s : null; } catch { return null; } }
}
let eng = null; // prep 相关的引擎文件变了也要重做
function engineStamp() { if (!eng) { const h = createHash('sha256'); for (const f of ['page/prep.js', 'page/imaging.js', 'page/face.js', 'roles.mjs']) h.update(fs.readFileSync(path.join(ENGINE, f))); eng = h.digest('hex').slice(0, 8); } return eng; }

export function imageSize(file) { // 只看文件头
  const fd = fs.openSync(file, 'r'), b = Buffer.alloc(65536), n = fs.readSync(fd, b, 0, b.length, 0); fs.closeSync(fd);
  if (n > 24 && b.readUInt32BE(0) === 0x89504e47) return [b.readUInt32BE(16), b.readUInt32BE(20)];
  if (b.toString('latin1', 0, 4) === 'RIFF' && b.toString('latin1', 8, 12) === 'WEBP') { const t = b.toString('latin1', 12, 16); if (t === 'VP8X') return [1 + b.readUIntLE(24, 3), 1 + b.readUIntLE(27, 3)]; if (t === 'VP8 ') return [b.readUInt16LE(26) & 0x3fff, b.readUInt16LE(28) & 0x3fff]; if (t === 'VP8L') { const v = b.readUInt32LE(21); return [(v & 0x3fff) + 1, ((v >> 14) & 0x3fff) + 1]; } }
  if (b[0] === 0xff && b[1] === 0xd8) { let i = 2; while (i + 9 < n) { if (b[i] !== 0xff) { i++; continue; } const m = b[i + 1]; if (m >= 0xc0 && m <= 0xcf && m !== 0xc4 && m !== 0xc8 && m !== 0xcc) return [b.readUInt16BE(i + 7), b.readUInt16BE(i + 5)]; i += 2 + b.readUInt16BE(i + 2); } }
  return null;
}

export class Session {
  constructor(project) { this.p = project; }
  async open({ onMessage, api } = {}) {
    fs.mkdirSync(path.join(this.p.work, 'scene'), { recursive: true }); fs.mkdirSync(this.p.output, { recursive: true });
    this.server = await serve({ roots: { engine: ENGINE, assets: this.p.assets, work: this.p.work, output: this.p.output, inbox: path.join(this.p.dir, 'inbox'), project: this.p.dir }, writable: ['work', 'output', 'assets'], api });
    this.listen = onMessage; await this.launch(); return this;
  }
  async launch() { this.b = await Browser.open(`${this.server.base}/engine/page/worker.html`, { home: this.p.work, onMessage: (m) => { this.beat = Date.now(); this.listen?.(m); } });
    for (let i = 0; i < 100; i++) { try { if ((await this.b.send('Runtime.evaluate', { expression: 'typeof kit', returnByValue: true })).result.value === 'object') return; } catch { /* 还没好 */ } await new Promise((r) => setTimeout(r, 100)); }
    throw new Error(`引擎页面没起来：${this.b.logs.slice(-3).join('；')}`); }
  call(n, a) { return this.b.call(n, a); }
  async prepare({ force = false } = {}) {
    const { p } = this; let s = force ? null : p.scene(); if (s) return s;
    if (!p.has('master')) throw Object.assign(new Error('没有整图'), { code: 'no-master' });
    console.log(`  素材有变化（或者是第一次用），先处理一遍图：${p.files.length} 张，大约 ${p.files.length > 25 ? '一分钟' : '十几秒'}`);
    s = await this.call('prepare', { cfg: p.cfg, files: p.files }); s.stamp = p.stamp(); fs.writeFileSync(p.sceneFile(), JSON.stringify(s, null, 1)); return s;
  }
  async close() { await this.b?.close(); await this.server?.close(); }
}
