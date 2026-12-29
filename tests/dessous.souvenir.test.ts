/** Le souvenir de la salle, joué dans la vraie salle : sa durée, et ses deux bords, qui sont l'image d'aujourd'hui. */
import { beforeAll, describe, expect, it } from 'vitest';
import type { Puppet } from '../src/core/types';
import { MODELS } from '../src/art/models/index';
import { chargerPublic } from '../src/art/public';
import { createInput } from '../src/input/input';
import salle from '../src/levels/salle';
import { SALLE_GEO } from '../src/levels/salle.room';
import { createWorld } from '../src/world/index';
import { quietAudio } from '../src/world/quiet';
import { Robot } from '../src/world/robot';

async function start() {
  const log: string[] = [], input = createInput(), w = createWorld({ audio: quietAudio(log), input, models: MODELS });
  w.enter(salle(), 'soir', { bag: [], grace: 0, flags: { sl_v: 2, sl_etape: 2 }, journal: [], playSeconds: 0 }); await chargerPublic(); await Promise.resolve();
  const r = new Robot({ world: w, input, step: () => { input.update(); w.step(); } }); r.wait(1.5); return { w, r, log };
}
/** ce qui décide de chaque pixel d'une marionnette */
const image = (p: Puppet) => ({ kind: p.kind, x: p.x, z: p.z, scale: p.scale, facing: p.facing, anim: p.anim, screenId: p.screenId, penche: Math.abs(p.penche ?? 0) < .01, regard: p.lookAt });

describe('le souvenir de la salle', { timeout: 60_000 }, () => {
  beforeAll(async () => { await chargerPublic(); });
  it('vingt-huit secondes au plus, et la dernière image est la première d\'aujourd\'hui', async () => {
    const { w, r, log } = await start(), force = w.lamps[0]!.intensity, cam = { ...w.cameraPos }; r.ring(); expect(r.until(() => w.puppets.has('s_homme'), 4)).toBe(true); const t0 = w.time;
    const rendu = () => ({ portee: w.room.reach, reflet: w.lights.find(l => l.id === 'reflet')!.radius, portant: w.objects.find(o => o.model === 'porte_habit')!.trame, ombre: w.objects.find(o => o.model === 'porte_habit')!.castsShadow }), avant = rendu();
    let fin: ReturnType<typeof image> | null = null, ecart = 9, noir = 0, cadre = { x: 0, y: 0 };
    while (w.inEcho && w.time - t0 < 40) { const a = w.puppets.get('s_homme'), b = w.puppets.get('homme')!; if (a) { fin = image(a); ecart = a.animTime - b.animTime; cadre = { ...w.cameraPos }; } if (w.lamps[0]!.intensity === 0) noir++;
      // notre lanterne n'atteint pas la toile (à plus de 70 px d'elle), sinon on ne verrait pas la sienne baisser ; et ses affaires, il les porte
      if (w.time - t0 > 2 && w.time - t0 < 26) { expect(w.room.reach!).toBeLessThan(70); expect(rendu().portant! * .62).toBeGreaterThan(.99); } r.step(); }
    expect(rendu()).toEqual(avant);
    expect(w.time - t0).toBeLessThan(28.1); const b = w.puppets.get('homme')!; expect(image(b)).toEqual(fin); expect(b.alpha).toBe(1); expect(Math.abs(ecart)).toBeLessThan(.05); expect(b.animTime).toBeGreaterThan(2.4);
    // le cadre n'a pas bougé, la lampe s'est éteinte un temps, puis tout est rendu
    expect(Math.abs(cadre.y - cam.y)).toBeLessThan(1); expect(noir).toBeGreaterThan(30); expect(w.lamps[0]!.intensity).toBe(force); expect(w.puppets.has('s_homme')).toBe(false);
    const n = (id: string) => log.filter(l => l.startsWith(id)).length; expect(n('air_conte')).toBe(1); expect(n('note_finale')).toBe(0); expect(n('knock_loud')).toBe(2);
  });
  it('la lampe qui s\'en va se voit partir : elle éclaire la place vide, s\'arrête aux coups, revient d\'un pas, et quitte la toile par la gauche', async () => {
    const { w, r, log } = await start(); r.ring(); expect(r.until(() => w.puppets.has('s_lampe'), 4)).toBe(true); const l = w.puppets.get('s_lampe')!, t0 = w.time, G = SALLE_GEO, x: number[] = []; let coups = -1; expect([...w.puppets.keys()].indexOf('s_lampe')).toBeLessThan([...w.puppets.keys()].indexOf('s_homme'));
    while (w.time - t0 < 9.3) { r.step(); if (coups < 0 && log.some(q => q.startsWith('knock_loud'))) coups = x.length; x.push(l.x); if (Math.abs(w.time - t0 - 1.8) < .01) expect(w.lights.find(q => q.id === 's_rond')!.intensity).toBeGreaterThan(.8); }
    expect(Math.abs(x[0]! - G.croix.x)).toBeLessThan(26); expect(x[coups]!).toBeLessThan(x[0]! - 8); expect(Math.max(...x.slice(coups))).toBeGreaterThan(x[coups]! + 6); expect(x.at(-1)!).toBeLessThan(G.toile.x0 - 20); expect(l.alpha).toBe(0); expect(w.lights.find(q => q.id === 's_feu')!.intensity).toBe(0);
    w.leaveEcho(); r.wait(1.5); expect(w.lights.some(q => q.id === 's_feu' || q.id === 's_rond')).toBe(false); expect(w.puppets.has('s_lampe')).toBe(false);
  });
  it('quitté n\'importe quand, il rend tout ce qu\'il avait pris', async () => {
    for (const s of [.5, 5, 9, 15, 22, 27.2]) { const { w, r } = await start(), force = w.lamps[0]!.intensity, portee = w.room.reach; r.ring(); r.until(() => w.puppets.has('s_homme'), 4); r.wait(s); w.leaveEcho(); r.wait(1.5); expect(w.room.reach, `${s}`).toBe(portee); expect(w.objects.find(o => o.model === 'porte_habit')!.trame).toBeUndefined(); expect(w.puppets.has('s_homme'), `${s}`).toBe(false); expect(w.lamps[0]!.intensity).toBe(force); expect(w.puppets.get('homme')!.alpha, `${s}`).toBe(1); }
  });
});
