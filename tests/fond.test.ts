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
/** hauteur au mur de cette ombre-là, seule, en pixels */
function taille({ w }: Partie, id: string) { const out = new Uint8ClampedArray(480 * 270 * 4), s = w.scene(); peindre({ ...s, puppets: s.puppets.filter(q => q === w.puppets.get(id)) }, out); let h = 0, b = -1; for (let y = 0; y < 270; y++) for (let x = 0; x < 480; x++) if (out[(y * 480 + x) * 4]! > 90) { if (b < 0) b = y; h = y - b + 1; } return h; }
function descendre(p: Partie) { p.input.injectMove({ x: 0, y: 1 }); expect(p.r.until(() => p.w.player.z < .1, 9)).toBe(true); p.input.injectMove({ x: 0, y: 0 }); }
function composer(p: Partie, tete = 'balle') {
  const { r, w } = p; descendre(p);
  expect(r.putLantern(412, 251)).toBeLessThan(6); r.wait(2.2); expect(w.lantern.pos.x).toBeCloseTo(PLACE.lampe.x, 1); expect(p.sons.filter(s => s === 'crow')).toHaveLength(1);
  expect(r.pick('manteau')).toBe(true); expect(r.pick(tete as 'balle')).toBe(true); expect(r.place('manteau', 406, 206)).not.toBeNull(); expect(r.place(tete as 'balle', 406, 206)).not.toBeNull();
}

describe('le fond', { timeout: 60_000 }, () => {
  it('porter, poser, composer ; puis on appuie, et c\'est l\'autre qui marche, sans couture', () => {
    const p = start('start'), { w, r, input } = p; composer(p); expect(r.until(() => !!p.nous(), 6)).toBe(true); expect(p.sons.filter(s => s === 'crow')).toHaveLength(2); expect(w.player.frozen).toBe(true); expect(w.player.bag.every(b => !b)).toBe(true); expect(w.objects.find(o => o.model === 'manteau')!.pos.x).toBeCloseTo(PLACE.enfant.x, 1);
    // l'ombre qui respire recouvre celle du tas au pixel près, puis c'est elle qui tressaille, et enfin seulement qui marche
    const l = w.allLights().find(q => q.id === 'lanterne')!, tas = w.objects.find(o => o.model === 'tas_puits')!, mur = () => [...w.mask({ light: l, target: { kind: 'wall', y: 196, rect: COIN }, cell: 1 }).bits]; expect(p.nous().anim).toBe('tas_vit'); expect(tas.auSol).toBe(true); expect(tas.castsShadow).toBe(true); // au sol, son ombre reste
    const elle0 = peinte(p), petit = mur(); tas.auSol = false; r.step(1); const vraie = mur(); tas.auSol = true; const elle = elle0.map((v, i) => v || petit[i]); let ecart = 0; vraie.forEach((v, i) => { if (!!v !== !!elle[i]) ecart++; }); expect(ecart / vraie.filter(Boolean).length).toBeLessThan(.03);
    const hero = { ...w.player.pos }, sent = () => { r.wait(.3); expect(p.nous().anim).toBe('tas_frisson'); expect(p.sons).not.toContain('crumple'); expect(p.nous().x).toBe(PLACE.pere); }; r.wait(1); input.inject('use', true); r.wait(.05); input.inject('use', false); sent(); r.wait(2); expect(p.nous().anim).toBe('tas_vit'); input.injectMove({ x: 1, y: 0 }); sent(); expect(w.player.pos).toEqual(hero);
    expect(w.scene().objects.find(o => o.model === 'tas_puits')!.auSol).toBe(true); r.wait(4); expect(w.player.pos).toEqual(hero); expect(p.sons).toEqual(expect.arrayContaining(['crumple', 'bell'])); expect(p.nous().x).toBeGreaterThan(PLACE.pere + 14); expect(p.gone.at(-1)).toMatch(/^\((frise:start|fond:retour)\)$/);
  });
  it('la balle que le chien avait gardée : il l\'apporte, et elle se ramasse', () => { const p = start('start', { puits_chien: 1 }); composer(p); p.r.wait(2.4); expect(p.w.player.frozen).toBe(true); });
  /** le petit posé loin de sa place, la lampe à côté : reconnu, seul, et rien d'autre n'avance */
  const seul = (p: Partie, x = 268, y = 214) => {
    descendre(p); expect(p.r.putLantern(x + 8, y + 46)).toBeLessThan(8); expect(p.r.pick('manteau')).toBe(true); expect(p.r.pick('balle')).toBe(true); expect(p.r.place('manteau', x, y)).not.toBeNull(); expect(p.r.place('balle', x, y)).not.toBeNull(); p.r.wait(2.5);
  };
  it('le petit d\'abord, loin de sa place : il est là, il cherche ; la lampe ensuite, et il court à lui', () => {
    const p = start('start'), { w, r } = p; seul(p); expect(p.petit()?.kind).toBe('enfant'); r.wait(3); expect(p.petit().anim).toBe('cherche_main'); expect(p.petit().facing).toBe(1); expect(Math.hypot(w.crowAt!.x - 352, w.crowAt!.y - 224)).toBeLessThan(4); expect(w.crowAt!.facing).toBe(1); expect(p.gone).toEqual([]); expect(p.sons).not.toContain('crow');
    expect(r.takeLantern()).toBe(true); expect(r.putLantern(426, 262)).toBeLessThan(8); r.wait(1.4); expect(w.lantern.pos).toEqual({ ...PLACE.lampe, z: 0 }); r.wait(6); expect(p.gone).toContain('(frise:start)'); expect(p.petit()).toBeUndefined(); const m = w.objects.find(o => o.model === 'manteau')!; expect(m.pos.x).toBeCloseTo(PLACE.enfant.x, 1); expect(m.pos.y).toBeCloseTo(PLACE.enfant.y, 1); expect(m.castsShadow).toBe(true); expect(w.player.frozen).toBe(true);
  });
  it('la lampe d\'abord, le petit n\'importe où au mur ; et le cerf-volant contre lui ne gêne pas', () => {
    for (const [x, y, dx] of [[300, 212, 0], [470, 210, 0], [452, 214, 20], [383, 213, 0]] as const) {
      const p = start('start'), { w, r } = p; descendre(p); expect(r.putLantern(400, 236)).toBeLessThan(8); r.wait(2.2); expect(p.sons.filter(s => s === 'crow')).toHaveLength(1); if (dx) { expect(r.pick('cerfvolant')).toBe(true); expect(r.place('cerfvolant', x + dx, y)).not.toBeNull(); }
      expect(r.pick('manteau')).toBe(true); expect(r.pick('balle')).toBe(true); expect(r.place('manteau', x, y)).not.toBeNull(); expect(r.place('balle', x, y)).not.toBeNull(); r.wait(6.5); expect(p.gone, `${x},${y}`).toContain('(frise:start)'); const m = w.objects.find(o => o.model === 'manteau')!.pos; expect(m.x).toBeCloseTo(PLACE.enfant.x, 1); expect(m.z).toBeCloseTo(0, 1);
    }
  });
  it('on défait ce qu\'on a composé : les objets reprennent leur ombre, et l\'on peut recommencer', () => {
    const p = start('start'), { w, r } = p; seul(p); expect(p.petit()).toBeDefined(); expect(r.pick('balle')).toBe(true); r.wait(.3); expect(p.petit()).toBeUndefined(); expect(w.objects.find(o => o.model === 'manteau')!.castsShadow).toBe(true); expect(r.place('balle', 268, 214)).not.toBeNull(); r.wait(2.5); expect(p.petit()).toBeDefined(); expect(p.gone).toEqual([]);
  });
  it('sous l\'arche, on ne repart pas sans lui : il se retourne, et la main revient', () => {
    const p = start('start'), { w, r, input } = p; input.injectMove({ x: 0, y: -1 }); expect(r.until(() => w.player.frozen, 3)).toBe(true); input.injectMove({ x: 0, y: 0 }); r.wait(1.2); expect(w.player.facing).toBe('s'); expect(w.camera.focus!.x).toBeLessThan(330); r.wait(3); expect(w.player.frozen).toBe(false); expect(w.camera.focus).toBeNull(); expect(p.gone).toEqual([]); composer(p); r.wait(2.4); expect(w.player.frozen).toBe(true);
  });
  it('la vaisselle et la cuve répondent, et rendent la main', () => { for (const [id, son] of [['vaisselle', 'spoon'], ['cuve', 'drip']] as const) { const p = start('start'); p.w.level.onUse!(p.w, id); p.r.wait(3); expect(p.sons).toContain(son); expect(p.w.player.frozen).toBe(false); } });
  it('on se retourne, deux fois, on attend : c\'est lui qui vient. Avancer le fait reculer', () => {
    const p = start('retour', {}, -.6), { w, r } = p; r.wait(3); expect(p.sons).toContain('child_cough'); expect(p.petit().alpha).toBe(0); expect(p.nous().mue).toBeLessThan(-.5);
    p.va(-1, 1.4); r.wait(4); expect(p.nous().facing).toBe(-1); expect(p.petit().alpha).toBe(1); p.va(-1, 8); expect(p.nous().x - p.petit().x).toBeGreaterThan(44); expect(w.flags.fond_mains).toBeUndefined();
    p.bras(); r.wait(10.6); expect(p.nous().mue).toBe(0); expect(p.nous().anim).toBe('a_genoux'); p.repos(8); const x = p.petit().x; p.va(-1, 2.6); expect(p.petit().x).toBeLessThanOrEqual(x); expect(p.petit().anim).not.toBe('prend_main');
    p.repos(26, () => p.petit().anim === 'prend_main'); expect(p.petit().anim).toBe('prend_main'); p.repos(9.5); expect(p.sons).toContain('child_two'); expect(p.nous().anim).toMatch(/_main$/);
  });
  /** retourné vers lui, à `d` px au plus près de ce qu'on demande */
  function devant(d = 0) { const p = start('retour'), { r } = p; r.wait(3); p.va(-1, 1.4); r.wait(4); expect(p.petit().anim).toBe('visage_mur'); if (d) { p.input.injectMove({ x: Math.sign(d - (p.nous().x - p.petit().x)), y: 0 }); r.until(() => Math.abs(p.nous().x - p.petit().x - d) < 1.5, 40); p.input.injectMove({ x: 0, y: 0 }); r.wait(1); } return p; }
  const leve = (p: Partie, s: number) => { p.input.inject('raise', true); p.r.wait(s); p.input.inject('raise', false); };
  it('dès le premier bras levé, bref ou long, il répond ; puis il revient lentement à la pierre', () => {
    for (const s of [.1, 1, 12]) {
      const p = devant(), { r } = p; r.until(() => p.petit().anim === 'tousse_mur', 9); r.wait(.1); expect(p.petit().anim).toBe('tousse_mur'); const n = p.sons.length; leve(p, s); r.wait(.2); expect(p.petit().anim, `${s} s`).toBe('ecoute_mur'); expect(p.sons.slice(n)).not.toContain('child_cough');
      r.wait(5.5); expect(p.petit().anim).toBe('ecoute_mur'); r.wait(2); expect(p.petit().anim).toBe('visage_mur'); expect(p.w.flags.fond_mains).toBeUndefined(); leve(p, s); r.wait(.2); expect(p.petit().anim).toBe('ecoute_mur');
    }
  });
  it('deux levers suffisent, quelle que soit leur durée et le temps qu\'on met entre les deux', () => {
    for (const [a, b, entre] of [[.05, .05, .1], [1, 12, 3], [12, 1, 6.3], [8, 8, 5]] as const) {
      const p = devant(), { r, input } = p, vus = new Set<string>(); leve(p, a); r.wait(entre); input.inject('raise', true); for (let i = 0; i < Math.max(b, .9) * 60; i++) { if (i >= b * 60) input.inject('raise', false); r.step(1); if (i < 50) vus.add(p.petit().anim); } input.inject('raise', false);
      if (entre > 1) expect([...vus], 'il ne retourne pas à la pierre entre les deux').toEqual(['ecoute_mur']); input.injectMove({ x: 0, y: 0 }); r.until(() => !!p.w.flags.fond_mains, 12); expect(p.w.flags.fond_mains, `${a} ${b} ${entre}`).toBe(1);
    }
  });
  it('de n\'importe où sur ce mur : on les voit tous les deux, il répond, et il vient', () => {
    for (const d of [48, 150, 260, 440]) {
      const p = devant(d), { w } = p; const cam = () => w.scene().cam.x; for (const q of [p.nous().x, p.petit().x]) { expect(q - cam(), `${d}`).toBeGreaterThan(8); expect(q - cam(), `${d}`).toBeLessThan(472); }
      leve(p, 2); p.r.wait(.2); expect(p.petit().anim).toBe('ecoute_mur'); leve(p, .5); p.r.wait(12); expect(w.flags.fond_mains).toBe(1); p.repos(40, () => p.petit().anim === 'prend_main'); expect(p.petit().anim, `${d}`).toBe('prend_main');
    }
  });
  it('les autres gestes répondent aussi : la clochette, un pas vers lui, ne rien faire', () => {
    const p = devant(120), { r, input } = p; input.inject('bell', true); r.wait(.1); input.inject('bell', false); expect(p.petit().anim).toBe('rentre_tete'); expect(p.sons).toContain('bell'); expect(p.nous().anim).toBe('tressaille_debout'); r.wait(3); expect(p.petit().anim).not.toBe('rentre_tete');
    input.injectMove({ x: -1, y: 0 }); r.wait(.2); expect(p.petit().anim).toBe('serre_mur'); input.injectMove({ x: 1, y: 0 }); r.wait(1.4); expect(p.petit().anim).not.toBe('serre_mur'); input.injectMove({ x: 0, y: 0 });
    const toux = (s: number) => { const n = p.sons.length; p.repos(s); return p.sons.slice(n).filter(q => q === 'child_cough').length; }; expect(toux(20)).toBeGreaterThan(1); toux(12); expect(toux(20)).toBe(0); expect(p.petit().anim).toBe('visage_mur');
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
      const m = start('matin', { fond_cote: cote, puits_chien: 1, seuil: 1 }); expect(m.boucles.get('soleil')).toEqual({ gain: 0 }); m.repos(MATIN.plein); const haut = () => taille(m, 'nous'); const petit = haut(); m.repos(MATIN.arrive - MATIN.plein); expect(haut()).toBeGreaterThan(petit + 10);
      expect(m.fin()).toBe(0); m.repos(12); expect(m.fin()).toBe(1);
    }
  });
  it('la salle est la même que le puits', () => { expect(FOND.art.id).toBe('puits'); expect(FOND.reach).toBeGreaterThan(300); });
});
