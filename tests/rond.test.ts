import { describe, expect, it } from 'vitest';
import { MODELS } from '../src/art/models/index';
import type { AudioEngine, SfxOpts, Silence } from '../src/core/types';
import { createInput } from '../src/input/input';
import type { World } from '../src/levels/api';
import rond, { AUBE, ECLIPSE, ETOILES, NOIR } from '../src/levels/rond';
import { cielOuverture } from '../src/levels/rond.image';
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
  it('noir : la note se tait, deux secondes de rien, puis le bronze, puis les souffles ; l\'écran est entièrement noir', () => {
    const q = jouer('noir'); q.pas(NOIR.note + .1); expect(q.boucles.get('soleil')?.gain).toBe(0); expect(q.hush).toMatchObject({ depth: 1, fade: 0 }); expect(q.w.post).toMatchObject({ fade: 1, fadeColor: [0, 0, 0], vignette: 0 }); expect(q.sons).toEqual([]);
    q.pas(NOIR.cloche - NOIR.note - .2); expect(q.sons).toEqual([]); q.pas(.2); expect(q.sons).toEqual(['great_bell']); expect(q.hush).toBeNull(); q.pas(NOIR.souffles - NOIR.cloche); expect(q.sons).toEqual(['great_bell', 'breaths_out']); expect(q.w.post.fade).toBe(1); expect(NOIR.souffles - NOIR.cloche).toBeGreaterThan(11);
  });
  it('étoiles puis aube : tout le monde est vu avant de partir, et la note ne revient pas', () => {
    const q = jouer('etoiles'); q.pas(ETOILES.vus + 1); expect(q.l.etat).toMatchObject({ tetes: true, visages: 1, partis: 0, nuit: 1, bronze: 0, treuil: false }); expect(q.sons).toContain('bells_down'); expect(q.boucles.get('soleil')?.gain).toBe(0);
    q.pas(ETOILES.fin - ETOILES.vus - 1 + AUBE.fin - .5); expect(q.l.etat.partis).toBe(1); expect(q.l.etat.aube).toBeGreaterThan(.95); expect(q.sons).toContain('dawn_bird'); expect(q.w.checkpointId).toBe('aube');
  });
  it('seul : personne au bord, et le treuil est encore là, même après une reprise', () => {
    const q = jouer('seul'); q.pas(NOIR.fin + 10); expect(q.l.etat).toMatchObject({ vue: 'haut', tetes: false, treuil: true, bronze: 0 }); const r = jouer('aube', q.w.flags); expect(r.l.etat).toMatchObject({ tetes: false, treuil: true });
  });
  it('l\'ouverture de l\'épisode 1 rend la salle comme elle l\'a trouvée, dans le noir', () => {
    const w = createWorld({ audio: quietAudio(), input: createInput(), models: MODELS }); w.enter({ id: 'puits', room: room(), echoes: [], init: () => {}, update: () => {} }, 'start'); const a = w.ambience, v = w.post.vignette, n = w.extraSprites.length; let fini = false;
    (w as World).run((function* () { yield* cielOuverture(w); fini = true; })()); for (let i = 0; i < 60 * 8 && !fini; i++) w.step(); expect(fini).toBe(true); expect(w.ambience).toBe(a); expect(w.post).toMatchObject({ fade: 1, vignette: v }); expect(w.extraSprites.length).toBe(n);
  });
});
