import { describe, expect, it } from 'vitest';
import { play } from './world.kit';

describe('déplacement', () => {
  it('atteint sa vitesse vite, s\'arrête net, sans déraper', () => {
    const { world: w, input, robot: r } = play(); const x0 = w.player.pos.x;
    input.injectMove({ x: 1, y: 0 }); r.step(8); expect(w.hero.speed).toBeGreaterThan(65);
    input.injectMove({ x: 0, y: 0 }); r.step(1); const x1 = w.player.pos.x; r.step(12); expect(w.player.vel.x).toBe(0); expect(w.player.pos.x - x1).toBeLessThan(3); expect(x1).toBeGreaterThan(x0 + 5);
  });
  it('voiler ralentit, lever aussi', () => {
    const { input, robot: r, world: w } = play(); input.injectMove({ x: 0, y: 1 });
    r.press('veil', true); r.step(20); const slow = w.hero.speed; expect(w.player.veiled).toBe(true); r.press('veil', false); r.press('raise', true); r.step(20); const up = w.hero.speed; expect(w.player.raised).toBe(true); r.press('raise', false); r.step(20);
    expect(slow).toBeLessThan(up); expect(up).toBeLessThan(w.hero.speed);
  });
  it('ne traverse jamais mur, pilier ni eau, et glisse le long', () => {
    const { input, robot: r, world: w } = play();
    input.injectMove({ x: .7, y: -.7 }); r.step(120); expect(w.player.pos.y).toBeGreaterThanOrEqual(100 + w.player.radius - .01); expect(w.player.pos.x).toBeGreaterThan(150);
    input.injectMove({ x: 1, y: 0 }); r.step(240); expect(w.player.pos.x).toBeLessThanOrEqual(280 - w.player.radius + .01); expect(w.player.visible).toBe(true);
  });
  it('contourne les obstacles jusqu\'au point demandé, au pixel', () => { const { robot: r } = play(); expect(r.walkTo(236, 172)).toBeLessThan(2); });
  it('rejoue exactement la même partie avec les mêmes touches', () => {
    const run = () => { const { robot: r, world: w } = play({ room: { motes: 20, drips: [{ x: 150, y: 200, z: 60 }] }, init: q => { q.addObject('balle', { x: 130, y: 190, z: 0 }); } }); r.walkTo(220, 200); r.pick('balle'); r.place('balle', 130, 250, 3); return JSON.stringify([r.state(), w.particles.length, w.particles[0]]); };
    expect(run()).toBe(run());
  });
  it('les pas sonnent selon le sol et font du bruit', () => {
    const { robot: r, log } = play({ room: { floors: [{ poly: [{ x: 100, y: 230 }, { x: 170, y: 230 }, { x: 170, y: 280 }, { x: 100, y: 280 }], mat: 'water' }] } });
    r.walkTo(110, 200); expect(log).toContain('step_stone'); expect(log).not.toContain('step_water'); r.walkTo(140, 255); expect(log).toContain('step_water');
  });
});

describe('ombre crue', () => {
  const bridge = { x: 276, y: 180, w: 48, h: 26 };
  it('porte le héros au-dessus du vide, sans chute de côté', () => {
    const { robot: r, world: w, input, log } = play({ init: q => { q.player.pos = { x: 250, y: 193 }; } });
    w.setSolidShadow('pont', true, bridge, true); expect(log).toContain('shadow_solid');
    input.injectMove({ x: 1, y: 0 }); r.step(20); input.injectMove({ x: .5, y: .86 }); r.step(60); expect(w.hero.mode).toBe('walk'); expect(w.player.pos.y).toBeLessThanOrEqual(206);
    input.injectMove({ x: 1, y: 0 }); r.step(90); input.injectMove({ x: 0, y: 0 }); expect(w.player.pos.x).toBeGreaterThan(326); expect(log).toContain('step_shadow');
  });
  it('si elle cesse : plongeon, et la salle recommence', () => {
    const { robot: r, world: w, input, log } = play({ init: q => { q.player.pos = { x: 250, y: 193 }; } });
    w.setSolidShadow('pont', true, bridge, true); r.walkTo(300, 193); w.setSolidShadow('pont', false, bridge, true); r.step(20);
    expect(w.hero.mode).toBe('plunge'); expect(log).toContain('splash'); input.injectMove({ x: 0, y: 0 }); r.wait(4.5); expect(w.hero.mode).toBe('walk'); expect(w.player.frozen).toBe(false); expect(w.player.pos).toEqual({ x: 250, y: 193 }); expect(w.player.visible).toBe(true);
  });
  it('échelle d\'ombre raccordée à la vraie : on monte, on arrive sur la galerie, on redescend', () => {
    const { robot: r, world: w, input } = play();
    w.setLadder('reste', true, { x: 90, y: 50, w: 16, h: 40 }); w.setPlatform('galerie', true, { x: 70, y: 94, w: 60, h: 6 }, 90);
    r.walkTo(98, 112); input.injectMove({ x: 0, y: -1 }); r.step(60); expect(w.player.z).toBe(0);          // le bas manque
    w.setSolidShadow('ombre', true, { x: 90, y: 0, w: 16, h: 50 }, false); r.step(200); for (let i = 0; i < 3; i++) { r.step(); expect(w.player.z).toBe(90); expect(w.hero.mode).toBe('walk'); }
    input.injectMove({ x: 1, y: 0 }); r.step(120); expect(w.player.pos.x).toBeLessThanOrEqual(130); r.walkTo(98, w.player.pos.y, { near: 2 });
    input.injectMove({ x: 0, y: 1 }); r.step(260); input.injectMove({ x: 0, y: 0 }); expect(w.player.z).toBe(0); expect(w.hero.mode).toBe('walk');
  });
  it('l\'ombre s\'éteint pendant l\'escalade : chute', () => {
    const { robot: r, world: w, input, log } = play(); const l = { x: 90, y: 0, w: 16, h: 90 }; w.setSolidShadow('e', true, l, false);
    r.walkTo(98, 112); input.injectMove({ x: 0, y: -1 }); r.step(80); expect(w.player.z).toBeGreaterThan(30); w.setSolidShadow('e', false, l, false); r.step(60); expect(w.player.z).toBe(0); expect(log).toContain('belief_break');
  });
});

describe('scripts et mise en scène', () => {
  it('attend secondes et conditions, enchaîne, s\'arrête', () => {
    const { world: w, robot: r } = play(); const out: string[] = []; let go = false;
    const stop = w.run((function* () { out.push('a'); yield .5; out.push('b'); yield () => go; out.push('c'); yield* (function* () { yield .1; out.push('d'); })(); yield 9; out.push('jamais'); })());
    expect(out).toEqual(['a']); r.step(29); expect(out).toEqual(['a']); r.step(2); expect(out).toEqual(['a', 'b']); r.step(60); go = true; r.step(1); expect(out).toContain('c'); r.step(7); expect(out).toContain('d'); stop(); r.step(700); expect(out).not.toContain('jamais');
  });
  it('la cloche réveille l\'écho du lieu ; ses marionnettes sont marquées puis s\'effacent ; on ne le rate pas en marchant', () => {
    const { world: w, robot: r, input } = play({ echoes: [{ id: 'e1', at: { x: 100, y: 180 }, r: 60, once: true, sketches: ['chien'], *play(q) { q.puppet('p', { kind: 'chien', x: 120, screenId: 'mur' }); yield 2; } }] });
    r.ring(); r.until(() => w.inEcho, 2); expect(w.inEcho).toBe(true); r.wait(1.6); expect(w.puppets.get('p')?.echo).toBe(true); expect(w.ambience.echo).toBe(1);
    const x = w.player.pos.x; input.injectMove({ x: 1, y: 0 }); r.step(20); input.injectMove({ x: 0, y: 0 }); expect(w.player.pos.x).toBe(x); r.wait(3); expect(w.inEcho).toBe(false); expect(w.puppets.size).toBe(0); expect(w.ambience.echo).toBe(0); expect(w.journal).toEqual(['chien']);
    r.ring(); r.wait(1); expect(w.inEcho).toBe(false); // once
  });
  it('un instant qui compte change la nature sans dépasser ses bornes', () => { const { world: w, log } = play(); w.weigh(-.7); w.weigh(-.7); expect(w.grace).toBe(-1); expect(log).toContain('choice_low'); expect(w.threshold(.7, 'peur')).toBeCloseTo(.63); expect(w.threshold(.7, 'confiance')).toBeCloseTo(.756); });
  it('changer de lieu : noir, puis demande de chargement', () => { const { world: w, robot: r, gone } = play(); w.goto('lavoir', 'puits'); w.goto('seuil', 'x'); r.wait(1.2); expect(w.post.fade).toBe(1); expect(gone).toEqual(['lavoir:puits']); });
});
describe('petits repères pour les niveaux', () => {
  it('une animation forcée peut être tenue sur sa première image', () => {
    const { world: w, robot: r } = play(); w.player.anim = 'wake'; w.player.animSpeed = 0; r.step(3); const f = w.hero.frame; r.wait(1); expect(w.hero.frame).toBe(f); w.player.animSpeed = 1; r.wait(.5); expect(w.hero.frame).not.toBe(f);
  });
  it('corbeau et objet tenu : on sait où ils sont, et null sinon', () => {
    const { world: w, robot: r } = play({ init: q => { q.player.bag[0] = 'balle'; } }); expect(w.crowAt).toBeNull(); w.crow({ x: 150, y: 200 }, { perched: true }); r.step(2); expect(w.crowAt).toMatchObject({ x: 150, y: 200 });
    r.tap('slot1'); expect(w.held).toBeNull(); r.tap('lantern'); r.step(10); if (!w.hand.item) r.tap('slot1'); expect(w.held?.model).toBe('balle');
  });
});
describe('sons tenus et appuis', () => {
  it('un plateau sur pieds porte, même si son occulteur ne touche pas le sol', () => {
    const { world: w } = play({ room: { occluders: [{ kind: 'box', x0: 100, x1: 130, y0: 220, y1: 240, z0: 18, z1: 22 }, { kind: 'box', x0: 200, x1: 230, y0: 220, y1: 240, z0: 18, z1: 22, noSupport: true }] } }); expect(w.supportAt(115, 230)).toBe(22); expect(w.supportAt(215, 230)).toBe(0);
  });
  it('les boucles lancées par un niveau se taisent quand on change de lieu', () => {
    const { world: w } = play(); const heard: [string, boolean][] = [], real = w['deps'].audio.loop; w['deps'].audio.loop = (k, id, o) => { heard.push([k, o !== null]); real(k, id, o); };
    w.audio.loop('vent', 'fire', { gain: 1 }); w.enter(w.level, 'start'); expect(heard).toContainEqual(['vent', false]);
  });
});
