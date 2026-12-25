/** LE GRAND ÉTEIGNOIR. Solution et vérité du lieu : docs/SPOILERS_HISTOIRE.md, épisode 6, lieu 2. Cotes : attelage.room.ts ; pays : plaine.ts. */
import type { DrawSprite } from '../core/types';
import type { Level, World } from './api';
import { corpsDe, File } from './attelage.file';
import { imageMasse } from './attelage.masse';
import { ATTELAGE, FOYER, grosseur, masse, ombreFile, TRANCHES } from './attelage.room';
import { air, equipage, soleil, versSoleil } from './plaine';

export default function attelage(): Level {
  let w!: World, file: File | null = null, m!: ReturnType<World['attelage']>, b!: DrawSprite;
  return {
    id: 'attelage', room: { ...ATTELAGE, solids: [...ATTELAGE.solids] }, echoes: [],
    init(world) {
      w = world; w.sunHurts = 2.3; w.ownShadow = 1; w.crew = equipage(w);
      b = { frame: imageMasse(), x: 0, y: 0 }; w.extraSprites.push(b);
      m = w.attelage({ id: 'masse', onStrain: () => file?.tous('tire'), stops: Array.from({ length: 10 }, (_, i) => masse(i)), blocks: TRANCHES, solid: false }); w.setBlock('file', ombreFile()); Object.assign(b, masse(0)); const c = corpsDe(w); if (c) file = new File(w, c);
      this.update!(w, 0);
    },
    update(_w, dt) { const x = w.player.pos.x, k = grosseur(x); Object.assign(w.ambience, air(k)); w.ambience.disc = soleil(k); w.ambience.sunDir = versSoleil(FOYER, w.player.pos); b.x = m.at.x; w.setBlock('file', ombreFile(m.at.x - masse(0).x)); file?.update(dt, m.effort, m.at.x - masse(0).x); },
  };
}
