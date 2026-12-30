/** Pendant un souvenir l'image regarde un mur, et le héros reste libre : où qu'il soit, où qu'il aille, on le voit. Trouvé par un joueur neuf qui a marché vingt secondes sans se voir. */
import { describe, expect, it } from 'vitest';
import { MODELS } from '../src/art/models/index';
import type { Vec2 } from '../src/core/types';
import { createInput } from '../src/input/input';
import { chemin } from '../src/levels/voie';
import { createWorld } from '../src/world/index';
import { quietAudio } from '../src/world/quiet';
import { Robot } from '../src/world/robot';
import { LIEUX } from '../tools/allures';
import { play } from './world.kit';

const VERS = { nord: { x: 0, y: -1 }, sud: { x: 0, y: 1 }, est: { x: 1, y: 0 }, ouest: { x: -1, y: 0 } } as const;
/** des repères, pas des entrées */ const HORS = ['lit', 'reveil', 'leve'];
/** de combien il sort de l'image, px : ses bottes en bas, son capuchon en haut */
const dehors = (c: Vec2, p: Vec2) => Math.max(c.x - p.x, p.x - c.x - 480, c.y + 40 - p.y, p.y - c.y - 270);

describe('le héros se voit pendant un souvenir', { timeout: 240_000 }, () => {
  for (const lieu of Object.keys(LIEUX)) { const nb = LIEUX[lieu]!.make().echoes.length; if (!nb) continue;
    it(lieu, () => {
      for (let i = 0; i < nb; i++) for (const [nom, d] of Object.entries(VERS)) {
        const l = LIEUX[lieu]!.make(), at = LIEUX[lieu]!.make().echoes[i]!.at, points = Object.entries(l.room.spawn).filter(([k]) => !HORS.includes(k)).sort(([, a], [, b]) => Math.hypot(a.x - at.x, a.y - at.y) - Math.hypot(b.x - at.x, b.y - at.y)), input = createInput(), w = createWorld({ audio: quietAudio([]), input, models: MODELS });
        w.enter(l, points[0]![0], { bag: [], grace: 0, flags: {}, journal: [], playSeconds: 0 }); const r = new Robot({ world: w, input, step: () => { input.update(); w.step(); } }); r.until(() => !w.player.frozen, 14);
        // on l'appelle du plus loin qu'il s'entende, de ce côté-là, puis on marche tout droit de ce même côté
        const e = l.echoes[i]!, depuis = Object.values(w.room.spawn); let la: Vec2 | null = null; w.watchers.length = 0;
        for (let k = (e.r || 72) - 2; k >= 0 && !la; k -= 6) { const q = { x: e.at.x + d.x * k, y: e.at.y + d.y * k }; if (!w.overVoid(q.x, q.y) && depuis.some(s => chemin(w, s, q, 6))) la = q; }
        if (!la) continue; w.player.pos = { ...la }; w.player.frozen = false; w.player.anim = null; w.camera.snap(); r.step(1); w.flags['echo_' + e.id] = 1; /* déjà vu : on peut y marcher */ w.playEcho(e); r.wait(1.6);
        for (let n = 0; n < 6 * 60 && w.inEcho; n++) { if (n > 60) input.injectMove({ ...d }); r.step(1); if (w.inEcho) expect(dehors(w.cameraPos, w.player.pos), `${e.id}, vers le ${nom}, depuis ${Math.round(la.x)}, ${Math.round(la.y)}, à ${(n / 60).toFixed(1)} s, lui ${Math.round(w.player.pos.x)}, ${Math.round(w.player.pos.y)}, image ${w.cameraPos.x.toFixed()}, ${w.cameraPos.y.toFixed()}`).toBeLessThanOrEqual(1); }
      }
    });
  }
  const regarde = { id: 'e', at: { x: 100, y: 180 }, r: 90, *play(w: { camera: { focus: Vec2 | null } }) { w.camera.focus = { x: 240, y: 135 }; try { yield 30; } finally { w.camera.focus = null; } } } as never;
  const salle = { art: { id: 'essai', w: 900, h: 600, albedo: '', geo: '', mat: '' }, solids: [], voids: [], occluders: [] };
  it('il bute contre le bord, et s\'il insiste il en sort, comme avec Échap', () => {
    const { world: w, robot: r, input } = play({ echoes: [regarde], room: salle }); w.flags.echo_e = 1; /* déjà vu : il va où il veut */ r.ring(); r.until(() => w.inEcho, 2); r.wait(1); let max = 0, bord = 0;
    for (let n = 0; n < 12 * 60 && w.inEcho; n++) { input.injectMove({ x: 0, y: 1 }); r.step(1); if (w.inEcho) { if (Math.abs(w.player.pos.y - max) < .01) bord++; max = Math.max(max, w.player.pos.y); } }
    expect(max).toBeLessThanOrEqual(262); expect(max).toBeGreaterThan(255); expect(w.inEcho).toBe(false); expect(bord / 60).toBeGreaterThan(.6); expect(bord / 60).toBeLessThan(1.3); r.wait(1); expect(w.player.pos.y).toBeGreaterThan(300);
  });
  it('la première fois il se tourne vers le souvenir et ne bouge plus ; Échap en sort ; déjà vu, il marche', () => {
    const { world: w, robot: r, input } = play({ echoes: [regarde], room: salle }); w.player.facing = 's'; r.ring(); r.until(() => w.inEcho, 2); r.wait(2); const la = { ...w.player.pos }, f = w.camera.focus!; expect(w.captif).toBe(true);
    const dx = f.x - la.x, dy = f.y - 24 - la.y; expect(w.player.facing).toBe(Math.abs(dx) > Math.abs(dy) * 1.35 ? (dx > 0 ? 'e' : 'w') : dy > 0 ? 's' : 'n');
    for (let n = 0; n < 60; n++) { input.injectMove({ x: 1, y: 1 }); r.step(1); } expect(w.player.pos).toEqual(la); input.injectMove({ x: 0, y: 0 }); r.tap('cancel'); r.wait(.2); expect(w.inEcho).toBe(false); expect(w.flags.echo_e).toBeUndefined();
    w.flags.echo_e = 1; r.wait(2); r.ring(); r.until(() => w.inEcho, 2); r.wait(1); expect(w.captif).toBe(false); for (let n = 0; n < 40; n++) { input.injectMove({ x: 1, y: 0 }); r.step(1); } expect(w.player.pos.x).toBeGreaterThan(la.x + 10);
  });
  it('un pas de trop ne le fait pas perdre', () => { const { world: w, robot: r, input } = play({ echoes: [regarde], room: salle }); w.flags.echo_e = 1; r.ring(); r.until(() => w.inEcho, 2); r.wait(1); w.player.pos.y = 258; for (let k = 0; k < 4; k++) { for (let n = 0; n < 30; n++) { input.injectMove({ x: 0, y: 1 }); r.step(1); } input.injectMove({ x: 0, y: 0 }); r.wait(.4); } expect(w.inEcho).toBe(true); });
});
