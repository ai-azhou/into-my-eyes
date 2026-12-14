// 引擎文件有没有被改过；改过就能还原
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
const ENGINE = path.dirname(fileURLToPath(import.meta.url)), ROOT = path.dirname(ENGINE), LIST = path.join(ENGINE, 'MANIFEST.json'), SAFE = path.join(ENGINE, 'original.pack');
const TEXT = /\.(mjs|js|html|css|json|txt|md)$/i;
export const hash = (file) => { let b = fs.readFileSync(file); if (TEXT.test(file)) b = Buffer.from(b.toString('utf8').replace(/\r\n/g, '\n')); return createHash('sha256').update(b).digest('hex').slice(0, 24); };
export function engineFiles() { const out = ['kit.mjs']; const walk = (d) => { for (const e of fs.readdirSync(path.join(ROOT, d), { withFileTypes: true })) { if (e.name.startsWith('.')) continue; const p = `${d}/${e.name}`; if (e.isDirectory()) walk(p); else if (!['engine/MANIFEST.json', 'engine/original.pack'].includes(p)) out.push(p); } }; walk('engine'); return out.sort(); }
export function verify() {
  if (!fs.existsSync(LIST)) return { ok: false, changed: [], missing: ['engine/MANIFEST.json'], extra: [] };
  const want = JSON.parse(fs.readFileSync(LIST, 'utf8')), now = engineFiles(), changed = [], missing = []; for (const [f, h] of Object.entries(want)) { const p = path.join(ROOT, f); if (!fs.existsSync(p)) missing.push(f); else if (hash(p) !== h) changed.push(f); }
  const extra = now.filter((f) => !(f in want)); return { ok: !changed.length && !missing.length && !extra.length, changed, missing, extra };
}
export function restore() { // 代码文件能从备份包里还原；图片太大不放进去，要从原来的压缩包拿
  const pack = JSON.parse(zlib.gunzipSync(fs.readFileSync(SAFE)).toString('utf8')), v = verify(), done = [], fail = [];
  for (const f of [...v.changed, ...v.missing]) { if (f in pack) { const p = path.join(ROOT, f); fs.mkdirSync(path.dirname(p), { recursive: true }); fs.writeFileSync(p, Buffer.from(pack[f], 'base64')); done.push(f); } else fail.push(f); }
  const moved = []; if (v.extra.length) { const d = path.join(ROOT, 'work', `engine-extra-${Date.now()}`); for (const f of v.extra) { const t = path.join(d, f); fs.mkdirSync(path.dirname(t), { recursive: true }); fs.renameSync(path.join(ROOT, f), t); moved.push(f); } } return { done, fail, moved };
}
// 只在打包时用
export function seal() { const files = engineFiles(), m = {}, pack = {}; for (const f of files) { m[f] = hash(path.join(ROOT, f)); if (TEXT.test(f)) pack[f] = fs.readFileSync(path.join(ROOT, f)).toString('base64'); } fs.writeFileSync(LIST, JSON.stringify(m, null, 1) + '\n'); fs.writeFileSync(SAFE, zlib.gzipSync(JSON.stringify(pack), { level: 9 })); return files.length; }
