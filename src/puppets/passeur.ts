/**
 * LE PASSEUR. Une capuche dont la pointe retombe, un manteau usé, le dos un peu rond, un talon qui ne porte plus.
 * Il n'a jamais été qu'une ombre : ni souffle, ni visage. Tout ce qu'il ressent passe par les épaules.
 * À l'échelle 1 (37 px) c'est l'ombre exacte du tas du puits (`tas`) ; à 1,5 (56 px) c'est un homme.
 *
 * `forme` : ce qu'il porte. 0 rien, 1 la lanterne éteinte, 2 la lanterne d'un souvenir (allumée). 3 : la main tient, mais c'est la marionnette `lampe` qu'on voit dedans.
 * `mue`   : -1 cornes .. +1 ailes. Quand elle retombe à 0, elles se détachent et tombent en cendre.
 */
import type { PuppetPose } from '../core/types';
import { atelier, borne, bruit, lisse, mel, TAU, temps, type Anim, type Cle } from './pose';
import { chaussure, robe, type Plume } from './plume';
import { humain } from './humain';
import { angle, dans, dir, entre, p, RAD, REPOS, va, type Corps, type Gabarit, type P } from './squelette';
import type { Instant } from './personnage';
import { CONTACT } from './contacts';
import { lacher, tenir } from './appuis';
import { cerfVolant } from './enfant';
import { lampe, lanterne } from './lampe';
import { Mue } from './mue';

/** l'ombre du tas : tout en capuche, comme un dessin d'enfant */
const gabarit: Gabarit = { cuisse: 7, tibia: 6.6, reins: 3.4, buste: 5.4, cou: 1.2, crane: 3.6, bras: 7.8, avant: 7.6, carrure: 0.6 };
/** le même, à sa vraie taille : de plus longues jambes, un dos, une tête à la bonne mesure. Même hauteur totale. */
const HOMME: Gabarit = { cuisse: 8.4, tibia: 7.9, reins: 3.9, buste: 6.5, cou: 1, crane: 2.7, bras: 8.7, avant: 8.4, carrure: 0.7 };
const JAMBES = 0.18, BRAS = 0.12, CAPUCHE = 0.3, LARGE = 0.12;
/** 0 = l'ombre du tas, 1 = un homme */
const homme = (i: Instant) => borne(((i.echelle ?? 1) - 1) / 0.5) * (1 - borne(i.q.tas!));

const base: PuppetPose = {
  ...REPOS, by: 14, bust: 3, dos: 8, cou: 8, tete: 6, m1x: 4.4, m1y: -12.8, m2x: 1.6, m2y: -13, a1: 0, a2: 0, o1: 0.1, o2: 0.1, f1x: 1.6, f2x: -2.2, g1: 0.5, g2: 0.6,
  // un mort n'a pas de souffle ; `vif` 0 : plus la moindre dérive non plus
  rf: 0, ra: 0, vif: 1,
  // tas : part de la silhouette exacte · face : la capuche tournée vers nous · yeux : ce qui luit dedans · pan : assis haut, le manteau retombe derrière jusqu'au sol
  tas: 0, face: 0, yeux: 0, pan: 0,
  // etend : assis par terre, les jambes allongées de toute leur longueur
  etend: 0,
  // debout sur ses deux pieds : le poids est dessus, ils ne glissent pas (voir appuis.ts). À terre, à genoux, à l'échelle, le geste les mène
  appui: 0,
  // la lanterne. hx hy : la main qui la tient, en px d'un homme de 56 px, comme la lampe que personne ne tient. tient : cette main se règle sur elle quand il en porte une ; poing : même s'il n'en porte pas. sol 1 : posée en lx
  hx: 8, hy: 31, tient: 1, poing: 0, sol: 0, lx: 11, vise: 0,
  // ce qu'il a en main : bol, cuillère, un tout petit manteau, un cerf-volant en (jx, jy)
  bol: 0, cuil: 0, petit: 0, cerf: 0, jx: 0, jy: 0,
  // l'enfant : sx sy où il est assis pendant qu'on le hisse, perche 1 = posé sur les épaules ; ldos ltete : nos mains sur son dos, sur ses cheveux
  sx: 6, sy: 13, perche: 0, ldos: 0, ltete: 0,
};
const { cles } = atelier(base);
const D = CONTACT.porteHomme / 1.5;
/** le front contre notre porte, une paume, l'autre poing */
const FRONT: PuppetPose = { tient: 0, front: 1, frontx: D - 0.8, bust: 13, dos: 14, cou: 12, tete: 26, c1: 1, t1x: D - 1, t1y: 20.4, a1: 6, o1: 0.7, c2: 1, t2x: D - 1.2, t2y: 25.4, a2: 10, o2: 0, f1x: -2, f2x: -6.6, f2a: -14, by: 13.4 };

/** Rejoue un geste de la lampe que personne ne tient : c'était lui, le bras est le même. */
function comme(nom: string, t: number, q: PuppetPose) { const a = lampe.anims[nom]!, r = { ...lampe.base }; a.jeu(temps(a, t), r); q.hx = r.hx!; q.hy = r.hy!; q.vise = r.vise!; return r; }

/** Un pas long, un pas court : il se laisse tomber sur le talon cassé, s'en relève à moitié, et l'autre jambe rattrape. */
const CYCLE = 1.26, COURT = 0.72, ALLURE = 23 / 1.5;
interface Appui { pose: number; duree: number; devant: number; leve: number }
/** appui à vitesse constante, puis la jambe passe ; `devant` : où le pied se pose, par rapport au bassin */
function boite(t: number, q: PuppetPose, i: 1 | 2, a: Appui, v: number, cycle: number) {
  const u = ((t - a.pose) % cycle + cycle) % cycle, fin = a.devant - v * a.duree; let x: number, y = 0, r = 0;
  if (u < a.duree) { const k = u / a.duree; x = a.devant - v * u; r = k < 0.1 ? 12 * (1 - k / 0.1) : k > 0.74 ? -34 * lisse(0.74, 1, k) : 0; }
  else { const k = (u - a.duree) / (cycle - a.duree); x = mel(fin, a.devant, lisse(0, 1, k)); y = Math.sin(k * Math.PI) * a.leve * (1 - 0.3 * k); r = -34 * (1 - lisse(0, 0.5, k)) + 12 * lisse(0.65, 1, k); }
  q[`f${i}x`] = x; q[`f${i}y`] = y; q[`f${i}a`] = r;
}
/** bosse d'un instant `d` et d'une durée `w`, sur un cycle */
const bosse = (t: number, d: number, w: number, cycle: number) => { const u = ((t - d) % cycle + cycle) % cycle; return u < w ? Math.sin(u / w * Math.PI) : 0; };
function boiter(t: number, q: PuppetPose) {
  const c = (d: number, w: number) => bosse(t, d, w, CYCLE), tombe = c(COURT + 0.03, 0.44), s = Math.sin((t - 0.2) / CYCLE * TAU);
  Object.assign(q, { by: 13.9 - 0.7 * c(0, 0.3) - 1.9 * tombe + 0.5 * c(0.3, 0.42), bust: 5 + 5 * tombe, dos: 9, tete: 7 - 3 * tombe, m1x: 2.8 - 4.6 * s, m2x: 2 + 4.6 * s, m1y: -13, m2y: -12.8 });
  boite(t, q, 2, { pose: 0.03, duree: 0.88, devant: 6.4, leve: 2 }, ALLURE, CYCLE); boite(t, q, 1, { pose: COURT + 0.05, duree: 0.6, devant: 4.4, leve: 1.1 }, ALLURE, CYCLE); comme('portee', t, q); q.appui = 1;
}
/** Le même pas, quand il faut suivre quelqu'un : plus long, plus penché, et le talon cassé le jette en avant. */
const VIF = 0.92, VITE = 38;
function presser(t: number, q: PuppetPose) {
  const c = (d: number, w: number) => bosse(t, d, w, VIF), tombe = c(0.52, 0.32), s = Math.sin((t - 0.14) / VIF * TAU);
  Object.assign(q, { by: 13.2 - 0.8 * c(0, 0.2) - 1.5 * tombe + 0.5 * c(0.24, 0.28), bust: 9 + 5 * tombe, dos: 9, tete: 5 - 3 * tombe, m1x: 2.8 - 6 * s, m2x: 2.4 + 6 * s, m1y: -12.6, m2y: -12.4, appui: 1 });
  boite(t, q, 2, { pose: 0.02, duree: 0.47, devant: 8.6, leve: 2.6 }, VITE, VIF); boite(t, q, 1, { pose: 0.52, duree: 0.36, devant: 6, leve: 1.6 }, VITE, VIF); comme('portee', t / VIF * CYCLE, q);
}
const PAS = [{ t: 0.03, nom: 'pas' }, { t: COURT + 0.05, nom: 'pas_court' }];

// ───────────────────────── POSES QUI REVIENNENT ─────────────────────────
/** Un genou à terre, une main ouverte sur l'autre genou. */
const GENOU: PuppetPose = { by: 9, bx: -1.4, bust: 5, dos: 9, cou: 8, tete: 8, f1x: 6.4, f2x: -9.6, f2a: -66, c1: 1, t1x: 9.4, t1y: 12, a1: 104, o1: 0.45, m2x: 0.6, m2y: -11.6, tient: 0, sol: 1, lx: -9 };
/** Assis par terre, les jambes devant, une main derrière. */
const TERRE: PuppetPose = { by: 3.2, bx: -6, bust: -19, dos: 13, cou: 12, tete: 22, etend: 1, f1x: 7, f1a: 50, f2x: 6, f2a: 40, g1: 0.6, g2: 0.6, c2: 1, t2x: -13, t2y: 1.2, a2: 190, o2: 0.5, c1: 1, t1x: 0.6, t1y: 6.4, a1: 110, o1: 0.3, tient: 0, sol: 1, lx: -18 };
/** Le pied `n` se lève en `a` s et se repose en `b`, de `x` à `y` ; entre deux pas il ne bouge pas. */
const UN_PAS = (n: 1 | 2, a: number, b: number, x: number, y: number): Cle[] => { const X = `f${n}x`, Y = `f${n}y`; return [[a, { [X]: x, [Y]: 0 }], [(a + b) / 2, { [Y]: 1.8 }], [b, { [X]: y, [Y]: 0 }]]; };
/** Assis au bord d'un lit, le bol dans une main. */
const LIT: PuppetPose = { by: 7.2, bx: 0, bust: 5, dos: 15, cou: 12, tete: 22, f1x: 8.4, f2x: 6.2, pan: 1, tient: 0, sol: 1, lx: -11 };
/** Un genou à terre, les bras grands ouverts : le petit n'a plus qu'à courir. */
const OUVERT: PuppetPose = { ...GENOU, bust: -3, dos: 4, cou: 4, tete: 2, c1: 0, c2: 0, m1x: 12.4, m1y: 3.6, a1: -24, o1: 1, k1: 1, m2x: -10.4, m2y: 3.4, a2: 24, o2: 1, k2: -0.7 };
/** Assis à table, le dos au dossier, les avant-bras sur le bois. */
const ATTABLE: PuppetPose = { ...LIT, pan: 0, by: 8.4, bx: -1.4, bust: 5, dos: 11, cou: 9, tete: 14, f1x: 9, f2x: 7, c1: 1, t1x: 10.6, t1y: 18.8, a1: 96, o1: 0.3, c2: 1, t2x: 8.6, t2y: 18.6, a2: 92, o2: 0.2 };
const BOL: PuppetPose = { ...LIT, bol: 1, cuil: 1, c2: 1, t2x: 10.2, t2y: 12.6, a2: 80, o2: 0.4, c1: 1, t1x: 9.4, t1y: 17.6, a1: 142, o1: 0 };
/** La cuillère en l'air. Rien ne bouge : ni la main, ni la tête. */
const ARRET: PuppetPose = { ...BOL, bust: 4, dos: 14, tete: 16, t1x: 11.8, t1y: 18, a1: 96, vif: 0 };
const EPAULE: Cle[] = [[0.1, { ep: 0 }], [0.2, { ep: 2.6 }, 'choc'], [0.34, { ep: 2.4 }], [1, { ep: 0 }], [1.1, { ep: 0 }]];
/** Une main posée sur les cheveux du petit. */
const VEILLE: PuppetPose = { ...TERRE, dos: 15, cou: 16, tete: 34, ltete: 1, t1x: 2, t1y: 14, a1: 110, o1: 0.2, vif: 0.4 };
/** Sur le ventre. Les coudes portent tout. */
const VENTRE: PuppetPose = { by: 3, bx: -4, bust: 76, dos: 0, cou: -26, tete: 44, f1x: -17, f2x: -18, f1a: -80, f2a: -80, g1: 0.4, g2: 0.4, c1: 1, c2: 1, t1x: 12, t1y: 1, t2x: 9, t2y: 1, a1: 90, a2: 90, o1: 0.4, o2: 0.4, tient: 0, sol: 1, lx: -30 };
const RAMPE = 2.1, POUSSE = 6.6;
/** le petit au bout des bras, par-dessus la tête, puis assis sur la nuque */
const HISSER: Cle[] = [
  [0.95, { by: 14.6, bx: -0.6, bust: -8, dos: 0, cou: 4, tete: -22, sx: 2.6, sy: 38 }], [1.2, { by: 14.8, bust: -6, tete: -16, sx: -0.6, sy: 41, perche: 0, ldos: 1 }], [1.62, { perche: 1, ldos: 0, by: 12.4, bust: 6, dos: 7, tete: 22, cou: 18, sx: -6, sy: 40 }, 'choc'],
  [2.1, { by: 14.2, bust: 0, tete: 17, cou: 22 }], [2.4, { by: 13.8, bust: 1, bx: 0 }],
];
const DU_TAS: PuppetPose = { tas: 1, vif: 0, tient: 0, bx: 0, by: 14, ep: 0, bust: 0, dos: 0, cou: 0, tete: 0, m1x: 14, m1y: -1.7, a1: 0, k1: 0.15, o1: 0, m2x: 0, m2y: -8, f1x: 1.4, f2x: -2.4 };

const anims: Record<string, Anim> = {
  // L'ombre du tas, au pixel près. Elle ne bouge pas : ce n'est pas encore quelqu'un.
  tas: cles(4, true, [[0, DU_TAS]]),
  // Et puis si : elle respire. Elle part de l'image exacte, sans saut. À la première touche, l'épaule.
  tas_vit: cles(3.8, true, [[0, DU_TAS], [1.5, { by: 16, bust: -5, dos: -3, tete: -5, m1y: -0.6, m2y: -7 }], [1.95, { by: 15.8, bust: -5, tete: -4 }], [3.8, DU_TAS]], { fondu: 0.35 }),
  tas_frisson: cles(1.1, false, [[0, DU_TAS], [0.13, { by: 12, bx: 2.4, bust: 11, dos: 6, tete: 12, m1x: 11.4, m1y: 1 }, 'choc'], [0.24, { bx: -1.6, bust: -4, m1x: 15 }], [0.35, { bx: 1.4, bust: 6, m1x: 12.6, by: 12.8 }], [0.48, { bx: -0.6, bust: -1, tete: 6 }], [1.1, DU_TAS]], { fondu: 0.12, evts: [{ t: 0.13, nom: 'tressaille' }] }),
  // Le premier pas : la lanterne du tas rentre sous le manteau, et ce qui reste a deux jambes.
  sort_du_tas: cles(1.3, false, [
    [0, DU_TAS], [0.16, { by: 15.2, bust: -4, dos: -2, tete: -4, m1x: 14.4, m1y: -1 }], [0.8, { m1x: -0.6, m1y: -5, by: 13.6, bust: 8, dos: 6, tete: 10, tas: 1 }], [0.95, { m1x: -0.6, m1y: -8, tas: 1 }], [1.2, { tas: 0, m1x: 3.6, m1y: -12.2, by: 14, bust: 4, dos: 8, cou: 6, tete: 4 }], [1.3, { by: 13.9, m1x: 4, m1y: -12.6, vif: 1, k1: 0.6, f1x: 1.6, f2x: -2.2, m2x: 1.4, m2y: -12.6 }],
  ], { fondu: 0.16 }),
  // Le matin : la lumière avance, et le tas devient un homme. La lanterne rentre sous le manteau, le dos se déplie, et la tête se penche vers plus petit que lui.
  grandit: cles(5.5, false, [
    [0, DU_TAS], [0.8, { by: 15, bust: -3, dos: -2, tete: -3, m1x: 14, m1y: -1.2 }], [2.3, { m1x: -0.6, m1y: -5, by: 14.4, bust: 5, dos: 5, tete: 8, tas: 1 }], [3.6, { m1x: -0.6, m1y: -7 }], [4.2, { tas: 0, by: 14.4, bust: 0, dos: 5, cou: 4, tete: -4, m1x: 4, m1y: -12 }], [5.5, { by: 14, bust: 3, dos: 9, cou: 8, tete: 14, m1x: 4.4, m1y: -12.8, m2x: 1.6, m2y: -13, f1x: 1.6, f2x: -2.2, vif: 1, k1: 0 }],
  ]),
  // Debout tous les deux, face à face, et du jour entre eux : on ne voit que ces deux mains.
  tient_la_main: cles(9, true, [[0, { c1: 1, t1x: 9.8, t1y: 13.8, a1: 120, o1: 0, k1: 0.3, m2x: 1, m2y: -13, dos: 11, cou: 12, tete: 24, bust: 3, vif: 0.6 }], [2.6, { tete: 29, dos: 12 }], [5.2, { tete: 26, bx: 0.5, t1y: 14.1 }], [7.4, { tete: 22 }]], { fondu: 0.8 }),
  // Sa main part vers quelqu'un qui est trop loin. Elle s'ouvre, elle attend, elle redescend.
  tend_seul: cles(4.2, false, [
    [0, {}], [0.4, { m1x: 5, m1y: -12, bust: 4 }], [1.5, { m1x: 13, m1y: -5.4, k1: 0.4, o1: 0.7, bust: 7, dos: 9, tete: 6 }], [2.4, { m1x: 13.4, m1y: -5.6, o1: 0.8, tete: 6 }], [3.6, { m1x: 4.4, m1y: -12.8, k1: 1, o1: 0.1, bust: 4, dos: 11, cou: 10, tete: 20 }], [4.2, { bust: 4, dos: 11, cou: 10, tete: 22 }],
  ], { fondu: 0.6 }),
  // Debout, essoufflé, la main cherchée du côté où l'on peut aller.
  respire: cles(2.8, true, [[0, { by: 13.6, bust: 4, tete: 6 }], [1.1, { by: 14.5, ep: 1.7, bust: 0, tete: -2 }], [1.4, { by: 14.4, ep: 1.6 }], [2.8, { by: 13.6, ep: 0, bust: 4, tete: 6 }]], { fondu: 0.4, plus: (t, q) => { comme('tenue', t, q); } }),
  debout: cles(7.4, true, [[0, {}], [2.9, { bx: 0 }], [3.5, { bx: 1, by: 13.7, bust: 2, tete: 4 }], [6.2, { bx: 0.9, by: 13.8, bust: 2, tete: 8 }]], { plus: (t, q) => { comme('tenue', t, q); q.appui = 1; } }),
  marche: { duree: CYCLE, boucle: true, vitesse: ALLURE, evts: PAS, jeu: boiter },
  marche_vive: { duree: VIF, boucle: true, vitesse: VITE, fondu: 0.3, evts: [{ t: 0.02, nom: 'pas' }, { t: 0.52, nom: 'pas_court' }], jeu: presser },
  // On ouvre : il laisse la place, sans quitter la porte des yeux. Le même boitement, à l'envers.
  recule: { duree: CYCLE, boucle: true, vitesse: -ALLURE, fondu: 0.35, evts: PAS, jeu: (t, q) => { boiter(CYCLE - t % CYCLE, q); q.bust! -= 4; } },
  // Il court comme il marche : mal, et de tout son coeur.
  court: { duree: 0.62, boucle: true, vitesse: 33, fondu: 0.25, evts: [{ t: 0.03, nom: 'pas' }, { t: 0.36, nom: 'pas_court' }], jeu: (t, q) => {
    const c = (d: number, w: number) => bosse(t, d, w, 0.62), s = Math.sin((t - 0.1) / 0.62 * TAU), tombe = c(0.35, 0.2);
    Object.assign(q, { by: 13.2 - 1.6 * tombe - 0.8 * c(0.02, 0.2), dz: 1.4 * c(0.22, 0.14) + 0.8 * c(0.54, 0.1), bust: 15 + 5 * tombe, dos: 8, cou: 0, tete: 2, m1x: 2.4 - 6 * s, m1y: -9.6 + s, m2x: 3 + 6.4 * s, m2y: -9.4 - s, k1: 1, k2: 1, hx: 10, hy: 33 + 2.4 * c(0.2, 0.2) - 3 * tombe });
    boite(t, q, 2, { pose: 0.03, duree: 0.27, devant: 4.6, leve: 3.4 }, 33, 0.62); boite(t, q, 1, { pose: 0.36, duree: 0.2, devant: 3.4, leve: 2.2 }, 33, 0.62);
  } },

  // ───── lever : le même bras que dans les souvenirs ─────
  leve: cles(9, false, [
    [0, {}], [0.2, { by: 13.2, bust: 6, tete: 8 }], [0.72, { by: 14.3, bust: -3, dos: 4, tete: -8, cou: 4, m2x: 1, m2y: -13 }], [1.2, { by: 14, bust: -2 }], [4.6, { bust: 0.5, by: 13.7, tete: -6 }], [5.1, { bust: -3, by: 14.1, tete: -8 }], [8.2, { bust: 0, by: 13.7 }], [9, { bust: -2, by: 14, tete: -8, dos: 4, cou: 4 }],
  ], { reprise: 1.2, fondu: 0.3, evts: [{ t: 0.7, nom: 'leve' }], plus: (t, q) => { comme('levee', t, q); q.poing = lisse(0, 0.3, t); } }),
  leve_deux: cles(9.4, false, [
    [0, {}], [0.22, { by: 13.2, bust: 6, tete: 8 }], [0.72, { by: 14.3, bust: -3, dos: 4, tete: -8, cou: 4 }], [1.5, { by: 13.6, bust: 2, tete: -2 }], [1.62, { by: 13.4 }], [2.08, { by: 14.4, bust: -4, tete: -10 }], [2.62, { by: 14.2 }], [3.5, { by: 14, bust: 0, tete: -10, cou: 4, dos: 4 }], [5.2, { bust: 2, tete: -12 }], [6.2, { bust: 5, bx: 1 }], [7.6, { bust: 2, bx: 0.4 }], [9.4, { bust: 0, bx: 0, tete: -10, cou: 4, dos: 4, by: 14 }],
  ], { reprise: 3.5, fondu: 0.3, evts: [{ t: 0.6, nom: 'leve' }, { t: 1.96, nom: 'leve' }], plus: (t, q) => { comme('deux_fois', t, q); q.poing = lisse(0, 0.3, t); } }),
  // Le bras part, s'arrête à mi-chemin, n'ose pas, retombe. Le geste est là : il manque quelqu'un pour le finir.
  amorce: cles(2.3, false, [
    [0, { hx: 8, hy: 31 }], [0.24, { hy: 28.6, hx: 7.2, by: 13.2, bust: 5, tete: 8 }], [0.8, { hy: 46.6, hx: 10.8, by: 14.2, bust: -2, dos: 4, cou: 4, tete: -7 }], [1.12, { hy: 48, hx: 11 }], [1.26, { hy: 47.4, tete: -7 }], [1.58, { hy: 30, hx: 9 }], [1.7, { hy: 28.4, hx: 8.4, by: 13.4, bust: 5, tete: 10 }, 'choc'], [2.3, { hy: 31, hx: 8, by: 14, bust: 3, dos: 5, cou: 6, tete: 5 }],
  ], { fondu: 0.35, plus: (t, q) => { q.trem = 0.3 * lisse(0.6, 1, t) * (1 - lisse(1.25, 1.4, t)); } }),
  // Il a attendu assez longtemps. Le bras descend tout seul, s'arrête encore une fois au cas où, puis la tête comprend.
  baisse_bras: cles(4.2, false, [
    [0, { hx: 10.8, hy: 58, by: 14, bust: -2, dos: 4, cou: 4, tete: -8, m2x: 1, m2y: -13 }], [0.3, { hy: 57.4 }], [1.35, { hy: 46.6, hx: 11.4, tete: -9 }], [1.95, { hy: 46.8, hx: 11.4, bust: -1, by: 14, tete: -9 }], [3.1, { hy: 29.4, hx: 8, by: 13.3, bust: 5, dos: 9, tete: 18, cou: 10 }], [3.5, { tete: 24 }], [4.2, { hy: 30.2, hx: 8, bust: 5, dos: 9, tete: 24, cou: 10, m2x: 0.6, m2y: -13 }],
  ], { fondu: 0.35 }),
  // Elle flotte, elle attend. La main s'ouvre avant d'arriver, et l'épaule ne prend le poids qu'une fois les doigts fermés.
  prend_lampe: cles(1.7, false, [
    [0, { tient: 0 }], [0.5, { o1: 0.9, bust: 5 }], [0.8, { o1: 0.8 }], [0.98, { o1: 0, tient: 1 }, 'choc'], [1.1, { ep: 0, by: 14, bust: 5 }], [1.26, { ep: -1, by: 13.5, bust: 7, tete: 12 }], [1.7, { ep: 0, by: 14, bust: 3, tete: 6 }],
  ], { fondu: 0.3, evts: [{ t: 0.96, nom: 'prend' }], plus: (t, q) => { q.poing = lisse(0.05, 0.82, t); q.hx = 8; q.hy = mel(24, 31, lisse(0.1, 0.8, t)) - 1.4 * lisse(1, 1.2, t) * (1 - lisse(1.3, 1.65, t)); } }),

  // ───── au chevet ─────
  // Un pas, l'autre, jusqu'au bord ; et seulement alors il se laisse aller en arrière.
  s_assoit_lit: cles(2.4, false, [
    [0, { m1y: -12.8 }], [0.3, { bust: 12, by: 13.4, tete: 18 }], ...UN_PAS(1, 0.16, 0.46, 1.6, 8.4), ...UN_PAS(2, 0.48, 0.8, -2.2, 6.2), [0.5, { sol: 0 }], [0.62, { bx: 2.6 }], [0.72, { by: 12 }], [1.05, { by: 8.8, bx: -1, bust: 26, dos: 16, tete: 30, pan: 0.7, tient: 1 }], [1.22, { by: 6.6, pan: 1 }, 'choc'], [1.3, { lx: -11, sol: 1, tient: 0 }], [1.5, { by: 7.2, bust: 18 }], [2.4, { ...LIT, m1x: 6.6, m1y: -7, m2x: 7, m2y: -6.6 }],
  ], { evts: [{ t: 1.2, nom: 'assis' }] }),
  // Le même bol, la même cuillère, le même bruit. Cette fois on voit la main.
  cuillere: cles(4.6, true, [
    [0, BOL], [0.22, { t1y: 16.4, t1x: 10.2 }, 'choc'], [0.42, { t1y: 17.6, t1x: 9 }], [0.62, { t1y: 16.4, t1x: 9.8 }, 'choc'], [0.9, { t1y: 18.2, tete: 20 }],
    [1.7, { t1x: 11.6, t1y: 17, a1: 102, bust: 14, tete: 14, t2x: 10.6, t2y: 12.2 }], [2.1, { t1x: 12.8, t1y: 16, a1: 108, bust: 17 }], [2.5, { t1x: 12.8, t1y: 16.2, a1: 92, tete: 10 }], [2.75, { t1x: 12, t1y: 17, a1: 84 }], [3.1, { tete: 14, bust: 14 }], [3.7, { t1x: 9.8, t1y: 19, a1: 134, bust: 6, tete: 22, t2x: 10.2, t2y: 12.6 }], [4.25, { t1x: 9.4, t1y: 17.8, a1: 142 }],
  ], { fondu: 0.6, evts: [{ t: 0.21, nom: 'cuillere' }, { t: 0.61, nom: 'cuillere' }, { t: 4.36, nom: 'cuillere' }] }),
  // Personne n'a plus besoin de lui ici. Le bol d'abord, sur le bord du lit ; puis la main sur la lampe ; et seulement alors il se lève, avec elle.
  se_releve_lit: cles(2.8, false, [
    [0, ARRET], ...UN_PAS(1, 0.96, 1.24, 8.4, 1.6), ...UN_PAS(2, 1.24, 1.54, 6.2, -2.2), [1.3, { by: 8 }], [0.45, { bust: 14, dos: 16, tete: 28, t1x: 12.4, t1y: 12, a1: 120, t2x: 12.4, t2y: 7 }], [0.72, { bust: 20, t1x: 12.8, t1y: 7.6, t2x: 12.8, t2y: 3.4, bol: 1, cuil: 1 }, 'choc'], [0.78, { bol: 0, cuil: 0, c1: 1, c2: 1 }], [1.1, { bust: 24, dos: 16, tete: 24, c1: 0, c2: 0, m1x: 6.6, m1y: -8, m2x: 7, m2y: -6.6, tient: 0, sol: 1, bx: 0.4 }], [1.3, { bust: 27, bx: 0.8 }], [1.5, { sol: 0, tient: 1 }],
    [2.1, { by: 13.4, bx: 1, bust: 12, dos: 12, cou: 8, tete: 14, pan: 0 }], [2.8, { by: 14, bx: 0.8, bust: 5, dos: 9, tete: 10, m2x: 1.6, m2y: -13 }],
  ], { fondu: 0.5, plus: (t, q) => { if (t < 2.2) q.hy = mel(16, 31, lisse(1.44, 2.14, t)); } }),
  // Il a entendu. La cuillère reste où elle est.
  cuillere_arret: cles(4, true, [[0, ARRET]], { fondu: 0.22 }),
  // Le plus petit mouvement du jeu. L'épaule part vers ce qui est derrière lui ; rien d'autre ne suit.
  tressaille: cles(1.1, false, [[0, ARRET], ...EPAULE], { fondu: 0.1, evts: [{ t: 0.19, nom: 'tressaille' }] }),
  tressaille_debout: cles(1.1, false, [[0, { vif: 0 }], ...EPAULE], { fondu: 0.16, evts: [{ t: 0.19, nom: 'tressaille' }] }),
  // Un petit corps passe, porté par d'autres. Il se lève, il approche la lampe. Ce n'est pas lui.
  se_leve_penche_lampe: cles(10.2, false, [
    [0, { ...LIT, m1x: 6.6, m1y: -7, m2x: 7, m2y: -6.6 }], ...UN_PAS(1, 0.06, 0.32, 8.4, 5), ...UN_PAS(2, 0.32, 0.6, 6.2, -2.2), [0.3, { bust: 26, dos: 16, tete: 20, tient: 0, sol: 1, bx: 0.6 }], [0.44, { by: 8 }], [0.55, { sol: 0, tient: 1 }], [1.1, { by: 13.8, bx: 1, bust: 6, dos: 9, cou: 8, tete: 6, pan: 0 }], [2.6, { bust: 4, tete: 2 }], [4.2, { bust: 13, bx: 3, tete: 2, dos: 12 }], [5.5, { bust: 15, tete: 4, bx: 3 }], [5.8, { bust: 15, bx: 3 }],
    [6.05, { bust: 9, dos: 16, tete: 22, bx: 2 }, 'choc'], ...UN_PAS(1, 6.2, 6.54, 5, 1.6), [7.4, { bust: 5, dos: 14, tete: 18, by: 13.4 }], [10.2, { bust: 6, dos: 15, tete: 24, by: 13.2, bx: 1.4, m2x: 4, m2y: -12 }],
  ], { fondu: 0.6, evts: [{ t: 5.82, nom: 'soulage' }], plus: (t, q) => { comme('au_visage', Math.max(0, t - 1.2), q); if (t < 1.2) q.hy = mel(16, 31, lisse(0.5, 1.2, t)); q.trem = 0.5 * lisse(1.9, 2.5, t) * (1 - lisse(5.4, 5.6, t)); } }),

  // ───── notre porte, vue de dehors ─────
  // Le poing part de l'épaule, deux fois ; puis la main s'ouvre à plat, la tête se penche, et il écoute le bois.
  frappe_deux: cles(6, false, [
    [0, { tient: 0, c1: 1, t1x: D - 6, t1y: 23.4, a1: 24, o1: 0, tete: 2, bust: 2, appui: 1 }], ...([0.3, 0.66] as const).flatMap((t): Cle[] => [[t - 0.16, { t1x: D - 9, t1y: 25.8, a1: 48, bust: -2, ep: 0.9 }], [t, { t1x: D - 1.4, t1y: 23, a1: 4, bust: 8, ep: 0 }, 'choc'], [t + 0.07, { t1x: D - 3, t1y: 22.8, bust: 6 }]]),
    [1.05, { t1x: D - 4.4, t1y: 22.6, bust: 4, tete: 2, o1: 0, a1: 10 }], [1.55, { t1x: D - 1.2, t1y: 23.6, a1: 4, o1: 0.7, bust: 8, dos: 10, tete: 8, cou: 8 }],
    // et ses pieds reculent, l'un après l'autre : il va falloir tenir
    [1.2, { f2x: -2.2, f2y: 0, f2a: 0 }], [1.38, { f2x: -4.6, f2y: 1.4, f2a: -20 }], [1.56, { f2x: -6.6, f2y: 0, f2a: -14 }], [1.75, { f1x: 1.6, f1y: 0 }], [1.9, { f1x: -0.4, f1y: 1.2 }], [2.05, { f1x: -2, f1y: 0 }], [2.2, { bust: 11, dos: 11, tete: 16, cou: 10 }], [4.1, { bust: 10, tete: 13 }], [6, { t1x: D - 1.2, t1y: 23.6, a1: 4, o1: 0.7, bust: 11, dos: 11, tete: 16, cou: 10, ep: 0 }],
  ], { reprise: 2.2, fondu: 0.2, evts: [{ t: 0.29, nom: 'coup' }, { t: 0.65, nom: 'coup' }] }),
  // Le front, une paume, l'autre poing. Il l'entend pousser de l'autre côté.
  front_porte: cles(9, true, [
    [0, FRONT],
    [3.6, { bust: 15, dos: 16, by: 13.1, tete: 30 }], [5, { t1y: 20.4, o1: 0.7 }], [6.4, { t1y: 18.6, o1: 0.5 }], [7.6, { bust: 14, tete: 28 }],
  ], { fondu: 0.7 }),
  // Une main sur sa nuque. Il ne bouge pas : c'est ce qui tenait debout qui cède, d'un rien.
  tenu: cles(9.4, false, [
    [0, FRONT], [0.5, { tete: 24.5, ep: 0.5 }], [1.5, { tete: 31, cou: 15, dos: 16.5, ep: -1.1, by: 13.1 }], [2.4, { tete: 32.5, ep: -1.5, dos: 17, bust: 14.4, by: 12.9 }],
    [0.9, { t2x: D - 1.2, t2y: 25.4, a2: 10, o2: 0 }], [1.7, { o2: 0.35, t2y: 25 }], [2.6, { t2x: D - 1, t2y: 24.2, a2: 5, o2: 0.75 }], [3, { bust: 14.6, tete: 32.6, t1y: 20 }],
    [6.2, { bust: 15.2, tete: 33.4, t1y: 19.6 }], [9.4, { bust: 14.6, tete: 32.6, t1y: 20 }],
  ], { reprise: 3, fondu: 0.7 }),
  // De l'autre côté on pousse. Le bois lui rend sa force d'un coup ; un talon part, et il reste.
  repousse: cles(1.4, false, [
    [0, FRONT], [0.13, { frontx: D - 2.7, t1x: D - 2.9, t2x: D - 3.1, bust: 9.5, by: 12.7, ep: 1, tete: 22 }, 'choc'], [0.3, { bust: 14, by: 12.4 }], [0.6, { frontx: D - 2.5, t1x: D - 2.7, t2x: D - 2.9, bust: 17, tete: 27 }],
    [0.12, { f2x: -6.6, f2y: 0, f2a: -14 }], [0.27, { f2x: -8.9, f2a: -24 }, 'choc'], [0.86, { f2x: -8.9, f2y: 0, f2a: -26 }], [1, { f2y: 0.9 }], [1.14, { f2x: -6.6, f2y: 0, f2a: -14 }],
    [1.12, { frontx: D - 0.8, t1x: D - 1, t2x: D - 1.2, bust: 14.4, by: 13.3, ep: 0 }], [1.4, FRONT],
  ], { fondu: 0.16, evts: [{ t: 0.12, nom: 'choc' }, { t: 0.22, nom: 'talon' }], plus: (t, q) => { q.trem = 0.5 * lisse(0.25, 0.4, t) * (1 - lisse(0.8, 1.05, t)); } }),

  // ───── l'échelle ─────
  // `monte` : px par seconde en hauteur
  grimpe: { duree: 1.36, boucle: true, monte: 12, evts: [{ t: 0.1, nom: 'barreau' }, { t: 0.8, nom: 'barreau' }], jeu: (t, q) => {
    const T = 1.36, A = 12 * T * 0.62, f = t / T, tenir = (d: number) => { const u = (f + d) % 1; return u < 0.62 ? { y: A * (0.5 - u / 0.62), x: 0 } : { y: A * (lisse(0.62, 1, u) - 0.5), x: -1.8 * Math.sin((u - 0.62) / 0.38 * Math.PI) }; };
    const a = tenir(0), b = tenir(0.5), c = tenir(0.45), d = tenir(0.95), s = Math.sin(f * TAU);
    Object.assign(q, { tient: 0, by: 13.6 + 0.5 * Math.sin(f * TAU * 2), bx: -1.6 + 0.4 * s, bust: 7, dos: 5, tete: -22, cou: 0, c1: 1, c2: 1, t1x: 6 + a.x, t1y: 29 + a.y * 0.72, t2x: 6.4 + b.x, t2y: 29 + b.y * 0.72, a1: 30, a2: 30, o1: 0, o2: 0, f1x: 4.4 + c.x, f1y: 2 + c.y * 0.5, f2x: 4.4 + d.x, f2y: 2 + d.y * 0.5, f1a: 6, f2a: 6 });
  } },
  // La main se ferme sur rien. Un temps, suspendu. La chute dure de `chute` à `sol` : c'est le lieu qui fait descendre `z`.
  tombe: cles(4.2, false, [
    [0, { tient: 0, by: 13.6, bx: -1.6, bust: 7, dos: 5, tete: -22, cou: 0, c1: 1, c2: 1, t1x: 6, t1y: 31, t2x: 6.4, t2y: 27, a1: 30, a2: 30, o1: 0, f1x: 4.4, f1y: 4, f2x: 4.4, f2y: 1 }], [0.22, { t1x: 5.4, t1y: 34, o1: 1 }], [0.3, { c1: 0, m1x: 5, m1y: 13, tete: -30 }], [0.42, { c2: 1, bust: -6, o2: 0 }], [0.5, { c2: 0, m2x: 9, m2y: 7, o2: 1 }],
    [0.95, { bust: -54, dos: -8, bx: -6, by: 9, m1x: 10, m1y: 7, m2x: 11, m2y: 3, f1x: 5, f1y: 9, f2x: 3, f2y: 5, f1a: 30, f2a: 20, tete: -50 }], [1.03, { bust: -84, by: 4.4, bx: -4, f1x: 9, f1y: 7, f2x: 8, f2y: 2, dos: 0, cou: 0, tete: -80, m1x: 3, m1y: 8 }, 'choc'], [1.14, { by: 5.4, bust: -80 }], [1.26, { by: 3.6, bust: -88, f1y: 0, f1x: 10, f2y: 0, f2x: 9, m1x: 5, m1y: -2, m2x: 7, m2y: -3, o1: 0.4, o2: 0.4, tete: -84 }, 'choc'],
    [2.9, { by: 3.6, bust: -88, tete: -84, m1x: 5, m1y: -2 }], [3.3, { tete: -70, cou: 10 }], [4.2, { tete: -58, cou: 16, bust: -84, m1x: 7, m1y: 0 }],
  ], { fondu: 0.18, evts: [{ t: 0.5, nom: 'chute' }, { t: 1.01, nom: 'sol' }] }),
  // Il se tourne sur le ventre ; les genoux roulent vers nous (`g1` `g2` près de 0), sans quoi ils claqueraient d'un bord à l'autre. Ensuite, ramper.
  se_tourne_ventre: cles(2.1, false, [
    [0, { by: 3.6, bx: -4, bust: -84, tete: -58, cou: 16, m1x: 7, m1y: 0, f1x: 10, f2x: 9, tient: 0, sol: 1, lx: -30 }], [0.7, { bust: -34, dos: 30, by: 4.4, c2: 1, t2x: 1, t2y: 1, tete: 0, f1x: 6, f2x: 4, g1: 0.1, g2: 0.1 }], [1.42, { bust: 40, dos: 20, by: 5, tete: 40, c1: 1, t1x: 9, t1y: 1, f1x: -8, f2x: -10, f1a: -60, f2a: -60, g1: 0.1, g2: 0.1 }], [2.1, VENTRE],
  ], { fondu: 0.4 }),
  // Un coude, l'autre. Une seule jambe pousse encore.
  rampe: { duree: RAMPE, boucle: true, fondu: 0.7, vitesse: POUSSE, evts: [{ t: 0.1, nom: 'frotte' }, { t: 0.1 + RAMPE / 2, nom: 'frotte' }], jeu: (t, q) => ramper(t, q, RAMPE, POUSSE, 1) },
  rampe_faible: { duree: 3.4, boucle: true, fondu: 0.6, vitesse: 2.3, evts: [{ t: 0.1, nom: 'frotte' }], jeu: (t, q) => ramper(t, q, 3.4, 2.3, 0) },
  // Le bras va au bout de lui-même. Les doigts s'ouvrent, puis se reposent. Et c'est tout.
  ne_bouge_plus: cles(4.4, false, [
    [0, VENTRE], [1.1, { t1x: 18.6, t1y: 1.6, bust: 78, cou: -22, tete: 46, bx: -3, o1: 0.9, t2x: 6 }], [1.9, { t1x: 19.4, tete: 48, o1: 1 }], [2.5, { tete: 70, cou: -8 }], [3.3, { tete: 92, cou: 0, by: 2.8 }], [3.6, { t1x: 19, t1y: 1.2, o1: 0.35 }], [3.8, { vif: 0 }], [4.4, { vif: 0 }],
  ], { fondu: 0.8 }),

  // ───── devant plus petit que soi ─────
  se_penche: cles(3, false, [[0, {}], [0.3, { bust: 0, by: 14 }], [1.5, { by: 12.4, bx: -1.6, bust: 30, dos: 20, cou: 10, tete: 50, f1x: 3.4, f2x: -3, m2x: 7, m2y: -10, m1x: 5, m1y: -13.4 }], [3, { bust: 31, tete: 54 }]], { fondu: 0.4 }),
  // Il le prend comme on prend quelque chose à quelqu'un qui dort.
  prend_manteau: cles(6.4, false, [
    [0, { by: 12.4, bx: -1.6, bust: 31, dos: 20, cou: 10, tete: 54, f1x: 3.4, f2x: -3, m1x: 5, m1y: -13.4, tient: 0, sol: 1, lx: -11 }], [1.1, { by: 7.4, bx: -2, bust: 40, dos: 18, tete: 52, f1x: 4.6, f2x: -8, f2a: -60, c1: 1, c2: 1, t1x: 10, t1y: 4, t2x: 11.4, t2y: 3.4, a1: 150, a2: 150, o1: 0.7, o2: 0.7 }], [1.5, { o1: 0, o2: 0, t1x: 10.6, t1y: 3.2 }], [1.52, { petit: 1 }], [1.9, { t1y: 3.4, bust: 40 }],
    [3.4, { t1x: 10, t1y: 16, t2x: 11, t2y: 15, bust: 14, dos: 14, tete: 26, a1: 100, a2: 100 }], [4.4, { tete: 30, t1y: 15.6, by: 7.4 }], [5.6, { by: 14, bx: 0, bust: 5, dos: 12, f1x: 1.6, f2x: -2.2, f2a: 0, t1x: 6.4, t1y: 17, t2x: 7.4, t2y: 13.6, tete: 30 }], [6.4, { by: 13.8, tete: 26, bust: 6, sol: 1 }],
  ], { evts: [{ t: 1.5, nom: 'prend' }], plus: (t, q) => { q.petit = t > 1.52 ? 1 : 0; } }),
  // La tête d'abord. Puis les épaules. Et cette fois, les pieds suivent.
  se_retourne: cles(3.4, false, [[0, { tf: 1 }], [0.5, { tete: 14 }], [1.1, { tf: 1, tete: 10 }], [1.5, { tf: -1, tete: 4 }], [2.1, { bust: -2, dos: 4, by: 13.8 }], [2.12, { tf: -1 }], [2.121, { tf: 1 }], [2.3, { bust: 6, dos: 10 }], [3.4, { bust: 3, dos: 8, tete: 6, by: 14 }]], { fondu: 0.5, tour: 1, evts: [{ t: 2.12, nom: 'tourne' }] }),
  // Ce n'est pas par là. Il pivote sur place, le poids sur la bonne jambe ; ce qu'il a dans le dos fait le tour avec lui, sans claquer d'un bord à l'autre.
  fait_demi_tour: cles(0.8, false, [[0, { by: 13.2, bust: -3, dos: 10, tete: 2 }], [0.3, { by: 12.8, bust: 0, tete: 8 }], [0.55, { by: 13.4, bust: 7 }], [0.8, { by: 13.6, bust: 10, dos: 10, tete: 6 }]], { fondu: 0.25, tour: 0.74 }),
  s_agenouille: cles(2.2, false, [
    [0, {}], [0.3, { by: 14.2, bust: 2 }], [0.45, { f2x: -2.2, f2y: 0 }], [0.75, { f2y: 1.2, f2x: -6 }], [0.95, { f2x: -8.2, f2y: 0, f2a: -30 }], [1.3, { by: 8, bust: 12, dos: 10, tete: 12 }, 'choc'], [1.5, { by: 8.6 }], [2.2, GENOU],
  ], { fondu: 0.4, evts: [{ t: 1.28, nom: 'genou' }] }),
  // La main ne bouge pas : c'est la tête qui va d'elle à lui, et les épaules qui suivent.
  a_genoux: cles(9, true, [[0, GENOU], [1.5, { tete: 6 }], [2.7, { tete: 21, cou: 12, dos: 11.5, bust: 6 }], [4.5, { tete: 22, dos: 11 }], [5.6, { tete: 3, cou: 6, dos: 8, bust: 4, ep: 0.8 }], [7.6, { tete: 5, ep: 0.4 }]]),
  // Il ne tend rien, il n'avance rien : la main est déjà ouverte. Elle ne se referme qu'après, quand l'autre est bien dedans.
  recoit_main: cles(9, false, [[0, { ...GENOU, vif: 0 }], [3.5, { o1: 0.45, t1y: 12, tete: 10, dos: 9 }], [4.5, { o1: 0.4 }], [5, { o1: 0, t1y: 12.4 }], [5.1, { tete: 12 }], [6.3, { tete: 22, dos: 12, bust: 5 }], [9, { tete: 22, vif: 0 }]], { fondu: 0.6 }),
  se_releve: cles(1.9, false, [[0, GENOU], [0.35, { bust: 20, dos: 14, bx: 1, tete: 10, t1y: 9.6 }], [1.1, { by: 13, bust: 10, f2x: -5, f2a: -20, c1: 0.3 }], [1.3, { f2x: -5, f2y: 0 }], [1.5, { f2x: -3, f2y: 1, sol: 1 }], [1.7, { sol: 0, tient: 1 }], [1.9, { by: 14, bx: 0, bust: 3, dos: 8, cou: 8, tete: 6, c1: 0, f1x: 1.6, f2x: -2.2, f2y: 0, f2a: 0, m2x: 1.6, m2y: -13 }]]),
  // ───── avec lui ─────
  se_releve_main: cles(2.2, false, [[0, GENOU], [0.4, { bust: 16, dos: 13, bx: 0.6, tete: 14, t1x: 8.4, t1y: 11.4, o1: 0 }], [1.3, { by: 13, bust: 9, f2x: -5, f2a: -20, t1x: 7.6 }], [1.5, { f2x: -5, f2y: 0 }], [1.75, { f2x: -3, f2y: 1 }], [2.2, { by: 14, bx: 0, bust: 3, dos: 10, cou: 8, tete: 16, f1x: 1.6, f2x: -2.2, f2y: 0, f2a: 0, m2x: 1.6, m2y: -13, t1x: 7, t1y: 11.6, a1: 130, o1: 0, ep: -0.6, sol: 0 }]]),
  marche_main: { duree: CYCLE, boucle: true, vitesse: ALLURE, evts: PAS, jeu: (t, q) => { boiter(t, q); mainTenue(q); q.tete = q.tete! + 8 * bosse(t, 0.1, CYCLE, CYCLE); } },
  debout_main: cles(8, true, [[0, { tete: 16, dos: 10 }], [3.5, { tete: 20, bx: 0.4 }], [6, { tete: 14 }]], { plus: (_, q) => mainTenue(q) }),
  // Le choc le recule d'un pas. Ses bras se referment avant même qu'il ait compris.
  recoit_saut: cles(6, false, [
    [0, { tient: 0, sol: 1, lx: -13, tete: 8 }], [0.16, { by: 12.8, bust: 8, m1x: 11, m1y: -5, m2x: 11.6, m2y: -1, o1: 0.5, o2: 0.5, a1: 20, a2: 10, f1x: 3, f2x: -3.6 }], [0.44, { by: 12.4, bust: 6, m1x: 12, ldos: 0 }], [0.56, { bust: -12, bx: -2.4, by: 12.2, dos: 4, ldos: 1, tete: 10, o1: 0.2, o2: 0.2, f1x: 3 }, 'choc'], [0.6, { f2x: -3.6, f2y: 0.6 }], [0.76, { f2x: -8, f2y: 0 }, 'choc'], [0.95, { f1x: 3, f1y: 0 }], [1.2, { bust: -10, bx: -3 }], [1.3, { f1x: 1, f1y: 1 }], [1.45, { f1x: -0.6, f1y: 0 }],
    [2, { bust: -4, dos: 12, tete: 26, by: 13.4, bx: -3.4, ldos: 1 }], [3, { bust: -2, tete: 28 }], [4.4, { bust: -6 }], [6, { bust: -4, tete: 26, dos: 12, ldos: 1, by: 13.4, bx: -3.4 }],
  ], { reprise: 2, fondu: 0.2, evts: [{ t: 0.55, nom: 'serre' }] }),
  // La même chose à genoux, pour un petit qui court : la lanterne derrière lui, puis les deux bras d'un coup.
  bras_ouverts: cles(6, false, [
    [0, {}], [0.14, { by: 14.2, bust: 3 }], [0.2, { f2x: -2.2, f2y: 0 }], [0.34, { f2x: -6, f2y: 1.2 }], [0.46, { f2x: -9.6, f2y: 0, f2a: -40, sol: 0, tient: 1 }], [0.52, { sol: 1, tient: 0, lx: -9 }], [0.62, { by: 8, bust: 10, tete: 8, f1x: 6.4, m1x: 5, m1y: -8, m2x: 1, m2y: -10 }, 'choc'], [0.95, OUVERT], [2, { m1y: 5 }], [3, OUVERT], [4.4, { m1y: 5 }], [6, OUVERT],
  ], { reprise: 0.95, fondu: 0.2, evts: [{ t: 0.6, nom: 'genou' }] }),
  recoit_genou: cles(6, false, [
    [0, OUVERT], [0.4, { m1x: 13 }], [0.54, { bust: -9, bx: -3, tete: 8, ldos: 1, m1x: 9, m1y: -4, m2x: 9, m2y: -2, o1: 0.2, o2: 0.2, k2: 1 }, 'choc'], [1, { bust: -2, bx: -1.6, dos: 12, tete: 24, ldos: 1 }], [2, { bust: 1, tete: 28 }], [4, { bust: -3 }], [6, { bust: 1, tete: 26, dos: 12, bx: -1.6, ldos: 1 }],
  ], { reprise: 2, fondu: 0.15, evts: [{ t: 0.54, nom: 'serre' }] }),
  // Il est entré : la main du fond pousse le battant jusqu'au bout, et tout le poids suit.
  pousse_porte: cles(1.3, false, [[0, { hx: 5, c2: 1, t2x: 6, t2y: 20, a2: 20, o2: 0.6 }], [0.3, { hx: 4, t2x: 11, t2y: 20.6, bust: 4 }], [0.8, { t2x: 15.4, t2y: 20.6, bust: 13, dos: 9, by: 13.6 }, 'choc'], [1.05, { t2x: 14.6, bust: 11 }], [1.3, { t2x: 9, t2y: 17, bust: 5 }]], { fondu: 0.25, evts: [{ t: 0.78, nom: 'ferme' }] }),
  // La lanterne passe par-dessus le bord et se pose. Il la lâche à la fin : c'est l'image qui la reprend (`forme` 0).
  pose_table: cles(1.3, false, [[0, {}], [0.45, { hx: 16, hy: 50, bust: 4, tete: 8 }], [0.9, { hx: 20, hy: 44.6, bust: 11, dos: 11, tete: 18, by: 13.6 }, 'choc'], [1.3, { hx: 20, hy: 44.6, bust: 11, dos: 11, tete: 18, by: 13.6 }]], { fondu: 0.25, evts: [{ t: 0.88, nom: 'pose' }] }),
  // La chaise était vide. Il s'y assoit comme on rentre chez soi : d'un coup, puis les deux bras sur la table.
  s_attable: cles(6, false, [
    [0, { m1y: -12.8 }], [0.2, { bust: 12, by: 13.4, tete: 14 }], ...UN_PAS(1, 0.08, 0.32, 1.6, 9), ...UN_PAS(2, 0.3, 0.54, -2.2, 7), [0.5, { by: 12, bust: 20, dos: 13, pan: 0.4, sol: 0, tient: 1 }], [0.78, { by: 8, bx: -1.4, bust: 14, pan: 0 }, 'choc'], [0.84, { sol: 1, tient: 0, lx: -11 }], [1.2, ATTABLE], [2.6, { tete: 20 }], [4, { tete: 10 }], [6, ATTABLE],
  ], { reprise: 1.2, evts: [{ t: 0.76, nom: 'assis' }] }),
  // Il se penche avec lui, jusqu'au sol ; ses bras s'ouvrent les derniers.
  repose_saut: cles(1.9, false, [
    [0, { tient: 0, sol: 1, lx: -13, bust: -4, dos: 12, tete: 26, by: 13.4, bx: -3.4, f1x: -0.6, f2x: -8, ldos: 1 }], [0.25, { bust: -7, bx: -3.6 }], [0.95, { by: 11.4, bx: -2.6, bust: 20, dos: 16, tete: 24, ldos: 1 }, 'choc'], [1.15, { ldos: 1, by: 11.6 }], [1.3, { f2x: -8, f2y: 0 }], [1.5, { f2y: 1, ldos: 0, m1x: 8, m1y: -6, m2x: 9, m2y: -5, o1: 0.4, o2: 0.4 }], [1.7, { f2x: -2.2, f2y: 0 }], [1.9, { by: 14, bx: 0, bust: 5, dos: 9, tete: 20, f1x: 1.6, m1x: 4.4, m1y: -12.4, m2x: 1.6, m2y: -13, sol: 1 }],
  ], { fondu: 0.3, evts: [{ t: 0.94, nom: 'sol' }] }),
  // La tête penchée en avant : la pointe de la capuche se dresse devant le petit, et on lit un homme dessous, pas une grande dame.
  // Il plie, il le lève à bout de bras plus haut que sa capuche, baisse la tête pour le laisser passer derrière, et se redresse en deux fois, comme un homme fier.
  epaules: cles(8, false, [
    [0, { tient: 0, sol: 1, lx: -13, sx: 8.4, sy: 6.4 }], [0.36, { by: 10, bust: 18, dos: 14, tete: 16, sx: 8.4, sy: 6.4, f1x: 3.4, f2x: -3.6, perche: 0, ldos: 1 }], ...HISSER,
    [4.6, { bx: 0.8, tete: 9 }], [6.4, { bx: 0, tete: 22 }], [8, { bust: 1, by: 13.8, dos: 7, tete: 17, cou: 22 }],
  ], { reprise: 2.4, fondu: 0.35, evts: [{ t: 1.6, nom: 'perche' }] }),
  // Il l'avait déjà dans les bras.
  hisse: cles(2.4, false, [
    [0, { tient: 0, sol: 1, lx: -13, by: 13.4, bx: -3.4, bust: -4, dos: 12, tete: 26, f1x: -0.6, f2x: -8, sx: 5.6, sy: 18, perche: 0, ldos: 1 }], [0.38, { by: 11.4, bx: -2.8, bust: 3, dos: 10, tete: 20, sx: 6.4, sy: 15.4 }], [0.44, { f2x: -8, f2y: 0 }], [0.62, { f2y: 1.2 }], [0.8, { f1x: -0.6, f2x: -3.6, f2y: 0 }], ...HISSER,
  ], { fondu: 0.35, evts: [{ t: 1.6, nom: 'perche' }] }),
  epaules_marche: { duree: CYCLE, boucle: true, vitesse: ALLURE, evts: PAS, jeu: (t, q) => { boiter(t, q); Object.assign(q, { perche: 1, tient: 0, sol: 0, bust: q.bust! - 3, dos: 7, cou: 22, tete: q.tete! + 11 }); } },
  epaules_court: { duree: 0.62, boucle: true, vitesse: 33, fondu: 0.3, evts: [{ t: 0.03, nom: 'pas' }, { t: 0.36, nom: 'pas_court' }], jeu: (t, q) => { anims.court!.jeu(t, q); Object.assign(q, { perche: 1, tient: 0, bust: q.bust! - 10, cou: 20, tete: 14 }); } },
  pose_a_terre: cles(1.7, false, [[0, { tient: 0, sol: 1, lx: -13, perche: 1, sx: 2, sy: 31 }], [0.35, { perche: 0, ldos: 1, by: 14.2, bust: -2, tete: 12 }], [0.75, { sx: 9, sy: 22, bust: 6, by: 13.4 }], [1.15, { ldos: 1, sx: 10, sy: 12, by: 11, bust: 20, dos: 14, tete: 26 }], [1.7, { ldos: 0, sx: 10, sy: 12, by: 13.6, bust: 6, dos: 9, tete: 20, sol: 1 }]], { evts: [{ t: 1.14, nom: 'sol' }] }),
  lance_cerfvolant: cles(1.25, false, [
    [0, { tient: 0, sol: 1, lx: -13, cerf: 1, jx: -1, jy: 13 }], [0.35, { by: 12.8, bust: 9, dos: 10, m1x: 1, m1y: -10, m2x: 2, m2y: -10, jx: -1, jy: 13, tete: 12 }], [0.85, { by: 14.2, bust: -7, dos: 2, cou: 0, tete: -14, m1x: 5, m1y: 9, m2x: 6, m2y: 8, jx: 5, jy: 41, o1: 0.3, o2: 0.3 }], [1.25, { bust: -9, tete: -22, m1x: 9, m1y: 4, m2x: 6, m2y: 0, o1: 0, o2: 0, jx: 17, jy: 53, f1x: 3 }],
  ], { fondu: 0.35 }),
  ramene_cerfvolant: cles(1.25, false, [
    [0, { tient: 0, sol: 1, lx: -13, cerf: 1, bust: -8, dos: 2, cou: -2, tete: -22, m1x: 9, m1y: 3, m2x: 6, m2y: -2, jx: 19, jy: 60 }], [0.4, { m1x: 5, m1y: -6, m2x: 9, m2y: 4, jx: 14, jy: 45 }], [0.75, { m1x: 9, m1y: 3, m2x: 4, m2y: -6, jx: 8, jy: 30, tete: -4, bust: 0 }], [1.05, { m1x: 1, m1y: -10, m2x: 2, m2y: -10, jx: -1, jy: 13, tete: 10, bust: 6 }], [1.25, { jx: -1, jy: 13, bust: 4 }],
  ], { fondu: 0.35 }),
  // Le fil dans une main, le nez en l'air : il boite, et ça vole quand même.
  marche_cerfvolant: { duree: CYCLE, boucle: true, vitesse: ALLURE, fondu: 0.4, evts: PAS, jeu: (t, q) => { boiter(t, q); Object.assign(q, { tient: 0, cerf: 1, bust: q.bust! - 6, tete: -18, m1x: 8, m1y: 3, jx: 16 + 1.6 * Math.sin(t / CYCLE * TAU), jy: 60 + 1.4 * Math.sin(t / CYCLE * TAU * 2) }); } },
  court_cerfvolant: { duree: 0.62, boucle: true, vitesse: 33, fondu: 0.4, evts: [{ t: 0.03, nom: 'pas' }, { t: 0.36, nom: 'pas_court' }], jeu: (t, q) => { anims.court!.jeu(t, q); const s = Math.sin(t / 0.62 * TAU); Object.assign(q, { tient: 0, cerf: 1, m1x: 5, m1y: 7, tete: -10, jx: 8 + 1.4 * s, jy: 62 - 1.6 * s }); } },
  cerfvolant: cles(6, true, [
    [0, { tient: 0, sol: 1, lx: -13, cerf: 1, bust: -10, dos: 2, cou: -4, tete: -26, m1x: 9, m1y: 3.4, m2x: 6, m2y: -2, o1: 0, o2: 0, f1x: 4, f2x: -3.4, bx: -0.8, by: 13.6, jx: 20, jy: 62 }], [1.7, { jx: 25, jy: 57, bust: -13, m1y: 1.4 }], [2.8, { jx: 17, jy: 67, bust: -5, m1x: 10, m1y: 6.4, bx: 0.4 }], [3.6, { m1x: 7, m1y: 1, bust: -14, bx: -1.6, by: 13 }], [4.6, { jx: 22, jy: 60, m1x: 9.4, m1y: 4 }],
  ], { plus: (t, q) => { q.jx = q.jx! + 1.6 * Math.sin(t / 6 * TAU * 5); q.jy = q.jy! + 1.2 * Math.sin(t / 6 * TAU * 8); } }),

  // ───── s'asseoir, et ne plus rien faire ─────
  s_assoit: cles(2.6, false, [
    [0, {}], [0.3, { bust: 10, tete: 16, by: 13.4 }], [1, { by: 9, bx: -4, bust: 24, dos: 16, tete: 30, f1x: 5, f2x: 2.4, c2: 1, t2x: -9, t2y: 5, a2: 190, o2: 0.6, sol: 0, tient: 1 }], [1.15, { sol: 1, lx: -18, tient: 0 }], [1.4, { etend: 0 }], [1.5, { by: 4.6, bx: -6.4, bust: 4, dos: 18, t2x: -13, t2y: 1.2, f1x: 6 }], [1.62, { by: 2.8 }, 'choc'], [2.2, { by: 3.2, etend: 1, f1a: 50, f2a: 40 }], [2.6, TERRE],
  ], { evts: [{ t: 1.6, nom: 'assis' }] }),
  assis: cles(9, true, [[0, TERRE], [4, { tete: 26 }], [7, { tete: 22 }]]),
  // Il écarte le bras pour faire de la place, et n'ose plus bouger. La main ne se pose que bien après, quand la petite tête ne se relèvera plus.
  assis_enfant: cles(22, false, [
    [0, { ...TERRE, vif: 0.4 }], [1.4, { t1x: -3, t1y: 9, a1: 100, tete: 32 }], [3, { tete: 26 }], [5.4, { tete: 35 }], [8.4, { ltete: 0, t1x: -3 }], [10.6, { ...VEILLE }], [15, { tete: 37 }], [22, { ...VEILLE }],
  ], { reprise: 10.6, fondu: 0.6 }),
  // Il lève les yeux vers celui qui regarde. Une seconde. Il ne demande rien.
  leve_les_yeux: cles(7, false, [[0, VEILLE], [0.6, { tete: 33, face: 0 }], [1.7, { tete: -4, cou: 6, face: 1, dos: 13 }], [2, { yeux: 0 }], [2.12, { yeux: 1 }], [3.1, { yeux: 1 }], [3.3, { yeux: 0 }], [4, { tete: -4, face: 1, cou: 6, dos: 13 }], [5.6, { tete: 32, face: 0, cou: 16, dos: 15 }], [7, { tete: 34 }]], { fondu: 0.6, evts: [{ t: 2.06, nom: 'regard' }] }),
};
/** la main du devant descend à la hauteur de la sienne */
/** Où il est assis et où pendent ses chevilles, depuis la nuque. En pixels d'enfant : il est le même, quelle que soit la carrure qu'il enjambe. Assez haut pour qu'on compte deux têtes. */
const juche = (i: Instant) => { const k = 1 / (i.echelle ?? 1); return { siege: p(-6.6 * k, 7.2 * k), pieds: p(2.9 * k, 0.4 * k) }; };
function mainTenue(q: PuppetPose) { Object.assign(q, { tient: 0, sol: 0, c1: 1, t1x: 7, t1y: 11.6, a1: 130, o1: 0, ep: -0.6 }); }
/**
 * Ramper. Une main va loin devant ; l'épaule passe par-dessus ce coude resté au sol, et la poitrine se soulève ; le bassin suit, un genou ramené sous lui le pousse ;
 * il retombe sur l'autre avant-bras. L'autre jambe ne fait que traîner. `f` 1 : toute sa force ; 0 : un seul bras, la poitrine qui ne quitte presque plus la pierre, la tête qui retombe entre deux.
 */
function ramper(t: number, q: PuppetPose, T: number, v: number, f: 0 | 1) {
  const D = v * T, ph = t / T, g = HOMME, seul = 1 - f;
  // le chemin de l'épaule au-dessus du sol : le bras tire, puis la jambe pousse. `la` ramène au repère de la marionnette, qui, lui, avance sans à-coups
  const va1 = 0.6 + 0.4 * seul, chemin = (u: number) => { const n = Math.floor(u), k = u - n; return D * (n + va1 * lisse(0.04, 0.54 + 0.2 * seul, k) + (1 - va1) * lisse(0.56, 1.02, k)); };
  const la = (u: number) => u - D * ph, S0 = 3.2, s = S0 + chemin(ph), coude = S0 + 7.2, haut = Math.sqrt(Math.max(9, g.bras ** 2 - (s - coude) ** 2)), bas = lisse(0.56, 0.98, ph);
  const hs = f ? mel(1 + haut * 0.8, 4.8, bas) : 4.6 + 1.7 * lisse(0.06, 0.4, ph) * (1 - lisse(0.5, 0.74, ph)), leve = f * lisse(0.4, 0.62, ph) * (1 - lisse(0.7, 1, ph)), hb = 3.4 + 3.4 * leve, ep = -1.2, dos = -12 - 8 * lisse(5, 8, hs) + 20 * leve;
  // le tronc relie les deux : on cherche l'angle qui met l'épaule à sa hauteur
  const l = g.buste - 2.2 + ep, aplomb = (a: number) => g.reins * Math.cos(a * RAD) + l * Math.cos((a + dos) * RAD); let a = 20, b = 130; for (let n = 0; n < 14; n++) { const m = (a + b) / 2; if (aplomb(m) > hs - hb) a = m; else b = m; }
  const bx = la(s) - g.reins * Math.sin(a * RAD) - l * Math.sin((a + dos) * RAD);
  /** la main reste où elle s'est posée de `u0` à `u1`, puis repart d'un cycle ; `loin` : jusqu'où devant l'épaule elle va se poser */
  const main = (u0: number, u1: number, loin: number) => { const n = Math.floor(ph - u0), k = ph - u0 - n, x = (m: number) => S0 + chemin(u0 + m) + loin, w = lisse(u1 - u0, 1, k); return { x: la(mel(x(n), x(n + 1), w)), y: 1 + 2.4 * Math.sin(w * Math.PI) }; };
  // un coude ne descend pas sous la pierre : il s'écarte
  const pli = (o: { x: number; y: number }) => { const dx = o.x - la(s), dy = o.y - hs, d = Math.min(g.bras + g.avant, Math.hypot(dx, dy)), m = (g.bras ** 2 - g.avant ** 2 + d * d) / (2 * d), h = Math.sqrt(Math.max(0.01, g.bras ** 2 - m * m)); return borne((hs + dy / d * m - 1.6) / Math.max(0.1, dx / d * h)); };
  const m1 = main(0, f ? 0.7 : 0.76, 14.4 - 1.6 * seul), m2 = f ? main(0.52, 1.18, 12) : { x: la(s) + 6, y: 1 };
  // la bonne jambe : le genou vient sous le bassin, puis le pied pousse et ne bouge plus tant qu'elle n'est pas tendue
  const TENDUE = 15, plante = -11.4 + chemin(0.62), genou = f * lisse(0.42, 0.62, ph) * (ph < 0.62 ? 1 : 0), pied = ph < 0.62 ? mel(bx - TENDUE, la(plante), genou) : Math.max(la(plante), bx - TENDUE);
  Object.assign(q, VENTRE, {
    by: hb / (1 + JAMBES), bx, bust: a, dos, ep, cou: 52 - (a + dos), tete: mel(28, 2, lisse(5, 7.8, hs)) + 10 * leve + seul * (12 + 34 * lisse(0.6, 0.78, ph) * (1 - lisse(0.9, 1, ph))),
    t1x: m1.x, t1y: m1.y, t2x: m2.x, t2y: m2.y, k1: pli(m1), k2: pli(m2), f1x: pied, f1y: 1.2 * Math.sin(genou * Math.PI), f1a: mel(-150, -76, Math.max(genou, ph < 0.62 ? 0 : lisse(1, 0.94, (bx - pied) / TENDUE))), f2x: bx - TENDUE - 0.6, f2a: -125, g1: 1, g2: 0.4,
  });
}

// ───────────────────────── COUPE ─────────────────────────
const lie = (a: P[], b: P[], k: number): P[] => a.map((o, i) => entre(o, b[i]!, k));
const pts = (s: string): P[] => s.split(' ').map(c => { const [u, v] = c.split(',').map(Number); return p(u!, v!); });
/** La capuche dans le repère de la tête, en trois états aux sommets appariés : de profil, telle que le tas la dessine, tournée vers nous. */
const PROFIL = pts('-5.6,8.8 -3.8,9.2 -1.4,7.8 0.8,5.9 2.6,4 4.8,2 4.6,-2 2.2,-4.8 -5.4,-4.8 -6.6,-2.6 -7.6,-1.1 -7.8,1 -7.2,3 -7,4.6 -6.5,5.9 -6.4,7.6');
const TAS = pts('-5.2,9.4 -3.2,9.4 -1.2,8 0.8,5.8 1.8,4 3.9,2.6 3.9,-2.6 2.9,-4.8 -6.1,-4.8 -7.1,-2.6 -8.1,-1.1 -8.1,1 -7.2,3 -7.2,4.6 -6.2,5.9 -6.2,8');
const FACE = pts('-0.8,9.4 0.8,9.4 2.2,7.6 3.8,5.6 5,3.4 5.8,1 5.6,-1.6 4.2,-4.8 -4.2,-4.8 -5.6,-1.6 -5.8,0.6 -5.6,2.2 -5,3.6 -4.2,5 -3.4,6.2 -2.2,7.8');
/** le manteau du tas, depuis le pied */
const MANTEAU = pts('-5.6,23 3.4,23 4.4,22.4 6.4,20.4 6.4,14 7.4,13.4 7.4,2.4 8.4,1.8 8.4,0 -12.5,0 -12.5,2.6 -10.5,7.6 -9.5,11 -8.5,15 -8.5,19.4 -7.4,20.4');

function dessiner(pl: Plume, c: Corps, i: Instant) {
  const q = i.q, ch = i.c, tas = borne(q.tas!), vif = 1 - tas, n = c.nuque, b = c.bassin, lag = (ch.ourlet!.pts[1]!.u - b.u) * 0.7;
  const H = homme(i), L = 1 - LARGE * H, ep = q.ep!, dos = (x: number, y: number) => dans(n, c.aBuste, x * L, y, c.tb), rein = (x: number, y: number) => dans(b, c.aBassin, x * L, y, c.tb);
  const droit = lisse(9.4, 12, b.v / (1 + JAMBES * H)), ras = 1.8 + 1.9 * H; // l'ourlet découvre les bottes : un pas qu'on ne voit pas glisse
  if (q.cerf! > 0.5) cerfVolant(pl, entre(c.po1, c.po2, 0.3), p(q.jx!, q.jy!), ch.queue!.pts);
  manche(pl, c, 2, 0, tas);
  for (const [g, h, a, s] of [[c.ge2, c.ch2, c.pi2, c.s2], [c.ge1, c.ch1, c.pi1, c.s1]] as const) { pl.membre(g, 1.7, h, 1.3); chaussure(pl, h, a, 3.2, s); }
  robe(pl, c, { hanche: (4.4 + 0.6 * droit) * L, genou: mel(2.7 + 0.7 * droit, 4.6, tas), ourlet: mel((3.6 + 1.4 * droit) * L, 6.1, tas), sol: mel(ras, 1.4, tas), tombe: 0.8 }, lag);
  // assis haut, le manteau retombe derrière lui jusqu'au sol
  if (q.pan! > 0.02) { const s = mel(b.v, ras - 1.4, q.pan!); pl.plein([rein(-6, 1), p(b.u - 7 + lag, s + 0.4), p(b.u - 7.6 + lag, s), p(b.u - 1, s), rein(2, -2)]); }
  // le haut du corps : c'est l'épaule qui parle, elle monte avec `ep`. À plat ventre, l'étoffe retombe sur les reins : ce coin-là en faisait une boîte
  const plat = lisse(60, 82, Math.abs(c.aBassin));
  const haut = [dos(-4, 0.2 + ep * 0.9), dos(3, 0.2 + ep * 0.4), dos(4.4, -1.4 + ep), dos(5, -3.4 + ep * 0.6), rein(4.8, 0), rein(5, -1.6)], bas = [rein(-7 + 3 * plat, -3), rein(-6.8 + 1.6 * plat, 0.6), dos(-6.8 + 0.6 * plat, -4.4 + ep * 0.5), dos(-6, -1.6 + ep)];
  pl.plein([...haut, ...bas]);
  // debout, il tombe des épaules d'un seul pan, trop large, et traîne un peu
  if (droit > 0) {
    const ar = Math.min(c.ch1.u, c.ch2.u, b.u - 3.4) * (1 - 0.3 * H) - 5 + 0.4 * H + lag, av = Math.max(c.ch1.u, c.ch2.u, b.u + 1.4) * (1 - 0.35 * H) + 2.9 + lag * 0.5, h = (o: P) => droit < 1 ? entre(b, o, 0.5 + 0.5 * droit) : o;
    pl.plein(lie([...haut, h(p(av - 0.6, ras + 2.4)), h(p(av, ras)), h(p(av - 0.6, ras - 0.4)), h(p(ar, ras - 1)), h(p(ar + 0.2, ras)), h(p(ar + 1.8, ras + 4.4)), ...bas], MANTEAU, tas));
  }
  capuche(pl, c, i, 255 * vif);
  if (q.petit! > 0.5) petitManteau(pl, c, i);
  if (i.tenu) pl.relief(c.po1, i.tenu.pend ? 0.6 * angle(ch.pend!.pts[1]!, c.po1) : 0, i.tenu, Math.sign(q.tb!) || 1);
  manche(pl, c, 1, 26 * vif, tas);
  // l'enfant est peint derrière cette tête-ci ; sa jambe, elle, pend devant
  if (q.perche! > 0.6) {
    const k = 1.03 / (i.echelle ?? 1), v = angle(ch.pend!.pts[1]!, c.po1) * 0.5, g = dos(3.6, -0.4), m = va(g, dir(170 - v), 5.8 * k), s = (x: number, y: number) => dans(m, -10 - v, x * k, y * k);
    pl.membre(dos(-1, 0.4), 1.6 * k, g, 1.6 * k, 210); pl.membre(g, 1.6 * k, m, 1.4 * k, 210); pl.plein([s(-1.7, 1), s(1.5, 1), s(1.8, -0.2), s(4.2, -1), s(4.6, -2.8), s(-1.7, -2.8)], 210);
  }
  if (q.bol! > 0.5) pl.reel(va(c.po2, p(1.2, 0.8)), 0, () => pl.plein([p(-3.8, 1.4), p(3.8, 1.4), p(1.8, -2), p(-1.8, -2)], 70));
  if (q.cuil! > 0.5) pl.reel(c.po1, 0, () => { const d = dir(c.am1), f = va(p(0, 0), d, 6.4); pl.trait(va(p(0, 0), d, -1.4), f); pl.membre(f, 0.9, va(f, d, 0.9), 0.8); });
  if (tas > 0.01 || i.forme === 1 || i.forme === 2) porte(pl, c, i, tas);
}
function capuche(pl: Plume, c: Corps, i: Instant, jour: number) {
  const q = i.q, g = 1 - CAPUCHE * homme(i), f = Math.max(lisse(0, 1, q.face!), lisse(0.95, 0.45, Math.abs(c.tf))), h = (a: P) => dans(c.crane, c.aTete, a.u * g, a.v * g, mel(c.tf, Math.sign(c.tf), f)), forme = lie(lie(PROFIL, TAS, borne(q.tas!)), FACE, f);
  // la pointe pend au bout de l'étoffe : elle arrive toujours après la tête
  const t = i.c.pointe!.pts, r = va(va(t[0]!, dans(p(0, 0), c.hoche, -4.4, 0)), t[1]!, -1), k = (jour / 255) * (1 - f); for (const [n, w] of [[0, 1], [1, 1], [2, 0.4], [15, 0.7]] as const) forme[n] = va(forme[n]!, r, -w * k);
  i.mue!.dessous(pl, c);
  pl.membre(va(c.nuque, p(0, -0.6)), 3.4 * g, entre(c.nuque, c.crane, 0.5), 3.4 * g);
  pl.plein(forme.map(h));
  const grand = homme(i) > 0.3, bord = [p(2.4, 2.6), p(2.8, 0.8), p(2.6, -1), p(1.6, -2.8)];
  // en grand, le menton baissé laissait un trou d'un point entre le col, la gorge et la manche levée
  if (grand && q.front! > 0.5) pl.membre(c.nuque, 3, h(p(2.2, -3.6)), 2);
  // le bord de l'ouverture : un fil de jour, et rien dedans
  if (jour > 8) for (let k = 0; k <= 3; k += grand ? 0.5 : 1) pl.ajour(h(entre(bord[Math.floor(k)]!, bord[Math.ceil(k)]!, k % 1)), jour * 0.45 * (1 - f));
  if (q.yeux! > 0.02) for (const s of [-1, 1]) pl.oeil(h(p(s * 1.9, 0)), q.yeux!);
}
function manche(pl: Plume, c: Corps, n: 1 | 2, l: number, tas: number) {
  const e = n === 1 ? c.ep1 : c.ep2, k = n === 1 ? c.co1 : c.co2, m = n === 1 ? c.po1 : c.po2, o = n === 1 ? c.o1 : c.o2;
  pl.main(m, n === 1 ? c.am1 : c.am2, Math.max(0.05, o), 0.8 - 0.5 * tas); pl.membre(e, 2.1, k, 1.9); pl.membre(k, 1.8, entre(k, m, 1 - 0.3 * o - 0.11 * tas), 2, l);
}
/** La lanterne garde sa vraie taille quelle que soit la sienne : c'est lui qui grandit. */
function porte(pl: Plume, c: Corps, i: Instant, tas: number) {
  const q = i.q, sol = borne(q.sol!), a = angle(i.c.pend!.pts[1]!, c.po1) * (1 - sol) * (1 - tas), long = 14.4 / mel(i.echelle ?? 1, 1, tas), main = entre(va(c.po1, p(0, -0.6 + 0.6 * tas)), p(q.lx!, long), sol);
  pl.reel(main, tas, () => {
    const o = (x: number, y: number) => dans(p(0, 0), a, x, y);
    if (i.forme === 2) { const pied = o(0, -13 - 1.4 * sol), m = dans(pied, a, 0, 3.4); lanterne(pl, pied, a, sol, 1 + 0.07 * bruit(i.t * 7, 8), m, va(m, dir(a + 9 * bruit(i.t * 2.3, 3) + 5 * bruit(i.t * 9, 4)), 3), i.t); return; }
    pl.plein([o(-1, 1), o(1, 1), o(1, -3.4), o(2.4, -3.6), o(2.6, -4.4), o(4, -5.2), o(4, -14.4), o(-4, -14.4), o(-4, -5.2), o(-2.6, -4.4), o(-2.4, -3.6), o(-1, -3.4)]);
    // le verre laisse passer un peu de jour, sauf dans l'ombre du tas : là, tout est plein
    if (tas < 0.9) for (let y = -12; y <= -7; y++) for (const x of [-1.5, -0.5, 0.5, 1.5]) pl.ajour(o(x, y), 120 * (1 - tas));
  });
}
/** Un tout petit manteau, qui pend de sa main par le col. */
function petitManteau(pl: Plume, c: Corps, i: Instant) {
  const o = entre(c.po1, c.po2, 0.5), a = angle(i.c.linge!.pts[1]!, i.c.linge!.pts[0]!), sol = Math.max(0, 11 - o.v * (i.echelle ?? 1));
  pl.reel(o, 0, () => { const h = (x: number, y: number) => dans(p(0, 0), a, x + sol * 0.5 * (y / -12), Math.max(y, -o.v * (i.echelle ?? 1))); pl.plein([h(-1.4, 0.6), h(1.6, 0.6), h(3.4, -1.4), h(4.4, -5.4), h(3, -5.6), h(4.2, -12), h(-3.8, -12), h(-3, -5.6), h(-4.4, -5.2), h(-3.2, -1.4)], 70); });
}

export const passeur = humain({
  hauteur: 37, base, anims, gabarit, encre: 0.9,
  liens: {
    ourlet: { n: 1, l: 13, a: 180, suit: 0, hz: 1.7, z: 0.4 }, pointe: { n: 1, l: 4.4, a: -90, suit: 1, hz: 3, z: 0.24 }, pend: { n: 1, l: 13, a: 180, suit: 0, hz: 1.15, z: 0.13 },
    linge: { n: 1, l: 8, a: 180, suit: 0, hz: 1.5, z: 0.25 }, queue: { n: 7, l: 3, a: 200, suit: 0, courbe: -5, hz: 1.5, z: 0.24 },
  },
  attaches: (c, i) => ({
    ourlet: { o: c.bassin }, pointe: { o: dans(c.crane, c.hoche, 0, 8), parent: c.hoche }, pend: { o: c.po1 }, linge: { o: c.po1 },
    queue: { o: dans(p(i.q.jx!, i.q.jy!), 24, 0, -8), a: 205 + 14 * bruit(i.t * 1.2, 5), courbe: -6 + 12 * bruit(i.t * 1.6, 3) },
  }),
  muer: () => new Mue(),
  carrure: i => { const h = homme(i); if (!h) return gabarit; const g = {} as Gabarit; for (const k in gabarit) g[k as keyof Gabarit] = mel(gabarit[k as keyof Gabarit], HOMME[k as keyof Gabarit], h); return g; },
  viser(q, cible, k) { const v = k * q.vise!; q.hx = mel(q.hx!, cible.u * 1.5 - 8 - CONTACT.lampe, v); q.hy = mel(q.hy!, cible.v * 1.5 + 5, v); },
  preparer(q, i) {
    if (q.appui! > 0.5) tenir(q, i); else lacher(i.c);
    const H = homme(i); if (i.mue) { i.mue.tete = 1 - CAPUCHE * H; i.mue.dos = 3.6 * (1 - H); } q.by! *= 1 + JAMBES * H; for (const k of ['m1x', 'm1y', 'm2x', 'm2y']) q[k]! *= 1 + BRAS * H;
    if (q.etend! > 0) { const l = mel(gabarit.cuisse + gabarit.tibia, HOMME.cuisse + HOMME.tibia, H); q.f1x = mel(q.f1x!, q.bx! + 0.97 * l, q.etend!); q.f2x = mel(q.f2x!, q.bx! + 0.91 * l, q.etend!); }
    // petit, son bras est plus court : le même geste, ramené à sa mesure
    const k = borne(Math.max(q.poing!, (i.forme ?? 0) > 0 ? q.tient! : 0)), y = q.hy! / 1.5, prend = (n: 1 | 2, o: P, k: number, a: number, ou: number) => { const c = q[`c${n}`]!, t = c + (1 - c) * k; if (t <= 0) return; const w = k / t; q[`t${n}x`] = mel(q[`t${n}x`]!, o.u, w); q[`t${n}y`] = mel(q[`t${n}y`]!, o.v, w); q[`a${n}`] = mel(q[`a${n}`]!, a, k); q[`o${n}`] = mel(q[`o${n}`]!, ou, k); q[`c${n}`] = t; };
    if (k > 0) prend(1, p(((q.hx! + CONTACT.lampe) / 1.5 + 1.4 * (1 - H) * lisse(20.7, 30, y)) * q.tb!, mel(y > 20.7 ? 17.3 + (y - 20.7) * 0.735 : y - 3.4, y, H)), k, 90 * q.tb!, 0);
    const o = i.tenu; if (o) { const e = i.echelle ?? 1; prend(1, p(o.x / e * q.tb!, o.z / e + 0.4 * (q.by! - 14 * (1 + JAMBES * H))), 1, 90 * q.tb!, 0); }
    // l'enfant sur les épaules : les deux mains tiennent ses chevilles, contre la poitrine
    if (q.perche! > 0) for (const n of [1, 2] as const) { const { pieds } = juche(i), o = dans(p(0, 0), q.bust! + q.dos!, pieds.u + 0.6, pieds.v + 1 - q.ep!), w = q.perche!; q[`m${n}x`] = mel(q[`m${n}x`]!, o.u, w); q[`m${n}y`] = mel(q[`m${n}y`]!, o.v, w); q[`o${n}`] = mel(q[`o${n}`]!, 0, w); }
    const e = i.autre; if (!e) return;
    if (q.ldos! > 0 && e.dos) { prend(1, e.fesse!, q.ldos!, 150, 0.1); prend(2, e.dos, q.ldos!, -10, 0.1); }
    if (q.ltete! > 0 && e.cheveux) prend(1, e.cheveux, q.ltete!, 105, 0.2);
  },
  points: (c, i) => {
    const q = i.q, j = juche(i), s = entre(p(q.sx!, q.sy!), dans(c.nuque, c.aBuste, j.siege.u, j.siege.v), borne(q.perche!)), tibia = entre(c.ge1, c.ch1, mel(0.85, 0.45, homme(i)));
    return {
      main: va(c.po1, dir(c.am1), 1.2), main2: va(c.po2, dir(c.am2), 1.2), tete: c.crane, epaule: c.ep1, siege: s, pieds: dans(c.nuque, c.aBuste, j.pieds.u, j.pieds.v), capuche: dans(c.crane, c.aTete, 1, 5.4 * (1 - CAPUCHE * homme(i)), c.tf),
      nuque: dans(c.nuque, c.aBuste, -0.4, 0.4), poitrine: dans(c.nuque, c.aBuste, 4.6, -9 / (i.echelle ?? 1)), genoux: va(tibia, p(0, 2.7)), genou: va(c.ge1, p(0, 3)),
    };
  },
  volte: { cotes: ['jx', 'sx', 'lx'], tete: ['pointe'] },
  oeil: () => [],
  dessiner,
});
