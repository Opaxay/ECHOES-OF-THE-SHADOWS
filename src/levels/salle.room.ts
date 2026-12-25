/**
 * LA SALLE : définition de salle. Le peintre (tools/rooms/salle*.ts), les collisions et la logique lisent CETTE géométrie.
 * Une seule colonne de 480 px, trois hauteurs d'image :
 *  - en haut, la toile tendue au fond de la scène : tout s'y joue ; on ne voit son cadre qu'en arrivant ;
 *  - au milieu, le plancher, sa trappe, et le trou de la souffleuse, éclairé, au bord ;
 *  - en bas, la salle : des rangs de nuques. En jeu on n'en voit que le premier, qui mord sur l'image.
 * Tous les tableaux se composent n'importe où devant la toile : rien n'y est marqué, sauf ce que mille soirs ont usé.
 */
import type { Ambience, Light, Rect, RoomDef, Vec2, Vec3 } from '../core/types';

/** Pied de la toile ; bord sud du plancher ; bas de l'image */
const N = 216, S = N + 150, H = 724, AXE = 240;

export const SALLE_GEO = {
  w: 480, h: H, nord: N, sud: S, axe: AXE,
  /** la toile, ses montants, et le bas du lambrequin rouge */
  toile: { x0: 94, x1: 386, h: 152, cadre: 8 }, lambrequin: { z: 114, pas: 36, creux: 9 },
  /** le treuil et son panneau (ouest) ; la porte des artistes (est) */
  treuil: { x0: 30, x1: 78, x: 58, z: 26, r: 11, h: 74 }, porte: { x: 426, half: 15, h: 62 },
  /** la trappe, sous le treuil */
  trappe: { x0: 44, x1: 100, y0: N + 108, y1: N + 144 },
  /** le trou de la souffleuse : l'ouverture dans le plancher. Sa paroi nord est l'écran `trou`, debout au bord sud de l'ouverture (c'est la même image) */
  trou: { x0: AXE - 42, x1: AXE + 42, y0: N + 112, y1: N + 152, h: 40 },
  /** ce que mille soirs ont usé : le pied du pantin, l'anneau de cire de chaque lampe */
  usure: { pied: { x: AXE - 40, y: N + 26 }, haute: { x: AXE - 40, y: N + 49 }, basse: { x: AXE - 40, y: N + 100 } },
  /** la salle : premier rang, écart des rangs, écart des sièges ; la cloison au milieu */
  rangs: { y0: S + 18, pas: 21, n: 14, siege: 27 }, cloison: { x: AXE, y0: S + 40, y1: H - 40, h: 34 },
  /** la rambarde du balcon, d'où la vue part */
  balcon: { y: H - 6, h: 22 },
} as const;
const G = SALLE_GEO;

/** Où est assis chacun : un rang sur deux décalé, un couloir au milieu, plus large devant pour la souffleuse. Rang 0 au bord de la scène. */
export interface Siege extends Vec2 { rang: number; /** -1 : côté des fenêtres ; 1 : côté des portes */ cote: -1 | 1; i: number }
export const SIEGES: readonly Siege[] = Array.from({ length: G.rangs.n }, (_, rang) => {
  const l: Omit<Siege, 'i'>[] = [], y = G.rangs.y0 + rang * G.rangs.pas, trou = rang === 0 ? 62 : rang === 1 ? 34 : 20;
  for (const cote of [-1, 1] as const) for (let k = 0; k < 9; k++) { const x = AXE + cote * (trou + (rang % 2) * 9 + k * G.rangs.siege); if (x > 12 && x < 468) l.push({ x, y, rang, cote }); }
  return l;
}).flat().map((s, i) => ({ ...s, i }));

/** Le soir est derrière la toile, au nord, bas. Il n'a rien à y faire tant que des lampes brûlent. */
export const JOUR: Vec3 = { x: .1, y: -.8, z: .6 };
export const AMBIANCE: Ambience = {
  ambient: [.13, .11, .24], ambientGround: [.1, .085, .19],
  sunDir: JOUR, sunColor: [0, 0, 0], sunChannel: 'r',
  fog: [.12, .08, .18], fogAmount: .2, shafts: [], echo: 0,
};
export const LUMIERES: readonly Light[] = [
  // la chandelle de la souffleuse, au fond de son trou
  { id: 'chandelle', pos: { x: AXE + 4, y: G.trou.y1 + 16, z: 17 }, radius: 74, color: [1, .66, .32], intensity: .95, flicker: .35, castsShadow: false },
  // ce que la toile renvoie sur les premiers rangs : un liseré sur les nuques
  { id: 'reflet', pos: { x: AXE, y: N + 96, z: 172 }, radius: 330, color: [1, .7, .46], intensity: .42, flicker: .06, castsShadow: false },
  { id: 'cintres', pos: { x: AXE, y: H - 170, z: 230 }, radius: 420, color: [.36, .42, .95], intensity: .3, flicker: 0, castsShadow: false },
];
/** Le cadre où l'on joue ; la salle entière, où la vue descend quand il faut regarder ceux qui regardent. */
export const JEU: Rect = { x: 0, y: N - 118, w: G.w, h: 290 }, TOUT: Rect = { x: 0, y: 0, w: G.w, h: H };

const box = (x0: number, y0: number, x1: number, y1: number): Vec2[] => [{ x: x0, y: y0 }, { x: x1, y: y0 }, { x: x1, y: y1 }, { x: x0, y: y1 }];
/** La trappe, une fois ouverte : on y descend, on n'y tombe pas. */
export const TRAPPE: Vec2[] = box(G.trappe.x0, G.trappe.y0, G.trappe.x1, G.trappe.y1);

export const SALLE: RoomDef = {
  id: 'salle',
  art: { id: 'salle', w: G.w, h: G.h, albedo: 'art/rooms/salle.albedo.png', geo: 'art/rooms/salle.geo.png', mat: 'art/rooms/salle.mat.png', sun: 'art/rooms/salle.sun.png' },
  screens: [
    { id: 'ecran', y: N, x0: G.toile.x0, x1: G.toile.x1, z0: 0, z1: G.toile.h },
    { id: 'treuil', y: N, x0: G.treuil.x0, x1: G.treuil.x1, z0: 0, z1: G.treuil.h },
    { id: 'trou', y: G.trou.y1, x0: G.trou.x0, x1: G.trou.x1, z0: 0, z1: G.trou.h },
  ],
  occluders: [],
  solids: [
    box(-20, 0, G.w + 20, N + 5), box(-20, S - 9, G.w + 20, H), box(468, 0, 520, H),
    box(G.trou.x0 - 4, G.trou.y0 - 3, G.trou.x1 + 4, S),
  ],
  voids: [],
  ambience: AMBIANCE, lights: LUMIERES.map(l => ({ ...l })),
  /** la lanterne porte loin : le petit doit pouvoir se perdre de l'autre côté de la toile */
  reach: 240,
  spawn: {
    start: { x: 26, y: N + 66 }, scene: { x: 150, y: N + 92 }, retour: { x: 30, y: N + 66 }, trappe: { x: 72, y: N + 98 },
    rampe: { x: 396, y: N + 122 },
  },
  guet: { x: 404, y: N + 4, z: 130 },
  floors: [{ poly: box(G.trappe.x0, G.trappe.y0, G.trappe.x1, G.trappe.y1), mat: 'shadow' }, { poly: box(-20, N, G.w + 20, S), mat: 'wood' }],
  drips: [], motes: 70,
};
