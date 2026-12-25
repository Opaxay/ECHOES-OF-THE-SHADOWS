/** L'ordre des lieux, et les épisodes qu'on peut jouer. Sans aucune dépendance : l'outil de publication le lit aussi. */
import type { LevelId } from './api';

export const LEVELS: LevelId[] = ['puits', 'lavoir', 'seuil', 'dehors', 'toits', 'cour', 'arche', 'dortoir', 'fonderie', 'lampes', 'coulisses', 'salle', 'dessous', 'grenier', 'atelier', 'porte', 'route', 'attelage', 'fenetre', 'murs', 'maison', 'fond', 'frise', 'rond'];
export interface Episode { level: LevelId; checkpoint: string }
export const STARTS: readonly Episode[] = [{ level: 'puits', checkpoint: 'start' }, { level: 'toits', checkpoint: 'start' }, { level: 'dortoir', checkpoint: 'start' }, { level: 'coulisses', checkpoint: 'start' }, { level: 'grenier', checkpoint: 'start' }, { level: 'route', checkpoint: 'start' }, { level: 'murs', checkpoint: 'start' }];
/** Nombre d'épisodes finis, qu'on peut jouer d'un bout à l'autre. Les autres restent invisibles, même si leurs lieux sont commencés. */
export const FINIS = 3;
/** Lieux des épisodes qui ne sont pas finis : leurs images, leurs musiques et leurs sons ne partent pas en ligne. */
export const CACHES: LevelId[] = FINIS < STARTS.length ? LEVELS.slice(LEVELS.indexOf(STARTS[FINIS]!.level)) : [];
