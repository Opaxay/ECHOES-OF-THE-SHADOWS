/** Charge un lieu à la demande. Un lieu pas encore écrit est remplacé par le bac à sable. */
import type { Level, LevelId } from './api';
import sandbox from './sandbox';

type Factory = (id?: LevelId) => Level;
interface LevelModule { default: Factory | Level }
// la liste est figée à la construction : un fichier absent n'y figure pas, d'où le repli
const found = import.meta.glob<LevelModule>(['./puits.ts', './lavoir.ts', './seuil.ts', './dehors.ts', './toits.ts', './cour.ts', './arche.ts', './dortoir.ts', './fonderie.ts', './lampes.ts', './fond.ts', './frise.ts', './rond.ts']);
export const LEVELS: LevelId[] = ['puits', 'lavoir', 'seuil', 'dehors', 'toits', 'cour', 'arche', 'dortoir', 'fonderie', 'lampes', 'fond', 'frise', 'rond'];
/** Un lieu pas encore écrit n'est qu'un bac à sable : on n'y envoie pas le joueur de lui-même. */
export const written = (id: string) => `./${id}.ts` in found;
export interface Episode { level: LevelId; checkpoint: string }
const STARTS: Episode[] = [{ level: 'puits', checkpoint: 'start' }, { level: 'toits', checkpoint: 'start' }, { level: 'dortoir', checkpoint: 'start' }];
/** Où commence chaque épisode déjà écrit. */
export const EPISODES = STARTS.filter(e => written(e.level));
/** Épisode (depuis 0) auquel appartient un lieu. */
export const episodeOf = (id: string) => Math.max(0, EPISODES.filter(e => LEVELS.indexOf(e.level) <= LEVELS.indexOf(id as LevelId)).length - 1);
export const isLevel = (id: string): id is LevelId => (LEVELS as string[]).includes(id);

export async function loadLevel(id: string): Promise<Level> {
  const key = isLevel(id) ? id : 'puits', load = id === 'sandbox' ? undefined : found[`./${key}.ts`];
  if (!load) return sandbox(key);
  const m = (await load()).default;
  return typeof m === 'function' ? m(key) : m;
}
