import { savePng } from '../paint/kit'; import { sheet } from './sheet'; import { CACHE } from './cache'; import { deserialize } from 'node:v8'; import { readFileSync } from 'node:fs'; import type { Baked } from './types';
const [who, out, zoom, ...l] = process.argv.slice(2); // nom@image,image
savePng(sheet([l.flatMap(q => { const [n, i] = q.split('@'); const c = deserialize(readFileSync(`${CACHE}/${who}/${n}.bin`)) as Baked; return i!.split(',').map(k => c.shots[+k]!.frame); })]), out!, +zoom!);
