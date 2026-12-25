/**
 * LA SALLE. Un théâtre d'ombres plein à craquer, où l'on attend depuis mille ans que quelqu'un commence.
 * Vérité et solutions du lieu : docs/SPOILERS_HISTOIRE.md, épisode 4 ; docs/SOLUTIONS.md. Cotes : salle.room.ts. Le public : salle.gens.ts.
 */
import type { Level, World } from './api';
import { Salle } from './salle.gens';
import { Loin } from './salle.loin';
import { BALCON, JEU, SALLE, SALLE_GEO as G, TOUT } from './salle.room';

const S = SALLE.spawn;
export default function salle(): Level {
  const room = { ...SALLE, solids: [...SALLE.solids], lights: SALLE.lights.map(l => ({ ...l, pos: { ...l.pos } })) };
  let w!: World, gens!: Salle, loin: Loin | null = null;
  return {
    id: 'salle', room, echoes: [],
    init(m, cp) { w = m; gens = new Salle(w); w.camera.bounds = cp === 'tout' ? TOUT : cp === 'loin' ? BALCON : JEU; if (cp === 'loin') { loin = new Loin(w, true); loin.heros.alpha = 1; loin.heros.x += 14; w.camera.focus = { x: BALCON.x + 240, y: 135 }; } w.player.bag = ['mannequin', 'cape_theatre', 'perche', null]; w.lamps.push({ id: 'rampe', pos: { ...S.rampe!, z: 0 }, carried: false, lit: true, notch: 0 }); },
    update(_, dt) { gens.update(dt); if (loin) { loin.clarte = Math.min(1, loin.clarte + dt * .4); loin.update(dt); } void G; },
  };
}
