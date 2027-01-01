/**
 * La course des hommes à cloche (src/art/course.ts) : la vitesse de toujours, peu de pas, un pied posé immobile sur l'IMAGE, et un bruit à l'image de chaque contact, à toutes les vitesses, dans les virages, mené par le coeur ou par une scène.
 */
import { BRAS } from '../src/art/allee';
import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { COURSE, FILM } from '../src/art/course';
import { sliceAtlas, type AtlasJson, type CharSet } from '../src/art/chars';
import { MODELS } from '../src/art/models/index';
import type { Frame, Pixels, SfxOpts, Vec2 } from '../src/core/types';
import { createInput } from '../src/input/input';
import type { Watcher } from '../src/levels/api';
import dortoir from '../src/levels/dortoir';
import { marcher } from '../src/levels/geants';
import { dist } from '../src/world/geom';
import { createWorld } from '../src/world/index';
import { quietAudio } from '../src/world/quiet';
import { Robot } from '../src/world/robot';
import { buildScene } from '../src/world/scene';
import { loadPng } from '../tools/paint/kit';
import { play, watcher } from './world.kit';

const CLOCHE = { dortoir_cloche: 1, vu_cape: 1 }, DIRS = ['e', 'se', 's', 'sw', 'w', 'nw', 'n', 'ne'];
const file = (id: string, ext: string) => `${import.meta.dirname}/../public/art/chars/${id}.${ext}`, none: Pixels = { w: 0, h: 0, data: new Uint8ClampedArray() };
const planche = (id: string): CharSet => sliceAtlas({ albedo: loadPng(file(id, 'albedo.png')), geo: loadPng(file(id, 'geo.png')), mat: none }, JSON.parse(readFileSync(file(id, 'json'), 'utf8')) as AtlasJson);
const chars = { hero: planche('hero'), veilleur: { ...planche('veilleur'), ...planche('course') }, corbeau: {} };
const hall = { art: { id: 'x', w: 2400, h: 2400, albedo: '', geo: '', mat: '' }, solids: [], voids: [], occluders: [] };

/** Il court tout droit, à la vitesse où le jeu le mène. */
const lance = (deg: number, speed = 90) => {
  const u = { x: Math.cos(deg * Math.PI / 180), y: Math.sin(deg * Math.PI / 180) }, noms = new Map<Frame, string>(); for (const [k, c] of Object.entries(chars.veilleur)) c.frames.forEach((f, i) => noms.set(f, `${k}#${i}`));
  const { world: w, robot: r } = play({ chars, room: hall, init: q => { q.player.pos = { x: 40, y: 2360 }; q.watchers.push(watcher({ pos: { x: 1200 - u.x * 500, y: 1200 - u.y * 500 }, state: 'script', anim: 'charge' })); } }), g = w.watchers[0]!;
  return { w, g, noms, step: () => { g.pos = { x: g.pos.x + u.x * speed / 60, y: g.pos.y + u.y * speed / 60 }; r.step(); } };
};
/** Milieu et bas des pixels qui touchent le sol, px du monde. */
function semelle(f: Frame, x: number, y: number, flip: boolean): Vec2 {
  const { albedo: a, geo: g } = f.surface; let low = -1, x0 = Infinity, x1 = -Infinity;
  for (let j = a.h - 1; j >= 0; j--) for (let i = 0; i < a.w; i++) { const k = (j * a.w + i) * 4; if (!a.data[k + 3] || g.data[k + 2]! > 2) continue; if (low < 0) low = j; if (low - j < 2) { x0 = Math.min(x0, i); x1 = Math.max(x1, i); } }
  const mid = (x0 + x1) / 2; return { x: Math.round(x) + (flip ? f.ax - mid : mid - f.ax), y: Math.round(y) - f.ay + low };
}
/** Une salle du dortoir, où l'on compte à chaque image les pieds qui touchent et les bruits de pas. */
/** instants où ses pieds peints touchent, s */
const PEINTS: Record<string, readonly number[]> = { bras_tend: [BRAS.tend.pas], bras_rentre: BRAS.rentre.pas };
function salle(point: string, flags: Record<string, number>) {
  const input = createInput(), w = createWorld({ onHint: () => {}, audio: quietAudio([]), input, models: MODELS, neuf: () => dortoir(), onSave: () => {}, onGoto: () => {} }); let sons: SfxOpts[] = [];
  const sfx = w.audio.sfx; w.audio.sfx = (id, o) => { if (id === 'watcher_step') sons.push(o ?? {}); sfx(id, o); };
  w.enter(dortoir(), point, { bag: [], grace: 0, flags, journal: [], playSeconds: 0 });
  const fautes: string[] = [], coups: { anim: string; o: SfxOpts }[] = []; let t = 0, prises = 0, avale = false;
  const porte = (v: Watcher) => { const l = w.watcherAI.look(v); return { bloc: !l.legs.length, au: l.legs.map(q => q.sole !== null) }; };
  const step = () => {
    const avant = new Map(w.watchers.map(v => [v, { ...porte(v), pos: { ...v.pos }, geste: v.anim, la: v.animTime }])); sons = []; input.update(); w.step(); t += 1 / 60; let pieds = 0, anim = '';
    for (const v of w.watchers) {
      const a = avant.get(v); if (!a) continue;
      // celui qui barre l'allée est peint d'un bloc, pieds compris : ils tombent aux instants de src/art/allee.ts
      if (v.anim.startsWith('bras_')) { const n = (PEINTS[v.anim] ?? []).filter(q => v.animTime >= q && (v.anim !== a.geste || a.la < q)).length; pieds += n; if (n) anim = v.anim; continue; }
      const b = porte(v), d = dist(v.pos, a.pos); if (d > 14) continue; // reposé ailleurs, dans le noir
      const pose = b.bloc ? (a.au.includes(false) ? 1 : 0) : b.au.filter((q, i) => q && a.au[i] === false).length; pieds += pose; if (pose) anim = v.anim;
    }
    if (sons.length !== pieds) fautes.push(`${t.toFixed(3)} s : ${pieds} pied(s) au sol, ${sons.length} bruit(s)`); for (const o of sons) { expect(o.delay ?? 0).toBe(0); coups.push({ anim, o }); }
    const a = w.watchers.some(q => q.anim === 'avale'); if (a && !avale) prises++; avale = a;
  };
  const r = new Robot({ world: w, input, step }); return { w, r, fautes, coups, prises: () => prises };
}
/** Il nous a entendus courir, il court après nous : son chemin, image par image, px. `lent` : la vitesse de marche de ce géant-là, 30 au chapitre I, 48 chez les dormeurs. */
const chasse = (lent: number) => {
  const { world: w, robot: r, input } = play({ chars, room: hall, init: q => { q.player.pos = { x: 500, y: 1200 }; q.lantern.lit = false; q.watchers.push(watcher({ pos: { x: 200, y: 1200 }, path: [{ x: 200, y: 1200 }], speed: lent, heat: 1, hearing: 900 })); } }), g = w.watchers[0]!, x: number[] = [], anims = new Set<string>(), fautes: number[] = [], sfx = w.audio.sfx, sol = () => w.watcherAI.look(g).legs.map(l => l.sole !== null); let bruits = 0, pas = 0; w.audio.sfx = (id, o) => { if (id === 'watcher_step') bruits++; sfx(id, o); };
  r.press('sprint', true); input.injectMove({ x: 1, y: 0 }); expect(r.until(() => g.pos.x > 202, 4)).toBe(true); while (w.hero.running && x.length < 240) { const avant = sol(); bruits = 0; r.step(); const n = sol().filter((q, i) => q && !avant[i]).length; if (n !== bruits) fautes.push(x.length); pas += n; x.push(g.pos.x); anims.add(g.anim); } return { x, anims, fautes, pas };
};
/** La nef : on se montre, il nous poursuit, il nous prend. Deux fois. */
const poursuite = () => { const s = salle('jour', CLOCHE), { w, r } = s; r.wait(1); r.press('sprint', true); for (let k = 0; k < 400 && s.prises() < 2; k++) { if (!w.player.hasHelmet && !w.player.frozen) r.use('casque'); r.walkTo(240, 330, { near: 5, seconds: .1 }); } expect(s.prises()).toBe(2); return s; };

describe('la course des hommes à cloche', { timeout: 90_000 }, () => {
  it('tout est peint : la course, le départ et l\'arrêt dans les huit caps, les jambes dans les seize, et la cloche gravée', () => {
    const j = JSON.parse(readFileSync(file('course', 'json'), 'utf8')) as AtlasJson; expect(existsSync(file('course', 'mat.png'))).toBe(true);
    for (const d of DIRS) { for (const [k, n] of [['charge', FILM.corps], ['fond', FILM.elan.n], ['elance', FILM.elan.n], ['frein', FILM.frein.n]] as const) { const c = j.clips[`${k}_${d}`]; expect(c?.frames.length, `${k} ${d}`).toBe(n); expect(j.clips[`oiseau_${k}_${d}`]?.frames.length, `oiseau ${k} ${d}`).toBe(n); } }
    for (let i = 0; i < 16; i++) expect(j.clips[`leg_charge_${i}`]?.frames.length).toBe(FILM.jambes);
  });
  it('un pied posé ne bouge pas, dans toutes les directions', () => {
    const { pose, pousse } = COURSE.pied, n = FILM.jambes * FILM.porte, plat = [Math.ceil(pose * n) + 1, Math.floor(pousse * n) - 1] as const;
    for (let deg = 0; deg < 360; deg += 15) {
      const q = lance(deg), on: Record<number, { at: Vec2[]; bas: Vec2[] } | null> = {}; let pire = 0, appuis = 0; for (let i = 0; i < 60; i++) q.step();
      const ecart = (l: Vec2[]) => l.reduce((m, p) => Math.max(m, dist(p, l[0]!)), 0), fin = (k: number) => { const a = on[k]; if (a) { pire = Math.max(pire, ecart(a.at), ecart(a.bas)); appuis++; } on[k] = null; };
      for (let t = 0; t < 420; t++) {
        q.step(); for (const s of buildScene(q.w, .5).sprites) { const m = /^leg_charge_.*#(\d+)$/.exec(q.noms.get(s.frame) ?? ''); if (!m) continue; const k = s.flipX ? 1 : 0, i = +m[1]!; if (i >= n || (s.z ?? 0) > 0) { fin(k); continue; } const a = (on[k] ??= { at: [], bas: [] }); a.at.push({ x: Math.round(s.x), y: Math.round(s.y) }); if (i >= plat[0] && i <= plat[1]) a.bas.push(semelle(s.frame, s.x, s.y, !!s.flipX)); }
      }
      expect(appuis, `${deg}°`).toBeGreaterThan(6); expect(pire, `${deg}°`).toBeLessThan(1.5);
    }
  });
  it('peu de pas, et entre deux pas plus rien ne touche le sol', () => {
    for (const [deg, max] of [[0, 1.5], [45, 1.9], [90, 2.1], [180, 1.5], [270, 2.1]] as const) {
      const q = lance(deg, 90), sol = () => q.w.watcherAI.look(q.g).legs.map(l => l.sole !== null); let poses = 0, vole = 0; for (let i = 0; i < 60; i++) q.step(); let avant = sol();
      for (let i = 0; i < 480; i++) { q.step(); const s = sol(); poses += s.filter((x, k) => x && !avant[k]).length; if (!s[0] && !s[1]) vole++; avant = s; } expect(poses / 8, `${deg}° : pas par seconde`).toBeLessThan(max); expect(poses / 8).toBeGreaterThan(1); expect(vole / 480, `${deg}°`).toBeGreaterThan(.1);
    }
  });
  // px faits depuis le premier pas, toutes les demi-secondes : ceux de l'ancienne course, mesurés avant qu'on la remplace
  it.each([[30, [34, 80, 123]], [48, [32, 74, 119]]] as const)('sa vitesse n\'a pas changé (géant de %d px/s), et chaque pied sonne', (lent, jalons) => {
    const a = chasse(lent); expect(a.anims).toEqual(new Set(['charge'])); expect(a.fautes).toEqual([]); expect(a.pas).toBeGreaterThan(1); jalons.forEach((d, i) => expect(Math.abs(a.x[30 * (i + 1)]! - a.x[0]! - d), `${(i + 1) / 2} s`).toBeLessThan(7));
  });
  it('dans la nef : chaque pied sonne à l\'image où il touche, plus grave et plus fort', () => {
    const { fautes, coups } = poursuite(); expect(fautes).toEqual([]); const c = coups.filter(q => q.anim === 'charge'); expect(c.length).toBeGreaterThan(0); for (const { o } of c) { expect(o.rate).toBeLessThan(.96); expect(o.gain).toBeGreaterThan(1.2); }
  });
  it('mené par une scène, à toutes les vitesses, départ, virage et arrêt compris', () => {
    for (const allure of [26, 48, 62, 80, 100, 124, 150, 175, 190]) {
      const { w, r, fautes, coups } = salle('nef', CLOCHE); r.wait(.5); const g = w.watchers.find(q => q.id === 'o6')!; g.pos = { x: 240, y: 900 }; g.state = 'script'; g.anim = 'idle'; r.wait(1); fautes.length = coups.length = 0;
      let fini = false; w.run((function* () { for (const q of [{ x: 240, y: 700 }, { x: 190, y: 640 }, { x: 300, y: 860 }]) { yield* marcher(w, g, q, allure); g.anim = 'idle'; yield .9; } fini = true; })()); expect(r.until(() => fini, 60)).toBe(true); r.wait(1);
      expect(fautes, `${allure} px/s`).toEqual([]); expect(coups.length, `${allure} px/s`).toBeGreaterThan(6); expect(coups.some(q => q.o.gain! > 1.1), `${allure} px/s`).toBe(allure > 85);
    }
  });
  it('dans la chambre : celui qui nous recouche, chaque pas à son pied', () => {
    const { w, r, fautes, coups } = salle('casque', { ...CLOCHE, vu_vide: 1 }); r.wait(1); r.walkTo(214, 1130); r.walkTo(300, 1070, { seconds: 4 }); expect(r.until(() => w.player.anim === 'lit_reveil', 40)).toBe(true); r.wait(8); expect(coups.length).toBeGreaterThan(12); expect(fautes).toEqual([]);
  });
});
