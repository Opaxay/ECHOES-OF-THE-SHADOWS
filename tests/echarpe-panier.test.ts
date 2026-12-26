/** Des gestes qui ont cassé une fois : l'écharpe d'un seul tenant quand il est couché, et le panier que l'on pose. */
import { readFileSync } from 'node:fs';
import { describe, expect, it, vi } from 'vitest';
import type { Puppet } from '../src/core/types';
import { PUPPET_ANIMS, setAnim, updatePuppet } from '../src/puppets/index';
import { voisin } from '../src/puppets/voisin';
import { loadPng } from '../tools/paint/kit';

describe('l\'écharpe, quand il est couché', () => {
  /** ses cinq rouges (tools/chars/hero.ts) */
  const ROUGES = new Set([0x3c0e24, 0x7a1a30, 0xb42a3c, 0xe04440, 0xff8a58]);
  /** De combien de morceaux elle est faite sur chaque image. Deux pixels d'écart ne la coupent pas : la bretelle du sac passe dessus. */
  function morceaux(atlas: string, clip: string): number[] {
    const f = `public/art/chars/${atlas}`, { frames } = (JSON.parse(readFileSync(`${f}.json`, 'utf8')) as { clips: Record<string, { frames: number[][] }> }).clips[clip]!, im = loadPng(`${f}.albedo.png`);
    return frames.map(([x, y, w, h]) => {
      const reste = new Set<number>(); for (let b = 0; b < h!; b++) for (let a = 0; a < w!; a++) { const i = ((y! + b) * im.w + x! + a) * 4, d = im.data; if (d[i + 3] && ROUGES.has(d[i]! << 16 | d[i + 1]! << 8 | d[i + 2]!)) reste.add(b * 1000 + a); }
      let n = 0; for (const o of reste) { n++; const pile = [o]; reste.delete(o); while (pile.length) { const c = pile.pop()!; for (let b = -2; b <= 2; b++) for (let a = -2; a <= 2; a++) if (reste.delete(c + b * 1000 + a)) pile.push(c + b * 1000 + a); } } return n;
    });
  }
  it('d\'un seul tenant : au lit, au réveil, à terre', () => {
    // au réveil, tant qu'il est sous la couverture ; à terre, jusqu'à ce qu'il soit à genoux
    for (const [atlas, clip, a] of [['hero2', 'lit_dort_s', 40], ['hero2', 'lit_reveil_s', 30], ['hero2', 'gisant_s', 48], ['hero', 'wake_s', 46]] as const) expect(morceaux(atlas, clip).slice(0, a).filter(n => n !== 1), clip).toEqual([]);
  });
});

describe('celle qui pose son panier', () => {
  const DT = 1 / 60, POSE = PUPPET_ANIMS.voisin.pose_affaires!, FIN = POSE.duree;
  /** Le geste joué une fois, puis l'écoute, comme dans le souvenir : ce qu'on voit à chaque image. */
  function film() {
    const p: Puppet = { kind: 'voisin', forme: 10, anim: 'pose_affaires', x: 194, z: 0, screenId: 'mur', scale: 1, facing: 1, animTime: 0, alpha: 1, eyes: 0, dread: 0 }, vu = vi.spyOn(voisin, 'poser'), l = [];
    for (let i = 0; i < (FIN + 2) * 60; i++) {
      if (i === Math.round((FIN + 1) * 60)) setAnim(p, 'ecoute'); vu.mockClear(); const evts = updatePuppet(p, DT), s = vu.mock.results.at(-1)!.value as ReturnType<typeof voisin.poser>, laisse = vu.mock.calls.at(-1)![0].laisse, { q } = s;
      l.push({ t: p.animTime, evts, x: p.x, panier: laisse ?? s.anse, montre: laisse ? 1 : q.panier!, mains: [s.mg, s.md], pieds: [1, 2].map(k => ({ x: p.x + q[`f${k}k`]! * 2.6, y: q[`f${k}l`]! })) });
    }
    vu.mockRestore(); return l;
  }
  it('il est à son bras dès la première image, il descend sans saut, il touche au bon moment et ne bouge plus', () => {
    const l = film(), k = l.findIndex(i => i.evts.includes('pose')), sol = l[k]!; expect(k).toBeGreaterThan(0); expect(l.every(i => i.montre > .99)).toBe(true);
    for (let i = 1; i < l.length; i++) expect(Math.hypot(l[i]!.x + l[i]!.panier.u - l[i - 1]!.x - l[i - 1]!.panier.u, l[i]!.panier.v - l[i - 1]!.panier.v), `image ${i}`).toBeLessThan(.6);
    expect(l[k - 6]!.panier.v).toBeGreaterThan(9.05); expect(sol.panier.v).toBeCloseTo(9, 1); for (const i of l.slice(k + 2)) expect([i.x + i.panier.u, i.panier.v]).toEqual([l.at(-1)!.x + l.at(-1)!.panier.u, 9]);
    // les deux mains sont à l'anse quand il touche, et n'y sont plus à la fin
    for (const m of sol.mains) expect(Math.hypot(m.u - sol.panier.u, m.v - sol.panier.v)).toBeLessThan(2); for (const m of l.at(-1)!.mains) expect(Math.hypot(m.u - 15.6, m.v - 9)).toBeGreaterThan(10);
  });
  it('un pied posé ne glisse pas', () => { const l = film().filter(i => i.t < FIN); for (let i = 1; i < l.length; i++) l[i]!.pieds.forEach((f, k) => { const a = l[i - 1]!.pieds[k]!; if (!f.y && !a.y) expect(Math.abs(f.x - a.x), `pied ${k + 1}, image ${i}`).toBeLessThan(.02); }); });
});
