import { describe, expect, it } from 'vitest';
import { MODELS } from '../src/art/models/index';
import type { AudioEngine, SfxOpts, Silence } from '../src/core/types';
import { createInput } from '../src/input/input';
import type { World } from '../src/levels/api';
import rond, { AUBE, DORMEURS, ECLIPSE, ETOILES, NOIR } from '../src/levels/rond';
import { ARRIVEES, DEPARTS, enTrain, occupe, PARTIR, PLACES, SALUT, suivre, VEILLE, VEILLEE, VENIR } from '../src/levels/rond.gens';
import { cielOuverture } from '../src/levels/rond.image';
import { MATIN } from '../src/levels/rond.toile';
import { createWorld } from '../src/world/index';
import { quietAudio } from '../src/world/quiet';
import { room } from './world.kit';

/** Le lieu sans ses images : seulement le temps, l'immobilité et les sons. */
function jouer(point: string, flags: Record<string, number> = {}) {
  const sons: string[] = [], boucles = new Map<string, SfxOpts>(); let hush: Silence | null = null;
  const audio: AudioEngine = { ...quietAudio(), sfx: id => { sons.push(id); }, loop: (k, _id, o) => { if (o) boucles.set(k, { ...o }); else boucles.delete(k); }, hush: s => { hush = s; } };
  const input = createInput(), w = createWorld({ audio, input, models: MODELS, ready: () => null }), l = rond(); Object.assign(w.flags, flags);
  w.enter(l, point, { ...w.progress(), flags }); const pas = (s: number) => { for (let i = 0; i < Math.round(s * 60); i++) { input.update(); w.step(); } };
  return { w, l, input, sons, boucles, pas, get hush() { return hush; } };
}

describe('le rond', () => {
  it('l\'éclipse avance quand on ne touche à rien, s\'arrête quand on touche, ne recule jamais', () => {
    const q = jouer('eclipse', { rond_mur: 1, rond_gant: 1 }); q.pas(8); const a = q.l.etat.bronze; expect(a).toBeGreaterThan(.1); expect(q.boucles.has('bronze')).toBe(true);
    q.input.injectMove({ x: 1, y: 0 }); q.pas(.8); const b = q.l.etat.bronze; q.pas(5); expect(q.l.etat.bronze - b).toBeLessThan(.002); expect(b).toBeGreaterThanOrEqual(a); expect(q.boucles.has('bronze')).toBe(false);
    q.input.injectMove({ x: 0, y: 0 }); q.pas(6); expect(q.l.etat.bronze).toBeGreaterThan(b + .08);
  });
  it('sans un geste elle va au bout en une quarantaine de secondes, le gant compris', () => {
    const q = jouer('eclipse', { rond_mur: 1 }); let t = 0, gant = 0; while (q.l.etat.bronze < 1 && t < 90) { q.pas(.1); t += .1; if (q.l.etat.gant > .9) gant += .1; } expect(t).toBeGreaterThan(30); expect(t).toBeLessThan(46); expect(gant).toBeGreaterThan(ECLIPSE.tient - .2);
  });
  it('le gant levé attend tant qu\'on bouge', () => {
    const q = jouer('eclipse', { rond_mur: 1 }); while (q.l.etat.gant < .9) q.pas(.1); const b = q.l.etat.bronze; q.input.injectMove({ x: 1, y: 0 }); q.pas(12); expect(q.l.etat.gant).toBeGreaterThan(.99); expect(q.l.etat.bronze - b).toBeLessThan(.01);
    q.input.injectMove({ x: 0, y: 0 }); q.pas(8); expect(q.l.etat.gant).toBe(0); expect(q.l.etat.bronze).toBeGreaterThan(b);
  });
  it('noir : la note se tait, puis le bronze ; une vingtaine de secondes au plus, l\'écran entièrement noir, et jamais deux secondes sans une respiration', () => {
    for (const chien of [0, 1]) {
      const q = jouer('noir', { puits_chien: chien }), heures: [string, number][] = []; let n = 0, t = 0; q.pas(NOIR.note + .1); t = NOIR.note + .1; expect(q.boucles.get('soleil')?.gain).toBe(0); expect(q.hush).toMatchObject({ depth: 1, fade: 0 }); for (const d of [...DORMEURS.map(k => k.son), 'great_bell', 'breaths_out']) expect(q.hush!.keep).toContain(d);
      while (q.l.etat.vue === 'bas' && t < 40) { q.pas(.05); t += .05; for (; n < q.sons.length; n++) heures.push([q.sons[n]!, t]); if (q.l.etat.vue === 'bas') expect(q.w.post).toMatchObject({ fade: 1, fadeColor: [0, 0, 0], vignette: 0 }); }
      expect(t).toBeGreaterThan(17); expect(t).toBeLessThan(20); expect(q.hush).toBeNull(); expect(heures.find(h => h[0] === 'great_bell')![1]).toBeCloseTo(NOIR.cloche, 0);
      // du premier souffle à la fin, quelqu'un respire toujours, chien ou pas
      let fini = NOIR.note + .2; for (const [s, h] of heures) { const d = DORMEURS.find(k => k.son === s); if (!d) continue; expect(h - fini).toBeLessThan(2); fini = Math.max(fini, h + d.dure); } expect(NOIR.fin - fini).toBeLessThan(2);
      expect(new Set(heures.map(h => h[0])).has('prompter_breath')).toBe(!!chien); q.pas(1); expect(q.boucles.has('bronze')).toBe(true);
    }
  });
  it('étoiles : le ciel seul, puis eux, puis leurs visages ; tout le monde est resté quand l\'aube vient', () => {
    const q = jouer('etoiles'), E = ETOILES; q.pas(E.venus - .5); expect(q.l.etat).toMatchObject({ tetes: true, venus: 0, visages: 0 }); expect(q.sons).toContain('bells_down'); q.pas(E.tous - E.venus + .6); expect(q.l.etat.venus).toBe(1); expect(q.l.etat.visages).toBeLessThan(.1); expect(q.boucles.has('bronze')).toBe(false);
    q.pas(E.vus - E.tous); expect(q.l.etat).toMatchObject({ visages: 1, partis: 0, nuit: 1, bronze: 0, treuil: false }); expect(q.boucles.get('soleil')?.gain).toBe(0);
    q.pas(E.fin - E.vus + 10); expect(q.w.checkpointId).toBe('aube'); expect(q.l.etat).toMatchObject({ venus: 1, visages: 1, partis: 0 });
  });
  it('la veillée : un seul geste à la fois, et chacun est revenu à sa place avant l\'aube', () => {
    let fin = 0; for (const g of VEILLEE) { expect(g.de).toBeGreaterThanOrEqual(fin); expect(PLACES.some(p => p.id === g.id)).toBe(true); fin = g.de + g.suite.reduce((a, [, d]) => a + d, 0); for (const [im] of g.suite) expect(im).toBeLessThan(SALUT); } expect(fin).toBeLessThan(ETOILES.fin);
    expect(MATIN - ETOILES.fin).toBe(VEILLE);
  });
  it('les départs : personne ne glisse, personne ne part comme un autre, et le dernier est le petit', () => {
    const duree = (s: readonly (readonly [number, number, number?])[]) => s.reduce((a, [, d]) => a + d, 0), vus = new Set<string>(), fins: [string, number][] = [], debuts = new Set<number>();
    for (const p of PLACES) {
      const q = DEPARTS[p.id]!; fins.push([p.id, q.de + duree(q.suite)]); vus.add(JSON.stringify(q.suite)); debuts.add(q.de);
      // on n'avance qu'en marchant, le dos tourné, et l'on passe tout entier derrière la pierre
      for (const [im, , pas] of q.suite) { expect(im).toBeLessThan(10); if (pas) expect(im).toBeGreaterThan(7); } expect(q.suite.reduce((a, [, , c = 0]) => a + c, 0)).toBeCloseTo(1); expect(suivre(q.suite, 0)).toEqual([q.suite[0]![0], 0]); expect(suivre(q.suite, duree(q.suite) + .01)).toBeNull();
    }
    expect(vus.size).toBe(PLACES.length); expect(debuts.size).toBe(PLACES.length); fins.sort((a, b) => a[1] - b[1]); expect(fins.at(-1)![0]).toBe('garcon'); expect(fins.at(-1)![1]).toBeLessThanOrEqual(PARTIR + 1e-6); expect(fins.at(-1)![1] - fins.at(-2)![1]).toBeGreaterThan(.7);
  });
  it('les arrivées : personne ne glisse, personne ne vient comme un autre, et tous sont accoudés avant que les visages sortent de l\'ombre', () => {
    const duree = (s: readonly (readonly [number, number, number?])[]) => s.reduce((a, [, d]) => a + d, 0), vus = new Set<string>(), debuts = new Set<number>();
    for (const p of PLACES) {
      const q = ARRIVEES[p.id]!; vus.add(JSON.stringify(q.suite)); debuts.add(q.de); expect(q.de).toBeGreaterThan(0); expect(q.de + duree(q.suite)).toBeLessThan(VENIR);
      // on n'avance que debout, face au bord ; une fois arrivé, on se penche sur place
      for (const [im, , pas] of q.suite) if (pas) expect([2, 3, 4]).toContain(im); expect(q.suite[0]![2]).toBeGreaterThan(0); expect(q.suite.at(-1)![2] ?? 0).toBe(0); expect(q.suite.reduce((a, [, , c = 0]) => a + c, 0)).toBeCloseTo(1);
    }
    expect(vus.size).toBe(PLACES.length); expect(debuts.size).toBe(PLACES.length); expect(ETOILES.tous - ETOILES.venus).toBe(VENIR);
  });
  it('un geste pendant la veillée a sa réponse aussitôt, les étoiles ; puis quelqu\'un dont on voit le visage, si personne ne bougeait ; sans geste, rien', () => {
    const q = jouer('etoiles'), appuie = () => { q.input.inject('bell', true); q.pas(1 / 60); q.input.inject('bell', false); q.pas(1 / 60); t += 1 / 30; }; let t = 0; const vus = new Set<number>(), pas = (s: number) => { q.pas(s); t += s; };
    // deux moments où personne ne bouge de lui-même, puis tout au long de la veillée
    for (const h of [5, 11, 20, 27.2, 36.6, 39.5, 43, 48, 51.6, 55.3, 60, 63.5, 67]) {
      pas(h - t);
      expect(q.l.etat).toMatchObject({ salue: -1, ravive: 0 }); const n = q.sons.length; appuie(); expect(q.l.etat.ravive).toBeGreaterThan(.9); expect(q.sons.slice(n)).toContain('ping'); const s = q.l.etat.salue, m = q.sons.length;
      if (s >= 0) { vus.add(s); expect(q.l.etat.visages).toBeGreaterThan(PLACES[s]!.vu); expect(occupe(t, t + 1.9)).toBe(false); expect(enTrain(PLACES[s]!.id, t)).toBe(false); }
      appuie(); expect(q.l.etat.salue).toBe(s); expect(q.sons.length).toBe(m);
    }
    expect(vus.size).toBeGreaterThan(3);
  });
  it('aube : on les voit à la lumière avant qu\'ils partent, et le jour finit de se lever sans eux', () => {
    const q = jouer('aube'); q.pas(AUBE.part); expect(q.l.etat.partis).toBeLessThan(.01); expect(q.l.etat.aube).toBeGreaterThan(.45); q.pas(AUBE.fin - AUBE.part - 1); expect(q.l.etat.partis).toBe(1); expect(q.l.etat.aube).toBeGreaterThan(.99); expect(q.sons).toContain('dawn_bird'); expect(q.boucles.get('soleil')?.gain).toBe(0);
  });
  it('seul : personne au bord, et le treuil est encore là, même après une reprise', () => {
    const q = jouer('seul'); q.pas(NOIR.fin + 10); expect(q.l.etat).toMatchObject({ vue: 'haut', tetes: false, treuil: true, bronze: 0 }); const r = jouer('aube', q.w.flags); expect(r.l.etat).toMatchObject({ tetes: false, treuil: true });
  });
  it('l\'ouverture de l\'épisode 1 rend la salle comme elle l\'a trouvée, dans le noir', () => {
    const w = createWorld({ audio: quietAudio(), input: createInput(), models: MODELS }); w.enter({ id: 'puits', room: room(), echoes: [], init: () => {}, update: () => {} }, 'start'); const a = w.ambience, v = w.post.vignette, n = w.extraSprites.length; let fini = false;
    (w as World).run((function* () { yield* cielOuverture(w); fini = true; })()); for (let i = 0; i < 60 * 8 && !fini; i++) w.step(); expect(fini).toBe(true); expect(w.ambience).toBe(a); expect(w.post).toMatchObject({ fade: 1, vignette: v }); expect(w.extraSprites.length).toBe(n);
  });
});
