/** Passer une scène : jamais par hasard, jamais la première fois. */
import { beforeEach, describe, expect, it } from 'vitest';
import type { Action } from '../src/core/types';
import { dejaVue, oublier, Passe, PASSE, retenir } from '../src/input/passe';

const DT = 1 / 60;
function scene(id = 'essai') {
  const bas = new Set<Action>(), p = new Passe({ held: a => bas.has(a) }, id); p.update(DT); let fois = 0;
  const joue = (s: number) => { for (let i = 0; i < Math.round(s * 60); i++) if (p.update(DT)) fois++; };
  /** Échap au clavier est aussi la touche de pause ; B ne l'est pas */
  const tenir = (s: number, ...l: Action[]) => { for (const a of l) bas.add(a); joue(s); for (const a of l) bas.delete(a); };
  return { p, joue, tenir, fois: () => fois };
}
beforeEach(() => { oublier(); });

describe('tenir Échap pour passer', () => {
  it('jamais vue : rien ne la passe, et rien ne se montre', () => { const s = scene(); s.tenir(4, 'cancel', 'pause'); s.tenir(4, 'use'); expect(s.fois()).toBe(0); expect(s.p.a).toBe(0); expect(s.p.offerte).toBe(false); });
  it('déjà vue : Échap ou B gardée une seconde, une seule fois', () => { for (const l of [['cancel', 'pause'], ['cancel']] as Action[][]) { retenir('essai'); const s = scene(); s.tenir(PASSE.tenir - .1, ...l); expect(s.fois()).toBe(0); s.joue(1); s.tenir(PASSE.tenir + .1, ...l); expect(s.fois()).toBe(1); s.tenir(3, ...l); expect(s.fois()).toBe(1); } });
  it('un clic, une autre touche, même gardés : la touche se montre, la scène continue', () => { retenir('essai'); for (const a of ['use', 'confirm', 'bell', 'lantern', 'veil'] as Action[]) { const s = scene(); s.tenir(.1, a); s.joue(.2); expect(s.p.a).toBeGreaterThan(.9); s.tenir(4, a); expect(s.fois()).toBe(0); expect(s.p.k).toBe(0); s.joue(PASSE.montre + .5); expect(s.p.a).toBe(0); } });
  it('marcher n\'est pas vouloir passer', () => { retenir('essai'); const s = scene(); s.tenir(1, 'up', 'left'); expect(s.p.a).toBe(0); });
  it('relâchée avant le bout : la jauge retombe, et repart de zéro', () => { retenir('essai'); const s = scene(); for (let i = 0; i < 6; i++) { s.tenir(.7, 'cancel'); s.joue(.4); } expect(s.fois()).toBe(0); expect(s.p.k).toBe(0); });
  it('Échap tapée est la touche de pause ; gardée, ou à la manette, non', () => {
    retenir('essai'); const tape = (s: number, ...l: Action[]) => { const q = scene(); q.tenir(s, ...l); q.p.update(DT); return q.p.tape; };
    expect(tape(.1, 'cancel', 'pause')).toBe(true); expect(tape(.6, 'cancel', 'pause')).toBe(false); expect(tape(.1, 'cancel')).toBe(false);
  });
  it('une touche déjà enfoncée quand la scène commence ne compte pas', () => { retenir('essai'); const p = new Passe({ held: () => true }, 'essai'); let n = 0; for (let i = 0; i < 300; i++) if (p.update(DT)) n++; expect(n).toBe(0); });
  it('passée ou finie, la touche s\'efface en douceur et ne répond plus', () => { retenir('essai'); const s = scene(); s.tenir(PASSE.tenir + .02, 'cancel'); expect(s.fois()).toBe(1); expect(s.p.offerte).toBe(false); expect(s.p.a).toBeGreaterThan(.8); let a = s.p.a; for (let i = 0; i < 30; i++) { s.p.update(DT); expect(a - s.p.a).toBeLessThan(.1); a = s.p.a; } expect(a).toBe(0); });
  it('chaque scène a sa mémoire', () => { scene('une').p.retenir(); expect(dejaVue('une')).toBe(true); expect(dejaVue('autre')).toBe(false); });
});
