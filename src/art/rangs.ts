/**
 * LES GENS DES RANGS. Une ombre au pied de ses affaires : une bosse, puis quelqu'un, puis une bosse. Chacun en neuf images fixes, partagées par tous ceux qui lui ressemblent.
 *
 * `chargerRangs()` : douze personnes. `images` 0 : recroquevillé sous son manteau ; 1 à 6 : il se dresse ; 7 : debout, tourné vers la lampe (à droite) ; 8 : debout, de face.
 * Les yeux ne s'ouvrent qu'à partir de 6. Le corps est celui des marionnettes (src/puppets/squelette.ts) : mêmes os, mêmes poids, découpés une fois pour toutes.
 * Ancre : au milieu, au ras du sol.
 */
import type { Frame, Pixels, PuppetPose } from '../core/types';
import { borne, mel, pistes, type Cle } from '../puppets/pose';
import { enveloppe, Plume, robe } from '../puppets/plume';
import { Calque } from '../puppets/raster';
import { buste, pas } from '../puppets/humain';
import { corps, dans, entre, p, REPOS, va, type Corps, type Gabarit, type P } from '../puppets/squelette';

export type Quartier = 'fenetres' | 'portes' | 'cloches' | 'bancs';
export interface Rang { images: Frame[]; quartier: Quartier; enfant: boolean }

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

/** De la bosse à l'homme. Les genoux sous lui, il relève la tête ; il pousse sur ses mains ; il s'assoit sur ses talons et cherche d'où ça vient ; un pied devant ; et le dos en dernier. */
const LEVE: Cle[] = [
  [0, { bx: -7, by: 7.4, bust: 82, dos: 12, cou: 22, tete: 40, couv: 1, f1x: -11, f2x: -12, m1x: 6, m1y: -5, m2x: 5, m2y: -5 }], [1, { bust: 74, dos: 8, cou: -26, tete: 0, couv: 0.9, m1x: 2, m1y: -6, bx: -6 }], [2, { bx: -5.4, bust: 50, dos: 14, cou: -24, tete: -6, couv: 0.6, m1x: 3.4, m1y: -13.6, m2x: 1.6, m2y: -13.4 }],
  [3, { bx: -5, by: 8, bust: 16, dos: 16, cou: -6, tete: -10, couv: 0.3, f1x: -10, m1x: 5, m1y: -12, m2x: 4, m2y: -12 }], [4, { bx: -3, by: 13, bust: 30, dos: 16, cou: -18, tete: -4, couv: 0, f1x: 6, f2x: -11, m1x: 5.4, m1y: -12.6, m2x: 3, m2y: -13 }],
  [5, { bx: -1, by: 18.6, bust: 30, dos: 14, cou: -16, tete: -2, f1x: 4, f2x: -5, m1x: 6, m1y: -13, m2x: 3, m2y: -14 }], [6, { bx: 0, by: 22.4, bust: 12, dos: 8, cou: -4, tete: -8, f1x: 3, f2x: -2.6, m1x: 3, m1y: -14.4, m2x: 1, m2y: -14.4 }],
  [7, { bx: 0, by: 23.4, bust: 0, dos: 3, cou: 4, tete: -10, m1x: 1.2, m1y: -14.8, m2x: 0.2, m2y: -14.6, f1x: 2.4, f2x: -2.2 }],
];
const base: PuppetPose = { ...REPOS, ra: 0, couv: 0 }, jeu = pistes(base, LEVE, 7, false);

/** la coiffe : `n` 1 de profil, 0 de face */
function coiffe(pl: Plume, h: (x: number, y: number) => P, c: Coiffe, n: number) {
  const f = 1 - n, bord = (l: number, y: number, av: number) => { pl.membre(h(l, y - 0.9), 0.6, h(0, y + 0.4), 0.95); pl.membre(h(0, y + 0.4), 0.95, h(-l + av * n, y - 0.5), 0.6); };
  switch (c) {
    case 'feutre': pl.doux([h(3.8, 2), h(3.4, 6), h(0.2, 5.4), h(-3, 6.6), h(-4, 2)]); bord(8.4, 2.3, 1); break;
    case 'capeline': pl.doux([h(3.6, 2), h(2.6, 4.8), h(-2.6, 5), h(-3.8, 2)]); pl.membre(h(7.8, 0.4), 0.6, h(1, 2.8), 1); pl.membre(h(1, 2.8), 1, h(-8.4, 0), 0.7); pl.membre(h(-3.4 * n - 2.6 * f, 1), 1.6, h(-4.6 * n - 3.4 * f, -5.6), 0.8); if (f) pl.membre(h(2.6, 1), 1.6, h(3.4, -5.6), 0.8); break;
    case 'canotier': pl.plein([h(3.4, 2), h(3.3, 5.2), h(-3.3, 5.2), h(-3.4, 2)]); bord(6.6, 2.4, 0.6); pl.membre(h(-3.6 * n + 3 * f, 1.6), 0.8, h(-6.4 * n + 5.2 * f, -2.4), 0.5); break;
    case 'fichu': pl.doux([h(3 + 0.8 * f, 2.6), h(0, 5.2), h(-3.8, 3.4), h(-5, 0), h(-4.8, -4), h(-1, -5), h(2 + 2.6 * f, -4), h(2 + 3 * f, 0.4)]); break;
    case 'casquette': pl.doux([h(3.8, 2), h(3.4, 4.6), h(-1.6, 5.4), h(-5, 3.8), h(-4, 1.6)]); pl.membre(h(3, 2), 0.8, h(6.4 * n + 3.6 * f, 1.4), 0.6); break;
    case 'chignon': if (f) pl.rond(h(0, 5.8), 2); else pl.rond(h(-4.8, -1.4), 2.6); break;
    case 'rase': break;
    case 'carre': pl.doux([h(3.4 * f + 1.2 * n, 3.8), h(0, 5), h(-3.6, 4), h(-5, 0), h(-5, -4.6), h(-1.4, -4.8), h(-1.2 * n + 1.4 * f, -1)]); if (f) pl.doux([h(-2, 4.4), h(3.6, 4), h(5, 0), h(5, -4.6), h(1.4, -4.8)]); break;
    case 'boucles': for (const [x, y] of [[-3.6, 3.4], [-0.4, 4.8], [2.6, 3.6], [-4.8, 0], [4.8 * f - 4.4 * n, -0.6]] as const) pl.rond(h(x, y), 2); break;
    case 'plume': pl.doux([h(4, 2), h(3.6, 5), h(-3, 5.6), h(-4.2, 2)]); bord(6.8, 2.2, 0); pl.membre(h(0, 4.6), 1, h(-5.4, 9), 1.9); pl.membre(h(-5.4, 9), 1.9, h(-9, 6.4), 0.9); break;
    case 'perruque': pl.doux([h(3.4, 2.4), h(4.2, 6), h(2.4, 10), h(-1.6, 10.6), h(-4.8, 7.4), h(-5, 2), h(-4.4 * n - 5 * f, -2)]); pl.rond(h(-4.8, -2.4), 1.7); if (f) pl.rond(h(4.8, -2.4), 1.7); break;
    case 'cone': pl.plein([h(4, 1.8), h(-0.6, 13), h(-4.2, 2.2)]); pl.rond(h(-0.6, 13), 1.3); pl.rond(h(1.2, 6.4), 1); break;
  }
}
function profil(pl: Plume, g: Habit, c: Corps, couv: number) {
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
  pl.doux([h(0.4, 4), h(2.8, 2.8), h(3.2, 0.8), h(4.6, -0.7), h(3, -2), h(2.2, -3.8), h(-1, -3.4), h(-3.6, -1.6), h(-3.8, 1.4), h(-2.2, 3.6)]); coiffe(pl, h, g.coiffe, 1);
  if (couv > 0) { const r = mel(1.6, 4, couv) * (g.petit ? 0.7 : 1); pl.plein(enveloppe([[c.bassin, r + 2 * e], [c.ge1, r * 0.8], [p(c.ch1.u, 1.6), r * 0.6], [entre(c.taille, c.nuque, mel(0.2, 1, couv)), r + 0.6]])); }
  manche(c.ep1, c.co1, c.po1, c.am1, 0.3);
}
/** debout, les bras le long du corps, et rien d'autre : il nous regarde en même temps que la lampe */
function face(pl: Plume, g: Habit) {
  const e = g.petit ? 0.63 : 1, L = g.large * e, H = 41 * e, v = (g.voute ?? 0) * 0.12, b = (x: number, y: number) => p(x, y * e - (y > 30 ? v : 0)), r = 1, z = H + 5.4 * (g.petit ? 0.9 : 1) - v * 1.4, h = (x: number, y: number) => p(x, z + y * r);
  const ourlet = g.bas === 'jupe' ? 8 : g.bas === 'droite' ? 5.4 : 6.2, y = g.bas === 'manteau' ? 13 : 2.4, taille = g.bas === 'droite' ? 5 : 4.4;
  for (const s of [-1, 1]) { pl.membre(b(s * 2.8 * L / e, 15), 2.4 * e, b(s * 2.8 * L / e, 2), 2 * e); pl.membre(b(s * 2.8 * L / e, 1.1), 1.2 * e, b(s * 4 * L / e, 1), 1.1 * e); }
  pl.plein([b(-ourlet * L, y), b(ourlet * L, y), b(taille * L, 24), b(5.4 * L, 32), b(6.4 * L, 37), b(5 * L, 40.4), b(-5 * L, 40.4), b(-6.4 * L, 37), b(-5.4 * L, 32), b(-taille * L, 24)]);
  for (const s of [-1, 1]) { const ep = b(s * 5.6 * L, 37.6), co = b(s * 8 * L, 30), m = b(s * 8.2 * L, 23); pl.membre(ep, 2 * e, co, 1.9 * e); pl.membre(co, 1.8 * e, m, 1.6 * e); pl.main(m, 180 + s * 4, 0.3, e); }
  if (g.chale) pl.doux([b(-3, 42), b(3, 42), b(8.4 * L, 35), b(6 * L, 28.6), b(0, 25), b(-6 * L, 28.6), b(-8.4 * L, 35)]); if (g.fraise) pl.membre(b(-4.6, 41), 1.5, b(4.6, 41), 1.5);
  pl.membre(b(0, 39), 1.8, h(0, -2), 1.8); pl.doux([h(0, 4.2), h(2.8, 3.2), h(3.7, 0.6), h(3, -2.4), h(1.2, -4), h(-1.2, -4), h(-3, -2.4), h(-3.7, 0.6), h(-2.8, 3.2)]); coiffe(pl, h, g.coiffe, 0);
  return [h(-1.6, 0), h(1.6, 0)];
}
/** Le tas dort : on ne doit pas distinguer ce qu'il y a dedans. Chacun a sa bosse, avec un coin qui dépasse. */
function bosse(pl: Plume, n: number, e: number) {
  const a = (k: number, m = 1.6) => { const v = Math.sin(n * 12.9 + k * 78.2) * 43758.5; return (v - Math.floor(v)) * m; }, h = (u: number, v: number) => p(u * e, v * e), c = -8 + a(9, 14);
  pl.plein([h(-13.4, 0), h(-13, 2 + a(1)), h(-10.6, 5.4 + a(2, 2.6)), h(-7 + a(3), 8 + a(4)), h(-3.4, 9 + a(5)), h(0.6, 8.6 + a(6)), h(4.6, 9.4 + a(7) - 1.4), h(8.4, 6 + a(8, 2.6)), h(11.4, 3.4 + a(10)), h(13.4, 0)]);
  pl.plein([h(c - 3, 4), h(c - 2.4 + a(11), 10.4), h(c + 1.4, 11.6), h(c + 3.4, 5)]);
}

const NUIT = [11, 8, 26] as const, CHAUD = [236, 164, 96] as const, OEIL = [92, 214, 206] as const, X = 240, Y = 200;
/** `chaud` : la lampe marche à côté de lui, juste devant ; elle lui fait un fil de lumière. */
function decoupe(c: Calque, yeux: P[], chaud = false): Frame {
  const s = c.silhouette(), g = Math.min(s.x, X - 1), d = Math.max(s.x + s.w, X + 1), w = d - g, h = Y - s.y, px = (): Pixels => ({ w, h, data: new Uint8ClampedArray(w * h * 4) }), albedo = px(), geo = px(), mat = px();
  const met = (x: number, y: number, c: readonly [number, number, number], lueur: number) => { const i = (y * w + x) * 4; albedo.data.set([...c, 255], i); geo.data.set([128, 128, h - 1 - y, 255], i); mat.data.set([lueur, 0, 0, 255], i); };
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (s.plein(x + g, y + s.y)) { const bord = chaud && (!s.plein(x + g + 1, y + s.y) || !s.plein(x + g, y + s.y - 1)); met(x, y, bord ? CHAUD : NUIT, bord ? 150 : 0); }
  for (const o of yeux) met(Math.floor(X + 0.5 + o.u) - g, Math.floor(Y - o.v) - s.y, OEIL, 220);
  c.vider(); return { surface: { albedo, geo, mat }, ax: X - g, ay: h - 1 };
}
function peindre(): Rang[] {
  const c = new Calque(), pl = new Plume(c);
  return GENS.map((g, n): Rang => {
    const e = g.petit ? 0.63 : 1, images = Array.from({ length: 9 }, (_, k): Frame => {
      pl.viser({ x: X + 0.5, y: Y, ux: 1, uy: 0, vx: 0, vy: -g.haut, peur: 0, t: 0, h: 50 }); let yeux: P[] = [];
      if (k === 8) yeux = face(pl, g).map(o => p(o.u, o.v * g.haut));
      else {
        const q: PuppetPose = { ...base }; jeu(k, q); const d = borne((k - 1) / 4); q.dos = q.dos! + (g.voute ?? 0) * d; q.cou = q.cou! - (g.voute ?? 0) * 0.7 * d; for (const a in q) if (/^(by|bx|[mf][12][xy])$/.test(a)) q[a] = q[a]! * e;
        const o = corps(q, g.petit ? PETIT : GRAND, 0.5); if (k) profil(pl, g, o, q.couv!); else bosse(pl, n, g.petit ? 0.8 : 1);
        if (k >= 6) yeux = [dans(o.crane, o.aTete, 2.2, 0.6), dans(o.crane, o.aTete, -0.2, 0.6)].map(a => p(a.u, a.v * g.haut));
      }
      return decoupe(c, yeux);
    });
    return { images, quartier: g.quartier, enfant: !!g.petit };
  });
}
let garde: Promise<Rang[]> | undefined;
/** Tous, découpés une seule fois. */
export const chargerRangs = (): Promise<Rang[]> => (garde ??= Promise.resolve().then(peindre));

/** Un petit qui ne s'est pas recouché : il court à côté de la lampe, la sienne à la main. `mains` : où il la tient, px depuis ses pieds. */
export interface Coureur { images: Frame[]; mains: { x: number; z: number }[] }
/** 0 à 5 : la course ; puis debout, ramassé au bord, en l'air, il trébuche. */
export const COURSE = { pas: 6, debout: 6, ramasse: 7, saute: 8, tombe: 9 } as const;
const POSES: readonly PuppetPose[] = [
  { bx: 0, by: 14, bust: 2, dos: 3, cou: 4, tete: -8, f1x: 1.8, f2x: -1.8, m1x: 4.4, m1y: -4 }, { bx: -2, by: 9.4, bust: 34, dos: 12, cou: -16, tete: -8, f1x: 2.6, f2x: -3, m1x: 5.4, m1y: -4, m2x: -4, m2y: -5 },
  { bx: 0, by: 14.4, bust: 14, dos: 2, cou: -4, tete: -10, f1x: 7.4, f1y: 2.4, f1a: -10, f2x: -8, f2y: 3.4, f2a: 40, m1x: 6, m1y: 2, m2x: -6, m2y: 1 }, { bx: 2, by: 9, bust: 58, dos: 8, cou: -22, tete: -14, f1x: -4, f2x: -8, f2y: 3, f2a: 50, m1x: 7, m1y: 1.6, m2x: 5, m2y: 1 },
];
function peindreCoureur(): Coureur {
  const c = new Calque(), pl = new Plume(c), g: Habit = { quartier: 'portes', coiffe: 'boucles', bas: 'manteau', large: 0.95, haut: 1, petit: true }, mains: Coureur['mains'] = [];
  const images = Array.from({ length: COURSE.pas + POSES.length }, (_, k): Frame => {
    const q: PuppetPose = { ...base, couv: 0, m2x: 0, m2y: -9 }; if (k < COURSE.pas) { const f = k / COURSE.pas, s = Math.sin(f * Math.PI * 2); Object.assign(q, { by: 13.6, bust: 15, dos: 4, cou: -4, tete: -6, m1x: 5 + s, m1y: -3.4, m2x: 1 + 6 * s, m2y: -6 - 1.5 * s }); pas(f, q, 6.6, 4, { bob: 1.4, appui: 0.42, centre: -0.6 }); } else Object.assign(q, POSES[k - COURSE.pas]);
    pl.viser({ x: X + 0.5, y: Y, ux: 1, uy: 0, vx: 0, vy: -1, peur: 0, t: 0, h: 30 }); const o = corps(q, PETIT, 0.5); profil(pl, g, o, 0); mains.push({ x: Math.round(o.po1.u + 2), z: Math.round(o.po1.v) });
    return decoupe(c, [2.2, -0.2].map(x => dans(o.crane, o.aTete, x, 0.6)), true);
  });
  return { images, mains };
}
let coureur: Promise<Coureur> | undefined;
export const chargerCoureur = (): Promise<Coureur> => (coureur ??= Promise.resolve().then(peindreCoureur));
