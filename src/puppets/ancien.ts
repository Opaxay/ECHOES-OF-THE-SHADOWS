/**
 * L'ANCIEN. Un éteigneur au bout de sa vie : la même robe, la même hampe, le capuchon rejeté sur la nuque. Il a un visage, une barbe, et un dos qui ne se redresse plus.
 * Mêmes gestes et mêmes durées que l'éteigneur (`debout`, `couvre_flamme`), la même place par rapport à la flamme : CONTACT.flamme. Sa main tremble ; pas au moment de couvrir.
 */
import { DEF_ETEIGNEUR, officiant } from './eteigneur';
import { humain } from './humain';
import { bruit, lisse } from './pose';
import type { Plume } from './plume';
import { dans, entre, surTete, va, p, type Corps } from './squelette';
import type { Instant } from './personnage';

const { debout, couvre_flamme } = DEF_ETEIGNEUR.anims;

function tete(pl: Plume, c: Corps, i: Instant) {
  const n = (x: number, y: number) => dans(c.nuque, c.aBuste, x, y), h = (x: number, y: number) => dans(c.crane, c.aTete, x, y, c.tf), b = surTete(c, i.c.pointe!.pts);
  // le capuchon tombé fait un gros pli dans la nuque
  pl.doux([n(-1, 2), n(-4.4, 1.8), n(-6.6, -0.8), n(-6.4, -4.4), n(-3.4, -5), n(1.4, -2)], 60);
  pl.membre(entre(c.nuque, c.crane, 0.1), 1.9, va(c.crane, p(-0.6, -2)), 1.8);
  // un crâne nu, un grand nez, ce qui reste de cheveux au-dessus de l'oreille
  pl.doux([h(-0.4, 4.8), h(2.4, 4), h(4, 1.6), h(3.8, -1.6), h(2.2, -4), h(-1.6, -3.6), h(-4, -1), h(-4.1, 1.8), h(-2.8, 4)]); pl.plein([h(3.6, 0.6), h(5.4, -1), h(5, -1.9), h(3.2, -1.9)]);
  pl.membre(h(-3.4, -0.8), 1.5, h(-2.8, -3), 1.4);
  pl.doux([h(3.8, -2), h(4, -3.6), va(b[1]!, p(2.2, 0.6)), va(b[2]!, p(0.9, 0.6)), b[2]!, va(b[2]!, p(-1, 0.8)), va(b[1]!, p(-2.2, 0.8)), h(-1.6, -2.4)], 50);
}

export const ancien = humain({
  ...DEF_ETEIGNEUR, hauteur: 66, anims: { debout: debout!, couvre_flamme: couvre_flamme! },
  // à la place de la pointe du capuchon : la barbe
  liens: { ...DEF_ETEIGNEUR.liens, pointe: { n: 2, l: 5.2, a: 178, suit: 0.25, hz: 1.6, z: 0.3 } },
  attaches: (c, i) => ({ ...DEF_ETEIGNEUR.attaches(c, i), pointe: { o: dans(c.crane, c.hoche, 1.8, -3), parent: c.hoche } }),
  volte: { cotes: ['hx', 'ha'], tete: ['pointe'], crane: 4.4 },
  preparer(q, i) {
    q.dos = q.dos! + 15; q.cou = q.cou! + 6; q.tete = q.tete! - 12; q.by = q.by! - 0.4; q.hx = q.hx! + 2 * (1 - lisse(10, 50, Math.abs(q.ha!))) * q.tb!; // la hampe un peu plus loin : il s'y appuie
    q.ha = q.ha! + (1 - lisse(64, 78, Math.abs(q.ha!))) * (0.7 * bruit(i.t * 6, 21) + 0.4 * bruit(i.t * 2.3, 22)); DEF_ETEIGNEUR.preparer!(q, i);
  },
  dessiner: (pl, c, i) => officiant(pl, c, i, tete),
});
