/** Échap pendant un souvenir : on en sort à n'importe quel instant, le lieu redevient ce qu'il était, et la cloche le rappelle en entier. */
import { describe, expect, it } from 'vitest';
import type { MusicId, SfxOpts, Silence } from '../src/core/types';
import { MODELS } from '../src/art/models/index';
import { createInput } from '../src/input/input';
import lavoir from '../src/levels/lavoir';
import puits from '../src/levels/puits';
import seuil from '../src/levels/seuil';
import type { Level } from '../src/levels/api';
import { createWorld } from '../src/world/index';
import { quietAudio } from '../src/world/quiet';
import { Robot } from '../src/world/robot';
import { play } from './world.kit';

const LIEUX: [string, () => Level, string, { id: string; x: number; y: number }[]][] = [
  ['puits', puits, 'ami', [{ id: 'balle', x: 256, y: 258 }, { id: 'echelle', x: 572, y: 262 }]],
  ['lavoir', lavoir, 'draps', [{ id: 'lavoir_soif', x: 236, y: 336 }, { id: 'lavoir_eteigneur', x: 402, y: 200 }]],
  ['seuil', seuil, 'start', [{ id: 'E1', x: 398, y: 266 }, { id: 'E2', x: 118, y: 210 }, { id: 'E3', x: 500, y: 192 }, { id: 'E4', x: 700, y: 196 }]],
];
function start(level: Level, point: string) {
  const son = { tu: null as Silence | null, musique: '' as MusicId | '', tard: [] as { id: string; o: SfxOpts }[] }, input = createInput(), w = createWorld({ audio: { ...quietAudio(), hush: s => { son.tu = s; }, music: id => { son.musique = id; }, sfx: (id, o = {}) => { son.tard.push({ id, o }); } }, input, models: MODELS });
  w.enter(level, point, { bag: [], grace: 0, flags: {}, journal: [], playSeconds: 0 }); const r = new Robot({ world: w, input, step: () => { input.update(); w.step(); } }); r.wait(1); r.until(() => !w.player.frozen, 60);
  for (const v of w.watchers) { v.state = 'script'; v.pos = { x: 860, y: 320 }; } return { w, r, son };
}

describe('sortir d\'un souvenir', { timeout: 120_000 }, () => {
  for (const [nom, fabrique, point, liste] of LIEUX) for (const s of liste) it(`${nom} : ${s.id}`, () => {
    const { w, r, son } = start(fabrique(), point); r.walkTo(s.x, s.y, { near: 6 }); r.wait(6); const lampe = () => w.lights.map(l => [l.id, Math.round(l.intensity * 20) / 20]);
    const avant = { dessins: w.extraSprites.length, gens: [...w.puppets.keys()].sort(), scripts: w.scripts.count, croquis: [...w.journal], lumieres: lampe(), vus: Object.keys(w.flags).filter(f => f.startsWith('echo_')).length };
    for (const t of [.2, .8, 1.6, 3, 5, 8, 11.5, 15, 19, 24]) {
      r.ring(); expect(r.until(() => w.inEcho, 2), `${t}`).toBe(true); r.wait(t); if (!w.inEcho) break;
      r.tap('cancel'); expect(w.inEcho, `${t}`).toBe(false); expect(w.camera.focus).toBeNull(); expect(son.tu).toBeNull(); expect(w.player.frozen).toBe(false);
      // l'image se dissipe, puis il n'en reste rien
      r.wait(1.3); const n = son.tard.length; r.wait(2.2); const ici = `${s.id} quitté à ${t} s`;
      expect([...w.puppets.keys()].sort(), ici).toEqual(avant.gens); expect(w.extraSprites.length, ici).toBe(avant.dessins); expect(w.scripts.count, ici).toBeLessThanOrEqual(avant.scripts + 1); expect(w.post.vignette, ici).toBeCloseTo(.35); expect(w.ambience.echo, ici).toBe(0); expect(lampe(), ici).toEqual(avant.lumieres);
      expect(son.tard.slice(n).map(q => q.id).filter(id => /^(child|mother|watcher|dog_(happy|whine)|knock|door|gate)/.test(id) && nom === 'seuil'), ici).toEqual([]); expect(son.musique, ici).not.toBe('echo');
      expect(w.journal, ici).toEqual(avant.croquis); expect(w.flags['echo_' + s.id], ici).toBeUndefined();
    }
    // la cloche le rappelle, depuis le début ; cette fois il va au bout, et le carnet s'en souvient
    expect(r.echo(90)).toBe(true); expect(w.flags['echo_' + s.id]).toBe(1); expect(w.journal.length).toBeGreaterThan(avant.croquis.length); r.wait(1.5); expect([...w.puppets.keys()].sort()).toEqual(avant.gens);
  });

  it('un geste lancé par la scène, même tard, s\'arrête avec elle ; ce qu\'elle a emprunté est rendu', () => {
    const rendu: string[] = []; let tours = 0;
    const { world: w, robot: r } = play({ echoes: [{ id: 'e', at: { x: 100, y: 180 }, r: 90, *play(q) {
      const d = { frame: null as never, x: 100, y: 101, z: 0, alpha: .8 }; q.extraSprites.push(d); q.post.vignette = .8;
      try { q.run((function* () { yield .5; q.puppet('tardif', { kind: 'chien', x: 120, screenId: 'mur' }); q.run((function* () { try { for (;;) { tours++; yield 0; } } finally { rendu.push('geste'); } })()); yield 30; })()); yield 30; } finally { rendu.push('scene'); q.extraSprites = q.extraSprites.filter(s => s !== d); }
    } }] });
    r.ring(); r.until(() => w.inEcho, 2); r.wait(2); expect(w.puppets.get('tardif')?.echo).toBe(true); r.tap('cancel'); expect(rendu.sort()).toEqual(['geste', 'scene']); const n = tours; expect(w.extraSprites[0]!.alpha).toBeGreaterThan(.5); expect(w.post.vignette).toBeGreaterThan(.6);
    r.wait(1); expect(tours).toBe(n); expect(w.extraSprites).toEqual([]); expect(w.puppets.size).toBe(0); expect(w.post.vignette).toBeCloseTo(.35);
  });
  it('le même appui ne range pas l\'objet qu\'on tient ; l\'appui suivant, si', () => {
    const { world: w, robot: r } = play({ init: q => { q.player.bag[0] = 'balle'; }, echoes: [{ id: 'e', at: { x: 100, y: 180 }, r: 90, *play() { yield 30; } }] });
    w.flags.echo_e = 1; r.ring(); r.until(() => w.inEcho, 2); r.wait(1); r.tap('slot1'); expect(w.hand.item).toBe('balle'); r.tap('cancel'); expect(w.inEcho).toBe(false); expect(w.hand.item).toBe('balle'); r.tap('cancel'); expect(w.hand.item).toBeNull();
  });
});
