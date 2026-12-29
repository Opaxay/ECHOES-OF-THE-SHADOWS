/** Un trait creusé dans le mur et un objet posé partagent une case de l'image : leurs numéros ne doivent jamais se croiser, sinon un objet du lieu est peint comme un trou noir. */
import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import { SPRITE_FS } from '../src/render/shaders/gbuffer';

it('le numéro d\'un trait creusé est le même des deux côtés, et n\'est celui d\'aucun objet', () => {
  const js = readFileSync(new URL('../src/render/index.ts', import.meta.url), 'utf8'), lit = (nom: string) => Number(new RegExp(`\\b${nom} = (\\d+)`).exec(js)![1]), nuance = Number(/const int CREUX = (\d+);/.exec(SPRITE_FS)![1]);
  expect(nuance).toBe(lit('CREUX')); expect(nuance).toBeGreaterThan(lit('MAX_OBJ'));
});
