// 读 config.json：补默认值、查错。每条错都说清在第几行、哪个字段、合法值是什么
import fs from 'node:fs';
import path from 'node:path';
import { OPTIONS, OPTION, rangeText, defText } from './options.mjs';
import { ROLE_NAMES, EXTRAS, parseName, closest } from './roles.mjs';

const LAYER_KEYS = { order: [0, 100, '前后顺序，越大越靠前'], depth: [-.5, 1.2, '推近时比脸多放大多少'], slide: [-200, 200, '转头时左右走多少（脸宽的千分之几）'], lift: [-200, 200, '抬头时上下走多少'],
  amp: [0, 320, '发梢甩多远'], freq: [3, 16, '回弹快慢'], damp: [1.5, 12, '停下来快慢'], lag: [.02, .5, '发梢晚多少秒'], ys: [-1, 1, '左右摆时上下跟多少'], side: [-1, 1, '-1 往左让，1 往右让'], root: 'point', tip: 'point', keep_place: 'bool' };
const MARK_HELP = { eye: '[x, y] 镜头飞进去的那只眼睛，瞳孔正中间（原图像素）', iris: '虹膜半径（原图像素）', pupil: '瞳孔半径，null 自动量', other_eye: '[x, y, 虹膜半径] 另一只眼睛，没有就 null', landing: '[x, y] 最后从哪一点飞出来',
  links: '[[x1,y1,x2,y2], …] 落点连着的发光细线，没有就 []', lids: '"auto" 或 { "top": [[x,y]…], "bottom": [[x,y]…] }', look: '"auto" 或 [dx, dy]，看过来时虹膜从画里的位置挪多少像素', look2: '另一只眼睛挪多少', face: '脸宽（原图像素），null 自动量' };
export const DESCRIBE = { subject: 'the person', style: '', landing: 'the glowing point', iris_color: '', hair: '' };

export class ConfigError extends Error { constructor(list) { super(list.join('\n')); this.list = list; } }

// 自己写的小解析器：出错时知道行号，顺便记住每个字段在第几行
export function parseJson(text) {
  let i = 0; const lines = {}; const line = (p = i) => text.slice(0, p).split('\n').length;
  const fail = (msg, p = i) => { throw new ConfigError([`config.json 第 ${line(p)} 行：${msg}`]); };
  const ws = () => { while (i < text.length && /[\s﻿]/.test(text[i])) i++; if (text[i] === '/' && (text[i + 1] === '/' || text[i + 1] === '*')) fail('JSON 里不能写注释，把这一段删掉'); };
  const str = () => { const a = i; i++; while (i < text.length && text[i] !== '"') { if (text[i] === '\n') fail('引号没有关上，少了一个 "', a); if (text[i] === '\\') i++; i++; } i++; try { return JSON.parse(text.slice(a, i)); } catch { fail('这个字符串写错了', a); } };
  const val = (at) => {
    ws(); const c = text[i]; if (c === undefined) fail('文件到这里就断了，少了 } 或 ]');
    if (c === '"') return str();
    if (c === '{') { i++; const o = {}; ws(); if (text[i] === '}') { i++; return o; }
      for (;;) { ws(); if (text[i] === '}') fail('最后一项后面多了一个逗号，删掉它'); if (text[i] !== '"') fail(/[“”‘’']/.test(text[i]) ? `引号要用英文的 "，现在是 ${text[i]}` : `这里应该是一个用 " 包起来的字段名，现在是 ${text[i] ?? '文件结尾'}`); const p = i, k = str(), key = at ? `${at}.${k}` : k; if (k in o) fail(`字段 "${k}" 写了两遍，留一个`, p); lines[key] = line(p); ws(); if (text[i] !== ':') fail(`"${k}" 后面少了一个英文冒号 :`); i++; o[k] = val(key); ws(); if (text[i] === ',') { i++; continue; } if (text[i] === '}') { i++; return o; }
        const back = text.slice(0, i).replace(/\s+$/, '').length; fail(text[i] === undefined ? '少了一个 }' : text[i] === '，' ? '逗号要用英文的 ,' : `"${k}" 这一项写完以后少了一个英文逗号 ,`, back); } }
    if (c === '[') { i++; const a = []; ws(); if (text[i] === ']') { i++; return a; } for (;;) { a.push(val(`${at}[${a.length}]`)); ws(); if (text[i] === ',') { i++; ws(); if (text[i] === ']') fail('最后一项后面多了一个逗号，删掉它'); continue; } if (text[i] === ']') { i++; return a; } fail(text[i] === '，' ? '逗号要用英文的 ,' : '方括号里少了一个英文逗号 , 或者少了 ]', text.slice(0, i).replace(/\s+$/, '').length); } }
    const m = /^(-?\d+(?:\.\d+)?(?:[eE][+-]?\d+)?|true|false|null)(?=[\s,\]}]|$)/.exec(text.slice(i)); if (!m) { const w = /^[^\s,\]}]*/.exec(text.slice(i))[0]; fail(/^\.\d/.test(w) || /^-\.\d/.test(w) ? `${w} 前面要补 0，写成 ${w.replace('.', '0.')}` : `"${w}" 这个值写错了。文字要加英文引号，数字直接写`); } i += m[0].length; return JSON.parse(m[0]);
  };
  const v = val(''); ws(); if (i < text.length) fail('文件后面多了东西，应该只有一对最外层的 { }'); return { value: v, lines };
}

const isNum = (v) => typeof v === 'number' && Number.isFinite(v);
const isPoint = (v, n = 2) => Array.isArray(v) && v.length === n && v.every(isNum);
const HEX = /^#[0-9a-fA-F]{6}$/;
function checkOption(o, v) { // 返回 [值, 错误]
  if (v === undefined) return [o.def]; const bad = (m) => [o.def, m]; const r = rangeText(o);
  switch (o.type) {
    case 'number': if (v === null && (o.def === null || o.nullable)) return [null]; if (typeof v === 'string' && v.trim() !== '' && isNum(+v)) return bad(`要写数字，不要加引号：${+v}`); if (!isNum(v)) return bad(`要写数字，范围 ${r}`); if (v < o.min || v > o.max) return bad(`${v} 超出范围，合法范围 ${r}，最接近的是 ${v < o.min ? o.min : o.max}`); return [v];
    case 'enum': { const k = o.alias[v] ?? o.alias[String(v)]; if (k === undefined) { const c = closest(String(v), o.values.map(String).concat(Object.keys(o.alias))); return bad(`"${v}" 不认识，可以写 ${r}${c ? `。是不是想写 ${JSON.stringify(o.alias[c] ?? c)}` : ''}`); } return [k]; }
    case 'bool': if (v === 'true' || v === 'false') return bad(`不要加引号，直接写 ${v}`); return typeof v === 'boolean' ? [v] : bad('只能写 true 或 false');
    case 'color': return v === 'auto' || (typeof v === 'string' && HEX.test(v)) ? [v] : bad(`颜色写成 "#RRGGBB" 这种六位的，例如 "#3A8DFF"，或者写 "auto"`);
    case 'color3': if (v === 'auto' || (typeof v === 'string' && HEX.test(v))) return [v]; if (Array.isArray(v)) return v.length === 3 && v.every((c) => typeof c === 'string' && HEX.test(c)) ? [v] : bad('方括号里要正好三个颜色，从亮到暗，例如 ["#FFF3D6", "#FF9A2E", "#5A1405"]'); return bad('写 "auto"、一个颜色 "#3A8DFF"，或者三个颜色 ["#亮", "#中", "#暗"]');
    case 'times': if (v === 'auto') return [v]; if (Array.isArray(v) && v.length <= 8 && v.every((t) => isNum(t) && t >= 0)) return [[...v].sort((a, b) => a - b)]; return bad('写 "auto"、[] 或者几个秒数，例如 [1.2, 3.5]，最多 8 次');
    case 'file': return v === null || typeof v === 'string' ? [v] : bad('写文件名，例如 "my-song.mp3"，或者 null');
    default: return [v];
  }
}

export function validate(raw, lines = {}, { file = 'config.json', size = null } = {}) {
  const errs = [], cfg = {}; const where = (p) => (lines[p] ? `${file} 第 ${lines[p]} 行 ` : `${file} `);
  const err = (p, m) => errs.push(`${where(p)}${p}：${m}`);
  if (typeof raw !== 'object' || !raw || Array.isArray(raw)) return { cfg, errs: [`${file}：最外层要是一对 { }`] };
  const top = ['project', 'marks', 'describe', 'layers', 'crops', ...new Set(OPTIONS.map((o) => o.path.split('.')[0]))];
  for (const k of Object.keys(raw)) if (!top.includes(k)) { const c = closest(k, [...top, ...OPTIONS.map((o) => o.path)]); err(k, `没有这个字段${c ? `，最接近的是 ${c}` : `。能写的有 ${top.join('、')}`}`); } else if (typeof raw[k] !== 'object' || raw[k] === null || Array.isArray(raw[k])) err(k, '这里要是一对 { }');
  const G = (k) => (raw[k] && typeof raw[k] === 'object' && !Array.isArray(raw[k]) ? raw[k] : {});
  for (const o of OPTIONS) { const [g, k] = o.path.split('.'); cfg[g] ||= {}; const [v, e] = checkOption(o, G(g)[k]); cfg[g][k] = v; if (e) err(o.path, `${e}（默认 ${defText(o)}）`); }
  for (const g of new Set(OPTIONS.map((o) => o.path.split('.')[0]))) { const own = OPTIONS.filter((o) => o.path.startsWith(g + '.')).map((o) => o.path.split('.')[1]); for (const k of Object.keys(G(g))) if (!own.includes(k)) { const c = closest(k, own), all = closest(`${g}.${k}`, OPTIONS.map((o) => o.path)) || OPTIONS.map((o) => o.path).find((p) => p.split('.')[1] === k); err(`${g}.${k}`, `没有这个参数。${c ? `最接近的是 ${g}.${c}` : all ? `最接近的是 ${all}` : `${g} 里能写的有 ${own.join('、')}`}`); } }
  // project
  const P = G('project'); cfg.project = { name: '我的主角', assets: 'assets', cutout: false, zoom: 1 }; for (const k of Object.keys(P)) { if (!(k in cfg.project)) { err(`project.${k}`, `没有这个字段，能写的有 ${Object.keys(cfg.project).join('、')}`); continue; } const v = P[k]; if (k === 'zoom' ? !(isNum(v) && v >= .5 && v <= 2.5) : typeof v !== typeof cfg.project[k]) err(`project.${k}`, k === 'zoom' ? '主角在画面里放大多少，0.5–2.5' : k === 'cutout' ? '只能写 true 或 false' : '要写成带引号的文字'); else cfg.project[k] = v; }
  // marks
  const M = G('marks'), mk = (cfg.marks = { eye: null, iris: null, pupil: null, other_eye: null, landing: null, links: [], lids: 'auto', look: 'auto', look2: null, face: null, confirmed: null });
  for (const k of Object.keys(M)) { if (!(k in mk)) { const c = closest(k, Object.keys(mk)); err(`marks.${k}`, `没有这个字段${c ? `，最接近的是 marks.${c}` : ''}`); continue; } const v = M[k]; const ok = v === null || { eye: () => isPoint(v), landing: () => isPoint(v), iris: () => isNum(v) && v > 1, pupil: () => isNum(v) && v > 0, face: () => isNum(v) && v > 8, other_eye: () => isPoint(v, 3) && v[2] > 1, links: () => Array.isArray(v) && v.every((l) => isPoint(l, 4)), lids: () => v === 'auto' || (v && ['top', 'bottom'].every((q) => Array.isArray(v[q]) && v[q].every((p) => isPoint(p))) && (Math.min(v.top.length, v.bottom.length) >= 2 || (Math.max(v.top.length, v.bottom.length) === 1))), look: () => v === 'auto' || isPoint(v), look2: () => isPoint(v), confirmed: () => typeof v === 'string' }[k](); if (!ok) err(`marks.${k}`, `写法不对，应该是 ${MARK_HELP[k]}`); else if (v !== null || k !== 'links') mk[k] = v; }
  if (size) { const inside = (p) => p[0] >= 0 && p[1] >= 0 && p[0] <= size[0] && p[1] <= size[1]; for (const k of ['eye', 'landing', 'other_eye']) if (mk[k] && !inside(mk[k])) err(`marks.${k}`, `[${mk[k].slice(0, 2)}] 在图外面，整图是 ${size[0]}×${size[1]}`); if (mk.iris && mk.iris > size[0] * .25) err('marks.iris', `${mk.iris} 太大了，这是半径，一般是图宽的 1%–8%`); if (mk.pupil && mk.iris && mk.pupil >= mk.iris * .95) err('marks.pupil', '瞳孔半径要比虹膜半径小'); }
  // describe / crops / layers
  cfg.describe = { ...DESCRIBE, layers: {} }; for (const [k, v] of Object.entries(G('describe'))) { if (k === 'layers') { if (v && typeof v === 'object') for (const [n, t] of Object.entries(v)) { if (!parseName(n)) err(`describe.layers.${n}`, nameHelp(n)); else if (typeof t !== 'string') err(`describe.layers.${n}`, '要写一句英文，说明这一层画什么'); else cfg.describe.layers[n] = t; } } else if (!(k in DESCRIBE)) err(`describe.${k}`, `没有这个字段，能写的有 ${Object.keys(cfg.describe).join('、')}`); else if (typeof v !== 'string') err(`describe.${k}`, '要写成带引号的英文'); else if (k === 'hair' && v && !['long', 'short', 'none'].includes(v)) err('describe.hair', `写的是 ${v}，只能是 long（长发）、short（短发）、none（没有头发或戴帽子）`); else cfg.describe[k] = v; }
  cfg.crops = {}; for (const [k, v] of Object.entries(G('crops'))) if (!['eye', 'iris', 'land', 'land_near'].includes(k)) err(`crops.${k}`, '没有这个字段，能写的有 eye、iris、land、land_near'); else if (!isPoint(v, 4) || v[2] <= 4 || v[3] <= 4) err(`crops.${k}`, '写法不对，应该是 [左, 上, 宽, 高]（原图像素）'); else cfg.crops[k] = v;
  cfg.layers = {}; for (const [n, o] of Object.entries(G('layers'))) { const p = parseName(n); if (!p || !p.role) { err(`layers.${n}`, nameHelp(n)); continue; } if (typeof o !== 'object' || !o) { err(`layers.${n}`, '这里要是一对 { }'); continue; } cfg.layers[n] = {}; for (const [k, v] of Object.entries(o)) { const r = LAYER_KEYS[k]; if (!r) { const c = closest(k, Object.keys(LAYER_KEYS)); err(`layers.${n}.${k}`, `没有这个字段${c ? `，最接近的是 ${c}` : `，能写的有 ${Object.keys(LAYER_KEYS).join('、')}`}`); } else if (r === 'point' ? !isPoint(v) : r === 'bool' ? typeof v !== 'boolean' : !isNum(v) || v < r[0] || v > r[1]) err(`layers.${n}.${k}`, r === 'point' ? '要写 [x, y]（原图像素）' : r === 'bool' ? '只能写 true 或 false' : `${r[2]}，范围 ${r[0]}–${r[1]}`); else cfg.layers[n][k] = v; } }
  if (!errs.length) errs.push(...conflicts(cfg, where));
  return { cfg, errs };
}
const nameHelp = (n) => { const c = closest(n.replace(/_\d+$/, ''), [...ROLE_NAMES, ...Object.keys(EXTRAS)]); return `没有叫 ${n} 的图层${c ? `，最接近的是 ${c}` : ''}`; };

// 单看都合法、放一起打架的
function conflicts(cfg, where) {
  const e = [], T = cfg.time, names = ['opening', 'look', 'push', 'iris', 'blackhole', 'through', 'nebula', 'back'], sum = names.reduce((a, n) => a + T[n], 0), k = T.total ? T.total / sum : 1, least = { opening: 1.2, look: .25, push: .9, iris: .7, blackhole: .6, through: .6, nebula: .7, back: 1.6 };
  const short = names.filter((n) => T[n] * k < least[n] - 1e-9);
  if (short.length) { // 算出一个真的能用的值再告诉用户
    const tot = Math.ceil(Math.max(...names.map((n) => least[n] / T[n])) * sum * 10) / 10, big = names.reduce((a, n) => (T[n] / least[n] > T[a] / least[a] ? n : a)), rest = sum - T[big]; let fix = null; for (let v = T[big]; v >= least[big]; v -= .1) { const q = T.total / (rest + v); if (names.every((n) => (n === big ? v : T[n]) * q >= least[n] - 1e-9)) { fix = Math.floor(v * 10) / 10; break; } }
    e.push(`${where('time.total')}时间打架：time.total 是 ${T.total} 秒，但各段加起来是 ${+sum.toFixed(2)} 秒，按比例一压，${short.map((n) => `time.${n} 只剩 ${(T[n] * k).toFixed(2)} 秒（至少 ${least[n]}）`).join('、')}。能用的改法：${[tot <= 40 && `把 time.total 改成 ${tot} 或更长`, fix != null && `把 time.${big} 从 ${T[big]} 改成 ${fix}`, '把 time.total 改成 null，用各段自己的秒数'].filter(Boolean).join('；或者')}`); }
  const A = T.opening * k + T.look * k, all = sum * k; if (Array.isArray(cfg.motion.blinks)) { cfg.motion.blinks.forEach((b, i) => { if (!((b >= .15 && b <= A - .25) || (b >= all - T.back * k * .4 && b <= all - .25))) e.push(`${where('motion.blinks')}motion.blinks：第 ${b} 秒眼睛不在画面里，眨了看不见。能眨的时间是 0.15–${(A - .25).toFixed(1)} 秒，或者 ${(all - T.back * k * .4).toFixed(1)}–${(all - .25).toFixed(1)} 秒`); else if (i && b - cfg.motion.blinks[i - 1] < .4) e.push(`${where('motion.blinks')}motion.blinks：${cfg.motion.blinks[i - 1]} 和 ${b} 离得太近，两次眨眼至少隔 0.4 秒`); }); }
  if (cfg.motion.eye === 'other' && !cfg.marks.other_eye) e.push(`${where('motion.eye')}motion.eye：写了 other，但是 marks.other_eye 还没标。先跑 node kit.mjs mark，或者写 node kit.mjs set marks.other_eye [x,y,半径]`);
  return e;
}

export function readConfig(file) {
  if (!fs.existsSync(file)) throw new ConfigError([`找不到 ${path.basename(file)}。下一步：跑 node kit.mjs new <你的图片>`]);
  const text = fs.readFileSync(file, 'utf8'), { value, lines } = parseJson(text); return { raw: value, lines, text };
}
// 写回文件：短数组写在一行，好读
export function formatJson(v, pad = '') {
  if (Array.isArray(v)) { const one = `[${v.map((x) => formatJson(x, pad)).join(', ')}]`; if (!one.includes('\n') && one.length < 110) return one; return `[\n${v.map((x) => `${pad}  ${formatJson(x, pad + '  ')}`).join(',\n')}\n${pad}]`; }
  if (v && typeof v === 'object') { const k = Object.keys(v); if (!k.length) return '{}'; const one = `{ ${k.map((n) => `${JSON.stringify(n)}: ${formatJson(v[n])}`).join(', ')} }`; if (pad.length >= 4 && !one.includes('\n') && one.length < 130) return one; return `{\n${k.map((n) => `${pad}  ${JSON.stringify(n)}: ${formatJson(v[n], pad + '  ')}`).join(',\n')}\n${pad}}`; }
  return JSON.stringify(v);
}
export function fullConfig(raw = {}) { // 把所有参数都摆出来，用户打开就能看到能改什么
  const out = { project: raw.project || { name: '我的主角', assets: 'assets' }, marks: raw.marks || {}, }; for (const o of OPTIONS) { const [g, k] = o.path.split('.'); out[g] ||= {}; const v = raw[g]?.[k]; out[g][k] = v === undefined ? o.def : v; } for (const k of ['describe', 'layers', 'crops']) out[k] = raw[k] || {}; return out;
}
export function setPath(raw, p, v) { const k = p.split('.'); let o = raw; for (const n of k.slice(0, -1)) o = o[n] && typeof o[n] === 'object' ? o[n] : (o[n] = {}); if (v === undefined) delete o[k[k.length - 1]]; else o[k[k.length - 1]] = v; }
export function getPath(raw, p) { return p.split('.').reduce((o, n) => (o == null ? undefined : o[n]), raw); }
export { MARK_HELP, LAYER_KEYS, OPTION };
