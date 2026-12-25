/** Chaque point de reprise a sa place dans le décor : sinon on se réveille au tout début du lieu. */
import { readFileSync, readdirSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
const D = 'src/levels/', LIEUX = readdirSync(D).filter(f => f.endsWith('.room.ts') && f !== 'accueil.room.ts').map(f => f.slice(0, -8));
/** ces trois-là sont des scènes : on n'y marche pas, `onEnter` place tout lui-même */
const SCENES = new Set(['fond jeu', 'rond etoiles', 'rond aube']);
describe('reprises', () => {
  it.each(LIEUX)('%s', async id => {
    const plan = Object.values(await import(`../src/levels/${id}.room.ts`)).find((v): v is { spawn: Record<string, unknown> } => !!v && typeof v === 'object' && 'spawn' in v && 'art' in v)!;
    const dits = new Set<string>(); for (const f of readdirSync(D)) if (f === id + '.ts' || f.startsWith(id + '.')) for (const q of readFileSync(D + f, 'utf8').matchAll(/checkpoint\(([^)]*)\)/g)) for (const n of q[1]!.matchAll(/'([a-z_0-9]+)'/g)) dits.add(n[1]!);
    expect([...dits].filter(n => n !== 'start' && !(n in plan.spawn) && !SCENES.has(`${id} ${n}`))).toEqual([]);
  });
});
