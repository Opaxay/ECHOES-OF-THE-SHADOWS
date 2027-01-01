/** QUITTER : la ville dort. L'homme à la cloche s'est agenouillé près de la dernière lampe ; au départ, le bronze descend dessus. */
import { cloche, lanterne, main5, plie } from './figures';
import type { ScenePeinte } from './scene';
import { clamp, marge, CRAIE, lisse, mix, NUIT, OCRE, OR, type Pt, ROUGE, SUIE, T2, type Toile } from './toile';
import { fbm, noise, rng } from '../paint/kit';

const SOL = 143, LAMPE = { x: 160, y: 150 }, PEAU = [SUIE[1]!, SUIE[2]!, SUIE[3]!, CRAIE[0]!, CRAIE[1]!];
/** `chute` 0..1 : de la veille à la nuit ; `a` : il respire */
function geant(t: Toile, a: number, chute: number) {
  const q = chute * chute, leve = lisse(0, .32, chute) * (1 - lisse(.32, .6, chute)) * 9, b = Math.sin(a) * 1.1 * (1 - q), jour = [.85, .5] as const, f = { ancre: [100, 150] as const, tenu: true, jour, epais: 6 };
  const E: Pt = [mix(108, 126, q) - leve * .6, mix(70, 92, q) + b - leve], C: Pt = [mix(137, LAMPE.x + 1, q) - leve * .5, mix(83, 151, q) + b - leve], ang = mix(.42, .06, q) - leve * .035 + .03 * Math.sin(a - .9);
  const bras = (loin: boolean) => { const e: Pt = [E[0] + (loin ? 9 : 2), E[1] + 7], m: Pt = loin ? [mix(178, 181, q), mix(124, 139, q) + b * .5] : [mix(139, 136, q), mix(127, 141, q) + b * .7], c = plie(e, m, 36, 34, loin ? -1 : 1); t.trait([e, c, m], 11, 6.5, PEAU, { ...f, t: loin ? .34 : .62, epais: 4, sens: .8 }); t.grave([[e[0] + 2, e[1] + 6], c], { clair: PEAU[4], tenu: true }); main5(t, m[0], m[1], loin ? 2.2 - .5 * q : .55 + .5 * q, 1.15, { ...f, t: loin ? .55 : .75 }); };
  bras(true); t.forme([[E[0] + 2, E[1] - 8], [C[0] - 8, C[1] - 16], [C[0] + 2, C[1] - 2], [C[0] - 6, C[1] + 6], [E[0] + 14, E[1] + 16], [E[0] + 2, E[1] + 12]], PEAU, { ...f, t: .3, epais: 5 });
  // la cape, lourde, qui tombe du dos jusqu'à terre en loques
  t.forme([[E[0] + 12, E[1] - 2], [E[0] + 2, E[1] - 10], [E[0] - 16, E[1] - 6], [70, 92 + q * 10], [52, 122], [38, 146, 1], [48, 148], [56, 152, 1], [66, 147], [76, 153, 1], [90, 148], [104, 153, 1], [118, 149], [131, 152, 1], [126, 132], [121, 112], [E[0] + 15, E[1] + 16]], [SUIE[0]!, SUIE[1]!, SUIE[2]!, ROUGE[0]!, ROUGE[1]!], { ...f, t: .44, relief: .5, epais: 9, sens: 1.9, poil: .5 });
  for (const p of [[[E[0] - 12, E[1]], [80, 106], [64, 142]], [[E[0] - 3, E[1] + 4], [95, 112], [86, 146]], [[E[0] + 6, E[1] + 12], [110, 118], [108, 146]]] as Pt[][]) t.grave(p, { clair: ROUGE[2], tenu: true });
  t.ligne([[42, 145], [56, 149], [76, 150], [104, 150], [126, 148]], OCRE[1]!, { tenu: true, use: .4, sur: true });
  // le genou, le pied
  t.forme([[104, 128], [122, 124], [131, 134], [130, 150, 1], [143, 151], [143, 155, 1], [112, 155, 1], [108, 142]], PEAU, { ...f, t: .5, epais: 5 }); bras(false);
  // un pan de cape retombe sur l'épaule
  t.forme([[E[0] - 12, E[1] - 5], [E[0] + 2, E[1] - 10], [E[0] + 13, E[1] - 2], [E[0] + 16, E[1] + 10], [E[0] + 10, E[1] + 19, 1], [E[0] + 4, E[1] + 15], [E[0] - 2, E[1] + 21, 1], [E[0] - 8, E[1] + 12]], [SUIE[0]!, SUIE[1]!, SUIE[2]!, ROUGE[0]!, ROUGE[1]!], { ...f, t: .56, relief: .5, epais: 5, sens: 1.9 }); cloche(t, C[0], C[1], ang, 1.32, jour);
}
const fume = (t: Toile, x: number, y: number, p: number, g: number) => { const L: Pt[] = []; for (let k = 0; k <= 8; k++) { const s = k / 8; L.push([x + Math.sin(s * 5 - p * T2 + g) * 5 * s, y - s * 26]); } t.ligne(L, CRAIE[1]!, { use: .34 }); };
const eteinte = (t: Toile, x: number, y: number) => { t.ligne([[x - 3, y - 9], [x, y - 13], [x + 3, y - 9]], SUIE[0]!, { tenu: true }); t.forme([[x - 3.5, y - 9, 1], [x + 3.5, y - 9, 1], [x + 4.5, y, 1], [x - 4.5, y, 1]], SUIE, { t: .5, tenu: true, epais: 2, jour: [.8, 0] }); };
export const quitter: ScenePeinte = {
  nom: 'quit',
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
    { nom: 'fumees', poses: 24, ips: 10, dessine(t, p) { fume(t, 200, 136, p, 0); fume(t, 222, 136, p, 2); } },
    { nom: 'flamme', poses: 24, ips: 12, dessine(t, p) { const x = LAMPE.x, y = LAMPE.y; lanterne(t, x, y - 17, 1.5); const a = Math.sin(p * T2 * 3) * 1.2, h = 7 + 1.8 * Math.sin(p * T2 * 5 + 1); t.forme([[x - 3, y - 2], [x - 3, y - 6], [x + a, y - 5 - h, 1], [x + 3, y - 6], [x + 3, y - 2]], [OR[1]!, OR[2]!, CRAIE[3]!], { t: .7, cerne: 0, tenu: true, epais: 2, phase: () => 60 }); } },
    { nom: 'geant', poses: 36, ips: 10, dessine(t, p) { geant(t, p * T2, 0); } },
    { nom: 'couvre', poses: 11, ips: 20, geste: true, dessine(t, p) { geant(t, 0, p); } },
  ],
};
