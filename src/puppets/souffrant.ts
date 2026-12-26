/**
 * LE SOUFFRANT. Un très vieil homme couché, maigre sous sa couverture, un genou qui ne se baisse plus.
 * Il se cache les yeux. Tout ce qu'il ressent passe par ce bras-là, par son souffle, et par ce genou.
 *
 * Même squelette que les vivants, couché : 0 degré est debout, -90 est sur le dos. `facing: 1` = la tête à l'est (`envers`).
 * `se_detend` se parcourt : `allure: 0`, puis `animTime` de 0 à 28, dans les deux sens. Le souffle, lui, garde son temps.
 */
import type { PuppetPose } from '../core/types';
import { atelier, borne, lisse, mel, type Anim, type Cle } from './pose';
import type { Plume } from './plume';
import { humain } from './humain';
import { dans, entre, p, RAD, REPOS, surTete, va, type Corps, type Gabarit } from './squelette';
import type { Instant, Personnage } from './personnage';

const gabarit: Gabarit = { cuisse: 10.6, tibia: 10.6, reins: 6, buste: 9.5, cou: 2.2, crane: 3.9, bras: 8.8, avant: 8.2, carrure: 0.6 };
/** flanc : roulé sur le côté, dos à nous. enfle : ce que la poitrine prend en plus du souffle */
const base: PuppetPose = {
  ...REPOS, by: 3.6, bx: 1, bust: -80, dos: 7, cou: 8, tete: -70, m1x: 5, m1y: -8, m2x: 6, m2y: -9, a1: 60, a2: 60, f1x: 14.6, f2x: 20.4, f1y: 0.6, f2y: 1, g1: 1, g2: 1, k1: 0.5, k2: 0.5,
  rf: 0.32, ra: 1.5, bouche: 0.14, flanc: 0, enfle: 0,
};
const { cles } = atelier(base);

/** L'avant-bras en travers des yeux, le coude en l'air. La main pend de l'autre côté. */
const CACHE: PuppetPose = { c1: 1, t1x: -25.6, t1y: 11.4, a1: -128, o1: 0.35, k1: 1, ep: 0.8 };
/** Roulé sur lui-même, face au pied du lit : un dos, et les deux bras par-dessus la tête. */
const DOS: PuppetPose = { flanc: 1, bx: 2, by: 4.2, bust: -83, dos: 5, cou: 6, tete: -54, f1x: 13, f2x: 15, c1: 1, t1x: -22.6, t1y: 12.4, a1: -110, o1: 0.2, k1: 1, c2: 1, t2x: -21, t2y: 6, a2: -100, o2: 0, k2: 1, ep: 2.4 };
/** Tout ce qui reste quand le bras est tombé : la tête renversée vers la lumière. */
const VOIT: PuppetPose = { c1: 0, m1x: 13.4, m1y: -3.6, a1: 84, o1: 0.9, k1: 0.7, bust: -78, dos: -2, cou: -8, tete: -112, bouche: 0.6, ep: 0 };
/** Endormi. Le genou est descendu, la main a glissé de la poitrine. */
const DORT: PuppetPose = { c1: 0, m1x: 12.6, m1y: -5, a1: 96, o1: 0.42, k1: 0.7, ep: 0, bust: -84, dos: 5, cou: 2, tete: -96, bouche: 0.3, f1x: 20.8, f2x: 19.6, m2x: 5, m2y: -9 };

/** Vingt-huit secondes, un seul mouvement. Chaque instant lâche quelque chose, et jamais deux fois la même. */
const CALME: Cle[] = [
  [0, CACHE],
  // 0-4 : le bras hésite
  [0.9, { o1: 0.35, t1y: 11.4 }], [1.5, { t1y: 13, o1: 0.6, ep: 0.4 }], [2.2, { t1y: 13.2 }], [2.8, { t1y: 11.6, o1: 0.3, ep: 0.8, t1x: -25.6 }], [4, { t1y: 12.2, t1x: -25, ep: 0.4 }],
  // 4-10 : il glisse des yeux, s'arrête sur la bouche, puis trouve la poitrine
  [4.6, { a1: -128, tete: -70 }], [5.9, { t1x: -21, t1y: 14, a1: -80, tete: -72 }], [6.9, { t1x: -16.4, t1y: 12.8, a1: 10 }], [7.5, { t1x: -16, t1y: 12.4, k1: 1 }], [8.6, { t1x: -8, t1y: 10.8, a1: 70, k1: 1, ep: 0, bouche: 0.2 }], [9.7, { t1x: -2.6, t1y: 7.8, a1: 92, k1: 1, o1: 0.2 }], [10, { bust: -80, dos: 7 }],
  // 10-18 : la tête se tourne. Elle s'y prend à deux fois ; entre les deux, il avale
  [10.3, { tete: -72, cou: 8 }], [12.2, { tete: -90, cou: 4, bouche: 0.1 }], [12.7, { bouche: 0 }], [13, { tete: -86, bouche: 0.24 }], [13.6, { tete: -88 }], [15.6, { tete: -106, cou: -2, bust: -82, dos: 6 }],
  [13.2, { f1x: 14.6, f1y: 0.6 }], [14.4, { f1x: 15.4 }], [15, { f1x: 15.2 }], [17.4, { f1x: 19.4 }], [18, { tete: -107, bouche: 0.2 }],
  // 18-28 : le souffle s'allonge. La main monte et descend avec lui, puis glisse, doigt après doigt
  [18.6, { f1x: 20.2 }], [19.4, { t1x: -2.6, t1y: 7.8, o1: 0.2, c1: 1 }], [20.6, { t1x: -1.4, t1y: 7.6, o1: 0.3 }], [22, { t1x: -1.2, t1y: 7.4, tete: -103 }], [23.4, { t1x: 1, t1y: 6, a1: 100, o1: 0.2, c1: 0.9 }], [24.6, { c1: 0, m1x: 12.6, m1y: -5, a1: 96, o1: 0.3, k1: 0.7 }], [25.4, { o1: 0.3 }], [26.6, { o1: 0.42, bouche: 0.3 }], [25, { tete: -99, cou: 1 }], [28, DORT],
];
/** 0 il veille, 1 il dort : le souffle râpeux du début, puis long, puis très espacé */
const souffle = (q: PuppetPose, k: number) => { q.rf = 1 / mel(3.1, 6.7, k); q.ra = mel(1.5, 2.1, lisse(0, 0.5, k)) - 0.5 * lisse(0.7, 1, k); };

const anims: Record<string, Anim> = {
  // Il se cache. Le bras fatigue, descend, se reprend. La main, elle, ne sait plus se fermer.
  bras_sur_yeux: cles(12.4, true, [
    [0, CACHE], [2, { t1y: 11.1, tete: -70 }], [3.4, { t1y: 10, tete: -67, ep: 0.4, o1: 0.35 }], [3.9, { t1y: 11.9, ep: 1.4, o1: 0.15, tete: -73 }], [4.6, { t1y: 11.4, ep: 0.8 }], [6.4, { f2x: 20.4, o1: 0.35 }], [7.2, { f2x: 18.6 }], [8.4, { f2x: 20.4, bouche: 0.14 }], [9.4, { bouche: 0.4, tete: -70, t1y: 11.4 }], [10.2, { bouche: 0.14, tete: -68 }], [11.2, { t1y: 11, f1x: 14.6 }], [11.8, { f1x: 14 }],
  ], { fondu: 0.5, plus: (t, q) => { q.trem = 0.42 + 0.2 * lisse(2.6, 3.6, t) * (1 - lisse(3.9, 4.6, t)); } }),
  // Il ne part pas : il se retourne. La lumière est derrière lui, alors il tient.
  detourne: cles(7.6, true, [
    [0, DOS], [2.4, { bust: -81, dos: 7 }], [3.4, { t1x: -23, t1y: 11.6, tete: -48, ep: 3 }], [5, { f1x: 13, bx: 2 }], [5.6, { f1x: 11.6, bx: 1.4, dos: 6 }], [6.6, { t1x: -22.6, t1y: 12.4, tete: -53 }],
  ], { fondu: 1, plus: (_, q) => { q.trem = 0.35; q.ra = 1.2; q.rf = 0.38; } }),
  // Le bras tombe de lui-même. Il n'avait plus la force ; maintenant il n'a plus le choix.
  regarde_oblige: cles(6.4, false, [
    [0, CACHE], [0.26, { t1y: 13, ep: 1.6, tete: -68 }], [0.5, { c1: 1, ep: 0 }], [0.86, { ...VOIT, bust: -76, tete: -104 }, 'choc'], [1, { m1y: -2.6 }], [1.12, { m1y: -3.6 }], [1.6, { tete: -112, bust: -78 }], [2.4, { o1: 0.9, m1x: 13.4 }], [3.1, { m1x: 11.6, m1y: 0.4, o1: 0.6, tete: -109 }], [3.9, { m1x: 13.4, m1y: -3.6, o1: 0.9 }], [5, { bouche: 0.8, tete: -114 }], [6.4, { ...VOIT }],
  ], { reprise: 1.6, fondu: 0.22, evts: [{ t: 0.86, nom: 'choc' }], plus: (_, q) => { q.trem = 0.55; q.rf = 0.62; q.ra = 1.3; } }),
  // Tout le corps se souvient d'un coup, où qu'il en soit : le fondu fait le bond. Le bras retrouve les yeux avant même qu'ils soient ouverts.
  sursaut: cles(1.5, false, [
    [0, { by: 5.6, bust: -68, dos: 12, cou: 8, tete: -66, c1: 0, m1x: 3, m1y: 9, a1: -20, o1: 1, k1: 0.2, f1x: 13, f2x: 17, bouche: 1, ep: 2 }], [0.18, { by: 6.4, bust: -65, tete: -62 }], [0.3, { by: 6 }], [0.62, { by: 3.4, bust: -78, dos: 8, cou: 8, tete: -70, ...CACHE, t1y: 10.4, ep: 2, o1: 0.1 }, 'choc'], [0.8, { by: 3.8, f1x: 13.4, f2x: 18.6 }], [1.5, { ...base, ...CACHE, t1y: 11, ep: 1.4, f1x: 14, f2x: 19.6 }],
  ], { fondu: 0.2, evts: [{ t: 0.14, nom: 'choc' }], plus: (t, q) => { q.trem = 1.1 * lisse(0.1, 0.3, t) * (1 - 0.4 * lisse(0.6, 1.5, t)); q.rf = 0.9; q.ra = 1.6; } }),
  se_detend: { ...cles(28, false, CALME, { fondu: 0.8, plus: (t, q) => { const k = t / 28; souffle(q, k * k * (3 - 2 * k)); q.trem = 0.42 * (1 - lisse(3, 16, t)); q.vif = 1 - 0.6 * lisse(14, 28, t); } }) },
  // Il inspire encore, longuement. Il rend tout. Et rien ne revient.
  s_efface: cles(5, false, [[0, DORT], [1.2, { bust: -82, tete: -99, by: 3.8 }], [2, { bouche: 0.4 }], [3.6, { bust: -86, by: 3.4, tete: -93, cou: 0, bouche: 0.24, o1: 0.42 }], [4.4, { o1: 0.55 }], [5, { tete: -92 }]], { fondu: 1.2, plus: (t, q) => { q.rf = 0; q.ra = 0; q.vif = 0.4 * (1 - lisse(1, 3.6, t)); q.enfle = 2.6 * lisse(0, 1.5, t) * (1 - lisse(1.7, 3.8, t)); } }),
};

// ───────────────────────── COUPE ─────────────────────────
function dessiner(pl: Plume, c: Corps, i: Instant) {
  const q = i.q, fl = q.flanc!, a = c.air * q.ra! + q.enfle!, n = (x: number, y: number) => dans(c.nuque, c.aBuste, x, y), t = (x: number, y: number) => dans(c.taille, (c.aBuste + c.aBassin) / 2, x, y);
  // l'oreiller : une bosse de chaque côté, le creux au milieu
  const creux = borne(c.crane.v - 3.4, 2.4, 6); pl.doux([p(-29, 0), p(-29.6, 3), p(-27.4, 6.4), p(c.crane.u - 1, creux), p(-16.4, 5), p(-13, 2), p(-12, 0)]);
  // son poids : sous le dos, on ne voit pas le jour
  const sous = (o: { u: number; v: number }) => p(o.u, Math.min(o.v, 7)); pl.plein([p(-16, 0), p(-16, 5), sous(n(0, 0)), sous(n(0, -5)), sous(t(0, 0)), p(c.taille.u + 2, 0)]);
  if (q.c2! > 0.3) bras(pl, c, 2, 0);
  // le dos, les côtes, un cou de poulet
  pl.membre(c.bassin, 3, c.taille, 2.7); pl.membre(c.taille, 2.8, c.nuque, 2.2); pl.plein([n(-1.8, -1), n(1.6 + a * 0.3, -0.8), n(2.8 + a, -5), t(2.6 + a * 0.6, 0), t(-2.6, 0)]);
  pl.membre(n(0, -1), 1.15, entre(c.nuque, c.crane, 0.7), 1);
  tete(pl, c, i);
  // sur le côté, l'épaule et la hanche font deux collines
  if (fl > 0.02) { pl.doux([n(-1, 1), n(3 + 2.6 * fl, -0.4), n(3.4 + 3 * fl, -3.4), n(3, -8), n(-1.6, -8)]); pl.doux([t(2, 3), dans(c.bassin, c.aBassin, 2 + 3.4 * fl, 2.4), dans(c.bassin, c.aBassin, 2 + 3.4 * fl, -2.6), p(c.bassin.u + 7, 3), t(-2, 2)]); }
  // la couverture : la poitrine, le ventre creux, puis un genou comme une tente
  const pied = p(Math.max(c.ch1.u, c.ch2.u) + 0.6, 0), [g, f] = c.ge1.v > c.ge2.v ? [p(c.ge1.u, mel(c.ge1.v, 5, fl)), c.ch1] : [c.ge2, c.ch2], h = Math.max(0, g.v - 5) / 8, s = i.c.couverture!.pts[1]!.u - g.u;
  pl.doux([n(2.4 + a, -5.4), t(3 + a * 0.7, 0), dans(c.bassin, c.aBassin, 2.6 - h * 0.4, -1), p(mel(c.bassin.u, g.u, 0.62), mel(c.bassin.v + 2.2, g.v + 1, 0.55)), p(g.u - 1.2, g.v + 1.6), p(g.u + 1.4, g.v + 1.4), p(mel(g.u, f.u, 0.5) + 1.2 + s * 0.3, mel(g.v, f.v + 5, 0.55) + 0.6), p(Math.max(f.u, pied.u - 4), 6.2), p(pied.u, 6.8), p(pied.u + 2, 5.4), p(pied.u + 2.8, 1.6), p(pied.u + 3.4, -0.4), p(g.u, -0.6), p(c.bassin.u - 3, -0.6), p(Math.min(c.bassin.u - 4, n(-2, -6).u), Math.max(0, n(-2, -6).v - 1))], 0, 5);
  pl.galon(p(c.bassin.u - 5, 1.6), p(pied.u + 1, 1.6)); pl.galon(p(g.u - 0.6, g.v - 0.6), p(mel(g.u, c.bassin.u, 0.55), 3.2), 1, 80); pl.galon(p(g.u + 0.6, g.v - 1), p(mel(g.u, f.u, 0.7), 3.4), 1, 80);
  if (q.c2! <= 0.3) bras(pl, c, 2, 0);
  bras(pl, c, 1, 90);
}
/** une chemise de nuit trop large : la manche retombe jusqu'au coude dès que le bras se lève */
function bras(pl: Plume, c: Corps, n: 1 | 2, l: number) {
  const [e, k, m, a, o] = n === 1 ? [c.ep1, c.co1, c.po1, c.am1, c.o1] : [c.ep2, c.co2, c.po2, c.am2, c.o2], leve = lisse(-3, 5, m.v - e.v), bout = entre(k, m, mel(0.72, 0.16, leve));
  pl.membre(e, 1.7, k, 1.6, l); pl.membre(k, 0.95, m, 0.7, l); pl.membre(k, 1.5, bout, 1.95, l); pl.plein([va(bout, p(-1.6, 0.6)), va(bout, p(1.6, 0.6)), va(bout, p(1.2, -1.4 - 2 * leve)), va(bout, p(-0.6, -1.6 - 2.6 * leve))], l); pl.main(m, a, o, 1, l);
}
/** le crâne nu, deux touffes couchées sur l'oreiller, une barbe que personne n'a taillée */
function tete(pl: Plume, c: Corps, i: Instant) {
  const m = borne(i.q.bouche!), h = (x: number, y: number) => dans(c.crane, c.aTete, x * 1.14, y * 1.1, c.tf), b = surTete(c, i.c.barbe!.pts);
  const profil = [[0.6, 4], [2.4, 3.2], [3.2, 1.7], [2.9, 0.7], [4.9, -0.8], [3.4, -1.3], [3.4, -1.8 + m * 0.5], [2 - m * 1.4, -2 - m * 0.3], [3 - m * 0.4, -2.6 - m * 2.2], [2.4 - m * 0.6, -3.8 - m * 1.9], [0.8 - m * 0.4, -3.1 - m * 1.3], [-1.2, -2.3], [-3, -0.8], [-3.7, 1], [-2.9, 3], [-1.1, 4]] as const, fl = i.q.flanc!;
  // de dos, plus rien ne dépasse : ni nez, ni bouche
  pl.plein(profil.map(([x, y]) => { const r = 3.9 / Math.hypot(x, y - 0.2); return h(mel(x, x * r, fl), mel(y, 0.2 + (y - 0.2) * r, fl)); })); if (fl > 0.5) return;
  const v = m * 1.8; pl.plein([h(2.9, -2.4 - v), va(b[1]!, p(0.6, 0.4)), b[2]!, va(b[1]!, p(-0.8, -0.6)), h(-0.6, -2.6 - v * 0.5)]);
  pl.membre(h(-3.4, 0.2), 1, h(-4.6, -1.6), 0.7); pl.membre(h(-3.4, 1.6), 0.8, h(-5.2, 0.8), 0.6);
}

const corps = humain({
  hauteur: 46, base, anims, gabarit, encre: 0.8,
  liens: { barbe: { n: 2, l: 2.6, a: 172, suit: 1, courbe: 6, hz: 2.6, z: 0.3 }, couverture: { n: 1, l: 8, a: 180, suit: 0, hz: 1.4, z: 0.35 } },
  attaches: c => ({ barbe: { o: dans(c.crane, c.hoche, 1, -3), parent: c.hoche }, couverture: { o: c.ge1 } }),
  preparer(q, i) { // sa main posée sur la poitrine monte et descend avec elle
    if (q.c1! > 0.5 && q.t1y! < 11 && q.t1x! > -15) q.t1y = q.t1y! + (i.air - 0.4) * q.ra! * 0.6 * lisse(-15, -11, q.t1x!);
  },
  oeil: c => [dans(c.crane, c.aTete, 1.9, 0.5, c.tf)],
  dessiner,
});
export const souffrant: Personnage<Corps> = {
  ...corps, envers: true, expire: true,
  tremble: { ...corps.tremble, bust: 0.5, dos: 0.4, tete: 1.6, t1x: 0.7, t1y: 0.6, t2x: 0.5, t2y: 0.4 },
  // couché, on ne regarde pas en tournant la tête sur ses épaules : on la renverse, ou on la relève
  regarder(q, cible, tete, k) { const a = borne(-Math.atan2(cible.v - tete.v, cible.u - tete.u) / RAD, -136, -28); q.tete = mel(q.tete!, a < -170 ? -136 : a, k * 0.92); q.cou = q.cou! + k * borne((a + 84) * 0.2, -10, 14); },
};
