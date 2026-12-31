/** Repris dans la chambre : on voit toujours sa main avant le noir, personne ne change de place sans raison, il ne passe jamais à travers nous, et l'on ne sort du lit qu'une fois lui à trois ou quatre mètres. */
import { describe, expect, it } from 'vitest';
import type { Vec2 } from '../src/core/types';
import { MODELS } from '../src/art/models/index';
import { createInput } from '../src/input/input';
import dortoir from '../src/levels/dortoir';
import { DORTOIR } from '../src/levels/dortoir.room';
import { createWorld } from '../src/world/index';
import { quietAudio } from '../src/world/quiet';
import { Robot } from '../src/world/robot';

const loin = (a: Vec2, b: Vec2) => Math.hypot(a.x - b.x, a.y - b.y), LEVE = DORTOIR.spawn.leve!;
function partie(point = 'casque', flags: Record<string, number> = { dortoir_cloche: 1, vu_cape: 1, vu_vide: 1 }) {
  const log: string[] = [], input = createInput(), w = createWorld({ audio: quietAudio(log), input, models: MODELS, neuf: () => dortoir(), onSave: () => {}, onGoto: () => {} }); w.enter(dortoir(), point, { bag: [], grace: 0, flags, journal: [], playSeconds: 0 });
  /** sauts : il change de place, visible, hors du noir. pres : le géant est sur lui. touche : le bout du doigt l'a atteint avant le noir. sortie : où était le géant quand on a commencé à se lever */
  const o = { sauts: [] as string[], pres: [] as string[], touche: 0, sortie: [] as number[], lit: 0 }; let q: Vec2 = { ...w.player.pos }, vu = true, t = 0, anim: string | null = null;
  const oiseau = () => w.watchers.find(v => v.id === 'oiseau')!, r = new Robot({ world: w, input, step: () => {
    input.update(); w.step(); t += 1 / 60; const p = w.player, v = oiseau(); if (!v) return; const noir = w.post.fade >= .97; if (p.frozen && !noir && v.anim === 'effleure' && v.animTime > 1.5) o.touche++;
    const d = loin(p.pos, q), lit = /^lit_/.test(p.anim ?? '') || p.anim === null || p.anim === 'idle'; if (d > (lit ? 7.5 : 3) && !noir && p.visible && vu) o.sauts.push(`${t.toFixed(2)} ${d.toFixed(1)} px, ${p.anim} ${v.anim}`); q = { ...p.pos }; vu = p.visible;
    if (p.anim === 'lit_dort' && !noir) o.lit += 1 / 60; if (p.anim === 'lit_reveil' && anim !== 'lit_reveil') o.sortie.push(loin(v.pos, LEVE)); anim = p.anim;
    if (!noir && p.visible && !/^lit_/.test(p.anim ?? '')) for (const g of w.watchers) if (g.id !== 'sonneur') { const e = loin(g.pos, p.pos); if (e < 13) o.pres.push(`${t.toFixed(2)} ${g.id} ${e.toFixed(0)} px, ${p.anim} ${g.anim}`); }
  } });
  r.wait(1.2); return { w, r, input, log, o, oiseau };
}
type P = ReturnType<typeof partie>;
const remis = (p: P, ou: string) => {
  const { w, o, log } = p; expect(o.sauts, ou).toEqual([]); expect(o.pres, ou).toEqual([]); expect(o.touche, `${ou} : sa main`).toBeGreaterThan(10); expect(o.sortie.length, ou).toBe(1); expect(o.sortie[0], ou).toBeGreaterThan(95); expect(o.lit, ou).toBeLessThan(9);
  const c = w.objects.filter(q => q.model === 'cloche_petite'); expect(c.length).toBe(1); expect(w.player.hasHelmet).toBe(false); expect(w.player.visible).toBe(true); expect(w.player.anim).toBe(null); expect(loin(w.player.pos, LEVE), ou).toBeLessThan(2); expect(log).not.toContain('capture_ecrase');
};

describe('repris dans la chambre', { timeout: 120_000 }, () => {
  it('trois fois de suite, par tout le seuil', () => {
    for (const x of [270, 300, 336, 372]) {
      const p = partie(), { w, r, o } = p; for (let n = 0; n < 3; n++) {
        if (!w.player.hasHelmet) { r.walkTo(134, 1144, { near: 4 }); expect(r.use('casque')).toBe(true); r.until(() => !w.player.frozen && w.player.hasHelmet, 5); } r.until(() => p.oiseau().state === 'dort', 12); r.walkTo(214, 1140, { near: 8 }); r.walkTo(x, 1112, { near: 5 }); Object.assign(o, { touche: 0, sortie: [], lit: 0 }); for (let i = 0; i < 30 && !w.player.frozen; i++) r.walkTo(x, 1070, { near: 3, seconds: .1 });
        expect(w.player.frozen).toBe(true); const t = w.time; expect(r.until(() => !w.player.frozen, 30), `${x}`).toBe(true); expect(w.time - t).toBeLessThan(22); remis(p, `seuil ${x}, ${n}`); r.wait(.6);
      }
    }
  });
  it('où qu\'on soit quand il vient, même coincé entre deux meubles', () => {
    for (const [x, y] of [[40, 1150], [30, 1196], [92, 1130], [140, 1112], [206, 1200], [240, 1108], [330, 1170], [345, 1140], [350, 1196], [440, 1196], [440, 1172], [390, 1110]] as const) {
      const p = partie(), { w, r, o } = p; (w as unknown as { hero: { teleport(at: Vec2): void } }).hero.teleport({ x, y }); const v = w.watchers.find(q => q.id === 'voisin')!; r.wait(.1); o.sauts.length = 0; o.pres.length = 0; v.state = 'ecoute'; v.anim = 'listen'; if (!r.until(() => w.player.frozen && p.oiseau().state === 'script', 6)) { v.state = 'ecoute'; r.until(() => w.player.frozen, 6); } if (!w.player.frozen) continue;
      expect(r.until(() => !w.player.frozen, 30), `${x} ${y}`).toBe(true); remis(p, `${x} ${y}`);
    }
  });
  it('la première nuit, on se lève dès qu\'on peut, il est déjà loin', () => {
    const { w, r, input, o } = partie('reveil', {}); input.injectMove({ x: 1, y: .2 }); expect(r.until(() => !w.player.frozen, 30)).toBe(true); input.injectMove({ x: 0, y: 0 }); expect(o.pres).toEqual([]); expect(o.sortie[0]).toBeGreaterThan(95);
  });
});
