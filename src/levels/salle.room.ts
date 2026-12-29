/**
 * LA SALLE : définition de salle. Le peintre (tools/rooms/salle*.ts), les collisions et la logique lisent CETTE géométrie.
 * À gauche, une colonne de 480 px, trois hauteurs d'image :
 *  - en haut, la toile tendue au fond de la scène : tout s'y joue ; on ne voit son cadre que lorsqu'on lève les yeux ;
 *  - au milieu, le plancher, sa trappe, et le trou de la souffleuse, éclairé, au bord ;
 *  - en bas, la salle : des rangs de nuques. En jeu on n'en voit que le premier, qui mord sur l'image.
 * À droite, un tableau à part (LOIN) : le même théâtre vu du dernier balcon. On ne le voit que deux fois : plein, puis vide.
 * Sur les planches, ce qu'un homme a laissé un soir : ses affaires sur un portant, deux croix de craie, sa lampe ; à droite, le décor du tableau d'après, prêt depuis.
 */
import type { Ambience, Light, Rect, RoomDef, Vec2, Vec3 } from '../core/types';

/** Pied de la toile ; bord sud du plancher ; bas de l'image */
const N = 216, S = N + 150, H = 584, AXE = 240;

export const SALLE_GEO = {
  w: 480, h: H, nord: N, sud: S, axe: AXE,
  /** la toile, ses montants, et le bas du lambrequin rouge */
  toile: { x0: 94, x1: 386, h: 152, cadre: 8 }, lambrequin: { z: 114, pas: 36, creux: 9 },
  /** le treuil et son panneau (ouest) ; la porte des artistes (est) */
  treuil: { x0: 30, x1: 78, x: 58, z: 24, r: 11, h: 74 }, porte: { x: 426, half: 15, h: 62 },
  /** la trappe, sous le treuil */
  trappe: { x0: 44, x1: 100, y0: N + 108, y1: N + 144, /** le milieu de son échelle, contre le bord du fond */ echelle: 87 },
  /** le trou de la souffleuse : l'ouverture dans le plancher, qui mord sur la face de la scène. Sa paroi est l'écran `trou`, debout au bord sud de l'ouverture (c'est la même image). Ce qu'on y montre doit se lire du fond de la salle : large, clair, et rien devant */
  trou: { x0: AXE - 56, x1: AXE + 56, y0: N + 104, y1: N + 158, h: 54 },
  /** ses affaires, sur la grande croix de craie ; la petite croix, celle du petit ; sa lampe à lui. Lui se tient à gauche, devant aucun trou : de là, on recule jusqu'au bord de la scène, une lanterne à la main ; et ses affaires, à côté de lui, se voient */
  portant: { x: AXE - 43, y: N + 12 }, croix: { x: AXE - 14, y: N + 26 }, sienne: { x: AXE - 130, y: N + 34 },
  /** le décor d'après, entre ses tasseaux, au bord droit ; et où finit un chapeau qui roule */
  arche: { x: 444, y: N + 64 }, chapeau: { x: 112, y: N + 116 },
  /** la fenêtre du conte : tous les soirs au même endroit, la toile y est restée plus claire. Le milieu, le bas et la taille du cadre */
  marque: { x: AXE + 64, z: 25, w: 34, h: 40 },
  /** la salle : premier rang, écart des rangs, écart des sièges ; la cloison au milieu */
  rangs: { y0: S + 18, pas: 21, n: 8, siege: 27 }, cloison: { x: AXE, y0: S + 40, y1: H - 30, h: 34 },
} as const;
const G = SALLE_GEO;
/** Son ombre sur la toile : où elle se tient, sa taille, celle du petit. Elle ne tient plus au portant : c'est elle qui vit. */
export const HOMME = { x: AXE - 100, taille: 1.43, petit: 1.45 } as const;

/**
 * LE DERNIER BALCON. Même théâtre, en vraie perspective : `x0` est le bord gauche du tableau, les autres cotes sont en px d'image.
 * Un rang est dit par `r`, le rayon d'une tête : tout le reste (hauteur à l'image, écart des sièges) en découle.
 */
export const LOIN = {
  x0: 504, w: 480, h: 270, axe: 504 + 240, toile: { x0: 504 + 184, x1: 504 + 296, y0: 58, y1: 112 }, scene: { y0: 112, y1: 130 },
  rangs: Array.from({ length: 11 }, (_, k) => 1 / (.476 - k * .042)), pied: (r: number) => 124 + 9.4 * r, ecart: 4.5, sieges: 13,
} as const;
/** Une place vue du balcon ; les rangs lointains se tiennent par petits paquets. */
export interface Place { x: number; y: number; r: number; rang: number; cote: -1 | 1; k: number }
export const PLACES_LOIN: readonly Place[] = LOIN.rangs.flatMap((r, rang) => ([-1, 1] as const).flatMap(cote => Array.from({ length: LOIN.sieges }, (_, k) => ({ x: LOIN.axe + cote * r * (3.1 + (rang % 2) * 1.6 + k * LOIN.ecart), y: LOIN.pied(r), r, rang, cote, k })).filter(p => p.x > LOIN.x0 - 3 * r && p.x < LOIN.x0 + LOIN.w + 3 * r)));

/** Où est assis chacun : un rang sur deux décalé, un couloir au milieu, plus large devant pour la souffleuse. Rang 0 au bord de la scène. */
export interface Siege extends Vec2 { rang: number; /** -1 : côté des fenêtres ; 1 : côté des portes */ cote: -1 | 1; i: number }
export const SIEGES: readonly Siege[] = Array.from({ length: G.rangs.n }, (_, rang) => {
  const l: Omit<Siege, 'i'>[] = [], y = G.rangs.y0 + rang * G.rangs.pas, trou = rang === 0 ? 76 : rang === 1 ? 34 : 20;
  for (const cote of [-1, 1] as const) for (let k = 0; k < 9; k++) { const x = AXE + cote * (trou + (rang % 2) * 9 + k * G.rangs.siege); if (x > 12 && x < 468) l.push({ x, y, rang, cote }); }
  return l;
}).flat().map((s, i) => ({ ...s, i }));

/** Trous d'épingle de la toile, usée par mille décors : (x depuis l'axe, z, rayon). Rien, tant que la lumière vient de devant ; un ciel, dès qu'elle vient de derrière. */
export const ETOILES: readonly { x: number; z: number; r: number }[] = (() => {
  const h = (n: number) => { const v = Math.sin(n * 127.1 + 11.7) * 43758.5453; return v - Math.floor(v); }, l: { x: number; z: number; r: number }[] = [];
  for (let n = 0; l.length < 84 && n < 4000; n++) {
    const x = Math.round((h(n) - .5) * 276), z = Math.round(10 + h(n + .37) * 98), voie = Math.abs(z - 62 - x * .24) < 20;
    if (!voie && h(n + .71) < .55) continue; if (l.some(e => Math.hypot(e.x - x, e.z - z) < (voie ? 6 : 13))) continue; l.push({ x, z, r: h(n + .13) > .82 ? 1.1 : .5 });
  }
  return l;
})();

/** Le soir est derrière la toile, au nord, bas. Il n'a rien à y faire tant que des lampes brûlent. */
export const JOUR: Vec3 = { x: .1, y: -.8, z: .6 };
export const AMBIANCE: Ambience = {
  ambient: [.13, .11, .24], ambientGround: [.1, .085, .19],
  sunDir: JOUR, sunColor: [0, 0, 0], sunChannel: 'r',
  fog: [.12, .08, .18], fogAmount: .2, shafts: [], echo: 0,
};
export const LUMIERES: readonly Light[] = [
  // la chandelle de la souffleuse, au fond de son trou
  { id: 'chandelle', pos: { x: AXE + 3, y: G.trou.y1 + 34, z: 14 }, radius: 124, color: [1, .74, .42], intensity: 1, flicker: .2, castsShadow: false },
  // ce que la toile renvoie : la lampe est DERRIÈRE elle, donc elle n'éclaire que le plancher et le dessus des têtes
  { id: 'reflet', pos: { x: AXE, y: N - 34, z: 190 }, radius: 560, color: [1, .7, .44], intensity: .55, flicker: .06, castsShadow: false },
];
/** Le tableau du balcon : la même toile, de très loin. N'existe que pendant qu'on le regarde. */
export const LUMIERE_LOIN: Light = { id: 'loin', pos: { x: LOIN.axe, y: 86, z: 120 }, radius: 340, color: [1, .68, .4], intensity: 1, flicker: .06, castsShadow: false };
/** Le jour des coulisses, par le côté ouest, tant qu'on peut encore aller y chercher quelque chose. */
export const PASSAGE = { x: 13, y0: N + 34, y1: N + 104, lumiere: { id: 'coulisse', pos: { x: -14, y: N + 68, z: 30 }, radius: 104, color: [1, .74, .36], intensity: .95, flicker: .08, castsShadow: false } as Light };
/** Le cadre où l'on joue ; la salle entière, où la vue descend quand il faut regarder ceux qui regardent. */
export const JEU: Rect = { x: 0, y: N - 112, w: G.w, h: 284 }, TOUT: Rect = { x: 0, y: 0, w: G.w, h: H }, BALCON: Rect = { x: LOIN.x0, y: 0, w: LOIN.w, h: LOIN.h };

const SCENE: Vec2 = { x: 150, y: N + 84 };
const box = (x0: number, y0: number, x1: number, y1: number): Vec2[] => [{ x: x0, y: y0 }, { x: x1, y: y0 }, { x: x1, y: y1 }, { x: x0, y: y1 }];
/** Le côté ouest, quand le rideau y est tombé. */
export const FERME: Vec2[] = box(-20, N, PASSAGE.x, S);
/** La trappe, une fois ouverte : on y descend, on n'y tombe pas. */
export const TRAPPE: Vec2[] = box(G.trappe.x0, G.trappe.y0, G.trappe.x1, G.trappe.y1);

export const SALLE: RoomDef = {
  id: 'salle',
  art: { id: 'salle', w: LOIN.x0 + LOIN.w, h: G.h, albedo: 'art/rooms/salle.albedo.png', geo: 'art/rooms/salle.geo.png', mat: 'art/rooms/salle.mat.png', sun: 'art/rooms/salle.sun.png' },
  screens: [
    { id: 'ecran', y: N, x0: G.toile.x0, x1: G.toile.x1, z0: 0, z1: G.toile.h },
    { id: 'treuil', y: N, x0: G.treuil.x0, x1: G.treuil.x1, z0: 0, z1: G.treuil.h },
    { id: 'trou', y: G.trou.y1, x0: G.trou.x0, x1: G.trou.x1, z0: 0, z1: G.trou.h },
  ],
  occluders: [],
  solids: [
    box(-20, 0, G.w + 20, N + 5), box(-20, S - 9, G.w + 20, H), box(468, 0, LOIN.x0 + LOIN.w, H),
    box(G.trou.x0 - 4, G.trou.y0 - 3, G.trou.x1 + 4, S),
  ],
  voids: [],
  ambience: AMBIANCE, lights: LUMIERES.map(l => ({ ...l })),
  /** la lanterne porte loin : le petit doit pouvoir revenir de l'autre bout des planches */
  reach: 240,
  spawn: {
    start: { x: 24, y: N + 66 }, retour: { x: 34, y: N + 66 }, epaules: SCENE, soir: SCENE, fenetre: SCENE, revient: SCENE, deux: SCENE, salut: SCENE, souffle: { x: 176, y: N + 92 }, fin: { x: 122, y: N + 122 },
  },
  guet: { x: 404, y: N + 4, z: 130 },
  floors: [{ poly: box(G.trappe.x0, G.trappe.y0, G.trappe.x1, G.trappe.y1), mat: 'shadow' }, { poly: box(-20, N, G.w + 20, S), mat: 'wood' }],
  drips: [], motes: 70,
  // le trou de la souffleuse est au milieu du bord bas : le sac s'ouvre à sa droite, devant le public
  sac: 388,
};
