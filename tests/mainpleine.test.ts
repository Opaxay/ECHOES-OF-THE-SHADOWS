/** Main pleine devant un point d'action : ce que l'image montre est ce que la touche fait. Un objet qu'on ne vise nulle part n'est jamais posé à la place. */
import { describe, expect, it } from 'vitest';
import type { Hotspot, Level } from '../src/levels/api';
import type { Vec2 } from '../src/core/types';
import { MODELS } from '../src/art/models/index';
import { createInput } from '../src/input/input';
import { LEVELS, loadLevel, written } from '../src/levels/registry';
import { MIN_R } from '../src/world/hand';
import { inPoly, polyDist } from '../src/world/geom';
import { createWorld, type GameWorld } from '../src/world/index';
import { quietAudio } from '../src/world/quiet';
import { Robot } from '../src/world/robot';
import { play } from './world.kit';

/** Où il tient debout, à portée de ce point : sur son bord, puis tout près. */
function debout(w: GameWorld, h: Hotspot): Vec2[] {
  const r = Math.max(MIN_R, h.r), out: Vec2[] = [], a = w.room.art;
  for (const k of [.85, .4]) for (let i = 0; i < 12; i++) {
    const q = { x: h.x + Math.cos(i * Math.PI / 6) * r * k, y: h.y + Math.sin(i * Math.PI / 6) * r * k }; if (q.x < 12 || q.y < 12 || q.x > a.w - 12 || q.y > a.h - 12) continue;
    if (w.room.solids.some(s => polyDist(s, q.x, q.y) < 8) || w.room.voids.some(s => inPoly(s, q.x, q.y) || polyDist(s, q.x, q.y) < 8)) continue; out.push(q); if (k > .5 && out.length >= 4) break;
  }
  return out;
}

/** Un objet en main, il fait trois pas jusque-là sans rien viser, puis presse la touche. */
function essaie(w: GameWorld, r: Robot, input: ReturnType<typeof createInput>, h: Hotspot, ici: Vec2, souris: Vec2 | null): string | null {
  const faits: string[] = []; w.level = { ...w.level, onUse: (_, id) => { faits.push(id); } } as Level; w.player.bag = ['balle', null, null, null]; w.hand.reset(); w.player.frozen = false; input.injectAim(souris);
  w.hero.teleport(ici); w.camera.snap(); r.step(2); r.tap('slot1'); if (w.hand.item !== 'balle') return 'rien en main';
  const vers = { x: h.x - ici.x, y: h.y - ici.y }, l = Math.hypot(vers.x, vers.y) || 1; let px = 0; for (const [sens, s] of [[1, .4], [-1, .3], [1, .4]] as const) { input.injectMove({ x: sens * vers.x / l, y: sens * vers.y / l }); for (let i = 0; i < s * 60; i++) { r.step(); px += w.hero.speed / 60; } } input.injectMove({ x: 0, y: 0 }); r.wait(.2); if (px < 20) return `il n'a pas pu marcher (${px.toFixed(0)} px)`;
  if (Math.hypot(w.player.pos.x - h.x, w.player.pos.y - h.y) > Math.max(MIN_R, h.r)) { w.hero.teleport(ici); r.step(2); }
  const vu = w.hand.target, n = w.objects.length; if (vu?.kind !== 'hotspot' || vu.id !== h.id) return `rien ne le montre (${JSON.stringify(vu)}, fantôme ${JSON.stringify(w.hand.ghost)})`; if (w.hand.ghost) return 'un fantôme en même temps';
  r.tap('use'); r.wait(.6); if (faits.join() !== h.id) return `la touche a fait « ${faits.join()} »`; if (w.objects.length !== n) return 'l\'objet a été posé'; if (!w.player.bag.includes('balle')) return 'l\'objet est perdu'; return null;
}

describe('main pleine', { timeout: 120_000 }, () => {
  for (const id of LEVELS.filter(written)) it(`${id} : chaque point d'action répond`, async () => {
    const faux: string[] = [], vus = new Set<string>(), modele = await loadLevel(id);
    for (const point of Object.keys(modele.room.spawn)) {
      const input = createInput(), w = createWorld({ audio: quietAudio(), input, models: MODELS }), r = new Robot({ world: w, input, step: () => { input.update(); w.step(); } }); w.enter(await loadLevel(id), point); r.step(2);
      // le lieu a posé ses points ; ensuite il se tait : on n'éprouve ici que la main
      const points = w.hotspots.filter(h => !vus.has(h.id)); if (!points.length) continue; w.cancelEcho(); w.system.clear(); w.scripts.clear(); w.level = { ...w.level, update: () => {}, onPlace: undefined, onPick: undefined, onRelease: undefined, onBell: undefined, echoes: [] } as Level;
      w.watchers = []; w.objects = []; w.braziers = []; w.endless = null; w.sunHurts = 0; w.post.fade = 0; w.player.anim = null; w.player.visible = true;
      for (const h of points) {
        vus.add(h.id); let ou = debout(w, h); if (!ou.length) { const s = w.spawnOf(point)!; h.x = s.x; h.y = s.y; ou = debout(w, h); if (!ou.length) ou = [s]; } // un point que le lieu ne place qu'en jouant : on l'amène au héros
        w.hotspots = [Object.assign(h, { enabled: true })];
        for (const [i, q] of ou.slice(0, 3).entries()) for (const souris of [null, { x: 240 + (i - 1) * 60, y: 135 + (i - 1) * 40 }]) { const e = essaie(w, r, input, h, q, souris); if (e) faux.push(`${point}/${h.id} depuis ${Math.round(q.x)},${Math.round(q.y)}${souris ? ', souris immobile' : ''} : ${e}`); }
      }
    }
    expect(faux).toEqual([]);
  });

  const porte = (bag = true) => { const faits: string[] = [], p = play({ init: g => { if (bag) g.player.bag[0] = 'balle'; g.hotspots.push({ id: 'porte', x: 100, y: 112, r: 34, enabled: true, hint: true }); }, level: { onUse: (_, id) => { faits.push(id); } } }); p.world.hero.teleport({ x: 100, y: 170 }); p.robot.step(2); return { ...p, faits }; };
  const marche = (p: ReturnType<typeof porte>) => { p.input.injectMove({ x: 0, y: -1 }); p.robot.wait(1.1); p.input.injectMove({ x: 0, y: 0 }); p.robot.wait(.3); };
  it('dès qu\'on vise, poser redevient prioritaire, aussi longtemps qu\'on regarde ; repartir l\'oublie', () => {
    const p = porte(), { world: w, robot: r, faits } = p; r.tap('slot1'); marche(p); expect(w.hand.target).toEqual({ kind: 'hotspot', id: 'porte' }); expect(w.hand.ghost).toBeNull();
    r.aim(140, 140); r.wait(8); expect(w.hand.target).toBeNull(); expect(w.hand.ghost?.ok).toBe(true); r.tap('use'); r.wait(.5); expect(faits).toEqual([]); expect(w.objects).toHaveLength(1); expect(Math.abs(w.objects[0]!.pos.x - 140)).toBeLessThan(3);
  });
  it('à la manette aussi', () => {
    const p = porte(), { world: w, robot: r } = p; r.tap('slot1'); marche(p); expect(w.hand.target?.kind).toBe('hotspot'); const vrai = w.input; Object.defineProperty(w, 'input', { value: Object.create(vrai, { aimStick: { value: { x: .7, y: .7 } }, device: { value: 'pad' } }), configurable: true }); r.step(14);
    Object.defineProperty(w, 'input', { value: Object.create(vrai, { device: { value: 'pad' } }), configurable: true }); r.wait(6); expect(w.hand.ghost?.ok).toBe(true); expect(w.hand.target).toBeNull();
  });
  it('un objet qu\'on vient de sortir du sac se pose là où on le voit ; sans place libre, le point d\'action gagne', () => {
    const q = porte(); marche(q); q.robot.tap('slot1'); q.robot.wait(.3); expect(q.world.hand.target?.kind).toBe('hotspot'); q.robot.tap('use'); q.robot.wait(.4); expect(q.faits).toEqual(['porte']); expect(q.world.hand.item).toBe('balle');
    const p = porte(); marche(p); p.input.injectMove({ x: 0, y: 1 }); p.robot.wait(.25); p.input.injectMove({ x: 0, y: 0 }); p.robot.wait(.3); expect(p.world.hand.target?.kind).toBe('hotspot'); p.robot.tap('slot1'); p.robot.wait(.3); expect(p.world.hand.ghost?.ok).toBe(true); p.robot.tap('use'); p.robot.wait(.4); expect(p.faits).toEqual([]); expect(p.world.objects).toHaveLength(1);
  });
  it('une souris qui tremble sur la table ne vise rien', () => { const p = porte(); p.robot.tap('slot1'); p.input.injectAim({ x: 260, y: 150 }); marche(p); for (let i = 0; i < 60; i++) { p.input.injectAim({ x: 260 + (i % 2), y: 150 }); p.robot.step(); } expect(p.world.hand.target?.kind).toBe('hotspot'); p.robot.tap('use'); p.robot.wait(.4); expect(p.faits).toEqual(['porte']); expect(p.world.hand.item).toBe('balle'); });
  it('ni une souris promenée loin du héros, ni l\'écart du clic lui-même ne font poser', () => {
    const p = porte(), c = p.world.cameraPos; p.robot.tap('slot1'); p.input.injectAim({ x: 440, y: 250 }); marche(p); for (let i = 0; i < 30; i++) { p.input.injectAim({ x: 440 - i * 3, y: 250 }); p.robot.step(); } expect(p.world.hand.target?.kind).toBe('hotspot');
    p.input.injectAim({ x: 140 - c.x, y: 140 - c.y }); p.robot.tap('use'); p.robot.wait(.4); expect(p.faits).toEqual(['porte']); expect(p.world.objects).toHaveLength(0); expect(p.world.hand.item).toBe('balle');
  });
  it('allumer un feu passe aussi avant poser', () => { const p = play({ init: g => { g.player.bag[0] = 'balle'; g.braziers.push({ id: 'b', pos: { x: 100, y: 130 }, lit: false, radius: 80 }); } }); p.world.hero.teleport({ x: 100, y: 200 }); p.robot.tap('slot1'); p.input.injectMove({ x: 0, y: -1 }); p.robot.wait(.8); p.input.injectMove({ x: 0, y: 0 }); p.robot.wait(.3); p.robot.tap('use'); p.robot.wait(.8); expect(p.world.braziers[0]!.lit).toBe(true); expect(p.world.objects.some(o => o.model === 'balle')).toBe(false); expect(p.world.player.bag).toContain('balle'); });
});
