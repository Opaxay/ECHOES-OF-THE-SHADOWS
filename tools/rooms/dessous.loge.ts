/** La loge du montreur, et son affiche : ce qui est petit, peint à la main, et qui raconte. Cotes : src/levels/dessous.room.ts. */
import { DESSOUS_GEO as G } from '../../src/levels/dessous.room';
import { hex } from '../paint/kit';
import type { Mat } from '../paint/kit';
import { M, corde, mat } from './coulisses.bric';
import { Deco, fbm, grain, noise, smooth } from './seuil.brushes';

const N = G.nord, NUIT = mat('0c1030 16204c 283a74 4a64a0 88a4c4 d0dce0', { dither: .3 }), VERRE = mat('0e1428 182440 283c5c 42607c 7096a0 b8d0c8', { dither: .5 }), PLUME = mat('05060e 0c0e1e 1a2036 344058', { dither: 0 });

/**
 * L'affiche : un géant à tête de cloche, une aile levée ; l'autre, il l'a posée par-dessus le vide, et des enfants passent dessus.
 * C'est le mode d'emploi de la fosse, et personne ne le dit.
 */
export function affiche(d: Deco) {
  const { x0, x1, z0, z1 } = G.affiche, W = x1 - x0, H = z1 - z0, y = N + 1, CX = 21, SOL = 18, papier = M.lin;
  // l'aile posée : du haut de l'épaule jusqu'à l'autre bord, un arc qui se couche
  const pente = (u: number) => { const k = (u - 25) / 25; return SOL + 26 * (1 - k) ** 1.7; };
  const peint = (u: number, v: number): { m: Mat; t: number } => {
    const b = Math.min(u, W - 1 - u, v, H - 1 - v); if (b < 3) return { m: papier, t: .74 }; if (b === 3) return { m: M.velours, t: .66 };
    const x = u - CX, a = Math.abs(x), z = v - SOL;
    // la cloche, ses paupières baissées, son sourire
    if (z > 33 && z < 46) { const q = z - 34, l = q < 2 ? 7.6 : q < 9 ? 6.2 - (q - 2) * .12 : 3.2; if (a < l) { if (z === 39 && (a > 1.4 && a < 4.4)) return { m: M.suie, t: .2 }; if (z === 36 && a < 1.8) return { m: M.velours, t: .5 }; return { m: M.or, t: q < 2 ? .9 : .72 - x * .02 }; } }
    // son cercle d'or, derrière la tête : c'est à lui qu'on reconnaît un ange
    { const q = Math.hypot(x, z - 40); if (z > 32 && Math.abs(q - 9.8) < .9) return { m: M.or, t: 1 }; if (z > 32 && q > 11.6 && q < 13.4 && Math.abs(((Math.atan2(x, z - 40) * 12 / (2 * Math.PI) + 12.5) % 1) - .5) < .16) return { m: M.or, t: .8 }; }
    // la robe, la lampe sur le coeur
    if (z >= 0 && z <= 33) { if (Math.hypot(x, z - 22) < 2.3) return { m: M.or, t: 1 }; const l = z > 28 ? 6.8 - (z - 28) * .5 : 5.4 + (28 - z) * .11; if (a < l) return { m: M.lin, t: .66 - (Math.abs(x) % 3 < 1 ? .16 : 0) - (a > l - 1.2 ? .2 : 0) }; }
    // trois enfants sur l'aile, le premier bras en l'air ; celui du milieu a un chapeau trop grand et sa plume
    for (const [e, m, bras] of [[31, M.velours, 0], [38, M.sarcelle, 0], [45, M.or, 1]] as const) { const p = Math.round(pente(e)) + 1, q = v - p, c = Math.abs(u - e); if (e === 38 && (q === 8 && c < 3.4 || (q === 9 || q === 10) && c < 1.8)) return { m: M.velours, t: q === 9 ? .8 : .5 }; if (e === 38 && (u === e + 2 && (q === 9 || q === 10) || u === e + 3 && (q === 10 || q === 11) || u === e + 4 && q === 11)) return { m: M.lin, t: .95 }; if (q >= 0 && q < 6 && c < (q < 4 ? 2.4 : 1.6)) return { m, t: q < 1 ? .3 : .66 }; if (q >= 6 && q < 9 && c < 1.8) return { m: q > 7.5 ? M.suie : M.rose, t: q > 7.5 ? .3 : .8 }; if (bras && u === e + 3 && q > 4 && q < 10) return { m: M.rose, t: .8 }; }
    // l'aile posée : cinq rangs de plumes
    if (u >= 25 && u < 51) { const p = pente(u), q = p - v, ep = 11 - (u - 25) * .26 - ((u % 4) === 0 ? 1.6 : 0); if (q >= -.5 && q < ep) return { m: q < 1.4 ? M.or : M.lin, t: q < 1.4 ? .85 : .72 - ((u + (q | 0)) % 4 === 0 ? .26 : 0) }; }
    // l'aile levée
    if (u < CX - 3) { const k = (CX - 3 - u) / 14, haut = SOL + 30 + 27 * Math.sin(Math.min(1, k * 1.25) * 1.5) - Math.max(0, k - .8) * 26, bas = SOL + 22 + k * 13 - (u % 3 === 0 ? 0 : 2.6), rang2 = haut - 9 - (u % 3 === 0 ? 1.6 : 0); if (k < 1.02 && v < haut && v > bas) return { m: v > haut - 1.6 ? M.or : M.lin, t: v > haut - 1.6 ? .9 : Math.abs(v - rang2) < .8 ? .42 : .78 - (u % 3 === 0 ? .3 : 0) }; }
    // deux bords, et rien entre eux
    if (v < SOL) return u > CX + 8 && u < 47 ? { m: M.suie, t: .06 } : { m: M.sapin, t: v === SOL - 1 ? .72 : .4 + (noise(u, v, 3) - .5) * .2 };
    const e = noise(u * 3.1, v * 2.7, 77); return e > .955 ? { m: M.or, t: .9 } : { m: NUIT, t: .4 + (1 - v / H) * .3 + (noise(u * .4, v * .4, 5) - .5) * .1 };
  };
  d.face(y, x0, x1, z0, z1, papier, (x, z) => {
    const u = x - x0, v = z - z0 - 1; if (u > W - 9 && v < 8 && (W - u) + v < 9 + noise(u, v, 4) * 2) return null; const p = peint(u, v), pli = Math.abs(v - 41) < 1 || Math.abs(u - 28) < 1; return { m: p.m, t: p.t - (pli ? .09 : 0) - (fbm(x * .1, z * .1, 6) > .62 ? .07 : 0) };
  });
  for (const [x, z] of [[x0 + 2, z1 - 2], [x1 - 3, z1 - 2], [x0 + 2, z0 + 3]] as const) d.put(x, y + 1 - z, M.fer, .9, 0, 0, z);
}

/**
 * Le grand miroir. On l'a cassé d'un coup, en bas à droite : les fêlures partent toutes du même point, un long morceau pointu a sauté et il n'est plus là ; dessous, des miettes.
 * De travers, tout en pointes, et noir au fond : droit et bordé de clair, on y voyait une petite maison. Trois plumes noires, glissées dans le cadre.
 */
export function miroir(d: Deco) {
  const { x0, x1, z0, z1 } = G.miroir, cx = (x0 + x1) / 2, y = N + 7, l = (x1 - x0) / 2, arc = (x: number) => z1 - 14 + 14 * Math.sqrt(Math.max(0, 1 - ((x - cx) / l) ** 2));
  d.under(x0, x1, N + 2, N + 12, .4, 5); d.box(x0 + 3, x1 - 3, N + 3, N + 12, 0, 7, M.chene, { t: .5 });
  // l'éclat manquant : quatre coins, aucun côté droit. Et les fêlures : du point d'impact, `PX, PZ`, en lignes brisées, vers les bords
  const PX = x1 - 21, PZ = z0 + 35, COINS = [[PX - 3, PZ + 7], [PX + 6, PZ - 6], [PX + 12, PZ - 25], [PX - 5, PZ - 9]] as const;
  const eclat = (x: number, z: number) => COINS.every(([ax, az], i) => { const [bx, bz] = COINS[(i + 1) % 4]!; return (bx - ax) * (z - az) - (bz - az) * (x - ax) <= 0; });
  const FELURES = [[[-3, 7], [-8, 22], [-5, 38], [-12, 58]], [[-5, -9], [-14, -13], [-18, -22], [-27, -25]], [[6, -6], [10, 3], [16, 6]], [[-3, 7], [-13, 9], [-26, 18]], [[2, 1], [8, 18], [7, 27], [15, 39]]] as const;
  const loin = (x: number, z: number) => Math.min(...FELURES.flatMap(l => l.slice(1).map(([bx, bz], i) => { const [ax, az] = l[i]!, u = bx - ax, v = bz - az, k = Math.max(0, Math.min(1, ((x - PX - ax) * u + (z - PZ - az) * v) / (u * u + v * v))); return Math.hypot(x - PX - ax - u * k, z - PZ - az - v * k); })));
  d.face(y, x0, x1, z0 - 1, z1 + 1, M.or, (x, z) => {
    const h = arc(x + .5), b = Math.min(x - x0, x1 - 1 - x, z - z0, (h - z) * .9); if (z > h) return null;
    if (b < 6) return { t: .46 + (b > 1 && b < 4 ? .2 : 0) + (b === 5 ? -.3 : 0) + ((x * 3 + z * 2) % 7 < 2 && b > 1 && b < 5 ? .16 : 0) - (noise(x * .3, z * .3, 8) > .72 ? .2 : 0), nz: z > h - 4 ? .5 : 0 };
    if (eclat(x, z)) return { m: M.suie, t: .1 + (x % 5 === 0 ? .1 : 0) }; if (eclat(x + 1, z) || eclat(x, z + 1)) return { m: VERRE, t: .98 }; if (eclat(x - 1, z) || eclat(x, z - 1)) return { m: VERRE, t: .62 };
    // ce qu'il montre : la cave en face, vide ; le bout du plancher, un poteau
    const fel = loin(x, z); if (fel < .5) return { m: VERRE, t: .92 };
    const refl = ((x - x0) + (z - z0) * .55) % 46, tache = fbm(x * .13, z * .1, 15) > .66; return { m: VERRE, t: .3 + (z < z0 + 26 ? .14 : 0) + (z === z0 + 26 ? .1 : 0) + (x > x0 + 13 && x < x0 + 18 ? -.12 : 0) + (refl > 30 && refl < 35 || refl > 37 && refl < 38.5 ? .16 : 0) - (tache ? .12 : 0) };
  });
  // ce qui est tombé : quelques miettes sur le socle et au pied
  for (const [u, v, k] of [[-9, 0, 1], [-4, 1, .8], [-1, 0, 1], [4, 1, .7], [8, 0, .9], [-6, 5, .9], [2, 6, 1], [11, 5, .7], [-14, 6, .8]] as const) d.tint(PX + u, N + 13 + v, hex('b8dcd8'), k);
  // les plumes
  for (const [x, z, p, h] of [[x0 + 5, z1 - 19, -.5, 17], [x0 + 9, z1 - 16, -.22, 19], [x0 + 13, z1 - 13, .06, 15]] as const) for (let i = 0; i < h; i++) { const w = i < 3 ? 0 : i < h - 3 ? 1 + (i % 5 === 0 ? -1 : 0) : 0, X = Math.round(x + p * i); for (let u = -w; u <= w; u++) d.put(X + u, y + 2 - z - i, PLUME, u === 0 ? .95 : u < 0 ? .2 : .5, 0, 0, z + i); }
}

/** Le perchoir. Vide. */
export function perchoir(d: Deco) {
  const { x, y, z } = G.perchoir; d.under(x - 8, x + 8, y - 4, y + 4, .45, 4); d.lathe(x, y, 0, [8, 7.6, 6, 3], M.chene, { t: .5 }); d.lathe(x, y, 4, Array.from({ length: z - 6 }, (_, i) => i % 19 === 9 ? 2.4 : 1.4), M.chene, { t: .56 });
  d.box(x - 11, x + 12, y - 1, y + 2, z - 3, z, M.pin, { t: .5 }); for (const c of [-11, 11]) d.lathe(x + c, y, z - 5, [1, 2, 2.4, 2, 1.4, 1], M.or, { t: .6 });
  for (const [u, k] of [[-5, 5], [-1, 9], [4, 6]] as const) for (let i = 0; i < k; i++) d.tint(x + u, y + 2 - z + 3 + i, hex('d8d4cc'), .7 - i * .06);
  for (let i = 0; i < 9; i++) { d.tint(x + 14 + i, y + 8 - Math.round(i * .3), hex('0a0c18'), .95); if (i > 1 && i < 8) d.tint(x + 14 + i, y + 9 - Math.round(i * .3), hex('1c2438'), .9); }
}

/** L'établi, étroit : un plateau, quatre pieds, et les outils d'un homme soigneux. */
export function etabli(d: Deco) {
  const { x0, x1, y0, y1, z } = G.etabli; d.under(x0, x1, y0, y1, .42, 5);
  for (const x of [x0 + 2, x1 - 6]) for (const y of [y0 + 4, y1 - 1]) d.box(x, x + 4, y - 3, y, 0, z - 3, M.chene, { t: .42, vert: true }); d.box(x0 + 4, x1 - 4, y0 + 4, y0 + 6, 5, 7, M.chene, { t: .4 });
  d.box(x0, x1, y0, y1, z - 3, z, M.pin, { t: .56 }); for (let i = 0; i < 40; i++) d.shade(x0 + 2 + (i * 37) % 26, y0 + 2 - z + (i * 13) % 8, .78);
  // pots de couleur, un pot de pinceaux, le canif ouvert, un bout de tilleul entamé
  for (const [x, y, c] of [[x0 + 5, y0 + 5, M.velours], [x0 + 10, y0 + 3, M.nuit], [x0 + 11, y0 + 8, M.or]] as const) { d.lathe(x, y, z, [2, 2, 2], M.fer, { t: .6 }); d.put(x, y - z - 3, c, .8, 0, 1, z + 3); d.put(x + 1, y - z - 3, c, .7, 0, 1, z + 3); d.put(x - 1, y - z - 3, c, .66, 0, 1, z + 3); }
  d.lathe(x0 + 18, y0 + 4, z, [2.6, 3, 3, 3, 2.8], M.rose, { t: .5 }); for (const [u, h, c] of [[-2, 8, M.velours], [0, 10, M.lin], [2, 7, M.nuit]] as const) for (let i = 0; i < h; i++) d.put(x0 + 18 + u + Math.round(u * i * .08), y0 + 5 - z - 4 - i, i > h - 3 ? c : M.pin, i > h - 3 ? .6 : .7, 0, 0, z + 4 + i);
  for (let i = 0; i < 9; i++) d.put(x0 + 6 + i, y1 - 2 - z, i < 4 ? M.chene : M.fer, i < 4 ? .5 : .95, 0, .9, z + 1);
}

/** Des ombres de cuir, pendues à leur fil ; et la malle dessous. */
export function pantins(d: Deco) {
  const { x0, x1, y1, h } = G.malle, y = N + 2, fil = (x: number) => 82 - 5 * Math.sin((x - 802) / 52 * Math.PI); for (let x = 802; x <= 854; x++) d.put(x, y - Math.round(fil(x)), M.corde, .6, 0, 0, Math.round(fil(x)));
  const L: readonly (readonly [number, readonly string[]])[] = [
    [810, ['....#....', '...##....', '..###....', '.####....', '#####....', '.....#...', '#########', '.#######.', '..#####..']],
    [826, ['...###...', '.#####...', '.###.....', '###......', '##.#.....', '###......', '.###.....', '.#####...', '...###...']],
    [842, ['.........', '..###...#', '.#####.##', '#.######.', '########.', '.#####.##', '..###...#', '.........', '.........']],
  ];
  for (const [x, r] of L) { const z = Math.round(fil(x)); for (let i = 1; i < 8; i++) d.put(x, y + 1 - z + i, M.corde, .5, 0, 0, z - i); r.forEach((l, j) => { for (let i = 0; i < 9; i++) if (l[i] === '#') for (let a = 0; a < 4; a++) { const X = x - 9 + i * 2 + (a & 1), Z = z - 8 - j * 2 - (a >> 1), bord = l[i - 1] !== '#' || r[j - 1]?.[i] !== '#'; d.put(X, y + 1 - Z, bord ? M.or : M.velours, bord ? .42 : .3, 0, 0, Z); } }); }
  const w = x1 - x0; d.under(x0, x1, N + 2, y1, .4, 5); d.box(x0, x1, N + 2, y1, 0, h, M.chene, { t: .46 });
  d.face(y1 + .2, x0, x1, 0, h, M.or, (x, z) => { const u = x - x0; return u < 3 || u >= w - 3 || z <= 2 || z > h - 2 || Math.abs(u - w / 2) < 3 && z > h - 7 ? { t: .5 + (z === h ? .2 : 0) - smooth(.6, .8, noise(x * .4, z * .4, 6)) * .2 } : null; });
}
