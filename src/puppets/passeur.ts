/**
 * LE PASSEUR. Une capuche dont la pointe retombe, un manteau usé, le dos un peu rond, un talon qui ne porte plus.
 * Il n'a jamais été qu'une ombre : ni souffle, ni visage. Tout ce qu'il ressent passe par les épaules.
 * À l'échelle 1 (37 px) c'est l'ombre exacte du tas du puits (`tas`) ; à 1,5 (56 px) c'est un homme.
 *
 * `forme` : ce qu'il porte. 0 rien, 1 la lanterne éteinte, 2 la lanterne d'un souvenir (allumée).
 * `mue`   : -1 cornes .. +1 ailes. Quand elle retombe à 0, elles se détachent et tombent en cendre.
 */
import type { PuppetPose } from '../core/types';
import { atelier, borne, bruit, lisse, mel, TAU, type Anim } from './pose';
import { chaussure, robe, type Plume } from './plume';
import { buste, humain } from './humain';
import { angle, dans, entre, p, REPOS, va, type Corps, type Gabarit, type P } from './squelette';
import type { Instant } from './personnage';
import { lanterne } from './lampe';
import { Mue } from './mue';

/** l'ombre du tas : tout en capuche, comme un dessin d'enfant */
const gabarit: Gabarit = { cuisse: 7, tibia: 6.6, reins: 3.4, buste: 5.4, cou: 1.2, crane: 3.6, bras: 7.8, avant: 7.6, carrure: 0.6 };
/** le même, à sa vraie taille : de plus longues jambes, un dos, une tête à la bonne mesure. Même hauteur totale. */
const HOMME: Gabarit = { cuisse: 8.4, tibia: 7.9, reins: 3.9, buste: 6.5, cou: 1, crane: 2.7, bras: 8.7, avant: 8.4, carrure: 0.7 };
const JAMBES = 0.18, BRAS = 0.12, CAPUCHE = 0.3, LARGE = 0.12;
/** 0 = l'ombre du tas, 1 = un homme */
const homme = (i: Instant) => borne(((i.echelle ?? 1) - 1) / 0.5) * (1 - borne(i.q.tas!));
const base: PuppetPose = {
  ...REPOS, by: 14, bust: 3, dos: 8, cou: 8, tete: 6, m1x: 4.4, m1y: -12.8, m2x: 5, m2y: -12, a1: 0, a2: 0, o1: 0.1, o2: 0.1, f1x: 1.6, f2x: -2.2,
  // un mort n'a pas de souffle ; `vif` 0 : plus la moindre dérive non plus
  rf: 0, ra: 0, vif: 1,
  // tas : part de la silhouette exacte · face : la capuche tournée vers nous · yeux : ce qui luit dedans
  tas: 0, face: 0, yeux: 0,
  // la lanterne : tient 1 = la main du devant se règle sur elle, sol 1 = posée en lx
  tient: 1, sol: 0, lx: 11,
};
const { cles } = atelier(base);

/** Un pas long, un pas court : il se laisse tomber sur le talon cassé, s'en relève à moitié, et l'autre jambe rattrape. Même allure que la lampe que personne ne tient. */
export const CYCLE = 1.26, COURT = 0.72, ALLURE = 23 / 1.5;
interface Appui { pose: number; duree: number; devant: number; leve: number }
/** appui à vitesse constante, puis la jambe passe ; `devant` : où le pied se pose, par rapport au bassin */
function boite(t: number, q: PuppetPose, i: 1 | 2, a: Appui, v: number, cycle: number) {
  const u = ((t - a.pose) % cycle + cycle) % cycle, fin = a.devant - v * a.duree; let x: number, y = 0, r = 0;
  if (u < a.duree) { const k = u / a.duree; x = a.devant - v * u; r = k < 0.1 ? 12 * (1 - k / 0.1) : k > 0.74 ? -34 * lisse(0.74, 1, k) : 0; }
  else { const k = (u - a.duree) / (cycle - a.duree); x = mel(fin, a.devant, lisse(0, 1, k)); y = Math.sin(k * Math.PI) * a.leve * (1 - 0.3 * k); r = -34 * (1 - lisse(0, 0.5, k)) + 12 * lisse(0.65, 1, k); }
  q[`f${i}x`] = x; q[`f${i}y`] = y; q[`f${i}a`] = r;
}

const anims: Record<string, Anim> = {
  // L'ombre du tas, au pixel près. Elle ne bouge pas : ce n'est pas encore quelqu'un.
  tas: cles(4, true, [[0, { tas: 1, vif: 0, bust: 0, dos: 0, cou: 0, tete: 0, m1x: 14, m1y: -1.7, a1: 0, k1: 0.15, o1: 0, m2x: 0, m2y: -8, f1x: 1.4, f2x: -2.4 }]]),
  debout: cles(7.4, true, [[0, {}], [2.9, { bx: 0 }], [3.5, { bx: 1, by: 13.7, bust: 2, tete: 4 }], [6.2, { bx: 0.9, by: 13.8, bust: 2, tete: 8 }]]),
  marche: { duree: CYCLE, boucle: true, vitesse: ALLURE, evts: [{ t: 0.03, nom: 'pas' }, { t: COURT + 0.05, nom: 'pas_court' }], jeu: (t, q) => {
    const c = (d: number, w: number) => { const u = ((t - d) % CYCLE + CYCLE) % CYCLE; return u < w ? Math.sin(u / w * Math.PI) : 0; }, tombe = c(COURT + 0.03, 0.44), s = Math.sin((t - 0.2) / CYCLE * TAU);
    Object.assign(q, { by: 13.9 - 0.7 * c(0, 0.3) - 1.9 * tombe + 0.5 * c(0.3, 0.42), bust: 5 + 5 * tombe, dos: 9, tete: 7 - 3 * tombe, m1x: 2.8 - 4.6 * s, m2x: 3.4 + 4.8 * s, m1y: -13, m2y: -12.6 });
    boite(t, q, 2, { pose: 0.03, duree: 0.88, devant: 6.4, leve: 2 }, ALLURE, CYCLE); boite(t, q, 1, { pose: COURT + 0.05, duree: 0.6, devant: 4.4, leve: 1.1 }, ALLURE, CYCLE);
  } },
};

// ───────────────────────── COUPE ─────────────────────────
const lie = (a: P[], b: P[], k: number): P[] => a.map((o, i) => entre(o, b[i]!, k));
const pts = (s: string): P[] => s.split(' ').map(c => { const [u, v] = c.split(',').map(Number); return p(u!, v!); });
/** La capuche dans le repère de la tête, en trois états aux sommets appariés : de profil, telle que le tas la dessine, tournée vers nous. */
const PROFIL = pts('-5.6,8.8 -3.8,9.2 -1.4,7.8 0.8,5.9 2.6,4 4.8,2 4.6,-2 2.2,-4.8 -5.4,-4.8 -6.6,-2.6 -7.6,-1.1 -7.8,1 -7.2,3 -7,4.6 -6.5,5.9 -6.4,7.6');
const TAS = pts('-5.2,9.4 -3.2,9.4 -1.2,8 0.8,5.8 1.8,4 3.9,2.6 3.9,-2.6 2.9,-4.8 -6.1,-4.8 -7.1,-2.6 -8.1,-1.1 -8.1,1 -7.2,3 -7.2,4.6 -6.2,5.9 -6.2,8');
const FACE = pts('-0.8,9.4 0.8,9.4 2.2,7.6 3.8,5.6 5,3.4 5.8,1 5.6,-1.6 4.2,-4.8 -4.2,-4.8 -5.6,-1.6 -5.8,0.6 -5.6,2.2 -5,3.6 -4.2,5 -3.4,6.2 -2.2,7.8');
/** le manteau du tas, depuis le pied */
const MANTEAU = pts('-5.6,23 3.4,23 4.4,22.4 6.4,20.4 6.4,14 7.4,13.4 7.4,2.4 8.4,1.8 8.4,0 -12.5,0 -12.5,2.6 -10.5,7.6 -9.5,11 -8.5,15 -8.5,19.4 -7.4,20.4');

function dessiner(pl: Plume, c: Corps, i: Instant) {
  const q = i.q, ch = i.c, tas = borne(q.tas!), vif = 1 - tas, n = c.nuque, b = c.bassin, lag = (ch.ourlet!.pts[1]!.u - b.u) * 0.7, H = homme(i), L = 1 - LARGE * H, dos = (x: number, y: number) => dans(n, c.aBuste, x * L, y), ras = 1.8 + 1.9 * H; // l'ourlet découvre les bottes : un pas qu'on ne voit pas glisse
  manche(pl, c, 2, 0, tas);
  chaussure(pl, c.ch2, c.pi2, 3.2); chaussure(pl, c.ch1, c.pi1, 3.2);
  robe(pl, c, { hanche: 5 * L, genou: mel(3.4, 4.6, tas), ourlet: mel(5 * L, 6.1, tas), sol: mel(ras, 1.4, tas), tombe: 0.8 }, lag);
  buste(pl, c, { hanche: 4.8 * L, taille: 4.6 * L, poitrine: 4.6 * L, dos: 5.4 * L, epaule: 4.4 * L });
  // debout, le manteau tombe des épaules d'un seul pan, trop large, et traîne derrière
  const droit = lisse(9.4, 12, b.v);
  if (droit > 0) {
    const ar = Math.min(c.ch1.u, c.ch2.u, b.u - 3.4) * (1 - 0.3 * H) - 5 + 0.4 * H + lag, av = Math.max(c.ch1.u, c.ch2.u, b.u + 1.4) * (1 - 0.35 * H) + 2.9 + lag * 0.5, h = (o: P) => droit < 1 ? va(b, va(o, b, -1), 0.5 + 0.5 * droit) : o;
    const m = [dos(-4, 0.2), dos(3, 0.2), dos(4.4, -1.4), dos(5, -3.4), va(b, p(4.8 * L, 0)), va(b, p(5 * L, -1.6)), h(p(av - 0.6, ras + 2.4)), h(p(av, ras)), h(p(av - 0.6, ras - 0.4)), h(p(ar, ras - 1)), h(p(ar + 0.2, ras)), h(p(ar + 1.8, ras + 4.4)), va(b, p(-7 * L, -3)), va(b, p(-6.8 * L, 0.6)), dos(-6.8, -4.4), dos(-6, -1.6)];
    pl.plein(lie(m, MANTEAU, tas));
  }
  capuche(pl, c, i, 255 * vif);
  manche(pl, c, 1, 34 * vif, tas);
  if (tas > 0.01 || (i.forme ?? 0) > 0) porte(pl, c, i, tas);
}
function capuche(pl: Plume, c: Corps, i: Instant, jour: number) {
  const q = i.q, g = 1 - CAPUCHE * homme(i), h = (a: P) => dans(c.crane, c.aTete, a.u * g, a.v * g, c.tf), f = lisse(0, 1, q.face!), forme = lie(lie(PROFIL, TAS, borne(q.tas!)), FACE, f);
  // la pointe pend au bout de l'étoffe : elle arrive toujours après la tête
  const t = i.c.pointe!.pts, r = va(va(t[0]!, dans(p(0, 0), c.hoche, -4.4, 0)), t[1]!, -1), k = (jour / 255) * (1 - f); for (const [n, w] of [[0, 1], [1, 1], [2, 0.4], [15, 0.7]] as const) forme[n] = va(forme[n]!, r, -w * k);
  i.mue!.dessous(pl, c);
  pl.membre(va(c.nuque, p(0, -0.6)), 3.4 * g, entre(c.nuque, c.crane, 0.5), 3.4 * g);
  pl.plein(forme.map(h));
  // le bord de l'ouverture : un fil de jour, et rien dedans
  if (jour > 8) for (const [u, v] of [[2.4, 2.6], [2.8, 0.8], [2.6, -1], [1.6, -2.8]] as const) pl.ajour(h(p(u, v)), jour * 0.45 * (1 - f));
  if (q.yeux! > 0.02) for (const s of [-1, 1]) pl.oeil(h(p(s * 1.7, 0.2)), q.yeux!);
}
function manche(pl: Plume, c: Corps, n: 1 | 2, l: number, tas: number) {
  const e = n === 1 ? c.ep1 : c.ep2, k = n === 1 ? c.co1 : c.co2, m = n === 1 ? c.po1 : c.po2, o = n === 1 ? c.o1 : c.o2;
  pl.main(m, n === 1 ? c.am1 : c.am2, Math.max(0.05, o), 0.8 - 0.5 * tas); pl.membre(e, 2.1, k, 1.9); pl.membre(k, 1.8, entre(k, m, 1 - 0.3 * o - 0.11 * tas), 2, l);
}
/** La lanterne garde sa vraie taille quelle que soit la sienne : c'est lui qui grandit. */
function porte(pl: Plume, c: Corps, i: Instant, tas: number) {
  const q = i.q, sol = borne(q.sol!), main = entre(va(c.po1, p(0, -0.6 + 0.6 * tas)), p(q.lx!, 0), sol), a = angle(i.c.pend!.pts[1]!, c.po1) * (1 - sol) * (1 - tas);
  pl.reel(main, tas, () => {
    const o = (x: number, y: number) => dans(p(0, sol * 14.4), a, x, y);
    if (i.forme === 2) { const pied = o(0, -13), f = 1; lanterne(pl, pied, a, sol, f, dans(pied, a, 0, 3.4), dans(pied, a + 6 * bruit(i.t * 2.3, 3), 0, 6.2), i.t); return; }
    pl.plein([o(-1, 1), o(1, 1), o(1, -3.4), o(2.4, -3.6), o(2.6, -4.4), o(4, -5.2), o(4, -14.4), o(-4, -14.4), o(-4, -5.2), o(-2.6, -4.4), o(-2.4, -3.6), o(-1, -3.4)]);
  });
}

export const passeur = humain({
  hauteur: 37, base, anims, gabarit,
  liens: {
    ourlet: { n: 1, l: 13, a: 180, suit: 0, hz: 1.7, z: 0.4 }, pointe: { n: 1, l: 4.4, a: -90, suit: 1, hz: 3, z: 0.24 },
    pend: { n: 1, l: 13, a: 180, suit: 0, hz: 1.15, z: 0.13 },
  },
  attaches: c => ({ ourlet: { o: c.bassin }, pointe: { o: dans(c.crane, c.hoche, 0, 8), parent: c.hoche }, pend: { o: c.po1 } }),
  muer: () => new Mue(),
  carrure: i => { const h = homme(i); if (!h) return gabarit; const g = {} as Gabarit; for (const k in gabarit) g[k as keyof Gabarit] = mel(gabarit[k as keyof Gabarit], HOMME[k as keyof Gabarit], h); return g; },
  preparer(q, i) { const h = homme(i); if (!h) return; q.by! *= 1 + JAMBES * h; for (const k of ['m1x', 'm1y', 'm2x', 'm2y']) q[k]! *= 1 + BRAS * h; },
  oeil: () => [],
  dessiner,
});
