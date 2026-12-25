/** Une lampe qui marche sans nous, les ombres qu'elle fait glisser, et ce qu'elles emportent. */
import { describe, expect, it } from 'vitest';
import { castMask } from '../src/world/shadowmask';
import type { Ronde } from '../src/levels/api';
import type { GameWorld } from '../src/world/index';
import { bodies, play } from './world.kit';

const CHEMIN = [{ x: 100, y: 240 }, { x: 160, y: 240 }, { x: 160, y: 180 }];
const lampe = (w: GameWorld, id = 'p') => w.collectLights(false).find(l => l.id === 'ronde:' + id);

describe('la ronde', () => {
  it('elle marche à son allure, s\'arrête, se penche, repart, puis recommence', () => {
    let q!: Ronde; const vus: number[] = [], fins: number[] = [], { world: w, robot: r } = play({ init: g => { q = g.ronde({ id: 'p', path: CHEMIN, speed: 30, pauses: [{ at: 1, seconds: 2, bend: true }], onReach: i => { vus.push(i); }, onRestart: () => { fins.push(w.time); } }); } });
    r.wait(1.9); expect(q.travelled).toBeGreaterThan(48); expect(q.travelled).toBeLessThan(62); expect(q.power).toBe(1); expect(lampe(w)!.castsShadow).toBe(true);
    r.wait(1.2); expect(vus).toEqual([1]); expect(q.waiting).toBe(true); expect(q.at).toEqual({ x: 160, y: 240 }); expect(q.bent).toBeGreaterThan(.8); expect(q.pos.z).toBeLessThan(12);
    r.wait(1.5); expect(q.waiting).toBe(false); expect(r.until(() => vus.length === 2, 4)).toBe(true); expect(q.at).toEqual({ x: 160, y: 180 }); expect(r.until(() => fins.length === 1, 4)).toBe(true); expect(q.travelled).toBeLessThan(2);
  });
  it('deux pas inégaux, des traces qui s\'effacent, et la moyenne demandée', () => {
    let q!: Ronde; const { world: w, robot: r, log } = play({ init: g => { q = g.ronde({ id: 'p', path: [{ x: 90, y: 250 }, { x: 270, y: 250 }], speed: 30, from: 0 }); } }), pas: number[] = []; let n = w.rondes[0]!.prints.length;
    for (let i = 0; i < 300; i++) { r.step(); const k = w.rondes[0]!.prints.filter(t => t.t < .017).length; if (k && k !== n) pas.push(i); n = k; } expect(q.travelled).toBeGreaterThan(140); expect(q.travelled).toBeLessThan(160);
    const ecarts = pas.slice(1).map((v, i) => v - pas[i]!); expect(Math.min(...ecarts)).toBeLessThan(26); expect(Math.max(...ecarts)).toBeGreaterThan(33); expect(log.filter(s => s.startsWith('step_')).length).toBeGreaterThan(6); q.remove(); r.wait(6); expect(w.rondes).toEqual([]); expect(lampe(w)).toBeUndefined();
  });
  it('sonner la fait repartir du début ; un lieu peut la retenir', () => {
    let q!: Ronde; const { robot: r } = play({ init: g => { q = g.ronde({ id: 'p', path: CHEMIN, from: 0 }); } }); r.wait(2); expect(q.travelled).toBeGreaterThan(50); q.halted = true; const s = q.travelled; r.wait(1); expect(q.travelled).toBe(s); q.halted = false; r.ring(); r.wait(.8); expect(q.travelled).toBeLessThan(20); expect(q.power).toBeGreaterThan(.2);
  });
  it('pas de ronde : rien ne change', () => { const { world: w, robot: r } = play(); r.wait(.5); expect(w.rondes).toEqual([]); expect(w.collectLights(true).map(l => l.id)).toEqual(['lanterne']); });
});

describe('l\'ombre qui glisse', () => {
  it('on sait où elle est à l\'instant même, comme le masque la montre', () => {
    const { world: w } = play({ init: g => { g.addObject('chaise', { x: 150, y: 150, z: 0 }, 3); g.ronde({ id: 'p', path: [{ x: 130, y: 220 }, { x: 240, y: 230 }], from: 0, height: 40 }); } }), o = w.objects[0]!, l = lampe(w)!;
    for (const [screen, target] of [['mur', { kind: 'wall', y: 100, rect: { x: 20, y: 0, w: 360, h: 160 } }], [undefined, { kind: 'floor', rect: { x: 0, y: 0, w: 400, h: 300 } }]] as const) {
      const m = castMask({ light: { ...l, radius: 400 }, objects: [o], occluders: [], target, cell: 1 }), q = w.shadowRect(o, l.id, screen)!; let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
      m.bits.forEach((b, i) => { if (!b) return; const x = target.rect.x + i % m.w, y = target.rect.y + Math.floor(i / m.w); x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); });
      expect(q.x).toBeLessThan(x0 + 3); expect(q.x + q.w).toBeGreaterThan(x1 - 3); expect(q.x).toBeGreaterThan(x0 - 14); expect(q.x + q.w).toBeLessThan(x1 + 14); if (screen) { expect(q.y + q.h).toBeGreaterThan(y1 - 3); expect(q.y + q.h).toBeLessThan(y1 + 14); }
    }
    expect(w.shadowRect(o, 'personne', 'mur')).toBeNull(); expect(w.shadowRect(o, l.id, 'ailleurs')).toBeNull();
  });
  // un vide de 280 à 320, de y = 100 à 284 : l'ombre y descend, le héros dessus
  const pont = (y: number) => ({ x: 270, y, w: 60, h: 30 });
  it('elle emporte le héros qui marche dessus, sans bouger celui qui est sur la berge', () => {
    let y = 130, vite = .5; const { world: w, robot: r, input } = play({ init: g => { g.player.pos = { x: 262, y: 145 }; }, level: { update: g => { if (y < 230) y += vite; g.setSolidShadow('pont', true, pont(y), true); } } });
    vite = 0; r.wait(.2); const p0 = { ...w.player.pos }; vite = .5; r.wait(.3); expect(w.player.pos).toEqual(p0); vite = 0; y = 130; r.step(2); r.walkTo(262, 145); input.injectMove({ x: 1, y: 0 }); r.until(() => w.player.pos.x > 298, 3); input.injectMove({ x: 0, y: 0 }); r.wait(.3); const a = w.player.pos.y - y; vite = .5; r.wait(2);
    expect(y).toBeGreaterThan(185); expect(w.player.pos.y - y).toBeCloseTo(a, 0); expect(w.hero.mode).toBe('walk'); expect(w.overVoidRaw(w.player.pos.x, w.player.pos.y)).toBe(true);
    // il peut toujours marcher dessus, et en descendre
    input.injectMove({ x: 1, y: 0 }); r.until(() => w.player.pos.x > 332, 3); input.injectMove({ x: 0, y: 0 }); expect(w.player.pos.x).toBeGreaterThan(330); expect(w.hero.mode).toBe('walk');
  });
  it('quand on n\'y croit plus, il tombe ; un saut de l\'ombre ne l\'emporte pas', () => {
    let y = 150, on = true; const { world: w, robot: r, input } = play({ init: g => { g.player.pos = { x: 262, y: 165 }; }, level: { update: g => { g.setSolidShadow('pont', on, pont(y), true); } } });
    input.injectMove({ x: 1, y: 0 }); r.until(() => w.player.pos.x > 298, 3); input.injectMove({ x: 0, y: 0 }); r.wait(.2); const p = { ...w.player.pos }; y = 220; r.step(1); expect(w.player.pos.y).toBeCloseTo(p.y, 0); expect(r.until(() => w.hero.mode === 'plunge', 1)).toBe(true); on = false; r.wait(2); expect(w.player.pos.x).toBeLessThan(280);
  });
  it('une échelle d\'ombre qui dérive garde celui qui y grimpe', () => {
    let x = 200; const { world: w, robot: r, input } = play({ level: { update: g => { g.setSolidShadow('e', true, { x: x - 8, y: 0, w: 16, h: 70 }, false, 'mur'); } } }); r.walkTo(200, 112); input.injectMove({ x: 0, y: -1 }); r.until(() => w.player.z > 25, 3); input.injectMove({ x: 0, y: 0 }); for (let i = 0; i < 90; i++) { x += .4; r.step(); } expect(w.hero.mode).toBe('climb'); expect(Math.abs(w.player.pos.x - x)).toBeLessThan(4);
  });
  it('un sol en hauteur emporte aussi', () => {
    let x = 40; const { world: w, robot: r } = play({ level: { update: g => { g.setPlatform('m', true, { x, y: 110, w: 60, h: 20 }, 50, true); } } }); w.hero.teleport({ x: 70, y: 120 }, 50); for (let i = 0; i < 100; i++) { x += .5; r.step(); } expect(w.player.pos.x).toBeCloseTo(120, 0); expect(w.player.z).toBe(50);
  });
  it('un pont mobile reste la même question : le calcul ne s\'empile pas', () => {
    let y = 130; const { world: w, robot: r } = play({ level: { update: g => { y += .3; g.bridgeCoverage(pont(y), 'x', 'pont'); } } }); r.wait(2); expect((w.beliefs as unknown as { jobs: Map<string, unknown> }).jobs.size).toBe(1);
  });
});

describe('un geste qui dure', () => {
  const lieu = (log: string[]) => ({ init: (g: GameWorld) => { g.player.pos = { x: 130, y: 200 }; g.hotspots.push({ id: 'main', x: 130, y: 186, r: 26, enabled: true, hold: 'kneel' }); }, level: { onUse: (_w: unknown, id: string) => { log.push('use ' + id); }, onRelease: (_w: unknown, id: string, s: number) => { log.push(`lâche ${id} ${s.toFixed(1)}`); } } });
  it('il reste tant qu\'on garde la touche, et la direction ne l\'arrache pas', () => {
    const log: string[] = [], { world: w, robot: r, input } = play({ ...lieu(log), chars: bodies() }); w.player.facing = 'n'; r.step(2); r.press('use', true); r.wait(1); expect(w.holding?.id).toBe('main'); expect(w.hero.clip).toMatch(/^kneel/);
    const p = { ...w.player.pos }; input.injectMove({ x: 1, y: 0 }); r.tap('bell'); r.tap('lantern'); r.wait(1); expect(w.player.pos).toEqual(p); expect(w.lantern.carried).toBe(true); expect(w.holding!.seconds).toBeGreaterThan(1.7); input.injectMove({ x: 0, y: 0 }); r.press('use', false); r.wait(.3); expect(w.holding).toBeNull(); expect(log).toEqual(['use main', expect.stringMatching(/^lâche main 2\./)]);
    input.injectMove({ x: 1, y: 0 }); r.wait(.5); expect(w.player.pos.x).toBeGreaterThan(p.x + 10);
  });
  it('un appui bref ne tient rien ; le lieu peut l\'interrompre', () => {
    const log: string[] = [], { world: w, robot: r } = play(lieu(log)); w.player.facing = 'n'; r.tap('use'); r.wait(1); expect(log[0]).toBe('use main'); expect(w.holding).toBeNull(); r.press('use', true); r.wait(1); expect(w.holding).not.toBeNull(); w.hotspots[0]!.enabled = false; r.step(2); expect(w.holding).toBeNull(); r.press('use', false);
  });
});
it('sans interface, le registre finit chaque étape aussitôt', () => { const vu: string[] = [], { world: w, robot: r } = play(); const g = w.registre({ onEtape: (e, fini) => { if (fini) vu.push(e); } }); w.run((function* () { yield* g.joue('ouvre', 'trace'); vu.push('fin'); })()); r.wait(.3); expect(vu).toEqual(['ouvre', 'trace', 'fin']); });
