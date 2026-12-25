/**
 * L'OMBRE DU GRAND CERF-VOLANT, quand elle quitte son objet. Origine : la croix des baguettes, là où le fil est noué.
 * Au départ elle a exactement les points que la lampe projette (`Puppet.patron`) : on ne voit pas l'instant où elle n'appartient plus à personne.
 * Puis elle prend le vent : la voile claque, la queue traîne, le fil (vers `lookAt`) se tend et la retient.
 */
import type { PuppetPose } from '../core/types';
import { VOL } from '../art/models/grenier';
import { atelier, bruit, mel } from './pose';
import type { Personnage } from './personnage';
import { dans, entre, p, type P } from './squelette';

/** tang : nez levé ou baissé · lacet : de profil 0 .. de face 1 · vent : 0 l'ombre d'un objet pendu, 1 une chose qui vole · traine : où part la queue, degrés sous l'horizontale de fuite · claque : la voile bat · fil : 0 pas de fil, 1 tendu, entre les deux il mollit */
const base: PuppetPose = { tang: 0, lacet: 1, vent: 0, traine: 215, claque: 0, fil: 0, rf: .2, ra: 0, trem: 0 };
const { cles } = atelier(base), VOLE: PuppetPose = { vent: 1, claque: .7, fil: 1, tang: -16 };
const N = 8, Z = VOL.z;
/** Points du modèle vus de face : tête, est, bas, ouest, puis les huit points de la queue ; (u, v, grossissement) */
export const REPOS_CERF = [0, VOL.tete - Z, 1, 18, 0, 1, 0, VOL.bas - Z, 1, -18, 0, 1, ...[[0, 28], [-1.4, 23], [-4.6, 19], [-5, 15], [-1.6, 12], [2.4, 9], [3, 5], [0, 2]].flatMap(([u, w]) => [u!, w! - Z, 1])];

interface Cerf { coins: P[]; queue: P[]; gros: number[]; bout: P | null; tendu: number; claque: number; t: number }

export const cerfvolant: Personnage<Cerf> = {
  base, hauteur: VOL.tete, tremble: { tang: 1.6 }, liens: { queue: { n: N - 1, l: 5.1, a: 0, suit: 0, hz: 1.15, z: .34 } },
  anims: {
    pend: cles(4, true, [[0, {}]]),
    // Elle hésite, prend l'air d'un côté, retombe un peu, et cette fois monte pour de bon.
    vole: cles(7.2, false, [[0, {}], [.5, { tang: 5, vent: .3, claque: .2 }], [1.1, { tang: -13, vent: 1, claque: .9 }], [1.9, { tang: -7, fil: .4 }], [2.8, { ...VOLE, tang: -20 }], [4.2, { tang: -10, lacet: .93 }], [5.8, { tang: -21, lacet: 1 }], [7.2, { ...VOLE, tang: -20 }]], { reprise: 2.8 }),
    // Au bout du fil : elle tire, il la rappelle, elle recommence. L'évènement est le coup de fil.
    tire: cles(2.9, true, [[0, { ...VOLE, claque: 1 }], [.16, { tang: -31, lacet: .86 }], [.62, { tang: -20, lacet: 1 }], [1.5, { tang: -26 }], [1.66, { tang: -36, lacet: .84 }], [2.2, { tang: -17, lacet: 1 }], [2.9, { ...VOLE, claque: 1 }]], { evts: [{ t: .1, nom: 'tire' }, { t: 1.6, nom: 'tire' }] }),
    // Le fil a cassé : le nez pique, la queue file droit derrière.
    file: cles(1.6, false, [[0, VOLE], [.14, { fil: 0, tang: 12, claque: 1 }], [.5, { tang: -58, traine: 158, lacet: .8 }], [1.05, { tang: -50, claque: .8 }], [1.6, { tang: -58, vent: 1 }]], { reprise: .5, fondu: .14 }),
    tombe: cles(3.2, false, [[0, VOLE], [.3, { fil: .1, tang: 8, claque: .3 }], [1, { tang: 64, lacet: .6, traine: 90 }], [1.8, { tang: 112, lacet: .94 }], [2.5, { tang: 156, lacet: .7, traine: 20 }], [3.2, { tang: 170, lacet: .9, claque: 0, fil: 0, vent: 1 }]]),
  },
  regarder() { /* son fil suffit : voir `cible` */ },
  poser(i) {
    const { q, dt, du, dv, c, t } = i, k = i.patron ?? REPOS_CERF, pt = (n: number) => p(k[n * 3]!, k[n * 3 + 1]!), v = Math.min(1, Math.max(0, q.vent!)), a = q.tang! * v;
    const coins = [0, 1, 2, 3].map(n => { const o = pt(n); return dans(p(0, 0), a, o.u * mel(1, q.lacet!, v), o.v); }), bas = coins[2]!;
    // la queue de vent part de la pointe du bas ; celle du patron y est attachée aussi, on glisse de l'une à l'autre
    const nu = pt(4), tenue = Array.from({ length: N }, (_, n) => { const o = pt(4 + n); return dans(bas, a * (1 - n / N), o.u - nu.u, o.v - nu.v); });
    c.queue!.suivre(bas, 0, dt, du, dv, { a: q.traine! + bruit(t * .7, 3) * 12, courbe: Math.sin(t * 2.3) * 7 + bruit(t * 1.9, 5) * 6 });
    return { coins, queue: tenue.map((o, n) => entre(o, c.queue!.pts[n]!, v)), gros: Array.from({ length: N }, (_, n) => k[(4 + n) * 3 + 2]!), bout: q.fil! > .02 ? i.cible : null, tendu: q.fil!, claque: q.claque! * v, t };
  },
  tete: s => s.coins[0]!, oeil: () => [], articulations: s => [...s.coins, ...s.queue], points: () => ({ noeud: p(0, 0) }),
  dessiner(pl, s) {
    pl.voler(() => {
      // chaque bord bat à son tour, d'autant plus qu'il est loin des baguettes
      const voile: P[] = []; s.coins.forEach((o, n) => { const b = s.coins[(n + 1) % 4]!, l = Math.hypot(b.u - o.u, b.v - o.v) || 1; for (let j = 0; j < 6; j++) { const f = j / 6, d = s.claque * 4 * f * (1 - f) * (.9 * Math.sin(s.t * 13 - f * 5 + n * 1.9) - .7); voile.push(p(mel(o.u, b.u, f) - (b.v - o.v) / l * d, mel(o.v, b.v, f) + (b.u - o.u) / l * d)); } });
      pl.plein(voile); for (let n = 1; n < N; n++) pl.membre(s.queue[n - 1]!, .8 * s.gros[n - 1]!, s.queue[n]!, .8 * s.gros[n]!);
      // les noeuds de papier, en travers de la queue
      for (let n = 2; n < N; n++) { const o = s.queue[n]!, g = s.gros[n]!, b = s.queue[n - 1]!, a = Math.atan2(b.u - o.u, b.v - o.v) * s.claque * 57.3, f = (u: number, v: number) => dans(o, a, u * g, v * g); pl.plein([f(-3.6, 2.4), f(0, .6), f(3.6, 2.4), f(3.6, -2.4), f(0, -.6), f(-3.6, -2.4)]); }
      if (s.bout) { const b = s.bout, mou = (1 - Math.min(1, s.tendu)) * 16; let av = p(0, 0); for (let n = 1; n <= 14; n++) { const f = n / 14, o = p(b.u * f, b.v * f - 4 * mou * f * (1 - f)); pl.trait(av, o); av = o; } }
    });
  },
};
