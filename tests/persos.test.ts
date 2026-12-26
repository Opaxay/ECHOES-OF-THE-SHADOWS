/** Les poses de la seconde planche : chaque nom promis est peint, le corps les montre dans le bon cap, à l'instant du veilleur, et passe de l'une à l'autre sans saut. */
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import type { AtlasJson } from '../src/art/chars';
import type { Watcher } from '../src/levels/api';
import { DIRS } from '../src/art/stride';
import { bodies, play, watcher } from './world.kit';

const CHARS = bodies(), json = (id: string) => JSON.parse(readFileSync(new URL(`../public/art/chars/${id}.json`, import.meta.url), 'utf8')) as AtlasJson;
const hall = { art: { id: 'x', w: 900, h: 900, albedo: '', geo: '', mat: '' }, solids: [], voids: [], occluders: [] };
const alone = (o: Partial<Watcher>) => { const { world: w, robot: r } = play({ chars: CHARS, room: hall, init: q => { q.player.pos = { x: 60, y: 860 }; q.watchers.push(watcher({ pos: { x: 450, y: 450 }, path: [{ x: 450, y: 450 }], state: 'script', ...o })); } }), v = w.watchers[0]!; return { w, r, v, look: () => w.watcherAI.look(v) }; };

describe('la petite cloche', () => {
  it('chaque calque a son image nue, au même nombre d\'images', () => {
    const nu = { ...json('hero').clips, ...json('hero2').clips }, over = Object.values(json('hero2').clips).filter(c => c.over); expect(over.length).toBeGreaterThan(50);
    for (const c of over) { expect(nu[c.over!]?.frames.length, c.over).toBe(c.frames.length); expect(nu[c.over!]!.fps).toBe(c.fps); }
  });
});

describe('les poses du veilleur', () => {
  it('sont peintes dans tous les caps où le corps les demande', () => {
    for (const anim of ['dort_debout', 'remue', 'reveil_debout', 'salue', 'penche_ecoute', 'tord', 'tend']) for (let i = 0; i < 16; i++) { const { r, look } = alone({ anim, cap: i * Math.PI / 8 }); r.step(2); expect(CHARS.veilleur[look().clip], look().clip).toBeDefined(); expect(look().clip.startsWith(anim)).toBe(true); expect(look().legs.length).toBe(2); }
    for (const anim of ['attend', 'sonne', 's_endort', 'dort', 'se_reveille']) { const { r, look } = alone({ anim: `sonneur_${anim}` }); r.step(2); expect(CHARS.veilleur[look().clip]).toBeDefined(); expect(look().legs.length).toBe(0); }
  });
  it('se jouent à l\'instant du veilleur, et ses pieds ne bougent pas', () => {
    const { r, v, look } = alone({ anim: 'tord', cap: -Math.PI / 2 }); r.step(2); const feet = JSON.stringify(look().legs); v.animTime = 0; r.wait(2); expect(look().clip).toBe('tord_n'); expect(look().time).toBeCloseTo(v.animTime); expect(JSON.stringify(look().legs)).toBe(feet);
    v.animTime = -3; r.step(1); expect(look().time).toBe(0);
  });
  it('de retour, il finit son pas, se tourne, puis s\'endort par les images de son éveil', () => {
    const { r, v, look } = alone({ anim: 'walk', cap: Math.PI / 2 }), seen: string[] = []; for (let i = 0; i < 50; i++) { v.pos = { x: v.pos.x + .5, y: v.pos.y }; r.step(); }
    v.state = 'dort'; v.standing = true; v.anim = 'dort_debout'; v.animTime = 0; let last = Infinity; r.until(() => { const l = look(); if (seen.at(-1) !== l.clip) seen.push(l.clip); if (l.clip.startsWith('reveil')) { expect(l.time).toBeLessThanOrEqual(last); last = l.time; } return l.clip === 'dort_debout_s'; }, 8);
    expect(seen.at(-1)).toBe('dort_debout_s'); expect(seen.at(-2)).toBe('reveil_debout_s'); expect(seen.some(c => /^(halt|idle)/.test(c))).toBe(true); expect(look().time).toBeLessThan(.1); expect(last).toBeLessThan(.05);
  });
  it('décolle sa cloche du mur avant de passer à autre chose', () => {
    const { r, v, look } = alone({ anim: 'penche_ecoute', cap: -Math.PI / 2 }); r.wait(3); v.anim = 'salue'; v.animTime = 0; r.step(1); expect(look().clip).toBe('penche_ecoute_n'); r.wait(1); expect(look().clip).toBe('salue_n'); expect(look().time).toBeLessThan(.3);
  });
  it('regarde où son cap le lui dit', () => { DIRS.forEach((d, i) => { const { r, look } = alone({ anim: 'idle', cap: i * Math.PI / 4 }); r.wait(3); expect(look().clip).toBe(`idle_${d}`); }); });
});
