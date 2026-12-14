// 参数表：AGENTS.md 和 `options` 命令都用这里生成的文字
import { OPTIONS, GROUPS, defText, rangeText, PRESETS } from './options.mjs';
const esc = (s) => String(s).replace(/\|/g, '\\|');
export const START = '<!-- 参数表开始：这一段由 engine/options.mjs 生成，不要手改 -->', END = '<!-- 参数表结束 -->';
export function table() {
  const out = []; for (const [zh, g] of GROUPS) { out.push(`**${zh}**`, '', '| 用户可能怎么说 | 改哪个字段 | 默认 | 范围 | 改了会怎样 | 看效果 |', '|---|---|---|---|---|---|'); for (const o of OPTIONS.filter((v) => v.path.startsWith(g + '.'))) out.push(`| ${[o.say, '`' + o.path + '`', defText(o), rangeText(o), o.does, '`' + o.show.replace('node kit.mjs ', '') + '`'].map(esc).join(' | ')} |`); out.push(''); }
  return out.join('\n').trim();
}
export const presets = () => Object.entries(PRESETS).map(([k, v]) => `- \`${k}\`（${v.zh}）：${v.desc}。`).join('\n');
export const block = () => `${START}\n\n${table()}\n\n${END}`;
export function inDoc(text) { const a = text.indexOf(START), b = text.indexOf(END); return a < 0 || b < 0 ? null : text.slice(a, b + END.length).replace(/\r\n/g, '\n'); }
