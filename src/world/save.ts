import type { SaveData } from '../core/types';

const KEY = 'echoes.partie';
const store = (): Storage | null => { try { return typeof localStorage === 'undefined' ? null : localStorage; } catch { return null; } };

export function saveGame(d: SaveData): boolean { try { const s = store(); if (!s) return false; s.setItem(KEY, JSON.stringify(d)); return true; } catch { return false; } }
/** null si absente, abîmée ou d'une autre version : on ne plante jamais sur une vieille sauvegarde. */
export function loadGame(): SaveData | null {
  try {
    const d = JSON.parse(store()?.getItem(KEY) ?? 'null') as SaveData | null;
    if (!d || d.version !== 1 || typeof d.level !== 'string' || typeof d.checkpoint !== 'string') return null;
    return { version: 1, level: d.level, checkpoint: d.checkpoint, bag: Array.isArray(d.bag) ? d.bag.slice(0, 4) : [], grace: Math.max(-1, Math.min(1, Number(d.grace) || 0)), flags: d.flags && typeof d.flags === 'object' ? d.flags : {}, journal: Array.isArray(d.journal) ? d.journal : [], playSeconds: Number(d.playSeconds) || 0 };
  } catch { return null; }
}
export function clearGame() { try { store()?.removeItem(KEY); } catch { /* stockage interdit */ } }
