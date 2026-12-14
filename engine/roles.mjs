// 图层的固定角色名。用户把图存成这些名字，引擎就知道谁在前、谁在后、怎么动。页面和命令行共用这一份。
// z 越大越靠前。depth 是镜头推近时比脸多放大多少（前景大，背景小）。slide / lift 是头转一整下时的左右 / 上下位移，单位是「脸宽的千分之一」。
// kind：still 跟着身体反向慢移；head 跟头走；hair 摆链；body 身体；cable 甩线；dust 尘点；front 前景。
const R = (o) => o;
export const ROLES = {
  sky: R({ z: 0, kind: 'still', zh: '最远的背景', opaque: true, slide: -9, depth: -.198,
    en: 'ONLY the far background (sky / wall / scenery) with the whole character and every object in front of it removed; paint the hidden area in as a natural continuation. Fully opaque, no transparency', how: '整张铺满，人物和前面的东西都去掉，后面补完整' }),
  far: R({ z: 10, kind: 'still', zh: '远处的东西', slide: -22, depth: -.198,
    en: 'ONLY the distant objects floating behind the character (machines, planets, dust clouds, rings, buildings)', how: '人物后面、天空前面的东西：机械、星球、烟尘、光环' }),
  hair_back: R({ z: 20, kind: 'hair', zh: '后面的头发', amp: 88, slide: -57, depth: -.042, freq: 7.2, damp: 5, lag: .138, ys: .05,
    en: 'ONLY the back hair: the mass of hair BEHIND the head, neck and shoulders, painted complete, including the part normally hidden behind the face and neck', how: '后脑勺和脖子后面的整片头发，被脸挡住的也补完整' }),
  hair_outer: R({ z: 30, kind: 'hair', zh: '两边外侧的头发', amp: 92, slide: -50, depth: .035, freq: 7.9, damp: 4.8, lag: .128, ys: .2,
    en: 'ONLY the outer side hair: the loose locks and loops at the far left / far right silhouette of the hair', how: '轮廓最外面散开的发束、发环' }),
  body: R({ z: 36, kind: 'body', zh: '身体和衣服', slide: -30, lift: 14, depth: .02,
    en: 'ONLY the body below the chin: neck, shoulders, torso, arms and clothes, with the hidden top of the neck painted in under the chin', how: '衣服、手臂和手。脖子画不画都行，没画会自动补' }),
  neck: R({ z: 40, kind: 'neck', zh: '脖子', slide: 24, lift: -21, depth: 0,
    en: 'ONLY the bare neck, complete from under the chin down to the chest, including the parts hidden by the jaw, hair and collar', how: '单独的脖子，上面伸进下巴、下面伸进领口' }),
  ear: R({ z: 44, kind: 'ear', zh: '耳朵', slide: -20, lift: 7, depth: -.038,
    en: 'ONLY the visible ear(s), complete, including the edge hidden by hair', how: '人的耳朵；动物竖着的大耳朵请用 soft' }),
  head: R({ z: 50, kind: 'head', zh: '没有头发的整个头', hero: true, slide: 50, lift: -41, depth: 0,
    en: 'ONLY the head with the whole face: eyes open exactly as in Image 1, brows, nose, mouth, cheeks and jaw. Remove all hair, hat, glasses strings, ears, neck and floating dust, and paint the complete clean forehead, temples and cheeks that were hidden', how: '脸和五官，眼睛睁着；头发、帽子、耳朵、脖子都去掉，额头补完整' }),
  shadow: R({ z: 52, kind: 'shadow', zh: '头发落在脸上的影子', slide: 50, lift: -41, depth: 0, optional: true,
    en: 'ONLY the soft cast shadow that the front hair throws on the face', how: '少见，一般不用给' }),
  crown: R({ z: 56, kind: 'head', zh: '头顶的头发或帽子', slide: 46, lift: -37, depth: 0,
    en: 'ONLY what sits on top of the head: the hair on the crown and the fringe roots, or the hat / beanie / helmet', how: '头顶的头发、刘海根部，或者整顶帽子' }),
  hair_front_l: R({ z: 62, kind: 'hair', zh: '脸前面的头发，画面左边', front: -1, amp: 110, slide: 2, depth: .165, freq: 7.9, damp: 4.5, lag: .128, ys: -.06,
    en: 'ONLY the hair that falls in FRONT of the face, cheek or shoulder on the LEFT side of the picture, root to tip', how: '画面左边、垂在脸或肩膀前面的那几缕' }),
  hair_front_r: R({ z: 63, kind: 'hair', zh: '脸前面的头发，画面右边', front: 1, amp: 104, slide: 2, depth: .165, freq: 8.3, damp: 4.6, lag: .12, ys: .06,
    en: 'ONLY the hair that falls in FRONT of the face, cheek or shoulder on the RIGHT side of the picture, root to tip', how: '画面右边、垂在脸或肩膀前面的那几缕' }),
  soft: R({ z: 54, kind: 'hair', zh: '软的东西', amp: 92, slide: 30, depth: .02, freq: 9, damp: 4.4, lag: .1, ys: .1,
    en: 'ONLY the soft parts that can sway: standing animal ears, ribbons, bow, scarf ends, tail, whiskers or skirt hem', how: '没有头发时用它：竖耳朵、蝴蝶结、飘带、围巾、尾巴、衣摆' }),
  strand: R({ z: 66, kind: 'hair', zh: '飞起来的细发丝', front: 0, amp: 112, slide: -24, depth: .12, freq: 9.4, damp: 4.5, lag: .115, ys: -.1,
    en: 'ONLY a few thin flyaway hair strands drifting away from the main hair, as separate fine lines', how: '几根飞出来的细丝' }),
  fiber: R({ z: 70, kind: 'cable', zh: '发光的线', amp: 64, slide: 0, depth: .149,
    en: 'ONLY the thin glowing lines / cables / light strings, with their soft glow', how: '光纤、灯线、发光的细线' }),
  collar: R({ z: 74, kind: 'body', zh: '领圈或身体前面的东西', slide: -31, lift: 14, depth: .21,
    en: 'ONLY the collar / helmet ring / hood / scarf that sits in FRONT of the neck, complete, including the part hidden behind the chin', how: '压在脖子前面的领圈、帽兜、围脖、项链' }),
  foreground: R({ z: 80, kind: 'front', zh: '最前面虚掉的东西', slide: -75, lift: 42, depth: .81,
    en: 'ONLY the large out-of-focus objects closest to the camera', how: '离镜头最近、虚掉的大块东西' }),
  dust: R({ z: 90, kind: 'dust', zh: '飘在空中的亮点', additive: true, slide: 0, depth: .22,
    en: 'ONLY the small bright floating specks of dust / sparks / snow, on PURE BLACK background', how: '发亮的小尘点、火星、雪点，纯黑底' }),
};
// 不是图层的图：整图、闭眼图、三张近景大图
export const EXTRAS = {
  master: { zh: '整张主角图', how: '一张竖图，或者透明底的主角' },
  eyes_closed: { zh: '闭眼图', how: '整张图只把眼睛改成闭上，别的都不动' },
  eye: { zh: '眼睛大图', how: '眼睛那一块放大重画' },
  iris: { zh: '虹膜大图', how: '一个完整的圆虹膜，正面看，没有眼皮' },
  land: { zh: '落点大图', how: '落点那一小块放大重画' },
  land_near: { zh: '落点更近的大图', how: '可选，比 land 再近一级', optional: true },
};
export const ROLE_NAMES = Object.keys(ROLES);
// hair_front_l_2 → { role:'hair_front_l', index:2 }
export function parseName(stem) {
  const s = stem.toLowerCase().trim();
  if (EXTRAS[s]) return { extra: s, index: 1 };
  if (ROLES[s]) return { role: s, index: 1 };
  const m = /^(.*?)[_-]?(\d{1,2})$/.exec(s);
  if (m && ROLES[m[1]]) return { role: m[1], index: +m[2] };
  return null;
}
export function closest(word, list) {
  const d = (a, b) => {
    const m = Array.from({ length: a.length + 1 }, (_, i) => [i]);
    for (let j = 1; j <= b.length; j++) m[0][j] = j;
    for (let i = 1; i <= a.length; i++) for (let j = 1; j <= b.length; j++)
      m[i][j] = Math.min(m[i - 1][j] + 1, m[i][j - 1] + 1, m[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    return m[a.length][b.length];
  };
  const w = String(word).toLowerCase();
  const all = list.map((n) => [d(w, n.toLowerCase()) - (n.toLowerCase().includes(w) || w.includes(n.toLowerCase()) ? 2 : 0), n]).sort((a, b) => a[0] - b[0]);
  return all[0] && all[0][0] <= Math.max(2, w.length * .5) ? all[0][1] : null;
}
