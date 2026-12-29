/** Le souvenir de la salle, joué dans la vraie salle : sa durée, et ses deux bords, qui sont l'image d'aujourd'hui. */
import { beforeAll, describe, expect, it } from 'vitest';
import type { Puppet } from '../src/core/types';
import { MODELS } from '../src/art/models/index';
import { chargerPublic } from '../src/art/public';
import { createInput } from '../src/input/input';
import salle from '../src/levels/salle';
import { LA_BAS } from '../src/levels/salle.echos.decor';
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
  it('dix-huit secondes au plus, et la dernière image est la première d\'aujourd\'hui', async () => {
    const { w, r, log } = await start(), force = w.lamps[0]!.intensity, cam = { ...w.cameraPos };
    const rendu = () => ({ portee: w.room.reach, reflet: w.lights.find(l => l.id === 'reflet')!.radius, chandelle: w.lights.find(l => l.id === 'chandelle')!.intensity, portant: w.objects.find(o => o.model === 'porte_habit')!.trame, ombre: w.objects.find(o => o.model === 'porte_habit')!.castsShadow, bornes: w.camera.bounds, tenu: w.player.frozen, ecran: w.screen('s_labas'), dessins: w.extraSprites.length }), avant = rendu(); r.ring(); expect(r.until(() => w.puppets.has('s_homme'), 4)).toBe(true); const t0 = w.time, poses = new Set<string>();
    let fin: ReturnType<typeof image> | null = null, ecart = 9, noir = 0, cadre = { x: 0, y: 0 };
    while (w.inEcho && w.time - t0 < 40) { const a = w.puppets.get('s_homme'), b = w.puppets.get('homme')!; if (a) { poses.add(a.anim); fin = image(a); ecart = a.animTime - b.animTime; cadre = { ...w.cameraPos }; } if (w.lamps[0]!.intensity === 0) noir++;
      // notre lanterne n'atteint pas la toile (à plus de 70 px d'elle), sinon on ne verrait pas la nuit la gagner ; et ses affaires, il les porte
      if (w.time - t0 > 2 && w.time - t0 < 16) { expect(w.room.reach!).toBeLessThan(70); expect(rendu().portant! * .62).toBeGreaterThan(.99); } r.step(); }
    expect(rendu()).toEqual(avant); expect(w.time - t0).toBeLessThan(19.4);
    // il n'a qu'une chose à dire : il attend
    expect([...poses]).toEqual(['bras_ouverts']); const b = w.puppets.get('homme')!; expect(image(b)).toEqual(fin); expect(b.alpha).toBe(1); expect(Math.abs(ecart)).toBeLessThan(.05); expect(b.animTime).toBeGreaterThan(2.4);
    // le cadre est revenu au pixel, sa petite lampe s'est éteinte un temps, puis tout est rendu
    expect(Math.abs(cadre.y - cam.y)).toBeLessThan(1); expect(noir).toBeGreaterThan(30); expect(w.lamps[0]!.intensity).toBe(force); expect(w.puppets.has('s_homme')).toBe(false);
    const n = (id: string) => log.filter(l => l.startsWith(id)).length; expect(n('air_conte')).toBe(1); expect(n('note_finale')).toBe(0); expect(n('knock_loud')).toBe(3);
  });
  it('la lampe éclaire la place vide, on frappe, elle s\'en va par la gauche et la nuit gagne la toile', async () => {
    const { w, r, log } = await start(); r.ring(); expect(r.until(() => w.puppets.has('s_lampe'), 4)).toBe(true); const l = w.puppets.get('s_lampe')!, h = w.puppets.get('s_homme')!, G = SALLE_GEO, feu = w.lights.find(q => q.id === 's_feu')!, x: number[] = [], creux = () => w.extraSprites.find(q => q.frame.surface.albedo.w === 60 && q.frame.surface.albedo.h === 60); let coups = -1; expect([...w.puppets.keys()].indexOf('s_lampe')).toBeLessThan([...w.puppets.keys()].indexOf('s_homme'));
    while (l.screenId === 'ecran') { r.step(); if (coups < 0 && log.some(q => q.startsWith('knock_loud'))) { coups = x.length; expect(feu.intensity, 'la lampe est là').toBeGreaterThan(.3); const v = creux()!; expect(v.alpha, 'une place est gardée, à sa taille').toBeGreaterThan(.95); expect(v.x).toBeGreaterThan(h.x + 50); expect(v.x).toBeLessThan(l.x - 20); expect(w.puppets.has('s_petit')).toBe(false); expect(feu.pos.x).toBeGreaterThan(h.x + 60); } x.push(l.x); if (l.screenId === 'ecran') expect(w.puppets.has('s_petit')).toBe(false); }
    expect(creux()!.alpha, 'elle s\'en va avec la lampe').toBe(0);
    expect(coups / 60, 'la première idée tient en trois secondes').toBeLessThan(3.6); expect(x.at(-2)!, 'elle est sortie de la toile').toBeLessThan(G.toile.x0 - 20); expect(x.slice(coups).filter((v, i, t) => i && v > t[i - 1]! + .01).length, 'elle ne revient pas').toBeLessThan(2);
  });
  it('de l\'autre côté du mur, le petit tend les bras ; elle s\'arrête devant lui, et repart sans lui ; alors il s\'assoit', async () => {
    const { w, r } = await start(); r.ring(); expect(r.until(() => w.puppets.has('s_petit'), 12)).toBe(true); const l = w.puppets.get('s_lampe')!, e = w.puppets.get('s_petit')!, x0 = e.x; let pres = 0;
    // la vue y est d'un coup, le héros ne bouge pas pendant qu'on ne le voit plus
    r.step(); expect(w.cameraPos.x).toBe(LA_BAS.x); expect(w.cameraPos.y).toBe(LA_BAS.y); expect(w.player.frozen).toBe(true); expect(e.forme).toBe(1);
    const poses = new Set<string>(); while (w.puppets.has('s_petit')) { poses.add(e.anim); if (l.alpha > .1) expect(e.anim).toBe('bras_ouverts'); expect(e.x).toBe(x0); if (l.x > e.x && l.x < e.x + 44) pres++; r.step(); if (w.puppets.has('s_petit')) expect(w.puppets.get('s_homme')!.x).toBeLessThan(LA_BAS.x); }
    // il finit assis sur sa croix : c'est ainsi qu'on l'y retrouve, dans les coulisses
    expect([...poses]).toEqual(['bras_ouverts', 's_assoit_seul']); expect(pres / 60).toBeGreaterThan(1); expect(l.alpha).toBe(0); expect(l.x).toBeLessThan(e.x - 120); r.step(); expect(w.player.frozen).toBe(false); expect(w.cameraPos.x).toBe(0);
  });
  it('quitté n\'importe quand, il rend tout ce qu\'il avait pris', async () => {
    for (const s of [.5, 2.5, 5, 9, 12, 14, 17.4]) { const { w, r } = await start(), force = w.lamps[0]!.intensity, portee = w.room.reach, bornes = w.camera.bounds; r.ring(); r.until(() => w.puppets.has('s_homme'), 4); r.wait(s); expect(w.inEcho).toBe(true); w.leaveEcho(); r.wait(1.5); expect(w.room.reach, `${s}`).toBe(portee); expect(w.objects.find(o => o.model === 'porte_habit')!.trame).toBeUndefined(); for (const id of ['s_homme', 's_lampe', 's_petit']) expect(w.puppets.has(id), `${s}`).toBe(false); expect(w.lights.some(q => q.id.startsWith('s_'))).toBe(false); expect(w.lamps[0]!.intensity).toBe(force); expect(w.puppets.get('homme')!.alpha, `${s}`).toBe(1); expect(w.camera.bounds).toBe(bornes); expect(w.cameraPos.x).toBe(0); expect(w.player.frozen).toBe(false); expect(w.screen('s_labas')).toBeNull(); }
  });
});
