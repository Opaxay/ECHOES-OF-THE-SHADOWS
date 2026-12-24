import { describe, expect, it } from 'vitest';
import { play } from './world.kit';

const wall = { x: 60, y: 0, w: 130, h: 90 };
describe('ombres vues par le monde', () => {
  it('reconnaît le manteau devant la lanterne, à l\'endroit du mur où elle se voit, puis l\'oublie', () => {
    const { world: w, robot: r } = play({ init: q => { q.player.bag[0] = 'manteau'; } }); expect(r.putLantern(120, 200)).toBeLessThan(3); expect(r.place('manteau', 120, 112)).not.toBeNull();
    const f = w.findShape('enfant_sans_tete', 'mur', wall)!; expect(f).not.toBeNull(); expect(f.x).toBeGreaterThan(110); expect(f.x).toBeLessThan(130); expect(f.light.id).toBe('lanterne');
    r.pick('manteau'); expect(w.findShape('enfant_sans_tete', 'mur', wall)).toBeNull();
  });
  it('question répétée : la réponse suit le mouvement en moins d\'un quart de seconde, sans jamais tout recalculer d\'un coup', () => {
    let x = 0; const { world: w, robot: r } = play({ init: q => { q.player.bag[0] = 'manteau'; q.addObject('chaise', { x: 340, y: 240, z: 0 }); }, level: { update: q => { x = q.findShape('enfant_sans_tete', 'mur', wall)?.x ?? 0; q.findShape('enfant', 'mur', wall); q.findShape('cloche', 'mur', wall); } } });
    r.putLantern(120, 200); const b = r.place('manteau', 120, 112)!; r.wait(.4); expect(x).toBeGreaterThan(100); const x0 = x; b.pos.x = 110; r.step(18); expect(x).toBeLessThan(x0 - 8);
  });
  it('le fantôme en main ne compte pas, sauf si le niveau le demande', () => { const { world: w, robot: r } = play({ init: q => { q.player.bag[0] = 'manteau'; } }); r.putLantern(120, 200); r.walkTo(150, 140); r.tap('slot1'); r.aim(120, 112); r.step(4); expect(w.hand.ghost?.ok).toBe(true); expect(w.findShape('enfant_sans_tete', 'mur', wall)).toBeNull(); expect(w.scene().objects.some(o => o.uid === -1 && o.castsShadow && !o.visible)).toBe(true); expect(w.aimed?.model).toBe('manteau'); expect(w.findShape('enfant_sans_tete', 'mur', wall, { aimed: true })?.x).toBeGreaterThan(105); });
  it('l\'objet tenu devant une lanterne posée fait une ombre qui flotte, et elle compte ; lanterne en main, non', () => {
    const { world: w, robot: r } = play({ init: q => { q.player.bag[0] = 'balle'; } }); r.tap('slot1'); expect(w.hand.item).toBe('balle'); expect(w.hand.held()).toBeNull();
    r.putLantern(120, 200); r.walkTo(120, 170); r.tap('slot1'); if (!w.hand.item) r.tap('slot1'); r.aim(220, 250); r.step(20);
    const f = w.findShape('disque', 'mur', wall)!; expect(f).not.toBeNull(); expect(f.z).toBeGreaterThan(10); r.tap('cancel'); r.step(3); expect(w.findShape('disque', 'mur', wall)).toBeNull();
  });
});
