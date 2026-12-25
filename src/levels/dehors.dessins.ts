/** Petits dessins de la terrasse. */
import type { Frame, Pixels, Puppet } from '../core/types';
import { peindre, updatePuppet } from '../puppets/index';

const VUE = { w: 480, h: 270 }, W = 40, H = 44, X = 240, Y = 200;
const toile = (): Pixels => ({ w: W, h: H, data: new Uint8ClampedArray(W * H * 4) });
/** Un enfant debout contre le ciel, tourné vers nous. Là il n'y a ni mur ni sol pour porter une ombre : on en fait une image. `cote` : de quel côté il regarde. */
export function guetteur(cote: 1 | -1): Frame {
  const p: Puppet = { kind: 'enfant', x: X, z: 0, screenId: 'ciel', scale: 1, facing: cote, anim: 'debout', animTime: 0, alpha: 1, eyes: .9, dread: 0, lookAt: { x: X + cote * 60, z: 4 } }, vu = new Uint8ClampedArray(VUE.w * VUE.h * 4);
  for (let i = 0; i < 50; i++) updatePuppet(p, 1 / 60); // le temps que la tête se tourne
  peindre({ cam: { x: 0, y: 0 }, puppets: [p], screens: [{ id: 'ciel', y: Y, x0: 0, x1: VUE.w, z0: 0, z1: Y }], time: 0 }, vu);
  const albedo = toile(), geo = toile(), mat = toile(), plein = (x: number, z: number) => vu[((Y - 1 - z) * VUE.w + x + X - W / 2) * 4]! > 90;
  for (let j = 0; j < H; j++) for (let x = 0; x < W; x++) {
    const z = H - 1 - j, oeil = vu[((Y - 1 - z) * VUE.w + x + X - W / 2) * 4 + 1]! > 90; if (!oeil && !plein(x, z)) continue; const i = (j * W + x) * 4, bord = !plein(x, z + 1);
    albedo.data.set(oeil ? [98, 200, 214, 255] : bord ? [120, 52, 58, 255] : [16, 10, 34, 255], i); geo.data.set([128, 128, z, 255], i); mat.data.set([oeil || bord ? 200 : 0, 0, 0, 255], i);
  }
  return { surface: { albedo, geo, mat }, ax: W / 2, ay: H - 1 };
}
