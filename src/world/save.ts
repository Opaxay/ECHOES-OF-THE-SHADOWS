import type { Salle, SaveData } from '../core/types';

const KEY = 'echoes.partie';
const store = (): Storage | null => { try { return typeof localStorage === 'undefined' ? null : localStorage; } catch { return null; } };

export function saveGame(d: SaveData): boolean { try { const s = store(); if (!s) return false; s.setItem(KEY, JSON.stringify(d)); return true; } catch { return false; } }
/** Seulement des suites de nombres ; une partie d'avant les traces n'en a pas. */
const tracesOf = (t: unknown): Record<string, number[]> => (t && typeof t === 'object' ? Object.fromEntries(Object.entries(t).filter((e): e is [string, number[]] => Array.isArray(e[1]) && e[1].every(v => typeof v === 'number'))) : {});
const etat = (d: Partial<SaveData>) => ({ bag: Array.isArray(d.bag) ? d.bag.slice(0, 4) : [], grace: Math.max(-1, Math.min(1, Number(d.grace) || 0)), flags: d.flags && typeof d.flags === 'object' ? d.flags : {}, journal: Array.isArray(d.journal) ? d.journal : [], traces: tracesOf(d.traces) });
/** La salle où la mort ramène. Sans elle (partie d'avant), ce sera le point de passage lui-même. */
function salleDe(s: Partial<Salle> | null | undefined, level: string): Pick<SaveData, 'salle'> {
  return s && typeof s === 'object' && s.level === level && typeof s.checkpoint === 'string' ? { salle: { level, checkpoint: s.checkpoint, ...etat(s), ...(s.helmet ? { helmet: true } : {}), morts: Math.max(0, Math.floor(Number(s.morts) || 0)) } } : {};
}
/** null si absente, abîmée ou d'une autre version : on ne plante jamais sur une vieille sauvegarde. */
export const loadGame = (): SaveData | null => lire(store()?.getItem(KEY));
function lire(brut: string | null | undefined): SaveData | null {
  try {
    const d = JSON.parse(brut ?? 'null') as SaveData | null;
    if (!d || d.version !== 1 || typeof d.level !== 'string' || typeof d.checkpoint !== 'string') return null;
    return { version: 1, level: d.level, checkpoint: d.checkpoint, ...etat(d), playSeconds: Number(d.playSeconds) || 0, ...salleDe(d.salle, d.level) };
  } catch { return null; }
}
export function clearGame() { try { store()?.removeItem(KEY); } catch { /* stockage interdit */ } }

const FAR = 'echoes.chapitres';
/** Dernier épisode atteint (depuis 0). Gardé à part : une nouvelle partie n'efface pas le chemin déjà fait. */
export function reached(): number { try { return Math.max(0, Math.floor(Number(store()?.getItem(FAR)) || 0)); } catch { return 0; } }
export function reach(episode: number) { try { if (episode > reached()) store()?.setItem(FAR, String(episode)); } catch { /* stockage interdit */ } }

/**
 * CHAQUE CHAPITRE A SA PLACE. `depart` : tel qu'on y est arrivé (livre, sac, choix) ; `ici` : là où on l'a laissé en route.
 * Rejouer un chapitre n'efface donc jamais rien des autres, et son livre s'ouvre toujours sur ce qu'on avait vécu avant lui.
 */
const PLACE = { depart: 'echoes.depart.', ici: 'echoes.ici.' } as const;
export type Place = keyof typeof PLACE;
export const chapitre = (n: number, quoi: Place): SaveData | null => { try { return lire(store()?.getItem(PLACE[quoi] + n)); } catch { return null; } };
export function garder(n: number, quoi: Place, d: SaveData | null) { try { const s = store(); if (d) s?.setItem(PLACE[quoi] + n, JSON.stringify(d)); else s?.removeItem(PLACE[quoi] + n); } catch { /* stockage interdit */ } }
