/** NOUVELLE PARTIE : tout là-haut, sur les toits, un enfant laisse filer son cerf-volant devant le grand disque du soir. */
import { enfant } from './figures';
import type { ScenePeinte } from './scene';
import { clamp, marge, CRAIE, lisse, mix, NUIT, OCRE, OR, place, type Pt, ROUGE, SUIE, T2, type Toile } from './toile';
import { fbm, noise, rng } from '../paint/kit';

const SOLEIL = { x: 132, y: 84, r: 36 }, FAITE = { x: 130, y: 106 }, VENT = { x: 52, y: 34 };
/** où est le cerf-volant, et comment il penche ; `monte` : il échappe */
function vol(p: number, monte = 0) { const a = p * T2; return { x: VENT.x + 7 * Math.sin(a) - monte * 46, y: VENT.y + 4.5 * Math.sin(a * 2 + .6) - monte * 62, a: -.42 + .2 * Math.cos(a) - monte * .5 }; }
function cerfVolant(t: Toile, p: number, monte = 0) {
  const a = p * T2, V = vol(p, monte), P = (q: readonly Pt[]) => place(q, { x: V.x, y: V.y, a: V.a }), T = P([[0, 17]])[0]!, main: Pt = [FAITE.x - 18 - 1.1 * Math.cos(a), FAITE.y - 42 + 1.3 * Math.sin(a * 2)];
  // la queue, une onde qui court vers son bout, et ses noeuds
  const Q: Pt[] = []; for (let k = 0; k <= 9; k++) { const s = k / 9; Q.push([T[0] + 30 * s + Math.sin(a * 2 - s * 6.4) * 7.5 * s - 2 * s * monte * 14, T[1] + 33 * s - 12 * s * s + Math.cos(a * 2 - s * 6.4) * 3.5 * s]); } t.ligne(Q, SUIE[0]!, { tenu: true });
  for (const k of [2.6, 5.2, 8.6]) { const i = Math.floor(k), q = Q[i]!, n = Q[i - 1]!, e = Math.atan2(q[1] - n[1], q[0] - n[0]) + Math.PI / 2; for (const s of [-1, 1]) t.forme(place([[0, -1, 1], [s * 6, -3.5, 1], [s * 6, 3.5, 1], [0, 1, 1]], { x: q[0], y: q[1], a: e }), ROUGE, { t: s > 0 ? .95 : .7, epais: 1, tenu: true }); }
  // la ficelle, que le vent creuse
  if (!monte) { const o = P([[0, -1]])[0]!, L: Pt[] = []; for (let k = 0; k <= 10; k++) { const s = k / 10; L.push([mix(o[0], main[0], s), mix(o[1], main[1], s) + Math.sin(Math.PI * s) * (11 + 2 * Math.sin(a + s * 3))]); } t.ligne(L, CRAIE[2]!, { tenu: true }); }
  else { const o = P([[0, -1]])[0]!, L: Pt[] = []; for (let k = 0; k <= 9; k++) { const s = k / 9; L.push([o[0] + (62 - 40 * Math.min(1, monte * 3)) * s + Math.sin(a * 3 - s * 7) * 5 * s, o[1] + 26 * s + 30 * s * s * Math.min(1, monte * 4) + Math.cos(a * 3 - s * 7) * 3 * s]); } t.ligne(L, CRAIE[2]!, { tenu: true }); }
  const f = { tenu: true, epais: 3, ancre: [V.x, V.y] as const, sens: V.a }; for (const [q, r, k] of [[[[0, -17, 1], [-12, -2, 1], [0, 0, 1]], ROUGE, .78], [[[0, -17, 1], [12, -2, 1], [0, 0, 1]], CRAIE, .78], [[[-12, -2, 1], [0, 17, 1], [0, 0, 1]], CRAIE, .56], [[[12, -2, 1], [0, 17, 1], [0, 0, 1]], ROUGE, .52]] as const) t.forme(P(q as unknown as Pt[]), r, { ...f, t: k, relief: .1, cerne: 0 });
  t.ligne(P([[0, -17, 1], [-12, -2, 1], [0, 17, 1], [12, -2, 1]]), SUIE[0]!, { ferme: true, tenu: true }); t.ligne(P([[0, -17], [0, 17]]), SUIE[1]!, { tenu: true }); t.ligne(P([[-12, -2], [12, -2]]), SUIE[1]!, { tenu: true }); return main;
}
function toit(t: Toile, x0: number, x1: number, haut: number, bas: number, R: ReturnType<typeof rng>, rampe: readonly number[], ton: number) { // un pan de tuiles vu de face, rang par rang
  const pente = (y: number) => lisse(haut, bas, y) * 9; t.forme([[x0 + 6, haut, 1], [x1 - 6, haut, 1], [x1 + 3, bas, 1], [x0 - 3, bas, 1]], rampe, { t: ton, relief: .14, sens: 0, poil: .3, cerne: 0 });
  for (let y = haut, k = 0; y < bas; y += 6, k++) { for (let x = x0 - 4 + (k & 1) * 4; x < x1 + 4; x += 8) { const a = x0 + 6 - pente(y), b = x1 - 6 + pente(y); if (x < a || x + 8 > b) continue; if (R.chance(.24)) t.forme([[x, y, 1], [x + 8, y, 1], [x + 8, y + 4], [x + 4, y + 6], [x, y + 4]], rampe, { t: ton + R.range(-.2, .28), epais: 1, cerne: 0, sens: 1.5 }); t.grave([[x, y + 3], [x + 2, y + 5.5], [x + 6, y + 5.5], [x + 8, y + 3]], { clair: rampe[3] }); } }
}
export const nouvelle: ScenePeinte = {
  nom: 'new', raccords: { tour: 60 / 19, a: [[0, 0]] },
  fond(t) {
    const R = rng(33), bord = (x: number, y: number) => (1.4 - Math.hypot((x - 112) / 112, (y - 84) / 92) + (fbm(x * .03, y * .05, 15) - .5) * .7) * marge(x, y), S = SOLEIL;
    // le ciel, un grand vent autour du disque
    const d = (x: number, y: number) => Math.hypot(x - S.x, y - S.y); t.lavis([NUIT[0]!, NUIT[1]!, SUIE[2]!, ROUGE[1]!, ROUGE[2]!, OCRE[1]!], (x, y) => clamp(bord(x, y)), (x, y) => .95 * Math.exp(-Math.max(0, d(x, y) - S.r) / 24) + .08, { sens: (x, y) => Math.atan2(y - S.y, x - S.x) + Math.PI / 2 - .25, poil: .3 });
    for (const [x, y, k, g] of [[88, 14, 1, 10], [30, 72, 1, 90], [20, 50, 2, 170], [104, 26, 2, 60], [82, 68, 1, 220], [26, 92, 1, 130]] as const) t.etoile(x, y, k, g);
    // le disque, en couronnes d'ocre et de craie
    t.forme(Array.from({ length: 16 }, (_, k) => [S.x + Math.cos(k / 16 * T2) * S.r, S.y + Math.sin(k / 16 * T2) * S.r] as Pt), [OCRE[1]!, OCRE[2]!, OCRE[3]!, CRAIE[2]!], { t: .55, relief: 0, cerne: 0, trame: .8, poil: .3, tenu: true, plus: (x, y) => .55 - d(x, y) / S.r * .75, sens: .4 });
    for (const k of [.72, .99]) t.grave(Array.from({ length: 24 }, (_, i) => [S.x + Math.cos(i / 24 * T2) * S.r * k, S.y + Math.sin(i / 24 * T2) * S.r * k] as Pt), { ferme: true, fond: OCRE[1], clair: OR[2], tenu: true });
    // la ville au loin, des pignons de nuit et leurs fenêtres
    for (const [x, w, y, c] of [[18, 20, 116, 0], [36, 16, 104, 1], [50, 22, 112, 0], [74, 14, 98, 1], [168, 18, 104, 1], [184, 22, 112, 0], [204, 18, 104, 1]] as const) { t.forme([[x, 158, 1], [x, y + 8, 1], [x + w / 2, y, 1], [x + w, y + 8, 1], [x + w, 158, 1]], [SUIE[1]!, NUIT[0]!, NUIT[1]!, NUIT[2]!], { t: .34 + c * .22, relief: .2, epais: 3, sens: 1.5, couvre: (X, Y) => clamp(bord(X, Math.min(Y, 110)) * 1.5) }); for (let k = 0; k < 2; k++) if (R.chance(.7)) { const X = x + 4 + k * (w - 11), Y = y + 14 + R.int(0, 8), g = R.int(0, 255); for (const [i, j] of [[0, 0], [1, 0], [0, 1], [1, 1], [0, 2], [1, 2]] as const) t.px(X + i, Y + j, OR[j ? 0 : 1]!, { g, tenu: true }); } }
    // les toits de devant ; lui se tient sur le faîte du plus haut
    t.forme([[146, 92, 1], [157, 92, 1], [157, 116, 1], [146, 116, 1]], [ROUGE[0]!, ROUGE[1]!, OCRE[0]!, OCRE[1]!], { t: .6, tenu: true, jour: [-.8, -.3] }); t.trait([[144, 92], [159, 92]], 4, 4, CRAIE, { t: .4, tenu: true, epais: 2 });
    toit(t, 84, 180, 108, 158, R, ROUGE, .5); t.trait([[86, 107], [130, 106], [178, 107]], 4.4, 4.4, OCRE, { t: .55, epais: 2, tenu: true }); for (let x = 92; x < 178; x += 9) t.grave([[x, 104.6], [x, 108.6]], { tenu: true });
    toit(t, 22, 80, 130, 158, R, [ROUGE[0]!, OCRE[0]!, OCRE[1]!, OCRE[2]!], .5); t.trait([[22, 129], [80, 129]], 4, 4, CRAIE, { t: .35, epais: 2 }); toit(t, 184, 226, 126, 158, R, [ROUGE[0]!, OCRE[0]!, OCRE[1]!, OCRE[2]!], .42); t.trait([[186, 125], [226, 125]], 4, 4, CRAIE, { t: .3, epais: 2 });
    // une lucarne allumée
    t.forme([[106, 145, 1], [106, 130, 1], [114, 122, 1], [122, 130, 1], [122, 145, 1]], OCRE, { t: .4, tenu: true, epais: 2 }); t.forme([[110, 143, 1], [110, 132], [114, 128], [118, 132], [118, 143, 1]], OR, { t: .6, tenu: true, epais: 2, phase: (x, y) => x * 9 + y * 5 }); t.grave([[114, 128], [114, 143]], { tenu: true }); t.grave([[110, 136], [118, 136]], { tenu: true });
  },
  parties: [
    { nom: 'volant', poses: 60, ips: 19, dessine(t, p) { const a = p * T2, main = cerfVolant(t, p), x = FAITE.x, y = FAITE.y - 1, m = (q: Pt): Pt => [q[0] - x, q[1] - y]; const M = m(main); enfant(t, x, y, { dir: -1, mains: [[-M[0] - 2, M[1] + 6], [-M[0], M[1]]], pieds: [[6, 0], [-5, 0]], penche: -3, vent: -5 - 2.2 * Math.sin(a * 3), meche: 1.5 + 1.5 * Math.sin(a * 3 + 1), leve: 1 }); } },
    { nom: 'echappe', poses: 24, ips: 20, geste: true, dessine(t, p) { const q = p * p, x = FAITE.x, y = FAITE.y - 1; cerfVolant(t, (p * .8) % 1, .001 + q); enfant(t, x, y, { dir: -1, mains: [[15 - 3 * lisse(.1, .5, p), -35 + 2 * lisse(.1, .6, p)], [17 - 1 * lisse(0, .3, p), -41 - 9 * lisse(0, .3, p)]], pieds: [[6, 0], [-5, 0]], penche: -3 + 4 * lisse(0, .4, p), vent: -6 - 2.5 * Math.sin(p * 19), meche: 2 + 2 * Math.sin(p * 19 + 1), leve: 1.3 }); } },
  ],
};
export { noise };
