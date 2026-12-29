/**
 * LE COSTUME DE L'HOMME AU CHAPEAU À PLUME : son chapeau, ses affaires sur leur portant, et les mêmes par terre.
 * Le portant n'est pas un meuble : deux montants, un soulier au bout de chacun. À la lampe il doit faire un monsieur, debout, le chapeau sur la tête. Tout est de face, à plat ou presque : l'ombre reste la même d'où qu'elle vienne.
 */
import type { VoxelModel } from '../../core/types';
import { Sculpt, type P3 } from './sculpt';

export const BOIS = '1e1220 3a2030 60343a 8a5040 b87850 e0a870', LAITON = '4a3430 8a5c34 d0a048 f8dc88 fff8d0';
export const FEUTRE = '140c22 281a3c 40285c 64407c 946498', PLUME = '8c4c3c c8805c ecc8a4 f8ecdc fffcf4';
/** Le bois du portant : du tilleul, bien plus pâle que les planches et que l'étoffe, c'est lui qu'on doit voir d'abord. */
export const TILLEUL = '3a2438 7c5448 b88c64 e4c490 fcecc4';
export const VELOURS = '1c1026 381e3c 5a3052 824a66 aa7486 d8aca4';

/**
 * La plume d'autruche, de face : une crosse qui part du galon, passe par-dessus la calotte et retombe. `k` : sa taille ; `n` : ses barbes, tournées vers le dehors.
 * Aucune autre plume du jeu n'est ronde : celles du corbeau et du livre sont droites.
 */
function autruche(s: Sculpt, m: number, x: number, y: number, z: number, k: number, epais: number) {
  // elle monte, passe, et sa pointe retombe
  const bez = (t: number, p: readonly number[]) => (1 - t) ** 3 * p[0]! + 3 * t * (1 - t) ** 2 * p[1]! + 3 * t * t * (1 - t) * p[2]! + t ** 3 * p[3]!;
  const pts = Array.from({ length: 41 }, (_, i) => [x + k * bez(i / 40, [0, .4, 9.6, 12.6]), z + k * bez(i / 40, [0, 9.6, 13.4, 4])] as const);
  s.fill([x - 4 * k, y - epais, z - 5 * k], [x + 17 * k, y + epais, z + 14 * k], m, (u, _v, w) => {
    let near = 99, at = 0, cote = 0; pts.forEach(([a, b], i) => { const d = Math.hypot(u - a, w - b); if (d < near) { near = d; at = i / 40; const [c, e] = pts[Math.min(40, i + 1)]!, [f, g] = pts[Math.max(0, i - 1)]!; cote = Math.sign((c - f) * (w - b) - (e - g) * (u - a)); } });
    // large au milieu, pincée à la tige, ronde au bout ; les barbes du dehors sont plus longues et se séparent
    const corps = Math.sin((.1 + at * .74) * Math.PI), dehors = cote > 0, barbe = dehors && k > .7 ? .5 * Math.max(0, Math.sin(at * 34)) : 0;
    if (near > (k < .7 ? k * 1.6 : k) * corps * (dehors ? 2.9 - barbe * 1.6 : 1.9)) return -1; return near < .55 * k ? .5 : .74 + (dehors ? .12 : -.12) - barbe * .3 - (at < .22 ? .3 : 0) - (at > .86 ? .12 : 0);
  });
}
/** Le chapeau : large bord relevé d'un côté, calotte ronde, galon d'or, et sa plume. `o` : le milieu du bord. Partout le même, sur le portant, par terre ou dans la main. */
export function coiffe(s: Sculpt, o: P3) {
  const feutre = s.material(FEUTRE, { grain: .08, wear: .3, dirt: .4 }), or = s.material(LAITON, { grain: 0, wear: .1 }), plume = s.material(PLUME, { grain: .03, wear: 0, dirt: .16 }), [x, y, z] = o;
  // le bord : il plonge à gauche et se relève à droite, du côté de la plume
  s.fill([x - 11, y - 8, z - 2], [x + 11, y + 8, z + 5], feutre, (u, v, w) => { const a = (u - x) / 10.4, b = (v - y) / 7.2, d = Math.hypot(a, b); return d < 1 && Math.abs(w - z - (a > 0 ? a * a * 2.8 : -a * a * .9) - .6) < .8 ? .46 + (d > .88 ? .3 : 0) : -1; });
  s.fill([x - 6, y - 6, z], [x + 6, y + 6, z + 8], feutre, (u, v, w) => { const h = w - z, r = h < 4.6 ? 5.2 - h * .12 : 4.7 - (h - 4.6) ** 2 * .34; return r > 0 && Math.hypot(u - x, (v - y) * 1.1) < r ? .5 : -1; });
  s.paint((u, v, w, m) => m === feutre && w > z + 1.2 && w < z + 3 && Math.hypot(u - x, (v - y) * 1.1) < 5.6 && Math.hypot(u - x, (v - y) * 1.1) > 3.8 ? [or, .6] : null);
  autruche(s, plume, x + 3.2, y + 4.6, z + 2.4, 1, 1.1); s.ball([x + 3.6, y + 5, z + 2.6], 1.2, or, .8);
}
/** Le même, à la tête d'un pantin : 10 px de bord, la plume plus vive encore, sinon on ne la verrait pas. */
export function petiteCoiffe(s: Sculpt, [x, y, z]: P3) {
  const feutre = s.material(FEUTRE, { grain: 0, wear: .3, dirt: .3 }), or = s.material(LAITON, { grain: 0 }), plume = s.material(PLUME, { grain: 0, wear: 0, dirt: 0 });
  s.fill([x - 6, y - 2, z - 1], [x + 6, y + 2, z + 6], feutre, (u, v, w) => { const a = u - x, h = w - z, bord = a > 0 ? a * a * .05 : -a * a * .012; return Math.abs(v - y) < 2 && (Math.abs(a) < 5.4 && Math.abs(h - bord - .6) < .8 || Math.abs(v - y) < 1.2 && h > 0 && Math.abs(a) < 3.1 - Math.max(0, h - 2.6) ** 2 * .5 && h < 4.4) ? .52 : -1; });
  s.paint((u, _v, w, m) => m === feutre && Math.abs(w - z - 2) < .5 && Math.abs(u - x) < 3.2 ? [or, .6] : null);
  autruche(s, plume, x + 2, y, z + .8, .52, 1.1);
}

/** Le chapeau seul, posé sur son bord. */
export function chapeau_plume(): VoxelModel { const s = new Sculpt('chapeau_plume', 211); coiffe(s, [-4, -1, .6]); return s.build(); }

/**
 * Les mêmes, quand il n'y a plus personne. Le milieu (0, 0) est la place du petit : la manche passe devant lui et le tient. Tout le reste est à sa gauche, là où l'homme était debout.
 * Vue de haut, la veste est à plat, le col au fond : c'est à ce dessin-là, celui d'un habit sur un lit, qu'on la reconnaît.
 */
export function habits_tombes(): VoxelModel {
  const s = new Sculpt('habits_tombes', 227, 64), velours = s.material(VELOURS, { grain: .06, wear: .2, dirt: .5 }), nuit = s.material('0a0e22 121a3c 1e2c60 2e4280 4860a4', { grain: .04, wear: .3, dirt: .4 }), cuir = s.material('0a0812 1a1222 2e2030 4a3440 86646c', { grain: .06, wear: .3 }), linge = s.material('6c5c74 a89cac dcd4d0 fffaf0', { grain: .06, wear: .2 }), laiton = s.material(LAITON, { grain: 0 });
  const plat = (z: number, m: number, f: (u: number, v: number) => number) => s.fill([-32, -24, z], [18, 22, z + 1], m, (u, v) => f(u, v));
  // la cape, étalée comme elle a glissé : des plis qui partent tous de l'agrafe
  for (const z of [0, 1]) plat(z, nuit, (u, v) => { const a = Math.atan2(v + 12, u + 13), d = Math.hypot((u + 13) * .94, v + 12), bord = 27 + Math.sin(a * 8) * 2 - z * 1.8; if (a < .5 || a > 2.75 || d > bord) return -1; const pli = Math.sin(a * 15); return z && pli < 0 ? -1 : .34 + pli * .26 + (d > bord - 1.4 ? .24 : 0); });
  // la veste : épaules, taille prise, basques fendues. `q` : du col (0) à l'ourlet (1)
  const veste = (u: number, v: number) => { const q = (v + 12.4) / 23, e = u + 17.4 - (v + 12) * .1; if (q < 0 || q > 1) return null; const L = q < .12 ? 3.4 + q * 32 : q < .5 ? 7.2 - (q - .12) * 6 : 4.9 + (q - .5) * 8; return Math.abs(e) < L && !(q > .62 && Math.abs(e) < (q - .62) * 5) ? { q, e, bord: L - Math.abs(e) } : null; };
  for (const z of [1, 2, 3, 4]) plat(z, velours, (u, v) => { const k = veste(u, v); return !k || k.bord < (z - 1) * .8 || z > 3 && k.q > .84 ? -1 : k.bord < 1 ? .2 : .56 + (k.q > .55 ? Math.sin(k.e * 1.6) * .16 : 0) - (Math.abs(k.e - 1.4) < .5 ? .34 : 0); });
  s.paint((u, v, w, m) => { const k = m === velours && w > 2 ? veste(u, v) : null; return !k ? null : k.q < .46 && Math.abs(k.e) < 2.1 - k.q * 2.6 + Math.sin(v * 1.9) * .4 || k.q < .07 ? [linge, .74 + Math.sin(v * 1.9) * .2] : Math.abs(k.e - 2.8) < .5 && k.q > .2 && k.q < .9 && ((v + 40 | 0) % 3) === 0 ? [laiton, .74] : null; });
  // la manche de gauche, le long du corps ; celle de droite fait le tour du petit, et se referme
  s.tube([[-24, -8, 2.2], [-26.8, -1, 2], [-27.6, 5, 1.8]], 1.9, velours, .5, 2.3); s.lathe(-27.8, 6.2, 0, 2.8, () => 1.4, linge, .6);
  s.tube([[-10.6, -8, 2.8], [-10, 1, 2.6], [-6.4, 8.6, 2.5], [0, 11.8, 2.4], [6.6, 9.8, 2.3], [10.4, 4, 2.1]], 2, velours, .6, 2.4); s.tube([[10.4, 4, 2.1], [10.9, 2, 2]], 2.5, velours, .3); s.lathe(11, .4, 0, 2.8, () => 1.4, linge, .6); s.ball([8.8, 7.6, 4], .8, laiton, .7);
  // le portant, couché derrière : son pied à gauche, sa boule à droite. La veste en a glissé, avec son cintre
  const bois = s.material(TILLEUL, { fiber: [.1, .5, .5], grain: .1, wear: .1, dirt: .2 }); s.tube([[-21, -16, 2.6], [27, -16, 1.6]], .85, bois, .84); s.ball([28.4, -16, 2.2], 2.2, bois, .8); s.tube([[-17, -16, 2.4], [-15.6, -16, 2.4]], 1.5, bois, .84);
  for (const [u, v, z] of [[-27, -25, 1], [-28.6, -9, 1], [-30.6, -16, 6]] as const) s.tube([[-20, -16, 2.6], [(u - 20) / 2 - 1, (v - 16) / 2, 1.6 + z * .4], [u, v, z]], 1, bois, .8, .85);
  // la canne, là où elle a fini de rouler
  s.tube([[-30, 18.6, .7], [-10, 20.4, .7]], .7, cuir, .24); s.ball([-9, 20.5, 1.4], 1.5, laiton, .8);
  return s.build();
}

/** Ses souliers. Eux n'ont pas bougé : côte à côte, la pointe vers la salle. */
export function souliers(): VoxelModel {
  const s = new Sculpt('souliers', 229), cuir = s.material('0a0812 1a1222 2e2030 4a3440 86646c', { grain: .06, wear: .4 }), laiton = s.material(LAITON, { grain: 0 });
  for (const x of [-3.4, 3.4]) { s.fill([x - 3, -5, 0], [x + 3, 5, 6], cuir, (u, v, w) => { const e = Math.abs(u - x); return Math.hypot(e / 2.4, v > 0 ? v / 4.4 : v / 3.4) < 1 && w < (v > .4 ? 3 - v * .24 : 5) && !(w > 3 && e < 1.2 && v < -.2 && v > -2.4) ? .56 : -1; }); s.box([x - .9, .6, 2], [x + .9, 1.6, 3.6], laiton, .8); }
  return s.build();
}
