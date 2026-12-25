/** LA ROUTE. Solution et vérité du lieu : docs/SPOILERS_HISTOIRE.md, épisode 6, lieu 1. Cotes : route.room.ts ; pays : plaine.ts. */
import type { Level, World } from './api';
import { air, equipage, soleil, versSoleil } from './plaine';
import { foyer, type Pli, PLIS, pli, type PliId, ROUTE } from './route.room';

export default function route(): Level {
  const salle = { ...ROUTE, art: { ...ROUTE.art, layers: ROUTE.art.layers!.map(l => ({ ...l })) }, shades: [...ROUTE.shades!], solids: [...ROUTE.solids] }, fonds = salle.art.layers;
  let w!: World, ici: Pli = PLIS[0];
  function entrer(id: PliId) {
    ici = pli(id); const n = PLIS.findIndex(p => p.id === id); w.camera.bounds = { x: ici.x, y: ici.y, w: ici.w, h: ici.h }; Object.assign(w.ambience, air(ici.k)); w.ambience.disc = soleil(ici.k);
    const cx = ici.x + ici.axe - 240; fonds[0]!.x = -480 * n; fonds[1]!.x = -520 * n - 20 + cx * .08; fonds[2]!.x = -640 * n - 80 + cx * .3; w.camera.snap();
  }
  return {
    id: 'route', room: salle, echoes: [],
    init(world, point) { w = world; w.sunHurts = 3.5; w.ownShadow = 1; w.crew = equipage(w); entrer(point === 'portes' ? 'champ' : (PLIS.find(p => p.id === point)?.id ?? 'start')); w.ambience.sunDir = versSoleil(foyer(ici), w.player.pos); },
    update() { w.ambience.sunDir = versSoleil(foyer(ici), w.player.pos); },
  };
}
