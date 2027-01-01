/** La balle des souvenirs : une vraie chute, un vrai arrêt, et une seule balle à la fois d'une main à l'autre. */
import { describe, expect, it } from 'vitest';
import { MODELS } from '../src/art/models/index';
import type { Puppet } from '../src/core/types';
import { createInput } from '../src/input/input';
import { Balle, SUR_BOIS } from '../src/levels/balle';
import seuil from '../src/levels/seuil';
import { CONTACT } from '../src/puppets/index';
import { perle } from '../src/puppets/raster';
import { createWorld } from '../src/world/index';
import { quietAudio } from '../src/world/quiet';
import { Robot } from '../src/world/robot';

describe('la balle des souvenirs', { timeout: 60_000 }, () => {
  it('rebondit de moins en moins haut, puis roule et s\'arrête là où on l\'a visée', () => {
    const w = { puppet: (_: string, i: Partial<Puppet>) => ({ x: 0, z: 0, ...i }) as Puppet, audio: { sfx() { /* muet */ } } } as never, b = new Balle(w, 150, 'wood', SUR_BOIS); b.part(375, 23, b.elan(375, 23, 46, 422), 46);
    const sommets: number[] = []; let haut = b.z, monte = true, n = 0;
    for (; n < 900 && !b.posee; n++) { const { x, z } = b; b.vole(); if (!b.calme) expect(b.x).toBeGreaterThanOrEqual(x); if (b.z > z) { monte = true; haut = b.z; } else if (monte && b.z < z) { sommets.push(haut); monte = false; } }
    expect(n).toBeLessThan(600); expect(Math.abs(b.x - 422)).toBeLessThan(1); expect(sommets.length).toBeGreaterThan(2); for (let i = 1; i < sommets.length; i++) expect(sommets[i]!).toBeLessThan(sommets[i - 1]! * .8);
  });

  it('visée juste, elle se balance un rien avant de s\'arrêter, et ne saute jamais', () => {
    const w = { puppet: (_: string, i: Partial<Puppet>) => ({ x: 0, z: 0, ...i }) as Puppet, audio: { sfx() { /* muet */ } } } as never, b = new Balle(w, 150, 'wood', SUR_BOIS); b.part(375, 23, b.elan(375, 23, 46, 422), 46);
    let v = b.vx, recule = 0, pire = 0, sens = 0; for (let n = 0; n < 900 && !b.posee; n++) { const avant = b.ombre.z, x = b.ombre.x; b.vole(); const u = (b.ombre.x - x) * 60; if (!b.ombre.z && !avant) pire = Math.max(pire, Math.abs(u - v)); if (Math.sign(u) !== sens && u) { sens = Math.sign(u); recule++; } v = u; }
    expect(b.posee).toBe(true); expect(recule).toBeGreaterThan(1); expect(recule).toBeLessThan(6); expect(pire).toBeLessThan(12);
  });

  it('reste ronde et de la même grosseur où qu\'elle soit entre deux pixels', () => {
    const R = CONTACT.balle, noir = (x: number, y: number) => { const d = perle(x, y, R, R, { x: 99, y: 99, v: 0 }, 0, 0); let n = 0, mx = 0, my = 0; for (let i = 0; i < d.length; i += 5) { const k = d[i + 2]! < 0 ? (-1 - d[i + 2]!) / 255 : 1; n += k; mx += k * (d[i]! + .5); my += k * (d[i + 1]! + .5); } return { n, x: mx / n, y: my / n }; };
    for (let i = 0; i < 64; i++) { const x = 20 + (i % 8) / 8, y = 20 + Math.floor(i / 8) / 8, q = noir(x, y); expect(Math.abs(q.n / (Math.PI * R * R) - 1)).toBeLessThan(.06); expect(Math.hypot(q.x - x, q.y - y)).toBeLessThan(.06); }
  });

  it('dans la maison : une seule balle d\'un bout à l\'autre, et jamais un à-coup que rien n\'explique', () => {
    const input = createInput(), w = createWorld({ audio: quietAudio(), input, models: MODELS }); w.enter(seuil(), 'start', { bag: ['manteau'], grace: 0, flags: {}, journal: [], playSeconds: 0 });
    const r = new Robot({ world: w, input, step: () => { input.update(); w.step(); } }); r.until(() => !w.player.frozen, 20); r.walkTo(430, 212, { near: 5 }); r.ring(); expect(r.until(() => w.inEcho, 3)).toBe(true);
    type Image = { x: number; z: number; vx: number; vz: number; qui?: Puppet; /** images depuis qu'elle a quitté le sol */ vol: number; /** sa plus grande vitesse, un dixième de seconde */ elan: number[] };
    const pire = { saut: 0, main: 0, air: 0, sol: 0, prise: 0, lacher: 0 }, ou: Record<string, string> = {}; let a: Image | null = null, prises = 0, lachers = 0, vue = 0, libre = 0, n = 0;
    const note = (k: keyof typeof pire, v: number, i: number, p?: string) => { if (v > pire[k]) { pire[k] = v; ou[k] = `image ${i} ${p ?? ''}`; } };
    for (let i = 0; i < 40 * 60 && w.inEcho; i++) {
      r.step(1); n++; const b = w.puppets.get('echo_balle'), e = w.puppets.get('echo_enfant'), m = w.puppets.get('echo_mere'); if (!b || b.alpha < 1) { a = null; continue; } vue++;
      const qui = b.dans?.qui;
      // personne d'autre ne la dessine, et la main qui la tient est bien celle qu'on voit
      for (const p of [m, e]) expect(p?.charge, `image ${i}`).toBe(true);
      const c: Image = { x: b.x, z: b.z, vx: a ? (b.x - a.x) * 60 : 0, vz: a ? (b.z - a.z) * 60 : 0, qui, vol: b.z > .01 ? (a?.vol ?? 0) + 1 : 0, elan: [] }; c.elan = [...(a?.elan ?? []).slice(-5), Math.hypot(c.vx, c.vz)];
      if (a) {
        const dv = Math.hypot(c.vx - a.vx, c.vz - a.vz), nom = `${m?.anim} ${m?.animTime.toFixed(2)} / ${e?.anim} ${e?.animTime.toFixed(2)}`; note('saut', Math.hypot(b.x - a.x, b.z - a.z), i, nom);
        if (qui && !a.qui) { prises++; note('prise', dv, i, nom); } else if (!qui && a.qui) { lachers++; libre = 0; note('lacher', dv, i, nom); } else if (!qui && ++libre < 12 && b.z > .01) note('lacher', dv, i, nom); else if (qui || (c.vol > 2 && a.vol)) note(qui ? 'main' : 'air', dv, i, nom);
          // elle rend au plancher ce qu'elle lui apporte : le choc se compare à sa vitesse d'arrivée
          else note('sol', dv > 65 ? 65 * dv / Math.max(...a.elan) : dv, i, nom);
      }
      a = c;
    }
    expect(w.inEcho).toBe(false); expect(w.flags.echo_E3).toBeTruthy(); expect(n / 60).toBeGreaterThan(30);
    expect(vue).toBeGreaterThan(1200); expect([prises, lachers]).toEqual([3, 3]); const dit = JSON.stringify([pire, ou]);
    // place : jamais plus que ce que fait son lancer le plus fort. Vitesse, px/s d'une image à l'autre : en l'air et de main en main, presque rien ; un bras qui lance pousse fort ; un choc dure plusieurs images
    expect(pire.saut, dit).toBeLessThan(4.8); expect(pire.air, dit).toBeLessThan(12); expect(pire.prise, dit).toBeLessThan(10); expect(pire.lacher, dit).toBeLessThan(30); expect(pire.main, dit).toBeLessThan(100); expect(pire.sol, dit).toBeLessThan(65);
  });
});
