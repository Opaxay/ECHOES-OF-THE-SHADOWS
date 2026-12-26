/** Le corbeau : ce qu'il porte tient au bec, son vol va toujours vers l'avant, et rien ne saute d'une image à la suivante. */
import { readFileSync } from 'node:fs';
import { PNG } from 'pngjs';
import { describe, expect, it } from 'vitest';
import type { ItemId, Pixels, Vec2, Vec3 } from '../src/core/types';
import { sliceAtlas, type AtlasJson, type CharFrame } from '../src/art/chars';
import type { CrowOpts } from '../src/levels/api';
import { MODELS } from '../src/art/models/index';
import { voxelFrame } from '../src/art/voxsprite';
import { Clochette } from '../src/levels/puits.cloche';
import { CHARGES, cordon, parLeBout, pendu, suspendre } from '../src/world/bec';
import { bodies, play } from './world.kit';

const lire = (f: string) => readFileSync(new URL(`../public/art/chars/corbeau.${f}`, import.meta.url)), albedo = ((): Pixels => { const p = PNG.sync.read(lire('albedo.png')); return { w: p.width, h: p.height, data: new Uint8ClampedArray(p.data) }; })();
/** Le vrai oiseau, avec ses pixels : c'est sur l'image peinte que le bec doit être juste. */
const chars = { ...bodies(), corbeau: sliceAtlas({ albedo, geo: albedo, mat: albedo }, JSON.parse(lire('json').toString()) as AtlasJson) }, LEGERS = Object.keys(CHARGES) as ItemId[], MANTEAU = { x: 200, y: 200 };
interface Vue { clip: string; image: CharFrame; /** où l'image est posée */ ancre: number; x: number; y: number; z: number; facing: number; bec: Vec3; tenu: { x: number; z: number; /** de la pointe du bec au pixel peint le plus proche */ loin: number }[]; vole: boolean; carrying: ItemId | null }

/** Une venue entière, image par image, du dehors au dehors. */
function venue(at: Vec2, o: CrowOpts, avant?: (w: ReturnType<typeof play>['world']) => void, pendant?: (w: ReturnType<typeof play>['world']) => void) {
  const p = play({ chars, room: { spawn: { start: { x: 40, y: 260 } } } }), w = p.world, vues: Vue[] = []; w.player.frozen = true; avant?.(w); w.crow(at, o);
  for (let i = 0; i < 60 * 25 && w.crowAlive; i++) {
    const c = w.crowBird, bec = c.bec;
    vues.push({ clip: c.clip, image: c.image!, ancre: c.ancre, x: c.x, y: c.y, z: c.z, facing: c.facing, bec, carrying: c.carrying, vole: c.state !== 'sit', tenu: c.tenu.map(s => {
      const a = s.frame.surface.albedo, px = s.frame.ax + bec.x - s.x, py = s.frame.ay - (bec.z - (s.z ?? 0)); let loin = Infinity;
      for (let y = py - 6; y <= py + 6; y++) for (let x = px - 6; x <= px + 6; x++) if (x >= 0 && y >= 0 && x < a.w && y < a.h && a.data[(y * a.w + x) * 4 + 3]) loin = Math.min(loin, Math.max(Math.abs(x - px), Math.abs(y - py)));
      return { x: s.x, z: s.z ?? 0, loin };
    }) });
    pendant?.(w); p.robot.step(1);
  }
  expect(w.crowAlive, 'il finit par repartir').toBe(false); return { w, vues, log: p.log };
}
/** Ce que deux images qui se suivent ont en commun, à la place où on les voit : 1, la même ; vers 0, un saut. */
const pleins = (v: Vue) => { const a = v.image.surface.albedo, l = new Set<number>(), x0 = Math.round(v.ancre) - v.image.ax, y0 = Math.round(v.y) - Math.round(v.z) - v.image.ay; for (let y = 0; y < a.h; y++) for (let x = 0; x < a.w; x++) if (a.data[(y * a.w + x) * 4 + 3]) l.add((y + y0) * 4096 + x + x0); return l; };
const commun = (a: Vue, b: Vue) => { const p = pleins(a), q = pleins(b); let n = 0; for (const k of p) if (q.has(k)) n++; return n / Math.min(p.size, q.size); };
/** Le plus grand pas du bec d'une image à l'autre : il compte l'oiseau, l'image peinte et le passage d'un clip au suivant. */
const pas = (v: Vue[], q: (a: Vue) => { x: number; z: number }) => v.slice(1).reduce((m, b, i) => { const d = Math.hypot(q(b).x - q(v[i]!).x, q(b).z - q(v[i]!).z); return d > m.d ? { d, clip: `${v[i]!.clip} -> ${b.clip}` } : m; }, { d: 0, clip: '' });

describe('le corbeau', () => {
  const venues: [string, () => ReturnType<typeof venue>][] = [
    ['au sol, les mains vides', () => venue({ x: 200, y: 200 }, { seconds: 1.5 })], ['sur un perchoir', () => venue({ x: 230, y: 180 }, { z: 60, seconds: 1.5 })], ['vers l\'ouest', () => venue({ x: 200, y: 200 }, { seconds: 1.5, facing: -1 })],
    ...LEGERS.map((id): [string, () => ReturnType<typeof venue>] => [`il apporte : ${id}`, () => venue({ x: 200, y: 200 }, { carrying: id, drop: true, seconds: 2 })]),
    ['il apporte le manteau', () => venue(MANTEAU, { carrying: 'manteau', drop: true, seconds: 2, then: { x: 260, y: 190, z: 40 } })],
    ['on l\'approche par devant : il se retourne et s\'en va', () => venue({ x: 200, y: 200 }, { seconds: 60 }, undefined, w => { const c = w.crowBird; if (c.state === 'sit' && c.t > 2) { w.player.frozen = false; w.player.pos.x = 240; w.player.pos.y = 206; } })],
    ['il se retourne vers ce qu\'il regarde, puis saute plus loin', () => { let n = 0; return venue({ x: 200, y: 200 }, { seconds: 60, stare: { x: 340, y: 200 } }, undefined, w => { const c = w.crowBird; if (c.state !== 'sit') return; if (++n === 150) w.crow({ x: 250, y: 200 }, { seconds: 60, hop: true, stare: { x: 90, y: 200 } }); if (n === 420) w.crow({ x: 120, y: 190 }, { z: 40, seconds: 1 }); }); }],
    ['il emporte le manteau', () => venue(MANTEAU, { carrying: 'manteau', seconds: .3, take: () => {} }, w => { w.addObject('manteau', { ...MANTEAU, z: 0 }); })],
  ];
  it.each(venues)('%s : jamais à reculons, immobile une fois posé, aucun saut', (_nom, faire) => {
    const { vues } = faire(); expect(vues.length).toBeGreaterThan(60);
    vues.slice(1).forEach((b, i) => {
      const a = vues[i]!, dx = b.x - a.x; if (b.vole) { if (a.vole) { expect(dx * b.facing, `${a.clip} -> ${b.clip} (${i})`).toBeGreaterThan(-.02); expect(b.facing).toBe(a.facing); } }
      // seul le manteau qui bascule le fait sauter en arrière, d'un petit bond et non d'un coup ; l'image, elle, ne quitte pas sa place
      if (!a.vole && Math.abs(dx) > .01) { expect(b.clip).toBe('prend_manteau'); expect(Math.abs(dx)).toBeLessThan(1); expect(b.ancre).toBeCloseTo(a.ancre, 6); } if (!a.vole && !b.vole) expect(Math.abs(b.y - a.y) + Math.abs(b.z - a.z)).toBeLessThan(.01);
    });
    const p = pas(vues, v => v.bec); expect(p.d, p.clip).toBeLessThan(6);
    // et l'image elle-même ne saute pas : un clip commence où finit l'autre
    vues.slice(1).forEach((b, i) => { const a = vues[i]!; if (a.image !== b.image) expect(commun(a, b), `${a.clip} -> ${b.clip} (${i})`).toBeGreaterThan(a.clip === b.clip ? .42 : .55); });
  });
  it.each(LEGERS)('au bec, d\'un bout à l\'autre du vol : %s', id => {
    for (const facing of [1, -1] as const) {
      const { vues, w } = venue({ x: 200, y: 200 }, { carrying: id, drop: true, seconds: 2, facing }), porte = vues.filter(v => v.carrying === id); expect(porte.length).toBeGreaterThan(60);
      porte.forEach((v, i) => { expect(v.tenu, `${v.clip} ${i}`).toHaveLength(1); });
      // posé, une charge plus haute que lui repose par terre et son bec glisse un peu dessus
      for (const v of porte) expect(v.tenu[0]!.loin, `${id} ${facing} ${v.clip}`).toBeLessThanOrEqual(v.vole ? 1 : 3);
      const p = pas(porte, v => v.tenu[0]!); expect(p.d, p.clip).toBeLessThan(6);
      // lâché : l'objet est là où il pendait, à un pixel près
      const o = w.objects.find(q => q.model === id)!, fin = porte.at(-1)!.tenu[0]!; expect(Math.abs(o.pos.x - fin.x)).toBeLessThan(2);
    }
  });
  it('toute charge peut traîner à fond, des deux côtés, sans se déchirer', () => {
    for (const id of LEGERS) for (const facing of [1, -1] as const) for (const k of [-1, -.4, 0, .4, 1]) {
      const q = pendu(MODELS[id], facing, k)!, c = CHARGES[id]!, f = voxelFrame(MODELS[id]!, c.yaw ?? 0, c.flip ?? 0), pleins = (d: Uint8ClampedArray) => { let n = 0; for (let i = 3; i < d.length; i += 4) if (d[i]) n++; return n; };
      expect(pleins(q.frame.surface.albedo.data)).toBe(pleins(f.surface.albedo.data));
    }
  });
  it.each([1, -1] as const)('une chose longue et plate : prise par son bout, puis pendue, sans jamais lui traverser le corps (%s)', sens => {
    const w0 = 34, h0 = 5, data = new Uint8ClampedArray(w0 * h0 * 4).fill(200), px: Pixels = { w: w0, h: h0, data }, posee = { frame: { surface: { albedo: px, geo: px, mat: px }, ax: 17, ay: 5 }, x: 200, y: 200 }, { at, facing, held } = parLeBout(posee, sens);
    let prise = -1, n = 0, pire = 0, bas = 0; const { vues } = venue(at, { facing, held, seconds: 3, take: () => { prise = n; } }, undefined, w => {
      const c = w.crowBird, im = c.image; n++; if (!im || !c.tenu.length) return; const s = c.tenu[0]!, a = im.surface.albedo, b = s.frame.surface.albedo, x0 = Math.round(c.ancre) - im.ax, y0 = Math.round(c.y) - Math.round(c.z) - im.ay, x1 = Math.round(s.x) - s.frame.ax, y1 = Math.round(s.y) - Math.round(s.z ?? 0) - s.frame.ay, bx = c.bec.x, by = Math.round(c.bec.y) - Math.round(c.bec.z);
      // ce qui se touche hors du bec : rien, ou un ourlet
      let q = 0; for (let y = 0; y < b.h; y++) for (let x = 0; x < b.w; x++) { if (!b.data[(y * b.w + x) * 4 + 3]) continue; const X = x + x1, Y = y + y1, u = X - x0, v = Y - y0; bas = Math.max(bas, Y - by); if (Math.hypot(X - bx, Y - by) > 6 && u >= 0 && v >= 0 && u < a.w && v < a.h && a.data[(v * a.w + u) * 4 + 3]) q++; } pire = Math.max(pire, q);
    });
    expect(prise).toBeGreaterThan(0); const porte = vues.filter(v => v.tenu.length); expect(porte.length).toBeGreaterThan(60); for (const v of porte) expect(v.tenu[0]!.loin, v.clip).toBeLessThanOrEqual(1);
    expect(vues.every(v => v.clip !== 'stare' || !v.tenu.length)).toBe(true); expect(bas, 'elle finit par pendre').toBeGreaterThan(26); expect(pire).toBeLessThanOrEqual(6); expect(pas(porte, v => v.tenu[0]!).d).toBeLessThan(6);
  });
  it('un fil et une chose pendue suivent le bec sans retard', () => {
    const f = voxelFrame(MODELS.balle!, 0, 0), fil = cordon(f, 12, 1.7), chose = suspendre(f, 2, 2, 3); let bec = { x: 0, y: 0, z: 100 };
    for (let i = 0; i < 240; i++) {
      bec = { x: Math.round(i * 3 + 4 * Math.sin(i / 3)), y: 0, z: 100 + Math.round(6 * Math.sin(i / 5)) }; const l = fil(bec, 1 / 60), s = chose(bec, 1 / 60); if (!Array.isArray(l) || !s || Array.isArray(s)) throw new Error('rien au bec');
      expect(l[0]).toMatchObject({ x: bec.x, z: bec.z }); expect(Math.abs(s.x + 2 - s.frame.ax + (s.frame.ax - f.ax) - bec.x)).toBeLessThan(12); l.slice(1).forEach((q, k) => expect(Math.hypot(q.x - l[k]!.x, (q.z ?? 0) - (l[k]!.z ?? 0))).toBeLessThan(3.6));
    }
  });
  it('le manteau qu\'on interrompt en pleine chute reste là, visible', () => {
    const p = play({ chars }), w = p.world; w.player.frozen = true; w.crow(MANTEAU, { carrying: 'manteau', drop: true, seconds: 2 }); expect(p.robot.until(() => !!w.crowBird.chute, 12)).toBe(true); p.robot.step(5);
    const o = w.objects.find(q => q.model === 'manteau')!; expect(o.visible).toBe(false); w.crow(null); expect(w.crowAlive).toBe(false); expect(o.visible).not.toBe(false); expect(Math.hypot(o.pos.x - MANTEAU.x, o.pos.y - MANTEAU.y)).toBeLessThan(2);
  });
  it('le manteau posé finit debout, une seule fois, et son bruit est celui du contact', () => {
    let pose = -1; const p = play({ chars }), w = p.world; w.player.frozen = true; w.crow(MANTEAU, { carrying: 'manteau', drop: true, seconds: 2, onDrop: () => { pose = w.objects.filter(q => q.model === 'manteau').length; } });
    expect(p.robot.until(() => pose >= 0, 12)).toBe(true); expect(pose).toBe(1); p.robot.wait(2); expect(w.objects.filter(q => q.model === 'manteau')).toHaveLength(1); expect(w.objects.find(q => q.model === 'manteau')!.visible).not.toBe(false); expect(p.log.filter(l => l === 'item_put')).toHaveLength(1);
  });
  it('la clochette : au bec tout le vol, un seul choc, un petit rebond, puis elle s\'arrête à sa place', () => {
    const repos = { x: 196, y: 201, z: 15 }, c = new Clochette(repos), vues: { x: number; z: number; clip: string }[] = []; let ouvert = -1, choc = -1, chocs = 0; const p = play({ chars }), w = p.world; w.player.frozen = true;
    w.crow({ x: 202, y: 200 }, { z: 25, facing: -1, seconds: 5.6, drop: 1.5, held: (bec, dt) => { const l = c.tenue(bec, dt); expect(l[0]!.x).toBe(bec.x); expect(Math.abs(l[0]!.z! + 13 - bec.z)).toBeLessThan(1); vues.push({ x: l[0]!.x, z: l[0]!.z! - l[0]!.y, clip: 'au bec' }); return l; }, onDrop: () => { ouvert = vues.length; c.lacher(); const d = c.dessin; expect(Math.hypot(d.x - vues.at(-1)!.x, d.z! - d.y + 3 - (vues.at(-1)!.z + 13)), 'elle part d\'où elle pendait').toBeLessThan(11); } });
    const bas: number[] = []; for (let i = 0; i < 900 && !c.posee; i++) { p.robot.step(1); if (ouvert < 0) continue; const avant = c.dessin.z!; if (c.step(1 / 60)) { chocs++; choc = i; expect(c.dessin.z! + 3).toBe(repos.z); } if (choc < 0) expect(c.dessin.z!).toBeLessThanOrEqual(avant); else bas.push(c.dessin.z! + 3 - repos.z); }
    expect(ouvert).toBeGreaterThan(60); expect(chocs).toBe(1); expect(c.posee).toBe(true); expect(Math.max(...bas)).toBeGreaterThan(0); expect(Math.max(...bas)).toBeLessThan(6); expect(c.dessin).toMatchObject({ x: repos.x, z: repos.z - 3 });
    expect(pas(vues as unknown as Vue[], v => v).d).toBeLessThan(6);
  });
});
