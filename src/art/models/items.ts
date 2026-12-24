/**
 * OBJETS TRANSPORTABLES. Chaque forme est pensée deux fois : belle à voir, et utile en ombre sous un angle précis
 * (la « face » d'un modèle est tournée vers +v, le sud). Détails des ombres : docs/SOLUTIONS.md.
 */
import type { VoxelModel } from '../../core/types';
import { hash3, noise3, Sculpt, type P3 } from './sculpt';

const BOIS = '1e1220 3a2030 60343a 8a5040 b87850 e0a870';
const lerp = (a: number, b: number, t: number) => a + (b - a) * Math.max(0, Math.min(1, t));
/** profil par points (hauteur, rayon) */
const profile = (pts: [number, number][]) => (w: number) => { for (let i = 1; i < pts.length; i++) if (w <= pts[i]![0]) return lerp(pts[i - 1]![1], pts[i]![1], (w - pts[i - 1]![0]) / (pts[i]![0] - pts[i - 1]![0] || 1)); return pts[pts.length - 1]![1]; };

/** Cuir recousu : deux peaux, une bande claire, une pièce rapportée. Disque sous tous les angles. */
export function balle(): VoxelModel {
  const s = new Sculpt('balle', 3);
  const rouge = s.material('3a1024 741c30 ac3034 d8543c f48a56 ffc084', { grain: .16, wear: .2 });
  const creme = s.material('5a3c48 96705c c8a078 eed0a0 fff2cc', { grain: .16, wear: .2 });
  s.ball([0, 0, 5], 5.12, rouge, (u, v, w) => .56 + (w - 5) * .03);
  s.paint((u, v, w) => {
    const q = u * .5 + (w - 5) * .82 - v * .28, a = Math.atan2(v, u);           // bande inclinée
    if (Math.abs(q) < 1.25) return [creme, .66];
    if (Math.abs(q) < 2.1) return [rouge, Math.sin(a * 9) > .1 ? .18 : .5];      // points de couture
    return u < -1.4 && v > 0 && q < 0 ? [rouge, .34] : null;                    // pièce plus sombre
  });
  return s.build();
}

/** Chaise d'enfant à dossier à barreaux, peinture bleue écaillée, assise de paille. Dossier (nord) étroit, pieds avant (sud) plus écartés. */
export function chaise(): VoxelModel {
  const s = new Sculpt('chaise', 7);
  const bois = s.material(BOIS, { fiber: [.5, .5, .22], grain: .2, wear: .4 });
  const bleu = s.material('16203c 24466a 3c7490 6ca6ac acd4c4 e4f0d8', { fiber: [.4, .4, .2], grain: .16, wear: .2 });
  const paille = s.material('4a2c34 7e5440 b08450 d8b468 f6e09c', { grain: .2, wear: .1 });
  for (const x of [-1, 1]) {
    s.box([x > 0 ? 3 : -5, -5, 0], [x > 0 ? 5 : -3, -3, 26], bleu, .52);
    s.box([x > 0 ? 4 : -6, 3, 0], [x > 0 ? 6 : -4, 5, 11], bleu, .52);
    for (const w of [3, 7]) s.fill([-6, -4, w], [6, 4, w + 1], bois, (u, v) => Math.abs(u - x * (4.5 + v * .125)) < .6 ? .42 : -1);
  }
  for (const w of [1, 6]) s.box([-4, -5, w], [4, -3, w + 1], bois, .4);           // traverses arrière
  for (const w of [2, 5]) s.box([-5, 3, w], [5, 4, w + 1], bois, .48);            // traverses avant
  for (const w of [15, 19]) s.box([-4, -5, w], [4, -3, w + 1], bleu, .62);        // barreaux du dossier
  s.box([-4, -5, 23], [4, -3, 25], bleu, .68);
  s.fill([-6, -5, 10], [6, 5, 12], paille, (u, v, w) => Math.abs(u) < 5 + (v + 5) * .1 ? .5 + (Math.abs(u) * .9 > Math.abs(v) ? ((v + 20) | 0) % 2 : ((u + 20) | 0) % 2) * .22 + (w > 11 ? .08 : -.2) : -1);
  s.paint((u, v, w, m, t) => m === bleu && noise3(u * .2 + 9, v * .2, w * .19, 5) > .6 - (w < 3 ? .2 : 0) ? [bois, .55] : null);
  s.carve((u, v, w, m) => m === paille && Math.hypot(u - 2.5, v - 2) < 1.4 && w > 11);
  return s.build();
}

/** Manteau d'enfant raidi par la boue sur sa croix de bois, bottines dessous. De face un enfant sans tête, de profil un trait. */
export function manteau(): VoxelModel {
  const s = new Sculpt('manteau', 11);
  const laine = s.material('3a2034 6c3c3c a86a38 dc9c3c f8c858 fff0a0', { grain: .16, wear: .22, dirt: .4 });
  const col = s.material('1c1230 38203e 5c3448 885458 b88a74', { grain: .2 });
  const bois = s.material(BOIS, { grain: .3 });
  const cuir = s.material('120c20 2c1a30 4e2c3a 7c4a48 b07c64', { grain: .2, wear: .5 });
  const HW = profile([[4, 6.4], [7, 5.5], [11, 4.5], [15, 4.5], [17, 4.6], [18.6, 4], [19, 3.2], [20, 3.2]]);
  // manches : un peu écartées, pour qu'un jour reste entre le bras et le corps
  for (const x of [-1, 1]) {
    s.tube([[x * 3.4, 0, 16.6], [x * 6.2, .2, 13], [x * 8.6, .6, 8.6]], 1.75, laine, .5, 1.6);
    s.paint((u, v, w, m, t) => m === laine && Math.sign(u) === x && Math.abs(u) > 7.2 && w < 9.6 ? [col, .5] : null);
    s.tube([[x * 8.4, .6, 9], [x * 9.2, .7, 7.2]], .6, bois, .5);
    // bottines : pointe vers le sud
    s.fill([-5, -2, 0], [5, 4, 4], cuir, (u, v, w) => { const d = Math.abs(u - x * 2.6); return d < 1.6 && (w > 2 ? v > -1.6 && v < 1.4 : v > -1.6 && v < 3.4 - (w > 1 ? 1 : 0)) ? (w < 1 ? .2 : .55) : -1; });
  }
  s.fill([-8, -3, 4], [8, 3, 20], laine, (u, v, w) => {
    const h = HW(w), deep = 1.5 + (w < 9 ? (9 - w) * .12 : 0); if (Math.abs(u) > h || Math.abs(v) > deep * Math.sqrt(1 - (u / (h + .8)) ** 2) + .25) return -1;
    const pli = Math.sin(u * 1.55 + (w - 12) * .06 * u) * (w < 12 ? .13 : .04);        // plis de l'évasé
    return .62 + pli - (w < 6 ? (6 - w) * .06 : 0);
  });
  // col montant, raide et vide : assez large pour qu'on y pose quelque chose
  s.fill([-4, -4, 17], [4, 4, 20], col, (u, v, w) => { const d = Math.max(Math.abs(u) / 3.6, Math.abs(v) / 3.1, (Math.abs(u) + Math.abs(v)) / 5.9); return d <= 1 && (d > .6 || w < 19) ? (w > 19 ? .75 : .55) : -1; });
  s.box([-1, -1, 12], [0, 0, 20], bois, .7);
  s.paint((u, v, w, m) => m !== bois && w > 17 && Math.abs(u) < 2.2 && Math.abs(v) < 1.9 ? [col, -.6] : null);   // l'intérieur du col est noir : il n'y a personne
  s.paint((u, v, w, m, t) => {
    if (m !== laine) return null;
    if (v > .4 && Math.abs(u - .5) < .6) return ((w | 0) % 3 === 0 && w > 6) ? [bois, .95] : [laine, .22];   // fermeture et boutons
    if (v > .3 && u > -4.6 && u < -1.8 && w > 6 && w < 9) return [col, w > 8 || u < -4 ? .85 : .6];          // pièce cousue
    if (w < 6 && noise3(u * .5, v * .5, w * .4, 4) > .5 + (w - 4) * .1) return [cuir, .6];                  // boue séchée
    return null;
  });
  return s.build();
}

/** Losange de papier déchiré, croix de baguettes, queue à noeuds. */
export function cerfvolant(): VoxelModel {
  const s = new Sculpt('cerfvolant', 5);
  const rouge = s.material('3c1028 78203a b43a40 e06a48 ffa468', { grain: .3, wear: .1 });
  const creme = s.material('5c4454 947870 c8ac90 f0dcb4 fff6d8', { grain: .3, wear: .1 });
  const bois = s.material(BOIS, { grain: .2 });
  const bleu = s.material('142850 24508c 4488b4 88c4cc', { grain: .2 });
  const MID = 21, TOP = 31, LOW = 6, W = 9.2, bow = (u: number) => u * u * .022;
  s.fill([-10, -2, LOW], [10, 4, TOP], rouge, (u, v, w) => {
    const h = w > MID ? (TOP - w) / (TOP - MID) * W : (w - LOW) / (MID - LOW) * W;
    return Math.abs(u) <= h && Math.abs(v - bow(u)) < .56 ? .6 : -1;
  });
  s.paint((u, v, w) => ((u > 0) !== (w > MID)) ? [creme, .68] : null);
  // l'oeil peint au centre : le dessin de l'enfant
  s.paint((u, v, w) => { const d = Math.hypot(u, (w - MID) * 1.25); return d < 1.3 ? [bleu, 0] : d < 3.2 ? [bleu, .75] : null; });
  s.carve((u, v, w) => Math.hypot(u - 3.2, (w - 15.6) * .8) < 1.5 + noise3(u, v, w, 3) * .6 || (u < -5 && w > 21.8 && w < 23.4 - (u + 5) * .1));  // une brûlure, un accroc
  s.box([-.6, -1, LOW], [.6, 0, TOP], bois, .6);
  s.fill([-9, -1, MID - .5], [9, 3, MID + .5], bois, (u, v) => Math.abs(v - bow(u) + 1) < .56 ? .5 : -1);
  const tail: P3[] = [[0, 0, 6], [1.2, .4, 4.4], [4.2, 1, 3.2], [7, 1.4, 1.6], [10.4, 1.2, 1], [13.6, .6, 2.6]];
  s.tube(tail, .62, bois, .8);
  for (const [k, m] of [[2, bleu], [3, creme], [4, rouge], [5, bleu]] as const) { const p = tail[k]!; s.fill([p[0] - 2, p[1] - 1.4, p[2] - 2], [p[0] + 2, p[1] + 1.4, p[2] + 2.2], m, (u, v, w) => { const x = Math.abs(u - p[0]), z = Math.abs(w - p[2]); return x < 2 && z < .5 + x * .62 && Math.abs(v - p[1]) < .8 && x > .1 ? .7 : -1; }); }
  return s.build();
}

/** Seau de cuivre à pied : debout une coupe, renversé une cloche. L'anse est tombée côté sud. */
export function seau(): VoxelModel {
  const s = new Sculpt('seau', 13);
  const cuivre = s.material('2c1428 5c2838 94443a c87444 eca85c ffe09c', { grain: .1, wear: .4, dirt: .3 });
  const creux = s.material('2c1428 44202e 682e34 94443a', { grain: .1, wear: 0, dirt: 0 });
  const vert = s.material('1c3c48 34686a 5c9888 9cc4a4', { grain: .3 });
  const fer = s.material('1c2030 38404c 5c6a68 8c9484 c8bc88', { grain: .3, wear: .4 });
  const R = profile([[0, 3.7], [1, 3.7], [1.5, 2.4], [2.6, 1.8], [3.4, 2.8], [4, 4.6], [6, 6.1], [8, 6.5], [11, 6.7], [14, 7.4], [15.4, 8.4], [16.4, 9.6], [18, 9.9]]);
  s.lathe(0, 0, 0, 18, R, cuivre, (u, v, w) => { return .56 + (w > 16 ? .2 : 0) - (w > 8 && w < 9 ? .26 : 0) - (w > 13 && w < 14 ? .2 : 0); }, w => w > 7 ? R(w) - 2 : -1);
  s.paint((u, v, w, m, t) => noise3(u * .3, v * .3, w * .16, 9) > .56 + Math.abs(w - 6) * .03 ? [vert, .1 + t * .8] : null);  // vert-de-gris près du pied
  s.paint((u, v, w) => Math.hypot(u, v) < R(w) - .95 && w > 6.5 ? [creux, w < 8.4 ? 0 : (w - 6) / 12] : null);
  // l'anse, articulée sous la lèvre, est tombée contre la panse : invisible en ombre quand la lampe est dans l'axe nord-sud
  const arc: P3[] = []; for (let i = 0; i <= 12; i++) { const a = Math.PI * i / 12; arc.push([Math.cos(a) * 8.1, Math.sin(a) * 9.8, 15.6 - Math.sin(a) * 6]); }
  s.tube(arc, .72, fer, .7);
  s.fill([-2.4, 7, 7], [2.4, 12, 12], s.material(BOIS, { grain: .2 }), (u, v, w) => Math.hypot(v - 9.6, w - 9.6) < 1.35 ? .66 : -1); // poignée de bois
  return s.build();
}

/** Cruche ronde à col très court, vernis coulé, une petite anse. Disque net seulement anse cachée. */
export function pot(): VoxelModel {
  const s = new Sculpt('pot', 17);
  const terre = s.material('3a1828 6c3038 a4543e d08454 f0b880 ffe4b0', { grain: .1, wear: .2 });
  const vernis = s.material('10264a 1a4c6c 2c7c88 58b0a0 a8e0c0 f0fff0', { grain: .08, wear: .3 });
  s.ellipsoid([0, 0, 5.4], [5.62, 5.62, 5.42], terre, (u, v, w) => .55 + (w - 5) * .02);
  s.lathe(0, 0, 9.4, 13, w => w > 12 ? 3.5 : 2.5, terre, .95, w => w > 11 ? 2.1 : -1);
  s.tube([[2.6, 0, 11.8], [5.6, 0, 11.4], [6.7, 0, 8.8], [5.2, 0, 6.8]], .82, vernis, .62);
  s.paint((u, v, w, m) => { const a = Math.atan2(v, u), drip = 5.2 + Math.sin(a * 3 + 1) * 1.3 + Math.sin(a * 7) * .9; return m === terre && w > drip && w < 10.9 ? [vernis, w > drip + 1 ? .56 : .34] : null; });
  s.paint((u, v, w) => v > 0 && Math.abs(u + 2.2 + Math.sin(w * 1.3) * .7) < .5 && w > 4 && w < 10 ? [vernis, 0] : null);        // fêlure
  s.paint((u, v, w) => w > 10.9 && Math.hypot(u, v) < 2.2 ? [terre, -.5] : null);
  return s.build();
}

/** Trophée : crâne de cerf sur son écu de bois, deux grands bois à deux andouillers. */
export function bois_cerf(): VoxelModel {
  const s = new Sculpt('bois_cerf', 19);
  const os = s.material('3c2c40 786068 b09c8c dccca8 fff4d4', { grain: .24, wear: .3, dirt: .9 });
  const corne = s.material('28182c 54343c 8a5c4c bc9068 e8c898', { grain: .4, fiber: [.8, .8, .3], wear: .3 });
  const ecu = s.material(BOIS, { grain: .4, fiber: [.3, .8, .8] });
  s.fill([-5, -2, 0], [5, 0, 10], ecu, (u, v, w) => Math.abs(u) < Math.min(4.3, 1.4 + w * .85) - (w > 9 ? 1.2 : 0) ? (Math.abs(u) > Math.min(4.3, 1.4 + w * .85) - 1.1 ? .72 : .42) : -1);
  s.fill([-4, 0, 1], [4, 5, 10], os, (u, v, w) => {
    const h = w > 5.5 ? 3 - Math.max(0, w - 8.4) * .9 : 1.4 + (w - 1) * .3, d = w > 6 ? 2.6 - Math.max(0, w - 8.6) : 2.2 + (6 - w) * .28;
    return Math.abs(u) < h && v < d * Math.sqrt(1 - (u / (h + .4)) ** 2) + .8 ? .72 : -1;
  });
  s.paint((u, v, w) => (Math.hypot(Math.abs(u) - 1.9, w - 6.6) < 1.05 && v > 1) || (Math.abs(u) < .9 && Math.abs(u) > .2 && w < 3.4 && w > 1.6 && v > 1.6) ? [os, -.4] : null);
  for (const x of [-1, 1]) {
    s.tube([[x * 1.8, .4, 9], [x * 4.4, 0, 11.4], [x * 7.6, -.6, 14], [x * 9.4, -.4, 18], [x * 9, .4, 22], [x * 7.2, 1.2, 26]], 1.28, corne, .6, .6);
    s.tube([[x * 3.6, .2, 10.6], [x * 4.4, 1.6, 13.4], [x * 3.8, 2.4, 16.6]], 1, corne, .78, .8);   // maître andouiller, vers l'avant
    s.tube([[x * 9, -.4, 16.6], [x * 11.6, -.2, 18.6], [x * 12.6, .4, 22]], .95, corne, .78, .5);
  }
  s.paint((u, v, w, m, t) => m === corne && w > 20 ? t + .2 : null);
  return s.build();
}

/** Cage à oiseau en laiton, porte ouverte, perchoir. */
export function cage(): VoxelModel {
  const s = new Sculpt('cage', 23);
  const or = s.material('241a30 4c3a3c 806444 b89450 e8cc78 fff6c0', { grain: .1, wear: .2, dirt: .2 });
  const bois = s.material(BOIS, { grain: .3 });
  s.lathe(0, 0, 0, 2, w => w < 1 ? 8.6 : 8, bois, .55);
  s.lathe(0, 0, 2, 3, () => 8, or, .7, () => 6.9);
  const dome = (w: number) => w < 15 ? 7.6 : 7.6 * Math.sqrt(Math.max(0, 1 - ((w - 15) / 7.4) ** 2));
  for (let b = 0; b < 10; b++) {
    const a = (b + .5) * Math.PI / 5; if (b === 1) continue;                         // un barreau arraché : la porte
    const pts: P3[] = []; for (const w of [2, 9, 15, 18, 20, 21.6, 22.4]) { const r = dome(w), k = b === 7 && w === 9 ? 1.2 : 0; pts.push([Math.cos(a) * r + k, Math.sin(a) * r, w]); }
    s.tube(pts, .56, or, .6);
  }
  s.lathe(0, 0, 14.4, 15.4, () => 8.1, or, .75, () => 6.9);
  s.ball([0, 0, 22.8], 1.4, or, .8);
  s.fill([-3, -1, 23], [3, 1, 29], or, (u, v, w) => Math.abs(Math.hypot(u, w - 25.8) - 2) < .7 && Math.abs(v) < .7 ? .8 : -1);
  s.tube([[-7, 0, 8], [7, 0, 8]], .6, bois, .6);
  s.fill([3, 8, 3], [12, 13, 14], or, (u, v, w) => { const q = u - 5, on = Math.abs(v - 7.4 - q * .55) < .7 && q > 0 && q < 6; return on && (w < 4 || w > 12.6 || (q | 0) % 2 === 0) ? .7 : -1; });   // porte ouverte
  s.fill([-3, -3, 2], [3, 3, 3.4], s.material('5a5474 9890a0 d8d0c8 fffaf0', { grain: .4 }), (u, v, w) => hash3(u, v, 1, 4) > .72 && Math.hypot(u, v) < 3 ? .8 : -1);   // quelques plumes
  return s.build();
}

/** Chandelier à trois branches, cire fondue. De profil, un simple cierge. */
export function chandelier(): VoxelModel {
  const s = new Sculpt('chandelier', 29);
  const fer = s.material('141828 2c3448 4c5a68 7c8c88 b8bc9c f0ecc0', { grain: .26, wear: .5, dirt: .4 });
  const cire = s.material('6a4c50 a88870 dcc49c fff0cc', { grain: .16, wear: .1 });
  s.lathe(0, 0, 0, 3, profile([[0, 5.4], [1, 5.4], [1.5, 3.6], [3, 1.6]]), fer, .55);
  s.lathe(0, 0, 3, 19, profile([[3, 1.4], [6, 1], [7, 1.9], [8, 1.9], [9, 1], [13, 1.1], [14, 2.1], [15, 2.1], [16, 1.1], [19, 1.1]]), fer, .55);
  const cup = (x: number, w: number, tall: number) => {
    s.lathe(x, 0, w, w + 2, q => q > w + 1 ? 2.2 : 1.4, fer, .7); s.lathe(x, 0, w + 2, w + 2 + tall, () => 1.3, cire, .8);
    s.box([x - 1.6, .4, w + 1], [x - .4, 2, w + 2 + tall * .5], cire, .62); s.box([Math.floor(x), -1, w + 2 + tall], [Math.floor(x) + 1, 0, w + 3 + tall], fer, .1);
  };
  for (const x of [-1, 1]) s.tube([[0, 0, 11], [x * 3.4, 0, 9.4], [x * 7.2, 0, 10.6], [x * 8.6, 0, 14]], .98, fer, .6);
  cup(0, 19, 5); cup(-8.5, 14, 3); cup(8.5, 14, 6);
  return s.build();
}

/** Branche morte, fourchue, moussue d'un côté. */
export function branche(): VoxelModel {
  const s = new Sculpt('branche', 31);
  const bois = s.material('1c1628 3c3044 64505a 92786c c0a48c e8d4b0', { grain: .5, fiber: [.9, .9, .25], wear: .3 });
  const mousse = s.material('12283a 1c4448 2f6650 62904e a8b850', { grain: .4 });
  s.tube([[-1, 0, 0], [.4, 0, 6], [-1, .4, 11], [.6, .2, 16], [0, -.6, 21], [2.4, -1, 26], [2, -.6, 31]], 1.9, bois, .5, .6);
  s.tube([[-.6, .2, 9.4], [-4.6, .8, 13], [-6.4, 1.4, 18], [-9.6, 1.2, 21.6]], 1.2, bois, .55, .6);
  s.tube([[-6, 1.2, 16.6], [-5.4, 2, 21], [-6.6, 2.4, 25]], .8, bois, .6, .56);
  s.tube([[.5, .2, 15], [4.6, -1.4, 18], [8.8, -1, 19.6], [11, .4, 23]], 1.05, bois, .55, .56);
  s.tube([[7, -1.2, 18.8], [9.6, -2.4, 16.6]], .7, bois, .6);
  for (const [x, y] of [[-5, 1.6], [3.8, 2.6], [1.4, -4]] as const) s.tube([[-.6, 0, 2.6], [x * .6, y * .6, 1], [x, y, .5]], 1.1, bois, .45, .7);
  s.paint((u, v, w, m, t) => u < 0 && noise3(u * .4, v * .4, w * .3, 8) > .52 ? [mousse, t + .05] : null);
  return s.build();
}
