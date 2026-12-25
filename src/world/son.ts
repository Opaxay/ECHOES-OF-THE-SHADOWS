/**
 * LE SON COMME UNE LAMPE. Sous la cloche, un bruit éclaire le monde depuis un point, et ce qui l'arrête fait un trou noir.
 * Une seule règle pour l'image (render/shaders/son.ts) et pour le calcul (beliefs.ts) : même origine, même portée, mêmes obstacles.
 */
import type { Light, Occluder, PlacedObject, SoundWave, Vec3 } from '../core/types';

/** Hauteur de la tête du héros : c'est de là que part sa cloche. */
export const OREILLE = 26;
export const MAX_WAVES = 8;
/** Le trait le plus tenace (le bronze) met ce temps à mourir après le passage du front. */
const LINGER = 2.2;
/** Un petit bruit va moins loin et moins vite : on doit voir son rond s'ouvrir. */
const speedOf = (power: number) => 230 + 250 * power;
export const reachOf = (power: number) => 560 * Math.min(1, power);

/** Portée (px) et vitesse (px/s) à la main : un bruit plus grand que nature, qui dessine une salle plus longue que ce que porte la cloche. */
export interface Portee { reach?: number; speed?: number }
/** Une onde garde sa vitesse : le front avance d'un pas égal jusqu'au bout. */
export interface Onde extends SoundWave { speed: number }
export function soundWave(pos: Vec3, power: number, age = 0, o: Portee = {}): Onde { const speed = o.speed ?? speedOf(power); return { pos: { ...pos }, power, age, speed, r: speed * age, reach: o.reach ?? reachOf(power) }; }
/** Reste-t-il quelque chose à voir de ce bruit ? */
export const audible = (w: Onde) => w.age < w.reach / w.speed + LINGER;
/** Temps que met le dessin à s'effacer sur la pierre. */
const LIFE = 1.4;
/** Le bruit se lit-il en ce point ? Oui dès que le front y est passé, et jusqu'à ce que le trait y meure. */
export function drawn(w: SoundWave, x: number, y: number, z: number): boolean { const d = Math.hypot(x - w.pos.x, y - w.pos.y, z - w.pos.z); return d < w.reach && w.r > d && w.age * (1 - d / w.r) < LIFE; }
/** Le même bruit, pour la projection des ombres. */
export const soundLight = (w: SoundWave): Light => ({ id: 'son', pos: w.pos, radius: w.reach, color: [1, 1, 1], intensity: 1, flicker: 0, castsShadow: true });

/** Un bruit né dans la poitrine d'un géant, ou au pied d'un objet qui tombe, en sort : ce qui l'a fait ne l'arrête pas. */
export const letsOut = (o: Occluder, p: Vec3) => p.z >= o.z0 && p.z <= o.z1 && (o.kind === 'box' ? p.x >= o.x0 && p.x <= o.x1 && p.y >= o.y0 && p.y <= o.y1 : Math.hypot(p.x - o.x, p.y - o.y) <= o.r);
export const madeBy = (o: PlacedObject, p: Vec3) => Math.hypot(p.x - o.pos.x, p.y - o.pos.y) < 3;

/** Les bruits en cours. Le héros porte ou non la cloche : ils vivent quand même, pour qu'en la mettant on voie encore le dernier. */
export class Sons {
  readonly waves: Onde[] = [];
  /** dernier coup de cloche du héros : la lampe de `findShape(..., { sound: true })` */
  bell: Onde | null = null;
  /** compte les coups : ce qu'on a lu au précédent est à relire */
  strikes = 0;
  clear() { this.waves.length = 0; this.bell = null; this.strikes = 0; }
  ping(at: Vec3, power: number, o?: Portee): Onde {
    const w = soundWave(at, power, 0, o); this.waves.push(w);
    // trop de bruits : le plus près de s'éteindre s'en va
    if (this.waves.length > MAX_WAVES) { const left = (q: Onde) => (q === this.bell ? 9 : 0) + q.reach / q.speed + LINGER - q.age; this.waves.splice(this.waves.indexOf(this.waves.reduce((a, b) => (left(b) < left(a) ? b : a))), 1); }
    return w;
  }
  ring(at: Vec3) { this.bell = this.ping(at, 1); this.strikes++; }
  update(dt: number) {
    for (let i = this.waves.length - 1; i >= 0; i--) { const w = this.waves[i]!; w.age += dt; w.r = w.speed * w.age; if (!audible(w)) this.waves.splice(i, 1); }
    if (this.bell && !audible(this.bell)) this.bell = null;
  }
}
