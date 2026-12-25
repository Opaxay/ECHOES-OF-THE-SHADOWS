/** La Fenêtre jouée par de vraies entrées : le chemin entier, à l'oreille ou à l'oeil, les erreurs, les choix d'avant, et chaque reprise. */
import { describe, expect, it } from 'vitest';
import type { SaveData } from '../src/core/types';
import { MODELS } from '../src/art/models/index';
import { createInput } from '../src/input/input';
import fenetre from '../src/levels/fenetre';
import { BANDE, CADRE, PLAINE } from '../src/levels/fenetre.room';
import { createWorld } from '../src/world/index';
import { quietAudio } from '../src/world/quiet';
import { Robot } from '../src/world/robot';

function start(point = 'start', flags: Record<string, number> = {}, grace = 0) {
  const log: string[] = [], saves: SaveData[] = [], fins: unknown[] = [], input = createInput(), audio = quietAudio(log), notes: ({ x?: number; y?: number; beat?: number } | null)[] = [], boucle = audio.loop.bind(audio);
  audio.loop = (cle, id, o) => { if (cle === 'soleil') notes.push(o ? { ...o } : null); boucle(cle, id, o); };
  const w = createWorld({ audio, input, models: MODELS, onSave: d => { saves.push(structuredClone(d)); }, onEnd: n => { fins.push(n); } }), niveau = fenetre(); let defaits = 0; niveau.onFaded = () => { defaits++; };
  w.enter(niveau, point, { bag: [], grace, flags, journal: [], playSeconds: 0 }); const r = new Robot({ world: w, input, step: () => { input.update(); w.step(); } }); r.wait(.4);
  const va = (x: number, y: number, s: number) => { input.injectMove({ x, y }); r.wait(s); input.injectMove({ x: 0, y: 0 }); }, touche = (a: 'lantern' | 'use', n = 4) => { r.press(a, true); r.step(n); r.press(a, false); r.step(2); };
  /** du cerf-volant au corps, puis tout droit */
  const marcher = (s = 6) => { r.walkTo(478, 925, { near: 4, seconds: 6 }); r.walkTo(462, 850, { near: 4, seconds: 6 }); r.walkTo(500, 790, { near: 4, seconds: 6 }); va(0, -1, s); };
  const coiffer = () => { touche('lantern'); r.wait(1.1); touche('lantern'); r.wait(1); return w.player.helmet; };
  /** cherche avec ce qu'un sens lui donne : `oreille`, le côté et le battement ; `oeil`, la braise. Jamais la position elle-même */
  const chercher = (sens: 'oreille' | 'oeil') => {
    for (let i = 0; i < 90; i++) {
      const p = w.player.pos, n = notes.at(-1), a = sens === 'oeil' ? w.warm?.pos : n && { x: n.x!, y: n.y! }; if (!a) return false;
      if (sens === 'oreille') { const b = n!.beat!; if (b < .4) return true; const dx = a.x - p.x; if (Math.abs(dx) > 9) va(Math.sign(dx), 0, .15); else { const avant = b; va(0, 1, .2); if (notes.at(-1)!.beat! > avant) va(0, -1, .4); } }
      else { const d = Math.hypot(a.x - p.x, a.y - p.y); if (d < 26) return true; va((a.x - p.x) / d, (a.y - p.y) / d, .15); }
    } return false;
  };
  const oter = () => { touche('lantern'); r.wait(3.4); return w.checkpointId === 'fenetre'; };
  const lire = () => { touche('use'); return r.until(() => w.checkpointId === 'page', 40); }, revoir = () => { touche('use'); return r.until(() => w.checkpointId === 'echo', 60); }, prendre = () => { touche('use'); return r.until(() => fins.length > 0, 25); };
  return { w, r, log, saves, fins, input, notes, va, touche, marcher, coiffer, chercher, oter, lire, revoir, prendre, defaits: () => defaits };
}

describe('la fenêtre', { timeout: 120_000 }, () => {
  it('le chemin entier, à l’oreille puis à l’oeil', () => {
    for (const sens of ['oreille', 'oeil'] as const) {
      const j = start('start', { seuil: 1 }); j.marcher(); expect(j.defaits()).toBe(0); expect(j.w.checkpointId).toBe('plaine'); expect(j.coiffer()).toBe(true); expect(j.chercher(sens), sens).toBe(true); expect(j.oter(), sens).toBe(true);
      expect(j.w.puppets.has('mere')).toBe(true); expect(j.lire()).toBe(true); j.r.wait(1); expect(j.revoir()).toBe(true); j.r.wait(1); expect(j.prendre()).toBe(true); expect(j.fins).toEqual([{ level: 'murs', checkpoint: 'start' }]);
      expect(j.log.filter(l => /\bheart\b/.test(l)).length).toBe(1);
    }
  });
  it('la marche n’arrive jamais, et le soleil garde ses bords', () => {
    const j = start('plaine'); j.va(0, -1, 40); expect(j.w.player.pos.y).toBeGreaterThan(BANDE.y - 2); expect(j.w.checkpointId).toBe('plaine'); expect(j.defaits()).toBe(0);
    j.va(1, 0, 6); expect(j.defaits()).toBeGreaterThan(0); expect(j.w.player.pos.x).toBeLessThan(PLAINE.w);
  });
  it('ôtée trop loin, rien n’a changé ; et la lanterne se reprend', () => {
    const j = start('plaine'); j.va(0, -1, 9); const p = { ...j.w.player.pos }; expect(j.coiffer()).toBe(true); j.va(1, 0, 2.5); expect(j.w.player.helmet).toBe(true); j.touche('lantern'); j.r.wait(1);
    expect(j.w.warm).toBeNull(); expect(Math.hypot(j.w.player.pos.x - p.x, j.w.player.pos.y - p.y)).toBeLessThan(3); expect(j.w.camera.bounds.w).toBe(980); expect(j.notes.at(-1)).toBeNull();
    expect(j.r.use('lanterne')).toBe(true); j.r.wait(.6); expect(j.w.player.hasLantern).toBe(true); expect(j.coiffer()).toBe(true); expect(j.chercher('oeil')).toBe(true); expect(j.oter()).toBe(true);
  });
  it('sous la cloche, elle ne s’éloigne jamais hors de l’image, et chaque pas compte', () => {
    const j = start('plaine'); expect(j.coiffer()).toBe(true); for (const [x, y] of [[1, 0], [0, 1], [-1, 0], [0, -1], [.7, .7]] as const) { j.va(x, y, 4); const a = j.w.warm!.pos, p = j.w.player.pos; expect(Math.abs(a.x - p.x)).toBeLessThan(170); expect(Math.abs(a.y - p.y)).toBeLessThan(100); expect(j.defaits()).toBe(0); } expect(j.chercher('oreille')).toBe(true); expect(j.oter()).toBe(true);
    // une minute vers l'est, sans jamais rien heurter ; vers le sud, la bande se déroule à l'envers et la lanterne reste près du départ
    const q = start('plaine'); q.va(0, -1, 14); expect(q.coiffer()).toBe(true); const x = q.w.player.pos.x; q.va(1, 0, 60); expect(q.w.player.pos.x - x).toBeGreaterThan(3500); q.va(0, 1, 30); q.touche('lantern'); q.r.wait(1.2); const l = q.w.hotspots.find(h => h.id === 'lanterne')!; expect(Math.hypot(l.x - q.w.player.pos.x, l.y - q.w.player.pos.y)).toBeLessThan(40);
  });
  it('tous les appuis, du plus bref au plus long', () => {
    for (const n of [1, 3, 7, 14, 20, 27, 34, 40]) {
      const j = start('plaine'); for (let i = 0; i < 12 && !j.w.player.helmet; i++) { j.touche('lantern', n); j.r.step(n); } j.r.wait(1.2); for (let i = 0; i < 6 && !j.w.player.helmet; i++) { j.touche('lantern', n); j.r.wait(1); }
      expect(j.w.player.helmet, `${n}`).toBe(true); expect(j.chercher('oeil'), `${n}`).toBe(true); for (let i = 0; i < 6 && j.w.checkpointId !== 'fenetre'; i++) { j.touche('lantern', n); j.r.wait(.9); } expect(j.w.checkpointId, `${n}`).toBe('fenetre');
    }
  });
  it('la touche d’action martelée mène au bout, sans rien casser', () => {
    for (const n of [2, 17, 38]) { const j = start('fenetre', { porte_fin: n > 10 ? -1 : 1 }, n > 20 ? -.6 : .5); j.r.until(() => { if (j.w.time * 60 % (n * 2) < n) j.input.inject('use', true); else j.input.inject('use', false); return j.fins.length > 0; }, 150); expect(j.fins.length, `${n}`).toBe(1); }
  });
  it('chaque reprise, avec les choix d’avant ou sans eux', () => {
    for (const [f, g] of [[{}, 0], [{ seuil: -1, porte_fin: -1 }, -.8], [{ seuil: 1, porte_fin: 1, toits_haut: 1, rue: 1, fonderie: 1, souffrant: 1, acteur: 1, salle: 1 }, .8]] as const) for (const point of ['fenetre', 'page', 'echo'] as const) {
      const j = start(point, { ...f }, g); expect(j.w.player.helmet).toBe(false); expect(Math.hypot(j.w.player.pos.x - CADRE.x, j.w.player.pos.y - CADRE.y)).toBeLessThan(60); expect(j.w.puppets.has('mere')).toBe((f as Record<string, number>).seuil === 1);
      if (point === 'fenetre') expect(j.lire()).toBe(true); if (point !== 'echo') { j.r.wait(.6); expect(j.revoir()).toBe(true); } j.r.wait(.6); expect(j.prendre()).toBe(true);
    }
  });
  it('la cloche ouvre aussi le souvenir, même avant la feuille ; rien n’est perdu', () => {
    const p = start('page'); p.r.ring(); expect(p.r.until(() => p.w.checkpointId === 'echo', 60)).toBe(true); p.r.wait(1); expect(p.prendre()).toBe(true);
    const j = start('fenetre'); j.r.ring(); expect(j.r.until(() => j.w.inEcho, 6)).toBe(true); expect(j.r.until(() => !j.w.inEcho, 60)).toBe(true); j.r.wait(1); expect(j.w.checkpointId).toBe('fenetre'); expect(j.revoir()).toBe(true); j.r.wait(.6); expect(j.prendre()).toBe(true);
  });
  it('quitter le souvenir rend tout, et la lanterne se prend aussi avec sa touche', () => {
    const j = start('page'); j.touche('use'); j.r.wait(7); expect(j.w.inEcho).toBe(true); j.w.leaveEcho(); j.r.wait(1); expect(j.w.inEcho).toBe(false); expect(j.w.lights.some(l => l.id === 'fenetre' && l.intensity > .3)).toBe(true); expect(j.w.lights.some(l => l.id.startsWith('ronde'))).toBe(false);
    j.touche('lantern'); expect(j.r.until(() => j.fins.length > 0, 25)).toBe(true);
  });
  it('sans le son, elle se voit battre même au plus loin', () => {
    const j = start('plaine'); expect(j.coiffer()).toBe(true); const k: number[] = []; for (let i = 0; i < 120; i++) { j.r.step(); k.push(j.w.warm!.k); } expect(Math.max(...k)).toBeGreaterThan(.34); expect(Math.min(...k)).toBeLessThan(.28);
  });
  it('on peut s’arrêter à chaque reprise, et le chiffon ne claque pas en rafale', () => {
    for (const point of ['start', 'plaine', 'fenetre', 'page', 'echo']) { const j = start(point); j.r.wait(20); expect(j.defaits(), point).toBe(0); expect(j.w.player.frozen, point).toBe(false); expect(j.log.filter(l => l.includes('chiffon')).length, point).toBeLessThanOrEqual(3); }
  });
});
