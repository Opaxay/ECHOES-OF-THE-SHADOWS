/** Le Lavoir joué par de vraies entrées : les deux issues, l'attente à la roue, la chute, et tout ce qui pourrait y enfermer quelqu'un. */
import { describe, expect, it } from 'vitest';
import type { ItemId, SaveData } from '../src/core/types';
import { MODELS } from '../src/art/models/index';
import { createInput } from '../src/input/input';
import lavoir from '../src/levels/lavoir';
import { createWorld } from '../src/world/index';
import { quietAudio } from '../src/world/quiet';
import { Robot } from '../src/world/robot';

function start(point: string, bag: ItemId[] = ['chaise', 'balle'], flags: Record<string, number> = {}) {
  const saves: SaveData[] = [], gone: string[] = [], input = createInput(), w = createWorld({ audio: quietAudio([]), input, models: MODELS, onSave: d => { saves.push(d); }, onGoto: l => { gone.push(l); } });
  w.enter(lavoir(), point, { bag, grace: 0, flags, journal: [], playSeconds: 0 }); const r = new Robot({ world: w, input, step: () => { input.update(); w.step(); } }), v = w.watchers[0]!; r.wait(.3);
  return { w, r, saves, gone, input, v, near: () => Math.hypot(v.pos.x - w.player.pos.x, v.pos.y - w.player.pos.y), away: () => { v.state = 'script'; v.pos = { x: 200, y: 300 }; }, pont: () => r.state().solids.includes('pont') };
}

describe('le lavoir', { timeout: 120_000 }, () => {
  it('de l\'entrée à l\'escalier : la leçon, le leurre, le pont, la roue, la coupe', () => {
    const { w, r, v, gone, near, pont } = start('start'); r.until(() => !w.player.frozen, 12); r.walkTo(250, 336); expect(v.state).toBe('dort');
    expect(r.echo(40)).toBe(true); expect(r.until(() => !w.braziers[0]!.lit && !w.player.frozen, 40)).toBe(true); expect(w.journal).toContain('veilleur');
    expect(r.pick('seau')).toBe(true); expect(r.place('seau', 402, 267)).not.toBeNull(); expect(r.place('chaise', 484, 298, 4)).not.toBeNull();
    r.walkTo(120, 214, { veiled: true }); expect(r.until(() => v.state === 'ronde' && v.pos.x > 640, 100)).toBe(true); r.kindle('B1'); r.walkTo(250, 180, { veiled: true }); expect(r.until(() => ['ecoute', 'cherche'].includes(v.state) && v.pos.x < 330, 100)).toBe(true);
    r.kindle('B2'); r.putLantern(450, 298); expect(r.until(pont, 8)).toBe(true); r.walkTo(586, 298, { seconds: 8 }); expect(w.player.pos.x).toBeGreaterThan(560);
    expect(r.use('roue')).toBe(true); r.until(() => v.state === 'cherche', 5); r.until(() => v.state === 'retour' || w.inSnuff, 30); expect(w.inSnuff).toBe(false); r.until(() => near() > 170, 60);
    expect(r.until(() => v.pos.x > 560 || v.pos.x < 330, 60) && r.takeLantern()).toBe(true); expect(r.pick('seau')).toBe(true); r.until(() => v.pos.x < 420, 100); r.walkTo(800, 300);
    expect(r.place('seau', 832, 231)).not.toBeNull(); r.kindle('B3'); expect(r.until(() => !!w.flags.lavoir_herse, 12)).toBe(true); expect(w.flags.lavoir_herse).toBe(1); expect(w.grace).toBeCloseTo(.3);
    r.wait(6); r.walkTo(950, 142, { seconds: 12 }); r.wait(3); expect(gone).toEqual(['seuil']); expect(Object.keys(w.flags).some(k => k.startsWith('lavoir_pose'))).toBe(false);
  });
  it('la cloche : ils lâchent de terreur, et leurs cris l\'appellent', () => {
    const { w, r, v, gone, away } = start('passerelle', ['seau']); away(); r.walkTo(800, 268); expect(r.place('seau', 836, 231, 0, 1)).not.toBeNull(); r.putLantern(836, 262); v.state = 'ronde'; expect(r.until(() => !!w.flags.lavoir_herse, 12)).toBe(true);
    expect(w.flags.lavoir_herse).toBe(2); expect(w.grace).toBeCloseTo(-.3); expect(r.until(() => v.state === 'ecoute' || v.state === 'cherche', 3)).toBe(true); r.wait(1.5); r.takeLantern(); r.walkTo(950, 142, { seconds: 12 }); r.wait(3); expect(gone).toEqual(['seuil']);
  });
  it('immobile dans le noir près de la roue, on n\'est jamais pris', () => {
    for (const [hx, hy] of [[596, 264], [604, 262], [580, 246]] as const) for (const at of [[470, 387], [649, 184], [300, 384], [790, 190]] as const) {
      const { w, r, v, near } = start('berge_est', []); w.lantern.carried = w.player.hasLantern = false; w.lantern.pos = { x: 450, y: 298, z: 0 }; w.hero.teleport({ x: hx, y: hy }); v.pos = { x: at[0], y: at[1] }; r.step(2);
      w.level.onUse!(w, 'roue'); let closest = 999; for (let i = 0; i < 60 * 35 && !w.inSnuff; i++) { r.step(); closest = Math.min(closest, near()); } expect(w.inSnuff).toBe(false); expect(closest).toBeLessThan(40);
    }
  });
  it('le feu meurt pendant la traversée : l\'eau noire rend le héros à sa berge, sans rien lui prendre', () => {
    const { w, r, pont, input, away } = start('draps'); away(); r.pick('seau'); r.place('seau', 402, 267); r.place('chaise', 484, 298, 4); r.kindle('B2'); r.putLantern(450, 298); expect(r.until(pont, 8)).toBe(true);
    r.walkTo(526, 298, { seconds: 6 }); w.setBrazier('B2', false); expect(r.until(() => w.hero.mode === 'plunge', 4)).toBe(true); r.until(() => w.hero.canAct, 10); expect(w.player.pos.x).toBeLessThan(498); expect(w.player.bag).toContain('balle');
    input.injectMove({ x: -1, y: .2 }); r.wait(.5); input.injectMove({ x: 0, y: 0 }); expect(r.takeLantern() && w.lantern.lit).toBe(true); expect(r.kindle('B2')).toBe(true);
  });
  it('à chaque reprise, avec n\'importe quel sac, tout ce qu\'il faut est là une seule fois ; ce qu\'on a posé n\'a pas bougé', () => {
    const bags: ItemId[][] = [[], ['chaise'], ['seau'], ['balle', 'manteau', 'cage', 'cerfvolant'], ['branche', 'chandelier', 'chaise', 'seau']];
    for (const at of ['start', 'draps', 'berge_est', 'passerelle', 'herse']) for (const bag of bags) { const { w } = start(at, bag); for (const m of ['chaise', 'seau', 'chandelier'] as const) expect([...w.objects.map(o => o.model), ...w.player.bag].filter(q => q === m), `${at} ${bag} ${m}`).toHaveLength(1); }
    const { w, r, saves, away } = start('passerelle', ['seau', 'manteau']); away(); r.place('manteau', 700, 300, 6); r.walkTo(800, 268); r.place('seau', 832, 231); r.kindle('B3'); expect(r.until(() => w.checkpointId === 'herse', 15)).toBe(true);
    const s = saves.at(-1)!, again = start(s.checkpoint, s.bag, s.flags).w; for (const m of ['seau', 'manteau'] as const) { const [a, b] = [w, again].map(q => q.objects.find(o => o.model === m)!) as [typeof w.objects[0], typeof w.objects[0]]; expect([b.pos, b.yaw, b.flip]).toEqual([{ x: Math.round(a.pos.x), y: Math.round(a.pos.y), z: a.pos.z }, a.yaw, a.flip]); }
  });
});
