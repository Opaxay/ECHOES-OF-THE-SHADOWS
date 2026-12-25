/**
 * Les affaires des hommes : un chapeau au crochet, des souliers sous le lit. Aucun n'est pareil : c'est tout ce qui les distingue encore.
 * Chiffres = tons de la matière principale (0 à 7), lettres a..h = tons de la seconde.
 */
import type { Mat } from '../paint/kit';
import { M, noise, type Pinceau } from './dortoir.pinceaux';

interface Dessin { a: Mat; b: Mat; r: readonly string[]; /** colonne accrochée */ c: number }
export const CHAPEAUX: readonly Dessin[] = [
  { a: M.paille, b: M.laineRouille, c: 9, r: ['.......4554.......', '......456654......', '.....45666654.....', '.....45666553.....', '.....bbcddcba.....', '..3445666665543...', '.445566677665554..', '34445555555554433.', '..122222222222211.'] },
  { a: M.feutre, b: M.laineBleue, c: 7, r: ['....45..455...', '....5654566...', '...45665665...', '...456666653..', '...45566553...', '...abbccbaa...', '.344555555433.', '34455555554432', '..11222222211.'] },
  { a: M.feutre, b: M.raie, c: 7, r: ['...45555554...', '...45666543...', '...45665543...', '...45665443...', '...45665443...', '...45665443...', '...bccddcba...', '.334455544332.', '34455555554332', '..11222222111.'] },
  { a: M.laineBleue, b: M.cuir, c: 8, r: ['.......45.......', '.....4566654....', '...455666665543.', '..45556666655543', '..34455555554432', '...2334444433...', '....bccddcba....'] },
  { a: M.laine, b: M.feutre, c: 8, r: ['.....4556654....', '...45566666554..', '..4455666665554.', '..3445556655443.', '..2233444443322.', '.cdddcb.........', 'bcccb...........'] },
  { a: M.laineRouille, b: M.lin, c: 6, r: ['....ded....', '....dfe....', '...45654...', '..4566654..', '..4565654..', '.456656554.', '.455656543.', '.cdeeeedcb.', '.bcdeedcba.'] },
  { a: M.lin, b: M.raie, c: 7, r: ['...4556654...', '..456677665..', '.45667776655.', '.45667766654.', '..445666554..', '...4556544...', '...4456544...', '...3456543...', '...bcddcba...'] },
  { a: M.feutre, b: M.paille, c: 8, r: ['........de......', '.......ded......', '...4555ee4......', '..45666d654.....', '..4566666543....', '4.4555555543..4.', '55334455444335 5', '.45555555555554.', '..112222222211..'] },
  { a: M.cuir, b: M.feutre, c: 8, r: ['.......44.......', '......4564......', '......45654.....', '.....456654.....', '.....4566543....', '....45666543....', '....bccddcba....', '.3445555555433..', '344555555554432.', '..11222222211...'] },
  { a: M.paille, b: M.laineBleue, c: 8, r: ['....45666654....', '....56777665....', '....45666654....', '....bccddcba....', '3455666666655443', '.33444444444332.', '...1122222211...'] },
  { a: M.lin, b: M.lin, c: 6, r: ['....45554...', '..456666654.', '.45667766654', '.4566666555.', '.34455555443', '..2.3443.32.', '....45.....2', '....3.......'] },
  { a: M.cuir, b: M.bronzeNu, c: 6, r: ['....4554....', '..45666554..', '..45666554..', '.4556665543.', '.dedddddcdc.', '.45566655443', '.45.....554.', '.44......43.', '..3......3..'] },
  { a: M.laine, b: M.laineRouille, c: 8, r: ['.....34.........', '....45654454....', '....45666554....', '...455666554....', '...4555665543...', '...bccdddcba....', '..3445555554332.', '.44555455555443.', '.33..1222221..32'] },
  { a: M.laineBleue, b: M.bronzeNu, c: 7, r: ['...45566554...', '..4556666554..', '..3455565543..', '..aabbccbbaa..', '..44556655443.', '..455fe655443.', '...1223332211.', '.122233332....'] },
];
export const SOULIERS: readonly Dessin[] = [
  { a: M.cuir, b: M.lin, c: 0, r: ['.4554....4554..', '.45c5....45c5..', '.45c54...45c54.', '.455665..455665', '.122222..122222'] },
  { a: M.boisGris, b: M.boisGris, c: 0, r: ['...4555...4555..', '.455666..455666.', '4555667 4555667.', '.122233..122233.'] },
  { a: M.feutre, b: M.cuir, c: 0, r: ['.cddc....cddc..', '.4564....4564..', '.4564....4564..', '.4564....4564..', '.45654...45654.', '.455667..455667', '.111122..111122'] },
  { a: M.cuir, b: M.cuir, c: 0, r: ['..4.45....4.45..', '.4455566.4455566', '.1222222.1222222'] },
  { a: M.laineRouille, b: M.raie, c: 0, r: ['.ccd.....ccd...', '.45554...45554.', '.455665..455665', '.122222..122222'] },
  { a: M.feutre, b: M.bronzeNu, c: 0, r: ['.445......445...', '.4555fe...4555fe', '.4555667..455566', '.1.11122..1.1112'] },
  { a: M.cuir, b: M.feutre, c: 0, r: ['.4554....4554..', '.4654....4654..', '.4654....4654..', '.45654...45654.', '.456665..456665', 'bbccccb.bbccccb'] },
  { a: M.laine, b: M.lin, c: 0, r: ['.4d54....4d54..', '.4d54....4d54..', '.4d554...4d554.', '.455665..455665', '.122222..122222'] },
];
/** Très petits, à côté de ceux d'un homme : il y en avait un qui avait un enfant. */
export const PETITS_SOULIERS: Dessin = { a: M.laineRouille, b: M.lin, c: 0, r: ['.45...45..', '.455..455.', '.112..112.'] };

/** Pose un dessin debout, pied à la hauteur z0. Le relief se déduit de la silhouette : bombé en travers, éclairé par le dessus. */
export function poser(d: Pinceau, s: Dessin, x: number, y: number, z0: number, o: { flip?: boolean; wet?: number } = {}) {
  const H = s.r.length; s.r.forEach((row, j) => {
    const a = row.search(/[^. ]/), b = row.length - [...row].reverse().findIndex(c => c !== '.' && c !== ' ') - 1; if (a < 0) return;
    for (let i = a; i <= b; i++) {
      const c = row[i]!; if (c === '.' || c === ' ') continue; const second = c >= 'a', t = (second ? c.charCodeAt(0) - 97 : +c) / 7, X = o.flip ? s.r[0]!.length - 1 - i : i, u = ((i - a + .5) / (b - a + 1) - .5) * 2, z = z0 + H - j, haut = !s.r[j - 1] || (s.r[j - 1]![i] ?? '.') === '.';
      const m = second ? s.b : s.a; d.put(x + X, y - z, o.wet ? { ...m, wet: o.wet } : m, t, (o.flip ? -u : u) * .55, haut ? .7 : .12, z);
    }
  });
}
/** Éteignoir : cloche de bronze tournée. `r` : rayon de la lèvre, `h` : hauteur. Les filets sont de vraies arêtes. */
export function cloche(d: Pinceau, x: number, y: number, z0: number, r: number, h: number, m: Mat, o: { t?: number; anneau?: boolean; seed?: number } = {}) {
  const prof = Array.from({ length: h }, (_, k) => { const v = k / (h - 1); return Math.max(1, r * (v < .1 ? 1 : v < .2 ? .9 : .84 - .3 * Math.pow((v - .2) / .8, 1.5) - (v > .86 ? (v - .86) * 2.1 : 0))); });
  // colonne par colonne : quand le bronze se resserre d'un coup, le pixel sauté se comble
  for (let i = -Math.floor(r); i <= Math.floor(r); i++) {
    let bas = Infinity; for (let k = 0; k < h; k++) {
      const q = prof[k]!; if (Math.abs(i) > Math.floor(q)) continue; const v = k / (h - 1), u = i / (q + .6), sy = Math.round(Math.sqrt(1 - u * u) * q * .5) - z0 - k - 1, filet = k === Math.round(h * .1) || k === Math.round(h * .62) || k === Math.round(h * .68);
      const t = (o.t ?? .46) - u * .26 - u * u * .12 + (Math.abs(u + .42) < .14 ? .16 : 0) + (v < .1 ? .12 : 0) - (filet ? .24 : 0) + (noise(i * .5, k * .4, o.seed ?? 1) > .74 ? .09 : 0);
      for (let Y = bas < Infinity ? Math.max(sy, bas - 1) : sy; Y >= sy; Y--) d.put(x + i, y + Y, m, t, u * .92, filet ? -.55 : v > .86 ? .7 : .14, z0 + k + 1); bas = Math.min(bas, sy);
    }
  }
  if (o.anneau !== false) { const z = z0 + h; for (const [i, k] of [[-1, 1], [1, 1], [-2, 2], [2, 2], [-1, 3], [0, 4], [1, 3]] as const) d.put(x + i, y - z - k, m, .5 - i * .08, i * .3, .3, z + k); }
}
