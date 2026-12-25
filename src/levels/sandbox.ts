/**
 * BAC À SABLE : petit lieu d'essai complet, qui sert aussi de repli tant qu'un vrai niveau n'existe pas.
 * Rive ouest : un manteau, une chaise, un seau, une balle, une échelle cassée. Un canal noir. Rive est : un veilleur, une roue, une porte tenue.
 * Le décor est peint par tools/rooms/sandbox.ts, qui lit CETTE géométrie.
 */
import type { RoomDef, Vec2 } from '../core/types';
import type { Level, LevelId, World } from './api';

export const SANDBOX_GEO = {
  w: 800, h: 360, wallY: 140, wallH: 116,
  canal: { x0: 380, x1: 436 }, table: { x0: 92, x1: 146, y0: 212, y1: 236, h: 22 },
  pillars: [{ x: 262, y: 268 }, { x: 604, y: 246 }], pillarR: 12, pillarH: 92,
  ladder: { x: 208, half: 18, z0: 46, z1: 84 }, gallery: { x0: 176, x1: 240, z: 84 },
  cloth: { x0: 296, x1: 364, y: 186, z0: 16, z1: 78 }, door: { x: 716, half: 19, h: 70 }, wheel: { x: 476, y: 156 },
  bridge: { y0: 246, y1: 274 },
} as const;
const G = SANDBOX_GEO, box = (x: number, y: number, w: number, h: number): Vec2[] => [{ x, y }, { x: x + w, y }, { x: x + w, y: y + h }, { x, y: y + h }];

const ROOM: RoomDef = {
  id: 'sandbox', art: { id: 'sandbox', w: G.w, h: G.h, albedo: 'art/rooms/sandbox.albedo.png', geo: 'art/rooms/sandbox.geo.png', mat: 'art/rooms/sandbox.mat.png' },
  screens: [{ id: 'mur_ouest', y: G.wallY, x0: 20, x1: 376, z0: 6, z1: 112 }, { id: 'mur_est', y: G.wallY, x0: 440, x1: 780, z0: 6, z1: 112 }, { id: 'drap', y: G.cloth.y, x0: G.cloth.x0, x1: G.cloth.x1, z0: G.cloth.z0, z1: G.cloth.z1, cloth: true }],
  occluders: [{ kind: 'box', x0: G.table.x0, x1: G.table.x1, y0: G.table.y0, y1: G.table.y1, z0: 0, z1: G.table.h }, ...G.pillars.map(p => ({ kind: 'cyl' as const, x: p.x, y: p.y, r: G.pillarR, z0: 0, z1: G.pillarH }))],
  solids: [box(0, 0, G.w, G.wallY), box(0, 0, 18, G.h), box(G.w - 18, 0, 18, G.h), box(0, G.h - 16, G.w, 16), box(G.table.x0, G.table.y0, G.table.x1 - G.table.x0, G.table.y1 - G.table.y0), ...G.pillars.map(p => box(p.x - 13, p.y - 7, 26, 14))],
  voids: [box(G.canal.x0, G.wallY, G.canal.x1 - G.canal.x0, G.h - G.wallY)],
  ambience: { ambient: [.17, .16, .34], ambientGround: [.13, .12, .28], sunDir: { x: .4, y: -.8, z: .4 }, sunColor: [0, 0, 0], fog: [.12, .1, .24], fogAmount: .25, shafts: [], echo: 0 },
  lights: [], spawn: { start: { x: 60, y: 200 }, est: { x: 470, y: 260 } },
  floors: [{ poly: box(300, 300, 66, 34), mat: 'water' }], drips: [{ x: 330, y: 316, z: 120 }, { x: 408, y: 200, z: 130 }, { x: 540, y: 300, z: 130 }], motes: 26,
};
const NEXT: Partial<Record<LevelId, LevelId>> = { puits: 'lavoir', lavoir: 'seuil', seuil: 'dehors', dehors: 'toits', toits: 'cour', cour: 'arche', arche: 'puits' };

export default function sandbox(id: LevelId = 'puits'): Level {
  const bridge = { x: G.canal.x0, y: G.bridge.y0, w: G.canal.x1 - G.canal.x0, h: G.bridge.y1 - G.bridge.y0 };
  const rungs = { x: G.ladder.x - G.ladder.half, y: 0, w: G.ladder.half * 2, h: G.ladder.z0 }, doorArea = { x: G.door.x - 56, y: 0, w: 112, h: 110 };
  let done = false, held = 0, scare = 0;
  const open = (w: World, kind: boolean) => {
    if (done) return; done = true; const m = w.puppets.get('mere')!;
    w.weigh(kind ? .4 : -.4);
    w.run((function* () {
      if (kind) { m.anim = 'caresse'; w.audio.sfx('mother_sob', { x: m.x, y: G.wallY }); yield 3; m.anim = 'ouvre_porte'; yield 2; } else { m.anim = 'hurle'; w.audio.sfx('mother_scream', { x: m.x, y: G.wallY }); w.noise({ x: m.x, y: 150 }, 420); yield 1.4; m.anim = 'fuit'; m.facing = -1; for (let t = 0; t < 1.4; t += 1 / 60) { m.x -= 1.3; m.alpha = 1 - t / 1.4; yield 0; } }
      w.audio.sfx('door_open', { x: G.door.x, y: G.wallY }); w.hotspots.find(h => h.id === 'porte')!.enabled = true; w.checkpoint('est');
    })());
  };
  return {
    id, room: ROOM,
    echoes: [{
      id: 'traversee', at: { x: 300, y: 250 }, r: 190, sketches: ['enfant'],
      *play(w) {
        const e = w.puppet('echo_enfant', { kind: 'enfant', x: 60, screenId: 'mur_ouest', anim: 'court', alpha: 0 }); w.audio.sfx('child_laugh', { x: e.x, y: G.wallY });
        for (let t = 0; t < 3.4; t += 1 / 60) { e.x += 1.25; e.alpha = Math.min(1, t * 2, (3.4 - t) * 2); yield 0; }
      },
    }],
    init(w, checkpoint) {
      const p = w.player, first = checkpoint !== 'est'; w.audio.music('puits', 2);
      w.addObject('chaise', { x: 170, y: 268, z: 0 }, 2); w.addObject('seau', { x: 70, y: 262, z: 0 }); w.addObject('balle', { x: 108, y: 224, z: G.table.h }); w.addObject('manteau', { x: 236, y: 176, z: 0 }, 3); w.addObject('cage', { x: 520, y: 312, z: 0 }, 1);
      for (const b of p.bag) { const twin = b && w.objects.find(o => o.model === b); if (twin) w.removeObject(twin.uid); }
      w.addObject('tas_puits', { x: 34, y: 176, z: 0 }, 0);
      w.braziers.push({ id: 'ouest', pos: { x: 330, y: 226 }, lit: false, radius: 120 }, { id: 'est', pos: { x: 660, y: 318 }, lit: false, radius: 130 }, { id: 'bougie', pos: { x: 136, y: 218 }, z: G.table.h, lit: false, radius: 70, model: 'bougie' });
      w.watchers.push({ id: 'geant', pos: { x: 740, y: 200 }, facing: 1, state: 'ronde', path: [{ x: 560, y: 300 }, { x: 740, y: 296 }, { x: 740, y: 200 }, { x: 640, y: 190 }, { x: 510, y: 214 }], speed: 27, hearing: 100, heat: 150, target: null, anim: 'idle', animTime: 0 });
      w.puppet('dormeur', { kind: 'enfant', x: 330, z: G.cloth.z0, screenId: 'drap', anim: 'dort', scale: 1 });
      w.puppet('mere', { kind: 'mere', x: G.door.x - 16, screenId: 'mur_est', anim: 'tient_porte', facing: 1 });
      w.hotspots.push({ id: 'roue', x: G.wheel.x, y: G.wheel.y + 6, r: 26, enabled: true, hint: true }, { id: 'porte', x: G.door.x, y: G.wallY + 8, r: 24, enabled: false, hint: true }, { id: 'crochet', x: G.ladder.x + 14, y: G.wallY - 2, r: 20, enabled: true });
      w.setLadder('reste', true, { x: rungs.x, y: G.ladder.z0, w: rungs.w, h: G.ladder.z1 - G.ladder.z0 }, 'mur_ouest'); w.setPlatform('galerie', true, { x: G.gallery.x0, y: G.wallY - 4, w: G.gallery.x1 - G.gallery.x0, h: 6 }, G.gallery.z);
      if (w.flags.roue) w.setWalkway('passerelle', true, bridge);
      if (w.flags.crochet) w.setLadder('echelle', true, rungs, 'mur_ouest');
      if (first) { p.facing = 'e'; w.checkpoint('start'); }
    },
    update(w, dt) {
      // le pont : l'enfant du drap doit être éveillé par une lumière et voir l'ombre franchir l'eau
      const child = w.puppets.get('dormeur')!, lit = w.braziers[0]!.lit, spans = w.bridgeCoverage(bridge, 'x'); child.anim = lit ? 'assis' : 'dort'; child.eyes += ((lit ? .9 : 0) - child.eyes) * Math.min(1, dt * 3);
      child.lookAt = lit && spans > .4 ? { x: 390, z: 0 } : undefined;
      if (lit && !w.flags.roue) w.setBelief('pont', spans > .4 && spans < 1 ? spans * .5 : 0, bridge, true);
      w.setSolidShadow('pont', lit && spans >= .98, bridge, true);
      // l'échelle : l'ombre de la chaise doit prolonger ce qui reste au mur
      const l = w.flags.crochet ? null : w.findShape('echelle', 'mur_ouest', { x: rungs.x - 24, y: 0, w: rungs.w + 48, h: 60 }, { fit: { x0: rungs.x, x1: rungs.x + rungs.w, top: G.ladder.z0 } }); w.setSolidShadow('echelle_ombre', l !== null, rungs, false, 'mur_ouest');
      if (done) return;
      const child2 = w.findShape('enfant', 'mur_est', doorArea, { minH: 24, maxH: 46, strict: w.threshold(1, 'confiance') }), bell = w.findShape('cloche', 'mur_est', doorArea, { minH: 62, strict: w.threshold(1, 'peur') }), m = w.puppets.get('mere')!;
      held = child2 ? held + dt : Math.max(0, held - dt * 2); scare = bell ? scare + dt : 0; m.dread = Math.min(1, scare); m.eyes = Math.min(1, held);
      if (child2) w.setBelief('mere', Math.min(1, held / 1.4), { x: child2.x - child2.widthPx / 2 - 2, y: child2.z, w: child2.widthPx + 4, h: child2.heightPx + 3 }); else w.setBelief('mere', 0, doorArea);
      if (held > 1.6) open(w, true); else if (scare > 1) open(w, false);
    },
    onUse(w, h) {
      if (h === 'roue' && !w.flags.roue) { w.flags.roue = 1; w.hotspots.find(q => q.id === 'roue')!.enabled = false; w.audio.sfx('wheel', G.wheel); w.noise(G.wheel, 360); w.camera.shake(2, 1.2); w.run((function* () { yield 1.2; w.setWalkway('passerelle', true, bridge); w.checkpoint('est'); })()); }
      if (h === 'crochet') { w.flags.crochet = 1; w.hotspots.find(q => q.id === 'crochet')!.enabled = false; w.setLadder('echelle', true, rungs, 'mur_ouest'); w.audio.sfx('chain', { x: G.ladder.x, y: G.wallY }); w.crow({ x: 300, y: 200 }, { carrying: 'branche', drop: true }); }
      if (h === 'porte') w.goto(NEXT[id] ?? 'puits', 'start');
    },
    onSnuffed(w) { if (w.player.pos.x > G.canal.x1) w.player.pos = { x: 470, y: 260 }; },
  };
}
