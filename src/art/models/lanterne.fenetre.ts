/**
 * LA LUMIÈRE DE LA FENÊTRE : une lanterne à toit, peinte au pixel, qui pend de la main. Ses voxels ne servent qu'à son ombre.
 * `PRISE` dit par où la main la tient, en px depuis le milieu de son pied : x vers elle (négatif), z la hauteur sur le mur où est son ombre (2 px plus loin que l'objet) ; et `flamme`, la hauteur du milieu de la flamme.
 */
import type { Frame, VoxelModel } from '../../core/types';
import { Sculpt, type P3 } from './sculpt';

export const PRISE = { x: 2, z: 13, flamme: 8 } as const;
/** Ce que le lieu en fait vivre : de combien elle penche (px au bout), quelle flamme. */
export const vie = { penche: 0, flamme: 0, /** 1 : elle brûle bien ; sous .7, elle se couche */ force: 1 };

// ───────────────────────── PEINT AU PIXEL ─────────────────────────
type Encre = readonly [r: number, g: number, b: number, /** 0..1 : clair de soi-même */ luit?: number, /** 1 : face tournée vers nous ; -1 : elle tourne le dos à la flamme, et reste sombre contre la pièce éclairée */ dos?: number];
const T: Record<string, Encre> = {
  k: [10, 8, 22, 0, -1], i: [26, 19, 36, 0, -1], h: [118, 62, 44, .3, -1], // fer : sombre, et son arête que la flamme accroche
  w: [255, 244, 212, .9, -1], c: [244, 212, 158, .7, -1], C: [168, 104, 72, .4, -1], // cire
  a: [214, 104, 40, .7, -1], A: [250, 158, 66, .9, -1], // carreau où la flamme donne
  o: [226, 74, 22, 1, -1], y: [255, 178, 62, 1, -1], W: [255, 252, 232, 1, -1], u: [96, 92, 176, .7, -1], // flamme, son pied bleu
};
const FROID: Record<string, Encre> = { h: [86, 70, 92], w: [196, 184, 186], c: [164, 148, 158], C: [112, 98, 118], a: [30, 34, 62], A: [38, 44, 74], k: [22, 18, 38], i: [48, 40, 62] };
/** Quatre fois la même flamme, qui respire : la pointe va et vient, le pied ne bouge pas. */
const FLAMMES = [
  ['..o..', '..o..', '.oyo.', '.yWo.', 'oyWyo', 'oWWyo', '.yWy.', '..u..'],
  ['.....', '...o.', '..oo.', '.oyyo', '.yWyo', 'oyWWo', '.yWy.', '..u..'],
  ['..o..', '..o..', '..oo.', '.oyo.', '.yWyo', 'oyWWo', '.yWy.', '..u..'],
  ['.....', '.o...', '.oo..', 'oyyo.', 'oyWy.', 'oWWyo', '.yWy.', '..u..'],
  // on souffle dessus
  ['.....', '.....', '.....', '.....', '...oo', '..oyo', '.oWy.', '..u..'],
];
interface Dessin { corps: string[]; /** là où sa main passe devant : son ombre s'y pose, comme sur un drap */ devant: (x: number, y: number) => boolean; /** colonne du milieu ; ligne, depuis le haut, du pied de la flamme */ axe: number; feu: number; /** lignes sous le pied : le bord de la base vient vers nous */ bas: number; /** ligne de la main : ce qui pend tourne autour */ main: number }
const image = new Map<string, Frame>();
function peindre(lit: boolean, part?: 'corps' | 'prise'): Frame {
  const d = DESSIN, n = !lit ? 0 : vie.force < .7 ? 4 : Math.floor(vie.flamme) % 4, inc = Math.round(vie.penche), cle = `${lit ? n : '-'}${inc}${part}`; let f = image.get(cle); if (f) return f;
  const h = d.corps.length, large = d.corps[0]!.length, M = 6, w = large + M * 2, px = () => ({ w, h, data: new Uint8ClampedArray(w * h * 4) }), s = { albedo: px(), geo: px(), mat: px() };
  const point = (x: number, y: number, c: string) => {
    const e = (lit ? T : FROID[c] ? FROID : T)[c], main = d.devant(x, y), k = part === 'prise' ? .5 : 1; if (!e || y < 0 || y >= h || (part && main !== (part === 'prise'))) return; const X = x + M + (y > d.main ? Math.round(inc * (y - d.main) / (h - 1 - d.main)) : 0), q = (y * w + X) * 4; if (X < 0 || X >= w) return;
    s.albedo.data.set([e[0] * k, e[1] * k, e[2] * k, 255], q); s.geo.data.set([128, 128 + (lit ? (e[4] ?? 0) * 118 : 20), Math.max(0, h - 1 - y - d.bas), 255], q); s.mat.data.set([(lit ? e[3] ?? 0 : 0) * 255 * k, 0, main ? 255 : 0, 255], q);
  };
  d.corps.forEach((l, y) => { for (let x = 0; x < l.length; x++) point(x, y, l[x]!); });
  if (lit) FLAMMES[n]!.forEach((l, j) => { for (let x = 0; x < l.length; x++) point(d.axe - 2 + x, d.feu - FLAMMES[n]!.length + 1 + j, l[x]!); });
  image.set(cle, f = { surface: s, ax: d.axe + M, ay: h - 1 - d.bas }); return f;
}
/** La lanterne : un toit, une cage, un anneau. Elle pend de la main. */
const DESSIN: Dessin = {
  corps: [
    '.....hhhhh.....',
    '....hk...ih....',
    '....h.....h....',
    '....ik...ki....',
    '.....ikkki.....',
    '......hik......',
    '....hhiiikk....',
    '..hhiiiiiikkk..',
    '.hhhhhhhhhhhhh.',
    '..kkkkkkkkkkk..',
    '..iaaaAAAaaak..',
    '..iaaAAAAAaak..',
    '..iaaAAAAAaak..',
    '..iaaAAAAAaak..',
    '..iaaAAAAAaak..',
    '..iaaaAAAaaak..',
    '..iaaawcCaaak..',
    '..iaaawcCaaak..',
    '..hhhhhhhhhhh..',
    '.iiiiiiiiiiiii.',
    '.kkkkkkkkkkkkk.',
  ],
  devant: (x, y) => y < 5, axe: 7, feu: 16, bas: 3, main: 1,
};

// ───────────────────────── SA FORME, POUR SON OMBRE ─────────────────────────
/** Fer noirci : assez sombre pour garder sa forme contre une pièce éclairée. */
const FER = '040309 08070f 0f0c18 1a1520 2e2228 5a4038', CIRE = '4a3034 785444 a88060 ccac84 e8d4b0 f8ecd4', FEU = 'ff7a24 ffb040 ffe48c fff8d0';

/** LA LANTERNE. Une cage de fer à quatre montants, un petit toit, un anneau : on la prend par le haut, et elle pend. */
function lanterne(lit: boolean): VoxelModel {
  const s = new Sculpt('lampe_fenetre', 107), fer = s.material(FER, { grain: .08, wear: .4, dirt: .2 }), cire = s.material(CIRE, { grain: .04, wear: 0, dirt: .1 }), lueur = s.material(lit ? 'c86430 f09848 ffcc78' : '1c1c38 2c3050 4c5470', lit ? { emissive: .55, grain: .04, wear: 0, dirt: 0 } : { grain: .1, wear: 0, dirt: 0 });
  s.box([-6, -4.5, 0], [6, 4.5, 1.4], fer, .7); s.box([-5, -3.6, 1], [5, 3.6, 2.4], fer, .3);
  s.box([-4.4, -3.6, 2], [4.4, -2.6, 11], lueur, .5);
  for (const x of [-1, 1]) for (const y of [-1, 1]) s.box([x > 0 ? 4 : -5, y > 0 ? 2.6 : -3.8, 2], [x > 0 ? 5 : -4, y > 0 ? 3.8 : -2.6, 11.4], fer, y > 0 ? .56 : .3);
  s.fill([-8, -6, 11], [8, 6, 16], fer, (u, v, w) => { const k = 7 - (w - 11) * 1.3; return Math.abs(u) < k && Math.abs(v) < k * .7 ? w < 12 ? .84 : .4 + (u < -1 ? .2 : 0) : -1; });
  s.lathe(0, 0, 15, 17.4, w => w < 16.6 ? 1.2 : 1.8, fer, .6);
  const anneau: P3[] = []; for (let i = 0; i <= 16; i++) { const a = i / 16 * Math.PI * 2; anneau.push([Math.cos(a) * 3, 0, 20.6 + Math.sin(a) * 3]); } s.tube(anneau, .55, fer, .66);
  s.lathe(0, 0, 2, 5, () => 1.7, cire, .7);
  return meche(s, lit, 5, .9);
}

/** La mèche, et ce qui brûle dessus. */
function meche(s: Sculpt, lit: boolean, z: number, v0: number): VoxelModel {
  s.lathe(0, v0, z, z + 1.6, () => .8, s.material(lit ? 'ff9030 ffd070' : '0d0b1e 2a2030', lit ? { emissive: 1 } : {}), .3);
  if (lit) s.lathe(0, v0, z + .8, z + 7, w => { const k = (w - z - .8) / 6.2; return k < .3 ? 1.1 + k * 3 : 2 * Math.sqrt(Math.max(0, (1 - k) / .7)); }, s.material(FEU, { emissive: 1, grain: 0, wear: 0, dirt: 0 }), (u, v, w) => w < z + 2 ? .1 : w < z + 4.6 ? .95 : .6);
  return s.build();
}

export const lumiere = (lit: boolean): VoxelModel => ({ ...lanterne(lit), peint: () => peindre(lit) });
/** Son portrait à cet instant, en deux morceaux : le corps, et ce que sa main tient (peint dans le plan du mur : l'ombre des doigts s'y pose). */
export const portrait = (lit: boolean, part: 'corps' | 'prise'): Frame => peindre(lit, part);
