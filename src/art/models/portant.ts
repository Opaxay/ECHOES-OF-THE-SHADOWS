/**
 * LE PORTANT : les affaires de l'homme au chapeau à plume, rangées sur leur bois. Il y a deux choses ici, et elles ne disent pas la même :
 * ce qu'on voit, un pied tourné, un cintre, une veste ouverte sur rien ; et ce que la lampe en fait (`corps`), un monsieur debout, chapeau sur la tête.
 * Le premier dessin suivait l'ombre : un joueur neuf y a vu un vieillard voûté. L'œil et la lampe ont donc chacun leur sculpture (`dessin`, types.ts).
 */
import type { VoxelModel } from '../../core/types';
import { BOIS, coiffe, LAITON, TILLEUL, VELOURS } from './costume';
import { noise3, Sculpt } from './sculpt';

const NOMS = ['porte_habit', 'porte_habit_tete_nue', 'porte_habit_nu'] as const;

/** `sans` : 0 tout y est, 1 il n'a plus son chapeau, 2 il ne reste que le bois. */
export const porte_habit = (sans: 0 | 1 | 2): VoxelModel => ({ ...corps(sans), dessin: portant(sans, sans < 2) });
/** Le même sans les souliers, pour quand il se couche : eux ne bougent pas. */
export const portantSeul = (): VoxelModel => portant(1, false);

/** L'axe du bois, un peu en retrait : les souliers sont devant. */
const Y = -4;
/** px : le milieu des souliers, à gauche du pied. La paire reste là quand tout le reste tombe (salle.ts). */
export const PAIRE = 13;
/** Un soulier verni, de face, la pointe en dehors : le même dessin, au pixel, que la paire qui restera par terre. */
const SOULIER = ['.vvvv.....', '.dvvh.....', '.ddGG.....', '.bdGGh....', '.bbbbbhh..', '.bbbbbbhh.'];

/** Ce qu'on voit. Tout ce qui pend pend droit, à plat ; entre le col et le chapeau il n'y a que le bois. */
function portant(sans: 0 | 1 | 2, chausse: boolean): VoxelModel {
  const s = new Sculpt(NOMS[sans], 223, 64), bois = s.material(TILLEUL, { fiber: [.5, .5, .1], grain: .1, wear: .1, dirt: .2 });
  // le bois : un mât tourné, trois pieds cambrés, un cintre, et la boule qui attend un chapeau
  s.lathe(0, Y, 4, 48, w => w > 8 && w < 10 || w > 14 && w < 15.4 ? 2 : 1.3, bois, .84);
  for (const [x, y] of [[-10, -1], [10, -1], [3, 7]] as const) s.tube([[0, Y, 7.6], [x * .5, Y + y * .5, 5.6], [x * .86, Y + y * .86, 2], [x, Y + y, .9]], 1.25, bois, .8, 1.1);
  s.tube([[-11, Y + 1, 34.8], [-5, Y + 1, 37.2], [0, Y + 1, 38], [6, Y + 1, 37.2], [16.6, Y + 1, 34]], 1.1, bois, .84); s.ball([0, Y, 49], 3, bois, .8);
  if (sans === 2) return s.build();
  const velours = s.material(VELOURS, { grain: .06, wear: .14, dirt: .3 }), dedans = s.material('140c22 24142e 3c2038', { grain: 0, wear: 0, dirt: 0 }), or = s.material(LAITON, { grain: 0, wear: 0, dirt: 0 }), nuit = s.material('101a3c 1e2e64 34509c 5878c4 8ca8e0', { grain: .04, wear: .1, dirt: .3 }), linge = s.material('6c5c74 a89cac dcd4d0 fffaf0', { grain: 0, wear: 0, dirt: 0 }), cuir = s.material('1c1224 4a2c38 7c4a48 b07858', { grain: 0, wear: .1 });
  // la veste, ouverte : deux pans plats, et entre eux la doublure sombre et le mât
  const bord = (w: number) => w > 32 ? 8.6 - (w - 32) * .8 : w > 25 ? 6.6 + (w - 25) * .28 : 6.6 + (25 - w) * .2, jour = (w: number) => w > 34 ? 2.6 + (w - 34) * .1 : 2.8 + (34 - w) * .08;
  s.fill([-10, Y - 3, 16], [10, Y - 1, 39], dedans, (u, _v, w) => Math.abs(u) < bord(w) - 1 && w > 16.6 ? .5 : -1);
  s.fill([-10, Y + 2, 14], [10, Y + 4, 40], velours, (u, _v, w) => { const a = Math.abs(u); return a < bord(w) && a > jour(w) && w > 14.6 + (a - 3) * .12 ? .48 + (w > 35 ? .16 : 0) + (a - jour(w) < 2.2 && w > 27 ? .18 : 0) + (w < 24 ? Math.sin(a * 1.9) * .1 : 0) : -1; });
  // elle tient par une épaule ; de l'autre elle a glissé, et le bout du cintre dépasse
  s.fill([-12, Y + 2, 32], [8, Y + 4, 42], velours, (u, _v, w) => { const z = 38 - Math.abs(u) * .18 - Math.max(0, -u - 5) * .24; return Math.abs(u) > 3 && u < 7.4 && Math.abs(w - z) < 2 - Math.max(0, u - 5) * .6 && u > -11.4 ? .62 : -1; });
  s.paint((u, v, w, m) => m !== velours || v < Y + 2 ? null : Math.abs(u) - jour(w) < 1 ? [or, .56] : null);
  // les manches, vides : plates, droites, à l'écart du corps qu'il n'y a pas, le pli au milieu, et rien au bout
  for (const x of [-1, 1]) s.fill([x > 0 ? 6 : -15, Y + 1, 18], [x > 0 ? 15 : -6, Y + 3, 37], velours, (u, _v, w) => { const e = Math.abs(u) - 9 - (37 - w) * .13; return Math.abs(e) < 2 && w < 36.4 - Math.max(0, e + .6) * .8 ? .5 - (Math.abs(e) < .5 ? .16 : 0) + (e > 1 ? .12 : 0) : -1; }).paint((u, v, w, m) => m === velours && v > Y + 1 && v < Y + 3 && Math.abs(u) > 8.6 && w < 22.4 ? w < 19.2 ? [dedans, 0] : w < 21 ? [linge, .62] : [or, .5] : null);
  // la cape, passée sur un bout du cintre
  s.fill([-22, Y - 2, 9], [-7, Y, 38], nuit, (u, _v, w) => { const h = 37.4 - w, g = -12.4 - Math.min(4.4, h * .5) - h * .06; return u > g && u < -8 && w > 10 + Math.sin(u * 1.5) * .7 ? .5 + Math.sin(u * 1.7 + .6) * .26 : -1; });
  // la canne, pendue par son cordon à l'autre bout ; elle ne touche pas terre
  s.tube([[15.6, Y + 2, 36.6], [14.6, Y + 2, 33.6], [15.6, Y + 2, 32], [16.6, Y + 2, 33.6], [15.6, Y + 2, 36.6]], .55, or, .5); s.ball([15.6, Y + 2, 31], 1.7, or, .8); s.tube([[15.6, Y + 2, 30], [15.6, Y + 2, 6]], .95, cuir, .8); s.box([14.6, Y + 1, 4.4], [16.6, Y + 3, 6.4], or, .6);
  if (chausse) for (const c of [0, 1]) s.fill([-PAIRE - 10, -1, 0], [-PAIRE + 10, 0, 7], cuir, () => -1), SOULIER.forEach((l, r) => [...l].forEach((k, i) => { const x = -PAIRE + (c ? i : -1 - i), t = 'vbdh'.indexOf(k); if (k !== '.') s.box([x, -1, 6 - r], [x + 1, 0, 7 - r], k === 'G' ? or : cuir, k === 'G' ? .75 : [0, .4, .66, 1][t]!); }));
  // la poussière de tout ce temps
  s.paint((u, v, w, m) => m === velours && w > 34.6 && noise3(u * .7, v * .5, w * .7, 7) > .56 ? [linge, .3] : null);
  if (sans === 0) coiffe(s, [0, Y - 4, 48.8]); // posé en arrière : entre lui et le col, on voit le mur
  return s.build();
}

/** Ce que la lampe en fait : un monsieur, deux jambes, une canne. C'est l'ancien portant, à la case près : les ombres du lieu sont réglées sur lui. */
function corps(sans: 0 | 1 | 2): VoxelModel {
  const s = new Sculpt(NOMS[sans], 223, 64);
  const bois = s.material(BOIS, { fiber: [.5, .5, .1], grain: .2, wear: .3 }), laiton = s.material(LAITON, { grain: 0 });
  // deux montants, une traverse, un cintre, une boule de bois pour la tête
  for (const x of [-1, 1]) { s.tube([[x * 5, 0, 2], [x * 3.4, 0, 26], [x * 1.4, 0, 42]], 1.1, bois, .5); s.box([x * 5 - 1, -5, 0], [x * 5 + 1, 5, 2], bois, .5); }
  s.box([-4.6, -.8, 13], [4.6, .8, 14.6], bois, .6); s.tube([[-8, 0, 39], [0, 0, 41.6], [8, 0, 39]], 1.1, bois, .6); s.lathe(0, 0, 40, 45, () => 1.2, bois, .6); s.ball([0, 0, 46.4], 3.4, bois, .66);
  if (sans === 2) return s.build();
  const velours = s.material(VELOURS, { grain: .08, wear: .2, dirt: .5 }), linge = s.material('6c5c74 a89cac dcd4d0 fffaf0', { grain: .08 }), cuir = s.material('120c20 2c1a30 4e2c3a 7c4a48', { grain: .1, wear: .3 }), nuit = s.material('0c1026 18204a 2c3a74 4c62a4', { grain: .08, wear: .2 });
  for (const x of [-1, 1]) { s.fill([x * 5.6 - 4, -3, 0], [x * 5.6 + 4, 5, 5], cuir, (u, v, w) => { const e = (u - x * 5.6) * x; return Math.abs(v - 1) < 2 && e > -2 && e < (w > 2 ? 1.6 : 4.4) && w < 4.6 ? .6 : -1; }); s.box([x * 5.6 - 1, 2.6, 2.4], [x * 5.6 + 1, 3.4, 4], laiton, .8); }
  // la veste, pendue droit : épaules, taille prise, basques ; elle s'arrête au-dessus des genoux et laisse voir deux jambes
  const L = (w: number) => w > 40 ? 6.6 - (w - 40) * 1.5 : w > 31 ? 4.9 + (w - 31) * .19 : 4.9 + (31 - w) * .24;
  s.fill([-9, -3, 21], [9, 3, 43], velours, (u, v, w) => { const a = Math.abs(u); return a < L(w) && Math.abs(v) < 2.2 - (a > 5 ? .6 : 0) && !(w < 29 && a < (29 - w) * .16) ? .46 + (w > 38 ? .16 : 0) + Math.sin(u * 1.3) * (w < 30 ? .12 : .04) : -1; });
  // deux manches vides, de travers : l'une pend, l'autre s'accroche à la canne
  s.tube([[-6.2, 0, 40], [-8.6, 0, 34], [-9, 0, 26.6]], 1.8, velours, .5, 2.2); s.tube([[6.2, 0, 40], [9.4, 0, 35], [11.6, 0, 30.6]], 1.8, velours, .56, 2.2);
  for (const [x, z] of [[-9, 25.6], [12.4, 29.4]] as const) s.ball([x, .2, z], 1.7, linge, .74);
  // jabot, boutons, collet ; la poussière de tout ce temps sur les épaules
  s.fill([-2, 1, 32], [2, 3.4, 41], linge, (u, _v, w) => Math.abs(u) < 1.5 - (41 - w) * .06 + Math.sin(w * 1.6) * .3 ? .7 + Math.sin(w * 1.6) * .16 : -1); s.ellipsoid([0, .4, 42.4], [4, 2.8, 1.5], linge, .74);
  s.paint((u, v, w, m) => m !== velours ? null : v > 1 && Math.abs(u - 2.6) < .5 && w > 24 && w < 38 && (w | 0) % 4 === 0 ? [laiton, .7] : w > 40 && noise3(u * .5, v * .5, w * .5, 7) > .5 ? [linge, .16] : null);
  // la cape, d'une seule épaule : sinon l'ombre porterait une robe ; la canne, plantée de l'autre côté
  s.fill([-15, -4, 11], [-3, -1, 42], nuit, (u, _v, w) => { const h = 41.6 - w; return u > -8 - Math.min(4.4, h * .4) - h * .03 && u < -4.6 - (w < 24 ? (24 - w) * .1 : 0) && w > 11.6 + Math.sin(u * 1.4) * .6 ? .42 + Math.sin(u * 1.5) * .24 : -1; });
  s.ball([-6, -.6, 41], 1.2, laiton, .8);
  s.tube([[14.6, 0, 0], [13.4, 0, 31]], .9, bois, .64); s.ball([13.3, 0, 32.2], 1.7, laiton, .8); s.box([13, -.9, 0], [16, .9, 1.4], laiton, .5);
  if (sans === 0) coiffe(s, [0, 0, 47.6]);
  return s.build();
}
