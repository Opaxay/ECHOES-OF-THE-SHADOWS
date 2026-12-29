/** L'encre hors des marionnettes : une image fixe qui sourd du sol, une forme pleine qui coule dans une autre, une ombre qui remonte au mur. Rien ne saute, rien ne compte avant d'être là. */
import { describe, expect, it } from 'vitest';
import type { Frame, Puppet } from '../src/core/types';
import { gens } from '../src/art/rangs';
import { MODELS } from '../src/art/models/index';
import { createInput } from '../src/input/input';
import type { Level } from '../src/levels/api';
import coulisses from '../src/levels/coulisses';
import { COULISSES_GEO as CO } from '../src/levels/coulisses.room';
import dessous from '../src/levels/dessous';
import { DESSOUS } from '../src/levels/dessous.room';
import { dalle, PLEINE } from '../src/levels/grenier.dessins';
import { Coulee, coulerImage, peindre, updatePuppet } from '../src/puppets';
import { createWorld } from '../src/world/index';
import { quietAudio } from '../src/world/quiet';
import { remonter } from '../src/world/remonte';
import { Robot } from '../src/world/robot';
import { bodies } from './world.kit';

/** ce qui est peint dans l'image, [x, z] depuis son ancre */
const peints = (f: Frame) => { const { w, data } = f.surface.albedo, s = new Set<string>(); for (let i = 3, n = 0; i < data.length; i += 4, n++) if (data[i]) s.add(`${n % w - f.ax},${f.ay - Math.floor(n / w)}`); return s; };
const autres = (a: Set<string>, b: Set<string>) => { let n = 0; for (const k of a) if (!b.has(k)) n++; for (const k of b) if (!a.has(k)) n++; return n; };
function entrer(level: Level, point: string, flags: Record<string, number>, chaque: (w: ReturnType<typeof createWorld>) => void) {
  const input = createInput(), w = createWorld({ audio: quietAudio(), input, models: MODELS, chars: bodies(), onSave: () => {}, onGoto: () => {} }); w.enter(level, point, { bag: [], grace: 0, flags, journal: [], playSeconds: 0 });
  const r = new Robot({ world: w, input, step: () => { input.update(); w.step(); chaque(w); } }); r.until(() => !w.player.frozen, 30); r.wait(.3); return { w, r };
}

describe('l\'encre partout', { timeout: 60_000 }, () => {
  it('une image fixe sourd du sol et s\'y boit, sans à-coup, et chaque instant n\'est peint qu\'une fois', () => {
    for (const pose of [0, 9]) {
      const f = gens(3, pose), plein = peints(f); expect(coulerImage(f, 1, true)).toBe(f); expect(coulerImage(f, .5, true)).toBe(coulerImage(f, .5, true));
      let avant = new Set<string>(), haut = -1; for (let k = 1; k <= 12; k++) { const l = peints(coulerImage(f, k / 12, true)), h = Math.max(...[...l].map(q => +q.split(',')[1]!)); expect(h, 'elle monte').toBeGreaterThanOrEqual(haut - 1); haut = h; expect(Math.min(...[...l].map(q => +q.split(',')[1]!)), 'elle tient au sol').toBeLessThanOrEqual(2); expect(autres(l, avant), `${pose} à ${k}`).toBeLessThan(plein.size * .45); avant = l; }
    }
  });
  it('une forme pleine coule dans une autre : elle part de l\'une, arrive à l\'autre, et ne saute jamais', () => {
    const w = 80, h = 60, forme = (d: (x: number, y: number) => boolean) => Uint8Array.from({ length: w * h }, (_, i) => +d(i % w, Math.floor(i / w))), a = forme((x, y) => y > 14 && x > 10 && x < 50), b = forme((x, y) => Math.hypot(x - 46, y - 24) < 16 || (y > 20 && x > 40 && x < 52)), c = new Coulee(a, b, w, h);
    const diff = (p: Uint8Array, q: Uint8Array) => p.reduce((n, v, i) => n + (v !== q[i] ? 1 : 0), 0), N = 14; let avant = c.forme(0); expect(diff(avant, a)).toBe(0); for (let i = 1; i <= N; i++) { const q = c.forme(i / N); expect(diff(q, avant)).toBeLessThan(diff(a, b) * .3); avant = q; } expect(diff(avant, b)).toBe(0);
  });
  it('une ombre remonte au mur : elle n\'y compte qu\'une fois arrivée ; rendue ou reprise en route, on n\'y touche plus', () => {
    const o = (auSol: boolean | number | undefined) => ({ uid: 1, model: 'balle', pos: { x: 0, y: 0, z: 0 }, yaw: 0, flip: 0, castsShadow: true, visible: true, auSol }) as Parameters<typeof remonter>[0][number];
    const l = [o(true), o(true), o(true), o(false)], s = remonter(l, .5); let n = 0, h = 0; for (let r = s.next(); !r.done; r = s.next()) { n++; expect(l[0]!.auSol).toBeGreaterThan(h); h = l[0]!.auSol as number; expect(l[3]!.auSol).toBe(false); if (n === 5) l[1]!.auSol = true; if (n === 8) l[2]!.auSol = false; }
    expect(n).toBeGreaterThan(28); expect(l.map(q => q.auSol)).toEqual([false, true, false, false]);
  });
  it('l\'ombre qui porte : l\'encre court jusqu\'au bout, et son bord s\'allume derrière elle', () => {
    const clair = (p: number) => { const { data, w } = dalle(PLEINE, true, true, p).surface.albedo; let n = 0, y = -1; for (let i = 0; i < data.length; i += 4) if (data[i + 3] && data[i]! > 100) { n++; y = Math.floor(i / 4 / w); } return { n, y }; };
    expect(clair(0).n).toBeLessThan(14); let y = 0; for (let k = 1; k <= 9; k++) { const c = clair(k / 9); expect(c.y).toBeGreaterThanOrEqual(y - 1); y = c.y; } expect(dalle(PLEINE, true, true, 1)).toBe(dalle(PLEINE, true, true)); expect(peints(dalle(PLEINE, true, true, .4))).toEqual(peints(dalle(PLEINE, true, true)));
  });
  it('une ombre couchée dans l\'herbe part des pieds, comme le corps qui la fait, et s\'y retire', () => {
    const p: Puppet = { kind: 'mere', anim: 'bras_leve', x: 300, z: 0, screenId: '', scale: 1.3, facing: 1, animTime: 0, alpha: 0, eyes: 0, dread: 0, floor: { y: 90, dx: -150, dy: 92 }, coule: 'sol' }, out = new Uint8ClampedArray(480 * 270 * 4);
    const loin = () => { updatePuppet(p, 1 / 60); peindre({ cam: { x: 0, y: 0 }, time: 0, screens: [], puppets: [p] }, out); let y0 = 999, y1 = -1; for (let i = 0; i < 480 * 270; i++) if (out[i * 4]! > 60) { const y = Math.floor(i / 480); y0 = Math.min(y0, y); y1 = Math.max(y1, y); } return [y0, y1] as const; };
    loin(); const l: (readonly [number, number])[] = []; for (let i = 1; i <= 60; i++) { p.alpha = i / 60; l.push(loin()); } const bout = l.at(-1)![1], vues = l.filter(q => q[1] >= 0); expect(bout).toBeGreaterThan(140); expect(vues[0]![0]).toBeLessThan(105); expect(vues[0]![1]).toBeLessThan(bout - 30); expect(vues.every(q => q[0] < 105)).toBe(true);
    for (let i = 59; i > 4; i--) { p.alpha = i / 60; const q = loin(); if (q[1] >= 0) expect(q[0]).toBeLessThan(105); }
  });
  it('au dessous : de l\'ombre du bois à la sienne, aucune image ne saute', () => {
    const S = DESSOUS.spawn, l: Set<string>[] = []; let vues = new Set<Frame>(); const { w, r } = entrer(dessous(), 'start', { salle: 1 }, q => { const g = q.extraSprites.find(s => s.frame.surface.albedo.w === 244 && s.frame.surface.albedo.h === 151 && (s.alpha ?? 1) > 0); if (g && !vues.has(g.frame) && vues.size < 16) { vues.add(g.frame); l.push(peints(g.frame)); } });
    r.takeLantern(); r.putLantern(S.ailes!.x, S.ailes!.y); expect(r.until(() => l.length >= 16, 14)).toBe(true); const tout = autres(l[0]!, l.at(-1)!); expect(tout).toBeGreaterThan(1500);
    for (let i = 1; i < l.length; i++) expect(autres(l[i]!, l[i - 1]!), `image ${i}`).toBeLessThan(tout * .28); for (const id of ['geant_bois', 'ailes_bois']) expect(w.objects.find(o => o.model === id)).toMatchObject({ castsShadow: true, auSol: true });
  });
  it('aux coulisses, le rond garde son ombre par terre, et le mur lui rend l\'autre', () => {
    const vu = new Set<string>(), { w, r } = entrer(coulisses(), 'start', { echo_coulisses_attente: 1 }, q => { const o = q.objects.find(k => k.model === 'cerceau'); if (!o) return; if (o.auSol === true) vu.add('au sol'); if (!vu.has('au sol')) return; expect(o.castsShadow).toBe(true); vu.add(typeof o.auSol); });
    r.pick('cerceau'); r.stow(); r.place('cerceau', CO.crochets.x, CO.nord + 32); r.stow(); r.putLantern(CO.crochets.x - 44, CO.nord + 96); r.takeLamp('rampe'); r.putLamp(CO.crochets.x + 46, CO.nord + 96); r.notch('rampe', 0);
    expect(r.until(() => vu.has('au sol'), 12)).toBe(true); expect(r.until(() => vu.has('number'), 14)).toBe(true); r.wait(2); expect(w.objects.find(o => o.model === 'cerceau')!.auSol).toBe(false);
  });
});
