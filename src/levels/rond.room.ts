/**
 * LE ROND : une seule image, vue du fond du puits en levant la tête. Les anneaux de pierre montent en se resserrant, et tout en haut, du ciel.
 * Ni sol ni murs au sens du jeu : le décor de la salle est vide, l'image entière est composée par rond.toile.ts.
 * Seule source de cotes : les peintres (tools/rooms/rond*.ts) et le compositeur lisent ce fichier.
 */
import type { RoomDef, Vec2 } from '../core/types';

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
/**
 * LA GRANDE CLOCHE qu'on tire sur la bouche du puits : la même que dans la plaine (attelage.masse.ts). Elle arrive couchée, les anses devant, au bout de ses cordes, puis se redresse et pose sa lèvre.
 * `cap` : par où elle avance, à l'écran. La nuit, de tout près, on ne la voit que s'écarter, debout.
 */
export const CLOCHE = { cap: 2.45 - Math.PI, images: 110, cote: 108, imagesH: 8, coteH: 240 } as const;
/** avancée 0..1, distance du milieu de la lèvre à l'axe (en rayons de margelle), et de combien elle penche encore (degrés) */
const ROUTE = [[0, 4.1, 79], [.2, 2.5, 73], [.42, 1.3, 58], [.6, .8, 38], [.8, .38, 17], [1, .07, 2]] as const;
export interface Place3 { d: number; tau: number }
export function route(k: number): Place3 {
  const n = ROUTE.length, x = Math.max(0, Math.min(1, k)); let i = 0; while (i < n - 2 && x > ROUTE[i + 1]![0]) i++;
  // pentes de Catmull-Rom : ni à-coup, ni retour en arrière
  const v = (c: 1 | 2) => { const P = (j: number) => ROUTE[Math.max(0, Math.min(n - 1, j))]!, a = P(i), b = P(i + 1), h = b[0] - a[0], u = (x - a[0]) / h, m = (j: number) => { const q = P(j - 1), r = P(j + 1); return (r[c] - q[c]) / (r[0] - q[0]) * h; }; return (2 * u ** 3 - 3 * u * u + 1) * a[c] + (u ** 3 - 2 * u * u + u) * m(i) + (3 * u * u - 2 * u ** 3) * b[c] + (u ** 3 - u * u) * m(i + 1); };
  return { d: Math.max(0, v(1)), tau: Math.max(0, v(2)) * Math.PI / 180 };
}
export const retrait = (k: number): Place3 => ({ d: 2.1 * (1 - k), tau: .3 * (1 - k) });
/** L'oeil est loin dessous : le haut de la cloche paraît plus petit. En rayons de margelle. */
export const RECUL = 6;
/** Où l'on voit, depuis le centre du ciel et en rayons de margelle, un point de l'axe de la cloche : `h` = 0 à la lèvre, 2.05 aux anses. */
export function axeVu({ d, tau }: Place3, h: number): Vec2 { const z = Math.sin(tau) + h * Math.cos(tau), s = (h * Math.sin(tau) - d) * RECUL / (RECUL + z); return { x: Math.cos(CLOCHE.cap) * s, y: Math.sin(CLOCHE.cap) * s }; }
/** Avancée de chaque image de la planche : à pas égaux sur l'image, donc plus serrées là où elle va vite. */
export const AVANCEES: readonly number[] = (() => {
  const M = 800, l = [0]; for (let i = 1; i <= M; i++) { const a = route((i - 1) / M), b = route(i / M); l.push(l[i - 1]! + Math.abs(a.d - b.d) + .9 * Math.abs(a.tau - b.tau)); }
  let j = 0; return Array.from({ length: CLOCHE.images }, (_, i) => { const but = l[M]! * i / (CLOCHE.images - 1); while (j < M && l[j]! < but) j++; return j / M; });
})();
/** Matières du conduit dans le canal B des images (× 16). 0 = le vide : là, c'est le ciel. */
export const MATIERE = { vide: 0, pierre: 1, mousse: 2, bois: 3, fer: 4, trou: 5, treuil: 6 } as const;

export const ROND: RoomDef = {
  id: 'rond',
  art: { id: 'rond', w: 480, h: 270, albedo: 'art/rooms/rond.vide.png', geo: 'art/rooms/rond.vide.png', mat: 'art/rooms/rond.vide.png' },
  screens: [], occluders: [], solids: [], voids: [],
  ambience: { ambient: [0, 0, 0], ambientGround: [0, 0, 0], sunDir: { x: 0, y: 0, z: 1 }, sunColor: [0, 0, 0], fog: [0, 0, 0], fogAmount: 0, shafts: [], echo: 0 },
  lights: [], spawn: { start: { x: 240, y: 200 } }, motes: 0,
};
