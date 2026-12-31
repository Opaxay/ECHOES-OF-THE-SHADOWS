/**
 * PROPOSITIONS EN ATTENTE D'UN CHOIX. Trois façons de corriger une même chose vivent côte à côte le temps que le créateur choisisse ; ensuite la gagnante devient le jeu, et les autres s'en vont avec leur nom.
 * Dans l'adresse : `?essai=chien:A,lampe:C`. Dans un essai automatique : `essayer('chien', 'A')`. Sans rien, '0' : le jeu d'aujourd'hui, au pixel près.
 */
export type Choix = '0' | 'A' | 'B' | 'C';
const pris = new Map<string, Choix>();
if (typeof location !== 'undefined') for (const q of (new URLSearchParams(location.search).get('essai') ?? '').split(',')) { const [nom, c] = q.split(':'); if (nom && (c === 'A' || c === 'B' || c === 'C')) pris.set(nom, c); }
export const variante = (nom: string): Choix => pris.get(nom) ?? '0';
export const essayer = (nom: string, c: Choix) => { pris.set(nom, c); };
