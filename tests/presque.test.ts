/** Entre « non » et « oui » : le bord de l'ombre tremble puis se calme, quelqu'un la suit des yeux, et une lampe qui gêne la fait pâlir de son côté. */
import { describe, expect, it } from 'vitest';
import type { ShapeId } from '../src/levels/api';
import { MODELS } from '../src/art/models/index';
import { createInput } from '../src/input/input';
import toits from '../src/levels/toits';
import { CORDES } from '../src/levels/toits.room';
import type { ShapeOptions } from '../src/world/beliefs';
import { createWorld, type GameWorld } from '../src/world/index';
import { justesse } from '../src/world/presque';
import { quietAudio } from '../src/world/quiet';
import { Robot } from '../src/world/robot';
import { play } from './world.kit';

const CADRE = { x: 120, y: 0, w: 120, h: 90 };
/** une balle, un mur, quelqu'un qui regarde, et la question du lieu */
const scene = (o: ShapeOptions, { temoin = true, forme = 'disque' as ShapeId, r = CADRE, regarde = false } = {}) => {
  let oui = false; const p = play({ init: q => { q.addObject('balle', { x: 180, y: 118, z: 0 }); if (temoin) q.puppet('elle', { kind: 'enfant', x: 300, z: 0, screenId: 'mur', ...(regarde ? { lookAt: { x: 20, z: 50 } } : {}) }); }, level: { update: q => { oui = !!q.findShape(forme, 'mur', r, o); } } });
  const a = (y: number, x = 180) => { if (!p.world.lantern.carried) p.robot.takeLantern(); p.robot.putLantern(x, y); p.robot.wait(1.5); return p.world.almost; }; return { ...p, a, oui: () => oui, bord: () => (p.world as GameWorld).scene(1).belief };
};
const pres = (w: GameWorld) => w.almost?.k ?? 0;

describe('presque', () => {
  it('plus c\'est juste, plus le bord se calme ; juste, c\'est au lieu de le montrer', () => {
    const ks = [40, 22, 16, 12].map(minH => { const s = scene({ minH }); s.a(170); if (s.oui()) { expect(s.world.almost).toBeNull(); expect(s.bord()).toEqual([]); return 1; } const b = s.bord(); expect(b.length).toBe(pres(s.world) > 0 ? 1 : 0); if (b[0]) expect(b[0].trouble).toBeCloseTo(1 - pres(s.world), 1); return pres(s.world); });
    expect(ks[0]).toBe(0); for (let i = 1; i < ks.length; i++) expect(ks[i]!).toBeGreaterThan(ks[i - 1]!); expect(ks.at(-1)).toBeLessThan(1);
    const s = scene({ minH: 9 }); s.a(170); expect(s.oui()).toBe(true); expect(s.world.almost).toBeNull();
  });
  it('bonne forme, mauvaise place : elle répond aussi, moins fort de loin', () => {
    const q = { shape: 'disque' as const, o: {} }, m = (x: number) => ({ score: 1, x, z: 0, heightPx: 20, widthPx: 20 }) as Parameters<typeof justesse>[0], r = { x: 100, y: 0, w: 60, h: 60 }; let avant = 1.01; for (const x of [130, 170, 185, 200, 215]) { const k = justesse(m(x), { ...q, rect: r }); expect(k).toBeLessThan(avant); avant = k; } expect(justesse(m(230), { ...q, rect: r })).toBe(0);
    const s = scene({}, { r: { x: 206, y: 0, w: 50, h: 90 } }); s.a(170); expect(s.oui()).toBe(false); expect(pres(s.world)).toBeGreaterThan(.2); expect(s.world.almost!.x).toBeCloseTo(180, -1);
  });
  it('pour ce qui doit rester secret, ou que le lieu montre lui-même, rien ne bouge ; sans témoin à l\'image, le bord seul', () => {
    const seul = scene({ minH: 14 }, { temoin: false }); seul.a(170); expect(pres(seul.world)).toBeGreaterThan(0); expect(seul.bord()).toHaveLength(1);
    for (const s of [scene({ minH: 14, quiet: true }), scene({ minH: 40, loose: true }), scene({ minH: 14 }, { forme: 'passeur' })]) { s.a(170); expect(s.world.almost).toBeNull(); expect(s.bord()).toEqual([]); }
  });
  it('celui que rien n\'occupe la suit des yeux ; le lieu reste maître des regards', () => {
    const s = scene({ minH: 13 }); s.a(170); const elle = s.world.puppets.get('elle')!, vers = s.world.beliefs.near.gaze(elle)!; expect(vers.x).toBeCloseTo(180, -1); expect(elle.lookAt).toBeUndefined();
    const t = scene({ minH: 13 }, { regarde: true }); t.a(170); expect(t.world.almost).not.toBeNull(); expect(t.world.beliefs.near.gaze(t.world.puppets.get('elle')!)).toBeNull(); expect(t.world.puppets.get('elle')!.lookAt).toEqual({ x: 20, z: 50 });
  });
  it('si le lieu montre déjà cette ombre, le coeur se tait ; dans un souvenir ou une scène aussi', () => {
    const s = scene({ minH: 13 }); s.a(170); expect(s.world.almost).not.toBeNull(); s.world.setBelief('lieu', .5, { x: 170, y: 0, w: 30, h: 30 }); s.robot.wait(1); expect(s.world.almost).toBeNull(); s.world.setBelief('lieu', 0, { x: 170, y: 0, w: 30, h: 30 }); s.robot.wait(1); expect(s.world.almost).not.toBeNull(); s.world.player.frozen = true; s.robot.wait(1); expect(s.world.almost).toBeNull();
  });
  it('aucun son, aucun geste du joueur : il n\'y a que l\'image', () => { const s = scene({ minH: 13 }); s.a(170); s.log.length = 0; s.robot.wait(6); expect(s.world.almost).not.toBeNull(); expect(s.log).toEqual([]); });
  it('la lanterne qui efface l\'ombre du soleil : le bord pâlit de son côté, et se calme quand on la voile', () => {
    const input = createInput(), w = createWorld({ audio: quietAudio(), input, models: MODELS }), c = CORDES[1]!, d = c.drap; let oui = false;
    w.enter(toits(), 'toit', { bag: ['drap'], grace: 0, flags: {}, journal: [], playSeconds: 0 }); const r = new Robot({ world: w, input, step: () => { input.update(); if (w.screen('drap')) oui = !!w.findShape('echelle', 'drap', { x: d.x0, y: d.z0, w: d.x1 - d.x0, h: d.z1 - d.z0 }, { sun: true, strict: w.threshold(1, 'confiance') }); w.step(); } }), pale = () => w.scene(1).belief.find(q => q.pale)?.pale; r.wait(.3); r.use('corde2'); r.wait(1);
    // caché derrière le drap, c'est le lieu qui la montre, et le coeur se tait
    r.walkTo(c.axe + 26, c.y + 14, { near: 3 }); r.wait(1.5); expect(oui).toBe(false); expect(w.almost).toBeNull(); expect(pale()!.k).toBeGreaterThan(.4); expect(pale()!.u).toBeGreaterThan(.6);
    r.press('veil', true); r.wait(1.5); expect(oui).toBe(true); expect(pale()).toBeUndefined(); r.press('veil', false);
    // posée là, et lui parti à découvert : la rue le regarde, le lieu ne montre plus rien, le coeur prend le relais
    r.tap('lantern'); r.wait(.6); expect(w.lantern.carried).toBe(false); r.walkTo(d.x1 + 60, c.y + 14, { near: 3 }); r.wait(1.5); expect(oui).toBe(false); const e = w.almost!.dim!; expect(e.k).toBeGreaterThan(.4); expect(e.x).toBeCloseTo(w.lantern.pos.x, 0); expect(pale()!.u).toBeGreaterThan(.6);
  }, 60000);
});
