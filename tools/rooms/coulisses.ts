/**
 * LES COULISSES : décor éclairé par le moteur, coulisses.{albedo,geo,mat,sun}.png. Cotes : src/levels/coulisses.room.ts.
 * `sun` : rouge = la toile est basse (un trait dessous, des étoiles au sol) ; vert = la toile est haute.
 * `npx tsx tools/rooms/coulisses.ts`
 */
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import type { Pixels } from '../../src/core/types';
import { COULISSES_GEO as G, JOUR } from '../../src/levels/coulisses.room';
import { ETOILES } from '../../src/levels/coulisses.ciel';
import { hex, savePng, saveSurface } from '../paint/kit';
import type { Rng } from '../paint/kit';
import { M, chassis, cintres, corde, glene, malle, mur, poutre, tableau, treuil } from './coulisses.bric';
import { Deco, fbm, grain, noise, rng, smooth } from './seuil.brushes';

const OUT = join(dirname(fileURLToPath(import.meta.url)), '../../public/art/rooms'), N = G.nord, S = G.sud;

// ───────────────────────── SOL ─────────────────────────
function plancher(d: Deco, R: Rng) {
  // on a toujours marché du tas au treuil, puis du treuil à la scène
  const pas = (x: number, y: number) => { const c = 318 - 26 * smooth(560, 860, x) + Math.sin(x * .021) * 8; return .11 * smooth(26, 0, Math.abs(y - c)) + (fbm(x * .03, y * .05, 7, 3) - .5) * .22 - .16 * smooth(14, 0, y - N) - .12 * smooth(60, 0, x - 20); };
  d.planks(0, G.w, N - 2, G.h, M.plancher, R, pas);
  // peinture renversée au pied des châssis ; brûlures rondes des lampes
  const flaque = (cx: number, cy: number, rx: number, ry: number, c: string, sd: number) => { for (let y = cy - ry * 2; y < cy + ry * 2; y++) for (let x = cx - rx * 2; x < cx + rx * 2; x++) if (Math.hypot((x - cx) / rx, (y - cy) / ry) + (fbm(x * .13, y * .2, sd) - .5) * 1.5 < 1) d.tint(x | 0, y | 0, hex(c), .5); };
  flaque(352, 306, 20, 7, '3a5a94', 3); flaque(412, 304, 15, 5, 'b04a50', 5); flaque(480, 300, 9, 4, 'd8b060', 8); for (const [x, y, c] of [[374, 312, '3a5a94'], [334, 318, '3a5a94'], [432, 310, 'b04a50'], [462, 316, 'd8b060'], [396, 322, '3a5a94']] as const) flaque(x, y, 3, 1.6, c, x);
  for (const [x, y] of [[G.lampe.x, G.lampe.y], [560, 334]] as const) for (let v = -6; v <= 6; v++) for (let u = -11; u <= 11; u++) { const q = Math.hypot(u / 9, v / 5); if (q < 1.2) d.shade(x + u, y + v, q > .82 && q < 1.05 ? .62 : .88); }
  // croix de toile collées : où chacun devait se tenir
  for (const [x, y, c] of [[150, 346, 'c84848'], [330, 348, 'e8d8a8'], [526, 352, '5890a0'], [806, 330, 'e8d8a8'], [882, 316, 'c84848']] as const) for (let i = -4; i <= 4; i++) { d.tint(x + i, y + Math.round(i * .5), hex(c), .62); d.tint(x + i, y - Math.round(i * .5), hex(c), .62); }
  marques(d);
  // bord sud : la première poutre d'un praticable, puis le noir
  d.face(S + 7, 0, G.w, 0, 7, M.poutre, (x, z) => .4 + grain(x, z, 3) + (z === 7 ? .24 : 0) - (x % 83 === 0 ? .2 : 0)); d.flat(7, 0, G.w, S + 7, G.h + 8, M.suie, (x, y) => .26 - (y - S - 7) * .012 + grain(x, y, 9) * .4);
}
/** La craie : deux croix, la grande presque effacée d'avoir servi, la petite presque neuve ; et de la grande jusqu'à la scène, un trait poli par mille passages. */
function marques(d: Deco) {
  const craie = (x: number, y: number, k = .72, use = .2) => { if (noise(x * .7, y * .7, 5) > use) d.tint(Math.round(x), Math.round(y), hex('ece4d4'), k); }, { grande: g, petite: p } = G.croix;
  const croix = (x: number, y: number, r: number, k: number, use: number) => { for (let i = -r; i <= r; i += .5) for (const s of [-1, 1]) for (const e of [0, 1]) craie(x + i + e, y + s * i * .52, k, use); };
  // l'usure : un rond de plancher poli autour de la grande croix, puis le chemin
  const poli = (x: number, y: number, rx: number, ry: number, k: number) => { for (let v = -ry * 2; v <= ry * 2; v++) for (let u = -rx * 2; u <= rx * 2; u++) { const q = Math.hypot(u / rx, v / ry); if (q < 1.6) d.tint(Math.round(x + u), Math.round(y + v), hex('d8b890'), k * smooth(1.6, .3, q)); } };
  poli(g.x, g.y, 15, 7, .3); croix(g.x, g.y, 13, .62, .42); croix(p.x, p.y + 1, 12, .95, .05);
  for (let k = 0; k <= 700; k++) { const u = k / 700, x = g.x + 12 + (836 - g.x - 12) * u, y = g.y + 6 + 26 * Math.sin(u * Math.PI * .92) - 40 * smooth(.74, 1, u) + 3 * Math.sin(u * 19); for (let e = -3; e <= 3; e++) if (noise(x * .11, (y + e) * .5, 4) > .34) d.tint(Math.round(x), Math.round(y + e), hex('d8b890'), .17 * (1 - Math.abs(e) / 4)); if (k % 17 < 9) { craie(x, y, .42); if (noise(x * .3, y, 9) > .5) craie(x, y + 1, .2); } }
  for (let a = 0; a < 60; a++) craie(G.lampe.x + 10 * Math.cos(a / 9), G.lampe.y + 6.4 * Math.sin(a / 9));
}
/** Un chapeau à plume a pendu là toute une vie : le bois dessous est resté clair, la fumée des lampes l'a cerné. `e` : sa taille. */
function chapeauPale(d: Deco, cx: number, cz: number, e: number) {
  const plume = (x: number, z: number) => { for (let i = 0; i <= 24; i++) { const t = i / 24, a = 2.5 - 3.5 * t, px = 9.5 + 8.4 * Math.cos(a), pz = 8 + 8.4 * Math.sin(a), r = .7 + 2.5 * Math.sin(Math.PI * Math.min(1, .1 + .86 * t)); if (Math.hypot(x - px, z - pz) < r) return true; } return false; };
  // le grand bord relevé devant, la calotte, le ruban creusé entre les deux ; puis la plume, qui retombe en arrière
  const forme = (u: number, v: number) => { const x = u / e, z = v / e, bord = -1.6 + .011 * x * x; if (x > -14 && x < 12.5 && Math.abs(z - bord) < 1.7 - Math.abs(x) * .055) return 1; if (z > .9 && z < 9.6 - .05 * (x + 1.5) ** 2 && x > -7.4 + z * .16 && x < 4.6 - z * .12) return z < 2.6 ? 2 : 1; return plume(x, z) ? 3 : 0; };
  const R = Math.ceil(21 * e); for (let v = -R; v <= R; v++) for (let u = -R; u <= R; u++) { const x = Math.round(cx + u), y = N - Math.round(cz + v), f = forme(u, v), voisin = [forme(u + 1, v), forme(u - 1, v), forme(u, v + 1), forme(u, v - 1)]; if (f === 2 || f === 3 && voisin.some(q => q === 1 || q === 2)) d.shade(x, y, .74); else if (f) d.tint(x, y, hex('fff4d8'), .6); else if (voisin.some(q => q > 0)) d.shade(x, y, .5); }
}

// ───────────────────────── MURS ─────────────────────────
/** La carcasse du théâtre : la brique du fond, noyée. Tout le reste est posé devant. */
function carcasse(d: Deco) {
  d.face(N - 3, 0, G.w, 0, 255, M.brique, (x, z) => { const r = z / 6 | 0, j = z % 6 === 0 || (x + (r & 1) * 7) % 14 === 0, haut = smooth(130, 240, z), q = fbm(x * .03, z * .04, 9, 3); return { t: (j ? .2 : .44 + (noise(r, (x + (r & 1) * 7) / 14 | 0, 5) - .5) * .3 + (q - .5) * .3) * (1 - .45 * haut) - smooth(20, 0, z) * .12, nx: (noise(r, (x + (r & 1) * 7) / 14 | 0, 6) - .5) * .3 }; });
  for (const x of [46, 352, 562, 766, 900]) d.box(x, x + 10, N - 4, N + 2, 0, 255, M.poutre, { t: .42, vert: true });
}
/** Un joint d'un pixel porte l'ombre comme les planches : sinon, il raie celle de quelqu'un. */
const JOINT = mur(M.suie);
/** Lattes de pin clouées à la va-vite sur des montants. Claires et peu contrastées : c'est un écran. */
function lattes(d: Deco) {
  const { x0, x1, h } = G.lattes, m = mur(M.latte), pas = 6;
  d.face(N, x0, x1, 0, h, m, (x, z) => {
    const r = (z - 1) / pas | 0, v = (z - 1) % pas, sd = r * 37 + 5, mont = ((x - x0 - 4) % 43 + 43) % 43, about = x0 + 4 + 43 * (1 + ((r * 5) % 6)), fin = Math.abs(x - about) < 1, manque = r === 21 && x > x0 + 176 && x < x0 + 219 || r === 23 && x > x0 + 47 && x < x0 + 90 || r === 18 && x > x0 + 219 && x < x0 + 250;
    if (manque || v === 0) return mont < 4 ? { t: .34 } : { m: manque ? M.suie : JOINT, t: manque ? .2 : .42 }; if (fin) return .3;
    return { t: .56 + (noise(r, x > about ? 3 : 1, sd) - .5) * .2 + grain(x, z, sd) * .5 + (v === pas - 1 ? .1 : v === 1 ? -.08 : 0) - (mont === 1 && v === 3 ? .34 : 0) - smooth(16, 0, z) * .1, nz: v === pas - 1 ? .3 : 0 };
  });
  for (const [a, b] of [[x0 - 5, x0 + 1], [x1 - 1, x1 + 5]] as const) d.box(a, b, N - 2, N + 3, 0, h + 4, M.pin, { t: .46, vert: true }); d.box(x0 - 5, x1 + 5, N - 2, N + 3, h, h + 5, M.pin, { t: .5 });
  d.face(N + 1, x0, x1, 0, 6, M.pin, (x, z) => .44 + grain(x, z, 8) + (z === 6 ? .2 : 0));
}
/** Le mur du treuil : planches chaulées, noires de mains. Deux ronds y sont restés propres, et le frottement de deux cordes. */
function murTreuil(d: Deco) {
  const { x0, x1, h } = G.treuil, c = G.crochets, m = mur(M.chaux), sale = mur(M.crasse), lg = 12;
  // les ronds : à peine plus clairs que la crasse, tenus par leur cercle. Trop pâles, l'ombre qui y tombe juste les remet au ton du mur : on ne la voit plus
  d.face(N, x0, x1, 0, h, m, (x, z) => {
    const b = (x - x0) / lg | 0, u = (x - x0) % lg, dx = Math.min(Math.abs(x - c.x + c.ecart), Math.abs(x - c.x - c.ecart)), q = Math.hypot(dx, z - c.z), rond = q < c.r, frotte = dx < 1.6 && z > c.z, j = u === 0;
    const crasse = fbm(x * .035, z * .03, 31, 3) + smooth(70, 0, Math.hypot((x - c.x) * .8, z - c.z)) * .34 + smooth(34, 0, z) * .12, noir = !rond && !frotte && crasse + (noise(x * .9, z * .35, 12) - .5) * .34 + (((x + z) & 1) - .5) * .06 > .66;
    return { m: rond || frotte ? m : noir ? sale : m, t: (rond ? .56 : frotte ? .66 : noir ? .58 : .62 - smooth(.42, .66, crasse) * .16) + grain(z, u + b * 9, b * 13) * (rond ? .3 : .55) - (j ? .2 : u === 1 ? -.07 : 0) - (rond && q > c.r - 1.6 ? .06 : 0) - (!rond && q < c.r + 2 ? .22 : 0), nx: j ? .3 : 0 };
  });
  d.box(x0 - 4, x0 + 2, N - 2, N + 3, 0, h, M.pin, { t: .44, vert: true });
  for (const [x, z, l] of [[588, 104, 30], [600, 98, 24]] as const) glene(d, x, N + 3, z, l, x);
}

/** Le passage vers la scène : ce qu'on y voit quand la toile monte. Déjà éclairé, par ceux d'en face. */
function passage(d: Deco) {
  const { x0, x1, h, fond } = G.passage, /* un écran, comme les autres murs : quelqu'un peut s'y découper */ or = mur({ ...M.or, emit: .74 }), ambre = mur({ ...M.rose, emit: .6 }), planche = { ...M.pin, emit: .42 };
  d.carve(x0, N - h, x1, N + 2);
  for (let y = fond; y < N; y++) for (let x = x0; x < x1; x++) d.put(x, y, planche, .44 + smooth(N, fond, y) * .5 - ((y - fond) % 7 === 0 ? .22 : 0) + grain(x, y, 4) * .8 + smooth(30, 0, Math.abs(x - 836)) * .08, 0, 1, 0);
  d.face(fond, x0, x1, 0, h - (N - fond), or, (x, z) => { const pli = Math.sin((x - x0) * .42 + Math.sin(z * .05) * .6), k = smooth(80, 0, Math.hypot(x - 846, (z - 4) * 1.2)); return { m: pli < -.35 ? ambre : or, t: .4 + pli * .2 + k * .42 }; });
  for (const x of [x0 + 14, x1 - 20]) corde(d, x, fond + 12, 4, 84, { m: M.suie, t: .16, gros: true }); d.lathe(x1 - 20, fond + 13, 2, [3, 5, 6, 6, 6, 5, 4, 2], M.suie, { t: .16 });
  // l'embrasure
  for (const [a, b] of [[x0 - 7, x0], [x1, x1 + 7]] as const) d.box(a, b, N - 3, N + 3, 0, h + 7, M.pin, { t: .5, vert: true }); d.box(x0 - 7, x1 + 7, N - 3, N + 3, h, h + 7, M.pin, { t: .54 });
  for (let x = x0; x < x1; x++) for (let y = N - 2; y < N + 3; y++) d.put(x, y, M.pin, .66 + grain(x, y, 6) - (y === N + 2 ? .24 : 0), 0, .95, 1);
}
/** La porte des artistes, barrée depuis longtemps. */
function porteRue(d: Deco) {
  const x0 = 56, x1 = 86, h = 72; d.face(N + 1, x0 - 4, x1 + 4, 0, h + 5, M.poutre, (x, z) => x >= x0 && x < x1 && z <= h ? null : .5 + grain(z, x, 3) + (z === h + 5 ? .2 : 0));
  d.face(N + .5, x0, x1, 0, h, M.sapin, (x, z) => { const u = x - x0, j = u % 8 === 0; if (z > 50 && z < 64 && u > 9 && u < 21) { const b = u % 4 === 1 || z === 51 || z === 63; return b ? { m: M.fer, t: .3 } : { m: { ...M.or, emit: .8 }, t: .5 + (z - 50) * .02 }; } if (z % 26 > 21 && z < 60) return { m: M.fer, t: .46 + (u % 6 === 2 ? .3 : 0) }; return (j ? .14 : .4) + grain(z, u, 12) * .8 - smooth(12, 0, z) * .14; });
  d.box(x0 - 6, x1 + 6, N + 1, N + 4, 30, 36, M.chene, { t: .56 }); d.lathe(x1 - 5, N + 3, 24, [1.4, 2, 1.4], M.or, { t: .6 });
}
function velours(d: Deco, x0: number, x1: number, y: number, sd: number, k = 1) {
  for (let x = x0; x < x1; x++) { const pli = Math.sin(x * .55 + sd + Math.sin(x * .13) * 1.4), bas = 2 + Math.round(1.2 + pli); for (let z = bas; z < 255; z++) d.put(x, y + Math.round(pli) - z, M.velours, (.36 + pli * .24 + (fbm(x * .1, z * .02, sd) - .5) * .16 - (z < bas + 5 ? (z & 1 ? .1 : -.16) : 0)) * k, pli * .7, 0, z); }
  d.under(x0, x1, y - 3, y + 3, .4, 5);
}
/** À l'est du passage : le râtelier où finissent toutes les cordes. */
function ratelier(d: Deco) {
  d.box(898, 936, N + 1, N + 5, 52, 58, M.chene, { t: .54 }); d.box(898, 936, N + 1, N + 5, 92, 97, M.chene, { t: .5 }); for (const [i, x] of [903, 911, 919, 927].entries()) { glene(d, x, N + 7, 56, 30 + (i * 7) % 12, i); glene(d, x, N + 7, 96, 20 + (i * 5) % 9, i + 4); corde(d, x, N + 4, 100, 254, { t: .4 }); }
}

// ───────────────────────── LUMIÈRE DE LA SCÈNE ─────────────────────────
/** Rayons venus du nord par le passage. Rouge : sous la toile basse, et par les trous de ses étoiles. Vert : tout le passage ouvert. */
function masque(d: Deco): Pixels {
  const out: Pixels = { w: d.w, h: d.h, data: new Uint8ClampedArray(d.w * d.h * 4) }, kx = JOUR.x / -JOUR.y, kz = JOUR.z / -JOUR.y, t = G.toile, p = G.passage;
  for (let y = 0; y < d.h; y++) for (let x = 0; x < d.w; x++) {
    const i = (y * d.w + x) * 4, z = d.zAt(x, y), wy = d.wyAt(x, y); out.data[i + 3] = 255; if (wy < N - 1 || d.s.geo.data[i + 1]! < 150) continue; let r = 0, g = 0;
    for (const [a, b] of [[-.3, -.3], [.3, -.3], [-.3, .3], [.3, .3]] as const) {
      const q = wy + b - t.y, X = x + a + kx * q, Z = z + kz * q; if (X < p.x0 + 1 || X > p.x1 - 1) continue; if (Z < p.h) g += .25 * smooth(150, 40, q) * Math.min(1, .3 + Z / 9);
      if (Z < 5 + noise(X * .3, 2, 4) * 2) r += .25; else if (ETOILES.some(e => Math.hypot(X - t.x - e.x, (Z - e.z) * .9) < e.r + .7)) r += .19;
    }
    out.data[i] = 255 * Math.min(1, r); out.data[i + 1] = 255 * g;
  }
  return out;
}

/** Masques pendus au-dessus de la porte : l'un rit, l'autre non. */
function masques(d: Deco) {
  const M1 = ['..ooooo..', '.oOOOOOo.', 'oOOOOOOOo', 'oOkOOOkOo', 'okOkOkOko', 'oOOOOOOOo', 'oOOOoOOOo', 'oOkOOOkOo', '.oOkkkOo.', '..oOOOo..', '...ooo...'], M2 = ['..ooooo..', '.oOOOOOo.', 'oOOOOOOOo', 'okOkOkOko', 'oOkOOOkOo', 'oOOOOOOOo', 'oOOOoOOOo', 'oOOkkkOOo', '.okOOOko.', '..oOOOo..', '...ooo...'];
  for (const [x, z, s, m] of [[56, 106, M1, M.or], [72, 96, M2, M.chaux]] as const) { corde(d, x + 4, N + 1, z + 9, z + 30, { t: .4 }); d.sprite(x, N + 2, z, [...s], { o: [m, .4], O: [m, .72], k: [M.suie, .1] }); }
}
/** Au premier plan, à contre-jour : ce qu'on a laissé derrière nous. Le héros passe derrière. */
function devant(d: Deco) {
  const y = S + 11, noir = (x0: number, w: number, h: number, ok: (u: number, z: number) => boolean) => { d.face(y, x0, x0 + w, 0, h, M.suie, (x, z) => { const u = x - x0; if (!ok(u, z)) return null; const haut = !ok(u, z + 1), cote = !ok(u - 1, z) || !ok(u + 1, z); return { t: haut ? .5 : cote ? .34 : .2 + (noise(x * .4, z * .4, 3) - .5) * .06, nz: haut ? .6 : 0 }; }); };
  const rond = (u: number, z: number, x: number, h: number, r: number, k = 1) => Math.hypot(u - x, (z - h) * k) < r;
  // à gauche, une caisse d'épées de bois et de plumets
  noir(88, 60, 46, (u, z) => z < 20 && u < 46 && z !== 11 || z >= 20 && ([[6, .5, 40], [13, .42, 45], [21, .3, 37]].some(([x, p, h]) => { const c = x! + (z - 20) * p!; return z < h! && Math.abs(u - c) < 1.1 || Math.abs(z - 27 + (u - c) * .5) < .9 && Math.abs(u - c - 3 * p!) < 4; }) || z < 23 && u > 30 && u < 48 || z < 33 && u > 34 - (z - 23) * .1 && u < 44 + (z - 23) * .1 || Math.hypot(u - 47, z - 30) < 7 && Math.hypot(u - 50, z - 25) > 7.4));
  // à droite, un cheval de bois qui regarde la scène
  const CHEVAL = ['....k..k......', '...kkkkk......', '..kkkkkkk.....', '.kkkkkkkkk....', 'kkkkkkkkkkk...', 'kkkkkkkkkkkk..', 'kkkkkkkkkkkkk.', '.kkk..kkkkkkkk', '.......kkkkkkk', '......kkkkkkkk', '......kkkkkkkk', '.....kkkkkkkkk', '.....kkkkkkkkk', '....kkkkkkkkkk'];
  noir(884, 44, 42, (u, z) => { const r = CHEVAL[13 - ((z - 14) / 2 | 0)]; return z < 14 ? u > 4 && u < 40 && z !== 9 : !!r && r[13 - (u - 6) / 2 | 0] === 'k'; });
}
/** Pots et brosses au pied des châssis, dans leur renfoncement. */
function pots(d: Deco) {
  for (const [x, y, r, c] of [[372, N + 23, 3.4, M.nuit], [457, N + 23, 4, M.velours], [464, N + 21, 3, M.or]] as const) { d.under(x - 5, x + 5, y - 2, y + 2, .5, 3); d.lathe(x, y, 0, [r, r, r, r, r, r, r + .6], M.fer, { t: .5, k: .5 }); for (let i = -2; i <= 2; i++) d.put(x + i, y - 7, c, .7, 0, .9, 7); for (let z = 0; z < 4; z++) d.put(x + (r | 0) - 1, y + 2 - 6 + z, c, .6, 0, 0, 6 - z); }
  for (let z = 6; z < 17; z++) d.put(458 + Math.round((z - 6) * .3), N + 23 - z, M.pin, .62, 0, 0, z);
}

export function coulisses(): Deco {
  const d = new Deco(G.w, G.h); plancher(d, rng(41)); carcasse(d); cintres(d, rng(17)); lattes(d); chapeauPale(d, G.chapeaux.grand.x, G.chapeaux.grand.z, 1.15); chapeauPale(d, G.chapeaux.petit.x, G.chapeaux.petit.z, .56); murTreuil(d); passage(d); porteRue(d); tableau(d); poutre(d); treuil(d); ratelier(d); malle(d); chassis(d); masques(d); pots(d);
  velours(d, 0, 40, N + 38, 1); velours(d, 0, 15, S + 2, 4, .62); velours(d, 936, G.w, S - 6, 2, .7); devant(d); return d;
}
if (process.argv[1] === fileURLToPath(import.meta.url)) { const d = coulisses(); saveSurface(d.s, join(OUT, 'coulisses')); savePng(masque(d), join(OUT, 'coulisses.sun.png')); }
