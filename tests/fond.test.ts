/** La dernière salle, jouée par de vraies entrées. On ne peut pas y rester bloqué, et rien n'y avance sans le joueur ou sans son repos. */
import { describe, expect, it } from 'vitest';
import { MODELS } from '../src/art/models/index';
import type { SfxOpts } from '../src/core/types';
import { createInput } from '../src/input/input';
import fond, { MATIN } from '../src/levels/fond';
import { REPOS } from '../src/levels/fond.jeu';
import { FOND, PLACE } from '../src/levels/fond.room';
import { peindre } from '../src/puppets/index';
import { createWorld } from '../src/world/index';
import { quietAudio } from '../src/world/quiet';
import { Robot } from '../src/world/robot';

function start(point: string, flags: Record<string, number> = {}, grace = 0) {
  const sons: string[] = [], boucles = new Map<string, SfxOpts>(), gone: string[] = [], input = createInput(); let fin = 0;
  const audio = { ...quietAudio(), sfx: (id: string) => { sons.push(id); }, loop: (k: string, _: string, o: SfxOpts | null) => { if (o) boucles.set(k, o); else boucles.delete(k); } };
  const w = createWorld({ audio, input, models: MODELS, onPrepare: (l, c) => { gone.push(`(${l}:${c})`); }, onGoto: (l, c) => { gone.push(`${l}:${c}`); }, onCredits: () => { fin++; } });
  w.enter(fond(), point, { bag: [null, null, null, null], grace, flags, journal: [], playSeconds: 0, traces: {} } as never); const r = new Robot({ world: w, input, step: () => { input.update(); w.step(); audio.update(1 / 60); } }); r.wait(.5);
  const va = (x: number, s: number) => { input.injectMove({ x, y: 0 }); r.wait(s); input.injectMove({ x: 0, y: 0 }); }, bras = () => { for (let i = 0; i < 2; i++) { input.inject('raise', true); r.wait(.5); input.inject('raise', false); r.wait(.4); } };
  /** sans toucher à rien : `inject*` compte comme un geste */
  const repos = (s: number, f: () => boolean = () => false) => { for (let i = 0; i < s * 60 && !f(); i++) { input.update(); w.step(); } };
  return { w, r, input, sons, boucles, gone, va, bras, repos, fin: () => fin, nous: () => w.puppets.get('nous')!, petit: () => w.puppets.get('petit')! };
}
type Partie = ReturnType<typeof start>;
/** ce qui est sombre au mur, dans le rectangle où l'on reconnaît l'homme */
const COIN = { x: 346, y: 0, w: 46, h: 48 };
function peinte({ w }: Partie) { const out = new Uint8ClampedArray(480 * 270 * 4), s = w.scene(); peindre(s, out); return Array.from({ length: COIN.w * COIN.h }, (_, i) => +(out[((196 - s.cam.y - 1 - Math.floor(i / COIN.w)) * 480 + COIN.x + i % COIN.w - s.cam.x) * 4]! > 90)); }
function composer(p: Partie, tete = 'balle') {
  const { r, w } = p; p.input.injectMove({ x: 0, y: 1 }); expect(r.until(() => w.player.z < .1, 9)).toBe(true); p.input.injectMove({ x: 0, y: 0 });
  expect(r.putLantern(412, 251)).toBeLessThan(6); r.wait(2.2); expect(w.lantern.pos.x).toBeCloseTo(PLACE.lampe.x, 1); expect(p.sons.filter(s => s === 'crow')).toHaveLength(1);
  expect(r.pick('manteau')).toBe(true); expect(r.pick(tete as 'balle')).toBe(true); expect(r.place('manteau', 406, 206)).not.toBeNull(); expect(r.place(tete as 'balle', 406, 206)).not.toBeNull();
}

describe('le fond', { timeout: 60_000 }, () => {
  it('porter, poser, composer ; puis on appuie, et c\'est l\'autre qui marche, sans couture', () => {
    const p = start('start'), { w, r, input } = p; composer(p); r.wait(2.4); expect(p.sons.filter(s => s === 'crow')).toHaveLength(2); expect(w.player.frozen).toBe(true); expect(w.player.bag.every(b => !b)).toBe(true); expect(w.objects.find(o => o.model === 'manteau')!.pos.x).toBeCloseTo(PLACE.enfant.x, 1); r.wait(1.5);
    const l = w.allLights().find(q => q.id === 'lanterne')!, mur = () => [...w.mask({ light: l, target: { kind: 'wall', y: 196, rect: COIN }, cell: 1 }).bits], vraie = mur(); expect(p.nous()).toBeUndefined();
    const hero = { ...w.player.pos }; input.injectMove({ x: 1, y: 0 }); r.step(1); expect(w.player.pos).toEqual(hero); const petit = mur(), elle = peinte(p).map((v, i) => v || petit[i]); let ecart = 0; vraie.forEach((v, i) => { if (!!v !== !!elle[i]) ecart++; }); expect(ecart / vraie.filter(Boolean).length).toBeLessThan(.03);
    expect(w.scene().objects.find(o => o.model === 'tas_puits')!.castsShadow).toBe(false); r.wait(4); expect(w.player.pos).toEqual(hero); expect(p.sons).toEqual(expect.arrayContaining(['crumple', 'bell'])); expect(p.nous().x).toBeGreaterThan(PLACE.pere + 14); expect(p.gone.at(-1)).toMatch(/^\((frise:start|fond:retour)\)$/);
  });
  it('la balle que le chien avait gardée : il l\'apporte, et elle se ramasse', () => { const p = start('start', { puits_chien: 1 }); composer(p); p.r.wait(2.4); expect(p.w.player.frozen).toBe(true); });
  it('on se retourne, deux fois, on attend : c\'est lui qui vient. Avancer le fait reculer', () => {
    const p = start('retour', {}, -.6), { w, r } = p; r.wait(3); expect(p.sons).toContain('child_cough'); expect(p.petit().alpha).toBe(0); expect(p.nous().mue).toBeLessThan(-.5);
    p.va(-1, 1.4); r.wait(4); expect(p.nous().facing).toBe(-1); expect(p.petit().alpha).toBe(1); p.va(-1, 8); expect(p.nous().x - p.petit().x).toBeGreaterThan(44); expect(w.flags.fond_mains).toBeUndefined();
    p.bras(); r.wait(10.6); expect(p.nous().mue).toBe(0); expect(p.nous().anim).toBe('a_genoux'); p.repos(8); const x = p.petit().x; p.va(-1, 2.6); expect(p.petit().x).toBeLessThanOrEqual(x); expect(p.petit().anim).not.toBe('prend_main');
    p.repos(26, () => p.petit().anim === 'prend_main'); expect(p.petit().anim).toBe('prend_main'); p.repos(9.5); expect(p.sons).toContain('child_two'); expect(p.nous().anim).toMatch(/_main$/);
  });
  it('jouer ne casse rien, quoi qu\'on fasse, et ne finit jamais tout seul', () => {
    for (const graine of [1, 2, 3]) {
      const p = start('jeu', { fond_cerf: 1, puits_chien: 1 }), { w, r, input } = p; let g = graine * 7919; const h = () => (g = (g * 16807) % 2147483647) / 2147483647, vus = new Set<string>();
      for (let i = 0; i < 90; i++) { input.injectMove({ x: h() < .4 ? 0 : h() < .5 ? -1 : 1, y: 0 }); input.inject('raise', h() < .2); for (let k = 0; k < 8; k++) { r.wait(.1); vus.add(p.petit().anim); expect(p.petit().x).toBeGreaterThan(140); expect(p.petit().x).toBeLessThan(622); expect(Number.isFinite(p.nous().x + p.petit().x)).toBe(true); } }
      expect(vus.size, [...vus].join()).toBeGreaterThan(8); expect(p.gone.filter(q => !q.startsWith('('))).toEqual([]); expect(w.level.id).toBe('fond');
    }
  });
  it('ne plus rien toucher : il lutte, s\'assoit, s\'endort ; une touche le réveille ; puis on s\'en va', () => {
    const p = start('jeu'); p.input.injectMove({ x: 0, y: 0 }); p.repos(REPOS.tete + 6, () => p.petit().anim === 'dort_genoux'); expect(p.petit().anim).toBe('dort_genoux'); p.repos(4); expect(p.w.extraSprites.length).toBeGreaterThan(15);
    p.va(1, .1); p.r.wait(1); expect(p.petit().anim).toBe('reveil_sourit'); p.r.wait(6); expect(['reveil_sourit', 'dort_genoux', 'paupieres']).not.toContain(p.petit().anim); expect(p.boucles.has('sommeil')).toBe(false);
    p.input.injectMove({ x: 0, y: 0 }); p.repos(REPOS.fin + 14, () => p.gone.at(-1) === '(rond:eclipse)' && p.w.flags.fond_cote === 0); expect(p.w.flags.fond_cote).toBe(0); expect(p.boucles.get('coeur')!.gain).toBeCloseTo(.5); expect(p.boucles.get('sommeil')!.gain).toBeCloseTo(.4);
  });
  it('sans « deux fois », en posant la manette quand même : l\'autre fin', () => { const p = start('retour'); p.r.wait(3); p.va(-1, 1.4); p.input.injectMove({ x: 0, y: 0 }); p.repos(80); expect(p.w.flags.fond_cote).toBeUndefined(); expect(p.gone).toContain('(rond:eclipse)'); p.repos(16); expect(p.w.flags.fond_cote).toBe(1); expect(p.gone).toContain('(rond:eclipse)'); });
  it('au milieu de l\'éclipse, il lève les yeux et l\'on repart ; au matin, le générique', () => {
    for (const cote of [0, 1]) {
      const e = start('eclipse', { fond_px: 320, fond_sens: 1, fond_cote: cote }); e.repos(5); expect(e.nous().anim).toBe('leve_les_yeux'); if (!cote) expect(e.petit().anim).toBe('dort_genoux'); e.repos(4); expect(e.gone).toContain('(rond:eclipse)');
      const m = start('matin', { fond_cote: cote, puits_chien: 1, seuil: 1 }); expect(m.boucles.get('soleil')).toEqual({ gain: 0 }); m.repos(MATIN.plein); const haut = () => m.w.findShape('passeur', 'mur', { x: 330, y: 0, w: 78, h: 66 }, { loose: true })?.heightPx ?? 0; const petit = haut(); m.repos(MATIN.arrive - MATIN.plein); expect(haut()).toBeGreaterThan(petit + 10);
      expect(m.fin()).toBe(0); m.repos(12); expect(m.fin()).toBe(1);
    }
  });
  it('la salle est la même que le puits', () => { expect(FOND.art.id).toBe('puits'); expect(FOND.reach).toBeGreaterThan(300); });
});
