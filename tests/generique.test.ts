/** Le générique, avec n'importe quelle partie, et l'état d'accueil qui le suit. */
import { describe, expect, it } from 'vitest';
import { PARTIE_COURTE, PARTIE_ENTIERE } from '../labs/partie';
import { ETAPES, PETIT, TAS } from '../src/ui/cite';
import { COUPS, Coups } from '../src/ui/coups';
import { tisser, type Brin } from '../src/ui/generique';
import { quietAudio } from '../src/world/quiet';
import type { GameInput } from '../src/input/input';

const bout = (b: Brin) => ({ x: b.x.at(-1)!, y: b.y.at(-1)! }), ecart = (a: { x: number; y: number }, b: { x: number; y: number }) => Math.hypot(a.x - b.x, a.y - b.y);
/** point atteint à l'instant t */
const a = (b: Brin, t: number) => { let i = 0; while (i + 1 < b.t.length && b.t[i + 1]! <= t) i++; return { x: b.x[i]!, y: b.y[i]! }; };

describe('les fils', () => {
  const PARTIES: Record<string, Record<string, number[]>> = { 'sans trace': {}, 'début seul': PARTIE_COURTE, 'tout joué': PARTIE_ENTIERE, 'traces abîmées': { pas_puits: [1, 2, NaN], pas_lavoir: Array<number>(1500).fill(99999), pas_seuil: [-1, -1, -1, -1, -1, -1, -1], pas_cour: [0, 0, 900, 900, 0, 900], pas_fond: [] } };
  for (const [nom, traces] of Object.entries(PARTIES)) it(nom, () => {
    const { rouge: R, noir: N, haltes } = tisser(traces);
    for (const b of [R, N]) for (let i = 1; i < b.t.length; i++) { expect(Number.isFinite(b.x[i]! + b.y[i]! + b.t[i]!)).toBe(true); if (b.t[i]! < b.t[i - 1]!) throw new Error('le temps recule'); if (Math.hypot(b.x[i]! - b.x[i - 1]!, b.y[i]! - b.y[i - 1]!) > 4) throw new Error('le fil est coupé'); }
    expect(ecart({ x: R.x[0]!, y: R.y[0]! }, bout(R))).toBeLessThan(.01); expect(ecart(bout(N), PETIT)).toBeLessThan(.01); expect(ecart(bout(R), TAS)).toBeLessThan(.01);
    expect(haltes).toHaveLength(4); for (const h of haltes) { const t = R.t[h]!; expect(ecart(a(N, t + 2), { x: R.x[h]!, y: R.y[h]! })).toBeLessThan(12); }
    // ordre des deux
    for (let i = 0; i < N.t.length - 160; i += 25) { let m = 1e9; for (let k = 0; k < R.t.length && R.t[k]! <= N.t[i]!; k += 2) m = Math.min(m, Math.hypot(R.x[k]! - N.x[i]!, R.y[k]! - N.y[i]!)); expect(m).toBeLessThan(24); }
    // le morceau est écrit pour cet instant-là
    expect(N.t.at(-1)).toBeCloseTo(72.03, 1); expect(R.t.at(-1)).toBeGreaterThan(60); expect(R.t.at(-1)).toBeLessThan(72);
  });
  it('chaque lieu ne figure qu\'une fois', () => { const ids = ETAPES.map(e => e.id); expect(new Set(ids).size).toBe(ids.length); });
});

describe('coups', () => {
  const ouvrir = () => { const sons: { n: string; t: number; sec: boolean }[] = [], vibre: number[] = [], audio = quietAudio(); let t = 0, fait = 0; audio.sfx = (n, o) => { sons.push({ n, t, sec: !!o?.dry }); };
    const c = new Coups(audio, { rumble: () => { vibre.push(t); } } as unknown as GameInput, () => { fait++; }), pas = (s: number, f: (dt: number) => boolean) => { for (let e = 0; e < s; e += 1 / 60) { t += 1 / 60; if (f(1 / 60)) return true; } return false; }; return { c, sons, vibre, pas, fait: () => fait, t: () => t }; };
  it('déroulé, avec ou sans choix', () => {
    for (const choix of [true, false]) {
      const { c, sons, vibre, pas, fait, t } = ouvrir(); expect(pas(COUPS.attente - .5, dt => c.veille(dt, false, false))).toBe(false); expect(pas(1, dt => c.veille(dt, false, choix))).toBe(true); const t0 = t();
      expect(pas(COUPS.baisse + COUPS.noir - .1, dt => c.update(dt, true))).toBe(false); expect(sons.filter(s => s.n === 'knock')).toHaveLength(0); expect(fait()).toBe(0);
      expect(pas(2, dt => c.update(dt, false))).toBe(false); const coups = sons.filter(s => s.n === 'knock'); expect(coups).toHaveLength(3); expect(coups.every(s => s.sec)).toBe(true); expect(vibre).toHaveLength(3); expect(fait()).toBe(1); expect(coups[0]!.t - t0).toBeCloseTo(COUPS.baisse + COUPS.noir, 1);
      expect(pas(60, dt => c.update(dt, false))).toBe(false); expect(sons.filter(s => s.n === 'knock')).toHaveLength(3); expect(pas(.1, dt => c.update(dt, true))).toBe(true);
    }
  });
  it('bouger repousse l\'attente', () => { const { c, pas } = ouvrir(); for (let i = 0; i < 5; i++) { expect(pas(15, dt => c.veille(dt, false, false))).toBe(false); c.veille(1 / 60, true, false); } });
});
