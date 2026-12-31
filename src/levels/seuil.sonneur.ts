/**
 * L'HOMME À LA CLOCHE, dans le souvenir du lit : il tend sa cloche vers la chambre et sonne. On voit le son traverser le mur, passer sur eux, et ce qu'il touche y répondre à cet instant.
 */
import type { Light, Puppet, Vec3 } from '../core/types';
import { attache } from '../puppets/index';
import type { Script } from './api';
import { jusqua } from './puits.echos';
import { joue, pendant, type Outils } from './seuil.echos';
import { PLAN } from './seuil.room';

const MUR = PLAN.mur, HAUT = PLAN.murHaut - 2, /** la petite lampe, au bord du lit */ LAMPE = 39;
export interface SceneDuLit extends Outils { g: Puppet; m: Puppet; e: Puppet; /** la petite lampe */ l: Light; avance(x: number): Script }

/** La bouche de sa cloche, au mur. */
const bouche = (g: Puppet): Vec3 => { const b = attache(g, 'battant')!; return { x: b.x, y: MUR + 1, z: b.z }; };
/** Le front passe sur eux de droite à gauche : elle d'abord, dont le dos se raidit, puis la flamme, qui se couche et se redresse. `ou` : jusqu'où il est arrivé. */
function* passeSurEux({ w, m, l, son }: SceneDuLit, ou: () => number): Script {
  yield () => ou() < m.x + 8; const d = m.dread ?? 0; w.run(pendant(1.6, k => { m.dread = d + .5 * Math.sin(Math.min(1, k * 2.4) * Math.PI / 2) * (1 - .4 * k); })); son('step_cloth', m.x, .5, 1.3);
  yield () => ou() < LAMPE + 6; const a = l.intensity; w.run(pendant(1.3, k => { l.intensity = a * (1 - .72 * Math.exp(-k * 5) * (1 - .35 * Math.sin(k * 34) * (1 - k))); }));
}
/** Une lueur pâle avance avec le son. */
const lueur = ({ lumiere }: SceneDuLit, at: Vec3, force: number) => { const q = lumiere('onde', { x: at.x, y: MUR + 16, z: at.z }, 74); q.color = [.75, .95, .9]; q.intensity = force; q.flicker = 0; return q; };

/** La cloche au bout de la hampe tendue ; un grand rond part d'elle, prend toute la chambre ; sur l'enfant caché, un autre naît, tout petit, et revient jusqu'au bronze. */
export function* tendVersLeLit(o: SceneDuLit): Script {
  const { w, g, m, e, son } = o; yield* o.avance(198); joue(g, 'tend_cloche'); yield* jusqua(g, 'sonne');
  const de = bouche(g), onde = w.onde({ at: de, portee: 176, v: 88, cernes: 3, ecart: 11, haut: HAUT }), q = lueur(o, de, .55); son('bell_cracked', de.x, 1.1); w.camera.shake(1.2, .18); w.burst('spark', de, 6);
  w.run((function* (): Script { while (!onde.fini && q.intensity > .01) { q.pos.x = Math.max(30, de.x - onde.front); q.intensity = .55 * Math.max(0, 1 - onde.front / 150); yield 0; } q.intensity = 0; })());
  yield* passeSurEux(o, () => de.x - onde.front);
  // il attend ce qui revient. Le pire moment
  yield .6; joue(e, 'tousse_tapi'); yield .16; son('child_cough', e.x, .2, 1.1); const la = { x: e.x + 4, y: MUR + 1, z: 30 }, loin = Math.hypot(de.x - la.x, de.z - la.z), retour = w.onde({ at: la, portee: loin + 34, v: 90, force: .62, haut: HAUT }); m.lookAt = undefined; joue(m, 'couvre_bouche');
  // sa cloche l'a senti avant lui
  yield () => retour.front >= loin - 4; son('bell_cracked', de.x, .16, 1.5); w.burst('spark', bouche(g), 3); m.lookAt = { x: g.x, z: 66 };
  // il a entendu. Et il fait non.
  yield .75; joue(g, 'non_de_la_tete'); yield 3;
}
