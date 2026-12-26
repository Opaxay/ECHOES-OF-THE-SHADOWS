/** Peint la chambre des lampes : public/art/rooms/lampes.{albedo,geo,mat,sun}.png, et les pièces mobiles lampes.barreaux.*, lampes.latte.*, lampes.petite.*. `npx tsx tools/rooms/lampes.ts` */
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { LAMPES_GEO as G } from '../../src/levels/lampes.room';
import { savePng, saveSurface } from '../paint/kit';
import { Pinceau } from './lampes.pinceaux';
import { grandMur } from './lampes.mur';
import { loge } from './lampes.loge';
import { lune } from './lampes.lune';
import { latte, ruelle } from './lampes.ruelle';
import { baieBarreaux, barreauxTordus, grille } from './lampes.grille';
import { allee, baie, entree, petites, pilier, rateliers, seuil } from './lampes.nef';

const OUT = join(dirname(fileURLToPath(import.meta.url)), '../../public/art/rooms');
const d = new Pinceau(G.w, G.h);
allee(d);
const n = grandMur(d);
loge(d);
baie(d); seuil(d); entree(d);
pilier(d, G.pilierO.x0, G.pilierO.x1, G.nord + 6, 63); pilier(d, G.pilierE.x0, G.pilierE.x1, G.nord + 6, 64);
grille(d); baieBarreaux(d); const m = rateliers(d); ruelle(d);
saveSurface(d.s, join(OUT, 'lampes')); savePng(lune(d), join(OUT, 'lampes.sun.png')); saveSurface(barreauxTordus(), join(OUT, 'lampes.barreaux'));
saveSurface(latte(), join(OUT, 'lampes.latte')); saveSurface(petites(), join(OUT, 'lampes.petite'));
console.log(`${n + m} lampes`);
