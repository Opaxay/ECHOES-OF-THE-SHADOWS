/**
 * CHAPITRES : une suite de niches peintes, une par chapitre déjà ouvert, et rien après. Chacune est cuite à part, dans chaque format ; le jeu les pose (src/ui/fresque.ts).
 * Au-delà du troisième elles ne disent rien du chapitre : des gens et des lieux déjà vus.
 */
import { brasEnfant, chienAssis, cloche, corbeau, geantMarche, heros, lanterne, mere, plie, repere, teteEnfant } from './figures';
import type { Partie } from './scene';
import { clamp, CRAIE, lisse, mix, NUIT, OCRE, OR, place, type Pt, ROUGE, SUIE, T2, Toile, VERT } from './toile';
import { type Format, NICHES, rangees, TENU } from '../../src/ui/fresque.compo';
import { noise } from '../paint/kit';

/** la niche, son coin, sa taille ; `k` : l'échelle des figures */
interface Cadre { x: number; y: number; w: number; h: number; k: number; cx: number; sol: number }
type Motif = { fond: (t: Toile, c: Cadre) => void; vie?: { poses: number; ips: number; dessine: (t: Toile, c: Cadre, p: number) => void } };
const disque = (x: number, y: number, r: number, n = 20): Pt[] => Array.from({ length: n }, (_, k) => [x + Math.cos(k / n * T2) * r, y + Math.sin(k / n * T2) * r]);
const ciel = (t: Toile, c: Cadre, rampe: readonly number[], ton: (x: number, y: number) => number, sens: number | ((x: number, y: number) => number) = 0, g = 1) => { t.lavis(rampe, (x, y) => x >= c.x && y >= c.y && x < c.x + c.w && y < c.y + c.h ? 1.4 : 0, ton, { sens, graine: 60 + g, poil: .34 }); };
const pignon = (t: Toile, x: number, w: number, y: number, sol: number, r: readonly number[], ton: number, toit: readonly number[] = ROUGE) => { t.forme([[x + 1, sol, 1], [x + 1, y + w * .4, 1], [x + w - 1, y + w * .4, 1], [x + w - 1, sol, 1]], r, { t: ton, epais: 2, relief: .2, sens: 1.5, tenu: true }); t.forme([[x - 1, y + w * .5, 1], [x + w / 2, y, 1], [x + w + 1, y + w * .5, 1]], toit, { t: .55, epais: 2, tenu: true }); };
const croisee = (t: Toile, x: number, y: number, g: number) => { for (let j = 0; j < 4; j++) for (let i = 0; i < 3; i++) t.px(x + i, y + j, i === 1 ? OCRE[1]! : OR[j ? 1 : 2]!, { tenu: true, g }); };

const MOTIFS: Motif[] = [
  { // tout en bas d'un puits, le ciel grand comme une pièce de monnaie
    fond(t, c) {
      const o: Pt = [c.cx, c.y + c.h * .16], R = c.w * .17; ciel(t, c, [SUIE[0]!, SUIE[1]!, NUIT[0]!, NUIT[1]!, SUIE[3]!], (x, y) => .2 + .55 * Math.exp(-Math.abs(x - c.cx) / (c.w * .2)) * lisse(c.sol + 20, c.y, y) + .2 * ((Math.floor(y / 5) + Math.floor((x + Math.floor(y / 5) * 4) / 9)) % 3 === 0 ? 1 : 0), 1.5);
      for (let y = c.y + 4; y < c.sol; y += 6) t.grave([[c.x, y + 3], [c.cx, y], [c.x + c.w, y + 3]], { clair: NUIT[2] });
      t.forme([[c.cx - R * .8, o[1], 1], [c.cx + R * .8, o[1], 1], [c.cx + c.w * .3, c.sol + 3, 1], [c.cx - c.w * .3, c.sol + 3, 1]], [OCRE[1]!, OCRE[2]!, OCRE[3]!, CRAIE[2]!], { t: .62, relief: .2, cerne: 0, sens: 1.5, poil: .7, couvre: (_, y) => clamp(1.05 - .5 * (y - o[1]) / c.h) });
      t.forme(disque(o[0], o[1], R).map(([x, y]) => [x, o[1] + (y - o[1]) * .62] as Pt), [OCRE[3]!, OR[1]!, OR[2]!], { t: .7, tenu: true, epais: 2, cerne: SUIE[0], phase: () => 30 }); t.ligne([[c.cx + 3, o[1]], [c.cx + 4, c.sol - 40 * c.k]], SUIE[0]!, { tenu: true }); t.forme(place([[-3, 0, 1], [3, 0, 1], [2.5, 6, 1], [-2.5, 6, 1]], { x: c.cx + 4, y: c.sol - 40 * c.k, k: Math.max(.8, c.k) }), OCRE, { t: .5, tenu: true, epais: 1 });
      t.forme([[c.x, c.sol], [c.cx, c.sol - 1], [c.x + c.w, c.sol], [c.x + c.w, c.y + c.h, 1], [c.x, c.y + c.h, 1]], OCRE, { t: .4, cerne: 0 }); heros(t, c.cx - 5 * c.k, c.sol + 3, { k: c.k, haut: .55 });
    },
  }, { // les toits, la lune, et l'oiseau sur sa cheminée
    fond(t, c) {
      ciel(t, c, [NUIT[0]!, NUIT[1]!, SUIE[2]!, ROUGE[1]!, ROUGE[2]!], (_, y) => .12 + .8 * lisse(c.y + c.h * .1, c.sol - 4, y), .05, 2); t.forme(disque(c.cx + c.w * .16, c.y + c.h * .3, c.w * .2), CRAIE, { t: .66, tenu: true, cerne: 0, jour: [-.7, -.5], epais: 5 }); t.etoile(c.x + c.w * .2, c.y + c.h * .24, 1, 40); t.etoile(c.x + c.w * .36, c.y + c.h * .12, 1, 140);
      const s = c.y + c.h; pignon(t, c.x - 2, c.w * .44, c.sol - 34 * c.k, s, [SUIE[1]!, NUIT[0]!, NUIT[1]!, NUIT[2]!], .6); pignon(t, c.x + c.w * .58, c.w * .46, c.sol - 42 * c.k, s, [SUIE[1]!, NUIT[0]!, NUIT[1]!, NUIT[2]!], .4, [ROUGE[0]!, OCRE[0]!, OCRE[1]!, OCRE[2]!]);
      t.forme([[c.cx - 9, c.sol - 25 * c.k, 1], [c.cx - 3, c.sol - 25 * c.k, 1], [c.cx - 3, c.sol, 1], [c.cx - 9, c.sol, 1]], [ROUGE[0]!, ROUGE[1]!, OCRE[0]!, OCRE[1]!], { t: .6, tenu: true, epais: 1 }); pignon(t, c.cx - c.w * .28, c.w * .5, c.sol - 15 * c.k, s, OCRE, .4); croisee(t, c.cx - 3, c.sol + 1, 20); croisee(t, c.x + 4, c.sol - 8 * c.k, 90); croisee(t, c.x + c.w * .76, c.sol - 10 * c.k, 160);
    },
    vie: { poses: 20, ips: 9, dessine(t, c, p) { corbeau(t, c.cx - 6, c.sol - 25 * c.k, { k: Math.max(.6, c.k * .85), tete: lisse(.4, .5, p) - lisse(.75, .85, p) }); } },
  }, { // la nef des lits, et le bronze pendu au-dessus
    fond(t, c) {
      ciel(t, c, [SUIE[0]!, SUIE[1]!, NUIT[0]!, SUIE[2]!, ROUGE[1]!], (x, y) => .25 + .25 * lisse(c.y, c.sol, y) + .2 * noise(x * .1, y * .1, 9), 1.5, 3); const f = (x: number, h: number, w: number) => { t.forme([[x - w, c.sol - 9, 1], [x - w, c.sol - h * .6], [x, c.sol - h, 1], [x + w, c.sol - h * .6], [x + w, c.sol - 9, 1]], [NUIT[1]!, NUIT[2]!, NUIT[3]!, CRAIE[3]!], { t: .55, tenu: true, epais: 3, jour: [0, -1] }); t.grave([[x, c.sol - h], [x, c.sol - 9]], { tenu: true }); t.grave([[x - w, c.sol - h * .45], [x + w, c.sol - h * .45]], { tenu: true }); };
      f(c.x + c.w * .2, 62 * c.k, 4.5); f(c.x + c.w * .8, 62 * c.k, 4.5); t.forme([[c.x, c.sol - 7, 1], [c.x + c.w, c.sol - 7, 1], [c.x + c.w, c.y + c.h, 1], [c.x, c.y + c.h, 1]], [SUIE[1]!, ROUGE[0]!, OCRE[0]!, OCRE[1]!], { t: .5, cerne: 0, sens: 0 }); t.ligne([[c.cx, c.y], [c.cx, c.y + c.h * .14]], OCRE[1]!, { tenu: true });
      for (const s of [-1, 1]) { const x = c.cx + s * c.w * .27, w = c.w * .17, y = c.sol + 2; t.forme([[x - w, y - 16 * Math.max(.7, c.k), 1], [x + w, y - 16 * Math.max(.7, c.k), 1], [x + w, y + 3, 1], [x - w, y + 3, 1]], [SUIE[1]!, ROUGE[0]!, OCRE[0]!, OCRE[1]!], { t: .6, tenu: true, epais: 1 }); t.forme([[x - w + 1, y - 11 * Math.max(.7, c.k), 1], [x + w - 1, y - 11 * Math.max(.7, c.k), 1], [x + w, y + 1, 1], [x - w, y + 1, 1]], s < 0 ? CRAIE : ROUGE, { t: .6, tenu: true, epais: 2 }); t.forme([[x - w + 2, y - 15 * Math.max(.7, c.k)], [x + w - 2, y - 15 * Math.max(.7, c.k)], [x + w - 2, y - 10 * Math.max(.7, c.k)], [x - w + 2, y - 10 * Math.max(.7, c.k)]], CRAIE, { t: .9, tenu: true, epais: 1 }); }
    },
    vie: { poses: 24, ips: 11, dessine(t, c, p) { const a = .2 * Math.sin(p * T2), L = c.h * .02, k = c.k * 1.15, H = 33 * k; const [x, y] = place([[0, L + H]], { x: c.cx, y: c.y + c.h * .14, a: -a })[0]!; cloche(t, x, y, -a, k, [.5, .6]); } },
  }, { // l'oiseau qui rapporte une lanterne
    fond(t, c) { ciel(t, c, [ROUGE[0]!, ROUGE[1]!, ROUGE[2]!, OCRE[2]!, OCRE[3]!], (x, y) => .2 + .6 * Math.exp(-Math.hypot(x - c.cx - 6, y - c.y - c.h * .56) / (c.w * .5)), (x, y) => Math.atan2(y - c.y - c.h * .56, x - c.cx - 6) + Math.PI / 2, 4); for (const [x, y, g] of [[.2, .16, 20], [.74, .12, 120], [.5, .24, 200], [.14, .78, 60], [.84, .84, 90]] as const) t.etoile(c.x + c.w * x, c.y + c.h * y, 1, g); for (const y of [.88, .95]) t.trait([[c.x, c.y + c.h * y], [c.cx, c.y + c.h * (y - .03)], [c.x + c.w, c.y + c.h * y]], 5, 5, [SUIE[1]!, NUIT[0]!, NUIT[1]!], { t: .5, cerne: 0, epais: 1 }); },
    vie: { poses: 16, ips: 13, dessine(t, c, p) { const a = Math.sin(p * T2), k = Math.min(c.k * 1.35, c.w / 46), x = c.cx - 4 * k, y = c.y + c.h * .5 - 1.6 * Math.sin(p * T2 - 1.2); lanterne(t, x + 20 * k, y - 8 * k, Math.max(.8, k * .9), .1 * Math.sin(p * T2 - 2)); corbeau(t, x, y, { k, aile: .1 + .9 * a }); } },
  }, { // le chien, tout seul, à la lune
    fond(t, c) { ciel(t, c, [SUIE[0]!, NUIT[0]!, NUIT[1]!, NUIT[2]!], (_, y) => .2 + .5 * lisse(c.y, c.sol, y), .1, 5); t.forme(disque(c.cx + c.w * .1, c.y + c.h * .42, c.w * .36), [OCRE[1]!, OCRE[2]!, OCRE[3]!, CRAIE[3]!], { t: .72, tenu: true, cerne: 0, epais: 6 }); t.grave(disque(c.cx + c.w * .1, c.y + c.h * .42, c.w * .29), { ferme: true, fond: OCRE[1], clair: CRAIE[3], tenu: true }); t.forme([[c.x, c.sol - 1], [c.cx, c.sol - 5], [c.x + c.w, c.sol], [c.x + c.w, c.y + c.h, 1], [c.x, c.y + c.h, 1]], ROUGE, { t: .4, sens: .1 }); },
    vie: { poses: 20, ips: 10, dessine(t, c, p) { chienAssis(t, c.cx - 8 * c.k, c.sol + 1, { k: c.k * .78, queue: .4 + .5 * Math.sin(p * T2 * 2), oreille: 0 }); } },
  }, { // au lavoir, une femme et ses draps
    fond(t, c) { ciel(t, c, [VERT[0]!, NUIT[1]!, NUIT[2]!, VERT[1]!], (_, y) => .3 + .3 * lisse(c.y, c.sol, y), .05, 6); const y = c.sol - 54 * c.k; for (const x of [c.x + 3, c.x + c.w - 5]) t.trait([[x, c.y + c.h * .1], [x, c.y + c.h]], 5, 5, CRAIE, { t: .36, tenu: true, sens: 1.5, epais: 2 }); t.ligne([[c.x + 4, y], [c.cx, y + 2], [c.x + c.w - 5, y]], SUIE[0]!, { tenu: true }); t.forme([[c.x, c.sol + 1], [c.x + c.w, c.sol + 1], [c.x + c.w, c.y + c.h, 1], [c.x, c.y + c.h, 1]], NUIT, { t: .5, cerne: 0, sens: 0 }); for (const q of [3, 6]) t.grave([[c.x, c.sol + q], [c.cx - 6, c.sol + q - 1], [c.cx + 4, c.sol + q + 1], [c.x + c.w, c.sol + q]], { clair: NUIT[3] }); },
    vie: { poses: 24, ips: 10, dessine(t, c, p) { const y = c.sol - 54 * c.k, v = (k: number) => Math.sin(p * T2 - k) * 2.4; t.forme([[c.cx + 1, y + 1, 1], [c.x + c.w - 8, y + 1, 1], [c.x + c.w - 9 + v(.6), y + 17 * c.k], [c.x + c.w - 8 + v(1.3), y + 36 * c.k, 1], [c.cx + 9 + v(1.5), y + 33 * c.k], [c.cx + 1 + v(1.2), y + 36 * c.k, 1], [c.cx + v(.5), y + 17 * c.k]], CRAIE, { t: .7, tenu: true, sens: 1.5, poil: .3 }); mere(t, c.cx - 10 * c.k, c.sol + 2, { k: c.k, mains: [[13, -50], [15, -55]], vent: v(1) * .5 }); } },
  }, { // l'homme à la cloche, qui fait sa ronde
    fond(t, c) { ciel(t, c, [NUIT[1]!, NUIT[2]!, NUIT[3]!, CRAIE[1]!, CRAIE[2]!], (_, y) => .2 + .6 * lisse(c.y + 4, c.sol, y), .04, 7); pignon(t, c.x - 3, c.w * .4, c.sol - 40 * c.k, c.y + c.h, [SUIE[0]!, SUIE[1]!, SUIE[2]!], .5, [SUIE[0]!, ROUGE[0]!, ROUGE[1]!]); pignon(t, c.x + c.w * .7, c.w * .4, c.sol - 30 * c.k, c.y + c.h, [SUIE[0]!, SUIE[1]!, SUIE[2]!], .6, [SUIE[0]!, ROUGE[0]!, ROUGE[1]!]); t.forme([[c.x, c.sol], [c.x + c.w, c.sol], [c.x + c.w, c.y + c.h, 1], [c.x, c.y + c.h, 1]], OCRE, { t: .5, cerne: 0, sens: 0 }); },
    vie: { poses: 24, ips: 11, dessine(t, c, p) { geantMarche(t, c.cx - 2 * c.k, c.sol + 3, p, { k: c.k * .82 }); } },
  },
];

/** la forme intérieure de la niche, en plein cintre */
const baie = (x: number, y: number, w: number, h: number): Pt[] => { const r = w / 2, a = Math.min(r, h * .42); return [[x, y + h, 1], [x, y + a], [x + r * .29, y + a * .29], [x + r, y], [x + w - r * .29, y + a * .29], [x + w, y + a], [x + w, y + h, 1]]; };
export interface Niche { nom: string; poses: number; ips: number; dessine: (t: Toile, pose: number) => void; w: number; h: number }
/** chaque niche dans sa toile à elle, avec sa marge ; toutes ses poses portent le cadre */
export function niches(): Niche[] {
  return (Object.keys(NICHES) as Format[]).flatMap(format => MOTIFS.slice(0, NICHES[format].n).map((m, rang) => {
    const { w, h, marge: g } = NICHES[format], k = format === 'large' ? .92 : format === 'etroite' ? .78 : .48, c: Cadre = { x: g + 4, y: g + 4, w: w - 8, h: h - 13, k, cx: g + w / 2, sol: g + h - (format === 'petite' ? 15 : 18) }, W = w + g * 2, H = h + g * 2;
    return { nom: `${format}${rang}`, w: W, h: H, poses: m.vie?.poses ?? 1, ips: m.vie?.ips ?? 1, dessine(t, p) {
      // autour, la couleur a débordé ; puis l'embrasure, la scène au fond, le filet d'or et le socle
      t.lavis([SUIE[0]!, SUIE[1]!, ROUGE[0]!, ROUGE[1]!], (x, y) => clamp(1.15 - Math.max(0, g - x, x - (W - 1 - g), g - y, y - (H - 1 - g)) / g * 1.3), (_, y) => .25 + .4 * y / H, { sens: 1.5, graine: 70 + rang }); t.forme(baie(g, g, w, h - 7), OCRE, { t: .5, tenu: true, epais: 2, relief: .3, poil: .5 });
      const q = t.masque(baie(c.x, c.y, c.w, c.h).map(([x, y]) => [x, y] as [number, number]).flatMap((a, i, l) => { const n = l[(i + 1) % l.length]!; return i && i < l.length - 2 ? Array.from({ length: 6 }, (_, k) => [mix(a[0], n[0], k / 6), mix(a[1], n[1], k / 6)] as [number, number]) : [a]; })), dans = (x: number, y: number) => x >= q.x0 && y >= q.y0 && x < q.x0 + q.w && y < q.y0 + q.h && q.m[(y - q.y0) * q.w + x - q.x0] === 1;
      t.cadre = dans; m.fond(t, c); m.vie?.dessine(t, c, p); t.cadre = null; for (let i = 0; i < t.r.length; i++) t.r[i] = t.r[i]! | (dans(i % W, Math.floor(i / W)) ? TENU : 0); // à l'abri dans sa niche, la couleur a tenu
      for (let y = q.y0 - 1; y <= q.y0 + q.h; y++) for (let x = q.x0 - 1; x <= q.x0 + q.w; x++) if (!dans(x, y) && (dans(x + 1, y) || dans(x - 1, y) || dans(x, y + 1) || dans(x, y - 1))) t.px(x, y, OR[(x + y) % 5 ? 0 : 1]!, { tenu: true, g: (x * 5 + y * 3) & 255 });
      // sur le socle, autant d'encoches que son rang
      const S: Pt[] = [[g - 2, g + h - 8, 1], [g + w + 2, g + h - 8, 1], [g + w + 2, g + h, 1], [g - 2, g + h, 1]]; t.forme(S, CRAIE, { t: .5, tenu: true, epais: 2 }); for (let k = 0; k <= rang; k++) { const x = Math.round(g + w / 2 + (k - rang / 2) * 4); for (let j = 0; j < 4; j++) { t.px(x, g + h - 6 + j, SUIE[0]!, { tenu: true, r: 1 }); t.px(x + 1, g + h - 6 + j, CRAIE[3]!, { tenu: true, r: 2 }); } }
    } };
  }));
}

// ── au-dessus des niches ──
const LIVRES: [readonly number[], number, number][] = [[ROUGE, 24, 0], [NUIT, 21, 1], [OCRE, 22, -1]], AUTRES: [readonly number[], number, number][] = [[[SUIE[1]!, ...VERT], 18, 0], [ROUGE, 16, 1], [OCRE, 17, -1], [NUIT, 15, 0]], EPAIS = 5;
const empile = (t: Toile, x: number, y: number, L: typeof LIVRES) => { L.forEach(([r, w, dx], k) => { const X = x + dx - w / 2, Y = y - k * EPAIS; t.forme([[X, Y - EPAIS, 1], [X + w, Y - EPAIS, 1], [X + w, Y, 1], [X, Y, 1]], r, { t: .6, epais: 1, tenu: true, sens: 0 }); t.forme([[X + w - 5, Y - EPAIS + 1, 1], [X + w, Y - EPAIS + 1, 1], [X + w, Y - 1, 1], [X + w - 5, Y - 1, 1]], CRAIE, { t: .7, epais: 1, tenu: true, cerne: 0, relief: 0 }); for (const q of [3, 6]) t.px(X + q, Y - 3, OR[1]!, { tenu: true, g: k * 40 }); }); };
/** Le petit lecteur, assis sur des livres ; `haut` : ce qu'ils font, px. Il tourne une page, et ses jambes n'attendent pas. */
function lecteur(t: Toile, x: number, y: number, haut: number, p: number, plus: (x: number, y: number) => number) {
  const k = .8, { P, f: f0 } = repere(x, y - haut, k, 1, [.7, -.6]), f = { ...f0, plus }, a = p * T2, tourne = lisse(.5, .72, p), leve = Math.sin(Math.PI * tourne), sol = haut / k, E: Pt = [1.5, -14.5];
  const jambe = (ph: number, loin: boolean) => { const j = Math.sin(a * 2 + ph), pied: Pt = sol > 9 ? [11 + 3.4 * j, 8.6 - Math.abs(j) * .8] : [14, sol], g = plie([4, -3], [pied[0], pied[1] - 2], 7.4, 7.4, -1); t.trait(P([[4, -3], g, [pied[0], pied[1] - 2]]), 4.8 * k, 3.6 * k, CRAIE, { ...f, t: loin ? .3 : .62, epais: 2 }); t.forme(P([[pied[0] - 2.5, pied[1] - 3.5], [pied[0] + 2, pied[1] - 3.5], [pied[0] + 5.5, pied[1] - 1.5], [pied[0] + 5.5, pied[1], 1], [pied[0] - 2.5, pied[1], 1]]), SUIE, { ...f, t: .55, epais: 1, cerne: SUIE[0] }); };
  const B: Pt = [16, -7.5], L = (q: readonly Pt[]) => P(place(q, { x: B[0], y: B[1], a: -.2, k: 1.25 })); jambe(2.6, true); brasEnfant(t, P, f, [E[0] + 3, E[1] + 1], [mix(B[0] + 7, B[0] + 1, tourne * (1 - lisse(.78, .95, p))), B[1] - 3 - 7 * leve], ROUGE, k, true); jambe(0, false);
  // la robe, puis le livre ouvert
  t.forme(P([[E[0] - 4, E[1] - 3], [E[0] + 4, E[1] - 3], [E[0] + 6, E[1] + 4], [7, -6], [11.5, -5], [12, 1, 1], [3, 1.5], [-6, 1.5, 1], [-7, -4], [E[0] - 6, E[1] + 5]]), ROUGE, { ...f, t: .56, relief: .4 }); t.grave(P([[E[0], E[1] + 6], [0, -3], [8, -2]]), { clair: ROUGE[3], tenu: true }); t.ligne(P([[11, .4], [3, .8], [-5.4, .6]]), OCRE[3]!, { tenu: true });
  t.trait(L([[-8.5, -3], [0, 1], [8.5, -3]]), 2.6, 2.6, [SUIE[1]!, ...VERT], { ...f, t: .6, epais: 1 }); for (const s of [-1, 1]) t.forme(L([[0, 0, 1], [s * 4.5, -2.6], [s * 8.5, -3.4, 1], [s * 8, -9, 1], [s * 4, -8], [0, -5.4, 1]]), CRAIE, { ...f, t: s < 0 ? .95 : .78, epais: 1 });
  if (leve > .02) { const q = Math.PI * tourne, c = Math.cos(q) * 8, h = -4 - Math.sin(q) * 9; t.forme(L([[0, 0, 1], [c * .6, h * .55 + 1], [c, h + 1, 1], [c * .96, h - 5, 1], [c * .5, h * .6 - 5], [0, -5.4, 1]]), CRAIE, { ...f, t: .9, epais: 1 }); }
  teteEnfant(t, P, f, [E[0] + 3.2, E[1] - 10.4 - .5 * Math.sin(a)], .34 - .16 * leve + .05 * Math.sin(a), .5 * Math.sin(a * 2)); brasEnfant(t, P, f, [E[0] - 1, E[1] + 1], [B[0] - 7, B[1] + .5], ROUGE, k, false);
}
/** Une corniche au-dessus des `n` niches, et là-haut quelqu'un lit à la bougie : un livre par chapitre ouvert, comptés comme les niches. Le corbeau écoute. */
export function dessus(n: number): Partie[] {
  const r = rangees(n), f = NICHES[r[0]!.nom.replace(/\d/, '') as Format], g = f.marge, haut = r.filter(q => q.y === r[0]!.y), x0 = r[0]!.x + g, x1 = haut[haut.length - 1]!.x + g + f.w, y = r[0]!.y + g - 5, X = n > 1 ? 76 : 92, x = X + 14, lus = LIVRES.slice(0, n), autres = AUTRES.slice(0, Math.max(0, n - 3)), C: Pt = [X + 37, y - 11];
  const d = (u: number, v: number) => Math.hypot(u - C[0] + 4, (v - C[1] + 5) * 1.12), eclaire = (u: number, v: number) => .42 * Math.exp(-d(u, v) / 30);
  return [
    { nom: 'corniche', poses: 1, ips: 1, dessine(t) {
      t.lavis([SUIE[1]!, ROUGE[0]!, ROUGE[1]!, ROUGE[2]!, OCRE[1]!, OCRE[2]!, OCRE[3]!], (u, v) => v < y + 2 ? clamp(1.3 - d(u, v) / 36) : 0, (u, v) => 1.02 * Math.exp(-d(u, v) / 27) + .03, { sens: (u, v) => Math.atan2(v - C[1], u - C[0]) + Math.PI / 2, graine: 80, poil: .36 });
      t.forme([[x0 - 3, y, 1], [x1 + 3, y, 1], [x1 + 1, y + 5, 1], [x0 - 1, y + 5, 1]], CRAIE, { t: .5, tenu: true, epais: 2, plus: eclaire }); empile(t, x, y, lus); empile(t, X + 54, y, autres); t.forme([[C[0] - 2, C[1] + 3, 1], [C[0] + 2, C[1] + 3, 1], [C[0] + 2, y, 1], [C[0] - 2, y, 1]], CRAIE, { t: .9, tenu: true, epais: 1 });
    } },
    { nom: 'bougie', poses: 24, ips: 12, dessine(t, p) { const a = p * T2, h = 6.4 + Math.sin(a * 5), u = Math.sin(a * 3) * .9; t.forme([[C[0] - 1.8, C[1] + 1.5], [C[0] - 1.6, C[1] - 1], [C[0] + u, C[1] + 2 - h, 1], [C[0] + 1.8, C[1] - 1], [C[0] + 1.8, C[1] + 1.5]], [OR[1]!, OR[2]!], { t: .8, tenu: true, cerne: 0, relief: 0, phase: () => 60 }); t.px(C[0], C[1] + 2, SUIE[0]!, { tenu: true }); } },
    { nom: 'corbeau', poses: 48, ips: 12, dessine(t, p) { const q = lisse(.52, .6, p) - lisse(.86, .94, p); corbeau(t, X + 54, y - autres.length * EPAIS, { dir: -1, k: .84, tete: Math.round(q * 2 + (p > .2 && p < .24 ? -1 : 0)) }); } },
    { nom: 'lecteur', poses: 60, ips: 12, dessine(t, p) { lecteur(t, x - 4, y, lus.length * EPAIS, p, eclaire); } },
  ];
}
