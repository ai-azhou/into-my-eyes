// 改过引擎以后跑一次：重新生成校验值、还原包和 AGENTS.md 里的参数表。node dev/seal.mjs
import fs from 'node:fs';import path from 'node:path';import {pathToFileURL,fileURLToPath} from 'node:url';
const K=path.resolve(process.argv[2]||path.join(path.dirname(fileURLToPath(import.meta.url)),'..'));const I=await import(pathToFileURL(K+'/engine/integrity.mjs')),T=await import(pathToFileURL(K+'/engine/table.mjs'));
console.log('封了',I.seal(),'个文件');const f=K+'/AGENTS.md';
if(fs.existsSync(f)){let t=fs.readFileSync(f,'utf8');const a=t.indexOf(T.START),b=t.indexOf(T.END);if(a>=0){t=t.slice(0,a)+T.block()+t.slice(b+T.END.length);t=t.replace(/<!-- 预设开始 -->[\s\S]*<!-- 预设结束 -->/,`<!-- 预设开始 -->\n${T.presets()}\n<!-- 预设结束 -->`);fs.writeFileSync(f,t)}console.log('AGENTS.md',t.split('\n').length,'行')}
