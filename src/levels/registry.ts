/** Charge un lieu à la demande. Un lieu pas encore écrit est remplacé par le bac à sable. */
import type { Level, LevelId } from './api';
import sandbox from './sandbox';

type Factory = (id?: LevelId) => Level;
interface LevelModule { default: Factory | Level }
// la liste est figée à la construction : un fichier absent n'y figure pas, d'où le repli
const found = import.meta.glob<LevelModule>(['./puits.ts', './lavoir.ts', './seuil.ts', './dehors.ts']);
export const LEVELS: LevelId[] = ['puits', 'lavoir', 'seuil', 'dehors'];
export const isLevel = (id: string): id is LevelId => (LEVELS as string[]).includes(id);

export async function loadLevel(id: string): Promise<Level> {
  const key = isLevel(id) ? id : 'puits', load = id === 'sandbox' ? undefined : found[`./${key}.ts`];
  if (!load) return sandbox(key);
  const m = (await load()).default;
  return typeof m === 'function' ? m(key) : m;
}
