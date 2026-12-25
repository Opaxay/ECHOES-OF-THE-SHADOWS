/** Le lavoir (ses vrais murs, recopiés), puis l'enduit qui devient notre maison, puis le bois, puis plus rien. */
import { PLAN } from '../../src/levels/frise.room';
import { rng } from '../paint/kit';
import { Courses, E, T, fbm, melange, noise, ramp, salle, smooth } from './frise.pinceaux';
import type { Bande, Mat, Tone } from './frise.pinceaux';
import { crepi, fenetre, lierre, macon, mousse, porte } from './frise.soirs';
import { grain } from './seuil.brushes';

const VOUTE = new Courses(rng(23), 540, 110, () => 12), NUIT_BLEUE: Mat = { ramp: ramp('04040e 08081a 0e0d28 161336 1d1a42 28244f'), dither: .35, screen: 1 };
const Y = PLAN.haut, L = PLAN.lavoir, H = PLAN.maison, B = PLAN.bois;
/** colonnes, au lavoir : la première travée, la grande au cerf-volant, puis (après la coupe) celle de l'enduit */
const A = { x0: 195, x1: 478, sol: 156 }, G = { x0: 724, x1: 850 }, RACCORD = A.x1 + L.dx, DG = RACCORD - G.x0;

function lavoir(d: Bande) {
  const src = salle('lavoir'), R = rng(41);
  // la nuit des voûtes, au-dessus
  d.face(Y, 1220, 1720, 0, 196, E.noir, (x, z) => { if (z < 100) return macon(x, z); const v = VOUTE.at(x - 1200, z - 100, .5, .8); return { m: NUIT_BLEUE, t: Math.max(0, (v.joint ? .1 : v.t * .62) - smooth(150, 192, z) * .5) }; });
  // piliers et draps du premier plan restent là-bas : on ne garde que ce qui est au mur, et le drap de gauche
  const pilier = (x: number, y: number) => y >= 122 && ((x >= 306 && x < 350) || (x >= 456 && x < 500) || (x >= 699 && x < 748));
  d.colle(src, A.x0, 0, A.x1 - A.x0, 190, A.x0 + L.dx, L.dy, { ok: (x, y, p) => !pilier(x, y) && (y < 144 || (x < 313 && p.z > 0) || (x < 306 && y < A.sol)), ecran: true });
  d.colle(src, G.x0, 0, G.x1 - G.x0, A.sol, G.x0 + DG, L.dy, { ok: (x, y) => !pilier(x, y), ecran: true });
  // le drap de gauche est modelé pour une lampe lointaine : si près, ses plis zébreraient
  for (let y = 100; y < Y; y++) for (let x = L.x0; x < 313 + L.dx; x++) { const i = (y * d.w + x) * 4, g = d.s.geo.data; g[i] = Math.round(128 + (g[i]! - 128) * .3); }
  // sous les chapiteaux coupés, les pilastres descendent jusqu'au sol
  for (const [sx, w, dx] of [[306, 44, L.dx], [456, 22, L.dx], [724, 24, DG]] as const) d.colle(src, sx, 89, w, 34, sx + dx, 122 + L.dy, { ecran: true });
  // le pied du mur : la même plinthe d'un bout à l'autre
  d.colle(src, 347, 132, 110, 12, 347 + L.dx, 140 + L.dy, { ecran: true });
  for (let x = L.x0 + 60; x < G.x1 + DG; x++) for (let z = 1; z <= 9; z++) { const m: Mat = { ramp: T.taille, dither: .3, screen: 1, wet: .3 }, j = (x + 7) % 37 === 0; if (x < 313 + L.dx && d.zAt(x, Y - z) > 9) continue; d.put(x, Y - z, m, (z === 9 ? .82 : z === 8 ? .66 : .46) + (fbm(x * .15, z * .3, 4) - .5) * .26 - (j ? .26 : 0) - (z === 1 ? .16 : 0), j ? -.3 : 0, z === 9 ? .8 : 0, z); }
  mousse(d, L.x0 + 40, G.x1 + DG, x => 5 + 7 * smooth(.45, .8, fbm(x * .03, 1, 9)));
  // les deux murs s'engrènent : une pierre rose, une pierre bleue
  for (let r = 0; r < 14; r++) { const l = L.x0 + [15, 3, 21, 8][r & 3]! + R.int(-2, 2), z0 = r * 14; for (let z = z0 + 1; z <= z0 + 14; z++) for (let x = 1220; x < l; x++) { const q = macon(x, z), bord = x > l - 2, haut = z === z0 + 14; d.put(x, Y - z, q.m!, bord || z === z0 + 1 ? .08 : q.t + (haut ? .1 : 0) + (x === l - 3 ? .08 : 0), bord ? .5 : q.nx!, q.nz!, z); } }
  lierre(d, 1219, 192, 150, R); lierre(d, 1228, 190, 84, R); lierre(d, 1242, 176, 52, R);
}
/** L'enduit gris du lavoir se réchauffe, l'arc s'y noie : c'est déjà notre façade. */
function enduit(d: Bande) {
  const fin = G.x1 + DG, bord = (x: number, z: number) => x + (fbm(x * .05, z * .03, 71) - .5) * 60 + (fbm(x * .16, z * .16, 25) - .5) * 16 + (z - 60) * .22 - smooth(96, 150, z) * 26;
  const mur = (x: number, z: number): Tone => { const c = crepi(x, z, 52), pied = z < 13; if (pied) { const j = (x + 5) % 26 === 0 || z === 1; return { m: E.pierre, t: (j ? .26 : .52) + (z === 12 ? .24 : 0) + (fbm(x * .2, z * .3, 6) - .5) * .3, nz: z === 12 ? .6 : 0 }; } return { ...c, t: c.t - smooth(96, 124, z) * .14 }; };
  d.face(Y, H.x0 - 90, H.x1 + 180, 0, 156, E.platre, (x, z) => {
    if (z > 124) { const i = ((Y - z) * d.w + x) * 4, a = d.s.albedo.data; if (x >= fin || a[i]! < a[i + 1]! || a[i]! < 90) return null; } // là-haut l'arc est de pierre : on ne réchauffe que l'enduit
    const b = bord(x, z), k = smooth(1556, 1668, b); if (x < fin && b < 1640) { // l'enduit garde son dessin, sa couleur passe
      if (z < 10 || k <= 0) return null; const l = d.clarte(x, Y - z), t = l * 1.42 - .02; return { m: melange('ep', T.enduit, T.platre, x, Y - z, k), t: Math.min(.98, t) };
    }
    const q = mur(x, z), arete = x < fin && bord(x, z + 1) < 1640 || bord(x - 1, z) < 1640; return arete && x < fin + 20 ? { ...q, t: q.t! + .16 } : { ...q, t: q.t - (x < fin + 30 && bord(x - 2, z + 2) < 1640 ? .14 : 0) };
  });
  d.crack(H.porte - 26, Y - 112, 46, -.25, rng(12)); d.crack(H.porte + 58, Y - 108, 60, .35, rng(13));
  fenetre(d, H.porte - 103, Y, 46, true); porte(d, H.porte, Y, 0, true);
}
/** Le crépi tombe, les lattes paraissent, elles s'élargissent, elles deviennent des planches ; et derrière les planches il n'y a rien. */
function bois(d: Bande) {
  const R = rng(88), latte = (x: number, z: number) => { const k = smooth(B.x0 + 20, B.x1 - 70, x), s = (z + 6) * (1 - .56 * k) + (noise(x * .02, 1, 5) - .5) * 5 * k; return { s, k, n: Math.floor(s / 5), f: s - Math.floor(s / 5) * 5 }; };
  const nu = (x: number, z: number) => fbm(x * .04, z * .045, 66) + smooth(B.x0 + 6, B.x0 + 86, x) * .62 - smooth(30, 0, x - B.x0) * .3 > .62;
  const casse = (x: number, n: number) => B.x1 - 74 + noise(n * 1.7, 3, 2) * 78 - (n % 3) * 9 < x;
  d.face(Y, B.x0, B.x1 + 60, 0, 196, E.bois, (x, z) => {
    if (x < B.x0 + 90 && !nu(x, z) && z < 124) return null; const q = latte(x, z), bout = (x + q.n * 37) % (60 + q.n % 3 * 17), larg = .8 + .5 * (1 - q.k);
    if (casse(x, q.n)) return casse(x - 2, q.n) ? { m: E.noir, t: .14 + (fbm(x * .05, z * .05, 3) - .5) * .2 } : { t: .72 - (z & 1) * .3 };
    if (q.f < larg || bout < 1) return { m: E.noir, t: .2 }; const ombre = x < B.x0 + 96 && (!nu(x, z + 2) || !nu(x - 2, z)), clou = q.k > .3 && (bout === 5 || bout === 6) && Math.abs(q.f - 2.6) < .4;
    return { t: .5 + (noise(q.n, Math.floor((x + q.n * 37) / 60), 7) - .5) * .24 + grain(x, q.s * (1 + q.k), 77 + q.n) * (.7 + .4 * q.k) - (ombre ? .28 : 0) + (q.f > 4.3 ? .16 : q.f < larg + .6 ? -.12 : 0) - (clou ? .4 : 0) - smooth(B.x0 + 60, B.x1, x) * .2, nz: q.f > 4.2 ? .5 : 0 };
  });
  d.face(Y, B.x1 + 60, PLAN.w, 0, 196, E.noir, (x, z) => .14 + (fbm(x * .05, z * .05, 3) - .5) * .2);
  for (let i = 0; i < 26; i++) { const x = R.int(B.x0 + 8, B.x0 + 96), y = Y + R.int(1, 12), w = R.int(1, 4); d.box(x, x + w, y, y + 1, 0, R.int(1, 2), { ...E.platre, screen: 0 }, { t: .56, edge: .1 }); } // le crépi, par terre
}
/** L'avant-toit pousse dans l'arc du lavoir ; à l'autre bout il s'en va par lambeaux. */
function avantToit(d: Bande) {
  const toit = (x: number) => x > 1628 + 12 * noise(x * .2, 1, 3);
  for (let x = 1612; x < H.x1 + 30; x++) { const u = x - 1612; for (let z = 118; z < 196; z++) {
    const fin = H.x1 + 24 - (z - 118) * .34 - 16 * noise(Math.floor(z / 6) * 1.3, 2, 8) - 5 * noise(x * .3, z * .2, 4); if (x > fin) continue;
    if (z < 123 ? !toit(x) : z < 128 ? !toit(x - 6) : x < 1622 + (z - 128) * .5 + 10 * noise(x * .15, z * .15, 6)) continue; const j = z - 128;
    if (z < 123) { if (u % 15 < 5) d.put(x, Y + 5 - z, E.poutre, .42 - (u % 15 === 4 ? .16 : 0) + (u % 15 === 0 ? .14 : 0), 0, 0, z); else d.shade(x, Y - z, .5); } else if (z < 128) d.put(x, Y + 5 - z, E.poutre, .44 + grain(x, z, 8) + (z === 127 ? .2 : 0) - (z === 123 ? .2 : 0), 0, 0, z);
    else { const q = (x + Math.floor(j / 6) * 3) % 7, r = j % 6; d.put(x, Y + 6 - z, E.tuile, .5 - j * .008 + (noise(Math.floor(x / 7), Math.floor(j / 6), 9) - .5) * .26 - (r === 5 ? .2 : 0) + (r === 0 ? .12 : 0) - (q === 0 ? .18 : q === 3 ? .08 : 0), (q - 3) * .14, .7, z); }
  } }
}
export function maisons(d: Bande) { lavoir(d); enduit(d); bois(d); avantToit(d); }
