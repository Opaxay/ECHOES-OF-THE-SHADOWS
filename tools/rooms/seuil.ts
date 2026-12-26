/**
 * LE SEUIL : peint public/art/rooms/seuil.{albedo,geo,mat,sun}.png et les pièces mobiles (volets fermés, porte ouverte).
 * Toutes les cotes viennent de src/levels/seuil.room.ts. `npx tsx tools/rooms/seuil.ts`
 */
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import type { Pixels, Surface } from '../../src/core/types';
import { PLAN as P, SOLEIL, SOLEIL_PORTE } from '../../src/levels/seuil.room';
import { hex, savePng, saveSurface } from '../paint/kit';
import type { Col, Mat, Rng } from '../paint/kit';
import { Deco, R2, RAMPS, blob, fbm, grain, noise, rng, smooth } from './seuil.brushes';
import type { Tone } from './seuil.brushes';

const OUT = join(dirname(fileURLToPath(import.meta.url)), '../../public/art/rooms');
const Y = P.mur;

const M = {
  platre: { ramp: R2.platre, dither: .35, screen: 1 } as Mat,
  plancher: { ramp: R2.plancher, dither: .35 } as Mat,
  chene: { ramp: R2.chene, dither: .5 } as Mat,
  porte: { ramp: R2.chene, dither: .5, screen: 1 } as Mat,
  poutre: { ramp: R2.poutre, dither: .5 } as Mat,
  pierre: { ramp: RAMPS.pierre, dither: .5 } as Mat,
  brique: { ramp: RAMPS.brique, dither: .5 } as Mat,
  cuivre: { ramp: R2.cuivre, dither: .3, wet: .55 } as Mat,
  fer: { ramp: R2.fer, dither: .3, wet: .25 } as Mat,
  suie: { ramp: R2.suie, dither: .5 } as Mat,
  grenat: { ramp: R2.grenat, dither: .4 } as Mat,
  indigo: { ramp: R2.indigo, dither: .4 } as Mat,
  lin: { ramp: R2.lin, dither: .4 } as Mat,
  paille: { ramp: R2.paille, dither: .4 } as Mat,
  papier: { ramp: R2.papier, dither: .3 } as Mat,
  cendre: { ramp: RAMPS.cendre, dither: .6 } as Mat,
  herbe: { ramp: RAMPS.mousse, dither: .3 } as Mat,
  terre: { ramp: RAMPS.terre, dither: .5 } as Mat,
  jour: { ramp: R2.ciel, dither: .4, emit: 1 } as Mat,
};
const CHARBON: Col = hex('241a2c'), POUSSIERE: Col = hex('bca79c');

// ───────────────────────── MUR ─────────────────────────
/** Relief du crépi : la lanterne rasante doit accrocher les coups de truelle. */
const relief = (x: number, z: number) => fbm(x * .06, z * .08, 41, 3) * 1.5 + fbm(x * .22 + z * .1, z * .3, 47, 2) * .5;
/** trous du plâtre : le lattis ou le torchis apparaît. Aucun près de la porte : l'écran doit rester net. */
const TROUS = [blob(92, 103, 15, 8, 3), blob(349, 98, 14, 11, 5), blob(600, 101, 16, 12, 21), blob(850, 24, 11, 15, 9), blob(664, 107, 18, 6, 31)];

function mur(d: Deco, R: Rng) {
  const hole = (x: number, z: number) => TROUS.some(b => b(x, z));
  d.face(Y, P.x0, P.x1, 0, 120, M.platre, (x, z): Tone => {
    if (hole(x, z)) {
      const s = z + Math.round((noise(x * .04, 0, z / 5 | 0) - .5) * 1.6), lat = s % 5, ombre = !hole(x, z + 2) || !hole(x - 2, z);
      if (lat === 0) return { m: { ...M.suie, screen: 1 }, t: .26 };
      return { m: { ramp: R2.chene, dither: .3, screen: 1 }, t: .44 + (noise(s / 5 | 0, x >> 5, 7) - .5) * .24 + grain(x, z, 77) * .6 - (ombre ? .26 : 0) + (lat === 4 ? .14 : 0), nz: lat === 4 ? .5 : lat === 1 ? -.5 : 0 };
    }
    const nx = (relief(x - 1, z) - relief(x + 1, z)) * 1.5, nz = (relief(x, z - 1) - relief(x, z + 1)) * 1.5;
    let t = .6 + (fbm(x * .018, z * .03, 11) - .5) * .42 + (fbm(x * .3 + z * .12, z * .45, 13, 2) - .5) * .12;
    t -= smooth(78, 116, z) * .16 + smooth(20, 2, z) * .12 * (.5 + noise(x * .08, 0, 5));
    for (const px of [P.montantA.x0, P.montantA.x1, P.montantB.x0, P.montantB.x1, P.x0 + 8, P.x1 - 8]) t -= .12 * smooth(9, 0, Math.abs(x - px));
    if (hole(x, z + 1) || hole(x + 1, z)) t += .2; else if (hole(x, z - 1) || hole(x - 1, z)) t -= .3;
    return { t, nx, nz };
  });
  // le grand travail du bâtiment : une fissure par travée, jamais sur la porte
  d.crack(352, Y - 90, 38, .3, R); d.crack(206, Y - 107, 34, -.3, R); d.crack(452, Y - 107, 34, -.15, R); d.crack(607, Y - 92, 50, .3, R); d.crack(764, Y - 107, 26, .3, R); d.crack(78, Y - 66, 26, .3, R);
  // plinthe
  d.face(Y + 2, P.x0, P.x1, 0, 6, M.poutre, (x, z) => (x > P.porte.x0 - 8 && x < P.porte.x1 + 8) ? null : { t: .42 + grain(x, z, 66) + (z === 6 ? .22 : 0) - (z === 1 ? .2 : 0) - (x % 97 === 0 ? .3 : 0), nz: z === 6 ? .7 : 0 });
  // plâtre tombé au pied des trous
  for (const [x, n] of [[352, 9], [596, 10], [98, 4]] as const) for (let i = 0; i < n; i++) { const w = R.int(1, 3), X = x + R.int(-14, 14), yy = Y + R.int(4, 15); d.box(X, X + w, yy, yy + 1, 0, R.int(1, 2), { ...M.platre, screen: 0 }, { t: .55, edge: .1 }); }
}

function charpente(d: Deco, R: Rng) {
  const post = (x0: number, x1: number) => {
    d.face(Y + 4, x0, x1, 0, 120, M.poutre, (x, z) => { const e = Math.min(x - x0, x1 - 1 - x); return { t: .5 + grain(z, x, x0) + (x === x0 + 1 ? .16 : 0) - (e === 0 ? .2 : 0), nx: x === x0 ? -.7 : x === x1 - 1 ? .7 : 0 }; });
    d.box(x0 - 2, x1 + 2, Y, Y + 6, 0, 7, M.pierre, { t: .42 });
  };
  post(P.x0, P.x0 + 8); post(P.x1 - 8, P.x1); post(P.montantA.x0, P.montantA.x1); post(P.montantB.x0, P.montantB.x1);
  // liens courbes entre montants et sablière
  const brace = (px: number, s: 1 | -1) => d.face(Y + 3, px - 30, px + 30, 78, 118, M.poutre, (x, z) => { const u = (x - px) * s, r = Math.hypot(u - 30, z - 80); if (u < 0 || u > 30 || r < 29 || r > 36) return null; return { t: .46 + grain(u + z, r, px) + (r < 30.4 ? -.18 : r > 34.6 ? .14 : 0), nz: .2 }; });
  brace(P.montantA.x0, -1); brace(P.montantA.x1, 1); brace(P.montantB.x0, -1); brace(P.montantB.x1, 1); brace(P.x0 + 8, 1); brace(P.x1 - 8, -1);
  // sablière et solives sciées : la maison est ouverte comme une boîte de théâtre
  d.box(P.x0, P.x1, Y, Y + 7, 114, 131, M.poutre, { t: .44, seed: 5, topT: .56 });
  for (const x of [151, 418, 706]) { for (let z = 115; z < 131; z++) { d.shade(x, Y + 7 - z, .4); d.shade(x + 1, Y + 7 - z, 1.25); } d.put(x - 5, Y + 7 - 122, M.poutre, .1, 0, 0, 122); d.put(x + 6, Y + 7 - 122, M.poutre, .1, 0, 0, 122); }
  for (let x = 34; x < P.x1 - 14; x += R.int(44, 82)) {
    const w = R.int(12, 15), y1 = Y + R.int(16, 21), z1 = R.int(142, 145);
    d.box(x, x + w, Y - 6, y1, 129, z1, M.poutre, { t: .42, seed: x, topT: .6 });
    d.face(y1, x + 1, x + w - 1, 130, z1 - 1, M.poutre, (X, z) => { const r = Math.hypot(X - x - w / 2 + 1, z - 135); return { t: .54 + Math.sin(r * 1.7) * .06 - r * .012 + (z - 129 < (X - x) * .5 - 2 && Math.abs(X - x - w * .6) < 1 ? -.3 : 0) }; });
  }
}

/** Murs de côté et devant de scène : la coupe de la maison, presque noire, qui cadre l'image. */
function coupe(d: Deco) {
  for (let y = 0; y < P.h; y++) for (let x = 0; x < P.w; x++) if (y < Y - 126 || x < P.x0 || x >= P.x1 || y >= P.y1) d.put(x, y, M.suie, .1 + (fbm(x * .1, y * .1, 90) - .5) * .12, 0, .2, 0);
  for (let y = 18; y < P.y1; y++) for (const [x0, x1, lip] of [[6, P.x0, P.x0 - 1], [P.x1, P.x1 + 14, P.x1]] as const) for (let x = x0; x < x1; x++) {
    const j = (y + ((x >> 3) & 1) * 7) % 13 === 0; d.put(x, y, M.suie, x === lip ? .86 : .3 + (fbm(x * .2, y * .16, 91) - .5) * .4 - (j ? .2 : 0), 0, .3, 0);
  }
  for (let x = P.x0 - 14; x < P.x1 + 14; x++) for (let k = 0; k < 26; k++) {
    const y = P.y1 + k; if (y >= P.h) break;
    if (k < 5) { const cut = noise(x * .06, 0, 71) > .985; d.put(x, y, M.plancher, .5 + grain(x, k, 72) + (k === 0 ? .22 : 0) - (k === 4 ? .3 : 0) - (cut ? .4 : 0), 0, k === 0 ? .7 : 0, 0); }
    else { const n = Math.floor(x / 58), u = x - n * 58 - Math.floor(noise(n, 3, 8) * 40), joist = u >= 0 && u < 12 && k < 15; d.put(x, y, joist ? M.poutre : M.suie, joist ? .3 + (noise(u * .5, k * .5, n) - .5) * .14 - (u === 0 || u === 11 || k === 14 ? .14 : 0) - (k === 5 ? .16 : 0) : .08 + (fbm(x * .12, y * .2, 73) - .4) * .14, 0, 0, 0); }
  }
}

// ───────────────────────── SOL ─────────────────────────
function sol(d: Deco, R: Rng) {
  const chemin = (x: number, y: number) => { // mille allers-retours : trappe, table, âtre, porte
    const a = Math.abs(y - (284 - smooth(330, 480, x) * 8 - smooth(520, 700, x) * 74)) / 26, b = Math.hypot((x - 715) / 34, (y - 184) / 26);
    return smooth(1, 0, a) * smooth(300, 360, x) * .1 * (.6 + noise(x * .05, y * .1, 7)) + smooth(1, .2, b) * .1 - smooth(8, 0, y - Y) * .1;
  };
  d.planks(P.x0, P.x1, Y, P.y1, M.plancher, R, chemin);
  for (const [x, y, rx, ry, k] of [[250, 200, 40, 20, .25], [560, 250, 50, 16, .2], [130, 296, 60, 12, .22], [836, 230, 26, 30, .25], [660, 300, 60, 12, .18]] as const) d.stain(x, y, rx, ry, hex('1c1020'), k, x);
  // les talons de la mère ont usé le bois devant la porte : une seule cuvette, longue et douce dans le sens des planches. Deux creux ronds se prenaient pour deux petites personnes
  for (let y = 170; y < 180; y++) for (let x = 672; x < 758; x++) {
    const u = (x - 715 - (y - 175) * .5) / (27 + 8 * noise(y * .8, 5, 21)), v = (y - 175.4) / 5.3, k = smooth(1, .3, Math.hypot(u, v * .92)); // l'ombre du bord nord, puis le bois poli, plus clair vers nous
    if (k > .04) d.put(x, y, M.plancher, .47 + grain(x, y, 9) * .7 + k * (v < -.55 ? -.34 : .3 + .22 * smooth(-.5, .6, v)), 0, .95, 0);
  }
}

function tapis(d: Deco) {
  // grand tapis usé : la couleur n'est restée vive que sous la chaise qui manque
  const x0 = 336, x1 = 464, y0 = 196, y1 = 272, c = P.place;
  d.flat(0, x0 - 4, x1 + 4, y0, y1, M.grenat, (x, y) => {
    const u = Math.min(x - x0, x1 - 1 - x), v = Math.min(y - y0, y1 - 1 - y);
    if (u < 0) return (y % 3 === 0 && u > -4 + (y * 7 % 3)) ? { m: M.lin, t: .4 } : null;
    const trou = fbm(x * .07, y * .09, 23) > .69 && v < 30, vif = Math.abs(x - c.x) <= 11 && y > c.y - 9 && y < c.y + 10;
    if (trou) return null;
    const usure = vif ? -.04 : .06 + fbm(x * .05, y * .06, 25) * .3, w = ((x + y) & 1) * .03;
    if (u < 3 || v < 2) return { m: M.indigo, t: .3 + w + usure * .5 };
    if (u < 9 || v < 7) { const z = (x + (v < 7 ? 0 : y * 2)) % 8; return z < 4 ? { m: M.paille, t: .42 + w + usure * .5 } : { m: M.grenat, t: .4 + w + usure }; }
    if (u < 11 || v < 9) return { m: M.indigo, t: .34 + w + usure * .5 };
    const l = (Math.abs(((x - x0) % 30) - 15) + Math.abs(((y - y0 + 3) % 24) - 12) * 1.25), k = Math.floor(l / 4);
    if (k === 0) return { m: M.paille, t: .5 + w + usure * .4 }; if (k === 1) return { m: M.indigo, t: .42 + w + usure * .5 }; if (k === 3) return { m: M.grenat, t: .3 + w + usure };
    return { m: M.grenat, t: (vif ? .5 : .42) + w + usure };
  });
  for (const [dx, dy] of [[-8, -4], [8, -4], [-8, 7], [8, 7]] as const) { d.shade(c.x + dx, c.y + dy, .35); d.shade(c.x + dx + 1, c.y + dy, .35); d.shade(c.x + dx, c.y + dy + 1, .55); d.shade(c.x + dx + 1, c.y + dy + 1, 1.3); }
  // tapis tressé de l'enfant
  const ex = 138, ey = 222;
  d.flat(0, ex - 44, ex + 45, ey - 23, ey + 24, M.lin, (x, y) => {
    const dx = (x - ex) / 43, dy = (y - ey) / 22, r = Math.hypot(dx, dy) + (noise(x * .15, y * .15, 4) - .5) * .03; if (r > 1) return null;
    if (blob(168, 236, 7, 3.4, 12)(x, y)) return null; // troué au genou
    const q = [0, .13, .3, .38, .56, .63, .8, .9, 1.01], ring = q.findIndex((_, i) => r < q[i + 1]!), f = (r - q[ring]!) / (q[ring + 1]! - q[ring]!), tw = ((Math.atan2(dy, dx) * r * 18 | 0) & 1) * .1;
    const m = [M.grenat, M.lin, M.indigo, M.grenat, M.paille, M.indigo, M.lin, M.indigo][ring % 8]!;
    return { m, t: (m === M.lin ? .22 : .3) + tw - (f < .14 ? .2 : 0) + (fbm(x * .07, y * .09, 6) - .5) * .4, nz: f < .3 ? .8 : .97 };
  });
}

function trappe(d: Deco) {
  const t = P.trappe;
  d.flat(0, t.x0 - 3, t.x1 + 3, t.y0 - 3, t.y1 + 3, M.chene, (x, y) => { const e = Math.min(x - t.x0 + 3, t.x1 + 2 - x, y - t.y0 + 3, t.y1 + 2 - y); return e > 2 ? null : .5 + grain(x, y, 31) * .7 + (e === 0 ? -.3 : e === 2 ? -.1 : .12); });
  d.flat(0, t.x0, t.x1, t.y0, t.y1, M.suie, (x, y) => {
    const j = y - t.y0, rung = j > 5 && (j - 6) % 6 < 2 && x > t.x0 + 9 && x < t.x1 - 9, rail = (Math.abs(x - t.x0 - 10) < 2 || Math.abs(x - t.x1 + 10) < 2) && j > 2, deep = 1 - j / (t.y1 - t.y0);
    if (rail || rung) return { m: M.poutre, t: .16 + .5 * (1 - deep) * (rung ? 1 : .85) + (rung && (j - 6) % 6 === 0 ? .12 : 0), nz: .4 };
    if (j < 9) return { m: M.pierre, t: .34 - j * .03 - ((x * 3 + (j > 4 ? 9 : 0)) % 31 < 2 || j === 4 ? .14 : 0), nz: 0 }; // la margelle de la cave, côté nord
    return { t: .06, nz: .2 };
  });
  // le battant, rabattu à plat
  const y0 = t.y0 - 27, y1 = t.y0 - 3;
  d.under(t.x0, t.x1, y0, y1, .55, 3);
  d.flat(2, t.x0, t.x1, y0, y1, M.chene, (x, y) => { const pl = (x - t.x0) % 10, bar = Math.abs(y - y0 - 5) < 3 || Math.abs(y - y1 + 6) < 3; return { t: bar ? .58 + grain(x, y, 33) + ((y - y0) === 7 || y === y1 - 4 ? -.2 : 0) + ((x - t.x0) % 10 === 5 && (y === y0 + 5 || y === y1 - 6) ? -.4 : 0) : .4 + grain(y, x, 32 + ((x - t.x0) / 10 | 0)) - (pl === 0 ? .3 : 0), nz: .95 }; });
  d.face(y1, t.x0, t.x1, 0, 2, M.chene, x => .22 + ((x - t.x0) % 10 === 0 ? -.1 : 0));
  d.decal(t.x0 + 16, y0 + 9, 2, ['.fff.', 'f...f', 'f...f', '.fff.'], { f: [M.fer, .72] });
}

// ───────────────────────── OUEST : LE COIN DE L'ENFANT ─────────────────────────
function fenetreCondamnee(d: Deco) {
  const x0 = 110, x1 = 164, z0 = 54, z1 = 95;
  d.face(Y, x0, x1, z0, z1, { ...M.chene, screen: 1 }, (x, z) => { const e = Math.min(x - x0, x1 - 1 - x, z - z0 - 1, z1 - z); if (e > 4) return { m: { ...M.suie, screen: 1 }, t: .08 }; return { t: .46 + ((x - x0 < 5 || x1 - x < 6) ? grain(z, x, 8) : grain(x, z, 8)) + (e === 0 ? .14 : e === 4 ? -.3 : 0) }; });
  // planches clouées en hâte ; entre elles, un fil de jour et des chiffons bourrés
  const pl = [[61, .06, 4.2], [70, -.05, 4.6], [79.5, .03, 4.2], [88, -.09, 3.6]] as const;
  for (let x = x0 + 5; x < x1 - 5; x++) for (let z = z0 + 5; z <= z1 - 5; z++) if (!pl.some(([c, s, h]) => Math.abs(z - c - (x - 137) * s) < h)) {
    const rag = noise(x * .13, z * .2, 51) > .5;
    if (rag) d.put(x, Y - z, noise(x * .13, z * .1, 52) > .5 ? M.indigo : M.lin, .3 + noise(x * .5, z * .5, 53) * .3, 0, .3, z); else d.put(x, Y - z, { ...M.jour, emit: .75 }, .55 + noise(x * .2, z, 54) * .2, 0, 0, z);
  }
  pl.forEach(([c, s, h], n) => d.face(Y + 1, x0 - 4 + n * 2, x1 + 5 - n, z0 - 2, z1 + 3, M.chene, (x, z) => { const v = z - c - (x - 137) * s; if (Math.abs(v) >= h) return null; const nail = (Math.abs(x - x0 - 2) < 1 || Math.abs(x - x1 + 3) < 1) && Math.abs(Math.abs(v) - 1.6) < .6; return { t: nail ? .06 : .5 + (n & 1) * .08 + grain(x, v + c, 60 + n) + (v > h - 1.1 ? .2 : v < -h + 1.1 ? -.24 : 0), nz: v > h - 1.1 ? .5 : 0 }; }));
}

/** Dessins au charbon : z en px au-dessus du sol, à la portée d'une main d'enfant. */
function dessins(d: Deco, R: Rng) {
  const s = (pts: [number, number][], k = .82, gap = .14) => d.stroke(pts.map(([x, z]) => [x, Y - z] as const), CHARBON, k, { gap, seed: pts.length });
  const rond = (cx: number, cz: number, rx: number, rz = rx, a0 = 0, a1 = Math.PI * 2, k = .82) => s(Array.from({ length: 13 }, (_, i) => { const a = a0 + (a1 - a0) * i / 12; return [cx + Math.cos(a) * rx, cz + Math.sin(a) * rz] as [number, number]; }), k, .08);
  s([[101, 11], [128, 12], [174, 11]], .6, .3);
  // la mère, l'enfant, le chien, main dans la main
  rond(106, 32, 2.4); s([[106, 29], [101, 12], [111, 12], [106, 29]]); s([[106, 25], [113, 19]]);
  rond(117, 24, 2.2); s([[117, 21], [117, 15], [115, 11]]); s([[117, 15], [119, 11]]); s([[113, 19], [117, 19], [122, 24]]);
  s([[126, 15], [134, 15], [137, 19], [139, 17]]); s([[127, 15], [126, 11]]); s([[133, 15], [134, 11]]); s([[126, 15], [123, 19]]);
  // le fil et le cerf-volant : plus grand que tout le monde
  s([[122, 24], [129, 27], [137, 34], [143, 38]], .7, .05);
  s([[143, 38], [152, 36], [155, 47], [145, 49], [143, 38]]); s([[143, 38], [155, 47]], .6); s([[152, 36], [145, 49]], .6); s([[143, 38], [140, 35], [143, 32], [139, 29], [142, 26]], .8, 0); rond(142, 31, 1.2); rond(140, 27.5, 1.2);
  // un soleil posé sur la ligne du sol
  rond(163, 11, 7, 7, 0, Math.PI); for (const a of [.35, .8, 1.3, 1.8, 2.35, 2.8]) s([[163 + Math.cos(a) * 9, 11 + Math.sin(a) * 9], [163 + Math.cos(a) * 12, 11 + Math.sin(a) * 12]]);
  // l'autre, tracé trop fort près du lit, puis gribouillé
  const x = 97; s([[x - 3, 36], [x - 2, 41], [x, 43], [x + 2, 41], [x + 3, 36], [x - 3, 36]], .95, 0); s([[x - 2, 38], [x + 2, 40]], .95, 0); s([[x - 2, 35], [x - 4, 12]], .95, 0); s([[x + 2, 35], [x + 4, 12]], .95, 0); s([[x, 35], [x, 12]], .8);
  s([[x - 6, 40], [x + 6, 34], [x - 6, 32], [x + 6, 27], [x - 5, 24], [x + 6, 20], [x - 6, 17]], .75, .1);
  // la dernière main, noire
  d.sprite(168, Y, 27, ['.c.c..', 'ccccc.', '.cccc.', '.cccc.', '..cc..'], { c: [{ ...M.suie, screen: 1 }, .52] });
  for (let i = 0; i < 5; i++) d.shade(170 + R.int(-1, 1), Y - 27 + i, .72);
}

function lit(d: Deco) {
  const l = P.lit; d.under(l.x0, l.x1, l.y0, l.y1, .3, 5);
  d.box(l.x0 + 4, l.x1 - 4, l.y0, l.y0 + 3, 4, 20, M.chene, { t: .4 });
  // le matelas nu : coutil rayé, crevé, creusé par un petit poids
  const fold = (x: number, y: number) => fbm(x * .1, y * .12, 61, 3);
  const creux = (x: number, y: number) => smooth(1, .1, Math.hypot((x - 63) / 21, (y - 172) / 8));
  const raie = (y: number) => { const q = ((y % 6) + 6) % 6; return q === 1 || q === 3; };
  d.flat(l.z, l.x0 + 4, l.x1 - 4, l.y0 + 3, l.y1 - 3, M.lin, (x, y) => {
    const c = creux(x, y), sk = Math.round((fold(x, y) - .5) * 3), slope = creux(x, y + 1) - creux(x, y - 1), e = y === l.y0 + 3 || x === l.x0 + 4;
    const crevé = blob(80, 166, 6, 4, 64)(x, y); if (crevé) return { m: M.paille, t: .35 + noise(x * .9, y * .5, 65) * .5 };
    return { m: raie(y + sk) ? M.indigo : M.lin, t: (raie(y + sk) ? .55 : .62) - c * .2 + slope * 1.4 + (fold(x, y) - .5) * .3 - (e ? .2 : 0), nz: .92, nx: (fold(x - 1, y) - fold(x + 1, y)) * 2 };
  });
  d.face(l.y1 - 3, l.x0 + 4, l.x1 - 4, 9, l.z, M.lin, (x, z) => { const s = (x + Math.round(noise(x * .2, 0, 3) * 2)) % 6; return { m: s === 1 || s === 3 ? M.indigo : M.lin, t: .46 + (z === l.z ? .2 : 0) - (z < 11 ? .2 : 0), nz: z === l.z ? .6 : 0 }; });
  // taches sombres, là où étaient les mains
  d.stain(56, 170 - l.z, 4, 2.4, hex('1a1420'), .75, 4); d.stain(69, 175 - l.z, 3.4, 2, hex('1a1420'), .7, 9);
  // un coin de drap déchiré, resté coincé
  d.sprite(74, l.y1 - 2, 3, ['llllllll', '.lllllll', '.llmllll', '..lmlll.', '..l.ll..', '.....l..'], { l: [M.lin, .85], m: [M.lin, .6] });
  // l'oreiller, encore marqué
  d.flat(l.z + 4, l.x0 + 6, l.x0 + 21, l.y0 + 7, l.y1 - 6, M.lin, (x, y) => { const dx = (x - l.x0 - 13) / 7.6, dy = (y - 172.5) / 12, r = Math.max(Math.abs(dx) ** 3 + Math.abs(dy) ** 3, 0), dent = smooth(1, 0, Math.hypot(dx * 1.4, dy * 1.8)); if (r > 1) return null; return { t: .84 - r * .3 - dent * .34 + (dy > 0 && dent > .1 ? .16 : 0), nx: dx * .5, nz: .8 }; });
  d.box(l.x0 + 4, l.x1 - 4, l.y1 - 3, l.y1, 4, 11, M.chene, { t: .5 });
  d.box(l.x0, l.x0 + 4, l.y0, l.y1, 0, 36, M.chene, { t: .46, vert: true, topT: .66 }); d.box(l.x1 - 4, l.x1, l.y0, l.y1, 0, 26, M.chene, { t: .5, vert: true, topT: .66 });
  // au chevet : la bassine et le linge mouillé, puis plus rien
  const c = P.bassine; d.under(c.x - 8, c.x + 8, c.y - 3, c.y + 4, .5, 3); d.lathe(c.x, c.y, 0, [6, 7, 8, 9], M.cuivre, { t: .5, k: .55, open: { ramp: RAMPS.eau, dither: .3, wet: .9 } });
  d.sprite(c.x + 3, c.y + 5, 0, ['llll..', 'lmlll.', 'lllmll', '.lmlll', '.llmll', '..ll..'], { l: [M.lin, .8], m: [M.lin, .5] });
  // mobile d'oiseaux en papier, pendu à la sablière
  const cx = 60; for (let z = 92; z < 114; z++) d.put(cx, Y + 9 - z, M.poutre, .3, 0, 0, z);
  d.face(Y + 9, cx - 17, cx + 18, 90, 93, M.chene, (x, z) => Math.abs(z - 91.5 - (x - cx) * .03) < .9 ? .6 : null);
  const oiseau = ['p.......p.', 'pp.....pp.', '.pp...ppq.', '..pppppq..', '...pppqpp.', '....pq..p.'], vol = ['....p......', '...pp......', '..pppp.....', 'ppppppppppq', '...qqqpp...', '.....qq....'];
  ([[cx - 17, 12, oiseau, 0], [cx, 20, vol, 1], [cx + 15, 8, oiseau, 1]] as const).forEach(([x, h, rows, f]) => { for (let z = 91 - h; z < 91; z++) d.put(x, Y + 9 - z, M.lin, .3, 0, 0, z); d.sprite(x - 5, Y + 9, 91 - h - 5, rows, { p: [M.indigo, .56], q: [M.indigo, .3] }, !!f); });
}

function theatre(d: Deco) {
  const t = P.theatre; d.under(t.x0, t.x1, t.y0, t.y1, .4, 4);
  d.box(t.x0, t.x1, t.y0, t.y1, 0, t.z, M.chene, { t: .4, topT: .58 });
  for (let x = t.x0 + 1; x < t.x1 - 1; x++) d.shade(x, t.y1 - 10, .5);
  for (const x of [t.x0 + 5, t.x1 - 8]) d.face(t.y1, x, x + 3, 0, t.z, M.fer, (_, z) => .45 + (z % 4 === 0 ? .2 : 0));
  // le petit castelet : bois peint, rideaux, écran de papier
  const x0 = 185, x1 = 232, xc = 208.5, yf = 167, ox0 = 191, ox1 = 226, z0 = t.z, oz0 = z0 + 7, oz1 = z0 + 34;
  d.box(x0 + 1, x1 - 1, 157, yf, z0, z0 + 37, M.chene, { t: .4 });
  d.face(yf, x0, x1, z0, z0 + 52, M.grenat, (x, z) => {
    const u = Math.abs(x - xc + .5), top = z0 + 37 + Math.max(0, Math.sqrt(Math.max(0, 1 - (u / 23) ** 2)) * 13 - (u > 17 ? 2 : 0)); if (z > top) return null;
    const gold = z > top - 2 || z === z0 + 37 || z === z0 + 5 || u > 22 || (x === ox0 - 2 || x === ox1 + 1) && z > oz0 - 2 && z < oz1 + 2, etoile = Math.abs(u) + Math.abs(z - z0 - 43) < 3.2;
    if (gold || etoile) return { m: { ramp: RAMPS.or, dither: .2 }, t: .42 + (z > top - 1 ? .16 : 0) - (noise(x * .4, z * .4, 6) > .7 ? .26 : 0) }; // dorure écaillée
    return { t: .46 + grain(z, x, 14) * .7 - (noise(x * .3, z * .3, 7) > .76 ? .2 : 0) };
  });
  const sy0 = yf - oz1, sy1 = yf - oz0; d.carve(ox0, sy0, ox1, sy1);
  d.flat(oz0, ox0, ox1, 160, yf, M.chene, (_x, y) => .24 + (y - 160) * .03);
  d.face(160, ox0, ox1, oz0, oz1 + 4, M.papier, (x, z) => { // la ville en papier, et sa lampe au milieu
    if (160 - z < sy0) return null;
    const q = z - oz0 - 1, u = x - xc + .5, a = Math.abs(u), gradin = a > 6 ? Math.floor((a - 4) / 2.5) * 3.6 + ((x * 5 % 7) < 2 ? 2.4 : 0) : 0, near = a > 9 ? Math.floor((a - 7) / 3) * 2.6 : 1;
    if (Math.hypot(u, q - 2.5) < 4.6) return { m: { ramp: R2.ciel, emit: .06 }, t: .56 }; if (q < near) return { m: M.suie, t: .3 }; if (q < gradin) return { m: M.grenat, t: q > gradin - 1.2 ? .62 : (x + (q | 0)) % 3 === 0 && (q | 0) % 3 === 1 ? .16 : .4 };
    return { t: .7 - q * .016 + (fbm(x * .2, z * .2, 8) - .5) * .2 };
  });
  d.face(yf - 2, ox0, ox1, oz0, oz1, M.grenat, (x, z) => { const u = Math.min(x - ox0, ox1 - 1 - x), w = 2 + (oz1 - z < 3 ? (3 - oz1 + z) * 1.6 : 0); return u < w ? { t: .36 + ((u + (z >> 3)) % 2) * .16 + (z > oz1 - 2 ? -.12 : 0), nx: .3 } : null; });
  // figurines sur leurs tiges : deux posées devant, trois pendues au clou
  const F: Record<string, readonly [Mat, number]> = { k: [M.suie, .62], b: [M.chene, .75], o: [M.cuivre, .5] };
  const enfant = ['.kkk.', '.kkk.', '..k..', '.kkkk', 'k.kk.', '..kk.', '.k.k.', '..b..', '..b..'], chien = ['k.....kk', '.k...kkk', '.kkkkkk.', '.kkkkk..', '.k..k...', '...b....', '...b....'], corbeau = ['......kk.', 'kk...kkkk', '.kkkkkk..', '..kkkk...', '....b....', '....b....'];
  const cloche = ['...kk...', '..kkkk..', '..kkkk..', '.kkkkkk.', '...kk...', '..kkkk..', '.kkkkkk.', 'k.kkkk.k', 'k.kkkk.k', 'k.kkkk.k', '..kkkk..', '..kkkk..', '.kk..kk.', '...b....', '...b....'], dame = ['..kkk...', '..kkk...', '...k....', '.kkkkk..', 'k.kkk.k.', 'k.kk...k', '..kkk...', '.kkkkk..', '.kkkkkk.', 'kkkkkkk.', '...b....', '...b....'];
  d.sprite(188, t.y1 - 1, t.z, enfant, F); d.sprite(220, t.y1 - 1, t.z, chien, F);
  d.face(Y + 3, 234, 255, 62, 64, M.chene, x => .55 + (x % 2 ? .05 : 0));
  for (const [x, rows, h] of [[235, cloche, 5], [246, dame, 9]] as const) { d.sprite(x, Y + 2, 62 - h - rows.length, rows, F); for (let z = 62 - h; z < 62; z++) d.put(x + 3, Y + 2 - z, M.suie, .5, 0, 0, z); }
  d.sprite(238, Y + 3, 64, corbeau, F);
  // celle qu'on a piétinée
  d.decal(170, 196, 1, ['.kk...k..', 'kkkkkkkbb', '.kk...k..'], F);
}

function coffre(d: Deco, R: Rng) {
  const c = P.coffre; d.under(c.x0, c.x1, c.y0, c.y1, .35, 4);
  d.box(c.x0, c.x1, c.y0, c.y1, 0, c.z, M.chene, { t: .44 });
  // vide : on voit le fond, une bille, un bout de ficelle
  d.carve(c.x0 + 3, c.y0 + 3 - c.z, c.x1 - 3, c.y1 - 3 - c.z);
  d.flat(2, c.x0 + 3, c.x1 - 3, c.y0 + 3, c.y1 - 3, M.suie, (x, y) => y - 2 < c.y1 - 3 - c.z ? { m: M.chene, t: .2 + grain(x, y, 4) * .5 } : null);
  d.face(c.y0 + 3, c.x0 + 3, c.x1 - 3, 2, c.z, M.chene, (x, z) => ({ t: .16 + z * .012 + grain(x, z, 6) * .4 }));
  d.decal(c.x0 + 28, c.y0 + 7, 2, ['b', 'b'], { b: [M.indigo, .9] });
  d.stroke([[c.x0 + 10, c.y0 + 4], [c.x0 + 15, c.y0 + 6], [c.x0 + 20, c.y0 + 4], [c.x0 + 24, c.y0 + 5]], hex('a43c42'), .8);
  // couvercle ouvert, dressé derrière ; peint d'étoiles par une petite main
  d.box(c.x0, c.x1, c.y0 - 4, c.y0, c.z, c.z + 25, M.chene, { t: .42, vert: false });
  for (const [x, z] of [[8, 13], [20, 18], [31, 11], [38, 19], [26, 6], [12, 5]] as const) { const X = c.x0 + x, Z = c.z + z; for (const [a, b] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]] as const) d.tint(X + a, c.y0 - Z - b, hex('e4cc80'), a || b ? .55 : .9); }
  for (const x of [c.x0 + 6, c.x1 - 9]) d.face(c.y1, x, x + 3, 0, c.z, M.fer, (_, z) => .5 + (z % 5 === 0 ? .25 : 0));
  // le fil rouge du cerf-volant file du coffre jusqu'à la trappe
  const pts: [number, number][] = []; for (let x = c.x1 - 2; x <= P.trappe.x0 - 2; x += 6) pts.push([x, 262 + Math.sin(x * .045) * 8 + Math.sin(x * .13) * 2.4 + (x - 80) * .055]);
  d.stroke(pts, hex('d0504a'), .8, { gap: .1 }); d.stroke(pts.map(([x, y]) => [x, y + 1] as const), hex('170f1e'), .4);
  for (let i = 0; i < 3; i++) { const [x, y] = pts[8 + i * 9]!; d.decal(Math.round(x) - 2, Math.round(y) - 1, 0, ['r.r', '.r.', 'r.r'], { r: [M.grenat, .62 + R.range(0, .15)] }); }
}

/** Des dessins tombés, que personne n'a ramassés. */
function feuilles(d: Deco) {
  for (const [x, y, s] of [[208, 198, 1], [222, 212, -1], [104, 286, 1]] as const) {
    d.flat(1, x - 8, x + 9, y - 7, y + 8, M.papier, (X, Y1) => { const u = (X - x) + (Y1 - y) * .3 * s, v = (Y1 - y) - (X - x) * .28 * s; if (Math.abs(u) > 6 || Math.abs(v) > 4.4) return null; const e = Math.abs(u) > 5 || Math.abs(v) > 3.6; return { t: .44 - (e ? .1 : 0) + (u > 3 && v * s < -2 ? .2 : 0), nz: .95 }; });
    const t = (u: number, v: number) => [x + u - v * .3 * s, y + v + u * .28 * s - 1] as const;
    d.stroke([t(-3, 2), t(-2, -1), t(0, -2), t(1, 0), t(-3, 2)], CHARBON, .8); d.stroke([t(1, 0), t(3, 2)], CHARBON, .6);
  }
}

function tailles(d: Deco) {
  const x0 = P.montantA.x0, y = Y + 4, hs = [13, 16, 18.5, 21, 24, 26.5, 29, 31, P.derniereTaille];
  hs.forEach((h, i) => { const z = Math.round(h), w = i === hs.length - 1 ? 8 : 5 + (i & 1); for (let x = x0 + 1; x < x0 + 1 + w; x++) { d.put(x, y - z, M.poutre, .04, 0, -.6, z); d.put(x, y - z + 1, M.poutre, .92, 0, .6, z - 1); } });
}

// ───────────────────────── CENTRE ─────────────────────────
function assiette(d: Deco, cx: number, y: number, z0: number, r: number, m: Mat, t: number, rim: Mat) {
  d.face(y, cx - r, cx + r + 1, z0, z0 + 2 * r + 1, m, (x, z) => { const dx = x - cx, dz = z - z0 - r - 1, q = Math.hypot(dx, dz); if (q > r + .3) return null; const e = q > r - 1; return { m: e ? rim : m, t: t + (e ? .06 : 0) - (Math.abs(q - r * .58) < .6 ? .16 : 0) + (dx + dz) / r * -.05, nx: dx / r * .5, nz: dz / r * .5 }; });
}
function vaisselier(d: Deco) {
  const v = P.vaisselier, c = P.caseBasse; d.under(v.x0, v.x1, v.y0, v.y1, .35, 4);
  d.box(v.x0, v.x1, Y, v.y1, 0, 30, M.chene, { t: .4 });
  // porte de gauche, moulurée ; à droite la case bée
  d.face(v.y1, 287, 310, 3, 27, M.chene, (x, z) => { const e = Math.min(x - 287, 309 - x, z - 4, 27 - z); return { t: .52 + grain(z, x, 5) - (e === 0 ? .3 : e === 4 ? -.12 : e === 5 ? .24 : 0), nx: e === 4 && x < 295 ? .4 : 0 }; });
  d.sprite(306, v.y1, 14, ['f', 'f'], { f: [M.cuivre, .75] });
  d.carve(c.x0, v.y1 - 27, c.x1, v.y1 - 3);
  d.flat(3, c.x0, c.x1, c.y0, v.y1, M.chene, (x, y) => .1 + (y - c.y0) * .016 + grain(x, y, 6) * .3);
  d.face(c.y0, c.x0, c.x1, 3, 13, M.suie, (x, z) => .2 + noise(x * .3, z * .2, 6) * .2);
  d.box(c.x1, c.x1 + 2, v.y1, v.y1 + 19, 3, 27, M.chene, { t: .5, topT: .7 });
  d.box(v.x0 - 2, v.x1 + 2, Y, v.y1 + 1, 30, v.z, M.chene, { t: .56, topT: .66 });
  d.face(Y + 2, v.x0, v.x1, v.z, 86, M.chene, (x, z) => .26 + grain(z, x, 7) * .7 - ((x - v.x0) % 9 === 0 ? .16 : 0));
  for (const x of [v.x0, v.x1 - 3]) d.box(x, x + 3, Y, Y + 11, v.z, 86, M.chene, { t: .5, vert: true });
  for (const z of [50, 68]) d.box(v.x0 + 3, v.x1 - 3, Y, Y + 10, z - 2, z, M.chene, { t: .56, topT: .56 });
  d.box(v.x0 - 3, v.x1 + 3, Y, Y + 13, 86, 91, M.chene, { t: .56 }); d.box(v.x0 - 1, v.x1 + 1, Y, Y + 11, 84, 86, M.chene, { t: .36 });
  const bleu: Mat = M.indigo;
  // assiettes : il en manque
  assiette(d, 294, Y + 6, 68, 6, M.lin, .74, bleu); assiette(d, 308, Y + 6, 68, 6, M.lin, .7, bleu); assiette(d, 328, Y + 6, 68, 6, M.lin, .74, M.grenat);
  d.lathe(292, Y + 6, 50, [3, 4, 5, 5, 4], M.cuivre, { t: .55, open: M.suie, k: .4 }); assiette(d, 306, Y + 5, 50, 5, M.cuivre, .62, M.cuivre); d.lathe(318, Y + 7, 50, [3, 3, 3, 3, 3, 3, 2, 2, 3], M.terre, { t: .62, k: .4, open: M.suie }); d.lathe(328, Y + 7, 50, [4, 4, 4, 4, 4, 3, 3], M.indigo, { t: .5, k: .4, open: M.suie });
  // deux grandes tasses, une petite, au même clou
  for (const [x, w] of [[290, 5], [300, 5], [309, 3]] as const) { d.face(Y + 11, x, x + w, v.z + 24 - 9 - w, v.z + 24 - 9, M.lin, (X, z) => ({ t: .66 - (X === x + w - 1 ? .2 : 0) - (z % 6 === 0 ? .1 : 0) })); d.put(x + w, Y + 11 - (v.z + 12), M.lin, .5, 0, 0, v.z + 12); }
  d.lathe(296, 164, v.z, [5, 6, 7, 7, 7, 6, 5, 4, 4, 5], M.cuivre, { t: .54, open: M.suie, k: .45, seed: 3 });
  for (let k = 0; k < 7; k++) d.put(304 + (k > 1 && k < 5 ? 1 : 0), 164 - v.z - 2 - k, M.cuivre, .5, .5, 0, v.z + 2 + k);
  for (let k = 0; k < 3; k++) d.lathe(323, 164, v.z + k * 2, [5, 6], M.lin, { t: .62 - k * .03, open: k === 2 ? M.cendre : false, k: .45 });
  d.crack(300, v.y1 - v.z + 4, 8, .2, rng(3));
}

function table(d: Deco, R: Rng) {
  const t = P.table; d.under(t.x0 + 2, t.x1 - 2, t.y0 + 4, t.y1 - 2, .42, 7);
  for (const x of [t.x0 + 9, t.x1 - 14]) { d.box(x, x + 5, t.y0 + 5, t.y1 - 5, 14, 19, M.chene, { t: .3 }); for (const y of [t.y0 + 8, t.y1 - 5]) d.box(x, x + 5, y - 5, y, 0, 19, M.chene, { t: .4, vert: true }); d.box(x - 2, x + 7, t.y1 - 12, t.y1 - 4, 0, 3, M.chene, { t: .44 }); }
  d.box(t.x0 + 14, t.x1 - 14, t.y1 - 14, t.y1 - 11, 5, 9, M.chene, { t: .34 });
  // plateau : trois planches, mille ans de poussière
  d.flat(t.z, t.x0, t.x1, t.y0, t.y1, M.chene, (x, y) => { const j = y - t.y0, pl = j < 13 ? 0 : j < 27 ? 1 : 2, joint = j === 13 || j === 27, end = Math.min(x - t.x0, t.x1 - 1 - x); return { t: .56 + pl * .03 + grain(x, y, 80 + pl) - (joint ? .3 : 0) + (j === 39 ? .16 : 0) - (end === 0 ? .2 : 0) - (Math.abs(end - 5) < 1 ? .1 : 0), nz: joint ? .7 : .97 }; });
  d.face(t.y1, t.x0, t.x1, t.z - 4, t.z, M.chene, (x, z) => .4 + grain(x, z, 83) + (z === t.z ? .24 : 0) - (z === t.z - 3 ? .2 : 0) - (x === t.x0 || x === t.x1 - 1 ? .2 : 0));
  const net = [[398, 214, 9], [434, 226, 9], [398, 238, 7], [418, 212, 5]] as const;
  for (let y = t.y0; y < t.y1; y++) for (let x = t.x0; x < t.x1; x++) { if (net.some(([a, b, r]) => Math.hypot(x - a, (y - b) * 1.4) < r)) continue; const v = fbm(x * .07, y * .1, 85); if (v > .4 && ((x * 3 + y * 5) % 4 || v > .56)) d.tint(x, y - t.z, POUSSIERE, .16 + (v - .4) * .9); }
  // une petite traînée de doigts dans la poussière, côté enfant
  for (const x of [386, 388, 390]) for (let j = 0; j < 6 + (x & 2); j++) d.tint(x + (j >> 2), 232 + j - t.z, hex('5e3636'), .7);
  // mains noires, posées de part et d'autre du petit bol
  const paume = ['k.k.k', 'kkkkk', '.kkkk', '.kkk.']; d.decal(386, 240, t.z, paume, { k: [M.suie, .3] }); d.decal(406, 240, t.z, paume.map(r => [...r].reverse().join('')), { k: [M.suie, .3] });
  const plein: Mat = { ramp: RAMPS.cendre, dither: .8 };
  d.lathe(398, 214, t.z, [4, 6, 7, 8], M.lin, { t: .6, open: plein, k: .5, seed: 2 }); d.lathe(434, 226, t.z, [4, 6, 7, 8], M.lin, { t: .6, open: plein, k: .5, seed: 5 }); d.lathe(398, 238, t.z, [3, 4, 5], M.indigo, { t: .6, open: plein, k: .5, seed: 6 });
  const cuil: Record<string, readonly [Mat, number]> = { c: [M.cuivre, .78], d: [M.cuivre, .5] };
  d.decal(383, 212, t.z, ['.c', 'cc', '.d', '.d', '.d', '.d'], cuil); d.decal(415, 236, t.z, ['......cc', '....ddcc', 'dddd....'], cuil); d.decal(404, 234, t.z, ['.c', 'cc', '.d', '.d', '.d'], cuil);
  d.lathe(418, 212, t.z, [3, 3, 4, 4, 4, 4], M.cuivre, { t: .56, open: M.suie, k: .5 });
  // le pain, devenu pierre
  d.flat(t.z + 5, 354, 370, 211, 220, M.paille, (x, y) => { const q = Math.hypot((x - 362) / 8, (y - 215) / 4.6); return q > 1 ? null : { t: .56 - q * .2 + (((x - y + 40) % 5) === 0 ? -.3 : 0), nz: .8 }; });
  d.face(220, 354, 370, t.z, t.z + 5, M.terre, (x, z) => { const u = Math.abs(x - 361.5) / 8; return u > .98 - (z > t.z + 3 ? .2 : 0) ? null : .46 - (z === t.z + 1 ? .2 : 0) - u * .12; });
  // brèches et clous du plateau
  for (let i = 0; i < 5; i++) d.shade(R.int(t.x0 + 8, t.x1 - 8), R.int(t.y0 + 3, t.y1 - 3) - t.z, .5);
}

function chaises(d: Deco) {
  const a = P.chaiseNord; d.under(a.x0, a.x1, a.y0, a.y1, .5, 4);
  for (const x of [a.x0, a.x1 - 3]) { d.box(x, x + 3, a.y0, a.y0 + 3, 0, 39, M.chene, { t: .52, vert: true }); d.box(x, x + 3, a.y1 - 3, a.y1, 0, 12, M.chene, { t: .4, vert: true }); }
  d.box(a.x0, a.x1, a.y0 + 2, a.y1, 11, a.z, M.chene, { t: .5 });
  d.flat(a.z, a.x0 + 2, a.x1 - 2, a.y0 + 4, a.y1 - 1, M.paille, (x, y) => ({ t: .46 + ((x + (y >> 1)) % 2) * .12 }));
  for (const [z0, z1] of [[21, 24], [32, 37]] as const) d.face(a.y0 + 2, a.x0 + 3, a.x1 - 3, z0, z1, M.chene, (x, z) => .5 + grain(x, z, 14) + (z === z1 ? .24 : z === z0 + 1 ? -.2 : 0));
  // l'autre, renversée d'un coup : quelqu'un s'est levé trop vite
  const b = P.chaiseTombee; d.under(b.x0 + 4, b.x1, b.y0, b.y1, .5, 4);
  const xs = b.x0 + 16;
  for (const y of [b.y0 + 3, b.y1]) { d.box(xs, b.x1, y - 3, y, 0, 3, M.chene, { t: .48 }); }
  for (const x of [xs + 9, b.x1 - 6]) d.box(x, x + 4, b.y0 + 2, b.y1 - 2, 1, 3, M.chene, { t: .52 });
  d.box(xs - 3, xs, b.y0, b.y1, 0, b.z, M.chene, { t: .46, vert: true, topT: .62 });
  for (const y of [b.y0 + 2, b.y1]) for (const z of [1, b.z - 4]) d.box(b.x0, xs - 3, y - 2, y, z, z + 3, M.chene, { t: .5 });
  // l'arc du dossier sur le plancher
  for (let i = 0; i < 26; i++) { const x = 453 + i, y = 238 + Math.round(Math.sin(i / 8) * 2.4); if (i % 7 !== 3) { d.shade(x, y, .6); d.shade(x, y + 1, 1.16); } }
}

function atre(d: Deco, R: Rng) {
  const a = P.atre, b = a.bouche, t = a.tablier, m = a.manteau;
  d.under(t.x0, t.x1, t.y1 - 4, t.y1, .45, 4);
  // tablier de pierre, fendu
  d.flat(t.z, t.x0, t.x1, t.y0 + 10, t.y1, M.pierre, (x, y) => { const j = (x - t.x0 + (y > 168 ? 17 : 0)) % 35 === 0 || y === 168; return { t: .5 + (fbm(x * .1, y * .14, 15) - .5) * .4 - (j ? .26 : 0) + (y === t.y1 - 1 ? .16 : 0) - smooth(40, 0, Math.abs(x - 516)) * smooth(176, 160, y) * .34 }; });
  d.face(t.y1, t.x0, t.x1, 0, t.z, M.pierre, (x, z) => .3 + (z === 3 ? .2 : 0) + (noise(x * .2, 0, 4) - .5) * .2);
  for (const [x0, x1] of [[a.x0, b.x0], [b.x1, a.x1]] as const) d.face(a.avant, x0, x1, 3, 56, M.brique, (x, z) => { const row = (z / 7) | 0, u = (x - x0 + (row & 1) * 8) % 16, jt = z % 7 === 0 || u === 0; return { m: M.pierre, t: (jt ? .24 : .5 + noise(row, (x - x0 + (row & 1) * 8) >> 4, 5) * .16 + (fbm(x * .2, z * .2, 6) - .5) * .3 + (z % 7 === 6 ? .12 : 0)) - smooth(8, 0, Math.min(Math.abs(x - b.x0), Math.abs(x - b.x1))) * .14, nx: x === x0 ? -.6 : x === x1 - 1 ? .6 : 0 }; });
  // la bouche : fond de brique noire
  d.carve(b.x0, a.avant - b.z1 - 3, b.x1, a.avant - 3);
  d.flat(3, b.x0, b.x1, a.fond, a.avant, M.cendre, (x, y) => .3 + fbm(x * .15, y * .2, 17) * .34 - smooth(158, 146, y) * .1);
  d.face(a.fond, b.x0, b.x1, 3, 38, { ...M.suie, screen: 1 }, (x, z) => { const row = (z / 6) | 0, u = (x + (row & 1) * 7) % 14, jt = z % 6 === 0 || u === 0, v = noise(row * 3, (x + (row & 1) * 7) / 14 | 0, 3); return { m: v > .62 ? { ramp: R2.poutre, dither: .5, screen: 1 } : undefined, t: (jt ? .06 : v > .62 ? .34 : .52 + v * .24) - z * .004, nz: z % 6 === 5 ? .4 : 0 }; });
  // linteau de chêne noirci, tablette
  d.face(a.avant + 1, a.x0 - 1, a.x1 + 1, b.z1, m.z - 4, M.poutre, (x, z) => { const arc = (1 - ((x - 516) / 31) ** 2) * 3; if (z < b.z1 + arc && x > b.x0 && x < b.x1) return z < b.z1 + arc - 1 ? null : .14; return .4 + grain(x, z, 21) - smooth(34, 6, Math.abs(x - 516)) * smooth(60, 48, z) * .24; });
  d.box(m.x0, m.x1, Y, m.y1, m.z - 5, m.z, M.chene, { t: .5, topT: .6 });
  // hotte de plâtre enfumé
  const gx = (z: number) => 41 - (z - m.z) / 53 * 17;
  d.face(a.avant - 2, a.x0, a.x1, m.z, 118, { ...M.platre, screen: 0 }, (x, z) => { const u = x - 515.5, w = gx(z); if (Math.abs(u) > w) return null; const e = w - Math.abs(u); return { t: .6 + (fbm(x * .06, z * .06, 27) - .5) * .4 - smooth(26, 2, Math.abs(u) + (z - m.z) * .25 + noise(x * .15, z * .1, 4) * 12) * .3 - smooth(80, 116, z) * .12 + (e < 1.6 ? (u < 0 ? .2 : -.3) : e < 6 ? (u < 0 ? .06 : -.12) : 0), nx: e < 6 ? Math.sign(u) * .6 : 0, nz: .3 }; });
  d.crack(498, a.avant - 2 - 104, 22, .3, R);
  // l'écusson du trophée
  d.face(a.avant - 1, 505, 528, m.z + 1, m.z + 27, M.chene, (x, z) => { const u = Math.abs(x - 516), q = z - m.z - 1, w = q < 10 ? 3 + q * .75 : 10.5; if (u > w) return null; const e = w - u; return { t: .5 + grain(z, x, 4) + (e < 1.2 ? .2 : e < 2.4 ? -.18 : 0) + (q > 24 ? .16 : 0) }; });
  // bouts de bougies sur la tablette
  for (const [x, h] of [[474, 5], [479, 8], [484, 3], [553, 6], [559, 4]] as const) { d.lathe(x, 160, m.z, Array.from({ length: h }, () => 1.5), M.lin, { t: .7, k: .6 }); d.put(x, 160 - m.z - h - 1, M.suie, .3, 0, 0, m.z + h + 1); for (let k = 0; k < 5; k++) d.put(x + (k & 1), m.y1 - m.z + k - 1, M.lin, .66 - k * .05, 0, .2, m.z - k); }
  // chenets et literie brûlée : le coutil du petit lit y est encore, par lambeaux
  for (const x of [493, 535]) { d.box(x, x + 2, 146, 161, 5, 7, M.fer, { t: .4 }); d.box(x - 1, x + 3, 160, 162, 3, 15, M.fer, { t: .5, vert: true }); d.lathe(x + 1, 161, 15, [1, 2, 1], M.cuivre, { t: .6 }); }
  tas(d, 512, 153, 19, 8, 13, 5, (x, y, h) => { const raw = fbm(x * .13, y * .16, 71), s = (x + y * 2 + (h | 0)) % 6; if (raw > .54) return { m: s === 1 || s === 3 ? M.indigo : M.lin, t: .5 + (raw - .54) }; if (raw > .5) return { m: M.terre, t: .42 }; return { m: M.suie, t: .5 + noise(x * .4, y * .4, 7) * .3 }; });
  // le petit cheval à roulettes, à moitié mangé par le feu
  const H: Record<string, readonly [Mat, number, number?, number?]> = { b: [M.chene, .74], h: [M.chene, .95, 0, .5], s: [M.chene, .5], r: [M.grenat, .7], k: [M.suie, .45], g: [M.suie, .8], y: [M.paille, .85] };
  d.sprite(518, 174, 3, [
    '..............hh....', '.............hbbh...', '............hbbbbb..', '...........hbbybbbb.', '...........rbbb.bbb.', '..........rbbbb.....', 'k........rbbbb......', 'kk.kgkkhrrbbbb......', '.kkkkkkbrrrbbb......',
    '..kkkkgbrrrbbs......', '..kkkkkbbbbbbs......', '..kgkkkbbbbbs.......', '..kk.kg..bs.bs......', '..kk..k..bs.bs......', '...k..kk.bs.bs......', '.gkkgkkbbbbbbbbss...', '.kk.kk...hbs..hbs...', '..k.......s....s....',
  ], H);
  d.flat(3, 508, 530, 170, 177, M.cendre, (x, y) => blob(518, 174, 9, 3, 3)(x, y) ? .3 + noise(x, y, 2) * .3 : null);
  // bouilloire, tisonnier, crémaillère
  d.lathe(555, 172, 3, [5, 7, 8, 8, 8, 7, 6, 4], M.cuivre, { t: .52, k: .45, seed: 8 }); d.lathe(555, 172, 11, [2, 1], M.cuivre, { t: .7 }); for (let k = 0; k < 9; k++) { const q = Math.PI * k / 8; d.put(555 - Math.round(Math.cos(q) * 7), 172 - 12 - Math.round(Math.sin(q) * 6), M.fer, .5, 0, .3, 12 + Math.round(Math.sin(q) * 6)); }
  for (let k = 0; k < 5; k++) d.put(546 - k, 172 - 8 - k, M.cuivre, .62, -.4, .4, 8 + k), d.put(546 - k, 172 - 7 - k, M.cuivre, .34, -.4, 0, 7 + k);
  for (let z = 3; z < 44; z++) d.put(467 + Math.round(z * .1), 166 - z, M.fer, .5 + (z > 38 ? .3 : 0), -.3, 0, z);
  // bûches restées sèches
  for (const [x, z, r] of [[449, 0, 4], [458, 0, 4], [453, 7, 4], [461, 7, 3]] as const) { d.face(168, x - r, x + r + 1, z, z + 2 * r + 1, M.terre, (X, Z) => { const q = Math.hypot(X - x, Z - z - r - 1); return q > r + .3 ? null : { m: q > r - .8 ? M.poutre : M.terre, t: q > r - .8 ? .4 : .66 + Math.sin(q * 2.6) * .12 }; }); d.flat(z + 2 * r, x - r + 1, x + r, 154, 168, M.poutre, (X, y) => .46 + grain(y, X, x) + (X === x ? .1 : 0)); }
}

/** Amas mou (étoffe, cendre, sac) : champ de hauteur projeté colonne par colonne. */
function tas(d: Deco, cx: number, cy: number, rx: number, ry: number, H: number, seed: number, tone: (x: number, y: number, h: number) => Tone, base = 3) {
  const h = (x: number, y: number) => { const q = Math.hypot((x - cx) / rx, (y - cy) / ry) + (fbm(x * .12, y * .12, seed) - .5) * .5; return q >= 1 ? 0 : Math.sqrt(1 - q * q) * H * (.7 + fbm(x * .22, y * .22, seed + 3) * .6); };
  for (let y = Math.floor(cy - ry - 2); y <= cy + ry + 2; y++) for (let x = Math.floor(cx - rx - 3); x <= cx + rx + 3; x++) {
    const v = h(x, y); if (v < 1) continue; const nx = (h(x - 1, y) - h(x + 1, y)) * .3, ny = h(x, y) - h(x, y + 1), T = tone(x, y, v);
    for (let z = Math.round(v); z > Math.round(Math.max(0, h(x, y + 1) - 1)); z--) d.put(x, y - base - z, T.m ?? M.lin, T.t + (z === Math.round(v) ? .06 : -.1) - ny * .05, Math.max(-.8, Math.min(.8, nx)), .55, base + z);
  }
}

function niche(d: Deco) {
  const n = P.niche, ins = (x: number, z: number, g = 0) => { const u = Math.abs(x - n.x); return z > n.z0 - g && u <= n.r + g && z <= n.z1 + Math.sqrt(Math.max(0, (n.r + g) ** 2 - u * u)); };
  d.stain(n.x + 2, Y - 103, 12, 7, hex('1a1224'), .5, 12);
  d.face(Y + 1, n.x - 20, n.x + 21, n.z0 - 2, 104, M.pierre, (x, z) => ins(x, z, 4) && !ins(x, z) ? { m: M.chene, t: .54 + noise(x * .6, z * .6, 3) * .16 + (ins(x, z, 1) ? -.24 : 0) + (ins(x, z, 3) ? 0 : .12) } : null);
  d.carve(n.x - n.r, Y - 99, n.x + n.r + 1, Y - n.z0 + 1, (x, y) => ins(x, Y - y));
  d.face(n.fond, n.x - n.r, n.x + n.r + 1, n.z0 - 8, 100, { ...M.platre, screen: 0 }, (x, z) => ins(x, z + 7) ? { t: .34 + (fbm(x * .1, z * .1, 8) - .5) * .3 - smooth(76, 92, z) * .16 } : null);
  d.flat(n.z0, n.x - n.r, n.x + n.r + 1, n.fond, Y + 1, M.chene, (x, y) => .36 + (y - n.fond) * .03 + grain(x, y, 3) * .5);
  d.box(n.x - 18, n.x + 19, Y, Y + 7, n.z0 - 3, n.z0, M.chene, { t: .54, topT: .7 });
  // ce qu'on y a assemblé est un vrai objet (`tas_niche`) : il a son ombre
  // cire coulée le long du mur
  for (const [x, l] of [[-12, 9], [-10, 15], [-8, 6], [-6, 11], [5, 4]] as const) for (let k = 0; k < l; k++) d.put(n.x + x, Y + 6 - n.z0 + k, M.lin, .84 - k * .016 + (k === l - 1 ? .1 : 0), 0, 0, n.z0 - k);
}

function banc(d: Deco) {
  const b = P.banc; d.under(b.x0, b.x1, b.y0, b.y1, .4, 5);
  d.box(b.x0, b.x1, b.y0, b.y1, 0, b.z, M.chene, { t: .44, topT: .6 });
  for (let x = b.x0 + 1; x < b.x1 - 1; x++) d.shade(x, b.y1 - 10, .55);
  for (const x of [b.x0 + 9, b.x1 - 13]) d.face(b.y1, x, x + 4, 0, b.z, M.fer, (X, z) => .42 + (z % 5 === 2 && X === x + 1 ? .4 : 0));
  // coussin fané, d'un seul côté : la cage tient l'autre
  d.flat(b.z + 3, b.x0 + 3, b.x0 + 22, b.y0 + 3, b.y1 - 3, M.grenat, (x, y) => { const q = Math.max(Math.abs((x - b.x0 - 12) / 9.5), Math.abs((y - b.y0 - 11) / 8)); if (q > 1) return null; return { t: .52 + ((x + y) % 6 === 0 ? -.12 : 0) + (q > .85 ? -.16 : 0) + fbm(x * .12, y * .12, 4) * .16, nz: .85 }; });
  d.face(b.y1 - 3, b.x0 + 4, b.x0 + 21, b.z, b.z + 3, M.grenat, (_, z) => .3 + z * .004);
}

// ───────────────────────── EST : LE SEUIL ─────────────────────────
function porte(d: Deco, ouverte: boolean) {
  const { x0, x1, z1 } = P.porte, w = x1 - x0;
  // chambranle taillé dans des poutres plus vieilles que la maison
  d.face(Y, x0 - 8, x1 + 8, 0, z1 + 10, M.porte, (x, z) => {
    const inX = x >= x0 && x < x1; if (inX && z <= z1) return null;
    const lin = z > z1, bow = lin ? Math.round(Math.cos((x - (x0 + x1) / 2) / 34 * 1.3) * 2) : 0; if (z > z1 + 8 + bow) return null;
    const m: Mat = { ...M.poutre, screen: 1 };
    if (lin) return { m, t: .56 + grain(x, z, 40) + (z >= z1 + 7 + bow ? .18 : 0) - (z === z1 + 1 ? .26 : 0) - (x < x0 - 6 || x > x1 + 5 ? .12 : 0), nz: z >= z1 + 7 + bow ? .5 : 0 };
    const e = x < x0 ? x - x0 + 8 : x1 + 7 - x; return { m, t: .5 + grain(z, x, 42) + (e === 1 ? .16 : 0) - (e === 0 || e === 7 ? .22 : 0), nx: e === 0 ? (x < x0 ? -.6 : .6) : e === 7 ? (x < x0 ? .5 : -.5) : 0 };
  });
  // pierre de seuil, creusée au milieu
  d.flat(0, x0 - 10, x1 + 10, Y, Y + 11, M.pierre, (x, y) => { const c = smooth(24, 0, Math.abs(x - 715)); return { t: .5 + (fbm(x * .12, y * .2, 44) - .5) * .4 + c * .14 - (y === Y + 10 ? .2 : 0) - (x === x0 - 10 || x === x1 + 9 ? .24 : 0) + (y === Y + 9 ? .1 : 0) }; });
  if (ouverte) {
    d.carve(x0, Y - z1, x1, Y);
    d.face(Y - 7, x0, x1, -7, z1, M.jour, (x, z) => 143 - z < Y - z1 ? null : { t: .86 - z / z1 * .3 + (noise(x * .05, z * .08, 5) - .5) * .1, m: { ...M.jour, emit: 1 } });
    d.flat(0, x0, x1, Y - 7, Y, M.pierre, () => .9);
    d.box(x1 - 1, x1 + 5, Y, Y + w - 2, 1, z1, M.chene, { t: .46, vert: true, topT: .66 });
    for (const z of [14, 54]) d.face(Y + w - 2, x1 - 1, x1 + 5, z, z + 4, M.fer, () => .55);
    return;
  }
  d.face(Y, x0, x1, 0, z1, M.porte, (x, z) => {
    const u = x - x0, pl = Math.floor(u / 9.2), f = u - pl * 9.2, e = Math.min(u, w - 1 - u), poli = Math.hypot((x - 709) / 7, (z - 41) / 6), poli2 = Math.hypot((x - 722) / 6, (z - 42) / 6);
    let t = .5 + (pl % 2) * .05 - (pl === 3 ? .06 : 0) + grain(z, x, 100 + pl * 7) * 1.1, nx = 0;
    if (f < 1) { t -= .34; nx = 0; } else if (f < 2) { t += .13; nx = -.4; } else if (f > 8.2) { t -= .1; nx = .4; }
    if (e === 0 || z === z1) t = .04; else if (z === z1 - 1) t -= .12;
    if (z > 2 && poli < 1) t += .26 * (1 - poli); if (poli2 < 1) t += .26 * (1 - poli2); // paumes : le bois a pâli sous mille ans de poussée
    if (z < 7) t -= .1 * noise(x * .3, 0, 4);
    return { t, nx };
  });
  // jour sous la porte
  for (let x = x0 + 1; x < x1 - 1; x++) { d.put(x, Y - 1, { ...M.jour, emit: .9 }, .62 + noise(x * .12, 0, 6) * .3, 0, 0, 1); if (noise(x * .22, 0, 9) > .6) d.put(x, Y - 2, { ...M.jour, emit: .6 }, .4, 0, 0, 2); }
  // pentures forgées, gonds à droite
  const fer: Mat = { ...M.fer, screen: 1 };
  for (const z0 of [11, 55]) d.face(Y, x0 + 6, x1 + 2, z0, z0 + 6, fer, (x, z) => { const u = x - x0 - 6, taper = u < 6 ? Math.abs(z - z0 - 3.5) < u * .5 + .6 : u < 34 ? Math.abs(z - z0 - 3.5) < 2 : true; if (!taper) return null; return { t: .5 + (z >= z0 + 5 ? .16 : 0) - (z <= z0 + 2 ? .14 : 0) + (u % 9 === 4 && Math.abs(z - z0 - 3.5) < 1 ? .4 : 0) - noise(x * .4, z * .4, 3) * .12, nz: z >= z0 + 5 ? .4 : 0 }; });
  // verrou tiré à fond dans le chambranle
  d.face(Y, x0 + 2, x0 + 20, 33, 42, fer, (x, z) => { const e = Math.min(x - x0 - 2, x0 + 19 - x, z - 34, 42 - z); return { t: e === 0 ? .3 : .44 + ((x === x0 + 4 || x === x0 + 17) && (z === 36 || z === 40) ? .4 : 0) }; });
  d.face(Y, x0 - 7, x0 + 17, 36, 40, fer, (x, z) => ({ t: .66 + (z === 40 ? .24 : z === 37 ? -.24 : 0) - (x === x0 - 7 ? .2 : 0), nz: z === 40 ? .6 : 0 }));
  d.sprite(x0 + 12, Y, 30, ['fg', 'fg', 'fg', 'fg', 'fg', '.g'], { f: [fer, .85], g: [fer, .4] });
  for (const x of [x0 - 6, x0 - 2]) d.face(Y, x, x + 2, 34, 43, fer, () => .4);
  // anneau et trou de serrure
  d.sprite(x0 + 23, Y, 28, ['.ff.', 'f..g', 'f..g', 'f..g', '.gg.'], { f: [fer, .8], g: [fer, .45] });
  d.put(x0 + 21, Y - 25, { ...M.jour, emit: .8 }, .7, 0, 0, 25);
  // les coups : le bois a éclaté vers l'intérieur, à hauteur d'enfant, de plus en plus bas
  for (const [x, z, n] of [[705, 26, 2], [712, 28, 3], [719, 25, 2], [708, 20, 3], [716, 19, 2], [711, 9, 1], [718, 8, 0]] as const) {
    for (const [i, j] of [[0, 0], [1, 0], [0, 1], [1, 1]] as const) d.put(x + i, Y - z - j, M.porte, .06, 0, 0, z + j);
    for (const [i, j] of [[-1, 0], [0, -1], [1, -1], [2, 0]] as const) d.put(x + i, Y - z - j, M.porte, .92, 0, .4, z + j);
    for (let k = 0; k < n; k++) { const s2 = k & 1 ? 1 : -1; for (let q = 1; q < 4; q++) d.put(x + (k === 2 ? 0 : s2) * (q >> 1), Y - z - 1 - q, M.porte, q < 3 ? .14 : .7, 0, 0, z + 1 + q); }
  }
}

function fenetre(d: Deco, fermee: boolean) {
  const v = P.volets, x0 = v.x0, x1 = v.x1 + 9; // la baie est plus large que la lame : un battant en cache le bord
  d.face(Y, x0 - 6, x1 + 6, v.z0 - 5, v.z1 + 6, { ...M.poutre, screen: 1 }, (x, z) => { const inn = x >= x0 && x < x1 && z > v.z0 && z <= v.z1; if (inn) return null; const e = Math.min(x - x0 + 6, x1 + 5 - x, z - v.z0 + 4, v.z1 + 6 - z); return { t: .5 + (z > v.z1 || z <= v.z0 ? grain(x, z, 50) : grain(z, x, 50)) + (e === 0 ? .1 : 0) }; });
  d.box(x0 - 8, x1 + 8, Y, Y + 6, v.z0 - 4, v.z0, M.chene, { t: .54, topT: .7 });
  const planche = (x: number, z: number, xa: number, xb: number, seed: number): Tone => { // un battant : trois planches, deux barres, un losange découpé
    const u = x - xa, n = xb - xa, f = u % 7, bar = Math.abs(z - v.z0 - 9) < 3 || Math.abs(z - v.z1 + 8) < 3, e = Math.min(u, n - 1 - u, z - v.z0 - 1, v.z1 - z);
    return { t: (bar ? .6 + grain(x, z, seed) : .46 + grain(z, x, seed + (u / 7 | 0))) - (!bar && f === 0 ? .26 : 0) - (e === 0 ? .2 : 0) + (bar && (z === v.z0 + 11 || z === v.z1 - 6) ? .16 : 0) - (bar && f === 3 && (z === v.z0 + 9 || z === v.z1 - 8) ? .4 : 0) };
  };
  if (fermee) {
    const mid = Math.round((x0 + x1) / 2);
    d.face(Y + 1, x0, x1, v.z0, v.z1, M.chene, (x, z) => { const l = x < mid, xa = l ? x0 : mid, c = l ? x0 + 9 : mid + 9, q = Math.abs(x - c) + Math.abs(z - 71) * .8; if (q < 2.2) return { m: { ...M.jour, emit: .9 }, t: .7 }; const T = planche(x, z, xa, l ? mid : x1, 55 + (l ? 0 : 9)); return { ...T, t: T.t - (q < 3.4 ? .2 : 0) }; });
    for (let z = v.z0 + 1; z < v.z1; z++) if (noise(0, z * .2, 4) > .42) d.put(mid, Y + 1 - z, { ...M.jour, emit: .7 }, .5, 0, 0, z);
    d.box(mid - 9, mid + 10, Y + 1, Y + 4, 67, 71, M.fer, { t: .5 }); d.box(mid - 11, mid - 8, Y + 1, Y + 5, 65, 73, M.fer, { t: .62 }); d.box(mid + 8, mid + 11, Y + 1, Y + 5, 65, 73, M.fer, { t: .62 });
    return;
  }
  // la baie : on ne voit que l'incendie immobile du ciel
  d.carve(x0, Y - v.z1, x1, Y - v.z0);
  d.face(Y - 5, x0, x1, v.z0 - 5, v.z1, M.jour, (x, z) => { const q = (z - v.z0 + 5) / (v.z1 - v.z0); return Y - 5 - z < Y - v.z1 ? null : { m: { ...M.jour, emit: .5 }, t: q < [.2, .3, .24, .42, .26, .2, .34, .24, .2][(x - x0) / 5 | 0]! ? .3 : .8 - q * .4 + (noise(x * .08, z * .3, 58) - .5) * .14 }; });
  d.flat(v.z0, x0, x1, Y - 5, Y, M.pierre, () => ({ m: { ...M.jour, emit: .8 }, t: .6 }));
  for (const [a, b] of [[x0 + 17, x0 + 20]] as const) d.face(Y - 1, a, b, v.z0, v.z1, M.poutre, x => x === a ? .5 : .2);
  d.face(Y - 1, x0, x1, 72, 75, M.poutre, (_, z) => z === 75 ? .5 : .2);
  // battant gauche rabattu contre le mur
  d.face(Y + 2, x0 - 27, x0 - 6, v.z0, v.z1, M.chene, (x, z) => { const q = Math.abs(x - x0 + 17) + Math.abs(z - 71) * .8; const T = planche(x, z, x0 - 27, x0 - 6, 55); return q < 2.2 ? { t: .1 } : T; });
  // battant droit entrebâillé, de biais
  for (let i = 0; i < 9; i++) { const x = x1 - 1 - i, y = Y + 1 + Math.round(i * 1.3); d.face(y, x, x + 1, v.z0, v.z1, M.chene, (X, z) => { const T = planche(X, z, x1 - 9, x1, 64); return { ...T, t: T.t - .1 + (i === 8 ? .24 : 0), nx: -.6 }; }); }
}

function est(d: Deco, R: Rng) {
  // trois paires au départ : la petite n'est jamais partie
  const S: Record<string, readonly [Mat, number, number?, number?]> = { b: [M.chene, .7], h: [M.chene, .92, 0, .6], d: [M.chene, .34], k: [M.suie, .3], r: [M.grenat, .6] };
  const sabot = ['..dddd....', '.dkkkkd...', 'dbkkkbbd..', 'dbbbbbbhd.', 'dbbbbbbbhd', '.dddddddd.'], petit = ['.ddd...', 'dkkbd..', 'dbbbbd.', 'dbbbbhd', '.ddddd.'];
  const G = { ...S, b: [M.poutre, .8], h: [M.poutre, 1] } as typeof S, C = { ...S, b: [M.grenat, .62], h: [M.grenat, .92, 0, .6] } as typeof S;
  d.sprite(622, Y + 9, 0, sabot, S); d.sprite(625, Y + 14, 0, sabot, S); d.sprite(638, Y + 9, 0, sabot, G); d.sprite(641, Y + 14, 0, sabot, G); d.sprite(655, Y + 9, 0, petit, C); d.sprite(657, Y + 14, 0, petit, C);
  // le tabouret
  const s = P.tabouret; d.under(s.x - 8, s.x + 9, s.y - 3, s.y + 6, .5, 4);
  for (const [dx, dy, e] of [[-6, 3, -1], [6, 3, 1], [0, 5, 0], [0, -3, 0]] as const) for (let z = 1; z < s.z - 1; z++) for (let i = 0; i < 3; i++) d.put(s.x + dx - 1 + i + Math.round(e * (s.z - z) * .2), s.y + dy - z, M.chene, .46 - i * .1 + grain(z, i, dx), i === 0 ? -.5 : i === 2 ? .5 : 0, 0, z);
  d.lathe(s.x, s.y, s.z - 3, [8, 9, 9], M.chene, { t: .56, k: .62 }); for (let j = -5; j <= 5; j++) for (let i = -8; i <= 8; i++) if (Math.hypot(i / 9, j / 5.6) < .92) d.put(s.x + i, s.y + j - s.z, M.chene, .7 + grain(i + 90, j, 6) - (Math.hypot(i / 9, j / 5.6) < .5 ? .08 : 0), 0, .97, s.z);
  // tonneau, sacs, balai
  const t = P.tonneau; d.under(t.x - t.r, t.x + t.r, t.y - 6, t.y + 8, .4, 5);
  d.lathe(t.x, t.y, 0, [12, 12, 13, 13, 14, 14, 14, 15, 15, 15, 15, 15, 15, 15, 14, 14, 14, 13, 13, 12, 12], M.chene, { t: .48, k: .55, open: M.suie, bands: [3, 4, 15, 16], stave: 5, seed: 4 });
  const c = P.sacs; d.under(c.x0, c.x1, c.y0, c.y1 - 4, .45, 4);
  const sac = (x: number, y: number, k: number, sd: number) => { d.lathe(x, y, 0, [9, 11, 12, 12, 12, 11, 11, 10, 9, 7, 5].map(r => r * k), M.lin, { t: .42, k: .6, seed: sd }); d.lathe(x, y, 11, [2, 3, 4, 4], M.lin, { t: .52, k: .5, open: M.suie, seed: sd }); for (let i = -2; i <= 2; i++) d.put(x + i, y + 2 - 11, M.grenat, .5, 0, 0, 11); };
  sac(797, 297, 1, 3); sac(811, 306, .8, 9);
  for (let z = 0; z < 60; z++) { const x = 852 - Math.round(z * .08); d.put(x, 262 - z, M.chene, .6, 0, 0, z); d.put(x + 1, 262 - z, M.chene, .36, .5, 0, z); } d.face(263, 846, 858, 0, 13, M.paille, (x, z) => Math.abs(x - 852) > 6 - z * .24 ? null : .4 + ((x * 3 + (z >> 2)) % 3) * .14 - (z === 10 ? .3 : 0));
  // panier à laine : l'ouvrage commencé, trop petit pour un adulte
  const p = P.panierLaine; d.under(p.x - 11, p.x + 11, p.y - 5, p.y + 6, .45, 4);
  d.lathe(p.x, p.y, 0, [9, 10, 10, 11, 11, 11, 12, 12, 12], M.paille, { t: .4, k: .55, open: M.suie, bands: [2, 5], stave: 6 });
  for (const [x, y, r, m] of [[-4, -1, 4, M.grenat], [4, -2, 4, M.indigo], [1, 2, 3, M.paille]] as const) for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i++) { const q = Math.hypot(i, j) / (r + .3); if (q > 1) continue; d.put(p.x + x + i, p.y + y + j - 10, m, .6 - q * .2 - j * .04 + ((i + j * 2 + 20) % 3 === 0 ? -.14 : 0), i / r * .6, .6, 11 + r - Math.abs(j) + y); }
  for (const s2 of [0, 1]) for (let k = 0; k < 11; k++) d.put(p.x + 2 + k, p.y - 14 - k + s2 * 3, M.lin, .8, 0, .4, 12 + k);
  d.stroke([[p.x + 9, p.y + 2], [p.x + 15, p.y + 6], [p.x + 24, p.y + 4], [p.x + 30, p.y + 8], [p.x + 39, p.y + 6]], hex('a43c42'), .85);
  for (let i = 0; i < 40; i++) { const x = R.int(560, 850), y = R.int(170, 312); if (d.zAt(x, y) === 0) d.tint(x, y, POUSSIERE, .25); }
}

/** Ce qui pend de la sablière : herbes sèches, ail, cuivres. */
function pendus(d: Deco, R: Rng) {
  const y = Y + 8, fil = (x: number, z0: number) => { for (let z = z0; z < 114; z++) d.put(x, y - z, M.lin, .28, 0, 0, z); };
  const bouquet = (x: number, z: number, m: Mat, n = 9) => { fil(x, z); for (let i = 0; i < n; i++) { const sx = (i - n / 2 + .5) * .62, l = R.int(9, 14); for (let k = 0; k < l; k++) { const X = Math.round(x + sx * k * .34 + (k > 6 ? R.pick([-1, 0, 0, 1]) : 0)); d.put(X, y - z + k, m, .34 + k / l * .5 + R.range(-.1, .1), sx * .2, 0, z - k); } } d.put(x - 1, y - z + 1, M.grenat, .6, 0, 0, z - 1); d.put(x, y - z + 1, M.grenat, .7, 0, 0, z - 1); d.put(x + 1, y - z + 1, M.grenat, .5, 0, 0, z - 1); };
  bouquet(357, 104, M.paille); bouquet(370, 108, M.herbe, 7); bouquet(438, 106, M.paille, 7); bouquet(618, 106, M.herbe, 8); bouquet(178, 107, M.paille, 7);
  for (const [x, n] of [[455, 6], [633, 5]] as const) { fil(x, 106); for (let i = 0; i < n; i++) d.lathe(x + (i & 1 ? 2 : -2), y, 98 - i * 5, [2, 3, 3, 2, 1], M.lin, { t: .66, k: .3, seed: i }); }
  // poêlons sur le flanc de la hotte
  for (const [x, z, r] of [[480, 84, 5], [549, 86, 5]] as const) { d.face(Y + 11, x, x + 1, z + r * 2, z + r * 2 + 10, M.fer, () => .5); assiette(d, x, Y + 11, z, r, M.cuivre, .6, M.cuivre); }
}

/** Près du petit manteau, un crochet d'homme, vide. Dessous, le plâtre est resté clair là où un manteau à capuche a pendu des années. */
function crochet(d: Deco) {
  const cx = P.crochet.x, haut = P.crochet.z - 1, H = 45;
  const plein = (x: number, z: number) => {
    const h = haut - z; if (h < 0 || h > H) return false; const u = x - cx - (h < 9 ? (9 - h) * .22 : 0); // la pointe de la capuche retombe
    const l = h < 10 ? 1.2 + Math.sin(h / 10 * 1.9) * 4.4 : h < 16 ? 4.4 + (h - 10) * .75 : 8.9 + (h - 16) * .055 + Math.sin(h * .22) * .5; return Math.abs(u) < l && h < H - 2.4 * noise(x * .34, 1, 7);
  };
  for (let z = 8; z <= haut; z++) for (let x = cx - 13; x <= cx + 13; x++) {
    const u = x - cx; if (plein(x, z)) d.tint(x, Y - z, hex('ecd6b4'), (Math.abs(u + 1.5) < 1 && haut - z > 14 || Math.abs(Math.abs(u) - 6) < .8 && haut - z > 18 ? .16 : .32) + .1 * (fbm(x * .2, z * .1, 6) - .5));
    else if (plein(x - 1, z) || plein(x + 1, z) || plein(x, z + 1)) d.shade(x, Y - z, .9);
  }
  d.sprite(cx - 2, Y + 2, P.crochet.z - 4, ['fff..', '.fg..', '.fg..', '.fg.f', '.fggf', '..fg.'], { f: [M.fer, .85, 0, .3], g: [M.fer, .42] });
}

// ───────────────────────── ASSEMBLAGE ─────────────────────────
export function peindre(o: { voletsFermes?: boolean; porteOuverte?: boolean } = {}): Deco {
  const d = new Deco(P.w, P.h);
  coupe(d); mur(d, rng(7)); sol(d, rng(12)); charpente(d, rng(3)); tapis(d);
  fenetreCondamnee(d); dessins(d, rng(5)); lit(d); theatre(d); feuilles(d); coffre(d, rng(9)); tailles(d);
  vaisselier(d); table(d, rng(6)); chaises(d); atre(d, rng(8)); niche(d); trappe(d); banc(d);
  porte(d, !!o.porteOuverte); fenetre(d, !!o.voletsFermes); est(d, rng(10)); pendus(d, rng(15)); crochet(d);
  return d;
}

/** Soleil direct : chaque pixel lance un rayon vers le soleil. R = par la fenêtre (meurt avec les volets), G = par la porte ouverte. */
export function masqueSoleil(d: Deco): Pixels {
  const out: Pixels = { w: d.w, h: d.h, data: new Uint8ClampedArray(d.w * d.h * 4) }, v = P.volets, p = P.porte;
  const passe = (x: number, y: number, z: number, s: typeof SOLEIL, ok: (x: number, z: number) => boolean) => { if (y <= Y) return 0; let n = 0; for (const [i, j] of [[-.35, -.35], [.35, -.35], [-.35, .35], [.35, .35]] as const) { const t = (y + j - Y) / -s.y; if (ok(x + i + s.x * t, z + s.z * t)) n++; } return n / 4; };
  for (let y = 0; y < d.h; y++) for (let x = 0; x < d.w; x++) {
    const i = (y * d.w + x) * 4, z = d.zAt(x, y), wy = d.wyAt(x, y); out.data[i + 3] = 255; if (x < P.x0 || x >= P.x1 || y >= P.y1) continue;
    out.data[i] = 255 * passe(x, wy, z, SOLEIL, (a, b) => a > v.x0 && a < v.x1 && b > v.z0 && b < v.z1 && !(a > v.x0 + 17 && a < v.x0 + 20) && !(b > 72 && b < 75));
    out.data[i + 1] = 255 * passe(x, wy, z, SOLEIL_PORTE, (a, b) => a > p.x0 && a < p.x1 - 2 && b >= 0 && b < p.z1);
  }
  return out;
}

/** Ne garde que ce qui change entre deux états du décor : une pièce posable comme sprite (ancre = au sol, plan du mur). */
export function piece(base: Surface, autre: Surface): { surface: Surface; x: number; y: number } {
  const { w, h } = base.albedo; let x0 = w, y0 = h, x1 = 0, y1 = 0; const diff = (k: number) => (['albedo', 'geo', 'mat'] as const).some(c => [0, 1, 2].some(b => base[c].data[k + b] !== autre[c].data[k + b]));
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (diff((y * w + x) * 4)) { x0 = Math.min(x0, x); x1 = Math.max(x1, x + 1); y0 = Math.min(y0, y); y1 = Math.max(y1, y + 1); }
  const pw = x1 - x0, ph = y1 - y0, mk = (): Pixels => ({ w: pw, h: ph, data: new Uint8ClampedArray(pw * ph * 4) }), s: Surface = { albedo: mk(), geo: mk(), mat: mk() };
  for (let y = 0; y < ph; y++) for (let x = 0; x < pw; x++) { const k = ((y + y0) * w + x + x0) * 4, q = (y * pw + x) * 4; if (diff(k)) for (const c of ['albedo', 'geo', 'mat'] as const) for (let b = 0; b < 4; b++) s[c].data[q + b] = autre[c].data[k + b]!; if (diff(k)) s.geo.data[q + 2] = Math.max(autre.geo.data[k + 2]!, base.geo.data[k + 2]! + 1); } // la pièce doit gagner le test de profondeur sur le décor qu'elle remplace
  return { surface: s, x: x0, y: y0 };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const d = peindre(); saveSurface(d.s, join(OUT, 'seuil')); savePng(masqueSoleil(d), join(OUT, 'seuil.sun.png'));
  for (const [nom, o] of [['volets_fermes', { voletsFermes: true }], ['porte_ouverte', { porteOuverte: true }]] as const) { const p = piece(d.s, peindre(o).s); saveSurface(p.surface, join(OUT, `seuil.${nom}`)); console.log(nom, 'coin écran', p.x, p.y, 'taille', p.surface.albedo.w, p.surface.albedo.h); }
}
