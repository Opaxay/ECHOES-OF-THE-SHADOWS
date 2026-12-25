import { describe, expect, it } from 'vitest';
import type { Flip, ItemId, Light, PlacedObject, PropId } from '../src/core/types';
import type { ShapeId } from '../src/levels/api';
import { MODELS } from '../src/art/models';
import { FONDEUR_FIGURE, FONDEUR_WALL, TAS_LAMP } from '../src/art/models/tas';
import { RAMPE } from '../src/art/models/theatre';
import { topAt } from '../src/world/items';
import { castMask, matchShape } from '../src/world/shadowmask';
import { Approche, flight, matchScene, onScreen, type SceneId } from '../src/world/shadowscene';

// Tout se joue devant un mur en y = 0. Objets : [modèle, x, y, z, cran, retournement] ; lampes : [x, y, z, portée].
type O = [model: ItemId | PropId, x: number, y: number, z?: number, yaw?: number, flip?: Flip]; type L = [x: number, y: number, z: number, r?: number];
let uid = 0;
const place = (l: O[]): PlacedObject[] => l.map(([model, x, y, z = 0, yaw = 0, flip = 0]) => ({ uid: ++uid, model, pos: { x, y, z }, yaw: (yaw + 16) % 16, flip, castsShadow: true, visible: true }));
const lamp = ([x, y, z, radius = 240]: L): Light => ({ id: 'l', pos: { x, y, z }, radius, color: [1, 1, 1], intensity: 1, flicker: 0, castsShadow: true });
const mask = (l: L, o: O[], rect = { x: -150, y: 0, w: 300, h: 150 }, cell = 2) => castMask({ light: lamp(l), objects: place(o), occluders: [], target: { kind: 'wall', y: 0, rect }, cell });
const sees = (shape: ShapeId, l: L, o: O[]) => matchShape(mask(l, o), shape, 2);
const scene = (id: SceneId, lamps: L[], o: O[]) => matchScene(id, { rect: { x: -150, y: 0, w: 300, h: 150 }, cell: 2, lamps: lamps.map((l, i) => ({ id: 'l' + i, mask: mask(l, o), flame: onScreen({ x: l[0], y: l[1], z: l[2] }, 0) })) });

describe('la robe sous le seau, à l\'oreille (z = 26)', () => {
  const E = (y = 38, z = 15, dx = 0, yaw = 0): O[] => [['habit', 0, y, z, yaw], ['seau', dx, y, z + 19, 0, 1]];
  it('le seau tient sur l\'épaule, même de travers', () => { for (const [x, y] of [[0, 0], [4, 0], [-4, 0], [0, 3], [0, -3]] as const) for (let yaw = 0; yaw < 16; yaw++) expect(topAt(MODELS, place([['habit', 0, 0, 0, yaw]])[0]!, x, y), `${x},${y} cran ${yaw}`).toBe(19); });
  it('lue de près, de loin, de côté, à tous les crans', () => {
    for (const l of [[0, 88, 26], [0, 128, 26], [40, 118, 26], [-40, 118, 26]] as L[]) expect(sees('petit_cloche', l, E()), JSON.stringify(l)).not.toBeNull();
    for (const o of [E(20, 0), E(28, 0), E(38, 15, 4), E(38, 15, -4), E(38, 15, 0, 5), E(38, 15, 0, 11)]) expect(sees('petit_cloche', [0, 110, 26], o), JSON.stringify(o)).not.toBeNull();
  });
  it.each([['robe seule', [['habit', 0, 38, 15]]], ['seau seul', [['seau', 0, 38, 15, 0, 1]]], ['seau debout dessus', [['habit', 0, 38, 15], ['seau', 0, 38, 34]]], ['robe sur le seau', [['seau', 0, 38, 15, 0, 1], ['habit', 0, 38, 33]]], ['seau à côté', [['habit', 0, 38, 15], ['seau', 24, 38, 0, 0, 1]]]] as [string, O[]][])
    ('refuse : %s', (_n, o) => { for (const l of [[0, 100, 26], [24, 118, 26]] as L[]) expect(sees('petit_cloche', l, o)).toBeNull(); });
  it('le chariot, assez avancé pour tenir dans la lumière', () => { for (const l of [[0, 110, 26], [40, 126, 26]] as L[]) expect(sees('ancien', l, [['chariot', 0, 28]])).not.toBeNull(); expect(sees('ancien', [0, 126, 26], [['chariot', 0, 98]])).toBeNull(); });
});

describe('le tas du fondeur', () => {
  const K = (TAS_LAMP.y + FONDEUR_WALL) / TAS_LAMP.y, foot = TAS_LAMP.x - TAS_LAMP.x * K;
  it('sa figure, à la seule place juste', () => {
    const off = (dx: number, dy: number) => { const m = mask([TAS_LAMP.x + dx, TAS_LAMP.y + FONDEUR_WALL + dy, 10], [['tas_fondeur', 0, FONDEUR_WALL]], { x: -40, y: 0, w: 60, h: 60 }, 1); let bad = 0; for (let r = 0; r < m.h; r++) for (let c = 0; c < m.w; c++) { const x = c - 39.5 - foot, z = r + .5, f = FONDEUR_FIGURE(x, z); if (f !== !!m.bits[r * m.w + c] && [-1.5, 0, 1.5].every(a => [-1.5, 0, 1.5].every(b => FONDEUR_FIGURE(x + a, Math.max(.5, z + b)) === f))) bad++; } return bad; };
    expect(off(0, 0)).toBeLessThan(8); for (const [dx, dy] of [[-24, 0], [-14, 0], [14, 0], [-24, -28]] as const) expect(off(dx, dy), `${dx},${dy}`).toBeGreaterThan(80);
  });
});

describe('images composées, deux lampes', () => {
  // le pantin à 36 px de l'écran, la rampe haute derrière lui (le grand), la lanterne plus loin (le petit)
  const P: O[] = [['mannequin', 0, 36]], HAUT: L = [0, 66, RAMPE[2]], tous = ['sur_les_epaules', 'grand_et_petit'] as const;
  it('le petit sur les épaules : lanterne posée ou portée, à une main près', () => {
    for (const l of [[0, 100, 10], [0, 140, 10], [0, 112, 18], [16, 112, 10], [-16, 112, 10]] as L[]) expect(scene('sur_les_epaules', [HAUT, l], P), JSON.stringify(l)).not.toBeNull();
    for (const h of [[8, 66, 62], [-8, 66, 62], [0, 60, 62], [0, 72, 62]] as L[]) expect(scene('sur_les_epaules', [h, [0, 118, 10]], P), JSON.stringify(h)).not.toBeNull();
  });
  it('le petit à l\'écart, puis plus personne sur les épaules', () => { for (const l of [[72, 112, 18], [-80, 112, 18], [90, 122, 18]] as L[]) { expect(scene('grand_et_petit', [HAUT, l], P), JSON.stringify(l)).not.toBeNull(); expect(scene('sur_les_epaules', [HAUT, l], P)).toBeNull(); } });
  it('rien avec une seule lampe, une rampe basse, un pantin de biais', () => {
    for (const id of tous) { expect(scene(id, [HAUT], P)).toBeNull(); expect(scene(id, [[0, 112, 10]], P)).toBeNull(); expect(scene(id, [HAUT, [0, 118, 10]], [['mannequin', 0, 36, 0, 3]])).toBeNull(); }
    for (const z of [RAMPE[0], RAMPE[1]]) expect(scene('sur_les_epaules', [[0, 66, z], [0, 118, 10]], P), `${z}`).toBeNull();
  });
  const FEN: O[] = [['cape_theatre', 0, 42], ['perche', 0, 46]], LAN: L = [0, 105, 10], FEU: L = [0, 24, RAMPE[2]];
  it('la lampe à la fenêtre', () => {
    expect(scene('fenetre_allumee', [LAN, FEU], FEN)).not.toBeNull();
    for (const f of [[8, 24, 62], [-8, 24, 62], [0, 20, 62], [0, 29, 62]] as L[]) expect(scene('fenetre_allumee', [LAN, f], FEN), JSON.stringify(f)).not.toBeNull();
    for (const o of [[['cape_theatre', 0, 42, 0, 1], ['perche', 8, 50]], [['cape_theatre', 0, 48], ['perche', -8, 40]]] as O[][]) expect(scene('fenetre_allumee', [LAN, FEU], o), JSON.stringify(o)).not.toBeNull();
  });
  it('pas de fenêtre sans perche, sans cape, sans flamme dedans', () => {
    for (const o of [FEN.slice(0, 1), FEN.slice(1), [['cape_theatre', 0, 42], ['perche', 40, 46]]] as O[][]) expect(scene('fenetre_allumee', [LAN, FEU], o), JSON.stringify(o)).toBeNull();
    for (const f of [[0, 24, RAMPE[0]], [0, 24, RAMPE[1]], [30, 24, 62], [0, 60, 62]] as L[]) expect(scene('fenetre_allumee', [LAN, f], FEN), JSON.stringify(f)).toBeNull();
    expect(scene('fenetre_allumee', [LAN], FEN)).toBeNull();
  });
  it('un cerceau, deux ronds égaux', () => {
    const C: O[] = [['cerceau', 0, 32]]; for (const e of [-10, 0, 10]) expect(scene('deux_pareils', [[40, 95, 10], [-40, 95 + e, RAMPE[0]]], C), `${e}`).not.toBeNull();
    for (const l of [[-10, 95, 14], [-40, 60, 14], [-40, 95, 62]] as L[]) expect(scene('deux_pareils', [[40, 95, 10], l], C), JSON.stringify(l)).toBeNull();
  });
});

describe('l\'ombre qui avance', () => {
  /** x, distance à l'écran au temps t ; 8 lectures par seconde, lanterne portée */
  const walk = (at: (t: number) => [number, number], T = 9) => { const a = new Approche(); let lost = 0, best = 0; for (let t = 0; t <= T; t += 1 / 8) { const [x, y] = at(t), m = sees('marionnette', [x, y, 18], [['mannequin', 0, 36]]); best = Math.max(best, a.update(m && { x: m.x, z: m.z, h: m.heightPx }, 1 / 8)); if (a.perdu) lost++; } return { lost, best }; };
  const vers = (a: number, b: number, k: number) => a + (b - a) * Math.min(1, Math.max(0, k));
  it('on y croit si elle revient sans saut, lentement ou par à-coups', () => {
    expect(walk(t => [vers(80, 0, t / 6), vers(125, 90, t / 6)])).toEqual({ lost: 0, best: 1 });
    expect(walk(t => { const k = (Math.floor(t / 1.5) + Math.min(1, t % 1.5)) / 5; return [vers(80, 0, k), vers(125, 90, k)]; })).toEqual({ lost: 0, best: 1 });
  }, 20000);
  it('on la perd si elle recule, disparaît ou saute', () => {
    expect(walk(t => [0, vers(90, 140, t / 4)], 6).lost).toBeGreaterThan(0); expect(walk(t => [0, t < 2 ? 130 : 70], 4).lost).toBeGreaterThan(0);
    const a = new Approche(); a.update({ x: 0, z: 0, h: 40 }, .1); let lost = false; for (let i = 0; i < 8; i++) { a.update(null, .1); lost ||= a.perdu; } expect(lost).toBe(true);
  }, 20000);
  it('immobile, elle ne revient pas', () => { expect(walk(() => [0, 110], 6).best).toBeLessThan(.05); }, 20000);
});

describe('le cerf-volant et la lampe qui passe', () => {
  const R = { x: -200, y: 0, w: 400, h: 200 };
  const pass = (k: O, A: [number, number] = [-110, 150], B: [number, number] = [70, 78]) => flight(Array.from({ length: 9 }, (_, i) => { const t = i / 8, m = matchShape(mask([A[0] + (B[0] - A[0]) * t, A[1] + (B[1] - A[1]) * t, 18 + Math.sin(i * 2.4), 260], [k], R, 3), 'cerf_volant', 3); return m && { x: m.x, z: m.z, h: m.heightPx }; }));
  it('il vole, avec de la marge', () => { for (const [x, y, z] of [[10, 42, 30], [-10, 42, 30], [30, 42, 30], [10, 38, 36], [10, 46, 26]] as const) expect(pass(['grand_cerfvolant', x, y, z]), `${x},${y},${z}`).toBeGreaterThan(.8); }, 20000);
  it('un mauvais réglage ne ressemble pas à un vol', () => {
    for (const k of [['grand_cerfvolant', 10, 42, 0], ['grand_cerfvolant', 10, 10, 30], ['grand_cerfvolant', 10, 66, 30], ['grand_cerfvolant', 10, 42, 30, 2], ['grand_cerfvolant', 10, 42, 30, 4]] as O[]) expect(pass(k), JSON.stringify(k)).toBeLessThan(.35);
    expect(pass(['grand_cerfvolant', 10, 42, 30], [-110, 110], [70, 110]), 'lampe parallèle au mur').toBeLessThan(.35); expect(pass(['grand_cerfvolant', 10, 42, 30], [70, 78], [-110, 150]), 'à rebours').toBeLessThan(.35);
  }, 20000);
});
