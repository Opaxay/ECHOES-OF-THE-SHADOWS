/**
 * LA SOUFFLEUSE. En buste au bord de son trou, une charlotte, les joues gonflées : elle retient son souffle. Devant elle, le texte de la pièce, un gros cahier ouvert : c'est à lui qu'on voit qui elle est.
 * Elle montre avec des découpes de carton la petite image de ce qu'il faudra composer en grand. Tout son jeu tient dans 84 px de large, 40 de haut.
 *
 * De face ; `facing` 1 : la place de ses mains est à droite. Chaque mime commence et finit les mains sous le bord : on peut les enchaîner.
 * `forme` 1 : la moitié est déjà faite en grand. Sa première découpe reste en l'air et ne bouge plus ; l'autre continue de venir.
 * Point 'flamme' : le jour de la fenêtre, quand il est éclairé.
 * `mime_hausse`, `mime_baisse`, `mime_grandit`, `mime_allume` : ce qu'il reste à faire, quand il ne reste qu'une chose.
 * Évènements : 'cran' (le mât d'une lampe passe un cran) ; 'inspire', 'souffle', 'vide' (`souffle`) ; 'cling' (`sonne`) ; 'page' (elle en tourne une) ; 'leve', 'toc' (`mime_deux`, `mime_leve`, `mime_frappe`) ; 'ici' (`ici`, `mime_souffle` : son doigt sur le bord) ; 'perche', 'pose', 'noir' (la petite lampe de `mime_souffle` s'éteint).
 */
import type { PuppetPose } from '../core/types';
import { atelier, borne, bruit, lisse, mel, TAU, type Anim, type Cle } from './pose';
import type { Plume } from './plume';
import { feutre } from './chapeau';
import type { Instant, Personnage } from './personnage';
import { angle, dans, deuxOs, dir, entre, p, va, type P } from './squelette';

/** les figures d'une main, par ordre d'essai */
const FIGURES = ['pan', 'poi', 'ind', 'ouv', 'cad'] as const; type Figure = typeof FIGURES[number];
/**
 * px py pen : le buste, où il se penche · yaw pitch roll : la tête · jo : les joues, 1 pleines ; lev : les lèvres en avant · suit : ce que son regard obéit à lookAt
 * li 1 : le cahier est là, posé devant elle, il la suit ; tp : la page qu'elle tourne, 0 à plat à droite, 1 à plat à gauche ; lg : la ligne qu'elle suit, 0 en haut à gauche .. 1 en bas à droite, et le doigt y est quand dg vaut 1, l'autre main tient la couverture
 * lm 1 : la petite lampe pend à sa seconde main
 * main n : nx ny le poignet · ns sa grandeur · na son inclinaison · nw 1 le bras part de l'épaule, 0 il monte de sous le bord · la figure qu'elle fait est le plus grand des poids :
 * pan un pantin de carton au bout d'une tige, nb ses bras levés · poi le poing · ind l'index · ouv la main ouverte · cad une fenêtre à quatre carreaux, no 1 elle est éclairée
 * ty : la hauteur où sa première découpe s'arrête, quand elle reste · mt 1 : la petite lampe est sur un mât · fx fy fs fb : un pantin planté là, que personne ne bouge ; fs 0, il n'y en a pas ; fc 1, il n'est plus là, il n'en reste que le contour
 */
const main = (n: 1 | 2, o: PuppetPose): PuppetPose => { const r: PuppetPose = {}; for (const k in o) r[n + k] = o[k]!; return r; };
const fig = (n: 1 | 2, f: Figure): PuppetPose => main(n, Object.fromEntries(FIGURES.map(k => [k, k === f ? 1 : 0])));
const base: PuppetPose = {
  px: 0, py: 0, pen: 0, ep: 0, yaw: 0, pitch: 0, roll: 0, jo: 1, lev: 0, suit: 0.2, lampe: 0, lx: 14, ly: 0, feu: 1, ty: 0, mt: 0, fx: 0, fy: 0, fs: 0, fb: 0, fc: 0, rf: 0, ra: 0, trem: 0, vif: 1, rub: 1, li: 1, tp: 0, lg: 0, dg: 0, lm: 0,
  ...main(1, { x: 17, y: 1.4, s: 1, a: -20, w: 1, b: 0, o: 1 }), ...fig(1, 'poi'), ...main(2, { x: -17, y: 1.4, s: 1, a: 20, w: 1, b: 0, o: 1 }), ...fig(2, 'poi'),
};
const { cles } = atelier(base);
/** les deux mains ensemble, chacune de son côté */
const deux = (x: number, y: number, a: number): PuppetPose => ({ '1x': x, '1y': y, '1a': a, '2x': -x, '2y': y, '2a': -a });

/** les mêmes, à côté d'elle, et non devant : ses bras lui cachaient le visage. Ils montent de sous le bord. */
const OFFRE = 15, W0: PuppetPose = { '1w': 0, '2w': 0 }, offre = (x: number, y: number, a: number): PuppetPose => ({ '1x': OFFRE + x, '1y': y, '1a': a, '2x': OFFRE - x, '2y': y, '2a': -a });

// ───────────────────────── JEU ─────────────────────────
/** les mains au bord du trou ; et cachées dessous, avant et après chaque figure */
const BORD = { ...main(1, { x: 17, y: 1.4, s: 1, a: -20, w: 1 }), ...main(2, { x: -17, y: 1.4, s: 1, a: 20, w: 1 }) };
const SOUS1 = main(1, { y: -14 }), SOUS2 = main(2, { y: -14 });
/** elle s'écarte pour laisser la place à ses mains */
const COIN: PuppetPose = { px: -27, pen: -7, yaw: 0.75, roll: -4 };
/** Un mime : elle s'écarte, ses mains jouent, puis elle nous regarde : « tu vois ? » `depart` : où sont ses mains, encore cachées ; `noue` : ce qui se passe ensuite. */
const mime = (duree: number, f1: Figure, f2: Figure, depart: PuppetPose, noue: Cle[], o: Partial<Anim> & { plus?: (t: number, q: PuppetPose) => void } = {}): Anim => cles(duree, true, [
  [0, { ...COIN, pitch: 0, suit: 0.2, ...fig(1, f1), ...fig(2, f2), ...main(1, { w: 0, a: 0, b: 0 }), ...main(2, { w: 0, a: 0, b: 0 }), ...SOUS1, ...SOUS2, ...depart }],
  ...noue,
  [duree - 1.5, { yaw: 0.75, pitch: 0, roll: -4, py: 0 }], [duree - 1.15, { yaw: 0, roll: 3 }], [duree - 0.95, { pitch: 0.35, py: -0.8 }], [duree - 0.7, { pitch: 0, py: 0 }], [duree - 0.4, { yaw: 0.05, roll: 2 }],
], { fondu: 0.45, ...o });
/** Le petit est en l'air, là où il doit être. Le grand, lui, est trop haut (`sens` 1) ou trop bas : on lève, ou on baisse, la lampe sur son mât, et il va de l'autre côté. Un cran, puis l'autre : ils se touchent. */
const mat = (sens: 1 | -1): Anim => {
  const l = (n: number) => 10 + sens * (n - 1) * 7, g = (n: number) => 7 + sens * (2 - n) * 4.6, crans = (n: number): PuppetPose => ({ ly: l(n), '2y': l(n) - 4, '1y': g(n) });
  return cles(8, true, [
    [0, { ...COIN, pitch: 0, suit: 0.2, ...fig(1, 'pan'), ...fig(2, 'poi'), ...main(1, { x: 4, y: -20, s: 1.26, w: 0, a: 0, b: 0 }), ...main(2, { x: 32, y: -20, s: 0.6, w: 0, a: 40 }), lampe: 1, mt: 1, feu: 1, lx: 27, ly: -20, fx: 4, fy: -20, fs: 0.62, fb: 0.1 }],
    [0.4, { fy: -20, '1y': -20, ly: -20, '2y': -20 }], [1, { fy: 28.2 }], [1.3, { ...crans(0), yaw: 0.6 }], [2.2, { ...crans(0), pitch: -0.2, yaw: 1 }],
    [2.45, { ...crans(1), py: 1 }, 'choc'], [3.3, { ...crans(1), py: 0 }], [3.55, { ...crans(2), py: 1.6 }, 'choc'], [3.8, { '1b': 0.1, fb: 0.1, py: 0 }], [4.1, { '1b': 1, fb: 0.8, ep: 1.4 }], [5.4, { '1b': 1, fb: 0.8, yaw: 0.75 }], [5.7, { '1b': 0.1, fb: 0.1, yaw: 0, roll: 3, ep: 0 }], [6, { pitch: 0.35 }], [6.3, { pitch: 0 }],
    [6.9, { ...crans(2), fy: 28.2, roll: 0 }], [7.6, { fy: -20, '1y': -20, ly: -20, '2y': -20, yaw: 0.5 }],
  ], { fondu: 0.45, evts: [{ t: 2.4, nom: 'cran' }, { t: 3.5, nom: 'cran' }] });
};
/** le petit pas d'un bonhomme : il se dandine d'autant plus qu'il avance vite */
const dandine = (q: PuppetPose, n: 1 | 2, t: number, k: number) => { q[n + 'a'] = q[n + 'a']! + 9 * k * Math.sin(t * 9); q[n + 'y'] = q[n + 'y']! + 1.6 * k * Math.abs(Math.sin(t * 9)) * q[n + 's']!; };

/** La petite lampe au bout du bras, haut, bas, trois fois, vers ceux de gauche ; `t` : quand. */
const lever = (t: number): Cle[] => {
  const bas: PuppetPose = { '2x': -21, '2y': 15.4, '2a': 6 }, haut: PuppetPose = { '2x': -20.6, '2y': 28, '2a': -4 }, l: Cle[] = [[t, { ...BORD, ...fig(1, 'poi'), ...fig(2, 'poi'), lampe: 1, lm: 1, feu: 1, '2y': -16, '2x': -19, yaw: 0, roll: 0, pen: 0, px: 2, pitch: 0, dg: 0 }], [t + 0.7, { ...bas, yaw: -1 }]];
  for (const n of [0, 1, 2]) { const u = t + 0.95 + n * 1.05; l.push([u, { ...bas, pen: 0, pitch: 0 }], [u + 0.3, { ...haut, pen: 4, pitch: -0.35 }, 'choc'], [u + 0.62, { ...haut, pen: 4, pitch: -0.3 }]); }
  return [...l, [t + 4.2, { ...bas, pen: 0, pitch: 0, yaw: -1 }], [t + 4.7, { '2x': -19, '2y': -16, yaw: 0, px: 0 }], [t + 4.9, { ...main(2, { x: -17, y: -16, a: 20 }), lampe: 1, lm: 1 }], [t + 4.92, { lampe: 0, lm: 0 }], [t + 5.2, main(2, { x: -17, y: 1.4, a: 20 })]];
};
/** Le poing, trois fois, vers ceux de droite : le bras part de loin, et s'arrête net. */
const frapper = (t: number): Cle[] => {
  const loin: PuppetPose = { '1x': 15, '1y': 18, '1a': 34, pen: -5 }, la: PuppetPose = { '1x': 27, '1y': 16, '1a': 78, pen: 4 }, l: Cle[] = [[t, { ...BORD, ...fig(1, 'poi'), ...fig(2, 'poi'), lampe: 0, lm: 0, yaw: 0, roll: 0, pen: 0, px: 0, pitch: 0, dg: 0 }], [t + 0.6, { ...loin, yaw: 1, px: -3 }]];
  for (const n of [0, 1, 2]) { const u = t + 0.95 + n * 1.05; l.push([u, { ...loin }], [u + 0.16, { ...la }, 'choc'], [u + 0.42, { ...la }]); }
  return [...l, [t + 4.2, { ...loin, pen: 0, yaw: 1 }], [t + 4.9, { '1x': 17, '1y': 1.4, '1a': -20, yaw: 0, px: 0, pen: 0 }]];
};
const LEVE = (t: number) => [0, 1, 2].map(n => ({ t: t + 1.2 + n * 1.05, nom: 'leve' })), TOC = (t: number) => [0, 1, 2].map(n => ({ t: t + 1.1 + n * 1.05, nom: 'toc' }));

const anims: Record<string, Anim> = {
  // Elle attend, et elle suit le texte du doigt : une ligne, une autre ; les joues tremblent, elle lève les yeux vers toi. Au bas de la page, elle tourne.
  retient: cles(10, true, [
    [0, { suit: 0.25, ...BORD, ...fig(1, 'ind'), ep: 0, pitch: 0.5, yaw: -0.3, dg: 1, lg: 0, tp: 0 }], [1.4, { lg: 0.215, yaw: 0.25, ep: 0.8, jo: 1 }, 'lin'], [1.8, { lg: 0.25, yaw: -0.3 }], [3.2, { lg: 0.465, yaw: 0.25 }, 'lin'], [3.6, { lg: 0.5 }],
    // elle a cru que c'était toi
    [2.6, { jo: 1.12, ep: 1.6, trem: 0 }], [3.7, { suit: 0.25, pitch: 0.5 }], [4, { suit: 1, pitch: -0.05, trem: 0.8, roll: 2 }], [4.9, { suit: 1, pitch: -0.05, trem: 0.8, lg: 0.5 }], [5.3, { suit: 0.25, pitch: 0.5, jo: 0.96, ep: 0, trem: 0, yaw: -0.1 }], [6.1, { lg: 0.715, yaw: 0.45, roll: -2, jo: 1 }, 'lin'], [6.5, { lg: 0.75, yaw: 0 }], [7.7, { lg: 0.965, yaw: 0.45 }, 'lin'],
    [7.8, { dg: 1 }], [8.15, { dg: 0, tp: 0, lg: 0.99 }], [8.95, { tp: 1, yaw: -0.4, pitch: 0.35 }], [9.1, { lg: 0 }], [9.4, { dg: 0 }], [10, { yaw: -0.3, pitch: 0.5, roll: 0, dg: 1 }],
  ], { fondu: 0.5, evts: [{ t: 8.25, nom: 'page' }], plus: (t, q) => { if (t > 9) q.tp = 0; } }),
  // Il cherche ses mots. Elle les lui souffle sans un bruit, les lèvres bien en avant, le doigt sur la ligne.
  souffle_texte: cles(4.2, true, [
    [0, { suit: 0, ...BORD, ...fig(1, 'ind'), dg: 1, lg: 0.24, pitch: 0.45, yaw: -0.2, lev: 0 }], [0.5, { lg: 0.3, pitch: 0.45 }], [0.9, { pitch: -0.5, yaw: -0.95, pen: -3, ep: 1.4 }], [3.3, { pitch: -0.5, yaw: -0.95, pen: -3, ep: 1.2, lg: 0.3 }], [3.8, { pitch: 0.4, yaw: -0.2, pen: 0, ep: 0, lg: 0.24 }],
  ], { fondu: 0.35, plus: (t, q) => { const k = lisse(0.95, 1.1, t) * (1 - lisse(3.1, 3.3, t)), v = Math.max(0, Math.sin((t - 1) * 8.4)) * (0.6 + 0.4 * Math.abs(Math.sin((t - 1) * 2.3))); q.lev = k * v; q.jo = q.jo! - 0.34 * k * v; } }),
  // Une clochette qu'on ne voit pas. Puis un doigt sur les lèvres, de profil pour qu'il se découpe : tout le monde se tait.
  sonne: cles(6, false, [
    [0, { ...BORD, ...fig(1, 'poi') }], [0.6, { '1x': 19, '1y': 20, '1a': 0, yaw: 0.5 }], [0.8, { '1a': -26, '1x': 17 }], [1, { '1a': 26, '1x': 22 }], [1.2, { '1a': -26, '1x': 17 }], [1.4, { '1a': 26, '1x': 22 }], [1.6, { '1a': -20, '1x': 17.4 }], [1.8, { '1a': 14, '1x': 21 }], [2.1, { '1a': 0, '1x': 19, '1y': 20, roll: 4 }], [2.9, { '1x': 19, '1y': 19, yaw: 0.4, ...fig(1, 'poi') }],
    [3.1, fig(1, 'ind')], [3.7, { '1x': 17, '1y': 12.4, '1a': 0, yaw: 0.85, roll: 0, pitch: 0.1, ep: 0, lev: 0.3 }], [4, { ep: 1.4, '1x': 15.6, '1y': 12.8 }], [6, { '1x': 15.6, '1y': 12.8, '1a': -4, yaw: 0.85, pitch: 0, ep: 1, lev: 0.3 }],
  ], { reprise: 4, fondu: 0.4, evts: [{ t: 0.9, nom: 'cling' }, { t: 1.3, nom: 'cling' }, { t: 1.7, nom: 'cling' }] }),

  // Un petit, avec un chapeau à plume. Et puis il n'est plus là : on ne voit que sa place, son contour, et rien dedans. Son doigt la montre, deux fois. Où est-il ? (le petit : 1 s ; la place vide : 2,9 à 7,6 s)
  mime_petit: cles(8.6, true, [
    [0, { ...COIN, pitch: 0, suit: 0.2, ...fig(1, 'pan'), ...fig(2, 'ind'), ...main(1, { x: 8, y: -24, s: 1.24, w: 0, a: 0, b: 0 }), ...main(2, { x: 40, y: -20, w: 0, a: -74 }), fx: 8, fy: 5, fs: 0, fb: 0, fc: 1 }],
    [0.4, { '1y': -24 }], [0.95, { '1y': 5.8 }], [1.15, { '1y': 5 }], [1.4, { '1b': 0, yaw: 0.75 }], [1.62, { '1b': 1 }], [1.9, { '1b': 0.1 }], [2.12, { '1b': 1 }], [2.4, { '1b': 0 }], [2.5, { fs: 0 }], [2.52, { fs: 1.24 }], [2.6, { '1y': 5 }], [2.95, { '1y': -24 }],
    [2.9, { roll: -4, ep: 0, py: 0 }], [3.2, { py: 1.6, ep: 1.6, roll: 3, yaw: 0.9 }],
    [3.5, { '2x': 40, '2y': -20 }], [3.9, { '2x': 36, '2y': 15 }], [4.2, { '2x': 29 }, 'choc'], [4.45, { '2x': 34 }], [4.7, { '2x': 29 }, 'choc'], [5.1, { '2x': 33, '2y': 15 }], [5.5, { '2x': 40, '2y': -20 }],
    [5.2, { yaw: 0.8, ep: 1.6 }], [5.6, { yaw: 0, roll: 8, pitch: -0.2, ep: 2.6 }], [6.3, { roll: -7 }], [7.1, { roll: -6, ep: 2, yaw: 0, pitch: -0.1 }], [7.6, { fs: 1.24, ep: 0 }], [7.62, { fs: 0 }], [7.9, { yaw: 0.3, roll: 0 }],
  ], { fondu: 0.45 }),
  // Un grand se présente. Un petit arrive en trois bonds, le regarde d'en bas, et grimpe. Ils restent là, l'un sur l'autre, longtemps.
  mime_epaules: mime(11, 'pan', 'pan', { '1x': 9, '1s': 1.26, '2x': 34, '2s': 0.62, ty: 7 }, [
    [0.5, SOUS1], [1.05, { '1y': 7.6, '1b': 0.2 }], [1.25, { '1y': 7 }], [1.5, { '1a': 9 }], [1.8, { '1a': 0 }],
    [1.6, SOUS2], [1.95, { '2y': 4, '2x': 34 }], [2.1, { '2x': 34, '2y': 4 }], [2.25, { '2y': 8, '2x': 31 }], [2.4, { '2y': 4, '2x': 28 }], [2.55, { '2y': 8, '2x': 26 }], [2.7, { '2y': 4, '2x': 24, '2a': 0 }],
    // l'un regarde en haut, l'autre en bas
    [3, { '2a': -14, '1a': 0, '1b': 0.2 }], [3.2, { '1a': 12, '1b': 0 }], [3.6, { '2y': 4, '2x': 24, '2a': -14 }], [3.75, { '2y': 2.6, '1a': 12 }], [4.05, { '2x': 18, '2y': 24, '2a': 4 }], [4.35, { '2x': 9, '2y': 34.2, '1a': 0, '1y': 7 }], [4.5, { '2y': 32.2, '2a': 0, '1y': 6, '1b': 0.7 }], [4.8, { '1y': 7, '2y': 33, '2b': 0 }], [5.1, { '1b': 1, '2b': 0.7 }], [6.4, { '1b': 1, '2b': 0.7 }], [6.8, { '1b': 0.1, '2b': 0.1 }],
    [9.2, { '1y': 7, '2y': 33, '2x': 9, '1b': 0.1, '2b': 0.1, '1a': 0, '2a': 0 }], [9.9, { '1y': 7, '2y': 33, '2x': 9 }], [10.55, { ...SOUS1, ...SOUS2, '2x': 9 }], [10.6, { '2x': 10 }],
  ], { evts: [{ t: 4.45, nom: 'perche' }], plus: (t, q) => { const k = lisse(5, 5.4, t) * (1 - lisse(6.3, 6.7, t)), a = 5 * k * Math.sin((t - 5) * 5); q['1a'] = q['1a']! + a; q['2a'] = q['2a']! + a; q['2x'] = q['2x']! + a * 0.24; } }),

  // Côte à côte. Le petit s'en va, de plus en plus petit. Il se retourne une fois. Il est tout petit, là-bas, et il y reste. Puis il n'y en a plus qu'un.
  mime_perdu: mime(11.4, 'pan', 'pan', { '1x': 2, '1s': 1.12, '2x': 16.6, '2s': 0.7, ty: 7 }, [
    [0.5, { ...SOUS1, ...SOUS2 }], [1.05, { '1y': 7.6, '2y': 4.8, '1b': 0.2 }], [1.3, { '1y': 7, '2y': 4.4 }], [1.7, { '1a': 7, '2a': -7 }], [2.2, { '1a': 0, '2a': 0, '2x': 16.6, '2s': 0.7, '2y': 4.4 }],
    [3.6, { '2x': 26, '2s': 0.52, '2y': 7 }], [3.9, { '2x': 26.6, '2s': 0.51, '2b': 0 }], [4.2, { '2b': 1 }], [4.5, { '2b': 0, '2x': 27, '2s': 0.5, '2y': 7 }], [5.7, { '2x': 32, '2s': 0.4, '2y': 9 }], [7.8, { '2x': 32.4, '2s': 0.4, '2y': 9 }], [9, { '2x': 40, '2s': 0.16, '2y': 10 }], [9.3, { '2x': 43, '2s': 0.1 }], [10.6, { '2x': 43, '2s': 0.1, '2y': 10 }],
    [3.4, { '1a': 0 }], [4.4, { '1a': 6 }], [5.8, { '1a': 9, '1b': 0.2 }], [9, { '1a': 9, '1b': 0.2 }], [9.4, { '1b': 1, '1a': 14, roll: -9, pitch: 0.3 }], [10.2, { '1a': 9, '1b': 0, '1y': 6.4 }], [10.5, { '1a': 9, '1y': 6.2 }], [11, { ...SOUS1, ...SOUS2 }], [11.4, { '1a': 0 }],
  ], { plus: (t, q) => { const k = lisse(2.2, 2.5, t) * (1 - lisse(3.6, 3.8, t)) + lisse(4.5, 4.8, t) * (1 - lisse(5.6, 5.8, t)) + lisse(7.8, 8, t) * (1 - lisse(9, 9.2, t)); dandine(q, 2, t, k); } }),

  // Une fenêtre, noire. Elle approche quelque chose par derrière ; dedans, ça s'allume, et ça brûle.
  mime_fenetre: mime(10.4, 'cad', 'poi', { '1x': 15, '1s': 1.34, '1o': 0, '2x': 15, '2s': 0.8, ty: 4 }, [
    [0.5, SOUS1], [1.1, { '1y': 5 }], [1.4, { '1y': 4, '1o': 0 }], [1.9, { pen: -9, roll: -10 }], [2.4, { '1o': 0 }], [2.7, { '1o': 1, py: 0 }], [2.95, { py: 2, roll: 2, ep: 1.6, pitch: -0.2 }], [3.6, { py: 0, ep: 0.6 }],
    [8.6, { '1y': 4, '1o': 1, roll: -4 }], [8.9, { '1o': 0 }], [9.2, { '1y': 4 }], [9.9, { ...SOUS1, '1o': 0 }],
  ], { evts: [{ t: 2.5, nom: 'allume' }] }),

  mime_hausse: mat(1),
  mime_baisse: mat(-1),
  // La fenêtre, loin, toute petite : un doigt dessus. Puis elle le tire vers nous, une fois, deux fois ; et la fenêtre est grande.
  mime_grandit: cles(7.6, true, [
    [0, { ...COIN, pitch: 0, suit: 0.2, ...fig(1, 'cad'), ...fig(2, 'ind'), ...main(1, { x: 15, y: -20, s: 0.52, w: 0, a: 0, o: 0 }), ...main(2, { x: 36, y: -20, w: 0, a: -74 }) }],
    [0.4, { '1y': -20, '2y': -20 }], [1, { '1y': 14 }], [1.3, { '2y': 20, '2x': 42 }], [1.55, { '2x': 37 }, 'choc'], [1.75, { '2x': 41 }], [1.95, { '2x': 37, pitch: 0.1 }, 'choc'], [2.3, { '2x': 41, '2y': 20 }], [2.7, { '2y': -20, '2x': 40 }],
    [2.6, { '1s': 0.52, '1y': 14, px: -27, pen: -7 }], [3.1, { '1s': 0.9, '1y': 9, px: -29, pen: -10 }, 'choc'], [3.6, { '1s': 0.9, '1y': 9 }], [4.1, { '1s': 1.34, '1y': 4, px: -31, pen: -13, ep: 1.4 }, 'choc'], [4.6, { px: -28, pen: -8, ep: 0, yaw: 0.75 }], [5.2, { yaw: 0, roll: 3 }], [5.5, { pitch: 0.35 }], [5.8, { pitch: 0 }], [6.4, { '1s': 1.34, '1y': 4 }], [7.2, { '1y': -20, yaw: 0.5, roll: 0, px: -27, pen: -7 }], [7.25, { '1s': 1.34 }], [7.3, { '1s': 0.52 }],
  ], { fondu: 0.45 }),
  // Il est là, entier, et noir. Une lampe arrive par le côté, passe derrière, monte sur son mât jusqu'à la fenêtre : tout s'allume. Elle repart, et il fait noir.
  mime_allume: cles(7.4, true, [
    [0, { ...COIN, pitch: 0, suit: 0.2, ...fig(1, 'cad'), ...fig(2, 'poi'), ...main(1, { x: 13, y: 4, s: 1.34, w: 0, a: 0, o: 0 }), ...main(2, { x: 44, y: -20, s: 0.9, w: 0, a: 0 }), lampe: 1, mt: 1, feu: 1, lx: 44, ly: -20 }],
    [0.9, { ly: 1, '2y': -6, lx: 44, '2x': 44, yaw: 0.9 }], [1.3, { lx: 44, '2x': 44 }], [2.2, { lx: 13, '2x': 13, yaw: 0.6 }], [2.5, { ly: 1, '2y': -6 }], [2.75, { ly: 7, '2y': 0 }, 'choc'], [3.1, { ly: 7, '2y': 0, '1o': 0 }], [3.35, { ly: 13, '2y': 6 }, 'choc'], [3.4, { '1o': 0 }], [3.6, { '1o': 1, py: 2, roll: 2, ep: 1.6, pitch: -0.2 }], [4.2, { py: 0, ep: 0.6, pitch: 0 }],
    [5.6, { '1o': 1, ly: 13, '2y': 6, lx: 13, '2x': 13, roll: -4 }], [5.9, { '1o': 0 }], [6, { ly: 13 }], [6.3, { ly: 1, '2y': -6, lx: 13, '2x': 13 }], [7, { lx: 44, '2x': 44, ly: 1, '2y': -6 }], [7.3, { ly: -20, '2y': -20, '1y': 4, '1o': 0, yaw: 0.75 }],
  ], { fondu: 0.45, evts: [{ t: 2.7, nom: 'cran' }, { t: 3.3, nom: 'cran' }] }),

  // Comme sur la grande toile, de gauche à droite : l'homme, sa place à lui, vide, et la fenêtre qui brûle. Un point naît entre les deux. Il n'en bouge pas : il grandit, il grandit encore. Et l'homme lève les bras.
  mime_revient: mime(10.6, 'cad', 'pan', { '1x': 29, '1s': 0.66, '1o': 0, '2x': 10.5, '2s': 0.16, ty: 6, px: -31, pen: -10, fx: -7, fy: -20, fs: 1.02, fb: 0 }, [
    [0.4, { fy: -20 }], [0.5, SOUS1], [0.95, { fy: 5.6 }], [1.1, { '1y': 6.6 }], [1.15, { fy: 5 }], [1.3, { '1y': 6 }], [1.5, { '1o': 1 }], [1.7, { ...SOUS2, '2s': 0.16 }], [2.1, { '2y': 5, '2s': 0.16, '2x': 10.5 }], [3, { '2s': 0.2, '2y': 5 }], [4.2, { '2s': 0.46, '2y': 5 }], [4.9, { '2s': 0.48, '2y': 5 }], [6.4, { '2s': 0.84, '2y': 5 }], [6.8, { '2s': 0.82, '2y': 5, '2x': 10.5 }],
    [5, { roll: -4, py: 0 }], [6.6, { roll: -9, py: 1.6, ep: 1.4 }], [6.9, { fb: 0, '2b': 0 }], [7.3, { fb: 1, '2b': 1 }], [9.3, { '1y': 6, '1o': 1, '2y': 5, '2b': 1, fb: 1, fy: 5, ep: 0 }], [9.95, { ...SOUS1, ...SOUS2, '1o': 0.2, '2s': 0.82, fy: -20, fb: 0.2 }],
  ], { plus: (t, q) => dandine(q, 2, t * 0.8, 0.5 * lisse(1.9, 2.3, t) * (1 - lisse(6.4, 6.8, t))) }),

  // À ceux de gauche, on lève sa lampe, une, deux, trois fois. À ceux de droite, on frappe : un, deux, trois.
  mime_deux: cles(11, true, [...lever(0), ...frapper(5.2), [10.4, { pitch: 0 }], [10.6, { pitch: 0.3 }], [10.8, { pitch: 0 }]], { fondu: 0.45, evts: [...LEVE(0), ...TOC(5.2)] }),
  // Il ne manque plus que ceux de gauche ; plus que ceux de droite.
  mime_leve: cles(5.8, true, lever(0), { fondu: 0.45, evts: LEVE(0) }),
  mime_frappe: cles(5.8, true, frapper(0), { fondu: 0.45, evts: TOC(0) }),

  // Donne. Elle s'enfonce, elle lève vers le bord deux mains vides, en coupe, une fois, deux fois. Elles redescendent, et remontent avec une petite lampe, juste là, au-dessus de sa tête. Elle gonfle encore les joues.
  mime_souffle: cles(9, true, [
    [0, { ...BORD, ...fig(1, 'ouv'), ...fig(2, 'ouv'), suit: 0.2, yaw: 0.6, pitch: -0.2, pen: -5, px: -20, roll: -3, ...W0, lampe: 0, lm: 0, feu: 1, lx: OFFRE, ly: -18, li: 0, dg: 0, lev: 0, jo: 1.1, py: 0 }],
    [0.7, { ...offre(13, 13, 12), py: 0 }], [1.2, { ...offre(7.4, 29, -14), py: 0, pitch: -0.6, suit: 0.2 }, 'choc'], [1.7, { ...offre(8, 27.6, -10), pitch: -0.6 }], [2.1, { ...offre(10, 20, 4), py: 0, pitch: -0.1 }], [2.5, { ...offre(7.4, 29.6, -14), py: 0, pitch: -0.6 }, 'choc'], [3.5, { ...offre(7.8, 28.6, -12), py: 0, pitch: -0.5, suit: 0.2 }],
    [4.1, { ...offre(5.4, -20, 0), ...fig(1, 'ouv'), ...fig(2, 'ouv'), lampe: 0, py: 0, suit: 0 }], [4.12, { ...fig(1, 'poi'), ...fig(2, 'poi'), lampe: 1, ly: -18 }], [4.2, { ...offre(5.4, -20, 0), ly: -18 }],
    [5, { ...offre(5.4, 23.4, 0), ly: 25.4, py: -1, pitch: -0.8, ep: 1 }], [5.2, { ...offre(5.4, 22.4, 0), ly: 24.4, py: -1 }, 'choc'], [5.8, { jo: 1.1, trem: 0 }], [6.3, { jo: 1.36, trem: 0.6, roll: -1 }], [7.6, { ...offre(5.4, 22.4, 0), ly: 24.4, py: -1, jo: 1.36, trem: 0.6, pitch: -0.8, roll: -2 }],
    [8.3, { ...offre(5.4, -20, 0), ...fig(1, 'poi'), ...fig(2, 'poi'), lampe: 1, ly: -18, py: -1, pitch: 0, jo: 1.1, trem: 0, roll: -3, ep: 0 }], [8.32, { ...fig(1, 'ouv'), ...fig(2, 'ouv'), lampe: 0 }], [8.5, { suit: 0.2 }],
  ], { fondu: 0.45, evts: [{ t: 1.2, nom: 'tend' }, { t: 2.5, nom: 'tend' }, { t: 5.2, nom: 'ici' }] }),
  // Pas là : ici ! Son doigt, sur le bord, juste au-dessus d'elle.
  ici: cles(2.6, false, [
    [0, { ...BORD, ...fig(1, 'ind'), ...fig(2, 'ouv'), li: 0, dg: 0 }], [0.3, { '1x': 15, '1y': 18, '1a': 18, yaw: 0.2 }], [1, { '1x': 11.4, '1y': 21, '1a': -4, yaw: 0.2, pitch: -0.75, ep: 1.6, '2x': -17, '2y': 14, '2a': -14 }], [1.15, { '1y': 26.4 }, 'choc'], [1.4, { '1y': 22 }], [1.55, { '1y': 26.4 }, 'choc'], [1.8, { '1y': 22 }], [1.95, { '1y': 26.4 }, 'choc'], [2.6, { '1x': 11.4, '1y': 26, '1a': -4, yaw: 0.2, pitch: -0.75, ep: 1.6, '2x': -17, '2y': 14, '2a': -14 }],
  ], { fondu: 0.3, evts: [{ t: 1.15, nom: 'ici' }, { t: 1.55, nom: 'ici' }, { t: 1.95, nom: 'ici' }] }),

  // Pas encore. Le doigt, la tête, et les yeux qui supplient un peu.
  non: cles(1.9, false, [
    [0, { ...BORD, ...fig(1, 'ind') }], [0.3, { '1x': 17, '1y': 17, '1a': 14, yaw: 0.5 }], [0.5, { yaw: -0.6, '1a': -14 }], [0.75, { yaw: 0.6, '1a': 16 }], [1, { yaw: -0.5, '1a': -12 }], [1.3, { yaw: 0, '1a': 4 }], [1.9, { yaw: 0, '1x': 17, '1y': 16.6, '1a': 2, roll: 3 }],
  ], { fondu: 0.28 }),
  // Oui ! Elle a failli tout lâcher.
  oui: cles(1.9, false, [
    [0, { ...BORD, ...fig(1, 'poi'), ...fig(2, 'poi') }], [0.18, { py: -2.4, pitch: 0.5, ep: -1 }], [0.4, { py: 2.6, pitch: -0.4, ep: 2.4, '1x': 15, '1y': 19, '2x': -15, '2y': 19, '1a': 10, '2a': -10, jo: 1.16 }], [0.6, { py: 0.6, pitch: 0.3 }], [0.8, { py: 2.4, pitch: -0.3, '1y': 20, '2y': 20 }], [1.05, { py: 0, pitch: 0.2, '1y': 17, '2y': 17 }], [1.3, { jo: 1 }], [1.9, { py: 0, pitch: 0, ep: 0.6, '1x': 14, '1y': 16, '2x': -14, '2y': 16, '1a': 6, '2a': -6 }],
  ], { fondu: 0.24 }),

  // Elle regarde la lampe. Elle nous regarde. Mille ans. Et puis elle souffle.
  souffle: cles(8.4, false, [
    [0, { li: 0, ...BORD, ...fig(1, 'poi'), ...fig(2, 'poi'), suit: 0 }], [0.7, { yaw: 1, pitch: 0.2 }], [1.7, { yaw: 1, pen: 2 }], [2.3, { yaw: 0, roll: -3, pen: 0 }], [3.1, { yaw: 0, roll: -4, trem: 0 }], [3.3, { trem: 0.6 }], [3.7, { yaw: 0.9, roll: 0, trem: 0.5 }],
    [4, { pen: 0, ep: 0, jo: 1 }], [4.7, { pen: -9, ep: 3.4, jo: 1.3, pitch: -0.5, py: 1.6, lev: 0 }], [4.9, { pen: -10, trem: 0.9 }], [5.15, { pen: 9, lev: 1, pitch: 0.2, jo: 1.24, trem: 0 }], [5.4, { ep: 3 }],
    // tout l'air s'en va, longtemps ; les joues, les épaules, puis le dos
    [6.7, { jo: 0.2, lev: 1, pen: 13, ep: -1 }], [7, { jo: 0, lev: 0.6, py: -1.6, yaw: 1 }], [7.5, { lev: 0, pen: 11, ep: -2.4, py: -2.6 }], [8.4, { pen: 6, yaw: 0.5, pitch: 0.4, ep: -2.4, py: -2.4, jo: 0, trem: 0 }],
  ], { fondu: 0.6, evts: [{ t: 4.1, nom: 'inspire' }, { t: 5.1, nom: 'souffle' }, { t: 7, nom: 'vide' }] }),
  // Les joues sont plates. Elle les touche, pour être sûre. Elle respire, comme si c'était un plat rare.
  soulagee: cles(8, false, [
    [0, { li: 0, ...BORD, ...fig(1, 'ouv'), ...fig(2, 'poi'), jo: 0, ep: -2.4, suit: 0.3, rf: 0.2, ra: 1.8 }], [0.8, { '1x': 9, '1y': 8, '1a': -24 }], [1.4, { '1x': 7, '1y': 9.4, '1a': -20, roll: 6 }], [2.4, { '1x': 7.4, '1y': 9 }], [3.2, { '1x': 6, '1y': 4.4, '1a': -52, roll: 0 }], [4.4, { pitch: -0.4, roll: -3 }], [6, { pitch: -0.3 }], [7, { pitch: 0, roll: 2 }], [8, { '1x': 6, '1y': 4.4, '1a': -52, jo: 0, ep: -2.4, pitch: -0.1, roll: 0, suit: 0.3, rf: 0.2, ra: 1.8 }],
  ], { reprise: 3.2, fondu: 0.8 }),
  // La tête descend sur l'épaule. Il n'y a plus rien à retenir.
  s_efface: cles(5, false, [
    [0, { li: 0, ...BORD, ...fig(1, 'poi'), ...fig(2, 'poi'), jo: 0, ep: -2.4, rf: 0.14, ra: 1.4 }], [1.4, { roll: 7, pitch: 0.2 }], [3, { roll: 13, pitch: 0.5, py: -2, ep: -3 }], [5, { roll: 15, pitch: 0.6, py: -4, ep: -3.4, jo: 0, rf: 0.14, ra: 0.6 }],
  ], { fondu: 1.2 }),
};

// ───────────────────────── COUPE ─────────────────────────
interface Main { m: P; c: P; a: number; s: number; w: number; f: Figure; b: number; o: number; e: P; /** la grande lampe, quand elle passe derrière cette figure : son pied, depuis le poignet */ lampe?: P }
interface Corps { /** le cahier : le bas de sa pliure */ li: P; lampe: P; sol: P; cou: P; o: P; r: number; yaw: number; pitch: number; ep: P[]; mains: Main[]; ruban: P[] }
type Trait = (x: number, y: number) => P;
const H = 9.4;

/** le chapeau d'une figure de carton : raide, la plume découpée avec le reste. `feutre` prend ses rayons en px : la plume suit la grandeur de la figure */
const PLUMET: readonly (readonly [number, number])[] = [[-2, 17], [-2.6, 20], [-4.6, 22], [-7.2, 21.8], [-9, 20]];
const panache = (pl: Plume, h: Trait, s: number) => feutre(pl, (x, y) => h(x / s, 15 + y / s), PLUMET.map(([x, y]) => h(x, y)), 0.62 * s);

/** le contour du petit de carton, plume comprise : c'est sa place, et il n'y est pas. En tirets : un trait plein, c'est encore quelqu'un */
const CONTOUR: readonly (readonly [number, number])[] = [[-3.4, -1.6], [-3, 2], [-6.4, 2], [-6.8, 4], [-4.8, 8.8], [-2.6, 10.2], [-3.8, 12.4], [-3.4, 14.2], [-6.6, 14], [-6.4, 15.8], [-3, 16], [-3.2, 18.4], [-6.6, 19.4], [-10.4, 18.6], [-10.2, 21.2], [-6.8, 23.6], [-3, 23], [-0.6, 20.8], [1.8, 20], [2.8, 16.4], [6.8, 17], [6.6, 15], [3.4, 14.2], [3.8, 12.4], [2.6, 10.2], [4.8, 8.8], [6.8, 4], [6.4, 2], [3, 2], [3.4, -1.6]];
function contour(pl: Plume, h: Trait) {
  const TIRET = 2.7, VIDE = 1.7; let d = 0; for (let n = 1; n <= CONTOUR.length; n++) { const [x0, y0] = CONTOUR[n - 1]!, [x1, y1] = CONTOUR[n % CONTOUR.length]!, l = Math.hypot(x1 - x0, y1 - y0), a = (k: number) => h(x0 + (x1 - x0) * k, y0 + (y1 - y0) * k); for (let u = 0; u < l;) { const f = d % (TIRET + VIDE), plein = f < TIRET, r = Math.min(l - u, (plein ? TIRET : TIRET + VIDE) - f + 1e-4); if (plein) pl.membre(a(u / l), 0.62, a((u + r) / l), 0.62); u += r; d += r; } }
}

/** une main dans la figure qu'elle fait ; `h` : son repère, l'origine au poignet */
const FAIRE: Record<Figure, (pl: Plume, h: Trait, m: Main) => void> = {
  // le même pantin qu'en grand, coiffé du même chapeau à plume, le grand comme le petit : une grosse tête, les épaules, les bras le long du corps, deux pieds ; et la tige qui le tient
  pan(pl, h, { s, b }) {
    for (const x of [-1, 1]) { pl.membre(h(1.5 * x, 3.4), 1.25 * s, h(1.7 * x, -0.4), 1.1 * s); pl.membre(h(1.4 * x, -0.9), 0.95 * s, h(3 * x, -1), 0.8 * s); }
    pl.plein([h(-2.9, 2), h(-3, 5), h(-4, 8.4), h(-2.4, 9.8), h(2.4, 9.8), h(4, 8.4), h(3, 5), h(2.9, 2)], 110); pl.rond(h(0, 13), 3.4 * s, 130); pl.membre(h(0, 9), 1.5 * s, h(0, 11), 1.4 * s);
    panache(pl, h, s);
    for (const x of [-1, 1]) pl.membre(h(3.6 * x, 8.4), 1.35 * s, h((5.4 + 1.6 * b) * x, 2.6 + 9.6 * b), 1.5 * s);
  },
  poi(pl, h, { s }) { pl.plein([h(-2, -1), h(-3.2, 1.4), h(-3, 4.8), h(-1.4, 6), h(2.2, 5.8), h(3.4, 4), h(3.2, 1.2), h(2, -1)], 90); for (const x of [-1.4, 0.3, 2]) pl.ajour(h(x, 4.4), 90 * s); },
  ind(pl, h, { s }) { FAIRE.poi(pl, h, { s } as Main); pl.membre(h(-1.2, 4), 1.15 * s, h(-1.4, 11.6), 0.85 * s, 100); pl.membre(h(-2.2, 1.6), 1.1 * s, h(-5.4, 4.6), 0.85 * s); },
  ouv(pl, h, { s }) { pl.plein([h(-2, -1), h(-2.9, 4), h(2.9, 4), h(2, -1)], 80); for (const [x, u, v] of [[-2.2, -4, 9], [-0.8, -1.4, 10.8], [0.8, 1.2, 10.8], [2.2, 3.6, 9.2]] as const) pl.membre(h(x, 3.4), 0.95 * s, h(u, v), 0.75 * s); pl.membre(h(-2, 1), 1.1 * s, h(-5.6, 4.4), 0.8 * s); },
  // LA FENÊTRE, celle de la grande toile : quatre carreaux, un linteau, un rebord, deux volets ouverts, et une petite lampe posée dedans. La croisée se voit même éteinte : sans elle, une boîte et une flamme, c'est un four
  cad(pl, h, { o, s, lampe }) {
    const [a, z0, z1] = FENETRE, c = a + 1.7;
    for (const x of [-1, 1]) { const q = (u: number, v: number) => h(x * u, v); pl.plein([q(c + 0.9, z0 - 1), q(c + 0.9, z1 + 1.4), q(c + 7.6, z1), q(c + 7.6, z0 + 0.4)]); for (const v of [0.24, 0.5, 0.76]) for (const u of [2.6, 3.6, 4.6, 5.6]) pl.ajour(q(c + u, mel(z0, z1, v)), 170); }
    pl.plein([h(-c, z0 - 1.6), h(-c, z1 + 1.6), h(c, z1 + 1.6), h(c, z0 - 1.6)]);
    pl.plein([h(-c - 2.6, z1 + 1.4), h(-c - 2.6, z1 + 2.8), h(0, z1 + 4.6), h(c + 2.6, z1 + 2.8), h(c + 2.6, z1 + 1.4)]); pl.plein([h(-c - 2, z0 - 3.2), h(-c - 2, z0 - 1.4), h(c + 2, z0 - 1.4), h(c + 2, z0 - 3.2)]);
    const e = s > 0.7 ? 2 : 1, [lu, lr] = LAMPION;
    pl.jour(h(-a, z0), h(a, z1), (x, y, l, n) => {
      const m = Math.round((l - e) / 2), t = Math.round((n - e) * 0.56), u = (x + 0.5) / l * 2 * a - a - lu, v = (y + 0.5) / n * (z1 - z0);
      if (x >= m && x < m + e || y >= t && y < t + e) return 0;
      // une lampe passe derrière : c'est elle qu'on voit par les carreaux. Sinon, la petite, sur le rebord
      const lx = lampe ? (u + lu) * s - lampe.u : u, ly = lampe ? (v + z0) * s - lampe.v : v;
      if (lampe ? derriere(lx, ly) : v < 3 && Math.abs(u) < lr - Math.abs(v - 1.3) * 0.7 || v < 4.4 && Math.abs(u) < 0.7) return 0;
      return mel(96, 255 - 9 * Math.max(0, Math.hypot(lx, ly - (lampe ? 7 : 5)) - 5), o);
    }, 0.34 * o);
  },
};
/** la silhouette de `lampe`, vue par les carreaux : son socle, sa cage ouverte au milieu, son anse */
const derriere = (x: number, y: number) => { const a = Math.abs(x); return y < 0 ? a < 0.8 : y < 2 ? a < 4.5 : y < 12.4 ? a < 3.8 && !(a < 2.2 && y > 3.4 && y < 10.4) : a > 1.4 && a < 2.7 && y < 15 || a < 2 && y >= 15 && y < 16.4; };
/** le jour de la fenêtre : demi-largeur, bas, haut ; et dedans, la petite lampe : où elle est, son rayon */
const FENETRE = [8.2, 4, 20] as const, LAMPION = [4.4, 2.5] as const;

function bras(pl: Plume, m: Main) {
  if (m.m.v < -13) return;
  const h: Trait = (x, y) => dans(m.m, m.a, x * m.s, y * m.s), g = angle(m.c, m.m), l = m.w > 0.5 ? 80 : 0, bout = va(m.m, dir(g), -2.6 * m.s);
  if (m.w > 0.5) pl.membre(m.e, 3, m.c, 2.7, l);
  // le carton tient au bout d'une tige, sa main reste sous le bord ; une main nue a son poignet et sa manche
  if (m.f === 'pan') pl.membre(va(m.c, p(0, -9)), 0.75, h(0, 0), 0.75 * Math.max(0.6, m.s)); else if (m.f === 'cad') pl.membre(va(m.c, p(0, -9)), 1.3, h(0, 1), 1.3); else { pl.membre(m.c, 2.6 * m.s, m.m, 1.7 * m.s, l); pl.membre(m.c, 3 * m.s, bout, 2.6 * m.s, l); }
  FAIRE[m.f](pl, h, m);
}
/** la charlotte et ses fronces, le ruban ; dessous, deux joues comme deux pommes */
function tete(pl: Plume, c: Corps, jo: number, lev: number) {
  const h: Trait = (x, y) => dans(c.o, c.r, x, y), y = c.yaw, a = Math.abs(y), s = Math.sign(y) || 1, k = -c.pitch * 1.6;
  pl.doux([h(-6, 3), h(-5.6 + y, -2 + k), h(-3 + y * 1.6, -5.6 + k * 1.2), h(y * 1.8, -6.6 + k * 1.2), h(3 + y * 1.6, -5.6 + k * 1.2), h(5.6 + y, -2 + k), h(6, 3), h(0, 6)]);
  // deux joues comme deux pommes, collées l'une à l'autre ; entre les deux, une bouche toute petite
  const r = 2.6 + 2.7 * jo, u = (n: number) => h(n * (3 + 1.1 * jo - 1.4 * a) + y * 2.4, -3.4 + k); for (const n of [-s, s]) pl.rond(u(n), r * (n === s ? 1 : 1 - 0.3 * a), jo > 0.1 ? 60 : 0);
  if (a > 0.3) pl.membre(h(y * 5, 0.8 + k), 1.3, h(y * 8.4, 0.4 + k), 0.8);
  // de profil, les lèvres dépassent toujours des joues : c'est à elles qu'on voit qu'elle souffle
  const bout = 6.4 + a * (2.4 + 2.6 * lev), joue = 3 + 1.1 * jo + a + r; if (lev > 0.05) { const l = s * mel(bout, Math.max(bout, joue + 1.5 * lev), lisse(0.5, 0.9, a)); pl.membre(h(y * 4, -2.8 + k), 2, h(l - 1.8 * s, -3 + k), 1.1); pl.membre(h(l - 1.8 * s, -3 + k), 0.9, h(l, -3 + k), 1.4); } else if (a < 0.5) for (const [x, v] of [[0, 0], [-1, 1], [1, 1], [0, -1]] as const) pl.ajour(h(y * 3 + x, -4 + k + v), (x || v ? 70 : 150) * jo);
  const f: P[] = []; for (let j = 0; j <= 8; j++) { const x = -8.4 + 2.1 * j; f.push(h(x, 2.4 + (j % 2 ? 0.2 : -1.2) + 0.03 * x * x * 0.4)); }
  pl.plein([...f, h(8.8, 3.6), h(6.9, 5.2), h(7 - y, 8), h(4 - y * 1.6, 10.6), h(-y * 2, 11.4), h(-4 - y * 1.6, 10.6), h(-7 - y, 8), h(-6.9, 5.2), h(-8.8, 3.6)]); pl.galon(h(-6.4, 4.4), h(6.4, 4.4), 2, 120);
  pl.membre(c.ruban[0]!, 1, c.ruban[1]!, 1.3); pl.membre(c.ruban[1]!, 1.2, c.ruban[2]!, 0.7);
}
/** une petite lampe, un grand jour au milieu ; soufflée, elle est aussi noire que le reste, et il en monte un fil */
function lampe(pl: Plume, o: P, t: number, feu: number, mat: boolean) {
  const h: Trait = (x, y) => va(o, p(x, y)); if (mat) { pl.membre(p(o.u, -4), 1.3, p(o.u, Math.min(4, o.v)), 1.3); pl.membre(p(o.u, -4), 0.6, o, 0.6); } pl.plein([h(-4.5, 0), h(4.5, 0), h(4.5, 1.6), h(3.4, 2.4), h(3.8, 10), h(2, 12.4), h(-2, 12.4), h(-3.8, 10), h(-3.4, 2.4), h(-4.5, 1.6)]); pl.ligne([h(-2.4, 12), h(-2.4, 14.6), h(-1, 16), h(1, 16), h(2.4, 14.6), h(2.4, 12)]);
  if (feu > 0.5) { for (let y = 4; y < 10; y++) for (const x of [-2, -1, 0, 1, 2]) if (Math.abs(x) < 2 || y < 9) pl.ajour(h(x, y), 205 + 45 * bruit(t * 6, x + y)); pl.halo(h(0, 7), 9, 60); }
  else pl.ligne([0, 1, 2, 3, 4].map(k => h(0.3 + 0.5 * k * Math.sin(t * 2.4 + k * 1.1), 17.4 + 2 * k)));
}

/** LE TEXTE. Un gros cahier ouvert, face à nous : deux pages qui bombent, des lignes d'écriture ; `tp` : la feuille qu'elle tourne passe par-dessus la pliure. Du papier devant une chandelle : c'est clair, et cela se voit de loin. */
const CAHIER = { l: 13.4, h: 10.4, pas: 2.3 } as const;
/** le bout du doigt, depuis le bas de la pliure, pour la ligne `k` 0..1 : quatre lignes, deux par page */
const ligne = (k: number): P => { const n = Math.min(3, Math.floor(k * 4)), u = k * 4 - n, la = (m: number, x: number) => p((m < 2 ? -CAHIER.l + 1.6 : 1.6) + x * (CAHIER.l - 3.2), CAHIER.h - 2.4 - (m & 1) * CAHIER.pas * 1.6); return u < 0.86 || n > 2 ? la(n, Math.min(1, u / 0.86)) : entre(la(n, 1), la(n + 1, 0), lisse(0.86, 1, u)); };
function cahier(pl: Plume, o: P, tp: number) {
  const { l, h, pas } = CAHIER, b = (x: number, y: number) => va(o, p(x, y)), bombe = (u: number) => 3 * Math.sin(Math.min(1, 0.12 + u * 0.88) * Math.PI * 0.86);
  // la couverture, plus large que les feuilles
  pl.plein([b(-l - 1.8, -1), b(-l - 1.8, h - 0.6), b(-l * 0.8, h + 1.4), b(-l * 0.4, h + 2.6), b(0, h + 0.4), b(l * 0.4, h + 2.6), b(l * 0.8, h + 1.4), b(l + 1.8, h - 0.6), b(l + 1.8, -1)], 150);
  for (const s of [-1, 1]) pl.jour(b(s > 0 ? 0.6 : -l, 0), b(s > 0 ? l : -0.6, h + 2.6), (x, y, w, n) => {
    const u = ((s > 0 ? x : w - 1 - x) + 0.5) / w, z = y / n * (h + 2.6), dos = bombe(u); if (z < dos * 0.5 || z > h - 2.2 + dos) return 0;
    // des mots, des blancs, une marge
    const v = z - dos * 0.8 + 0.4, k = Math.floor(v / pas); if (v - k * pas < pas * 0.42 && k > 0 && u > 0.14 && u < 0.88 && bruit(Math.floor(u * 5), k * 7 + s * 3) > -0.5) return 70;
    return 240 - 120 * Math.max(0, 0.2 - u) / 0.2;
  });
  if (tp > 0.02 && tp < 0.98) { const a = tp * Math.PI, x = Math.cos(a) * l, y = Math.sin(a) * h * 0.72, m = p(x * 0.62 + Math.sin(a) * 1.6, 0); pl.doux([b(0, 0), b(m.u, y * 0.55), b(x, y), b(x, y + h * 0.9), b(m.u, y * 0.7 + h + 1), b(0, h + 0.4)], 200); // c'est du papier : clair au travers, un bord sombre
    for (let k = 0.1; k < 0.95; k += 0.045) for (let v = 0.1; v < 0.92; v += 0.06) if (Math.abs(x * k) > 0.8 || k > 0.3) pl.ajour(b(x * k + Math.sin(a) * 1.2 * Math.sin(k * Math.PI), y * k + h * v + 0.6), 205); }
}

/** `forme` 1 : la première découpe remonte à sa place et n'en bouge plus, quoi que raconte la suite. Un geste sans place pour elle (`ty`) la lui rend peu à peu. */
function fige({ q, forme, avant, depuis }: Instant): PuppetPose {
  const de = (avant ?? 0) & 1, a = (forme ?? 0) & 1, tenu = borne(q.ty! / 4), k = tenu * mel(de, a, lisse(0, 0.5, depuis ?? 9)); if (k < 0.01) return q;
  return { ...q, '1y': mel(q['1y']!, q.ty!, k), '1a': mel(q['1a']!, 0, k), '1b': mel(q['1b']!, 0.1, k) };
}

export const souffleuse: Personnage<Corps> = {
  base, anims, hauteur: 32, encre: 0.7, tremble: { px: 0.3, pen: 0.8, yaw: 0.05, roll: 1.2, pitch: 0.06, jo: 0.05, '1x': 0.4, '1y': 0.3, '1a': 2, '2x': 0.4, '2y': 0.3, '2a': 2 },
  liens: { ruban: { n: 2, l: 3.6, a: 150, suit: 0.4, courbe: 14, hz: 1.8, z: 0.2 } },
  // elle joue pour nous, mais ne quitte pas ses mains des yeux ; quand elle attend, elle ne regarde que toi
  regarder(q, cible, tete, k) {
    const du = cible.u - tete.u, dv = cible.v - tete.v, loin = Math.hypot(du, dv), w = k * q.suit!;
    q.yaw = mel(q.yaw!, borne(du / (18 + loin * 0.35), -1, 1), w); q.pitch = mel(q.pitch!, borne(-dv / (14 + loin * 0.5), -0.8, 0.8), w); q.pen = q.pen! + w * q.yaw! * 3;
  },
  poser(i) {
    const { c } = i, q = fige(i), sol = p(q.px!, 0), air = (i.air - 0.5) * q.ra!, ep = q.ep! + air, cou = dans(sol, q.pen!, 0, H + 3 + ep * 0.4 + q.py!), yaw = borne(q.yaw!, -1, 1);
    const o = va(dans(cou, q.pen! * 0.6, yaw * 1.4, 8 - 0.5 * Math.max(0, q.pitch!) + air * 0.3), p(0, 0)), r = q.roll! + q.pen! * 0.6;
    const epaules = [1, -1].map(s => dans(sol, q.pen!, s * 8.4, H + ep + q.py!));
    const mains = ([1, 2] as const).map((n, j): Main => {
      const v = (k: string) => q[n + k]!, m = p(v('x'), v('y')), e = epaules[j]!, w = borne(v('w')), os = deuxOs(e, m, 11, 11, j ? -0.8 : 0.8), bout = entre(m, os.bout, w), f = FIGURES.reduce((a, b) => v(b) > v(a) ? b : a);
      return { m: bout, c: entre(p(m.u - v('a') * 0.05, -4), os.coude, w), a: v('a'), s: Math.max(0.05, v('s')), w, f, b: borne(v('b')), o: borne(v('o'), 0, 1.1), e, ...(f === 'cad' && q.lampe! > 0.5 ? { lampe: p(q.lx! - bout.u, q.ly! - bout.v) } : {}) };
    });
    // le cahier est posé devant elle, il la suit ; le doigt court sur la ligne qu'elle lit
    const li = p(q.px! + q.pen! * 0.1, 0.4 - 14 * (1 - borne(q.li!))), dg = borne(q.dg!) * borne(q.li!);
    // elle est derrière : son bras passe par-dessus le bord d'en haut, le doigt vers le bas
    if (dg > 0.01) { const [m, n] = mains as [Main, Main], l = ligne(q.lg!); m.m = entre(m.m, va(li, p(l.u + 1.2, l.v + 9.4)), dg); m.a = mel(m.a, 180, dg); m.s = mel(m.s, 0.8, dg); m.c = deuxOs(m.e, m.m, 11, 11, 0.8).coude; n.m = entre(n.m, va(li, p(-CAHIER.l - 1.6, 3)), dg); n.a = mel(n.a, 74, dg); n.s = mel(n.s, 0.86, dg); n.c = deuxOs(n.e, n.m, 11, 11, -0.8).coude; }
    const lampe = q.lm! > 0.5 ? va(mains[1]!.m, p(0.4, -14.6)) : p(q.lx!, q.ly!);
    // le ruban vole quand elle souffle
    c.ruban!.suivre(dans(o, r, -6.4 * q.rub! - yaw * 1.4, 5), r, i.dt, i.du, i.dv, { vent: -yaw * 1.6 * borne(q.lev!) + 0.1 * bruit(i.t * 0.5, 2) });
    return { li, lampe, sol, cou, o, r, yaw, pitch: q.pitch!, ep: epaules, mains, ruban: c.ruban!.pts };
  },
  // la place de ses mains a changé de côté : elle s'y penche, et le noeud de sa charlotte passe derrière sa tête
  volte: { angles: [], cotes: ['px', 'pen', 'yaw', 'roll', 'lx', 'fx', 'rub', '1x', '1a', '2x', '2a'], echange: ['x', 'y', 's', 'a', 'w', 'b', 'o', ...FIGURES].map(k => ['1' + k, '2' + k] as const), chaines: ['ruban'], pieds: [], duree: 0.6 },
  tete: c => c.o,
  oeil: c => { const a = Math.abs(c.yaw), h = (x: number) => dans(c.o, c.r, x, 1 - c.pitch * 1.6), e = 2 * (1 - a * 0.45); return a > 0.7 ? [h(c.yaw * 4)] : [h(c.yaw * 3 - e), h(c.yaw * 3 + e)]; },
  points: c => { const m = c.mains[0]!; return { main: m.m, main2: c.mains[1]!.m, bouche: dans(c.o, c.r, c.yaw * 9, -2.6), ...(m.f === 'cad' && m.o > 0.5 ? { flamme: m.lampe ? va(m.m, p(m.lampe.u, m.lampe.v + 7)) : dans(m.m, m.a, LAMPION[0] * m.s, (FENETRE[1] + 6.6) * m.s) } : {}) }; },
  articulations: c => [c.sol, c.cou, c.ep[0]!, c.o, dans(c.o, c.r, 4 * c.yaw, 0), c.ep[1]!, c.mains[0]!.m, c.mains[1]!.m],
  dessiner(pl, c, i) {
    const q = i.q, b: Trait = (x, y) => dans(c.sol, q.pen!, x, y), [e1, e2] = c.ep as [P, P], [m1, m2] = c.mains as [Main, Main];
    // le châle, croisé sur la poitrine
    pl.doux([b(-11, -6), b(-11.4, 3), va(e2, p(-2, -0.6)), va(e2, p(1.6, 2)), va(c.cou, p(-2.6, 1)), va(c.cou, p(2.6, 1)), va(e1, p(-1.6, 2)), va(e1, p(2, -0.6)), b(11.4, 3), b(11, -6)]); pl.galon(va(c.cou, p(-3, -0.6)), b(3.4, 3), 2, 90); pl.galon(va(c.cou, p(3, -0.6)), b(-1, 4.4), 2, 90);
    pl.membre(c.cou, 2.6, entre(c.cou, c.o, 0.5), 2.6); tete(pl, c, borne(q.jo!, 0, 1.4), q.lev!);
    if (q.lampe! > 0.5 && c.lampe.v > -16) pl.plonger(() => lampe(pl, c.lampe, i.t, borne(q.feu!), q.mt! > 0.5));
    if (q.fs! > 0.1 && q.fy! > -13) pl.plonger(() => { const o = p(q.fx!, q.fy!), s = q.fs!; if (q.fc! > 0.5) return contour(pl, (x, y) => va(o, p(x * s, y * s))); pl.membre(p(o.u, -9), 0.7, o, 0.7); FAIRE.pan(pl, (x, y) => va(o, p(x * s, y * s)), { s, b: borne(q.fb!) } as Main); });
    // une main au repos, ou qui lit, a le bras derrière le cahier ; devant, il n'y a que ses doigts. La seconde passe derrière la première : le petit monte dans le dos du grand
    const lu = q.li! > 0.05, derriere = (m: Main) => lu && m.w > 0.5 && (m.m.v < 7 || q.dg! > 0.5), doigts = (m: Main) => FAIRE[m.f](pl, (x, y) => dans(m.m, m.a, x * m.s, y * m.s), m);
    pl.plonger(() => { for (const m of [m2, m1]) if (derriere(m)) bras(pl, m); if (lu) cahier(pl, c.li, borne(q.tp!)); for (const m of [m2, m1]) if (derriere(m)) doigts(m); else bras(pl, m); });
  },
};
