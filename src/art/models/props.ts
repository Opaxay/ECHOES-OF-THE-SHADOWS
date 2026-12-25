/** OBJETS DE DÉCOR en volume : ils projettent de vraies ombres mais ne se transportent pas. */
import type { VoxelModel } from '../../core/types';
import { hash3, noise3, Sculpt, type P3 } from './sculpt';

const BOIS = '1e1220 3a2030 60343a 8a5040 b87850 e0a870';
const lerp = (a: number, b: number, t: number) => a + (b - a) * Math.max(0, Math.min(1, t));
const profile = (pts: [number, number][]) => (w: number) => { for (let i = 1; i < pts.length; i++) if (w <= pts[i]![0]) return lerp(pts[i - 1]![1], pts[i]![1], (w - pts[i - 1]![0]) / (pts[i]![0] - pts[i - 1]![0] || 1)); return pts[pts.length - 1]![1]; };

/** Poupée de chiffon affalée, un oeil-bouton manquant. */
export function poupee(): VoxelModel {
  const s = new Sculpt('poupee', 41);
  const toile = s.material('5a3c48 96705c c8a078 eed0a0 fff2cc', { grain: .14 });
  const robe = s.material('201838 3c3064 645090 9c80b0 d8b8c8', { grain: .2 });
  const laine = s.material('3c1420 7c2c28 b4502c e08848', { grain: .3 });
  const noir = s.material('0d0b1e 3a2030', {});
  for (const x of [-1, 1]) {
    s.tube([[x * 2, 1, 2], [x * 3.6, 5, 1.6], [x * 4.2, 8.6, 1.4]], 1.4, toile, .6, 1.2);
    s.ball([x * 4.3, 9, 1.8], 1.7, noir, .9);
    s.tube([[x * 2.4, 0, 8.4], [x * 4.8, 1, 5.6], [x * 5.8, 2.2, 2.6]], 1.25, x < 0 ? robe : toile, .55, 1.1);
  }
  s.lathe(0, 0, 0, 9, profile([[0, 4.4], [3, 4], [7, 2.8], [9, 2.2]]), robe, (u, v) => .5 + Math.sin(Math.atan2(v, u) * 6) * .14);
  s.ball([.8, .6, 12.2], 3.9, toile, .68);
  s.fill([-5, -5, 9], [6, 5, 18], laine, (u, v, w) => { const d = Math.hypot(u - .8, v - .2, w - 12.6); return d < 4.7 && d > 3.4 && (v < .6 || w > 14.6 + Math.sin(u * 2)) ? .55 + Math.sin(u * 2.6) * .16 : -1; });
  s.paint((u, v, w) => v > 3 && Math.hypot(u + .6, w - 12.4) < .8 ? [noir, 0] : v > 3 && ((Math.abs(u - 2.4) < .6 && Math.abs(w - 12.5) < 1.6) || (Math.abs(w - 12.5) < .6 && Math.abs(u - 2.4) < 1.6)) ? [laine, .1] : null);
  return s.build();
}

/** Panier d'osier, linge plié, anse haute. */
export function panier(): VoxelModel {
  const s = new Sculpt('panier', 43);
  const osier = s.material('2c1a28 5a3834 8c5c40 bc8850 e4b870 ffe0a0', { grain: .16, wear: .2 });
  const linge = s.material('5a5474 8c84a0 c0b8c0 ece4d8 fffaf0', { grain: .14, wear: .2 });
  const R = profile([[0, 6.4], [2, 7.2], [8, 8.4], [10, 8.8]]);
  s.lathe(0, 0, 0, 10, R, osier, (u, v, w) => { const a = Math.floor(Math.atan2(v, u) * 5.1), r = Math.floor(w / 1.9); return w > 8.6 ? .74 : (a + r) & 1 ? .62 : .32; }, w => w > 1.6 ? R(w) - 1.4 : -1);
  s.fill([-8, -8, 6], [8, 8, 13], linge, (u, v, w) => { const d = Math.hypot(u, v); return d < 7 && w < 9.6 + noise3(u * .28, v * .28, 0, 3) * 3.4 - d * .22 ? .62 + Math.sin(u * .9 + v * .5) * .14 : -1; });
  s.fill([4, 2, 5], [11, 9, 11], linge, (u, v, w) => { const d = Math.hypot(u, v); return d > R(w) - 1 && d < R(w) + 1 && Math.abs(Math.atan2(v, u) - .62) < .3 && w > 5.4 ? .66 : -1; });
  const arc: P3[] = []; for (let i = 0; i <= 14; i++) { const a = Math.PI * i / 14; arc.push([Math.cos(a) * 8.2, 0, 9 + Math.sin(a) * 10.6]); }
  s.tube(arc, .98, osier, .62); s.paint((u, v, w, m, t) => m === osier && w > 11 && ((Math.atan2(w - 9, u) * 9) | 0) % 2 ? t - .24 : null);
  return s.build();
}

/** Portemanteau : châle lourd, bonnet, une manche vide. Sous un bon angle, une femme penchée. */
export function patere(): VoxelModel {
  const s = new Sculpt('patere', 47);
  const bois = s.material(BOIS, { fiber: [.8, .8, .25], grain: .3, wear: .4 });
  const chale = s.material('1a1438 30285c 504884 7c70a4 b8a4c0 e8d8d8', { grain: .14, wear: .2, dirt: .5 });
  const bord = s.material('4a1430 8c2840 c85850 f09c6c', { grain: .1 });
  const bonnet = s.material('4a4466 8c84a0 c8c0bc f4ecdc', { grain: .12, wear: .2 });
  s.lathe(-1, 0, 0, 27, () => 1, bois, .5);
  for (const [x, y] of [[-7, 2.4], [5.4, 3.6], [-1, -6.4]] as const) s.tube([[-1, 0, 4], [(x - 1) * .5, y * .5, 1.8], [x, y, .6]], 1, bois, .55);
  for (const [x, y] of [[-4, 1], [0, 4.6], [-1, -4.6]] as const) s.tube([[-1, 0, 23.4], [(x - 1) * .6, y * .7, 23.6], [x, y, 25.6]], .85, bois, .62);
  s.tube([[-1, 0, 24], [1.6, 0, 24.4], [3.6, 0, 26.4]], .85, bois, .62);
  // châle : de face, un vêtement pendu ; de profil, un dos voûté (-u), un ventre creux, une jupe qui touche presque terre
  const back = profile([[3, -8.6], [8, -6.6], [12, -5.6], [17, -6.8], [20, -6.8], [22.5, -5.2], [24, -3], [25, -1.4]]), front = profile([[3, 7.4], [8, 5], [12, 2.6], [17, 3.4], [20, 3.8], [23.5, 3], [25, 1]]);
  const hem = (u: number, v: number) => 3.4 + Math.sin(u * 1.1 + v) * .8 + Math.max(0, v) * .25;
  s.fill([-9, -6, 2], [8, 6, 25], chale, (u, v, w) => {
    const a = back(w), b = front(w), c = (a + b) / 2, h = (b - a) / 2, q = ((u - c) / h) ** 2 + (v / (3.6 + (w < 10 ? (10 - w) * .14 : 0))) ** 2;
    return q < 1 && q > (w > 20 ? 0 : .36) && w > hem(u, v) ? .54 + Math.sin(Math.atan2(v, u - c) * 9 + w * .1) * .17 : -1;
  });
  s.paint((u, v, w, m, t) => m !== chale ? null : w < hem(u, v) + 1.6 ? [bord, .4 + t * .5] : Math.abs(w - hem(u, v) - 4) < .7 ? [bord, .5] : null);
  // bonnet accroché devant, un peu plus bas que le sommet : la tête penchée
  s.ellipsoid([3.7, 0, 25.4], [3.4, 3.3, 3.5], bonnet, (u, v, w) => .6 + Math.sin(u * 1.8) * .1);
  s.fill([4, -4, 21], [9, 4, 28], bonnet, (u, v, w) => { const d = Math.hypot(v, w - 25) , r = 3.4 + (u - 5) * .3; return u < 7 && d < r && d > r - 1.2 ? .8 : -1; });
  return s.build();
}

function braseroAs(lit: boolean): VoxelModel {
  const s = new Sculpt('brasero', 53);
  const fer = s.material('141828 2c3448 4c5a68 7c8c88 b8bc9c f0ecc0', { grain: .3, wear: .5, dirt: .4 });
  const rouille = s.material('28142c 5c2834 944430 c87444', { grain: .4 });
  const braise = lit ? s.material('c83020 f06028 ffa040 ffe080', { grain: .9, wear: 0, dirt: 0, emissive: 1 }) : s.material('141022 28202e 443a44 6c5c5c', { grain: .9 });
  for (let i = 0; i < 3; i++) { const a = i * Math.PI * 2 / 3 + .52; s.tube([[Math.cos(a) * 6.6, Math.sin(a) * 6.6, 0], [Math.cos(a) * 3.4, Math.sin(a) * 3.4, 6], [Math.cos(a) * 6.4, Math.sin(a) * 6.4, 11.6]], 1, fer, .5); }
  s.lathe(0, 0, 5, 6.4, () => 4.4, fer, .6, () => 2.8);
  const R = profile([[9, 3.4], [10, 5.4], [12, 7.6], [14, 8.6], [16, 9.2], [17.4, 9.8]]);
  s.lathe(0, 0, 9, 17, R, fer, (u, v, w) => w > 15.8 ? .72 : .46, w => w > 11 ? R(w) - 1.6 : -1);
  s.paint((u, v, w, m, t) => m === fer && w > 9 && noise3(u * .35, v * .35, w * .4, 6) > .6 ? [rouille, t] : null);
  s.fill([-9, -9, 11], [9, 9, 18], braise, (u, v, w) => { const d = Math.hypot(u, v); return d < R(Math.min(w, 16)) - 1.5 && w < 14.6 + noise3(u * .5, v * .5, 0, 8) * 3 - d * .16 ? .3 + hash3(u, v, w, 3) * .5 : -1; });
  return s.build();
}
export const brasero = () => braseroAs(false);
export const braseroAllume = () => braseroAs(true);

/** Grande roue de manoeuvre sur son bâti, un rayon cassé. `tour` : de combien elle a tourné, en radians, dans le sens des aiguilles. */
export function roue(tour = 0): VoxelModel {
  const s = new Sculpt('roue', 59);
  const bois = s.material(BOIS, { grain: .36, wear: .4 });
  const fer = s.material('141828 2c3448 4c5a68 7c8c88 b8bc9c f0ecc0', { grain: .3, wear: .4 });
  const Z = 17;
  s.fill([-14, 0, 3], [14, 3, 31], bois, (u, v, w) => { const d = Math.hypot(u, w - Z); return d < 13 && d > 10.6 ? (d > 12 ? .66 : .46) : -1; });
  s.paint((u, v, w, m) => { const d = Math.hypot(u, w - Z), a = (Math.atan2(w - Z, u) + tour) * 4 / Math.PI; return d > 10 && Math.abs(a - Math.round(a)) < .1 ? [fer, .55] : null; });
  for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4 + .2 - tour, r = i === 5 ? 5.4 : 11; s.tube([[0, 1.5, Z], [Math.cos(a) * r, 1.5, Z + Math.sin(a) * r]], .95, bois, .6); }
  for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2 + .2 - tour; s.tube([[Math.cos(a) * 11.8, 2, Z + Math.sin(a) * 11.8], [Math.cos(a) * 11.8, 6.4, Z + Math.sin(a) * 11.8]], 1, bois, .8); }
  s.fill([-4, -4, Z - 4], [4, 5, Z + 4], fer, (u, v, w) => Math.hypot(u, w - Z) < (v > 3 ? 1.6 : 3) ? .6 : -1);
  for (const x of [-1, 1]) s.tube([[0, -3, Z], [x * 6.4, -3.4, 1]], 1.5, bois, .42);
  s.box([-9, -5, 0], [9, -1, 2], bois, .4); s.box([-1, -4, Z - 1], [1, 0, Z + 1], fer, .4);
  return s.build();
}

/** Haute cruche d'eau, bec et anse. */
export function cruche(): VoxelModel {
  const s = new Sculpt('cruche', 61);
  const terre = s.material('301c34 5c3c4c 8c6464 b89080 e0c0a0 fff0d0', { grain: .14, wear: .3 });
  const bleu = s.material('182858 2c5088 5088b0 98c8d0', { grain: .1 });
  const R = profile([[0, 4], [1, 4.4], [6, 6.6], [10, 6.8], [15, 4], [18, 2.9], [20, 3.4], [22, 4.2]]);
  s.lathe(0, 0, 0, 22, R, terre, .58, w => w > 14 ? R(w) - 1.2 : -1);
  s.paint((u, v, w) => Math.hypot(u, v) < R(w) - 1 && w > 14 ? [terre, .06] : Math.abs(w - 12.4) < .6 || Math.abs(w - 5.4) < .6 ? [bleu, .5] : w > 6 && w < 12 && Math.abs(Math.sin(Math.atan2(v, u) * 4) * 2.2 - w + 9) < .7 ? [bleu, .6] : null);
  s.fill([-8, -2, 19], [-3, 2, 23], terre, (u, v, w) => Math.abs(v) < (u + 7.4) * .5 && w > 17.6 - u * .5 && w < 23 ? .7 : -1);
  s.tube([[3.4, 0, 20.4], [7, 0, 20], [8.6, 0, 16.4], [6.2, 0, 11.4]], 1.05, terre, .66);
  return s.build();
}

function bougieAs(lit: boolean): VoxelModel {
  const s = new Sculpt('bougie', 67);
  const fer = s.material('141828 2c3448 4c5a68 7c8c88 b8bc9c', { grain: .24, wear: .5 });
  const cire = s.material('6a4c50 a88870 dcc49c fff0cc', { grain: .12, wear: .1, ...(lit ? { emissive: .22 } : {}) });
  const meche = s.material(lit ? 'ffb040 ffe890' : '0d0b1e 2a2030', lit ? { emissive: 1 } : {});
  s.lathe(0, 0, 0, 2, w => w < 1 ? 4.2 : 5, fer, .6, w => w > 1 ? 3.9 : -1);
  s.fill([4, -2, 0], [9, 2, 4], fer, (u, v, w) => { const d = Math.hypot(u - 6.3, w - 1.8); return d < 1.9 && d > .8 && Math.abs(v) < .7 ? .7 : -1; });
  s.lathe(0, 0, 1, 8, w => 2.1 + (w < 2.4 ? .9 : 0), cire, .8);
  s.box([-3, 0, 1], [-1, 2, 6], cire, .62); s.box([1, 1, 1], [2.2, 2.6, 4], cire, .6);
  s.paint((u, v, w, m) => m === cire && w > 7 && Math.hypot(u, v) < 1.2 ? [cire, .4] : null);
  s.box([-1, -1, 8], [0, 0, 10], meche, .5); s.box([0, -1, 8], [1, 0, 9], meche, .1);
  return s.build();
}
export const bougie = () => bougieAs(false);
export const bougieAllumee = () => bougieAs(true);
