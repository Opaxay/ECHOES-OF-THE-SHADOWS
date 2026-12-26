/**
 * LE FOYER : la porte vue de dehors, puis la maison. Ce qui s'y joue : docs/SPOILERS_HISTOIRE.md §6, épisode 7, lieu 2.
 * Points : `start` ; `ouverte` (elle a ouvert, il reste à entrer) ; `dedans` ; `volets` (rouverts) ; `trappe` (ouverte).
 * Une seule lumière, la nôtre (réglée comme dans `murs`). Aucune musique : le coeur, les pas, et ce que la porte laisse passer.
 */
import type { SfxId, SfxOpts, Vec2 } from '../core/types';
import type { Level, Script, World } from './api';
import { Dedans, type Touche } from './foyer.dedans';
import { chargerPieces, type Etat, type Mobile, type Piece } from './foyer.dessins';
import { Porte } from './foyer.porte';
import { FOYER, PLAN as P, VUES } from './foyer.room';
import { chargerVille } from './murs.image';
import { pendant } from './seuil.echos';

/** Ce que la porte et la salle partagent. */
export interface Lieu {
  w: World; t: number; /** une scène tient le héros */ occupe: boolean; /** 0 muet, 1 tout près */ coeur: number;
  son(id: SfxId, at: Vec2, gain?: number, rate?: number, o?: SfxOpts): void;
  aller(x: number, y: number, vite?: number): Script; /** il pose la lampe là */ poser(at: Vec2): Script; /** il l'a de nouveau en main */ prendre(muet?: boolean): void;
  /** une pièce du décor et où elle en est : 0 fermée, 1 ouverte */ piece(n: Piece, k: number, e?: Etat): void;
}

export default (): Level => {
  const room = { ...FOYER, solids: [...FOYER.solids], lights: FOYER.lights }, montre: Record<Piece, number> = { volets: 0, trappe: 0, ouverte: 0, restes: 1 }; let images: Record<Piece, Mobile> | null = null, porte!: Porte, dedans: Dedans | null = null, coeur = .4;
  const l: Lieu = {
    w: null!, t: 0, occupe: false, coeur: 1,
    son(id, at, gain = 1, rate = 1, o = {}) { l.w.audio.sfx(id, { x: at.x, y: at.y, gain, rate, ...o }); },
    *aller(x, y, vite = 48) {
      const p = l.w.player, a = { ...p.pos }, d = Math.hypot(x - a.x, y - a.y); p.vel = { x: 0, y: 0 }; if (d < 1) return; p.facing = Math.abs(x - a.x) > Math.abs(y - a.y) * 1.2 ? (x > a.x ? 'e' : 'w') : y > a.y ? 's' : 'n'; p.anim = 'walk'; yield* pendant(d / vite, k => { p.pos.x = a.x + (x - a.x) * k; p.pos.y = a.y + (y - a.y) * k; }); p.anim = null;
    },
    *poser(at) { const w = l.w, p = w.player; p.anim = 'put'; yield .26; Object.assign(w.lantern, { carried: false, pos: { x: at.x, y: at.y, z: 0 } }); p.hasLantern = false; l.son('lantern_put', at); yield .24; p.anim = null; },
    prendre(muet = false) { const w = l.w; if (!w.lantern.carried && !muet) l.son('lantern_take', w.player.pos); Object.assign(w.lantern, { carried: true, lit: true }); w.player.hasLantern = true; },
    piece(n, k, e) { montre[n] = k; images?.[n].pose(k, e); },
  };
  /** On entre. La lampe d'abord : s'il l'a laissée sur la terrasse, il retourne la chercher. */
  function* entrer(): Script {
    const w = l.w, p = w.player, q = w.lantern; l.occupe = p.frozen = true; if (!q.carried) { yield* l.aller(q.pos.x - 8, q.pos.y); p.anim = 'take'; yield .3; l.prendre(); yield .25; p.anim = null; }
    yield* l.aller(P.porte, P.nord + 14); p.facing = 'n'; w.run(w.fade(1, 1)); yield* l.aller(P.porte, P.nord + 5, 14); l.son('step_wood', p.pos, .6); yield .5; w.puppets.clear(); w.hotspots.length = 0; l.piece('ouverte', 0); dedans = new Dedans(l); dedans.entrer('dedans'); w.camera.focus = null; w.camera.snap(); l.son('beam', p.pos, .5, .9); w.checkpoint('dedans'); yield .5; yield* w.fade(0, 1.3); l.occupe = p.frozen = false;
  }
  return {
    id: 'foyer', room, echoes: [],
    init(w, point) {
      const p = w.player, f = w.flags; l.w = w; l.t = 0; l.occupe = false; void chargerVille(); p.hasBell = true; p.hasHelmet = false; w.unload(true); w.ownShadow = 1; w.carriedSun = { radius: 900, color: [1, .8, .5], intensity: 1.2, heights: [10, 18, 46] }; w.audio.music('silence', 3); porte = new Porte(l);
      void chargerPieces()?.then(q => { images = q; for (const n of Object.keys(q) as Piece[]) { q[n].pose(montre[n]); w.extraSprites.push(q[n].sprite); } });
      if (point === 'dedans' || point === 'volets' || point === 'trappe') { dedans = new Dedans(l); dedans.entrer(point); }
      else {
        l.prendre(true); w.camera.bounds = { ...VUES.dehors }; w.hotspots.push({ id: 'porte', x: P.porte, y: P.nord + 14, r: 34, enabled: point === 'start', hint: true }); w.crow({ x: P.fenetre.x0 + 30, y: P.nord + 3 }, { z: P.fenetre.z0, perched: true, seconds: 1e4 });
        if (point === 'ouverte') { porte.ouvrir(true); p.pos = { x: P.porte, y: P.nord + 26 }; p.facing = 'n'; } else { p.facing = 'e'; if ((f.seuil ?? 0) > 0) w.run(porte.devancer()); }
      }
      w.camera.snap();
    },
    update(w, dt) {
      l.t += dt; const p = w.player; coeur += (l.coeur - coeur) * Math.min(1, dt * .9); w.audio.loop('coeur', 'heart', { gain: .31 * coeur, rate: .98 });
      if (dedans) { dedans.update(dt); return; } porte.update(dt); w.hotspots.find(h => h.id === 'porte')!.enabled = porte.etat === 'close' && !w.puppets.has('devant');
      if (porte.etat === 'ouverte' && !l.occupe && Math.abs(p.pos.x - P.porte) < 22 && p.pos.y < P.nord + 17 && w.input.move.y < -.3) w.run(entrer());
    },
    onUse(w, id) {
      if (l.occupe) return; if (id === 'porte') w.run(porte.frapper()); else if (id === 'volets') w.run(dedans!.ouvrir()); else if (id === 'trappe') { if (dedans!.trappe) dedans!.descendre(); else w.run(dedans!.lever()); } else dedans?.toucher(id as Touche);
    },
    onSignal(_, at) { dedans?.signe(at.x, at.y); },
    onPuppetEvent(_, id, ev) { porte.evenement(id, ev); },
  };
};
