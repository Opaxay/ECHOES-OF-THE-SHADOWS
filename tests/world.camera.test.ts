/** Ce qui se voit à l'écran quand on marche : le héros ne tressaute pas, le décor avance avec lui, et rien ne traîne à l'arrêt. */
import { describe, expect, it } from 'vitest';
import { VIEW_H, VIEW_W } from '../src/core/types';
import { Camera } from '../src/world/camera';

const D = Math.SQRT1_2, HZ = 60;
/** Marche à vitesse constante dans un grand lieu ; compte les allers-retours du héros à l'écran, et les images où le décor n'avance que d'un côté. */
function marche(vx: number, vy: number, s = 6, fps = HZ) {
  const c = new Camera(); c.bounds = { x: 0, y: 0, w: 4000, h: 4000 }; const p = { x: 2000.3, y: 2000.8 }; c.update(1 / HZ, p, 0, { x: 0, y: 0 }, { x: 0, y: 0 }); c.grid(c.pos, p, 0);
  let retours = 0, seul = 0, ecart = 0, sx = NaN, sy = NaN, dernier = { x: 0, y: 0 }, cx = 0, cy = 0; const v = { x: vx, y: vy };
  for (let i = 0; i < s * fps; i++) {
    p.x += vx / fps; p.y += vy / fps; c.update(1 / fps, p, 0, v, { x: 0, y: 0 }); const g = c.grid(c.pos, p, 0), X = g.hero.x - g.cam.x, Y = g.hero.y - g.cam.y;
    if (i > 2 * fps) { const a = X - sx, b = Y - sy; if (a && a === -dernier.x) retours++; if (b && b === -dernier.y) retours++; if (a) dernier.x = a; if (b) dernier.y = b; if ((g.cam.x !== cx) !== (g.cam.y !== cy)) seul++; }
    ecart = Math.max(ecart, Math.abs(g.hero.x - p.x), Math.abs(g.hero.y - p.y), Math.abs(g.cam.x - c.pos.x), Math.abs(g.cam.y - c.pos.y)); sx = X; sy = Y; cx = g.cam.x; cy = g.cam.y;
  }
  return { c, p, retours, seul, ecart };
}

describe('l\'image pendant la marche', () => {
  it('en diagonale, tout avance d\'un même pas, à 60 comme à 144 images par seconde', () => {
    for (const fps of [60, 144]) for (const [x, y] of [[1, 1], [-1, 1], [1, -1], [-1, -1]] as const) { const r = marche(66 * D * x, 66 * D * y, 6, fps); expect(r.retours, `${fps} ${x} ${y}`).toBeLessThanOrEqual(2); expect(r.seul, `${fps} ${x} ${y}`).toBeLessThanOrEqual(6); expect(r.ecart).toBeLessThan(1.5); }
  });
  it('sous n\'importe quel angle et à toute allure, le héros ne tressaute pas', () => {
    for (let a = 0; a < 360; a += 15) for (const v of [22, 46, 70, 96]) { const r = marche(v * Math.cos(a * Math.PI / 180), v * Math.sin(a * Math.PI / 180), 5); expect(r.retours, `${a} degrés, ${v} px/s`).toBeLessThanOrEqual(3); expect(r.ecart).toBeLessThan(2); }
  });
  it('une caméra arrêtée au bord du lieu ne bouge plus d\'un pixel, et l\'image ne sort jamais du lieu', () => {
    const c = new Camera(); c.bounds = { x: 0, y: 0, w: 700, h: VIEW_H }; const p = { x: 400, y: 180 }; c.update(1 / HZ, p, 0, { x: 0, y: 0 }, { x: 0, y: 0 }); c.grid(c.pos, p, 0); const vues = new Set<number>();
    for (let i = 0; i < 400; i++) { p.x = Math.min(690, p.x + 1.1); c.update(1 / HZ, p, 0, { x: 66, y: 0 }, { x: 0, y: 0 }); const g = c.grid(c.pos, p, 0); expect(g.cam.x).toBeGreaterThanOrEqual(0); expect(g.cam.x).toBeLessThanOrEqual(700 - VIEW_W); expect(g.cam.y).toBe(0); if (i > 260) vues.add(g.cam.x); }
    expect([...vues]).toEqual([700 - VIEW_W]);
  });
  it('un saut de lieu ou de place se voit tout de suite, sans glisser', () => {
    const { c, p } = marche(40, 10, 1); p.x += 300; c.snap(); c.update(1 / HZ, p, 0, { x: 0, y: 0 }, { x: 0, y: 0 }); const g = c.grid(c.pos, p, 0); expect(Math.abs(g.hero.x - p.x)).toBeLessThanOrEqual(.5); expect(Math.abs(g.cam.x - c.pos.x)).toBeLessThanOrEqual(.5);
  });
  it('un pas lourd fait un choc bref, jamais un tremblement', () => {
    const c = new Camera(); c.thud(2); const vu: number[] = []; for (let i = 0; i < 20; i++) { vu.push(c.jolt); c.update(1 / HZ, { x: 0, y: 0 }, 0, { x: 0, y: 0 }, { x: 0, y: 0 }); }
    for (let i = 1; i < vu.length; i++) expect(vu[i]!).toBeLessThanOrEqual(vu[i - 1]!); expect(vu[0]).toBe(2); expect(vu[8]).toBe(0);
  });
});
