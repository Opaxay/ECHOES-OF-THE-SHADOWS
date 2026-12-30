/**
 * LE VŒU. Au chevet du petit lit, ce que ce mur a vu : on dit adieu à l'ombre d'un garçon, et le garçon est derrière eux, debout.
 * Tout se comprend à qui tourne le dos à qui.
 * Puis le soir même, dans ce lit : celui qui est venu le border s'assied, ôte sa cloche, et le garçon grave quelque chose dessus.
 * Trente secondes : les gestes se chevauchent, et l'on ne montre pas ce que le joueur vient de vivre lui-même (être bordé).
 */
import type { MusicId, Puppet, SfxId } from '../core/types';
import { CLOCHE_PENDUE, CLOCHE_POSEE, CONTACT, CORDE, grave, petit, pointe, PUPPET_ANIMS, SUR_GENOUX } from '../puppets/index';
import type { EchoScene, Script, World } from './api';
import { DORTOIR, PLAN } from './dortoir.room';
import { joue, pendant, va } from './seuil.echos';

const MUR = PLAN.cloison.y, PAS = 1 / 60;
/** De gauche à droite : l'ombre du garçon, les siens tournés vers elle, lui, la flamme, l'ancien. */
const X = { ombre: 74, pere: 112, mere: 147, garcon: 186, ancien: 208 + CONTACT.flamme };
const LUI = petit(1).scale, ELLE = 1.5, /** elle s'en va sans se presser : ses jambes aussi */ LENT = .7;
/** Le lit, vu au mur : où il est assis, la hauteur du matelas, où s'assied celui qui le borde, et le crochet de la petite cloche. */
const MILIEU = (PLAN.petitLit.x0 + PLAN.petitLit.x1) / 2, LIT = { x: MILIEU, z: PLAN.petitLit.h + 1, maitre: MILIEU + 35, crochet: { x: PLAN.petitCrochet.x, z: PLAN.petitCrochet.z - 15 } };

/** `portee` : d'où il s'entend, selon le moment. */
export function voeu(portee: () => number, musique: (id: MusicId, fondu: number) => void): EchoScene {
  return {
    id: 'voeu', at: DORTOIR.spawn.casque!, gravure: { x: 112, y: MUR, z: 78, m: 'compte' }, get r() { return portee(); }, sketches: ['voeu'],
    *play(w) {
      const p = w.player.pos, son = (id: SfxId, x: number, gain = 1, rate = 1) => { w.audio.sfx(id, { x, y: MUR, gain, rate }); };
      const qui = (id: string, q: Pick<Puppet, 'kind' | 'x' | 'anim' | 'facing'> & Partial<Puppet>) => w.puppet('voeu_' + id, { screenId: 'chevet', alpha: 0, ...q });
      musique('echo', 1.2); w.camera.focus = { x: Math.max(p.x - 185, 149), y: Math.min(MUR - 20, p.y - 20) };
      let attend = true, suit = true;
      try {
        const ancien = qui('ancien', { kind: 'ancien', x: X.ancien, anim: 'couvre_flamme', facing: -1, scale: 1.12 }), garcon = qui('garcon', { kind: 'garcon', x: X.garcon, anim: 'debout', facing: -1, ...petit(1) }), cloche = qui('cloche', { kind: 'garcon', x: X.garcon, z: 105, anim: 'debout', facing: -1, ...CLOCHE_PENDUE });
        const pere = qui('pere', { kind: 'fils', x: X.pere, anim: 'respire', facing: -1 }), mere = qui('mere', { kind: 'mere', x: X.mere, anim: 'debout', facing: -1 });
        const ombre = qui('ombre', { kind: 'garcon', x: X.ombre, anim: 'debout', facing: -1, forme: 1, scale: ELLE }), siens = [pere, mere];
        // l'ancien attend, la flamme brûle : son geste ne commence qu'à l'heure dite. L'ombre, elle, fait ce que fait le garçon.
        w.run((function* (): Script { while (attend || suit) { if (attend) ancien.animTime = 0; if (suit) { ombre.anim = garcon.anim; ombre.animTime = garcon.animTime; } yield 0; } })());
        for (const q of siens) q.lookAt = { x: X.ombre, z: 44 };
        yield* pendant(1, k => { for (const q of [ancien, garcon, ...siens]) q.alpha = k; ombre.alpha = .5 * k; });
        // il lève les bras, elle aussi : c'est bien la sienne
        joue(garcon, 'leve_bras_deux'); yield 2.2; joue(garcon, 'debout');
        // on lui parle, à elle. On lui tend la main. Lui regarde des dos. L'ancien, lui, a déjà commencé
        son('mother_voice', mere.x, .5, .95); joue(pere, 'tend_la_main'); garcon.lookAt = { x: mere.x, z: 48 }; yield .8; attend = false; joue(ancien, 'couvre_flamme'); musique('silence', 2.5); yield .7; joue(mere, 'sanglote'); son('mother_sob', mere.x, .45); yield .6;
        suit = false; joue(garcon, 'tend_main'); w.audio.sfx('boy_breath', { x: garcon.x, y: MUR, gain: .7, takes: [1, 2] });
        // la cloche descend sur la flamme
        yield () => ancien.animTime > 4.2; son('blow_out', ancien.x - CONTACT.flamme, .5); joue(garcon, 'debout'); yield .3;
        // elle ne s'éteint pas : elle s'en va. Et lui, il est toujours là.
        ombre.facing = -1; joue(ombre, 'marche'); ombre.allure = LENT; w.run(pendant(1.7, k => { ombre.alpha = .5 * (1 - k * k); })); const v = (PUPPET_ANIMS.garcon.marche!.vitesse ?? 20) * ELLE * LENT; yield* pendant(1, () => { ombre.x -= v * PAS; });
        for (const q of siens) q.lookAt = undefined; joue(pere, 'ote_chapeau'); yield* pendant(.7, () => { ombre.x -= v * PAS; }); w.removePuppet('voeu_ombre'); joue(mere, 'debout'); yield .2;
        // alors seulement on se retourne, et c'est pour ça
        garcon.lookAt = undefined; joue(garcon, 'baisse_tete'); mere.facing = 1; mere.lookAt = { x: X.garcon, z: 28 }; son('mother_breath', mere.x, .5); yield .2;
        // sa cloche descend au bout d'une corde
        cloche.alpha = 1; son('chain', X.garcon, .2, 1.5);
        const tete = 20, haut = 105; w.run((function* (): Script { yield .4; yield* va(mere, X.garcon - 15); joue(mere, 'debout'); })());
        yield* pendant(1.8, k => { cloche.z = haut + (tete - haut) * k * (2 - k); }); cloche.forme = CORDE.forme; w.run(pendant(1.8, k => { cloche.z = tete + (haut - tete) * k * k; })); garcon.forme = petit(1, 'tete').forme; son('bell', X.garcon, .25, 1.6); joue(garcon, 'debout', 1); yield .2;
        joue(mere, 'caresse'); mere.lookAt = { x: X.garcon - 2, z: tete + 12 }; yield 2; son('mother_breath', mere.x, .7, .9); yield .3;
        yield* pendant(.8, k => { for (const q of [ancien, garcon, ...siens]) q.alpha = 1 - k; }); for (const id of ['ancien', 'garcon', 'cloche', 'pere', 'mere']) w.removePuppet('voeu_' + id);
        yield .1; yield* border(w, qui, son);
      } finally { attend = suit = false; w.camera.focus = null; musique('dortoir', 3); }
    },
  };
}

type Qui = (id: string, q: Pick<Puppet, 'kind' | 'x' | 'anim' | 'facing'> & Partial<Puppet>) => Puppet;
/** Le même soir. Il dort dans ce lit ; il a un maître ; et sous la cloche du maître, il y a un homme. */
function* border(w: World, qui: Qui, son: (id: SfxId, x: number, gain?: number, rate?: number) => void): Script {
  const lui = qui('petit', { kind: 'garcon', x: LIT.x, z: LIT.z, anim: 'lit_couche', facing: 1, ...petit(1) }), maitre = qui('maitre', { kind: 'geant', x: LIT.maitre, anim: 'debout', facing: -1, forme: 0 }), petite = qui('petite', { kind: 'garcon', x: LIT.crochet.x, z: LIT.crochet.z, anim: 'debout', facing: 1, ...CLOCHE_POSEE });
  const tous = [lui, maitre, petite], A = PUPPET_ANIMS.geant, oeil = { x: LIT.maitre - 18, z: 50 }; w.camera.focus = { x: 149, y: MUR - 20 };
  lui.lookAt = oeil; w.audio.sfx('sheet_on', { x: LIT.x, y: MUR, gain: .35 }); w.run(pendant(.8, k => { for (const q of tous) q.alpha = k; }));
  // il est bordé ; l'autre ne s'en va pas, il s'assied
  yield .5; joue(maitre, 's_assoit'); yield 1.3; son('kneel', maitre.x, .5, .8); yield .7;
  // il ôte sa cloche ; le petit se redresse pour voir
  joue(maitre, 'ote_cloche'); yield 1; son('helm_off', maitre.x, .6, .7); yield .5; joue(lui, 'lit_redresse'); son('boy_breath', lui.x, .5); yield A.ote_cloche!.duree - 1.5; joue(maitre, 'assis_nu'); lui.lookAt = undefined;
  // du bout du clou, trait après trait
  const o = { x: LIT.maitre - SUR_GENOUX.u, z: SUR_GENOUX.v }, vise = { x: o.x, z: o.z }; let fait = 0, crie = false; lui.lookAt = vise; maitre.lookAt = undefined; joue(lui, 'lit_grave'); yield .3;
  while (fait < 1) { const k = grave(lui.animTime), v = pointe(fait); vise.x = o.x - v.u; vise.z = o.z + v.v; if (k > .5 !== crie) { crie = !crie; if (crie) son('craie', o.x, .3, 1.35); } fait = Math.min(1, fait + k * PAS / 3); maitre.forme = fait; yield 0; }
  lui.lookAt = undefined; joue(lui, 'lit_s_endort'); w.run((function* (): Script { yield 3.4; joue(lui, 'lit_dort'); son('boy_breath', lui.x, .4, .9); })()); yield 1.4;
  // il la remet : maintenant elle est à lui seul
  joue(maitre, 'remet_cloche'); yield 2.4; son('helm_on', maitre.x, .6, .7); son('bell', maitre.x, .16, 2.1); yield .8; joue(maitre, 'veille'); maitre.lookAt = { x: LIT.x + 4, z: LIT.z + 9 }; yield 1.4;
  yield* pendant(1, k => { for (const q of tous) q.alpha = 1 - k; });
}
