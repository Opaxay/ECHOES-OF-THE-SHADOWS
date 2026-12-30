/** LE SOUVENIR DES TOITS : la même ruelle, un soir (docs/SPOILERS_HISTOIRE.md, épisode 2, lieu 1). On n'y voit jamais ceux qui sont derrière les volets. */
import type { Puppet } from '../core/types';
import { PUPPET_ANIMS } from '../puppets';
import type { EchoScene, Script, World } from './api';
import { joue, pendant, va } from './seuil.echos';
import { PLAN } from './toits.room';

/**
 * LA PLACE À LAISSER VIDE. À chaque porte, à cette distance derrière l'enfant, rien ne doit jamais se tenir ni se peindre sur une hauteur d'homme (56 px) :
 * l'enfant se tourne vers cet endroit, lève les yeux à cette hauteur, et le contourne. Un épisode à venir y mettra quelqu'un.
 */
export const PLACE = { dx: -23, h: 56 } as const;

export interface Regie {
  /** le soir tombe sur la ruelle, 0..1 */
  nuit(k: number): void;
  /** lampe derrière les volets de la maison `i`, 0..1 */
  lampe(i: number, k: number, /** ne fait que monter : celle qui brûle déjà ne s'éteint pas pour renaître */ monte?: boolean): void;
  /** la ruelle redevient ce qu'elle est aujourd'hui */
  rendre(): void;
}
/** s de marche entre la dernière porte et l'oubli */
const PART = 4.6;
const Y = PLAN.ruelle.y, milieu = (i: number) => { const p = PLAN.portes[i]!; return (p.x0 + p.x1) / 2; };

export function echo(r: Regie): EchoScene {
  return {
    id: 'toits_rue', at: { x: 172, y: 338 }, r: 176, gravure: { x: 189, y: Y, z: 56, m: 'boulin' }, sketches: ['portes_eteintes'],
    *play(w: World) {
      const son = (id: Parameters<World['audio']['sfx']>[0], x: number, gain = 1, rate = 1) => { w.audio.sfx(id, { x, y: Y, gain, rate }); };
      const souffler = (i: number): Script => (function* () { son('blow_out', PLAN.volets[i]!.x0 + 12, .8); yield .12; yield* pendant(.3, k => { r.lampe(i, 1 - k); }); })();
      /** Il cherche des yeux celui qui n'est pas là, dans ce souvenir ni dans les autres. */
      const demande = function* (e: Puppet, s: number): Script { e.facing = -1; e.lookAt = { x: e.x + PLACE.dx, z: PLACE.h - 8 }; yield s; e.lookAt = undefined; };
      const cadrer = (x: number) => { const p = w.player.pos; w.camera.focus = { x: Math.max(p.x - 180, Math.min(p.x + 180, x)), y: Math.min(280, p.y - 40) }; };
      try {
        const e = w.puppet('echo_enfant', { kind: 'enfant', x: 34, screenId: 'ruelle', anim: 'debout', facing: 1, alpha: 0, echo: true }), temps = (t: number) => () => e.animTime >= t;
        cadrer(150); w.run(pendant(1.1, k => { r.nuit(k); r.lampe(0, k, true); r.lampe(1, k, true); })); yield* pendant(1, k => { e.alpha = k; });

        // trois coups polis. On l'a entendu : la lampe s'éteint
        yield* va(e, milieu(0) - 12); joue(e, 'debout', .5); yield .9; joue(e, 'frappe_porte', .45); yield temps(2.5); w.run(souffler(0));
        yield temps(5.5); joue(e, 'debout', 1); yield .5; yield* demande(e, 2.3);
        // il ne passe pas au travers de cette place : il la contourne, puis repart
        e.facing = 1; yield .4; yield* va(e, milieu(1) - 12); joue(e, 'debout', .5); yield .5;

        // la seconde lampe n'attend pas le troisième coup
        joue(e, 'frappe_porte', .45); yield temps(1.3); w.run(souffler(1)); yield temps(5.5); joue(e, 'debout', 1); yield .8; joue(e, 'tousse_porte', .1); yield temps(3.5); joue(e, 'debout', .6); yield .5; yield* demande(e, 3);
        // il s'en va le long du mur ; le souvenir finit avec lui
        e.facing = 1; yield .5; const pas = PUPPET_ANIMS.enfant.marche_lent_main_au_mur!.vitesse!; cadrer(e.x + pas * PART); w.run((function* (): Script { yield PART - 1.8; yield* pendant(1.6, k => { e.alpha = 1 - k; }); })()); yield* va(e, e.x + pas * PART, 'marche_lent_main_au_mur'); yield .3;
      } finally { w.camera.focus = null; w.removePuppet('echo_enfant'); r.rendre(); }
    },
  };
}
