/**
 * LA LAMPE QUE PERSONNE NE TIENT. Une petite lanterne d'ombre, une flamme d'or. Pas de main, pas de fil, pas d'épaule.
 * Tout ce qu'on sait de celui qui la porte est dans son mouvement : sa taille, son souffle, son pas boiteux, ce qu'il redoute.
 * Donc : en main elle n'est JAMAIS tout à fait immobile, et posée elle l'est tout à fait.
 *
 * Origine : le pied de celui qui la tient (`posee` et `s_eteint` : la surface où elle est posée).
 * `forme` 1 : le même pied, la même flamme, mais c'est le cierge de l'éteigneur, à (8 ; 0) de l'origine : `posee`, puis `etouffe` quand la cloche le couvre.
 * Adulte de 56 px, main à HAUT px du sol. L'or ne se voit que dans un souvenir (`echo`) ; hors de là, le verre n'est qu'un jour.
 */
import type { PuppetPose } from '../core/types';
import { atelier, bruit, lisse, mel, type Anim } from './pose';
import type { Plume } from './plume';
import type { Instant, Personnage } from './personnage';
import { angle, dans, deuxOs, entre, p, va, type P } from './squelette';
import { CONTACT } from './contacts';
import { cierge } from './eteigneur';

/** hauteur de la main qui la porte ; longueur de l'anse au pied ; épaule absente, d'où part le bras absent */
const HAUT = 31, LONG = 13, EPAULE = p(-2, 46);
/** hx hy la main · tient 1 = en main, 0 = posée · anse 0 = levée, 1 = retombée · fl flamme · vise poids de `lookAt` · mou la retient mal (elle balance) */
const base: PuppetPose = { hx: 8, hy: HAUT, tient: 1, anse: 0, fl: 1, vise: 0, trem: 0, rf: 0.24, ra: 1, fume: 0 };
const { cles } = atelier(base), POSEE: PuppetPose = { hx: 8, hy: LONG, tient: 0, anse: 1 };

/** Un pas long, un pas court : le talon gauche ne porte plus. Il s'y laisse tomber, s'en relève à moitié, et l'autre jambe rattrape. */
const CYCLE = 1.26, COURT = 0.72;

const anims: Record<string, Anim> = {
  // Debout, à attendre. Le bras respire ; toutes les quelques secondes il change d'appui.
  tenue: cles(7.4, true, [[0, {}], [2.9, { hx: 8, hy: HAUT }], [3.5, { hx: 9.2, hy: HAUT - 1.6 }], [4.3, { hx: 8.8, hy: HAUT - 0.6 }], [6.2, { hx: 8.6, hy: HAUT - 0.6 }], [7.4, { hx: 8, hy: HAUT }]]),
  portee: cles(CYCLE, true, [
    [0, { hy: HAUT, hx: 8 }], [0.1, { hy: HAUT - 1.2, hx: 7.6 }], [0.42, { hy: HAUT + 1.1, hx: 7.9 }], [0.62, { hy: HAUT + 0.5, hx: 9.5 }],
    [COURT, { hy: HAUT - 0.4, hx: 9.6 }], [COURT + 0.1, { hy: HAUT - 2.9, hx: 8.6 }], [1.06, { hy: HAUT - 0.7, hx: 6.9 }], [1.18, { hy: HAUT + 0.2, hx: 7.6 }],
  ], { vitesse: 23, evts: [{ t: 0.03, nom: 'pas' }, { t: COURT + 0.05, nom: 'pas_court' }] }),
  posee: cles(4, true, [[0, POSEE]]),
  // Elle touche, il ne lâche pas tout de suite. Puis l'anse retombe.
  se_pose: cles(2.2, false, [
    [0, {}], [0.2, { hy: HAUT + 0.6 }], [1, { hx: 8, hy: LONG + 1.2 }], [1.2, { hy: LONG, tient: 1 }, 'choc'], [1.56, { anse: 0 }], [1.62, { tient: 0 }], [1.86, { anse: 1 }, 'choc'], [2.2, POSEE],
  ], { fondu: 0.5, evts: [{ t: 1.18, nom: 'pose' }, { t: 1.86, nom: 'anse' }] }),
  // L'anse se redresse, le bras prend le poids, et seulement alors elle quitte la pierre.
  se_prend: cles(1.9, false, [
    [0, POSEE], [0.32, { anse: 0 }], [0.42, { tient: 0, hy: LONG }], [0.5, { tient: 1 }], [0.66, { hy: LONG, hx: 8 }], [1.3, { hy: HAUT + 1.2, hx: 8.6 }], [1.9, { hy: HAUT, hx: 8 }],
  ], { fondu: 0.2, evts: [{ t: 0.3, nom: 'anse' }, { t: 0.68, nom: 'prend' }] }),
  // Le bras fatigue, descend d'un doigt, se rehausse. On attend quelqu'un.
  levee: cles(9, false, [
    [0, {}], [0.2, { hy: HAUT - 2.2, hx: 7.4 }], [0.86, { hy: 60, hx: 11 }], [1.2, { hy: 58.6, hx: 10.6 }], [4.6, { hy: 55.4, hx: 11.6 }], [5.1, { hy: 59.4, hx: 10.6 }], [8.2, { hy: 55.8, hx: 11.8 }], [9, { hy: 58.6, hx: 10.6 }],
  ], { reprise: 1.2, evts: [{ t: 0.7, nom: 'leve' }], plus: (t, q) => { q.trem = 0.25 + 0.5 * lisse(2, 4.4, t); q.rf = 0.3; } }),
  // Une fois, deux fois. Puis elle reste à mi-hauteur : il attend qu'on réponde.
  deux_fois: cles(9.4, false, [
    [0, {}], [0.22, { hy: HAUT - 2.4, hx: 7.2 }], [0.72, { hy: 60.4, hx: 11 }], [1.02, { hy: 59.8, hx: 10.8 }], [1.5, { hy: 41, hx: 10 }], [1.62, { hy: 41, hx: 9.6 }], [2.08, { hy: 61, hx: 11.2 }], [2.62, { hy: 60, hx: 11 }],
    [3.5, { hy: 47, hx: 11.4 }], [5.2, { hy: 45.4, hx: 11.4 }], [6.2, { hy: 47.6, hx: 13 }], [7.6, { hy: 45.2, hx: 12.2 }], [9.4, { hy: 47, hx: 11.4 }],
  ], { reprise: 3.5, evts: [{ t: 0.6, nom: 'leve' }, { t: 1.96, nom: 'leve' }] }),
  // Il n'ose pas : elle monte, s'arrête, tremble. Le reste du chemin est très lent. Au visage, plus un souffle.
  // Puis tout lâche d'un coup, de trois doigts, avant même qu'il baisse le bras : ce n'est pas celui qu'il cherche.
  au_visage: cles(9, false, [
    [0, {}], [0.3, { hy: HAUT - 1.4, hx: 7.2 }], [1.05, { hy: 41, hx: 9 }], [1.75, { hy: 40, hx: 8.4, vise: 0 }], [3, { hy: 53, hx: 14, vise: 1 }], [3.7, { hy: 53, hx: 14 }], [4.25, { hy: 53.4, hx: 15.8, vise: 1 }], [4.6, { hy: 53.4, hx: 15.8, vise: 1 }],
    [4.8, { hy: 49.4, hx: 14 }, 'choc'], [5.3, { hy: 49.8, hx: 13.4, vise: 0.7 }], [6.3, { hy: 35, hx: 9.4, vise: 0 }], [6.7, { hy: 34.6, hx: 9 }], [7.6, { hy: HAUT - 3.4, hx: 7 }], [9, { hy: HAUT - 2, hx: 7.4 }],
  ], { evts: [{ t: 4.62, nom: 'soulage' }], plus: (t, q) => {
    q.trem = 0.95 * lisse(0.7, 1.3, t) * (1 - 0.6 * lisse(2.2, 3, t)) * (1 - lisse(4.2, 4.4, t));
    q.ra = 1 - lisse(0.5, 1.2, t) + 2.6 * lisse(4.8, 5.4, t) * (1 - 0.5 * lisse(7, 9, t)); q.rf = t < 4.8 ? 0.24 : 0.36;
  } }),
  // Posée. La flamme se couche, se relève, se couche. Un point rouge, un fil de fumée.
  s_eteint: cles(3.6, false, [[0, POSEE], [0.4, { fl: 0.55 }], [0.62, { fl: 0.86 }], [1, { fl: 0.34 }], [1.24, { fl: 0.6 }], [1.6, { fl: 0.2 }], [2, { fl: 0.16 }], [2.12, { fl: 0 }], [2.2, { fume: 0 }], [3.6, { fume: 1 }]], { evts: [{ t: 2.08, nom: 'eteint' }] }),
  // Sous la cloche elle ne vacille pas : elle n'a plus d'air. La fumée sort après.
  etouffe: cles(3, false, [[0, POSEE], [0.05, { fl: 0.5 }], [0.12, { fl: 0 }], [0.6, { fume: 0 }], [2.2, { fume: 1 }]], { fondu: 0.45 }),
};
anims.s_eteint_en_main = { ...anims.s_eteint!, jeu: (t, q) => { anims.s_eteint!.jeu(t, q); q.tient = 1; q.anse = 0; q.hx = 8; q.hy = mel(HAUT, HAUT - 3, lisse(2.1, 3.4, t)); } };

interface Lampe { main: P; pied: P; a: number; anse: number; fl: number; meche: P; bout: P; fume: number }
const SOMMET = 8.6, MECHE = 3.4;

export const lampe: Personnage<Lampe> = {
  base, anims, hauteur: 56, contour: 0.6, tremble: { hx: 1, hy: 1.1 },
  liens: { pend: { n: 1, l: LONG, a: 180, suit: 0, hz: 1.15, z: 0.13 }, flamme: { n: 1, l: 3, a: 0, suit: 0, hz: 3.4, z: 0.3 } },
  // elle s'arrête juste sous le visage, un peu en deçà : il ne le touche pas
  regarder(q, cible, _tete, k) { const v = k * (q.vise ?? 0); q.hx = mel(q.hx!, cible.u - 8, v); q.hy = mel(q.hy!, cible.v + 5, v); },
  poser(i) {
    const { q, dt, du, dv, c, t } = i, t1 = Math.min(1, Math.max(0, q.tient!)), voulu = p(q.hx!, q.hy! + (i.air - 0.5) * 1.5 * q.ra!);
    // le bras qu'on ne voit pas : la main ne peut pas aller plus loin que lui, et son coude lui donne des arcs de cercle
    const main = deuxOs(EPAULE, voulu, 13.4, 13.4, 1).bout;
    if (t1 < 0.02) c.pend!.lacher();
    c.pend!.suivre(main, 0, dt, du, dv); const a = angle(c.pend!.pts[1]!, main) * t1, pied = entre(p(q.hx!, 0), dans(main, a, 0, -LONG), t1), meche = dans(pied, a, 0, i.forme === 1 ? CONTACT.flammeHaut : MECHE);
    c.flamme!.suivre(meche, 0, dt, du, dv, { a: 9 * bruit(t * 2.3, 3) + 5 * bruit(t * 9, 4) });
    return { main, pied, a, anse: q.anse!, fl: Math.max(0, q.fl!) * (0.93 + 0.07 * bruit(t * 7, 8)), meche, bout: c.flamme!.pts[1]!, fume: q.fume! };
  },
  tete: s => s.meche, oeil: () => [], articulations: s => [s.main, s.pied, s.meche],
  flamme: s => s.fl > 0.05 ? { o: s.meche, v: s.fl } : null,
  dessiner(pl, s, i) {
    if (i.forme === 1) { cierge(pl, s.fl > 0.05 ? 1 : 0, i.t, s.pied.u); if (s.fume > 0.02 && s.fume < 0.98) fumee(pl, va(s.meche, p(0, -2)), s.fume, i.t); return; }
    lanterne(pl, s.pied, s.a, s.anse, s.fl, s.meche, s.bout, i.t); if (s.fume > 0.02 && s.fume < 0.98) fumee(pl, dans(s.pied, s.a, 0, SOMMET + 1), s.fume, i.t);
  },
};

/** Lanterne à chapeau : pied, cage, verre, anse. Tout est noir sauf ce qui brûle. */
const CORPS = ['...#...', '.#####.', '#######', '.ooooo.', '#ooooo#', '#ooooo#', '#ooooo#', '.#####.', '#######'], ANSE = ['..###..', '.#...#.', '.#...#.', '.#...#.'];
/** `o` son pied, `a` son aplomb, `bout` la pointe de la flamme */
export function lanterne(pl: Plume, o: P, a: number, anse: number, fl: number, meche: P, bout: P, t: number) {
  if (fl > 0.05) { const b = 0.5 + 0.5 * bruit(t * 5, 12); pl.halo(meche, (8 + 13 * Math.sqrt(fl)) * (0.97 + 0.05 * b), 0.5 * Math.min(1, 0.3 + fl)); }
  const vif = fl > 0.05 ? 0.42 + 0.2 * fl : 0, penche = Math.round((bout.u - meche.u) * 0.9), haut = fl * 3.3;
  pl.tampon(o, a, anse < 0.08 ? [...ANSE, ...CORPS] : CORPS, 3, (x, y) => { const h = y - 2, d = Math.abs(x - 3 - (h > 1 ? penche : 0)); return h <= haut && fl > 0.05 && d < (h < 2 && fl > 0.5 ? 1.5 : 0.5) ? (d < 0.5 ? 1 : 0.8) : vif; });
  // lâchée, l'anse se couche sur le chapeau et pend du côté où elle est tombée
  if (anse >= 0.08) { const s = dans(o, a, 0, 7.4), q = (x: number, y: number) => dans(s, a + anse * 100, x, y); pl.ligne([q(-1.6, 1), q(-1.8, 3.2), q(0, 5), q(1.8, 3.2), q(1.6, 1)]); }
}
export function fumee(pl: Plume, o: P, k: number, t: number) {
  for (let j = 0; j < 6; j++) { const y = k * 15 - j * 1.6; if (y > 0 && y < 13 - 5 * k) pl.point(va(o, p(Math.sin(t * 3 - y * 0.55) * (0.4 + y * 0.12), y))); }
}

/** Petite lampe à huile, flamme nue : celle qu'on pose à la fenêtre. `o` : dessous de la coupe. */
const HUILE = ['.#####.#', '..#####.', '...##...', '..####..'];
export function lampeHuile(pl: Plume, o: P, fl: number, t: number) {
  const m = va(o, p(0, 4.6)), v = bruit(t * 6, 31);
  if (fl > 0.05) { pl.halo(va(m, p(0, 1)), (6 + 11 * Math.sqrt(fl)) * (0.98 + 0.05 * v), 0.45 * Math.min(1, 0.3 + fl)); for (let y = 0; y < 1 + 3 * fl; y++) pl.feu(va(m, p(y > 1 ? v * 0.8 : 0, y)), 1); }
  pl.tampon(o, 0, HUILE, 3, () => 0);
}
