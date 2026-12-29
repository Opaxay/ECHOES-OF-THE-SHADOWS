/**
 * OBJETS DU DESSOUS, épisode 4. Tous fixes, plats et de face, comme ceux du théâtre : le géant de bois et ses ailes, chacun à sa distance
 * du mur (leurs ombres ne se rejoignent que d'un endroit), et la petite maison, dont l'ombre est à la taille de quelqu'un.
 */
import type { VoxelModel } from '../../core/types';
import { hash3, Sculpt } from './sculpt';

const BOIS = '1e1220 3a2030 60343a 8a5040 b87850 e0a870', PIN = '2c1c2c 58383c 8c6048 bc8c5c dcb880 f4dca4', FER = '141828 2c3448 4c5a68 7c8c88 b8bc9c', OR = '4a3430 8a5c34 d0a048 f8dc88 fff8d0';
const plat = (v: number, t = 1) => Math.abs(v) < t;

/** Hauteur des épaules du géant, px : c'est là que ses ailes se boulonnaient. */
export const EPAULES = 60;
/** Le contour du géant, px : demi-largeur de la robe à la hauteur z, de la cloche à z - 66 (-1 : rien), et le trajet d'un bras. L'ombre qui s'éveille (src/levels/dessous.dessins.ts) lit les mêmes nombres : au raccord, rien ne bouge. */
export const GEANT = {
  robe: (z: number) => z > 60 ? 14.6 - (z - 60) ** 2 * .13 : z > 40 ? 11.6 + (z - 40) * .15 : 11.6 + (40 - z) * .2,
  cloche: (q: number) => q < 0 ? -1 : q < 4 ? 14.4 - q * .7 : q < 21 ? 11.6 - (q - 4) ** 2 * .017 : q < 24 ? 5 : q < 27 ? 3.6 : -1,
  bras: [[11, 62], [19, 47], [23.5, 30], [24, 22]] as readonly (readonly [number, number])[],
};
/** Géant de contreplaqué peint, 93 px : une cloche pour tête, une longue robe, les mains ouvertes vers le bas. Il ne fait pas peur. */
export function geant_bois(): VoxelModel {
  const P = 1.5, s = new Sculpt('geant_bois', 163, 64), robe = s.material('141830 26305a 40548c 6484b0 98b4c8 d0dcd4', { grain: .22, wear: .3, dirt: .3 }), bronze = s.material('2a2430 5a4038 946838 cc9c4c f0cc7c fff0b8', { grain: .14, wear: .3 });
  const main = s.material(PIN, { grain: .1, wear: .2 }), fer = s.material(FER, { grain: .2, wear: .5 }), bois = s.material(BOIS, { grain: .2, wear: .3 }), encre = s.material('1c1428 3c2838', { grain: 0, wear: 0, dirt: 0 }), rose = s.material('a04c48 d87c64 f0a888', { grain: .1, wear: 0 });
  const peindre = (m: number, z0: number, z1: number, l: number, ok: (x: number, z: number) => number) => { s.fill([-l / P, -1, z0 / P], [l / P, 1, z1 / P], m, (u, _v, w) => ok(u * P, w * P)); };
  // la robe : épaules rondes, taille un peu prise, ourlet qui s'évase en festons
  peindre(robe, 3, 69, 24, (x, z) => { return Math.abs(x) < GEANT.robe(z) && z > 3 + Math.abs(Math.sin(x * .42)) * 3 ? .5 + Math.sin(x * .75 + z * .03) * .12 : -1; });
  // les bras : loin du corps, un jour franc entre les deux
  for (const c of [-1, 1]) s.tube(GEANT.bras.slice(0, 3).map(([x, z]) => [c * x / P, 0, z / P]), 3.4 / P, robe, .56, 4.6 / P);
  for (const c of [-1, 1]) { s.ball([c * 24 / P, 0, 24 / P], 3.3 / P, main, .62); for (const d of [-2.6, 0, 2.6]) s.tube([[(c * 24 + d) / P, 0, 23 / P], [(c * 24 + d * 1.5) / P, 0, 17 / P]], 1.1 / P, main, .56); }
  // la cloche
  peindre(bronze, 64, 93, 16, (x, z) => { const q = z - 66; return Math.abs(x) < GEANT.cloche(q) ? .52 + (q < 2 || q > 4 && q < 5.6 ? .22 : 0) - x * .012 : -1; });
  s.carve((_u, v) => Math.abs(v) > 1);
  // ce qu'on y a peint : deux paupières baissées, des joues, une lampe sur le coeur ; et les platines vides des ailes
  s.paint((u, v, w, m) => {
    const x = u * P, z = w * P, a = Math.abs(x); if (v < 0) return m === robe || m === bronze ? [bois, .5] : null;
    if (m === bronze && z < 84) { if (Math.abs(Math.hypot(a - 5.4, z - 79) - 2.9) < .8 && z < 79) return [encre, .4]; if (Math.hypot(a - 8, z - 73) < 1.7) return [rose, .6]; if (a < 2.4 && Math.abs(z - 71.6 - a * a * .16) < .8) return [encre, .6]; }
    if (m === robe) { if (Math.hypot(a - 8.4, z - EPAULES) < 3.1) return [fer, .5 + (Math.hypot(a - 8.4, z - EPAULES) < 1.2 ? -.4 : .2)]; const q = Math.hypot(x, (z - 46) * .8); if (q < 3) return [bronze, 1]; if (q < 5.4 && ((Math.atan2(z - 46, x) * 8 / Math.PI + 32 | 0) & 1)) return [bronze, .7]; if (z < 11 && z > 7.6) return [bronze, .62]; if (a < .8 && z < 40) return [robe, .24]; }
    return null;
  });
  for (const c of [-1, 1]) { s.box([c * 7 - 1, -1, 0], [c * 7 + 1, 1, 4], bois, .5); s.box([c * 7 - 1.2, -6, 0], [c * 7 + 1.2, 5, 1.6], bois, .56); }
  return s.build(P);
}

/** Largeur d'une aile, px, et hauteur du boulon qui la tenait. */
export const AILES = { l: 31, boulon: 17 } as const;
/** Ses ailes, sur leur barre, pendues à part : longues plumes découpées, les pointes en haut. 62 px de large. */
export function ailes_bois(): VoxelModel {
  const s = new Sculpt('ailes_bois', 167, 64), plume = s.material('4a4058 7c7084 b0a4a4 dccfb8 f8f0d8', { grain: .14, wear: .24, dirt: .3 }), or = s.material(OR, { grain: .1 }), bois = s.material(BOIS, { grain: .2, wear: .3 }), fer = s.material(FER, { wear: .5 });
  s.fill([-31, -1, 0], [31, 1, 34], plume, (u, _v, w) => {
    const x = Math.abs(u) / AILES.l; if (x < .1 || x > 1) return -1; const haut = 17 + 15.5 * Math.sin(Math.min(1, x / .72) * 1.57) - Math.max(0, x - .72) * 34;
    // six plumes : la plus longue au milieu, chacune arrondie du bout
    const p = (x - .1) / .9 * 6, n = Math.floor(p), q = p - n - .5, bas = [11, 5.5, 2, 1.5, 6, 13][n]! + q * q * 9; return w < haut && w > bas ? .56 + (q > .34 ? -.3 : q < -.3 ? .14 : 0) + (w > haut - 7 ? .12 : 0) : -1;
  });
  s.paint((u, v, w, m, t) => { if (m !== plume || v < 0) return null; const x = Math.abs(u) / AILES.l, haut = 17 + 15.5 * Math.sin(Math.min(1, x / .72) * 1.57) - Math.max(0, x - .72) * 34; return w > haut - 2 ? [or, .7] : hash3(u | 0, 0, w | 0, 5) > .985 ? [bois, .5] : Math.abs(w - haut + 8 + Math.sin(u) * .8) < .6 ? [plume, t - .3] : null; });
  s.box([-7, -.9, AILES.boulon - 1.4], [7, .9, AILES.boulon + 1.4], bois, .5); for (const c of [-1, 1]) s.ball([c * 4, 0, AILES.boulon], 1.7, fer, .7);
  return s.build();
}

/** La petite maison, px : demi-largeur dedans, plafond, faîte, et le pas de la porte. Tout ce qui y vit est donné par `u` (depuis le milieu), pieds au plancher (`sol`). */
export const MAISON = { l: 25, mur: 25, faite: 39, sol: 2, dame: -19.4, table: -9, /** demi-longueur de la table : on y tient à trois sans se toucher */ long: 6.8, enfant: 15, chien: 20.2, /** la chaise vide, en face d'elle */ chaise: 3.4, /** la porte de chez eux, fermée : une planche vue par la tranche. Dehors, c'est après elle */ porte: 25, /** au-dessus du plancher : les sièges, la table, le petit tabouret */ siege: 4.9, plateau: 8.4, tabouret: 2.8 } as const;
type Etage = 'maison' | 'murs' | 'sans_enfant';
/**
 * Petite maison sans façade : une table mise pour trois, une dame assise, un tabouret d'enfant, un enfant et son cerf-volant, un chien. En face de la dame, sur l'autre chaise, un bout de bois à peine dégrossi.
 * `murs` : la maison et ses meubles sans personne, pour l'ombre seule, quand ceux de l'ombre bougent ; la chaise vide n'y est pas, elle bouge aussi. Le fond est un papier huilé : la lumière y passe, il n'est donc jamais dans l'ombre (`fond` = l'image seule).
 */
function maison(id: 'maison_poupee' | 'maison_ombre' | 'maison_murs' | 'maison_sans_enfant', o: { quoi: Etage; fond: boolean }): VoxelModel {
  const P = .875, s = new Sculpt(id, 173, 64), M = MAISON, k = (v: number) => v / P;
  const pin = s.material(PIN, { grain: .16, wear: .3, dirt: .4 }), tuile = s.material('3c1a2c 6c2c38 a04840 d07050 f0a078', { grain: .2, wear: .3 }), papier = s.material('6a5048 a87c54 dcb070 f8dc98', { grain: .1, wear: 0, dirt: .2 }), chene = s.material(BOIS, { grain: .1, wear: .3 });
  const peau = s.material('8c5444 d89c74 f8d8ac', { grain: 0, wear: .1 }), robe = s.material('5c2038 a03848 d8685c', { grain: .06, wear: .2 }), bleu = s.material('20386c 3c68a4 7cacd0', { grain: .06, wear: .2 }), poil = s.material('3c2428 74483c b07c54', { grain: .1 }), brut = s.material('8c6c4c c4a070 ecd4a0 fff0c8', { grain: .5, wear: .1 }), rouge = s.material('b02c34 f05848', { grain: 0 });
  const boite = (x0: number, x1: number, z0: number, z1: number, m: number, t = .5, e = 1) => { s.box([k(x0), -e, k(z0)], [k(x1), e, k(z1)], m, t); }, trait = (a: [number, number], b: [number, number], r: number, m: number, t = .5) => { s.tube([[k(a[0]), 0, k(a[1])], [k(b[0]), 0, k(b[1])]], k(r), m, t); }, rond = (x: number, z: number, r: number, m: number, t = .6) => { s.ball([k(x), 0, k(z)], k(r), m, t); };
  if (o.fond) s.fill([k(-M.l), -4, k(M.sol)], [k(M.l), -3, k(M.mur + 12)], papier, (u, _v, w) => { const x = u * P, z = w * P; return z < M.mur + 1 || Math.abs(x) < (M.faite - z) * 1.5 ? .52 + (((x + 90) / 4 | 0) & 1 ? .1 : 0) - (Math.abs(z - 14) < .5 ? .3 : 0) : -1; });
  // plancher, mur de gauche plein ; à droite le mur s'arrête au-dessus de la porte, et le plancher dépasse un peu : le pas de la porte
  s.box([k(-M.l - 1), -4, 0], [k(M.l + 1), 3, k(M.sol)], pin, .6); s.box([k(-M.l - 1), -2, 0], [k(-M.l + .4), 2, k(M.mur)], pin, .5); s.box([k(M.l - .4), -2, k(M.mur - 3.4)], [k(M.l + 1), 2, k(M.mur)], pin, .5); s.box([k(-M.l - 1), -2, k(M.mur - 1)], [k(M.l + 1), 2, k(M.mur + .6)], pin, .56);
  // deux pentes, et une cheminée
  s.fill([-32, -3, k(M.mur - 2)], [32, 3, k(M.faite + 1)], tuile, (u, _v, w) => { const x = Math.abs(u * P), z = w * P, h = M.faite - x * (M.faite - M.mur + 1.4) / (M.l + 3); return x < M.l + 3 && z < h && z > h - 2.6 ? .5 + (((u | 0) % 4) === 0 ? -.24 : 0) + (z > h - .9 ? .16 : 0) : -1; });
  boite(-15, -10.6, M.mur + 5, M.faite + 2, tuile, .36, 2);
  // la table, un bol devant chacun ; deux chaises face à face, et entre elles le tabouret du petit
  const S = M.sol, H = S + M.plateau, A = S + M.siege; boite(M.table - M.long, M.table + M.long, H - 1.3, H, chene, .7, 1.8); for (const c of [1 - M.long, M.long - 1]) boite(M.table + c - .55, M.table + c + .55, S, H - 1.2, chene, .46);
  for (const c of [-4.8, 0, 3.2]) boite(M.table + c - .9, M.table + c + .9, H, H + 1.1, brut, .6); boite(M.table - 1.8, M.table + 1.8, S + M.tabouret - .9, S + M.tabouret, chene, .62); for (const c of [-1.3, 1.3]) boite(M.table + c - .4, M.table + c + .4, S, S + M.tabouret - .8, chene, .4);
  const chaise = (x: number, c: 1 | -1) => { boite(x - 2.8, x + 2.8, A - 1.3, A, chene, .66); for (const d of [-2.3, 2.3]) boite(x + d - .5, x + d + .5, S, A - 1.2, chene, .44); boite(x - c * 2.4 - .6, x - c * 2.4 + .6, A - .6, S + 13.4, chene, .56); boite(x - c * 2.4 - .95, x - c * 2.4 + .95, S + 12.4, S + 14, chene, .7); };
  // celle qui est vide n'est pas dans l'ombre des murs seuls : on la tire (`siege`, src/levels/dessous.dessins.ts)
  chaise(M.dame, 1); if (o.quoi !== 'murs') chaise(M.chaise, -1);
  // la porte. Dans l'ombre des murs seuls il n'y en a pas : c'est qu'elle va s'ouvrir
  if (o.quoi !== 'murs') boite(M.porte - .5, M.porte + .6, S, M.mur - 3.4, chene, .5, 1.6);
  if (o.quoi !== 'murs') {
    // le bout de bois : trois coups de couteau, et l'on s'est arrêté
    s.fill([k(M.chaise - 2.4), -1, k(A)], [k(M.chaise + 1.9), 1, k(A + 8.6)], brut, (u, _v, w) => { const x = u * P - M.chaise + .3, z = w * P - A; return x > -2 + (z > 5.6 ? (z - 5.6) * .5 : 0) && x < 1.9 - (z > 4.2 && z < 5.6 ? .8 : 0) ? .56 + (z > 5.6 ? .3 : 0) : -1; });
    // la dame, assise, un bras sur la table ; la nuque et le chignon se découpent
    s.fill([k(M.dame - 4), -1, k(S)], [k(M.dame + 5), 1, k(S + 15)], robe, (u, _v, w) => { const x = u * P - M.dame, z = w * P - S; return z < 6.4 ? (x > -1.4 && x < 4 - z * .08 ? .5 : -1) : x > -1.8 + (z - 7) * .06 && x < 2 - (z - 7) * .05 && z < 13 ? .6 : -1; });
    trait([M.dame + .8, S + 11.2], [M.dame + 5, S + 9.4], .75, robe, .7); rond(M.dame + .8, S + 15.4, 2, peau, .7); rond(M.dame - .3, S + 16, 1.9, chene, .2); rond(M.dame - 1.9, S + 17, 1.2, chene, .2);
    // le chien, assis, qui regarde la chaise
    const C = M.chien; trait([C - 1.4, S + 1.6], [C + .8, S + 4.6], 1.5, poil, .56); boite(C + .5, C + 1.5, S, S + 4, poil, .5); rond(C + 1.4, S + 6.4, 1.5, poil, .7); boite(C + 2, C + 3.7, S + 5.5, S + 6.7, poil, .6); boite(C + .2, C + 1, S + 7, S + 8.7, poil, .3); trait([C - 2, S + .8], [C - 3.6, S + 2.4], .55, poil, .5);
    // l'enfant, bras levé, et son cerf-volant
    if (o.quoi !== 'sans_enfant') {
      const E = M.enfant; for (const c of [-1, 1]) boite(E + c * 1.1 - .7, E + c * 1.1 + .7, S, S + 4, chene, .3); s.fill([k(E - 3), -1, k(S + 3.6)], [k(E + 3), 1, k(S + 9)], bleu, (u, _v, w) => { const x = u * P - E, z = w * P - S - 3.6; return Math.abs(x) < 2.5 - z * .22 ? .6 : -1; });
      rond(E, S + 10.8, 2.2, peau, .7); s.paint((u, _v, w, m) => m === peau && Math.abs(u * P - E) < 3 && w * P > S + 11.6 ? [chene, .3] : null); trait([E - 1.4, S + 8], [E - 2.8, S + 5], .65, bleu, .5); trait([E + 1.4, S + 8], [E + 2.8, S + 11.6], .65, bleu, .7); trait([E + 2.8, S + 11.6], [E + 4.6, S + 16.4], .4, chene, .6);
      s.fill([k(E + 1.6), -1.4, k(S + 15)], [k(E + 7.6), 1.4, k(S + 23)], rouge, (u, _v, w) => { const x = Math.abs(u * P - E - 4.6), z = w * P - S - 19.6; return z > 0 ? (x < 2.6 - z * .95 ? .8 : -1) : x < 2.6 + z * .62 ? .5 : -1; });
    }
  }
  return s.build(P);
}
export const maison_poupee = () => maison('maison_poupee', { quoi: 'maison', fond: true });
export const maison_sans_enfant = () => maison('maison_sans_enfant', { quoi: 'sans_enfant', fond: true });
/** Les deux ombres : habitée, et vide. */
export const maison_ombre = () => maison('maison_ombre', { quoi: 'maison', fond: false });
export const maison_murs = () => maison('maison_murs', { quoi: 'murs', fond: false });
