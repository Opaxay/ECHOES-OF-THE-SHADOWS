/** Le théâtre entier, du dernier balcon : une boîte à musique grande comme une ville. Vide : ceux qui l'emplissent sont des images à part (src/levels/salle.loin.ts). */
import { LOIN as L, PLACES_LOIN } from '../../src/levels/salle.room';
import { M } from './salle.scene';
import { Deco, clamp01, fbm, noise, smooth } from './seuil.brushes';

const A = L.axe, X0 = L.x0, X1 = L.x0 + L.w;
export function balcon(d: Deco) {
  const T = L.toile, F = { x: A, y: 88 }, cadre = { x0: T.x0 - 30, x1: T.x1 + 30, y0: 26, y1: L.scene.y1 };
  const put = (x: number, y: number, m: Parameters<Deco['put']>[2], t: number, nz: number, nx = 0) => { if (x >= X0 && x < X1 && y >= 0 && y < L.h) d.put(x, y, m, t, nx, nz, 0); };
  // la boîte : plafond, murs, sol, tous fuyant vers la scène
  for (let y = 0; y < L.h; y++) for (let x = X0; x < X1; x++) {
    const dx = x + .5 - A, dy = y + .5 - F.y, mur = Math.abs(dx) / 104, plaf = -dy / 62, sol = dy / 42, p = Math.max(mur, plaf, sol), k = 1 / p;
    if (p === sol) { put(x, y, M.parquet, .3 + (noise(x * .1, y * .3, 4) - .5) * .1, 1); continue; }
    if (p === plaf) { const q = Math.hypot(dx / 1.7, (y + 26) * 1.6), cercle = Math.abs(q - 62) < 1.4 || Math.abs(q - 92) < 1.1; put(x, y, cercle ? M.dorure : M.ciel, cercle ? .34 : .24 + (fbm(x * .03, y * .05, 6, 3) - .5) * .3 + (noise(x * 1.7, y * 1.9, 3) > .93 ? .5 : 0) - smooth(.3, 1, k) * .04, .55); continue; }
    // les loges : deux étages d'arches, leurs garde-corps dorés, une veilleuse au fond de quelques-unes
    const prof = Math.log(k) * 5.2, u = prof - Math.floor(prof), n = Math.floor(prof), haut = -dy * k, arche = (z0: number) => { const v = haut - z0, c = (u - .5) * 2; return v > 0 && v < 20 - 9 * c * c && Math.abs(c) < .74; }, main = (z0: number) => haut > z0 - 6 && haut <= z0;
    const e = [-14, 16].find(z0 => arche(z0)), g = [-14, 16].some(main); if (e !== undefined) { const lampe = noise(n * 3.7, e, dx > 0 ? 5 : 9) > .62 && Math.hypot((u - .5) * 16, haut - e - 5) < 1.1; put(x, y, lampe ? M.or : M.suie, lampe ? .62 : .16 + (haut - e) * .004, .2); continue; }
    if (g) { put(x, y, haut % 6 > -1.4 || (haut + 60) % 6 < 1.2 ? M.dorure : M.velours, .42 + (u < .12 ? .16 : 0), .75, dx > 0 ? -.5 : .5); continue; }
    put(x, y, u < .13 || u > .87 ? M.dorure : M.siege, (u < .13 || u > .87 ? .3 : .34) + (noise(x * .2, y * .2, 7) - .5) * .12, .55, dx > 0 ? -.6 : .6);
  }
  // le cadre de scène
  for (let y = 8; y < cadre.y1 + 6; y++) for (let x = cadre.x0 - 14; x < cadre.x1 + 14; x++) {
    const dx = (x + .5 - A) / ((cadre.x1 - cadre.x0) / 2), arc = cadre.y0 + 16 * dx * dx, in_ = Math.abs(dx) < 1 && y > arc && y < cadre.y1, dehors = Math.max(Math.abs(x + .5 - A) - (cadre.x1 - cadre.x0) / 2, y < cadre.y0 + 20 ? arc - y : -9);
    if (!in_ && dehors < 11 && y < cadre.y1) { const b = dehors; if (b >= 0) put(x, y, M.dorure, b < 1.5 ? .86 : b < 3 ? .4 : b < 8 ? .52 + (((x + y) % 6) < 3 ? .14 : -.1) : b < 9.5 ? .3 : .7, b < 2 ? .9 : .6, Math.sign(dx) * -.3); continue; }
    if (!in_) continue; put(x, y, M.suie, .12, .4);
  }
  // un soleil au sommet de l'arc
  for (let j = -9; j <= 5; j++) for (let i = -14; i <= 14; i++) { const q = Math.hypot(i, j * 1.3), a = Math.atan2(j, i); if (q < 5) put(A + i, 22 + j, M.dorure, .9 - q * .05, .9); else if (q < 13 && j < 2 && Math.cos(a * 14) > .2) put(A + i, 22 + j, M.dorure, .62, .7); }
  // plancher de scène, velours, lambrequin
  for (let y = L.scene.y0; y < L.scene.y1; y++) for (let x = cadre.x0; x < cadre.x1; x++) { const v = (y - L.scene.y0) / 18, u = (x - A) / (1 + v * .3); put(x, y, M.plancher, .5 + (Math.abs(u % 9) < .8 ? -.14 : 0) + (noise(u * .3, y, 3) - .5) * .16, 1); }
  for (const s of [-1, 1]) for (let y = 30; y < 124; y++) { const w = 13 + 17 * smooth(92, 34, y) + (y > 92 ? (y - 92) * .16 : 0); for (let i = 0; i < w; i++) { const x = s < 0 ? cadre.x0 + i : cadre.x1 - 1 - i, dx = (x + .5 - A) / ((cadre.x1 - cadre.x0) / 2); if (y <= cadre.y0 + 16 * dx * dx) continue; const pli = Math.sin(i * 1.5 + y * .03); put(x, y, y === 92 || w - i < 1.2 ? M.dorure : M.velours, (y === 92 ? .7 : .5) + pli * .2, .45 + pli * .2, -s * pli * .5); } }
  for (let x = cadre.x0 + 8; x < cadre.x1 - 8; x++) { const u = (((x - A) % 14) + 21) % 14 / 7 - 1, bas = T.y0 + 2 - 4 * u * u, dx = (x + .5 - A) / ((cadre.x1 - cadre.x0) / 2); for (let y = Math.ceil(cadre.y0 + 16 * dx * dx + 1); y < bas; y++) put(x, y, bas - y < 2 ? M.dorure : M.velours, bas - y < 2 ? .8 : .46 + Math.sin(x * 1.1) * .16 - smooth(20, 0, y - 28) * .16, .5); }
  for (let y = T.y0; y < T.y1; y++) for (let x = T.x0; x < T.x1; x++) if (y > T.y0 + 1) put(x, y, M.lin, .62 + (noise(x * .1, y * .1, 4) - .5) * .1 - ((x - T.x0) % 28 === 0 ? .06 : 0), .6);
  for (const x of [T.x0 - 2, T.x1]) for (let y = T.y0 - 2; y < T.y1 + 1; y++) for (let i = 0; i < 2; i++) put(x + i, y, M.dorure, .56 + (y % 4 < 2 ? .2 : -.12), .7);
  // le jonc de cuivre, et au milieu un trou de souris ; ce qui l'éclaire est dans salle.loin.ts, comme les petites lampes des loges
  for (let x = cadre.x0 - 12; x < cadre.x1 + 12; x++) for (let y = L.scene.y1; y < L.scene.y1 + 8; y++) put(x, y, y === L.scene.y1 ? M.cuivre : M.chene, y === L.scene.y1 ? .8 : .3 + ((x - A + 200) % 16 < 1 ? .2 : 0), y === L.scene.y1 ? 1 : .2);
  for (let y = L.scene.y1 - 7; y < L.scene.y1; y++) for (let x = A - 9; x < A + 9; x++) put(x, y, M.or, x === A - 9 || x === A + 8 || y === L.scene.y1 - 7 ? .3 : .56 - Math.abs(x - A) * .02, .4);
  lustre(d); sieges(d);
  // tout se perd vers les bords
  for (let y = 0; y < L.h; y++) for (let x = X0; x < X1; x++) d.shade(x, y, 1 - .55 * smooth(150, 300, Math.hypot(x - A, (y - 110) * 1.2)));
}
/** Éteint depuis longtemps : il n'attrape que ce que la toile lui jette. */
function lustre(d: Deco) {
  const c = A + 118, y0 = 0, put = (x: number, y: number, t: number, nz: number) => { if (y >= 0) d.put(x, y, M.dorure, t, 0, nz, 0); };
  for (let y = y0; y < 18; y++) if (y % 3) put(c, y, .4, .4);
  for (const [r, y] of [[7, 18], [19, 27], [12, 37]] as const) for (let a = 0; a < 90; a++) { const g = a / 90 * 6.283, x = Math.round(c + Math.cos(g) * r), Y = Math.round(y + Math.sin(g) * r * .26); put(x, Y, .5 + Math.sin(g) * .2, .8); if (a % 7 === 0 && Math.sin(g) > -.4) { for (let k = 1; k < 5; k++) put(x, Y + k, k === 3 ? .95 : .5, k === 3 ? 1 : .4); if (r > 10) for (let k = 1; k < 4; k++) d.put(x, Y - k, M.craie, .5, 0, .5, 0); } }
  for (let k = 0; k < 14; k++) { put(c - 7 - k * .85, 18 + k * .65, .4, .5); put(c + 7 + k * .85, 18 + k * .65, .4, .5); }
}
/** Des fauteuils par centaines : le dossier de chacun, du plus loin au plus près. */
function sieges(d: Deco) {
  for (const p of PLACES_LOIN) {
    const w = p.r * 1.95, h = p.r * 2.5, haut = p.y - p.r * 2.1; if (p.r > 3) for (let i = -w; i <= w; i++) for (let k = 0; k < p.r * .7; k++) d.shade(p.x + i, p.y + h * .2 + k, .6);
    for (let y = Math.floor(haut); y < haut + h; y++) for (let x = Math.floor(p.x - w); x <= p.x + w; x++) {
      if (x < X0 || x >= X1 || y < 0 || y >= L.h) continue; const u = (x + .5 - p.x) / w, v = (y - haut) / h, coin = 1 - Math.max(0, Math.abs(u) - .72) ** 2 * 9; if (Math.abs(u) > 1 || v < 1 - coin) continue;
      const bord = v < (p.r > 6 ? .09 : .16) + (1 - coin) || Math.abs(u) > .9, clou = p.r > 8 && Math.abs(Math.abs(u) - .78) < .03 && Math.floor(v * 12) % 2 === 0;
      d.put(x, y, bord ? M.chene : clou ? M.dorure : M.siege, bord ? .56 : clou ? .7 : .4 + Math.sin(u * 2.4 + 1.4) * .12 + (noise(x * .3, y * .3, 8) - .5) * .12 - v * .16, 0, v < .16 + (1 - coin) ? 1 : .12, 0);
    }
  }
  void clamp01;
}
