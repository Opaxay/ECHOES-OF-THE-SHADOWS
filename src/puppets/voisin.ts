/**
 * LES GENS DE LA RUE. Accoudés à leur fenêtre, tournés vers nous : on ne voit d'eux que la découpe et, parfois, deux yeux.
 * `Puppet.forme` choisit qui : 0 fichu · 1 moustache · 2 enfant, le menton sur l'appui · 3 chapeau · 4 bossue · 5 deux enfants ·
 * 6 gros homme · 7 femme au bébé · 8 vieux à la canne · 9 jeune. Ajouter 10 : la même personne debout, de la tête aux pieds.
 *
 * Origine : le bord de l'appui (debout : le sol). Rien ne se peint dessous, et `Puppet.cadre` coupe le reste à la fenêtre. Celui qui recule s'éloigne dans la pièce : plus petit, plus pâle, et on lui voit les hanches.
 * Repère de face : u vers la droite de la marionnette (`facing` la retourne), et la tête tourne de -1 (profil gauche) à 1 (profil droit).
 */
import type { PuppetPose } from '../core/types';
import { atelier, borne, enRoute, lisse, mel, type Anim, type Cle } from './pose';
import { enveloppe, type Plume } from './plume';
import type { Instant, Personnage } from './personnage';
import { lampeHuile } from './lampe';
import { angle, dans, deuxOs, entre, p, RAD, va, type P } from './squelette';

/**
 * px py le buste (py : se redresse) · pen penché de côté · tx ty la tête · yaw pitch roll son regard · g_ d_ mains gauche et droite :
 * poids 0 = là où cette personne pose ses mains, 1 = (x, y) depuis l'épaule · yeux 1 = les deux mains dessus · loin 1 = au fond de la pièce, où la lumière l'efface
 * lampe 1 = il l'a en main, et la main va où elle va : lx de côté depuis la tête, lv en hauteur (1 : à hauteur du visage, sous 0 : derrière l'appui, ou devant le ventre quand il est debout)
 * plie 1 = accroupi (debout seulement) · coude : la droite, 0 = d'instinct, -1 = levé
 * Debout, il peut se tourner pour de vrai (voir marcheur.ts) : at ab ah aj am, de combien la tête, le buste, le bassin, la jupe et les bras se détournent de nous (0 face, 90 de profil, 180 de dos)
 * f1_ f2_ ses pieds, posés sur le sol et non sur lui : k place, d vers nous, a cap, l levé · voute les épaules en avant · bg bd balancement des mains · bret les mains aux bretelles · sol assis par terre, en tailleur
 * Ce qu'il tient sort de devant son ventre et y retourne, là où l'ombre le cache : clochette (ca : son angle), planche (pa)
 * panier : pris, pris2 la main droite et la gauche vont en (ox, oy), à l'anse ; aubras 1 = l'anse est passée au bras ; terre 1 = il est par terre, à ox, et n'en bouge plus
 * hx hy le chapeau qu'on lui a mis (`Puppet.chapeau`), quand sa main le soulève
 * appui 1 = la main droite sur son genou · genoux 1 = sous la jupe, ses genoux avancent quand elle descend, ses reins reculent, son dos s'arrondit ; ourlet : le bas de la jupe, en retard sur elle
 */
const base: PuppetPose = { px: 0, py: 0, pen: 0, tx: 0, ty: 0, yaw: 0, pitch: 0.12, roll: 0, gw: 0, gx: -6, gy: -8, dw: 0, dx: 6, dy: -8, od: 0.2, doigt: 0, yeux: 0, loin: 0, lampe: 0, lx: 7.4, lv: -0.45, fl: 1, plie: 0, coude: 0, panier: 0, pris: 0, pris2: 0, aubras: 0, terre: 0, ox: 1, oy: 29, clochette: 0, ca: 0, planche: 0, pa: 176, at: 0, ab: 0, ah: 0, aj: 0, am: 0, f1k: -1, f1d: 0, f1a: 0, f1l: 0, f2k: 1, f2d: 0, f2a: 0, f2l: 0, voute: 0, bg: 0, bd: 0, bret: 0, sol: 0, genoux: 0, ourlet: 0, appui: 0, trem: 0, rf: 0.25, ra: 1, hx: 0, hy: 0 };
const { cles } = atelier(base);

const COTE: PuppetPose = { at: 74, ab: 74, ah: 76, aj: 78, am: 74, f1a: 82, f2a: 82 };
/** Ses quatre pas, puis deux petits pour nous faire face. Les pieds sont écrits en px au sol (`enRoute`) ; la jupe les compte en demi-écarts. */
const aPetitsPas = (a: Anim): Anim => {
  const r = enRoute(a, [[0, 0], [1.9, 18, 'lin'], [2.6, 20]], { s1: [-3, [0.1, 0.5, 7], [1.1, 1.5, 16.6], [2.1, 2.45, 18.4], [6.36, 6.64, 17.4, 1.2]], s2: [3, [0.6, 1, 12], [1.6, 2, 22.4], [6.7, 6.98, 22.6, 1.2]] });
  return { ...r, jeu: (t, q) => { r.jeu(t, q); for (const i of [1, 2]) { q[`f${i}k`] = q[`s${i}x`]! / 2.6; q[`f${i}l`] = q[`s${i}y`]!; for (const c of 'xy') delete q[`s${i}${c}`]; } } };
};

const anims: Record<string, Anim> = {
  // Le poids passe d'un coude sur l'autre. On n'attend rien, on regarde.
  accoude: cles(11, true, [
    [0, {}], [2.6, { px: 0, pen: 0 }], [3.4, { px: 1.4, pen: 3, py: 0.5 }], [3.7, { roll: 0, yaw: 0 }], [4.6, { roll: 5, yaw: 0.16, pitch: 0.2 }], [7, { roll: 4, yaw: 0.1, pitch: 0.16 }], [7.6, { px: 1.2, pen: 2.6, py: 0.4 }], [8.5, { px: -0.6, pen: -1.6, py: 0 }], [8.9, { roll: -3, yaw: -0.14 }], [10, { roll: -2, yaw: -0.1, pitch: 0.12 }],
  ]),
  // Les yeux d'abord, la tête ensuite, le buste en dernier. À gauche, à droite, en l'air. Rien.
  cherche: cles(7.2, true, [
    [0, { yaw: 0 }], [0.45, { yaw: -0.8, pitch: 0.1 }], [0.7, { px: -1.6, pen: -4, py: 1 }], [1.5, { yaw: -0.72, pitch: 0.42 }], [1.9, { yaw: -0.95, pitch: 0.2 }], [2.3, { px: -1.8, pen: -4 }], [2.75, { yaw: 0.7, pitch: 0 }], [3, { px: 1.8, pen: 4.4, py: 2 }],
    [3.7, { yaw: 0.92, pitch: 0.4 }], [4.3, { yaw: 0.8, pitch: -0.1 }], [4.6, { px: 1.6, pen: 4 }], [5, { yaw: 0.3, pitch: -0.6, py: 2.4 }], [5.8, { yaw: 0.1, pitch: -0.66, roll: 3 }], [6.4, { yaw: 0, pitch: 0.3, px: 0, pen: 0, roll: 0 }], [7.2, { py: 0 }],
  ], { fondu: 0.35 }),
  // Il cherche ensuite un voisin des yeux : on ne montre jamais du doigt pour soi seul. Le bras part en oblique, au-dessus des têtes : c'est sur la vitre claire qu'il se lit.
  montre_du_doigt: cles(6, false, [
    [0, {}], [0.2, { py: -0.6, dw: 0 }], [0.55, { py: 2.4, pen: -3, px: -1.6, dw: 1, dx: 10.6, dy: 8.6, doigt: 1, yaw: 0.85, pitch: 0.1 }, 'choc'], [1.2, { dx: 9.8, dy: 7.6 }], [1.45, { dx: 10.8, dy: 9 }, 'choc'], [2, { yaw: 0.8 }], [2.3, { yaw: -0.7, pitch: 0.2 }], [3, { yaw: -0.72, dx: 10, dy: 7.8 }], [3.35, { yaw: 0.85, pitch: 0.1 }], [3.6, { dx: 10.8, dy: 8.8 }], [6, { dw: 1, yaw: 0.8, py: 2, dx: 10.2, dy: 8.2, doigt: 1 }],
  ], { reprise: 1.2, fondu: 0.22, evts: [{ t: 0.52, nom: 'montre' }] }),
  // Le corps sursaute avant les mains. Elles montent le long de lui, coudes ouverts, et se plaquent. Ensuite il se fait le plus petit possible.
  cache_yeux: cles(6, false, [
    [0, { yeux: 0 }], [0.08, { py: 2.4, ty: 0.8, pitch: -0.35 }], [0.12, { gw: 0, dw: 0 }], [0.2, { yeux: 0 }], [0.3, { gw: 1, dw: 1, gx: -0.6, gy: 0.6, dx: 0.6, dy: 0.6 }], [0.46, { yeux: 1, py: 0.8, pitch: 0.3, ty: -0.3 }, 'choc'], [0.9, { py: -1.2, pitch: 0.42, ty: -0.9, roll: -3 }], [2.8, { py: -0.8, roll: -4 }], [4.4, { py: -1.3, roll: 2, pitch: 0.46 }],
    [6, { yeux: 1, gw: 1, dw: 1, py: -1.1, roll: -3, pitch: 0.42, ty: -0.9 }],
  ], { reprise: 0.9, fondu: 0.16, plus: (t, q) => { q.trem = 0.7 * lisse(0.3, 0.8, t); q.rf = 0.75; q.ra = 1.5; } }),
  // Debout, dans une lumière qui n'avait jamais bougé, et qui bouge. Le corps l'a su avant lui ; la tête se lève, et reste levée. Où elle regarde, c'est `lookAt` qui le dit.
  leve_tete: cles(4.4, false, [
    [0, { pitch: 0.34, roll: -1, ty: -0.3 }], [0.1, { py: -0.7 }], [0.26, { py: 2.3, ty: 0.5, pitch: -0.12 }, 'choc'], [0.6, { py: 1, roll: 0 }], [1.6, { py: 1.7, pitch: -0.2 }], [3, { py: 0.8 }], [4.4, { py: 1.2, pitch: -0.16 }],
  ], { fondu: 0.3 }),
  // La même, et la main vient au-dessus des yeux.
  visiere: cles(4.4, false, [
    [0, { pitch: 0.34, roll: -1, ty: -0.3, dw: 0 }], [0.1, { py: -0.7 }], [0.26, { py: 2.2, pitch: -0.2, pen: -2.6 }, 'choc'], [0.3, { dw: 0, coude: 0 }], [0.62, { dw: 1, dx: -1.2, dy: 9.7, coude: 1, pen: -3.6, py: 1 }], [0.8, { dx: -1, dy: 8.9 }], [2.2, { dy: 9.2, pen: -2.4 }], [3.2, { dy: 8.8, py: 1.4 }], [4.4, { dy: 9.1, pen: -3 }],
  ], { fondu: 0.3 }),
  // Le buste d'abord, les mains au corps. Puis il tourne le dos et s'en va, au pas, vers le fond de la pièce.
  se_retire: cles(2.4, false, [
    [0, { loin: 0 }], [0.08, { pitch: -0.3, ty: 0.7, py: 1.2, gw: 0, dw: 0 }], [0.3, { py: 2.4, loin: 0.1, gw: 1, dw: 1, gx: -0.8, gy: -14, dx: 0.8, dy: -14, pitch: -0.1 }, 'choc'], [0.58, { loin: 0.13, py: 1, px: 0, pen: 0 }],
    [0.6, { at: 0, yaw: 0 }], [0.72, { ab: 0, yaw: 0.7 }], [1.02, { at: 150, yaw: 0.2 }], [1.16, { at: 180, yaw: 0, ab: 150 }], [1.3, { ab: 180, gx: -1, dx: 1, gy: -14.4, dy: -14.4, ty: 0, pitch: 0.1 }], [0.76, { loin: 0.15 }, 'lin'], [2.4, { loin: 1 }],
    [0.9, { px: -1.1, pen: -2.4, py: 0 }], [1.07, { py: 1.6 }], [1.24, { px: 1.1, pen: 2.4, py: 0 }], [1.41, { py: 1.6 }], [1.58, { px: -1.1, pen: -2.2, py: 0 }], [1.75, { py: 1.6 }], [1.92, { px: 1.1, pen: 2.2, py: 0 }], [2.09, { py: 1.6 }], [2.26, { px: -1, pen: -2, py: 0 }],
  ], { fondu: 0.2, evts: [{ t: 2.3, nom: 'parti' }] }),
  // Il revient du fond, s'arrête à mi-chemin, vérifie des deux côtés. Alors seulement il reprend sa place.
  revient: cles(2.8, false, [
    [0, { loin: 1, gw: 1, dw: 1, gx: -1, dx: 1, gy: -14.4, dy: -14.4, px: -1, pen: -2, py: 0 }, 'lin'], [0.17, { py: 1.4 }], [0.34, { px: 1, pen: 2, py: 0 }], [0.51, { py: 1.4 }], [0.68, { px: -1, pen: -1.6, py: 0 }], [0.85, { py: 1 }], [1, { px: 0, pen: 0, py: 0, loin: 0.4 }],
    [0.9, { yaw: 0 }], [1.14, { yaw: 0.8, px: 0.8 }], [1.4, { yaw: 0.76 }], [1.6, { yaw: -0.6, loin: 0.38, px: -0.4 }], [1.72, { py: 0 }], [1.88, { py: 1.4, pen: 1.8 }], [2.04, { py: 0, px: 0.9 }], [2.16, { loin: 0.04, py: 1.8 }], [2.1, { gw: 1, dw: 1, yaw: -0.4 }], [2.36, { loin: 0 }], [2.8, { gw: 0, dw: 0, py: 0, px: 0, pen: 0, yaw: 0 }],
  ], { fondu: 0.35 }),
  // Le salut de la rue. Il se penche, la prend derrière l'appui déjà allumée ; elle monte, redescend, remonte. Puis il la repose où il l'a prise.
  leve_lampe: cles(4.4, false, [
    [0, { lampe: 0, lv: -0.45, lx: 6 }], [0.3, { py: -1.8, pen: 4, px: 1.4, yaw: 0.5, pitch: 0.7 }], [0.4, { lampe: 1 }], [0.46, { lv: -0.45, lx: 6 }], [0.98, { lv: 0.82, lx: 8, py: 2, pen: -3, px: -2.4, yaw: 0.1, pitch: -0.15 }], [1.2, { lv: 0.78 }], [1.62, { lv: 0.3, py: 0.8 }], [1.74, { lv: 0.3, lx: 7.6 }], [2.18, { lv: 0.86, py: 2.4, pen: -3.4, px: -2.6 }], [2.9, { lv: 0.8, lx: 8, py: 2, pitch: -0.1 }],
    [3.5, { lv: -0.3, lx: 6, pen: 3.4, px: 1.2, py: -1.6, yaw: 0.5, pitch: 0.7 }], [3.64, { lv: -0.45, lampe: 1 }], [3.9, { lampe: 0, pen: 3 }], [4.3, { py: 0, pen: 0, px: 0, yaw: 0, pitch: 0.12 }],
  ], { fondu: 0.3, evts: [{ t: 0.8, nom: 'leve' }, { t: 2, nom: 'leve' }, { t: 3.6, nom: 'pose' }] }),
  // Rien ne bouge, que le souffle, et une hanche qui se lasse.
  ecoute: cles(10.4, true, [
    [0, { pitch: 0.34, roll: -1, ty: -0.3 }], [3.2, { px: 0, pen: 0 }], [4.5, { px: 0.9, pen: 1.7 }], [5, { roll: 2, yaw: 0.05 }], [6.4, { pitch: 0.42 }], [8.6, { px: 0.8, pen: 1.5 }], [9.6, { px: 0, pen: 0 }], [10, { roll: -1, yaw: 0 }],
  ], { fondu: 0.6 }),
  // Le souffle monte, puis tout descend : le front, les épaules. Les mains se trouvent.
  baisse_tete: cles(2.6, false, [
    [0, { pitch: 0.34, gw: 0, dw: 0, gx: 5.4, gy: -11, dx: -5, dy: -10.6 }], [0.6, { py: 0.9, pitch: 0.24 }], [1.5, { gw: 1, dw: 1 }], [1.9, { pitch: 1, ty: -1.7, roll: -2 }], [2.2, { py: -1.4 }], [2.6, { pitch: 0.96 }],
  ], { fondu: 0.5 }),
  // Une vieille femme arrive, son panier au bras. Quatre petits pas, le dernier pour se placer ; l'anse glisse du bras dans ses deux mains. Elle descend sur ses genoux autant que sur son dos,
  // et le panier touche avant qu'elle ne le lâche. Se relever est plus long : une main sur le genou, l'autre aux reins, une halte à mi-chemin.
  pose_affaires: aPetitsPas(cles(7.2, false, [
    [0, { ...COTE, panier: 1, pris: 1, aubras: 1, genoux: 1, terre: 0, ox: 10, oy: 29.4, od: 0, voute: 2.6, pen: 7, px: -0.6, pitch: 0.34, ty: -0.8, plie: 0.04 }],
    ...[0.3, 0.8, 1.3, 1.8, 2.28].flatMap((t, i): Cle[] => [[t, { py: 0.7, ourlet: -0.9, roll: i % 2 ? 1.4 : -1 }], [t + 0.25, { py: -0.3, ourlet: 0.2 }]]),
    [1.7, { pen: 7, pitch: 0.36 }], [2.3, { pitch: 0.72, pen: 9 }],
    // l'anse passe du bras aux deux mains
    [2.2, { ox: 10, oy: 29.4, aubras: 1, pris2: 0 }], [2.72, { pris2: 1, ox: 11.6, oy: 26.4 }], [3, { aubras: 0 }],
    [2.6, { px: -0.6, plie: 0.04, pen: 10, voute: 2.6 }], [3.98, { px: -4.6, plie: 0.66, pen: 50, voute: 4, py: 0, ourlet: -0.6 }],
    [2.9, { ox: 12.6, oy: 24 }], [4, { ox: 15.6, oy: 9 }],
    [4, { terre: 0 }], [4.02, { terre: 1 }], [4.22, { px: -4.9, plie: 0.69, pen: 52 }], [4.3, { pitch: 0.84, pris: 1, pris2: 1, od: 0 }],
    // elle s'assure qu'il tient debout, puis ses mains s'en vont l'une après l'autre ; la droite trouve son genou, et pousse
    [4.56, { pris2: 1, plie: 0.69, pen: 52 }], [4.7, { pris: 1, appui: 0 }], [4.9, { pris2: 0 }], [5.02, { appui: 1, pris: 0, pitch: 0.7 }],
    [5, { plie: 0.64, pen: 49, px: -4.7, voute: 4 }], [5.44, { plie: 0.33, px: -3.6, pen: 35 }], [5.66, { plie: 0.29, pen: 32, px: -3.3, voute: 3.4 }], [5.76, { appui: 1, gw: 0, gx: -2, gy: -11 }], [6.1, { gw: 1, gx: -4.6, gy: -11.4 }], [6.24, { appui: 0 }], [6.34, { plie: 0, pen: -2.4, px: 1, voute: 0.6, pitch: 0.24, py: 0.9 }],
    [6.3, { at: 74, ab: 74, ah: 76, f1a: 82, genoux: 1 }], [6.5, { aj: 78, am: 74, gw: 1 }], [6.64, { f1a: 0 }], [6.7, { f2a: 82 }], [6.8, { at: 0 }], [6.98, { f2a: 0, ab: 0, ah: 0 }], [7.2, { aj: 0, am: 0, gw: 0, voute: 0, pen: 0, px: 0, py: 0, ty: -0.3, genoux: 0, pitch: 0.34 }],
  ], { fondu: 0.6, evts: [{ t: 4, nom: 'pose' }] })),
  // Tournée vers quelqu'un, les mains l'une dans l'autre.
  de_cote: cles(9, true, [[0, { ...COTE, voute: 1.6, pitch: 0.3, ty: -0.4, gw: 1, gx: 3, gy: -10, dw: 1, dx: 4, dy: -10.4, od: 0 }], [3.6, { pitch: 0.24, px: 0.5 }], [6, { pitch: 0.34, px: -0.3 }]], { fondu: 0.6 }),
  // Elle se penche, elle lui prend les deux mains, elle les abaisse, et ne les lâche pas.
  prend_mains: cles(6, false, [[0, { ...COTE, voute: 1.6, pitch: 0.3, ty: -0.4, gw: 1, gx: 3, gy: -10, dw: 1, dx: 4, dy: -10.4, od: 0 }], [0.5, { pen: 5, gy: -8, dy: -8.4 }], [1.3, { gx: 13.4, gy: -11, dx: 14.4, dy: -10.6, od: 0.5, pen: 12, voute: 3.4, px: 1.6, pitch: 0.5 }], [1.7, { od: 0 }], [2.6, { gy: -14, dy: -13.6, pen: 14, pitch: 0.6 }], [4.4, { pitch: 0.5 }], [6, { gx: 13.4, gy: -14, dx: 14.4, dy: -13.6, od: 0, pen: 14, voute: 3.4, px: 1.6, pitch: 0.56 }]], { fondu: 0.5, evts: [{ t: 1.4, nom: 'prend' }] }),
  // Un seul coup, donné du poignet. Il écoute la note, puis il la reprend contre lui.
  sonne: cles(3, false, [
    [0, { clochette: 0, ca: 0, dw: 1, dx: -5, dy: -9, pitch: 0.3, coude: 0 }], [0.16, { clochette: 1 }], [0.2, { py: -0.6, dx: -4, dy: -9 }], [0.36, { coude: -1 }], [0.6, { dx: 7.8, dy: 9.6, ca: 22, py: 1.8, pen: -3, yaw: 0.5, pitch: -0.1 }], [0.68, { ca: 26, dy: 10.0 }], [0.8, { dx: 9.4, dy: 7.2, ca: -46 }, 'choc'], [0.98, { ca: 14, dx: 9.0 }], [1.14, { ca: -10 }], [1.3, { ca: 4 }], [1.46, { ca: 0, dy: 7.6, dx: 9.0 }],
    [1.5, { yaw: 0.42, pitch: 0 }], [1.9, { dx: 8.8, dy: 7.4, py: 1.6, pen: -3, gw: 0, coude: -1 }], [2.4, { dx: -4, dy: -6.4, ca: 0, py: 0, pen: 0, coude: 0 }], [2.5, { gw: 1, gx: 4.6, gy: -7.4 }], [2.6, { yaw: 0, pitch: 0.6 }], [2.9, { clochette: 1 }], [3, { clochette: 0.96 }],
  ], { fondu: 0.3, evts: [{ t: 0.8, nom: 'sonne' }] }),
  // Trois coups sur le bois, le dernier plus lourd. Le poing reste dessus.
  frappe_trois: cles(4.2, false, [
    [0, { planche: 0, pa: 176, gw: 1, gx: 8, gy: -8, dw: 0, coude: 0 }], [0.18, { planche: 1, pa: 172 }], [0.5, { pa: 88, gx: 12.4, gy: -7 }], [0.4, { yaw: 0.2, pitch: 0.3 }], [0.24, { dw: 0 }], [0.5, { dw: 1, dx: 9.4, dy: 1.6, coude: -1 }], [0.64, { dx: 9.6, dy: 3.2, py: 1.2 }], [0.74, { pa: 90 }], [0.8, { dx: 8.6, dy: -3, py: -0.6, pa: 94 }, 'choc'], [0.88, { pitch: 0.55 }], [0.95, { pa: 89 }], [1.05, { dy: -2 }], [1.1, { pa: 90 }],
    [1.3, { pitch: 0.34 }], [1.5, { dx: 9.6, dy: 3.2, py: 1.2 }], [1.64, { pa: 90 }], [1.7, { dx: 8.6, dy: -3, py: -0.6, pa: 94 }, 'choc'], [1.78, { pitch: 0.55 }], [1.85, { pa: 89 }], [1.95, { dy: -2 }], [2, { pa: 90 }], [2.2, { pitch: 0.3 }], [2.4, { dx: 9.6, dy: 5, py: 1.9 }], [2.54, { pa: 90 }], [2.6, { dx: 8.6, dy: -3.4, py: -1.2, pa: 96 }, 'choc'], [2.7, { pitch: 0.8 }], [2.8, { pa: 92 }],
    [3.3, { dx: 8.6, dy: -3.1, py: -1, pa: 92, dw: 1, coude: -1, gx: 12.4, gy: -7 }], [3.8, { dw: 0, coude: 0, pa: 170, gx: 8, gy: -8 }], [3.95, { planche: 1, py: 0 }], [4.1, { planche: 0, gw: 1 }], [4.2, { pitch: 0.4, yaw: 0, gw: 0.7 }],
  ], { fondu: 0.35, evts: [{ t: 0.8, nom: 'coup' }, { t: 1.7, nom: 'coup' }, { t: 2.6, nom: 'coup' }] }),
  // Quelque chose vient de lui tomber sur la tête. Les deux mains le tâtent, trouvent le bord ; il se montre d'un côté, de l'autre.
  essaie: cles(3, false, [
    [0, { gw: 0, dw: 0 }], [0.1, { py: 2.6, ty: -0.8, pitch: -0.42 }], [0.3, { gw: 0, dw: 0, py: 0.4 }], [0.62, { gw: 1, dw: 1, gx: -2.4, gy: 9, dx: 2.4, dy: 9, pitch: 0.1 }, 'choc'], [0.9, { py: 1.4, yaw: 0 }], [1.2, { yaw: -0.8, roll: 5, pen: -3 }], [1.6, { yaw: -0.76 }], [1.95, { yaw: 0.8, roll: -5, pen: 3 }], [2.3, { yaw: 0.76, gw: 1, dw: 1, gy: 9, dy: 9 }], [2.6, { gw: 0, dw: 0, yaw: 0.1, roll: 0, pen: 0 }], [3, { py: 0, ty: 0, yaw: 0, pitch: 0.16 }],
  ], { fondu: 0.12 }),
  // Une main au bord du chapeau, et le chapeau suit la main ; la tête s'incline dessous.
  salue: cles(2.5, false, [
    [0, { dw: 0, hy: 0 }], [0.4, { dw: 1, dx: 2.6, dy: 9 }], [0.46, { hx: 0, hy: 0, dx: 2.6, dy: 9, py: 0.4 }], [0.8, { hx: 1.8, hy: 4.8, dx: 4.6, dy: 13.2, py: 1.6, pitch: -0.1 }, 'choc'], [1.05, { pitch: 0.85, ty: -1.4, pen: 2 }], [1.5, { hx: 1.6, hy: 4.6, dx: 4.4, dy: 13, pitch: 0.8, ty: -1.3 }], [1.9, { hx: 0, hy: 0, dx: 2.6, dy: 9, pitch: 0.2, ty: 0, pen: 0 }, 'choc'], [2.05, { dw: 1 }], [2.5, { dw: 0, py: 0, pitch: 0.14 }],
  ], { fondu: 0.25 }),
  // Tout le monde est rentré. Il la tient devant lui, se penche, et la nuit peut venir.
  souffle: cles(3.4, false, [
    [0, { lampe: 1, lv: 0.5, lx: 7.4 }], [0.9, { py: 1.6, ty: 0.6, pitch: -0.1 }], [1.5, { yaw: 0.72, pitch: 0.7, px: 1.4, pen: 6, py: -1, tx: 1.6, ty: -1.6 }], [1.62, { fl: 1 }], [1.74, { fl: 0.4, tx: 2.4 }], [1.84, { fl: 0.7 }], [2, { fl: 0 }], [2.4, { tx: 2, pen: 6, px: 1.4, lv: 0.5 }], [3.1, { lv: -0.45 }], [3.3, { lampe: 1 }], [3.4, { yaw: 0.1, pitch: 0.2, px: 0, pen: 0, py: 0, tx: 0, ty: 0, lampe: 0 }],
  ], { evts: [{ t: 1.58, nom: 'souffle' }, { t: 1.96, nom: 'eteint' }] }),
};

// ───────────────────────── QUI ─────────────────────────
interface Tete { o: P; r: number; yaw: number; pitch: number; k: number; /** 1 = on voit son visage, 0 = il nous tourne le dos */ face: number }
type Trait = (a: number, b: number) => P;
type Coiffe = (pl: Plume, t: Tete, x: Trait, pan: P[]) => void;
interface Gens {
  /** épaules : demi-largeur, hauteur accoudé, pente ; ventre : demi-largeur à l'appui ; tête : taille, cou, avancée ; bras : longueur d'un os, épaisseur */
  ep: number; h: number; pente: number; ventre: number; k: number; cou: number; tx?: number; bras: number; gros: number;
  /** où il pose ses mains, depuis le milieu de l'appui ; `menton` : la droite sous le menton */
  g: P; d: P; menton?: boolean; jupe: boolean;
  /** il se couvre les yeux d'une seule main, celle-ci (-1 gauche, 1 droite) : l'autre tient ce qu'il a */
  une?: 1 | -1;
  tete: Coiffe; corps?: (pl: Plume, s: Voisin) => void; devant?: (pl: Plume, s: Voisin) => void;
}
interface Voisin { gens: Gens; sol: number; /** où pousse son genou, sous la jupe */ genou: P; cache: boolean; /** les deux bords du buste, et un point de lui (x de côté, y devant lui, haut) */ bords: [P, P]; vu: (x: number, y: number, v: number) => P; q: PuppetPose; t: Tete; t2?: Tete; eg: P; ed: P; cg: P; cd: P; mg: P; md: P; ag: number; ad: number; nuque: P; bas: Trait; pan: P[]; lampe: P | null; feu: number; yeux: number; loin: number; plie: number; anse: P; battant: P[] }

const visage = (pl: Plume, t: Tete, x: Trait, lisere = 0) => {
  // de face un ovale ; de profil un nez, une lèvre, un menton : on passe de l'un à l'autre sans rupture
  const s = t.yaw < 0 ? -1 : 1, e = lisse(0.2, 0.85, Math.abs(t.yaw)), d = -t.pitch * 1.1, m = (fx: number, fy: number, px: number, py: number) => x(mel(fx, px, e) * s, mel(fy, py, e));
  pl.plein([m(0, 4.6, 0, 4.7), m(2.6, 3.7, 2.7, 3.7), m(3.7, 1.4, 3.7, 1.6 + d * 0.5), m(3.7, 0.2, 3.5, 0.5 + d), m(3.6, -0.8, 5.3, -0.9 + d), m(3.3, -1.8, 3.9, -1.4 + d), m(2.7, -2.9, 3.9, -2.6 + d), m(1.4, -4.4, 3, -4.3 + d * 0.8), m(-1.4, -4.4, 0.2, -3.6), m(-2.7, -2.9, -2.2, -2.8), m(-3.6, -0.6, -4, -0.4), m(-3.7, 1.4, -4.3, 1.7), m(-2.6, 3.7, -2.8, 3.8)], lisere);
};
const oreilles = (pl: Plume, t: Tete, x: Trait) => { for (const s of [-1, 1]) pl.rond(x(borne(s * 4 - t.yaw * 3.4, -4.3, 4.3), -0.2), 1.15 * t.k); };

const feutre = (pl: Plume, t: Tete, x: Trait) => { const w = -t.yaw * 0.7, d = -t.pitch; pl.plein([x(-8.4 + w, 2.3 + d), x(-7.4 + w, 3.4 + d), x(7.4 + w, 3.4 + d), x(8.4 + w, 2.3 + d), x(4, 1.4 + d * 0.6), x(-4, 1.4 + d * 0.6)]); pl.plein([x(-4.2 + w, 2.8), x(-3.6 + w, 7.2), x(-1 + w, 7.9), x(0.6 + w, 7.1), x(2 + w, 7.9), x(3.8 + w, 7), x(4.2 + w, 2.8)]); };
const TETES: Coiffe[] = [
  // fichu : une cloche de toile, de la tête aux épaules, nouée sous le menton
  (pl, t, x, pan) => { const w = t.yaw; pl.doux([x(-w * 0.9, 6), x(3.7 - w, 4.7), x(5 - w, 1), x(5.5 - w * 0.5, -3), x(5.2 + w * 0.6, -6.4), x(-5.2 + w * 0.6, -6.4), x(-5.5 - w * 0.5, -3), x(-5 - w, 1), x(-3.7 - w, 4.7)]); visage(pl, { ...t, k: t.k }, (a, b) => x(a * 0.9 + w * 0.5, b * 0.9 - 0.5), 90 * t.face); pl.membre(pan[0]!, 1.2, pan[1]!, 0.9, 90); pl.membre(pan[1]!, 0.8, pan[2]!, 0.5); pl.membre(pan[0]!, 1, va(pan[1]!, p(-1.8 - w, 0.5)), 0.6); },
  // casquette, et une moustache qui dépasse des joues
  (pl, t, x) => { visage(pl, t, x); const w = t.yaw * 2.4, y = -2.3 - t.pitch, a = (1 - 0.3 * Math.abs(t.yaw)) * (0.5 + 0.5 * t.face), v = t.yaw * 1.6; for (const s of [-1, 1]) pl.plein([x(w, y + 0.8), x(w + s * 2.6 * a, y + 0.5), x(w + s * 5 * a, y - 0.5), x(w + s * 6.6 * a, y + 1.4), x(w + s * 6.2 * a, y - 1), x(w + s * 4.6 * a, y - 2.2), x(w + s * 1.6 * a, y - 1.4), x(w, y - 0.7)]); pl.plein([x(-4.6 - v * 0.3, 2), x(-4.9 - v * 0.4, 4.4), x(-2 - v * 0.3, 5.9), x(2.6 - v * 0.3, 5.9), x(4.9 - v * 0.4, 4.4), x(4.6 - v * 0.3, 2)]); pl.plein([x(v * 1.1 - 3.4, 2.9), x(v * 1.1 + 3.4, 2.9), x(v * 2.2 + 3.8, 1.5 - t.pitch * 0.6), x(v * 2.2 - 3.8, 1.5 - t.pitch * 0.6)]); },
  (pl, t, x) => { visage(pl, t, x); oreilles(pl, t, x); pl.plein([x(-2.8, 3.4), x(-2.2, 5.6), x(-0.8, 4.6), x(0.6, 6.4), x(1.2, 4.7), x(2.8, 5.4), x(2.8, 3.2)]); },
  // chapeau de feutre, un peu trop grand
  (pl, t, x) => { visage(pl, t, x); feutre(pl, t, x); },
  // bossue : un chignon maigre
  (pl, t, x) => { visage(pl, t, x); const w = -t.yaw * 3.4; pl.plein([x(-3.9 + w * 0.2, 1), x(-3.4 + w * 0.2, 4.4), x(w * 0.3, 5.5), x(3.4 + w * 0.2, 4.4), x(3.9 + w * 0.2, 1)]); pl.rond(x(w * 1.1, 5.4 - Math.abs(w) * 0.5), 1.9 * t.k); },
  // deux enfants : l'aîné en bonnet
  (pl, t, x) => { visage(pl, t, x); pl.doux([x(-4.4, 0.8), x(-3.9, 3.8), x(-1, 6), x(2.2, 5.6), x(4.1, 3.4), x(4.4, 0.8)]); pl.rond(x(-2.6 - t.yaw * 1.4, 6.5), 1.2 * t.k); },
  // gros homme : la nuque et le menton ne font qu'un
  (pl, t, x) => { visage(pl, t, x); oreilles(pl, t, x); const w = t.yaw; pl.doux([x(-3.8, 0), x(3.8, 0), x(5 + w * 0.6, -2.8), x(4 + w * 0.8, -5.6), x(-4 + w * 0.8, -5.6), x(-5 + w * 0.6, -2.8)]); pl.plein([x(-3.6, 2.4), x(-2, 5.2), x(2.4, 5.1), x(3.6, 2.4)]); },
  // chignon haut, une mèche défaite
  (pl, t, x, pan) => { visage(pl, t, x); const w = -t.yaw * 2.6; pl.doux([x(-4.1 + w * 0.2, 0), x(-3.9 + w * 0.2, 3.6), x(w * 0.2, 5.7), x(3.9 + w * 0.2, 3.6), x(4.1 + w * 0.2, 0), x(3 + w * 0.5, 2), x(-3 + w * 0.5, 2)]); pl.rond(x(w * 0.8, 6.9 - Math.abs(w) * 0.4), 2.5 * t.k); pl.trait(pan[0]!, pan[1]!); pl.trait(pan[1]!, pan[2]!); },
  // vieux : le crâne nu, deux touffes, une barbe qui a vécu
  (pl, t, x, pan) => { visage(pl, t, x); const w = t.yaw * 2.6; for (const s of [-1, 1]) { const u = borne(s * 4 - w * 1.2, -4.6, 4.6); pl.plein([x(u, 1.6), x(u + s * 1.7, 1.2), x(u + s * 2.1, -0.6), x(u + s * 1.2, -2.4), x(u - s * 0.6, -1.6)]); } pl.plein([x(w - 3, -1.8), x(w + 3, -1.8), x(w + 2.4, -4.4), pan[1]!, va(pan[2]!, p(0.5, 0)), va(pan[2]!, p(-0.5, 0)), va(pan[1]!, p(-2.2, 0.4)), x(w - 2.6, -4)]); },
  // jeune : tout en épis
  (pl, t, x) => { visage(pl, t, x); oreilles(pl, t, x); const w = -t.yaw; pl.plein([x(-4.2 + w, 0.4), x(-5.2 + w, 3.2), x(-3.8 + w, 3.6), x(-3.9 + w, 5.9), x(-1.8 + w, 5), x(-0.4 + w, 7), x(1.2 + w, 5.2), x(3.6 + w, 6), x(3.4 + w, 4), x(5 + w * 0.4, 3), x(3.8 + w * 0.4, 1.8), x(1.4, 3), x(-2.6, 2.4)]); },
];
/** la cadette, dont les nattes partent de travers */
const nattes: Coiffe = (pl, t, x) => { visage(pl, t, x); const w = -t.yaw * 1.6; pl.plein([x(-4, 0), x(-3.6, 3.8), x(0, 5.4), x(3.6, 3.8), x(4, 0)]); for (const s of [-1, 1]) { pl.membre(x(s * 3.9 + w, 0.4), 1, x(s * 5.8 + w, -1.8), 0.9); pl.rond(x(s * 6 + w, -2.4), 0.9); } };
/** Il dort contre l'épaule. Un petit poing dépasse du lange. */
const bebe = (pl: Plume, s: Voisin) => { const o = (x: number, v: number) => s.vu(x, 5, v); pl.plein(enveloppe([[o(-6.4, 7.4), 3.4], [o(-3.8, 4.8), 3]]), 110); pl.rond(o(-7.2, 12.2), 3, 110); pl.point(o(-7.8, 15.4)); pl.membre(o(-9, 8.4), 0.9, o(-10.4, 9.8), 0.8); };
const canne = (pl: Plume, s: Voisin) => { const o = s.vu(6.4, 4, 6.6), c = cote(s.q.ab!, 1, -0.6), l = s.sol ? Math.max(s.q.f1l!, s.q.f2l!) : DESSOUS; pl.membre(va(o, p(0.2, 0.6)), 0.85, p(o.u + 0.8, l), 0.75); pl.ligne([va(o, p(0, 1.4)), va(o, p(-0.6 * c, 2.8)), va(o, p(-2 * c, 3.4)), va(o, p(-3.4 * c, 2.6)), va(o, p(-3.6 * c, 1.2))]); };

const FICHU = 0, DEUX = 5, BEBE = 7, VIEUX = 8;
/** à la fenêtre, le corps continue derrière l'appui : on le voit quand il s'éloigne */
const DESSOUS = -30;
const GENS: Gens[] = [
  { ep: 5.2, h: 8.6, pente: 1.8, ventre: 5.6, k: 1, cou: 1, bras: 7, gros: 2, g: p(-2, 1.4), d: p(2.4, 1.6), jupe: true, tete: TETES[FICHU]! },
  { ep: 7, h: 10, pente: 0.9, ventre: 5.8, k: 1.04, cou: 1.4, bras: 8.2, gros: 2.4, g: p(-3, 1.6), d: p(2, 1.4), jupe: false, tete: TETES[1]!, corps: (pl, s) => { if (s.t.face > 0.9) for (const u of [-2.6, 2.6]) pl.galon(s.bas(u, 1.6), s.bas(u * 0.9, 9), 2, 170); } },
  { ep: 3.6, h: -0.3, pente: 0.8, ventre: 3.4, k: 0.86, cou: 0.2, bras: 6, gros: 1.4, g: p(-6, 1.1), d: p(6, 1.1), jupe: false, tete: TETES[2]! },
  { ep: 6.6, h: 9.8, pente: 1, ventre: 5.6, k: 1, cou: 1.2, bras: 8, gros: 2.2, g: p(-1.4, 1.5), d: p(3, 1.5), jupe: false, tete: TETES[3]! },
  { ep: 5, h: 7.4, pente: 1.6, ventre: 5.8, k: 0.95, cou: -1.6, tx: 3.6, bras: 6.8, gros: 1.8, g: p(0.4, 1.4), d: p(4.2, 1.5), jupe: true, tete: TETES[4]!, corps: (pl, s) => pl.plein(enveloppe([[s.vu(-3.4, -2.6, 8), 4.6], [s.vu(1, -1.4, 5.4), 4], [s.vu(-4.6, -1, 2), 3]])) },
  { ep: 3.6, h: 2.6, pente: 0.8, ventre: 3.4, k: 0.86, cou: 0.4, bras: 6, gros: 1.4, g: p(-3.4, 1.1), d: p(5.8, 1.1), jupe: false, tete: TETES[DEUX]! },
  { ep: 8.4, h: 9, pente: 1.4, ventre: 10.4, k: 1.06, cou: 0.6, bras: 8.4, gros: 3, g: p(-4, 1.8), d: p(4, 1.8), jupe: false, tete: TETES[6]! },
  { ep: 5, h: 9.4, pente: 1.6, ventre: 5.2, k: 0.97, cou: 1.6, bras: 7.2, gros: 1.9, g: p(-7.4, 5.4), d: p(-2.6, 5), jupe: true, une: 1, tete: TETES[BEBE]!, devant: bebe },
  { ep: 4.6, h: 9, pente: 1.8, ventre: 4.4, k: 0.98, cou: 0.6, bras: 7.2, gros: 1.7, g: p(6, 6), d: p(6.8, 7.4), jupe: false, une: -1, tete: TETES[VIEUX]!, devant: canne },
  { ep: 5, h: 8.4, pente: 1, ventre: 4.2, k: 0.96, cou: 1.4, tx: 1.4, bras: 7.6, gros: 1.6, g: p(-3, 1.3), d: p(3, 0), menton: true, jupe: false, tete: TETES[9]! },
];

export const voisin: Personnage<Voisin> = {
  base, anims, hauteur: 48, encre: 0.9, tremble: { px: 0.5, pen: 0.9, yaw: 0.07, roll: 1.6, pitch: 0.1, dx: 0.5, dy: 0.5 },
  liens: { panier: { n: 1, l: 5, a: 180, suit: 0, hz: 1.5, z: 0.16 }, battant: { n: 1, l: 7.6, a: 180, suit: 0.3, hz: 3, z: 0.08 }, pan: { n: 2, l: 2, a: 180, suit: 0, hz: 2.4, z: 0.32 }, suite: { n: 1, l: 6, a: 0, suit: 1, hz: 1.1, z: 0.8 } },
  // la tête est de face : elle tourne vers la cible, elle ne se retourne pas. Le doigt, lui, prend le bras qui est du bon côté.
  regarder(q, cible, tete, k) {
    const du = cible.u - tete.u, dv = cible.v - tete.v, loin = Math.hypot(du, dv);
    q.yaw = mel(q.yaw!, borne(du / (18 + loin * 0.35), -1, 1), k); q.pitch = mel(q.pitch!, borne(-dv / (14 + loin * 0.5), -0.8, 1), k); q.px = q.px! + k * q.yaw!; q.pen = q.pen! + k * q.yaw! * 2;
    if (q.doigt! > 0.02 && loin > 1) { const w = q.dw!, x = du / loin * 14.4, y = dv / loin * 14.4 + 1.6, g = lisse(3, -3, du) * k; q.dx = mel(q.dx!, x, k); q.dy = mel(q.dy!, y, k); q.gx = mel(q.gx!, x, k); q.gy = mel(q.gy!, y, k); q.gw = Math.max(q.gw!, w * g); q.dw = w * (1 - g); }
  },
  poser(i) {
    const { q, dt, du, dv, c } = i, f = i.forme ?? 0, n = f % 10, gens = GENS[n]!, debout = f >= 10, petit = gens.h < 5, air = (i.air - 0.5) * q.ra!;
    // debout, il n'a plus d'appui : il se tient droit, et l'enfant a la taille d'un enfant
    const plie = debout ? q.plie! : 0, sol = debout ? (petit ? 14 : 25) * (1 - 0.58 * plie) : 0, leve = debout ? petit ? 9 : 5 : 0, berce = n === BEBE ? Math.sin(i.t * 1.7) : 0, loin = debout ? 0 : borne(q.loin!);
    const py = q.py! * (petit ? 0.4 : 1), h = (gens.h + leve) * (1 - 0.16 * plie) + py + air * 0.8, fond = p(q.px! + berce * 0.7, sol), pen = q.pen! + berce * 1.6, bas: Trait = (x, y) => dans(fond, pen, x, y + (y > 0 ? leve : 0));
    // au fond de la pièce il est plus petit, et tout se rapproche de la hauteur des yeux : l'appui coupe son corps plus bas
    if (!debout) { q.ech = 1 - 0.34 * loin; q.dz = 0.75 * (gens.h + gens.cou + 4.2 * gens.k) * (1 / q.ech - 1); }
    const tx = gens.tx ?? 0, vo = q.voute!, B = q.ab!, vu = (x: number, y: number, w: number) => bas(cote(B, x, y), w);
    const nuque = dans(fond, pen, cote(B, tx * 0.6, Math.abs(tx) * 0.5 + vo * 1.2), h + 0.6 - Math.abs(vo) * 0.25), k = gens.k, dos = Math.cos(q.at! * RAD), tourne = Math.sin(q.at! * RAD);
    // vu de trois quarts dos, un profil n'est encore qu'une joue ; et qui baisse la tête, de dos, montre son chapeau
    const yaw = borne(q.yaw! * dos + tourne * (dos < 0 ? Math.abs(tourne) : 1), -1, 1), pitch = q.pitch! * (dos < 0 ? mel(1, -1, lisse(0, 0.8, -dos)) : 1), face = lisse(-0.5, 0.1, dos);
    const t: Tete = { o: va(nuque, p(cote(B, tx * 0.6, Math.abs(tx) * 0.4 + vo * 0.8) + q.tx! + yaw * 0.9, gens.cou + 4.2 * k + q.ty! - Math.max(0, q.pitch!) * 1.1)), r: q.roll! + pen * 0.5, yaw, pitch, k, face };
    // le cadet regarde là où l'aîné regarde, un temps après
    let t2: Tete | undefined;
    if (n === DEUX) { c.suite!.suivre(p(0, 0), t.yaw * 70, dt, 0, 0); const r = c.suite!.pts[1]!; t2 = { o: va(t.o, p(-8.6 + q.px! * 0.4, -2.6 - q.py! * 0.3 - (debout ? 3 : 0))), r: 3 - t.r * 0.6, yaw: borne(Math.atan2(r.u, r.v) / RAD / 70, -1, 1), pitch: t.pitch * 0.8, k: k * 0.92, face }; t.o = va(t.o, p(2.4, 0)); }
    const x: Trait = (a, b) => dans(t.o, t.r, a * k, b * k), he = h - gens.pente, eg = dans(fond, pen, cote(B, -gens.ep, vo), he), ed = dans(fond, pen, cote(B, gens.ep, vo), he);
    const demi = large(B, gens.ep, gens.ep * 0.55), bord = (s: number) => va(dans(fond, pen, cote(B, 0, vo * 0.7) + s * demi, he), p(s * gens.gros * 0.7, 0));
    c.pan!.suivre(x(n === VIEUX ? t.yaw * 2 : n === BEBE ? -3.6 : t.yaw * 2.4, n === BEBE ? -1 : -5), 0, dt, du, dv);
    // mains : chez elles, au bout d'un geste, ou sur les yeux
    const M = q.am!, tient = (s: number, m: P) => debout ? entre(m, vu(s * gens.ep * 0.62, gens.ep * 0.4 + vo * 0.7, h - leve - 5), q.bret!) : m;
    const chez = (m: P, s: number): P => gens.devant && m.v > 3 ? vu(m.u, 4, m.v) : tient(s, debout ? gens.jupe ? bas(cote(M, s * 1.4, gens.ventre * 0.9), -0.4 + s * 0.4) : bas(cote(M, s * (gens.ep + 1.2), s < 0 ? q.bg! : q.bd!), -3.4) : m);
    // sur les yeux : l'une contre l'autre, ou une seule, en travers. La lampe : à côté du visage, ou cachée en bas
    const yeux = (s: number) => (gens.une ? x(t.yaw * 2.2 + s * 0.5, 0.5 - t.pitch) : x(t.yaw * 2.2 + s * 2.1, 0.3 - t.pitch)), lampe = p(debout ? mel(0, t.o.u + q.lx!, lisse(-0.3, 0.4, q.lv!)) : t.o.u + q.lx!, debout ? mel(sol + 1, t.o.v, Math.max(0, q.lv!)) : t.o.v * q.lv!);
    const genou = deuxOs(p(q.px!, sol + 1), p(0, 2), 12.2, 12.2, -1).coude, main = (e: P, m: P, w: number, gx: number, gy: number, s: number, prise = 0, coude = 0, tient = 0) => {
      const couvre = gens.une && gens.une !== s ? 0 : q.yeux!, l = gens.bras, o = entre(entre(entre(entre(m, va(e, p(gx * l / 7.6, gy * l / 7.6)), gens.une && gens.une !== s ? w * (1 - lisse(0, 0.1, q.yeux!)) : w), s > 0 && q.appui! > 0 ? entre(p(q.ox!, q.oy!), va(genou, p(1.4, 1.6)), q.appui! / (q.appui! + q.pris!)) : p(q.ox!, q.oy!), prise), yeux(s), couvre), lampe, tient), haut = lisse(-0.4, 0.5, (o.v - e.v) / l) * (1 + coude) * (1 - q.bret!);
      // main en bas, le coude s'écarte sur l'appui ; main levée, il s'ouvre ; sur les yeux, il reste haut et près du corps ; sous la lampe, il pend
      const pli = 2 * haut - 1, r = deuxOs(e, o, l, l, B ? borne(cote(B, s * pli, -pli), -1, 1) : s * pli), c = entre(entre(r.coude, p(e.u + s * 2.2, Math.min(e.v, r.bout.v - 5) - 1.6), couvre), p(e.u + s * 1.8, e.v - mel(6, 3.4, lisse(0, 1, q.lv!))), tient);
      return { c, m: r.bout, a: angle(c, r.bout) };
    };
    const g = main(eg, chez(gens.g, -1), q.gw!, q.gx!, q.gy!, -1, debout ? q.pris2! : 0), d = main(ed, gens.menton && !debout ? x(1.6, -5.4) : chez(gens.d, 1), q.dw!, q.dx!, q.dy!, 1, borne(q.pris! + q.appui!), q.coude!, borne(q.lampe!));
    // tant qu'il tient l'anse, le panier est au bout de ses doigts ; lâché, il reste là, même quand le geste est fini
    const anse = entre(entre(p(q.ox!, q.oy!), entre(d.m, entre(d.c, d.m, 0.4), q.aubras!), q.pris!), p(q.ox!, ANSE), q.terre!); anse.v = Math.max(anse.v, ANSE); if (q.panier! > 0.9) i.laisse = q.terre! > 0.5 ? i.laisse ?? p(q.ox!, ANSE) : undefined;
    c.panier!.suivre(anse, 0, dt, du, dv); c.battant!.suivre(dans(d.m, q.ca!, 0, -1.6), q.ca!, dt, du, dv);
    return { gens, sol, genou, cache: loin > 0.985, bords: [bord(-1), bord(1)], vu, q, t, t2, eg, ed, cg: g.c, cd: d.c, mg: g.m, md: d.m, ag: g.a, ad: d.a, nuque, bas, pan: c.pan!.pts, lampe: q.lampe! > 0.96 ? va(d.m, p(0, 1)) : null, feu: q.fl! * (debout ? lisse(0, 0.4, q.lv!) : 1), yeux: q.yeux!, loin, plie, anse, battant: c.battant!.pts };
  },
  tete: s => s.t.o,
  oeil: s => s.loin > 0.7 || s.yeux > 0.4 || Math.cos(s.q.at! * RAD) < 0.2 ? [] : [...regards(s.t), ...(s.t2 ? regards(s.t2) : [])], // les mains sur les yeux les éteignent
  flamme: s => s.lampe && s.feu > 0.05 ? { o: va(s.lampe, p(0, 5)), v: s.feu } : null,
  articulations: s => [s.nuque, s.t.o, s.eg, s.ed, dans(s.t.o, s.t.r, 4 * s.t.yaw, 0), s.cg, s.mg, s.cd, s.md],
  dessiner(pl, s, i) {
    if (s.cache) return; if (s.sol) peindre(pl, s, i); else { pl.plonger(() => peindre(pl, s, i), i.q.dz!); if (s.loin > 0) pl.c.palir(255 * lisse(0, 1, s.loin)); }
  },
};
function peindre(pl: Plume, s: Voisin, i: Instant) {
  const { gens, bas, nuque: n } = s, q = i.q, coiffe = (t: Tete, f: Coiffe) => f(pl, t, (a, b) => dans(t.o, t.r, a * t.k, b * t.k), s.pan);
  if (s.sol) jambes(pl, s);
  if (s.t2) { const e = s.t2.o; pl.plein([va(e, p(-1.4, -2)), va(e, p(1.4, -2)), va(e, p(3.4, -5)), va(e, p(3.4, -10)), p(e.u + 5, s.sol ? 2.4 : DESSOUS), p(e.u - 5, s.sol ? 2.4 : DESSOUS), va(e, p(-3.4, -10)), va(e, p(-3.4, -5))]); if (s.sol) for (const u of [-2, 2]) pl.membre(p(e.u + u, 3), 0.9, p(e.u + u, 0.6), 1.1); coiffe(s.t2, nattes); if (!s.sol) for (const u of [-5, 4]) pl.membre(p(e.u + u, 0), 0.9, p(e.u + u, 1.5), 1); }
  const y0 = s.sol ? -1 : DESSOUS, v = large(q.ah!, gens.ventre, gens.ventre * 0.8), m = (q.ab! + q.ah!) / 2, w = large(m, gens.ventre, gens.ventre * 0.8) * 1.02, av = cote(m, 0, gens.ventre * 0.16);
  pl.doux([bas(-v, y0), bas(av - w, gens.h * 0.35), s.bords[0], va(n, p(-2.2, 0.4)), va(n, p(2.2, 0.4)), s.bords[1], bas(av + w, gens.h * 0.35), bas(v, y0)]);
  gens.corps?.(pl, s); pl.membre(va(n, p(0, -1)), 2.1 * gens.k, entre(n, s.t.o, 0.6), 1.9 * gens.k);
  const yeux = (gauche: boolean) => (gens.une && (gens.une < 0) !== gauche ? 0 : s.yeux), bras = (gauche: boolean) => {
    const [e, c, m, a] = gauche ? [s.eg, s.cg, s.mg, s.ag] : [s.ed, s.cd, s.md, s.ad], l = 100, k = gens.jupe || q.bret! > 0.5 ? l * s.t.face : l; pl.membre(e, gens.gros, c, gens.gros * 0.9, l); pl.membre(c, gens.gros * 0.85, m, gens.gros * 0.62, k); if (yeux(gauche) > 0.15) paume(pl, m, c, gauche ? -1 : 1, gens.k * mel(0.7, 1, yeux(gauche)), !!gens.une); else pl.main(m, a, gauche ? 0.2 : q.od!, gens.k * 0.95, k); // de dos, le corps cache les mains jointes devant lui
    if (q.doigt! > 0.3 && (q.gw! > q.dw!) === gauche) pl.membre(m, 0.8, dans(m, a, 0, 5.6), 0.55);
  };
  // sous le menton ou sur les yeux, les mains passent devant le visage
  const devant = s.yeux > 0.15; if (!devant) { bras(true); bras(false); } coiffe(s.t, gens.tete); const c = i.chapeau ?? 0; if (c > 0.02) feutre(pl, s.t, (a, b) => dans(s.t.o, s.t.r, (a * c + q.hx!) * s.t.k * 1.1, (b * c + 1.6 + q.hy! + 5 * (1 - c)) * s.t.k * 1.1)); if (devant) { bras(true); bras(false); if (s.t2) petites(pl, s.t2, s.yeux); }
  const l = i.laisse, h = s.lampe; if (l) pl.raide(() => panier(pl, l, 0, 1)); else if (q.panier! > 0.02) { const b = i.c.panier!.pts[1]!; pl.raide(() => panier(pl, s.anse, angle(b, s.anse) * lisse(ANSE, ANSE + 5, s.anse.v), q.panier!)); }
  if (q.clochette! > 0.02) pl.raide(() => clochette(pl, s, q.ca!, q.clochette!)); if (q.planche! > 0.02) pl.raide(() => planche(pl, s.mg, q.pa!, q.planche!));
  gens.devant?.(pl, s); if (h) pl.raide(() => lampeHuile(pl, h, s.feu, i.t));
}
/** Une main à plat sur les yeux, doigts vers le front (`travers` : en travers du visage, le poignet du côté du coude). Le jour passe entre les deux mains et entre les doigts. */
function paume(pl: Plume, o: P, coude: P, s: number, k: number, travers: boolean) {
  const a = travers ? -s * 74 : -s * 9, h = travers ? 1.25 : 1, f = (x: number, y: number) => dans(o, a, x * k * h, y * k * h), pts = [f(-1.2, -3), f(1.2, -3), f(2, -1.2), f(2, 1.8), f(1.3, 2.9), f(0, 3.2), f(-1.3, 2.9), f(-2, 1.8), f(-2, -1.2)];
  pl.membre(entre(coude, o, 0.5), 1.4 * k, f(0, -2.6), 1.3 * k); pl.plein(pts); const fente = (x: number, a: number, b: number, v: number) => { for (let y = a; y <= b; y += 0.5) pl.ajour(f(x, y), v); };
  if (travers) for (const [x, v] of [[-s * 2, 150], [-1.2, 90], [0, 90], [1.2, 90]] as const) fente(x, x === -s * 2 ? -3 : 0, 3.2, v); else { if (s > 0) fente(-2.1, -2, 3, 140); fente(0, 0.4, 3, 90); }
}
/** La cadette fait comme l'aîné. */
const petites = (pl: Plume, t: Tete, k: number) => { for (const s of [-1, 1]) { const m = dans(t.o, t.r, s * mel(4.4, 1.8, k) * t.k, mel(-7, 0.2, k) * t.k), c = va(t.o, p(s * 4.2, -6.4)); pl.membre(va(t.o, p(s * 2.6, -6)), 1.1, c, 1, 100); pl.membre(c, 1, m, 0.9, 100); paume(pl, m, c, s, t.k * 0.85, false); } };
/** Un point de lui (x de côté, y devant), vu quand il est tourné de `a` degrés ; et la demi-largeur d'un corps ovale. */
const cote = (a: number, x: number, y: number) => x * Math.cos(a * RAD) + y * Math.sin(a * RAD), large = (a: number, x: number, y: number) => Math.hypot(x * Math.cos(a * RAD), y * Math.sin(a * RAD));
const regards = (t: Tete): P[] => { const a = Math.abs(t.yaw), x = (u: number) => dans(t.o, t.r, u * t.k, (0.5 - t.pitch * 1.3) * t.k), e = 1.7 * (1 - a * 0.45); return a > 0.62 ? [x(t.yaw * 2.5)] : [x(t.yaw * 2.3 - e), x(t.yaw * 2.3 + e)]; };
/** hauteur de l'anse quand le panier est par terre */
const ANSE = 9;
/** un panier rond, son anse, un linge qui dépasse */
function panier(pl: Plume, o: P, a: number, k: number) {
  const h = (x: number, y: number) => dans(o, a, x * k, y * k);
  pl.ligne([h(-3.6, -4.6), h(-3.4, -2), h(-1.6, -0.2), h(1.6, -0.2), h(3.4, -2), h(3.6, -4.6)]); pl.plein([h(-4.8, -4.4), h(-1, -3.4), h(2.6, -4), h(4.8, -4.4), h(4, -8), h(3, -9), h(-3, -9), h(-4, -8)], 90); pl.galon(h(-3.4, -6.4), h(3.6, -6.4), 2, 150);
}
/** une clochette à main, et son battant qui la suit en retard */
function clochette(pl: Plume, s: Voisin, a: number, k: number) {
  const h = (x: number, y: number) => dans(s.md, a, x * k * 1.15, y * k * 1.2), b = s.battant[1]!;
  pl.membre(h(0, 1.8), 0.8, h(0, -1.6), 0.7); pl.plein([h(-1.4, -1.4), h(1.4, -1.4), h(2.1, -3.6), h(3.4, -6.2), h(3.4, -7), h(-3.4, -7), h(-3.4, -6.2), h(-2.1, -3.6)], 90); if (k > 0.9) pl.trait(b, va(b, p(0, -1)));
}
/** un bout de volet, tenu par le côté */
function planche(pl: Plume, m: P, a: number, k: number) {
  const h = (x: number, y: number) => dans(m, a, x, y * k); pl.plein([h(-1.4, -3), h(1.4, -3), h(1.4, 16), h(-1.4, 16)], 90); pl.galon(h(0, 0), h(0, 14), 4, 120);
}
/** Sa jupe quand elle descend : devant, l'étoffe se tend sur les genoux et retombe ; derrière, elle suit les reins. */
function genoux(pl: Plume, g: P, u0: number, h: number, l: number, o: number, y: number, q: PuppetPose) {
  const k = q.genoux!, e = q.ourlet!, m = mel(0.5 * (u0 + l + o), Math.max(g.u + 2.2, 0.5 * (u0 + l + o)), k), d = Math.min(0, u0) * -0.4;
  const arc = (a: P, b: P, c: P) => [0, 0.25, 0.5, 0.75, 1].map(t => entre(entre(a, b, t), entre(b, c, t), t));
  pl.plein([...arc(p(u0 + l, h), p(2 * m - 0.5 * (u0 + l + o + e), g.v), p(o + e, y)), ...arc(p(e - o, y), p(0.5 * (u0 - l - o) + d, h * 0.62), p(u0 - l, h))]);
}
function jambes(pl: Plume, s: Voisin) {
  const u0 = s.bas(0, 0).u, v = s.gens.ventre, h = s.sol + 1, q = s.q, jupe = s.gens.jupe, w = jupe ? 1.7 : Math.min(v * 0.5, 3.6);
  // un pied vers le fond est plus haut dans l'image ; de profil, il montre sa pointe
  const pied = (c: 1 | -1) => { const i = c < 0 ? 1 : 2, a = q[`f${i}a`]!, y = q[`f${i}l`]! + Math.max(0, -q[`f${i}d`]!) * 0.3, u = q[`f${i}k`]! * (w + 0.9), o = c * 0.4 * Math.cos(a * RAD), pte = 2.6 * Math.sin(a * RAD); return { u, y, o, g: 2 + Math.max(0, -pte), d: 2 + Math.max(0, pte), genou: pte * 0.35 * Math.min(1, y) }; };
  if (jupe) {
    const l = large(q.ah!, v, v * 0.8), o = large(q.aj!, 1, 0.78) * (v + 2.6 + 2.4 * s.plie), a = q.aj! * RAD, y = mel(3 - 2 * s.plie, 3.2, q.sol!); // ses plis ne sont pas les mêmes tout autour : l'ourlet ondule quand elle tourne
    if (q.genoux! > 0.01) genoux(pl, s.genou, u0, h, l, large(q.aj!, 1, 0.78) * (v + 2.6), y, q); else pl.plein([p(u0 - l, h), p(u0 + l, h), p(o * (1 + 0.09 * Math.sin(2 * a)), y), p(-o * (1 + 0.09 * Math.sin(3 * a)), y)]); for (const c of [-1, 1] as const) { const f = pied(c); pl.plein([p(f.u - 1.6, f.y + 3), p(f.u + 1.6, f.y + 3), p(f.u + f.d, f.y), p(f.u - f.g, f.y)]); } return;
  }
  if (q.sol! > 0.6) { const l = 5 * lisse(0.6, 1, q.sol!); pl.membre(p(u0 - l, 2.8), 1.7, p(u0 + l, 2.8), 1.7); } // en tailleur, les chevilles se croisent
  for (const c of [-1, 1] as const) {
    const f = pied(c), u = mel(f.u, c * 1.6, q.sol!), b = u0 + cote(q.ah!, c * w, 0), a = q.sol!, g = p(mel(mel(b, u, 0.5) + c * 5 * s.plie + f.genou, c * (w + 9), a), mel(h * 0.5 + 2 * s.plie + f.y * 0.5, 4.8, a)), l = mel(w * 0.81, 2, a); pl.plein([p(b - w, h), p(b + w, h), va(g, p(l, 0)), p(u + w * 0.62, 1 + f.y), p(u - w * 0.62, 1 + f.y), va(g, p(-l, 0))]); pl.plein([p(u - 1.8, 2 + f.y), p(u + 1.8, 2 + f.y), p(u + f.o + f.d, f.y), p(u + f.o - f.g, f.y)]);
  }
}
