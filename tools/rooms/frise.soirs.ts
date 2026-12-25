/** Le départ (la pierre du puits se met en marches) et les deux soirs : le même tableau, peint deux fois au pixel près. */
import { PLAN } from '../../src/levels/frise.room';
import { rng } from '../paint/kit';
import type { Rng } from '../paint/kit';
import { CRAIE, Courses, E, T, fbm, melange, noise, smooth } from './frise.pinceaux';
import type { Bande, Tone } from './frise.pinceaux';
import { grain } from './seuil.brushes';

const Y = PLAN.haut, S = PLAN.soir, M = S.marches, X0 = PLAN.depart.x1 + PLAN.depart.dx;
/** Hauteur des pierres du puits : grosses en bas, serrées en haut. Les assises filent d'un tableau à l'autre sans se rompre. */
const K = new Courses(rng(77), 900, 200, z => 17 - 9.5 * smooth(20, 215, z));

/** Le mur qui porte tout le début : lilas au puits, rosé aux gradins, bleu au lavoir. */
export function macon(x: number, z: number, haut = Y): Tone {
  const k = K.at(x - X0, z, .56, .85), g = smooth(X0 - 6, 690, x + (fbm(x * .05, z * .05, 3) - .5) * 70), l = smooth(1220, 1274, x + (fbm(x * .06, z * .06, 5) - .5) * 40), y = haut - z;
  const sombre = smooth(112, 200, z), humide = 22 * (1 - smooth(X0, 700, x)) + 5 + 9 * fbm(x * .04, 1, 6) + 10 * smooth(1200, 1250, x);
  let t = k.t - sombre * .62 - smooth(14, 0, z) * .05; const m = l > .02 ? melange('gl', T.gradins, T.lavoir, x, y, l, { wet: z < humide ? .5 : .05 }) : melange('pg', T.puits, T.gradins, x, y, g, { wet: z < humide ? .5 : .08 });
  if (z < humide && !k.joint) t -= .05; return { m, t: Math.max(.02, t), nx: k.nx * .7, nz: k.nz * .7 };
}
const VERT = E.mousse.ramp;
export function mousse(d: Bande, x0: number, x1: number, haut: (x: number) => number, y: number = Y) {
  for (let x = x0; x < x1; x++) { const h = haut(x) + 6 * (noise(x * .21, 2, 5) - .5) + 9 * (fbm(x * .05, 3, 8) - .5); for (let z = 1; z < h; z++) if (d.zAt(x, y - z) === z) d.tint(x, y - z, VERT[z < h * .4 ? 0 : 1]!, z > h - 2 ? .22 : .34 + (fbm(x * .12, z * .12, 41) > .56 ? .18 : 0)); }
}

/** Le lierre : il descend du noir, s'accroche aux joints, s'ouvre en grappes. */
export function lierre(d: Bande, x: number, z: number, long: number, R: Rng, y: number = Y) {
  let X = x; for (let i = 0; i < long; i++) {
    const Z = z - i; if (Z < 3) break; if (R.chance(.34)) X += R.pick([-1, 1]); d.put(X, y - Z, E.mousse, .12, 0, 0, Z); const g = Math.sin(i / long * Math.PI) * 5 + 1.5;
    for (let n = 0; n < 2; n++) { const u = X + Math.round(R.range(-g, g)), v = Z + R.int(-1, 1), t = R.range(.3, .85); d.put(u, y - v, E.mousse, t, R.range(-.5, .5), .3, v); if (R.chance(.6)) d.put(u + 1, y - v, E.mousse, t - .2, .3, 0, v); if (R.chance(.35)) d.put(u, y - v + 1, E.mousse, t - .35, 0, -.2, v - 1); }
  }
}
const depart = (d: Bande) => {
  const R = rng(311); d.face(Y, X0, S.x[0], 0, 196, E.pierre, (x, z) => {
    const q = macon(x, z), a = 1 - smooth(600, 660, x); // le ressaut du puits, qui s'efface
    if (a > .1 && z >= 158 && z < 161 && noise(x * .1, 1, 2) < a + .3) return { ...q, t: z < 159 ? .06 : q.t + .16 * a }; return q;
  });
  // les corbeaux de pierre continuent un moment, puis il en manque
  for (const [x, casse] of [[556, 0], [583, 0], [610, 3], [664, 6]] as const) for (let i = 0; i < 9 - casse * .5; i++) for (let z = 148 + casse; z <= 158; z++) { if (casse && noise(i * .7, z * .5, x) < .3) continue; const m = macon(x + i, 130).m!; d.put(x + i, Y + 6 - z, m, z > 152 ? .5 - (i === 8 ? .1 : 0) + (i === 0 ? .1 : 0) : .24, i === 0 ? -.5 : i === 8 ? .5 : 0, 0, z); }
  mousse(d, X0, S.x[0] + 20, x => 26 * (1 - smooth(X0, 690, x)) + 4);
  // des pierres sortent du mur : on dirait qu'elles veulent devenir des marches
  for (const [x, z, w, s] of [[586, 9, 18, 3], [622, 17, 20, 4], [656, 8, 16, 4], [650, 34, 15, 3], [604, 42, 13, 2]] as const) {
    const m = macon(x, z).m!; for (let i = 0; i < w; i++) { for (let j = 0; j < s; j++) d.put(x + i, Y + s - z - j - 1, m, .82 + (noise(i * .3, j, x) - .5) * .2 - (i === 0 ? .14 : 0), 0, .9, z); for (let q = 0; q < 7; q++) d.put(x + i, Y + s - z + q, m, .5 - q * .035 + (noise(i * .3, q * .3, x) - .5) * .16 - (i === w - 1 ? .16 : 0) + (i === 0 ? .1 : 0), i === 0 ? -.6 : i === w - 1 ? .6 : 0, 0, z - q); for (let q = 0; q < 4; q++) d.shade(x + i + 1, Y + s - z + 7 + q, .55 + q * .12); }
  }
  lierre(d, 640, 188, 92, R); lierre(d, 648, 190, 56, R); lierre(d, 574, 150, 40, R); d.crack(566, Y - 118, 42, .3, R);
};

/** Notre porte, de dehors, et la fenêtre : `px` bord gauche de l'ouverture, `n` pied, `z0` hauteur du sol. `clouee` : le temps d'après. */
export function porte(d: Bande, px: number, n: number, z0: number, clouee: boolean) {
  const w = 46, h = 70, c = px + 23;
  // chambranle : les poutres qu'on connaît par l'autre bout
  d.face(n, px - 8, px + w + 8, z0, z0 + h + 10, E.poutre, (x, Z) => {
    const z = Z - z0, dans = x >= px && x < px + w; if (dans && z <= h) return null; const lin = z > h, bow = lin ? Math.round(Math.cos((x - c) / 34 * 1.3) * 2) : 0; if (z > h + 8 + bow) return null;
    if (lin) return { t: .58 + grain(x, z, 140) + (z >= h + 7 + bow ? .2 : 0) - (z === h + 1 ? .28 : 0), nz: z >= h + 7 + bow ? .5 : 0 }; const e = x < px ? x - px + 8 : px + w + 7 - x; return { t: .5 + grain(z, x, 142) + (e === 1 ? .18 : 0) - (e === 0 || e === 7 ? .24 : 0), nx: e === 0 ? (x < px ? -.6 : .6) : 0 };
  });
  d.face(n, px, px + w, z0, z0 + h, E.bois, (x, Z) => {
    const z = Z - z0, u = x - px, pl = Math.floor(u / 9.2), f = u - pl * 9.2, e = Math.min(u, w - 1 - u); let t = .5 + (pl % 2) * .05 - (pl === 1 ? .06 : 0) + grain(z, x, 200 + pl * 7) * 1.1, nx = 0;
    if (f < 1) t -= .34; else if (f < 2) { t += .13; nx = -.4; } else if (f > 8.2) { t -= .1; nx = .4; } if (e === 0 || z === h) t = .04; else if (z === h - 1) t -= .12;
    for (const b of [11, 55]) if (z > b && z <= b + 6 && u < 40 - (Math.abs(z - b - 3.5) > 2 ? 6 : 0)) return { m: E.fer, t: .48 + (z === b + 6 ? .18 : 0) - (z === b + 1 ? .14 : 0) + (u % 9 === 4 && Math.abs(z - b - 3.5) < 1 ? .4 : 0), nz: z === b + 6 ? .4 : 0 };
    if (z < 5) t -= .12; return { t, nx };
  });
  d.sprite(px + w - 14, n + 1, z0 + 34, ['.ff.', 'f..g', 'f..g', 'f..g', '.gg.'], { f: [E.fer, .85], g: [E.fer, .45] }); d.put(px + w - 10, n - z0 - 31, E.noir, 0, 0, 0, z0 + 31);
  d.flat(z0, px - 10, px + w + 10, n, n + 6, E.pierre, (x, y) => .62 + (fbm(x * .12, y * .2, 44) - .5) * .4 - (y === n + 5 ? .24 : 0) + smooth(24, 0, Math.abs(x - c)) * .12);
  if (!clouee) return;
  // des mains d'enfant, noires, de plus en plus basses
  const main = ['.k.k.', 'kkkkk', 'kkkkk', '.kkk.'], pose = (x: number, z: number, k: number, g: number, flip = false) => { main.forEach((r, j) => { for (let i = 0; i < 5; i++) if (r[flip ? 4 - i : i] === 'k') d.tint(px + x + i, n - z0 - z - 3 + j, [10, 7, 18], k); }); for (let i = 0; i < 5; i++) for (let q = 0; q < g * (.4 + noise(i * 2.1, z, 3)); q++) d.tint(px + x + i, n - z0 - z + 1 + q, [10, 7, 18], k * .8 * (1 - q / (g + 2))); };
  pose(14, 28, .92, 0); pose(23, 29, .92, 0, true); pose(31, 26, .88, 2); pose(12, 20, .9, 4); pose(26, 20, .9, 5, true); pose(18, 11, .92, 7); pose(29, 6, .9, 3, true);
}
/** Les volets : rabattus contre le mur, fermés, ou fermés et cloués. */
export function fenetre(d: Bande, fx: number, n: number, z0: number, clouee: boolean, fermee = clouee) {
  const w = 37, h = 46, planche = (x: number, z: number, xa: number, xb: number, seed: number): Tone => {
    const u = x - xa, l = xb - xa, f = u % 7, bar = Math.abs(z - z0 - 9) < 3 || Math.abs(z - z0 - h + 8) < 3, e = Math.min(u, l - 1 - u, z - z0 - 1, z0 + h - z), q = Math.abs(x - (xa + xb - 1) / 2) + Math.abs(z - z0 - 25) * .8; if (q < 2.4) return { m: E.noir, t: .1 };
    return { t: (bar ? .62 + grain(x, z, seed) : .48 + grain(z, x, seed + (u / 7 | 0))) - (!bar && f === 0 ? .26 : 0) - (e === 0 ? .22 : 0) + (bar && (z === z0 + 11 || z === z0 + h - 6) ? .16 : 0) - (q < 3.6 ? .18 : 0) };
  };
  d.face(n, fx - 5, fx + w + 5, z0 - 4, z0 + h + 6, E.poutre, (x, z) => { if (x >= fx && x < fx + w && z > z0 && z <= z0 + h) return null; const e = Math.min(x - fx + 5, fx + w + 4 - x, z0 + h + 6 - z); return { t: .52 + (z > z0 + h || z <= z0 ? grain(x, z, 50) : grain(z, x, 50)) + (e === 0 ? .1 : 0) }; });
  d.box(fx - 7, fx + w + 7, n, n + 4, z0 - 4, z0, { ...E.bois, screen: 1 }, { t: .56, topT: .72 });
  if (fermee) {
    const mid = fx + 18; d.face(n + 1, fx, fx + w, z0, z0 + h, E.bois, (x, z) => { const l = x < mid; const q = planche(x, z, l ? fx : mid, l ? mid : fx + w, l ? 55 : 64); return x === mid ? { t: .06 } : q; }); if (!clouee) return;
    for (const [c, s] of [[14, .16], [34, -.1]] as const) d.face(n + 2, fx - 8, fx + w + 8, z0, z0 + h + 8, E.bois, (x, z) => { const v = z - z0 - c - (x - fx - 18) * s, b = Math.abs(x - fx - 18); return Math.abs(v) > 3.4 || b > 24 - noise(z, c, 3) * 3 ? null : { t: b > 20 && Math.abs(v) < 1 ? .05 : .66 + grain(x, v, c) + (v > 2.4 ? .16 : v < -2.4 ? -.28 : 0) }; }); return;
  }
  d.face(n, fx, fx + w, z0, z0 + h, E.suie, (x, z) => ({ t: x === fx + 18 || x === fx + 19 || Math.abs(z - z0 - 28) < 1 ? .62 : .1 + (z < z0 + 6 ? .08 : 0) })); // une croisée, et le noir derrière
  for (const xa of [fx - 24, fx + w + 5]) d.face(n + 1, xa, xa + 19, z0, z0 + h, E.bois, (x, z) => planche(x, z, xa, xa + 19, xa)); // les battants contre le mur, un losange dans chacun
}

/** Façade crépie : pierre au pied, enduit usé qui laisse voir la brique. */
export function crepi(x: number, z: number, sd: number): Tone {
  const nu = fbm(x * .045, z * .055, sd + 3) > .7; if (nu) { const r = Math.floor(z / 5), j = z % 5 === 0 || (x + (r & 1) * 5) % 10 === 0; return { m: E.tuile.screen ? E.tuile : { ...E.tuile, screen: 1 }, t: j ? .2 : .52 + noise(r, Math.floor(x / 10), 3) * .22 }; }
  return { m: E.platre, t: .6 + (fbm(x * .022, z * .03, sd) - .5) * .46 + (fbm(x * .3 + z * .12, z * .45, sd + 1, 2) - .5) * .12 - (fbm(x * .045, (z + 1) * .055, sd + 3) > .7 ? .22 : 0), nx: (fbm((x - 1) * .1, z * .1, 4) - fbm((x + 1) * .1, z * .1, 4)) * 1.4 };
}
const marche = (u: number) => u < M.x ? 0 : Math.min(M.n, Math.floor((u - M.x) / M.giron) + 1) * M.h;

/** Un soir : à gauche le pilier et la grille ouverte, l'escalier dans l'épaisseur du mur, la maison tout en haut. */
function soir(d: Bande, x0: number) {
  const L = S.pas, R = rng(912), N = Y - S.recul, z0 = S.palier; // les mêmes tirages les deux fois
  // les cotes de peinture se lisent toutes au premier soir, pour que le second soit le même au pixel
  const X = (x: number) => x - x0 + S.x[0];
  d.face(Y, x0, x0 + L, 0, 196, E.pierre, (x, z) => { const u = x - x0, h = marche(u); if (u >= M.x && z > h) return null; const q = macon(X(x), z), s = (u - M.x) % M.giron, nez = u >= M.x && z >= h - 3; if (nez) return { ...q, t: z === h ? .9 : z === h - 1 ? .72 : .3, nz: z === h ? .7 : 0 }; if (u >= M.x && z >= h - 6) return { ...q, t: q.t! - .1 }; return u < M.x || z < 12 || s >= 0 ? { ...q, t: q.t + (z === 13 ? .2 : z < 13 ? -.03 : 0), nz: z === 13 ? .6 : q.nz } : q; });
  for (let u = M.x; u < L; u++) { const h = marche(u), s = (u - M.x) % M.giron, pal = u >= M.x + M.giron * M.n; for (let y = N; y < Y; y++) d.put(x0 + u, y - h, E.pierre, .74 + (fbm((S.x[0] + u) * .16, y * .3, 8) - .5) * .28 - (!pal && s === 0 ? .3 : 0) + (!pal && s > M.giron - 3 ? .1 : 0) + smooth(6, 0, Math.abs(y - N - 7)) * .1 - (y < N + 3 ? .16 : 0) - (pal && s === 0 && u % 33 < 11 ? .24 : 0), 0, .95, h); }
  // la maison, au fond de l'embrasure
  d.face(N, x0 + M.x, x0 + L, 8, 196, E.platre, (x, z) => {
    const u = x - x0, h = marche(u); if (z <= h) return null; if (u > 262) return { ...macon(X(x), z), t: macon(X(x), z).t - .16 }; const r = Math.floor(z / 9), b = 261 - u, q = 7 + (r & 1) * 4;
    if (b < q) { const j = z % 9 === 0 || b === q - 1; return { m: E.pierre, t: (j ? .22 : .58 + (fbm(X(x) * .2, z * .2, 9) - .5) * .3) - smooth(120, 196, z) * .3 + (z % 9 === 8 ? .1 : 0), nx: b === 0 ? .7 : 0 }; }
    if (z < h + 12) { const j = (X(x) + (Math.floor(z / 7) & 1) * 9) % 21 === 0 || z % 7 === 0; return { m: E.pierre, t: (j ? .24 : .5) + (fbm(X(x) * .2, z * .2, 6) - .5) * .3 }; }
    const c = crepi(X(x), z, 31); return { ...c, t: c.t - smooth(118, 178, z) * .16 - smooth(8, 0, u - M.x) * .3 };
  });
  for (let q = 0; q < 3; q++) for (let z = marche(M.x + q) + 1; z < 196; z++) d.shade(x0 + M.x + q, N - z, .4 + q * .18); // l'embrasure
  d.crack(x0 + 146, N - 176, 40, .25, rng(5));
  fenetre(d, x0 + S.porte - 103, N, z0 + 46, false); porte(d, x0 + S.porte, N, z0, false);
  // l'avant-toit : la nuit commence dessous
  d.box(x0 + M.x, x0 + L - 4, N, N + 5, 176, 180, E.poutre, { t: .4, seed: 9 }); for (let i = 0; i < 14; i++) d.box(x0 + M.x + 6 + i * 15, x0 + M.x + 11 + i * 15, N, N + 5, 169, 176, E.poutre, { t: .4, seed: i });
  for (let u = M.x; u < L - 4; u++) for (let j = 0; j < 22; j++) { const q = (u + Math.floor(j / 6) * 3) % 7, r = j % 6; d.put(x0 + u, N + 6 - 180 - j, E.tuile, .46 - j * .014 + (noise(Math.floor(u / 7), Math.floor(j / 6), 9) - .5) * .26 - (r === 5 ? .2 : 0) + (r === 0 ? .12 : 0) - (q === 0 ? .18 : q === 3 ? .08 : 0), (q - 3) * .14, .7, 180 + j); }
  // le pilier de la grille et sa pomme de pierre ; le battant est ouvert, contre le mur
  const pil = 5; d.face(Y + 3, x0 + pil, x0 + pil + 13, 0, 74, E.pierre, (x, z) => { const u = x - x0 - pil, r = z % 12; return { t: (r === 0 ? .2 : .6) + (fbm(x - x0 + z, z * .2, 4) - .5) * .12 - (u > 9 ? .16 : 0) + (u === 0 ? .12 : 0) + (r === 11 ? .1 : 0) - (z < 6 ? .1 : 0), nx: u === 0 ? -.6 : u > 10 ? .6 : 0 }; });
  d.box(x0 + pil - 2, x0 + pil + 15, Y - 1, Y + 5, 74, 78, E.pierre, { t: .62 }); d.lathe(x0 + pil + 6, Y + 2, 78, [3, 2.4, 4, 5, 5.4, 5.4, 5, 4, 2.6, 1.4], E.pierre, { t: .6 });
  for (let u = 20; u < 48; u++) { const b = (u - 20) % 5 === 0, cadre = u === 20 || u === 47, top = 58 + Math.round(Math.sin((u - 20) / 27 * Math.PI) * 9); for (let z = 3; z <= top + 5; z++) { const rail = Math.abs(z - 10) < 1 || Math.abs(z - 44) < 1 || (z > top - 2 && z <= top); if (!(cadre && z <= top) && !(b && z <= top + 5) && !(rail && z <= top)) continue; d.put(x0 + u, Y + 1 - z, E.fer, (z > top + 3 ? .8 : rail ? .56 : .42) + (cadre ? .1 : 0), 0, rail ? .5 : 0, z); if (b && z <= top) d.shade(x0 + u + 1, Y + 1 - z, .8); } }
  for (const z of [16, 50]) d.box(x0 + 17, x0 + 22, Y, Y + 3, z, z + 3, E.fer, { t: .5 });
  // la craie d'un enfant sur le flanc de l'escalier : elle, lui, le chien, et un cerf-volant plus grand que tout le monde
  const c = (l: readonly (readonly [number, number])[], k = .75) => d.stroke(l.map(([a, z]) => [x0 + a, Y - z] as const), CRAIE, k, { gap: .16, seed: 6 });
  c([[176, 16], [180, 30], [184, 16], [176, 16]]); c([[180, 30], [180, 34]]); c([[178, 35], [182, 35], [182, 39], [178, 39], [178, 35]]); c([[175, 27], [180, 25], [186, 24]]);
  c([[190, 16], [191, 23], [193, 16]]); c([[191, 23], [191, 25]]); c([[189, 26], [193, 26], [193, 29], [189, 29], [189, 26]]); c([[187, 23], [191, 22], [197, 28]]); c([[197, 28], [204, 34], [208, 44]], .5);
  c([[208, 44], [218, 50], [222, 66], [210, 58], [208, 44]]); c([[208, 44], [222, 66]], .6); c([[218, 50], [210, 58]], .6); c([[208, 44], [205, 40], [209, 37], [206, 34]], .6); c([[199, 16], [200, 20], [208, 20], [209, 16]]); c([[208, 20], [211, 24], [213, 22]]); c([[200, 20], [197, 23]]);
  // sur le palier : un pot, des fleurs, et au mur un crochet d'homme, à sa hauteur
  d.lathe(x0 + 248, N + 7, z0, [4, 4.6, 5.2, 5.6, 6, 6.4], E.terre, { t: .54 }); for (let i = 0; i < 16; i++) { const u = x0 + 248 + R.int(-6, 6), z = z0 + 6 + R.int(1, 10); d.put(u, N + 7 - z, E.mousse, R.range(.3, .8), 0, .3, z); if (i % 3 === 0) d.put(u, N + 6 - z, E.grenat, .8, 0, .4, z + 1); }
  d.sprite(x0 + 243, N + 1, z0 + 54, ['ff.', '.f.', '.ff', '..f', '.ff'], { f: [E.fer, .7] });
  lierre(d, x0 + 2, 188, 78, rng(66)); lierre(d, x0 + 44, 192, 84, rng(67)); lierre(d, x0 + 262, 158, 60, rng(68)); mousse(d, x0, x0 + L, u => 5 + 5 * noise((u - x0) * .06, 3, 2));
}
export function soirs(d: Bande) { depart(d); for (const x of S.x) soir(d, x); }
