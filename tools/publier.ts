/**
 * Version à mettre en ligne : `npm run web` -> dist-web/.
 * Les sons courts sont mis bout à bout dans quelques mp3 (un par lieu, un pour les personnages, un pour le reste) avec un index ;
 * seules les musiques jouées partent, en mp3.
 */
import { execSync } from 'node:child_process';
import { readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { localFiles } from '../src/audio/ambience';
import { PLACES } from '../src/audio/places';

const out = 'dist-web', sfx = `${out}/audio/sfx`, music = `${out}/audio/music`;
execSync(`npx tsc --noEmit && npx vite build --outDir ${out} --emptyOutDir`, { stdio: 'inherit', env: { ...process.env, VITE_PAQUETS: '1' } });
for (const f of readdirSync(music)) if (!f.endsWith('.mp3')) rmSync(`${music}/${f}`);

const users = new Map<string, string[]>();
for (const p of Object.keys(PLACES) as (keyof typeof PLACES)[]) for (const f of localFiles(p)) { const n = f.replace(/^.*\/|\.mp3$/g, ''); users.set(n, [...(users.get(n) ?? []), p]); }
const home = (n: string) => { const u = users.get(n); return u?.length === 1 ? `lieu_${u[0]}` : /^(mother|child|dying|dog|watcher)_/.test(n) ? 'personnages' : 'commun'; };
const packs = new Map<string, Buffer[]>(), size = new Map<string, number>(), index: Record<string, [string, number, number]> = {};
for (const f of readdirSync(sfx).sort()) {
  if (!f.endsWith('.mp3')) continue; const n = f.slice(0, -4), b = readFileSync(`${sfx}/${f}`), p = home(n), at = size.get(p) ?? 0;
  index[n] = [p, at, b.length]; size.set(p, at + b.length); packs.set(p, [...(packs.get(p) ?? []), b]); rmSync(`${sfx}/${f}`);
}
for (const [p, b] of packs) writeFileSync(`${sfx}/${p}.mp3`, Buffer.concat(b));
writeFileSync(`${sfx}/index.json`, JSON.stringify(index));
console.log(`${out} prêt :`, [...size].map(([p, n]) => `${p} ${(n / 1e6).toFixed(1)} Mo`).join(', '));
