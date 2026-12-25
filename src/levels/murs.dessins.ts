/** Petites images de l'autre côté : une fenêtre encore ouverte, la grille, deux personnes qui tendent la main. */
import type { Frame, RGB } from '../core/types';
import { image } from './puits.dessins';
import { PLAN as P } from './murs.room';
import type { Croisee } from './murs.room';

const bruit = (a: number, b: number) => { const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5; return s - Math.floor(s); };
const BOIS: Record<Croisee['bois'], readonly [RGB, RGB, RGB]> = { bleu: [[34, 48, 80], [62, 88, 126], [108, 138, 170]], rouge: [[66, 26, 46], [126, 52, 62], [186, 92, 72]], brun: [[62, 36, 66], [112, 66, 80], [164, 110, 88]], vert: [[30, 56, 66], [52, 88, 84], [92, 136, 98]] };
/** Une fenêtre : `o` 1 grande ouverte, une lampe et une tête derrière ; .5 les battants reviennent ; .2 un filet de jour entre les deux ; `noire` : ouverte, et plus rien derrière. */
export function fenetre(c: Croisee, o: number, tete: boolean, noire = false): Frame {
  const l = c.x1 - c.x0, h = c.z1 - c.z0, m = Math.ceil(l / 2), W = l + 2 * m + 1, vu = Math.round(l / 2 * (1 - o)), plis = Math.max(2, Math.round(m * (.4 + .5 * (o === 1 ? 1 : .3)))), B = BOIS[c.bois];
  return image(W, h, (X, z) => {
    const x = X - m; if (x < 0 || x >= l) { if (o < .5) return null; const u = x < 0 ? -1 - x : x - l; if (u >= plis) return null; return { c: B[u % 4 === 3 || z % 9 === 4 ? 0 : z > h - 3 ? 2 : 1], nx: x < 0 ? -.4 : .4 }; }
    const b = Math.min(x, l - 1 - x); if (b < vu) return { c: B[(b % 4 === 0 ? 0 : z === h - 1 ? 0 : 1)] };
    if (noire) return { c: Math.abs(x - l / 2 + .5) < 1 ? [40, 26, 44] : [14, 10, 26] }; if (Math.abs(x - l / 2 + .5) < 1 && o > .5) return { c: [70, 36, 40], e: .1 }; if (tete && o > .3) { const u = x - l * .34, v = z - 7; if (u * u + v * v < 16 || (z < 5 && Math.abs(u) < 5.5)) return { c: Math.abs(v) < 1 && (Math.abs(u - 1.5) < 1 || Math.abs(u + 1.5) < 1) ? [98, 200, 214] : [22, 14, 34], e: Math.abs(v) < 1 ? .5 : 0 }; }
    const d = 1 - Math.hypot((x - l * .6) / l, (z - h * .45) / h) * .9; return { c: [255, 150 + 70 * d + (z % 2) * 6, 60 + 80 * d], e: .3 + .55 * d };
  });
}

const G = P.gradins.grille, LG = G.demi * 2 + 2;
/** La grille à deux battants : 1 fermée .. 0 ouverte. Cintrée, une pointe au bout de chaque barreau. */
export const GRILLE: readonly Frame[] = [0, .2, .45, .75, 1].map(f => image(LG + 1, G.h + 8, (X, z) => {
  const u = Math.min(X, LG - X), large = Math.max(3, Math.round(G.demi * f)); if (u > large) return null; const v = u / large * G.demi, bas = Math.round((1 - f) * 3), top = G.h - 9 + Math.sin(v / G.demi * Math.PI / 2) * 7, zz = z + bas * (u / large);
  const barre = f > .3 ? Math.round(v) % 7 === 0 && Math.abs(v - Math.round(v / 7) * 7) < .7 : u % 2 === 0, cadre = u < 2 || u > large - 1.5, rail = Math.abs(zz - 7) < 1.2 || Math.abs(zz - 25) < 1.2 || Math.abs(zz - top) < 1.3;
  if (zz < 2 || zz > top + (barre || cadre ? 6 : 1) || !(barre || cadre || rail)) return null; const c = bruit(X, z) > .8 ? 12 : 0; return { c: rail ? [92 + c, 84 + c, 96] : [66 + c, 62 + c, 80], nx: cadre ? .3 : 0 };
}));

// ── deux personnes à genoux au bord, un bras tendu : chacune vit dans son repère (u : vers l'autre rive, z : hauteur) ──
type P2 = readonly [number, number];
const pres = (u: number, z: number, a: P2, b: P2, ra: number, rb: number) => { const ex = b[0] - a[0], ez = b[1] - a[1], t = Math.max(0, Math.min(1, ((u - a[0]) * ex + (z - a[1]) * ez) / (ex * ex + ez * ez || 1))); return Math.hypot(u - a[0] - ex * t, z - a[1] - ez * t) < ra + (rb - ra) * t; };
const mele = (a: P2, b: P2, k: number): P2 => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k];
/** Au bout du bras tendu, le bout des doigts est ici ; `replie` : la main est rentrée contre la poitrine. */
export const ALLONGE = 40;
export const bout = (tendu: number) => 17 + (ALLONGE - 17) * tendu;
function corps(u: number, z: number, qui: 0 | 1, k: number, oeil: number): 0 | 1 | 2 {
  const main = mele([13, 13], [35.5, 9], k), coude = mele([9, 9], [24, 14.5], k), tete: P2 = mele([12, 30], [17.5, 26.5], k), ep = mele([7, 22], [11.5, 20.5], k);
  if (Math.hypot(u - tete[0] - 2.6, z - tete[1] - .4) < oeil || Math.hypot(u - tete[0] + .4, z - tete[1] - .4) < oeil) return 2;
  if (Math.hypot(u - tete[0], z - tete[1]) < 4.8 || pres(u, z, ep, coude, 3, 2.5) || pres(u, z, coude, main, 2.5, 1.9)) return 1;
  if (qui === 0 && (pres(u, z, [tete[0] - 9, tete[1] + 4.6], [tete[0] + 9, tete[1] + 3.2], 1.1, 1.1) || pres(u, z, [tete[0] - 1, tete[1] + 5], [tete[0], tete[1] + 9], 5, 4.2))) return 1; // un chapeau
  if (qui === 1 && (pres(u, z, [tete[0] - 1, tete[1] + 1.4], [tete[0] - 5, tete[1] - 8], 5.4, 4.4))) return 1; // un fichu
  for (const [a, b] of [[4, 2.2], [4.6, .4], [4.2, -1.4], [2, -3]] as const) if (pres(u, z, main, [main[0] + a * (.55 + .45 * k), main[1] + b], 1, .7)) return 1;
  return pres(u, z, [-2, 9], ep, 7, 5) || pres(u, z, [-4, 2], [9, 2], 3, 2.6) || pres(u, z, [-3, 8], [8, 7], 4.4, 3.4) || pres(u, z, [8, 7], [9, 1], 3.2, 2.4) || (qui === 1 && z < 9 && u > -9 + z * .3 && u < 9) ? 1 : 0;
}
const NOIR: RGB = [6, 4, 14], OEIL: RGB = [98, 200, 214], CACHE = new Map<string, Frame>();
/** Son ombre, grandie `k` fois par une lampe à 10 px du sol : la main reste à la même hauteur, la tête monte. Origine : ses genoux, au sol. */
export function tendue(qui: 0 | 1, k: number, tendu: number): Frame {
  k = Math.round(k * 24) / 24; tendu = Math.round(tendu * 12) / 12; const id = `${qui}:${k}:${tendu}`; let f = CACHE.get(id); if (f) return f; if (CACHE.size > 160) CACHE.clear();
  const s = qui ? -1 : 1, w = Math.ceil(44 * k) * 2 + 1, h = Math.ceil(10 + 34 * k); f = image(w, h, (X, z) => { const c = corps((X - (w >> 1)) * s / k, 10 + (z - 10) / k, qui, tendu, 1.25 / k); return c ? { c: c === 2 ? OEIL : NOIR, e: c === 2 ? .75 : 0 } : null; }); CACHE.set(id, f); return f;
}
const F = P.fosse, LP = F.x1 - F.x0;
/** Le bras de l'autre rive : à peine moins noir, pour qu'on voie qu'ils sont deux. */
const NOIR2: RGB = [44, 40, 96];
/** Le chemin que font les deux bras une fois les mains prises : il gagne les deux rives depuis l'endroit où elles se sont touchées. `k` 0..1. */
export function chemin(mi: number, k: number): Frame {
  const h = P.pont.y1 - P.pont.y0 + 5, w = LP + 9, m = (h - 1) / 2, R = h / 6; return image(w, h, (X, z) => {
    const x = X - 4 + F.x0, u = x - mi, d = Math.abs(u), max = (u < 0 ? mi - F.x0 : F.x1 - mi) + 6; if (d > max * k * 1.12) return null;
    // deux avant-bras qui s'amincissent au poignet ; puis les mains : les quatre doigts de l'une passent entre les quatre doigts de l'autre
    const v = z - m, i = Math.floor(z / R), fz = z / R - i, gauche = i % 2 === 0, bras = m * (d < 25 ? 1 - .1 * Math.max(0, (d - 18) / 7) : d < 34 ? .74 : .74 + .26 * Math.min(1, (d - 34) / 22)); if (Math.abs(v) > bras + (bruit(X >> 1, v > 0 ? 1 : 2) > .7 ? .5 : 0)) return null;
    const ourlet = d > 37 && d < 39; if (d >= 17) return { c: (u > 0) !== ourlet ? NOIR2 : NOIR };
    const long = 11 + [0, 3, 3, 4, 2, 1][i % 6]! - (fz < .24 || fz > .8 ? 2 : 0); return { c: (gauche ? u < long : u < -long) ? NOIR : NOIR2 };
  });
}

/** Le corbeau qui s'éloigne au-dessus des toits : plus il est loin, moins on en voit, et plus il est noir. `large` : d'un bout d'aile à l'autre, px ; `aile` -1 basse .. 1 haute. */
const loins = new Map<string, Frame>();
export function auLoin(large: number, aile: number): Frame {
  const S = Math.max(3, Math.round(large)), a = Math.round(aile * 4) / 4, cle = `${S} ${a}`, deja = loins.get(cle); if (deja) return deja;
  const m = S / 2, H = Math.ceil(S * .5) + 2, corps = Math.max(.6, S * .085), pres = Math.min(1, Math.max(0, (S - 6) / 12)), teinte = (c: RGB): RGB => [20 + (c[0] - 20) * pres, 15 + (c[1] - 15) * pres, 32 + (c[2] - 32) * pres];
  const f = image(S + 2, H * 2, (x, z) => {
    const u = (x - S / 2 - .5) / m, v = z - H, k = Math.abs(u), pli = k < .45 ? k * .8 : .36 + (k - .45) * .45, axe = a * pli * m, plume = Math.max(.7, S * .13 * (1 - k * .7)), aileVue = k <= 1 && Math.abs(v - axe) < plume, tronc = Math.hypot(u * m / 2.1, v) < corps;
    return aileVue || tronc ? { c: teinte(aileVue && v > axe + plume * .2 ? [92, 80, 128] : [54, 46, 84]), e: .2 * pres } : null;
  }); f.ay = H - 1; loins.set(cle, f); return f;
}
/** Et posé là-haut, sur la cheminée : quatre points qui tournent la tête. */
export const POSE_LOIN: readonly Frame[] = [['.##.', '####', '.##.', '.#..'], ['##..', '####', '.###', '.#..']].map(l => { const f = image(4, 4, (x, z) => (l[3 - z]![x] === '#' ? { c: [16, 12, 26] } : null)); f.ax = 1; return f; });
