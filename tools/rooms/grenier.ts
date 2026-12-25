/**
 * DÉCOR DU GRENIER. Lancer : npx tsx tools/rooms/grenier.ts
 * Les cotes viennent de src/levels/grenier.room.ts. Tout ce qui est percé reste transparent : on y voit le lavoir (`grenier.fond.png`).
 */
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import type { Pixels } from '../../src/core/types';
import { MODELS } from '../../src/art/models';
import { voxelFrame } from '../../src/art/voxsprite';
import { PAGE, page } from '../../src/levels/grenier.dessins';
import { dormeur, EGARES, GRENIER, LIGNE, MOIGNONS, place, PLAN as P } from '../../src/levels/grenier.room';
import { savePng, saveSurface } from '../paint/kit';
import { affaires, affairesPorteur, aplatir, type Quartier } from './grenier.affaires';
import { M, Pinceau, calquer, clamp01, fbm, grain, noise, rng, smooth } from './grenier.pinceaux';

const OUT = join(dirname(fileURLToPath(import.meta.url)), '../../public/art/rooms'), R = rng(511), A = P.a, X0 = P.ouest, X1 = P.mezza.x0;
const d = new Pinceau(P.w, P.h);

/** Le pas des gens a creusé et lustré l'allée ; sous les cloisons, la poussière n'a jamais bougé. */
const use = (y0: number, y1: number) => (x: number, y: number) => .1 * smooth(0, 14, Math.min(y - y0, y1 - y)) * (.6 + .4 * noise(x * .03, y * .08, 4)) - .05;
/** bord cassé d'un plancher : jusqu'où vont les lames */
const casse = (v: number, s: number, amp = 9) => (noise(v * .11, 1, s) - .5) * amp + (noise(Math.floor(v / 9) * 3.1, 2, s) - .5) * amp * 1.3;

function cloison(y: number, n: number) {
  const seed = 60 + n * 7, H = P.cloison, k = P.poteaux;
  d.face(y, X0, X1, 0, H, M.chaux, (x, z) => {
    const c = Math.floor((x - P.poteau0) / k), u = x - P.poteau0 - c * k, sorte = noise(c * 5.3, n * 3.7, 2);
    // la toile clouée, le blanc de chaux, ou les lattes nues sous l'enduit tombé
    let t = .62 + (fbm(x * .035, z * .05, seed, 4) - .5) * .34 - smooth(18, 0, z) * .16 - smooth(H - 12, H, z) * .1, m = M.chaux as typeof M.chaux | typeof M.toile | typeof M.lame, nx = 0, nz = 0;
    if (sorte > .62) { m = M.toile; const pli = Math.sin(u * .21 + Math.sin(z * .06 + c) * 1.2 + c); t += pli * .07; nx = Math.cos(u * .21 + Math.sin(z * .06 + c) * 1.2 + c) * .22; }
    else { const trou = fbm(x * .06, z * .08, seed + 5, 3); if (trou > .69) { const l = z % 5; m = M.lame; t = .5 - (l === 0 ? .34 : 0) + grain(x, z, seed) * .5; nz = l === 1 ? .5 : 0; } else if (trou > .665) { t -= .2; nz = -.3; } else if (noise(x * .5, z * .16, seed + 1) > .9) t -= .07; }
    if (u < 7) { m = M.lame; const e = u === 0 ? -1 : u >= 6 ? 1 : 0; t = .54 + grain(z, x, seed + c) * .7 - Math.max(0, e) * .22 + (e < 0 ? .16 : 0); nx = e * .6; }
    else if (u === 7) t -= .26;
    if (z > H - 5) { m = M.lame; t = .6 + grain(x, z, seed + 3) * .6 + (z === H ? .2 : 0) - (z === H - 4 ? .2 : 0); nz = z === H ? .6 : 0; } else if (z === H - 5) t -= .24;
    if (z <= 6) { m = M.lame; t = .44 + grain(x, z, seed + 4) * .6 + (z === 6 ? .2 : 0); nz = z === 6 ? .6 : 0; }
    return { m: m === M.lame ? { ...M.lame, screen: 1 } : m, t, nx, nz };
  });
  d.flat(H, X0, X1, y - 4, y, M.lame, (x, Y) => .66 + grain(x, Y, seed) * .5 + (Y === y - 1 ? .12 : 0));
}
/** Un poteau qui monte dans la nuit, ses deux bras, et la grande poutre qu'ils portent. */
function ferme(y: number, xs: readonly number[], haut: number, poutre: boolean) {
  for (const x of xs) {
    const nuit = (z: number) => smooth(haut - 60, haut, z) * .34;
    d.face(y + 1, x - 1, x + 9, 0, haut, M.poutre, (X, z) => ({ t: .52 + grain(z, X, x) * .8 + (X === x - 1 ? .2 : 0) - (X >= x + 7 ? .2 : 0) - nuit(z), nx: X === x - 1 ? -.6 : X >= x + 7 ? .6 : 0 }));
    if (!poutre) continue; for (const s of [-1, 1]) for (let i = 0; i < 40; i++) for (let e = 0; e < 7; e++) { const X = x + 4 + s * (4 + i), z = haut - 44 + i + e; d.put(X, y + 1 - z, M.poutre, .46 + grain(i, e, x + s) * .6 + (e === 6 ? .16 : 0) - (e === 0 ? .2 : 0) - .12, s * .2, e === 6 ? .5 : 0, z); }
  }
  if (poutre) { d.face(y + 2, X0, X1, haut - 2, haut + 12, M.poutre, (x, z) => ({ t: .44 + grain(x, z, y) * .7 + (z >= haut + 11 ? .2 : 0) - (z <= haut ? .22 : 0) - .1, nz: z >= haut + 11 ? .6 : 0 })); }
}
/** Une travée : plancher, banquette, affaires. La première, celle qu'on joue, est percée. */
function travee(y: number, n: number) {
  const fin = n ? y + 90 : A + 45; if (n) d.planks(X0, X1, y, fin, M.lame, R, use(y + 44, y + 92));
  const zf = n ? 5 : P.banc.h, x0 = n ? X0 + 14 : P.banc.x0, x1 = n ? X1 - 12 : P.banc.x1;
  d.box(x0, x1, y + 27, y + 45, 0, zf, M.lame, { t: .4, seed: 3 + n, topT: .56, edge: .2 });
  for (let i = 0; i < P.rang.n + (n ? 1 : 0); i++) affaires(d, dormeur(i) + R.int(-1, 1), y + 34, zf, R, ((i * 7 + n * 5 + (i >> 2)) % 4) as Quartier, { enfant: R.chance(.16) });
  aplatir(d, x0, x1, y + 2, y + 45, zf + 3);
}

// ── la nuit du toit et le pignon, son oeil rond ──
d.face(P.pignon.y, 0, P.w, 0, P.pignon.h, M.poutre, (x, z) => { const l = (x + 400) % 13, o = Math.hypot(x - 364, z - 66), pente = 118 - Math.abs(x - 364) * .3; return { t: .4 + grain(z, x, 9) * .7 - (l === 0 ? .3 : l === 1 ? -.08 : 0) - smooth(26, 90, o) * .2 - (z > pente ? .34 : 0), nx: l === 0 ? .5 : 0 }; });
for (let z = 40; z < 94; z++) for (let x = 338; x < 392; x++) { const r = Math.hypot(x - 364.5, z - 66.5); if (r < 25) { const b = r > 21 ? .5 + (z > 66 ? .1 : -.1) : Math.abs(x - 364) < 2 || Math.abs(z - 66) < 2 ? .22 : -1; d.put(x, P.pignon.y + 1 - z, b < 0 ? { ramp: M.laineBleue.ramp, emit: .8 } : M.poutre, b < 0 ? .8 + (z - 66) * .006 : b, 0, 0, z); } }
d.planks(X0, X1, P.pignon.y, P.travees[4]!, M.lame, R, () => -.12); d.face(P.mezza.y0 - 4, X1, P.w, 230, 360, M.poutre, (x, z) => .3 + grain(z, x, 4) * .6 - (x % 13 === 0 ? .2 : 0));

// ── les travées, du fond vers nous ──
for (let n = P.travees.length - 1; n >= 0; n--) { const y = P.travees[n]!; cloison(y, n); travee(y, n); }
ferme(P.travees[3]!, [122, 386, 650], 150, true); ferme(P.travees[1]!, [34, 298, 562], 210, true); ferme(A, [122, 474], 298, false);

// ── la bande levée : un passage dont on a pris les planches. Il reste les solives, usées en leur milieu, et l'eau du lavoir en dessous ──
d.planks(X0, P.bande.x0 + 6, A, A + 45, M.lame, R, (x, y) => .02 + .2 * Math.max(smooth(15, 4, Math.abs(y - A - 15)) * smooth(18, 40, x), smooth(13, 3, Math.abs(x - 28))));
/** les deux trous plus grands que les autres : là, même la solive a cédé */
const cede = (x: number) => EGARES.some(n => Math.abs(x - dormeur(n) - 2) < 18);
for (let y = P.bande.y0; y < P.bande.y1; y++) for (let x = P.bande.x0 - 8; x < P.bande.x1 + 8; x++) {
  const bord = Math.min(x - P.bande.x0 - casse(y, 3) * .6, P.bande.x1 + casse(y, 8) * .6 - x); const i = (y * d.w + x) * 4; if (bord < 0 || d.s.geo.data[i + 2]! > 0) continue; // la banquette et les affaires sont devant
  const u = ((x - 34) % 22 + 22) % 22, v = y - P.bande.y0, bout = Math.min(v, P.bande.y1 - 1 - v), chicot = 3 + noise(x * 1.3, y > A + 14 ? 1 : 0, 9) * 5;
  // une planche arrachée laisse un éclat contre la cloison, un autre contre la banquette
  if (bord < 1.6 || (bout < chicot && noise(Math.floor(x / 7) * 2.7, y > A + 14 ? 4 : 8, 5) > .42)) d.put(x, y, M.lame, bord < 1.6 ? .92 : .36 + grain(x, y, 6) * .5 + (bout > chicot - 1.4 ? .3 : 0), 0, .9, 0);
  else if (u < 4 && !(cede(x) && bout > 4 + noise(u, x >> 4, 3) * 3)) d.put(x, y, M.poutre, .5 + grain(v, u, x >> 4) * .6 + (u === 0 ? .2 : u === 3 ? -.2 : 0) + .24 * smooth(9, 2, Math.abs(v - 14)), u === 0 ? -.4 : u === 3 ? .4 : 0, .9, 0);
  else { d.s.albedo.data[i + 3] = 0; d.s.geo.data[i + 2] = 0; }
}

// ── l'allée, puis ce qui s'est effondré ──
d.planks(X0, P.est, A + 45, P.h, M.lame, R, use(A + 74, P.h)); d.planks(P.bande.x1, P.est, A, A + 45, M.lame, R, () => 0);
for (let y = P.trou.y0; y < P.h; y++) for (let x = P.trou.x0 - 16; x < P.trou.x1 + 16; x++) {
  const g = x - P.trou.x0 - casse(y, 21), dr = P.trou.x1 - x + casse(y, 24) * .6; if (g < 0 || dr < 0) continue; const i = (y * d.w + x) * 4;
  // la tranche du bois cassé, puis plus rien
  if (g < 1.6 || dr < 1.6) { d.put(x, y, M.lame, .9, 0, .8, 0); continue; } const v = y - P.trou.y0 - 9; if (v < 0) { d.put(x, y, M.poutre, .4 - (v + 9) * .035 + grain(x, y, 5) * .4 + (x % 44 < 3 ? -.12 : 0), 0, 0, 0); continue; }
  // sous le plancher, le mur du dessous descend dans le noir : un à-pic, pas une mare
  const lit = Math.floor(v / 7), joint = v % 7 === 0 || (x + lit * 9) % 19 === 0, fondu = v - 40 + (fbm(x * .07, y * .12, 12, 3) - .5) * 14; if (fondu > 0) { d.s.albedo.data[i + 3] = 0; d.s.geo.data[i + 2] = 0; }
  else d.put(x, y, M.nuit, .62 * smooth(34, -4, v) - (joint ? .16 : 0) + (noise(x * .16, y * .3, 8) - .5) * .16, 0, 0, 0);
}
// les solives cassées court : il reste juste de quoi porter une lampe
for (const n of MOIGNONS) { const x = place(n).x, l = LIGNE + 6 + Math.round(noise(n, 3, 3) * 5);
  for (let y = P.trou.y0; y < l + 6; y++) for (let e = -4; e < 5; e++) { const bout = l + (noise(e * 1.7, n, 6) - .5) * 5; if (y < bout) d.put(x + e, y, M.lame, .5 + grain(y, e, n) * .8 + (e === -4 ? .16 : e === 4 ? -.2 : 0) - .2 * smooth(P.trou.y0 + 4, l, y), e === -4 ? -.4 : e === 4 ? .4 : 0, .92, 0); else if (y < bout + 3) d.put(x + e, y, M.poutre, .2, 0, 0, 0); } }

// ── la mezzanine ──
const Z = P.mezza.z, my = P.mezza.y0, pt = P.mezza.porte;
d.face(A, X1, P.w, 0, Z, M.chaux, (x, z) => {
  const u = (x - X1) % 76, haut = z > Z - 7; if (haut) return { m: M.lame, t: .58 + grain(x, z, 3) * .6 + (z === Z ? .24 : 0) - (z === Z - 6 ? .2 : 0), nz: z === Z ? .6 : 0 };
  if (u < 7) return { m: { ...M.lame, screen: 1 }, t: .5 + grain(z, x, 8) * .7 + (u === 0 ? .16 : u === 6 ? -.2 : 0), nx: u === 0 ? -.5 : u === 6 ? .5 : 0 };
  // l'escalier qu'on a ôté : la crémaillère se lit encore, plus pâle, sur le blanc
  const e = x - P.mezza.marche, h = Math.floor(e / 8) * 9 + 9, contre = e % 8 === 0 && z > h - 9 && z <= h, nez = z === h || z === h - 1, trou = e >= 0 && e % 8 > 2 && e % 8 < 7 && z < h - 2 && z > h - 6, sous = e >= 0 && z < h;
  if (e >= 0 && z < Z - 7 && trou) return { m: M.nuit, t: .5, nz: -.4 };
  return { t: .64 + (fbm(x * .035, z * .05, 90, 4) - .5) * .3 - smooth(16, 0, z) * .16 - (z > Z - 10 ? .24 : 0) - (e >= 0 && (nez || contre) ? .3 : sous ? .17 : 0) - (u === 7 ? .24 : 0) };
});
d.flat(Z, X1, P.w, my, A, M.lame, (x, y) => { const l = (y - my) % 10, b = (x * 3 + Math.floor((y - my) / 10) * 97) % 260 < 3; return { t: .5 + grain(x, l, Math.floor((y - my) / 10)) * .7 - (l === 0 || b ? .34 : l === 1 ? -.1 : 0) + (y >= A - 2 ? .22 : 0) }; });
d.appareil(X1, P.w, my, Z, 250, M.enduit, R, { bw: 40, bh: 16, base: .4, noir: 200, inside: (x, z) => Math.abs(x - pt.x) > pt.demi || z > Z + pt.h });
d.face(my - 14, pt.x - pt.demi, pt.x + pt.demi, Z - 14, Z + pt.h, M.nuit, (_x, z) => .5 - (z - Z) * .004); d.flat(Z, pt.x - pt.demi, pt.x + pt.demi, my - 14, my, M.lame, (x, y) => .34 + grain(x, y, 2) * .5 - (my - y) * .02);
for (const s of [-1, 1]) d.face(my + 1, pt.x + s * pt.demi - (s < 0 ? 5 : 0), pt.x + s * pt.demi + (s > 0 ? 5 : 0), Z, Z + pt.h + 6, M.poutre, (x, z) => .54 + grain(z, x, 5) * .7);
d.face(my + 1, pt.x - pt.demi - 5, pt.x + pt.demi + 5, Z + pt.h, Z + pt.h + 7, M.poutre, (x, z) => .56 + grain(x, z, 6) * .7 + (z > Z + pt.h + 5 ? .2 : 0));
affairesPorteur(d, P.porteur.x, P.porteur.y); aplatir(d, P.porteur.x - 26, P.porteur.x + 26, A + 2, P.porteur.y + 12, 8);

// ── le registre ouvert sur son lutrin : deux pieds, un plateau, une double page plus large qu'un homme ──
{ const { x, y, page: z0 } = P.lutrin, x0 = x - PAGE.w / 2; d.under(x - 16, x + 16, y - 6, y, .5, 6);
  d.box(x - 15, x + 15, y - 5, y + 1, 0, 4, M.bois, { t: .42, seed: 5 }); d.box(x - 3, x + 4, y - 3, y, 4, z0 - 3, M.bois, { t: .46, seed: 8, vert: true }); for (const s of [-1, 1]) for (let i = 0; i < 12; i++) for (let e = 0; e < 3; e++) d.put(x + s * (4 + i), y - (z0 - 14 + i) - e, M.bois, .42 + e * .12, s * .3, .2, z0 - 14 + i + e);
  d.face(y, x0 - 3, x0 + PAGE.w + 3, z0 - 4, z0 + PAGE.h + 2, M.cuir, (X, z) => { const b = X < x0 - 2 || X > x0 + PAGE.w + 1 || z === z0 + PAGE.h + 2 || z < z0 - 2; return { t: .42 + (b ? .14 : 0) + grain(X, z, 3) * .3, nz: z >= z0 + PAGE.h + 1 ? .6 : 0, nx: X < x0 - 1 ? -.5 : X > x0 + PAGE.w ? .5 : 0 }; });
  d.face(y + 1, x0, x0 + PAGE.w, z0, z0 + PAGE.h, M.papier, (X, z) => { const i = X - x0, j = z0 + PAGE.h - z, q = page(i, j), u = i < 16 ? (15 - i) / 15 : (i - 16) / 30, bosse = Math.sin(Math.min(1, u * 1.2) * Math.PI) * .12, gratte = q === 'g' || q === 'h';
    return { t: .66 + bosse + (fbm(i * .12, j * .12, 7, 3) - .5) * .16 - (q === 'l' ? .42 : q === 't' ? .56 : q === 'c' ? .36 : q === 'b' ? .16 : gratte ? .1 + (noise(i * .9 + j * .5, j * .2, 9) > .56 ? .34 : -.04) : 0), nx: (i < 16 ? .28 : -.22) * (1 - u), nz: .12 }; }); }

// ── les murs des côtés, vus par la tranche ──
d.face(P.h, 0, X0, 0, P.h, M.poutre, (x, z) => ({ t: .3 + grain(z, x, 2) * .5 - (x === X0 - 1 ? .16 : 0) })); d.face(P.h, P.est, P.w, 0, P.h, M.poutre, (x, z) => ({ t: .3 + grain(z, x, 2) * .5 }));

// ── une lampe posée mille ans au même endroit laisse un rond : clair dessous, gras autour ──
for (const n of [0, 1, 2, 3, 4, 5, 6, 7, 8, 14, P.rang.n]) { const q = place(n); for (let y = -5; y <= 5; y++) for (let x = -8; x <= 8; x++) { const r = Math.hypot(x / 7.4, y / 4.4) + (noise(x * .6 + n * 9, y * .8, 4) - .5) * .16; if (r < 1.06) d.shade(q.x + x, q.y + y, r > .72 ? .58 : 1.18); } }

// ── les lampes qu'on ne prendra jamais, sur leurs moignons ──
const lampe = voxelFrame(MODELS.veilleuse, 0, 0); for (const n of [10, 11, 12]) calquer(d, lampe, place(n).x, LIGNE, 0);
for (let n = 0; n < P.rang.n; n++) d.under(dormeur(n) - 12, dormeur(n) + 12, P.tas + 6, P.tas + 9, .7, 3);

/** Le jour gris qui tombe par les ardoises manquantes : des taches molles, coupées par les chevrons. */
function jour(): Pixels {
  const p: Pixels = { w: d.w, h: d.h, data: new Uint8ClampedArray(d.w * d.h * 4) }, s = GRENIER.ambience.sunDir, kx = s.x / s.z, ky = s.y / s.z;
  const T = [[30, A + 40, 46, 84, .95], [104, A + 13, 84, 22, .8], [704, A + 22, 44, 40, .9], [86, A + 104, 52, 26, .5], [236, A + 92, 74, 30, .62], [394, A + 104, 48, 34, .8], [752, A + 96, 80, 36, .95], [830, A + 40, 40, 30, .5], [300, A - 34, 90, 26, .42], [566, A - 30, 60, 30, .5], [150, A - 120, 80, 30, .5], [470, A - 126, 70, 26, .6], [640, A - 210, 60, 30, .5], [260, A - 214, 90, 26, .5], [420, A - 300, 80, 30, .6], [780, A - 30, 70, 40, .8]] as const;
  for (let y = 0; y < d.h; y++) for (let x = 0; x < d.w; x++) {
    const i = (y * d.w + x) * 4, z = d.zAt(x, y), wy = d.wyAt(x, y), fx = x - kx * z, fy = wy - ky * z; let v = 0; p.data[i + 3] = 255;
    for (const [tx, ty, w, h, f] of T) { const X = fx - tx - (fy - ty) * .4, a = Math.min(w / 2 - Math.abs(X), (h / 2 - Math.abs(fy - ty)) * 1.4) + (fbm(fx * .16, fy * .16, 3) - .5) * 5, b = Math.abs(((X + 200) % 26) - 13) < 2 ? .35 : 1; if (a > -5) v = Math.max(v, f * smooth(-5, 7, a) * b); }
    p.data[i] = clamp01(v) * 255;
  }
  return p;
}
/**
 * Très loin dessous, vu d'aplomb. Derrière les dormeurs on est au-dessus du bassin : l'eau remue et prend le peu de jour. Devant, plus rien n'éclaire :
 * le mur du dessous descend, et l'on ne devine qu'un peu d'eau tout au fond. L'image ne bouge pas de haut en bas, chaque bande a donc la sienne.
 */
function fond(): Pixels {
  const w = 760, h = 270, p: Pixels = { w, h, data: new Uint8ClampedArray(w * h * 4) };
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = (y * w + x) * 4, onde = noise(x * .06 + Math.sin(y * .5) * .3, y * .5, 6), pli = noise(x * .1, y * .9, 11), haut = y < 190; let k: number;
    if (haut) k = .3 + .5 * smooth(.5, .8, onde) + .22 * smooth(.66, .86, pli) - .1 * smooth(168, 184, y);
    else { const lueur = smooth(20, 3, Math.abs(y - 262 - Math.sin(x * .02) * 3)); k = .03 + lueur * (.06 + .3 * smooth(.6, .84, onde)); }
    const q = Math.round(clamp01(k) * 11 + ((x + y) & 1 ? .24 : -.24)) / 11; p.data[i] = 9 + q * 78; p.data[i + 1] = 11 + q * 150; p.data[i + 2] = 32 + q * 158; p.data[i + 3] = 255;
  }
  return p;
}
const t0 = Date.now(); saveSurface(d.s, `${OUT}/grenier`); savePng(jour(), `${OUT}/grenier.sun.png`); savePng(fond(), `${OUT}/grenier.fond.png`); console.log(`grenier : ${((Date.now() - t0) / 1000).toFixed(1)} s`);
