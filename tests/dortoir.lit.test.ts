/** La petite cloche sous sa main. Sortir sans elle : on est pris, on comprend, on recommence dans la chambre. La reprendre : la fenêtre, l'appui en avance, le raté qui ne coûte qu'une frayeur. */
import { describe, expect, it } from 'vitest';
import type { Vec2 } from '../src/core/types';
import { MAIN } from '../src/art/lit';
import { MODELS } from '../src/art/models/index';
import { createInput } from '../src/input/input';
import dortoir from '../src/levels/dortoir';
import { createWorld } from '../src/world/index';
import { quietAudio } from '../src/world/quiet';
import { Robot } from '../src/world/robot';
import { dormeur } from './dortoir.robot';

/** le seuil de la nef */ const SEUIL = 1082;
function partie(point = 'veille', flags: Record<string, number> = { dortoir_cloche: 1, vu_cape: 1, vu_vide: 1 }) {
  const log: string[] = [], input = createInput(), w = createWorld({ audio: quietAudio(log), input, models: MODELS, neuf: () => dortoir(), onSave: () => {}, onGoto: () => {} }); w.enter(dortoir(), point, { bag: [], grace: 0, flags, journal: [], playSeconds: 0 });
  /** pris : combien de fois ; touche : images où un doigt est sur notre tête ; dehors : s passées dans la nef avant qu'on nous tienne ; gestes : tout ce que le héros a fait de son corps */
  const o = { pris: 0, touche: 0, dehors: 0, gestes: new Set<string>() }; let avale = false;
  const r = new Robot({ world: w, input, step: () => { input.update(); w.step(); const p = w.player, a = w.watchers.some(v => v.anim === 'avale'); if (a && !avale) o.pris++; avale = a; if (w.watchers.some(v => v.anim === 'effleure_tete')) o.touche++; if (!p.frozen && p.pos.y < SEUIL) o.dehors += 1 / 60; if (p.anim) o.gestes.add(p.anim); } });
  r.wait(.3); return { w, r, o, log, d: dormeur(r, w, input), v: () => w.watchers.find(q => q.id === 'oiseau')!, cloches: () => w.objects.filter(q => q.model === 'cloche_petite') };
}
type P = ReturnType<typeof partie>;
const loin = (a: Vec2, b: Vec2) => Math.hypot(a.x - b.x, a.y - b.y);
/** Il sort sans elle, droit devant, jusqu'à `y`. */
const sortir = ({ w, r, o }: P, y: number) => { r.walkTo(300, 1112, { near: 4 }); const n = o.pris; for (let i = 0; i < 60 && !w.player.frozen && o.pris === n && w.player.pos.y > y + 3; i++) r.walkTo(300, y, { near: 2, seconds: .1 }); };
/** Dans la chambre, le lit fait, la petite cloche sur l'oreiller, lui endormi dessus. */
const dansLaChambre = ({ w, r, v, cloches }: P, ou: string) => {
  expect(r.until(() => w.revenu && !w.player.frozen && w.post.fade < .1, 14), ou).toBe(true); expect(w.checkpointId, ou).toBe('veille'); expect(w.flags.dortoir_lit, ou).toBe(1); expect(w.player.pos.y, ou).toBeGreaterThan(1100); expect(w.player.hasHelmet, ou).toBe(false);
  expect(cloches().length, ou).toBe(1); expect(loin(cloches()[0]!.pos, { x: 71, y: 1115 }), ou).toBeLessThan(6); expect(v().anim, ou).toMatch(/^chevet_/); expect(w.watchers.filter(q => q.state !== 'dort' && q.id !== 'sonneur' && q.id !== 'oiseau').length, ou).toBe(0);
};

describe('sortir sans la petite cloche', { timeout: 120_000 }, () => {
  it('rien ne nous arrête au seuil ; dans la nef un doigt cherche sur notre tête, et il nous prend ; on recommence dans la chambre, autant de fois qu\'il faut', () => {
    const p = partie(), { w, r, o, d } = p; for (let n = 1; n <= 3; n++) {
      o.dehors = o.touche = 0; sortir(p, 820); expect(r.until(() => o.pris === n, 14), `${n}`).toBe(true); expect(o.dehors, 'jamais à la seconde même du seuil').toBeGreaterThan(1.5); expect(o.dehors, 'assez vite').toBeLessThan(6); expect(o.touche, 'on voit le doigt').toBeGreaterThan(120); expect(w.player.pos.y).toBeLessThan(SEUIL); dansLaChambre(p, `${n}`);
    }
    expect([...o.gestes]).not.toContain('tete_nue'); expect(d.chambre()).toBe(true); expect(w.player.hasHelmet).toBe(true); d.aller(300, 1062); r.wait(.3); expect(w.checkpointId).toBe('nef'); expect(o.pris).toBe(3);
  });
  it('ni l\'immobilité, ni la cape, ni l\'heure n\'y changent rien', () => {
    for (const [quoi, y] of [['immobile au seuil', 1064], ['immobile dans la nef', 980], ['cape', 1040], ['heure', 1000]] as const) {
      const p = partie(), { w, r, o, d } = p; if (quoi === 'heure') d.coup(); sortir(p, y); if (quoi === 'cape') r.press('veil', true); expect(r.until(() => o.pris === 1, 20), quoi).toBe(true); r.press('veil', false); expect(o.touche, quoi).toBeGreaterThan(120); dansLaChambre(p, quoi); expect(w.flags.dortoir_cloche).toBe(1);
    }
  });
  it('tant qu\'il ne nous a pas touchés, on peut faire demi-tour : il se rendort', () => {
    const p = partie(), { w, r, o } = p; sortir(p, 1040); expect(r.until(() => w.watchers.some(q => q.id !== 'oiseau' && q.state === 'script'), 4)).toBe(true); r.wait(.5); expect(w.player.frozen).toBe(false); r.walkTo(300, 1130, { near: 4, seconds: 4 }); expect(w.player.pos.y).toBeGreaterThan(1100);
    expect(r.until(() => w.watchers.every(q => q.id === 'oiseau' || q.id === 'sonneur' || q.state === 'dort'), 20)).toBe(true); r.wait(3); expect(o.pris).toBe(0); expect(w.player.frozen).toBe(false);
  });
  it('prise avec elle dans la nef, elle est à nos pieds : on la ramasse, et sinon on recommence là, jamais bloqué', () => {
    const p = partie('nef', { dortoir_cloche: 1, vu_cape: 1 }), { w, r, o, cloches } = p; r.press('sprint', true); for (let k = 0; k < 40 && !o.pris; k++) r.walkTo(240, 330, { near: 5, seconds: 1 }); r.press('sprint', false); expect(o.pris).toBe(1); expect(r.until(() => w.revenu && !w.player.frozen && w.post.fade < .1, 12)).toBe(true); expect(w.checkpointId).toBe('nef'); expect(cloches().length).toBe(1);
    // il s'en va sans la ramasser
    for (let i = 0; i < 80 && !w.player.frozen; i++) r.walkTo(300, 820, { near: 3, seconds: .1 }); expect(r.until(() => o.pris === 2, 14)).toBe(true); expect(r.until(() => w.revenu && !w.player.frozen && w.post.fade < .1, 12)).toBe(true); expect(cloches().length).toBe(1); expect(r.use('casque')).toBe(true); expect(r.until(() => w.player.hasHelmet && !w.player.frozen, 5)).toBe(true); expect(o.pris).toBe(2);
  });
});

describe('sa main s\'en va, et on la reprend', { timeout: 120_000 }, () => {
  /** Il est devant l'oreiller, et appuie tant de secondes après le coup (avant : négatif). Rend : l'a-t-il, et en combien de temps on lui rend la main. */
  const appuyer = (p: P, quand: number) => {
    const { w, r, v } = p, clip = () => v().anim === 'chevet_salue'; p.d.aller(88, 1140); if (clip()) r.until(() => !clip(), 6); const heure = { t: 0 }; r.until(() => clip(), 8); if (quand < 0) { /* le coup d'après : ils sont réguliers */ r.until(() => !clip(), 6); let t = 0; r.until(() => (t += 1 / 60) > 5.4 - MAIN.fin + quand, 8); } else r.until(() => (heure.t += 1 / 60) >= quand, 8);
    const t = w.time; expect(r.use('oreiller')).toBe(true); r.wait(.2); expect(w.player.frozen, `${quand}`).toBe(true); expect(r.until(() => !w.player.frozen, 9), `${quand}`).toBe(true); return { eu: w.player.hasHelmet, s: w.time - t };
  };
  it(`plus de trois secondes pour appuyer, et une demi-seconde d'avance`, () => {
    for (const quand of [-.4, -.1, .1, .8, 1.6, 2.4, 3.1]) { const p = partie(), { eu, s } = appuyer(p, quand); expect(eu, `${quand}`).toBe(true); expect(s).toBeLessThan(4.5); expect(p.w.flags.dortoir_lit).toBe(2); expect(p.cloches().length).toBe(0); expect(p.o.gestes.has('main_prise')).toBe(false); p.r.until(() => p.v().anim === 'chevet_veille', 8); expect(p.v().anim).toBe('chevet_veille'); }
  });
  it(`la touche ne se montre que quand elle est à prendre, plus de trois secondes de suite`, () => {
    const { w, r, v, d } = partie(), h = () => w.hotspots.find(q => q.id === 'oreiller')!; d.aller(88, 1140); r.until(() => v().anim === 'chevet_veille', 8); let suite = 0, max = 0; for (let i = 0; i < 60 * 11; i++) { r.wait(1 / 60); suite = h().hint ? suite + 1 / 60 : 0; max = Math.max(max, suite); if (h().hint) expect(v().anim === 'chevet_veille' || v().animTime < MAIN.revient + .05).toBe(true); } expect(max).toBeGreaterThan(3.5); expect(max).toBeLessThan(4);
  });
  it(`trop tôt ou trop tard, sa main se referme sur la nôtre, et l'on recommence, sans mourir ni rester coincé`, () => {
    const p = partie(), { w, r, o, cloches } = p; for (const quand of [3.6, 4.6, 3.9]) { o.gestes.clear(); const { eu, s } = appuyer(p, quand); expect(eu, `${quand}`).toBe(false); expect(o.gestes.has('main_prise')).toBe(true); expect(s).toBeGreaterThan(2); expect(s).toBeLessThan(5.5); expect(o.pris).toBe(0); expect(cloches().length).toBe(1); expect(loin(cloches()[0]!.pos, { x: 71, y: 1115 })).toBeLessThan(1); expect(w.flags.dortoir_lit).toBe(1); }
    expect(appuyer(p, 1).eu).toBe(true); /* reprise, elle ne tinte plus sur l'oreiller */ r.wait(3); const n = p.log.filter(q => q === 'bell').length; r.wait(11); expect(p.log.filter(q => q === 'bell').length).toBe(n); p.d.aller(200, 1172); p.d.aller(300, 1062); r.wait(.5); expect(w.checkpointId).toBe('nef'); expect(o.pris).toBe(0);
  });
});
