/**
 * LE GÉANT. Un gardien, tel que l'ombre s'en souvient : le même dos cassé, les mêmes bras trop longs, et sa cloche sur la tête. Dessous, il a une tête d'homme.
 * `forme` : ce qui est gravé sur sa cloche, de 0 (rien) à 1 (l'oiseau entier). Entre les deux, le dessin en cours, trait après trait ; il ne s'efface plus.
 * Ses mains vont où il regarde (`lookAt`) dans `main_tete` et `entaille`.
 */
import type { PuppetPose } from '../core/types';
import { humain, pas, vitesse } from './humain';
import { atelier, borne, mel, TAU, type Anim } from './pose';
import type { Plume } from './plume';
import { enveloppe } from './plume';
import { corps, dans, dir, p, REPOS, va, type Corps, type Gabarit, type P } from './squelette';
import type { Instant } from './personnage';

const G: Gabarit = { cuisse: 14.5, tibia: 13, reins: 9, buste: 18, cou: 4.5, crane: 5, bras: 17.5, avant: 17, carrure: 2.4 };
/** cl 1 : la cloche sur sa tête, 0 : où disent clx cly cla ; tient : ses deux mains dessus ; vise : la main va où il regarde ; lame : le couteau au poing */
const base: PuppetPose = {
  ...REPOS, by: 26.5, bust: 9, dos: 25, cou: 26, tete: 9, m1x: 5, m1y: -32.5, m2x: 9, m2y: -32, k1: 0.8, k2: 0.8, o1: 0.35, o2: 0.35, f1x: 4, f2x: -4, g1: 0.9, g2: 0.9, rf: 0.17, ra: 0.8,
  cl: 1, clx: 9, cly: 22, cla: 0, tient: 0, vise: 0, vx: 0, vy: 0, lame: 0,
};

// ───── sa cloche ─────
/** demi-largeur à chaque pixel de hauteur : la lèvre, la gorge, l'épaule, les anses */
const PROFIL = [11.8, 11.6, 10.9, 10.2, 9.7, 9.4, 9.2, 9, 8.9, 8.8, 8.7, 8.6, 8.4, 8.2, 8, 7.8, 7.7, 7.6, 7.4, 7.1, 6.6, 5.8, 4.6, 3.2, 2.2, 2.4, 2.6, 2, 1], SOUS = 12;
/** le même oiseau que sur la vraie : l'aile levée, la queue ouverte, le bec devant */
const OISEAU = ['..#..........', '..###........', '...####......', '....####.....', '#....####.##.', '###..########', '.#########...', '###.####.....', '#............'];
/** l'ordre des traits : le ventre d'un coup, le bec, la queue, puis l'aile */
const TRAITS: [number, number][] = OISEAU.flatMap((l, y) => [...l].flatMap((c, x) => (c === '#' ? [[x, y] as [number, number]] : []))).sort((a, b) => rang(a) - rang(b));
function rang([x, y]: [number, number]) { return y === 6 ? x : y > 3 && x > 4 && y < 6 ? 20 + x + y : x < 3 && y > 3 ? 40 + y * 3 + x : y > 6 ? 60 + x : 80 - y * 12 + x; }
function cloche(pl: Plume, o: P, a: number, grave: number, lisere: number) {
  const h = (x: number, y: number) => dans(o, a, x, y); pl.plein([...PROFIL.map((w, z) => h(w, z)), ...PROFIL.map((w, z) => h(-w, z)).reverse()], lisere);
  pl.galon(h(-10, 3), h(10, 3), 2, 200); pl.galon(h(-7, 19), h(7, 19), 2, 130); pl.ajour(h(0, 25.4), 235);
  const n = Math.round(borne(grave) * TRAITS.length); for (let i = 0; i < n; i++) { const [x, y] = TRAITS[i]!; for (const d of [0.25, 0.75]) for (const e of [0.25, 0.75]) pl.ajour(h(x - 6.5 + d, 17.6 - y - e), 255, .5); }
}
/** Où en est la pointe quand `grave` (0..1) du dessin est fait : en px autour du milieu de l'oiseau, vers l'avant et vers le haut. */
export const pointe = (grave: number): P => { const [x, y] = TRAITS[Math.min(TRAITS.length - 1, Math.floor(borne(grave) * TRAITS.length))]!; return p(x - 6, 4 - y); };
/** Le milieu de l'oiseau quand la cloche est sur ses genoux, depuis son point d'appui (px à l'échelle 1, vers l'avant et vers le haut). */
export const SUR_GENOUX = dans(p(13, 20), 6, 0, 13);
const surLui = (c: Corps): [P, number] => [dans(c.crane, c.aTete, 0.6, -SOUS), c.aTete];
function ouCloche(c: Corps, q: PuppetPose): [P, number] { const [o, a] = surLui(c), k = q.cl!; return k >= 1 ? [o, a] : [p(mel(q.clx!, o.u, k), mel(q.cly!, o.v, k)), mel(q.cla!, a, k)]; }

function bras(pl: Plume, c: Corps, n: 1 | 2, l: number) {
  const [e, k, m, a, o] = n === 1 ? [c.ep1, c.co1, c.po1, c.am1, c.o1] : [c.ep2, c.co2, c.po2, c.am2, c.o2];
  pl.membre(e, 2.5, k, 1.8, l); pl.membre(k, 1.9, m, 1.5, l); pl.main(m, a, o, 1.5, l);
}
function dessiner(pl: Plume, c: Corps, i: Instant) {
  const q = i.q, lag = i.c.pan!.pts[1]!.u - c.bassin.u, n = (x: number, y: number) => dans(c.nuque, c.aBuste, x, y), h = (x: number, y: number) => dans(c.crane, c.aTete, x, y, c.tf), [o, a] = ouCloche(c, q), posee = q.cl! < 0.5;
  bras(pl, c, 2, 0);
  for (const [g, k, s, r] of [[c.ge2, c.ch2, c.s2, c.pi2], [c.ge1, c.ch1, c.s1, c.pi1]] as const) { pl.membre(c.bassin, 3, g, 2.2, 50); pl.membre(g, 2.1, k, 1.5, 50); const f = (x: number, y: number) => dans(k, -r * s, x * s, y); pl.plein([f(-1.8, 0.9), f(-2.2, -2), f(6, -2), f(5.4, -0.8), f(1.4, 1)]); }
  // le manteau tombe de sa bosse jusqu'aux mollets, ouvert devant
  const bas = Math.max(4, c.bassin.v - 20), dos = n(-6.4, -5);
  pl.plein(enveloppe([[n(-1, 0), 3], [dos, 2.6], [dans(c.taille, c.aBassin, -3.6, 0), 3], [dans(c.bassin, c.aBassin, -1.5, 0), 5.2], [p(c.bassin.u - 8.5 + lag, bas), 0], [p(c.bassin.u + 3.4 + lag * 0.7, bas + 1.6), 0]]));
  pl.galon(p(c.bassin.u - 7 + lag, bas + 1.6), p(c.bassin.u + 2.6 + lag * 0.7, bas + 3), 2, 130);
  pl.doux([dans(c.bassin, c.aBassin, 5, -1), dans(c.taille, c.aBassin, 5, 1), n(4.6, -8), n(3.4, -2), n(0, 1.6), n(-4, 0), dos, dans(c.taille, c.aBassin, -5, 1), dans(c.bassin, c.aBassin, -5, -1)]);
  // l'homme dessous : le crâne nu, l'oreille, un long nez
  pl.membre(c.nuque, 2.8, va(c.crane, dir(c.aTete), -2), 2.2);
  pl.doux([h(-0.4, 5.4), h(2.8, 4.6), h(4.6, 2), h(4.4, -1.6), h(3, -4.8), h(-0.6, -4.4), h(-4.2, -1.6), h(-4.7, 1.8), h(-3.2, 4.4)]); pl.plein([h(4.2, 1.2), h(6.6, -1.4), h(6, -2.3), h(3.6, -2.4)]); pl.membre(h(-1.2, 0.4), 0.9, h(-1, -1.4), 0.7, 80);
  if (posee) { pl.raide(() => cloche(pl, o, a, i.forme ?? 0, 110), true); bras(pl, c, 1, 90); } else { bras(pl, c, 1, 90); pl.raide(() => cloche(pl, o, a, i.forme ?? 0, 110)); }
  if (q.lame! > 0.5) { const t = c.am1 - 20, l = (k: number, e: number) => va(va(c.po1, dir(t), k), dir(t - 90), e); pl.plein([l(1, -0.6), l(10.5, -0.6), l(9, 1.2), l(1, 1.5)]); }
}

// ───── son jeu ─────
const { cles } = atelier(base), CYCLE = 1.5, DEMI = 7.5;
const marche = (t: number, q: PuppetPose) => { const f = t / CYCLE, s = Math.sin(f * TAU); pas(f, q, DEMI, 3, { bob: 1.3, appui: 0.62 }); q.m1x! -= 4 * s; q.m2x! += 4 * s; q.dos! += 2 * Math.sin(f * TAU * 2 + 0.6); q.tete! += 2.4 * Math.sin(f * TAU * 2 - 0.3); };
/** la main que le petit tient : juste devant lui, à la hauteur d'une épaule d'enfant */
const TENUE: PuppetPose = { c1: 1, t1x: 9, t1y: 19.5, a1: 168, o1: 0.1 };
const ASSIS: PuppetPose = { bx: -8, by: 17, bust: 7, dos: 27, f1x: 7, f2x: 3, m1x: 9, m1y: -26, m2x: 11, m2y: -25 }, NU: PuppetPose = { cl: 0, clx: 13, cly: 20, cla: 6, tient: 1, tete: 26, cou: 22 };
const HAUT: PuppetPose = { tient: 1, cl: 0.55, clx: 20, cly: 66, cla: 20 };
/** où sont les barreaux, devant lui (px à l'échelle 1) */
export const GRILLE = 33;
const BARREAUX: PuppetPose = { c1: 1, t1x: GRILLE - 0.5, t1y: 34, a1: 70, o1: 0, c2: 1, t2x: GRILLE, t2y: 27, a2: 70, o2: 0, k1: 0.9, k2: 0.9 };
const anims: Record<string, Anim> = {
  debout: cles(7.2, true, [[0, {}], [1.8, { bx: 0.6, tete: 11, m1x: 5.6 }], [3.6, { dos: 26.5, m2x: 9.6 }], [5.4, { bx: -0.5, tete: 7.5, m1x: 4.6 }]]),
  marche: { duree: CYCLE, boucle: true, vitesse: vitesse(DEMI, 0.62, CYCLE), jeu: marche },
  marche_main: { duree: CYCLE, boucle: true, vitesse: vitesse(DEMI, 0.62, CYCLE), jeu: (t, q) => { marche(t, q); Object.assign(q, TENUE); } },
  debout_main: cles(6, true, [[0, TENUE], [2.6, { bx: 0.4, tete: 14 }], [4.2, { tete: 13 }]]),
  // il salue comme les gardiens saluent : tout le dos, puis la cloche
  incline: cles(4.2, false, [[0, {}], [0.9, { bust: 24, dos: 34, m1y: -30, m2y: -30 }], [1.3, { tete: 48, cou: 34 }], [2.5, { bust: 24, dos: 34, tete: 48, cou: 34 }], [3.7, { bust: 9, dos: 25, tete: 9, cou: 26, m1y: -32.5, m2y: -32 }]]),
  // il pose sa main ouverte sur la tête d'un plus petit, et l'y laisse
  main_tete: cles(9, false, [[0, { c1: 0, vise: 1, vx: -22, vy: -20, a1: 150, o1: 0.35 }], [0.5, { bust: 9 }], [0.72, { c1: 1, vx: -15, vy: 5, a1: 100, o1: 0.6 }], [1, { vx: -4, vy: 6 }], [1.2, { c1: 1, vx: 0, vy: 0, bust: 15, a1: 112, o1: 0.6, tete: 16 }], [1.5, { o1: 0.3 }], [3, { tete: 20 }], [6, { tete: 17 }], [9, { c1: 1, bust: 15 }]], { evts: [{ t: 1.2, nom: 'pose' }], reprise: 3 }),
  // un trait de couteau, court, à hauteur de tête : il appuie, il tire, il souffle dessus
  entaille: cles(3, false, [[0, { c1: 0, vise: 1, t1x: 22, t1y: 38, a1: 90, o1: 0, lame: 1 }], [0.8, { c1: 1, bust: 14, tete: 18, t1x: 22 }], [1.05, { bx: 0 }], [1.35, { bx: -2.4, bust: 12 }], [1.7, { bx: -2.4 }], [2.5, { c1: 1, bx: -1, bust: 12 }], [3, { c1: 0.6, bx: 0, bust: 11 }]], { evts: [{ t: 1.12, nom: 'coupe' }] }),
  // il remonte la couverture jusqu'au menton, la lisse du plat de la main, et reste un instant
  borde: cles(6, false, [
    [0, { c1: 0, c2: 0, t1x: 13, t1y: 14, a1: 130, t2x: 16, t2y: 13, a2: 130, o1: 0.35, o2: 0.35 }], [0.9, { c1: 1, c2: 1, bust: 26, dos: 34, by: 24, o1: 0, o2: 0, tete: 26 }], [1.2, { t1x: 13, t1y: 14, t2x: 16, t2y: 13 }], [2.3, { t1x: 33, t1y: 18.5, t2x: 36, t2y: 17.5, bust: 37 }], [2.7, { o1: 0.1, o2: 0.1 }],
    [3, { t1y: 20, c2: 1, o1: 0.7, bust: 37 }], [4, { t1x: 17, t1y: 17, bust: 28 }], [4.4, { c1: 1, c2: 1, dos: 34, by: 24, tete: 26 }], [5.6, { c1: 0, c2: 0, bust: 9, dos: 25, by: 26.5, tete: 14, o1: 0.35, o2: 0.35 }]], { evts: [{ t: 1.2, nom: 'prend' }, { t: 2.3, nom: 'menton' }] }),
  s_assoit: cles(2, false, [[0, {}], [0.4, { bust: 24, dos: 25, bx: 0 }], [1.3, { by: 17, bx: -8, bust: 22, f1x: 7, f2x: 3 }, 'choc'], [1.9, { ...ASSIS, bust: 7 }]], { evts: [{ t: 1.3, nom: 'assis' }] }),
  assis: cles(6, true, [[0, ASSIS], [2.4, { tete: 12, bust: 8 }], [4.4, { tete: 8, dos: 28.5 }]]),
  // penché sur ce qui dort, une main posée dessus (`lookAt`) ; et peu à peu sa cloche s'incline, il dort aussi
  veille: cles(8, false, [[0, { ...ASSIS, c1: 0, c2: 0, t2x: 5, t2y: 18.5, a2: 120, vise: 1, vx: -4, vy: 9, a1: 120, o1: 0.4 }], [0.5, { c2: 1 }], [1, { c1: 1, vx: -1, vy: 4, bust: 20 }], [1.5, { vx: 0, vy: 0, bust: 25, dos: 32, tete: 20, a1: 108, o1: 0.5 }], [2.1, { o1: 0.25 }], [3.4, { tete: 34, bust: 27 }], [3.7, { tete: 32 }], [6, { tete: 37, bust: 28 }], [8, { c1: 1, c2: 1, vise: 1, vx: 0, vy: 0, tete: 35, bust: 27 }]], { reprise: 3.7 }),
  // à deux mains, il la soulève bien droit, puis la descend sur ses genoux : dessous il y avait un homme
  ote_cloche: cles(3.4, false, [[0, { ...ASSIS, tient: 0, cl: 1, clx: 16, cly: 60, cla: 9 }], [0.8, { tient: 1 }], [1, { cl: 1, dos: 27, tete: 9 }], [1.9, { cl: 0, clx: 16, cly: 61, cla: 10, dos: 20 }], [3, { clx: 13, cly: 20, cla: 6, dos: 27 }], [3.3, { tete: 26, cou: 22, tient: 1 }]], { evts: [{ t: 1, nom: 'leve' }, { t: 3, nom: 'genoux' }] }),
  assis_nu: cles(6, true, [[0, { ...ASSIS, ...NU }], [1.6, { tete: 30 }], [3.4, { tete: 24, bust: 8 }], [4.8, { tete: 27, cla: 5 }]]),
  remet_cloche: cles(3.2, false, [[0, { ...ASSIS, ...NU }], [0.4, { cly: 20, clx: 13 }], [1.6, { clx: 16, cly: 61, cla: 10, dos: 20, tete: 12, cou: 26, cl: 0 }], [2.4, { cl: 1, cla: 9, dos: 27, tete: 9, tient: 1 }, 'choc'], [2.6, { tient: 1 }], [3.2, { tient: 0 }]], { evts: [{ t: 2.4, nom: 'pose' }] }),
  se_leve: cles(2, false, [[0, ASSIS], [0.5, { bust: 30, by: 17, bx: -7 }], [1.5, { by: 26.5, bx: 0, bust: 14, f1x: 7, f2x: 3 }], [2, { bust: 9, dos: 25 }]]),
  // derrière des barreaux, à GRILLE px devant lui. Une main en tient un ; l'autre passe au travers, et montre
  envoie: cles(5, true, [[0, { ...BARREAUX, c1: 1, t1x: 45, t1y: 30, a1: 96, o1: 0.7, bust: 11, tete: 12 }], [2.4, { t1x: 46.4, t1y: 30.8, tete: 15, bust: 12 }], [3.4, { tete: 14 }]]),
  // sur le seuil d'une porte trop basse pour lui (src/puppets/grand_a_la_porte.ts) : sa cloche passe au-dessus du linteau ; il avance d'un pas, elle le cogne et tinte ; alors il plie les genoux, le dos, la nuque, elle descend dans l'ouverture, et il reste là, courbé, à regarder dedans
  a_la_porte: cles(1.6, false, [
    [0, { bx: 0, by: 28, bust: 2, dos: 12, cou: 14, tete: 2, m1x: 4, m1y: -33, m2x: 8, m2y: -33 }], [0.3, { bx: 0, bust: 4, tete: 5 }], [0.44, { bx: 0.6, tete: 7, bust: 5 }], [0.54, { tete: -8, bx: -1.4, bust: 2, dos: 13 }, 'choc'], [0.7, { tete: 4 }],
    [0.62, { by: 27.6, dos: 14, cou: 15 }], [1.08, { bx: -7.6, by: 20, bust: 14, dos: 30, cou: 30, tete: 20 }], [1.22, { tete: 9 }], [1.38, { tete: 15, by: 20.6 }], [1.6, { tete: 12, by: 20.4, bx: -7.6, bust: 13, dos: 29, cou: 30, m1x: 6, m1y: -31, m2x: 12, m2y: -29 }],
  ], { evts: [{ t: 0.46, nom: 'tinte' }], fondu: 0.3 }),
  // les deux poings sur les barreaux ; puis la cloche s'avance, touche le fer, et y reste
  appuie: cles(9, false, [[0, { ...BARREAUX, c1: 0, bust: 9, tete: 9, bx: 0 }], [1, { c1: 1 }], [1.6, { bust: 9, bx: 0, tete: 9 }], [2.6, { bx: 2.4, bust: 13, tete: 13 }], [5.4, { tete: 16, bust: 13.6 }], [9, { bx: 2.4, bust: 13, tete: 13 }]], { evts: [{ t: 2.6, nom: 'touche' }], reprise: 2.6 }),
};

export const geant = humain({
  hauteur: 72, base, anims, gabarit: G, encre: 0.6,
  liens: { pan: { n: 1, l: 20, a: 180, suit: 0, hz: 1.4, z: 0.4 } },
  attaches: c => ({ pan: { o: c.bassin } }),
  preparer(q, i) {
    const k = i.cible; if (k && q.vise! > 0) { q.t1x = mel(q.t1x!, k.u + q.vx! - 10 * q.lame!, q.vise!); /* c'est la pointe du couteau qui arrive là */ q.t1y = mel(q.t1y!, k.v + q.vy!, q.vise!); }
    if (q.tient! > 0) { const [o, a] = ouCloche(corps(q, G, 0.5), q), m = [dans(o, a, 6.5, 5), dans(o, a, 9.5, 4)]; for (const n of [1, 2] as const) { const v = q[`c${n}`]!, t = v + (1 - v) * q.tient!, w = q.tient! / t; q[`c${n}`] = t; q[`t${n}x`] = mel(q[`t${n}x`]!, m[n - 1]!.u, w); q[`t${n}y`] = mel(q[`t${n}y`]!, m[n - 1]!.v, w); q[`a${n}`] = mel(q[`a${n}`]!, a + 20, w); q[`o${n}`] = mel(q[`o${n}`]!, 0.4, w); } }
  },
  volte: { cotes: ['clx', 'cla'], crane: 4.8 },
  points: (c, i) => { const [o, a] = ouCloche(c, i.q); return { main: c.po1, main2: c.po2, tete: c.crane, cloche: o, grave: dans(o, a, 5, 12) }; },
  oeil: c => [dans(c.crane, c.aTete, 2.6, 0.6, c.tf)], dessiner,
});
