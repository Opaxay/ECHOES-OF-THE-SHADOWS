/**
 * LE GRAND, SUR LE SEUIL. Quelqu'un attend dehors, et la porte est trop basse pour lui. La même figure partout où l'on ouvre cette porte : le géant à cloche du chapitre III, de profil, le dos cassé, les bras trop longs.
 * D'abord on ne voit pas toute sa cloche : le linteau la coupe. Elle le cogne et tinte (`TINTE`). Alors il se baisse, et elle tient tout entière dans l'ouverture.
 * C'est une découpe, pas une marionnette posée sur un mur : celui qui peint la porte y met le jour du dehors, et la lumière qui vient vers lui.
 */
import type { Puppet, Scene } from '../core/types';
import { peindre, PUPPET_ANIMS, updatePuppet } from './index';

/** Combien d'images pour tout le geste ; à quel moment, de 0 (debout) à 1 (courbé), sa cloche touche le linteau. */
export const CRANS = 16, TINTE = 0.28;
/** Sa taille contre une porte de 72 px, et où il pose les pieds, depuis la gauche de l'ouverture. */
const TAILLE = 1.06, PIEDS = 4;
const W = 480, H = 270, SOL = 200, OX = 200, vues = new Map<string, Uint8Array>(); let tampon: Uint8ClampedArray | null = null;

/**
 * `baisse` 0..1 : où il en est (1,6 s à son pas) ; `k` : sa grandeur, s'il se tient plus loin.
 * Rend ce qui le cache à la lumière en (x depuis la gauche, z depuis le sol) : 0 on voit le dehors, 1 c'est lui, entre les deux un filet sur sa cloche. Peut se lire hors de l'ouverture : il dépasse.
 */
export function grand_a_la_porte(baisse: number, k = 1): (x: number, z: number) => number {
  const n = Math.round(Math.max(0, Math.min(1, baisse)) * CRANS), id = `${n}|${k}`; let v = vues.get(id);
  if (!v) {
    const out = tampon ??= new Uint8ClampedArray(W * H * 4), a = 'a_la_porte';
    const p: Puppet = { kind: 'geant', x: OX, z: 0, screenId: 'seuil', scale: TAILLE * k, facing: 1, anim: a, animTime: n / CRANS * PUPPET_ANIMS.geant[a]!.duree, allure: 0, alpha: 1, eyes: 0, dread: 0, forme: 0 };
    updatePuppet(p, 0); peindre({ cam: { x: 0, y: 0 }, puppets: [p], screens: [{ id: 'seuil', y: SOL, x0: 0, x1: W, z0: 0, z1: SOL, cloth: false, sunny: false }], time: 0 } as unknown as Scene, out);
    v = new Uint8Array(W * SOL); for (let i = 0; i < v.length; i++) v[i] = out[i * 4]!; vues.set(id, v);
  }
  const vue = v; return (x, z) => { const X = x - PIEDS + OX, Y = SOL - 1 - z; return X < 0 || X >= W || Y < 0 || Y >= SOL ? 0 : vue[Y * W + X]! / 255; };
}
