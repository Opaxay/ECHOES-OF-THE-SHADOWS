import { beforeAll, describe, expect, it } from 'vitest';
import { quietAudio } from '../src/world/quiet';
import { Buf } from '../src/ui/gfx';
import { ENFANT, YEUX } from '../src/ui/page';
import { COUPES, dechirure, feuille, INKS } from '../src/ui/reliure';
import { registreMuet, RegistrePlein, type EtapeRegistre, type ScenarioRegistre } from '../src/ui/registre';
import type { GameInput } from '../src/input/input';

const TOUT: EtapeRegistre[] = ['ouvre', 'trace', 'quitte', 'yeux', 'dechire', 'livres', 'ferme'], DT = 1 / 60;
const nouveau = (s: ScenarioRegistre = {}) => new RegistrePlein(quietAudio(), { rumble() {}, pressed: () => false } as unknown as GameInput, s, () => feuille(0));
/** Joue des étapes comme un lieu le ferait ; rend le temps passé. */
function jouer(r: RegistrePlein, etapes: EtapeRegistre[], voir?: (t: number) => void) {
  const g = r.joue(...etapes), a = g.next(); let t = 0; expect(typeof a.value).toBe('function'); while (!(a.value as () => boolean)() && t < 200) { r.update(DT); t += DT; voir?.(t); } expect(g.next().done).toBe(true); return t;
}

describe('le registre', () => {
  beforeAll(() => { while (!nouveau().preparer(5000)); }, 60000);

  it('joue ses étapes dans l\'ordre, chacune une fois, et rend l\'écran', () => {
    const l: string[] = [], r = nouveau({ onEtape: (e, fini) => l.push((fini ? '-' : '+') + e) }); expect(r.visible).toBe(false); jouer(r, TOUT); expect(l).toEqual(TOUT.flatMap(e => ['+' + e, '-' + e])); expect(r.visible).toBe(false); expect(r.libre).toBe(true);
  });
  it('ne laisse jamais deux secondes sans rien qui bouge pendant que la main travaille', () => {
    const r = nouveau(), b = new Buf(), vue = new Buf(); let fige = 0, pire = 0, n = 0; jouer(r, ['ouvre', 'trace', 'quitte'], () => { if (n++ % 15) return; b.clear(); r.draw(b); let d = 0; for (let i = 0; i < b.px.length; i += 7) if (b.px[i] !== vue.px[i]) d++; vue.px.set(b.px); fige = d > 20 ? 0 : fige + .25; pire = Math.max(pire, fige); }); expect(pire).toBeLessThan(2);
  });
  it('va plus vite quand on le presse', () => { const a = nouveau(), b = nouveau({ peur: true }); expect(jouer(b, ['yeux'])).toBeLessThan(jouer(a, ['yeux']) * .7); });
  it('reprend au milieu : ce qui précède est déjà sur la page', () => {
    const r = nouveau(), encre = () => { const b = new Buf(); r.draw(b); let n = 0; for (const c of b.px) if ((c & 255) < 60 && ((c >>> 8) & 255) < 50) n++; return n; }; jouer(r, ['yeux']); expect(encre()).toBeGreaterThan(3000);
  });
  it('coupe les traits du dessin là où le carnet en garde les bouts', () => {
    for (const [y, pente] of COUPES) { const passe = ENFANT.trace.some(g => g.p.some(([x, v]) => x < 3 && Math.abs(v - y - pente * x) < .2)); expect(passe, `trait à ${y}`).toBe(true); expect(dechirure(y)).toBeGreaterThan(4); }
  });
  it('garde les yeux dans le visage, et de l\'encre de la même couleur que le carnet', () => { for (const [x, y] of YEUX) { expect(x).toBeGreaterThan(105); expect(x).toBeLessThan(140); expect(y).toBeGreaterThan(113); expect(y).toBeLessThan(143); } expect(INKS).toHaveLength(6); });
  it('sans interface, chaque étape finit aussitôt', () => { const l: string[] = [], r = registreMuet({ onEtape: (e, f) => { if (f) l.push(e); } }); let n = 0; for (const _ of r.joue(...TOUT)) n++; expect(n).toBe(TOUT.length); expect(l).toEqual(TOUT); });
  it('ferme() rend l\'image tout de suite', () => { const r = nouveau(); jouer(r, ['ouvre']); expect(r.plein).toBe(true); r.ferme(); expect(r.visible).toBe(false); expect(r.libre).toBe(true); });
});
