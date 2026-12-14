// 认人脸：找到两只眼睛的虹膜在哪、多大。真人、半写实、一部分动漫认得出；猫、公仔认不出，返回空，走 mark-tools.js 的老办法
import { open, grab, toCanvas } from './imaging.js';

let model = null;
async function load(base) {
  if (model) return model; const dir = `${base}/engine/vendor/mediapipe`, { FaceLandmarker } = await import(`${dir}/vision_bundle.mjs`);
  return (model = await FaceLandmarker.createFromOptions({ wasmLoaderPath: `${dir}/vision_wasm_internal.js`, wasmBinaryPath: `${dir}/vision_wasm_internal.wasm` }, { baseOptions: { modelAssetPath: `${dir}/face_landmarker.task`, delegate: 'CPU' }, runningMode: 'IMAGE', numFaces: 3, minFaceDetectionConfidence: .4, minFacePresenceConfidence: .4 }));
}
// 整张找一遍，再切成几块找（脸小的时候整张里看不见）。box 是原图里的方块 [左, 上, 边长]
async function look(m, im, [x, y, w], N = 768) { const g = grab(im.b, N, N, [x, y, w, w]); for (let i = 0; i < N * N; i++) { const a = g.d[i * 4 + 3] / 255; if (a < 1) for (let k = 0; k < 3; k++) g.d[i * 4 + k] = g.d[i * 4 + k] * a + 118 * (1 - a); g.d[i * 4 + 3] = 255; }
  const r = m.detect(toCanvas(g)); return r.faceLandmarks.map((p) => { const at = (i) => [x + p[i].x * w, y + p[i].y * w], eye = (c, ring) => { const o = at(c), v = ring.map(at), d = v.map((q) => Math.hypot(q[0] - o[0], q[1] - o[1])); return [...o, (d[0] + d[1] + d[2] + d[3]) / 4]; }, xs = p.map((q) => q.x), ys = p.map((q) => q.y);
    const line = (v) => v.map(at).sort((a, b) => a[0] - b[0]), two = [{ e: eye(468, [469, 470, 471, 472]), top: line([33, 246, 161, 160, 159, 158, 157, 173, 133]), bottom: line([33, 7, 163, 144, 145, 153, 154, 155, 133]) }, { e: eye(473, [474, 475, 476, 477]), top: line([362, 398, 384, 385, 386, 387, 388, 466, 263]), bottom: line([362, 382, 381, 380, 374, 373, 390, 249, 263]) }].sort((a, b) => a.e[0] - b.e[0]);
    return { eyes: two.map((v) => v.e), lids: two.map(({ top, bottom }) => ({ top, bottom })), box: [x + Math.min(...xs) * w, y + Math.min(...ys) * w, (Math.max(...xs) - Math.min(...xs)) * w, (Math.max(...ys) - Math.min(...ys)) * w] }; }); }
export async function findFaces(url, base) {
  const im = await open(url), m = await load(base), W = im.w, H = im.h, L = Math.max(W, H), S = Math.min(W, H), tries = [[(W - L) / 2, (H - L) / 2, L]], found = [];
  for (const k of [1, .6, .36]) { const w = S * k, nx = Math.max(1, Math.ceil((W - w) / (w * .5)) + 1), ny = Math.max(1, Math.ceil((H * .8 - w) / (w * .5)) + 1); for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) tries.push([nx > 1 ? (W - w) * i / (nx - 1) : (W - w) / 2, Math.max(0, ny > 1 ? (H * .8 - w) * j / (ny - 1) : 0), w]); }
  for (const t of tries) { for (const f of await look(m, im, t)) if (!found.some((o) => Math.hypot(o.eyes[0][0] - f.eyes[0][0], o.eyes[0][1] - f.eyes[0][1]) < f.box[2] * .3)) found.push(f); if (found.length) break; }
  for (const f of found) { const w = Math.max(f.box[2], f.box[3]) * 1.7, c = [f.box[0] + f.box[2] / 2, f.box[1] + f.box[3] / 2], again = (await look(m, im, [c[0] - w / 2, c[1] - w / 2, w], 1024))[0]; if (again) Object.assign(f, again); } // 贴近了再量一次，更准
  return found.sort((a, b) => b.box[2] * b.box[3] - a.box[2] * a.box[3]);
}
