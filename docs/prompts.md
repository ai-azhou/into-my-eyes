# 原始提示词

这里放的是我们从零做这条片子时用的提示词：在 Codex 里发给 GPT-6.3-Astra 的话（思考档 xhigh），和出图用的英文提示词。

直接用这个工程不需要它们。它和 `node kit.mjs prompts` 打印的也不是一回事：那个是给你的主角补图用的，这里是我们当时从零做用的。想自己从头做一遍，或者想看看话是怎么说的，再往下看。

**[来历](#先说清来历) · [第一次发的原话](#第一次发的原话) · [只用代码的版本](#只用代码的版本) · [拆层的版本](#拆层的版本)**

## 先说清来历

每段前面都标了「原文」或「整理」：

- **原文**：当时真跑过的，一个字没改。英文里的〔 〕是后来加的记号，提醒你换成自己的。
- **整理**：做完以后，把当时写给它的详细要求和几轮修改意见合起来写的。要求都是当时提过的，但**合成后的整段还没从头单独跑过**。第一遍不满意很正常，照后面的「哪里不对，补哪句」接着改。

| | 只用代码 | 先拆层，再让它动 |
|---|---|---|
| 成品 | 头发轻轻飘，黑洞是一种金色的拉丝 | 人像拆成 48 层，头发会甩开、露出后面的耳朵和天空；黑洞和星云有厚度 |
| 用了哪些图 | 一张人像，Midjourney v9 出的，抹掉了图角的假签名 | 同一张人像，Nano Banana 3 另外一共出了 65 张 |
| 我们花的时间 | 约 30 分钟，补了两轮 | 四个多小时，三轮，含中间等人看的时间 |
| 出图费 | 没有另外出图 | 约 4.6 美元 |

出图费按官方价目表估，不含 Midjourney 和 GPT-6.3-Astra 的额度。拆层的版本用掉的读入量是只用代码的三到四倍，额度紧的话先别急着上。

〔 〕里的字都是照我们这张图写的，换成你图里的东西：飞进哪只眼睛、什么颜色的虹膜、什么东西一颗颗亮起来、最后从哪一点飞出来。

## 第一次发的原话

**原文。** 最早就是这一段，配一张人像。同时还附了一份更细的要求，写了尺寸、镜头、声音和怎么自查，所以只贴这一段，出来的会和我们的不一样。

```text
这是一张人像。只用代码，不用视频模型，帮我把它做成 15 秒的竖屏视频。

开头她像活着一样：头发慢慢飘，光点轻轻闪，脸颊上的星座一颗颗亮起来，眨一次眼。

然后她的眼睛转过来看着我，镜头顺着目光，飞进画面左边那只眼睛的瞳孔。瞳孔里从一开始就隐约看得到星星。

虹膜那圈金色，飞近以后就是黑洞外面的光环，中间不要切镜头。

穿过黑洞，从一颗星星里飞出来。那颗星，就是她脸颊星座里的一颗。最后回到她的脸，她看着我，和开头接得上。

要美，要安静，不要吓人。配乐和音效也由你来做。
```

## 只用代码的版本

一张图，一段话。不用视频模型，也不用再出别的图。

准备一张竖版人像。图角上要是有假签名，先抹掉。眼睛要清楚，脸上最好有一样会发光的小东西，最后要从它里面飞出来。我们这张是脸颊上的金色星座。

### 1. 没有图，先出一张

**原文**，用的 Midjourney v9。

```text
Science fiction film character portrait, a beautiful young East Asian woman floating in space, framed from the top of her head to her collarbones, face turned slightly and looking at the lens with gentle curiosity and the hint of a smile, natural eye proportions with small round pupils, bright clear amber irises with fine golden nebula-like patterns and a clean catchlight, a delicate constellation of tiny glowing points across one cheekbone joined by hairline golden lines, long dark hair drifting weightlessly with a few strands of glowing fiber optics, sleek pearl white suit collar with thin light seams, soft flattering key light on her face, teal and indigo starfield behind, small motes of light in the foreground, polished semi-painterly concept art finish, elegant, luminous, hopeful --ar 9:16 --v 9 --thinking --s 250 --no text, horror, dilated pupils, black eyes, blood, tears, hair over eyes, hands
```

### 2. 图和这段话一起发给 GPT-6.3-Astra

**整理。**

```text
这是一张人像。只用代码，不用视频模型，也不要重画她的脸，帮我做一条 15 秒的竖屏视频，1440×2560，每秒 60 帧，带配乐。

开头：她像活着一样。头发一缕一缕慢慢飘，发根不动，发梢动得最多。光点轻轻闪，〔脸颊上的星座一颗颗亮起来〕，她眨一次眼。脸不许变形。

第 3 秒：她的眼睛转过来看着我，镜头顺着目光，飞进〔画面左边那只眼睛〕的瞳孔。瞳孔保持原图的大小，不要放大，不要变成全黑的眼睛。瞳孔里从一开始就隐约看得到几层星星。

进去的时候：镜头一直往里推，眼皮、睫毛、眼白是被推出画面的，不是变透明。原图放大会糊，所以虹膜由你用代码重画一层清楚的，颜色和笔触跟着原图。等虹膜铺满画面，那圈〔金色〕再慢慢转起来，变成黑洞外面的光环。中间不切镜头，不停顿，不用叠化。

黑洞：光到了边缘会弯过去。光环有亮有暗、有粗有细，颜色还是她眼睛里的〔琥珀金〕。不要画成一张漩涡贴图，不要彩虹色。

出来：穿过黑洞，从一颗星星里飞出来。那颗星，就是〔她脸颊星座里的一颗〕。星星要小、要亮、边缘干净，不要一大团发白。最后退回到整张脸，最后一帧和第一帧接得上，能一直循环。

要美，要安静，不要吓人。配乐和音效也由你用代码合成。

先出一条小尺寸的，自己每 0.25 秒截一帧看一遍。重点看五处：眨眼、转眼、进瞳孔、穿过黑洞、落回脸颊。没有叠化、没有拉丝、没有糊块了，再出正片。
```

### 3. 哪里不对，补哪句

**整理。** 挑对应的一句发过去。

进眼睛像淡出：

```text
进瞳孔那半秒看得出叠化。眼皮、睫毛、眼白只能被推出画面，任何一帧暂停，都不许看到半透明的眼皮盖在黑洞上。等虹膜比画面还宽了，金丝才开始变成光环。白色高光也跟着放大、滑出去，不要原地变淡。
```

头发没怎么动：

```text
把第 0 秒和第 1.5 秒两帧并排，头发要一眼看得出差别。外侧发梢、脸两边的发束、发光的线，各有各的快慢和幅度。发根不动，脸不变形，头发移开以后露出来的地方补干净。
```

那颗星像一团蛋黄：

```text
落回脸颊那一段，星星、连线和旁边的皮肤用代码重画一层清楚的：星核小而亮，外面是柔光，线像发丝一样细。按原图的位置对准，退到原图够清楚的远近，再接回原图。
```

黑洞和光环之间有一圈灰：

```text
黑洞的黑和光环之间，应该是压得很暗的星空，星光被拉成一段段弧线。不要一圈平涂的灰。
```

## 拆层的版本

先用 Nano Banana 3 把人像拆成几十层，GPT-6.3-Astra 再让每一层自己动。

先跑完上面「只用代码的版本」，在同一个任务里接着发下面几段。镜头怎么走、多长、配什么音乐，前面都定好了，这里只换画面。

另外要一把开了计费的 Nano Banana 3 API key。把它设成环境变量 `GEMINI_API_KEY`，不要贴进聊天框。

### 1. 拆层

**整理。** 这段发给 GPT-6.3-Astra，后面接着贴下面的英文模板。

```text
镜头、时长和配乐都不变。这次把这张人像拆成一层层透明底的图，用 Nano Banana 3 的 Gemini API 来拆，密钥在环境变量 GEMINI_API_KEY 里，不要打印出来。

先列一张清单给我：从最远到最近，凡是会自己动的东西，就单独一层。我这张大概是：〔天空，远处的机械，后脑勺的头发，脖子，耳朵，领圈，没有头发的整个头，眉毛，嘴唇，脸颊的星座，每只眼睛的眼白、虹膜、上睫毛、下睫毛、半闭、全闭，压在脸前面的那缕头发，贴着脸的头发，飘在外面的大发环，头顶的头发，发光的线，最前面虚掉的东西〕。报一下要出几张图、大概多少钱，我点头再开始。

每一层都用我下面给的英文模板，只换〔 〕里的字。能出透明底的都出透明底 PNG，2K。

拆完自己查四条，不合格的那层重出：
1. 看得见的地方用原图的像素，Nano Banana 3 画的只用来补被挡住的部分。
2. 所有层原样叠回去，要和原图几乎一样，平均差不超过 2/255。
3. 一样东西只能在一层里。藏掉任何一层，下面都不许还留着同一样东西。
4. 边缘没有白边、黑边、灰雾。
```

### 2. 拆层用的英文模板

**原文。** 例子是脸前面那缕头发。

```text
Using Image 1 as the exact reference, draw ONLY 〔the single long wavy lock on the left that falls in FRONT of her temple, ear and cheek and ends at the collar, with its thin loose strands and gold glints〕. 〔Same hand-painted digital concept-art finish as the reference: visible brush strokes, broken edges, fine painted grain, warm key light from the lower right, cool teal rim light.〕
〔Extend its root about 80 px up under the crown.〕
REMOVE 〔all other hair, the face, eyes, ear, neck, cables, collar, machinery, dust and sky〕 completely.

Output: a PNG with a completely transparent background and a true alpha channel. Everything outside the requested part is fully transparent (alpha 0). Soft wisps and fine hairs keep natural semi-transparent edges. No drop shadow, no glow spill from removed parts, no frame.

Canvas lock: preserve 100% of the exact full-canvas framing of Image 1, with the same pixel coordinates, scale and empty margins. Do not crop, zoom, resize, rotate or recenter; every part must sit exactly where it sits in Image 1 so it can be stacked back without moving.
```

〔 〕一共四处：要哪一样；这张图的画风和光；被挡住的部分往里多画一点；别的全部去掉。

没有头发的整个头，把模板空行以前那几行换成下面这段，空行以后的两段不动。**原文。**

```text
Using Image 1 as the exact reference, draw ONLY her head with the skin of the forehead, temple, cheeks and jaw complete: bald head, eyes, brows, nose and lips exactly as painted, freckles kept. Same hand-painted digital concept-art finish as the reference: visible brush strokes, broken edges, fine painted grain, warm key light from the lower right, cool teal rim light.
Paint clean skin with the same brushwork where hair, floating white dust flecks, the golden constellation lines and dots covered it.
REMOVE all hair, the ear, neck, cables, constellation, floating dust and background completely.
```

闭上的眼睛，把原图的眼睛裁出来、放大，当第 1 张图。**原文。**

```text
Repaint Image 1 with one change: the eye is gently closed in a slow calm blink. The upper lid is a smooth rounded surface covering the eye, with the cracked gold-leaf lines stretched over it; the dark upper lashes rest on the lower lid line and point down and outward. Skin, light and colours stay identical to Image 1. Hand-painted, dry and calm.

Canvas lock: preserve 100% of the exact full-canvas framing of Image 1, with the same pixel coordinates, scale and empty margins. Do not crop, zoom, resize, rotate or recenter; every part must sit exactly where it sits in Image 1 so it can be stacked back without moving.
```

这些是照 Nano Banana 3 写的。用 Seedream 5.5 出图，要换成「擦掉什么、只留什么」的说法，`node kit.mjs prompts` 默认打印的就是那一种。

### 3. 近景要有高清图接上

**整理。** 这段发给 GPT-6.3-Astra，后面接着贴下面三段英文。

```text
原图里虹膜只有一百多个像素宽，推近一定会糊。再用 Nano Banana 3 出三张近景高清图，4K：整只眼睛、虹膜、〔脸颊上最后落点那一块〕。

每张都配两张参考图：第 1 张是从原图裁出来放大的那一块，第 2 张是整张原图。虹膜那张例外，第 1 张从刚画好的大眼睛里裁，第 2 张用整只眼睛。

推近的时候按原图、大眼睛、虹膜的顺序一级级接上，接的地方轮廓和亮度先对齐，看不出换了图。
```

整只眼睛，**原文**：

```text
Image 1 is a soft, low-resolution crop of a painted eye. Image 2 is the whole painting it comes from; use it only to see the painting style.
Repaint Image 1 as a high-resolution detail of the same painting: identical eye shape, identical eyelid line, identical gaze, identical iris and pupil position and size, identical gold-leaf lines on the eyelid, identical colours and light. Add the detail a master concept artist would paint at this scale: layered amber and honey iris fibres radiating from a deep pupil with a fine dark limbal ring, crisp tapered lash strokes with lifted tips, cracked gold-leaf foil with bright edges, fine painted skin grain and tiny dust motes.
Inside the dark pupil, a few very faint distant stars. The white of the eye stays a quiet, matte, warm grey, clean and dry. It is a beautiful painted eye, calm and inviting, not a medical photograph.

Canvas lock: preserve 100% of the exact full-canvas framing of the reference image, with the same pixel coordinates, scale and empty margins. Do not crop, zoom, resize, rotate or recenter; every part must sit exactly where it sits in the reference so it can be stacked back without moving.
```

虹膜，**原文**：

```text
Image 1 is a soft, enlarged crop of a painted amber eye. Image 2 shows the whole eye for style.
Repaint Image 1 as a high-resolution detail of the same painting: the lid edges, iris circle, pupil and highlights stay exactly where they are and keep their size. At this scale the iris becomes a landscape of light: thousands of layered threads in honey, amber and bronze, ragged glowing inner collar around the pupil, crossing arcs, small dark crypts, gold dust caught between the fibres. The pupil is a deep window: blue-black, with faint layered stars at different distances. The white of the eye is quiet, matte, warm grey, dry. Painterly and natural, every thread different.

Canvas lock: preserve 100% of the exact full-canvas framing of Image 1, with the same pixel coordinates, scale and empty margins. Do not crop, zoom, resize, rotate or recenter; every part must sit exactly where it sits in Image 1 so it can be stacked back without moving.
```

落点那块脸，**原文**：

```text
Image 1 is a soft, low-resolution crop of a painted cheek with a golden constellation. Image 2 is the whole painting; use it only to see the style.
Repaint Image 1 as a high-resolution detail of the same painting. Every line and dot stays at its exact place. Add what a master painter would show at this scale: layered translucent warm brush strokes, scattered soft freckles, fine pigment grain, tiny glinting mineral dust in the skin. The constellation lines become hair-thin threads of molten gold, and each dot becomes a small brilliant star: a tiny white-gold core, a delicate uneven corona, a little dust of gold sparks around it.

Canvas lock: preserve 100% of the exact full-canvas framing of Image 1, with the same pixel coordinates, scale and empty margins. Do not crop, zoom, resize, rotate or recenter; every part must sit exactly where it sits in Image 1 so it can be stacked back without moving.
```

### 4. 先定黑洞和星云要多细

**整理。** 这段发给 GPT-6.3-Astra，后面接着贴下面两段英文。

```text
再用 Nano Banana 3 出两张样子图，4K：一张黑洞，一张星云。参考图只放这张人像，只借它的颜色。

黑洞那张不放进片子，是给你照着做的标准。星云那张再拆成由远到近的几层，后面穿过去的时候用。
```

黑洞，**原文**：

```text
Image 1 is only for the colour palette.
Film still, vertical frame: a supermassive black hole seen from slightly above its disc, filling two thirds of the width, placed a little above the middle. The disc is a deep, thick, layered sea of incandescent gas with height: in the foreground we look across torn filaments, dust lanes that block the light behind them, and fine embers; the far side of the disc is bent up over the shadow as a tall soft arch, and a thin second image curls underneath. The approaching left side is brighter and whiter, the right side dimmer and redder. Hugging the pure black shadow is one hair-thin, uneven thread of light, brighter in some places and lost in others.
Behind it a deep teal-black star field with thousands of stars of very different brightness, faint dusty nebula veils, and a few distant galaxies smeared into short arcs near the hole.
65 mm lens, long exposure, gentle halation around the brightest gas, subtle film grain.
It looks like a large-format astrophotograph retouched by a master matte painter: real gas, real depth, natural irregularity, detail at every scale down to single grains of light. Deep blacks are kept. Colours come from Image 1: amber, honey, ember orange, deep teal, ink blue.
```

星云，**原文**：

```text
Image 1 is only for the colour palette.
Film still, vertical frame, looking along a canyon inside a vast nebula. Left and right rise towering pillars and curtains of sculpted gas and dust: dark, dense, cauliflower-edged clouds in front, lit at their rims by warm amber light; behind them translucent teal veils; far in the depth an opening with a single brilliant golden star that lights everything. Fine filaments, shock fronts, small dark globules, dust that catches the light, thousands of tiny stars behind the thin parts. Strong sense of scale and distance with clear foreground, middle and far layers. Gas looks like gas, never like hair or ribbons.
It looks like a large-format astrophotograph retouched by a master matte painter: real gas, real depth, natural irregularity, detail at every scale down to single grains of light. Deep blacks are kept. Colours come from Image 1: amber, honey, ember orange, deep teal, ink blue.
```

### 5. 让每一层动起来

**整理。** 发给 GPT-6.3-Astra。

```text
把人物换成真正的一层层叠：每一层是自己的一张透明图，按远近一张张画上去，各走各的。不要拿一张底图整体扭来扭去。

怎么动：
1. 头一转，各层走的距离不一样。后脑勺的头发和耳朵反着走，脸、眼睛、鼻子依次多走一点，脸前面的头发走得最多。
2. 发根钉在头上，发梢才自由。头一动，头发先留在原处，再追上来，冲过头，再弹回来。不要让每缕头发自己来回晃。
3. 一缕头发分三到五节。发中比发根晚 0.1 到 0.15 秒，发梢一共晚 0.2 到 0.35 秒。粗的慢，细的快，同一边的几缕不要同步。
4. 身体和领圈比头晚 0.15 到 0.2 秒。最前面虚掉的东西，和头反着走。
5. 看过来的时候眼睛先到，头晚 0.1 秒跟上。眨眼闭得快，睁得慢。
6. 头发落在脸上的影子、下巴落在脖子上的影子，跟着一起挪。

推进瞳孔之前，给她编一小段戏：慢慢转过来、抬起头；停住，头发甩过头，再落回来；停稳的时候眨一次眼；轻轻往回歪一点；眼睛看向镜头；镜头推进去。推进的时候，各层从近到远一层层冲出画面，最后只剩脸和眼睛。退回来的时候倒着来一遍。

她在失重里，动作慢，有余韵。脸不许变形，一眼还是原来那个人。

先只做前 5 秒的小尺寸版，再给我一条同样的、每层涂一个纯色的视频。我看得清层和层在滑，你再往下做。
```

### 6. 换掉黑洞和星云

**整理。** 发给 GPT-6.3-Astra。

```text
黑洞照〔黑洞那张图〕做，星云照〔星云那张图〕做。

黑洞：
- 光环是一片有厚度的气体，有高有低，互相遮挡，有黑色的尘带、断口和亮结。不要一层均匀的拉丝，像拉丝金属。
- 颜色从里到外是白金、蜂蜜、琥珀、暗红褐，最后到黑。朝我们转过来的那一侧更白更亮，另一侧更暗更红。
- 贴着黑洞那圈光细得像头发丝，有的地方亮，有的地方断，会被前面的气体挡住。
- 周围有几千颗星，亮度差得很多，靠近黑洞的被拉成弧线。

星云：
- 近、中、远分开走，速度明显不同。气体就像气体，不要像头发，也不要像丝带。
- 从头到尾铺满画面，任何一帧都看不见图片的直边。
- 那颗星小而亮，最近的时候，发白的部分不超过画面宽的 8%。不要十字星芒。

亮的地方光要柔，暗的地方是真的黑。先在黑洞、星云、那颗星各出一张定帧，和参考图左右并排给我看，明显比不过就先别渲整条。
```

### 7. 哪里不对，补哪句

**整理。**

看不出拆了层：

```text
把每层单独涂一个颜色渲一遍给我看。再量一下：推进之前，脸前面那缕头发的发梢，相对脸至少要横着走出画面宽的 6%；前面的头发挪开以后，后面的耳朵或者天空要露得出来。
```

进眼睛又变透明了：

```text
眼皮、睫毛、眼白、皮肤只能被推出画面，任何一帧暂停都不许半透明。接上黑洞的那一刻，光环的外缘要在画面外面，镜头再慢慢看到整个黑洞。
```

金线放大像麻绳：

```text
落回脸颊那一段，金线近看也只有头发丝粗，3 到 5 个像素。皮肤是细腻的笔触，没有一团团的白斑和黑点。不够清楚就再出一张更近的高清图接上。
```
