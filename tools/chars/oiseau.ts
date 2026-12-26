/**
 * L'OISEAU GRAVÉ. Une seule cloche le porte : un dessin d'enfant, fait au clou, devant et derrière, pour qu'on le retrouve de partout.
 * Livré en calque sur les clips du veilleur et des gardiens : rien d'eux ne change que ces quelques pixels de bronze.
 */
import { ramp } from '../paint/kit';
import { M, PROFILE, bell, type Peau } from './veilleur';
import { CALQUE, veilleurJobs } from './veilleur_clips';
import { gardiensJobs } from './gardiens';
import type { Jobs } from './types';
import type { CMat, Mesh } from './mesh';
import type { Bone } from './math';

/** Le dessin, un point par pixel : une aile levée, la queue ouverte, le bec devant. */
const DESSIN = [
  '...##..........',
  '...####........',
  '....#####......',
  '#....#####.###.',
  '###..##########',
  '.############..',
  '###..#####.....',
  '#..............'];
const RAYON = 9.6, deg = Math.PI / 180, tour = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
/** Triché vers nous, comme sur un vitrail : de profil on voit encore l'oiseau entier. `a` : l'angle vrai entre ce côté de la cloche et le regard. */
const montre = (a: number) => { const d = Math.abs(tour(a)) / deg; return Math.sign(tour(a)) * deg * (d < 70 ? d * .42 : d < 110 ? 29.4 + (d - 70) * 3 : 149.4 + (d - 110) * .437); };
export function belleOiseau(m: Mesh, b: Bone) {
  const face = Math.atan2(b.y[0], b.y[1]), pli = Math.max(0, -b.y[2]), V0 = 14.4 + 5.5 * pli, cotes = [0, Math.PI].map(k => montre(face + k) - face);
  const dans = (u: number, v: number, g: number) => cotes.some(c => { const x = tour(u - c) * RAYON + DESSIN[0]!.length / 2, y = (V0 - v) * (1 - .3 * pli); for (const [i, j] of g ? [[0, 0], [g, 0], [-g, 0], [0, g], [0, -g]] as const : [[0, 0]] as const) if (DESSIN[Math.floor(y + j)]?.[Math.floor(x + i)] === '#') return true; return false; });
  const clair: CMat = { ramp: ramp('2a2a28 6a6448 b8a878 e8dcae fbf4d4 fffbe8'), base: .74, form: .5, bias: .6, pri: 1.6, cut: (u, v) => !dans(u, v, 0) };
  // autour, il a frotté : ni taches de bronze ni fissures, le vert uni, un peu plus sombre au ras du trait
  const K: Peau = { ...M, cloche: { ...M.cloche, tex: (u, v, w) => (dans(u, v, 1.6) ? -.16 : M.cloche.tex!(u, v, w)), alt: { mat: M.cloche.alt!.mat, when: (u, v, w) => (v < 1.7 || !dans(u, v, 2.4)) && M.cloche.alt!.when(u, v, w) } } };
  bell(m, b, K); m.lathe(b, PROFILE.filter(q => q[1] > 2), clair, { seg: 30 });
}

/** Tout ce que sait faire un gardien, sauf ses jambes, le vieux sonneur et le forgeron : `oiseau_<clip>`, posé sur `<clip>`. */
export function oiseauJobs(): Jobs {
  const out: Jobs = {}; for (const [n, f] of Object.entries({ ...veilleurJobs(), ...gardiensJobs() })) if (!/^(leg_|shade|sonneur_|forge)/.test(n)) out[`oiseau_${n}`] = () => { CALQUE.tete = belleOiseau; try { return { ...f(), over: n }; } finally { CALQUE.tete = null; } };
  return out;
}
