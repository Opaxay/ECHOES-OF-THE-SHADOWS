/** Ce qui nous cache à l'image : un drap, un pilier, un arc, un meuble plus près de nous que le corps. */
import type { Occluder, RoomDef, Vec2 } from '../core/types';

/** Où l'on regarde : des bottes au capuchon, au milieu et sur les bords. */
const HAUTS = [6, 13, 20, 27, 34], BORDS = [-5, 0, 5];

/** Part du corps cachée, 0..1, pour qui se tiendrait là. */
export function couvert(w: { room: Pick<RoomDef, 'screens' | 'devant'>; occluders: readonly Occluder[] }, at: Vec2): number {
  const devant: { x0: number; x1: number; haut: number; bas: number }[] = [], pose = (x0: number, x1: number, fond: number, face: number, z0: number, z1: number) => { if (face > at.y + 3 && x1 > at.x - 6 && x0 < at.x + 6) devant.push({ x0, x1, haut: fond - z1, bas: face - z0 }); };
  for (const s of [...w.room.screens, ...(w.room.devant ?? [])]) pose(s.x0, s.x1, s.y, s.y, s.z0, s.z1);
  for (const o of w.occluders) if (o.kind === 'box') pose(o.x0, o.x1, o.y0, o.y1, o.z0, o.z1); else pose(o.x - o.r, o.x + o.r, o.y - o.r, o.y + o.r, o.z0, o.z1);
  let n = 0; for (const up of HAUTS) for (const dx of BORDS) { const x = at.x + dx, y = at.y - up; if (devant.some(d => x >= d.x0 && x <= d.x1 && y >= d.haut && y <= d.bas)) n++; } return n / (HAUTS.length * BORDS.length);
}
