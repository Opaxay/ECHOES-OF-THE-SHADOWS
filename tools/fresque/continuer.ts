/** CONTINUER : il est rentré avant toi, il t'attend devant la porte allumée, sa balle devant lui. Au départ, un coup de patte, et il court après. */
import { chienAssis, queueAssis } from './figures';
import type { ScenePeinte } from './scene';
import { allure, piste, ressort } from './temps';
import { clamp, marge, CRAIE, lisse, mix, NUIT, OCRE, OR, place, type Pt, ROUGE, SUIE, T2, Toile } from './toile';
import { balle, chienDebout, GALOP, galop } from './troupe';
import { fbm, noise } from '../paint/kit';

const SOL = 140, PORTE = { x0: 146, x1: 182, haut: 78, seuil: 142 }, CHIEN = { x: 66, y: 150 };
const mi = (PORTE.x0 + PORTE.x1) / 2, r = (PORTE.x1 - PORTE.x0) / 2;
const arche = (g: number): Pt[] => [[PORTE.x0 - g, PORTE.seuil, 1], [PORTE.x0 - g, PORTE.haut + r], [mi - (r + g) * .72, PORTE.haut + r - (r + g) * .7], [mi, PORTE.haut - g], [mi + (r + g) * .72, PORTE.haut + r - (r + g) * .7], [PORTE.x1 + g, PORTE.haut + r], [PORTE.x1 + g, PORTE.seuil, 1]];

/** La boucle, s : il regarde la porte ; puis sa balle, qu'il renifle ; puis la porte. Avant de baisser le nez il le lève un peu ; en bas il va trop loin, et revient. */
const DUREE = 4.5, NEZ = .46, BALLE = { x: 122, y: 154, r: 7.4, a: -.45 }, BATTEMENTS = 9;
const but = piste(DUREE, [[0, 0], [.7, .015], [1.3, -.015], [1.72, 0], [1.94, -.08], [2.34, NEZ], [2.6, NEZ], [2.84, NEZ + .12], [3.12, NEZ], [3.4, NEZ], [3.56, NEZ + .05], [3.95, 0], [4.3, 0]]), nez = ressort(but, DUREE, 4.2, .62);
/** ses épaules suivent sa tête ; ses oreilles, elles, restent en arrière, puis rattrapent ; de temps en temps l'une d'elles chasse une mouche */
const epaules = ressort(but, DUREE, 2, .8), molles = [ressort(nez, DUREE, 3.4, .32), ressort(nez, DUREE, 2.7, .3)] as const, mouche = piste(DUREE, [[.96, 0], [1.0, .75], [1.06, .1], [1.12, .6], [1.24, 0]]);
const oreilles = (s: number): [number, number] => { const o = (k: 0 | 1) => clamp((nez(s) - molles[k](s)) * 2.1, -.45, .9); return [o(0) + mouche(s), o(1) + mouche(s - .05) * .3]; };
const souffle = (s: number) => Math.sin(s / DUREE * T2 * 4);
/** sa queue bat plus fort quand il regarde la balle, et quand il croit entendre quelqu'un ; la base mène, le bout arrive après */
const joie = ressort(piste(DUREE, [[0, .5], [.7, .55], [1.1, .95], [1.6, .6], [2.2, .6], [2.6, 1], [3.3, 1], [4, .55]]), DUREE, 1.5, 1), onde = (s: number, k: number) => joie(s - k) * Math.sin((s - k) / DUREE * T2 * BATTEMENTS);
const queue = (s: number): [number, number, number] => [.45 + .42 * onde(s, 0), .45 + .5 * onde(s, .045), .45 + .58 * onde(s, .1)];
/** où le geste du départ peut le prendre : sa queue au milieu d'un battement, et sa tête tranquille, en haut (il commence au début) ou en bas (elle est déjà baissée) */
const RACCORDS = Array.from({ length: BATTEMENTS }, (_, k) => [[(k + .1) * DUREE / BATTEMENTS, 0], [(k + .34) * DUREE / BATTEMENTS, .12]] as const).flat().filter(([s, g]) => Math.abs(allure(nez, s)) < .5 && Math.abs(nez(s) - (g ? NEZ : 0)) < .06).map(([s, g]): [number, number] => [Math.round(s * 60) / 60, g]);
/** Le départ, s : il baisse le nez et frappe, la regarde filer, ramassé, et se lance. Ses pieds d'arrière restent posés jusqu'à ce qu'il ait fait `ELAN.px`. */
const COUP = .2, ELAN = { a: .33, b: .59, px: 38, v: 204 }, FIN = 76 / 60;
const chemin = (s: number) => s < ELAN.a ? 0 : s < ELAN.b ? ELAN.px * ((s - ELAN.a) / (ELAN.b - ELAN.a)) ** 1.4 : ELAN.px + (s - ELAN.b) * ELAN.v;
/** la marche du seuil, sous chaque patte */
const marche = (x: number) => -6 * lisse(124, 136, CHIEN.x + x);
const melange = (a: Pt, b: Pt, k: number): Pt => [mix(a[0], b[0], k), mix(a[1], b[1], k)];
/** la patte qui frappe : elle se lève, recule, part, et se repose */
const patte = (s: number): Pt => { const q = lisse(0, .11, s), c = lisse(.11, COUP, s), r = lisse(COUP + .04, ELAN.a, s); return [31 - 4 * q + 22 * c - 19 * r, -12 * q + 7 * c + 5 * r]; };
/** ce qu'il fait à l'instant `s` du départ, dans le repère de là où il était assis */
function part(t: Toile, s: number) {
  const nez = lisse(0, .12, s) * (1 - lisse(COUP, ELAN.a, s)), bat = (k: number) => .45 + .42 * Math.sin((s + .05 - k) / .5 * T2) * (1 - lisse(.1, .5, s)) * .8; if (s < COUP) { queueAssis(t, CHIEN.x, CHIEN.y, [bat(0), bat(.045), bat(.1)]); return chienAssis(t, CHIEN.x, CHIEN.y, { incline: NEZ * nez, patte: patte(s), penche: 2.4 * nez }); }
  const X = chemin(s), G = galop(.93 + (X - ELAN.px) / GALOP), k = lisse(ELAN.a, ELAN.b, s), tasse = lisse(COUP, ELAN.a, s) * (1 - k), garde = 1 - lisse(COUP, ELAN.a, s), L = 2.4 * nez, pose = (sol: Pt, vol: Pt, de: number): Pt => { const u = lisse(de, ELAN.b, s); return [mix(sol[0], X + vol[0], u), mix(sol[1], vol[1], u) - 5 * Math.sin(Math.PI * u)]; };
  const sol = (p: Pt): Pt => [p[0], p[1] + marche(p[0])], corps = (p: Pt): Pt => sol([p[0] + X, p[1]]), W = corps(melange([25 + .56 * L - 2 * tasse, -34 + 5 * tasse], G.W, k)), B = corps(melange([4 + .22 * L - 3 * tasse, -17 - 2 * tasse], G.B, k)), tete = melange([L, 0], [G.tete[0], G.tete[1]], k);
  chienDebout(t, CHIEN.x, CHIEN.y, { W, B, assis: 1 - k, garde, av: [sol(pose(patte(s), G.av[0], ELAN.a)), sol(pose([35, 0], G.av[1], ELAN.a + .03))], ar: s < ELAN.b ? [[16, 2 * k - 2], [20, 2 * k - 2]] : [sol([X + G.ar[0][0], G.ar[0][1]]), sol([X + G.ar[1][0], G.ar[1][1]])], coude: -Math.max(.12, k),
    tete: [X + tete[0], tete[1] + marche(W[0]) + 3 * tasse, mix(NEZ * nez + .1 * tasse, G.tete[2], k)], oreilles: [mix(.35 * tasse, G.oreilles![0], k), mix(.35 * tasse, G.oreilles![1], k)], queue: ([[-4, -7], [-16 + bat(0) * .6, -6 - bat(0) * 5], [-27 + bat(.045) * 1.6, -9 - bat(.045) * 15], [-35 + bat(.1) * 3, -18 - bat(.1) * 20]] as Pt[]).map((p, i) => corps(melange(p, G.queue[i]!, k))) });
}
/** La balle : frappée, elle saute la marche, rebondit sur le seuil, et entre. */
function file(s: number): Pt { const S = PORTE.seuil + 4, v = 152, d = s - COUP, x = BALLE.x + Math.max(0, d) * v, saut = (a: number, b: number, y0: number, y1: number, h: number) => { const u = clamp((d - a) / (b - a)); return mix(y0, y1, u) - 4 * h * u * (1 - u); }; return d <= 0 ? [BALLE.x, BALLE.y] : [x, d < .2 ? saut(0, .2, BALLE.y, S, 13) : saut(.2, .4, S, S, 8)]; }

const ombre = (t: Toile, x: number) => t.forme([[x + 1, BALLE.y - 1.5], [x - 8, BALLE.y - 1.5], [x - 17, BALLE.y], [x - 7, BALLE.y + 1], [x + 3, BALLE.y + .5]], SUIE, { t: .3, cerne: 0 });
export const continuer: ScenePeinte = {
  nom: 'continue',
  raccords: { tour: DUREE, a: RACCORDS },
  chocs: [[COUP, .34], [COUP + .2, .26], [COUP + .4, .16], [COUP + .58, .08]],
  fond(t) {
    const bord = (x: number, y: number) => (1.42 - Math.hypot((x - 112) / 108, (y - 92) / 84) + (fbm(x * .03, y * .05, 5) - .5) * .7) * marge(x, y);
    // la nuit, brossée en arc autour de la porte
    t.lavis([SUIE[0]!, NUIT[0]!, NUIT[1]!, NUIT[2]!], (x, y) => y < SOL + 2 ? clamp(bord(x, y)) : 0, (x, y) => .25 + .42 * lisse(150, 20, Math.hypot(x - mi, y - 110)) * lisse(0, 120, y) + .1 * (y / 150), { sens: (x, y) => Math.atan2(y - 110, x - mi) + Math.PI / 2 });
    for (const [x, y, k, g] of [[34, 40, 2, 10], [58, 22, 1, 80], [84, 36, 2, 160], [104, 14, 1, 40], [120, 40, 1, 200], [46, 66, 1, 120], [22, 72, 1, 230], [74, 54, 1, 60], [134, 22, 1, 100]] as const) t.etoile(x, y, k, g);
    // la maison : un pan d'ocre et de rouge, une corniche de tuiles
    t.forme([[128, SOL + 2, 1], [127, 66, 1], [211, 64, 1], [213, SOL + 2, 1]], [ROUGE[0]!, ROUGE[1]!, OCRE[0]!, OCRE[1]!], { t: .46, relief: .12, epais: 6, sens: 1.5, poil: .55, jour: [-.3, .9], couvre: (x, y) => clamp(1.3 - Math.max(0, x - 192) / 18 + (noise(x * .1, y * .1, 9) - .5) * .5), cerne: 0 });
    for (let k = 0; k < 9; k++) { const x = 122 + k * 10.4; t.forme([[x, 57, 1], [x + 10.4, 56.6, 1], [x + 10.4, 64], [x + 5, 69], [x, 64]], ROUGE, { t: .5 + (k % 3) * .08, epais: 2, jour: [-.2, -.9] }); }
    t.trait([[120, 57], [166, 55.5], [214, 56.5]], 3.4, 3, OCRE, { t: .62, epais: 2 });
    // le sol : terre d'ocre, et la lumière qui sort jusqu'à lui
    t.lavis(OCRE.slice(0, 3), (x, y) => y >= SOL + (noise(x * .1, 3, 2) - .5) * 3 ? clamp(bord(x, 110) * 1.35) : 0, (x, y) => .12 + .15 * lisse(SOL, 157, y) + (y < SOL + 2 ? .2 : 0), { sens: .03 });
    const faisceau = (x: number, y: number) => { const q = (PORTE.x0 + 4 - x) / 112; return x < PORTE.x1 + 6 ? clamp(1.1 - q) * lisse(0, 3, y - (SOL + 1 + q * 2)) * lisse(0, 2.5, 157 - y) : 0; };
    t.lavis([OCRE[1]!, OCRE[2]!, OCRE[3]!, CRAIE[2]!], (x, y) => faisceau(x, y) * 1.1, (x, y) => .2 + .75 * faisceau(x, y), { sens: .02, graine: 21 });
    for (const q of [0, 1, 2, 3]) t.grave([[PORTE.x0 - 6, 145 + q * 3.4], [108 - q * 8, 147 + q * 3]], { clair: OCRE[3] });
    // son ombre, longue, derrière lui
    t.forme([[62, 152], [40, 151], [18, 153], [12, 155.5], [30, 156.5], [66, 155]], SUIE, { t: .2, cerne: 0, couvre: (x, y) => clamp(.4 + (x - 8) / 40 + .2 * noise(x * .2, y, 4)) });
    // le chambranle en craie, pierre à pierre, et l'or dedans
    t.forme(arche(7), CRAIE, { t: .42, relief: .3, epais: 3, tenu: true }); for (let k = 0; k < 11; k++) { const a = Math.PI * (1 + k / 10), c = Math.cos(a), s = Math.sin(a); t.grave([[mi + c * (r + 1), PORTE.haut + r + s * (r + 1)], [mi + c * (r + 6.5), PORTE.haut + r + s * (r + 6.5)]], { tenu: true }); } for (let y = PORTE.haut + r + 8; y < PORTE.seuil - 3; y += 9) for (const x of [PORTE.x0 - 6.5, PORTE.x1 + 1]) t.grave([[x, y], [x + 5.5, y]], { tenu: true, clair: CRAIE[3] });
    t.forme(arche(0), [OCRE[1]!, OR[0]!, OCRE[3]!, OR[1]!, OR[2]!], { t: .5, relief: .1, epais: 5, sens: Math.PI / 2, poil: .5, tenu: true, cerne: OCRE[0], plus: (x, y) => .55 * lisse(34, 4, Math.hypot(x - mi, (y - 128) * .62)), phase: (x, y) => Math.floor(noise(x * .30, y * .10, 51) * 340 + y * 1.5) & 255 });
    for (let k = -4; k <= 4; k++) for (let q = 0; q < 3; q++) t.ligne([[mi + k * 1.6 * (1 + q * .9), 134 - q * 15], [mi + k * 1.6 * (1.55 + q * .9), 126 - q * 15]], OR[2]!, { tenu: true, g: 40 + q * 50, sur: true });
    // le battant rouge, ouvert vers nous, ses planches et ses pentures
    t.forme([[PORTE.x1 + 1, PORTE.haut + 9, 1], [PORTE.x1 + 9, PORTE.haut + 3], [PORTE.x1 + 18, PORTE.haut + 12], [PORTE.x1 + 19, PORTE.seuil + 9, 1], [PORTE.x1 + 1, PORTE.seuil, 1]], ROUGE, { t: .5, relief: .3, jour: [-.9, -.2], sens: 1.5, tenu: true }); for (const k of [6, 12]) t.grave([[PORTE.x1 + 1 + k, PORTE.haut + 8 - k * .3], [PORTE.x1 + 1 + k, PORTE.seuil + k * .5]], { clair: ROUGE[3], tenu: true }); for (const y of [98, 128]) t.trait([[PORTE.x1 + 1, y], [PORTE.x1 + 16, y + 3]], 2.4, 2, SUIE, { t: .35, cerne: 0, tenu: true });
    t.forme([[PORTE.x0 - 11, PORTE.seuil, 1], [PORTE.x1 + 6, PORTE.seuil, 1], [PORTE.x1 + 9, PORTE.seuil + 5, 1], [PORTE.x0 - 14, PORTE.seuil + 5, 1]], CRAIE, { t: .6, epais: 2, tenu: true });
  },
  parties: [
    { nom: 'queue', duree: DUREE, cede: true, dessine(t, s) { queueAssis(t, CHIEN.x, CHIEN.y, queue(s)); } },
    { nom: 'chien', duree: DUREE, cede: true, dessine(t, s) { chienAssis(t, CHIEN.x, CHIEN.y, { oreilles: oreilles(s), souffle: souffle(s), tete: .5 * Math.sin(s / DUREE * T2 * 4 - .8), incline: nez(s), penche: 5.2 * epaules(s) + .25 * onde(s, .03) }); } },
    { nom: 'balle', duree: 0, cede: true, dessine(t) { ombre(t, BALLE.x); balle(t, BALLE.x, BALLE.y, BALLE.a, BALLE.r); } },
    { nom: 'part', duree: FIN, geste: true, dessine(t, s) { t.cadre = x => x < PORTE.x1 - 1; part(t, s); t.cadre = null; } },
    { nom: 'file', duree: .7, geste: true, dessine(t, s) { const [x, y] = file(s); if (x === BALLE.x) ombre(t, x); t.cadre = X => X < PORTE.x1 - 1; balle(t, x, y, BALLE.a + (x - BALLE.x) / BALLE.r, BALLE.r); t.cadre = null; } },
    // le fanal pend à son clou ; un souffle le pousse, il revient
    { nom: 'fanal', duree: DUREE, dessine(t, s) { const a = .2 * Math.sin(s / DUREE * T2 * 2) + .05 * Math.sin(s / DUREE * T2 * 3 + 1), x = 137, y = 92; t.ligne([[x - 8, y - 4], [x, y - 5]], SUIE[0]!, { tenu: true }); const P = (q: readonly Pt[]) => place(q, { x, y: y - 4, a }); t.ligne(P([[0, 0], [0, 4]]), SUIE[1]!, { tenu: true }); t.forme(P([[-3, 4, 1], [3, 4, 1], [4, 12, 1], [-4, 12, 1]]), OR, { t: .8, epais: 1, tenu: true, suit: true, ancre: P([[0, 8]])[0]!.slice(0, 2) as [number, number], rot: a, phase: () => 30 }); } },
  ],
};
