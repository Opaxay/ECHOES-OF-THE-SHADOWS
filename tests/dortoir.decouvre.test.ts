/** Il n'y a personne dans le lit : il vient dans ton dos. Qui se fige n'est jamais pris ; un pas de trop le fait venir, le suivant nous ramène au début de l'allée ; et l'allée reste faisable, sans que la scène revienne. */
import { describe, expect, it } from 'vitest';
import { MODELS } from '../src/art/models/index';
import { createInput } from '../src/input/input';
import dortoir from '../src/levels/dortoir';
import { PLAN as P } from '../src/levels/dortoir.room';
import { createWorld } from '../src/world/index';
import { quietAudio } from '../src/world/quiet';
import { Robot } from '../src/world/robot';
import { dormeur } from './dortoir.robot';

function partie(flags: Record<string, number> = {}, point = 'nef') {
  const log: string[] = [], input = createInput(), w = createWorld({ audio: quietAudio(log), input, models: MODELS, neuf: () => dortoir(), onSave: () => {}, onGoto: () => {} }); w.enter(dortoir(), point, { bag: [], grace: 0, flags: { dortoir_cloche: 1, dortoir_lit: 2, vu_cape: 1, ...flags }, journal: [], playSeconds: 0 });
  const o = { pris: 0, gestes: new Set<string>() }, v = () => w.watchers.find(q => q.id === 'oiseau')!; let avale = false;
  const r = new Robot({ world: w, input, step: () => { input.update(); w.step(); const a = w.watchers.some(q => q.anim === 'avale'); if (a && !avale) o.pris++; avale = a; const q = v(); if (!q) return; o.gestes.add(q.anim); } });
  const jusque = (clip: string, t = 0, s = 30) => r.until(() => v().anim === clip && v().animTime >= t, s), marcher = (x: number, y: number) => { input.injectMove({ x, y }); }, rentre = () => r.until(() => v().anim === 'chevet_veille' && Math.hypot(v().pos.x - P.chevet.x, v().pos.y - P.chevet.y) < 1, 40);
  return { w, r, o, log, v, d: dormeur(r, w, input), jusque, marcher, rentre };
}
/** Au bord des dormeurs, immobile, jusqu'à ce qu'il écoute au seuil. */
const auSeuil = (p: ReturnType<typeof partie>, y = 985) => { p.r.walkTo(262, y, { near: 4, seconds: 3 }); expect(p.jusque('decouvre_tient')).toBe(true); expect(p.w.flags.vu_decouvre).toBe(1); };
const SCENE = ['chevet_vide', 'decouvre_arrive', 'decouvre_appelle', 'decouvre_tient', 'decouvre_rentre'];

describe('il n\'y a personne dans le lit : dans ton dos', { timeout: 120_000 }, () => {
  it('qui ne marche que pendant l\'heure voit tout et passe', () => {
    const { o, d, w, rentre } = partie(); expect(d.nef()).toBe(true); expect(o.pris).toBe(0); for (const c of SCENE) expect([...o.gestes], c).toContain(c); expect(rentre()).toBe(true); expect(w.flags.dortoir_lit).toBe(2); expect(w.camera.focus).toBe(null); expect(w.lights.some(l => l.id === 'appel' || l.id === 'ciel_dos')).toBe(false);
  });
  it('immobile, à quelques pas ou sur son chemin, on n\'est jamais pris, et il rentre', () => {
    for (const [x, y] of [[262, 985], [300, 1046], [240, 1000]] as const) { const { o, r, w, rentre, jusque } = partie(); r.walkTo(x, y, { near: 3, seconds: 3 }); expect(jusque('decouvre_tient'), `${y}`).toBe(true); expect(rentre(), `${y}`).toBe(true); expect(o.pris).toBe(0); expect(w.player.frozen).toBe(false); expect(w.watchers.find(q => q.id === 'oiseau')!.vue ?? null).toBe(null); }
  });
  it('celui qui n\'a pas encore vu la cape l\'apprend d\'abord ; il cherche encore dans le lit, puis il vient', () => {
    const { w, r, o, v, rentre, jusque } = partie({ vu_cape: 0 }); r.walkTo(280, 950, { near: 3, seconds: 4 }); expect(r.until(() => !!w.flags.vu_cape, 12)).toBe(true); expect(v().anim).toBe('chevet_vide'); expect(r.until(() => !w.player.frozen, 14)).toBe(true); r.wait(3); expect(v().anim).toBe('chevet_vide'); expect(w.flags.vu_decouvre ?? 0).toBe(0);
    r.until(() => w.watchers.some(q => q.anim === 'salue'), 8); r.wait(.3); r.walkTo(260, 850, { near: 3, seconds: 1.3 }); expect(jusque('decouvre_tient')).toBe(true); expect(rentre()).toBe(true); expect(o.pris).toBe(0);
  });
  it('on l\'entend avant qu\'il écoute : l\'étoffe, la petite note seule, ses pas, son coup', () => {
    const { log, r, jusque } = partie(); r.walkTo(262, 985, { near: 4, seconds: 3 }); const n = log.length; expect(jusque('chevet_vide', 3.6)).toBe(true); expect(log.slice(0).join('\n')).toMatch(/sheet_off/); expect(log.join('\n')).toMatch(/bell/); expect(jusque('decouvre_arrive')).toBe(true); expect(log.slice(n).filter(s => /watcher_step/.test(s)).length).toBeGreaterThan(3); expect(log.slice(n).some(s => /watcher_toll/.test(s))).toBe(false); expect(jusque('decouvre_tient')).toBe(true); expect(log.slice(n).some(s => /watcher_toll/.test(s))).toBe(true);
  });
  it('un pas de trop le fait venir, et ne nous prend pas ; on se fige, il repart', () => {
    const p = partie(), { r, v, o, marcher, rentre, jusque } = p; auSeuil(p, 940); r.until(() => p.w.watchers.every(q => q.anim !== 'salue'), 4); const y = v().pos.y; marcher(0, -1); r.wait(.45); marcher(0, 0);
    expect(jusque('decouvre_part', 0, 3)).toBe(true); expect(r.until(() => v().anim === 'decouvre_arrive', 6)).toBe(true); r.wait(1); expect(v().pos.y).toBeLessThan(y - 50); expect(rentre()).toBe(true); expect(o.pris).toBe(0);
  });
  it('un pas glissé sous la cape, à distance, il ne l\'entend pas', () => { const p = partie(), { r, o, marcher } = p; auSeuil(p, 940); r.press('veil', true); marcher(0, -1); r.wait(.8); marcher(0, 0); r.press('veil', false); r.wait(.5); expect([...o.gestes]).not.toContain('decouvre_part'); expect(o.pris).toBe(0); });
  it('qui continue est pris, sans brutalité, et recommence au début de l\'allée ; elle reste faisable et la scène ne revient pas', () => {
    const p = partie(), { w, r, o, log, d, marcher } = p; auSeuil(p, 1040); /* trop loin des dormeurs pour qu'ils y soient pour quelque chose */ const avant = w.level; let t = 0, va = -1; while (!o.pris && t < 12) { va = w.player.pos.y < 1024 ? 1 : w.player.pos.y > 1056 ? -1 : va; marcher(0, va); r.wait(.1); t += .1; } marcher(0, 0); expect(o.pris).toBe(1); expect(t, 'prévenu avant').toBeGreaterThan(1.2);
    expect(r.until(() => w.level !== avant && !w.player.frozen && w.post.fade < .1, 14)).toBe(true); expect(log.some(s => /capture_ecrase/.test(s))).toBe(false); expect(w.checkpointId).toBe('nef'); expect(Math.hypot(w.player.pos.x - 300, w.player.pos.y - 1062)).toBeLessThan(4); expect(w.flags.vu_decouvre).toBe(1); d.clochette(); /* elle est à nos pieds, comme après toute prise */ expect(w.player.hasHelmet).toBe(true);
    o.gestes.clear(); expect(d.nef()).toBe(true); expect([...o.gestes].filter(c => c.startsWith('decouvre'))).toEqual([]); expect(o.pris).toBe(1);
  });
});
