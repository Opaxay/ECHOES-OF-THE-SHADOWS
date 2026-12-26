/** La porte vue de dehors, puis la maison : jouées par de vraies entrées, dans l'ordre et de travers. On n'y reste jamais bloqué, et rien n'y est puni. */
import { describe, expect, it } from 'vitest';
import { MODELS } from '../src/art/models/index';
import type { ItemId } from '../src/core/types';
import { createInput } from '../src/input/input';
import foyer from '../src/levels/foyer';
import { PLAN as P } from '../src/levels/foyer.room';
import seuil from '../src/levels/seuil';
import { PORTE_X } from '../src/levels/seuil.dessins';
import { PLAN as S, SEUIL } from '../src/levels/seuil.room';
import { createWorld } from '../src/world/index';
import { quietAudio } from '../src/world/quiet';
import { Robot } from '../src/world/robot';
import { OBJETS } from '../src/world/traces';

type Flags = Record<string, number>;
const PORTE = { x: P.porte, y: P.nord + 26 };
function start(point = 'start', o: { bag?: ItemId[]; flags?: Flags; grace?: number; traces?: Record<string, number[]> } = {}) {
  const sons: string[] = [], gone: string[] = [], points: string[] = [], silences: (number | null)[] = [], airs: string[] = [], input = createInput();
  const audio = { ...quietAudio(), sfx: (id: string) => { sons.push(id); }, hush: (h: { depth?: number } | null) => { silences.push(h ? h.depth ?? 1 : null); }, place: (id: string) => { airs.push(id); } } as unknown as ReturnType<typeof quietAudio>;
  const w = createWorld({ audio, input, models: MODELS, onGoto: (l, c) => { gone.push(`${l}:${c}`); }, onSave: d => { points.push(d.checkpoint); } });
  w.enter(foyer(), point, { bag: [0, 1, 2, 3].map(i => o.bag?.[i] ?? null), grace: o.grace ?? 0, flags: { ...o.flags }, journal: [], playSeconds: 0, traces: o.traces ?? {} } as never);
  const r = new Robot({ world: w, input, step: () => { input.update(); w.step(); audio.update(1 / 60); } }); r.step(2);
  const n = (id: string) => sons.filter(s => s === id).length, libre = (s = 12) => r.until(() => !w.player.frozen, s);
  const devant = () => { r.walkTo(PORTE.x, PORTE.y, { near: 5 }); r.until(() => w.hotspots.some(h => h.id === 'porte' && h.enabled), 12); };
  /** frapper deux, puis deux, `ecart` s plus tard ; null : il ne refait rien */
  const frapper = (ecart: number | null = 1.6) => { devant(); r.use('porte'); if (ecart !== null) { r.wait(ecart); r.press('use', true); r.step(2); r.press('use', false); } expect(r.until(() => n('door_push') > 0, 25), 'elle pousse').toBe(true); expect(libre(), 'il est libre de rester ou non').toBe(true); };
  const rester = () => { input.injectMove({ x: 0, y: 0 }); expect(r.until(() => points.includes('ouverte'), 110), 'elle ouvre').toBe(true); expect(libre()).toBe(true); };
  const entrer = () => { r.walkTo(P.porte, P.nord + 22, { near: 4 }); input.injectMove({ x: 0, y: -1 }); const ok = r.until(() => points.includes('dedans'), 20); input.injectMove({ x: 0, y: 0 }); expect(ok, 'il entre').toBe(true); expect(libre()).toBe(true); };
  const volets = () => { r.walkTo(S.volets.x0 + 10, S.mur + 22, { near: 6 }); r.use('volets'); expect(r.until(() => points.includes('volets') && !w.player.frozen, 40), 'les volets').toBe(true); };
  const trappe = () => { r.walkTo(309, 302, { near: 6 }); r.use('trappe'); expect(r.until(() => points.includes('trappe') && !w.player.frozen, 60), 'la trappe').toBe(true); };
  const descendre = () => { r.walkTo(309, 300, { near: 5 }); input.injectMove({ x: 0, y: -1 }); const ok = r.until(() => gone.length > 0, 12); input.injectMove({ x: 0, y: 0 }); return ok; };
  return { w, r, input, sons, gone, points, silences, airs, n, libre, devant, frapper, rester, entrer, volets, trappe, descendre };
}
const PARTIES: Record<string, { flags: Flags; grace: number }> = {
  'rien joué': { flags: {}, grace: 0 }, 'tout tenu': { flags: { seuil: 1, rue: 1, puits_chien: 1 }, grace: .9 }, 'tout perdu': { flags: { seuil: -1, seuil_bois: 1, rue: -1, puits_chien: -1 }, grace: -.9 }, 'elle a fui, la porte est restée close': { flags: { seuil_fuite: 1 }, grace: -.3 },
};

describe('le foyer', { timeout: 120_000 }, () => {
  for (const [nom, o] of Object.entries(PARTIES)) it(`d'un bout à l'autre : ${nom}`, () => {
    const p = start('start', { ...o, bag: ['pot'] }), { w } = p; expect(w.player.bag.every(b => !b)).toBe(true); expect(w.carriedSun).toBeTruthy();
    p.frapper(); expect(p.n('knock')).toBe(4); p.rester(); expect(p.n('door_push')).toBe((o.flags.seuil ?? 0) < 0 ? 4 : 3); expect(p.silences).toContain(1); expect(w.puppets.has('elle')).toBe(false);
    p.entrer(); expect(w.lantern.carried).toBe(true); expect(w.player.pos.y).toBeLessThan(S.y1); expect(p.airs).toEqual(['foyer', 'foyer/maison']); expect(p.silences.at(-1)).toBeNull(); p.r.wait(20); expect(w.puppets.get('mere')!.anim).toBe('caresse'); expect(w.puppets.get('mere')!.x).toBeCloseTo(S.place.x + 17, 0);
    p.volets(); expect(p.silences.at(-1)).toBeNull(); expect(p.gone).toEqual([]); p.trappe(); expect(p.descendre()).toBe(true); expect(p.gone).toEqual(['fond:start']); expect(p.points).toEqual(['ouverte', 'dedans', 'volets', 'trappe']); expect(w.grace).toBeCloseTo(o.grace);
  });
  for (const e of [.05, .2, .7, 3, null]) it(`tous les rythmes : ${e ?? 'un seul geste'}`, () => { const p = start(); p.frapper(e); expect(p.n('knock')).toBe(4); p.rester(); });
  it('appuyer sans arrêt ne casse rien, et ne presse rien', () => {
    const p = start(), { r, w } = p; p.devant(); for (let i = 0; i < 400; i++) { r.press('use', i % 8 < 3); r.step(1); } r.press('use', false); expect(p.n('knock')).toBeLessThanOrEqual(4); expect(r.until(() => p.n('door_push') > 0 && !w.player.frozen, 25)).toBe(true); p.rester();
  });
  it('il pousse, il s\'en va, il revient, il reprend sa lampe : rien n\'est perdu, elle attend', () => {
    const p = start(), { r, w, input } = p; p.frapper(); input.injectMove({ x: 0, y: -1 }); r.wait(9); input.injectMove({ x: 0, y: 0 }); expect(p.n('door_push')).toBeGreaterThan(2); expect(p.points).not.toContain('ouverte');
    r.walkTo(150, P.nord + 40, { near: 6 }); r.wait(14); expect(p.points).not.toContain('ouverte'); expect(w.puppets.get('nous')!.alpha).toBe(0); expect(w.ownShadow).toBe(1); r.walkTo(w.lantern.pos.x - 12, w.lantern.pos.y, { near: 5 }); expect(r.takeLantern()).toBe(true);
    r.walkTo(P.porte - 20, P.nord + 20, { near: 5 }); r.wait(1.5); expect(w.puppets.get('nous')!.alpha).toBe(1); p.rester(); p.entrer();
  });
  it('la lampe oubliée dehors, il retourne la chercher de lui-même ; oubliée dedans, il ne descend pas sans elle', () => {
    const p = start('ouverte'), { r, w } = p; r.walkTo(120, P.nord + 40, { near: 6 }); expect(r.putLantern(130, P.nord + 44)).toBeLessThan(8); r.wait(.4); expect(w.lantern.carried).toBe(false); p.entrer(); expect(w.lantern.carried).toBe(true);
    r.walkTo(640, 260, { near: 6 }); r.putLantern(630, 268); r.wait(.4); expect(w.lantern.carried).toBe(false); p.trappe(); expect(p.descendre()).toBe(false); expect(p.gone).toEqual([]); r.walkTo(642, 270, { near: 6 }); expect(r.takeLantern()).toBe(true); expect(p.descendre()).toBe(true);
  });
  it('la trappe d\'abord : les volets s\'ouvrent tout seuls, et la même chose se joue', () => { const p = start('dedans'), { w } = p; p.libre(); p.trappe(); expect(p.points.filter(q => q !== 'dedans')).toEqual(['trappe']); expect(w.hotspots.find(h => h.id === 'volets')!.enabled).toBe(false); expect(p.n('shutter_open')).toBeGreaterThan(1); expect(p.descendre()).toBe(true); });
  for (const point of ['ouverte', 'dedans', 'volets', 'trappe']) it(`reprendre à « ${point} »`, () => {
    const p = start(point, { flags: { seuil: -1 }, grace: -.6 }), { w, r } = p; r.wait(2); expect(w.player.frozen).toBe(false); expect(w.lantern.carried && w.lantern.lit).toBe(true); if (point === 'ouverte') p.entrer(); if (point !== 'trappe') p.trappe(); r.wait(1); expect(p.descendre()).toBe(true); expect(p.gone).toEqual(['fond:start']);
  });
  it('ce qu\'on avait laissé dans la maison y est encore, à sa place, et ne se ramasse plus', () => {
    const i = (id: ItemId) => OBJETS.indexOf(id), p = start('dedans', { traces: { reste_seuil: [i('pot'), 600, 240, 0, 3, 0, i('balle'), 640, 250, 0, 0, 0, i('pot'), 520, 250, 0, 7, 1], pas_seuil: [309, 297, 380, 296, 470, 270, 560, 240, 700, 190] } }), { w } = p, pot = w.objects.filter(o => o.model === 'pot');
    expect(pot).toHaveLength(1); expect([pot[0]!.pos.x, pot[0]!.pos.y, pot[0]!.yaw, pot[0]!.flip]).toEqual([520, 250, 7, 1]); expect(w.objects.some(o => o.model === 'balle')).toBe(false); expect(w.objects.some(o => w.pickable(o))).toBe(false);
    const neuf = start('dedans'); expect(neuf.w.objects.map(o => o.model)).toEqual(expect.arrayContaining(['pot', 'bois_cerf', 'patere', 'panier'])); expect(start('dedans', { flags: { seuil_bois: 1 } }).w.objects.find(o => o.model === 'bois_cerf')!.pos.z).toBe(0);
  });
  it('en quittant la salle du premier épisode, ce qui traîne est noté ; on le retrouve ici', () => {
    const input = createInput(), audio = quietAudio(), gone: string[] = [], w = createWorld({ audio, input, models: MODELS, onGoto: (l, c) => { gone.push(`${l}:${c}`); }, onSave: () => {} }); w.enter(seuil(), 'ouverte', { bag: [null, null, null, null], grace: 0, flags: { seuil: 1 }, journal: [], playSeconds: 0, traces: {} } as never);
    const r = new Robot({ world: w, input, step: () => { input.update(); w.step(); audio.update(1 / 60); } }); r.wait(1); const la = w.objects.filter(o => OBJETS.includes(o.model as ItemId)).map(o => o.model as string); expect(la.length).toBeGreaterThan(0);
    r.walkTo(PORTE_X, S.mur + 18, { near: 4 }); input.injectMove({ x: 0, y: -1 }); r.until(() => gone.length > 0, 6); expect(gone).toEqual(['dehors:porte']); const t = w.traces.data.reste_seuil!; expect(t).toHaveLength(6 * la.length);
    const ici = start('dedans', { traces: { ...w.traces.data } }).w.objects.map(o => o.model as string); for (const id of la) expect(ici.includes(id)).toBe(!['balle', 'cerfvolant', 'manteau', 'chaise'].includes(id));
  });
  it('à la fenêtre rouverte, lever deux fois : on nous répond', () => { const p = start('volets'), { r, w } = p; r.wait(1.5); for (let i = 0; i < 2; i++) { r.press('raise', true); r.wait(.7); r.press('raise', false); r.wait(.5); } const l = w.lights.find(q => q.id === 'ville')!; let bas = 9; for (let i = 0; i < 150; i++) { r.step(1); bas = Math.min(bas, l.intensity); } expect(bas).toBeLessThan(.35); r.wait(2); expect(l.intensity).toBeGreaterThan(.7); });
  it('entre les deux mains, le jour de la porte : il s\'ouvre quand on ne pousse plus, il se pince dès qu\'on pousse, et c\'est grand ouvert qu\'elle cède', () => {
    const p = start(), { w, input, r } = p; p.frapper(); const fil = () => { const f = w.extraSprites.find(s => s.frame.surface.albedo.w === 9 && s.frame.surface.albedo.h === 69)!, a = f.frame.surface.albedo.data; let n = 0; for (let y = 30; y < 38; y++) n = Math.max(n, [...a.slice(y * 36, y * 36 + 36)].filter((v, i) => i % 4 === 3 && v).length); return f.alpha ? n : 0; }, x = (id: string) => w.puppets.get(id)!.x;
    expect(x('elle') - x('nous')).toBeGreaterThan(20); input.injectMove({ x: 0, y: 0 }); r.wait(2.6); const calme = fil(); expect(calme).toBeGreaterThan(1); input.injectMove({ x: 0, y: -1 }); r.wait(.5); expect(fil()).toBe(1); input.injectMove({ x: 0, y: 0 });
    let large = 0; expect(r.until(() => { const e = w.puppets.get('elle'); if (e?.anim === 'desserre_ouvre') large = Math.max(large, fil()); return p.points.includes('ouverte'); }, 110)).toBe(true); expect(large).toBeGreaterThan(calme + 1);
  });
  it('le théâtre, le lit, la niche : chacun répond, autant de fois qu\'on veut, et rend la main', () => {
    const p = start('dedans'), { w, r } = p; p.libre(); r.until(() => w.puppets.get('mere')!.anim === 'caresse', 20); const niche = () => w.findShape('pere_enfant', 'niche', { x: 382, y: 58, w: 32, h: 40 }), mere = () => w.puppets.get('mere')!;
    for (const [id, x, y, vu] of [['theatre', 208, 188, () => w.extraSprites.filter(s => s.y === S.theatre.y1 - 5).length === 2], ['lit', 107, 184, () => w.puppets.get('dormeur')?.anim === 's_allonge'], ['niche', 398, 176, () => !!niche() && mere().lookAt?.x === S.niche.x], ['theatre', 208, 188, () => w.extraSprites.filter(s => s.y === S.theatre.y1 - 5).length === 2]] as const) {
      const n = w.extraSprites.length, regard = mere().lookAt; r.walkTo(x, y, { near: 7 }); r.wait(.3); r.use(id); expect(r.until(vu, 8), id).toBe(true); expect(w.player.frozen, id).toBe(true); expect(p.libre(12), id).toBe(true); expect(w.extraSprites.length).toBe(n); expect(w.puppets.has('dormeur')).toBe(false); expect(mere().lookAt).toEqual(regard);
    }
    p.volets(); p.trappe(); expect(p.descendre()).toBe(true);
  });
  it('la salle est bien celle du premier épisode', () => { const w = start('dedans').w; expect(w.room.screens.slice(0, 2)).toEqual(SEUIL.screens); expect(w.room.solids.length).toBeGreaterThan(SEUIL.solids.length); });
});
