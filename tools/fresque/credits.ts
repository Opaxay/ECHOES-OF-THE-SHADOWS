/** CRÉDITS : sous la lune d'or, la troupe salue. Ils se baissent ensemble, chacun à sa façon, et se relèvent. */
import { enfant } from './figures';
import type { ScenePeinte } from './scene';
import { clamp, CRAIE, lisse, marge, mix, NUIT, OCRE, OR, type Pt, ROUGE, SUIE, T2 } from './toile';
import { chienDebout, geantSalue, mereDePres } from './troupe';
import { fbm, noise } from '../paint/kit';

const SOL = 145, LUNE = { x: 112, y: 72, r: 46 }, MERE = { x: 42, y: 152, k: .82 }, PETIT = { x: 78, y: 153, k: .8 }, CHIEN = { x: 138, y: 153, k: .62 }, GEANT = { x: 206, y: 152, k: .98 };
const DUREE = 6, IPS = 24, N = DUREE * IPS;
const disque = (r: number, x = LUNE.x, y = LUNE.y, n = 30): Pt[] => Array.from({ length: n }, (_, k) => [x + Math.cos(k / n * T2) * r, y + Math.sin(k / n * T2) * r]);
/** Un salut : de `a` à `b` il se baisse, de `c` à `d` il se relève, secondes ; il va un peu trop loin, et revient. */
const salut = (s: number, a: number, b: number, c: number, d: number, trop: number) => { const r = (v: number, k: number) => v > 0 ? Math.exp(-v * 4.4) * Math.sin(v * 7) * k : 0; return lisse(a, b, s) - lisse(c, d, s) + r(s - b + .12, trop) - r(s - d + .12, trop * .8); };
/** debout, ils respirent ; peu d'images, toujours les mêmes */
const souffle = (s: number, n: number, ph: number) => Math.round(Math.sin(s / DUREE * T2 * n + ph) * 3) / 3;

export const credits: ScenePeinte = {
  nom: 'credits',
  fond(t) {
    const bord = (x: number, y: number) => (1.45 - Math.hypot((x - 120) / 114, (y - 90) / 88) + (fbm(x * .03, y * .05, 45) - .5) * .7) * marge(x, y), d = (x: number, y: number) => Math.hypot(x - LUNE.x, y - LUNE.y);
    t.lavis([SUIE[0]!, NUIT[0]!, NUIT[1]!, NUIT[2]!, SUIE[3]!, OCRE[0]!], (x, y) => y < SOL ? clamp(bord(x, y)) : 0, (x, y) => .2 + .5 * Math.exp(-Math.max(0, d(x, y) - 40) / 26) * lisse(150, 60, y), { sens: (x, y) => Math.atan2(y - LUNE.y, x - LUNE.x) + Math.PI / 2, poil: .34 });
    for (const [x, y, k, g] of [[26, 40, 2, 20], [52, 24, 1, 90], [180, 66, 1, 150], [222, 74, 1, 210], [22, 92, 1, 40], [58, 62, 1, 120], [216, 40, 1, 180], [172, 92, 1, 240]] as const) t.etoile(x, y, k, g);
    t.lavis([ROUGE[0]!, OCRE[0]!, OCRE[1]!, OCRE[2]!, OCRE[3]!], (x, y) => y >= SOL + (noise(x * .1, 3, 2) - .5) * 3 ? clamp(bord(x, 106) * 1.4) : 0, (x, y) => .2 + .1 * lisse(SOL, 158, y) + .5 * Math.exp(-(((x - LUNE.x) / 46) ** 2)), { sens: .03 });
    // la lune, dorée à la feuille, ses mers gravées à la pointe
    t.forme(disque(LUNE.r), [OCRE[2]!, OR[0]!, OCRE[3]!, OR[1]!, OR[2]!], { t: .56, relief: .3, epais: 10, jour: [-.3, -.9], poil: .5, sens: 1.1, tenu: true, cerne: OCRE[0], phase: (x, y) => (x * 3 + y * 2) & 255 });
    for (const [x, y, r] of [[96, 46, 7], [130, 50, 9], [114, 62, 4], [86, 70, 9], [138, 78, 7], [110, 86, 10]] as const) t.grave(disque(r, x, y, 14), { ferme: true, fond: OCRE[1], clair: OR[2], tenu: true }); t.ligne(disque(LUNE.r + 3), CRAIE[1]!, { ferme: true, use: .42 });
  },
  parties: [
    { nom: 'homme', poses: N, ips: IPS, dessine(t, p) { const s = p * DUREE, h = salut(s, 1.0, 2.0, 2.95, 4.25, .05), v = (salut(s + .05, 1.0, 2.0, 2.95, 4.25, 0) - salut(s - .05, 1.0, 2.0, 2.95, 4.25, 0)) / .1, r = (u: number) => u > 0 ? Math.exp(-u * 1.9) * Math.sin(u * 8.5) : 0, tinte = .13 * (r(s - 1.75) - r(s - 3.95)) * (1 - lisse(5.5, 6, s)); geantSalue(t, GEANT.x, GEANT.y, h, { dir: -1, k: GEANT.k, jour: [-.8, -.45], bat: tinte - .05 * v, souffle: h > .02 ? 0 : souffle(s, 2, 0), main: salut(s, .85, 1.75, 3.1, 4.3, .04) }); } },
    { nom: 'mere', poses: N, ips: IPS, dessine(t, p) { const s = p * DUREE, h = salut(s, .9, 1.7, 2.9, 3.85, .05), b = h > .02 ? 0 : souffle(s, 3, 1), tete = salut(s, .8, 1.6, 3.05, 4.05, .05); mereDePres(t, MERE.x, MERE.y, { k: MERE.k, buste: mix(.03, .5, h) + b * .012, tete: mix(0, .34, tete), plie: 9 * h, ampleur: 8 * h, bas: tete > .3, mains: [[mix(9, 18, h), mix(-37, -24, h)], [mix(8, 22, h), mix(-38, -31, h)]], a1: mix(1.25, 1.0, h), a2: mix(1.3, .5, h), vent: 1.6 * (lisse(.9, 1.3, s) - lisse(1.5, 2.2, s)) - 1.6 * (lisse(2.9, 3.3, s) - lisse(3.7, 4.4, s)), jour: [.6, -.7] }); } },
    { nom: 'petit', poses: N, ips: IPS, dessine(t, p) {
      // lui, il y met tout son coeur : il part le premier, plie le plus bas, et se relève d'un coup
      const s = p * DUREE, h = salut(s, .78, 1.35, 3.1, 3.7, .09), b = h > .02 ? 0 : souffle(s, 3, 2.4); enfant(t, PETIT.x, PETIT.y, { k: PETIT.k, salue: 1.25 * h, penche: 1 - 5 * h, mains: [[mix(7, 12, h), mix(-19, -13, h)], [mix(-6, -17, h), mix(-19, -27, h)]], pieds: [[4, 0], [-5, 0]], vent: -2 * h + 1.5 * (lisse(3.1, 3.4, s) - lisse(3.5, 4.2, s)), meche: -2.5 * h + 2.5 * (lisse(3.2, 3.45, s) - lisse(3.6, 4.3, s)), tete: [0, b * .5], jour: [.6, -.7] });
    } },
    { nom: 'chien', poses: N, ips: IPS, dessine(t, p) {
      // ses pattes de devant glissent vers nous, ses reins restent en l'air ; et la queue, elle, n'attend pas
      const s = p * DUREE, h = salut(s, .95, 1.5, 3.0, 3.6, .07), pas = (a: number, r: number): Pt => { const u = lisse(a, a + .34, s) - lisse(r, r + .34, s), z = Math.max(0, Math.sin(Math.PI * clamp((s - a) / .34))) + Math.max(0, Math.sin(Math.PI * clamp((s - r) / .34))); return [26 + 22 * u, -4 * z]; };
      const q = Math.round(6 * Math.sin(s * T2 * 2.5) * (.4 + .6 * h)), W: Pt = [mix(24, 29, h), mix(-37, -16, h)], B: Pt = [mix(-14, -15, h), mix(-37, -40, h)]; chienDebout(t, CHIEN.x, CHIEN.y, { dir: -1, k: CHIEN.k, jour: [-.3, -.9], W, B, av: [pas(1.0, 3.12), pas(1.12, 3.02)], ar: [[-19, 0], [-13, 0]], coude: mix(-1, 1, clamp(h)), tete: [mix(6, 14, h), mix(10, 32, h), .1 - .05 * h], oreille: .25 * clamp(h), queue: [[B[0] - 6, B[1] - 3], [B[0] - 14, B[1] - 12 - 2 * h], [B[0] - 18 + 2 * h + q * .5, B[1] - 25 - h], [B[0] - 15 + 6 * h + q * 1.5, B[1] - 36]] });
    } },
  ],
};
