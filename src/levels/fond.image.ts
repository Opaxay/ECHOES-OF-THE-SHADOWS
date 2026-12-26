/**
 * CE QUE L'ON VOIT AU FOND, la dernière fois. Partagé avec la frise, dont le mur part d'ici et y revient :
 *   decor(w, { dx, dy })          le tas, ce qu'il y a contre lui, le cercle, l'échelle, le vêtement vide et la lampe posée, décalés d'autant
 *   `ombres`                      faux : au mur, le tas et le petit n'ont plus la leur, elles y marchent ; au sol elles restent
 * La salle qui l'appelle doit avoir la même ambiance, les mêmes lumières et la même portée (`reach`) que FOND.
 */
import type { DrawSprite, Frame, PlacedObject, RGB } from '../core/types';
import type { World } from './api';
import { FOND, PLACE } from './fond.room';
import { echelle, image } from './puits.dessins';
import { PUITS_GEO as G } from './puits.room';

const peint = (rows: string[], c: Record<string, RGB>): Frame => image(Math.max(...rows.map(r => r.length)), rows.length, (x, z) => { const q = c[rows[rows.length - 1 - z]![x] ?? '.']; return q ? { c: q } : null; });
/** ce que le corbeau a rapporté : un petit bonnet, un dessin */
const BONNET = peint(['..rR...', '.rRRr..', 'rRRrrq.', 'qrrrqql', '.lLlll.'], { r: [150, 62, 58], R: [190, 92, 74], q: [104, 40, 50], l: [150, 140, 150], L: [196, 184, 176] });
const DESSIN = peint(['..wwwwwww.', '.wWkWWWkw.', 'wWkkkWkkww', 'vWWkWWWkw.', '.vvvwwwv..'], { w: [186, 170, 150], W: [222, 206, 178], v: [128, 112, 112], k: [74, 56, 74] });
/** laine rouge, deux points à la fois */
export const LAINE = image(2, 2, (_, z) => ({ c: z ? [214, 60, 48] : [160, 34, 42] }));

export interface Decor { tas: PlacedObject; manteau: PlacedObject | null; tete: PlacedObject | null; vetement: DrawSprite | null }
/** tête du petit : la balle, ou le pot retourné si le chien a gardé la balle et qu'on a pris l'autre */
export const tetes = ['balle', 'pot'] as const;

export function cercle(w: World, dx = 0, dy = 0) {
  const S = FOND.spawn; for (const [id, yaw] of [['poupee', 5], ['bobine', 3]] as const) w.addObject(id, { x: S[id]!.x + dx, y: S[id]!.y + dy, z: 0 }, yaw, 0, { pickable: false }).castsShadow = false;
  w.extraSprites.push({ frame: BONNET, x: S.bonnet!.x + dx, y: S.bonnet!.y + dy }, { frame: DESSIN, x: S.dessin!.x + dx, y: S.dessin!.y + dy }, { frame: echelle(0), x: G.ladder.x + dx, y: G.wallY + 1 + dy, z: 0 });
}
export function decor(w: World, o: { dx?: number; dy?: number; ombres?: boolean } = {}): Decor {
  const { dx = 0, dy = 0, ombres = true } = o, f = w.flags, fixe = { pickable: false }, P = PLACE; cercle(w, dx, dy);
  const tas = w.addObject('tas_puits', { x: P.tas.x + dx, y: P.tas.y + dy, z: 0 }), la = { x: P.enfant.x + dx, y: P.enfant.y + dy }, tete = tetes[f.fond_tete ?? 0] ?? 'balle';
  const manteau = w.addObject('manteau', { ...la, z: 0 }, 0, 0, fixe), t = w.addObject(tete, { ...la, z: P.tete }, 0, tete === 'pot' ? 1 : 0, fixe); for (const q of [tas, manteau, t]) q.auSol = !ombres;
  if (f.fond_cerf) w.addObject('cerfvolant', { x: f.fond_kx! + dx, y: f.fond_ky! + dy, z: 0 }, 0, 2, fixe).castsShadow = false;
  Object.assign(w.player, { hasLantern: false }); Object.assign(w.lantern, { lit: true, carried: false, pos: { x: P.lampe.x + dx, y: P.lampe.y + dy, z: 0 } });
  const v = f.fond_hx ? w.heroFrame(`s_affaisse_${(['s', 'n', 'e', 'w'] as const)[f.fond_hf ?? 0]}`) : null, vetement = v && { frame: v, x: f.fond_hx! + dx, y: f.fond_hy! + dy }; if (vetement) w.extraSprites.push(vetement);
  return { tas, manteau, tete: t, vetement };
}
