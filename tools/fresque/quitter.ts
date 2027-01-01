/** QUITTER : la ville dort. L'homme à la cloche s'est agenouillé près de la dernière lampe ; au départ, le bronze descend dessus. */
import { cloche, lanterne, main5, plie } from './figures';
import type { ScenePeinte } from './scene';
import { clamp, marge, CRAIE, lisse, mix, NUIT, OCRE, OR, type Pt, ROUGE, SUIE, T2, type Toile } from './toile';
import { fbm, noise, rng } from '../paint/kit';

const SOL = 143, LAMPE = { x: 160, y: 150 }, PEAU = [SUIE[1]!, SUIE[2]!, SUIE[3]!, CRAIE[0]!, CRAIE[1]!];
/** la boucle, s ; le départ, s : à la demi-seconde la flamme meurt, le bronze doit être dessus */
const DUREE = 3, CHUTE = 27 / 60;
/** `chute` 0..1 : de la veille à la nuit ; `a` : il respire, lentement ; les épaules d'abord, le bronze après, puis les mains et les loques */
function geant(t: Toile, a: number, chute: number) {
  const q = chute * chute, calme = 1 - lisse(0, .3, chute), leve = lisse(0, .32, chute) * (1 - lisse(.32, .6, chute)) * 9, souffle = (r: number) => (1.9 * Math.sin(a - r) + .3 * Math.sin(a * 2 - r * 2)) * calme, b = souffle(0), bc = souffle(.55), bm = souffle(.9), flotte = (k: number) => (.5 + k) * Math.sin(a * 2 - k * 2.2) * calme, jour = [.85, .5] as const;
  const E: Pt = [mix(108, 126, q) - leve * .6 - .25 * b, mix(70, 92, q) + b - leve], C: Pt = [mix(137, LAMPE.x + 1, q) - leve * .5 + .3 * bc, mix(83, 151, q) + bc - leve], ang = mix(.42, .06, q) - leve * .035 + (.034 * Math.sin(a - 1) + .012 * Math.sin(a * 2 - .7)) * calme, f = { ancre: [100, 150] as const, rot: 0, suit: true, tenu: true, jour, epais: 6 }, epaule = { ancre: [E[0], E[1]] as const };
  const bras = (loin: boolean) => { const e: Pt = [E[0] + (loin ? 9 : 2), E[1] + 7], m: Pt = loin ? [mix(178, 181, q) + .5 * flotte(.3), mix(124, 139, q) + bm * .6] : [mix(139, 136, q), mix(127, 141, q) + bm * .7], c = plie(e, m, 36, 34, loin ? -1 : 1); t.trait([e, c, m], 11, 6.5, PEAU, { ...f, t: loin ? .34 : .62, epais: 4 }); t.grave([[e[0] + 2, e[1] + 6], c], { clair: PEAU[4], tenu: true }); main5(t, m[0], m[1], (loin ? 2.2 - .5 * q : .55 + .5 * q) + .05 * Math.sin(a - 1.6) * calme, 1.15, { ...f, t: loin ? .55 : .75 }); };
  bras(true); t.forme([[E[0] + 2, E[1] - 8], [C[0] - 8, C[1] - 16], [C[0] + 2, C[1] - 2], [C[0] - 6, C[1] + 6], [E[0] + 14, E[1] + 16], [E[0] + 2, E[1] + 12]], PEAU, { ...f, ...epaule, t: .3, epais: 5 });
  // la cape, lourde, qui tombe du dos jusqu'à terre en loques : en haut elle suit l'épaule, en bas elle reste à terre
  const L = (k: number) => flotte(k) * .8, drape = (x: number, y: number): [number, number] => { const k = 1 - lisse(70, 146, y); return [x - 100 - (E[0] - 108) * k, y - 150 - (E[1] - 70) * k]; };
  t.forme([[E[0] + 12, E[1] - 2], [E[0] + 2, E[1] - 10], [E[0] - 16, E[1] - 6], [70 - .5 * b, 92 + q * 10 + .6 * souffle(.3)], [52 - .3 * bc + L(.6) * .5, 122], [38 + L(1), 146, 1], [48 + L(.9) * .7, 148], [56 + L(.8), 152, 1], [66 + L(.7) * .7, 147], [76 + L(.6), 153, 1], [90 + L(.4) * .6, 148], [104 + L(.3), 153, 1], [118, 149], [131, 152, 1], [126, 132], [121, 112], [E[0] + 15, E[1] + 16]], [SUIE[0]!, SUIE[1]!, SUIE[2]!, ROUGE[0]!, ROUGE[1]!], { ...f, local: drape, t: .44, relief: .5, epais: 9, sens: 1.9, poil: .5 });
  for (const p of [[[E[0] - 12, E[1]], [80 - .4 * b, 106], [64 + L(.7) * .8, 142]], [[E[0] - 3, E[1] + 4], [95 - .3 * b, 112], [86 + L(.5) * .8, 146]], [[E[0] + 6, E[1] + 12], [110, 118], [108 + L(.3) * .6, 146]]] as Pt[][]) t.grave(p, { clair: ROUGE[2], tenu: true });
  t.ligne([[42 + L(1), 145], [56 + L(.8), 149], [76 + L(.6), 150], [104 + L(.3), 150], [126, 148]], OCRE[1]!, { tenu: true, use: .4, sur: true });
  // le genou, le pied
  t.forme([[104, 128], [122, 124], [131, 134], [130, 150, 1], [143, 151], [143, 155, 1], [112, 155, 1], [108, 142]], PEAU, { ...f, t: .5, epais: 5 }); bras(false);
  // un pan de cape retombe sur l'épaule
  t.forme([[E[0] - 12, E[1] - 5], [E[0] + 2, E[1] - 10], [E[0] + 13, E[1] - 2], [E[0] + 16, E[1] + 10], [E[0] + 10 + L(.2), E[1] + 19, 1], [E[0] + 4 + L(.3), E[1] + 15], [E[0] - 2 + L(.5), E[1] + 21, 1], [E[0] - 8 + L(.4) * .5, E[1] + 12]], [SUIE[0]!, SUIE[1]!, SUIE[2]!, ROUGE[0]!, ROUGE[1]!], { ...f, ...epaule, t: .56, relief: .5, epais: 5, sens: 1.9 }); cloche(t, C[0], C[1], ang, 1.32, jour);
}
/** une fumée monte en se tordant ; ses déchirures montent avec elle */
const fume = (t: Toile, x: number, y: number, a: number, g: number) => { const L: Pt[] = []; for (let k = 0; k <= 8; k++) { const s = k / 8; L.push([x + Math.sin(s * 5 - a * 2 + g) * 5 * s, y - s * 26]); } for (const [i, [u, v]] of t.fil(L).entries()) if (Math.sin(i * .5 - a * 3 + g) + .6 * Math.sin(i * .27 - a * 2) < .95 - i * .022) t.px(u, v, CRAIE[1]!); };
const eteinte = (t: Toile, x: number, y: number) => { t.ligne([[x - 3, y - 9], [x, y - 13], [x + 3, y - 9]], SUIE[0]!, { tenu: true }); t.forme([[x - 3.5, y - 9, 1], [x + 3.5, y - 9, 1], [x + 4.5, y, 1], [x - 4.5, y, 1]], SUIE, { t: .5, tenu: true, epais: 2, jour: [.8, 0] }); };
export const quitter: ScenePeinte = {
  nom: 'quit', /* son souffle au milieu ; ça n'attend pas */ raccords: { tour: DUREE, a: [[0, 0], [DUREE / 2, 0]], en: .07 },
  fond(t) {
    const R = rng(91), bord = (x: number, y: number) => (1.45 - Math.hypot((x - 112) / 112, (y - 92) / 88) + (fbm(x * .03, y * .05, 25) - .5) * .7) * marge(x, y), d = (x: number, y: number) => Math.hypot(x - LAMPE.x, (y - LAMPE.y + 8) * 1.1);
    t.lavis([SUIE[0]!, NUIT[0]!, NUIT[1]!, SUIE[2]!, ROUGE[0]!, ROUGE[1]!, OCRE[0]!, OCRE[1]!], (x, y) => y < SOL ? clamp(bord(x, y)) : 0, (x, y) => .10 + .16 * lisse(150, 30, y) * (1 - lisse(90, 40, d(x, y))) + .9 * Math.exp(-d(x, y) / 34), { sens: (x, y) => d(x, y) < 70 ? Math.atan2(y - LAMPE.y, x - LAMPE.x) + Math.PI / 2 : .1, poil: .28 });
    // un croissant de craie, qui tourne le dos
    t.forme([[62, 20, 1], [52, 27], [49, 38], [54, 49], [66, 54, 1], [58, 46], [55, 37], [57, 28]], CRAIE, { t: .7, epais: 3, jour: [-.9, 0], tenu: true, cerne: 0 }); for (const [x, y, k, g] of [[84, 24, 1, 10], [34, 60, 1, 90], [104, 34, 1, 170], [28, 30, 1, 60], [122, 18, 1, 200]] as const) t.etoile(x, y, k, g);
    // les maisons, volets clos
    for (const [x, w, y, c] of [[14, 26, 88, 0], [34, 26, 74, 1], [184, 24, 84, 1], [204, 22, 96, 0], [66, 28, 84, 0]] as const) {
      t.forme([[x, SOL, 1], [x, y + 12, 1], [x + w / 2, y, 1], [x + w, y + 12, 1], [x + w, SOL, 1]], [SUIE[0]!, SUIE[1]!, NUIT[0]!, NUIT[1]!, SUIE[3]!], { t: .32 + c * .18, relief: .25, epais: 4, sens: 1.5, jour: [x < 100 ? .9 : -.9, .3], couvre: (X, Y) => clamp(bord(X, Math.min(Y, 110)) * 1.5) });
      for (let k = 0; k < 2; k++) for (let j = 0; j < 2; j++) { const X = x + 5 + k * (w - 15), Y = y + 17 + j * 17; if (Y > SOL - 14 || R.chance(.2)) continue; t.forme([[X, Y, 1], [X + 6, Y, 1], [X + 6, Y + 8, 1], [X, Y + 8, 1]], ROUGE, { t: .28, epais: 1, cerne: SUIE[0] }); t.grave([[X + 3, Y], [X + 3, Y + 8]]); }
    }
    t.lavis([SUIE[1]!, ROUGE[0]!, OCRE[0]!, OCRE[1]!, OCRE[2]!, OCRE[3]!], (x, y) => y >= SOL + (noise(x * .1, 3, 2) - .5) * 3 ? clamp(bord(x, 108) * 1.4) : 0, (x, y) => .14 + .9 * Math.exp(-Math.abs(x - LAMPE.x) / 30) * lisse(SOL - 3, 150, y), { sens: .03 });
    for (const k of [1, 2]) t.grave(Array.from({ length: 9 }, (_, i) => [LAMPE.x + Math.cos(Math.PI * (1 + i / 8)) * (14 + k * 11), LAMPE.y - 6 + Math.sin(Math.PI * (1 + i / 8)) * (12 + k * 10)] as Pt), { fond: OCRE[2], tenu: false }); eteinte(t, 200, 150); eteinte(t, 222, 150); eteinte(t, 24, 151);
  },
  parties: [
    { nom: 'fumees', duree: DUREE, ips: 30, dessine(t, s) { const a = s / DUREE * T2; fume(t, 200, 136, a, 0); fume(t, 222, 136, a, 2); } },
    { nom: 'flamme', duree: DUREE, dessine(t, s) { const x = LAMPE.x, y = LAMPE.y, c = s / DUREE * T2, u = (k: number) => .9 * Math.sin(c * 7 - k) + .5 * Math.sin(c * 12 + 2 - k), h = 7 + 1.2 * Math.sin(c * 8) + .8 * Math.sin(c * 13 + 1); lanterne(t, x, y - 17, 1.5); t.forme([[x - 3, y - 2], [x - 3 + u(0) * .3, y - 6], [x + u(1), y - 5 - h, 1], [x + 3 + u(0) * .3, y - 6], [x + 3, y - 2]], [OR[1]!, OR[2]!, CRAIE[3]!], { t: .7, cerne: 0, tenu: true, suit: true, ancre: [x, y], epais: 2, phase: (X, Y) => (Y * 14 + X * 5) & 255 }); } },
    { nom: 'geant', duree: DUREE, cede: true, dessine(t, s) { geant(t, s / DUREE * T2, 0); } },
    { nom: 'couvre', duree: CHUTE, geste: true, dessine(t, s) { geant(t, 0, Math.min(1, s / (CHUTE - 1 / 60))); } },
  ],
};
