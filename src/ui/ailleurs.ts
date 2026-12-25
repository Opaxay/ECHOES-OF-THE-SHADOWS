/**
 * PRÉPARER AILLEURS. Les deux grandes images de la fin demandent une seconde ou deux de dessin : elles se font dans un autre fil, le jeu ne ralentit pas.
 * Là où un navigateur le refuse (page ouverte depuis un dossier, cadre trop strict), le même travail se fait ici, par petits bouts.
 */
import { ici, type Ouvrage, type Tache } from './gfx';
import type { Commande } from './ailleurs.travail';

/** `secours` : le même travail, si personne d'autre ne peut le faire. */
export type Faire = <T extends object>(c: Commande, secours: () => Ouvrage<T>) => Tache<T>;
/** ms : passé ce temps sans réponse, on s'y met aussi. Un écran noir ne doit jamais attendre pour rien. */
const PATIENCE = 12000;

export const ailleurs: Faire = <T extends object>(c: Commande, secours: () => Ouvrage<T>): Tache<T> => {
  let fil: Worker | null = null, fait: T | null = null, repli: Tache<T> | null = null; const de = performance.now(), fermer = () => { fil?.terminate(); fil = null; };
  try {
    fil = new Worker(new URL('./ailleurs.travail.ts', import.meta.url), { type: 'module' });
    fil.onmessage = (e: MessageEvent<T>) => { fait ??= e.data; fermer(); }; fil.onerror = e => { e.preventDefault(); fermer(); repli ??= ici(secours()); }; fil.postMessage(c);
  } catch { fermer(); repli = ici(secours()); }
  return { laisser: fermer, avance(ms) { if (!fait && !repli && performance.now() - de > PATIENCE) repli = ici(secours()); return fait ??= repli?.avance(ms) ?? null; } };
};
