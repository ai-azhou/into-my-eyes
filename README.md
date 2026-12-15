# 从瞳孔飞进黑洞 · into-my-eyes

*Fly into any character's eye, through a black hole, and back out from a star on them. One image in, a looping 15-second vertical video out. Everything runs locally in headless Chrome, and it is built for coding agents.*

<p align="center"><img src="docs/demo.gif" width="270" alt="镜头飞进橘猫的眼睛，虹膜变成黑洞，再从另一只眼睛里出来"></p>

**[交给 Agent 做](#把这段话发给你的-agent) · [自己动手](#自己动手) · [只换样子](#只换样子) · [做得更细](#做得更细) · [常见问题](#常见问题) · [全部参数](AGENTS.md)**

想看我们从零做的时候用的原始提示词，在 [docs/prompts.md](docs/prompts.md)。用这个工程不需要它。

## 能做什么

给它一张主角的图（人、猫、公仔、动漫角色都行），得到一条 15 秒的竖屏视频：

主角在飘 → 看向你 → 镜头飞进眼睛 → 虹膜变成黑洞的光环 → 穿过黑洞和星云 → 从主角身上的一颗星里飞出来 → 退回全身。首尾接得上，可以一直循环，带按时间轴现场合成的配乐。

黑洞的颜色跟着主角的眼睛走，蓝眼睛就是蓝黑洞。**只给一张图就能出完整的片子**，想更细再拆层。

![宇航员、银发姑娘、橘猫，三个主角用的是同一套代码](docs/gallery.jpg)

难写的代码都写好了，在 `engine/` 里。你的 AI 助手（Agent）只管放图、改配置、跑命令。我们拿免费的小模型（DeepSeek V4.1 Flash、Hy4 Flash）试过，只看 [`AGENTS.md`](AGENTS.md)，几分钟就能自己做完一条。

## 把这段话发给你的 Agent

```text
帮我用 into-my-eyes 做一条「从瞳孔飞进黑洞」的竖屏视频：https://github.com/ai-azhou/into-my-eyes
先把仓库下载到本地，读里面的 AGENTS.md，照着它一步一步来：先问我要主角的图，再动手。凡是要花钱生图的，先告诉我要几张、花多少，我同意了再做。
```

只想换个样子，也可以直接说：

> 黑洞换成蓝色的细光环，转慢一点，黑洞那段多看两秒。

要用能在你电脑上读写文件、跑命令的 Agent（Claude Code、Codex、Cursor 这类）；网页里的对话模式做不了。

## 需要什么

- [Node.js](https://nodejs.org) 20 以上（装 LTS 版，一路下一步）。
- Chrome 或 Edge。

就这两样，不用 `npm install`，也不用装 Python 或 ffmpeg。认眼睛、处理图、出片都在你自己的电脑上，图不会传到别处。

## 自己动手

```bash
git clone https://github.com/ai-azhou/into-my-eyes.git
cd into-my-eyes
node kit.mjs doctor            # 看电脑能不能跑
node kit.mjs render            # 先出自带的宇航员，成片在 output/
```

换成你的主角：

```bash
node kit.mjs new 我的图.png     # 放进来，自动找眼睛
node kit.mjs mark              # 找歪了才用：在图上点三下，眼睛、虹膜边、落点
node kit.mjs check             # 检查，没过会写清下一步怎么办
node kit.mjs render            # 出片
```

仓库里还带了第二个例子「银发姑娘」，跑 `node kit.mjs example silver` 换过去。

## 只换样子

不用出图，不花钱。能改的都在 `config.json`，也可以用命令改：

```bash
node kit.mjs set blackhole.preset ring        # 换一种黑洞
node kit.mjs set color.blackhole "#3A8DFF"    # 换颜色
node kit.mjs set time.blackhole 4             # 黑洞那段看 4 秒，配乐会跟着重新对上
node kit.mjs preview blackhole                # 几秒出一张前后对比图
```

黑洞有四套现成的：厚气体盘 `disk`、细光环 `ring`、旋涡 `vortex`、余烬 `ember`。

<p align="center"><img src="docs/presets.jpg" width="560" alt="四套黑洞：厚气体盘、细光环、旋涡、余烬"></p>

颜色、每段几秒、转头和头发的幅度、眨几次眼、从哪颗星出来、颗粒和光晕、音量、尺寸，一共 41 个参数，都在 [`AGENTS.md`](AGENTS.md) 最后的表里，按「你会怎么说 → 改哪个字段」排好了。

## 做得更细

素材分四级，缺了就自动用上一级顶，做到哪一级都有完整的成片。

| 级 | 给什么 | 多出来的效果 | 大约几张图 |
|---|---|---|---|
| 1 | 一张整图 | 完整 15 秒，头轻轻动，虹膜和星由代码补 | 0 |
| 2 | 眼睛、虹膜、落点三张大图 | 推到最近也清楚 | 3 |
| 3 | 再加闭眼图和几张分层图 | 会眨眼，头能转，头发甩开露出后面 | 8 左右 |
| 4 | 拆得更细 | 层次最多，自带的宇航员就是这一级 | 12 以上 |

跑 `node kit.mjs prompts --level 3`，它会先问清主角是长发、短发还是没有头发，再打印每张图的完整提示词、要挂的参考图和文件名。照着出图，存进 `assets/`，再 `check`、`render`。抠底、对位、对颜色、补洞都由它做；画走样的图会被拦下来，告诉你重出哪一张。

提示词用 Seedream 5.5 实测过，能直接出透明底和 4K。别的模型可以试，拆不干净就加 `--style only` 换一种说法。

## 要花多少

- 只用一张图，或者只换样子：不花钱。
- 第 2 级以上要自己出图，价格看你用哪个模型。8 张图按 Nano Banana 3 的接口价估，大约 0.5 美元。

## 常见问题

- **出片要多久？** 1080×1920、60 帧的一条，在 Apple M5 Pro 上约一分钟。老电脑会慢，中途断了再跑一次会接着录。
- **眼睛圈歪了？** 跑 `node kit.mjs mark` 重新点。侧脸、暗光、眼妆很花时，它拿不准会自己停下来问。
- **想从别的地方飞出来？** 改 `config.json` 里的 `marks.landing`，比如耳环上的一点反光。
- **没有声音？** 有的浏览器编不了 AAC，会在视频旁边另放一个 `.wav`，剪辑软件里对齐开头就行。
- **想用自己的音乐？** 把音乐放进文件夹，`config.json` 里 `sound.file` 写文件名。
- **Agent 把代码改坏了？** 跑 `node kit.mjs restore`。

## 已知限制

- Windows 和 Edge 还没实测，遇到问题欢迎提 Issue。
- 只给一张图时，推到最近、落回来那两下会软一点，补上眼睛和落点的大图就清楚了。
- 用真人照片，请先征得本人同意。

## 里面有什么

| | |
|---|---|
| `AGENTS.md` | 给 Agent 的操作说明和全部参数 |
| `config.json` | 唯一要改的配置 |
| `assets/`、`inbox/` | 放你的图，默认不会被 git 提交 |
| `output/` | 成片、预览图、联系表 |
| `examples/` | 宇航员、银发姑娘 |
| `docs/` | 图层名、怎么标眼睛、报错对照 |
| `engine/` | 引擎，不用动。改了要跑 `node dev/seal.mjs`，不然命令会停下来说引擎被改过 |

## 协议

代码 MIT（见 [LICENSE](LICENSE)），用到的第三方代码和模型见 [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md)。黑洞、星云这些底图由阿舟用 Midjourney 和 Nano Banana 3 生成，可以跟着工程一起用；示例里的人物和小猫只作演示。
