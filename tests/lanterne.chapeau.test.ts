/** Aux Toits et dans la Cour : parti sans sa lanterne, le corbeau la lui rapporte sur la porte et la lui tend, et il l'a en main au lieu suivant ; et l'ombre du chapeau coiffe les voisins. */
import { describe, expect, it } from 'vitest';
import type { ItemId } from '../src/core/types';
import { MODELS } from '../src/art/models/index';
import { createInput } from '../src/input/input';
import cour from '../src/levels/cour';
import { PERCHE as PERCHE_COUR } from '../src/levels/cour.room';
import toits from '../src/levels/toits';
import { CORDES, PERCHE as PERCHE_TOITS, PLAN } from '../src/levels/toits.room';
import { createWorld, type GameWorld } from '../src/world/index';
import { quietAudio } from '../src/world/quiet';
import { Robot } from '../src/world/robot';
import { bodies } from './world.kit';

const HAUT = PLAN.coursive.z;
/** `corps` : avec les vraies durées des gestes peints ; sans, comme si rien n'était encore chargé. */
function start(lieu: 'toits' | 'cour', point: string, bag: ItemId[] = [], corps = false) {
  const gone: { ou: string; lampe: boolean }[] = [], input = createInput(), w = createWorld({ audio: quietAudio([]), input, models: MODELS, chars: corps ? bodies() : undefined, onGoto: l => { gone.push({ ou: l, lampe: w.lantern.carried }); } });
  w.enter(lieu === 'toits' ? toits() : cour(), point, { bag, grace: 0, flags: {}, journal: [], playSeconds: 0 }); const r = new Robot({ world: w, input, step: () => { input.update(); w.step(); } }); r.wait(.3);
  return { w, r, input, gone, pousse: (x: number, y: number, s: number, f = () => false) => { input.injectMove({ x, y }); const ok = r.until(f, s); input.injectMove({ x: 0, y: 0 }); return ok; } };
}

/** Ce qu'on a vu du retour de la lanterne, pas à pas (src/levels/oubli.corbeau.ts). */
interface Vu { /** où est le corbeau, elle au bec, chaque fois qu'il vole vers la porte */ vol: { x: number; z: number }[]; /** les gestes du héros, dans l'ordre */ gestes: string[]; /** à l'instant où le noir commence */ noir: { corbeau: { x: number; y: number; z: number; etat: string; clip: string }; heros: { x: number; y: number; anim: string | null; vers: string }; elle: { x: number; y: number; z: number; auBec: boolean; portee: boolean }; t: number } | null; /** du premier regard au noir, s */ depuis: number; /** de combien il a bougé ensuite */ bouge: number; /** elle a changé de place d'un coup, à l'image, px */ saut: number }
type Dedans = GameWorld & { crowBird: { alive: boolean; x: number; y: number; z: number; state: string; clip: string } };
function regard(w: Dedans) {
  const vu: Vu = { vol: [], gestes: [], noir: null, depuis: 0, bouge: 0, saut: 0 }; let avant: { x: number; y: number } | null = null, vue = -1;
  return { vu, voir: () => {
    const c = w.crowBird, l = w.lantern, p = w.player, cam = w.cameraPos, e = { x: l.pos.x - cam.x, y: l.pos.y - l.pos.z - cam.y }, dedans = e.x > 0 && e.x < 480 && e.y > 0 && e.y < 270; if (p.anim && vu.gestes[vu.gestes.length - 1] !== p.anim) vu.gestes.push(p.anim);
    if (l.auBec && c.alive && c.clip.endsWith('_lanterne') && c.state === 'in') { vu.vol.push({ x: c.x, z: c.z }); if (dedans && vue < 0) vue = w.time; }
    if (avant && dedans && l.auBec) vu.saut = Math.max(vu.saut, Math.hypot(e.x - avant.x, e.y - avant.y)); avant = dedans && l.auBec ? e : null;
    if (!vu.noir && w.post.fade > .02 && !l.carried) { vu.noir = { corbeau: { x: c.x, y: c.y, z: c.z, etat: c.state, clip: c.clip }, heros: { x: p.pos.x, y: p.pos.y, anim: p.anim, vers: p.facing }, elle: { ...l.pos, auBec: !!l.auBec, portee: l.carried }, t: w.time }; vu.depuis = w.time - vue; }
    if (vu.noir) vu.bouge = Math.max(vu.bouge, Math.hypot(p.pos.x - vu.noir.heros.x, p.pos.y - vu.noir.heros.y));
  } };
}
/** Le corbeau vient de la gauche, se pose au bord de la porte, la tend ; la main va la chercher, et c'est là que le noir vient. */
function rendue(vu: Vu, bord: { x: number; y: number; z: number }) {
  expect(vu.vol.length).toBeGreaterThan(30); expect(vu.vol[0]!.x).toBeLessThan(bord.x - 60); for (let i = 1; i < vu.vol.length; i++) expect(vu.vol[i]!.x).toBeGreaterThanOrEqual(vu.vol[i - 1]!.x - 1e-6);
  const n = vu.noir!; expect(n).not.toBeNull(); expect(n.corbeau.etat).toBe('sit'); expect(['tend_lanterne', 'offre_lanterne']).toContain(n.corbeau.clip); expect([n.corbeau.x, n.corbeau.y, n.corbeau.z]).toEqual([bord.x, bord.y, bord.z]);
  expect(n.heros.anim).toBe('tend_main'); expect(n.heros.vers).toBe('w'); expect(n.elle.auBec).toBe(true); expect(n.elle.portee).toBe(false); const d = n.heros.x - n.elle.x; expect(d).toBeGreaterThan(12); expect(d).toBeLessThan(26);
  expect(vu.bouge).toBeLessThan(.5); expect(vu.saut).toBeLessThan(9); expect(vu.depuis).toBeGreaterThan(2.5); expect(vu.depuis).toBeLessThan(7);
}

describe('l\'échelle et la lanterne', { timeout: 120_000 }, () => {
  function toit(lampe: 'loin' | 'pres' | 'main', corps = false) {
    const c = start('toits', 'toit', ['drap'], corps), { w, r, input, pousse, gone } = c, k = CORDES[1]!, oeil = regard(w as Dedans); r.use('corde2'); r.wait(1); r.walkTo(570, 268); r.wait(.4); for (let i = 0; i < 4; i++) { r.press('raise', true); r.wait(.45); r.press('raise', false); r.wait(.4); if (i % 2) r.wait(1); } r.wait(6);
    if (lampe !== 'main') { if (lampe === 'loin') r.putLantern(470, 262); else r.putLantern(590, 276); } const posee = { ...w.lantern.pos }, cru = () => r.state().solids.includes('echelle'), cache = () => { r.walkTo(k.axe - 6, k.y + 12, { near: 3 }); if (lampe === 'main') r.press('veil', true); const ok = r.until(cru, 16); r.press('veil', false); return ok; };
    const monte = () => { r.walkTo(k.axe, k.y + 10, { near: 1 }); let z = 0; pousse(0, -1, 7, () => { z = Math.max(z, w.player.z); return z >= HAUT - .1; }); return z; };
    /** jusqu'à la porte ; de combien on l'a ramené en arrière, au pire, une fois devant */
    const sort = () => { pousse(.8, 0, .8); let haut = 999, recul = 0; r.until(() => { const p = w.player; oeil.voir(); input.injectMove(p.frozen ? { x: 0, y: 0 } : { x: p.pos.x < 709 ? .5 : p.pos.x > 719 ? -.5 : 0, y: -1 }); haut = Math.min(haut, p.pos.y); recul = Math.max(recul, p.pos.y - haut); return gone.length > 0; }, 24); return recul; };
    return { ...c, cache, monte, sort, posee, vu: oeil.vu };
  }
  for (const [lampe, corps] of [['loin', false], ['pres', false], ['pres', true]] as const) it(`lanterne ${lampe}${corps ? ', les gestes chargés' : ''} : il monte, le corbeau la lui tend, posé sur la porte, et le noir vient sur la main`, () => {
    const c = toit(lampe, corps), { w } = c; expect(c.cache()).toBe(true); expect(c.monte()).toBeCloseTo(HAUT, 0); const t0 = w.time; expect(c.sort()).toBeLessThan(8); expect(c.gone.map(g => g.ou)).toEqual(['cour']); expect(w.time - t0).toBeLessThan(17);
    rendue(c.vu, PERCHE_TOITS); expect(c.vu.gestes).toEqual(expect.arrayContaining(['main_vide', 'look_up', 'tend_main'])); expect(c.vu.gestes.indexOf('main_vide')).toBeLessThan(c.vu.gestes.indexOf('tend_main'));
    // au lieu suivant, elle est dans sa main
    w.enter(cour(), 'start', { bag: [], grace: 0, flags: {}, journal: [], playSeconds: 0 }); expect(w.lantern.carried).toBe(true); expect(w.lantern.auBec).toBeFalsy();
  });
  it('en main, il sort sans rien attendre', () => {
    const c = toit('main'), { w } = c; expect(c.cache()).toBe(true); expect(c.monte()).toBeCloseTo(HAUT, 0); expect(c.sort()).toBeLessThan(8); expect(c.gone).toEqual([{ ou: 'cour', lampe: true }]); expect(w.lantern.carried).toBe(true); expect(c.vu.gestes).not.toContain('main_vide');
  });
  it('il s\'attarde là-haut : le corbeau l\'attend sur la porte, avec elle', () => {
    const c = toit('pres'), { w, r } = c, o = (w as Dedans).crowBird; c.cache(); c.monte(); c.pousse(.8, 0, .8); expect(r.until(() => !!w.lantern.auBec && o.alive && o.state === 'sit' && o.clip === 'garde_lanterne', 40)).toBe(true); expect([o.x, o.y, o.z]).toEqual([PERCHE_TOITS.x, PERCHE_TOITS.y, PERCHE_TOITS.z]);
    r.wait(12); expect(o.alive && o.state === 'sit').toBe(true); c.sort(); expect(c.gone.map(g => g.ou)).toEqual(['cour']); expect(c.vu.gestes).not.toContain('main_vide'); expect(c.vu.noir!.heros.anim).toBe('tend_main'); expect(c.vu.noir!.corbeau.etat).toBe('sit');
  });
  it('il redescend : elle est rendue où il l\'avait laissée, et il la reprend', () => {
    const c = toit('pres'), { w, r } = c, k = CORDES[1]!; c.cache(); c.monte(); c.pousse(.8, 0, .4); expect(r.until(() => !!w.lantern.auBec, 12)).toBe(true); r.until(() => false, 3);
    r.walkTo(k.axe + 4, k.y, { near: 3 }); c.pousse(-.6, .8, 9, () => w.player.z < 1); expect(w.player.z).toBeLessThan(1); expect(r.until(() => !w.lantern.auBec, 25)).toBe(true); expect(Math.hypot(w.lantern.pos.x - c.posee.x, w.lantern.pos.y - c.posee.y)).toBeLessThan(2); expect(w.lantern.pos.z).toBeCloseTo(c.posee.z, 1);
    r.wait(1); r.walkTo(620, 272); r.takeLantern(); r.wait(.6); expect(w.lantern.carried).toBe(true);
  });
  it('la cour suit la même règle', () => {
    const { w, r, input, gone } = start('cour', 'quai'), oeil = regard(w as Dedans); r.until(() => !w.player.frozen, 5); r.putLantern(510, 262); expect(w.lantern.carried).toBe(false); r.walkTo(470, 236); r.walkTo(470, 180); r.walkTo(661, 134); r.until(() => { oeil.voir(); input.injectMove({ x: 0, y: w.player.frozen ? 0 : -1 }); return gone.length > 0; }, 20);
    expect(gone.map(g => g.ou)).toEqual(['arche']); rendue(oeil.vu, PERCHE_COUR); w.enter(cour(), 'quai', { bag: [], grace: 0, flags: {}, journal: [], playSeconds: 0 }); expect(w.lantern.carried).toBe(true);
  });
  it('à deux pas de la porte, il se baisse et la ramasse lui-même', () => {
    const { w, r, gone, pousse } = start('cour', 'quai'); r.until(() => !w.player.frozen, 5); r.walkTo(470, 236); r.walkTo(470, 180); r.walkTo(640, 140); r.putLantern(640, 150); expect(w.lantern.carried).toBe(false); r.walkTo(661, 134); pousse(0, -1, 8, () => gone.length > 0);
    expect(gone).toEqual([{ ou: 'arche', lampe: true }]);
  });
});

describe('le chapeau', { timeout: 120_000 }, () => {
  function dans(point = 'cour') { const c = start('cour', point), { w, r } = c; w.watchers[0]!.state = 'script'; w.watchers[0]!.pos = { x: 60, y: 284 }; return { ...c }; }
  it('son ombre coiffe les trois voisins, ils saluent ; on le retire, les leurs s\'en vont', () => {
    const { w, r } = dans(), gens = [...w.puppets.values()].filter(p => p.screenId === 'aile_est'), coiffes = () => gens.filter(p => (p.chapeau ?? 0) > .9).length; expect(gens).toHaveLength(3); let salue = 0;
    for (const x of [775, 762, 750, 738, 726, 714, 702]) { r.walkTo(x, 268); for (let i = 0; i < 20; i++) { r.wait(.02); salue = Math.max(salue, gens.filter(p => p.anim === 'salue').length); } } for (let i = 0; i < 200; i++) { r.wait(.02); salue = Math.max(salue, gens.filter(p => p.anim === 'salue').length); }
    expect(coiffes()).toBe(3); expect(salue).toBe(3); expect(r.pick('chapeau')).toBe(true); r.wait(3); expect(coiffes()).toBe(0); expect(gens.every(p => !p.chapeau)).toBe(true);
  });
  it('les deux façons de finir restent là', () => {
    const c = dans('barque'), { w, r } = c, signe = () => { for (let i = 0; i < 2; i++) { r.press('raise', true); r.wait(.45); r.press('raise', false); r.wait(.4); } };
    expect(r.pick('chapeau')).toBe(true); r.wait(3); expect(r.use('corde')).toBe(true); r.walkTo(572, 262); r.wait(.6); signe(); expect(w.player.frozen).toBe(true); expect(r.until(() => !w.player.frozen, 70)).toBe(true); expect(w.flags.cour).toBe(1);
    const d = dans('barque'); d.r.use('manteau'); d.r.wait(1); expect(d.r.pick('grand_manteau')).toBe(true); expect(d.r.pick('chapeau')).toBe(true); d.r.wait(3); expect(d.r.place('grand_manteau', 744, 252)).not.toBeNull(); expect(d.r.place('chapeau', 744, 252)).not.toBeNull(); d.r.stow(); d.r.walkTo(742, 291); d.w.player.facing = 'n'; d.r.wait(.4);
    for (let i = 0; i < 2; i++) { d.r.press('raise', true); d.r.wait(.45); d.r.press('raise', false); d.r.wait(.4); } expect(d.r.until(() => d.w.flags.cour === -1, 90)).toBe(true);
  });
});
