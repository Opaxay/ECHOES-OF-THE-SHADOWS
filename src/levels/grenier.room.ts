/**
 * LE GRENIER : définition de salle. Le peintre (tools/rooms/grenier.ts) lit ces cotes, la logique aussi.
 * Des travées basses, parallèles, jusqu'au pignon. Au pied de chaque cloison une banquette, sur la banquette des affaires, devant les affaires une petite lampe éteinte.
 * On joue la première travée. Coupe, du nord au sud : la cloison claire (`A`), la bande où le plancher a été levé, la banquette, la ligne des lampes, l'allée.
 */
import type { BackLayer, FrameZone, RoomDef, Vec2 } from '../core/types';

const A = 560, PAS = 44;
export const PLAN = {
  w: 880, h: 690, /** pied de la cloison jouée, et des suivantes vers le nord */ a: A, travees: [A, A - 90, A - 180, A - 270, A - 360] as readonly number[], cloison: 60, pignon: { y: 116, h: 116 },
  /** murs des côtés */ ouest: 12, est: 868,
  /** les poteaux des cloisons, un toutes les deux personnes, jamais devant quelqu'un */ poteau0: 34, poteaux: PAS * 2,
  /** qui dort où : le premier, l'écart, combien */ rang: { x0: 56, pas: PAS, n: 15 },
  /** au sud de la cloison : bande sans plancher, banquette, affaires, lampes, allée */
  bande: { x0: 122, x1: 690, y0: A + 1, y1: A + 27 }, banc: { x0: 44, x1: 690, y0: A + 27, y1: A + 45, h: 5 }, tas: A + 34, /** la place d'une lampe : tant à droite, tant devant */ place: { x: 24, y: 36 }, allee: { y0: A + 78, y1: A + 118 },
  /** là où l'allée s'est effondrée : on voit le lavoir, très loin dessous */ trou: { x0: 446, x1: 684, y0: A + 45, y1: 690 },
  /** la mezzanine, et lui, tout seul à son pied */ mezza: { x0: 716, x1: 868, y0: A - 88, z: 75, /** où commençait l'escalier qu'on a ôté */ marche: 798, porte: { x: 806, demi: 15, h: 52 } }, porteur: { x: 772, y: A + 34 },
  /** le registre ouvert : son pied, et la hauteur du bas de la page */ lutrin: { x: 322, y: A + 86, page: 26 },
} as const;
const P = PLAN, box = (x0: number, y0: number, x1: number, y1: number): Vec2[] => [{ x: x0, y: y0 }, { x: x1, y: y0 }, { x: x1, y: y1 }, { x: x0, y: y1 }];
/** Où dort la n-ième personne de la travée jouée. */
export const dormeur = (n: number) => P.rang.x0 + n * P.rang.pas;
/** Le chemin de sa lampe : la ligne des lampes, d'un bout à l'autre. */
export const LIGNE = P.tas + P.place.y;

/** La place de la lampe de la n-ième ; après le dernier rang, la sienne à lui. */
export const place = (n: number): Vec2 => ({ x: (n < P.rang.n ? dormeur(n) : P.porteur.x) + P.place.x, y: LIGNE });
/** Ceux dont la lampe n'est pas là où il faut : la file s'interrompt devant eux, et le plancher y manque tout à fait. */
export const EGARES: readonly number[] = [4, 7];
/** Les solives cassées court, qui portent encore une lampe : on peut l'y reprendre et l'y reposer du bord, à deux d'entre elles. */
export const MOIGNONS = [9, 10, 11, 12, 13] as const; const PORTEE = [place(9).x, place(13).x] as const, bas = LIGNE + 8;
const TROU = [P.trou.x0, ...PORTEE.flatMap(x => [x - 6, x + 6]), P.trou.x1].flatMap((x, i, l) => i === l.length - 1 ? [] : [box(x, i % 2 ? bas : P.trou.y0, l[i + 1]!, P.trou.y1)]);

const COUCHES: BackLayer[] = [{ image: 'art/rooms/grenier.fond.png', vitesse: .62, x: 0, y: 0 }];
/** L'image suit le héros dans l'allée, et garde sous les yeux la travée de derrière. */
const CADRES: FrameZone[] = [{ id: 'allee', rect: { x: 0, y: P.a, w: P.w, h: P.h - P.a }, focus: { y: P.a - 16 }, bounds: { x: 0, y: 0, w: P.w, h: P.h } }];

export const GRENIER: RoomDef = {
  id: 'grenier',
  art: { id: 'grenier', w: P.w, h: P.h, albedo: 'art/rooms/grenier.albedo.png', geo: 'art/rooms/grenier.geo.png', mat: 'art/rooms/grenier.mat.png', sun: 'art/rooms/grenier.sun.png', layers: COUCHES },
  screens: [
    { id: 'rangs', y: P.a, x0: P.ouest, x1: P.mezza.x0, z0: 0, z1: P.cloison },
    { id: 'mezza', y: P.a, x0: P.mezza.x0, x1: P.est, z0: 0, z1: P.mezza.z },
  ],
  occluders: [],
  solids: [
    box(-20, 0, P.ouest, P.h), box(P.est, 0, P.w + 20, P.h), box(0, 0, P.w, P.a + 4), box(P.banc.x0, P.banc.y0, P.banc.x1, P.banc.y1), box(0, P.allee.y1, P.w, P.h + 20),
    box(P.lutrin.x - 15, P.lutrin.y - 5, P.lutrin.x + 15, P.lutrin.y + 2), box(P.porteur.x - 18, P.porteur.y - 3, P.porteur.x + 18, P.porteur.y + 5),
  ],
  voids: [box(P.bande.x0, P.bande.y0, P.bande.x1, P.bande.y1), ...TROU],
  profond: true,
  ambience: { ambient: [.24, .24, .4], ambientGround: [.21, .21, .36], sunDir: { x: -.3, y: .2, z: .93 }, sunColor: [.34, .46, .66], fog: [.13, .14, .27], fogAmount: .16, shafts: [], echo: 0 },
  lights: [],
  spawn: { start: { x: 30, y: P.a + 98 }, vague: { x: 96, y: P.a + 98 }, rangs: { x: 250, y: P.a + 98 }, est: { x: 726, y: P.a + 92 }, haut: { x: P.porteur.x, y: P.a - 14 } },
  floors: [{ poly: box(0, 0, P.w, P.h), mat: 'wood' }],
  frames: CADRES, guet: { x: 706, y: P.a + 1, z: P.cloison }, motes: 40, reach: 170,
};
