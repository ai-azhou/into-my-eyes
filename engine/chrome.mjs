// 找到本机的 Chrome / Edge，开一个看不见的窗口，用管道发指令。不依赖任何 npm 包。
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

export function findBrowser() {
  const env = process.env.KIT_BROWSER;
  if (env) return fs.existsSync(env) ? env : null;
  const list = [];
  if (process.platform === 'darwin') {
    for (const base of ['/Applications', path.join(os.homedir(), 'Applications')]) {
      list.push(`${base}/Google Chrome.app/Contents/MacOS/Google Chrome`,
        `${base}/Microsoft Edge.app/Contents/MacOS/Microsoft Edge`,
        `${base}/Google Chrome Beta.app/Contents/MacOS/Google Chrome Beta`);
    }
  } else if (process.platform === 'win32') {
    for (const base of [process.env.PROGRAMFILES, process.env['PROGRAMFILES(X86)'], process.env.LOCALAPPDATA]) {
      if (!base) continue;
      list.push(path.join(base, 'Google', 'Chrome', 'Application', 'chrome.exe'));
      list.push(path.join(base, 'Microsoft', 'Edge', 'Application', 'msedge.exe'));
    }
  } else {
    for (const dir of (process.env.PATH || '').split(':')) {
      for (const n of ['google-chrome', 'google-chrome-stable', 'microsoft-edge', 'chromium']) list.push(path.join(dir, n));
    }
  }
  return list.find((p) => fs.existsSync(p)) || null;
}

export class Browser {
  constructor() { this.id = 0; this.wait = new Map(); this.on = () => {}; this.logs = []; this.dead = false; }

  static async open(url, { onMessage, home, width = 900, height = 1600 } = {}) {
    const bin = findBrowser();
    if (!bin) throw new KitBrowserError('没找到 Chrome 或 Edge');
    const b = new Browser();
    b.on = onMessage || (() => {});
    b.profile = profileDir(home || path.join(os.tmpdir(), 'into-my-eyes'));
    const args = ['--headless=new', '--remote-debugging-pipe', `--user-data-dir=${b.profile.dir}`, '--disk-cache-size=1', '--no-first-run',
      '--no-default-browser-check', '--disable-extensions', '--disable-sync', '--disable-background-networking',
      '--disable-component-update', '--disable-default-apps', '--mute-audio', '--hide-scrollbars',
      '--force-color-profile=srgb', '--ignore-gpu-blocklist', '--disable-background-timer-throttling',
      '--disable-renderer-backgrounding', '--disable-backgrounding-occluded-windows',
      '--host-resolver-rules=MAP * ~NOTFOUND , EXCLUDE 127.0.0.1', '--js-flags=--max-old-space-size=8192', `--window-size=${width},${height}`, 'about:blank'];
    if (process.platform === 'linux') args.unshift('--no-sandbox');
    b.proc = spawn(bin, args, { stdio: ['ignore', 'ignore', 'ignore', 'pipe', 'pipe'], windowsHide: true });
    b.exit = new Promise((r) => b.proc.once('exit', () => {
      b.dead = true;
      for (const { reject } of b.wait.values()) reject(new KitBrowserError('浏览器中途退出了'));
      b.wait.clear(); r();
    }));
    b.proc.on('error', () => { b.dead = true; });
    const [, , , w, r] = b.proc.stdio;
    b.w = w; w.on('error', () => {}); r.on('error', () => {});
    let rest = Buffer.alloc(0);
    r.on('data', (d) => {
      rest = rest.length ? Buffer.concat([rest, d]) : d;
      let k;
      while ((k = rest.indexOf(0)) >= 0) {
        const m = JSON.parse(rest.subarray(0, k).toString('utf8')); rest = rest.subarray(k + 1); b.recv(m);
      }
    });
    const { targetInfos } = await b.raw('Target.getTargets');
    const page = targetInfos.find((t) => t.type === 'page') || await b.raw('Target.createTarget', { url: 'about:blank' });
    const { sessionId } = await b.raw('Target.attachToTarget', { targetId: page.targetId, flatten: true });
    b.session = sessionId;
    await b.send('Runtime.enable'); await b.send('Page.enable');
    await b.send('Runtime.addBinding', { name: 'kitEmit' });
    const loaded = new Promise((res) => { b.loaded = res; });
    await b.send('Page.navigate', { url });
    await Promise.race([loaded, b.exit, new Promise((_, j) => setTimeout(() => j(new KitBrowserError('页面 60 秒没打开')), 60000).unref())]);
    return b;
  }

  recv(m) {
    if (m.id) {
      const p = this.wait.get(m.id); this.wait.delete(m.id);
      if (p) m.error ? p.reject(new Error(m.error.message)) : p.resolve(m.result);
      return;
    }
    if (m.method === 'Page.loadEventFired') this.loaded?.();
    if (m.method === 'Runtime.bindingCalled') { try { this.on(JSON.parse(m.params.payload)); } catch { /* 忽略坏消息 */ } }
    if (m.method === 'Runtime.exceptionThrown') this.note(m.params.exceptionDetails.exception?.description || m.params.exceptionDetails.text);
    if (m.method === 'Runtime.consoleAPICalled') this.note(m.params.args.map((a) => a.value ?? a.description).join(' '));
    if (m.method === 'Inspector.targetCrashed') { this.note('页面崩溃'); this.kill(); }
  }

  note(s) { this.logs.push(String(s)); if (process.env.KIT_DEBUG) console.error('[页面]', s); }

  raw(method, params = {}, sessionId) {
    const id = ++this.id;
    return new Promise((resolve, reject) => {
      if (this.dead) return reject(new KitBrowserError('浏览器已经退出'));
      this.wait.set(id, { resolve, reject });
      this.w.write(JSON.stringify({ id, method, params, ...(sessionId && { sessionId }) }) + '\0');
    });
  }

  send(method, params) { return this.raw(method, params, this.session); }

  // 调页面里的 window.kit[name](arg)，返回它的结果
  async call(name, arg = {}) {
    const r = await this.send('Runtime.evaluate', {
      expression: `kit.call(${JSON.stringify(name)}, ${JSON.stringify(arg)})`, awaitPromise: true, returnByValue: true });
    if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text);
    const v = r.result.value;
    if (v && v.__error) { const e = new Error(v.__error); e.code = v.code; e.stackText = v.stack; throw e; }
    return v;
  }

  kill() { try { this.proc.kill('SIGKILL'); } catch { /* 已经没了 */ } }

  async close() {
    if (!this.dead) {
      this.raw('Browser.close').catch(() => {});
      await Promise.race([this.exit, new Promise((r) => setTimeout(r, 4000))]);
      if (!this.dead) { this.kill(); await Promise.race([this.exit, new Promise((r) => setTimeout(r, 2000))]); }
    }
    this.profile.free();
  }
}

export class KitBrowserError extends Error {}

// 浏览器的临时资料放在 work/browser-1 这类文件夹里反复用，不做任何删除。work 整个文件夹用户随时可以自己删。
function profileDir(home) {
  for (let n = 1; n < 20; n++) {
    const dir = path.join(home, `browser-${n}`), lock = path.join(dir, 'kit.pid');
    fs.mkdirSync(dir, { recursive: true });
    try {
      const pid = +fs.readFileSync(lock, 'utf8');
      if (pid && pid !== process.pid) { process.kill(pid, 0); continue; }
      if (pid === process.pid) continue;
    } catch { /* 没人在用 */ }
    fs.writeFileSync(lock, String(process.pid));
    return { dir, free: () => { try { fs.writeFileSync(lock, '0'); } catch { /* 无所谓 */ } } };
  }
  throw new KitBrowserError('同时开的任务太多');
}
