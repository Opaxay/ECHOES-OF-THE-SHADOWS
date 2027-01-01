/**
 * LA COURSE DES HOMMES À CLOCHE. Il bondit : la foulée est plus de deux fois celle de sa marche, chaque pas est lourd, et entre deux appuis plus rien ne touche le sol.
 * Partagé par la cuisson des images (tools/chars/veilleur_course.ts) et par le jeu (src/world/body.ts) : le pied peint et le pied posé au sol doivent être le même.
 */
import { GAITS, SQUASH, strideOf, type Gait } from './stride';

/** `devant`, `derriere` : où le pied touche et où il quitte le sol, unités du modèle ; `large` : écart des pieds. `son` : ce que devient `watcher_step`. `poids` : px dont l'image encaisse, de près. */
/** Un pied. `talon` : son angle quand il touche, à plat, quand il quitte, degrés ; `pose`, `pousse` : entre ces deux parts de l'appui il est à plat ; `plie` : celui de la semelle quand la jambe se replie derrière ; `leve`, `tard` : jusqu'où il monte, et quand. */
export interface Pied { talon: readonly [number, number, number]; pose: number; pousse: number; plie: number; leve: number; tard: number }
export interface Course extends Gait { pied: Pied; devant: number; derriere: number; large: number; son: { rate: number; gain: number }; poussiere: number; poids: number }
export const COURSE: Course = { ...GAITS.charge, devant: 20, derriere: 26, large: 5.4, son: { rate: .84, gain: 1.35 }, poussiere: 6, poids: 2, pied: { talon: [-8, 0, 46], pose: .1, pousse: .55, plie: 78, leve: 13, tard: .75 } };
/** Images : le cycle du corps, celui des jambes et la part où le pied porte, le départ (depuis l'alerte, depuis l'écoute), le freinage ; s. */
export const FILM = { corps: 24, jambes: 32, porte: .5, elan: { n: 6, fps: 18 }, frein: { n: 8, fps: 16 } } as const;
/** px d'écran par unité du modèle, dans ce cap */
export const pxu = (cap: number) => 1 / Math.hypot(Math.cos(cap), Math.sin(cap) / SQUASH);
/** Part du cycle où un pied porte : moins de la moitié, donc il vole. */
export const appui = (c: Course, cap: number) => (c.devant + c.derriere) * pxu(cap) / strideOf(c, cap);

const mix = (a: number, b: number, t: number) => a + (b - a) * t, doux = (a: number, b: number, v: number) => { const t = Math.max(0, Math.min(1, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
/** Où en est un pied, `s` = 0 quand il touche. Unités du modèle : `at`, le point du sol où il porte ou qu'il survole, devant le bassin ; `y`, `z`, `p` : la semelle elle-même, qui pivote sur le talon puis sur les orteils. */
export function pied(s: number, c: Course, cap: number) {
  s = ((s % 1) + 1) % 1; const o = c.pied, st = appui(c, cap), S = strideOf(c, cap) / pxu(cap), on = s < st, k = on ? s / st : (s - st) / (1 - st), [a0, a1, a2] = o.talon;
  // en l'air, il va d'un appui à l'autre (feet.ts, `courir`) pendant que le corps file
  const at = on ? c.devant - S * s : -c.derriere + S * k * k * (3 - 2 * k) - S * (1 - st) * k;
  const p = on ? (k < o.pose ? mix(a0, a1, k / o.pose) : k > o.pousse ? mix(a1, a2, ((k - o.pousse) / (1 - o.pousse)) ** 1.4) : a1) : k < .28 ? mix(a2, o.plie, doux(0, .28, k)) : mix(o.plie, a0, doux(.28, .94, k)), a = p * Math.PI / 180, L = p > 0 ? 6 : -5, vol = on ? 0 : Math.sin(Math.PI * k ** o.tard) * o.leve;
  return { at, y: at + L * (1 - Math.cos(a)), z: L * Math.sin(a) + vol, p, /** ce qu'il a quitté le sol */ vol };
}
/** À quel instant de son vol un pied qui survole ce point-là (px, devant le bassin) : quand il ne vient pas d'un appui entier, c'est l'image qui relie vraiment les deux. */
export function volDe(px: number, c: Course, cap: number): number {
  const u = px / pxu(cap), st = appui(c, cap); let k = .2; while (k < .84 && pied(st + (1 - st) * k, c, cap).at < u) k += .02; return k;
}
