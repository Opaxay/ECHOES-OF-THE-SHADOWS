/** Personne ne passe à travers un mur : ni le héros mené par une scène, ni un géant, ni son bras, ni sa cloche. Et ce qu'il fait tombe au bon endroit, au pixel près. */
import { describe, expect, it } from 'vitest';
import { AVALE, EFFLEURE } from '../src/art/prise';
import { MODELS } from '../src/art/models/index';
import type { Vec2 } from '../src/core/types';
import { createInput } from '../src/input/input';
import type { Watcher } from '../src/levels/api';
import dortoir from '../src/levels/dortoir';
import fonderie from '../src/levels/fonderie';
import { avaler, effleurer } from '../src/levels/geants';
import { CORPS, droite, libre, suivre } from '../src/levels/voie';
import { inPoly, segCrossesPoly } from '../src/world/geom';
import { createWorld } from '../src/world/index';
import { quietAudio } from '../src/world/quiet';
import { Robot } from '../src/world/robot';

const loin = (a: Vec2, b: Vec2) => Math.hypot(a.x - b.x, a.y - b.y);
/** À chaque pas de temps, le trait que chacun vient de faire ne coupe aucun mur. Replacé d'un coup dans le noir, il n'a rien traversé. */
function start(lieu: 'dortoir' | 'fonderie', point: string, flags: Record<string, number> = {}) {
  const neuf = () => (lieu === 'dortoir' ? dortoir() : fonderie()), log: string[] = [], input = createInput(), w = createWorld({ audio: quietAudio(log), input, models: MODELS, neuf }), travers: string[] = [], avant = new Map<object, Vec2>(), prises: Watcher[] = [];
  w.enter(neuf(), point, { bag: [], grace: 0, flags, journal: [], playSeconds: 0 });
  const suit = (qui: object, nom: string, at: Vec2) => { const a = avant.get(qui); avant.set(qui, { ...at }); if (!a || w.post.fade > .9 || loin(a, at) > 40 || loin(a, at) < .01) return; const mur = w.room.solids.find(s => !inPoly(s, a.x, a.y) && segCrossesPoly(a, at, s)); if (mur) travers.push(`${nom} ${a.x.toFixed(0)},${a.y.toFixed(0)} > ${at.x.toFixed(0)},${at.y.toFixed(0)}`); };
  const r = new Robot({ world: w, input, step: () => { input.update(); w.step(); suit(w.player, 'héros', w.player.pos); for (const v of w.watchers) { suit(v, v.id, v.pos); if (v.anim === 'avale' && !prises.includes(v)) prises.push(v); } } }); r.wait(.3);
  return { w, r, log, input, travers, prises, sauter: (at: Vec2) => { w.hero.teleport(at); avant.clear(); } };
}
const CLOCHE = { dortoir_cloche: 1 }, VU = { ...CLOCHE, vu_cape: 1 };
/** Des places où l'on peut se tenir, serrées contre les murs, les lits et les bancs autant que possible. */
const places = (w: ReturnType<typeof start>['w'], x0: number, x1: number, y0: number, y1: number, pas: number) => { const l: Vec2[] = []; for (let y = y0; y < y1; y += pas) for (let x = x0; x < x1; x += pas) if (libre(w, { x, y }, CORPS.heros) && !libre(w, { x, y }, 40)) l.push({ x, y }); return l; };

describe('la voie libre', { timeout: 120_000 }, () => {
  it('la première fois sous la cape, les quatre pas qui suivent contournent les piles et les lits', () => {
    for (const [x, y] of [[240, 940], [180, 930], [300, 930], [300, 900]] as const) { const { w, r, travers, sauter } = start('dortoir', 'nef', CLOCHE); r.wait(1); sauter({ x, y }); expect(r.until(() => !!w.flags.vu_cape, 12), `${x}`).toBe(true); expect(r.until(() => !w.player.frozen, 20), `${x}`).toBe(true); expect(travers, `${x}`).toEqual([]); }
  });
  it('un mur entre lui et nous : il ne nous a pas, il fait le tour', () => {
    const { w, r, travers, prises, input, sauter } = start('dortoir', 'nef', VU); r.wait(1); sauter({ x: 200, y: 1112 }); const v = w.watchers.find(q => q.id === 'o9')!; v.pos = { x: 200, y: 1068 }; v.state = 'cherche'; v.hearing = 380; expect(droite(w, v.pos, w.player.pos)).toBe(false); let pire = 1e9;
    for (let i = 0; i < 480 && !prises.length; i++) { input.injectMove({ x: Math.floor(i / 20) % 2 ? .8 : -.8, y: 0 }); r.step(); if (!prises.length && !droite(w, v.pos, w.player.pos)) pire = Math.min(pire, loin(v.pos, w.player.pos)); }
    input.injectMove({ x: 0, y: 0 }); expect(pire).toBeLessThan(62); expect(travers).toEqual([]); if (prises.length) { r.step(40); expect(droite(w, prises[0]!.pos, w.player.pos)).toBe(true); }
  });
  it('la prise : d\'où qu\'il vienne, il se place à côté de nous sans rien traverser, et sa cloche tombe juste', () => {
    let faites = 0; for (const [lieu, point, x0, x1, y0, y1] of [['dortoir', 'nef', 30, 450, 890, 1200], ['dortoir', 'parvis', 30, 450, 190, 480], ['fonderie', 'porte', 560, 1000, 160, 300]] as const) {
      const p = start(lieu, point, VU), l = places(p.w, x0, x1, y0, y1, 31); expect(l.length).toBeGreaterThan(8);
      for (const [i, at] of l.entries()) {
        const { w, r, travers, sauter, prises } = p, v = w.watchers.find(q => /^([oe]\d+|geant_o)$/.test(q.id))!, de = { x: at.x + (i % 2 ? 58 : -58), y: at.y + (i % 3 - 1) * 14 }; w.player.frozen = true; w.player.visible = true; w.post.fade = 0; w.player.anim = null;
        const la = libre(w, de, CORPS.geant) ? de : l.find(q => q !== at && loin(q, at) < 120 && libre(w, q, CORPS.geant)) ?? { ...v.pos }; for (const q of w.watchers) if (q !== v) { q.pos = { ...q.path[0]! }; q.state = 'dort'; } v.pos = { ...la }; v.state = 'script'; v.anim = 'idle'; sauter(at); r.step(12); prises.length = 0; let fini = false; w.run((function* () { yield* avaler(w, v, i % 2 > 0); fini = true; })());
        const ici = `${lieu} ${at.x},${at.y} depuis ${la.x},${la.y}`; r.until(() => v.anim === 'avale' || fini, 5); if (v.anim === 'avale') { faites++; const s = v.facing; expect(w.player.pos.x - v.pos.x, ici).toBeCloseTo(s * AVALE.x, 1); expect(w.player.pos.y - v.pos.y, ici).toBeCloseTo(AVALE.y, 1); expect(droite(w, v.pos, w.player.pos), ici).toBe(true); expect(libre(w, v.pos, CORPS.geant - 2), ici).toBe(true); }
        expect(r.until(() => fini, 9), ici).toBe(true); expect(travers, ici).toEqual([]); expect(w.post.fade, ici).toBe(1);
      }
    } expect(faites).toBeGreaterThan(40);
  });
  it('le soupçon : son doigt est là où est la petite cloche, une seule note, et rien ne reste après lui', () => {
    let faits = 0; const p = start('dortoir', 'nef', VU), { w, r, travers, sauter, log } = p;
    for (const [i, at] of places(w, 30, 450, 890, 1200, 37).entries()) {
      const v = w.watchers.find(q => q.id === 'o9')!, ici = `${at.x},${at.y}`; w.player.frozen = true; w.player.anim = 'veiled'; v.pos = { x: 240, y: at.y > 1092 ? 1180 : 960 }; v.state = 'script'; sauter(at); r.step(12); const n = log.filter(q => q === 'bell').length, m = w.extraSprites.length; let fini = false, touche = false;
      w.run((function* () { yield* effleurer(w, v, () => false); fini = true; })()); r.until(() => { if (v.anim === 'effleure' && !touche && v.animTime > EFFLEURE.contact) { touche = true; faits++; const s = v.facing; expect(w.player.pos.x - v.pos.x, ici).toBeCloseTo(s * EFFLEURE.ecart, 1); expect(v.pos.y - w.player.pos.y, ici).toBeCloseTo(EFFLEURE.y, 1); expect(droite(w, v.pos, w.player.pos), ici).toBe(true); } return fini; }, 16);
      expect(fini, ici).toBe(true); expect(travers, ici).toEqual([]); expect(log.filter(q => q === 'bell').length - n, `${ici} ${i}`).toBe(touche ? 1 : 0); expect(w.extraSprites.length, ici).toBe(m);
    } expect(faits).toBeGreaterThan(12);
  });
  it('le soupçon à découvert, dans le noir : une lueur tombe sur sa main, elle vient et s\'en va sans à-coup, et ne reste pas', () => {
    const { w, r, sauter } = start('dortoir', 'nef', VU), v = w.watchers.find(q => q.id === 'o9')!, lueur = () => w.lights.find(l => l.id === 'soupcon'); w.player.frozen = true; v.pos = { x: 300, y: 760 }; v.state = 'script'; sauter({ x: 200, y: 762 }); r.step(12); let fini = false, au = 0, a = 0, saut = 0;
    w.run((function* () { yield* effleurer(w, v, () => false); fini = true; })()); r.until(() => { const l = lueur(), k = l?.intensity ?? 0; saut = Math.max(saut, Math.abs(k - a)); a = k; if (v.anim === 'effleure' && v.animTime >= EFFLEURE.contact && !au) { au = k; const c = w.player.pos.x - v.facing * EFFLEURE.cloche.x; expect(Math.hypot(l!.pos.x - c, l!.pos.y - w.player.pos.y)).toBeLessThan(40); } return fini && !l; }, 20);
    expect(fini).toBe(true); expect(au).toBeGreaterThan(.8); expect(saut).toBeLessThan(.08); expect(lueur()).toBeUndefined();
  });
  it('la chasse entière, de la rampe au lit et à la forge : aucun déplacement de scène ne coupe un mur', () => {
    for (const [lieu, point, x, y] of [['dortoir', 'start', 1000, 236], ['dortoir', 'reveil', 300, 1060], ['dortoir', 'veille', 300, 1060], ['dortoir', 'nef', 240, 330], ['dortoir', 'jour', 240, 330], ['fonderie', 'porte', 676, 184], ['fonderie', 'chasse', 640, 230]] as const) {
      const { w, r, travers } = start(lieu, point, point === 'start' || point === 'reveil' ? {} : VU); r.press('sprint', true); for (let i = 0; i < 40; i++) { if (!w.player.hasHelmet && w.hotspots.some(h => h.id === 'casque') && !w.player.frozen && i % 4 > 1) r.use('casque'); r.walkTo(x, y, { near: 6, seconds: 1 }); if (i % 5 === 4) r.ring(); } r.press('sprint', false); expect(travers, `${lieu} ${point}`).toEqual([]);
    }
  });
  it('un point que le mur refuse n\'arrête pas la marche : celui qu\'on mène passe au suivant, et la scène finit', () => {
    const o = { pos: { x: 0, y: 0 } }, l = [{ x: 30, y: 0 }, { x: 30, y: 40 }]; let n = 0; for (const _ of suivre(o, l, 80)) { if (++n > 600) break; if (o.pos.x > 25) o.pos = { x: 25, y: o.pos.y }; } // un mur à x 25
    expect(n).toBeLessThan(120); expect(o.pos.y).toBeGreaterThan(38);
  });
});
