/** Les touches montrées au joueur et le sac : ce qui s'affiche par-dessus le jeu ne gêne ni ne traîne. */
import { describe, expect, it } from 'vitest';
import { MODELS } from '../src/art/models/index';
import type { Vec2 } from '../src/core/types';
import { createInput } from '../src/input/input';
import { Buf } from '../src/ui/gfx';
import { Hud } from '../src/ui/hud';
import type { HintId } from '../src/ui/index';
import { loadOptions } from '../src/ui/options';
import { createWorld } from '../src/world/index';
import { quietAudio } from '../src/world/quiet';
import { play } from './world.kit';

const DT = 1 / 60, H = 38;
const table = (bag: 'balle'[] = []) => {
  const { world: w } = play({ init: q => { q.player.bag.splice(0, bag.length, ...bag); } }), input = createInput(), hud = new Hud(input, loadOptions(), () => false), b = new Buf(), cam: Vec2 = { x: w.player.pos.x - 240, y: w.player.pos.y - 150 };
  /** les pixels peints dans un cadre de l'image */
  const peint = (x0 = 0, y0 = 0, x1 = 480, y1 = 270) => { let n = 0, sx = 0, sy = 0; for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) if (b.get(x, y)) { n++; sx += x; sy += y; } return { n, x: sx / n, y: sy / n }; };
  const pas = (s: number, demande?: HintId, at?: { x: number; y: number; z: number }) => { for (let i = 0; i < Math.round(s / DT); i++) { if (demande) hud.show(demande, at ?? null); hud.update(DT); b.clear(); hud.draw(b, w, cam); } return peint(0, 0, 480, 220); };
  w.post.fade = 0; hud.draw(b, w, cam); return { w, hud, input, cam, pas, peint };
};

describe('une touche montrée', () => {
  it('suit le héros', () => { const { w, pas } = table(), a = pas(.6, 'bell'); expect(a.n).toBeGreaterThan(40); w.player.pos.x += 70; w.player.pos.y += 30; const c = pas(DT, 'bell'); expect(c.x - a.x).toBeCloseTo(70, -1); expect(c.y - a.y).toBeCloseTo(30, -1); });
  it('se retire au bout de 8 s, et ne revient qu\'à une autre occasion, plus tard', () => {
    const { pas } = table(); expect(pas(7, 'bell').n).toBeGreaterThan(0); expect(pas(2, 'bell').n).toBe(0); expect(pas(60, 'bell').n).toBe(0); // la même occasion qui dure
    pas(2); expect(pas(.6, 'bell').n).toBeGreaterThan(0); pas(8, 'bell'); pas(2); expect(pas(.6, 'bell').n).toBe(0); pas(50); expect(pas(.6, 'bell').n).toBeGreaterThan(0);
  });
  it('une fois le geste fait, elle ne revient plus', () => { const { pas, input } = table(); pas(.6, 'bell'); input.inject('bell', true); input.update(); pas(DT); input.update(); pas(1); expect(pas(1, 'bell').n).toBe(0); pas(200); expect(pas(1, 'bell').n).toBe(0); });
  it('part avec ce qui l\'appelait ; demandée une seule fois, elle tient', () => { const a = table(); a.pas(.6, 'use', { x: a.cam.x + 200, y: a.cam.y + 150, z: 0 }); expect(a.pas(1).n).toBe(0); const b = table(); b.pas(DT, 'bell'); expect(b.pas(4).n).toBeGreaterThan(0); expect(b.pas(5).n).toBe(0); });
  it('s\'efface d\'un coup quand l\'écran se ferme, qu\'il est pris ou qu\'une scène commence', () => {
    for (const quoi of ['noir', 'pris', 'scene'] as const) {
      const { w, pas } = table(); expect(pas(.6, 'bell').n).toBeGreaterThan(0); if (quoi === 'noir') w.post.fade = .3; if (quoi === 'scene') w.player.frozen = true;
      if (quoi === 'pris') Object.defineProperty(w, 'inSnuff', { configurable: true, value: true }); expect(pas(.15).n, quoi).toBe(0); if (quoi !== 'scene') expect(pas(1, 'bell').n, quoi).toBe(0);
    }
  });
  it('une scène peut en montrer une', () => { const { w, pas } = table(); w.player.frozen = true; pas(DT); expect(pas(.6, 'move').n).toBeGreaterThan(0); });
  it('jamais collée au bord : son point hors de l\'image, elle n\'est plus là', () => {
    const { cam, pas } = table(), y = cam.y + 150; expect(pas(.6, 'use', { x: cam.x + 100, y, z: 0 }).n).toBeGreaterThan(0); cam.x += 130; expect(pas(.3, 'use', { x: cam.x - 30, y, z: 0 }).n).toBe(0); expect(pas(2, 'use', { x: cam.x + 520, y, z: 0 }).n).toBe(0); expect(pas(.6, 'use', { x: cam.x + 300, y, z: 0 }).n).toBeGreaterThan(0);
  });
  it('le monde laisse au héros les touches qui n\'ont pas de lieu', () => {
    const ats: unknown[] = []; const w = createWorld({ audio: quietAudio(), input: createInput(), models: MODELS, onHint: (_, at) => { ats.push(at); } }), { world: k } = play(); w.enter(k.level, 'start', { bag: [], grace: 0, flags: {}, journal: [], playSeconds: 0 }); ats.length = 0; w.hint('veil'); w.hint('use', { x: 1, y: 2, z: 3 }); expect(ats).toEqual([undefined, { x: 1, y: 2, z: 3 }]);
  });
});

describe('le sac', () => {
  const plein = (n: number) => n > 128 * (H - 6) * .8;
  it('s\'efface devant le héros, sa lanterne posée ou ce qu\'il vise, et revient', () => {
    const { w, hud, cam, pas, peint, input } = table(['balle']), sac = () => { hud.showBag(); pas(.5); return peint(176, 270 - H, 304, 270).n; }; expect(plein(sac())).toBe(true);
    const y = cam.y; cam.y = w.player.pos.y - 258; const moins = sac(); expect(moins).toBeLessThan(128 * H * .35); expect(moins).toBeGreaterThan(0); cam.y = y; expect(plein(sac())).toBe(true);
    input.injectAim({ x: 250, y: 255 }); expect(plein(sac())).toBe(false); input.injectAim({ x: 60, y: 255 }); expect(plein(sac())).toBe(true); input.injectAim(null);
    w.lantern.carried = false; w.lantern.pos = { x: cam.x + 220, y: cam.y + 262, z: 0 }; expect(plein(sac())).toBe(false); w.lantern.carried = true; expect(plein(sac())).toBe(true);
  });
});

describe('le sac', () => {
  it('s\'ouvre où le lieu le demande, et ne saute pas pendant qu\'on le voit', () => {
    const { w, hud, pas, peint } = table(), /* la barre rapide est cousue à côté : on ne regarde que le sac */ centre = (m: number) => peint(m - 76, 270 - H, m + 76, 270).x; w.room.sac = 380; pas(DT); hud.showBag(); pas(.5); expect(centre(380)).toBeCloseTo(380, -1); w.room.sac = 240; pas(.3); expect(centre(380)).toBeCloseTo(380, -1); pas(8); expect(peint(0, 270 - H, 480, 270).n).toBe(0); hud.showBag(); pas(.5); expect(centre(240)).toBeCloseTo(240, -1);
  });
});
