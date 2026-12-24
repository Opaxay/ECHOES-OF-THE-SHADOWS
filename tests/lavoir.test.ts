/** Le Lavoir joué par de vraies entrées : les deux issues, l'attente à la roue, la chute, et tout ce qui pourrait y enfermer quelqu'un. */
import { describe, expect, it } from 'vitest';
import type { ItemId, SaveData, SfxOpts, Silence } from '../src/core/types';
import { MODELS } from '../src/art/models/index';
import { BODY } from '../src/audio/bank';
import { createInput } from '../src/input/input';
import lavoir from '../src/levels/lavoir';
import { createWorld } from '../src/world/index';
import { quietAudio } from '../src/world/quiet';
import { Robot } from '../src/world/robot';

/** Ce qu'on entendrait : `tu` = le silence en cours, `su` = chaque son demandé, `perdu` s'il est tombé dans un silence qui ne l'épargne pas. */
function oreille() {
  const o = { tu: null as Silence | null, su: [] as { id: string; q: SfxOpts; perdu: boolean; tu: boolean }[], audible: (id: string, from = 0) => o.su.slice(from).some(s => s.id === id && !s.perdu) };
  const audio = { ...quietAudio(), hush: (s: Silence | null) => { o.tu = s; }, sfx: (id: string, q: SfxOpts = {}) => { const k = o.tu?.keep as readonly string[] | undefined; o.su.push({ id, q, tu: !!o.tu, perdu: !!o.tu && !k?.includes(id) && !(k?.includes('corps') && BODY.has(id)) }); } };
  return { o, audio };
}
function start(point: string, bag: ItemId[] = ['chaise', 'balle'], flags: Record<string, number> = {}) {
  const { o: son, audio } = oreille(), saves: SaveData[] = [], gone: string[] = [], input = createInput(), w = createWorld({ audio, input, models: MODELS, onSave: d => { saves.push(d); }, onGoto: l => { gone.push(l); } });
  w.enter(lavoir(), point, { bag, grace: 0, flags, journal: [], playSeconds: 0 }); const r = new Robot({ world: w, input, step: () => { input.update(); w.step(); } }), v = w.watchers[0]!; r.wait(.3);
  return { w, r, son, saves, gone, input, v, near: () => Math.hypot(v.pos.x - w.player.pos.x, v.pos.y - w.player.pos.y), away: () => { v.state = 'script'; v.pos = { x: 200, y: 300 }; }, pont: () => r.state().solids.includes('pont') };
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
  it('la cloche se fait aussi au brasero, sur la marque de la pierre ; le seau debout n\'en est jamais une', () => {
    for (const [y, flip, want] of [[224, 1, 2], [231, 1, 2], [239, 1, 2], [231, 0, 1]] as const) { const { w, r, away } = start('passerelle', ['seau']); away(); r.walkTo(800, 268); expect(r.place('seau', 832, y, 0, flip)).not.toBeNull(); r.kindle('B3'); r.until(() => !!w.flags.lavoir_herse, 6); expect(w.flags.lavoir_herse, `y ${y} sens ${flip}`).toBe(want); }
  });
});

describe('les silences du lavoir', { timeout: 60_000 }, () => {
  const tete = (w: ReturnType<typeof start>['w']) => ['noye_o', 'noye_e', 'nord', 'sud'].every(id => w.puppets.get(id)!.anim === 'tourne_tete');
  const arrive = () => { const g = start('start'), { w, r } = g; r.until(() => !w.player.frozen, 12); r.walkTo(150, 226); r.wait(2); r.walkTo(262, 236); expect(r.until(() => !!g.son.tu, 8)).toBe(true); return g; };
  const roue = () => { const g = start('berge_est', []), { w, r, v, son } = g; w.lantern.carried = w.player.hasLantern = false; w.lantern.pos = { x: 450, y: 298, z: 0 }; w.hero.teleport({ x: 596, y: 264 }); v.pos = { x: 300, y: 384 }; r.step(2); expect(r.use('roue')).toBe(true); expect(r.until(() => !!son.tu, 25)).toBe(true); return g; };
  const pont = () => { const g = start('draps'), { r, away } = g; away(); r.pick('seau'); r.place('seau', 402, 267); r.place('chaise', 484, 298, 4); r.kindle('B2'); r.putLantern(450, 298); expect(r.until(g.pont, 8)).toBe(true); expect(g.son.tu).toBeNull(); return g; };

  it('entre les draps : toutes les têtes, un souffle très bas, puis l\'eau du canal ; une seule fois', () => {
    const { w, r, son } = arrive(); r.wait(5); expect(tete(w)).toBe(true); expect(son.su.some(s => s.id === 'dying_murmur' && s.tu && !s.perdu && s.q.gain! < .2)).toBe(true);
    const n = son.su.length; r.walkTo(362, 250); expect(son.tu).toBeNull(); expect(son.audible('splash', n)).toBe(true); r.wait(1); r.walkTo(262, 236); r.wait(9); expect(son.tu).toBeNull();
  });
  it('entre les draps : la cloche, son souvenir et la capture s\'entendent, et rendent le son', () => {
    const a = arrive(); let n = a.son.su.length; a.r.ring(); a.r.wait(1); expect(a.son.tu).toBeNull(); expect(a.son.audible('bell', n)).toBe(true); expect(a.son.audible('echo_in', n)).toBe(true);
    const b = arrive(); n = b.son.su.length; b.w.snuff(b.v); b.r.step(2); expect(b.son.tu).toBeNull(); b.r.until(() => b.w.hero.canAct, 12); b.r.wait(2); expect(b.son.audible('lantern_snuff', n) && b.son.audible('watcher_slam', n)).toBe(true); expect(b.son.audible('splash', n)).toBe(false); expect(b.son.tu).toBeNull();
  });
  it('sur l\'ombre, l\'eau se tait ; elle revient avec la pierre, qu\'on avance ou qu\'on recule', () => {
    const { r, son } = pont(); r.walkTo(526, 298); expect(son.tu).not.toBeNull(); const n = son.su.length; r.walkTo(586, 298); expect(son.tu).toBeNull(); expect(son.su.slice(n).filter(s => s.id === 'step_stone')[0]).toMatchObject({ tu: true, perdu: false });
    r.walkTo(526, 298); expect(son.tu).not.toBeNull(); r.walkTo(470, 330); expect(son.tu).toBeNull();
  });
  it('sur l\'ombre, le feu qui meurt, le pont qui cède et le plongeon s\'entendent ; la berge rend le son', () => {
    const { w, r, son } = pont(); r.walkTo(526, 298); const n = son.su.length; w.setBrazier('B2', false); expect(r.until(() => w.hero.mode === 'plunge', 4)).toBe(true); expect(['brazier_out', 'belief_break', 'splash'].every(id => son.audible(id, n))).toBe(true); expect(son.tu).not.toBeNull();
    r.until(() => w.hero.canAct, 10); r.step(2); expect(son.audible('step_water', n)).toBe(true); expect(son.tu).toBeNull();
  });
  it('à la roue : plus rien que ses pas, et celui dont il repart rouvre le monde', () => {
    const { w, r, v, son, near } = roue(); expect(v.state).toBe('cherche'); expect(near()).toBeLessThan(80); expect(son.tu!.fade).toBe(0); const n = son.su.length;
    expect(r.until(() => !son.tu, 16)).toBe(true); const heard = son.su.slice(n).filter(s => !s.perdu && !BODY.has(s.id)).map(s => s.id); expect(new Set(heard)).toEqual(new Set(['watcher_step'])); expect(['retour', 'ronde']).toContain(v.state); expect(w.inSnuff).toBe(false); r.wait(6); expect(son.tu).toBeNull();
  });
  it('à la roue : fuir ou être pris rend le son aussitôt, et l\'extinction garde toute sa violence', () => {
    const a = roue(); a.r.walkTo(740, 200, { seconds: 6 }); a.r.wait(1); expect(a.son.tu).toBeNull();
    const b = roue(); b.r.until(() => b.near() < 40, 8); const n = b.son.su.length; for (let i = 0; i < 400 && !b.w.inSnuff; i++) b.r.walkTo(b.v.pos.x, b.v.pos.y, { seconds: .05 }); expect(b.w.inSnuff).toBe(true); expect(b.son.tu).toBeNull(); b.r.until(() => b.w.hero.canAct, 12); b.r.wait(1);
    expect(b.son.audible('watcher_slam', n)).toBe(true); expect(b.son.tu).toBeNull(); expect(b.w.flags.lavoir_roue).toBe(1);
  });
  it('recharger ou quitter le lieu en plein silence rend toujours le son', () => {
    for (const g of [arrive(), roue()]) { const s = g.saves.at(-1)!; g.w.enter(lavoir(), s.checkpoint, s); expect(g.son.tu).toBeNull(); g.r.wait(2); expect(g.son.tu).toBeNull(); }
    const g = pont(); g.r.walkTo(526, 298); expect(g.son.tu).not.toBeNull(); g.w.quiet(); expect(g.son.tu).toBeNull();
  });
  it('les gestes s\'entendent : la roue qu\'on empoigne avant qu\'elle hurle, le seau qu\'on montre aux mains', () => {
    const a = start('berge_est', []); const n = a.son.su.length; a.r.use('roue'); a.r.wait(1); const ids = a.son.su.slice(n).map(s => s.id); expect(ids.indexOf('grip')).toBeGreaterThanOrEqual(0); expect(ids.indexOf('wheel')).toBeGreaterThan(ids.indexOf('grip'));
    const b = start('passerelle', ['seau']); b.away(); b.r.walkTo(800, 268); b.r.kindle('B3'); const m = b.son.su.length; b.r.place('seau', 832, 231); b.r.until(() => b.son.audible('chain', m), 2); expect(b.w.flags.lavoir_herse).toBeUndefined(); expect(b.son.audible('chain', m) && b.son.audible('dying_murmur', m)).toBe(true);
  });
});
