/**
 * CELUI À L'OISEAU, DANS LA CHAMBRE, D'UN SEUL MOUVEMENT : ce que le peintre (tools/chars/veilleur_chambre.ts) et le jeu (src/levels/dortoir.gestes.ts) doivent savoir l'un de l'autre.
 * Les places sont comptées depuis la tête du petit lit (PLAN.chevet), en px de l'écran ; les instants en s depuis le début de chaque clip.
 */
import { CHEVET as C } from './chevet';
import type { Gait } from './stride';

/** Où il s'incline devant le petit lit. Chez le voisin c'est la même image, posée ailleurs. */
export const SALUE = { x: 8, y: 21 } as const;
/** À combien de px de cet endroit la scène prend la suite de sa marche ; où, après, sa marche prend la suite de la scène. */
export const ENTREE = { lit: 34, voisin: 34 } as const, SORTIE = { voisin: 30 } as const;
export const ACTEUR = {
  /** sa foulée, son allure entre deux scènes, px/s */ pas: { x: 70, y: 50, weight: .4 } as Gait, allure: 112,
  /** il s'incline : quand sa cloche sonne en bas ; quand il y est */ salut: { sonne: 1.55, bas: 1.9 },
  /** du salut relevé jusqu'à ses deux genoux en terre */ vient: 2.4,
  /** ses trois appuis sur le lit, et quand il a fini de chercher */ tate: C.tate as readonly [number, number, number], cherche: 3.5,
  /** debout et en marche, après avoir cherché ; après avoir bordé */ part: 1.65, quitte: 1.65, /** et où il en est alors */ sortie: { x: 30, y: 11 }, /** chez le voisin : relevé, retourné, en marche */ tourne: 1.5,
  /** ce qu'on entend : son pas, sa main sur le lit */ bruit: { pas: .8, main: .3, grave: 1.2 },
} as const;
/** Où en est le bord du drap, `s` après qu'il s'est mis à border : comme `drapA`, sans attendre l'image suivante. */
export const drapLisse = (s: number) => { const k = Math.max(0, Math.min(1, (s - C.drap.tire) / (C.drap.monte - C.drap.tire))); return k * k * (3 - 2 * k); };
