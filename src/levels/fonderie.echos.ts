/**
 * UNE VEILLÉE, la seule entière du jeu (docs/SPOILERS_HISTOIRE.md, §3, §4 et épisode 3, lieu 2). Cinq gestes, dans l'ordre, une fois chacun.
 * Derrière l'éteigneur, un garçon refait tout avec sa petite cloche, chaque fois un temps trop tard. On ne le regarde pas ; à la fin, son maître se retourne.
 * C'est le modèle de la fin : la place de la lampe est celle de FONDERIE_GEO.adieu, et le tas est un vrai tas, éclairé par une vraie lumière.
 */
import type { DrawSprite, Frame, Light, MusicId, Puppet, SfxId, Silence } from '../core/types';
import { MODELS } from '../art/models/index';
import { voxelFrame } from '../art/voxsprite';
import { CONTACT, petit, PUPPET_ANIMS } from '../puppets/index';
import type { EchoScene, Script } from './api';
import { FONDERIE_GEO as G } from './fonderie.room';
import { joue, pendant, va } from './seuil.echos';

/** Ce que le souvenir emprunte au lieu. */
export interface Regie {
  /** force des feux d'aujourd'hui, 0..1 */
  feux(k: number): void;
  musique(id: MusicId, fondu: number): void;
  silence(q: Silence | null, retour?: number): void;
  /** la marche est à celui du souvenir : si l'on s'y tient, on lui laisse la place */
  ceder?(): void;
}
const T = G.adieu.tas, L = G.adieu.lampe, MUR = G.wallY;
/** Au mur, de gauche à droite. Entre le mort et l'éteigneur il reste une place : celle d'où part la lampe. */
const X = { sonneur: 145, frappeur: 179, poseuse: 214, mort: 247, eteigneur: L.x + CONTACT.flamme, petit: 355, leveur: 377 };
/** La flamme portée, à hauteur de main ; posée ; où elle attend, contre le tas. */
const MAIN = 15, POSEE = 10, DEPART = { x: T.x + 13, y: T.y + 7 };
/** Le geste de celle qui pose : elle fait elle-même son chemin. */
const POSE = PUPPET_ANIMS.voisin.pose_affaires!, /** où elle en est quand on la voit paraître, s */ ENTREE = 2.3;
type Chars = { chars: { hero: Record<string, { frames: Frame[]; fps: number }> } | null };

/** Un geste jusqu'au bout ; `f` à chacun de ses contacts. */
function* geste(p: Puppet, anim: string, evt: string, f: (i: number) => void): Script {
  const a = PUPPET_ANIMS[p.kind][anim]!; joue(p, anim); let t = 0;
  for (const [i, q] of (a.evts ?? []).filter(e => e.nom === evt).entries()) { yield Math.max(0, q.t - t); t = q.t; f(i); } yield Math.max(0, a.duree - t);
}
const attendre = (p: Puppet) => joue(p, 'ecoute');

export function veillee(r: Regie): EchoScene {
  return {
    id: 'veillee', at: { x: 262, y: 194 }, r: 92, gravure: { x: 304, y: MUR, z: 64, m: 'pierres' }, sketches: ['veillee'],
    *play(w) {
      let fini = false; const son = (id: SfxId, x: number, y: number = MUR, gain = 1, rate = 1) => { if (!fini) w.audio.sfx(id, { x, y, gain, rate }); }, p = w.player;
      const qui = (id: string, kind: Puppet['kind'], x: number, forme: number, facing: 1 | -1) => w.puppet('veillee_' + id, { kind, x, forme, facing, anim: 'debout', screenId: 'mur_veillee', alpha: 0 });
      // la nôtre, ou sa soeur : la même image
      const image = (w as unknown as Chars).chars?.hero.lantern_lit, lampe = { ...DEPART, z: 0 }, corps: DrawSprite | null = image ? { frame: image.frames[0]!, ...lampe, alpha: 0 } : null; if (corps) w.extraSprites.push(corps);
      const feu: Light = { id: 'veillee', pos: { x: lampe.x, y: lampe.y, z: POSEE }, radius: 230, color: [1, .74, .4], intensity: 0, flicker: .3, castsShadow: true }; w.lights.push(feu);
      const mettre = (x: number, y: number, z: number) => { feu.pos = { x, y, z: z + POSEE }; if (corps) { corps.x = x; corps.y = y - 6; corps.z = z; if (image) corps.frame = image.frames[Math.floor(w.time * image.fps) % image.frames.length]!; } };
      const flamme = (k: number) => { feu.intensity = 1.15 * k; if (corps) corps.alpha = Math.min(1, k * 3); };
      let feux = 1; const baisser = (k: number) => { r.feux(feux = k); }; r.musique('echo', 1.2); w.camera.focus = { x: 262, y: 168 }; if (p.pos.y > 150 && !p.frozen) p.facing = 'n';
      try {
        const sonneur = qui('sonneur', 'voisin', X.sonneur, 16, 1), frappeur = qui('frappeur', 'voisin', X.frappeur, 11, 1), poseuse = qui('poseuse', 'voisin', X.poseuse - POSE.avance!(POSE.duree) + POSE.avance!(ENTREE), 10, 1), leveur = qui('leveur', 'voisin', X.leveur, 13, -1), noir = qui('eteigneur', 'eteigneur', X.eteigneur, 0, -1);
        const lui = w.puppet('veillee_petit', { kind: 'garcon', x: X.petit, facing: -1, anim: 'tient_cloche', screenId: 'mur_veillee', alpha: 0, ...petit(2, 'mains') });
        /** les gestes se chevauchent, comme chez des gens qui ont fait ça toute leur vie : celui-ci part, et l'on n'attend pas sa fin */
        const lance = (q: Puppet, anim: string, evt: string, f: (i: number) => void = () => {}, apres = 'ecoute') => { w.run((function* (): Script { yield* geste(q, anim, evt, f); if (q.anim === anim) joue(q, apres); })()); };
        /** lui refait le geste, `tard` secondes après l'avoir vu, et jamais avant d'avoir fini le précédent : il prend du retard ; `f` à chacun de ses petits contacts */
        let rang = 0, tour = 0; const refait = (tard: number, anim: string, evt: string, f: () => void, apres?: string) => { const n = rang++; w.run((function* (): Script { yield tard; yield () => tour === n; yield* geste(lui, anim, evt, f); if (apres) joue(lui, apres); tour++; })()); };
        const gens = [sonneur, frappeur, poseuse, leveur], tous = [...gens, noir, lui]; gens.forEach((q, i) => { attendre(q); q.animTime = i * 1.7; }); joue(poseuse, 'pose_affaires'); mettre(DEPART.x, DEPART.y, 0);
        w.audio.loop('veillee', 'crowd', { x: 250, y: MUR, gain: .3 }); poseuse.animTime = ENTREE; yield* pendant(1.1, k => { for (const q of tous) q.alpha = k; baisser(1 - .8 * k); flamme(k); });
        // poser : la dernière chose qui manquait au tas. Elle arrive pendant que les feux baissent, le panier au bras, et nous fait face de nouveau quand la cloche part
        yield () => poseuse.animTime >= POSE.evts![0]!.t; w.audio.sfx('item_put', { ...T, of: 'panier', on: 'stone', gain: .8 }); refait(.5, 'pose_cloche', 'pose', () => { son('bronze_push', X.petit, MUR, .1, 2.2); }); w.run((function* (): Script { yield () => poseuse.animTime >= POSE.duree; if (poseuse.anim === 'pose_affaires') attendre(poseuse); })()); yield .8;
        // sonner : tout le monde se tait
        lance(sonneur, 'sonne', 'sonne', () => { son('bell', X.sonneur, MUR, .7, .8); w.audio.loop('veillee', 'crowd', null); r.musique('silence', 1.6); refait(.7, 'reprend_sonne', 'sonne', () => { son('bell', X.petit, MUR, .16, 2.4); }, 'tient_cloche'); }); yield 1.9;
        // elle quitte la pierre. Deux pas à droite, trois devant ; ils la suivent des yeux, et leur regard s'arrête plus bas que la main qui devrait la tenir
        son('lantern_take', DEPART.x, DEPART.y, .7); const suivre = () => { for (const q of tous) q.lookAt = { x: feu.pos.x, z: 26 }; }; suivre(); yield* pendant(.6, k => { mettre(DEPART.x, DEPART.y, MAIN * k * (2 - k)); });
        const chemin = [{ x: (T.x + L.x) / 2 + 4, y: DEPART.y }, { x: L.x, y: DEPART.y }, { x: L.x, y: DEPART.y + 10 }, { x: L.x, y: DEPART.y + 20 }, { x: L.x, y: L.y }]; let de: { x: number; y: number } = DEPART;
        for (const [i, a] of chemin.entries()) { const b = de; yield* pendant(i % 2 ? .4 : .48, k => { mettre(b.x + (a.x - b.x) * k, b.y + (a.y - b.y) * k, MAIN + 1.6 * Math.sin(k * Math.PI)); suivre(); }); son('step_stone', a.x, a.y, .5, i % 2 ? .94 : 1); de = a; }
        yield .2; yield* pendant(.6, k => { mettre(L.x, L.y, MAIN * (1 - k * k)); }); son('lantern_put', L.x, L.y, .8); yield .3;
        // alors le tas est quelqu'un
        for (const q of tous) q.lookAt = { x: X.mort, z: 34 }; yield 1.3;
        lance(frappeur, 'frappe_trois', 'coup', i => { son('knock', X.frappeur, MUR, .8, .86); if (i === 2) refait(.3, 'tape_trois', 'tape', () => { son('spoon', X.petit, MUR, .16, 1.7); }, 'tient_cloche'); }); yield 3;
        lance(leveur, 'leve_lampe', 'leve', i => { son('lantern_raise', X.leveur, MUR, .5 - .1 * i); if (!i) refait(.6, 'leve_deux', 'leve', () => { son('cape', X.petit, MUR, .2, 1.5); }, 'tient_cloche'); }); yield 2;
        // un silence, puis une seule note, pendant que la perche descend. Voiler : rien de cruel, il fait ce que les autres ne peuvent pas faire
        r.silence({ depth: 1, fade: 1, keep: ['choice_low', 'blow_out', 'echo_out', 'watcher_toll'] }); noir.lookAt = undefined; refait(4.6, 'couvre_sol', 'pose', () => { son('bronze_push', X.petit, MUR, .12, 2.2); }, 'sur_elle');
        // la lumière partie, les feux de la forge reprennent leur souffle : les corps restent des corps
        lance(noir, 'voile', 'eteint', () => { son('blow_out', L.x, L.y, .4, .8); w.run((function* (): Script { yield* pendant(.5, k => { flamme(1 - k); baisser(.2 - .08 * k); }); yield* pendant(1.8, k => { if (!fini) baisser(.12 + .34 * k * k * (3 - 2 * k)); }); })()); }, 'debout');
        for (const q of [sonneur, frappeur, poseuse]) { q.lookAt = undefined; joue(q, 'baisse_tete'); yield .16; } yield 1.2; w.audio.sfx('choice_low', { gain: .8 }); yield () => leveur.anim !== 'leve_lampe'; leveur.lookAt = undefined; joue(leveur, 'baisse_tete');
        // les autres ne l'ont pas vu. Son maître, si
        yield () => noir.anim === 'debout'; joue(noir, 'debout', 0, 1); noir.lookAt = { x: X.petit, z: 30 }; yield .7; joue(lui, 'se_releve'); lui.lookAt = { x: X.petit - 40, z: 36 }; yield* va(noir, X.petit - 23); noir.lookAt = { x: X.petit - 3, z: 33 }; joue(noir, 'main_tete'); yield 1.65; son('touch', X.petit, MUR, .3, .8); yield 1.7;
        yield* pendant(1.3, k => { for (const q of tous) q.alpha = 1 - k; });
      } finally {
        fini = true; for (const id of ['sonneur', 'frappeur', 'poseuse', 'leveur', 'eteigneur', 'petit']) w.removePuppet('veillee_' + id);
        w.lights = w.lights.filter(l => l !== feu); w.extraSprites = w.extraSprites.filter(d => d !== corps); w.audio.loop('veillee', 'crowd', null); r.silence(null, 1.5); const de = feux; w.run(pendant(.9, k => { r.feux(de + (1 - de) * k * (2 - k)); })); w.camera.focus = null; r.musique('fonderie', 3);
      }
    },
  };
}

/** La grande porte. `petit` : ses pieds, sur la marche ; `z` : où arrive le haut de sa petite cloche, donc l'encoche ; `planche` : où le couteau mord ; ceux qui ouvrent, de part et d'autre. */
const PORTE = { petit: 730, marche: 6, /** l'ourlet au-dessus de ses pieds */ robe: 4, z: 48, planche: 740, maitre: 688, autre: 826, coupe: 788 }, TAILLE = 1.18;

/**
 * L'ENCOCHE. Il sonne, on vient, on lui met une main sur la tête, et on marque où elle arrive : c'est ainsi que s'ouvre la grande porte.
 * Il se réveille où qu'on sonne devant la porte. La gravure est sur le pilastre à gauche de la porte, dans la lueur du brasero : les battants, eux, s'ouvrent.
 * Sa robe est la vraie : la même image, la même couleur que celle qui attend sur la marche, et la seule chose de ce souvenir qui ne soit pas une ombre. Elle s'efface la dernière.
 * Treize secondes. Le souvenir finit la main posée : aujourd'hui, le vrai géant refera le même geste, au même endroit, dans le vide.
 */
export function encoche(r: Regie): EchoScene {
  return {
    id: 'encoche', at: { x: 780, y: 200 }, r: 226, gravure: { x: G.pilastres[2], y: MUR, z: 44, m: 'cannelure' }, sketches: [],
    *play(w) {
      const son = (id: SfxId, x: number, gain = 1, rate = 1) => { w.audio.sfx(id, { x, y: MUR, gain, rate }); }, qui = (id: string, q: Pick<Puppet, 'kind' | 'x' | 'anim' | 'facing'> & Partial<Puppet>) => w.puppet('encoche_' + id, { screenId: 'porte', alpha: 0, ...q });
      const lui = qui('petit', { kind: 'garcon', x: PORTE.petit, z: PORTE.marche, anim: 'tient_cloche', facing: -1, ...petit(2, 'mains'), scale: TAILLE }), maitre = qui('maitre', { kind: 'geant', x: PORTE.maitre, anim: 'debout', facing: 1, scale: TAILLE, forme: 1 }), autre = qui('autre', { kind: 'geant', x: PORTE.autre, anim: 'debout', facing: -1, scale: TAILLE, forme: 0 });
      const tous = [lui, maitre, autre]; autre.animTime = 2.6; r.musique('echo', 1.2); w.camera.focus = { x: 735, y: 168 }; r.ceder?.();
      const robe: DrawSprite = { frame: voxelFrame(MODELS.habit, 0, 0), x: PORTE.petit, y: MUR + 1, z: PORTE.marche + PORTE.robe, alpha: 0, tint: [1.4, 1.4, 1.4] }; w.extraSprites.push(robe);
      try {
        yield* pendant(.9, k => { for (const q of tous) q.alpha = k; robe.alpha = k; });
        // il sonne, et s'en coiffe : une fois dessous, il est de la maison
        w.run((function* (): Script { yield* geste(lui, 'sonne_coiffe', 'sonne', () => { son('bell', PORTE.petit, .3, 1.6); }); lui.forme = petit(2, 'tete').forme; joue(lui, 'toise'); })());
        yield 1.3; maitre.lookAt = autre.lookAt = { x: PORTE.petit, z: 40 }; yield 1.9; son('helm_on', PORTE.petit, .3, 1.5); autre.lookAt = undefined; w.run((function* (): Script { yield* va(autre, PORTE.coupe); joue(autre, 'debout'); })()); yield 1.3;
        // la main d'abord. Il s'était mis sur la pointe des pieds
        // la musique descend d'un cran sous ce geste-là, et remonte avec le couteau : c'est la main qu'on doit entendre
        maitre.lookAt = { x: PORTE.petit, z: PORTE.z + 1 }; joue(maitre, 'main_tete'); r.silence({ depth: .16, fade: .9, keep: ['touch', 'craie', 'watcher_step', 'corps'] }); yield 1.25; son('touch', PORTE.petit, .9, .8); yield .25;
        // puis le couteau, juste au-dessus des autres encoches
        autre.lookAt = { x: PORTE.planche, z: PORTE.z - 3 }; joue(autre, 'entaille'); yield 1.12; r.silence(null, 2); son('craie', PORTE.planche, .6, .7); yield 3.7;
        yield* pendant(1.4, k => { for (const q of tous) q.alpha = 1 - k; }); yield* pendant(.9, k => { robe.alpha = 1 - k; });
      } finally { w.extraSprites = w.extraSprites.filter(d => d !== robe); for (const id of ['petit', 'maitre', 'autre']) w.removePuppet('encoche_' + id); r.silence(null, 1.5); w.camera.focus = null; r.musique('fonderie', 3); }
    },
  };
}
