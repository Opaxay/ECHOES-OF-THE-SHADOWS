/** CONTINUER : il est rentré avant toi, il t'attend devant la porte allumée. */
import { chienAssis, chienTrotte, queueAssis, TROT } from './figures';
import type { ScenePeinte } from './scene';
import { clamp, marge, CRAIE, lisse, NUIT, OCRE, OR, place, type Pt, ROUGE, SUIE, T2, Toile } from './toile';
import { fbm, noise } from '../paint/kit';

const SOL = 140, PORTE = { x0: 146, x1: 182, haut: 78, seuil: 142 }, CHIEN = { x: 66, y: 150 };
const mi = (PORTE.x0 + PORTE.x1) / 2, r = (PORTE.x1 - PORTE.x0) / 2;
const arche = (g: number): Pt[] => [[PORTE.x0 - g, PORTE.seuil, 1], [PORTE.x0 - g, PORTE.haut + r], [mi - (r + g) * .72, PORTE.haut + r - (r + g) * .7], [mi, PORTE.haut - g], [mi + (r + g) * .72, PORTE.haut + r - (r + g) * .7], [PORTE.x1 + g, PORTE.haut + r], [PORTE.x1 + g, PORTE.seuil, 1]];

export const continuer: ScenePeinte = {
  nom: 'continue',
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
    { nom: 'queue', poses: 64, ips: 24, dessine(t, p) { queueAssis(t, CHIEN.x, CHIEN.y, .45 + .55 * Math.sin(p * T2 * 4) * (.45 + .55 * lisse(.35, .6, p) * lisse(1, .85, p))); } },
    { nom: 'chien', poses: 32, ips: 12, dessine(t, p) { const a = p * T2, ecoute = Math.max(0, Math.sin(a - 2.2)) ** 6; chienAssis(t, CHIEN.x, CHIEN.y, { tete: Math.round(ecoute * 2), oreille: .9 * Math.max(0, Math.sin(a * 2 + 1)) ** 14, souffle: Math.sin(a * 2) }); } },
    { nom: 'leve', poses: 7, ips: 20, geste: true, dessine(t, p) { const q = p * 6 / 7; if (q === 0) chienAssis(t, CHIEN.x, CHIEN.y, { queue: .45 }); else chienTrotte(t, CHIEN.x, CHIEN.y, .25, lisse(0, 1, q)); } },
    { nom: 'trotte', poses: TROT / 4, ips: 20, geste: true, dessine(t, p) { chienTrotte(t, CHIEN.x, CHIEN.y, p * (TROT / 4 - 1) / (TROT / 4)); } },
    { nom: 'fanal', poses: 24, ips: 10, dessine(t, p) { const a = .2 * Math.sin(p * T2), x = 137, y = 92; t.ligne([[x - 8, y - 4], [x, y - 5]], SUIE[0]!, { tenu: true }); const P = (q: readonly Pt[]) => place(q, { x, y: y - 4, a }); t.ligne(P([[0, 0], [0, 4]]), SUIE[1]!, { tenu: true }); t.forme(P([[-3, 4, 1], [3, 4, 1], [4, 12, 1], [-4, 12, 1]]), OR, { t: .8, epais: 1, tenu: true, phase: () => 30 }); } },
  ],
};
