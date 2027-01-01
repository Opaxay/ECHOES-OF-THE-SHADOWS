/** CRÉDITS : sous la lune d'or, la troupe salue. Ils se baissent ensemble, chacun à sa façon, et se relèvent. */
import { enfant } from './figures';
import type { ScenePeinte } from './scene';
import { allure, piste, ressort } from './temps';
import { clamp, CRAIE, lisse, marge, mix, NUIT, OCRE, OR, type Pt, ROUGE, SUIE, T2 } from './toile';
import { chienDebout, geantSalue, mereDePres } from './troupe';
import { fbm, noise } from '../paint/kit';

const SOL = 145, LUNE = { x: 112, y: 72, r: 46 }, MERE = { x: 42, y: 152, k: .82 }, PETIT = { x: 78, y: 153, k: .8 }, CHIEN = { x: 138, y: 153, k: .62 }, GEANT = { x: 206, y: 152, k: .98 };
const DUREE = 5;
const disque = (r: number, x = LUNE.x, y = LUNE.y, n = 30): Pt[] => Array.from({ length: n }, (_, k) => [x + Math.cos(k / n * T2) * r, y + Math.sin(k / n * T2) * r]);
/** Un salut, 0 debout, 1 plié : il se redresse d'abord un peu (il prend son souffle), descend, pèse, et remonte un peu trop. Chacun a ses instants et sa raideur ; puis ce qui pend à lui arrive après. */
const salut = (cles: readonly (readonly [number, number])[], hz: number, amorti: number) => ressort(piste(DUREE, cles), DUREE, hz, amorti);
/** ce qui pend à `h` : de combien il est en retard sur lui, et balance, avant de se poser */
const traine = (h: (s: number) => number, hz: number, amorti: number, k: number) => { const r = ressort(h, DUREE, hz, amorti); return (s: number) => (r(s) - h(s)) * k; };
const onde = (s: number, n: number, ph = 0) => Math.sin(s / DUREE * T2 * n + ph), clin = (s: number, a: number) => s > a && s < a + .13;

const H = { // lui est lourd : il part tard, et le bronze finit longtemps après
  salut: salut([[.55, 0], [.92, -.055], [1.9, 1], [2.3, 1], [2.6, 1.03], [3.75, -.02], [4.3, 0]], 1.9, .85), main: salut([[.5, 0], [.8, -.04], [1.65, 1], [2.5, 1], [2.7, 1.04], [3.7, 0], [4.3, 0]], 1.7, .62) };
const M = { salut: salut([[.42, 0], [.7, -.07], [1.42, 1], [2.25, 1], [2.45, 1.05], [3.2, -.03], [3.7, 0]], 2.4, .7), tete: salut([[.4, 0], [.66, -.12], [1.3, 1], [2.4, 1], [2.6, 1.06], [3.4, -.05], [3.9, 0]], 2.2, .62) };
const E = salut([[.25, 0], [.45, -.11], [.92, 1], [2.3, 1], [2.48, 1.07], [2.9, -.08], [3.3, 0]], 3.2, .6), C = salut([[.4, 0], [.6, -.1], [1.05, 1], [2.2, 1], [2.4, 1.08], [2.82, -.07], [3.2, 0]], 3, .58), CT = ressort(C, DUREE, 2.6, .5);
const bat = traine(H.salut, 1.3, .16, .34), loques = traine(H.salut, 1.1, .3, 13), jupe = traine(M.salut, 1.5, .3, 9), ample = ressort(M.salut, DUREE, 1.6, .42), franges = traine(M.salut, 1.7, .24, 9), nuque = traine(M.tete, 2, .25, 5), robe = traine(E, 1.9, .26, 9), meche = traine(E, 2.6, .25, 4), feuille = traine(CT, 2.8, .25, 1.5);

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
    { nom: 'homme', duree: DUREE, dessine(t, s) { const h = H.salut(s); geantSalue(t, GEANT.x, GEANT.y, h, { dir: -1, k: GEANT.k, jour: [-.8, -.45], bat: bat(s) + .014 * onde(s, 2, -1.1), souffle: onde(s, 2), main: H.main(s), plie: 1.6 * Math.max(0, h) + 1.5 * clamp(-h * 12), loques: k => loques(s - .09 * k) + .8 * onde(s, 2, -1.4 - k * 1.2) }); } },
    { nom: 'mere', duree: DUREE, dessine(t, s) {
      const h = M.salut(s), b = onde(s, 3, 1), g = M.salut(s - .06), q = M.tete(s); mereDePres(t, MERE.x, MERE.y, { k: MERE.k, buste: mix(.03, .5, h) + .012 * onde(s, 1, .4), tete: mix(0, .34, q) + .02 * onde(s, 2, 2), plie: 9 * h, ampleur: 8 * ample(s), yeux: clin(s, 4.25) ? 1 : clamp((q - .15) / .35), souffle: b,
        mains: [[mix(9, 18, g), mix(-37, -24, g) - .5 * b], [mix(8, 22, g), mix(-38, -31, g) - .5 * b]], a1: mix(1.25, 1.0, g), a2: mix(1.3, .5, g), vent: jupe(s) + 1.3 * onde(s, 2, 1), franges: k => franges(s - .11 * k) + 1.1 * onde(s, 3, -k * 2.6), meche: nuque(s) + .6 * onde(s, 2), jour: [.6, -.7] });
    } },
    { nom: 'petit', duree: DUREE, dessine(t, s) {
      // lui, il y met tout son coeur : il part le premier, plie le plus bas, et se relève d'un coup ; debout, il ne tient pas en place
      const h = E(s), b = onde(s, 4, 2.4), g = E(s - .05), calme = 1 - clamp(Math.abs(h) * 2), z = onde(s, 3, 1.2) * calme; enfant(t, PETIT.x, PETIT.y, { k: PETIT.k, salue: 1.25 * h + .03 * z, penche: 1 - 5 * h + 1.1 * z, plie: .9 * Math.max(0, h) + 1.8 * clamp(-h * 9) - .3 * b * calme, mains: [[mix(7, 12, g) + .5 * z, mix(-19, -13, g) - .4 * b], [mix(-6, -17, g) + .5 * z, mix(-19, -27, g) - .4 * b]], pieds: [[4, 0], [-5, 0]], vent: k => robe(s - .07 * k) + 1.5 * onde(s, 3, .2 - k * 1.4) * (.4 + .6 * calme) - 1.6 * h, meche: meche(s) - 1.5 * h + .5 * onde(s, 3, -.6), tete: [0, 0], clin: clin(s, 3.9) || clin(s, .05), jour: [.6, -.7] });
    } },
    { nom: 'chien', duree: DUREE, dessine(t, s) {
      // ses pattes de devant glissent vers nous, ses reins restent en l'air ; et la queue, elle, n'attend pas
      const h = C(s), n = CT(s), b = onde(s, 5), pas = (a: number, r: number): Pt => { const D = .36, u = lisse(a, a + D, s) - lisse(r, r + D, s), z = (v: number) => v > 0 && v < 1 ? Math.sin(Math.PI * v) ** 1.3 : 0; return [26 + 22 * u, -5 * z((s - a) / D) - 5 * z((s - r) / D)]; };
      const q = (k: number) => 6.4 * Math.sin((s - k * .05) / DUREE * T2 * 12) * (.5 + .5 * clamp(C(s - k * .05))), W: Pt = [mix(24, 29, h), mix(-37, -16, h) - .5 * b], B: Pt = [mix(-14, -15, h) + .12 * q(0), mix(-37, -40, h) - .2 * b], o = feuille(s);
      chienDebout(t, CHIEN.x, CHIEN.y, { dir: -1, k: CHIEN.k, jour: [-.3, -.9], W, B, av: [pas(.62, 2.52), pas(.72, 2.44)], ar: [[-19, 0], [-13, 0]], coude: mix(-1, 1, clamp(h)), tete: [mix(6, 14, n), mix(10, 32, n) - .6 * onde(s, 5, -.7), .1 - .05 * n + .05 * allure(C, s - .05) / 4], oreilles: [clamp(.25 * n + o, -.4, .9), clamp(.25 * n + feuille(s - .05), -.4, .9)], queue: [[B[0] - 6, B[1] - 3], [B[0] - 14 + .2 * q(.5), B[1] - 12 - 2 * h], [B[0] - 18 + 2 * h + .6 * q(1), B[1] - 25 - h], [B[0] - 15 + 6 * h + 1.5 * q(2), B[1] - 36 - .15 * Math.abs(q(2))]] });
    } },
  ],
};
