/**
 * LES GENS DES RANGS. Une ombre au pied de ses affaires : une bosse, puis quelqu'un, puis une bosse. Douze personnes, en images fixes partagées par tous ceux qui leur ressemblent.
 *
 * `gens(qui, pose)` : 0 à `LEVE` il se dresse, du tas à l'homme debout ; `debout(tour, penche, souffle)` : il suit la lampe (à droite) sans bouger les pieds, passe de trois quarts, puis de face.
 * Chacune est découpée la première fois qu'on la demande : toutes d'avance, c'était un arrêt au chargement.
 * Le corps est celui des marionnettes (src/puppets/squelette.ts) : mêmes os, mêmes poids. Ancre : au milieu, au ras du sol.
 */
import type { Frame, Pixels, PuppetPose } from '../core/types';
import { borne, mel, pistes, type Cle } from '../puppets/pose';
import { enveloppe, Plume, robe } from '../puppets/plume';
import { Calque } from '../puppets/raster';
import { buste, pas } from '../puppets/humain';
import { corps, dans, entre, p, REPOS, va, type Corps, type Gabarit, type P } from '../puppets/squelette';

type Quartier = 'fenetres' | 'portes' | 'cloches' | 'bancs';

const GRAND: Gabarit = { cuisse: 10.8, tibia: 11, reins: 6, buste: 10, cou: 2, crane: 4, bras: 8.4, avant: 8, carrure: 1 };
const PETIT: Gabarit = { cuisse: 6.6, tibia: 7, reins: 3.8, buste: 6, cou: 1.2, crane: 4, bras: 5.2, avant: 4.8, carrure: 0.6 };
type Coiffe = 'feutre' | 'capeline' | 'canotier' | 'fichu' | 'casquette' | 'chignon' | 'rase' | 'carre' | 'boucles' | 'plume' | 'perruque' | 'cone';
/** droite : une robe toute droite, sans taille · jupe : une robe large · sinon un manteau et des jambes */
interface Habit { quartier: Quartier; coiffe: Coiffe; bas: 'droite' | 'jupe' | 'manteau'; large: number; haut: number; voute?: number; chale?: boolean; fraise?: boolean; petit?: boolean }
const GENS: readonly Habit[] = [
  { quartier: 'fenetres', coiffe: 'feutre', bas: 'manteau', large: 1.1, haut: 1.02 }, { quartier: 'portes', coiffe: 'fichu', bas: 'jupe', large: 1.15, haut: 0.97, voute: 20, chale: true },
  { quartier: 'cloches', coiffe: 'rase', bas: 'droite', large: 1, haut: 1.06 }, { quartier: 'bancs', coiffe: 'plume', bas: 'manteau', large: 1, haut: 1, fraise: true },
  { quartier: 'fenetres', coiffe: 'capeline', bas: 'jupe', large: 0.95, haut: 1 }, { quartier: 'portes', coiffe: 'casquette', bas: 'manteau', large: 1.25, haut: 0.98, voute: 13 },
  { quartier: 'cloches', coiffe: 'boucles', bas: 'droite', large: 0.9, haut: 1, petit: true }, { quartier: 'bancs', coiffe: 'perruque', bas: 'jupe', large: 1.25, haut: 0.98, fraise: true },
  { quartier: 'fenetres', coiffe: 'canotier', bas: 'jupe', large: 0.9, haut: 1.02, petit: true }, { quartier: 'portes', coiffe: 'chignon', bas: 'jupe', large: 0.95, haut: 1, voute: 8, chale: true },
  { quartier: 'cloches', coiffe: 'carre', bas: 'droite', large: 0.9, haut: 1.01 }, { quartier: 'bancs', coiffe: 'cone', bas: 'manteau', large: 1.05, haut: 0.95, petit: true, fraise: true },
];

/** Images pour se dresser, la bosse mise à part ; crans où il se penche vers la lampe ; images de trois quarts, d'un profil à la face. */
export const LEVE = 17, PENCHE = 3, QUARTS = 2;
/** Le numéro d'une pose debout. `tour` 0 de profil, 1 et 2 de trois quarts, 3 de face ; `penche` 0 droit .. 3, de profil seulement ; `souffle` 0 ou 1. */
export const debout = (tour: number, penche: number, souffle: number) => LEVE + 1 + (tour ? PENCHE + tour : penche) * 2 + souffle;

/** De la bosse à l'homme, en 1. Le dos pousse sous le manteau, la tête en dernier ; assis sur ses talons, il la relève ; un pied devant, une main sur le genou ; puis l'autre pied le rejoint. */
const SE_DRESSE: Cle[] = [
  [0, { bx: -4, by: 5.4, bust: 74, dos: 52, cou: 40, tete: 96, couv: 1, f1x: -8, f2x: -9.4, m1x: 3, m1y: -4, m2x: 2, m2y: -4 }], [.14, { bx: -5, by: 7, bust: 60, dos: 50, cou: 40, tete: 84, f1x: -9.4, f2x: -11 }], [.3, { bx: -6, by: 8, bust: 36, dos: 44, cou: 32, tete: 52, couv: .8, f1x: -10.4, f2x: -12, m1x: 5, m1y: -9, m2x: 4, m2y: -9 }],
  [.44, { by: 8.6, bust: 14, dos: 30, cou: 8, tete: 20, couv: .5, m1x: 5, m1y: -12.4, m2x: 3, m2y: -13 }], [.5, { f1x: -2, f1y: 3.4, tete: 4 }], [.57, { bx: -3.4, by: 11.6, bust: 24, dos: 20, cou: -8, tete: -6, couv: .15, f1x: 3, f1y: 0, m1x: 6, m1y: -12.6 }],
  [.68, { bx: -.6, by: 15.4, bust: 32, dos: 18, cou: -18, tete: -4, couv: 0, f2x: -9.4, f2y: 0, f2a: 30, m1x: 5.4, m1y: -13.4, m2x: 1.6, m2y: -14.4 }], [.75, { f2x: -8, f2y: .6, f2a: 40 }], [.83, { bx: .6, by: 20, bust: 21, dos: 12, cou: -10, f2x: -4.6, f2y: 2, f2a: 12, m1x: 3.6, m1y: -14.4 }],
  [.92, { by: 22.4, bust: 9, dos: 7, cou: 0, tete: -9, f2x: -2.2, f2y: 0, f2a: 0, m1x: 1.8, m1y: -14.8, m2x: .4 }], [1, { bx: 0, by: 23.4, bust: 0, dos: 3, cou: 4, tete: -10, f1x: 3, m1x: 1.2, m1y: -14.8, m2x: .2, m2y: -14.6 }],
];
const base: PuppetPose = { ...REPOS, ra: 0, couv: 0 }, jeu = pistes(base, SE_DRESSE, 1, false);

/** la coiffe : `n` 1 de profil, 0 de face */
function coiffe(pl: Plume, h: (x: number, y: number) => P, c: Coiffe, n: number) {
  const f = 1 - n, bord = (l: number, y: number, av: number) => { pl.membre(h(l, y - 0.9), 0.6, h(0, y + 0.4), 0.95); pl.membre(h(0, y + 0.4), 0.95, h(-l + av * n, y - 0.5), 0.6); };
  switch (c) {
    case 'feutre': pl.doux([h(3.8, 2), h(3.4, 6), h(0.2, 5.4), h(-3, 6.6), h(-4, 2)]); bord(8.4, 2.3, 1); break;
    case 'capeline': pl.doux([h(3.6, 2), h(2.6, 4.8), h(-2.6, 5), h(-3.8, 2)]); pl.membre(h(7.8, 0.4), 0.6, h(1, 2.8), 1); pl.membre(h(1, 2.8), 1, h(-8.4, 0), 0.7); pl.membre(h(-3.4 * n - 2.6 * f, 1), 1.6, h(-4.6 * n - 3.4 * f, -5.6), 0.8); if (f) pl.membre(h(2.6, 1), 1.6, h(3.4, -5.6), 0.8); break;
    case 'canotier': pl.plein([h(3.4, 2), h(3.3, 5.2), h(-3.3, 5.2), h(-3.4, 2)]); bord(6.6, 2.4, 0.6); pl.membre(h(-3.6 * n + 3 * f, 1.6), 0.8, h(-6.4 * n + 5.2 * f, -2.4), 0.5); break;
    case 'fichu': pl.doux([h(3 + 0.8 * f, 2.6), h(0, 5.2), h(-3.8, 3.4), h(-5, 0), h(-4.8, -4), h(-1, -5), h(2 + 2.6 * f, -4), h(2 + 3 * f, 0.4)]); break;
    case 'casquette': pl.doux([h(3.8, 2), h(3.4, 4.6), h(-1.6, 5.4), h(-5, 3.8), h(-4, 1.6)]); pl.membre(h(3, 2), 0.8, h(6.4 * n + 3.6 * f, 1.4), 0.6); break;
    case 'chignon': pl.rond(h(-4.8 * n, 5.8 * f - 1.4 * n), 2 * f + 2.6 * n); break;
    case 'rase': break;
    case 'carre': pl.doux([h(3.4 * f + 1.2 * n, 3.8), h(0, 5), h(-3.6, 4), h(-5, 0), h(-5, -4.6), h(-1.4, -4.8), h(-1.2 * n + 1.4 * f, -1)]); if (f) pl.doux([h(-2, 4.4), h(3.6, 4), h(5, 0), h(5, -4.6), h(1.4, -4.8)]); break;
    case 'boucles': for (const [x, y] of [[-3.6, 3.4], [-0.4, 4.8], [2.6, 3.6], [-4.8, 0], [4.8 * f - 4.4 * n, -0.6]] as const) pl.rond(h(x, y), 2); break;
    case 'plume': pl.doux([h(4, 2), h(3.6, 5), h(-3, 5.6), h(-4.2, 2)]); bord(6.8, 2.2, 0); pl.membre(h(0, 4.6), 1, h(-5.4, 9), 1.9); pl.membre(h(-5.4, 9), 1.9, h(-9, 6.4), 0.9); break;
    case 'perruque': pl.doux([h(3.4, 2.4), h(4.2, 6), h(2.4, 10), h(-1.6, 10.6), h(-4.8, 7.4), h(-5, 2), h(-4.4 * n - 5 * f, -2)]); pl.rond(h(-4.8, -2.4), 1.7); if (f) pl.rond(h(4.8, -2.4), 1.7); break;
    case 'cone': pl.plein([h(4, 1.8), h(-0.6, 13), h(-4.2, 2.2)]); pl.rond(h(-0.6, 13), 1.3); pl.rond(h(1.2, 6.4), 1); break;
  }
}
/** `tete` : ce qu'on voit de sa coiffe, elle ne sort du tas qu'avec lui */
function profil(pl: Plume, g: Habit, c: Corps, couv: number, tete = 1) {
  const L = g.large, e = g.petit ? 0.64 : 1, h = (x: number, y: number) => dans(c.crane, c.aTete, x, y), manche = (a: P, b: P, m: P, d: number, o: number) => { pl.membre(a, 2 * e, b, 1.9 * e); pl.membre(b, 1.8 * e, m, 1.6 * e); pl.main(m, d, o, e); };
  manche(c.ep2, c.co2, c.po2, c.am2, 0.3);
  if (g.bas === 'jupe') robe(pl, c, { hanche: 4.8 * L * e, genou: 4 * L * e, ourlet: 7.6 * L * e, sol: 0.6, tombe: 0.86 }, 0);
  else if (g.bas === 'droite') robe(pl, c, { hanche: 4.4 * L * e, genou: 3.9 * L * e, ourlet: 4.8 * L * e, sol: 0.6, tombe: 0.84 }, 0);
  else {
    for (const [ge, ch] of [[c.ge2, c.ch2], [c.ge1, c.ch1]] as const) { pl.membre(c.bassin, 3.2 * e, ge, 2.6 * e); pl.membre(ge, 2.4 * e, va(ch, p(0, 1)), 2 * e); pl.plein([p(ch.u - 1.9 * e, 0), p(ch.u + 4 * e, 0), p(ch.u + 3.4 * e, 1.8 * e), p(ch.u + 1.4 * e, 3.6 * e), p(ch.u - 1.8 * e, 3.6 * e)]); }
    const o = dans(c.bassin, c.aBassin * 0.4, -0.6 * e, -9 * e), pan = (s: number) => p(o.u + s * 5 * L * e, Math.max(0.6, o.v)); pl.plein(enveloppe([[dans(c.bassin, c.aBassin, 0, 3 * e), 4 * L * e], [pan(-1), 0], [pan(1), 0], [entre(c.bassin, c.ge1, 0.6), 3 * e]]));
  }
  if (g.bas !== 'manteau') for (const ch of [c.ch1, c.ch2]) pl.membre(p(ch.u - 0.6, 1.6), 1.7 * e, p(ch.u + 3 * e, 1), 1 * e);
  buste(pl, c, { hanche: 4 * L * e, taille: (g.bas === 'droite' ? 4 : 3.6) * L * e, poitrine: 4.2 * L * e, dos: 3.8 * L * e, epaule: 3.4 * L * e });
  const n = (x: number, y: number) => dans(c.nuque, c.aBuste, x * e, y * e);
  if (g.chale) pl.doux([n(2.8, 0.4), n(5.4, -5.6), n(1, -8.4), n(-6.4, -10.4), n(-5.4, -2.6), n(-1.8, 1)]);
  pl.membre(entre(c.nuque, c.crane, 0.05), 1.7, va(c.crane, p(-0.4, -2)), 1.7); if (g.fraise) pl.membre(n(-3.6, 1.4), 1.5, n(4.6, 0.2), 1.5);
  pl.doux([h(0.4, 4), h(2.8, 2.8), h(3.2, 0.8), h(4.6, -0.7), h(3, -2), h(2.2, -3.8), h(-1, -3.4), h(-3.6, -1.6), h(-3.8, 1.4), h(-2.2, 3.6)]); coiffe(pl, (x, y) => h(x * tete, y * tete), g.coiffe, 1);
  if (couv > 0) { const r = mel(1.6, 4, couv) * (g.petit ? 0.7 : 1); pl.plein(enveloppe([[c.bassin, r + 2 * e], [c.ge1, r * 0.8], [p(c.ch1.u, 1.6), r * 0.6], [entre(c.taille, c.nuque, mel(0.2, 1, couv)), r + 0.6]])); }
  manche(c.ep1, c.co1, c.po1, c.am1, 0.3);
}
/** debout, les bras le long du corps, et rien d'autre : il nous regarde en même temps que la lampe. `n` 0 de face, vers 1 il se tourne vers elle : l'épaule du fond se cache, la tête part la première */
function face(pl: Plume, g: Habit, n: number, souffle: number) {
  const e = g.petit ? 0.63 : 1, L = g.large * e * (1 - 0.3 * n), H = 41 * e, v = (g.voute ?? 0) * 0.12, b = (x: number, y: number) => p(x * (x > 0 ? 1 - 0.2 * n : 1), y * e + (y > 28 ? souffle : 0) - (y > 30 ? v : 0)), z = H + 5.4 * (g.petit ? 0.9 : 1) - v * 1.4 + souffle, h = (x: number, y: number) => p(x + n * 1.4, z + y);
  const ourlet = g.bas === 'jupe' ? 8 * (1 + 0.36 * n) : g.bas === 'droite' ? 5.4 : 6.2, y = g.bas === 'manteau' ? 13 : 2.4, taille = g.bas === 'droite' ? 5 : 4.4;
  for (const s of [-1, 1]) { pl.membre(b(s * 2.8 * L / e, 15), 2.4 * e, b(s * 2.8 * L / e, 2), 2 * e); pl.membre(b(s * 2.8 * L / e, 1.1), 1.2 * e, b(s * 4 * L / e, 1), 1.1 * e); }
  pl.plein([b(-ourlet * L, y), b(ourlet * L, y), b(taille * L, 24), b(5.4 * L, 32), b(6.4 * L, 37), b(5 * L, 40.4), b(-5 * L, 40.4), b(-6.4 * L, 37), b(-5.4 * L, 32), b(-taille * L, 24)]);
  for (const s of [-1, 1]) { const ep = b(s * 5.6 * L, 37.6), co = b(s * 8 * L, 30), m = b(s * 8.2 * L, 23); pl.membre(ep, 2 * e, co, 1.9 * e); pl.membre(co, 1.8 * e, m, 1.6 * e); pl.main(m, 180 + s * 4, 0.3, e); }
  if (g.chale) pl.doux([b(-3, 42), b(3, 42), b(8.4 * L, 35), b(6 * L, 28.6), b(0, 25), b(-6 * L, 28.6), b(-8.4 * L, 35)]); if (g.fraise) pl.membre(b(-4.6, 41), 1.5, b(4.6, 41), 1.5);
  pl.membre(b(0, 39), 1.8, h(0, -2), 1.8); pl.doux([h(0, 4.2), h(2.8, 3.2), h(3.7, 0.6), h(3, -2.4), h(1.2, -4), h(-1.2, -4), h(-3, -2.4), h(-3.7, 0.6), h(-2.8, 3.2)]); coiffe(pl, h, g.coiffe, n);
  return [h(-1.6 + n * 1.6, 0), h(1.6 + n * 1.2, 0)];
}
/** Le tas dort : on ne doit pas distinguer ce qu'il y a dedans. Chacun a sa bosse, avec un coin qui dépasse. `k` vers 1 : elle s'affaisse autour de celui qui en sort. */
function bosse(pl: Plume, n: number, e: number, k: number) {
  const a = (k: number, m = 1.6) => { const v = Math.sin(n * 12.9 + k * 78.2) * 43758.5; return (v - Math.floor(v)) * m; }, h = (u: number, v: number) => p(u * e * (1 - 0.12 * k), v * e * (1 - k)), c = -8 + a(9, 14);
  pl.plein([h(-13.4, 0), h(-13, 2 + a(1)), h(-10.6, 5.4 + a(2, 2.6)), h(-7 + a(3), 8 + a(4)), h(-3.4, 9 + a(5)), h(0.6, 8.6 + a(6)), h(4.6, 9.4 + a(7) - 1.4), h(8.4, 6 + a(8, 2.6)), h(11.4, 3.4 + a(10)), h(13.4, 0)]);
  pl.plein([h(c - 3, 4), h(c - 2.4 + a(11), 10.4), h(c + 1.4, 11.6), h(c + 3.4, 5)]);
}

const NUIT = [11, 8, 26] as const, CHAUD = [236, 164, 96] as const, DOS = [74, 60, 112] as const, OEIL = [92, 214, 206] as const, X = 240, Y = 200;
/** `chaud` 1 : la lampe marche à côté de lui, juste devant ; elle lui fait un fil de lumière, et le soir un autre dans le dos : sans eux, une ombre devant des ombres. 2 : elle l'a quitté, il ne reste que le soir. */
function decoupe(c: Calque, yeux: P[], chaud: 0 | 1 | 2 = 0): Frame {
  const s = c.silhouette(), g = Math.min(s.x, X - 1), d = Math.max(s.x + s.w, X + 1), w = d - g, h = Y - s.y, px = (): Pixels => ({ w, h, data: new Uint8ClampedArray(w * h * 4) }), albedo = px(), geo = px(), mat = px();
  const met = (x: number, y: number, c: readonly [number, number, number], lueur: number) => { const i = (y * w + x) * 4; albedo.data.set([...c, 255], i); geo.data.set([128, 128, h - 1 - y, 255], i); mat.data.set([lueur, 0, 0, 255], i); };
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (s.plein(x + g, y + s.y)) { const bord = chaud && (!s.plein(x + g + 1, y + s.y) || !s.plein(x + g, y + s.y - 1)), dos = chaud && !s.plein(x + g - 1, y + s.y); met(x, y, bord && chaud === 1 ? CHAUD : bord || dos ? DOS : NUIT, bord && chaud === 1 ? 150 : bord || dos ? 60 : 0); }
  for (const o of yeux) met(Math.floor(X + 0.5 + o.u) - g, Math.floor(Y - o.v) - s.y, OEIL, 220);
  c.vider(); return { surface: { albedo, geo, mat }, ax: X - g, ay: h - 1 };
}
let atelier: { c: Calque; pl: Plume } | undefined;
const table = () => { if (!atelier) { const c = new Calque(); c.fond = Y - 1; atelier = { c, pl: new Plume(c) }; } return atelier; };
function peindre(n: number, pose: number): Frame {
  const g = GENS[n]!, { c, pl } = table(), e = g.petit ? 0.63 : 1, os = g.petit ? PETIT : GRAND, m = Math.max(0, pose - LEVE - 1), souffle = m % 2, tour = Math.max(0, (m >> 1) - PENCHE), penche = tour ? 0 : m >> 1;
  pl.viser({ x: X + 0.5, y: Y, ux: 1, uy: 0, vx: 0, vy: -g.haut, peur: 0, t: 0, h: 50 }); let yeux: P[] = [];
  if (tour) yeux = face(pl, g, [0, 0.72, 0.34, 0][tour]!, souffle).map(o => p(o.u, o.v * g.haut));
  else {
    const k = Math.min(1, pose / LEVE), q: PuppetPose = { ...base }; jeu(k, q); const d = borne((k - 0.2) / 0.6); q.dos = q.dos! + (g.voute ?? 0) * d; q.cou = q.cou! - (g.voute ?? 0) * 0.7 * d;
    // les pieds ne bougent pas : c'est le dos qui va vers elle, et le bassin qui recule d'autant
    q.bust = q.bust! + 4.4 * penche; q.dos += 2 * penche; q.cou -= 2.4 * penche; q.tete = q.tete! - 2 * penche; q.bx = q.bx! - 0.5 * penche;
    for (const a in q) if (/^(by|bx|[mf][12][xy])$/.test(a)) q[a] = q[a]! * e;
    const o = corps(q, souffle ? { ...os, buste: os.buste + 1 / g.haut } : os, 0.5), tas = borne(k / 0.3); if (pose) profil(pl, g, o, q.couv!, borne(0.3 + k * 2)); if (tas < 1) bosse(pl, n, g.petit ? 0.8 : 1, tas);
    if (k > 0.8) yeux = [dans(o.crane, o.aTete, 2.2, 0.6), dans(o.crane, o.aTete, -0.2, 0.6)].map(a => p(a.u, a.v * g.haut));
  }
  return decoupe(c, yeux);
}
const faites = new Map<number, Frame>();
/** La personne `qui` (0 à 11) dans une pose ; découpée une fois. */
export function gens(qui: number, pose: number): Frame { const id = qui * 100 + pose; let f = faites.get(id); if (!f) faites.set(id, f = peindre(qui, pose)); return f; }

/** Un petit qui ne s'est pas recouché : il court à côté de la lampe, la sienne à la main. `mains` : où il la tient, px depuis ses pieds. */
export interface Coureur { images: Frame[]; mains: { x: number; z: number }[] }
/** 0 à 5 : la course ; puis debout, ramassé au bord, en l'air. `tombe` : le pied qui accroche, le corps qui bascule, à plat en l'air, le choc, le rebond ; `cherche` : la tête, le bras qui se tend, qui tâte plus loin, et plus rien. */
export const COURSE = { pas: 6, debout: 6, ramasse: 7, saute: 8, tombe: 9, cherche: 14, fin: 18 } as const;
const PLAT: PuppetPose = { bx: 2.4, by: 2.6, bust: 90, dos: 3, cou: 0, tete: 74, f1x: -9.4, f2x: -10.4, c1: 1, c2: 1, t1x: 13, t1y: 0.8, t2x: 11, t2y: 0.8 };
const POSES: readonly PuppetPose[] = [
  { bx: 0, by: 14, bust: 2, dos: 3, cou: 4, tete: -8, f1x: 1.8, f2x: -1.8, m1x: 4.4, m1y: -4 }, { bx: -2, by: 9.4, bust: 34, dos: 12, cou: -16, tete: -8, f1x: 2.6, f2x: -3, m1x: 5.4, m1y: -4, m2x: -4, m2y: -5 },
  { bx: 0, by: 14.4, bust: 14, dos: 2, cou: -4, tete: -10, f1x: 7.4, f1y: 2.4, f1a: -10, f2x: -8, f2y: 3.4, f2a: 40, m1x: 6, m1y: 2, m2x: -6, m2y: 1 },
  { bx: 0.6, by: 12, bust: 34, dos: 8, cou: -14, tete: 0, f1x: -4, f2x: -8.4, f2y: 3.4, f2a: 40, m1x: 7.4, m1y: -1, m2x: 5, m2y: 3 }, { bx: 1.6, by: 8.6, bust: 62, dos: 8, cou: -26, tete: 14, f1x: -7.4, f2x: -10, f2y: 4, f2a: 50, m1x: 8.4, m1y: 1, m2x: 7, m2y: -2 },
  { bx: 2.2, by: 5, bust: 82, dos: 4, cou: -24, tete: 34, f1x: -9, f1y: 1, f1a: 50, f2x: -10.4, f2y: 3, f2a: 60, m1x: 6.6, m1y: -2.6, m2x: 5, m2y: -4 }, { ...PLAT, by: 2.2, bust: 93, tete: 84 }, { ...PLAT, by: 2.8, bust: 86, tete: 56 },
  { ...PLAT, bust: 82, dos: -4, cou: -20, tete: 22 }, { ...PLAT, bust: 80, dos: -4, cou: -20, tete: 14, t1x: 17, t1y: 3.4 }, { ...PLAT, bust: 82, dos: -4, cou: -20, tete: 18, t1x: 20.6, t1y: 0.9 }, { ...PLAT, bust: 81, dos: -4, cou: -20, tete: 18, t1x: 19.4, t1y: 2.6 },
  { ...PLAT, by: 2.3, bust: 92, tete: 88, t1x: 18, t1y: 0.8 },
];
function peindreCoureur(): Coureur {
  const { c, pl } = table(), g: Habit = { quartier: 'portes', coiffe: 'boucles', bas: 'manteau', large: 0.95, haut: 1, petit: true }, mains: Coureur['mains'] = [];
  const images = Array.from({ length: COURSE.pas + POSES.length }, (_, k): Frame => {
    const q: PuppetPose = { ...base, couv: 0, m2x: 0, m2y: -9 }; if (k < COURSE.pas) { const f = k / COURSE.pas, s = Math.sin(f * Math.PI * 2); Object.assign(q, { by: 13.6, bust: 15, dos: 4, cou: -4, tete: -6, m1x: 5 + s, m1y: -3.4, m2x: 1 + 6 * s, m2y: -6 - 1.5 * s }); pas(f, q, 6.6, 4, { bob: 1.4, appui: 0.42, centre: -0.6 }); } else Object.assign(q, POSES[k - COURSE.pas]);
    pl.viser({ x: X + 0.5, y: Y, ux: 1, uy: 0, vx: 0, vy: -1, peur: 0, t: 0, h: 30 }); const o = corps(q, PETIT, 0.5); profil(pl, g, o, 0); mains.push({ x: Math.round(o.po1.u + 2), z: Math.round(o.po1.v) });
    return decoupe(c, q.tete! > 60 ? [] : [2.2, -0.2].map(x => dans(o.crane, o.aTete, x, 0.6)), k === COURSE.fin ? 2 : 1);
  });
  return { images, mains };
}
let petit: Coureur | undefined;
export const coureur = (): Coureur => (petit ??= peindreCoureur());
