/** Les raccords du héros : ce que l'image montre entre deux états du jeu. Le jeu, lui, répond au même instant qu'avant, et un pied posé ne glisse pas. */
import { readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import type { Vec2 } from '../src/core/types';
import { SPEED, resolveClip } from '../src/world/player';
import { bodies, play } from './world.kit';

const chars = bodies(), EST = { x: 1, y: 0 }, OUEST = { x: -1, y: 0 }, RIEN = { x: 0, y: 0 };
/** Les clips montrés, dans l'ordre, sans répétition, et le plus grand saut au sol d'un pied qui porte. */
function filme(o: ReturnType<typeof play>, s: number, avant?: () => void) {
  const { world: w, robot: r } = o, vus: string[] = [], pas: (Vec2 | null)[] = [null, null]; let glisse = 0;
  for (let i = 0; i < Math.round(s * 60); i++) {
    avant?.(); r.step(1); const k = w.hero.image.clip; if (vus.at(-1) !== k) vus.push(k); expect(chars.hero[k], k).toBeDefined(); expect(w.hero.image.frame, k).toBeLessThan(chars.hero[k]!.frames.length);
    for (const i of [0, 1] as const) { const l = w.hero.legs.find(q => q.flip === !!i), at = l && l.sole !== null ? l.at : null, a = pas[i]; if (at && a) glisse = Math.max(glisse, Math.hypot(at.x - a.x, at.y - a.y)); pas[i] = at && { ...at }; }
  }
  return { vus, glisse };
}
const libre = () => play({ chars, room: { voids: [], solids: [] }, init: w => { w.player.pos = { x: 200, y: 240 }; } });

describe('demi-tour', () => {
  for (const vite of [false, true]) it(vite ? 'à la course' : 'en marchant', () => {
    const o = libre(), { world: w, input, robot: r } = o; if (vite) r.press('sprint', true); input.injectMove(EST); r.wait(.6); const v = w.player.vel.x; expect(v).toBeCloseTo(vite ? SPEED.run : SPEED.walk, 0);
    input.injectMove(OUEST); r.step(1); expect(w.player.facing).toBe('w'); expect(w.player.vel.x).toBeLessThan(v - 10); expect(w.hero.image.clip).toBe('frein_l_e');
    const { vus, glisse } = filme(o, .6); expect(vus).toEqual(['frein_l_e', 'volte_ew_l', vite ? 'run_l_w' : 'walk_l_w']); expect(glisse).toBeLessThanOrEqual(1);
  });
  it('trois demi-tours coup sur coup : jamais un geste de retard', () => {
    const o = libre(), { world: w, input } = o; let n = 0; filme(o, 1.5, () => { input.injectMove(n++ % 14 < 7 ? EST : OUEST); }); input.injectMove(EST); filme(o, .3); expect(w.hero.image.clip).toBe('walk_l_e');
  });
  it('sur place, un script le tourne : une image de profil, puis il est de face', () => {
    const o = libre(); o.world.player.frozen = true; o.world.player.facing = 'n'; o.robot.wait(.4); o.world.player.facing = 's'; expect(filme(o, .5)).toEqual({ vus: ['volte_ns_l', 'idle_l_s'], glisse: 0 });
  });
  it('au sortir d\'un refus, et lanterne levée au même instant : il pivote, puis son bras y va', () => {
    const o = libre(), { world: w, input, robot: r } = o, p = w.player; p.frozen = true; p.facing = 'n'; r.wait(.4); p.anim = 'refuse'; r.wait(.8); p.anim = null; p.facing = 's'; expect(filme(o, .5).vus).toEqual(['refuse_l_n', 'volte_ns_l', 'idle_l_s']);
    p.frozen = false; input.injectMove(EST); r.wait(.5); r.press('raise', true); input.injectMove(OUEST); expect(filme(o, .8).vus).toEqual(['volte_ew_l', 'bras_monte_l_w', 'raisewalk_l_w']);
  });
});

describe('arrêts', () => {
  for (const [touche, geste] of [[null, 'arret_l_e'], ['sprint', 'derape_l_e']] as const) it(`${geste} : ses pieds finissent là où il se tient`, () => {
    const o = libre(), { world: w, input, robot: r } = o; if (touche) r.press(touche, true); input.injectMove(EST); r.wait(.8); input.injectMove(RIEN); const { vus, glisse } = filme(o, .3); expect(vus).toEqual([geste]); expect(glisse).toBeLessThanOrEqual(1);
    let pieds = w.hero.legs; r.until(() => { if (w.hero.legs.length) pieds = w.hero.legs; return w.hero.image.clip === 'idle_l_e'; }, .5); expect(w.hero.image.clip).toBe('idle_l_e'); for (const l of pieds) { expect(Math.abs(l.at.x - w.player.pos.x)).toBeLessThan(3); expect(l.sole).not.toBeNull(); }
  });
  it('un pas de côté : il en part et en revient, sans l\'élan d\'un arrêt ; reparti, il n\'attend pas la fin du geste', () => {
    const o = libre(), { input } = o, h = o.world.hero, arret: number[] = []; input.injectMove(EST); expect(filme(o, .1).vus.slice(-2)).toEqual(['volte_se_l', 'depart_l_e']); input.injectMove(RIEN);
    expect(filme(o, .4, () => { if (h.image.clip === 'arret_l_e') arret.push(h.image.frame); }).vus).toEqual(expect.arrayContaining(['arret_l_e', 'idle_l_e'])); expect(Math.min(...arret)).toBeGreaterThanOrEqual(3); input.injectMove(EST); filme(o, .5); input.injectMove(RIEN); filme(o, .1); input.injectMove(EST); o.robot.step(2); expect(o.world.hero.image.clip).toBe('walk_l_e');
  });
});

describe('le repos', () => {
  it('tout geste qui y retombe le reprend à son début : son étoffe l\'y attend', () => {
    const o = libre(), { world: w, input, robot: r } = o, h = w.hero; for (const d of [EST, { x: 0, y: -1 }]) { input.injectMove(d); r.wait(.5); input.injectMove(RIEN); expect(r.until(() => h.image.clip.startsWith('idle'), 1)).toBe(true); expect(h.image.frame).toBe(0); r.wait(.5); expect(h.image.frame).toBeGreaterThan(1); }
  });
});

describe('frapper', () => {
  it('son poing se lève, touche le bois à .13 s, et redescend', () => {
    const { world: w, robot: r } = libre(), p = w.player, vus = new Set<string>(); p.frozen = true; p.facing = 'n'; r.wait(.6); p.anim = 'knock'; r.step(1); expect(w.hero.image.clip).toBe('leve_poing_l_n'); r.step(7); expect(w.hero.image).toEqual({ clip: 'knock_l_n', frame: 4 }); expect(chars.hero.knock_l_n!.events).toEqual({ 4: 'knock' });
    r.wait(.3); p.anim = null; r.until(() => { vus.add(w.hero.image.clip); return w.hero.image.clip === 'idle_l_n'; }, 1); expect([...vus]).toEqual(['knock_l_n', 'baisse_poing_l_n', 'idle_l_n']);
  });
});

it('pousser une chose lourde : dès qu\'une scène le déplace, il marche penché dessus, y reste arrêté, puis se redresse', () => {
  const o = libre(), { world: w } = o, p = w.player; p.frozen = true; p.facing = 'e'; o.robot.wait(.6); p.anim = 'push_rotate'; const a = filme(o, 1.2, () => { p.pos.x += 50 / 60; }); expect(a.vus.at(-1)).toBe('pushwalk_l_e'); expect(a.glisse).toBeLessThanOrEqual(1);
  expect(filme(o, .6).vus).toEqual(['pushwalk_l_e']); p.anim = null; expect(filme(o, .6).vus).toEqual(['pushwalk_l_e', 'lache_pousse_l_e', 'idle_l_e']);
});

it('au demi-tour, lanterne levée ou voilée, ses jambes restent sous la cape : aucune botte ne passe par le travers', () => {
  for (const touche of ['raise', 'veil'] as const) for (let k = 0; k < 24; k++) {
    const o = libre(), { world: w, input, robot: r } = o; r.press(touche, true); input.injectMove({ x: 1, y: 0 }); r.step(40 + k); input.injectMove({ x: -1, y: 0 }); let tours = 0;
    for (let i = 0; i < 20; i++) { r.step(1); if (!/^volte_(haut|voile)_ew/.test(w.hero.image.clip)) continue; tours++; for (const l of w.hero.legs) expect([0, 8], `${touche}, pas ${k}, image ${i}`).toContain(l.heading); }
    expect(tours).toBeGreaterThan(3);
  }
});

describe('l\'échelle', () => {
  const pose = () => { const o = play({ chars, level: { update: g => { g.setSolidShadow('e', true, { x: 192, y: 0, w: 16, h: 70 }, false, 'mur'); } } }); o.robot.walkTo(200, 112); o.input.injectMove({ x: 0, y: -1 }); expect(o.robot.until(() => o.world.player.z > 24, 6)).toBe(true); return o; };
  it('arrivé en bas, touche lâchée : ses mains la quittent, il ne marche pas', () => {
    const o = pose(), { world: w, input, robot: r } = o; input.injectMove({ x: 0, y: 1 }); expect(r.until(() => w.hero.mode === 'walk', 4)).toBe(true); input.injectMove(RIEN); expect(w.hero.speed).toBe(0); const { vus } = filme(o, .8); expect(vus.join()).not.toMatch(/walk/); expect(vus.slice(-2)).toEqual(['lache_echelle_l_n', 'idle_l_n']);
  });
  it('elle s\'efface sous ses mains : il glisse aussitôt, et s\'y rattrape si elle revient', () => {
    for (const revient of [false, true]) {
      let la = true; const o = play({ chars, level: { update: g => { g.setSolidShadow('e', la, { x: 192, y: 0, w: 16, h: 70 }, false, 'mur'); } } }), { world: w, input, robot: r } = o; r.walkTo(200, 112); input.injectMove({ x: 0, y: -1 }); expect(r.until(() => w.player.z > 40, 6)).toBe(true); input.injectMove(RIEN); r.wait(.2);
      const z = w.player.z; la = false; r.until(() => w.player.z < z, .3); expect(w.hero.mode).toBe('climb'); r.step(4); expect(w.player.z).toBeLessThan(z - .5); la = revient; r.wait(.8); expect(w.hero.mode).toBe(revient ? 'climb' : 'walk'); expect(w.player.z > 20).toBe(revient);
    }
  });
});

describe('la lanterne', () => {
  it('levée ou voilée, il pivote avec elle, sans repasser par l\'arrêt', () => {
    for (const [touche, volte, va] of [['raise', 'volte_haut_ew_l', 'raisewalk_l_w'], ['veil', 'volte_voile_ew_l', 'veilwalk_l_w']] as const) {
      const o = libre(), { world: w, input, robot: r } = o; r.press(touche, true); r.wait(.8); input.injectMove(EST); r.wait(.5); input.injectMove(OUEST); r.step(1); expect(w.player.facing).toBe('w'); expect(w.hero.image.clip).toBe(volte); const { vus, glisse } = filme(o, .5); expect(vus).toEqual([volte, va]); expect(glisse).toBeLessThanOrEqual(1);
    }
  });
  it('voilée et dévoilée en marchant, levée et baissée : la main y va et en revient', () => {
    const o = libre(), { input, robot: r } = o; input.injectMove(EST); r.wait(.4); r.press('veil', true); expect(filme(o, .5).vus).toEqual(['cape_vient_l_e', 'veilwalk_l_e']); r.press('veil', false); expect(filme(o, .5).vus).toEqual(['cape_va_l_e', 'walk_l_e']);
    r.press('raise', true); expect(filme(o, .5).vus).toEqual(['bras_monte_l_e', 'raisewalk_l_e']); r.press('raise', false); expect(filme(o, .5).vus).toEqual(['bras_baisse_l_e', 'walk_l_e']);
    input.injectMove(RIEN); r.wait(.6); r.press('veil', true); r.wait(.8); r.press('veil', false); expect(filme(o, .6).vus).toEqual(['decouvre_l_e', 'idle_l_e']); r.press('raise', true); r.wait(.8); r.press('raise', false); expect(filme(o, .6).vus).toEqual(['rabaisse_l_e', 'idle_l_e']);
  });
  it('reprise au sol : il se penche d\'abord, elle éclaire d\'où elle est jusqu\'à ce que la main la touche', () => {
    const { world: w, robot: r } = libre(); r.tap('lantern'); r.wait(.8); const la = { ...w.lights.length ? w.lights[0]!.pos : w.lamp.at }; r.press('lantern', true); r.step(2); r.press('lantern', false); expect(w.lantern.carried).toBe(true); expect(w.hero.taking).toBe(true); expect(w.lamp.at).toEqual(la); r.wait(.5); expect(w.hero.taking).toBe(false); expect(w.lamp.at).not.toEqual(la);
  });
});

it('au bout d\'une ombre-pont, il longeait le vide de tout près : il s\'en écarte en marchant, jamais d\'un coup', () => {
  for (const [y0, dy] of [[188, -1], [188, 1]] as const) {
    const { world: w, robot: r, input } = play({ chars, init: q => { q.player.pos = { x: 278, y: y0 }; } }), p = w.player; w.setSolidShadow('pont', true, { x: 268, y: 180, w: 64, h: 16 }, true); r.wait(.3); expect(p.pos.x).toBeCloseTo(278, 1); input.injectMove({ x: 0, y: dy }); let pire = 0;
    for (let i = 0; i < 50; i++) { const x = p.pos.x; r.step(1); pire = Math.max(pire, Math.abs(p.pos.x - x)); } expect(p.pos.x).toBeCloseTo(280 - p.radius, 1); expect(pire).toBeLessThan(1); input.injectMove({ x: 1, y: 0 }); r.wait(.4); expect(p.pos.x).toBeLessThan(280 - p.radius + .1);
  }
});

it('tomber à l\'eau : on le voit basculer, l\'eau éclate quand il la touche, puis plus rien', () => {
  const pont = { x: 276, y: 180, w: 48, h: 26 }, o = play({ chars, init: w => { w.player.pos = { x: 250, y: 193 }; } }), { world: w, robot: r, log } = o;
  w.setSolidShadow('pont', true, pont, true); r.walkTo(300, 193); r.wait(.5); w.setSolidShadow('pont', false, pont, true); expect(r.until(() => w.hero.mode === 'plunge', 3)).toBe(true); expect(log).not.toContain('splash'); expect(w.player.visible).toBe(true);
  const { vus } = filme(o, .3); expect(vus).toHaveLength(1); expect(vus[0]).toMatch(/^tombe_l_/); expect(log).toContain('splash'); expect(w.player.visible).toBe(true); r.wait(.4); expect(w.player.visible).toBe(false); expect(w.heroFade).toBeGreaterThan(.9);
  r.wait(.6); expect(w.hero.mode).toBe('walk'); expect(w.player.visible).toBe(true); expect(w.snuffing.dark).toBe(1); // dans le noir, à l'entrée de la salle
});

it('tout geste que le jeu demande au héros est peint', () => {
  const planche = (n: string) => (JSON.parse(readFileSync(new URL(`../public/art/chars/${n}.json`, import.meta.url), 'utf8')) as { clips: typeof chars.hero }).clips, /** la planche 4 aussi : elle arrive un peu après les autres ; et celle de l'essai `lit` */ tous = { ...chars.hero, ...planche('hero4'), ...planche('lit') };
  const src = new URL('../src/', import.meta.url), manque = new Set<string>(), demande = (nom: string, ou: string, s = '') => { if (s.includes(` ${nom}: [`)) return; /* le lieu le compose lui-même */ /* un geste peut n'être peint que du côté où il se fait */ if (!nom.startsWith('idle') && (['s', 'w', 'e', 'n'] as const).every(v => resolveClip(tous, nom, v, false).startsWith('idle'))) manque.add(`${nom} (${ou})`); };
  for (const d of ['levels/', 'world/']) for (const f of readdirSync(new URL(d, src)).filter(q => q.endsWith('.ts'))) {
    const s = readFileSync(new URL(d + f, src), 'utf8');
    for (const m of s.matchAll(/hero\.play\('([a-z_]+)'/g)) demande(m[1]!, f); for (const m of s.matchAll(/hold: '([a-z_]+)'/g)) demande(m[1]!, f);
    // `p` est le héros ou une marionnette : la dernière déclaration avant la ligne le dit
    for (const m of s.matchAll(/([\w.]*\w)\.anim = ([^;]+);/g)) {
      const v = m[1]!, qui = /^\w+$/.test(v) ? [...s.slice(0, m.index).matchAll(new RegExp(`(?:const |let |, |\\()${v}(?:: [\\w.]+)?(?: = ([^,;]+)|[,)])`, 'g'))].at(-1)?.[1] ?? '' : v;
      if (qui.endsWith('player')) for (const n of m[2]!.matchAll(/'([a-z_]+)'/g)) demande(n[1]!, f, s);
    }
  }
  expect([...manque]).toEqual([]);
});
