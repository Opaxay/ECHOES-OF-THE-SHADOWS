import type { Frame } from '../../src/core/types';
import type { V } from './math';
/** Une image cuite + ses points d'attache, en décalage monde depuis (x, y) au sol : écran = (x, y - z). */
export interface Shot { frame: Frame; flame?: V; hand?: V; bell?: V }
export interface Baked { fps: number; loop: boolean; shots: Shot[]; events?: Record<number, string>; /** px parcourus par cycle : caler l'animation sur la distance évite que les pieds glissent */ stride?: number; /** calque : clip d'une autre planche sur lequel ces images se posent */ over?: string }
/** Tâches de cuisson d'un personnage : nom du clip -> fabrique (indépendantes, donc parallélisables). */
export type Jobs = Record<string, () => Baked>;
