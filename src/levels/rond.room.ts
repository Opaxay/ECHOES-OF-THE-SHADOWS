/**
 * LE ROND : une seule image, vue du fond du puits en levant la tête. Les anneaux de pierre montent en se resserrant, et tout en haut, du ciel.
 * Ni sol ni murs au sens du jeu : le décor de la salle est vide, l'image entière est composée par rond.toile.ts.
 * Seule source de cotes : les peintres (tools/rooms/rond*.ts) et le compositeur lisent ce fichier.
 */
import type { RoomDef } from '../core/types';

/**
 * Une vue du puits. Le rayon vaut 1, la margelle est à la hauteur 1, l'oeil à la hauteur 0.
 * Un anneau de hauteur z se voit comme un cercle de rayon r / z : la margelle a donc le rayon `r`, tout près de nous les pierres débordent de l'image.
 */
export interface Vue { id: 'bas' | 'haut'; /** rayon de la margelle à l'écran, px */ r: number; /** hauteur la plus basse qu'on voie */ z0: number; /** l'oeil n'est pas dans l'axe : les anneaux ne sont pas concentriques, et ils glissent quand il bouge */ ex: number; ey: number }
/** la margelle avance vers l'axe : le ciel commence là */
export const BORD = .885;
export const CENTRE = { x: 240, y: 133 };
export const VUES: Record<Vue['id'], Vue> = {
  bas: { id: 'bas', r: 50, z0: .145, ex: -.05, ey: .085 },
  haut: { id: 'haut', r: 114, z0: .32, ex: -.045, ey: .07 },
};
/** Images du souffle : l'oeil monte et redescend à peine, puis tout recommence. */
export const PAS = 16;
/** Décalage de l'oeil à l'image i du souffle (boucle). */
export function souffle(v: Vue, i: number): { ex: number; ey: number; h: number } {
  const a = i / PAS * Math.PI * 2, k = v.id === 'bas' ? 1 : 1.5;
  return { ex: v.ex + .0125 * k * Math.cos(a), ey: v.ey + .0075 * k * Math.sin(a), h: .0036 * k * Math.sin(a + .6) };
}
/** Matières du conduit dans le canal B des images (× 16). 0 = le vide : là, c'est le ciel. */
export const MATIERE = { vide: 0, pierre: 1, mousse: 2, bois: 3, fer: 4, trou: 5, treuil: 6 } as const;

export const ROND: RoomDef = {
  id: 'rond',
  art: { id: 'rond', w: 480, h: 270, albedo: 'art/rooms/rond.vide.png', geo: 'art/rooms/rond.vide.png', mat: 'art/rooms/rond.vide.png' },
  screens: [], occluders: [], solids: [], voids: [],
  ambience: { ambient: [0, 0, 0], ambientGround: [0, 0, 0], sunDir: { x: 0, y: 0, z: 1 }, sunColor: [0, 0, 0], fog: [0, 0, 0], fogAmount: 0, shafts: [], echo: 0 },
  lights: [], spawn: { start: { x: 240, y: 200 } }, motes: 0,
};
