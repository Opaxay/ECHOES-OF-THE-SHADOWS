/** LES DEUX SOUVENIRS DES COULISSES : le même soir, avant et pendant (docs/SPOILERS_HISTOIRE.md, épisode 4). Celui qui porte la lampe ne s'y voit jamais. */
import type { DrawSprite, Light } from '../core/types';
import type { EchoScene, Script, World } from './api';
import { poids } from './coulisses.dessins';
import { POSTE, TREUILLE } from './coulisses.gens';
import { COULISSES_GEO as G } from './coulisses.room';
import { PUPPET_ANIMS } from '../puppets/index';
import { joue, pendant, va } from './seuil.echos';

/** Ce que les souvenirs empruntent au lieu. */
export interface Regie {
  /** ceux d'aujourd'hui, 0..1 : ils s'effacent le temps d'un souvenir */
  presents(k: number): void;
  /** la lumière de la scène passe plus fort sous la toile, 0..1 */
  jour(k: number): void;
  rendre(): void;
}
const N = G.nord, C = G.crochets, HAUT = C.z - C.r - 1;

export function echos(r: Regie): EchoScene[] {
  const scene = (id: string, at: { x: number; y: number }, rayon: number, cadre: number, noms: string[], jeu: (w: World, o: ReturnType<typeof outils>) => Script): EchoScene => ({
    id, at, r: rayon, sketches: [id], gravure: id === 'coulisses_toile' ? { x: 698, y: N, z: 90 } : { x: 298, y: N, z: 80 },
    *play(w) {
      const o = outils(w), p = w.player.pos; w.camera.focus = { x: Math.max(p.x - 190, Math.min(p.x + 190, cadre)), y: p.y - 30 }; w.run(pendant(1, k => { if (w.inEcho) r.presents(1 - k); }));
      try { yield* jeu(w, o); } finally { w.camera.focus = null; for (const n of noms) w.removePuppet(n); w.extraSprites = w.extraSprites.filter(s => !o.dessins.includes(s)); w.lights = w.lights.filter(l => !o.lampes.includes(l)); r.rendre(); }
    },
  });
  return [
    // Deux poids pareils, deux crochets : c'est ainsi que la nuit se lève. Et quelqu'un de petit n'a pas payé sa place.
    scene('coulisses_toile', { x: 706, y: 320 }, 128, 700, ['echo_machiniste', 'echo_petit'], function* (w, o) {
      const m = w.puppet('echo_machiniste', { kind: 'machiniste', x: POSTE, screenId: 'treuil', facing: -1, scale: 1.2, anim: 'treuil', alpha: 0, echo: true }), un = o.poids(-1), deux = o.poids(1); un.z = HAUT;
      yield* pendant(1, k => { m.alpha = k; un.alpha = k; }); m.lookAt = { x: C.x - C.ecart, z: C.z }; joue(m, 'compte', .5); yield 3.2;
      // on hisse le second, du plancher jusque sous sa marque. Il pend trop bas : ce n'est pas la corde, c'est la lampe. Deux crans de mât, et il monte d'autant
      o.son('rope', C.x + C.ecart, .7); deux.z = -4; yield* pendant(2.1, k => { deux.alpha = Math.min(1, k * 5); deux.z = Math.round(-4 + (HAUT - 22) * k * (2 - k)); m.lookAt = { x: C.x + C.ecart, z: deux.z! + C.r }; }); yield .5; joue(m, 'regle'); yield 1.68;
      for (const [n, de] of [HAUT - 26, HAUT - 13].entries()) { if (n) yield 1.3; w.audio.sfx('item_rotate', { x: POSTE + 20, y: N, of: 'lampe_rampe', gain: 1, rate: n ? .9 : 1.02 }); yield* pendant(.2, k => { deux.z = Math.round(de + 13 * k * (2 - k)); m.lookAt = { x: C.x + C.ecart, z: deux.z! + C.r }; }); }
      yield .3; o.son('belief_lock', C.x, .5); yield 1;
      joue(m, 'treuille', .3); const t0 = .3, fin = TREUILLE.tours[3]; let n = 0;
      const petit = w.puppet('echo_petit', { kind: 'enfant', x: G.treuil.x0 + 12, screenId: 'treuil', facing: 1, anim: 'se_cache', alpha: 0, echo: true });
      w.run((function* (): Script { yield 1.8; yield* pendant(.7, k => { petit.alpha = k; }); })());
      yield* pendant(fin - t0, k => { const t = t0 + k * (fin - t0); while (n < 3 && t >= TREUILLE.tours[n]!) { o.son('chain', G.tambour.x, .4, .98 - n * .07); n++; } const s = Math.max(0, t - 2.5) / 4.9; un.z = deux.z = Math.round(HAUT - 14 * s); r.jour(.35 * s); });
      o.son('wheel', G.tambour.x, .7, 1.15); w.run(pendant(1.2, k => { un.z = deux.z = Math.round(HAUT - 14 - 32 * k * (2 - k)); if (w.inEcho) r.jour(.35 + .65 * k); }));
      // pendant que tout le monde regarde là-haut
      yield .3; joue(petit, 'court'); w.run((function* (): Script { yield () => petit.x > G.treuil.x1 - 34 || !w.inEcho; yield* pendant(.4, k => { petit.alpha = 1 - k; }); })()); yield* va(petit, G.treuil.x1 - 4, 'court'); m.lookAt = { x: G.treuil.x1, z: 20 }; yield 1; joue(m, 's_efface'); yield 2.8; yield* pendant(.4, k => { m.alpha = un.alpha = deux.alpha = 1 - k; });
    }),
    // Il était le suivant.
    scene('coulisses_attente', { x: 214, y: 330 }, 128, 214, ['echo_acteur', 'echo_lampe'], function* (w, o) {
      const a = w.puppet('echo_acteur', { kind: 'acteur', x: 206, screenId: 'lattes', facing: -1, scale: 1.5, anim: 'pose', alpha: 0, echo: true }), l = w.puppet('echo_lampe', { kind: 'lampe', x: G.lattes.x0 + 6, screenId: 'lattes', facing: 1, scale: 1.5, anim: 'portee', alpha: 0, echo: true }), feu = o.lumiere();
      const suit = () => { feu.pos.x = l.x + 12 * l.facing; feu.intensity = .32 * l.alpha; };
      /** `presse` : au pas de quelqu'un qu'on est venu chercher. */
      const marche = function* (x: number, presse = 1): Script { const v = PUPPET_ANIMS.lampe.portee!.vitesse! * l.scale * presse / 60, d = l.facing; if (l.anim !== 'portee') joue(l, 'portee'); l.allure = presse; while ((x - l.x) * d > v) { l.x += d * v; suit(); a.lookAt = { x: l.x, z: 50 }; yield 0; } l.allure = 1; };
      yield* pendant(1, k => { a.alpha = k; }); w.run(pendant(.6, k => { l.alpha = k; })); yield* marche(154); joue(l, 'tenue');
      // est-ce maintenant ? il salue déjà
      joue(a, 'salue'); yield 2.9; joue(l, 'levee', .2); yield 1.8; joue(a, 'pose'); yield* marche(G.lattes.x1 - 12); yield* pendant(.5, k => { l.alpha = 1 - k; suit(); });
      joue(a, 'attend'); r.jour(.8); yield 2.8;
      // on frappe à la porte de la rue. Pas pour le théâtre
      o.son('knock_loud', 72, .9); yield .5; o.son('knock_loud', 72, .85); r.jour(0); yield 1.5; l.facing = -1; joue(l, 'portee'); w.run(pendant(.35, k => { l.alpha = k; })); joue(a, 'pose');
      yield* marche(270, 1.6); joue(a, 'montre'); yield* marche(118, 1.6); joue(l, 'tenue'); yield 1.5; l.facing = 1; suit(); yield 1.3; l.facing = -1; yield* marche(G.lattes.x0 + 2, 1.6); yield* pendant(.5, k => { l.alpha = 1 - k; suit(); });
      // il attend le signe, la plume au plancher
      yield .5; joue(a, 'salue_bas'); yield 5.4; yield* pendant(.4, k => { a.alpha = 1 - k; });
    }),
  ];
}
function outils(w: World) {
  const dessins: DrawSprite[] = [], lampes: Light[] = [];
  return {
    dessins, lampes,
    son: (id: Parameters<World['audio']['sfx']>[0], x: number, gain = 1, rate = 1) => { w.audio.sfx(id, { x, y: N, gain, rate }); },
    poids: (cote: -1 | 1) => { const s = poids(C.r); s.x = C.x + cote * C.ecart; dessins.push(s); w.extraSprites.push(s); return s; },
    lumiere: () => { const l: Light = { id: 'echo_lampe', pos: { x: 0, y: N + 14, z: 30 }, radius: 78, color: [1.2, .7, .3], intensity: 0, flicker: .2, castsShadow: false }; lampes.push(l); w.lights.push(l); return l; },
  };
}
