/** L'instant où une ombre composée devient réelle : jamais un frisson avant que ce soit juste, puis l'encre entre, de la lampe vers le loin, et une seule luit. Joué par de vraies entrées. */
import { describe, expect, it } from 'vitest';
import type { ItemId } from '../src/core/types';
import { MODELS } from '../src/art/models/index';
import { createInput } from '../src/input/input';
import arche from '../src/levels/arche';
import coulisses from '../src/levels/coulisses';
import { COULISSES_GEO as CO } from '../src/levels/coulisses.room';
import dessous from '../src/levels/dessous';
import { DESSOUS } from '../src/levels/dessous.room';
import fonderie from '../src/levels/fonderie';
import lavoir from '../src/levels/lavoir';
import puits from '../src/levels/puits';
import salle from '../src/levels/salle';
import { HOMME, SALLE_GEO as SA } from '../src/levels/salle.room';
import seuil from '../src/levels/seuil';
import type { Level } from '../src/levels/api';
import { createWorld } from '../src/world/index';
import { quietAudio } from '../src/world/quiet';
import { Robot } from '../src/world/robot';
import { bodies } from './world.kit';

interface Vu { /** la plus prise des ombres avant que ce soit juste */ avant: number; /** pas où chacune commence, dans l'ordre */ debuts: number[]; /** la plus prise, et les reflets vus ensemble */ prise: number; reflets: number; /** le contour le plus pâle, de l'instant où c'est juste à celui où elle a pris, sur ce qu'il était */ creux: number }
function jouer(level: Level, point: string, bag: ItemId[], flags: Record<string, number>, juste: (w: ReturnType<typeof createWorld>, log: string[]) => boolean, faire: (r: Robot, w: ReturnType<typeof createWorld>) => void): Vu {
  const log: string[] = [], input = createInput(), w = createWorld({ audio: quietAudio(log), input, models: MODELS, chars: bodies(), onSave: () => {}, onGoto: () => {} }); w.enter(level, point, { bag, grace: 0, flags, journal: [], playSeconds: 0 });
  const v: Vu = { avant: 0, debuts: [], prise: 0, reflets: 0, creux: 1 }; let trait = 0; let ok = false, n = 0, k0 = 0; const parti = new Set<number>();
  const r = new Robot({ world: w, input, step: () => {
    input.update(); w.step(); const l = w.beliefs.scene(); if (!ok) ok = juste(w, log);
    const fort = Math.max(0, ...l.map(b => b.amount)); if (!ok) { for (const b of l) v.avant = Math.max(v.avant, b.prise ?? 0); trait = fort; return; } if (v.prise < 1 && trait > .3) v.creux = Math.min(v.creux, fort / trait); if (v.debuts.length && n - k0 > 90) return; n++;
    l.forEach(b => { const x = Math.round(b.rect.x + b.rect.w / 2); if ((b.prise ?? 0) > 0 && !parti.has(x)) { parti.add(x); if (!v.debuts.length) k0 = n; v.debuts.push(n - k0); } v.prise = Math.max(v.prise, b.prise ?? 0); }); v.reflets = Math.max(v.reflets, l.filter(b => (b.eclat ?? 0) > 0).length);
  } });
  r.until(() => !w.player.frozen, 30); r.wait(.3); faire(r, w); expect(r.until(() => ok, 16), 'l\'ombre est juste').toBe(true); r.wait(4); return v;
}
const dit = (son: string) => (_: unknown, log: string[]) => log.some(l => l.startsWith(son)), drapeau = (id: string) => (w: ReturnType<typeof createWorld>) => !!w.flags[id];
const bien = (v: Vu, nom: string, ombres = 1) => { expect(v.avant, `${nom} : rien avant`).toBe(0); expect(v.prise, `${nom} : elle prend`).toBe(1); expect(v.debuts.length, `${nom} : combien`).toBe(ombres); expect(v.reflets, `${nom} : un seul reflet`).toBe(1); expect(v.creux, `${nom} : son contour ne s'éteint pas`).toBeGreaterThan(.85); };

describe('une ombre devient réelle', { timeout: 120_000 }, () => {
  it('l\'échelle du puits', () => {
    bien(jouer(puits(), 'ami', [], {}, dit('shadow_solid'), r => { r.pick('balle'); r.stow(); r.pick('chaise'); r.stow(); r.putLantern(572, 298); r.place('chaise', 572, 262, 8); r.stow(); r.place('balle', 542, 224); r.stow(); r.walkTo(600, 300); }), 'puits');
  });
  it('au lavoir, celle qu\'on tend et celle qui fait peur', () => {
    for (const sens of [0, 1] as const) bien(jouer(lavoir(), 'passerelle', ['seau'], {}, drapeau('lavoir_herse'), (r, w) => { for (const q of w.watchers) { q.state = 'script'; q.pos.x = 60; } r.walkTo(800, 268); r.place('seau', 832, 231, 0, sens); r.kindle('B3'); }), `lavoir ${sens}`);
  });
  it('au seuil, seulement quand la porte va s\'ouvrir', () => {
    bien(jouer(seuil(), 'start', ['manteau', 'balle'], { seuil_volets: 1 }, drapeau('seuil'), r => { r.place('manteau', 716, 166); r.place('balle', 716, 166); r.putLantern(716, 252); r.wait(6); for (const p of ['porte', 'porte_e', 'porte']) { r.use(p); r.wait(.9); } }), 'seuil');
  });
  it('à l\'arche', () => {
    bien(jouer(arche(), 'placette', [], {}, drapeau('rue'), r => { r.walkTo(1060, 282); r.pick('manteau'); r.pick('pot'); r.place('manteau', 1128, 260); r.place('pot', 1128, 260, 4); r.putLantern(1128, 302); }), 'arche');
  });
  it('dans les coulisses, les deux ronds ont leur encre à eux (coulisses.test.ts) : jamais une seconde par-dessus, et une seule fois', () => {
    let sons: string[] = []; const v = jouer(coulisses(), 'start', [], { echo_coulisses_attente: 1 }, (_, log) => { sons = log; return dit('belief_lock')(_, log); }, r => { r.pick('cerceau'); r.stow(); r.place('cerceau', CO.crochets.x, CO.nord + 32); r.stow(); r.putLantern(CO.crochets.x - 44, CO.nord + 96); r.takeLamp('rampe'); r.putLamp(CO.crochets.x + 46, CO.nord + 96); r.notch('rampe', 0); });
    expect([v.avant, v.prise, v.reflets]).toEqual([0, 0, 0]); const n = (son: string) => sons.filter(l => l.startsWith(son)).length; expect([n('belief_lock'), n('shadow_solid')]).toEqual([1, 1]); expect(sons.findIndex(l => l.startsWith('shadow_solid'))).toBeGreaterThan(sons.findIndex(l => l.startsWith('belief_lock')));
  });
  it('dans la salle, un petit sur les épaules d\'un grand', () => { const N = SA.nord; bien(jouer(salle(), 'epaules', ['mannequin'], {}, dit('belief_lock'), r => { r.place('mannequin', HOMME.x, N + 46); r.stow(); r.putLantern(HOMME.x, N + 120); }), 'salle'); });
  it('à la fonderie, seulement quand l\'autre l\'a reconnue', () => {
    bien(jouer(fonderie(), 'start', ['habit'], {}, w => w.player.frozen, (r, w) => {
      r.pick('seau'); r.place('habit', 730, 170); r.place('seau', 730, 170, 0, 1); r.stow(); r.walkTo(730, 250);
      // le premier coup devant cette porte n'est qu'un souvenir, puis une main dans le vide ; c'est le suivant qui compte
      r.ring(); r.until(() => w.inEcho, 3); r.until(() => !w.inEcho, 40); r.until(() => w.watchers.some(v => v.anim.startsWith('main_')), 6); r.until(() => w.watchers.every(v => !v.anim.startsWith('main_')), 20); r.wait(1); r.ring();
    }), 'fonderie');
  });
  it('au dessous', () => {
    const S = DESSOUS.spawn; bien(jouer(dessous(), 'start', [], { salle: 1 }, dit('belief_lock'), r => { r.takeLantern(); r.putLantern(S.ailes!.x, S.ailes!.y); }), 'dessous');
  });
  it('trois ensemble : de la plus proche de la lampe à la plus loin ; et celle qui prend finit ce qu\'elle a commencé', () => {
    const input = createInput(), w = createWorld({ audio: quietAudio(), input, models: MODELS, onSave: () => {}, onGoto: () => {} }); w.enter(puits(), 'ami'); const pas = () => { input.update(); w.step(); }; for (let i = 0; i < 20; i++) pas();
    const L = w.allLights().filter(l => l.castsShadow && l.intensity > .15)[0]!, r = (d: number) => ({ x: Math.round(L.pos.x) + d - 5, y: Math.round(L.pos.y) - 5, w: 10, h: 10 }), l = [r(70), r(20), r(45)], debut = [-1, -1, -1], luit = [0, 0, 0];
    l.forEach((q, i) => w.setBelief('t' + i, 1, q, true, { reelle: 1 })); for (let i = 0; i < 80; i++) { if (i < 40) l.forEach((q, k) => w.setBelief('t' + k, 0, q, true)); pas(); for (const b of w.beliefs.scene()) { const k = l.indexOf(b.rect); if (k < 0) continue; if ((b.prise ?? 0) > 0 && debut[k]! < 0) debut[k] = i; luit[k] = Math.max(luit[k]!, b.eclat ?? 0); } }
    expect(debut.map(d => d - debut[1]!)).toEqual([12, 0, 6]); expect(luit[0]).toBeGreaterThan(.5); expect(luit.slice(1)).toEqual([0, 0]); for (let i = 0; i < 60; i++) pas(); expect(w.beliefs.scene().some(b => l.includes(b.rect))).toBe(false);
  });
});
