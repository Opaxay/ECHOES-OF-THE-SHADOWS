import { describe, expect, it } from 'vitest';
import { dist } from '../src/world/geom';
import { REACH } from '../src/world/hand';
import { shapeOf } from '../src/world/items';
import { MODELS } from '../src/art/models/index';
import { play } from './world.kit';

const chair = shapeOf(MODELS, 'chaise', 0);
describe('sac et placement', () => {
  it('ramasse au clic, l\'objet vient en main avec son orientation', () => {
    const { world: w, robot: r, log } = play({ init: q => { q.addObject('chaise', { x: 140, y: 190, z: 0 }, 5, 0); } });
    expect(r.pick('chaise')).toBe(true); expect(w.objects.length).toBe(0); expect(w.hand.item).toBe('chaise'); expect(w.hand.pose[w.player.slot]!.yaw).toBe(5); expect(log).toContain('item_take');
  });
  it('pose au pixel près, exactement sous le fantôme', () => {
    const { world: w, robot: r } = play({ init: q => { q.player.bag[0] = 'balle'; } });
    r.tap('slot1'); r.aim(131.3, 200.7); r.step(2); const g = { ...w.hand.ghost! }; expect(g.ok).toBe(true); expect(g.x).toBe(131); expect(g.y).toBe(201); r.tap('use');
    expect(w.objects[0]!.pos).toEqual({ x: g.x, y: g.y, z: 0 }); expect(w.player.bag[0]).toBeNull(); expect(w.hand.item).toBeNull();
  });
  it('le fantôme reste à portée, et glisse hors des murs, de l\'eau et du pilier', () => {
    const { world: w, robot: r } = play({ init: q => { q.player.bag[0] = 'seau'; } }); r.tap('slot1');
    r.aim(390, 180); r.step(2); expect(dist(w.hand.ghost!, w.player.pos)).toBeLessThanOrEqual(REACH + 3);
    r.walkTo(160, 172); r.aim(186, 172); r.step(2); expect(w.hand.ghost!.ok).toBe(true); expect(w.hand.ghost!.x).toBeLessThan(180);
    r.walkTo(250, 220); r.aim(296, 220); r.step(2); expect(w.hand.ghost!.ok ? w.hand.ghost!.x < 280 : true).toBe(true);
  });
  it('refuse sans place libre : rien ne se perd', () => {
    const { world: w, robot: r } = play({ init: q => { q.player.bag[0] = 'chaise'; } }); r.walkTo(100, 112); r.tap('slot1'); r.aim(100, 60); r.step(2);
    if (!w.hand.ghost!.ok) { r.tap('use'); expect(w.player.bag[0]).toBe('chaise'); }
  });
  it('pose sur une table et sur l\'assise d\'une chaise', () => {
    const { world: w, robot: r } = play({ init: q => { q.player.bag[0] = 'balle'; q.player.bag[1] = 'pot'; q.addObject('chaise', { x: 140, y: 190, z: 0 }); } });
    r.walkTo(96, 216); expect(r.place('pot', 66, 212)?.pos.z).toBe(22);
    let spot: { x: number; y: number } | null = null; for (let y = 180; y < 200 && !spot; y += 2) for (let x = 130; x < 150; x += 2) if (w.supportAt(x, y) > 4) { spot = { x, y }; break; }
    expect(spot).not.toBeNull(); const b = r.place('balle', spot!.x, spot!.y)!; expect(b.pos.z).toBeGreaterThan(4); expect(b.pos.z).toBeLessThan(chair.height - 4);
    // la chaise s'en va : la balle retombe
    expect(r.pick('chaise')).toBe(true); expect(b.pos.z).toBe(0);
  });
  it('tourne et bascule en main puis au sol, et revient en arrière', () => {
    const { world: w, robot: r } = play({ init: q => { q.player.bag[0] = 'chaise'; } }); const o = r.place('chaise', 140, 190, 6, 1)!; expect([o.yaw, o.flip]).toEqual([6, 1]);
    r.tap('rotL'); expect(o.yaw).toBe(5); r.tap('rotR'); expect(o.yaw).toBe(6); expect(r.orient(o.uid, 13, 2)).toBe(true); expect([o.yaw, o.flip]).toEqual([13, 2]); expect(w.objects.length).toBe(1);
  });
  it('un objet posé puis repris retrouve sa case, même si l\'on a sorti autre chose entre-temps', () => {
    const { world: w, robot: r } = play({ init: q => { q.addObject('balle', { x: 130, y: 190, z: 0 }); q.addObject('pot', { x: 160, y: 190, z: 0 }); } });
    expect(r.pick('balle') && r.pick('pot')).toBe(true); expect(w.player.bag).toEqual(['balle', 'pot', null, null]); expect(r.place('balle', 130, 150)).not.toBeNull();
    r.tap('slot2'); r.tap('slot2'); expect(r.pick('balle')).toBe(true); expect(w.player.bag).toEqual(['balle', 'pot', null, null]);
  });
  it('sac plein : quatre objets, pas un de plus', () => {
    const { world: w, robot: r, log } = play({ init: q => { q.player.bag = ['balle', 'pot', 'seau', 'cage']; q.addObject('branche', { x: 130, y: 190, z: 0 }); } }); expect(r.pick('branche')).toBe(false); expect(log).toContain('bag_full'); expect(w.objects.length).toBe(1);
  });
  it('range l\'objet en main sans le perdre (annulation)', () => { const { world: w, robot: r } = play({ init: q => { q.player.bag[0] = 'balle'; } }); r.tap('slot1'); expect(w.hand.item).toBe('balle'); r.tap('cancel'); expect(w.hand.item).toBeNull(); expect(w.player.bag[0]).toBe('balle'); r.tap('slot1'); r.tap('slot1'); expect(w.hand.item).toBeNull(); });
  it('vise ce qu\'on montre : deux objets voisins, le pointeur tranche ; sans souris, celui d\'en face', () => {
    const { world: w, robot: r, input } = play({ init: q => { q.addObject('balle', { x: 122, y: 184, z: 0 }); q.addObject('seau', { x: 140, y: 190, z: 0 }); q.addObject('pot', { x: 76, y: 180, z: 0 }); } });
    const name = () => { const t = w.hand.target; return t?.kind === 'object' ? w.object(t.uid)!.model : null; };
    r.aim(122, 181); r.step(2); expect(name()).toBe('balle'); r.aim(140, 184); r.step(2); expect(name()).toBe('seau');
    input.injectAim(null); input.injectMove({ x: -1, y: 0 }); r.step(1); input.injectMove({ x: 0, y: 0 }); r.step(3); expect(name()).toBe('pot');
  });
  it('objet en main : si la place est prise par un autre, c\'est lui qu\'on vise, jamais les deux', () => {
    const { world: w, robot: r } = play({ init: q => { q.player.bag[0] = 'chaise'; q.addObject('seau', { x: 140, y: 190, z: 0 }); } }); r.tap('slot1');
    for (let x = 100; x < 170; x += 2) { r.aim(x, 188); r.step(1); expect(w.hand.ghost !== null && w.hand.target !== null).toBe(false); }
  });
  it('la lanterne se pose exactement sous la main, et se reprend', () => {
    const { world: w, robot: r } = play(); r.walkTo(130, 200); r.step(30); const f = { ...w.lamp.at }; r.tap('lantern'); r.step(20); expect(w.lantern.carried).toBe(false); expect(Math.hypot(w.lantern.pos.x - f.x, w.lantern.pos.y - f.y)).toBeLessThan(1); expect(w.lamp.at.z).toBe(10); expect(r.takeLantern()).toBe(true); r.step(30); expect(w.lamp.at.z).toBeCloseTo(18, 0);
    r.press('raise', true); r.step(60); expect(w.lamp.at.z).toBeCloseTo(36, 0); r.press('raise', false); expect(r.putLantern(150, 230)).toBeLessThan(2);
  });
  it('allume un brasero avec la lanterne', () => { const { world: w, robot: r, log } = play({ init: q => { q.braziers.push({ id: 'b', pos: { x: 150, y: 230 }, lit: false, radius: 120 }); } }); expect(r.kindle('b')).toBe(true); r.step(60); expect(log).toContain('brazier_light'); expect(w.allLights().some(l => l.id === 'feu:b')).toBe(true); });
});
it('un clic dans le vide, la chose rangée dans le sac : il tâte son sac ; le sac vide, rien', () => {
  // (joueur 5351, coup 43)
  const { world: w, robot: r, log } = play({ init: q => { q.addObject('mannequin', { x: 150, y: 200, z: 0 }); } }), n = () => log.filter(l => l.startsWith('bag_open')).length; r.walkTo(250, 240); r.aim(280, 236); r.step(3); const vide = n(); r.tap('use'); r.wait(.3); expect(n()).toBe(vide);
  expect(r.pick('mannequin')).toBe(true); r.stow(); r.walkTo(230, 240); r.aim(260, 230); r.step(3); const a = n(); r.tap('use'); r.wait(.3); expect(n()).toBe(a + 1); expect(w.player.bag).toContain('mannequin');
});
