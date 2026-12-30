/**
 * LES DEUX SOUVENIRS DE LA COUR (docs/SPOILERS_HISTOIRE.md, épisode 2, lieu 2). Le premier apprend un geste, le second dit ce qu'il a coûté.
 * Rien n'y est expliqué, et le second se tait presque entièrement.
 */
import type { MusicId, Puppet, SfxId, Silence, Vec2 } from '../core/types';
import { setAnim } from '../puppets/index';
import type { EchoScene, Script, World } from './api';
import { FENETRES, PLAN as P } from './cour.room';
import { joue, pendant, va } from './seuil.echos';

/** Ce que les souvenirs empruntent au lieu. Tout est rendu, même si le joueur en sort avant la fin. */
export interface Regie {
  /** présence des gens d'aujourd'hui, 0..1 */
  presente(a: number): void;
  /** la flamme de la fenêtre, 0..1 */
  lampe(k: number): void;
  /** les onze fenêtres se ferment (`pas` : secondes de l'une à l'autre) ou se rouvrent ; null : tout de suite, sans bruit */
  volets(fermes: boolean, pas: number | null): void;
  /** une nuit d'avant : 0 le soir figé, 1 le noir */
  nuit(k: number): void;
  cadre(p: Vec2 | null): void;
  /** le géant attend la fin du souvenir */
  geant(tenu: boolean): void;
  musique(id: MusicId, fondu: number): void;
  silence(q: Silence | null, retour?: number): void;
}
const V = P.vieille, L = P.loge, D = P.drap, /** hors du drap, sa rame comprise */ DEHORS = D.x1 + 42;
/** Où l'enfant peut s'arrêter sans que rien du mur ne le coupe : entre le porche et l'appui de la fenêtre, ou entre la gouttière et la loge. */
const PLACES = [199, 260] as const;
/** Il sort du porche et y rentre : dans ce trou noir on ne verrait que des bouts de son contour. */
const DEVANT = { x0: P.ouest.porche.x1, x1: P.ouest.x1, z0: 0, z1: P.ouest.z };

export function echos(r: Regie): [EchoScene, EchoScene] {
  const scene = (id: string, at: Vec2, rayon: number, cadre: Vec2, jeu: (w: World, son: (s: SfxId, x: number, y: number, gain?: number, rate?: number) => void) => Script, gens: string[], croquis: string): EchoScene => ({
    id: 'cour_' + id /* à lui : la maison a déjà ses E1 et E2, et ce qu'on a vu là-bas passait pour vu ici */, at, r: rayon, sketches: [croquis], gravure: id === 'E1' ? { x: 322, y: P.ouest.y, z: 9, m: 'barque' } : { x: 177, y: P.ouest.y, z: 90, m: 'croisee' },
    *play(w) {
      r.geant(true); r.musique('echo', 1.2); r.presente(.12); r.cadre(cadre); let fini = false;
      try { yield* jeu(w, (s, x, y, gain = 1, rate = 1) => { w.audio.sfx(s, { x, y, gain, rate }); }); fini = true; w.flags['cour_' + id] = 1; }
      finally { for (const g of gens) w.removePuppet(g); r.silence(null, .8); r.presente(1); r.lampe(1); r.nuit(0); r.volets(false, fini ? .05 : null); r.cadre(null); r.geant(false); }
    },
  });
  const fenetre = (w: World) => w.puppet('echo_vieille', { kind: 'vieille', x: V.x, z: L.baie.z0, screenId: 'loge', scale: V.scale, forme: 1, anim: 'attend', animTime: 3, alpha: 0, echo: true });

  /** Elle repose sa lampe et reprend sa place. */
  function* reposer(elle: Puppet): Script { setAnim(elle, 'repose_lampe'); yield 3.1; setAnim(elle, 'attend', { fondu: .5 }); }

  // ───── un soir, puis un autre : l'usage de la rue ─────
  const usage = scene('E1', { x: 424, y: 262 }, 118, { x: 500, y: 165 }, function* (w, son) {
    const elle = fenetre(w), lui = w.puppet('echo_fils', { kind: 'fils', x: 462, z: 6, screenId: 'grand_drap', forme: 1, anim: 'rame_sur_epaule', facing: 1, alpha: 0, echo: true });
    // il s'en va travailler ; du bas de la rue, il se retourne
    w.run(pendant(1.2, k => { elle.alpha = lui.alpha = k; })); yield* va(lui, 548, 'rame_sur_epaule'); lui.facing = -1; joue(lui, 'leve_bras_deux'); son('man_call', lui.x, D.y, .4); yield 2.9;
    setAnim(elle, 'leve_lampe_deux'); yield 4.6; setAnim(lui, 'respire', { fondu: 1 }); yield .9; w.run(reposer(elle)); yield* va(lui, DEHORS, 'rame_sur_epaule'); yield .8;
    // il rentre : le même geste, et là-haut on peut dormir
    yield* va(lui, 560, 'rame_sur_epaule'); lui.facing = 1; joue(lui, 'leve_bras_deux'); yield 3; setAnim(elle, 'leve_lampe_deux'); yield 4.6; setAnim(elle, 'repose_lampe'); yield 1.5; setAnim(elle, 'souffle', { depuis: .8, fondu: .5 }); yield 1.4;
    son('blow_out', P.lampe.x, L.y, .8); yield* pendant(.16, k => { r.lampe(1 - k); }); yield 1.1; r.volets(true, .34); yield FENETRES.length * .34 + 2.4;
    yield* pendant(.9, k => { elle.alpha = lui.alpha = 1 - k; });
  }, ['echo_vieille', 'echo_fils'], 'deux_lampes');

  // ───── une autre nuit : une seule fenêtre ─────
  const enfant = scene('E2', { x: 226, y: 268 }, 78, { x: 262, y: 175 }, function* (w, son) {
    r.volets(true, null); r.nuit(1); r.silence({ depth: .7, fade: 1, keep: ['corps', 'child_cough', 'sheet_on'] });
    // il s'arrête à côté de nous, jamais derrière : c'est tout ce qu'il y a à voir. Il repartira sans repasser dans notre dos
    const nous = w.player.pos.x, x = PLACES[Math.abs(PLACES[0] - nous) > 22 ? 0 : 1], d = x < nous ? -1 : 1, elle = fenetre(w), e = w.puppet('echo_enfant', { kind: 'enfant', x: 92, screenId: 'aile_ouest', cadre: DEVANT, anim: 'court', facing: 1, alpha: 0, echo: true }); w.run(pendant(1, k => { elle.alpha = e.alpha = k; }));
    yield* va(e, x, 'court'); joue(e, 'tousse', .2); son('child_cough', e.x, P.ouest.y, .6); yield 2.3; e.lookAt = { x: P.lampe.x, z: 60 }; joue(e, 'leve_bras_deux'); yield 2.2;
    // elle cherche ; il baisse les bras, recommence, et les garde levés quand elle a déjà tiré
    joue(elle, 'main_en_visiere'); yield 1.7; setAnim(e, 'debout', { fondu: .5 }); yield 1.3; setAnim(e, 'leve_bras_deux'); yield 1.6; joue(elle, 'tire_rideau'); yield 1; son('sheet_on', V.x, L.y, .5, 1.3); yield 1.1; son('sheet_on', V.x, L.y, .4, 1.1); yield 1.5; setAnim(e, 'debout', { fondu: 1.1 }); yield 2.1;
    // elle n'a pas soufflé la lampe
    e.lookAt = undefined; yield 2.2; e.facing = d; yield .5; setAnim(e, 'marche_lent_main_au_mur'); w.run((function* (): Script { yield 1.7; yield* pendant(1.6, k => { e.alpha = 1 - k; }); })()); yield* va(e, x + d * 26, 'marche_lent_main_au_mur'); yield 1.4; yield* pendant(.8, k => { elle.alpha = 1 - k; });
  }, ['echo_vieille', 'echo_enfant'], 'rideau_tire');
  return [usage, enfant];
}
