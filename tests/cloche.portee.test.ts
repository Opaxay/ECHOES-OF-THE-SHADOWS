/** La petite cloche portée : peinte avec lui, une seule à la fois, et toujours à lui quand on la voit sur lui. Et le geste par lequel il passe une ouverture en haut d'une échelle. */
import { readFileSync } from 'node:fs';
import { PNG } from 'pngjs';
import { describe, expect, it } from 'vitest';
import type { AtlasJson } from '../src/art/chars';
import type { Screen } from '../src/core/types';
import { auRebord, franchir, REBORD } from '../src/world/passage';
import { bodies, play } from './world.kit';

const lire = (f: string) => readFileSync(new URL(`../public/art/chars/${f}`, import.meta.url)), clips = (JSON.parse(lire('hero3.json').toString()) as AtlasJson).clips, image = PNG.sync.read(lire('hero3.albedo.png'));
/** Le bronze d'une image : sa hauteur moyenne au-dessus des pieds, et combien il y en a. */
const bronze = (clip: string, i: number) => {
  const [x, y, w, h, , ay] = clips[clip]!.frames[i]! as unknown as number[]; let n = 0, z = 0; for (let b = 0; b < h!; b++) for (let a = 0; a < w!; a++) { const o = ((y! + b) * image.width + x! + a) * 4, [r, g, bl, k] = image.data.subarray(o, o + 4) as unknown as number[]; if (k && r! > 110 && g! > r! * .58 && g! < r! * .92 && bl! < g! * .75) { n++; z += ay! - b; } }
  return { n, z: n ? z / n : 0 };
};
const COTES = ['s', 'n', 'e', 'w'] as const;
/** la main libre, la petite cloche avec lui */
const avec = () => play({ chars: bodies(), init: w => { w.player.hasLantern = false; w.player.hasHelmet = true; } }), portee = (c: string) => /_o?b(_|$)/.test(c);

describe('la petite cloche portée', () => {
  it('dans sa main, elle se voit de tous les côtés, debout, en marche et à la course', () => {
    // à la course, de dos, un pli de cape peut passer devant une image ou deux ; jamais plus
    for (const d of COTES) for (const g of ['idle_b', 'walk_b', 'run_b']) { const l = clips[`${g}_${d}`]!.frames.map((_, i) => bronze(`${g}_${d}`, i)); expect(l.filter(b => b.n < 16).length, `${g}_${d}`).toBeLessThanOrEqual(2); l.forEach((b, i) => { expect(b.n, `${g}_${d} ${i}`).toBeGreaterThan(4); expect(b.z, `${g}_${d} ${i}`).toBeLessThan(17); }); }
  });
  it('elle part de sa main et y revient : la mettre et l\'ôter commencent et finissent où il faut', () => {
    for (const d of COTES) { const on = `helm_on_b_${d}`, off = `helm_off_b_${d}`, fin = (c: string) => clips[c]!.frames.length - 1; expect(bronze(on, 0).z, on).toBeLessThan(16); expect(bronze(on, fin(on)).z, on).toBeGreaterThan(24); expect(bronze(off, 0).z, off).toBeGreaterThan(24); expect(bronze(off, fin(off)).z, off).toBeLessThan(16); }
  });
  it('on la voit sur lui tant qu\'il l\'a, jamais quand il ne l\'a pas ; la touche dit la même chose', () => {
    const { world: w, robot: r } = avec(), p = w.player; r.wait(1); expect(portee(w.hero.image.clip)).toBe(true); r.walkTo(200, 240); expect(portee(w.hero.image.clip)).toBe(true);
    // il la pose ailleurs : plus rien dans sa main, et la touche ne met rien
    p.hasHelmet = false; r.wait(.5); expect(portee(w.hero.image.clip)).toBe(false); r.tap('lantern'); r.wait(.5); expect(p.helmet).toBe(false);
    p.hasHelmet = true; r.wait(.6); expect(portee(w.hero.image.clip)).toBe(true); r.tap('lantern'); r.wait(.6); expect(p.helmet).toBe(true); expect(portee(w.hero.image.clip)).toBe(false); r.tap('lantern'); r.wait(.8); expect(p.helmet).toBe(false); expect(portee(w.hero.image.clip)).toBe(true);
  });
  it('lanterne en main elle est sous sa cape ; il la pose, et elle est là', () => {
    const { world: w, robot: r } = play({ chars: bodies(), init: q => { q.player.hasHelmet = true; } }); r.wait(.5); expect(portee(w.hero.image.clip)).toBe(false); r.tap('lantern'); r.wait(1); expect(w.lantern.carried).toBe(false); expect(portee(w.hero.image.clip)).toBe(true); r.tap('lantern'); r.wait(1); expect(w.lantern.carried).toBe(true); expect(portee(w.hero.image.clip)).toBe(false);
  });
  it('caché, rien n\'en dépasse ; il se redresse, et elle ressort', () => {
    const { world: w, robot: r } = avec(); r.wait(.5); r.press('veil', true); r.wait(1.5); expect(w.hero.image.clip).toMatch(/^veiled_[nsew]$/); r.press('veil', false); r.wait(1); expect(portee(w.hero.image.clip)).toBe(true);
  });
  it('ce que ses mains tiennent change en plein geste : le geste continue, il ne repart pas du début', () => {
    const { world: w, robot: r } = play({ chars: bodies(), init: q => { q.player.hasHelmet = true; } }), p = w.player; p.frozen = true; r.wait(.3); p.anim = 'put'; r.wait(.2); const avant = w.hero.image; expect(avant.clip).toMatch(/^put_l_/); p.hasLantern = w.lantern.carried = false; r.step(1); expect(w.hero.image.clip).toMatch(/^put_b_/); expect(w.hero.image.frame).toBeGreaterThanOrEqual(avant.frame);
  });
});

describe('sortir par une ouverture, en haut d\'une échelle', () => {
  const mur: Screen = { id: 'mur', y: 100, x0: 20, x1: 380, z0: 0, z1: 90 };
  it.each([[false], [true]])('un seul geste, sans saut, et plus rien de lui à la fin (avec sa petite cloche : %s)', cloche => {
    const { world: w, robot: r } = play({ chars: bodies(), room: { screens: [mur] }, init: q => { q.player.hasLantern = false; q.player.hasHelmet = cloche; } }), p = w.player, REB = 80, dits: string[] = []; p.frozen = true; p.pos = { x: 200, y: 106 }; p.z = 40; p.facing = 'n'; expect(auRebord(w, REB)).toBe(false); p.z = REB - REBORD - 4; expect(auRebord(w, REB)).toBe(true);
    let fini = false; w.run((function* () { yield* franchir(w, { x: 200, mur: 100, rebord: REB }, e => { dits.push(e); }); fini = true; })());
    const z: number[] = [], im: number[] = []; for (let i = 0; i < 60 * 6 && !fini; i++) { r.step(1); z.push(p.z); if (w.hero.image.clip.startsWith('franchit')) { expect(w.hero.image.clip).toBe(cloche ? 'franchit_b_n' : 'franchit_n'); im.push(w.hero.image.frame); } }
    expect(fini).toBe(true); expect(p.visible).toBe(false); expect(dits).toEqual(['rebord', 'hisse', 'botte', 'derriere']); expect(p.hasHelmet).toBe(cloche); expect(p.z).toBe(REB - REBORD);
    z.slice(1).forEach((b, i) => { expect(b - z[i]!).toBeGreaterThanOrEqual(0); expect(b - z[i]!).toBeLessThan(1.2); }); im.slice(1).forEach((b, i) => { expect(b - im[i]!).toBeGreaterThanOrEqual(0); expect(b - im[i]!).toBeLessThanOrEqual(1); }); expect(im.at(-1)!).toBeGreaterThanOrEqual(36);
  });
});
