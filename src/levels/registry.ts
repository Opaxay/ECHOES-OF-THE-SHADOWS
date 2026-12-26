/** Charge un lieu à la demande. Un lieu pas encore écrit est remplacé par le bac à sable. */
import type { Level, LevelId } from './api';
import { type Episode, FINIS, LEVELS, STARTS } from './episodes';
import sandbox from './sandbox';

export { type Episode, LEVELS };
type Factory = (id?: LevelId) => Level;
interface LevelModule { default: Factory | Level }
// la liste est figée à la construction : un fichier absent n'y figure pas, d'où le repli
const found = import.meta.glob<LevelModule>(['./puits.ts', './lavoir.ts', './seuil.ts', './dehors.ts', './toits.ts', './cour.ts', './arche.ts', './dortoir.ts', './fonderie.ts', './lampes.ts', './coulisses.ts', './salle.ts', './dessous.ts', './grenier.ts', './atelier.ts', './porte.ts', './route.ts', './attelage.ts', './fenetre.ts', './murs.ts', './foyer.ts', './fond.ts', './frise.ts', './rond.ts']);
/** Un lieu pas encore écrit n'est qu'un bac à sable : on n'y envoie pas le joueur de lui-même. */
export const written = (id: string) => `./${id}.ts` in found;
/** Où commence chaque épisode fini. */
export const EPISODES = STARTS.slice(0, FINIS).filter(e => written(e.level));
/** Peut-on y envoyer le joueur de lui-même, à la fin d'un épisode ? */
export const opened = (id: string) => EPISODES.some(e => e.level === id);
/** Épisode (depuis 0) auquel appartient un lieu. */
export const episodeOf = (id: string) => Math.max(0, EPISODES.filter(e => LEVELS.indexOf(e.level) <= LEVELS.indexOf(id as LevelId)).length - 1);
export const isLevel = (id: string): id is LevelId => (LEVELS as string[]).includes(id);

/** Les lieux déjà chargés, prêts à repartir de zéro sans attendre. */
const prets = new Map<string, () => Level>();
/** Un niveau tout neuf d'un lieu déjà chargé ; null s'il ne l'est pas. */
export const neuf = (id: string): Level | null => prets.get(id)?.() ?? null;

export async function loadLevel(id: string): Promise<Level> {
  const key = isLevel(id) ? id : 'puits', load = id === 'sandbox' ? undefined : found[`./${key}.ts`];
  if (!load) { prets.set(key, () => sandbox(key)); return sandbox(key); }
  const m = (await load()).default;
  if (typeof m !== 'function') return m; prets.set(key, () => m(key)); return m(key);
}
