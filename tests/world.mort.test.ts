/** La mort renvoie au début de la salle : ce qu'on y a fait n'a jamais eu lieu, ce qui vient d'avant reste acquis (src/world/reprise.ts). */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { RoomDef } from '../src/core/types';
import type { GameWorld } from '../src/world/index';
import { loadGame, saveGame } from '../src/world/save';
import { bodies, play, watcher } from './world.kit';

const AVANT = { bag: ['seau' as const], grace: .3, flags: { avant: 1 }, journal: ['chien'], playSeconds: 100, traces: { eveil: [250, 1, 2, 0] } };
/** Un lieu qui compte ce qu'on y fait : un objet à prendre, un drapeau, un choix. */
const lieu = (o: { checkpoint?: string; keep?: Parameters<typeof play>[0] extends infer P ? NonNullable<P> extends { keep?: infer K } ? K : never : never; init?: (w: GameWorld) => void; room?: Partial<RoomDef> } = {}) => { const revenus: boolean[] = [], p = play({ chars: bodies(), keep: AVANT, ...o, init: w => { revenus.push(w.revenu); if (!w.player.bag.includes('chaise')) w.addObject('chaise', { x: 140, y: 200, z: 0 }); o.init?.(w); } }); return { ...p, revenus, w: p.world, r: p.robot }; };
const agir = (w: GameWorld) => { w.player.bag[1] = 'chaise'; w.removeObject(w.objects.find(o => o.model === 'chaise')!.uid); w.flags.ici = 1; w.flags.avant = 2; w.weigh(-.5); w.sketch('enfant'); w.trace('dos_x', [1, 2]); };
const intact = (w: GameWorld) => { expect(w.player.bag.filter(Boolean)).toEqual(['seau']); expect(w.flags).toMatchObject({ avant: 1 }); expect(w.flags.ici).toBeUndefined(); expect(w.grace).toBeCloseTo(.3); expect(w.journal).toEqual(['chien']); expect(w.traces.data.dos_x).toBeUndefined(); expect(w.objects.filter(o => o.model === 'chaise').length).toBe(1); };
const libre = (q: ReturnType<typeof lieu>) => { expect(q.r.until(() => !q.w.inSnuff && !q.w.jour.active && !q.w.player.frozen, 9)).toBe(true); };

describe('mourir', () => {
  beforeEach(() => { const m = new Map<string, string>(); vi.stubGlobal('localStorage', { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => { m.set(k, v); }, removeItem: (k: string) => { m.delete(k); } }); });

  it('éteint : la salle reprend à son entrée, avec ce qu\'on avait en y entrant, et les points de passage ne comptent plus', () => {
    const q = lieu(), { w, r } = q; r.walkTo(220, 220); agir(w); w.checkpoint('loin'); expect(q.saves.at(-1)).toMatchObject({ checkpoint: 'loin', flags: { ici: 1 }, salle: { checkpoint: 'start', flags: { avant: 1 }, morts: 0 } });
    const t = w.playSeconds; w.snuff(); libre(q); intact(w); expect(w.player.pos).toEqual({ x: 100, y: 180 }); expect(w.checkpointId).toBe('start'); expect(w.playSeconds).toBeGreaterThan(t); expect(q.revenus).toEqual([false, true]); expect(w.lantern.lit).toBe(true); expect(w.snuffing.dark).toBe(0); expect(w.post.fade).toBe(0);
  });
  it('mourir, quitter, revenir : on est au début de la salle ; et mourir encore y ramène encore', () => {
    const q = lieu(), { w, r } = q; agir(w); w.checkpoint('loin'); w.snuff(); r.until(() => q.revenus.length > 1, 5); expect(saveGame(q.saves.at(-1)!)).toBe(true); // l'onglet fermé dans le noir même
    const d = loadGame()!; expect(d).toMatchObject({ checkpoint: 'start', bag: ['seau'], flags: { avant: 1 }, salle: { checkpoint: 'start', morts: 1 } }); expect(d.flags.ici).toBeUndefined();
    const b = lieu({ checkpoint: d.checkpoint, keep: d }); intact(b.w); expect(b.revenus).toEqual([true]); agir(b.w); b.w.checkpoint('loin'); b.w.snuff(); libre(b); intact(b.w); expect(b.saves.at(-1)!.salle!.morts).toBe(2);
  });
  it('fermer le jeu au premier instant de la prise n\'y échappe pas, et la mort ne compte qu\'une fois', () => {
    const q = lieu(), { w, r } = q; agir(w); w.checkpoint('loin'); const n = q.saves.length; w.snuff(); expect(q.saves.length).toBe(n + 1); const d = q.saves.at(-1)!; expect(d).toMatchObject({ level: w.level.id, checkpoint: 'start', bag: ['seau'], flags: { avant: 1 }, salle: { checkpoint: 'start', morts: 1 } }); expect(d.flags.ici).toBeUndefined();
    const b = lieu({ checkpoint: d.checkpoint, keep: d }); intact(b.w); expect(b.revenus).toEqual([true]); r.step(3); w.snuff(); expect(q.saves.length).toBe(n + 1); libre(q); intact(w); expect(q.saves.at(-1)!.salle!.morts).toBe(1);
  });
  it('quitter sans mourir garde le point de passage ; mourir ensuite ramène au début de la salle', () => {
    const q = lieu(); agir(q.w); q.w.checkpoint('loin'); expect(saveGame(q.saves.at(-1)!)).toBe(true); const d = loadGame()!, b = lieu({ checkpoint: d.checkpoint, keep: d });
    expect(b.w.player.pos).toEqual({ x: 60, y: 260 }); expect(b.w.flags.ici).toBe(1); expect(b.w.player.bag).toContain('chaise'); b.w.snuff(); libre(b); intact(b.w); expect(b.w.player.pos).toEqual({ x: 100, y: 180 });
  });
  it('une partie d\'avant, sans photo : la mort ramène au point où l\'on a repris, tel qu\'on l\'a repris', () => {
    const b = lieu({ checkpoint: 'loin', keep: { ...AVANT, bag: ['seau', 'chaise'], flags: { avant: 1, ici: 1 } } }); expect(b.revenus).toEqual([false]); b.w.flags.apres = 1; b.r.walkTo(200, 240); b.w.snuff(); libre(b);
    expect(b.w.player.pos).toEqual({ x: 60, y: 260 }); expect(b.w.flags).toMatchObject({ ici: 1 }); expect(b.w.flags.apres).toBeUndefined(); expect(b.w.player.bag).toContain('chaise');
  });
  it('une sauvegarde à la photo abîmée se relit sans elle', () => {
    const d = { version: 1, level: 'puits', checkpoint: 'loin', bag: [], grace: 0, flags: {}, journal: [], playSeconds: 1 };
    for (const salle of [3, null, { level: 'lavoir', checkpoint: 'start' }, { level: 'puits' }]) { localStorage.setItem('echoes.partie', JSON.stringify({ ...d, salle })); expect(loadGame()).toMatchObject({ checkpoint: 'loin' }); expect(loadGame()!.salle).toBeUndefined(); }
    localStorage.setItem('echoes.partie', JSON.stringify({ ...d, salle: { level: 'puits', checkpoint: 'start', grace: 9, bag: 'x', traces: { a: ['?'] } } })); expect(loadGame()!.salle).toEqual({ level: 'puits', checkpoint: 'start', bag: [], grace: 1, flags: {}, journal: [], traces: {}, morts: 0 });
  });
  it('une nouvelle salle au milieu du lieu : on n\'en repart pas plus loin en arrière', () => {
    const q = lieu(), { w } = q; agir(w); w.checkpoint('loin', true); w.flags.apres = 1; w.player.bag[2] = 'pot'; w.checkpoint('plus'); w.snuff(); libre(q);
    expect(w.player.pos).toEqual({ x: 60, y: 260 }); expect(w.flags).toMatchObject({ ici: 1 }); expect(w.flags.apres).toBeUndefined(); expect(w.player.bag.filter(Boolean)).toEqual(['seau', 'chaise']); expect(w.grace).toBeCloseTo(-.2);
  });
  it('un point de passage redit par init() ne reprend pas la photo', () => {
    const q = lieu({ init: g => { g.flags.pose = 1; g.checkpoint('start', true); } }); q.w.snuff(); libre(q); expect(q.saves.at(-1)!.salle).toMatchObject({ morts: 1 }); expect(q.saves.at(-1)!.salle!.flags.pose).toBeUndefined();
  });
  it('tombé dans le vide : la même chose', () => {
    const q = lieu(), { w, r } = q; agir(w); const pont = { x: 276, y: 180, w: 48, h: 26 }; w.setSolidShadow('pont', true, pont, true); r.walkTo(300, 193); w.setSolidShadow('pont', false, pont, true); expect(r.until(() => w.hero.mode === 'plunge', 3)).toBe(true); expect(q.saves.at(-1)).toMatchObject({ checkpoint: 'start', salle: { morts: 1 } }); let noir = 0; expect(r.until(() => { noir = Math.max(noir, w.scene(1).post.fade); return w.inSnuff; }, 3)).toBe(true); expect(noir).toBe(1); libre(q); intact(w); expect(w.player.pos).toEqual({ x: 100, y: 180 }); expect(w.player.visible).toBe(true); expect(w.hero.mode).toBe('walk');
  });
  it('un lieu qui prend lui-même : `recommencer` arrête son script, et rien d\'avant n\'y touche plus', () => {
    let suite = 0; const q = lieu(), { w, r } = q; agir(w); w.player.frozen = true; w.run((function* () { try { yield* w.fade(1, .3); w.recommencer(); yield 0; suite++; } finally { w.flags.ici = 5; } })()); r.until(() => q.revenus.length > 1, 3); libre(q); r.wait(1); expect(suite).toBe(0); intact(w);
  });
  it('un lieu qui garde le héros figé au retour rouvre l\'image lui-même', () => {
    const q = lieu({ init: g => { if (g.revenu) { g.player.frozen = true; g.run((function* () { yield 1; yield* g.fade(0, .5); g.player.frozen = false; })()); } } }); q.w.snuff(); q.r.until(() => q.revenus.length > 1, 5); q.r.wait(.5); expect(q.w.inSnuff).toBe(false); expect(q.w.post.fade).toBe(1); q.r.wait(1.2); expect(q.w.post.fade).toBe(0); expect(q.w.player.frozen).toBe(false);
  });
  it('le gardien qui l\'a pris est retourné où il était', () => {
    const q = lieu({ init: g => { g.watchers.push(watcher({ pos: { x: 230, y: 250 }, path: [{ x: 230, y: 250 }] })); } }); q.r.walkTo(225, 240, { seconds: 4 }); expect(q.r.until(() => q.w.inSnuff, 8)).toBe(true); libre(q); expect(q.w.watchers).toHaveLength(1); expect(Math.hypot(q.w.watchers[0]!.pos.x - 230, q.w.watchers[0]!.pos.y - 250)).toBeLessThan(30); expect(q.w.player.pos).toEqual({ x: 100, y: 180 });
  });
  it('entre le noir et la main rendue, moins de trois secondes, et jamais une image du lieu d\'avant', () => {
    const q = lieu(), { w, r } = q; r.walkTo(220, 220); w.snuff(); r.until(() => q.revenus.length > 1, 5); expect(w.scene(1).post.fade > 0 || w.snuffing.dark === 1).toBe(true); const t = w.tick; libre(q); expect((w.tick - t) / 60).toBeLessThan(3);
  });
});
