/** L'autre fil (ailleurs.ts) : une commande, une réponse. Ni écran ni son ici, seulement des nombres. */
import { batir, type Traces } from './generique';
import { dUnCoup } from './gfx';
import { relier } from './relecture';

export type Commande = { quoi: 'livre'; vus: readonly string[] } | { quoi: 'planche'; traces: Traces };

/** Les tableaux changent de main sans être recopiés. */
function tampons(v: unknown, s = new Set<ArrayBuffer>()): Set<ArrayBuffer> { if (ArrayBuffer.isView(v)) s.add(v.buffer as ArrayBuffer); else if (v && typeof v === 'object') for (const q of Object.values(v)) if (typeof q === 'object') tampons(q, s); return s; }
addEventListener('message', (e: MessageEvent<Commande>) => { const c = e.data, r = c.quoi === 'livre' ? dUnCoup(relier(c.vus)) : dUnCoup(batir(c.traces)); postMessage(r, { transfer: [...tampons(r)] }); });
