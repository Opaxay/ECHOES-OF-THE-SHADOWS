/**
 * LA DERNIÈRE. Une petite fille dans un lit de camp. Sa main est en l'air, et tient une main qui n'est pas là. Qu'une autre se tende, et la sienne descend jusqu'à elle, au pied du mur ; ce qui en dépasse sur le drap, c'est au lieu de le peindre.
 * Elle fait semblant de dormir : un souffle trop régulier, des paupières trop serrées. Presque rien d'autre ne bouge ; tout se joue dans deux yeux et cinq doigts.
 *
 * `facing` : le côté de sa tête. `x` : le milieu du lit. `forme` 1 : sans le lit (le décor a déjà le sien).
 * Les yeux fermés sont deux petits traits ; ouverts, deux points que `eyes` fait luire. `s_endort` se parcourt aussi : `allure: 0`, puis `animTime` de 0 à 16 ; `cede`, de 0 à 3.
 * Sa main en l'air peut tenir un fil : `attache(p, 'main')`, et `attache(p, 'bout')` le bout de ses doigts ; elle le lâche à 'ouvre'. `cligne` : la main posée ; `cligne_tient` : la main en l'air. `main_prise` part de la couverture, `main_reprise` d'où elle est, `appelle_tenue` : on la tient.
 * Évènements : 'yeux' (ils s'ouvrent), 'clos' (ils se ferment), 'prise', 'ouvre' (la main s'ouvre), 'retombe', 'dort', 'note' (deux fois, dans son sommeil), 'tire' et 'cligne' (deux fois).
 */
import type { PuppetPose } from '../core/types';
import { atelier, borne, bruit, lisse, mel, type Anim } from './pose';
import type { Plume } from './plume';
import type { Personnage } from './personnage';
import { dans, deuxOs, dir, entre, p, va, type P } from './squelette';

/** hauteur de la toile du lit */
const LIT = 12;
/**
 * hx hy : la tête sur l'oreiller, hr son inclinaison (0 debout, 90 à plat), ht où elle se tourne (-1 vers les pieds) · y1 y2 : chaque oeil, 0 clos ; ser : serrés trop fort ; yh : levés au ciel · bou la bouche
 * mx my le poignet, ma où vont les doigts, mo 0 fermée sur rien .. 1 ouverte, pa 1 la paume en bas .. -1 en l'air ; tenu 1 : quelqu'un tient cette main · gen un genou sous la couverture
 */
const base: PuppetPose = { hx: 0, hy: 0, hr: 30, ht: 0, y1: 0, y2: 0, yh: 0, ser: 0.6, bou: 0, mx: 0, my: 27.4, ma: -96, mo: 0.25, pa: 1, tenu: 1, gen: 0.5, ep: 0, rf: 0.3, ra: 1, trem: 0, vif: 0.5 };
const { cles } = atelier(base);
const YEUX = { y1: 1, y2: 1, ser: 0 }, CLOS = { y1: 0, y2: 0 };
/** la main sur la couverture, paume en l'air, là où on l'a laissée */
const POSEE: PuppetPose = { mx: -4.6, my: 18.9, ma: -86, mo: 0.8, pa: -1, tenu: 0 };
/** la main dans une autre : le bras tombe droit de l'épaule, le poignet au pied du mur, les doigts sur le drap */
const TENUE: PuppetPose = { mx: 10, my: 1, ma: -178, mo: 0.05, pa: 1, tenu: 1 };
const DORT: PuppetPose = { ...CLOS, ser: 0, bou: 0.7, hr: 48, ht: 0.35, hy: -0.6, gen: 0.3, ep: -0.4 };
/** la même, endormie : elle ne tient plus, elle est tenue */
const LOURDE: PuppetPose = { ...TENUE, mo: 0.66, ma: -164, my: 0.2 };
const respire = (rf: number, ra: number) => (_: number, q: PuppetPose) => { q.rf = rf; q.ra = ra; };
const cligner = (main: PuppetPose) => cles(1.4, false, [[0, { ...main, ...YEUX, ht: 0, hr: 28 }], [0.16, YEUX], [0.26, CLOS], [0.52, CLOS], [0.62, YEUX], [0.84, YEUX], [0.94, CLOS], [1.2, CLOS], [1.3, YEUX], [1.4, YEUX]], { fondu: 0.3, plus: respire(0.24, 0.6), evts: [{ t: 0.22, nom: 'cligne' }, { t: 0.9, nom: 'cligne' }] });
const appeler = (main: PuppetPose) => cles(5, false, [[0, { ...DORT, ...main }], [0.5, { bou: 0.2, hr: 43, ht: 0.1 }], [0.9, { bou: 1, hy: 0.6 }], [1.5, { bou: 0.3 }], [1.8, { bou: 1.1, hy: 0.8, mo: 0.2 }], [2.8, { bou: 0.2, hy: 0 }], [3.4, { mo: 0.2 }], [4.2, { mo: 0.6 }], [5, { ...DORT, ...main }]], { fondu: 0.8, evts: [{ t: 0.85, nom: 'note' }, { t: 1.75, nom: 'note' }], plus: respire(0.2, 1.4) });

const anims: Record<string, Anim> = {
  // Elle fait semblant. Une paupière la trahit ; elle avale ; elle recommence à respirer comme on compte.
  fait_semblant: cles(9, true, [[0, { ...CLOS, ser: 0.6, y1: 0 }], [3.2, { ser: 0.6 }], [3.4, { y1: 0.3, ser: 0.3 }], [3.65, { y1: 0, ser: 1 }], [4.6, { ser: 0.6 }], [6.4, { bou: 0 }], [6.6, { bou: 0.3, hy: 0.3 }], [6.9, { bou: 0, hy: 0 }]], { fondu: 0.5 }),
  // La lampe est loin. Un oeil. Puis l'autre. La tête, elle, n'ose pas encore.
  ouvre_yeux: cles(8, false, [[0, { ...CLOS, ser: 0.6 }], [0.5, { y1: 0, ser: 0.2 }], [0.62, { y1: 1, ser: 0 }], [1.2, { y2: 0 }], [1.32, { y2: 1 }], [1.6, { ht: 0, hr: 30 }], [2.4, { ht: -0.5, hr: 24 }], [3, { mo: 0.25 }], [3.5, { mo: 0 }], [4.2, { mo: 0.2 }], [5, YEUX], [5.08, CLOS], [5.2, YEUX], [8, { ...YEUX, ht: -0.5, hr: 24, mo: 0.25 }]],
    { reprise: 4.6, fondu: 0.3, evts: [{ t: 0.6, nom: 'yeux' }] }),
  // Les yeux grands ouverts, et rien d'autre. Elle ne veut pas qu'on l'entende respirer.
  regarde: cles(8.6, true, [[0, { ...YEUX, ht: -0.4, hr: 25 }], [2.7, YEUX], [2.78, CLOS], [2.9, YEUX], [5.9, YEUX], [5.98, CLOS], [6.1, YEUX], [6.25, YEUX], [6.33, CLOS], [6.45, YEUX]], { fondu: 0.35, plus: respire(0.24, 0.6) }),
  // Il revient. Vite. Elle les serre trop fort, puis elle se souvient qu'on dort sans effort.
  ferme_yeux: cles(1.8, false, [[0, { ...YEUX, ht: -0.4 }], [0.1, { ...CLOS, ser: 0.6, ht: -0.4 }], [0.26, { ser: 1.5, hy: 0.4, ht: 0 }], [0.9, { ser: 1.3 }], [1.8, { ...CLOS, ser: 0.6, hy: 0, ht: 0, hr: 30 }]], { fondu: 0.12, evts: [{ t: 0.08, nom: 'clos' }] }),

  // Elle se croit seule. Elle tire un peu sur le fil, et regarde là-haut ce que ça fait. Encore. Elle n'a jamais été si réveillée.
  tire: cles(3.2, false, [
    [0, { ...YEUX, ht: -0.4, hr: 25, mo: 0.05, my: 27.4, yh: 0 }], [0.25, { my: 27.9 }], [0.6, { my: 22, mx: 0.3, ma: -92 }], [0.8, { yh: 0 }], [1.2, { my: 27.6, mx: 0, ma: -96, ht: -0.1, hr: 20 }], [0.95, { yh: 1.3 }], [1.55, { my: 27.8 }], [1.9, { my: 21.4, mx: 0.4, ma: -91 }], [2.5, { my: 27.6, mx: 0, ma: -96 }],
    [2.3, { ...YEUX, yh: 1.3 }], [2.38, CLOS], [2.5, { ...YEUX, yh: 1.3 }], [3.2, { ...YEUX, my: 27.4, yh: 1.3, ht: -0.1, hr: 20 }],
  ], { fondu: 0.35, plus: respire(0.24, 0.6), evts: [{ t: 0.6, nom: 'tire' }, { t: 1.9, nom: 'tire' }] }),
  // Deux fois, lentement, pour qu'il n'y ait pas d'erreur. C'est une réponse.
  cligne: cligner(POSEE), cligne_tient: cligner({ mo: 0.05 }),

  // Une main dans la sienne. Une autre. Les doigts s'ouvrent, comparent, et se referment quand même.
  main_prise: cles(3, false, [[0, { ...POSEE, ...CLOS }], [0.35, { ...POSEE, my: 21, ser: 1.2, tenu: 1, pa: 0.4 }], [1.05, { ...TENUE, mo: 1, my: 0.4 }], [1.2, { ...TENUE, mo: 0.9 }], [1.5, { mo: 0.7 }], [1.8, { mo: 0.8, ser: 1 }], [2.5, { mo: 0, my: 1.6, ser: 0.7 }], [3, { ...TENUE, ser: 0.6 }]], { fondu: 0.16, evts: [{ t: 1.05, nom: 'prise' }] }),
  main_reprise: cles(3, false, [[0, { ...TENUE, ...CLOS, mo: 0.25 }], [0.4, { mo: 0.9, ser: 1.2 }], [1.05, { mo: 1, my: 0.4 }], [1.2, { mo: 0.9, my: 1 }], [1.5, { mo: 0.7 }], [1.8, { mo: 0.8, ser: 1 }], [2.5, { mo: 0, my: 1.6, ser: 0.7 }], [3, { ...TENUE, ser: 0.6 }]], { fondu: 0.3, evts: [{ t: 1.05, nom: 'prise' }] }),
  // La même main, tant qu'elle tient encore le fil : les doigts cèdent par trois fois, un peu plus à chaque fois. Se parcourt dans les deux sens, `allure: 0`.
  cede: cles(3, false, [[0, { ...CLOS, tenu: 1, mo: 0.05, mx: 0, my: 27.4, ma: -96, ser: 0.6, gen: 0.5 }], [0.16, { ser: 1.4 }], [0.2, { mx: 0, my: 28, ma: -96 }], [1.08, { ...TENUE, my: 0.4, ser: 1 }], [1.2, { my: 1 }], [0.5, { mo: 0.05 }], [0.9, { mo: 0.42 }], [1.4, { mo: 0.34, my: 1 }], [1.8, { mo: 0.72, my: 1.6 }], [2.1, { ser: 0.6 }], [2.4, { mo: 0.64, my: 1.2 }], [2.8, { mo: 1, my: 2 }], [3, { ser: 0.3, mo: 1, my: 1.8 }]], { fondu: 0.16, evts: [{ t: 1.05, nom: 'prise' }] }),
  // Elle tient. De temps en temps elle vérifie, en serrant un peu, que c'est toujours là.
  tient: cles(7.4, true, [[0, { ...CLOS, ...TENUE, ser: 0.5 }], [3.1, { mo: 0.05, my: 1 }], [3.4, { mo: -0.2, my: 1.8 }], [4.1, { mo: -0.2, my: 1.8 }], [4.7, { mo: 0.05, my: 1 }]], { fondu: 0.4 }),
  // Elle donne. Vite. Trop vite : quelqu'un qui dort ne fait pas ça.
  ouvre_main: cles(1.6, false, [[0, { ...CLOS, ...TENUE, mo: 0, my: 1.8 }], [0.12, { mo: 1.15, ma: -160 }, 'choc'], [0.5, { mo: 1, ser: 0.6 }], [0.7, { ser: 1.3 }], [1.6, { mo: 1, my: 1, ma: -166, ser: 0.8 }]], { fondu: 0.1, evts: [{ t: 0.08, nom: 'ouvre' }] }),
  // On l'a lâchée. La main reste où elle était, cherche un peu à gauche, un peu à droite, et rentre toute seule.
  lachee: cles(5.2, false, [[0, { ...TENUE, mo: 0.2 }], [0.3, { mo: 0.6, tenu: 0.6 }], [0.9, { mx: 10, my: 0.6 }], [1.3, { mo: 0, mx: 8, ma: -170 }], [1.7, { mo: 0.7 }], [2.2, { mx: 11.8, my: 1, mo: 0.1, ma: -186 }], [2.6, { mo: 0.7, tenu: 0.3 }], [3.1, { mx: 10, my: 0.8, ma: -178, pa: 1 }], [3.7, { mx: 3, my: 12, pa: 0.2 }], [4.3, { ...POSEE, my: 18.6 }], [4.5, { my: 19.5 }], [4.7, { my: 18.9 }], [5.2, { ...POSEE, mo: 0.7 }]], { fondu: 0.3, evts: [{ t: 4.3, nom: 'retombe' }] }),
  // Elle a donné. La main est restée là, ouverte, au cas où. Elle refait semblant de dormir, moins bien.
  offre: cles(9, true, [[0, { ...POSEE, ...CLOS, ser: 0.6, mo: 0.95 }], [2.6, { mo: 0.95 }], [3.5, { mo: 0.35 }], [4.2, { mo: 0.4 }], [5.6, { mo: 0.95 }], [6.4, { ser: 0.6 }], [6.7, { ser: 1 }], [7.6, { ser: 0.6 }]], { fondu: 0.6 }),
  // Seule, les yeux ouverts, la main ouverte.
  seule: cles(10, true, [[0, { ...POSEE, ...YEUX, ht: 0, hr: 30 }], [3.1, YEUX], [3.2, CLOS], [3.34, YEUX], [4.4, { mo: 0.8 }], [5, { mo: 0.5 }], [6.2, { mo: 0.8, ht: 0 }], [7.6, YEUX], [7.72, CLOS], [7.9, YEUX], [8.4, { ht: -0.2 }]], { fondu: 0.6, plus: respire(0.22, 0.9) }),

  // Et puis elle s'endort pour de bon. On ne le voit pas arriver : le souffle se dérègle, la bouche s'ouvre, la main devient lourde.
  s_endort: cles(16, false, [
    [0, { ...CLOS, ser: 0.6, bou: 0, hr: 30, ht: 0 }], [2.4, { ser: 0.6 }], [5, { ser: 0.2 }], [6, { ser: 0.45 }], [8.6, { ser: 0 }], [5.6, { bou: 0 }], [8, { bou: 0.3 }], [8.6, { bou: 0.1 }], [12, { bou: 0.7 }],
    [6.2, { hr: 30, ht: 0, hy: 0, gen: 0.5, ep: 0 }], [7.6, { hr: 36, ht: 0.2 }], [8, { hr: 31, ht: 0.05 }], [11.4, { hr: 48, ht: 0.35, hy: -0.6, gen: 0.3, ep: -0.4 }],
    [0, TENUE], [4, { mo: 0.05, ma: -172, my: 1 }], [6.6, { mo: 0.3 }], [7.2, { mo: 0.05 }], [10.6, { mo: 0.45, ma: -168, my: 0.7 }], [13, { mo: 0.62, ma: -164, my: 0.3 }], [16, { ...DORT, ...LOURDE }],
  ], { fondu: 0.8, evts: [{ t: 12.6, nom: 'dort' }], plus: (t, q) => { const k = lisse(3, 13, t); q.rf = mel(0.3, 0.17, k); q.ra = mel(1, 1.9, k); } }),
  // Elle dort. Personne ne respire aussi mal exprès. La main ne tient plus : elle est tenue.
  dort: cles(13, true, [[0, { ...DORT, ...LOURDE }], [4.2, { mo: 0.66 }], [4.36, { mo: 0.4 }], [4.7, { mo: 0.68 }], [7, { bou: 0.7, hr: 48 }], [8, { bou: 0.2 }], [8.3, { bou: 0.35 }], [8.6, { bou: 0.15, hr: 49.4 }], [10.4, { bou: 0.75, hr: 48 }]], { fondu: 1, plus: (t, q) => { q.rf = 0.17; q.ra = 1.9 + 0.5 * bruit(t * 0.15, 3); } }),
  // Elle dort, et on l'a laissée. La main est descendue toute seule ; elle monte et descend avec le reste. On peut rester longtemps : il ne se passe rien.
  dort_lachee: cles(41, true, [
    [0, { ...DORT, ...POSEE }], [11, { hr: 48, bou: 0.7 }], [12.4, { bou: 0.25 }], [13, { bou: 0.4, hr: 49.6 }], [15, { bou: 0.75, hr: 48 }], [23, { mo: 0.8 }], [23.2, { mo: 0.55 }], [23.7, { mo: 0.82 }], [33, { ht: 0.35, gen: 0.3 }], [35, { gen: 0.42, ht: 0.25 }], [38, { gen: 0.3, ht: 0.35 }],
  ], { fondu: 1.5, plus: (t, q) => { q.rf = 0.17; q.ra = 2 + 0.4 * bruit(t * 0.15, 9); } }),
  // Dans son sommeil, deux notes. Ce n'est pas nous qu'elle appelle.
  appelle: appeler({ mo: 0.66, ma: -124, my: 25.8 }),
  appelle_tenue: appeler(LOURDE),
  // Le lit garde la forme. C'est tout ce qui part.
  s_efface: cles(4, false, [[0, { ...DORT, ...POSEE }], [4, { ...DORT, ...POSEE, mo: 0.9, hy: -0.8 }]], { fondu: 1.4, plus: respire(0.12, 0.8) }),
};

// ───────────────────────── COUPE ─────────────────────────
/** du poignet au bout des doigts, la main fermée puis ouverte */
export const DOIGTS = [2.4, 7] as const;
interface Corps { tete: P; r: number; ht: number; ep: P; coude: P; m: P; air: number; natte: P[] }
type Trait = (x: number, y: number) => P;

/** un lit de camp : deux croix de bois, une toile qui creuse */
function lit(pl: Plume) {
  for (const x of [-17, 17]) { pl.membre(p(x - 5, 0.6), 0.9, p(x + 5, LIT - 0.6), 0.8); pl.membre(p(x + 5, 0.6), 0.9, p(x - 5, LIT - 0.6), 0.8); pl.ajour(p(x, LIT / 2), 110); }
  pl.membre(p(-26, LIT - 0.4), 1, p(26, LIT - 0.4), 1); pl.doux([p(-25, LIT), p(-10, LIT - 2.4), p(6, LIT - 2.8), p(25, LIT), p(25, LIT + 0.6), p(-25, LIT + 0.6)]);
}
/** où sont ses yeux : `s` -1 du côté des pieds, 1 du côté de l'oreiller */
const oeil = (c: Corps, s: number) => dans(c.tete, c.r, s * (2.6 - 0.4 * s * c.ht) + c.ht * 1.7, -1);
/** une tête ronde, une natte défaite qui pend du lit ; et presque rien dedans : deux traits, ou deux yeux */
function tete(pl: Plume, c: Corps, i: { q: PuppetPose }) {
  const q = i.q, t = c.ht, h: Trait = (x, y) => dans(c.tete, c.r, x, y);
  const n = c.natte; pl.membre(h(4, -1), 2.2, n[0]!, 1.8); for (let k = 0; k < n.length; k++) { pl.rond(n[k]!, 1.9 - 0.2 * k, 90); if (k) pl.membre(n[k - 1]!, 1.2, n[k]!, 1); } const b1 = n[n.length - 1]!; pl.membre(va(b1, p(0, -1.4)), 0.5, va(b1, p(0.2, -3.2)), 1.2);
  pl.doux([h(-4.7, -2.4), h(-5.6, 1.2), h(-3.8, 5), h(0, 6.3), h(3.8, 5), h(5.6, 1.2), h(4.7, -2.4), h(1.9, -4.9), h(-1.9, -4.9)], 62);
  for (const s of [-1, 1] as const) { // un trait à plat, quelle que soit la tête : c'est à ça qu'on les voit fermés
    const y = s < 0 ? q.y1! : q.y2!, o = oeil(c, s), v = 120 + 70 * borne(q.ser!); if (y > 0.5) continue; pl.ajour(va(o, p(-0.5, 0)), v); pl.ajour(va(o, p(0.5, 0)), v); if (q.ser! > 1) pl.ajour(va(o, p(-1.5 * s, 0.9)), 110);
  }
  const b = borne(q.bou!, 0, 1.2); if (b > 0.2) pl.ajour(h(t * 1.6, -3.6), 40 + 90 * b);
}
/** une main d'enfant posée sur une autre qu'on ne voit pas : les doigts par-dessus, le pouce dessous, et entre les deux, de la place. `s` : elle se retourne, paume en l'air */
function mainVide(pl: Plume, m: P, a: number, o: number, s: number) {
  const h: Trait = (x, y) => dans(m, a, x * s, y), f = borne(o, -0.2, 1.15);
  pl.plein([h(-1.5, -0.8), h(-1.7, 1.6), h(1.6, 2.4), h(1.4, -0.8)]);
  const doigt = (d: number, l: number, plus: number) => { let o1 = h(d, 1.8), g = a; for (let k = 0; k < 3; k++) { g -= (mel(40, 2, f) + plus) * (k ? 1 : 0.35) * s; const n = va(o1, dir(g), l / 3); pl.membre(o1, 0.8, n, 0.66); o1 = n; } };
  doigt(1, 5, 0); doigt(0.1, 4.6 + 0.4 * f, 9 * (1 - f));
  const p1 = va(h(-1.4, 0.2), dir(a - mel(64, 58, f) * s), 2.2); pl.membre(h(-1, 0.4), 0.8, p1, 0.7); pl.membre(p1, 0.7, va(p1, dir(a - mel(6, 34, f) * s), 1.5), 0.6);
}

export const derniere: Personnage<Corps> = {
  base, anims, hauteur: 33, encre: 0.5, expire: true,
  tremble: { mx: 0.3, my: 0.3, hr: 0.8, mo: 0.06 },
  liens: { natte: { n: 3, l: 2.7, a: 172, suit: 0.15, courbe: 3, hz: 1.1, z: 0.25 } },
  // elle ne tourne pas la tête : on l'entendrait. Ce sont les yeux qui suivent, et un tout petit peu le reste
  regarder(q, cible, o, k) { if (q.y1! + q.y2! < 1) return; const x = borne((cible.u - o.u) / 26, -1, 1); q.ht = mel(q.ht!, x, k * 0.8); q.hr = q.hr! + k * x * 5; },
  poser(i) {
    const { q, c } = i, souffle = (i.air - 0.5) * q.ra!, o = p(15.4 + q.hx!, LIT + 9.6 + q.hy! + souffle * 0.15), ep = p(8.2, LIT + 6 + q.ep! + souffle * 0.5);
    // tenue, la main ne suit pas le souffle : c'est l'autre qui la porte. Posée, elle monte et descend avec lui.
    const m = p(q.mx!, q.my! + (1 - borne(q.tenu!)) * souffle * 0.9), os = deuxOs(ep, m, 8, 8, 0.7);
    c.natte!.suivre(p(o.u + 7.4 + q.hr! * 0.03, LIT + 4.4), 0, i.dt, i.du, i.dv);
    return { tete: o, r: q.hr!, ht: borne(q.ht!, -1, 1), ep, coude: os.coude, m: os.bout, air: souffle, natte: c.natte!.pts };
  },
  tete: c => c.tete,
  oeil: (c, i) => ([[-1, i.q.y1!], [1, i.q.y2!]] as const).filter(([, y]) => y > 0.5).flatMap(([s]) => { const o = va(oeil(c, s), p(0, i.q.yh!)); return [0, 0.42, 0.84].map(d => va(o, p(0, d))); }), // hauts, ouverts : le contraire des deux traits. À son échelle (1,2), un pas de plus sauterait un pixel et couperait l'oeil en deux
  points: (c, i) => ({ main: c.m, coude: c.coude, epaule: c.ep, bout: dans(c.m, i.q.ma!, 0, mel(...DOIGTS, borne(i.q.mo!))), tete: c.tete }),
  articulations: c => [c.ep, c.coude, c.m, c.tete, dans(c.tete, c.r, 0, 6)],
  dessiner(pl, c, i) {
    const q = i.q, a = c.air, g = q.gen!, L = LIT; if (!((i.forme ?? 0) & 1)) lit(pl);
    pl.doux([p(9, L), p(9.4, L + 4), p(13, L + 5.6), p(19, L + 6.4), p(23.6, L + 4.6), p(24.6, L)]); // l'oreiller
    pl.membre(c.ep, 2.6, va(c.tete, p(-3, -3)), 1.8); tete(pl, c, i);
    // la couverture : un petit corps, un genou, deux pieds ; elle pend un peu
    pl.doux([p(11, L + 1), p(9.8, L + 6.6 + a), p(5, L + 7.4 + a * 1.3), p(-1, L + 5.8 + a * 0.8), p(-7, L + 6 + 3.4 * g), p(-11, L + 5 + 1.4 * g), p(-16, L + 4.4), p(-19.4, L + 6), p(-22.4, L + 4), p(-23.6, L), p(-22, L - 4), p(-12, L - 3.2), p(-2, L - 4.4), p(8, L - 3.4)], 60);
    pl.galon(p(-21, L - 2.4), p(8, L - 2), 2, 90); pl.ligne([p(-22, L - 4), p(-22, L - 5)]);
    pl.membre(c.ep, 1.9, c.coude, 1.6, 140); pl.membre(c.coude, 1.5, entre(c.coude, c.m, 0.6), 1.7, 140); pl.membre(c.coude, 1.05, c.m, 0.85, 140); mainVide(pl, c.m, q.ma!, q.mo!, q.pa!);
  },
};
