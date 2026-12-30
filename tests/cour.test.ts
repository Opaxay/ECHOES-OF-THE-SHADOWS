/** La Cour jouée par de vraies entrées : les deux issues, dans un ordre et dans l'autre, et tout ce qui pourrait y enfermer quelqu'un. */
import fs from 'node:fs';
import { describe, expect, it } from 'vitest';
import type { ItemId, SaveData } from '../src/core/types';
import { MODELS } from '../src/art/models/index';
import { createInput } from '../src/input/input';
import cour from '../src/levels/cour';
import { COUR, PLAN as P } from '../src/levels/cour.room';
import { createWorld } from '../src/world/index';
import { quietAudio } from '../src/world/quiet';
import { Robot } from '../src/world/robot';

const SAC: (ItemId | null)[] = [null, null, null, null];
function start(point: string, bag: ItemId[] = [], flags: Record<string, number> = {}) {
  const log: string[] = [], saves: SaveData[] = [], gone: string[] = [], input = createInput(), w = createWorld({ audio: quietAudio(log), input, models: MODELS, onSave: d => { saves.push(structuredClone(d)); }, onGoto: l => { gone.push(l); }, neuf: () => cour() });
  w.enter(cour(), point, { bag, grace: 0, flags, journal: [], playSeconds: 0 }); const r = new Robot({ world: w, input, step: () => { input.update(); w.step(); } }), v = w.watchers[0]!; r.wait(.3);
  const loin = () => { v.state = 'script'; v.pos = { x: 60, y: 284 }; }, obj = (m: string) => w.objects.find(o => o.model === m)!, lampe = () => w.lights.find(l => l.id === 'vieille')!.intensity;
  const signe = () => { for (let i = 0; i < 2; i++) { r.press('raise', true); r.wait(.45); r.press('raise', false); r.wait(.4); } };
  /** tient la manivelle jusqu'à ce que la barque s'arrête ; rend sa place */
  const moudre = () => { r.use('treuil'); r.press('use', true); let x = -1; for (let i = 0; i < 20 && obj('barque').pos.x !== x; i++) { x = obj('barque').pos.x; r.wait(1); } r.press('use', false); r.wait(.2); return obj('barque').pos.x; };
  const avancer = () => { moudre(); r.use('taquet'); r.wait(2); return moudre(); };
  /** le manteau et le chapeau, debout devant le grand mur, la lanterne derrière */
  const dresser = () => { r.use('manteau'); r.wait(1); expect(r.pick('grand_manteau')).toBe(true); expect(r.pick('chapeau')).toBe(true); expect(r.place('grand_manteau', 744, 252)).not.toBeNull(); expect(r.place('chapeau', 744, 252)).not.toBeNull(); r.stow(); r.walkTo(742, 291); w.player.facing = 'n'; r.wait(.4); };
  const sortir = () => { r.walkTo(470, 236); r.walkTo(470, 180); r.walkTo(661, 128); r.wait(3); };
  return { w, r, v, log, saves, gone, input, signe, loin, obj, lampe, moudre, avancer, dresser, sortir };
}

describe('la cour', { timeout: 120_000 }, () => {
  it('se traverse de la ruelle à l\'arche, souvenirs compris', () => {
    const c = start('start'), { w, r, v } = c; expect(v.pos.x).toBeGreaterThan(200);
    r.walkTo(162, 232, { veiled: true }); r.press('veil', true); expect(r.until(() => v.pos.x < 110, 60)).toBe(true); r.press('veil', false); r.walkTo(424, 262); expect(w.inSnuff).toBe(false); expect(w.checkpointId).toBe('cour');
    c.loin(); expect(r.echo(60)).toBe(true); expect(w.flags.cour_E1).toBe(1); c.loin(); r.walkTo(226, 264); expect(r.echo(60)).toBe(true); expect(w.flags.cour_E2).toBe(1); r.wait(2); expect(c.lampe()).toBeGreaterThan(.8); expect(w.puppets.get('vieille')!.alpha).toBe(1); expect(w.ambience.sunColor).toEqual(w.room.ambience.sunColor);
    c.loin(); expect(c.moudre()).toBe(630); expect(c.moudre()).toBe(630); expect(r.use('taquet')).toBe(true); r.wait(2); expect(c.moudre()).toBe(470); expect(w.checkpointId).toBe('barque');
    r.walkTo(488, 246); c.signe(); expect(w.player.frozen).toBe(false); // on ne répond pas à quelqu'un qu'elle ne voit pas
    expect(r.use('corde')).toBe(true); r.walkTo(572, 262); r.wait(.6); c.signe(); expect(w.player.frozen).toBe(true); expect(r.until(() => !w.player.frozen, 70)).toBe(true);
    expect(w.flags.cour).toBe(1); expect(w.grace).toBeCloseTo(.3); expect(c.lampe()).toBeLessThan(.02); expect(w.room.screens.some(s => s.id === 'grand_drap')).toBe(false); expect(w.puppets.has('lui')).toBe(false); expect(w.checkpointId).toBe('quai');
    c.sortir(); expect(c.gone).toEqual(['arche']); expect(w.player.bag).toEqual(SAC);
  });

  it('à l\'entrée on a le temps de regarder : une minute sans bouger, même après une mort, et personne ne vient ; dès qu\'on avance, sa ronde reprend toute la ruelle', () => {
    const { w, r, v } = start('start'); let pres = 999; const attendre = () => { for (let i = 0; i < 60; i++) { r.wait(1); expect(w.inSnuff).toBe(false); pres = Math.min(pres, Math.hypot(w.watchers[0]!.pos.x - w.player.pos.x, w.watchers[0]!.pos.y - w.player.pos.y)); } };
    expect(v.pos.x).toBeGreaterThan(200); attendre(); w.snuff(); expect(r.until(() => !w.inSnuff && !w.player.frozen, 9)).toBe(true); attendre(); expect(pres).toBeGreaterThan(131);
    r.walkTo(162, 232, { veiled: true }); r.press('veil', true); expect(r.until(() => w.watchers[0]!.pos.x < 110, 60)).toBe(true);
  });

  it('après un souvenir, il vient au dernier coup de cloche : sous la cape, sans bouger, il ne nous trouve pas ; si l\'on court, si', () => {
    for (const cape of [true, false]) {
      const c = start('start'), { w, r } = c, v = () => w.watchers[0]!; r.walkTo(162, 232, { veiled: true }); r.press('veil', true); expect(r.until(() => v().pos.x < 110, 60)).toBe(true); r.press('veil', false); r.walkTo(424, 262); expect(w.checkpointId).toBe('cour');
      expect(r.echo(70)).toBe(true); expect(r.until(() => !w.inEcho && !w.player.frozen, 60)).toBe(true); r.wait(1); if (cape) r.press('veil', true); else r.press('sprint', true); let pres = 999, pris = false;
      for (let i = 0; i < 60 * 45 && !pris; i++) { if (!cape) c.input.injectMove({ x: Math.floor(i / 50) % 2 ? .9 : -.9, y: 0 }); r.step(1); pres = Math.min(pres, Math.hypot(v().pos.x - w.player.pos.x, v().pos.y - w.player.pos.y)); pris = w.inSnuff; }
      expect(pres, 'il est bien venu').toBeLessThan(150); expect(pris, cape ? 'sous la cape' : 'en courant').toBe(!cape);
    }
  });

  it('se laisse tromper, la barque en place ou non', () => {
    const a = start('cour'); a.loin(); a.dresser(); a.signe(); expect(a.w.player.frozen).toBe(true); expect(a.r.until(() => !a.w.player.frozen, 60)).toBe(true);
    expect(a.w.flags.cour).toBeUndefined(); expect(a.w.flags.cour_lampe).toBe(-1); expect(a.w.puppets.has('vieille')).toBe(false); expect(a.w.grace).toBeCloseTo(-.3); expect(a.w.checkpointId).toBe('cour');
    expect(a.avancer()).toBe(470); expect(a.r.until(() => a.w.flags.cour === -1, 60)).toBe(true); expect(a.r.until(() => !a.w.player.frozen, 30)).toBe(true); expect(a.w.grace).toBeCloseTo(-.3); a.sortir(); expect(a.gone).toEqual(['arche']);
    const b = start('barque'); b.loin(); b.dresser(); b.signe(); expect(b.r.until(() => b.w.flags.cour === -1, 90)).toBe(true); expect(b.r.until(() => !b.w.player.frozen, 30)).toBe(true); b.sortir(); expect(b.gone).toEqual(['arche']); expect(b.w.player.bag).toEqual(SAC);
  });

  it('ne se contente pas d\'un manteau', () => {
    const c = start('barque'), { r } = c; c.loin(); r.use('manteau'); r.wait(1); r.pick('grand_manteau'); r.pick('chapeau'); r.place('grand_manteau', 744, 252); r.stow(); r.walkTo(742, 291); r.wait(.4); c.signe(); expect(c.w.player.frozen).toBe(false);
    r.pick('grand_manteau'); expect(r.use('corde')).toBe(true); r.wait(.5); expect(c.w.player.bag).not.toContain('grand_manteau'); // on peut toujours le rependre
    expect(r.use('corde')).toBe(true); r.walkTo(572, 262); r.wait(.6); c.signe(); expect(c.w.player.frozen).toBe(true);
  });

  it('frappe trois fois derrière nous pendant qu\'on tient la corde', () => {
    const { w, r, log, loin } = start('barque'); loin(); r.use('corde'); r.walkTo(572, 262); r.wait(9); expect(w.flags.dos_cour).toBeDefined(); expect(log.filter(l => l.includes('knock')).length).toBeGreaterThan(0);
  });

  it('rend tout ce qu\'un souvenir a pris, même quitté en route', () => {
    const c = start('cour', [], { cour_E1: 1 }), { w, r } = c; c.loin(); r.walkTo(226, 264); r.ring(); r.wait(6); expect(w.inEcho).toBe(true); w.cancelEcho(); r.wait(3);
    expect(w.puppets.has('echo_enfant')).toBe(false); expect(w.puppets.get('vieille')!.alpha).toBe(1); expect(w.ambience.sunColor).toEqual(w.room.ambience.sunColor); expect(w.flags.cour_E2).toBeUndefined(); expect(w.camera.focus).toBeNull();
  });

  it('corde à l\'épaule, la lanterne levée deux fois se voit deux fois, jusqu\'en haut, et la réponse attend que le bras soit retombé', () => {
    const c = start('barque'), { w, r } = c; c.loin(); expect(r.use('corde')).toBe(true); r.walkTo(572, 262); r.wait(.8); const p = w.player, gestes: string[] = [], hauts: number[] = []; let max = 0; expect(p.anim).toBe('hale_tient');
    const suit = (s: number) => { for (let i = 0; i < s * 60; i++) { r.step(1); if (p.anim !== gestes.at(-1)) gestes.push(p.anim ?? '-'); if (p.anim === 'hale_baisse' && max) { hauts.push(max); max = 0; } else if (p.anim === 'hale_monte') { max = Math.max(max, w.raise); expect(p.frozen).toBe(false); } } };
    for (let i = 0; i < 2; i++) { r.tap('raise'); suit(.8); } expect(gestes.filter(g => g === 'hale_monte').length).toBe(2); expect(gestes.filter(g => g === 'hale_baisse').length).toBe(2); expect(hauts.length).toBe(2); for (const h of hauts) expect(h).toBeGreaterThan(.75); expect(p.frozen).toBe(true);
    // elle répond de la même façon : deux fois, et la lampe redescend bien entre les deux
    const z: number[] = []; for (let i = 0; i < 90; i++) { r.wait(.1); if (w.puppets.get('vieille')!.anim === 'leve_lampe_deux') z.push(c.obj('lampe_fenetre').pos.z); } const premier = z.findIndex(v => v > 63), creux = Math.min(...z.slice(premier, premier + 14)); expect(premier).toBeGreaterThan(0); expect(creux).toBeLessThan(57); expect(Math.max(...z.slice(premier + 14))).toBeGreaterThan(63);
  });
  it('ne laisse rien prendre ni casser pendant un souvenir', () => {
    for (const [x, y, id] of [[424, 262, 'E1'], [226, 264, 'E2']] as const) {
      const c = start('cour', [], { cour_vue: 1, cour_E1: 1, /* déjà vus : la première fois, il ne bouge pas du tout */ echo_cour_E1: 1, echo_cour_E2: 1 }), { w, r } = c; c.loin(); r.walkTo(x, y); r.wait(9); const avant = [w.extraSprites.length, w.objects.length, w.lights.length, c.obj('barque').pos.x]; r.ring(); expect(r.until(() => w.inEcho, 2)).toBe(true); r.wait(2);
      /* il ne quitte plus l'image d'un souvenir (souvenirs.cadre.test.ts) : au puits, la barque est hors de portée tant qu'il dure */ for (const [a, b] of id === 'E2' ? [[380, 262]] as const : [[641, 284], [652, 248], [490, 246], [462, 246]] as const) { r.walkTo(a, b, { seconds: 8 }); w.player.facing = 'n'; for (let i = 0; i < 4; i++) { r.tap('use'); r.wait(.4); } expect(w.hotspots.some(h => h.enabled), id).toBe(false); expect(w.inEcho).toBe(true); }
      expect(r.until(() => !w.inEcho, 70)).toBe(true); r.wait(8); expect(w.flags.cour_barricade).toBeUndefined(); expect([w.extraSprites.length, w.objects.length, w.lights.length, c.obj('barque').pos.x], id).toEqual(avant); expect(w.player.frozen).toBe(false); expect(w.hotspots.every(h => h.enabled || h.id === 'valet')).toBe(true); expect(c.obj('manteau_linge')).toBeDefined();
    }
  });

  it('répond au moindre tour de manivelle, et tremble chaque fois que la barque bute', () => {
    const c = start('cour'), { w, r, log } = c; c.loin(); const x = () => c.obj('barque').pos.x, x0 = x(); r.use('treuil'); r.wait(3); expect(x0 - x()).toBeGreaterThan(2); expect(x0 - x()).toBeLessThan(9); expect(w.player.anim).toBeNull();
    expect(c.moudre()).toBe(630); for (let i = 0; i < 2; i++) { r.wait(2.5); const n = log.filter(l => l.includes('beam')).length; r.use('treuil'); r.wait(1.3); expect(log.filter(l => l.includes('beam')).length).toBe(n + 1); expect(x()).toBe(630); }
  });

  it('se finit après vingt coups de treuil au hasard, et chaque appui a sa réponse', () => {
    for (const graine of [3, 11]) {
      let a = graine; const alea = () => (a = (a * 48271) % 2147483647) / 2147483647, c = start('barque'), { w, r, log } = c, x = () => c.obj('barque').pos.x; c.loin();
      for (let i = 0; i < 20; i++) {
        const x0 = x(), n = log.length, long = [.03, .12, .5, 1.4, 4, 7][Math.floor(alea() * 6)]!; expect(r.use('treuil')).toBe(true); r.press('use', true); r.wait(long); r.press('use', false); r.wait(1); // le temps d'y venir et de la prendre
        expect(Math.abs(x() - x0) > 1 || log.length > n, `coup ${i}, ${long} s`).toBe(true); expect(x()).toBeGreaterThanOrEqual(470); expect(w.player.frozen).toBe(false); r.wait(alea() * 3);
      }
      expect(r.until(() => x() === 470, 12)).toBe(true); // elle est revenue seule à sa place
      expect(r.use('corde')).toBe(true); r.walkTo(572, 262); r.wait(.6); c.signe(); expect(w.player.frozen).toBe(true); expect(r.until(() => !w.player.frozen, 70)).toBe(true); expect(w.flags.cour).toBe(1); c.sortir(); expect(c.gone).toEqual(['arche']);
    }
  });

  it('se finit aussi quand on hisse la barque pendant qu\'elle s\'en va, elle', () => {
    const c = start('cour'), { w, r } = c; c.loin(); c.dresser(); c.signe(); expect(r.until(() => !w.player.frozen, 60)).toBe(true); expect(w.flags.cour_lampe).toBe(-1);
    c.moudre(); r.use('taquet'); r.wait(2); for (let i = 0; i < 12; i++) { r.use('treuil'); r.press('use', true); r.wait(i % 4 + .2); r.press('use', false); r.wait(.2); if (w.player.frozen) break; } expect(r.until(() => w.flags.cour === -1, 60)).toBe(true); expect(r.until(() => !w.player.frozen, 30)).toBe(true); c.sortir(); expect(c.gone).toEqual(['arche']);
  });

  it('répond quand on touche à la lampe, et habille le portemanteau', () => {
    const c = start('cour'), { w, r, log } = c; c.loin(); const e = w.puppets.get('vieille')!, voix = () => log.filter(l => l.includes('old_voice')).length;
    expect(r.use('lampe')).toBe(true); r.wait(.8); expect(e.anim).toBe('garde_lampe'); expect(voix()).toBe(1); expect(c.lampe()).toBeGreaterThan(.8); for (let i = 0; i < 6; i++) { r.tap('use'); r.wait(.3); } expect(voix()).toBe(1); r.wait(6); expect(w.puppets.get('vieille')!.anim).not.toBe('garde_lampe');
    r.use('manteau'); r.wait(1); expect(r.pick('grand_manteau')).toBe(true); expect(r.pick('chapeau')).toBe(true); expect(w.player.bag.filter(Boolean)).toHaveLength(2);
    r.tap('slot2'); expect(r.use('valet')).toBe(true); r.wait(1); expect(w.player.bag).toEqual(['grand_manteau', null, null, null]); expect(r.use('valet')).toBe(true); r.wait(1); expect(w.player.bag).toEqual(SAC); expect(w.hotspots.find(h => h.id === 'valet')!.enabled).toBe(false);
    expect(c.obj('grand_manteau').pos).toMatchObject({ x: 748, y: 254, z: 0 }); expect(c.obj('chapeau').pos.z).toBeGreaterThan(30); r.walkTo(742, 291); w.player.facing = 'n'; r.wait(.4); c.signe(); expect(w.player.frozen).toBe(true);
  });

  it('posée tout contre le portemanteau, la lanterne se reprend toujours', () => {
    for (const bag of [[], ['grand_manteau', 'chapeau']] as ItemId[][]) {
      const c = start('cour', bag), { w, r } = c; c.loin(); for (let k = 0; k < 8; k++) { r.walkTo(748 + 12 * Math.cos(k * Math.PI / 4), 254 + 12 * Math.sin(k * Math.PI / 4), { seconds: 5 }); for (const f of ['n', 'e', 's', 'w'] as const) { w.player.facing = f; r.wait(.1); r.tap('lantern'); r.wait(.5); expect(w.lantern.carried).toBe(false); expect(w.lantern.pos.z, `${bag} ${k} ${f}`).toBeLessThan(40); r.tap('lantern'); r.wait(.5); expect(w.lantern.carried, `${bag} ${k} ${f}`).toBe(true); } }
    }
  });

  it('la barque arrivée, on se réveille près du treuil, loin du gardien', () => {
    const src = fs.readFileSync('src/levels/cour.ts', 'utf8'); for (const [, p] of src.matchAll(/checkpoint\('(\w+)'\)/g)) expect(COUR.spawn[p!], p).toBeTruthy();
    const { w, r } = start('barque', [], { cour_vue: 1, cour_barricade: 1, cour_barque: 1 }); expect(Math.hypot(w.player.pos.x - P.treuil.x, w.player.pos.y - P.treuil.y)).toBeLessThan(20); expect(Math.hypot(w.player.pos.x - w.watchers[0]!.pos.x, w.player.pos.y - w.watchers[0]!.pos.y)).toBeGreaterThan(300);
    for (let i = 0; i < 40; i++) { r.wait(.5); expect(w.inSnuff).toBe(false); }
  });

  it('la rafale le laisse entrevoir, mais ne répond pas à notre place', () => {
    for (const grace of [0, .6, 1]) for (const via of [false, true]) { const c = start('barque'), { w, r } = c; c.loin(); w.grace = grace; if (via) r.walkTo(480, 250); r.walkTo(560, 262); r.until(() => w.time > 9, 12); for (let i = 0; i < 9; i++) { c.signe(); r.wait(.35); expect(w.player.frozen, `${grace} ${w.time}`).toBe(false); } }
  });

  it('oubliée dans la ruelle, la lanterne se reprend, et on en revient', () => {
    const { w, r, v } = start('barque', [], { cour_vue: 1, cour_barricade: 1, cour_barque: 1 }); w.lantern.carried = w.lantern.lit = false; Object.assign(w.lantern.pos, { x: 26, y: 292, z: 0 });
    r.walkTo(350, 266); expect(r.until(() => v.state === 'ronde' && v.facing < 0 && v.pos.x < 200, 60)).toBe(true); r.walkTo(162, 232, { veiled: true }); r.press('veil', true); expect(r.until(() => v.state === 'ronde' && v.facing > 0 && v.pos.x > 190, 60)).toBe(true); r.press('veil', false);
    // au bout de la ruelle, immobile sous la cape, le temps qu'il vienne et reparte ; puis derrière lui jusqu'au porche. Personne n'est pris : tout serait à refaire
    r.walkTo(46, 288, { veiled: true }); expect(r.takeLantern()).toBe(true); r.press('veil', true); expect(r.until(() => v.state === 'ronde' && v.facing > 0 && v.pos.x > 175, 60)).toBe(true);
    r.walkTo(162, 232, { veiled: true }); r.press('veil', true); expect(r.until(() => v.state === 'ronde' && v.pos.x < 110, 60)).toBe(true); r.press('veil', false); r.walkTo(420, 262); expect(w.reprise.salle!.morts).toBe(0); expect(w.lantern.carried).toBe(true); expect(w.player.pos.x).toBeGreaterThan(400);
  });

  it('dans un souvenir comme au retour, ni la lampe ni les gens ne sautent', () => {
    const c = start('cour'), { w, r } = c; c.loin(); const vieille = w.puppets.get('vieille')!, lampe = c.obj('lampe_fenetre'); let a = vieille.alpha, z = lampe.pos.z, haut = 0;
    const suit = (n: number) => { for (let i = 0; i < n; i++) { r.step(); expect(Math.abs(vieille.alpha - a)).toBeLessThan(.1); expect(Math.abs(lampe.pos.z - z)).toBeLessThan(3); a = vieille.alpha; z = lampe.pos.z; haut = Math.max(haut, z); } };
    const repos = z; r.walkTo(424, 262); r.tap('bell'); suit(60 * 2); for (let i = 0; i < 60 && w.inEcho; i++) suit(60); c.loin(); suit(60 * 14); expect(w.flags.cour_E1).toBe(1); expect(w.inEcho).toBe(false); expect(haut).toBeGreaterThan(repos + 10); expect(vieille.alpha).toBe(1);
  });

  it('garde le chapeau en main quand on montre le treuil', () => {
    const c = start('cour', ['chapeau']), { w, r } = c; c.loin(); r.walkTo(620, 262); r.tap('slot1'); expect(w.hand.item).toBe('chapeau'); const h = w.hotspots.find(q => q.id === 'treuil')!, x0 = c.obj('barque').pos.x;
    r.aim(h.x, h.y, 12); r.step(2); r.press('use', true); r.wait(2); r.press('use', false); expect(c.obj('barque').pos.x).toBeLessThan(x0); expect(w.player.bag).toContain('chapeau'); expect(w.objects.some(o => o.model === 'chapeau')).toBe(false);
  });

  it('voit la vieille dame réagir à mesure que ça ressemble, sans jamais prendre un à-peu-près pour lui', () => {
    const essai = (pose: (c: ReturnType<typeof start>) => void) => { const c = start('cour', ['grand_manteau', 'chapeau']); c.loin(); pose(c); const e = c.w.puppets.get('vieille')!, x0 = 309, vu = new Set<string>(); let pres = 0, retour = 9; for (let i = 0; i < 40; i++) { c.r.wait(.25); vu.add(e.anim); pres = Math.max(pres, e.x - x0); if (pres > 3) retour = Math.min(retour, e.x - x0); } c.signe(); expect(c.w.player.frozen).toBe(false); expect(vu).not.toContain('leve_lampe_deux'); return { vu, pres, retour }; };
    const poser = (l: [ItemId, number, number][], lx: number, ly: number) => (c: ReturnType<typeof start>) => { for (const [m, x, y] of l) c.r.place(m, x, y); c.r.stow(); c.r.putLantern(lx, ly); c.r.walkTo(lx - 40, ly - 2, { near: 4 }); };
    const manteau = essai(poser([['grand_manteau', 566, 234]], 566, 276)); expect(manteau.vu).toContain('se_redresse'); expect(manteau.vu).not.toContain('main_en_visiere');
    const deux = essai(poser([['grand_manteau', 566, 234], ['chapeau', 566, 236]], 566, 276)); expect(deux.vu).toContain('main_en_visiere'); expect(deux.pres).toBeGreaterThan(3); expect(manteau.pres).toBeLessThan(2.5); expect(deux.retour).toBeLessThan(2.5);
  });

  it('parti sans sa lanterne, il se retourne et va la chercher', () => {
    const c = start('quai', [], { cour: 1 }), { w, r, log } = c; r.putLantern(510, 262); expect(w.lantern.carried).toBe(false); c.sortir(); expect(r.until(() => c.gone.length > 0, 3)).toBe(true); expect(c.gone).toEqual(['arche']); expect(log.some(l => l.includes('lantern_take'))).toBe(true); expect(w.player.facing).toBe('s');
  });

  it('reprend à chaque point, dans l\'état où on l\'a laissé', () => {
    for (const cour of [1, -1]) { const c = start('quai', [], { cour }); expect(c.r.state().solids).toEqual(['coque']); expect(c.w.puppets.has('vieille')).toBe(cour === 1); expect(c.w.hotspots.some(h => h.enabled)).toBe(false); c.sortir(); expect(c.gone).toEqual(['arche']); }
    const s = start('cour', ['grand_manteau', 'chapeau']); expect(s.w.objects.some(o => o.model === 'grand_manteau')).toBe(false); expect(s.r.use('corde')).toBe(true); s.r.wait(.4); expect(s.obj('manteau_linge').pos.z).toBeGreaterThan(20);
    const t = start('barque', [], { cour_lampe: -1 }); expect(t.r.until(() => t.w.flags.cour === -1, 60)).toBe(true); // elle était déjà partie quand on a quitté le jeu
    const neuf = start('start', [], { cour: 1, cour_barque: 1, cour_barricade: 1, cour_lampe: -1, cour_vue: 1 }); expect(neuf.obj('barque').pos.x).toBe(664); expect(neuf.lampe()).toBeGreaterThan(.8);
  });
  it('au pied d\'une gravure, la cloche répond ; celle qui ne peut pas encore répondre reste fermée', () => {
    const { w, r } = start('start'); r.wait(.5); expect(w.gravures.etat('cour_E1')).toBe('creuse'); expect(w.gravures.etat('cour_E2')).toBe('comblee');
    w.watchers[0]!.state = 'script'; w.watchers[0]!.pos = { x: 900, y: 268 }; w.player.hasBell = true; w.player.pos = { x: 296, y: 262 }; r.wait(.2); r.tap('bell'); expect(r.until(() => w.inEcho, 3)).toBe(true); expect(w.echoId).toBe('cour_E1');
    w.flags.echo_cour_E1 = w.flags.cour_E1 = 1; expect(r.until(() => w.gravures.etat('cour_E2') === 'creuse', 3)).toBe(true);
  });
});
