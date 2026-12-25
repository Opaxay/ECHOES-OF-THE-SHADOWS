import type { DrawSprite } from '../core/types';
import type { Level, World } from './api';
import { laRoue, toile } from './coulisses.dessins';
import { CADRE, COULISSES, COULISSES_GEO as G, FERME, PLACES } from './coulisses.room';

export default function coulisses(): Level {
  const salle = { ...COULISSES, solids: [...COULISSES.solids, FERME] }; let nuit!: DrawSprite, w!: World;
  return { id: 'coulisses', room: salle, echoes: [], init(m) { w = m; w.camera.bounds = { ...CADRE }; nuit = toile(); w.extraSprites.push(nuit, laRoue()); for (const p of PLACES) w.addObject(p.id, { x: p.x, y: p.y, z: 0 }).castsShadow = false; w.lamps.push({ id: 'rampe', pos: { ...G.lampe, z: 0 }, carried: false, lit: true, notch: 1 }); }, update() { /* */ } };
}
