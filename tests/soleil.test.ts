import { describe, expect, it } from 'vitest';
import type { Light, PlacedObject, RoomDef } from '../src/core/types';
import { hang } from '../src/art/drap';
import { SOLEIL_DEHORS } from '../src/levels/dehors.room';
import { castMask } from '../src/world/shadowmask';
import { ERASE, frontLight, sunLight } from '../src/world/soleil';
import { play, room } from './world.kit';

/** Une ombre du soleil descend de tant par pixel vers le sud, et glisse de tant vers l'ouest. */
const DROP = SOLEIL_DEHORS.z / -SOLEIL_DEHORS.y, SLIP = SOLEIL_DEHORS.x / -SOLEIL_DEHORS.y;
const obj = (model: PlacedObject['model'], x: number, y: number, z = 0): PlacedObject => ({ uid: 1, model, pos: { x, y, z }, yaw: 0, flip: 0, castsShadow: true, visible: true });
const yard: Partial<RoomDef> = { occluders: [], solids: [], voids: [], ambience: { ...room().ambience, sunDir: SOLEIL_DEHORS, sunColor: [1.5, .82, .38] } };
const Y = 200, sheet = (y = Y) => ({ y, x0: 40, x1: 240, z0: 0, z1: 110 });
const start = (init: Parameters<typeof play>[0] = {}) => { const g = play({ ...init, room: { ...yard, ...init.room } }); g.world.lantern.lit = false; g.world.lamp.power = 0; g.robot.step(30); return g; };
const lamp = (x: number, y: number, z: number, o: Partial<Light> = {}): Light => ({ id: 'lampe', pos: { x, y, z }, radius: 160, color: [1, .7, .4], intensity: 1, flicker: .5, castsShadow: true, ...o });

describe('projection du soleil', () => {
  it('rayons parallèles : même taille à toute distance, plus bas à mesure qu\'on s\'éloigne', () => {
    const rect = { x: 0, y: 0, w: 200, h: 140 }, box = (y: number) => {
      const m = castMask({ light: sunLight(SOLEIL_DEHORS, y, rect), objects: [obj('balle', 100, 100, 60)], occluders: [], target: { kind: 'wall', y, rect }, cell: .5 }); let x0 = 1e9, x1 = 0, z0 = 1e9, z1 = 0;
      for (let r = 0; r < m.h; r++) for (let c = 0; c < m.w; c++) if (m.bits[r * m.w + c]) { x0 = Math.min(x0, c / 2); x1 = Math.max(x1, c / 2 + .5); z0 = Math.min(z0, r / 2); z1 = Math.max(z1, r / 2 + .5); } return { x: (x0 + x1) / 2, z: (z0 + z1) / 2, w: x1 - x0 };
    }, a = box(120), b = box(220);
    expect(Math.abs(a.w - b.w)).toBeLessThanOrEqual(.5); expect(a.z - b.z).toBeCloseTo(100 * DROP, 0); expect(a.x - b.x).toBeCloseTo(100 * SLIP, 0);
  });
  it('un bloc du lieu projette aussi, même à dix pixels du drap', () => {
    const rect = { x: 0, y: 0, w: 100, h: 60 }, m = castMask({ light: sunLight(SOLEIL_DEHORS, 100, rect), objects: [], occluders: [{ kind: 'box', x0: 40, x1: 60, y0: 84, y1: 90, z0: 0, z1: 30 }], target: { kind: 'wall', y: 100, rect }, cell: 1 });
    expect(m.bits[10 * m.w + 48]).toBe(1); expect(m.bits[40 * m.w + 48]).toBe(0);
  });
});

describe('drap tendu', () => {
  it('ajouté, déplacé, retiré ; la définition du lieu n\'en garde rien', () => {
    const g = start(), w = g.world, def = g.world.level.room, n = def.screens.length;
    w.setScreen('drap', sheet()); expect(w.screen('drap')).toMatchObject({ y: Y, cloth: true, sunny: true }); w.setScreen('drap', { y: 220 }); expect(w.screen('drap')).toMatchObject({ y: 220, x0: 40 }); w.setScreen('mur', { z1: 10 });
    expect(def.screens).toHaveLength(n); expect(def.screens[0]!.z1).toBe(90); w.setScreen('drap', null); expect(w.screen('drap')).toBeNull(); w.setScreen('drap', sheet()); w.enter(w.level, 'start'); expect(w.screen('drap')).toBeNull(); expect(w.screen('mur')!.z1).toBe(90);
  });
  it('sans soleil, ou sur un mur, l\'ombre du soleil ne se lit pas', () => {
    const { world: w } = start({ init: q => { q.addObject('echelle_toit', { x: 140, y: 170, z: 0 }); q.setScreen('drap', sheet()); } }), r = { x: 60, y: 0, w: 160, h: 90 };
    expect(w.findShape('echelle', 'drap', r, { sun: true })).not.toBeNull(); expect(w.findShape('echelle', 'mur', r, { sun: true })).toBeNull(); w.ambience.sunColor = [0, 0, 0]; expect(w.findShape('echelle', 'drap', r, { sun: true })).toBeNull();
  });
});

describe('une échelle au soleil', () => {
  /** L'échelle est dressée à y = 100, sur un toit de 20 px. Il en reste un bout plus haut : bas à `top`, et l'ombre doit monter du sol jusqu'à lui. */
  const good = 180, top = 82 - (good - 100) * DROP, x = 140 - (good - 100) * SLIP, fit = { x0: x - 11, x1: x + 11, top }, rect = { x: 60, y: 0, w: 160, h: 100 };
  const at = (y: number, o = {}) => { const { world: w } = start({ init: q => { q.addObject('echelle_toit', { x: 140, y: 100, z: 20 }); q.setScreen('drap', sheet(y)); } }); return w.findShape('echelle', 'drap', rect, { sun: true, fit, ...o }); };
  it('une seule profondeur raccorde ; trop près elle flotte, trop loin elle n\'arrive pas', () => { expect(at(good)).not.toBeNull(); expect(at(good - 60)).toBeNull(); expect(at(good + 60)).toBeNull(); });
  it('tolérance serrée : deux cordes à 45 px l\'une de l\'autre se distinguent encore', () => { const tight = { fit: { ...fit, tol: 6 } }; expect(at(good, tight)).not.toBeNull(); expect(at(good - 45, tight)).toBeNull(); expect(at(good + 45, tight)).toBeNull(); });
  it('question répétée : la réponse suit le drap qu\'on change de corde', () => {
    let y = 0; const { world: w, robot: r } = start({ init: q => { q.addObject('echelle_toit', { x: 140, y: 100, z: 20 }); q.setScreen('drap', sheet(good + 60)); }, level: { update: q => { y = q.findShape('echelle', 'drap', rect, { sun: true, fit }) ? 1 : 0; } } });
    r.step(20); expect(y).toBe(0); w.setScreen('drap', { y: good }); r.step(20); expect(y).toBe(1); w.setScreen('drap', null); r.step(2); expect(y).toBe(0);
  });
  it('sans raccord exigé, elle se reconnaît aux trois profondeurs', () => { for (const y of [good - 60, good, good + 60]) expect(at(y, { fit: undefined })?.score, `y=${y}`).toBeGreaterThan(.6); });
});

describe('image du drap', () => {
  it('posée pile sur son écran, tout entière en tissu, et la même à chaque fois', () => {
    const s = { y: 200, x0: 40, x1: 160, z0: 6, z1: 90 }, d = hang(s, 2), a = d.frame.surface; expect(d).toMatchObject({ x: 40, y: 200, z: 6, cloth: true }); expect([a.albedo.w, a.albedo.h, d.frame.ay]).toEqual([120, 84, 84]); expect(hang(s, 2).frame).toBe(d.frame);
    const top = hang(s, 2, .5); expect(top.z! + top.frame.ay).toBe(90); let on = 0; for (let i = 0; i < a.albedo.data.length; i += 4) if (a.albedo.data[i + 3]) { on++; expect(a.mat.data[i + 2]).toBe(255); } expect(on / (120 * 84)).toBeGreaterThan(.93);
  });
});

describe('la lampe efface', () => {
  const rect = { x: 60, y: 0, w: 160, h: 90 };
  const g = (l: Light[], init?: (w: ReturnType<typeof play>['world']) => void) => start({ init: q => { q.addObject('echelle_toit', { x: 140, y: 170, z: 0 }); q.setScreen('drap', sheet()); q.lights.push(...l); init?.(q); } }).world;
  it('rien ne l\'efface : tout se voit ; une lampe de face : plus rien ; la même derrière le drap, ou trop faible : tout', () => {
    expect(g([]).sunSeen('drap', rect)).toBe(1); expect(g([lamp(140, 250, 30)]).sunSeen('drap', rect)).toBe(0);
    for (const l of [lamp(140, 150, 30), lamp(140, 250, 30, { intensity: .1 }), lamp(140, 250, 30, { castsShadow: false }), lamp(140, 250, 30, { radius: 60 })]) expect(g([l]).sunSeen('drap', rect)).toBe(1);
  });
  it('ce qui fait de l\'ombre devant la lampe la fait revenir, là seulement', () => {
    const w = g([lamp(140, 250, 30)]); expect(w.findShape('echelle', 'drap', rect, { sun: true })).toBeNull();
    const m = w.addObject('manteau', { x: 140, y: 236, z: 12 }), k = w.sunSeen('drap', rect); expect(k).toBeGreaterThan(.3); expect(k).toBeLessThan(1); m.pos.x = 60; for (let i = 0; i < 60; i++) { w.sunSeen('drap', rect); w.step(); } expect(w.sunSeen('drap', rect)).toBe(0);
  });
  it('un paravent entier la rend tout à fait, et l\'échelle se reconnaît de nouveau', () => {
    const w = g([lamp(140, 250, 30)]); w.room.occluders = [{ kind: 'box', x0: 90, x1: 190, y0: 238, y1: 240, z0: 0, z1: 80 }]; w.step(); expect(w.sunSeen('drap', rect)).toBe(1); expect(w.findShape('echelle', 'drap', rect, { sun: true })).not.toBeNull();
  });
  it('un autre drap devant la lampe la tamise : elle n\'efface plus que de près', () => {
    const l = lamp(140, 290, 30), w = g([l]), before = w.sunSeen('drap', rect); w.setScreen('rideau', { y: 260, x0: 0, x1: 300, z0: 0, z1: 100 }); w.step(); expect(w.sunSeen('drap', rect)).toBeGreaterThan(before + .4);
  });
  it('le seuil est celui de la formule partagée avec l\'image', () => { const l = lamp(140, 250, 30); expect(frontLight(l, 140, Y, 30)).toBeGreaterThan(ERASE); expect(frontLight(l, 140, 260, 30)).toBe(0); expect(frontLight(l, 280, Y, 30)).toBeLessThan(ERASE); });
});
