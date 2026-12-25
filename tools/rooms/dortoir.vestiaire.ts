/** Le vestiaire : l'arche de braise au bout, les formes de bois au mur, deux bancs, un sol creusé par le même trajet. */
import { MUET, VEST as V } from '../../src/levels/dortoir.room';
import { M, clamp01, fbm, noise, rng, smooth, type Pinceau } from './dortoir.pinceaux';

const X0 = 496, X1 = 976, Y0 = 300, Y1 = 904;
/** Tête de bois où l'on enfile une cloche pour la nuit : cou, mâchoire, crâne. */
const forme = (r: number) => Array.from({ length: Math.round(r * 2.9) }, (_, k) => { const v = k / (r * 2.9 - 1); return v < .1 ? r * .78 : v < .24 ? r * .42 : r * (.62 + .4 * Math.sin(Math.min(1, (v - .24) / .5) * Math.PI / 2) - Math.pow(Math.max(0, (v - .62) / .38), 2.4) * .72); });

export function vestiaire(d: Pinceau) {
  const R = rng(2077), N = V.nord, a = V.arche, c = V.axe, dans = (x: number, y: number) => x >= V.ouest && x < V.est && y >= N - 1 && y < V.sud, [f0, f1] = [c - 72, c + 71], allee = (x: number, y: number) => dans(x, y) && x >= f0 && x < f1, use = (x: number, y: number) => smooth(34, 5, Math.abs(x - c - Math.sin(y * .012) * 5));
  for (let y = N - 2; y < V.sud;) { const h = R.int(26, 34); const k = R.range(.4, .6), m = Math.round(f0 + (f1 - f0) * k); d.pierre(f0, y, m - f0, h, M.allee, .44, R, allee, use); d.pierre(m, y, f1 - m, h, M.allee, .44, R, allee, use); y += h; }
  for (const [p, q] of [[V.ouest, f0], [f1, V.est]] as const) for (let y = N - 2; y < V.sud;) { const h = R.int(16, 21); for (let x = p - R.int(0, 14); x < q;) { const w = R.int(22, 36); d.pierre(x, y, w, h, R.chance(.66) ? M.dalleB : M.dalle, .36, R, (X, Y) => dans(X, Y) && X >= p && X < q); x += w; } y += h; }
  for (const x of [f0 - 1, f1]) for (let y = N + 2; y < V.sud; y++) { d.put(x, y, M.dalle, .1, -.6, .74, 0); d.put(x + 1, y, M.bronzeNu, .5 + (noise(y * .11, x, 5) - .5) * .5 - (y % 37 === 0 ? .4 : 0), 0, 1, 0); }
  for (const p of V.places) for (const s of [-1, 1]) { const cx = p.x + s * 8, cy = p.y + (s * p.cote > 0 ? 2 : -1); for (let y = cy - 5; y <= cy + 5; y++) for (let x = cx - 8; x <= cx + 8; x++) { const q = Math.hypot((x - cx + p.cote * 1.5) / 7, (y - cy) / 4); if (q < 1) d.put(x, y, { ...M.allee, wet: .5 }, .5 + q * .18 + (y > cy + 1 ? .1 : y < cy - 1 ? -.18 : 0), (x - cx) / 14, .84 - q * .1, 0); } }
  // la coupe des murs
  for (let y = Y0 - 20; y < Y1 + 16; y++) { for (let x = X0 - 16; x < V.ouest; x++) { const e = V.ouest - 1 - x; d.put(x, y, e < 3 ? M.taille : M.nuit, e === 0 ? .4 + (noise(y * .08, 1, 3) - .5) * .3 : e < 3 ? .2 : .3, e === 0 ? .6 : 0, e === 0 ? .7 : 1, 90); } for (let x = V.est; x < X1; x++) { const e = x - V.est; d.put(x, y, e < 3 ? M.taille : M.nuit, e === 0 ? .4 : e < 3 ? .2 : .3, e === 0 ? -.6 : 0, e === 0 ? .7 : 1, 90); } }
  for (let y = V.sud; y < Y1 + 16; y++) for (let x = V.ouest; x < V.est; x++) d.put(x, y, y < V.sud + 3 ? M.taille : M.nuit, y === V.sud ? .44 : .2, 0, y === V.sud ? .7 : 1, 40);

  // le mur et l'arche
  const hw = (a.x1 - a.x0) / 2, s = a.h - hw, arc = (x: number, z: number) => (z <= s ? Math.abs(x + .5 - c) - hw : Math.hypot(x + .5 - c, z - s) - hw);
  d.appareil(V.ouest, V.est, N, 0, N - Y0 + 20, M.mur, R, { bw: 48, bh: 19, base: .42, noir: 150, inside: (x, z) => arc(x, z) >= 0 });
  for (let x = V.ouest; x < V.est; x++) if (arc(x, 2) >= 0) for (let z = 1; z < 10; z++) d.put(x, N + 1 - z, M.taille, .36 + (z === 9 ? .28 : 0) - (z === 1 ? .18 : 0) - ((x + 9) % 43 === 0 ? .2 : 0) + (noise(x * .1, z * .4, 3) - .5) * .16, 0, z === 9 ? .72 : 0, z);
  d.bandeau(a.x0 - 14, a.x1 + 14, N + 2, 1, a.h + 14, M.taille, arc, 13, (x, z) => (z <= s ? (x < c ? 100 : 0) + z / 14 : Math.atan2(z - s, x + .5 - c) / Math.PI * 11 + 200), 31, .52);
  // au-delà : quelques dalles, puis la fosse où l'on fond
  const yp = N - a.prof; for (let sy = N - a.h; sy < N + 2; sy++) for (let x = a.x0; x < a.x1; x++) {
    const zf = N - sy; if (zf > 0 && arc(x, zf) >= 0) continue; const e = -arc(x, Math.max(1, zf)), ch = smooth(a.prof + 2, 0, sy - yp);
    if (sy >= yp) { const k = sy - yp, j = k % 11 === 0 || (x + (k > 11 ? 14 : 0)) % 29 === 0; d.put(x, sy, ch > .5 ? M.braise : M.argile, clamp01(.14 + ch * .56 - (j ? .2 : 0) + (fbm(x * .12, sy * .2, 3) - .5) * .22 - smooth(8, 0, e) * .2), 0, j ? .8 : 1, 0); d.setMat(x, sy, { emit: Math.floor(ch * ch * 5 + ((x + sy) % 2) * .5) / 5 * .85 }); }
    else { const z = yp - sy, v = z / (a.h - a.prof), g = clamp01(.96 - v * .98 - Math.abs(x - c) / hw * .22 + (fbm(x * .06, sy * .05, 9) - .5) * .3); d.put(x, sy, M.braise, g * .66, 0, 0, z); d.setMat(x, sy, { emit: Math.floor(g * 6 + ((x + sy) % 2) * .5) / 6 * .9 }); }
  }

  // les étagères : trente-neuf têtes, une par homme ; la dernière, plus bas, est d'une autre taille
  const planche = (x0: number, x1: number, z: number) => { d.box(x0, x1, N, N + 9, z - 4, z, M.bois, { t: .44, topT: .5, seed: z + x0 }); for (const x of [x0 + 8, x1 - 11]) d.face(N + 4, x, x + 3, z - 14, z - 4, M.fer, (_x, q) => ({ t: .5 - (z - 4 - q) * .02, nz: .2 })); for (let x = x0; x < x1; x++) for (let k = 5; k < 10; k++) if ((x + k) % 2) d.shade(x, N - z + k, .55); };
  let n = 0; for (const [cote, e] of [[0, V.etageres.ouest], [1, V.etageres.est]] as const) for (const z of V.etageres.z) {
    planche(e.x0, e.x1, z); const pas = (e.x1 - e.x0 - 10) / V.etageres.n; for (let i = 0; i < V.etageres.n; i++) { if (cote && z === V.etageres.z[0] && i === V.etageres.n - 1) continue; const x = Math.round(e.x0 + 5 + pas * (i + .5)); d.lathe(x, N + 5, z, forme(5.6 + noise(n * 2.7, 1, 4) * .9), M.boisGris, { t: .62 + (noise(n * 3.1, 2, 4) - .5) * .16, k: .42, seed: n }); n++; }
  }
  planche(V.petite.x - 11, V.petite.x + 12, V.petite.z); d.lathe(V.petite.x, N + 5, V.petite.z, forme(3.7), M.paille, { t: .56, k: .42, seed: 77 });
  // à droite, les capotes ; à gauche, les patères sont nues
  for (const x of [540, 568, 596, 624, 652]) d.fil([[x, N + 2, 46], [x, N + 5, 45], [x + 2, N + 5, 47]], M.fer, .7);
  for (const [i, x] of [812, 842, 872, 902].entries()) capote(d, x, N + 4, i);
  for (const b of V.bancs) {
    for (let y = b.y0; y < b.y1; y++) for (let x = b.x0; x < b.x1; x++) d.shade(x, y, .4); const ch = b.x0 < c ? b.x1 - 2 : b.x0;
    for (let y = b.y0; y < b.y1; y++) for (let x = b.x0; x < b.x1; x++) { const j = (x - b.x0) % 5 === 4, bout = y === b.y0 || y === b.y1 - 1; d.put(x, y - 14, M.bois, .5 + (noise(y * .08, x * .8, 5) - .5) * .3 - (j ? .28 : 0) + (x === ch ? .14 : 0) - (bout ? .1 : 0), j ? .55 : 0, j ? .8 : 1, 14); }
    d.face(b.y1, b.x0, b.x1, 0, 14, M.bois, (_x, z) => ({ t: .34 + (z > 11 ? .16 : 0), nz: z === 14 ? .5 : 0 })); for (let y = b.y1; y < b.y1 + 5; y++) for (let x = b.x0; x < b.x1; x++) if ((x + y) % 2) d.shade(x, y, .6);
    for (let y = b.y0; y < b.y1; y++) for (let k = 0; k < 5; k++) if ((y + k) % 2 || k < 2) d.shade(b.x0 < c ? b.x1 + k : b.x0 - 1 - k, y, .5 + k * .08);
  }
  muet(d);
}
/** L'estrade et la pierre de celui qui sonnait l'heure ici, comme dans la nef ; sa cloche pend de la voûte par deux chaînes. */
function muet(d: Pinceau) {
  const e = MUET.estrade, x = MUET.sonneur.x, y = MUET.sonneur.y, yc = MUET.cloche.y, R = rng(919), pas = (X: number) => smooth(18, 4, Math.abs(Math.abs(X - x) - 15));
  d.bloc(e.x0 - 8, e.x1 + 8, e.y0, e.y1, 0, 4, M.taille, R, { t: .46, use: pas }); d.bloc(e.x0, e.x1, e.y0 + 2, e.y1 - 9, 4, e.h, M.taille, R, { t: .54, pas: 47, use: pas });
  for (let X = e.x0 - 8; X < e.x1 + 8; X++) for (let i = 0; i < 5; i++) if ((X + i) % 2) d.shade(X, e.y1 + i, .6);
  for (let Y = e.y0 + 4; Y < e.y1; Y++) for (let i = 1; i < 6; i++) if ((Y + i) % 2 || i < 3) d.shade(e.x0 - 8 - i, Y, .5 + i * .08);
  d.bloc(x - 24, x + 24, y - 32, y - 11, e.h, e.h + 20, M.taille, R, { t: .52, pas: 99, use: X => smooth(22, 8, Math.abs(X - x)) });
  // chaque maillon, un de face, un de chant, se perd dans le noir de la voûte
  for (const cx of [x - 7, x + 5]) for (let z = 144, m = 0; z < 300; z += 5, m++) for (let k = 0; k < 6; k++) for (let i = 0; i < 4; i++) { const plat = m % 2 === 0; if (plat ? !(k === 0 || k === 5 ? i === 1 || i === 2 : i === 0 || i === 3) : i !== 1 && i !== 2) continue; d.put(cx + i, yc - z - k, M.fer, .86 - (i > 1 ? .2 : 0) - smooth(190, 296, z) * .7, i < 2 ? -.5 : .5, .2, z + k); }
}
/** Une capote à sa patère : les épaules tombent, trois plis, l'ourlet lourd. */
function capote(d: Pinceau, x: number, y: number, s: number) {
  const h = 42 - s % 2 * 3; for (let z = 5 + s % 2 * 3; z <= 5 + h; z++) { const v = (5 + h - z) / h, w = Math.min(4 + v * 26, 10 + v * 3.4) + Math.sin(z * .4 + s) * .4; for (let i = -Math.round(w); i <= w; i++) { const u = i / w, pli = Math.sin(u * 7 + s * 2 + v * .6), bord = Math.abs(i) > w - 1.1; d.put(x + i, y - z, s === 2 ? M.laineRouille : s === 1 ? M.laine : M.feutre, .42 + pli * .13 * (.3 + v) - u * .08 + (v < .06 ? .2 : 0) - (z < 8 + s % 2 * 3 ? .14 : 0) + (i === 0 && v > .1 ? -.16 : 0), bord ? Math.sign(i) * .6 : pli > .86 || pli < -.86 ? pli * .6 : u * .14, v < .06 ? .6 : 0, z); } }
  for (let k = 0; k < 4; k++) d.put(x + 2, y - 38 + k * 8, M.bronzeNu, .7, 0, .3, 38 - k * 8);
  for (let i = -13; i <= 13; i++) for (let k = 0; k < 3; k++) if ((i + k) % 2) d.shade(x + i, y + k, .6);
}
