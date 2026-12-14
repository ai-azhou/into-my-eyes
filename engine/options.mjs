// 所有可以调的参数，只在这里写一份。配置检查、`node kit.mjs options`、AGENTS.md 里的参数表都从这里生成。
// 每条：path 字段路径；say 用户可能怎么说；does 改了会怎样；min/max/def/unit；show 用哪条命令看效果
export const PRESETS = {
  disk: { zh: '厚气体盘', desc: '一圈厚厚的热气横在黑洞前面，后面的光被弯起来拱成一道亮弧。默认就是它', hole: { thickness: 1, tilt: 80.5, spin: 1, brightness: 1, ring: 1, size: 1, bending: 1, stars: 1 }, look: [0, 1, 1, 0], look2: [0, 1, 0, 0] },
  ring: { zh: '细光环', desc: '几乎全黑，只剩一圈又细又亮的光和薄薄一条盘，星星很多，安静', hole: { thickness: .22, tilt: 83, spin: .7, brightness: 1.05, ring: 3.4, size: 1.06, bending: 1.3, stars: 2 }, look: [0, .42, .85, 0], look2: [.7, .6, 0, 0] },
  vortex: { zh: '旋涡', desc: '从上往下看，整片气体像水涡一样往黑洞里卷，转得快，铺满画面', hole: { thickness: .9, tilt: 30, spin: 1.7, brightness: 1.08, ring: .8, size: .92, bending: 1, stars: .8 }, look: [0, 1, 1, .6], look2: [.3, 1.45, 1, 0] },
  ember: { zh: '余烬', desc: '快烧完的盘，暗红色，断成一块一块，到处飘火星', hole: { thickness: 1.3, tilt: 70, spin: .55, brightness: 1.15, ring: .5, size: 1, bending: .8, stars: .5 }, look: [1, 1.15, 1.2, 1.7], look2: [.5, 1.1, .25, .9] },
};
export const PRESET_ALIAS = Object.fromEntries(Object.entries(PRESETS).flatMap(([k, v]) => [[k, k], [v.zh, k]]));

const N = (path, say, does, def, min, max, unit, show, more = {}) => ({ path, type: 'number', say, does, def, min, max, unit, show, ...more });
const P = 'node kit.mjs preview ';
export const GROUPS = [
  ['颜色', 'color'], ['黑洞样式', 'blackhole'], ['时间', 'time'], ['动作', 'motion'], ['落点', 'landing'], ['质感', 'finish'], ['声音', 'sound'], ['导出', 'export']];
export const OPTIONS = [
  { path: 'color.blackhole', type: 'color3', def: 'auto', say: '黑洞换成蓝色 / 换成我要的颜色', does: '"auto" 跟主角的虹膜走；"#3A8DFF" 整圈换成这个颜色；["#亮处","#中间","#暗处"] 从里到外三个颜色', show: P + 'blackhole', range: '"auto"、一个颜色、三个颜色' },
  { path: 'color.nebula', type: 'color', def: 'auto', say: '星云换个颜色', does: '云谷和星空里偏冷的那部分换成这个颜色', show: P + 'nebula', range: '"auto"、"#RRGGBB"' },
  N('color.temperature', '整体暖一点 / 冷一点', '黑洞和星云整体偏暖（正）或偏冷（负）', 0, -1, 1, '', P + 'space'),
  N('color.saturation', '颜色淡一点 / 浓一点', '黑洞和星云的颜色浓淡，0 是黑白', 1, 0, 1.8, '倍', P + 'space'),

  { path: 'blackhole.preset', type: 'enum', def: 'disk', values: Object.keys(PRESETS), alias: PRESET_ALIAS, say: '换一种黑洞', does: 'disk 厚气体盘、ring 细光环、vortex 旋涡、ember 余烬，长什么样看 docs/presets.jpg', show: P + 'blackhole', range: 'disk / ring / vortex / ember' },
  N('blackhole.spin', '转慢一点 / 快一点 / 反着转', '气体转多快，负数反着转', null, -3, 3, '倍', P + 'blackhole', { from: 'preset' }),
  N('blackhole.tilt', '换个角度看 / 立起来一点', '0 是从正上方往下看，85 是几乎从侧面看', null, 0, 85, '度', P + 'blackhole', { from: 'preset' }),
  N('blackhole.thickness', '盘厚一点 / 薄一点', '气体盘的厚薄', null, .15, 2, '倍', P + 'blackhole', { from: 'preset' }),
  N('blackhole.brightness', '亮一点 / 暗一点', '气体盘的亮度', null, .3, 1.8, '倍', P + 'blackhole', { from: 'preset' }),
  N('blackhole.ring', '最里面那圈光粗一点', '紧贴黑心那一圈细光的粗细', null, 0, 6, '倍', P + 'blackhole', { from: 'preset' }),
  N('blackhole.size', '黑洞大一点 / 小一点', '黑心连同盘一起变大变小', null, .55, 1.45, '倍', P + 'blackhole', { from: 'preset' }),
  N('blackhole.bending', '星光弯得厉害一点', '黑洞把后面的星光拉弯的程度，0 是不弯', null, 0, 3, '倍', P + 'blackhole', { from: 'preset' }),
  N('blackhole.stars', '星星多一点 / 少一点', '黑洞周围的星星', null, 0, 3, '倍', P + 'blackhole', { from: 'preset' }),

  N('time.total', '整条短一点 / 长一点', '总共几秒。填了它，下面各段按比例一起缩放；填 null 就用各段加起来的时间', null, 8, 40, '秒', P + 'all', { nullable: '各段相加 = 15' }),
  N('time.opening', '开头多看一会儿人', '主角转头、停住、头发飘的那段', 2.9, 1.4, 12, '秒', P + 'opening'),
  N('time.look', '对视久一点', '眼睛看向镜头到开始推近', .6, .3, 4, '秒', P + 'look'),
  N('time.push', '推近慢一点', '从脸推到眼睛占满画面', 2, 1, 8, '秒', P + 'push'),
  N('time.iris', '进眼睛那段慢一点', '虹膜变成黑洞光环', 1.4, .8, 5, '秒', P + 'iris'),
  N('time.blackhole', '黑洞多看几秒', '看着整个黑洞', 1.7, .8, 10, '秒', P + 'blackhole'),
  N('time.through', '穿过去快一点', '冲进黑心、穿到另一边', 1.3, .7, 5, '秒', P + 'through'),
  N('time.nebula', '星云多看几秒', '飞过云谷、靠近那颗星', 1.6, .8, 8, '秒', P + 'nebula'),
  N('time.back', '退回来慢一点', '从星星里出来，退回全身', 3.5, 1.8, 10, '秒', P + 'back'),

  N('motion.turn', '头多转一点 / 少转一点', '转头、抬头、歪头的幅度，0 是头不动', 1, 0, 1.8, '倍', P + 'opening --move'),
  N('motion.hair', '头发飘得大一点', '头发、耳朵、飘带甩开多远', 1, 0, 2.2, '倍', P + 'opening --move'),
  N('motion.softness', '头发软一点 / 硬一点', '小的硬、回弹快；大的软、慢半拍', 1, .4, 2.2, '倍', P + 'opening --move'),
  N('motion.breath', '呼吸明显一点', '身体起伏和镜头的轻微浮动，0 是没有', 1, 0, 3, '倍', P + 'opening --move'),
  { path: 'motion.blinks', type: 'times', def: 'auto', say: '多眨几次眼 / 别眨眼 / 第 2 秒眨', does: '"auto" 停稳时眨一次，开头很长会多眨；[1.2, 3.5] 在这几秒眨；[] 不眨。没有闭眼图时不起作用', show: P + 'blink', range: '"auto"、[秒, 秒…]、[]' },
  { path: 'motion.eye', type: 'enum', def: 'main', values: ['main', 'other'], alias: { main: 'main', other: 'other' }, say: '从另一只眼睛飞进去', does: 'main 用标记里的第一只眼，other 用第二只', show: P + 'push', range: 'main / other' },

  N('landing.size', '那颗星大一点', '飞出来的那颗星有多大', 1, .4, 2.2, '倍', P + 'landing'),
  N('landing.glow', '星光强一点 / 弱一点', '那颗星的光芒和脸上小星的亮度', 1, 0, 2, '倍', P + 'landing'),

  N('finish.grain', '颗粒感重一点 / 去掉颗粒', '胶片颗粒', 1, 0, 4, '倍', P + 'space'),
  N('finish.bloom', '光晕柔一点 / 去掉光晕', '亮处往外晕开的光', 1, 0, 4, '倍', P + 'space'),
  N('finish.vignette', '四角压暗一点', '画面四角变暗', 1, 0, 4, '倍', P + 'all'),
  N('finish.contrast', '对比强一点 / 灰一点', '整条片子的明暗对比', 1, .75, 1.35, '倍', P + 'all'),

  { path: 'sound.on', type: 'bool', def: true, say: '不要声音', does: 'false 就导出没有声音的视频', show: 'node kit.mjs sound', range: 'true / false' },
  N('sound.volume', '声音大一点 / 小一点', '音量', 1, 0, 1.6, '倍', 'node kit.mjs sound'),
  { path: 'sound.file', type: 'file', def: null, say: '换成我的音乐', does: '把音乐放进工程文件夹，这里写文件名，例如 "my-song.mp3"；null 用自带配乐（按时间轴现场合成）', show: 'node kit.mjs sound', range: 'null 或文件名（mp3 / wav / m4a）' },

  { path: 'export.width', type: 'enum', def: 1080, values: [540, 720, 1080, 1440], alias: { 540: 540, 720: 720, 1080: 1080, 1440: 1440 }, say: '要 2K / 要小一点', does: '画面宽，高自动是宽的 16/9', show: 'node kit.mjs render', range: '540 / 720 / 1080 / 1440' },
  { path: 'export.fps', type: 'enum', def: 60, values: [24, 25, 30, 60], alias: { 24: 24, 25: 25, 30: 30, 60: 60 }, say: '要 30 帧', does: '每秒几张画面', show: 'node kit.mjs render', range: '24 / 25 / 30 / 60' },
  N('export.bitrate', '文件小一点 / 画质高一点', '码率，越大越清楚、文件越大。null 按尺寸自动', null, 2, 80, 'Mbps', 'node kit.mjs render', { nullable: '自动（1080 宽 28，1440 宽 48）' }),
  { path: 'export.loop', type: 'bool', def: true, say: '不要循环', does: 'true 最后一帧接得上第一帧；false 结尾停住，音乐自然收完', show: 'node kit.mjs render', range: 'true / false' },
];
export const OPTION = Object.fromEntries(OPTIONS.map((o) => [o.path, o]));
export const defText = (o) => (o.from === 'preset' ? `跟预设（disk 是 ${PRESETS.disk.hole[o.path.split('.')[1]]}）` : o.nullable || (o.def === null ? 'null' : typeof o.def === 'string' ? `"${o.def}"` : String(o.def)));
export const rangeText = (o) => o.range || `${o.min}–${o.max}${o.unit ? ' ' + o.unit : ''}`;
