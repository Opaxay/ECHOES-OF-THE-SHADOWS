/** La nef : le sol usé, les lits au carré, les arcs, la chambre du petit et le mur du fond. */
import { LITS, PIEGES, PLAN as P, type Lit } from '../../src/levels/dortoir.room';
import { hex, type Mat } from '../paint/kit';
import { CHAPEAUX, PETITS_SOULIERS, SOULIERS, cloche, poser } from './dortoir.objets';
import { M, clamp01, fbm, noise, rng, smooth, type Pinceau } from './dortoir.pinceaux';

const SUIE = hex('0d0b1c');
const dansNef = (x: number, y: number) => x >= P.ouest && x < P.est && y >= P.nord - 1 && y < P.sud;

// ───────────── SOL ─────────────
/** Usure : mille ans du même pas au milieu, et deux creux au pied de chaque lit. */
const usure = (x: number, y: number) => { const c = P.axe + Math.sin(y * .008) * 7; return y > P.cloison.y - 8 ? .12 + passage(x, y) : smooth(46, 6, Math.abs(x - c)) * .9; };
/** Dans la chambre : du petit lit à l'ouverture, toujours le même chemin, en contournant le tapis. */
const CHEMIN = [[112, 1142], [140, 1148], [186, 1143], [236, 1133], [284, 1126], [308, 1112], [313, 1090]] as const;
/** 0..1 : combien ces pas ont poli la pierre ici. Bord mangé, et le milieu des dalles plus que leurs joints. */
export function passage(x: number, y: number) {
  if (y < P.cloison.y - 8 || y > 1172) return 0; let d = 99;
  for (let i = 1; i < CHEMIN.length; i++) { const [ax, ay] = CHEMIN[i - 1]!, [bx, by] = CHEMIN[i]!, dx = bx - ax, dy = by - ay, k = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy))); d = Math.min(d, Math.hypot(x - ax - dx * k, (y - ay - dy * k) * 1.35)); }
  return smooth(17, 7, d + (fbm(x * .05, y * .09, 41) - .5) * 9) * Math.min(1, .72 + fbm(x * .13, y * .2, 12) * .6);
}
function sol(d: Pinceau) {
  const R = rng(5150), [fo, fe] = P.filet, allee = (x: number, y: number) => dansNef(x, y) && x >= fo && x < fe && y < P.cloison.y + 1, cote = (x: number, y: number) => dansNef(x, y) && !allee(x, y);
  // l'allée : longues dalles posées en travers, calmes ; sous les lits, un pavage plus serré
  for (let y = P.nord - 2; y < P.cloison.y + 1;) { const h = R.int(27, 36); let x: number = fo; const n = R.pick([2, 3, 3]), cuts = Array.from({ length: n - 1 }, (_, i) => (i + 1) / n + R.range(-.09, .09)); for (const c of [...cuts, 1]) { const x1 = Math.round(fo + (fe - fo) * c); d.pierre(x, y, x1 - x, h, M.allee, .46, R, allee, usure); x = x1; } y += h; }
  for (const [a, b] of [[P.ouest, fo], [fe, P.est]] as const) for (let y = P.nord - 2; y < P.cloison.y + 1;) { const h = R.int(15, 20); for (let x = a - R.int(0, 14); x < b;) { const w = R.int(20, 34); d.pierre(x, y, w, h, R.chance(.72) ? M.dalle : M.dalleB, .36, R, (X, Y) => cote(X, Y) && Y <= P.cloison.y && X >= a && X < b); x += w; } y += h; }
  for (let y = P.cloison.y + 1; y < P.sud;) { const h = R.int(18, 25); for (let x = P.ouest - R.int(0, 20); x < P.est;) { const w = R.int(28, 46); d.pierre(x, y, w, h, R.chance(.66) ? M.dalle : M.dalleB, .42, R, (X, Y) => dansNef(X, Y) && Y > P.cloison.y, usure); x += w; } y += h; }
  // le chemin de la chambre : la pierre y est plus claire, creusée ; son bord d'en bas accroche la lumière. Les joints restent.
  for (let y = P.cloison.y - 8; y < 1172; y++) for (let x = P.ouest; x < P.est; x++) { if (d.s.albedo.data[(y * d.w + x) * 4 + 1]! < 62) continue; const k = passage(x, y), n = Math.floor(k * 3 + (((x + y) & 1) * .5 + (x & 1) * .25)) / 3; if (n > 0) d.shade(x, y, 1 + .26 * n + (k > .5 && passage(x, y + 3) < .5 ? .2 : 0)); }
  // filets de bronze : deux traits qui courent d'un bout à l'autre, usés là où les orteils s'arrêtent
  for (const x of [fo - 1, fe]) for (let y = P.nord + 2; y < P.cloison.y; y++) { const n = noise(y * .11, x, 5), manque = n > .86; d.put(x, y, M.dalle, .1, -.6, .74, 0); d.put(x + 1, y, manque ? M.dalle : M.bronzeNu, manque ? .12 : .5 + (n - .5) * .5 + (y % 37 === 0 ? -.4 : 0), 0, manque ? .8 : 1, 0); }
  // où chacun se tient : deux creux de pied, polis
  for (const l of LITS) for (const s of [-1, 1]) {
    const cx = l.place.x + s * 8, cy = l.place.y + (s * l.cote > 0 ? 2 : -1); for (let y = cy - 5; y <= cy + 5; y++) for (let x = cx - 8; x <= cx + 8; x++) { const u = (x - cx - l.cote * -1.5) / 7, v = (y - cy) / 4, q = Math.hypot(u, v); if (q < 1) d.put(x, y, { ...M.allee, wet: .5 }, .5 + q * .18 + (v > .4 ? .12 : v < -.3 ? -.2 : 0), u * .5, .84 - q * .1, 0); else if (q < 1.26) d.shade(x, y, 1.2); }
  }
  for (const [x, y, rx, ry] of [[118, 1032, 26, 12], [250, 1028, 34, 12], [400, 872, 30, 10], [196, 632, 20, 8], [262, 500, 30, 9], [90, 654, 30, 9]] as const) flaque(d, x, y, rx, ry, x);
}
/** Eau qui a suinté de la voûte : bord franc, fond sombre. */
function flaque(d: Pinceau, cx: number, cy: number, rx: number, ry: number, s: number) {
  const dans = (x: number, y: number) => Math.hypot((x - cx) / rx, (y - cy) / ry) + (fbm(x * .07, y * .12, s) - .5) * 1.1 < .82;
  for (let y = cy - ry * 2; y < cy + ry * 2; y++) for (let x = cx - rx * 2; x < cx + rx * 2; x++) { if (!dansNef(x, y) || d.zAt(x, y) > 0 || !dans(x, y)) continue; const bord = !dans(x - 1, y) || !dans(x + 1, y) || !dans(x, y - 1) || !dans(x, y + 1); d.tint(x, y, hex('101a34'), bord ? .3 : .5); d.setMat(x, y, { wet: bord ? .55 : .9 }); }
}

// ───────────── LITS ─────────────
interface Local { (u: number, y: number, z: number, m: Mat, t: number, nx: number, nz: number): void }
/** Lit de l'ouest : tête à gauche. Celui de l'est est son miroir. `u` : distance à la tête. */
function lit(d: Pinceau, l: Lit) {
  const { y0, y1 } = l, L = P.lit.l, dir = -l.cote, X = (u: number) => (dir > 0 ? l.x0 + u : l.x1 - 1 - u), s = l.rang * 31 + (l.cote > 0 ? 7 : 0), poussiere = l.dort ? 0 : 1;
  const p: Local = (u, y, z, m, t, nx, nz) => d.put(X(u), y - z, m, t, nx * dir, nz, z);
  // le noir de dessous, où les souliers attendent
  for (let y = y0 - 2; y < y1; y++) for (let u = 0; u < L; u++) if (d.zAt(X(u), y) === 0) d.shade(X(u), y, y > y1 - 3 ? .5 : .28);
  for (let u = -1; u <= L; u++) if ((u + s) % 2 && d.zAt(X(u), y1) === 0) d.shade(X(u), y1, .7);
  const bois = (u: number, v: number, k = 0) => .42 + k + (noise(u * .7, v * .12, s) - .5) * .3;
  const panneau = (ua: number, ub: number, h: number) => { // chevet et pied de lit : on en voit la tranche et le dessus
    for (let u = ua; u <= ub; u++) { for (let z = 1; z <= h; z++) p(u, y1, z, M.bois, bois(u, z) + (z === h ? .22 : 0) - (z < 3 ? .2 : 0) + (u === ua ? .06 : u === ub ? -.12 : 0), 0, z === h ? .6 : 0); for (let y = y0; y < y1; y++) p(u, y, h, M.bois, bois(y, u, .16) + (y === y0 ? -.14 : 0), 0, 1); }
  };
  panneau(0, 3, P.lit.chevet); panneau(L - 4, L - 1, P.lit.pied);
  for (let u = 4; u < L - 4; u++) for (let z = P.lit.rail; z <= P.lit.rail + 4; z++) p(u, y1, z, M.bois, bois(z, u, z === P.lit.rail + 4 ? .14 : z === P.lit.rail ? -.18 : 0), 0, z === P.lit.rail + 4 ? .55 : 0);
  // le dessus : drap, rabat, couverture bordée. Chaque pli est au même endroit sur les quarante lits.
  const H = P.lit.h, zone = (u: number) => (u < 27 ? 'drap' : u < 37 ? 'rabat' : 'laine'), raie = (u: number) => (u >= 68 && u < 71) || (u >= 74 && u < 76);
  const ton = (u: number, v: number, z: ReturnType<typeof zone>) => (z === 'drap' ? .5 : z === 'rabat' ? .72 : raie(u) ? .6 : .42) + (fbm(u * .11, v * .16, s, 2) - .5) * .16 + (z === 'laine' && noise(u * .9, v * .9, s) > .7 ? -.07 : 0);
  const mat = (u: number, z: ReturnType<typeof zone>) => (z !== 'laine' ? M.lin : raie(u) ? M.raie : M.laine);
  for (let u = 4; u < L - 4; u++) {
    const z = zone(u), h = z === 'rabat' ? H + 1 : H;
    for (let y = y0 + 1; y < y1; y++) {
      let t = ton(u, y - y0, z), nx = 0, nz = 1; if (y === y1 - 1) { t += .12; nz = .76; } else if (y === y0 + 1) t -= .12;
      if (u === 27 || u === 36) { t += u === 27 ? .12 : -.22; nx = u === 27 ? -.62 : .62; nz = .76; }
      // la croix du pliage : elle ne part plus
      if (z === 'laine' && (u === 57 || y === y0 + 15)) { t -= .13; nz = .8; nx = u === 57 ? .55 : 0; }
      p(u, y, h, mat(u, z), t + poussiere * (noise(u * .35, y * .5, s + 3) > .6 ? .11 : .03), nx, nz);
    }
    for (let k = P.lit.rail + 5; k <= h; k++) {
      const bas = k === P.lit.rail + 5, coin = z === 'laine' && u > L - 17 && Math.abs(u - (L - 17) - (h - k)) < 1; // le coin au carré
      p(u, y1, k, mat(u, z), ton(u, k, z) - .1 - (bas ? .2 : 0) - (coin ? .24 : 0) + (u === 27 ? .1 : u === 36 ? -.2 : 0), coin ? .62 : u === 27 ? -.5 : u === 36 ? .5 : 0, bas ? -.5 : 0);
    }
  }
  // l'oreiller, jamais creusé
  d.bosse(Math.min(X(6), X(23)), Math.max(X(6), X(23)) + 1, y0 + 4, y1 - 3, (x, y) => { const u = (dir > 0 ? x - l.x0 : l.x1 - 1 - x) - 14.5, v = y - (y0 + 14.5), q = (Math.abs(u) / 9) ** 3.2 + (Math.abs(v) / 10.5) ** 3.2; return q >= 1 ? null : H + 1 + 3.6 * Math.pow(1 - q, .5); }, M.lin, (x, y, _z, face) => { const u = ((dir > 0 ? x - l.x0 : l.x1 - 1 - x) - 14.5) / 9, v = (y - y0 - 14.5) / 10.5; return .8 - Math.max(0, v) ** 2 * .3 - Math.max(0, u) ** 3 * .18 - (face ? .12 : 0) - (Math.abs(Math.abs(u) - Math.abs(v)) < .07 && u * u + v * v > 1.1 ? .16 : 0) + (fbm(x * .2, y * .2, s + 5, 2) - .5) * .14; }, { pied: H, mou: .45 });
  // le poteau, le crochet, le chapeau
  const px = l.cote < 0 ? P.poteauO : P.poteauE, py = y0 + 13; for (let z = 1; z <= 62; z++) for (const i of [0, 1]) d.put(px + i, py - z, M.boisGris, .46 - i * .2 + (z === 62 ? .2 : 0) + (noise(z * .3, px, s) - .5) * .2, i ? .5 : -.5, z === 62 ? .7 : 0, z);
  for (const [i, z] of [[0, P.crochet + 2], [0, P.crochet + 1], [1, P.crochet], [0, P.crochet - 1]] as const) d.put(px + i, py + 1 - z, M.fer, .66, 0, .3, z);
  const c = CHAPEAUX[l.chapeau]!, larg = c.r[0]!.length; poser(d, c, l.cote < 0 ? Math.max(P.ouest + 1, px + 1 - c.c) : Math.min(P.est - 1 - larg, px + 1 - c.c), py + 3, P.crochet - c.r.length + 3, { flip: l.cote > 0 });
  // les souliers, cirés, la pointe vers l'allée ; au lit de celui à l'oiseau, une autre paire à côté
  const so = SOULIERS[l.souliers]!, su = 42 + (s % 3) * 3, w = so.r[0]!.length; poser(d, so, dir > 0 ? X(su) : X(su) - w + 1, y1 - 1, 0, { flip: dir < 0, wet: .5 });
  if (l.id === 'o10') poser(d, PETITS_SOULIERS, X(su + 19), y1 - 1, 0, { wet: .5 });
}

/** Une chaîne tombée : maillons couchés, un sur deux de chant. */
export function chaine(d: Pinceau, pts: readonly { x: number; y: number }[], z = 0, m: Mat = M.fer) {
  let reste = 0, n = 0; for (let q = 1; q < pts.length; q++) {
    const a = pts[q - 1]!, b = pts[q]!, L = Math.hypot(b.x - a.x, b.y - a.y), ux = (b.x - a.x) / L, uy = (b.y - a.y) / L; let t = reste;
    for (; t < L; t += 5.4) {
      const cx = a.x + ux * t, cy = a.y + uy * t + Math.sin(t * .13 + q) * 1.6, plat = n++ % 2 === 0;
      for (let j = -3; j <= 3; j++) for (let i = -4; i <= 4; i++) { const u = i * ux + j * uy, v = -i * uy + j * ux, e = plat ? Math.hypot(u / 3.7, v / 2.4) : Math.hypot(u / 3.4, v / 1.1); if (e > 1.05 || (plat && e < .52)) continue; const X = Math.round(cx + i), Y = Math.round(cy + j); d.put(X, Y - z - 1, m, .56 - v * .12 - (plat ? 0 : .1), v * .25, .55, z + 1); if (d.zAt(X, Y + 1) === 0) d.shade(X, Y + 1, .6); }
    }
    reste = t - L;
  }
}

// ───────────── ARCS ─────────────
/** Écart à une demi-ellipse posée sur ses naissances : négatif dans le vide. */
const ellipse = (cx: number, a: number, z0: number, b: number) => (x: number, z: number) => { const X = (x - cx) / a, Z = Math.max(0, z - z0) / b, f = Math.hypot(X, Z) || 1e-6; return z < z0 ? Math.abs(x - cx) - a : (f - 1) / (Math.hypot(X / a, Z / b) / f); };
function arc(d: Pinceau, y: number, k: number) {
  const { pile, naissance: zn, cle, ep } = P.arc, a = P.est - pile - P.axe, D = ellipse(P.axe, a, zn, cle - zn), prof = 12;
  for (const [x0, x1, s] of [[P.ouest, P.ouest + pile, 1], [P.est - pile, P.est, -1]] as const) {
    const bord = s > 0 ? x1 - 1 : x0; for (let z = 1; z < zn + 14; z++) for (let x = x0; x < x1; x++) { const as = Math.floor((z - 1) / 15), joint = (z - 1) % 15 === 0, base = z < 9 ? .1 : 0; d.put(x, y - z, M.taille, .42 + base * .6 + (noise(as, k + x0, 4) - .5) * .16 + (fbm(x * .13, z * .1, k, 2) - .5) * .22 + (x === bord ? .15 : 0) - (joint ? .26 : 0) + (z === 8 ? .2 : 0), x === bord ? s * .6 : 0, joint ? -.6 : z === 8 ? .6 : 0, z); }
    for (let yy = y - 18; yy < y; yy++) for (let x = x0; x < x1; x++) d.put(x, yy - zn - 13, M.nuit, .4, 0, 1, zn + 13);
    for (let i = 0; i < 6; i++) for (let x = x0 - 1; x < x1 + 1; x++) if ((x + i) % 2) d.shade(x, y + i, .5 + i * .08);
  }
  d.bandeau(P.ouest, P.est, y, zn, cle + ep + 2, M.taille, D, ep, (x, z) => Math.atan2((z - zn) / (cle - zn), (x - P.axe) / a) / Math.PI * 25, k, .4);
  // le dessus du cintre : une bande étroite, noire de poussière
  for (let x = P.ouest; x < P.est; x++) { let z = zn + 13; while (z < cle + ep + 4 && D(x, z) < ep) z++; for (let yy = y - prof; yy <= y; yy++) d.put(x, yy - z, M.suieHaute, .34 + (yy === y ? .3 : 0) + (noise(x * .1, yy * .3, k) - .5) * .2, 0, 1, z); }
}

// ───────────── CHAMBRE DU PETIT ─────────────
function cloison(d: Pinceau) {
  const { y, ep, h, x0, x1 } = P.cloison, R = rng(88);
  for (const [a, b] of [[P.ouest, x0], [x1, P.est]] as const) {
    d.appareil(a, b, y, 0, h, M.mur, R, { bw: 36, bh: 14, base: .44 });
    d.flat(h, a, b, y - ep, y, M.taille, (x, yy) => ({ t: .3 + (fbm(x * .1, yy * .2, 6) - .5) * .3 + (yy === y - 1 ? .26 : 0) - ((x + (yy > y - 9 ? 17 : 0)) % 41 === 0 ? .2 : 0), nz: 1 }));
    const bord = a === P.ouest ? b : a; // jambage : pierres longues et courtes, l'arête polie par les épaules
    for (let z = 1; z <= h; z++) { const as = Math.floor((z - 1) / 14), l = as % 2 ? 9 : 14; for (let i = 0; i < l; i++) { const x = a === P.ouest ? bord - 1 - i : bord + i, joint = (z - 1) % 14 === 0 || i === l - 1; d.put(x, y - z, M.taille, .54 + (noise(as, bord, 3) - .5) * .16 + (fbm(x * .2, z * .15, 4, 2) - .5) * .2 + (i === 0 ? .14 : 0) - (joint ? .26 : 0), i === 0 ? (a === P.ouest ? .6 : -.6) : 0, joint ? -.6 : 0, z); } }
    for (let x = a; x < b; x++) for (let z = 1; z < 7; z++) d.put(x, y + 1 - z, M.taille, .34 + (z === 6 ? .26 : 0) - (z === 1 ? .16 : 0) + (noise(x * .1, z, 2) - .5) * .14, 0, z === 6 ? .7 : 0, z);
    for (let i = 0; i < 7; i++) for (let x = a; x < b; x++) if ((x * 3 + i * 5) % 7 > i) d.shade(x, y + 1 + i, .55);
  }
  // l'enduit clair au-dessus du petit lit : quelqu'un l'a refait, d'une main trop grande ; et le reste du seau, au-dessus de celui d'à côté
  for (const [g0, d0, h0] of [[34, 246, 100], [393, 457, 99]] as const) {
  const dans = (x: number, z: number) => Math.min(x - g0, d0 - x, z - 7, h0 - z) + (fbm(x * .05, z * .07, 12, 2) - .5) * 18 + (noise(x * .35, z * .35, 13) - .5) * 2.4 > (g0 > 300 ? 0 : 4);
  for (let z = 7; z < 101; z++) for (let x = g0 - 4; x < Math.min(d0 + 4, P.est); x++) {
    if (!dans(x, z)) continue; const haut = !dans(x, z + 1), bas = !dans(x, z - 1), g = !dans(x - 1, z), r = !dans(x + 1, z), passe = Math.sin(Math.hypot(x - 20, (z + 150)) * .34 + fbm(x * .03, z * .05, 5) * 5);
    d.put(x, y - z, M.enduit, .5 + (fbm(x * .03, z * .05, 9, 3) - .5) * .4 + (passe > .72 ? .07 : 0) + (haut || g ? .16 : 0) - (bas || r ? .2 : 0), g ? -.5 : r ? .5 : 0, haut ? .5 : bas ? -.5 : 0, z);
  } }
  const c = P.petitCrochet; for (const [i, z] of [[0, 3], [0, 2], [0, 1], [0, 0], [1, 0], [2, 0], [2, 1]] as const) d.put(c.x + i, y + 1 - c.z - z, M.fer, i ? .8 : .6, 0, .3, c.z + z); d.shade(c.x + 1, y - c.z + 2, .7); d.shade(c.x + 2, y - c.z + 2, .75);
}
/** Le rideau qu'on a tendu pour lui, noué au jambage par un bout de drap. Trop étroit pour qu'on se mette derrière, et on le voit : plein et pendant jusqu'à terre, il avait l'air d'une cachette, et n'en était pas une. Le noeud est haut : la queue du drap finit au-dessus de sa tête, sinon elle la cachait seule quand on longe le jambage. */
function rideau(d: Pinceau) {
  const { x0, x1, y } = P.cloison, z1 = 97, Y = y - 8, noeud = 71, bas = 52;
  for (let x = x0 - 3; x < x1 + 3; x++) for (const k of [0, 1]) d.put(x, Y - z1 - 1 - k, M.bronze, .4 + k * .26 + (noise(x * .2, k, 3) - .5) * .2, 0, k ? .8 : -.3, z1 + 1 + k);
  // il pend de ses anneaux, se serre au noeud, et la queue s'ouvre à peine dessous
  const large = (z: number) => { if (z >= noeud) { const k = (z - noeud) / (z1 - noeud); return 5 + 19 * Math.pow(k, 1.5); } const k = (noeud - z) / (noeud - bas); return 5 + 5 * Math.sin(Math.min(1, k * 1.25) * Math.PI / 2); };
  for (let z = bas; z <= z1; z++) {
    const l = large(z), haut = z > noeud; for (let x = Math.floor(x1 - l); x < x1; x++) {
      const u = (x1 - x) / l, pli = Math.sin(u * (haut ? 15 : 9) + .6), pli2 = Math.cos(u * (haut ? 15 : 9) + .6); if (z < bas + 2 && Math.sin(x * 1.7) > .2) continue; const bord = u > 1 - 1.3 / l, raie = z > bas + 5 && z < bas + 9;
      d.put(x, Y - z, raie ? M.raie : M.laineBleue, .42 + pli * .2 + (bord ? .14 : 0) + (fbm(x * .1, z * .06, 4, 2) - .5) * .12 - (Math.abs(z - noeud) < 4 ? .12 : 0) + (z === z1 ? .16 : 0), -pli2 * .72, haut ? -.2 : .1, z);
    }
  }
  for (let x = x1 - 7; x < x1 + 3; x++) for (let k = 0; k < 3; k++) d.put(x, Y - noeud - k + (x > x1 - 2 ? -1 : 0), M.lin, .46 + k * .1 - (x === x1 - 7 ? .14 : 0) + (noise(x * .6, k, 5) - .5) * .12, x < x1 - 4 ? -.5 : .2, k === 2 ? .5 : -.1, noeud + k);
  for (let k = 1; k < 7; k++) d.put(x1 - 5 - (k > 3 ? 1 : 0), Y - noeud + k, M.lin, .5 - k * .03, -.3, 0, noeud - k);
  for (let i = 0; i < 6; i++) { const x = x1 - 23 + i * 4 + (i % 2); for (const [a, k] of [[0, 0], [1, 1], [0, 3], [-1, 1]] as const) d.put(x + a, Y + 1 - z1 - k, M.bronzeNu, .6, 0, .3, z1 + k); }
}
/** Pièces cousues : des bouts de toutes leurs couvertures. */
const CLAIRES = [M.paille, M.raie, M.laineRouille, M.lin] as const, SOMBRES = [M.laineBleue, M.laine, M.feutre] as const;
export function patchwork(u: number, v: number): { m: Mat; t: number; couture: boolean } { const cu = Math.floor(u / 8), cv = Math.floor(v / 7), n = Math.abs(cu * 5 + cv * 3 + cu * cv), m = (cu + cv) % 2 ? SOMBRES[n % 3]! : CLAIRES[n % 4]!, fu = ((u % 8) + 8) % 8, fv = ((v % 7) + 7) % 7, couture = fu < 1 || fv < 1; return { m, t: (couture ? .34 : .58) + (couture && (Math.floor(u) + Math.floor(v)) % 3 === 0 ? .3 : 0) + (noise(u * .8, v * .8, 3) - .5) * .12, couture }; }
function petitLit(d: Pinceau) {
  const { x0, x1, y0, y1, h, chevet, pied } = P.petitLit;
  for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) d.shade(x, y, .3); for (let x = x0; x < x1; x++) d.shade(x, y1, .6);
  d.box(x0, x0 + 3, y0, y1, 0, chevet, M.bois, { t: .5, seed: 3 }); d.box(x1 - 3, x1, y0, y1, 0, pied, M.bois, { t: .5, seed: 5 });
  // une lune mal découpée dans le chevet : on l'a voulu joli
  d.face(y1, x0 + 3, x1 - 3, 4, 7, M.bois, (x, z) => ({ t: .46 + (z === 7 ? .16 : 0) + (noise(x * .1, z, 8) - .5) * .2, nz: z === 7 ? .5 : 0 }));
  for (let x = x0 + 3; x < x1 - 3; x++) { for (let y = y0 + 1; y < y1; y++) { const u = x - x0, v = y - y0, drap = u < 15, rab = u >= 15 && u < 20, q = patchwork(u, v); d.put(x, y - h, drap || rab ? M.lin : q.m, drap ? .52 : rab ? .74 : q.t, rab && u === 15 ? -.6 : rab && u === 19 ? .6 : !drap && !rab && q.couture ? .5 : 0, rab && (u === 15 || u === 19) ? .76 : q.couture && !drap && !rab ? .8 : 1, h); } for (let z = 8; z <= h; z++) { const u = x - x0, q = patchwork(u, 20 + (h - z)); d.put(x, y1 - z, u < 20 ? M.lin : q.m, (u < 20 ? .5 : q.t - .1) - (z === 8 ? .18 : 0), 0, z === 8 ? -.5 : 0, z); } }
  d.bosse(x0 + 4, x0 + 15, y0 + 4, y1 - 3, (x, y) => { const q = (Math.abs(x - x0 - 9) / 5.6) ** 3 + (Math.abs(y - y0 - 10.5) / 7) ** 3; return q >= 1 ? null : h + 1 + 3 * Math.pow(1 - q, .5); }, M.lin, (x, y, _z, f) => (f ? .5 : .78) + (noise(x * .4, y * .4, 4) - .5) * .1, { pied: h, mou: .45 });
}
/** On a coulé la petite cloche ici même, à côté du lit : le moule cassé en deux, et le bronze qui a débordé, refroidi en miroir. */
function coulee(d: Pinceau) {
  const f = P.flaque, bord = (x: number, y: number) => Math.hypot((x - f.x) / f.rx, (y - f.y) / f.ry) + (noise(x * .13, y * .2, 31) - .5) * .5 - .1 * Math.sin(Math.atan2((y - f.y) * 2.4, x - f.x) * 5);
  for (let y = f.y - 20; y < f.y + 20; y++) for (let x = f.x - 40; x < f.x + 40; x++) { const q = bord(x, y); if (q < 1) { const e = q > .84; d.put(x, y, { ...M.bronzeNu, wet: e ? .5 : 1, dither: .15 }, e ? (y < f.y ? .4 : .96) : .3 + (fbm(x * .05, y * .1, 5) - .5) * .14, e ? (x - f.x) / f.rx * .5 : 0, e ? .74 : 1, 0); } else if (q < 1.35 && (x + y) % 2) d.tint(x, y, SUIE, .45); }
  for (const [x, y] of [[240, 1181], [246, 1185], [172, 1166], [167, 1169]] as const) { d.put(x, y, { ...M.bronzeNu, wet: .8 }, .7, 0, .8, 0); d.put(x + 1, y, { ...M.bronzeNu, wet: .8 }, .4, .5, .8, 0); }
  // deux coques d'argile, l'empreinte en creux
  for (const [cx, cy, s] of [[232, 1155, 1], [252, 1166, -1]] as const) for (let v = -9; v <= 9; v++) for (let u = -9; u <= 9; u++) {
    const k = (v + 9) / 18, l = 4.6 + 4 * Math.sqrt(k), casse = noise(u * .5, v * .5, cx) > .72 ? 1.4 : 0; if (Math.abs(u) > l - casse || (v === -9 && Math.abs(u) > 3)) continue; const dedans = Math.abs(u) < l - 2.4 && v > -7 && v < 8, z = dedans ? 1 : 3; d.put(cx + u, cy + v - z, M.argile, dedans ? .24 + u * s * .02 + k * .1 : .76 + (noise(u * .6, v * .6, 3) - .5) * .2 - u * .02, dedans ? -u / l * .6 : 0, dedans ? .8 : 1, z); if (!dedans) for (let q = z - 1; q > 0; q--) d.put(cx + u, cy + v - q + 1, M.argile, .34, 0, .1, q);
  }
}

// ───────────── MUR DU FOND ─────────────
function fond(d: Pinceau) {
  const N = P.nord, R = rng(412), n = P.niche, p = P.porte, cn = (n.x0 + n.x1) / 2, hn = (n.x1 - n.x0) / 2, sn = n.h - hn, cp = (p.x0 + p.x1) / 2, hp = (p.x1 - p.x0) / 2, sp = p.h - hp;
  const baie = (c: number, hw: number, s: number) => (x: number, z: number) => (z <= s ? Math.abs(x + .5 - c) - hw : Math.hypot(x + .5 - c, z - s) - hw), dn = baie(cn, hn, sn), dp = baie(cp, hp, sp);
  d.appareil(P.ouest, P.est, N, 0, N, M.mur, R, { bw: 46, bh: 18, base: .43, noir: 150, inside: (x, z) => dn(x, z) >= 0 && dp(x, z) >= 0 });
  for (let x = P.ouest; x < P.est; x++) if (dn(x, 2) >= 0 && dp(x, 2) >= 0) for (let z = 1; z < 10; z++) d.put(x, N + 1 - z, M.taille, .36 + (z === 9 ? .28 : z === 8 ? .08 : 0) - (z === 1 ? .18 : 0) - ((x + 9) % 43 === 0 ? .2 : 0) + (noise(x * .1, z * .4, 3) - .5) * .16, 0, z === 9 ? .72 : 0, z);
  // la niche : une demi-tour creusée, coiffée d'une coquille
  for (let sy = N - n.h; sy < N; sy++) for (let x = n.x0; x < n.x1; x++) {
    const zf = N - sy; if (dn(x, zf) >= 0) continue; const u = (x + .5 - cn) / hn, yb = N - n.prof * Math.sqrt(Math.max(0, 1 - u * u)); if (sy >= yb) { d.put(x, sy, M.allee, .4 - (Math.round(sy - yb) < 3 ? .2 : 0) + (fbm(x * .1, sy * .2, 3) - .5) * .2, 0, 1, 0); continue; }
    const z = yb - sy, coq = z > sn - 6, a = Math.atan2(z - sn + 6, (x - cn) || .01), cote = coq ? Math.abs((((a / Math.PI) * 11) % 1 + 1) % 1 - .5) : 0, as = Math.floor(z / 16), joint = !coq && (z % 16 < 1 || Math.abs(((x + as * 13) % 37)) < 1);
    d.put(x, sy, coq ? M.taille : M.mur, (coq ? .4 + (cote > .4 ? -.24 : cote < .1 ? .1 : 0) : .4 - (joint ? .24 : 0)) - u * .1 - smooth(-9, 0, dn(x, zf)) * .2 - smooth(sn, n.h, z) * .1 + (fbm(x * .1, z * .1, 8) - .5) * .2, joint ? .5 : coq && cote > .4 ? .6 : -u * .3, joint ? -.5 : coq ? -.12 : 0, z);
  }
  const claveau = (c: number, s: number, k: number) => (x: number, z: number) => (z <= s ? (x < c ? 100 : 0) + z / 13 : Math.atan2(z - s, x + .5 - c) / Math.PI * k + 200);
  d.bandeau(n.x0 - 12, n.x1 + 12, N + 2, 1, n.h + 13, M.taille, dn, 11, claveau(cn, sn, 15), 21, .52); d.bandeau(p.x0 - 11, p.x1 + 11, N + 2, 1, p.h + 11, M.taille, dp, 10, claveau(cp, sp, 11), 23, .48);
  // derrière la porte : quelques pas de dalles, puis la fosse d'où monte la braise
  const yp = N - p.prof; for (let sy = N - p.h; sy < N + 2; sy++) for (let x = p.x0; x < p.x1; x++) {
    const zf = N - sy; if (zf > 0 && dp(x, zf) >= 0) continue; const e = -dp(x, Math.max(1, zf)), chaud = smooth(p.prof + 4, 0, sy - yp);
    if (sy >= yp) { const k = sy - yp, joint = k % 11 === 0 || (x + (k > 11 ? 14 : 0)) % 29 === 0; d.put(x, sy, chaud > .55 ? M.braise : M.argile, clamp01(.12 + chaud * .55 - (joint ? .2 : 0) + (fbm(x * .12, sy * .2, 3) - .5) * .24 - smooth(8, 0, e) * .2), 0, joint ? .8 : 1, 0); d.setMat(x, sy, { emit: Math.floor(chaud * chaud * 5 + ((x + sy) % 2) * .5) / 5 * .8 }); }
    else { const z = yp - sy, v = z / (p.h - p.prof), g = clamp01(.86 - v * 1.05 - Math.abs(x - cp) / hp * .2 + (fbm(x * .06, sy * .05, 9) - .5) * .3); d.put(x, sy, M.braise, g * .62, 0, 0, z); d.setMat(x, sy, { emit: Math.floor(g * 6 + ((x + sy) % 2) * .5) / 6 * .85 }); }
  }
  for (let z = 1; z < p.h; z++) for (const x of [p.x0, p.x1 - 1]) if (dp(x, z) < 0) d.shade(x, N - z, .4);
  // l'estrade, deux marches, creusées sous les talons ; et la pierre où il est assis
  const e = P.estrade; const pas = (x: number) => smooth(18, 4, Math.abs(Math.abs(x - cn) - 15));
  d.bloc(e.x0 - 8, e.x1 + 8, N, e.y1, 0, 4, M.taille, R, { t: .46, use: pas }); d.bloc(e.x0, e.x1, N - 4, e.y1 - 9, 4, e.h, M.taille, R, { t: .54, pas: 47, use: pas });
  for (let x = e.x0 - 8; x < e.x1 + 8; x++) for (let i = 0; i < 5; i++) if ((x + i) % 2) d.shade(x, e.y1 + i, .6);
  d.bloc(cn - 24, cn + 24, N - 4, N + 16, e.h, e.h + 20, M.taille, R, { t: .52, pas: 99, use: x => smooth(22, 8, Math.abs(x - cn)) });
  // la poutre et ses ferrures ; la cloche de l'heure est une image à part
  d.box(n.x0 - 16, n.x1 + 16, N + 4, N + 14, 148, 159, M.bois, { t: .42, seed: 5 }); for (const x of [cn - 40, cn + 36]) d.face(N + 15, x, x + 5, 146, 160, M.fer, (_x, z) => ({ t: z === 160 || z === 147 ? .7 : .4, nz: z === 160 ? .6 : 0 }));
  for (const x of [cn - 5, cn + 3]) d.face(N + 15, x, x + 2, 138, 150, M.fer, (xx, z) => ({ t: .5 + ((z & 3) === 0 ? .2 : 0), nx: xx > x ? .5 : -.5 }));
  etabli(d); perches(d);
}
/** L'établi : on y recousait le cuir au bord des cloches, pour que le bronze ne coupe pas la nuque. */
function etabli(d: Pinceau) {
  const { x0, x1, y0, y1, h } = P.etabli, R = rng(63);
  for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) d.shade(x, y, .35);
  for (const x of [x0 + 2, x1 - 7]) d.box(x, x + 5, y0, y1 - 1, 0, h - 4, M.bois, { t: .36, seed: x }); d.box(x0 + 7, x1 - 7, y1 - 6, y1 - 3, 6, 9, M.bois, { t: .34, seed: 2 }); d.box(x0, x1, y0, y1, h - 4, h, M.bois, { t: .46, topT: .52, seed: 77 });
  const Y = (y: number) => y0 + y;
  // une cloche retournée, le cuir à moitié recousu ; l'aiguille est restée dans le dernier point
  const cx = x0 + 28, cy = Y(13); d.lathe(cx, cy, h, [4, 5, 7, 9, 10, 10, 11, 11, 11, 12, 12, 12, 12, 13, 13, 14], M.patine, { t: .46, k: .5, open: M.nuit, seed: 3, bands: [4, 13] });
  for (let a = 0; a < 44; a++) { const w = a / 44 * Math.PI * 2, x = Math.round(cx + Math.cos(w) * 11.4), y = Math.round(cy + Math.sin(w) * 5.4), fini = a > 6 && a < 34; if (fini) { d.put(x, y - h - 17, M.cuir, .6 + (a % 3 === 0 ? .3 : 0), Math.cos(w) * .5, .8, h + 17); d.put(x, y - h - 16, M.cuir, .4, Math.cos(w) * .5, .3, h + 16); } }
  d.fil([[cx + 9, cy + 4, h + 18], [cx + 13, cy + 6, h + 12], [cx + 17, cy + 7, h + 2], [cx + 30, cy + 6, h + 1]], M.lin, .8);
  // une calotte de cuir finie, une plus petite, les chutes, l'alêne, la bobine
  d.bosse(x0 + 56, x0 + 76, y0 + 4, y0 + 18, (x, y) => { const q = Math.hypot((x - x0 - 66) / 9.4, (y - y0 - 11) / 6.4); return q >= 1 ? null : h + 1 + 9 * Math.sqrt(1 - q * q); }, M.cuir, (x, y, z, f) => .5 + (Math.abs(x - x0 - 66) < 1 ? -.2 : 0) + (z - h) * .015 + (f ? -.1 : 0) + ((x + y) % 5 === 0 && Math.abs(x - x0 - 66) < 2.5 ? .3 : 0), { pied: h });
  d.bosse(x0 + 80, x0 + 92, y0 + 10, y0 + 19, (x, y) => { const q = Math.hypot((x - x0 - 86) / 5.4, (y - y0 - 14) / 3.8); return q >= 1 ? null : h + 1 + 5 * Math.sqrt(1 - q * q); }, M.cuir, (x, _y, _z, f) => .62 + (Math.abs(x - x0 - 86) < 1 ? -.24 : 0) + (f ? -.12 : 0), { pied: h });
  for (let i = 0; i < 9; i++) { const x = x0 + R.int(48, 104), y = Y(R.int(3, 23)), w = R.int(3, 7); for (let a = 0; a < w; a++) for (let b = 0; b < 2; b++) if (R.chance(.85)) d.put(x + a, y + b - h - 1, M.cuir, .4 + R.range(0, .3), 0, .9, h + 1); }
  d.fil([[x0 + 60, Y(22), h + 1], [x0 + 71, Y(21), h + 1]], M.fer, .8); d.lathe(x0 + 97, Y(8), h, [3, 2.4, 2, 2, 2, 2, 2.4, 3], M.lin, { t: .6, bands: [2, 4, 6] });
  // au mur, les gabarits de cuir : une taille par homme, la dernière coupée pour un enfant
  const N = P.nord; d.box(x0 - 4, x1 + 6, N, N + 2, 104, 107, M.bois, { t: .4, seed: 6 });
  [13, 11.5, 10.5, 9, 5.4].forEach((r, i) => { const gx = x0 + [6, 32, 57, 80, 100][i]!, H = Math.round(r * 2.5), z1 = 100; for (let k = 0; k < H; k++) { const v = k / (H - 1), w = r * (v < .08 ? .35 : .5 + .42 * Math.sqrt(v) + (v > .9 ? .1 : 0)); for (let q = -Math.round(w); q <= w; q++) { const b = Math.abs(q) > w - 1.2 || k === H - 1, z = z1 - k; d.put(gx + q, N + 2 - z, i === 4 ? M.paille : M.cuir, (i === 4 ? .52 : .4) + (b ? .18 : 0) + (fbm(q * .2 + gx, z * .15, 5, 2) - .5) * .2 - ((b && (q + k) % 3 === 0) ? .3 : 0), b ? Math.sign(q) * .5 : 0, k === 0 ? .6 : 0, z); } } d.put(gx, N + 2 - z1 - 1, M.fer, .8, 0, .5, z1 + 1); d.put(gx, N + 2 - z1 - 2, M.fer, .5, 0, .5, z1 + 2); });
}
/** Les longs éteignoirs, au râtelier. Le crochet de droite est vide. */
function perches(d: Pinceau) {
  const N = P.nord; d.box(429, 457, N, N + 3, 60, 63, M.bois, { t: .42, seed: 8 });
  [[434, 112, 6], [441, 124, 7], [448, 104, 5]].forEach(([x, z, r], i) => { d.fil([[x!, N + 4 + i, 0], [x! + 1, N + 3, z!]], M.boisGris, .56, { ep: 2 }); cloche(d, x! + 1, N + 5, z! - 3, r!, Math.round(r! * 2.1), M.patine, { t: .5, seed: i }); });
}

// ───────────── LE POÊLE ─────────────
/** Une vieille cloche fendue, posée sur des braises : ils n'ont jamais jeté le bronze. */
function poele(d: Pinceau) {
  const { x, y, r, h } = P.poele;
  for (let j = -18; j <= 20; j++) for (let i = -30; i <= 30; i++) { const q = Math.hypot(i / 29, (j - 1) / 17); if (q < 1) { d.put(x + i, y + j, M.cendre, .3 + (fbm(i * .2, j * .3, 6) - .5) * .5 + (q > .9 ? .2 : 0), q > .9 ? i / 29 * .6 : 0, q > .9 ? .74 : 1, 0); } }
  for (let a = 0; a < 7; a++) { const w = a / 7 * Math.PI * 2 + .3; d.box(Math.round(x + Math.cos(w) * 17) - 3, Math.round(x + Math.cos(w) * 17) + 4, Math.round(y + Math.sin(w) * 9) - 3, Math.round(y + Math.sin(w) * 9) + 2, 0, 6, M.taille, { t: .4, seed: a }); }
  for (let j = -9; j <= 11; j++) for (let i = -17; i <= 17; i++) if (Math.hypot(i / 17, j / 10) < 1) { const g = fbm(i * .3, j * .4, 14); d.put(x + i, y + j - 3, g > .54 ? M.braise : M.cendre, g > .54 ? .3 + (g - .54) * 3 : .2 + g * .4, 0, .9, 3); if (g > .54) d.setMat(x + i, y + j - 3, { emit: Math.min(1, (g - .46) * 4) }); }
  cloche(d, x, y, 7, r, h - 8, M.patine, { t: .4, seed: 9 });
  // la fente, d'où sort la seule chaleur de la salle
  let fx = x - 3; for (let z = 7; z < 34; z++) { fx += noise(z * .6, 3, 5) > .62 ? 1 : noise(z * .6, 3, 5) < .3 ? -1 : 0; const w = z < 13 ? 3 : z < 22 ? 2 : 1; for (let i = 0; i < w; i++) { const X = fx + i, dy = 9; const Y = y + dy - z; d.put(X, Y, { ...M.braise, emit: 1 }, .8 - z * .014 - (i === 0 ? .1 : 0), 0, 0, z + .5); } }
  for (let i = -13; i <= 13; i++) { const Y = y + Math.round(Math.sqrt(1 - (i / 21) ** 2) * 10) - 7; d.put(x + i, Y + 1, { ...M.braise, emit: .9 }, .62 - Math.abs(i) * .02 + (noise(i * .5, 2, 7) - .5) * .3, 0, -.6, 6.5); }
}

/** Le dessus des murs : la coupe de la bâtisse, noire, et l'arête de pierre qui la borde. */
function tranches(d: Pinceau) {
  for (let y = 0; y < P.h; y++) {
    for (let x = 0; x < P.ouest; x++) { const e = P.ouest - 1 - x; d.put(x, y, e < 3 ? M.taille : M.nuit, e === 0 ? .4 + (noise(y * .08, 1, 3) - .5) * .3 : e < 3 ? .2 : .3, e === 0 ? .6 : 0, e === 0 ? .7 : 1, 90); }
    for (let x = P.est; x < 480; x++) { const e = x - P.est; d.put(x, y, e < 3 ? M.taille : M.nuit, e === 0 ? .4 + (noise(y * .08, 2, 3) - .5) * .3 : e < 3 ? .2 : .3, e === 0 ? -.6 : 0, e === 0 ? .7 : 1, 90); }
  }
  for (let y = P.sud; y < P.h; y++) for (let x = P.ouest; x < P.est; x++) d.put(x, y, y < P.sud + 3 ? M.taille : M.nuit, y === P.sud ? .44 + (noise(x * .1, 4, 3) - .5) * .3 : .2, 0, y === P.sud ? .7 : 1, 40);
}

export function nef(d: Pinceau) {
  sol(d); tranches(d);
  fond(d); cloison(d); rideau(d); petitLit(d); coulee(d); poele(d);
  for (const l of LITS) lit(d, l);
  P.arcs.forEach((y, k) => arc(d, y, k));
  for (const p of PIEGES) if (p.trace) chaine(d, p.trace);
}
