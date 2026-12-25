import { describe, expect, it } from 'vitest';
import { MODELS } from '../src/art/models/index';
import { createInput } from '../src/input/input';
import type { Level } from '../src/levels/api';
import { BRAS, Mur, type MurOptions } from '../src/levels/mur';
import { rectPoly } from '../src/world/geom';
import { createWorld } from '../src/world/index';
import { quietAudio } from '../src/world/quiet';
import { room } from './world.kit';

function scene(o: Partial<MurOptions> = {}, scale = 1.5) {
  const input = createInput(); let mur!: Mur;
  const lieu: Level = {
    id: 'fond', echoes: [], room: room({ id: 'long', art: { id: 'long', w: 1600, h: 270, albedo: '', geo: '', mat: '' }, solids: [rectPoly(0, 0, 1600, 100)], voids: [], occluders: [], screens: [{ id: 'mur', y: 150, x0: 0, x1: 1600, z0: 0, z1: 140 }], spawn: { start: { x: 400, y: 190 } } }),
    init: w => { mur = new Mur(w, w.puppet('nous', { kind: 'passeur', x: 400, screenId: 'mur', scale, anim: 'debout' }), { x0: 100, x1: 900, ...o }); }, update: (_, dt) => { mur.update(dt); }, onPuppetEvent: (_, id, e) => { mur.entendre(id, e); },
  };
  const w = createWorld({ audio: quietAudio(), input, models: MODELS }); w.enter(lieu, 'start');
  const pas = (s: number, f?: () => void) => { for (let i = 0; i < Math.round(s * 60); i++) { input.update(); w.step(); f?.(); } }, va = (x: number) => { input.injectMove({ x, y: 0 }); };
  const bras = (s: number) => { input.inject('raise', true); pas(s); input.inject('raise', false); };
  pas(.5); return { w, mur, input, pas, va, bras };
}

describe('au mur', () => {
  it('il marche, s\'arrête, se retourne et reste dans ses bornes, sans que ses pieds patinent', () => {
    const { mur: m, pas, va } = scene(); va(1); pas(2); expect(m.v).toBeCloseTo(23, 0); expect(m.p.anim).toBe('marche'); expect(m.p.allure).toBeCloseTo(1, 1);
    const x = m.p.x; va(0); pas(.6); expect(m.v).toBe(0); expect(m.p.anim).toBe('debout'); expect(m.p.x - x).toBeLessThan(4);
    va(-1); pas(1); expect(m.p.facing).toBe(-1); m.vitesse = 90; pas(12); expect(m.p.x).toBe(100); expect(m.p.anim).toBe('debout');
  });
  it('la vue et lui avancent sur le même pixel : il ne tremble pas à l\'image', () => {
    const { w, pas, va } = scene(); va(1); pas(4); const at: number[] = [];
    pas(3, () => { const s = w.scene(.5), p = s.puppets[0]!; at.push(p.px! - s.cam.x); }); let retours = 0; for (let i = 1; i < at.length; i++) if (at[i] !== at[i - 1]) retours++; expect(retours).toBeLessThan(4);
  });
  it('il court quand on insiste, si le lieu le permet', () => { const { mur: m, pas, va } = scene({ course: 70 }); va(1); pas(.6); expect(m.p.anim).toBe('marche'); pas(1.2); expect(m.p.anim).toBe('court'); expect(m.v).toBeCloseTo(70, 0); });
  it('refuser : l\'épaule, rien d\'autre ; de l\'autre côté il obéit', () => {
    const { mur: m, pas, va } = scene(); m.refuse('droite'); const x = m.p.x; va(1); pas(.1); expect(m.p.anim).toBe('tressaille_debout'); expect(m.refus).toBe(1); pas(6); expect(m.p.x).toBe(x); expect(m.p.facing).toBe(1); expect(m.refus).toBe(3); expect(m.pousse).toBe(1);
    va(-1); pas(1); expect(m.p.x).toBeLessThan(x - 10); m.refuse(null); va(1); pas(2); expect(m.p.x).toBeGreaterThan(x);
  });
  it('faiblir : il répond de moins en moins, puis plus du tout', () => {
    const { mur: m, pas, va } = scene(); va(1); pas(1); m.faiblit(.4); pas(1); expect(m.v).toBeLessThan(11); expect(m.v).toBeGreaterThan(5); m.faiblit(0); pas(1.5); const x = m.p.x; pas(2); expect(m.p.x).toBe(x); expect(m.p.anim).toBe('debout');
  });
  it('deux fois : très vite, ou tenu longtemps, ou de loin en loin, un seul signal ; un seul lever, si long soit-il, n\'en vaut qu\'un', () => {
    const { mur: m, pas, bras } = scene(); let n = 0; m.surSignal = () => { n++; };
    bras(.05); pas(.05); bras(.05); pas(1.6); expect(n).toBe(1); expect(m.leve).toBe(false); expect(m.espere).toBe(false); expect(m.p.anim).toBe('debout');
    bras(12); expect(n).toBe(1); expect(m.espere).toBe(true); pas(6); expect(m.espere).toBe(true); bras(8); expect(n).toBe(2);
    pas(1); bras(.6); pas(BRAS.deux + .5); expect(m.espere).toBe(false); bras(.6); pas(1); expect(n).toBe(2); expect(m.espere).toBe(true); bras(.6); expect(n).toBe(3);
    pas(9); m.bras = false; bras(.4); pas(.4); bras(.4); pas(1); expect(n).toBe(3);
  });
  it('là où rien ne doit être muet : une touche sans geste, une borne, et l\'épaule frissonne', () => {
    const { mur: m, input, pas, va } = scene({ x1: 400 }); const touche = () => { input.inject('use', true); pas(.1); input.inject('use', false); }; touche(); expect(m.p.anim).toBe('debout'); va(1); pas(.3); expect(m.p.anim).toBe('debout'); va(0); pas(1);
    m.autres = true; touche(); expect(m.p.anim).toBe('tressaille_debout'); pas(2); expect(m.p.anim).toBe('debout'); va(1); pas(.3); expect(m.p.anim).toBe('tressaille_debout'); expect(m.refus).toBe(0); expect(m.p.x).toBe(400);
  });
  it('le script le prend et le rend', () => { const { mur: m, pas, va } = scene(); m.lache(); va(1); pas(1); expect(m.p.x).toBe(400); expect(m.pousse).toBe(1); m.reprend(); pas(1); expect(m.p.x).toBeGreaterThan(410); });
});
