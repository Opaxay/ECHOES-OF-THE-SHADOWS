import { describe, expect, it } from 'vitest';
import { play } from './world.kit';

const wall = { x: 60, y: 0, w: 130, h: 90 };
describe('ombres vues par le monde', () => {
  it('reconnaît le manteau devant la lanterne, à l\'endroit du mur où elle se voit, puis l\'oublie', () => {
    const { world: w, robot: r } = play({ init: q => { q.player.bag[0] = 'manteau'; } }); expect(r.putLantern(120, 200)).toBeLessThan(3); expect(r.place('manteau', 120, 112)).not.toBeNull();
    const f = w.findShape('enfant_sans_tete', 'mur', wall)!; expect(f).not.toBeNull(); expect(f.x).toBeGreaterThan(110); expect(f.x).toBeLessThan(130); expect(f.light.id).toBe('lanterne');
    // dans ses mains, devant la flamme, il compte encore ; c'est rangé qu'il disparaît du mur
    r.pick('manteau'); r.step(20); expect(w.findShape('enfant_sans_tete', 'mur', wall)).not.toBeNull(); r.stow(); r.step(20); expect(w.findShape('enfant_sans_tete', 'mur', wall)).toBeNull();
  });
  it('question répétée : la réponse suit le mouvement en moins d\'un quart de seconde, sans jamais tout recalculer d\'un coup', () => {
    let x = 0; const { world: w, robot: r } = play({ init: q => { q.player.bag[0] = 'manteau'; q.addObject('chaise', { x: 340, y: 240, z: 0 }); }, level: { update: q => { x = q.findShape('enfant_sans_tete', 'mur', wall)?.x ?? 0; q.findShape('enfant', 'mur', wall); q.findShape('cloche', 'mur', wall); } } });
    r.putLantern(120, 200); const b = r.place('manteau', 120, 112)!; r.wait(.4); expect(x).toBeGreaterThan(100); const x0 = x; b.pos.x = 110; r.step(18); expect(x).toBeLessThan(x0 - 8);
  });
  it('un objet en main n\'a qu\'une ombre, celle de l\'endroit visé, et ce qu\'on voit au mur compte', () => {
    const { world: w, robot: r } = play({ init: q => { q.player.bag[0] = 'manteau'; } }); r.putLantern(120, 200); r.walkTo(150, 140); r.tap('slot1'); r.aim(120, 112); r.wait(.5); expect(w.hand.ghost?.ok).toBe(true);
    expect(w.scene().objects.filter(o => o.model === 'manteau' && o.castsShadow)).toHaveLength(1); expect(w.aimed?.model).toBe('manteau'); expect(w.held!.pos).toEqual(w.aimed!.pos); for (const aimed of [true, false]) expect(w.findShape('enfant_sans_tete', 'mur', wall, { aimed })?.x).toBeGreaterThan(105);
  });
  it('l\'ombre d\'un objet promené glisse : jamais plus de quelques pixels d\'une image à l\'autre, même quand on se retourne', () => {
    const { world: w, robot: r, input } = play({ init: q => { q.player.bag[0] = 'balle'; } }); r.putLantern(160, 230); r.walkTo(110, 150); r.tap('slot1'); if (!w.hand.item) r.tap('slot1'); r.wait(.5); let saut = 0, vu = 0;
    for (const x of [1, 0, -1, 1, 0]) { input.injectMove({ x, y: 0 }); for (let i = 0; i < 30; i++) { const a = w.hand.shown; r.step(1); const b = w.hand.shown; if (a && b) { vu++; saut = Math.max(saut, Math.hypot(b.x - a.x, b.y - a.y, b.z - a.z)); } } } expect(vu).toBeGreaterThan(100); expect(saut).toBeLessThan(14);
  });
  it('l\'objet tenu devant une lanterne posée fait une ombre qui compte ; lanterne en main, non', () => {
    const { world: w, robot: r } = play({ init: q => { q.player.bag[0] = 'balle'; } }); r.tap('slot1'); expect(w.hand.item).toBe('balle'); expect(w.hand.held()).toBeNull();
    r.putLantern(120, 200); r.walkTo(120, 170); r.tap('slot1'); if (!w.hand.item) r.tap('slot1'); r.aim(120, 130); r.step(20);
    const f = w.findShape('disque', 'mur', wall)!; expect(f).not.toBeNull(); r.tap('cancel'); r.step(3); expect(w.findShape('disque', 'mur', wall)).toBeNull();
  });
});
