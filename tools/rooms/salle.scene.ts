/** La scène : la toile et son cadre, le velours, le treuil, la porte des artistes, le plancher. Cotes : src/levels/salle.room.ts. */
import { ETOILES, SALLE_GEO as G } from '../../src/levels/salle.room';
import { hex } from '../paint/kit';
import type { Mat, Rng } from '../paint/kit';
import { M as C, corde, mat, mur } from './coulisses.bric';
import { Deco, clamp01, fbm, grain, noise, smooth } from './seuil.brushes';

export const M = {
  ...C, dorure: mat('2c1626 5e3030 96603a cc9a48 f0ce74 fff4c0', { dither: .3, wet: .25 }), cuivre: mat('1c1422 4a2a30 84503a bc8450 e8bc78 fff0c0', { dither: .25, wet: .5 }),
  parquet: mat('0e0a18 1c1226 301c30 482a38 684244 8c6456'), ciel: mat('0c0e28 161c44 24306a 3a4c8c 6078ac a0b4cc'), siege: mat('10081a 240c24 441630 6a2438 924044 c07060', { dither: .3 }),
};
const N = G.nord, S = G.sud, A = G.axe, T = G.toile, F = G.marque;

/** La toile. Presque unie : c'est là que tout se lit. Quatre lés cousus, des reprises, l'auréole d'un ancien orage. */
export function toile(d: Deco) {
  const m = mur(M.lin), le = (T.x1 - T.x0) / 4, pieces = [[128, 70, 17, 13], [331, 30, 13, 16], [274, 92, 11, 9]] as const;
  d.face(N, T.x0, T.x1, 0, T.h, m, (x, z) => {
    const u = (x - T.x0) % le, k = (x - T.x0) / le | 0, cout = u < 1 && x > T.x0 + 2, pli = Math.sin((x - T.x0) / (T.x1 - T.x0) * Math.PI * 9 + z * .012) * .5 + .5;
    let t = .69 + (fbm(x * .018, z * .024, 21, 3) - .5) * .16 + (k & 1 ? .018 : 0) + (noise(x * .9, z * .5, 4) - .5) * .05 - smooth(36, 0, z) * .07 + pli * .022 - smooth(26, 0, Math.min(x - T.x0, T.x1 - 1 - x)) * .09, nx = Math.cos((x - T.x0) * .097) * .05;
    const aur = Math.hypot((x - 356) / 30, (z - 96) / 22) + (fbm(x * .06, z * .06, 8) - .5) * .7; if (aur < 1) t -= .035 + (aur > .9 ? .05 : 0);
    if (cout) { t -= z % 5 < 3 ? .13 : .05; nx = .22; } else if (u < 2 && x > T.x0 + 3) t += .05;
    // là où, chaque soir, on accrochait la fenêtre : la toile a moins jauni dessous ; on devine le cadre, la croisée, les deux volets ouverts
    const mx = Math.abs(x + .5 - F.x), mz = z - F.z, vol = mx - F.w / 2 - 5; if (mz >= -4 && mz < F.h + 4 && mx < F.w / 2 + 4) { const bord = mz < 0 || mz >= F.h || mx > F.w / 2, croix = mx < 1.6 || Math.abs(mz - F.h * .56) < 1.2; t += bord ? -.075 : croix ? -.03 : .12; } else if (mz >= -1 && mz < F.h + 1 && vol >= 0 && vol < 14) t += vol < 1 || vol >= 13 || mz < 0 || mz >= F.h ? -.035 : .045; else if (mz >= -8 && mz < -5 && mx < F.w / 2 + 7) t -= .06;
    for (const [px, pz, pw, ph] of pieces) { const a = Math.abs(x - px), b = Math.abs(z - pz); if (a <= pw / 2 && b <= ph / 2) { t += .05; if (a > pw / 2 - 1 || b > ph / 2 - 1) t -= (x + z) % 3 ? .15 : .02; } }
    return { t, nx };
  });
  for (const e of ETOILES) d.shade(A + e.x, N - e.z, .84);
  // le bas : la latte qui la tient tendue, polie par les pieds des accessoires
  d.face(N + .4, T.x0, T.x1, 0, 3, M.pin, (x, z) => .4 + grain(x, z, 8) + (z === 3 ? .24 : 0) - (x % 73 === 21 ? .2 : 0));
}
/** Montant doré, à torsade, usé à hauteur de main. */
function montant(d: Deco, x0: number) {
  const w = T.cadre, y = N + 6; d.under(x0, x0 + w, N, y, .45, 5);
  for (let z = 1; z < 122; z++) for (let i = 0; i < w; i++) {
    const u = (i + .5) / w * 2 - 1, tors = Math.sin((z * .42 + u * 1.7)), socle = z < 13, bague = z === 13 || z === 14 || z % 40 === 38, use = smooth(18, 0, Math.abs(z - 38)) * .2;
    d.put(x0 + i, y - z, M.dorure, (socle ? .42 : bague ? .78 : .46 + tors * .2) - u * .14 + use + (noise(i, z * .4, x0) - .5) * .14 - (z === 1 ? .2 : 0), u * .8, socle || bague ? 0 : tors * .3, z);
  }
}
/** Le velours et tout ce qui le surplombe : lambrequin à festons, corniche, le fronton où deux visages se tournent le dos. */
export function cadre(d: Deco) {
  montant(d, T.x0 - T.cadre); montant(d, T.x1);
  const L = G.lambrequin, x0 = T.x0 - 14, x1 = T.x1 + 14, y = N + 8, haut = 152;
  for (let x = x0; x < x1; x++) {
    const u = (((x - A) % L.pas) + L.pas * 1.5) % L.pas / L.pas * 2 - 1, bas = L.z - L.creux * Math.sqrt(1 - u * u * .98) + L.creux, pli = Math.sin(x * .72 + Math.sin(x * .19)) * .6 + Math.sin(u * 9) * .4;
    for (let z = Math.round(bas); z < haut; z++) {
      const f = z - Math.round(bas), drape = Math.sin((z - bas) * .34 + u * u * 5) * smooth(26, 0, f) * .1;
      if (f < 5) d.put(x, y - z, M.dorure, (f === 4 ? .82 : f === 3 ? .5 : .62 + ((x & 1) ? .16 : -.18)) - f * .02, pli * .3, 0, z);
      else d.put(x, y - z, M.velours, .5 + pli * .18 + drape - smooth(0, 40, f) * .24 + (f < 8 ? -.12 : 0), pli * .6, .1, z);
    }
    if (Math.abs(u) > .97) for (let f = 0; f < 12; f++) d.put(x, y + 1 - Math.round(L.z + L.creux) - 4 + f, M.dorure, .74 - f * .04 + (f === 3 ? -.3 : 0), 0, 0, Math.round(L.z + L.creux) + 4 - f);
  }
  // son ombre sur la toile
  for (let x = T.x0; x < T.x1; x++) for (let z = 96; z < 124; z++) if (((x + z) & 1) || z > 106) d.shade(x, N - z, 1 - .3 * smooth(98, 116, z));
  // corniche
  d.face(y + 3, x0 - 4, x1 + 4, haut, haut + 12, M.dorure, (x, z) => { const k = z - haut; return { t: k > 9 ? .8 : k > 7 ? .3 : k > 3 ? .5 + ((((x - A) % 9) + 9) % 9 < 4 ? .2 : -.16) : k > 1 ? .34 : .66, nz: k > 9 ? .5 : k < 2 ? -.4 : 0 }; });
  // fronton : un arc bas, un soleil couché au milieu, un profil de chaque côté
  const R = 176, cz = haut + 12 + 44 - R; for (let x = x0; x < x1; x++) for (let z = haut + 13; z < 216; z++) {
    const q = Math.hypot(x - A, z - cz); if (q > R) continue; const b = R - q, a = Math.atan2(z - haut - 12, x - A), r = Math.hypot(x - A, z - haut - 12), ray = Math.cos(a * 22) > .1;
    if (b < 5) { d.put(x, y - z, M.dorure, b < 1.4 ? .82 : b < 3 ? .5 : .28, (x - A) / R, .4, z); continue; }
    if (r < 13) d.put(x, y - z, M.dorure, .78 - r * .02 + (r > 11 ? -.36 : 0), 0, .2, z); else if (r < 30 && ray) d.put(x, y - z, M.dorure, .66 - (r - 13) * .016, 0, .1, z);
    else d.put(x, y - z, M.ciel, .34 + (fbm(x * .05, z * .07, 5, 3) - .5) * .3 - (b < 8 ? .14 : 0), 0, 0, z);
  }
  const profil = ['..oooo...', '.oOOOOo..', 'oOOOOOOo.', 'oOOOkOOo.', 'oOOOOOOOo', 'oOOOOOOo.', 'oOOOOkOo.', '.oOOOOOo.', '..oOOOo..', '...oOo...', '...oOOo..', '..oOOOOo.'];
  for (const s of [-1, 1]) d.sprite(A + s * 58 - 4, y + 1, haut + 15, profil, { o: [M.dorure, .4], O: [M.dorure, .74], k: [M.suie, .2] }, s < 0);
}
/** De part et d'autre : des châssis de nuit, étoiles d'or écaillées, et le grand rideau relevé. */
export function cotes(d: Deco) {
  const etoile = (cx: number, cz: number, r: number) => { for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i++) if (Math.abs(i) * Math.abs(j) < 1 && Math.hypot(i, j) <= r || Math.abs(i) + Math.abs(j) < r * .55) d.put(cx + i, N - cz - j, M.dorure, .74 - Math.hypot(i, j) * .06, 0, .1, cz + j); };
  d.face(N - 2, 0, G.w, T.h - 6, 216, M.suie, (x, z) => .3 - (z - T.h) * .002 + (noise(x * .1, z * .02, 6) - .5) * .1); for (let x = 90; x < 392; x += 17) corde(d, x + (x * 7 % 9), N - 1, T.h, 216, { t: .3 });
  for (const [a, b] of [[0, T.x0 - T.cadre], [T.x1 + T.cadre, G.w]] as const) d.face(N - 1, a, b, 0, 216, M.ciel, (x, z) => { const j = (x - a) % 29 === 0; return { t: .46 + (fbm(x * .04, z * .03, 14, 3) - .5) * .34 - smooth(120, 200, z) * .3 - smooth(26, 0, z) * .12 - (j ? .2 : 0) + (noise(x * .5, z * .5, 3) > .84 ? .12 : 0), nx: j ? .4 : 0 }; });
  for (const [x, z, r] of [[36, 112, 3], [66, 96, 2], [52, 138, 2], [74, 126, 3], [30, 88, 2], [409, 86, 3], [436, 78, 2], [424, 112, 3], [446, 100, 2], [406, 132, 2], [440, 140, 3]] as const) etoile(x, z, r);
  // le rideau, une embrasse à gland d'or, et ce qui en traîne au sol
  for (const s of [-1, 1]) {
    const y = N + 18, noeud = 66, larg = (z: number) => z > noeud ? 15 + 58 * smooth(0, 1.25, (z - noeud) / 110) : 15 + 13 * smooth(noeud, 0, z); d.under(s < 0 ? 0 : G.w - 30, s < 0 ? 30 : G.w, y - 4, y + 2, .4, 6);
    for (let z = 1; z < 216; z++) for (let i = 0, w = larg(z); i < w; i++) {
      const x = s < 0 ? i : G.w - 1 - i, u = i / w, pli = Math.sin(u * 15 + .6) * .62 + Math.sin(u * 34 + z * .02) * .3, bord = w - i < 3, serre = smooth(14, 0, Math.abs(z - noeud));
      if (Math.abs(z - noeud) < 3) { d.put(x, y + 1 - z, M.dorure, .6 + ((x + z) % 4 < 2 ? .16 : -.14) - Math.abs(z - noeud) * .06, -s * .4, .2, z); continue; }
      d.put(x, y - z, bord && z < 210 ? M.dorure : M.velours, bord ? .5 + (z % 3 ? .1 : -.14) : .47 + pli * .24 - serre * .14 - smooth(120, 200, z) * .22 - smooth(8, 0, z) * .12, -s * (pli * .5 + (bord ? .5 : 0)), .05, z);
    }
    const gx = s < 0 ? 17 : G.w - 18; for (let z = 0; z < 15; z++) for (let i = -2; i <= 2; i++) if (Math.abs(i) < (z < 4 ? 1.2 : 2.4)) d.put(gx + i, y + 2 - (noeud - 2 - z), M.dorure, .7 - z * .02 + (z > 5 && (i & 1) ? -.2 : 0) - (z === 5 ? .3 : 0), i * .3, 0, noeud - 2 - z);
  }
}
/** Le panneau du treuil : le dos d'un vieux décor, sa toile clouée sur un cadre, quatre goussets aux coins. Ni planches ni corniche : on le prenait pour une porte. Devant, le chevalet, la corde qui file sous le plancher. La roue tourne : c'est une image à part (salle.dessins.ts). */
export function treuil(d: Deco) {
  const { x0, x1, h, x: cx, z: cz } = G.treuil, m = mur(M.chaux), Y = N + 6;
  d.face(N, x0 - 3, x1 + 3, 0, h + 3, m, (x, z) => ({ t: .6 + ((x + z) & 1 ? .025 : -.025) + (fbm(x * .06, z * .05, 3, 3) - .5) * .26 - smooth(.56, .74, fbm(x * .05, z * .09, 8, 3)) * .16 - smooth(18, 0, z) * .12, nx: 0 }));
  const cadre = (x: number, z: number) => Math.min(x - x0 + 3, x1 + 2 - x, h + 2 - z), clou = new Set(['2,2', '9,2', '2,9']);
  for (let z = 0; z < h + 3; z++) for (let x = x0 - 3; x < x1 + 3; x++) {
    const b = cadre(x, z), u = Math.min(x - x0 + 3, x1 + 2 - x), v = Math.min(h + 2 - z, z), coin = u + v < 13; if (b >= 3 && !coin) { if (b === 3) d.put(x, N + 1 - z, M.suie, .3, 0, 0, z); continue; }
    d.put(x, N + 1 - z, coin ? M.pin : M.chene, coin ? .52 + (u + v === 12 ? -.24 : 0) + (clou.has(`${u},${v}`) ? .3 : 0) + (noise(x * .5, z * .5, 4) - .5) * .16 : .4 + (b === 0 ? .14 : b === 2 ? -.12 : 0) + (noise(x * .2, z * .7, 6) - .5) * .2, 0, .1, z);
  }
  // chevalet : bas, contre le mur ; rien ne dépasse où l'on marche
  d.box(cx - 13, cx - 10, N + 1, Y, 0, 27, M.chene, { t: .46, vert: true }); d.box(cx + 10, cx + 13, N + 1, Y, 0, 27, M.chene, { t: .46, vert: true });
  for (const x of [cx - 4, cx - 2, cx + 1, cx + 3]) for (let z = cz - 9; z < cz - 5; z++) d.put(x, Y - z, M.corde, .6 + ((z & 1) ? .12 : -.1), 0, 0, z);
  corde(d, cx - 1, Y + 1, 1, cz - 8, { t: .62, gros: true });
}
/** La porte des artistes : elle donne sur la rue. Le bois y est creusé là où l'on frappe. */
export function porte(d: Deco) {
  const { x, half, h } = G.porte, x0 = x - half, x1 = x + half;
  d.face(N + 1, x0 - 5, x1 + 5, 0, h + 6, M.pin, (q, z) => q >= x0 && q < x1 && z <= h ? null : .48 + (z > h ? grain(q, z, 5) : grain(z, q, 5)) + (z === h + 6 ? .2 : 0) - (q === x0 - 1 || z === h + 1 ? .22 : 0));
  d.face(N + .6, x0, x1, 0, h, M.sarcelle, (q, z) => {
    const u = q - x0, j = u % 6 === 0, use = Math.hypot((q - x) / 5, (z - 33) / 6); if (z <= 1) return { m: { ...M.or, emit: .7 }, t: .8 };
    if (z % 27 > 22) return { m: M.fer, t: .5 + (u % 7 === 3 ? .26 : 0) - (z % 27 === 23 ? .16 : 0) };
    return { m: use < 1 ? M.pin : M.sarcelle, t: (use < 1 ? .66 - use * .1 : .56) + grain(z, u, u / 6 | 0) * .9 - (j ? .26 : 0) - (use > .9 && use < 1.15 ? .1 : 0), nx: j ? .3 : 0 };
  });
  d.lathe(x1 - 4, N + 3, 27, [1, 1.7, 1], M.cuivre, { t: .7 }); d.box(x0 - 3, x1 + 3, N + 1, N + 5, 0, 2, M.pin, { t: .5 });
}

/** Le plancher, usé là où l'on joue : devant la toile au milieu, un sentier depuis la gauche, un autre vers la porte. */
export function plancher(d: Deco, R: Rng) {
  const use = (x: number, y: number) => { const v = y - N; return .13 * smooth(1, .2, Math.hypot((x - A) / 170, (v - 62) / 52)) + .06 * smooth(16, 0, Math.abs(v - 68)) + (fbm(x * .025, y * .05, 7, 3) - .5) * .2 - .17 * smooth(12, 0, v) - .1 * smooth(40, 0, Math.min(x, G.w - x)); };
  d.planks(0, G.w, N - 2, S, M.plancher, R, use);
  // deux croix de craie : la grande sous ses affaires, la petite à côté, propre, que personne n'a foulée. Et un anneau de cire là où sa lampe a coulé
  const craie = (x: number, y: number, k = .8) => { if (noise(x * .7, y * .7, 5) > .16) d.tint(Math.round(x), Math.round(y), hex('ece4d4'), k); };
  const croix = (c: { x: number; y: number }, r: number, k: number) => { for (let q = -r; q <= r; q += .5) for (const e of [0, 1]) for (const s of [-1, 1]) craie(c.x + q + e, c.y + s * q * .62, k * (1 - .25 * e)); };
  croix({ x: G.portant.x, y: G.portant.y + 5 }, 17, .62); croix(G.croix, 9, .92);
  const { x: cx, y: cy } = G.sienne; for (let q = 0; q < 4; q++) { const ox = Math.sin(q * 2.4) * q * .8, oy = Math.cos(q * 1.9) * q * .5, r = 7 + (q % 2) * .6; for (let a = 0; a < 44; a++) { const g = a / 44 * 6.283; if (noise(a * .5, q, 4) > .36) d.tint(Math.round(cx + ox + Math.cos(g) * r), Math.round(cy + oy + Math.sin(g) * r * .62), hex('f0dcae'), .2); } }
  // la corde du treuil court dans une rainure jusqu'à la trappe
  const tr = G.trappe, rx = G.treuil.x - 1; for (let y = N + 6; y < tr.y0; y++) { d.put(rx - 1, y, M.suie, .12, .3, .8, 0); d.put(rx, y, M.corde, .44 + (y % 4 < 2 ? .13 : -.1), 0, .9, 0); d.put(rx + 1, y, M.suie, .16, -.3, .8, 0); }
  trappeFermee(d);
}
function trappeFermee(d: Deco) {
  const { x0, x1, y0, y1 } = G.trappe; for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) {
    const b = Math.min(x - x0, x1 - 1 - x, y - y0, y1 - 1 - y), u = (x - x0) % 11, mi = Math.abs(x - (x0 + x1) / 2 + .5) < 1;
    if (b < 1 || mi) d.put(x, y, M.suie, .08, 0, .8, 0); else if (b < 3) d.put(x, y, M.cuivre, .44 + (b === 1 ? .2 : -.05) + (noise(x * .3, y * .3, 4) - .5) * .4 - ((x + y) % 13 === 0 ? .3 : 0), 0, .95, 0);
    else d.put(x, y, M.plancher, .54 + grain(y, u + ((x - x0) / 11 | 0) * 9, 31) * .8 - (u === 0 ? .32 : u === 1 ? -.07 : 0), u === 0 ? .3 : 0, .97, 0);
  }
  for (const s of [-1, 1]) { const cx = (x0 + x1) / 2 + s * 7, cy = (y0 + y1) / 2; for (let a = 0; a < 26; a++) { const g = a / 26 * 6.283, X = Math.round(cx + Math.cos(g) * 3.4), Y = Math.round(cy + Math.sin(g) * 2.6); d.put(X, Y + 1, M.suie, .1, 0, .9, 0); d.put(X, Y, M.cuivre, .74 - Math.sin(g) * .16, 0, .9, 1); } }
}
/** Le trou de la souffleuse, ouvert dans le plancher et dans la face de la scène. Sa paroi est chaulée de frais, presque unie : c'est un écran, et ce qu'on y montre est petit. */
export function trou(d: Deco) {
  const { x0, x1, y0, y1, h } = G.trou, m = mur(M.chaux), cuivre = (x: number, y: number, b: number) => d.put(x, y, M.cuivre, (b === 0 ? .8 : b === 2 ? .24 : .5) + (noise(x * .4, y * .4, 9) - .5) * .3 - ((x + y) % 17 === 0 ? .25 : 0), 0, .95, 0);
  d.carve(x0 - 4, y0 - 4, x1 + 4, y1 + 3);
  for (let y = y0 - 3; y < y1 + 3; y++) for (let x = x0 - 4; x < x1 + 4; x++) if (x < x0 || x >= x1 || y < y0 || y >= y1) cuivre(x, y, y === y0 - 1 ? 2 : Math.min(x - x0 + 4, x1 + 3 - x, y - y0 + 3, y1 + 2 - y));
  d.face(y1, x0, x1, 0, h, m, (x, z) => { const u = (x - x0) % 28, v = z / 18 | 0, j = z % 18 === 0, coin = Math.min(x - x0, x1 - 1 - x); return { t: .8 + grain(x, z, v * 7) * .2 - (j ? .07 : 0) - smooth(7, 0, coin) * .12 - smooth(h - 7, h, z) * .2 - (u === 3 && z % 18 === 8 ? .1 : 0), nx: coin < 3 ? (x < A ? .5 : -.5) : 0 }; });
}
/** Le bord de la scène : un jonc de cuivre, et les coquilles de rampe, vues de dos, éteintes depuis longtemps. */
export function rampe(d: Deco) {
  for (let x = 0; x < G.w; x++) if (x < G.trou.x0 - 4 || x >= G.trou.x1 + 4) for (let y = S - 3; y < S; y++) d.put(x, y, M.cuivre, y === S - 3 ? .66 : y === S - 2 ? .44 : .22, 0, .9, 0);
  d.face(S + 14, 0, G.w, 0, 14, M.chene, (x, z) => { const u = (((x - A) % 40) + 60) % 40 - 20, pan = Math.abs(u) < 17 && z > 2 && z < 12, fil = (Math.abs(Math.abs(u) - 17) < 1 && z > 1 && z < 13) || (Math.abs(u) < 17 && (z === 2 || z === 12)); return fil ? { m: M.dorure, t: .44 } : { t: (pan ? .3 : .42) + grain(x, z, 6) * .6 }; });
  for (let x = 14; x < G.w; x += 26) { if (Math.abs(x - A) < 60 || x > G.trappe.x0 - 12 && x < G.trappe.x1 + 12) continue; for (let z = 0; z < 9; z++) { const w = 7.4 * Math.sqrt(clamp01(1 - ((z - 2) / 7.4) ** 2)); for (let i = -Math.floor(w); i <= w; i++) d.put(x + i, S - 1 - z, M.cuivre, .3 + (Math.abs(Math.sin((i / (z + 5)) * 7)) > .8 ? -.14 : .06) + (z === 8 || Math.abs(i) > w - 1 ? .3 : 0), i / 8, z > 6 ? .6 : 0, z + 1); } }
}
