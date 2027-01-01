/** NOUVELLE PARTIE : tout là-haut, sur les toits, un enfant laisse filer son cerf-volant devant le grand disque du soir. */
import { enfant } from './figures';
import type { ScenePeinte } from './scene';
import { allure, piste, ressort } from './temps';
import { clamp, marge, CRAIE, lisse, mix, NUIT, OCRE, OR, place, type Pt, ROUGE, SUIE, T2, type Toile } from './toile';
import { fbm, noise, rng } from '../paint/kit';

const SOLEIL = { x: 132, y: 84, r: 36 }, FAITE = { x: 130, y: 106 }, VENT = { x: 52, y: 34 };
/** une boucle, s ; et le départ : il lui échappe */
const DUREE = 3.2, FUITE = 1.2, tour = (s: number) => s / DUREE * T2;
/** Le vent le promène : il file, hésite, redescend ; son nez suit son chemin, un peu en retard. */
const VX = (s: number) => 7.5 * Math.sin(tour(s)) + 2.2 * Math.sin(tour(s) * 2 + 1), VY = (s: number) => 4.8 * Math.sin(tour(s) * 2 + .6) + 1.4 * Math.sin(tour(s) * 3), nez = ressort(s => allure(VX, s) * .0135 - allure(VY, s) * .004, DUREE, 1.5, .5);
/** la ficelle tire quand il s'éloigne : la main cède, puis ramène ; le corps l'apprend ensuite */
const tire = (s: number) => -(VX(s) + VY(s)) / 11, bras = ressort(tire, DUREE, 2.6, .6), corps = ressort(tire, DUREE, 1.7, .55);
const MAIN = (s: number): Pt => [FAITE.x - 18 - 2.2 * bras(s), FAITE.y - 42 - 2.4 * bras(s)];
/** où est le cerf-volant, et comment il penche ; `monte` : il échappe */
function vol(s: number, monte = 0) { return { x: VENT.x + VX(s) - monte * 46, y: VENT.y + VY(s) - monte * 62, a: -.42 + nez(s) - monte * .5 }; }
function cerfVolant(t: Toile, s0: number, monte = 0) {
  const a = tour(s0), V = vol(s0, monte), P = (q: readonly Pt[]) => place(q, { x: V.x, y: V.y, a: V.a }), T = P([[0, 17]])[0]!, main = MAIN(s0);
  // la queue, une onde qui court vers son bout, et ses noeuds
  const Q: Pt[] = []; for (let k = 0; k <= 9; k++) { const s = k / 9; Q.push([T[0] + 30 * s + Math.sin(a * 3 - s * 6.4) * 7 * s - 2 * s * monte * 14, T[1] + 33 * s - 12 * s * s + Math.cos(a * 3 - s * 6.4) * 3.5 * s]); } t.ligne(Q, SUIE[0]!, { tenu: true });
  for (const k of [2.6, 5.2, 8.6]) { const i = Math.floor(k), q = Q[i]!, n = Q[i - 1]!, e = Math.atan2(q[1] - n[1], q[0] - n[0]) + Math.PI / 2; for (const s of [-1, 1]) t.forme(place([[0, -1, 1], [s * 6, -3.5, 1], [s * 6, 3.5, 1], [0, 1, 1]], { x: q[0], y: q[1], a: e }), ROUGE, { t: s > 0 ? .95 : .7, epais: 1, tenu: true, suit: true, ancre: [q[0], q[1]], rot: e }); }
  // la ficelle, que le vent creuse
  if (!monte) { const o = P([[0, -1]])[0]!, L: Pt[] = []; for (let k = 0; k <= 10; k++) { const s = k / 10; L.push([mix(o[0], main[0], s), mix(o[1], main[1], s) + Math.sin(Math.PI * s) * (11 - 3 * bras(s0) + .8 * Math.sin(a * 4 - s * 9))]); } t.ligne(L, CRAIE[2]!, { tenu: true }); }
  else { const o = P([[0, -1]])[0]!, L: Pt[] = []; for (let k = 0; k <= 9; k++) { const s = k / 9; L.push([o[0] + (62 - 40 * Math.min(1, monte * 3)) * s + Math.sin(a * 3 - s * 7) * 5 * s, o[1] + 26 * s + 30 * s * s * Math.min(1, monte * 4) + Math.cos(a * 3 - s * 7) * 3 * s]); } t.ligne(L, CRAIE[2]!, { tenu: true }); }
  const f = { tenu: true, epais: 3, suit: true, ancre: [V.x, V.y] as const, rot: V.a, sens: 0 }; for (const [q, r, k] of [[[[0, -17, 1], [-12, -2, 1], [0, 0, 1]], ROUGE, .78], [[[0, -17, 1], [12, -2, 1], [0, 0, 1]], CRAIE, .78], [[[-12, -2, 1], [0, 17, 1], [0, 0, 1]], CRAIE, .56], [[[12, -2, 1], [0, 17, 1], [0, 0, 1]], ROUGE, .52]] as const) t.forme(P(q as unknown as Pt[]), r, { ...f, t: k, relief: .1, cerne: 0 });
  t.ligne(P([[0, -17, 1], [-12, -2, 1], [0, 17, 1], [12, -2, 1]]), SUIE[0]!, { ferme: true, tenu: true }); t.ligne(P([[0, -17], [0, 17]]), SUIE[1]!, { tenu: true }); t.ligne(P([[-12, -2], [12, -2]]), SUIE[1]!, { tenu: true });
}
/** Lui, sur le faîte. Quand ça tire il se penche en arrière et se hausse ; sa robe et ses mèches battent, l'ourlet court du devant vers l'arrière. `e` : secondes depuis que la ficelle lui a filé entre les doigts. */
function petit(t: Toile, s: number, e = -1) {
  const x = FAITE.x, y = FAITE.y - 1, a = tour(s), M0 = MAIN(s), M: Pt = [-(M0[0] - x), M0[1] - y], c = corps(s), part = e >= 0, u = part ? TEND(e) : 0, g = part ? HAUSSE(e) : 0, z = (k: number) => Math.sin(a * 4 - k);
  enfant(t, x, y, { dir: -1, mains: [[mix(M[0] - 2, 13, u), mix(M[1] + 6, -36, u)], [mix(M[0], 16.5, u), mix(M[1], -51, u)]], pieds: [[6, 0], [-5, 0]], penche: mix(-3 - 1.3 * c, 1.4, u), plie: part ? g : -.5 * c - .3 * z(.5), vent: k => -5 - (1 + 2.2 * k) * z(k * 2.2) - 1.2 * c, meche: 1.5 + 1.3 * z(1) + .6 * Math.sin(a * 7), leve: 1 + .12 * c + .3 * u });
}
/** il se ramasse un instant, puis s'étire de tout son long vers elle ; et retombe sur ses talons */
const TEND = ressort(piste(0, [[0, 0], [.05, -.06], [.3, 1]]), FUITE, 4, .6, true), HAUSSE = ressort(piste(0, [[0, 0], [.09, 1.6], [.3, -2.4], [.72, -2.2], [.95, .6], [1.15, 0]]), FUITE, 5, .6, true);
function toit(t: Toile, x0: number, x1: number, haut: number, bas: number, R: ReturnType<typeof rng>, rampe: readonly number[], ton: number) { // un pan de tuiles vu de face, rang par rang
  const pente = (y: number) => lisse(haut, bas, y) * 9; t.forme([[x0 + 6, haut, 1], [x1 - 6, haut, 1], [x1 + 3, bas, 1], [x0 - 3, bas, 1]], rampe, { t: ton, relief: .14, sens: 0, poil: .3, cerne: 0 });
  for (let y = haut, k = 0; y < bas; y += 6, k++) { for (let x = x0 - 4 + (k & 1) * 4; x < x1 + 4; x += 8) { const a = x0 + 6 - pente(y), b = x1 - 6 + pente(y); if (x < a || x + 8 > b) continue; if (R.chance(.24)) t.forme([[x, y, 1], [x + 8, y, 1], [x + 8, y + 4], [x + 4, y + 6], [x, y + 4]], rampe, { t: ton + R.range(-.2, .28), epais: 1, cerne: 0, sens: 1.5 }); t.grave([[x, y + 3], [x + 2, y + 5.5], [x + 6, y + 5.5], [x + 8, y + 3]], { clair: rampe[3] }); } }
}
export const nouvelle: ScenePeinte = {
  nom: 'new', raccords: { tour: DUREE, a: [[0, 0]] },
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
    { nom: 'volant', duree: DUREE, cede: true, dessine(t, s) { cerfVolant(t, s); } },
    { nom: 'enfant', duree: DUREE, cede: true, dessine(t, s) { petit(t, s); } },
    // le vent forcit : tout va de plus en plus vite
    { nom: 'echappe', duree: FUITE, geste: true, dessine(t, s) { const p = s / FUITE, v = s + .9 * s * p; cerfVolant(t, v % DUREE, .001 + p * p); petit(t, v % DUREE, s); } },
  ],
};
export { noise };
