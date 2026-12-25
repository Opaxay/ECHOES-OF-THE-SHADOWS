/** Le grenier joué par de vraies entrées : les deux façons d'y arriver, celui qui se trompe de place, celui qui tombe, celui qui fait demi-tour, chaque reprise. */
import { describe, expect, it } from 'vitest';
import type { SaveData } from '../src/core/types';
import { MODELS } from '../src/art/models/index';
import { createInput } from '../src/input/input';
import grenier from '../src/levels/grenier';
import { PLAN as P, place } from '../src/levels/grenier.room';
import { createWorld } from '../src/world/index';
import { quietAudio } from '../src/world/quiet';
import { Robot } from '../src/world/robot';
import { rang } from './grenier.robot';

function start(point = 'start', depuis?: SaveData) {
  const log: { id: string; t: number }[] = [], saves: SaveData[] = [], sorties: string[] = [], pages: string[] = [], input = createInput(); let t = 0;
  const audio = { ...quietAudio(), sfx: (id: string) => { log.push({ id, t }); } }, w = createWorld({ audio, input, models: MODELS, onSave: d => { saves.push(structuredClone(d)); }, onGoto: (l, c) => { sorties.push(`${l}:${c}`); } });
  w.enter(grenier(), depuis?.checkpoint ?? point, depuis ? structuredClone(depuis) : { bag: [], grace: 0, flags: {}, journal: [], playSeconds: 0 });
  const r = new Robot({ world: w, input, step: () => { input.update(); w.step(); t += 1 / 60; } }); r.wait(.3);
  return { w, r, input, log, saves, sorties, pages, g: rang(r, w, input) };
}
const LUI = P.porteur.x;
/** toutes celles qu'on peut prendre */
const LAMPES = 13, EGAREES = [[4, { x: place(4).x, y: P.a + 53 }], [7, { x: 366, y: P.a + 106 }]] as const;
const ranger = ({ g }: ReturnType<typeof start>) => { for (const [n, de] of EGAREES) expect(g.remettre(n, de), `lampe ${n}`).toBe(true); };

describe('le grenier', { timeout: 120_000 }, () => {
  it('chacun la sienne : la file se referme, on passe, il nous hisse, on sort', () => {
    const p = start(), { w, r, g, sorties, saves, log } = p; r.walkTo(120, P.a + 98); r.until(() => w.checkpointId === 'vague', 60); expect(w.checkpointId).toBe('vague'); ranger(p); r.wait(.5); expect(w.checkpointId).toBe('rangs');
    expect(g.traverser()).toBe(true); expect(w.player.bag).toContain('veilleuse'); r.wait(.5); expect(w.checkpointId).toBe('est'); r.walkTo(770, P.a + 92); expect(g.remettre(P.rang.n)).toBe(true); expect(g.monter()).toBe(true);
    r.wait(1); expect(w.checkpointId).toBe('haut'); expect(r.until(() => !!w.camera.focus, 20)).toBe(true); const la = { ...w.player.pos }; p.input.injectMove({ x: -1, y: 1 }); r.wait(3); expect(w.player.pos).toEqual(la); p.input.injectMove({ x: 0, y: 0 }); expect(r.until(() => !w.player.frozen, 20)).toBe(true); expect(w.camera.focus).toBeNull(); expect(w.grace).toBeGreaterThan(0); expect(w.player.bag.every(b => !b)).toBe(true); expect(g.sortir()).toBe(true); expect(sorties).toEqual(['atelier:start']);
    expect(w.progress().journal).toEqual(expect.arrayContaining(['les_rangs', 'lutrin'])); expect(new Set(saves.map(s => s.checkpoint))).toEqual(new Set(['vague', 'rangs', 'est', 'haut']));
    // rien ne se répète à moins de deux secondes, pas et gestes du joueur mis à part
    const vus = new Map<string, number>(); for (const { id, t } of log) { if (/^step_|item_|bag_|lantern|land|splash|touch|cape/.test(id)) continue; const a = vus.get(id); if (a !== undefined) expect(t - a, id).toBeGreaterThan(1.9); vus.set(id, t); }
  });
  it('la lampe d\'un autre fait l\'affaire, et lui ne se lèvera plus', () => {
    const p = start('vague'), { w, r, g } = p; ranger(p); r.pick(g.lampe(place(0).x, place(0).y)!.uid); r.stow(); expect(w.player.bag).toContain('veilleuse'); expect(g.traverser(false)).toBe(true); r.walkTo(770, P.a + 92); expect(g.remettre(P.rang.n)).toBe(true);
    expect(g.monter()).toBe(true); r.wait(1); expect(w.grace).toBeLessThan(0); expect(g.sortir()).toBe(true);
  });
  it('la file coupée : on tombe, on ressort par où l\'on est entré, et l\'on n\'a rien perdu', () => {
    const p = start('vague'), { w, r, g } = p; expect(g.traverser()).toBe(false); expect(w.player.pos.x).toBeLessThan(130); expect(w.player.frozen).toBe(false); expect(w.objects.filter(o => o.model === 'veilleuse')).toHaveLength(13); r.wait(3); ranger(p); expect(g.traverser()).toBe(true);
  });
  it('à côté de sa place, elle ne lève personne ; la nôtre non plus', () => {
    for (const [dx, dy] of [[-48, 0], [0, -18], [-16, 0], [0, 14]] as const) {
      const { r, g } = start('vague'), q = place(7), o = g.lampe(366, P.a + 106)!; r.pick(o.uid); r.stow(); expect(r.place('veilleuse', q.x + dx, q.y + dy)).not.toBeNull(); expect(g.juste(7), `${dx},${dy}`).toBe(false);
    }
    const p = start('vague'); p.g.remettre(...EGAREES[0]); p.r.putLantern(place(7).x, place(7).y + 0); p.r.wait(1); expect(p.w.checkpointId).toBe('vague');
  });
  it('la cloche le rappelle au début : qui est au milieu tombe', () => {
    const { w, r, g, input } = start('rangs'); g.auBord(); r.until(() => { const f = g.flamme(); return !!f && f.x > 200 && g.dir() > 0; }, 70); input.injectMove({ x: 1, y: 0 }); r.wait(1.4); input.injectMove({ x: 0, y: 0 }); expect(w.player.pos.x).toBeGreaterThan(150); r.ring(); r.wait(5); expect(w.player.pos.x).toBeLessThan(130); expect(g.flamme()!.x).toBeLessThan(230);
  });
  it('avec la lampe qui rentre, on rentre aussi', () => { const { g, r } = start('rangs'); expect(g.traverser(false)).toBe(true); expect(g.rentrer()).toBe(true); r.wait(1); expect(g.traverser()).toBe(true); });
  it('qui est resté de l\'autre côté ne l\'attend pas tout un tour ; qui repart avec elle fait tout le chemin', () => {
    const p = start('est'), { w, r, g } = p, elle = () => w.rondes.find(q => q.id === 'veille')!, la = () => Math.abs(elle().at.x - place(P.rang.n).x) < 1; expect(r.until(la, 14)).toBe(true);
    for (let i = 0; i < 2; i++) { r.until(() => !la(), 10); expect(r.until(la, 20)).toBe(true); } r.ring(); r.wait(1); expect(elle().halted).toBe(false); expect(r.until(la, 40)).toBe(true); r.until(() => elle().dir.x < 0 && elle().at.x < 505, 20); r.ring(); r.wait(2); expect(elle().halted).toBe(false); expect(r.until(la, 40)).toBe(true);
    expect(g.rentrer()).toBe(true); expect(r.until(() => elle().at.x < 20, 20)).toBe(true);
  });
  it('trop loin ou trop près d\'elle, on tombe ; avec elle, à toutes les allures, on passe', () => {
    for (const e of [-90, -50, -20, 10, 24]) { const { g } = start('rangs'); expect(g.traverser(false, e), `${e}`).toBe(true); }
    const { g } = start('rangs'); expect(g.traverser(false, -190)).toBe(false);
  });
  it('ses mains : trop tard il se lasse, il recommence au passage suivant', () => {
    const { w, r, g } = start('est'); r.pick(g.lampe(place(14).x, place(14).y)!.uid); r.stow(); r.walkTo(770, P.a + 92); expect(g.remettre(P.rang.n)).toBe(true); r.walkTo(850, P.a + 100); expect(r.until(g.mains, 90)).toBe(true); expect(r.until(() => !g.mains(), 10)).toBe(true); r.wait(4); expect(g.mains()).toBe(false); expect(g.monter()).toBe(true); expect(w.player.z).toBeGreaterThan(70);
  });
  it('un appui bref ou long prend, pose et monte de la même façon', () => {
    for (const n of [1, 14, 26, 40]) {
      const { w, r, g, sorties } = start('est'), use = () => { r.press('use', true); r.step(n); r.press('use', false); r.step(12); }, o = g.lampe(place(14).x, place(14).y)!;
      r.walkTo(place(14).x, place(14).y + 26); r.aim(o.pos.x, o.pos.y, 4); r.step(2); use(); expect(w.player.bag.filter(b => b === 'veilleuse'), `prendre ${n}`).toHaveLength(1);
      const q = place(P.rang.n); r.walkTo(q.x - 24, q.y + 14); if (w.hand.item !== 'veilleuse') r.tap('slot1'); r.aim(q.x, q.y); r.step(2); use(); expect(g.juste(P.rang.n), `poser ${n}`).toBe(true);
      r.stow(); r.walkTo(LUI, P.a + 26, { near: 3 }); expect(r.until(g.mains, 100)).toBe(true); r.aim(LUI, P.a + 10); r.step(2); use(); expect(r.until(() => w.player.z > 70 && !w.player.frozen, 8), `monter ${n}`).toBe(true); expect(g.sortir()).toBe(true); expect(sorties).toEqual(['atelier:start']);
    }
  });
  it('chaque reprise se finit', () => {
    const p = start(), { w, r, g, saves } = p; r.walkTo(120, P.a + 98); r.until(() => w.checkpointId === 'vague', 60); ranger(p); r.wait(.5); g.traverser(); r.walkTo(770, P.a + 92); g.remettre(P.rang.n); r.wait(.5); g.monter(); r.wait(1);
    for (const id of ['vague', 'rangs', 'est', 'haut']) for (const s of [saves.find(d => d.checkpoint === id)!, saves.filter(d => d.checkpoint === id).at(-1)!]) {
      const q = start(id, s); expect(q.w.objects.filter(o => o.model === 'veilleuse').length + q.w.player.bag.filter(Boolean).length, id).toBe(LAMPES);
      if (id !== 'haut') { if (!q.g.estLa()) { ranger(q); expect(q.g.traverser(), id).toBe(true); } q.r.walkTo(770, P.a + 92); expect(q.g.remettre(P.rang.n), id).toBe(true); expect(q.g.monter(), id).toBe(true); } expect(q.g.sortir(), id).toBe(true); expect(q.sorties, id).toEqual(['atelier:start']);
    }
    for (const id of ['vague', 'rangs', 'est', 'haut']) { const q = start(id); q.r.wait(2); expect(q.w.player.frozen, id).toBe(false); }
  });
});
