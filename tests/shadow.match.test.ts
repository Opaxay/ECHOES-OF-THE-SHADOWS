import { describe, expect, it } from 'vitest';
import type { Flip, ItemId, Light, PlacedObject, PropId } from '../src/core/types';
import type { ShapeId } from '../src/levels/api';
import { MODELS } from '../src/art/models';
import { TAS_LAMP, TAS_WALL } from '../src/art/models/tas';
import { topAt } from '../src/world/items';
import { bridgeCoverage, bridgeStats, castMask, matchShape, rateShape, type MatchOptions } from '../src/world/shadowmask';
import { SHAPES } from '../src/world/templates';

type O = [model: ItemId | PropId, x: number, y: number, z?: number, yaw?: number, flip?: Flip];
let uid = 0;
const place = (l: O[]): PlacedObject[] => l.map(([model, x, y, z = 0, yaw = 0, flip = 0]) => ({ uid: ++uid, model, pos: { x, y, z }, yaw: (yaw + 16) % 16, flip, castsShadow: true, visible: true }));
const flame = (x: number, y: number, z: number): Light => ({ id: 'f', pos: { x, y, z }, radius: 150, color: [1, 1, 1], intensity: 1, flicker: 0, castsShadow: true });
/** masque du mur y = 0, x de -80 à 80, z de 0 à 120, comme le monde le demande */
const mask = (lamp: [number, number, number], objects: O[], cell = 2) => castMask({ light: flame(...lamp), objects: place(objects), occluders: [], target: { kind: 'wall', y: 0, rect: { x: -80, y: 0, w: 160, h: 120 } }, cell });
const sees = (shape: ShapeId, lamp: [number, number, number], objects: O[], o?: MatchOptions, cell = 2) => matchShape(mask(lamp, objects, cell), shape, cell, o);

const LAMP: [number, number, number] = [0, 96, 10];
const enfant: O[] = [['manteau', 0, 14], ['balle', 0, 14, 20]], enfantPot: O[] = [['manteau', 0, 14], ['pot', 0, 14, 20, 4, 1]], demon: O[] = [['manteau', 0, 50], ['bois_cerf', 0, 50, 20]];
const coupe: O[] = [['seau', 0, 50, 16, 8]], cloche: O[] = [['seau', 0, 50, 16, 8, 1]], tas: O[] = [['tas_puits', 0, TAS_WALL]];
const TAS: [number, number, number] = [TAS_LAMP.x, TAS_LAMP.y + TAS_WALL, TAS_LAMP.z];

/** toutes les constructions voulues : chacune est reconnue pour ce qu'elle est, et pour rien d'autre */
const BUILDS: [string, ShapeId[], [number, number, number], O[]][] = [
  ['manteau + balle', ['enfant', 'disque'], LAMP, enfant], ['manteau + pot retourné', ['enfant', 'disque'], LAMP, enfantPot], ['manteau + balle + cerf-volant', ['enfant', 'disque'], LAMP, [...enfant, ['cerfvolant', 18, 16]]],
  ['manteau seul', ['enfant_sans_tete'], LAMP, [['manteau', 0, 14]]], ['manteau + bois de cerf', ['demon'], LAMP, demon],
  ['seau debout sur un appui', ['coupe'], LAMP, coupe], ['seau renversé sur un appui', ['cloche'], LAMP, cloche],
  ['chaise, dossier vers la flamme', ['echelle'], [0, 102, 10], [['chaise', 0, 66, 0, 8]]], ['balle au pied du mur', ['disque'], LAMP, [['balle', 0, 16]]], ['le tas, sous le bon angle', ['passeur'], TAS, tas],
];
/** aucun objet seul, bien en face, ne passe pour une figure (sauf le manteau et la balle, qui sont faits pour) */
const LURES: [string, O[]][] = [
  ['cage', [['cage', 0, 50]]], ['chandelier', [['chandelier', 0, 50]]], ['branche', [['branche', 0, 50]]], ['bois de cerf', [['bois_cerf', 0, 50]]], ['cerf-volant', [['cerfvolant', 0, 50]]], ['panier', [['panier', 0, 50]]],
  ['chaise de profil', [['chaise', 0, 50, 0, 4]]], ['chaise en biais', [['chaise', 0, 50, 0, 6]]], ['manteau + branche', [['manteau', 0, 50], ['branche', 0, 50, 20]]], ['manteau + cage', [['manteau', 0, 50], ['cage', 0, 50, 20]]], ['balle sur seau renversé', [['seau', 0, 14, 0, 0, 1], ['balle', 0, 14, 18]]], ['cruche', [['cruche', 0, 50]]], ['roue', [['roue', 0, 50]]], ['patère', [['patere', 0, 50]]], ['seau au ras du sol', [['seau', 0, 50]]],
];

describe('reconnaissance', () => {
  it.each(BUILDS)('%s : seulement %j', (_, shapes, lamp, objects) => { const m = mask(lamp, objects); expect(Object.keys(SHAPES).filter(s => matchShape(m, s as ShapeId, 2)).sort()).toEqual([...shapes].sort()); });
  it.each(LURES)('leurre, %s : personne n\'y voit une figure', (_, objects) => { const m = mask(LAMP, objects); expect(Object.keys(SHAPES).filter(s => s !== 'disque' && matchShape(m, s as ShapeId, 2))).toEqual([]); });
  it('mur vide : rien', () => { const m = mask(LAMP, []); for (const s of Object.keys(SHAPES)) expect(rateShape(m, s as ShapeId, 2)).toBeNull(); });
  it('position et taille lues au mur', () => { const m = sees('enfant', LAMP, enfant)!, s = 96 / 82; expect(Math.abs(m.x - 80)).toBeLessThan(2); expect(m.z).toBeLessThan(2); expect(Math.abs(m.heightPx - (10 + 20 * s))).toBeLessThan(3); expect(sees('enfant', LAMP, enfant, { maxH: 28 })).toBeNull(); });
  it('une masse découpée par le cadre ou par la portée de la lampe n\'est pas une figure', () => {
    // la balle presque contre la flamme : une ombre énorme, dont le contour est celui du rond de lumière
    for (const l of [[-40, 86, 10], [-30, 60, 10]] as const) { const m = mask([...l], [['balle', l[0] + 10, l[1] - 6, 16]]); for (const s of ['cloche', 'coupe', 'enfant', 'passeur'] as const) expect(matchShape(m, s, 2), s).toBeNull(); }
    const cut = castMask({ light: flame(0, 96, 10), objects: place(cloche), occluders: [], target: { kind: 'wall', y: 0, rect: { x: 0, y: 0, w: 80, h: 100 } }, cell: 2 }); expect(matchShape(cut, 'cloche', 2)).toBeNull();
  });
  it('la taille ne change pas le verdict, seule la position compte ensuite', () => { for (const y of [10, 30, 45, 55]) expect(sees('enfant', LAMP, [['manteau', 0, y], ['balle', 0, y, 20]]), `à ${y} px du mur`).not.toBeNull(); });
});

describe('ce qui porte quoi', () => {
  it.each([['manteau', 0, 20], ['chaise', 0, 12], ['seau', 1, 18]] as [ItemId, Flip, number][])('%s (bascule %i) : appui plat à %i px, à tous les crans', (m, flip, z) => { for (let yaw = 0; yaw < 16; yaw++) { const o = place([[m, 0, 0, 0, yaw, flip]])[0]!; expect([[0, 0], [1, 0], [0, 1], [-1, 0], [0, -1]].some(([x, y]) => Math.round(topAt(MODELS, o, x!, y!)) === z), `cran ${yaw}`).toBe(true); } });
});

describe('marge d\'un réglage à la main', () => {
  const nudges: [number, number][] = [[3, 0], [-3, 0], [0, 3], [0, -3], [2, 2], [-2, -2]];
  const moved = (l: O[], dx: number, dy: number, turn = 0): O[] => l.map(([m, x, y, z, yaw = 0, f], i) => [m, x + dx, y + dy, z, i ? yaw : yaw + turn, f]);
  it.each([['enfant', LAMP, enfant], ['enfant', LAMP, enfantPot], ['demon', LAMP, demon], ['coupe', LAMP, coupe], ['cloche', LAMP, cloche]] as [ShapeId, [number, number, number], O[]][])('%s : ±3 px, ±1 cran, ±15 %% de distance', (shape, lamp, objects) => {
    for (const [dx, dy] of nudges) expect(sees(shape, lamp, moved(objects, dx, dy)), `${dx},${dy}`).not.toBeNull();
    for (const t of [-1, 1]) expect(sees(shape, lamp, moved(objects, 0, 0, t)), `cran ${t}`).not.toBeNull();
    for (const k of [.85, 1.15]) { const y = objects[0]![2]; expect(sees(shape, [0, y + (lamp[1] - y) * k, lamp[2]], objects), `distance x${k}`).not.toBeNull(); }
  });
  it('tête posée de travers de 3 px : encore un enfant', () => { for (const d of [-3, 3]) expect(sees('enfant', LAMP, [['manteau', 0, 14], ['balle', d, 14, 20]])).not.toBeNull(); });
  it('le tas ne se livre qu\'autour d\'un seul angle', () => {
    for (const [dx, dy] of nudges.slice(0, 4)) expect(sees('passeur', [TAS[0] + dx / 2, TAS[1] + dy / 2, 10], tas)).not.toBeNull();
    expect(sees('passeur', [0, TAS[1], 10], tas)).toBeNull(); expect(sees('passeur', [-TAS[0], TAS[1], 10], tas)).toBeNull(); expect(sees('passeur', [48, 44, 10], tas)).toBeNull();
  });
});

describe('échelle raccordée à une vraie échelle', () => {
  const fit = { x0: 65, x1: 95, top: 62 }, chair = (dx = 0, dy = 0, turn = 0): O[] => [['chaise', dx, 66 + dy, 0, 8 + turn]], at: [number, number, number] = [0, 102, 10];
  it('passe au bon endroit, avec un pas de grille et un cran de jeu', () => { for (const o of [chair(), chair(2), chair(-2), chair(0, 3), chair(0, -3), chair(0, 0, 1), chair(0, 0, -1)]) expect(sees('echelle', at, o, { fit })).not.toBeNull(); });
  it('refuse une belle échelle mal placée, trop courte ou tournée', () => { for (const o of [chair(6), chair(-6), chair(0, -26), chair(0, 0, 2), chair(0, 0, 4), chair(0, 0, 8)]) expect(sees('echelle', at, o, { fit })).toBeNull(); expect(sees('echelle', at, chair(6))).not.toBeNull(); });
  it('ne dépend pas de la finesse du masque', () => { for (const cell of [1, 2]) for (const t of [-1, 0, 1]) expect(sees('echelle', at, chair(0, 0, t), { fit }, cell), `cellule ${cell}, cran ${t}`).not.toBeNull(); });
});

describe('pont d\'ombre', () => {
  // canal de 56 px, chaise au bord, lanterne derrière
  const q = (objects: O[], lamp = -28) => ({ light: flame(lamp, 0, 10), objects: place(objects), occluders: [], target: { kind: 'floor' as const, rect: { x: 14, y: -20, w: 56, h: 40 } }, cell: 2 });
  it('la chaise franchit 56 px, avec des barreaux et des jours', () => { const s = bridgeStats(q([['chaise', 0, 0, 0, 12]]), 'x'); expect(s.coverage).toBe(1); expect(s.planks).toBeGreaterThanOrEqual(2); expect(s.gaps).toBeGreaterThanOrEqual(1); });
  it('avec la marge d\'une main', () => { for (const o of [['chaise', 3, 0, 0, 12], ['chaise', -3, 0, 0, 12], ['chaise', 0, 3, 0, 12], ['chaise', 0, -3, 0, 12], ['chaise', 0, 0, 0, 11], ['chaise', 0, 0, 0, 13]] as O[]) expect(bridgeCoverage(q([o]), 'x'), o.join(' ')).toBe(1); for (const d of [-24, -32]) expect(bridgeCoverage(q([['chaise', 0, 0, 0, 12]], d), 'x')).toBe(1); });
  it('ni une masse, ni une grille, ni un trait ne font un pont', () => { for (const m of ['manteau', 'cage', 'branche', 'seau', 'chandelier', 'cerfvolant', 'bois_cerf', 'balle', 'pot', 'panier'] as const) for (const yaw of [0, 4]) expect(bridgeCoverage(q([[m, 0, 0, 0, yaw]]), 'x'), `${m} ${yaw}`).toBeLessThan(.95); });
  it('le sens « y » lit la même chose, tournée d\'un quart de tour', () => { const s = bridgeStats({ light: flame(0, -28, 10), objects: place([['chaise', 0, 0, 0, 0]]), occluders: [], target: { kind: 'floor', rect: { x: -20, y: 14, w: 40, h: 56 } }, cell: 2 }, 'y'); expect(s.coverage).toBe(1); });
});
