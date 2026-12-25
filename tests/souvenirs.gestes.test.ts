/** Trois souvenirs que le créateur a vus sauter : image par image, personne ne se téléporte, les pieds posés restent où ils sont, et la balle est toujours quelque part. */
import { describe, expect, it } from 'vitest';
import { MODELS } from '../src/art/models/index';
import type { Puppet } from '../src/core/types';
import { createInput } from '../src/input/input';
import type { Level, World } from '../src/levels/api';
import puits from '../src/levels/puits';
import { TRAITS, TRAITS_RETOUR } from '../src/levels/puits.dessins';
import seuil from '../src/levels/seuil';
import { attache, CONTACT, TRAITS_ENFANT, visibles } from '../src/puppets/index';
import { createWorld } from '../src/world/index';
import { quietAudio } from '../src/world/quiet';
import { Robot } from '../src/world/robot';

type Point = { x: number; z: number };
/** les pieds dans la liste des articulations, et la hauteur sous laquelle ils portent */
const PIEDS: Partial<Record<Puppet['kind'], [number[], number]>> = { chien: [[5, 7, 9, 11], 1.2], enfant: [[10, 12], 2.2], mere: [[10, 12], 2.2] };
/** le bout du visage : il change de bord d'une image à l'autre quand une tête passe de face */
const NEZ: Partial<Record<Puppet['kind'], number>> = { chien: 3, enfant: 4, mere: 4 };
const loin = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.z - b.z);

/** Joue le souvenir en entier et rend, pour chacun, le plus grand saut du corps, d'une articulation, et d'un pied posé, en une image. */
function joue(level: Level, point: string, x: number, y: number, image: (gens: Map<string, Puppet>, w: World) => void) {
  const input = createInput(), w = createWorld({ audio: quietAudio(), input, models: MODELS }); w.enter(level, point, { bag: [], grace: 0, flags: {}, journal: [], playSeconds: 0 });
  const r = new Robot({ world: w, input, step: () => { input.update(); w.step(); } }); r.wait(1); r.until(() => !w.player.frozen, 60); for (const v of w.watchers) { v.state = 'script'; v.pos = { x: 860, y: 320 }; }
  r.walkTo(x, y, { near: 6 }); r.wait(2); r.ring(); expect(r.until(() => w.inEcho, 2)).toBe(true);
  const avant = new Map<string, { p: Point; o: Point[] }>(), pire: Record<string, { corps: number; membre: number; pied: number }> = {}; let n = 0;
  for (; n < 60 * 60 && w.inEcho; n++) {
    r.step(1); if (!w.inEcho) break; const gens = new Map([...w.puppets].filter(([, p]) => p.echo)); image(gens, w);
    for (const [id, p] of gens) {
      const pieds = PIEDS[p.kind]; if (!pieds) continue; const o = visibles(p), a = avant.get(id), q = pire[id] ??= { corps: 0, membre: 0, pied: 0 };
      if (a && (p.alpha ?? 1) > .05) { q.corps = Math.max(q.corps, loin(a.p, p)); o.forEach((b, i) => { if (i !== NEZ[p.kind]) q.membre = Math.max(q.membre, loin(a.o[i]!, b)); }); for (const i of pieds[0]) if (a.o[i]!.z - a.p.z < pieds[1] && o[i]!.z - p.z < pieds[1]) q.pied = Math.max(q.pied, Math.abs(o[i]!.x - a.o[i]!.x)); }
      avant.set(id, { p: { x: p.x, z: p.z }, o });
    }
  }
  return { w, pire, duree: n / 60 };
}

describe('les gestes des souvenirs', { timeout: 120_000 }, () => {
  it('la balle : une seule, toujours quelque part, dans une main, une gueule ou l\'air, et elle finit à sa place', () => {
    let avant: Point | null = null, main = 0, libre = 0, efface = false, avantLibre = false; const fin = { x: 0, z: 9 };
    const { w, pire, duree } = joue(puits(), 'ami', 256, 258, gens => {
      const b = gens.get('echo_balle'), c = gens.get('echo_chien'), e = gens.get('echo_enfant'), seule = !!b && b.alpha > 0; if (!c || !e || (efface ||= seule && b.alpha < 1)) return;
      expect(seule && c.forme === 1).toBe(false); const t = c.forme === 1 ? attache(c, 'bouche')! : attache(e, 'bout')!, ici = seule ? { x: b.x, z: b.z } : { x: t.x, z: t.z - CONTACT.balle };
      if (avant) { const d = loin(avant, ici); if (seule || avantLibre || c.forme === 1) libre = Math.max(libre, d); else main = Math.max(main, d); } avant = ici; avantLibre = seule; if (seule) Object.assign(fin, ici);
    });
    expect(w.flags.echo_balle).toBe(1); expect(duree).toBeLessThan(29.5); expect(Math.abs(fin.x - 252)).toBeLessThan(.5); expect(fin.z).toBe(0);
    // la main fouette au moment du lancer ; lâchée ou dans la gueule, elle ne va jamais plus vite que ce lancer
    expect(main).toBeLessThan(6); expect(libre).toBeLessThan(4.5);
    for (const q of Object.values(pire)) { expect(q.corps).toBeLessThan(2.2); expect(q.membre).toBeLessThan(6.5); expect(q.pied).toBeLessThan(1); }
  });
  it('l\'échelle : le trait naît sous le caillou, et personne ne saute, même en tombant', () => {
    let ecart = 0, traces = 0;
    const { w, pire } = joue(puits(), 'ami', 572, 262, (gens, q) => {
      const e = gens.get('echo_enfant'); if (e?.anim !== 'dessine_barreaux') return; const n = TRAITS_ENFANT.findIndex(t => e.animTime > t.de + .05 && e.animTime < t.a - .05); if (n < 0) return;
      const s = q.extraSprites.at(-1)!, k = TRAITS.indexOf(s.frame), bout = attache(e, 'bout')!; traces++; ecart = Math.max(ecart, loin(bout, { x: s.x - 10.5 + (k < 0 ? 21 - TRAITS_RETOUR.indexOf(s.frame) : k), z: TRAITS_ENFANT[n]!.z }));
    });
    expect(w.flags.echo_echelle).toBe(1); expect(traces).toBeGreaterThan(120); expect(ecart).toBeLessThan(3);
    // une chute libre d'un barreau : trois pixels par image, pas davantage
    for (const q of Object.values(pire)) { expect(q.corps).toBeLessThan(3.2); expect(q.membre).toBeLessThan(6.5); expect(q.pied).toBeLessThan(1.8); }
  });
  it('le lit : il n\'en sort jamais, elle vient à lui', () => {
    let vus = 0;
    const { w, pire } = joue(seuil(), 'start', 118, 210, gens => { const e = gens.get('echo_enfant'), m = gens.get('echo_mere'); if (!e || !m) return; vus++; expect([e.x, e.z]).toEqual([66, 17]); expect(m.facing).toBe(-1); });
    expect(w.flags.echo_E2).toBe(1); expect(vus).toBeGreaterThan(2000);
    expect(pire.echo_mere!.corps).toBeLessThan(1); expect(pire.echo_mere!.pied).toBeLessThan(.2); for (const q of Object.values(pire)) expect(q.membre).toBeLessThan(4);
  });
  it.each([['E1', 398, 266, 28], ['E3', 500, 192, 34], ['E4', 715, 196, 45]] as const)('%s : chaque pas est un vrai pas, et la mère reste où son ombre se lit', (id, x, y, s) => {
    let cachee = 0;
    // la niche et le manteau de la cheminée ne reçoivent pas d'ombre : debout, elle n'y laisse pas sa tête
    const { w, pire, duree } = joue(seuil(), 'start', x, y, gens => { const m = gens.get('echo_mere'); if (!m || m.alpha < .5) return; const t = visibles(m)[3]!; if (t.z > 47 && ((t.x > 386 && t.x < 410) || (t.x > 466 && t.x < 566))) cachee++; });
    expect(w.flags[`echo_${id}`]).toBe(1); expect(Math.abs(duree - s)).toBeLessThan(s * .1); expect(cachee).toBe(0);
    for (const q of Object.values(pire)) { expect(q.corps).toBeLessThan(1.5); expect(q.membre).toBeLessThan(6.8); expect(q.pied).toBeLessThan(.9); }
  });
});
