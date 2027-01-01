/** LES PIEDS. Un pied posé garde sa place au sol, au pixel, tant qu'il porte : c'est le corps qui passe au-dessus, et la jambe qu'on dessine est celle qui relie les deux. */
import type { Vec2 } from '../core/types';
import { LEG_DIRS, onGround, yawOf } from '../art/stride';
import { clamp, smooth } from './geom';

const TAU = Math.PI * 2;
/** écart signé de l'angle a vers l'angle b, au plus court */
export const swing = (a: number, b: number) => { const d = (((b - a) % TAU) + TAU) % TAU; return d > Math.PI ? d - TAU : d; };
/** `k` : avancée du pas, 1 = posé. `cap` : où pointent les orteils. */
export interface Foot { at: Vec2; cap: number; k: number }
/** Une marche : `stance`, part du cycle où un pied porte ; `reach`, jusqu'où il se pose devant le corps, px ; `wide`, écart des pieds. Les jambes sont peintes sur un cycle dont l'appui dure `drawn`. */
export interface Tread { stride: number; stance: number; reach: number; wide: number; drawn: number; /** jusqu'où le pied reste derrière, s'il ne porte pas autant derrière que devant */ recul?: number }
/** `sole` : cap de la semelle quand elle porte, sinon null */
export interface Leg { heading: number; cycle: number; at: Vec2; z: number; flip: boolean; sole: number | null }

export const plant = (f: Foot, to: Vec2, cap: number) => { f.at = { x: Math.round(to.x), y: Math.round(to.y) }; f.cap = cap; f.k = 1; };
/** Avance un pied en l'air vers sa place, qui peut encore changer. */
export function carry(f: Foot, to: Vec2, cap: number, k: number) { const e0 = smooth(f.k), t = clamp((smooth(k) - e0) / Math.max(1e-3, 1 - e0), 0, 1); f.at = { x: f.at.x + (to.x - f.at.x) * t, y: f.at.y + (to.y - f.at.y) * t }; f.cap += swing(f.cap, cap) * t; f.k = k; }
/** Où en est chaque pied à cet instant du cycle (0 : le droit touche). Rend ceux qui viennent de se poser. `orteils` : où il regarde, s'il ne va pas devant lui. */
export function march(feet: readonly [Foot, Foot], phase: number, pos: Vec2, cap: number, t: Tread, orteils = cap): Foot[] {
  const down: Foot[] = [];
  for (const i of [0, 1] as const) {
    const f = feet[i], s = (((phase + i * .5) % 1) + 1) % 1, air = s >= t.stance, side = onGround(yawOf(orteils), i ? t.wide : -t.wide, 0), ahead = t.reach + (air ? t.stride * (1 - s) : 0), to = { x: pos.x + side.x + Math.cos(cap) * ahead, y: pos.y + side.y + Math.sin(cap) * ahead };
    if (air) { if (f.k === 1) f.k = 0; carry(f, to, orteils, Math.min(.999, (s - t.stance) / (1 - t.stance))); } else if (f.k < 1) { plant(f, to, orteils); down.push(f); }
  } return down;
}
/** Une course (src/art/course.ts) : les deux pieds sont en l'air entre deux appuis. `leves` : où en était chaque pied de son vol quand il a quitté le sol, car il peut partir d'ailleurs que de la fin d'un appui (il s'élance, il change d'allure). */
export function courir(feet: readonly [Foot, Foot], leves: [number, number], phase: number, pos: Vec2, cap: number, t: Tread): Foot[] {
  const down: Foot[] = [];
  for (const i of [0, 1] as const) {
    const f = feet[i], s = (((phase + i * .5) % 1) + 1) % 1, air = s >= t.stance, side = onGround(yawOf(cap), i ? t.wide : -t.wide, 0), ahead = t.reach + (air ? t.stride * (1 - s) : 0), to = { x: pos.x + side.x + Math.cos(cap) * ahead, y: pos.y + side.y + Math.sin(cap) * ahead };
    if (air) { const k = (s - t.stance) / (1 - t.stance); if (f.k === 1) { f.k = 0; leves[i] = Math.min(k, .8); } carry(f, to, cap, Math.max(f.k, Math.min(.999, (k - leves[i]) / (1 - leves[i])))); } else if (f.k < 1) { plant(f, to, cap); leves[i] = 0; down.push(f); }
  } return down;
}
/** Image d'une jambe : celle dont la hanche tombe sous le corps, vu l'endroit où porte le pied. La gauche est le miroir de la droite. `still` : à l'arrêt, les pieds restent à plat. `dos` : il recule, la jambe refait son chemin à l'envers. */
export function legOf(f: Foot, i: 0 | 1, pos: Vec2, t: Pick<Tread, 'reach' | 'drawn' | 'recul'>, still = false, dos = false): Leg {
  const up = f.k < 1, ahead = ((f.at.x - pos.x) * Math.cos(f.cap) + (f.at.y - pos.y) * Math.sin(f.cap)) / t.reach, h = ((Math.round(f.cap / TAU * LEG_DIRS) % LEG_DIRS) + LEG_DIRS) % LEG_DIRS, part = t.recul === undefined ? (1 - ahead) / 2 : (1 - ahead) / (1 + t.recul / t.reach), bear = still ? clamp(part, .1, .8) : clamp(part, 0, 1);
  return { heading: i ? (LEG_DIRS * 1.5 - h) % LEG_DIRS : h, cycle: up && !still ? clamp(t.drawn + (1 - t.drawn) * (dos ? 1 - f.k : f.k), t.drawn + .025, .94) : bear * (t.drawn - .02), at: f.at, z: up && still ? Math.sin(f.k * Math.PI) * 3.5 : 0, flip: i === 1, sole: up ? null : h };
}
