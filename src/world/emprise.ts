/** Où tombe l'ombre d'un objet, au pixel et sans attendre : la boîte de l'objet projetée. Ce qu'on y RECONNAÎT vient des masques ; où elle EST, quand la lampe marche, vient d'ici. */
import type { Light, PlacedObject, Rect } from '../core/types';
import { posedBounds, YAW_STEP } from '../art/models/pose';
import type { Models } from './items';

/** Rectangle (x, z) sur le mur en `wallY`, ou (x, y) au sol si `wallY` est null. null : rien n'y tombe, ou hors de portée. */
export function emprise(models: Models, o: PlacedObject, l: Light, wallY: number | null): Rect | null {
  const m = models[o.model]; if (!m) return null; const B = posedBounds(m, o.flip), S = m.scale ?? 1, c = Math.cos(o.yaw * YAW_STEP), s = Math.sin(o.yaw * YAW_STEP), L = l.pos;
  let x0 = Infinity, x1 = -Infinity, v0 = Infinity, v1 = -Infinity;
  for (const a of [B.a0, B.a1]) for (const b of [B.b0, B.b1]) for (const h of [B.c0, B.c1]) {
    const x = o.pos.x + (a * c - b * s) * S, y = o.pos.y + (a * s + b * c) * S, z = o.pos.z + h * S; let k: number;
    if (wallY !== null) { if (y > L.y - 1 || y < wallY - 1) return null; k = (wallY - L.y) / (y - L.y); }
    else k = L.z / (L.z - Math.min(z, L.z * .92)); // plus haut que la flamme : l'ombre file jusqu'au bout de la lumière
    const X = L.x + (x - L.x) * k, V = wallY !== null ? L.z + (z - L.z) * k : L.y + (y - L.y) * k; x0 = Math.min(x0, X); x1 = Math.max(x1, X); v0 = Math.min(v0, V); v1 = Math.max(v1, V);
  }
  // au mur, ce qui passe sous le sol n'existe pas ; au sol, rien au-delà de la portée
  const R = l.radius; x0 = Math.max(x0, L.x - R); x1 = Math.min(x1, L.x + R); if (wallY !== null) v0 = Math.max(v0, 0); else { v0 = Math.max(v0, L.y - R); v1 = Math.min(v1, L.y + R); }
  return x1 > x0 && v1 > v0 ? { x: x0, y: v0, w: x1 - x0, h: v1 - v0 } : null;
}
