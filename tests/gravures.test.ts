/** La marque d'un souvenir : une blessure du mur, à chaque endroit la sienne ; l'encre y entre quand le sort la touche, elle est comblée quand il est vu ; elle ne bouge jamais. Et plus aucune plume ne marque un mur. */
import { existsSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { MODELS } from '../src/art/models/index';
import type { Vec2 } from '../src/core/types';
import { createInput } from '../src/input/input';
import type { EchoScene, GravureAt, Level } from '../src/levels/api';
import puits from '../src/levels/puits';
import { dernierSoir, type Regie } from '../src/levels/salle.echos';
import { inPoly } from '../src/world/geom';
import { imageGravure } from '../src/world/gravures';
import { MARQUES, type Marque } from '../src/world/marques';
import { createWorld } from '../src/world/index';
import { quietAudio } from '../src/world/quiet';
import { Robot } from '../src/world/robot';
import { LIEUX } from '../tools/allures';
import { loadPng } from '../tools/paint/kit';

function dans(level: Level, point: string, flags: Record<string, number> = {}) {
  const input = createInput(), w = createWorld({ audio: quietAudio([]), input, models: MODELS }); w.enter(level, point, { bag: [], grace: 0, flags, journal: [], playSeconds: 0 });
  return { w, r: new Robot({ world: w, input, step: () => { input.update(); w.step(); } }) };
}
const AVEC = Object.keys(LIEUX).filter(l => { const n = LIEUX[l]!.make(); return n.echoes.length || n.gravures; });

describe('la gravure', { timeout: 90_000 }, () => {
  it('creuse, puis l\'encre y entre à la cloche, puis comblée ; jamais elle ne bouge', () => {
    const { w, r } = dans(puits(), 'ami'), g = w.gravures; r.wait(1); expect(g.etat('balle')).toBe('creuse'); expect(g.etat('echelle')).toBe('creuse'); w.player.hasBell = true;
    const d = g.de('balle')!.s, la = [d.x, d.y, d.z], fixe = () => { expect([d.x, d.y, d.z]).toEqual(la); expect(d.alpha ?? 1).toBe(1); expect(w.gravures.sprites).toContain(d); }, vide = imageGravure('rebonds', 'creuse', 'creuse', 16);
    r.tap('bell'); expect(g.etat('balle')).toBe('creuse'); expect(r.until(() => { fixe(); return g.etat('balle') === 'encre'; }, 3)).toBe(true); expect(w.inEcho).toBe(true); expect(g.etat('echelle')).toBe('creuse');
    r.wait(2); expect(d.frame).not.toBe(vide); expect(r.until(() => { fixe(); return !w.inEcho; }, 60)).toBe(true); r.wait(4); fixe(); expect(g.etat('balle')).toBe('comblee'); expect(d.frame).toBe(imageGravure('rebonds', 'comblee', 'comblee', 16)); expect(g.etat('echelle')).toBe('creuse');
    // revu, il ne la rouvre pas
    r.tap('bell'); expect(r.until(() => w.inEcho, 3)).toBe(true); r.wait(2); expect(g.etat('balle')).toBe('comblee');
  });
  it('un souvenir quitté avant la fin la laisse comme avant', () => {
    const { w, r } = dans(puits(), 'ami'); r.wait(1); const d = w.gravures.de('balle')!.s, creuse = (f: typeof d.frame) => { const a = f.surface.albedo.data, b = imageGravure('rebonds', 'creuse', 'creuse', 16).surface.albedo.data; return a.every((v, i) => v === b[i]); }; expect(creuse(d.frame)).toBe(true); w.player.hasBell = true; r.tap('bell'); expect(r.until(() => w.gravures.etat('balle') === 'encre', 3)).toBe(true); r.wait(2); w.leaveEcho(); r.wait(3);
    expect(w.gravures.etat('balle')).toBe('creuse'); expect(creuse(d.frame)).toBe(true); expect(w.flags.echo_balle).toBeUndefined();
  });
  it('déjà vu en entrant : elle est là, comblée', () => { const { w, r } = dans(puits(), 'ami', { echo_balle: 1 }); r.wait(.1); expect(w.gravures.etat('balle')).toBe('comblee'); expect(w.gravures.etat('echelle')).toBe('creuse'); });
  it('chaque marque a son dessin, et ses trois états se distinguent', () => {
    const vues = new Set<string>(); for (const m of Object.keys(MARQUES) as Marque[]) {
      const lu = (['creuse', 'encre', 'comblee'] as const).map(e => imageGravure(m, e, e, 16).surface.albedo.data), n = lu[0]!.filter((v, i) => i % 4 === 3 && v > 0).length; expect(n, m).toBeGreaterThan(70); expect(n, m).toBeLessThan(620); vues.add(lu[0]!.join()); expect(Math.min(...lu[0]!.filter((v, i) => i % 4 === 0 && lu[0]![i + 3]!)), `${m} : un vrai creux`).toBeLessThan(30);
      const moy = (d: Uint8ClampedArray, c: number) => { let s = 0, k = 0; for (let i = 0; i < d.length; i += 4) if (d[i + 3]) { s += d[i + c]!; k++; } return s / k; };
      expect(moy(lu[1]!, 1), m).toBeGreaterThan(50); expect(moy(lu[0]!, 1)).toBe(0); expect(moy(lu[2]!, 2), m).toBeGreaterThan(40); expect(moy(lu[0]!, 0)).toBeLessThan(moy(lu[2]!, 0));
    } expect(vues.size).toBe(Object.keys(MARQUES).length);
  });
  it('jamais deux fois la même : chaque souvenir a sa marque à lui', () => {
    const l = AVEC.flatMap(n => { const q = LIEUX[n]!.make(); return [...q.echoes.flatMap(e => e.gravure ? [e.gravure.m] : []), ...(q.gravures ?? []).map(g => g.m)]; }); l.push(dernierSoir({} as Regie).gravure!.m); expect(new Set(l).size).toBe(l.length); expect(l.length).toBeGreaterThan(17);
  });
  it('au fond, quelque chose luit ; un peu plus quand il approche avec la cloche, et plus rien une fois comblée', () => {
    const { w, r } = dans(puits(), 'ami'), clair = () => { const d = w.gravures.de('balle')!.s.frame.surface.mat.data; let s = 0; for (let i = 0; i < d.length; i += 4) s += d[i]!; return s; }; w.player.hasBell = true; r.wait(3); const pres = clair(), e = w.level.echoes.find(q => q.id === 'balle')!; expect(pres).toBeGreaterThan(0); w.player.pos.x = e.at.x + e.r * 2.5; r.wait(4); const loin = clair(); expect(loin).toBeGreaterThan(0); expect(loin).toBeLessThan(pres); w.flags.echo_balle = 1; r.wait(4); expect(clair()).toBe(0);
  });
  it('le théâtre : au-dessus de la porte peinte, et pas avant l\'heure ; après, elle y reste', () => {
    expect(LIEUX.salle!.make().gravures).toEqual([]); for (const point of ['soir', 'deux']) { const { w } = dans(LIEUX.salle!.make(), point); expect(w.level.gravures, point).toEqual([dernierSoir({} as Regie).gravure]); }
  });
  for (const lieu of AVEC) it(`${lieu} : sur un vrai pan de mur, et sonner devant elle réveille le bon souvenir`, () => {
    const { w, r } = dans(LIEUX[lieu]!.make(), 'start'), l = w.level; r.step(2); const geo = loadPng(`public/${l.room.art.geo}`), toutes: [GravureAt, EchoScene | null][] = [...(l.gravures ?? []).map((g): [GravureAt, null] => [g, null]), ...l.echoes.map((e): [GravureAt, EchoScene] => { expect(e.gravure, e.id).toBeTruthy(); expect('plume' in e).toBe(false); return [e.gravure!, e]; })];
    for (const [g, e] of toutes) {
      let bon = 0, tout = 0; const f = imageGravure(g.m, 'creuse', 'creuse', 16), c = f.surface.albedo;
      for (let y = -f.ay; y < c.h - f.ay; y++) for (let x = -f.ax; x < c.w - f.ax; x++) { if (!c.data[((y + f.ay) * c.w + x + f.ax) * 4 + 3]) continue; const X = Math.round(g.x + x), Y = Math.round(g.y - g.z + y), i = (Y * geo.w + X) * 4; tout++; if (geo.data[i + 3]! > 200 && geo.data[i + 1]! < 200 && Math.abs(Y + geo.data[i + 2]! - g.y) <= 12) bon++; }
      expect(bon / tout, `${e?.id ?? 'signe'} : du mur, et rien d'autre`).toBeGreaterThan(.9);
      if (!e || e.r <= 0) continue;
      const choisi = (p: Vec2) => l.echoes.filter(s => Math.hypot(s.at.x - p.x, s.at.y - p.y) <= s.r).sort((a, b) => Math.hypot(a.at.x - p.x, a.at.y - p.y) - Math.hypot(b.at.x - p.x, b.at.y - p.y))[0]?.id;
      const devant = Array.from({ length: 90 }, (_, i) => ({ x: g.x, y: g.y + 8 + i })).filter(p => !w.room.solids.some(s => inPoly(s, p.x, p.y))).slice(0, 30); expect(devant.length, `${e.id} : on peut se tenir devant`).toBe(30); expect(devant.filter(p => choisi(p) === e.id).length, e.id).toBeGreaterThan(20);
    }
  });
  it('deux lieux n\'ont jamais le même souvenir : vu dans l\'un, il passerait pour vu dans l\'autre', () => { const ids = AVEC.flatMap(l => LIEUX[l]!.make().echoes.map(e => e.id)); expect(ids.filter((id, i) => ids.indexOf(id) !== i)).toEqual([]); });
  it('plus aucune plume ne marque un mur', () => { expect(existsSync('src/world/plumes.ts')).toBe(false); for (const l of AVEC) for (const e of LIEUX[l]!.make().echoes) expect('plume' in e).toBe(false); });
});
