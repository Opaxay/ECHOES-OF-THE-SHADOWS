/**
 * CUISSON des personnages.  npx tsx tools/chars/build.ts [perso] [motif de clip]
 * Sans argument : tout. Avec un motif : seuls ces clips sont recuits, les autres viennent du cache.
 */
import { fork } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { serialize } from 'node:v8';
import { fileURLToPath } from 'node:url';
import { CACHE } from './cache';
import type { V } from './math';
import { gestesJobs, heroJobs } from './hero_clips';
import { passagesJobs } from './hero_gestes';
import { veilleurJobs } from './veilleur_clips';
import { corbeauJobs } from './corbeau';
import { clocheJobs } from './hero_cloche';
import { porteeJobs } from './hero_portee';
import { trappeJobs } from './hero_trappe';
import { litJobs } from './hero_lit';
import { chuteJobs } from './hero_chute';
import { chevetJobs } from './hero_chevet';
import { gardiensJobs } from './gardiens';
import { attelesJobs } from './atteles';
import { veilleJobs } from './veilleur_veille';
import { releveJobs } from './hero_releve';
import { tendJobs } from './hero_tend';
import { oiseauJobs } from './oiseau';
import { chambreJobs } from './veilleur_chambre';
import { courseJobs } from './veilleur_course';
import { brasJobs } from './allee_bras';
import { teteJobs } from './gardiens_tete';
import { mainJobs } from './veilleur_lit';
import { decouvreJobs } from './veilleur_decouvre';
import { LIT_Z, lanternClips } from './lantern';
import { pack, readClips } from './pack';
import type { Jobs } from './types';

/** la lanterne posée voyage dans l'atlas du héros */
const lantern = (): Jobs => Object.fromEntries(Object.entries({ lantern_lit: 8, lantern_out: 1 }).map(([k, fps]) => [k, () => ({ fps, loop: true, shots: lanternClips()[k as 'lantern_lit'].map(frame => ({ frame, flame: [0, 0, LIT_Z] as V })) })]));
/** `hero2` : ce qui n'arrive qu'à l'épisode 3, et les passages d'une pose à l'autre ; `hero3` : tout ce qu'il fait la petite cloche à la main ; `veilleur2` : l'épisode 3 ; `veilleur3`, à l'épisode 6 ; `veilleur4` et `hero4` : autour de la capture ; `oiseau` : la cloche gravée, en calque ; `veilleur5` : lui, dans la chambre, d'un seul mouvement (src/art/gestes.ts) ; `course` : sa course (src/art/course.ts) ; `lit` : sa main quitte la petite cloche, ou se referme dessus (src/art/lit.ts) ; `tete` : il nous trouve sans elle (src/art/prise.ts) ; `bras` : il barre l'allée (src/art/allee.ts). À part, pour que l'écran titre ne les attende pas (src/art/chars.ts, lateChars). */
const JOBS: Record<string, Jobs> = { hero: { ...heroJobs(), ...lantern() }, veilleur: veilleurJobs(), corbeau: corbeauJobs(), hero2: { ...clocheJobs(), ...litJobs(), ...chuteJobs(), ...chevetJobs(), ...gestesJobs(), ...passagesJobs() }, hero3: { ...porteeJobs(), ...trappeJobs() }, veilleur2: gardiensJobs(), veilleur3: attelesJobs(), veilleur4: veilleJobs(), hero4: { ...releveJobs(), ...tendJobs() }, oiseau: oiseauJobs(), veilleur5: chambreJobs(), course: courseJobs(), lit: mainJobs(), tete: teteJobs(), bras: brasJobs(), decouvre: decouvreJobs() };
const [who = '.', pat = '.', part] = process.argv.slice(2);
const list = Object.entries(JOBS).filter(([k]) => new RegExp(who).test(k)).flatMap(([k, j]) => Object.keys(j).filter(n => new RegExp(pat).test(n)).map(n => [k, n] as const));
const WORKERS = 3;
if (part !== undefined) for (let i = +part; i < list.length; i += WORKERS) { const [k, n] = list[i]!; mkdirSync(`${CACHE}/${k}`, { recursive: true }); writeFileSync(`${CACHE}/${k}/${n}.bin`, serialize(JOBS[k]![n]!())); }
else {
  const t = Date.now(); await Promise.all(Array.from({ length: WORKERS }, (_, i) => new Promise<void>((ok, ko) => fork(fileURLToPath(import.meta.url), [who, pat, String(i)]).on('exit', c => c ? ko(new Error('cuisson ratée')) : ok()))));
  const out = fileURLToPath(new URL('../../public/art/chars', import.meta.url));
  for (const k of Object.keys(JOBS)) {
    if (!list.some(([q]) => q === k)) continue;
    const all = readClips(`${CACHE}/${k}`), miss = Object.keys(JOBS[k]!).filter(n => !all[n]); if (miss.length) { console.log(`${k} : clips jamais cuits, atlas non écrit (${miss.length})`); continue; }
    console.log(k, pack(Object.fromEntries(Object.keys(JOBS[k]!).map(n => [n, all[n]!])), `${out}/${k}`));
  }
  console.log(`${list.length} clips en ${((Date.now() - t) / 1000).toFixed(1)} s`);
}
