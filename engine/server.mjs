// 只给本机用的小服务：页面从这里读素材、把做好的文件写回来。用完就关。
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { randomBytes } from 'node:crypto';
import { pipeline } from 'node:stream/promises';

const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8', '.webp': 'image/webp', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg',
  '.css': 'text/css; charset=utf-8', '.wasm': 'application/wasm', '.mp4': 'video/mp4', '.wav': 'audio/wav', '.mp3': 'audio/mpeg', '.m4a': 'audio/mp4' };

// roots: { engine: 目录, work: 目录, ... }；writable: 允许写的名字；api: { 名字: async (body) => 结果 }
export async function serve({ roots, writable = [], api = {} }) {
  const key = randomBytes(12).toString('hex');
  const server = http.createServer(async (req, res) => {
    try {
      const u = new URL(req.url, 'http://127.0.0.1');
      const parts = decodeURIComponent(u.pathname).split('/').filter(Boolean);
      if (parts.shift() !== key) return end(res, 403, '这个地址只给本机的工具用');
      const name = parts.shift();
      if (name === 'api') {
        const fn = api[parts[0]]; if (!fn) return end(res, 404, '没有这个接口');
        const chunks = []; for await (const c of req) chunks.push(c);
        const out = await fn(chunks.length ? JSON.parse(Buffer.concat(chunks).toString('utf8')) : {});
        res.writeHead(200, { 'content-type': TYPES['.json'] }); return res.end(JSON.stringify(out ?? null));
      }
      const root = roots[name]; if (!root) return end(res, 404, '没有这个目录');
      const file = path.resolve(root, ...parts);
      if (file !== path.resolve(root) && !file.startsWith(path.resolve(root) + path.sep)) return end(res, 403, '越界');
      if (req.method === 'PUT' || req.method === 'POST') {
        if (!writable.includes(name)) return end(res, 403, '这里不能写');
        fs.mkdirSync(path.dirname(file), { recursive: true });
        const tmp = file + '.part';
        await pipeline(req, fs.createWriteStream(tmp, u.searchParams.has('append') ? { flags: 'a' } : {}));
        if (u.searchParams.has('append')) { if (u.searchParams.get('append') === 'end') fs.renameSync(tmp, file); } else fs.renameSync(tmp, file);
        return end(res, 200, 'ok');
      }
      if (!fs.existsSync(file) && fs.existsSync(file + '.gz')) { // 压过的大文件，浏览器自己会解开
        res.writeHead(200, { 'content-type': TYPES[path.extname(file).toLowerCase()] || 'application/octet-stream', 'content-encoding': 'gzip', 'cache-control': 'no-store', 'content-length': fs.statSync(file + '.gz').size });
        return void fs.createReadStream(file + '.gz').pipe(res);
      }
      const st = fs.existsSync(file) && fs.statSync(file);
      if (!st || !st.isFile()) return end(res, 404, '没有这个文件');
      const head = { 'content-type': TYPES[path.extname(file).toLowerCase()] || 'application/octet-stream', 'cache-control': 'no-store', 'accept-ranges': 'bytes' };
      const m = /^bytes=(\d*)-(\d*)$/.exec(req.headers.range || '');
      if (m && st.size) {
        const a = m[1] ? +m[1] : st.size - +m[2], z = m[1] && m[2] ? Math.min(+m[2], st.size - 1) : st.size - 1;
        res.writeHead(206, { ...head, 'content-length': z - a + 1, 'content-range': `bytes ${a}-${z}/${st.size}` });
        return void fs.createReadStream(file, { start: a, end: z }).pipe(res);
      }
      res.writeHead(200, { ...head, 'content-length': st.size });
      fs.createReadStream(file).on('error', () => res.destroy()).pipe(res);
    } catch (e) { end(res, 500, String(e.message || e)); }
  });
  server.keepAliveTimeout = 2000;
  await new Promise((r, j) => { server.once('error', j); server.listen(0, '127.0.0.1', r); });
  return { base: `http://127.0.0.1:${server.address().port}/${key}`, port: server.address().port,
    close: () => new Promise((r) => { server.closeAllConnections?.(); server.close(() => r()); }) };
}

function end(res, code, msg) { if (res.headersSent) return res.destroy(); res.writeHead(code, { 'content-type': 'text/plain; charset=utf-8' }); res.end(msg); }
