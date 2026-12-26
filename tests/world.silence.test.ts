/** Les silences : qui les pose, qui les lève, et jamais un seul de coincé. */
import { describe, expect, it } from 'vitest';
import type { SilenceZone } from '../src/core/types';
import type { EchoScene } from '../src/levels/api';
import { Voices } from '../src/audio/voices';
import { play, watcher } from './world.kit';

const zone = (o: Partial<SilenceZone> = {}): SilenceZone => ({ id: 'z', rect: { x: 100, y: 230, w: 40, h: 40 }, depth: 1, fade: .5, back: 2, ...o });
const hushes = (log: string[]) => log.filter(l => l.startsWith('hush'));
/** Le moteur est-il en silence à la fin de ce journal ? */
const shut = (log: string[]) => (hushes(log).at(-1) ?? 'hush:-').startsWith('hush:-') === false;
const IN = { x: 120, y: 250 }, OUT = { x: 240, y: 250 };
const start = (z = zone(), o: Parameters<typeof play>[0] = {}) => {
  const g = play({ ...o, room: { silences: [z], ...o.room } }); g.log.length = 0;
  return { ...g, go: (p: { x: number; y: number }) => { g.world.hero.teleport(p, 0); g.robot.step(2); } };
};

describe('zones de silence', () => {
  it('coupe à l\'entrée, une seule fois, et rend à la sortie', () => {
    const { log, go, robot } = start();
    go(IN); robot.step(60); expect(hushes(log)).toEqual(['hush:1']);
    go(OUT); robot.step(60); expect(hushes(log)).toEqual(['hush:1', 'hush:-2']);
    go(IN); expect(hushes(log)).toHaveLength(3);
  });
  it('`after` : un simple passage n\'éteint rien, il faut s\'y attarder', () => {
    const { log, go, robot } = start(zone({ after: 1.5 })); go(IN); robot.step(60); go(OUT); robot.step(30); expect(hushes(log)).toEqual([]);
    go(IN); robot.step(60); expect(hushes(log)).toEqual([]); robot.step(40); expect(hushes(log)).toEqual(['hush:1']);
  });
  it('ne clignote pas au bord : on ne sort que 10 px plus loin', () => {
    const { log, go } = start(); go({ x: 138, y: 250 });
    for (const x of [142, 139, 149, 141, 150]) go({ x, y: 250 });
    expect(hushes(log)).toEqual(['hush:1']); go({ x: 151, y: 250 }); expect(shut(log)).toBe(false);
    go({ x: 145, y: 250 }); expect(shut(log)).toBe(false); // la marge ne fait pas entrer
  });
  it('`once` ne sert qu\'une fois, et la sauvegarde s\'en souvient', () => {
    const { log, go, world, saves } = start(zone({ once: true })); go(IN); go(OUT); go(IN); expect(hushes(log)).toEqual(['hush:1', 'hush:-2']);
    world.checkpoint('loin'); expect(saves.at(-1)!.flags['silence_z']).toBe(1);
  });
  it('charger une partie dans la zone : le silence revient, sauf s\'il a déjà servi', () => {
    const inside = { spawn: { start: IN, loin: IN } }, fresh = play({ room: { silences: [zone({ once: true })], ...inside } }); expect(shut(fresh.log)).toBe(true);
    const keep = (flags: Record<string, number>) => ({ bag: [], grace: 0, journal: [], flags, playSeconds: 0 });
    expect(shut(play({ room: { silences: [zone({ once: true })], ...inside }, keep: keep({ silence_z: 1 }) }).log)).toBe(false);
  });
  it('changer de lieu ou revenir au titre rend tout, tout de suite', () => {
    const { log, go, world } = start(); go(IN); world.quiet(); expect(hushes(log).at(-1)).toBe('hush:-0');
    const b = start(); b.go(IN); b.world.enter({ ...b.world.level, room: { ...b.world.room, silences: [] } }, 'start'); b.robot.step(30); expect(shut(b.log)).toBe(false);
  });
  it('ne change rien au jeu : un pas s\'y entend pareil', () => {
    const run = (silences: SilenceZone[]) => {
      const { world, robot } = play({ room: { silences, spawn: { start: IN, loin: IN } }, init: w => { w.watchers.push(watcher({ pos: { x: 230, y: 250 }, heat: 0 })); w.lantern.lit = false; } });
      robot.hold('right', 90); robot.step(60); return world.watchers.map(v => [v.state, v.pos.x, v.pos.y]);
    };
    expect(run([zone()])).toEqual(run([])); expect(run([zone()])[0]![0]).not.toBe('ronde');
  });
});

describe('capture', () => {
  it('dans une zone : le son revient avant le choc, et reste tant que tout n\'est pas fini', () => {
    const { log, world, robot } = play({ room: { silences: [zone()], spawn: { start: IN, loin: IN } } }); expect(shut(log)).toBe(true);
    world.snuff(); robot.step(3); expect(shut(log)).toBe(false); const at = log.length;
    robot.step(150); expect(world.inSnuff).toBe(true); expect(hushes(log.slice(at))).toEqual([]);
    robot.until(() => !world.inSnuff, 12); robot.step(5); expect(shut(log)).toBe(true); // réveillé dedans : la zone reprend
  });
  it('lève aussi un silence demandé par le niveau', () => {
    const { log, world, robot } = start(); world.audio.hush!({ depth: 1, fade: 0 }); expect(shut(log)).toBe(true);
    world.snuff(); robot.step(3); expect(shut(log)).toBe(false);
  });
});

describe('le niveau et les souvenirs passent avant la zone', () => {
  it('un silence demandé par le niveau tient quand on traverse la zone, puis elle reprend', () => {
    const { log, go, world, robot } = start(); world.audio.hush!({ depth: .4, fade: 1 }); go(IN); go(OUT); go(IN); expect(hushes(log)).toEqual(['hush:0.4']);
    world.audio.hush!(null, 1); robot.step(2); expect(hushes(log)).toEqual(['hush:0.4', 'hush:1']);
    go(OUT); world.audio.hush!({ depth: .4, fade: 1 }); world.audio.hush!(null, 3); robot.step(2); expect(hushes(log).at(-1)).toBe('hush:-3');
  });
  it('un silence demandé pendant `init` survit à l\'entrée dans le lieu', () => {
    expect(shut(play({ init: w => w.audio.hush!({ depth: 1, fade: 0 }) }).log)).toBe(true);
  });
  const scene = (once: boolean): [SilenceZone, EchoScene] => [zone({ once }), { id: 'e', at: IN, r: 60, play: function* () { yield 1; } }];
  it('la cloche et le souvenir s\'entendent ; une zone unique ne revient plus', () => {
    for (const once of [true, false]) {
      const [z, e] = scene(once), { log, go, world, robot } = start(z, { echoes: [e] }); go(IN); expect(shut(log)).toBe(true);
      robot.ring(); robot.until(() => world.inEcho, 3); expect(shut(log)).toBe(false); robot.until(() => !world.inEcho, 12); robot.step(300);
      expect(shut(log)).toBe(!once);
    }
  });
});

/** Un moteur sonore qui ne fait que compter les prises lancées. */
function oreille() {
  let lances = 0; const rien = () => { /* muet */ }, param = () => ({ value: 1, cancelScheduledValues: rien, setTargetAtTime: rien });
  const noeud = () => ({ gain: param(), frequency: param(), Q: param(), pan: param(), playbackRate: param(), buffer: null, connect: (q: unknown) => q, disconnect: rien, stop: rien, start: () => { lances++; } });
  const veil = { in: noeud(), duck: noeud() }, ctx = { createGain: noeud, createBiquadFilter: noeud, createStereoPanner: noeud, createBufferSource: noeud };
  const g = { now: 0, ctx, decor: [], world: veil, music: veil, beds: veil, kept: noeud(), near: noeud(), menu: noeud(), front: noeud(), past: noeud(), pastSend: noeud(), roomSend: noeud(), bone: noeud(), ground: noeud(), helm: 0, quake: rien, duck: rien }, loader = { get: () => ({ buffer: { duration: 2 }, lead: 0 }), load: () => Promise.resolve(null) };
  const voix = new Voices(g as unknown as ConstructorParameters<typeof Voices>[0], loader as unknown as ConstructorParameters<typeof Voices>[1]);
  return { voix, g, joue: (id: 'bell' | 'crow') => { const n = lances; voix.play(id); return lances > n; } };
}

describe('sa cloche répond toujours', () => {
  it('aucun silence voulu ne l\'éteint, même total, même s\'il ne la nomme pas', () => {
    for (const keep of [undefined, [], ['corps'], ['rope'], ['corps', 'bell']] as const) for (const depth of [.6, 1]) {
      const { voix, g, joue } = oreille(); expect(joue('bell')).toBe(true); voix.hush({ depth, fade: .5, ...(keep ? { keep } : {}) }); g.now = 3; voix.sealed();
      expect(joue('bell'), `${depth} ${keep?.join() ?? '-'}`).toBe(true); expect(voix.spares('bell')).toBe(true); expect(joue('crow'), 'le reste du monde se tait').toBe(depth < 1);
    }
  });
});
