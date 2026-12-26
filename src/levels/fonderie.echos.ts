/**
 * UNE VEILLÉE, la seule entière du jeu (docs/SPOILERS_HISTOIRE.md, §3, §4 et épisode 3, lieu 2). Cinq gestes, dans l'ordre, une fois chacun.
 * C'est le modèle de la fin : la place de la lampe est celle de FONDERIE_GEO.adieu, et le tas est un vrai tas, éclairé par une vraie lumière.
 */
import type { DrawSprite, Frame, Light, MusicId, Puppet, SfxId, Silence } from '../core/types';
import { CONTACT, PUPPET_ANIMS } from '../puppets/index';
import type { EchoScene, Script } from './api';
import { FONDERIE_GEO as G } from './fonderie.room';
import { joue, pendant } from './seuil.echos';

/** Ce que le souvenir emprunte au lieu. */
export interface Regie {
  /** force des feux d'aujourd'hui, 0..1 */
  feux(k: number): void;
  musique(id: MusicId, fondu: number): void;
  silence(q: Silence | null, retour?: number): void;
}
const T = G.adieu.tas, L = G.adieu.lampe, MUR = G.wallY;
/** Au mur, de gauche à droite. Entre le mort et l'éteigneur il reste une place : celle d'où part la lampe. */
const X = { sonneur: 145, frappeur: 179, poseuse: 214, mort: 247, eteigneur: L.x + CONTACT.flamme, leveur: 366 };
/** La flamme portée, à hauteur de main ; posée ; où elle attend, contre le tas. */
const MAIN = 15, POSEE = 10, DEPART = { x: T.x + 13, y: T.y + 7 };
/** Le geste de celle qui pose : elle fait elle-même son chemin. */
const POSE = PUPPET_ANIMS.voisin.pose_affaires!;
type Chars = { chars: { hero: Record<string, { frames: Frame[]; fps: number }> } | null };

/** Un geste jusqu'au bout ; `f` à chacun de ses contacts. */
function* geste(p: Puppet, anim: string, evt: string, f: (i: number) => void): Script {
  const a = PUPPET_ANIMS[p.kind][anim]!; joue(p, anim); let t = 0;
  for (const [i, q] of (a.evts ?? []).filter(e => e.nom === evt).entries()) { yield Math.max(0, q.t - t); t = q.t; f(i); } yield Math.max(0, a.duree - t);
}
const attendre = (p: Puppet) => joue(p, 'ecoute');

export function veillee(r: Regie): EchoScene {
  return {
    id: 'veillee', at: { x: 262, y: 194 }, r: 92, sketches: ['veillee'],
    *play(w) {
      const son = (id: SfxId, x: number, y: number = MUR, gain = 1, rate = 1) => { w.audio.sfx(id, { x, y, gain, rate }); }, p = w.player;
      const qui = (id: string, kind: Puppet['kind'], x: number, forme: number, facing: 1 | -1) => w.puppet('veillee_' + id, { kind, x, forme, facing, anim: 'debout', screenId: 'mur_veillee', alpha: 0 });
      // la nôtre, ou sa soeur : la même image
      const image = (w as unknown as Chars).chars?.hero.lantern_lit, lampe = { ...DEPART, z: 0 }, corps: DrawSprite | null = image ? { frame: image.frames[0]!, ...lampe, alpha: 0 } : null; if (corps) w.extraSprites.push(corps);
      const feu: Light = { id: 'veillee', pos: { x: lampe.x, y: lampe.y, z: POSEE }, radius: 230, color: [1, .74, .4], intensity: 0, flicker: .3, castsShadow: true }; w.lights.push(feu);
      const mettre = (x: number, y: number, z: number) => { feu.pos = { x, y, z: z + POSEE }; if (corps) { corps.x = x; corps.y = y - 6; corps.z = z; if (image) corps.frame = image.frames[Math.floor(w.time * image.fps) % image.frames.length]!; } };
      const flamme = (k: number) => { feu.intensity = 1.15 * k; if (corps) corps.alpha = Math.min(1, k * 3); };
      let feux = 1; const baisser = (k: number) => { r.feux(feux = k); }; r.musique('echo', 1.2); w.camera.focus = { x: 262, y: 168 }; if (p.pos.y > 150 && !p.frozen) p.facing = 'n';
      try {
        const sonneur = qui('sonneur', 'voisin', X.sonneur, 16, 1), frappeur = qui('frappeur', 'voisin', X.frappeur, 11, 1), poseuse = qui('poseuse', 'voisin', X.poseuse - POSE.avance!(POSE.duree), 10, 1), leveur = qui('leveur', 'voisin', X.leveur, 13, -1), noir = qui('eteigneur', 'eteigneur', X.eteigneur, 0, -1);
        const gens = [sonneur, frappeur, poseuse, leveur], tous = [...gens, noir]; gens.forEach((q, i) => { attendre(q); q.animTime = i * 1.7; }); joue(poseuse, 'pose_affaires'); mettre(DEPART.x, DEPART.y, 0);
        w.audio.loop('veillee', 'crowd', { x: 250, y: MUR, gain: .3 }); yield* pendant(1.5, k => { for (const q of tous) q.alpha = k; baisser(1 - .86 * k); flamme(k); });
        // poser : la dernière chose qui manquait au tas. Elle arrive pendant que les feux baissent, le panier au bras, et nous fait face de nouveau quand la cloche part
        yield () => poseuse.animTime >= POSE.evts![0]!.t; w.audio.sfx('item_put', { ...T, of: 'panier', on: 'stone', gain: .8 }); yield 2.8;
        // sonner : tout le monde se tait
        yield* geste(sonneur, 'sonne', 'sonne', () => { son('bell', X.sonneur, MUR, .7, .8); w.audio.loop('veillee', 'crowd', null); r.musique('silence', 1.6); }); attendre(sonneur); attendre(poseuse); yield 1.1;
        // elle quitte la pierre. Deux pas à droite, trois devant ; ils la suivent des yeux, et leur regard s'arrête plus bas que la main qui devrait la tenir
        son('lantern_take', DEPART.x, DEPART.y, .7); const suivre = () => { for (const q of tous) q.lookAt = { x: feu.pos.x, z: 26 }; }; suivre(); yield* pendant(.7, k => { mettre(DEPART.x, DEPART.y, MAIN * k * (2 - k)); });
        const chemin = [{ x: (T.x + L.x) / 2 + 4, y: DEPART.y }, { x: L.x, y: DEPART.y }, { x: L.x, y: DEPART.y + 10 }, { x: L.x, y: DEPART.y + 20 }, { x: L.x, y: L.y }]; let de: { x: number; y: number } = DEPART;
        for (const [i, a] of chemin.entries()) { const b = de; yield* pendant(i % 2 ? .5 : .66, k => { mettre(b.x + (a.x - b.x) * k, b.y + (a.y - b.y) * k, MAIN + 1.6 * Math.sin(k * Math.PI)); suivre(); }); son('step_stone', a.x, a.y, .5, i % 2 ? .94 : 1); de = a; }
        yield .5; yield* pendant(.8, k => { mettre(L.x, L.y, MAIN * (1 - k * k)); }); son('lantern_put', L.x, L.y, .8); yield .5;
        // alors le tas est quelqu'un
        for (const q of tous) q.lookAt = { x: X.mort, z: 34 }; yield 1.9;
        yield* geste(frappeur, 'frappe_trois', 'coup', () => { son('knock', X.frappeur, MUR, .8, .86); }); attendre(frappeur); yield 1;
        yield* geste(leveur, 'leve_lampe', 'leve', i => { son('lantern_raise', X.leveur, MUR, .5 - .1 * i); }); attendre(leveur); yield .5;
        // un silence, puis une seule note
        r.silence({ depth: 1, fade: 1.4, keep: ['choice_low', 'blow_out', 'echo_out', 'watcher_toll'] }); for (const q of gens) { q.lookAt = undefined; joue(q, 'baisse_tete'); yield .16; } yield 3.2;
        w.audio.sfx('choice_low', { gain: .8 }); yield 1.4;
        // voiler. Rien de cruel : il fait ce que les autres ne peuvent pas faire
        noir.lookAt = undefined;
        yield* geste(noir, 'voile', 'eteint', () => { son('blow_out', L.x, L.y, .4, .8); w.run(pendant(.5, k => { flamme(1 - k); baisser(.14 - .06 * k); })); }); joue(noir, 'incline_tete'); yield 4.4;
        yield* pendant(2, k => { for (const q of tous) q.alpha = 1 - k; });
      } finally {
        for (const id of ['sonneur', 'frappeur', 'poseuse', 'leveur', 'eteigneur']) w.removePuppet('veillee_' + id);
        w.lights = w.lights.filter(l => l !== feu); w.extraSprites = w.extraSprites.filter(d => d !== corps); w.audio.loop('veillee', 'crowd', null); r.silence(null, 1.5); const de = feux; w.run(pendant(.9, k => { r.feux(de + (1 - de) * k * (2 - k)); })); w.camera.focus = null; r.musique('fonderie', 3);
      }
    },
  };
}
