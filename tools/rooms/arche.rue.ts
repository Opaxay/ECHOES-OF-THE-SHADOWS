/** LA RUE : cinq volées de marches, six portes, et tout en haut celle qu'on a barrée. */
import { MAISONS, PLAN, nord, sud } from '../../src/levels/arche.room';
import type { Maison } from '../../src/levels/arche.room';
import { RAMPS, hex, ramp } from '../paint/kit';
import type { Mat, Rng } from '../paint/kit';
import { M } from './arche.fresque';
import { avertir } from './arche.tags';
import { Deco, R2, fbm, grain, noise, rng, smooth } from './seuil.brushes';

const P = PLAN, A = P.arche, V = P.passage, FIN = 1200;
const ecran = (m: Mat): Mat => ({ ...m, screen: 1 });
/** Un enduit et une couleur de bois par maison : on doit pouvoir dire « la bleue », « la rouge ». */
const TEINTES: Record<string, { mur: Mat; bois: Mat; toit: 'tuile' | 'plat' | 'ruine' }> = {
  m1: { mur: ecran({ ramp: ramp('3c2838 6c4450 9c6a62 c49878 e0c094 f4dcb4'), dither: .35 }), bois: ecran({ ramp: ramp('14202c 203844 345864 54807c 84a898 bccab0'), dither: .3 }), toit: 'tuile' },
  m2: { mur: ecran({ ramp: ramp('2c2848 4a4468 706688 9c8ca0 c4b0b4 e4d0c4'), dither: .35 }), bois: ecran({ ramp: ramp('1e1228 3c2440 64384c 905850 bc845c dcb47c'), dither: .3 }), toit: 'plat' },
  m3: { mur: M.moellon, bois: ecran({ ramp: RAMPS.boisGris, dither: .4 }), toit: 'ruine' },
  m4: { mur: ecran({ ramp: ramp('40263c 74404c a46258 cc8c6c e8b88c f8dcb0'), dither: .35 }), bois: ecran({ ramp: ramp('1c0c1c 401a2a 702c38 a0483e cc7850 ecb07c'), dither: .3 }), toit: 'tuile' },
  m5: { mur: M.chaux, bois: ecran({ ramp: ramp('101628 1e2c4c 344c70 58749a 8ca4b8 c0ccc4'), dither: .3 }), toit: 'plat' },
  m6: { mur: ecran({ ramp: ramp('34283c 5c485a 887070 b09884 d0bc9c ecdcb8'), dither: .35 }), bois: ecran({ ramp: R2.chene, dither: .35 }), toit: 'tuile' },
};
const OR = ecran({ ramp: ramp('7c3426 b05c2c cc863c dca850 ecc478'), dither: .35, emit: .92 });
const enMaison = (x: number) => MAISONS.find(m => x >= m.x0 && x < m.x1);
export const trouee = (x: number) => x >= P.ouest && x < A.x0 && !enMaison(x);

/** Le garde-corps des trouées : du fer, donc du jour. Dit ce qui arrête la lumière à la hauteur z. */
export const grille = (x: number, z: number) => z <= 2 || (z > 13 && z <= 15) || (z < 15 && x % 6 === 0) || (z > 6 && z <= 7) || (z <= 18 && bord(x));
const bord = (x: number) => MAISONS.some(m => x === m.x0 - 1 || x === m.x0 - 2 || x === m.x1 || x === m.x1 + 1);

function chaussee(d: Deco, R: Rng) {
  const cw = 17, ch = 9, pts = new Map<string, readonly [number, number, number]>();
  const at = (i: number, j: number) => { const k = `${i},${j}`; let p = pts.get(k); if (!p) { p = [(i + (j & 1) * .5 + R.range(.12, .88)) * cw, (j + R.range(.18, .82)) * ch, R()]; pts.set(k, p); } return p; };
  const volee = (x: number) => { for (let i = 0; i < MAISONS.length; i++) { const a = i < 5 ? MAISONS[i]!.x1 : 1e9, b = i < 4 ? MAISONS[i + 1]!.x0 : A.x0; if (x >= a && x < b) return a; } return null; };
  for (let x = 0; x < FIN; x++) {
    const n = nord(x), s = sud(x), v = volee(x), k = v === null ? 0 : Math.min(3, Math.floor((x - v) / P.giron)), u = v === null ? -1 : x - v - k * P.giron, large = v !== null && k === 3 && u >= P.giron;
    for (let y = n; y < s; y++) {
      const q = y - n, creux = Math.abs(q - 31 - Math.sin(x * .03) * 1.5);
      if (v !== null && !large) { // une marche : une longue pierre, le nez usé au milieu du passage
        const pi = Math.floor((q + noise(k, v, 3) * 14) / 17), us = smooth(26, 4, Math.abs(q - 28)), t = .56 + noise(pi, k + v, 4) * .16 + (fbm(x * .16, y * .16, 6) - .5) * .26 + us * .08;
        d.put(x, y, M.pierre, u === 0 ? t + .22 : u === 10 ? .24 : u === 9 ? t - .1 : t - (((q + Math.round(noise(k, v, 3) * 14)) % 17) === 0 ? .26 : 0), u === 10 ? -.5 : 0, .95, 0); continue;
      }
      const ci = Math.floor(x / cw), cj = Math.floor(q / ch); let a = 1e9, b = 1e9, p0 = at(ci, cj), p1 = p0;
      for (let j = cj - 2; j <= cj + 2; j++) for (let i = ci - 2; i <= ci + 2; i++) { const p = at(i, j), e = Math.hypot(p[0] - x, (p[1] - q) * 1.75) + (noise(x * .3, y * .3, 3) - .5) * 1.4; if (e < a) { b = a; p1 = p0; a = e; p0 = p; } else if (e < b) { b = e; p1 = p; } }
      const e = b - a; let t = .5 + (p0[2] * 7 % 1 - .5) * .24 + (fbm(x * .12, y * .2, 8) - .5) * .3; if (e < 1.6) t = .14; else if (e < 3.2) t += p1[1] < p0[1] ? .16 : -.1; if (creux < 2) t -= .16 - creux * .05;
      d.put(x, y, M.pierre, t, 0, .95, 0);
    }
    // le rebord, puis le vide noir de la rue d'en dessous
    for (let y = s - 4; y < P.h; y++) { const q = y - s + 4; d.put(x, y, q < 5 ? M.pierre : M.noir, q === 0 ? .86 : q < 5 ? .44 - (q === 4 ? .24 : 0) - ((x + (v ?? 0)) % 23 === 0 ? .2 : 0) + (noise(x * .2, q, 3) - .5) * .16 : .3 - q * .008 - (q % 11 === 0 || (x + (Math.floor(q / 11) & 1) * 13) % 26 === 0 ? .14 : 0) + (noise(x * .2, y * .3, 5) - .5) * .2, 0, q === 0 ? .9 : 0, 0); }
  }
  for (let i = 0; i < 90; i++) { const x = R.int(P.ouest, FIN - 20), v = volee(x); if (v !== null) continue; const y = R.chance(.7) ? nord(x) + R.int(1, 4) : sud(x) - R.int(6, 9); if (x > V.x0 - 6 && x < V.x1 + 6) continue; d.tuft(x, y, R, R.int(1, 3), R.int(2, 4), { ramp: R2.paille }); }
  for (let i = 0; i < 26; i++) { const x = R.int(P.ouest, FIN - 20), s = sud(x); if (volee(x) !== null) continue; const l = R.int(5, 16); for (let q = 0; q < l; q++) for (const e of [0, 1]) d.put(x + e + Math.round(Math.sin(q * .6 + i) * 1.2), s + 1 + q, M.paille, .42 - q * .02 - e * .1, 0, .2, 0); }
  // devant chaque maison, le mur tient l'ombre
  for (const m of [...MAISONS, { x0: A.x0, x1: A.x1, n: A.n }]) d.contact(m.x0, m.x1, m.n, 7, .55); d.contact(0, P.ouest, 344, 7, .5);
}

function facade(d: Deco, m: Maison, R: Rng, sd: number) {
  const N = m.n, T = TEINTES[m.id]!, w = m.x1 - m.x0, p = m.porte, mort = T.toit === 'ruine', haut = (x: number) => !mort ? m.h : Math.round(m.h - 30 * smooth(.35, 1, (x - m.x0) / w) + (noise(Math.floor(x / 7), 1, sd) - .5) * 16);
  d.face(N, m.x0, m.x1, 0, m.h + 12, T.mur, (x, z) => {
    if (z > haut(x)) return null; const b = Math.min(x - m.x0, m.x1 - 1 - x), r = Math.floor(z / 9), q = 6 + (r & 1) * 4;
    if (b < q && !mort) { const j = z % 9 === 0 || b === q - 1; return { m: M.taille, t: (j ? .24 : .54 + noise(r, sd, 3) * .16 + (fbm(x * .2, z * .2, sd) - .5) * .3) + (z % 9 === 8 ? .1 : 0), nx: x === m.x0 ? -.7 : x === m.x1 - 1 ? .7 : 0 }; }
    if (z < 13 && !mort) return { m: M.taille, t: .42 + (fbm(x * .16, z * .3, sd + 2) - .5) * .4 + (z === 12 ? .26 : 0) - (x % 29 === 0 ? .2 : 0), nz: z === 12 ? .7 : 0 };
    const nu = mort || fbm(x * .045, z * .055, sd + 3) + smooth(40, 12, z) * .06 > .68; if (nu) { const e = noise(r, 3, sd) * 24, u = (x + e) % 21, j = z % 9 === 0 || Math.floor(u) === 0; return { m: M.moellon, t: j ? .16 : .42 + noise(r * 3, Math.floor((x + e) / 21), sd) * .22 + (fbm(x * .2, z * .2, 6) - .5) * .3 }; }
    const bordN = fbm(x * .045, (z + 1) * .055, sd + 3) + smooth(40, 12, z + 1) * .06 > .68;
    return { t: .58 + (fbm(x * .025, z * .03, sd) - .5) * .5 + (fbm(x * .3, z * .4, sd + 1, 2) - .5) * .1 - smooth(34, 12, z) * .1 - (bordN ? .22 : 0) - smooth(26, 0, m.h - z) * .12, nx: (fbm((x - 1) * .1, z * .1, 4) - fbm((x + 1) * .1, z * .1, 4)) * 1.4 };
  });
  for (let i = 0; i < 2; i++) d.crack(R.int(m.x0 + 16, m.x1 - 16), N - R.int(70, m.h - 12), R.int(26, 56), R.range(-.3, .3), R);
  // toiture
  if (T.toit === 'tuile') {
    d.box(m.x0 - 5, m.x1 + 5, N - 2, N + 4, m.h - 5, m.h, M.bois, { t: .4 }); for (let x = m.x0 + 5; x < m.x1; x += 14) d.box(x, x + 5, N, N + 4, m.h - 11, m.h - 5, M.bois, { t: .36 });
    const rg = m.id === 'm6' ? 24 : 32; for (let j = 0; j < rg; j++) for (let x = m.x0 - 6 + (j >> 2); x < m.x1 + 6 - (j >> 2); x++) { const c = (x + Math.floor(j / 6) * 3) % 7, r = j % 6, casse = noise(Math.floor(x / 7) * 1.7, Math.floor(j / 6) * 2.3, sd) > .9; d.put(x, N + 3 - m.h - j, M.brique, casse ? .12 : .46 + (noise(Math.floor(x / 7), Math.floor(j / 6), sd) - .5) * .34 - (r === 5 ? .22 : 0) + (r === 0 ? .14 : 0) - (c === 0 ? .2 : c === 3 ? -.1 : 0) + (j === rg - 1 ? .3 : 0), (c - 3) * .14, .7, m.h + j * .8); }
  } else if (T.toit === 'plat') {
    d.box(m.x0 - 4, m.x1 + 4, N - 5, N + 3, m.h - 4, m.h, M.taille, { t: .56 }); d.box(m.x0 - 2, m.x1 + 2, N, N + 2, m.h - 9, m.h - 4, M.taille, { t: .42 });
    for (let x = m.x0; x < m.x1; x++) { const cr = (x - m.x0) % 22 < 13 ? 9 : 4; for (let z = m.h; z <= m.h + cr; z++) d.put(x, N - 3 - z, M.taille, .44 + (noise(x * .2, z * .3, sd) - .5) * .2 - ((x - m.x0) % 22 === 0 || (x - m.x0) % 22 === 12 ? .14 : 0) + (z === m.h + cr ? .3 : 0), 0, z === m.h + cr ? .8 : 0, z); }
  } else for (const [dx, l] of [[10, 24], [34, 30], [58, 16], [76, 22]] as const) { const z = haut(m.x0 + dx) - 7; d.box(m.x0 + dx, m.x0 + dx + 5, N - 1, N + 3, z, z + 5, M.bois, { t: .4 }); for (let q = 0; q < l; q++) d.put(m.x0 + dx + Math.round(q * .7), N - 2 - z - 4 - q, M.noir, .5, 0, .2, z + q); }
  // porte : un encadrement, un seuil, des planches
  const cx = (p.x0 + p.x1 - 1) / 2, cintre = m.id === 'm1' || m.id === 'm5', arc = (x: number) => cintre ? p.z1 - Math.max(0, Math.abs(x - cx) - 9) ** 1.5 * .32 : p.z1;
  d.face(N, p.x0 - 6, p.x1 + 6, 0, p.z1 + 7, M.taille, (x, z) => { const l = Math.abs(x - cx); if (x >= p.x0 && x < p.x1 && z <= arc(x)) return null; if (cintre && z > arc(Math.min(p.x1 - 1, Math.max(p.x0, x))) + 7) return null; return { t: .64 + (fbm(x * .2, z * .2, sd) - .5) * .28 - ((z > p.z1 - 3 ? Math.round(l) % 9 : z % 12) === 0 ? .26 : 0) + (z === p.z1 + 7 ? .14 : 0) }; });
  d.box(p.x0 - 5, p.x1 + 5, N, N + 3, 0, 3, { ...M.taille, screen: 0 }, { t: .6 });
  const jour = m.id === 'm6' ? 11 : 0; // la dernière porte n'est pas fermée
  d.face(N, p.x0, p.x1, 3, p.z1, T.bois, (x, z) => {
    if (z > arc(x)) return null; const u = x - p.x0; if (u < jour) return { m: M.suie, t: .05 + (u > jour - 3 ? .1 : 0) }; const pl = (u - jour) % 9, r = noise(Math.floor((u - jour) / 9), sd, 2) * .12, band = Math.abs(z - 15) < 2 || Math.abs(z - 53) < 2;
    if (band && !mort) return { m: { ...M.fer, screen: 1 }, t: .42 + (z === 16 || z === 54 ? .16 : 0) + (u % 6 === 3 ? .3 : 0) }; return { t: .52 + r + grain(z, x, sd + Math.floor(u / 9)) - (pl === 0 ? .3 : pl === 1 ? -.1 : 0) - (z > arc(x) - 2 || u === jour || x === p.x1 - 1 ? .26 : 0) + smooth(12, 3, z) * -.12 };
  });
  if (!mort) { d.sprite(p.x1 - 8, N + 1, 30, ['.f.', 'f.f', 'f.f', '.f.'], { f: [M.fer, .75] }); }
  else for (const [c, s] of [[14, .14], [32, -.1], [48, .06]] as const) d.face(N + 1, p.x0 - 7, p.x1 + 7, 2, 62, M.bois, (x, z) => { const v = z - c - (x - cx) * s; return Math.abs(v) > 3.2 ? null : { t: Math.abs(Math.abs(x - cx) - 19) < 1 && Math.abs(v) < 1 ? .05 : .6 + grain(x, v, c) + (v > 2.2 ? .16 : v < -2.2 ? -.26 : 0) }; });
  // on a frappé ici, il y a longtemps, toujours de la même main et de la même façon : le bois en garde deux creux, deux creux
  if (!mort) for (const dx of [9, 13, 20, 24]) { const x = p.x0 + jour * .6 + dx; d.shade(x, N - 41, .5); d.shade(x + 1, N - 41, .62); d.shade(x, N - 40, .72); d.shade(x + 1, N - 40, 1.25); }
  // fenêtre habitée : le soleil la traverse
  const baie = m.baie; if (baie) {
    const { x0, x1, z0, z1 } = baie, mid = (x0 + x1) >> 1;
    d.face(N, x0 - 4, x1 + 4, z0 - 4, z1 + 5, M.taille, (x, z) => x >= x0 && x < x1 && z > z0 && z <= z1 ? null : { t: .66 + (noise(x * .3, z * .3, 6) - .5) * .2 - ((z > z1 ? x : z) % 10 === 0 ? .2 : 0) });
    d.face(N, x0, x1, z0, z1, OR, (x, z) => { if (x === mid || x === mid - 1 || z === z1 - 9) return { m: { ...M.noir, screen: 0 }, t: .2 }; const v = (z - z0) / (z1 - z0), bord = x === x0 || x === x1 - 1 || z === z1; return { t: bord ? .05 : .98 - v * .52 - Math.abs(x - mid) / (x1 - x0) * .3 + (fbm(x * .1, z * .1, sd) - .5) * .3 }; });
    d.box(x0 - 6, x1 + 6, N, N + 4, z0 - 5, z0 - 1, { ...M.taille, screen: 0 }, { t: .62 });
    for (const [a, b] of [[x0 - 18, x0 - 4], [x1 + 4, x1 + 18]] as const) d.face(N + 1, a, b, z0 - 2, z1 + 2, T.bois, (x, z) => { const u = x - a, l = b - a; return { t: (u === 0 || u === l - 1 || z < z0 || z > z1 || Math.abs(z - (z0 + z1) / 2) < 1 ? .62 : z % 3 === 0 ? .24 : .46) + grain(z, x, sd) * .4, nx: u === 0 ? -.4 : u === l - 1 ? .4 : 0 }; });
  }
  const vo = m.volets; if (vo) {
    d.face(N, vo.x0 - 3, vo.x1 + 3, vo.z0 - 3, vo.z1 + 4, M.taille, (x, z) => x >= vo.x0 && x < vo.x1 && z > vo.z0 && z <= vo.z1 ? null : .62 + (noise(x * .3, z * .3, 6) - .5) * .2);
    d.face(N, vo.x0, vo.x1, vo.z0, vo.z1, T.bois, (x, z) => { const u = x - vo.x0, l = vo.x1 - vo.x0; return { t: (u === l >> 1 ? .1 : u === 0 || u === l - 1 || u === (l >> 1) - 1 || u === (l >> 1) + 1 ? .6 : z % 3 === 0 ? .2 : .44) + grain(z, x, sd) * .4 }; });
    d.box(vo.x0 - 5, vo.x1 + 5, N, N + 3, vo.z0 - 5, vo.z0 - 2, { ...M.taille, screen: 1 }, { t: .58 }); // une ombre qui passe là ne doit pas y perdre un morceau de tête
  }
}

/** Ce qui pend, ce qui rouille : une enseigne par métier, une lanterne éteinte. */
function enseignes(d: Deco) {
  const bras = (x: number, n: number, z: number, l: number, s: 1 | -1) => { for (let i = 0; i <= l; i++) { d.put(x + i * s, n + 3 - z, M.fer, .5, 0, .4, z); if (i < l * .6) d.put(x + i * s, n + 3 - z + 9 - i, M.fer, .36, 0, 0, z - 9 + i); } for (let i = 0; i < 3; i++) for (const e of [4, l - 2]) d.put(x + e * s, n + 3 - z + 1 + i, M.fer, .4, 0, 0, z - 1 - i); };
  const f = { f: [M.fer, .5], b: [M.fer, .22], B: [M.noir, .2], o: [M.fer, .22], O: [M.noir, .2], k: [M.noir, .1] } as const, pend = (x: number, n: number, z: number, r: readonly string[]) => d.sprite(x, n + 3, z - r.length, r, f);
  bras(106, 344, 82, 16, -1); pend(91, 344, 78, ['..OooooO..', '.Oo....oO.', '.oo.OO.oo.', '.OooooooO.', '..OO..OO..', '..Oo..oO..', '...oooo...']); // un pain tressé
  bras(306, 324, 82, 16, 1); pend(309, 324, 78, ['.BBBBBB...', '.BbbbbB...', '.BbbbbB...', '.BbbbbB...', '.BbbbbBBB.', '.BbbbbbbbB', '.BBBBBBBBB', '.kk...kkkk']); // une botte
  bras(626, 284, 72, 14, 1); pend(629, 284, 68, ['..fff....', '.f...f...', '.f...f...', '..fff....', '...f.....', '...f.....', '...fff...', '...f.....', '...fff...']); // une clef
  for (const [x, n, z] of [[190 - 12, 344, 100], [742 - 48, 284, 66], [886 - 14, 264, 100]] as const) { for (let i = 0; i < 8; i++) d.put(x + i, n + 3 - z, M.fer, .5, 0, .4, z); d.sprite(x + 5, n + 4, z - 14, ['..f..', '.fff.', 'fkkkf', 'fkkkf', 'fkkkf', 'fkkkf', '.fff.'], { f: [M.fer, .66], k: [M.noir, .4] }); }
}
/** Une trouée entre deux maisons : le garde-corps, et du linge que le soleil traverse. */
function trouees(d: Deco) {
  for (let x = P.ouest; x < A.x0; x++) if (trouee(x)) { const n = nord(x); for (let z = 1; z <= 18; z++) if (grille(x, z)) d.put(x, n - z, z <= 2 ? M.pierre : M.fer, z <= 2 ? .44 : bord(x) ? .4 : z > 13 ? .5 : .3, 0, z === 15 || z === 18 ? .8 : 0, z); }
  const tissu = (c: string): Mat => ({ ramp: ramp(c), dither: .3, emit: .85 }), T = { drap: tissu('7c3c44 b4604c e0945c f8c884 ffe6b0'), nuit: tissu('2a2444 4a3c64 7a5878 a87a80'), sang: tissu('6a1c30 b03038 e8583c ff8a50') };
  const corde = (a: number, za: number, b: number, zb: number, n: number, l: readonly (readonly [number, number, number, keyof typeof T])[]) => {
    const fl = (x: number) => { const u = (x - a) / (b - a); return Math.round(za + (zb - za) * u - Math.sin(u * Math.PI) * 7); }; for (let x = a; x < b; x++) d.put(x, n - fl(x), M.noir, .5, 0, 0, fl(x));
    for (const [dx, w, h, c] of l) for (let i = 0; i < w; i++) { const z = fl(a + dx + i) - 1, H = h - (i % 5 === 0 ? 1 : 0); for (let j = 0; j < H; j++) d.put(a + dx + i, n - z + j, T[c], .74 - (i % 5 < 2 ? .16 : 0) - (j < 1 ? .3 : 0) - (i === 0 ? .14 : 0) + (noise((a + i) * .3, j * .12, 5) - .5) * .2, 0, 0, z - j); }
  };
  corde(184, 104, 228, 98, 342, [[5, 14, 24, 'drap'], [22, 8, 12, 'sang'], [32, 8, 17, 'drap']]); corde(512, 96, 556, 104, 302, [[8, 9, 15, 'nuit'], [20, 16, 26, 'drap']]); corde(704, 112, 748, 118, 282, [[12, 13, 22, 'drap'], [28, 8, 11, 'nuit']]);
}
/** Le mur du haut : la grande porte, et la petite. */
function arche(d: Deco, R: Rng) {
  const N = A.n, arc = (x: number) => { const u = Math.abs(x - A.axe); return u > A.r ? 0 : A.naissance + Math.sqrt(A.r * A.r - u * u); }, vc = (V.x0 + V.x1 - 1) / 2, vh = (x: number) => { const u = Math.abs(x - vc); return u > 13.6 ? 0 : V.z1 - 14 + Math.sqrt(14 * 14 - u * u); };
  const top = (x: number) => A.h + ((x - A.x0) % 24 < 14 ? 11 : 0) - Math.round(smooth(1040, 1072, x) * 14);
  for (let x = A.x0; x < A.x1; x++) for (let z = 1; z <= top(x); z++) {
    if (z <= vh(x)) continue; const u = Math.hypot(x - A.axe, Math.max(0, z - A.naissance)), r = Math.floor(z / 13), e = noise(r, 3, 77) * 40, c = (x + e) % 31, j = z % 13 === 0 || Math.floor(c) === 0;
    if (z <= arc(x)) continue; const vous = u < A.r + 13, vp = Math.hypot(x - vc, Math.max(0, z - V.z1 + 14)) < 20 && z < V.z1 + 8; let t = j ? .14 : .4 + noise(r * 3, Math.floor((x + e) / 31), 5) * .22 + (fbm(x * .16, z * .16, 6) - .5) * .34 + (z % 13 === 12 ? .12 : 0);
    if (vous || vp) { const a = vous ? Math.atan2(Math.max(0, z - A.naissance), x - A.axe) * 7 : 0, q = z > (vous ? A.naissance : V.z1 - 14) ? (((vous ? a : Math.atan2(z - V.z1 + 14, x - vc) * 3) % 1) + 1) % 1 < .1 : z % 13 === 0; t = .62 + (fbm(x * .2, z * .2, 12) - .5) * .3 - (q ? .32 : 0) - (vous && u > A.r + 11.6 ? .3 : 0); }
    if (z > A.h) t += .06; d.put(x, N - z, vous || vp ? M.taille : M.moellon, t - smooth(20, 0, z) * .1 + (z === top(x) ? .24 : 0), 0, z === top(x) ? .8 : 0, z);
  }
  // les deux battants, qu'on n'ouvre plus : la poutre est de ce côté-ci
  for (let x = A.axe - A.r; x <= A.axe + A.r; x++) for (let z = 1; z <= arc(x) + 2; z++) { const u = x - A.axe, pl = ((u + 200) % 10), band = [12, 58, 74].some(b => Math.abs(z - b) < 2.2); d.put(x, N + 1 - z, band ? { ...M.fer, screen: 1 } : M.bois, band ? .36 + ((u + 200) % 7 === 3 ? .34 : 0) + (z % 2 ? .04 : 0) : .36 + noise(Math.floor((u + 200) / 10), 2, 8) * .14 + grain(z, x, 60 + Math.floor((u + 200) / 10)) - (pl === 0 ? .26 : pl === 1 ? -.1 : 0) - (u === 0 ? .34 : 0) - (z > arc(x) - 3 ? .26 : 0) - smooth(12, 0, z) * .16, 0, 0, z); }
  const b = A.poutre; for (const x of [A.axe - A.r - 8, A.axe - 14, A.axe + 10, A.axe + A.r + 3]) d.box(x, x + 6, N + 1, N + 5, b.z0 - 5, b.z1 + 4, M.fer, { t: .4 }); d.box(A.axe - A.r - 12, A.axe + A.r + 13, N + 1, N + 7, b.z0, b.z1, { ...M.bois, screen: 0 }, { t: .56, seed: 5 });
  // le passage : un couloir court, et tout le soir au bout. Une porte d'ombre le bouchera
  for (let x = V.x0; x < V.x1; x++) for (let z = 1; z <= vh(x); z++) { const y = N - z, u = (x - vc) / 14, fond = N - 26, loin = z - 26, mur = Math.abs(x - vc) > 10; if (y >= fond) d.put(x, y, mur ? M.moellon : { ...M.pierre, screen: 1 }, mur ? .3 : .6 + (fbm(x * .2, y * .3, 9) - .5) * .4 - (y % 7 === 0 ? .2 : 0), mur ? -Math.sign(u) * .8 : 0, mur ? 0 : .95, 0); else if (mur || loin > 34 + Math.sqrt(Math.max(0, 100 - (x - vc) ** 2)) * .8) d.put(x, y, M.moellon, .2 + (fbm(x * .3, z * .2, 4) - .5) * .2, -u * .8, 0, z); else d.put(x, y, OR, 1.02 - loin / 44 * .6 + (fbm(x * .1, z * .06, 3) - .5) * .3, 0, 0, loin); }
  // on s'est donné du mal : des clous, des planches, des traces de paumes
  for (let i = 0; i < 5; i++) d.crack(R.int(A.x0 + 6, A.x1 - 10), N - R.int(100, A.h), R.int(20, 40), R.range(-.3, .3), R);
}
/** Les mains d'un enfant sur les portes : noires, de plus en plus basses, de plus en plus glissées. */
const PAUMES: readonly { porte: string; mains: readonly (readonly [dx: number, z: number, glisse: number, flip?: boolean])[] }[] = [
  { porte: 'm2', mains: [[7, 32, 0], [16, 33, 0, true], [25, 31, 0]] }, { porte: 'm4', mains: [[6, 26, 4], [15, 25, 5, true], [24, 26, 3]] }, { porte: 'm1', mains: [[10, 19, 9], [21, 18, 11, true]] }, { porte: 'm5', mains: [[14, 13, 9]] },
];
function paumes(d: Deco) {
  const noir = hex('0a0714'), m = ['..k....', 'k.k.k..', 'k.k.k..', 'k.k.k.k', 'kkkkk.k', 'kkkkkk.', '.kkkk..', '.kkk...'], L = 7;
  for (const p of PAUMES) { const h = MAISONS.find(q => q.id === p.porte)!; for (const [dx, z, g, f] of p.mains) {
    const x = h.porte.x0 + dx - 3; m.forEach((r, j) => { for (let i = 0; i < L; i++) if (r[f ? L - 1 - i : i] === 'k') d.tint(x + i, h.n - z - m.length + j, noir, .92); });
    for (let i = 0; i < L - 1; i++) { const l = Math.round(g * (.5 + noise(i * 1.7, z, 3) * .9)); for (let q = 0; q < l; q++) if (h.n - z + q < h.n - 3) d.tint(x + i, h.n - z + q, noir, .8 * (1 - q / (l + 1))); }
  } }
}
function dernier(d: Deco) { // près de la dernière porte : un clou, une pierre plate, et la rue finit contre un mur
  const o = P.offrande; d.sprite(o.crochet.x - 1, A.n + 1, o.crochet.z - 2, ['.f.', '.ff', '..f', '.f.'], { f: [M.noir, .3] }); d.box(o.marche.x - 7, o.marche.x + 8, A.n + 1, A.n + 10, 0, 4, M.pierre, { t: .56 });
  d.face(A.n, 1184, FIN, 0, 230, M.moellon, (x, z) => ({ t: (z % 11 === 0 || (x + (z / 11 | 0) * 9) % 20 === 0 ? .1 : .26) + (fbm(x * .2, z * .2, 4) - .5) * .24 }));
  d.face(344, 0, P.ouest, 0, 230, M.moellon, (x, z) => ({ t: (z % 11 === 0 || (x + (z / 11 | 0) * 9) % 20 === 0 ? .12 : .32) + (fbm(x * .2, z * .2, 4) - .5) * .24, nx: x === P.ouest - 1 ? .7 : 0 }));
}
export function rue(d: Deco) {
  const R = rng(515); chaussee(d, R); MAISONS.forEach((m, i) => facade(d, m, R, 20 + i * 11)); arche(d, R); trouees(d); enseignes(d); paumes(d); dernier(d); avertir(d);
}
