/**
 * Version à mettre en ligne : `npm run web` -> dist-web/.
 * Les sons courts sont mis bout à bout dans quelques mp3 (un par lieu, un pour les personnages, un pour le reste) avec un index ;
 * seules les musiques jouées partent, en mp3. Les lieux des épisodes pas encore finis restent à la maison : ni poids, ni surprise gâchée.
 */
import { execSync } from 'node:child_process';
import { readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { localFiles } from '../src/audio/ambience';
import { PLACES } from '../src/audio/places';
import { TRACKS } from '../src/audio/tracks';
import { CACHES } from '../src/levels/episodes';

const out = 'dist-web', sfx = `${out}/audio/sfx`, music = `${out}/audio/music`;
execSync(`npx tsc --noEmit && npx vite build --outDir ${out} --emptyOutDir`, { stdio: 'inherit', env: { ...process.env, VITE_PAQUETS: '1' } });
const cache = (f: string) => CACHES.some(id => f.startsWith(`${id}.`) || f.startsWith(`${id}_`));
// deux musiques n'ont pas le nom de leur lieu : elles attendent le dernier épisode, comme lui
const tard = CACHES.length ? ['matin', 'generique'] : [], tue = (id: string) => (CACHES as string[]).includes(id) || tard.includes(id), nom = (f: string) => f.replace(/^.*\/|\.\w+$/g, '');
const jouees = new Set(Object.entries(TRACKS).filter(([id, t]) => t && !tue(id)).map(([, t]) => nom(t!.file)));
for (const f of readdirSync(music)) if (!f.endsWith('.mp3') || !jouees.has(nom(f))) rmSync(`${music}/${f}`);
for (const n of jouees) if (!readdirSync(music).includes(`${n}.mp3`)) throw new Error(`musique absente : ${n}`);
for (const f of readdirSync(`${out}/art/rooms`)) if (cache(f)) rmSync(`${out}/art/rooms/${f}`);

const users = new Map<string, string[]>(), perdus = new Set<string>();
for (const p of Object.keys(PLACES) as (keyof typeof PLACES)[]) if ((CACHES as string[]).includes(p)) for (const f of localFiles(p)) perdus.add(f.replace(/^.*\/|\.mp3$/g, ''));
for (const p of Object.keys(PLACES) as (keyof typeof PLACES)[]) if (!(CACHES as string[]).includes(p)) for (const f of localFiles(p)) { const n = f.replace(/^.*\/|\.mp3$/g, ''); users.set(n, [...(users.get(n) ?? []), p]); }
const home = (n: string) => { const u = users.get(n); return u?.length === 1 ? `lieu_${u[0]}` : /^(mother|child|dying|dog|watcher)_/.test(n) ? 'personnages' : 'commun'; };
const packs = new Map<string, Buffer[]>(), size = new Map<string, number>(), index: Record<string, [string, number, number]> = {};
for (const f of readdirSync(sfx).sort()) {
  if (!f.endsWith('.mp3')) continue; if (perdus.has(f.slice(0, -4)) && !users.has(f.slice(0, -4))) { rmSync(`${sfx}/${f}`); continue; } const n = f.slice(0, -4), b = readFileSync(`${sfx}/${f}`), p = home(n), at = size.get(p) ?? 0;
  index[n] = [p, at, b.length]; size.set(p, at + b.length); packs.set(p, [...(packs.get(p) ?? []), b]); rmSync(`${sfx}/${f}`);
}
for (const n of users.keys()) if (!index[n]) throw new Error(`son absent : ${n}`);
for (const [p, b] of packs) writeFileSync(`${sfx}/${p}.mp3`, Buffer.concat(b));
writeFileSync(`${sfx}/index.json`, JSON.stringify(index));
console.log(`${out} prêt :`, [...size].map(([p, n]) => `${p} ${(n / 1e6).toFixed(1)} Mo`).join(', '));
