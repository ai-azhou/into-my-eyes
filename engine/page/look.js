// 配置里的颜色和黑洞样式 → 着色器要的数
import { PRESETS } from '../options.mjs';
const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255);
const lin = (c) => c.map((v) => (v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4));
export function lab(rgb) {
  const [r, g, b] = lin(rgb), l = Math.cbrt(.4122 * r + .5363 * g + .0515 * b), m = Math.cbrt(.2119 * r + .6807 * g + .1074 * b), s = Math.cbrt(.0883 * r + .2817 * g + .63 * b);
  return [.2105 * l + .7936 * m - .0041 * s, 1.978 * l - 2.4286 * m + .4506 * s, .0259 * l + .7828 * m - .8087 * s];
}
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
export const AMBER = 1.17, TEAL = -2.98; // 自带素材里，气体和天空各自的色相（Oklab 弧度）

export function look(cfg, palette) {
  const C = cfg.color, B = { ...PRESETS[cfg.blackhole.preset].hole }, own = cfg.blackhole;
  for (const k of ['thickness', 'tilt', 'spin', 'brightness', 'ring', 'size', 'bending', 'stars']) if (own[k] !== null && own[k] !== undefined) B[k] = own[k];
  const P = PRESETS[cfg.blackhole.preset], tint = [0, 1, 0, 1], rampOn = [0, C.temperature, C.saturation, 0]; let A = [1, 1, 1], M = [1, 1, 1], Z = [0, 0, 0], iris = palette.hue, chroma = palette.chroma;
  const bh = C.blackhole;
  if (Array.isArray(bh)) { rampOn[0] = 1; A = hex(bh[0]); M = hex(bh[1]); Z = hex(bh[2]); const q = lab(M); iris = Math.atan2(q[2], q[1]); }
  else if (bh !== 'auto') { const q = lab(hex(bh)); iris = Math.atan2(q[2], q[1]); chroma = Math.hypot(q[1], q[2]); }
  const given = bh !== 'auto';
  let turn = wrap(iris - AMBER); if (!given && Math.abs(turn) < .3) turn = 0;
  if (!rampOn[0]) { tint[0] = turn; tint[1] = given ? Math.min(1.35, Math.max(.05, chroma / .125)) : chroma < .012 ? .3 : 1; }
  if (C.nebula === 'auto' && turn) { const d = wrap(iris - TEAL); if (Math.abs(d) < 1.35) { tint[2] = Math.max(-.65, Math.min(.65, d)); tint[3] = .85; } } // 黑洞和天空颜色挨着时，让天空往黑洞靠，不发脏
  if (C.nebula !== 'auto') { const q = lab(hex(C.nebula)); tint[2] = wrap(Math.atan2(q[2], q[1]) - TEAL); tint[3] = Math.min(2.2, Math.max(.05, Math.hypot(q[1], q[2]) / .07)); }
  rampOn[3] = rampOn[0] || turn || tint[1] !== 1 || tint[2] || tint[3] !== 1 || C.temperature || C.saturation !== 1 ? 1 : 0;
  const F = cfg.finish, h = iris, warm = Math.cos(h - AMBER) > .7;
  return {
    grade: { uTint: tint, uRampOn: rampOn, uRampA: A, uRampB: M, uRampC: Z },
    hole: { uBH: [B.thickness, B.tilt * Math.PI / 180, B.spin, B.brightness], uBH2: [B.ring, B.size, B.bending, B.stars], uLook: P.look, uLook2: P.look2 },
    fog: 1, spark: warm ? [1.04, .60, .19, 1] : [1, .95, .9, 1], finish: [F.grain, F.bloom, F.vignette, F.contrast],
  };
}
