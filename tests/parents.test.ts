/** Le passage II : il va jusqu'au bout, l'image reste pleine et vivante, et chaque coup de marteau s'entend. */
import { describe, expect, it } from 'vitest';
import { ACTIONS, createInput } from '../src/input/input';
import { Buf } from '../src/ui/gfx';
import { loadOptions } from '../src/ui/options';
import { Entracte } from '../src/ui/passages';
import { quietAudio } from '../src/world/quiet';
import { bodies } from './world.kit';

/** les corps livrés, chacune de leurs images réduite à un point : de quoi peindre sans charger les planches */
const POINT = { w: 1, h: 1, data: new Uint8ClampedArray([0, 0, 0, 255]) }, chars = bodies(); for (const c of Object.values(chars)) for (const l of Object.values(c)) for (const f of l!.frames) Object.assign(f, { surface: { albedo: POINT, geo: POINT, mat: POINT }, ax: 0, ay: 0 });
const passage = () => {
  const input = createInput(), sons: string[] = []; let t = 0;
  const audio = { ...quietAudio(), sfx: (id: string, o?: { x?: number; y?: number; volume?: number }) => { sons.push(`${t.toFixed(2)} ${id} ${JSON.stringify(o ?? {})}`); }, music: (id: string) => { sons.push(`${t.toFixed(2)} musique ${id}`); } } as unknown as ConstructorParameters<typeof Entracte>[1]['audio'];
  const e = new Entracte(1, { chars, input, audio, options: { ...loadOptions(), lang: 'fr' }, couvert: true }); return { e, input, sons, pas: (s: number) => { for (let i = 0; i < Math.round(s * 60); i++) { input.update(); t += 1 / 60; if (e.update(1 / 60)) return true; } return false; } };
};

describe('le passage II', () => {
  it('ses quatre coups par planche s\'entendent, et aucune touche ne le coupe', () => {
    const p = passage(); p.pas(.1); expect(p.e.passage!.dur).toBe(16.2); for (let i = 0; i < 40; i++) { p.input.inject(ACTIONS[i % ACTIONS.length]!, true); expect(p.pas(.2)).toBe(false); p.input.inject(ACTIONS[i % ACTIONS.length]!, false); expect(p.pas(.1)).toBe(false); }
    const q = passage(); q.pas(20); expect(q.sons.filter(x => x.includes(' marteau ')).length).toBe(20); expect(q.e.attend).toBe(true); 
  });
  it('image après image, au rythme de l\'écran, tout est peint à neuf : rien ne traîne de la précédente', () => {
    const p = passage(), b = new Buf(); p.pas(5); for (let s = 0; s < 14; s++) { for (let i = 0; i < 6; i++) { p.pas(1 / 60); b.px.fill(0); p.e.draw(b); expect(b.px.reduce((a, c) => a + (c >>> 24 < 255 ? 1 : 0), 0), `${s}, image ${i}`).toBe(0); } p.pas(.75); }
  });
  it('aucun point percé, aucun calcul sans valeur, et l\'image vit encore à la fin', () => {
    const p = passage(), b = new Buf(); p.pas(1.2); for (let s = 0; s < 40; s++) { p.e.draw(b); expect(b.px.reduce((a, c) => a + (c >>> 24 < 255 ? 1 : 0), 0), `image ${s}`).toBe(0); p.pas(.45); }
    const nus = (o: object, loin = 0): string[] => Object.entries(o).flatMap(([k, x]) => typeof x === 'number' && x !== x || (x instanceof Float32Array || x instanceof Float64Array) && x.some(q => q !== q) ? [k] : x && typeof x === 'object' && !ArrayBuffer.isView(x) && loin < 2 ? nus(x as object, loin + 1).map(n => `${k}.${n}`) : []); expect(nus(p.e.passage!)).toEqual([]);
    const avant = b.px.slice(); p.pas(.8); p.e.draw(b); let n = 0; for (let i = 0; i < avant.length; i++) if (avant[i] !== b.px[i]) n++; expect(n).toBeGreaterThan(200);
  });
});
