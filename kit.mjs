#!/usr/bin/env node
// 唯一的入口：node kit.mjs <命令>
const [major] = process.versions.node.split('.').map(Number);
if (major < 20) { console.log(`没过：需要 Node 20 或更新的版本，现在是 ${process.versions.node}。\n下一步：到 https://nodejs.org 装最新的 LTS 版，再跑一次。`); process.exit(1); }
const { main } = await import('./engine/cli.mjs');
process.exitCode = await main(process.argv.slice(2));
