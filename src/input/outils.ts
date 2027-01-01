/**
 * LES OUTILS ET LES DEUX TOUCHES RAPIDES. Chaque touche rapide porte un outil, et un seul ; le joueur choisit lequel dans son sac (src/ui/besace.ts).
 * Le reste du jeu n'a pas à le savoir : il demande `pressed('lantern')` ou `pressed('helmet')`, et l'entrée répond selon la touche qui le porte.
 * Un outil de plus : son nom ici, son dessin dans src/ui/outils.ts. Il pourra alors prendre la place d'un autre sur une touche.
 */
import type { Action } from '../core/types';

export type Outil = 'lantern' | 'helmet';
export type Paire = readonly [Outil, Outil];
/** L'ordre compte : c'est le numéro gardé avec la partie (1, 2…). On ajoute à la fin. */
export const OUTILS: readonly Outil[] = ['lantern', 'helmet'];
export const DEPART: Paire = ['lantern', 'helmet'];
export const RAPIDES = ['quick1', 'quick2'] as const satisfies readonly Action[];
export const estOutil = (a: string): a is Outil => (OUTILS as readonly string[]).includes(a);

/** Le choix voyage avec la partie dans ses drapeaux ; `vu_` : la mort ne le défait pas (src/world/reprise.ts). Dizaines : la première touche, unités : la seconde. Absent : celui du départ. */
const CHOIX = 'vu_outils';
export function paireDe(flags: Readonly<Record<string, number>>): Paire {
  const n = Math.floor(Number(flags[CHOIX]) || 0), a = OUTILS[Math.floor(n / 10) - 1], b = OUTILS[n % 10 - 1]; return a && b && a !== b ? [a, b] : DEPART;
}
/** `o` va sur la touche `i`. S'il était sur l'autre, les deux s'échangent. Rend faux si rien n'a changé. */
export function ranger(flags: Record<string, number>, o: Outil, i: 0 | 1): boolean {
  const p = paireDe(flags); if (p[i] === o) return false; const autre = p[1 - i] === o ? p[i]! : p[1 - i]!, n = i ? [autre, o] : [o, autre];
  flags[CHOIX] = (OUTILS.indexOf(n[0]!) + 1) * 10 + OUTILS.indexOf(n[1]!) + 1; return true;
}
