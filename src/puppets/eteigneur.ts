/**
 * L'ÉTEIGNEUR. Un officiant sans visage : capuche haute, manches pendantes, étole ajourée. Au bout de sa hampe, une petite cloche de bronze.
 * Il ne fait rien vite. Ce qui épouvante les autres est, pour lui, un égard.
 */
import type { PuppetPose } from '../core/types';
import { atelier, TAU, type Anim } from './pose';
import { enveloppe, robe, type Plume } from './plume';
import { buste, humain, pas, vitesse, type DefHumain } from './humain';
import { dans, dir, entre, p, REPOS, surTete, va, type Corps, type Gabarit, type P } from './squelette';
import type { Instant } from './personnage';
import { CONTACT } from './contacts';

const gabarit: Gabarit = { cuisse: 16.8, tibia: 16.2, reins: 7, buste: 13.4, cou: 2.4, crane: 4.6, bras: 12, avant: 11, carrure: 1.2 };
/** civiere : il est deux, et rien entre eux. hampe : (hx, hy) milieu de prise, ha inclinaison, hb écart des deux mains ; sac : corps porté dans les bras ; cierge, flamme */
const base: PuppetPose = { ...REPOS, by: 34.6, bust: 1, dos: 9, cou: 17, tete: 24, f1x: 2, f2x: -2.4, m1x: 3, m1y: -21, m2x: 5, m2y: -20, hampe: 1, hx: 12, hy: 40, ha: 2, hb: 5, sac: 0, civiere: 0, cierge: 0, flamme: 0, rf: 0.18, ra: 0.8 };
const { cles } = atelier(base), F = CONTACT.flamme, FH = CONTACT.flammeHaut, HAUT = 26, BAS = 34;
const porteur: PuppetPose = { hampe: 0, sac: 1, bust: -5, dos: 6, cou: 18, tete: 30, m1x: 15, m1y: -10.6, m2x: 10, m2y: -13, a1: -30, a2: -30, o1: 0.4, o2: 0.4 };

const anims: Record<string, Anim> = {
  debout: cles(8, true, [[0, {}], [4, { ha: 3, tete: 27 }]]),
  // Un pas, un arrêt. Un pas, un arrêt. La cloche marque le temps mort.
  marche: { duree: 2.1, boucle: true, vitesse: vitesse(6.6, 0.68, 2.1), jeu: (t, q) => {
    const f = t / 2.1, g = f - 0.06 * Math.sin(f * TAU * 2), c = Math.cos(f * TAU * 2); Object.assign(q, { bust: 2, tete: 25 + 2 * c, hy: 40 - 1.2 * (0.5 + 0.5 * c), ha: 2 + 1.4 * Math.sin(f * TAU) }); pas((g + 1) % 1, q, 6.6, 2, { bob: 1.2, appui: 0.68 });
  } },
  // La cloche descend, s'arrête au-dessus de la flamme le temps d'un regard, et la couvre comme on ferme des yeux.
  couvre_flamme: cles(7.6, false, [
    [0, { cierge: 1, flamme: 1 }], [1.6, { hx: 13, hy: 41, ha: 42, hb: 6, bust: 4, tete: 26, cou: 17 }], [2.4, { hx: 11.6, hy: 34, ha: 68, bust: 9, tete: 32, hb: 7, dos: 9, by: 34.2 }], [3.3, { hx: 11.6, hy: 34, ha: 68.6, bust: 9, tete: 33, dos: 9, flamme: 1 }],
    [4.2, { hx: 10.6, hy: 30.6, ha: 80, bust: 13, tete: 38, flamme: 1 }], [4.26, { flamme: 0 }], [5.2, { hx: 10.6, hy: 30.6, ha: 80, bust: 13, tete: 38, cou: 17, dos: 9 }], [5.8, { tete: 50, cou: 24, dos: 14 }], [6.8, { tete: 51, cou: 24, dos: 14, hx: 10.6, hy: 30.8, ha: 79 }], [7.6, { hx: 12, hy: 37, ha: 58, tete: 34, cou: 17, bust: 6 }],
  ], { evts: [{ t: 4.22, nom: 'eteint' }] }),
  // Le même geste, sur une flamme qu'il n'a pas apportée : elle est dans le lieu, sous la cloche. Il ne la relève pas.
  voile: cles(7.2, false, [
    [0, {}], [0.5, { ha: 0.6, hy: 40.4 }], [1.8, { hx: 13, hy: 41, ha: 42, hb: 6, bust: 4, tete: 26, cou: 17 }], [2.6, { hx: 11.6, hy: 34, ha: 68, bust: 9, tete: 32, hb: 7, dos: 9, by: 34.2 }], [3.4, { hx: 11.6, hy: 34, ha: 68.6, bust: 9, tete: 33, dos: 9 }],
    [4.3, { hx: 10.6, hy: 30.6, ha: 80, bust: 13, tete: 38 }], [5.2, { hx: 10.6, hy: 30.6, ha: 80, bust: 13, tete: 38, cou: 17, dos: 9 }], [6, { tete: 50, cou: 24, dos: 14 }], [7.2, { tete: 51, cou: 24, dos: 14, hx: 10.6, hy: 30.7, ha: 79.6, hb: 7, by: 34.2 }],
  ], { evts: [{ t: 4.22, nom: 'eteint' }], fondu: 0.6 }),
  // Aux vivants il parle avec sa hampe : elle s'écarte, le corps descend derrière elle, et reste en bas le temps d'un souffle.
  saluer: cles(5, false, [
    [0, {}], [0.5, { hy: 41, ha: -1, bust: -1 }], [1.3, { hx: 17, hy: 37.6, ha: 6 }], [1.7, { bust: 17, by: 33.4, bx: -2.6 }], [1.9, { dos: 17, cou: 25 }], [2.2, { tete: 58 }], [3, { hx: 17, hy: 37.2, ha: 6.6, bust: 17.6, tete: 59, cou: 25, dos: 17, by: 33.3, bx: -2.6 }], [4, { bust: 1, by: 34.6, bx: 0 }], [4.4, { dos: 9, hx: 12, hy: 40, ha: 2 }], [4.8, { cou: 17 }], [5, { tete: 26 }],
  ], { fondu: 0.6, evts: [{ t: 2.2, nom: 'salue' }] }),
  // `fondu` long : s'il vient de couvrir une flamme, la hampe se relève pendant que la tête descend
  incline_tete: cles(4, false, [[0, {}], [1.2, { tete: 54, cou: 28, dos: 15, bust: 5, hx: 14.4, hy: 37, ha: 17 }], [2.6, { tete: 56, cou: 29, dos: 15, bust: 5, hx: 14.4, hy: 37, ha: 17.6 }], [4, { tete: 24, cou: 17, dos: 9, bust: 1, hx: 12, hy: 40, ha: 2 }]], { fondu: 1.8 }),
  // Non. Une seule fois, et sans hâte. Il ne refuse rien, il constate.
  non_de_la_tete: cles(4.4, false, [
    [0, {}], [0.7, { tete: 14, cou: 13, tf: 1 }], [1.4, { tf: 0.26, tete: 10, hx: 12.6 }], [2.15, { tf: 1, tete: 12 }], [2.8, { tf: 0.26, tete: 10 }], [3.4, { tf: 1, tete: 16, hx: 12 }], [4.4, { tete: 30, cou: 18, dos: 10 }],
  ], { fondu: 0.5 }),
  // La cloche s'écarte, la capuche s'approche. Il écoute s'il reste un souffle, comme on écoute à une porte.
  penche_ecoute: cles(6, true, [
    [0, { hx: 17.4, hy: 37, ha: 13, hb: 5, bust: 21, dos: 18, cou: 24, tete: 48, bx: -6.4, by: 32.6, f1x: 4.4, f2x: -6 }], [1.8, { bust: 23, tete: 52 }], [2.6, { tete: 52, bust: 23 }], [3.1, { tete: 38, cou: 20 }], [4, { tete: 37, cou: 20, bust: 22 }], [4.8, { tete: 47, cou: 24 }],
  ], { fondu: 1.1 }),
  // Deux officiants au même pas, une toile tendue entre eux, vide. Les sangles pendent.
  civiere: { duree: 2, boucle: true, vitesse: vitesse(6, 0.66, 2), jeu: (t, q) => { const f = t / 2, c = Math.cos(f * TAU * 2); Object.assign(q, { hampe: 0, civiere: 1, bust: 1, tete: 26 + 2 * c, m1x: 2.6, m1y: -21.4 + 0.5 * c, m2x: 3.4, m2y: -21 + 0.5 * c, o1: 0, o2: 0 }); pas(f, q, 6, 1.8, { bob: 1.4, appui: 0.66 }); } },
  // Il le porte comme on porte un enfant endormi. Un bras a glissé du linceul.
  emporte: { duree: 2, boucle: true, vitesse: vitesse(6, 0.66, 2), jeu: (t, q) => { const f = t / 2, c = Math.cos(f * TAU * 2); Object.assign(q, porteur); q.tete = 30 + 2 * c; q.m1y! += 0.5 * c; q.m2y! += 0.5 * c; pas(f, q, 6, 1.8, { bob: 1.4, appui: 0.66 }); } },
};

const cloche = (o: P, a: number, k = 1) => { const h = (x: number, y: number) => dans(o, a, x * k, y * k); return [h(0, 0.6), h(1.6, 0), h(2.5, -1.6), h(2.9, -4), h(4.4, -6.4), h(4.4, -7.2), h(-4.4, -7.2), h(-4.4, -6.4), h(-2.9, -4), h(-2.5, -1.6), h(-1.6, 0)]; };

/** demi-écart des deux porteurs */
const CIVIERE = 24;

// ───────────────────────── COUPE ─────────────────────────
function dessiner(pl: Plume, c: Corps, i: Instant) {
  if (i.q.civiere! < 0.5) { officiant(pl, c, i, capuche); return; }
  const m = c.po1.v + 0.4, s = i.c.ourlet!.pts[1]!.u - c.bassin.u;
  pl.decaler(-CIVIERE, () => officiant(pl, c, i, capuche));
  const g = p(c.po1.u - CIVIERE - 5, m), d = p(c.po1.u + CIVIERE + 6, m), l = (k: number, v = 0) => p(g.u + (d.u - g.u) * k, m - v);
  pl.doux([l(0.2, -0.4), l(0.8, -0.4), l(0.77, 2), l(0.5, 3.2), l(0.23, 2)]); pl.membre(g, 0.85, d, 0.85);
  for (const k of [0.4, 0.6]) pl.ligne([l(k, 2.6), p(l(k).u + s * 0.4, m - 6), p(l(k).u + s, m - 9)]);
  pl.decaler(CIVIERE, () => officiant(pl, c, i, capuche));
}
/** la robe, l'étole, la hampe ; `tete` : ce qu'il a sur les épaules (l'ancien, lui, a rejeté son capuchon) */
export function officiant(pl: Plume, c: Corps, i: Instant, tete: (pl: Plume, c: Corps, i: Instant) => void) {
  const q = i.q, ch = i.c, lag = ch.ourlet!.pts[1]!.u - c.bassin.u, haut = va(p(q.hx!, q.hy!), dir(q.ha!), HAUT);
  if (q.cierge! > 0.5) cierge(pl, q.flamme!, i.t);
  if (q.hampe! > 0.5) {
    const bas = va(p(q.hx!, q.hy!), dir(q.ha!), -BAS), b = ch.cloche!.pts;
    pl.membre(bas, 0.8, haut, 0.7); pl.membre(haut, 0.8, b[0]!, 0.7);
    const a = Math.atan2(b[1]!.u - b[0]!.u, b[0]!.v - b[1]!.v) * -180 / Math.PI; pl.trait(b[0]!, dans(b[0]!, a, 0, -1.6)); pl.plein(cloche(dans(b[0]!, a, 0, -1.4), a)); pl.galon(dans(b[0]!, a, -2.4, -6), dans(b[0]!, a, 2.8, -6), 2);
  }
  manche(pl, c, 2, 0, ch.manche2!.pts);
  // robe à traîne : l'ourlet balaie, les pieds ne se voient pas
  const tr = ch.traine!.pts, [ar, av] = robe(pl, c, { hanche: 5, genou: 4.6, ourlet: 8.4, sol: 0, tombe: 1 }, lag);
  pl.plein(enveloppe([[c.ge1, 2], [c.ge2, 2], [tr[1]!, 0.8], [tr[2]!, 0.5], [p(ar.u + 3, 0), 0]]));
  pl.galon(p(ar.u + 1, 3.4), p(av.u - 1.4, 3.4)); pl.galon(p(ar.u + 2, 5.4), p(av.u - 2, 5.4), 4);
  buste(pl, c, { hanche: 4.6, taille: 3.8, poitrine: 4, dos: 3.6, epaule: 3.4 });
  // étole : deux pans de jours en croix, de la gorge aux genoux
  for (let k = 0; k < 5; k++) { const o = entre(dans(c.nuque, c.aBuste, 1.6, -6), dans(c.bassin, c.aBassin, 2, -12), k / 4); pl.ajour(o); pl.ajour(va(o, p(0, 1))); }
  const n = (x: number, y: number) => dans(c.nuque, c.aBuste, x, y); // une pèlerine évasée
  pl.plein([n(1.8, 1.4), n(-2.6, 1.4), n(-4.8, -1.4), n(-5.6, -4.6), n(-6.2, -9), n(5, -8.4), n(4.8, -3.6), n(3.8, -0.6)], 60); pl.galon(n(-5.4, -7.4), n(4.6, -6.8), 2);
  tete(pl, c, i);
  if (q.sac! > 0.5) corpsPorte(pl, c, ch.brasMort!.pts, ch.jambes!.pts);
  manche(pl, c, 1, 80, ch.manche1!.pts);
}
/** une capuche à pointe : dessous, un creux, pas de visage */
function capuche(pl: Plume, c: Corps, i: Instant) {
  const n = (x: number, y: number) => dans(c.nuque, c.aBuste, x, y), h = (x: number, y: number) => dans(c.crane, c.aTete, x, y, c.tf), pt = surTete(c, i.c.pointe!.pts);
  pl.plein([h(3.9, 1), h(3.6, 2.8), h(2.2, 4.4), h(0, 5.2), h(-2.4, 4.8), pt[1]!, h(-4.4, 1.2), n(-4.6, 0), n(-5, -2.6), n(3.8, -2), h(3.2, -4), h(2.2, -2), h(2.4, -0.4)]);
}
/** manche large : elle pend du poignet comme un drapeau sans vent */
function manche(pl: Plume, c: Corps, n: 1 | 2, l: number, pend: P[]) {
  const e = n === 1 ? c.ep1 : c.ep2, k = n === 1 ? c.co1 : c.co2, m = n === 1 ? c.po1 : c.po2;
  pl.main(m, n === 1 ? c.am1 : c.am2, n === 1 ? c.o1 : c.o2, 1); pl.membre(e, 2.5, k, 2.4); pl.membre(k, 2.2, entre(k, m, 0.95), 1.7, l);
  pl.plein([entre(k, m, 0.3), entre(k, m, 1), pend[1]!, pend[2]!], l);
}
function cierge(pl: Plume, f: number, t: number) {
  pl.plein([p(F - 3, 0), p(F + 3, 0), p(F + 1, 1.6), p(F - 1, 1.6)]); pl.membre(p(F, 1), 0.7, p(F, FH - 9), 0.7); pl.plein([p(F - 2.4, FH - 8.4), p(F + 2.4, FH - 8.4), p(F + 1, FH - 9.8), p(F - 1, FH - 9.8)]); pl.membre(p(F, FH - 9), 1, p(F, FH - 3), 1);
  if (f > 0.4) { const s = Math.sin(t * 13) * 0.5; pl.trait(p(F, FH - 1.6), p(F + s, FH + 0.6)); for (const v of [-1.4, -0.4, 0.6]) pl.oeil(p(F + (v > 0 ? s : 0), FH + v), f); }
}
/** Le corps d'un petit : la tête contre l'épaule de l'officiant, les genoux sur son bras, les pieds qui se balancent. */
function corpsPorte(pl: Plume, c: Corps, bras: P[], jambes: P[]) {
  const t = dans(c.nuque, c.aBuste, 7.6, -2.4), f = va(entre(c.po2, c.po1, 0.4), p(0, 2.4)), g = jambes[0]!;
  pl.membre(bras[0]!, 1, bras[1]!, 0.8); pl.membre(bras[1]!, 0.8, bras[2]!, 0.7);
  pl.plein(enveloppe([[p(t.u + 0.6, t.v - 5.4), 2.4], [f, 3]]), 80); pl.membre(f, 2.6, g, 1.8, 80);
  for (const d of [0, 1.8]) { const a = va(jambes[1]!, p(d, d * 0.3)), b = va(jambes[2]!, p(d, d * 0.3)); pl.membre(va(g, p(d * 0.5, 0)), 1.2, a, 0.9); pl.membre(a, 0.9, b, 0.7); pl.membre(b, 0.8, va(b, p(2.4, -0.6)), 0.6); }
  pl.rond(t, 3.7, 80);
}

export const DEF_ETEIGNEUR: DefHumain = {
  hauteur: 70, base, anims, gabarit,
  liens: {
    ourlet: { n: 1, l: 24, a: 180, suit: 0, hz: 1.2, z: 0.5 }, traine: { n: 2, l: 6.6, a: -118, suit: 0, courbe: -8, hz: 1.4, z: 0.55 }, cloche: { n: 1, l: 7, a: 180, suit: 0, hz: 1, z: 0.09 },
    manche1: { n: 2, l: 4.6, a: 180, suit: 0, hz: 1.4, z: 0.3 }, manche2: { n: 2, l: 4.6, a: 180, suit: 0, hz: 1.4, z: 0.3 }, pointe: { n: 1, l: 4.6, a: 0, suit: 0.7, hz: 1.8, z: 0.4 }, brasMort: { n: 2, l: 5.4, a: 180, suit: 0, hz: 1.2, z: 0.14 }, jambes: { n: 2, l: 4.2, a: 172, suit: 0, hz: 1.3, z: 0.16 },
  },
  preparer(q) {
    // les deux mains sont sur la hampe : c'est elle qui mène
    if (q.hampe! < 0.01) return; const o = p(q.hx!, q.hy!), d = dir(q.ha!), a = va(o, d, -q.hb!), b = va(o, d, q.hb!);
    q.c1 = q.c2 = Math.min(1, q.hampe!); q.t1x = a.u; q.t1y = a.v; q.t2x = b.u; q.t2y = b.v; if (q.hampe! > 0.5) { q.a1 = q.a2 = q.ha! + 70; q.o1 = q.o2 = 0; }
  },
  attaches: (c, i) => {
    const q = i.q, haut = va(p(q.hx!, q.hy!), dir(q.ha!), HAUT);
    return {
      ourlet: { o: c.bassin }, pointe: { o: dans(c.crane, c.hoche, -2.6, 3), parent: c.hoche, a: -96 }, traine: { o: p(Math.min(c.ch1.u, c.ch2.u) - 3, 5) }, cloche: { o: va(haut, dir(q.ha! + 70), 4) }, manche1: { o: c.po1 }, manche2: { o: c.po2 },
      brasMort: { o: dans(c.nuque, c.aBuste, 8.6, -8) }, jambes: { o: va(c.po1, p(2, 3.8)) },
    };
  },
  oeil: (c, i) => { const o = dans(c.crane, c.aTete, 2.2, 0.4, c.tf); return i.q.civiere! < 0.5 ? [o] : [va(o, p(-CIVIERE, 0)), va(o, p(CIVIERE, 0))]; },
  dessiner,
};
export const eteigneur = humain(DEF_ETEIGNEUR);
