/** CE QUI VIT DANS LA LUMIÈRE DE SA FENÊTRE : la flamme respire, et la lanterne qui pend a du retard sur la main. */
import type { DrawSprite, PlacedObject, Puppet } from '../core/types';
import type { World } from './api';
import { portrait, vie } from '../art/models/lanterne.fenetre';

let corps: DrawSprite, prise: DrawSprite, avant = 0, penche = 0, elan = 0;
/** L'objet donne la place, deux dessins se voient. L'anse ou le pied est du plan de la fenêtre : l'ombre de sa main s'y pose, donc ses doigts passent devant. */
export function monter(w: World, o: PlacedObject) { o.visible = false; corps = { frame: portrait(true, 'corps'), ...o.pos }; prise = { frame: portrait(true, 'prise'), ...o.pos, mur: true }; w.extraSprites.push(corps, prise); }
/** `x` : où est la lampe ; `force` : ce qu'il reste de flamme quand elle souffle */
export function vivre(dt: number, qui: Puppet, o: PlacedObject, force: number, allumee: boolean, souvenir: boolean) {
  const x = o.pos.x, t = qui.animTime, tenue = (qui.anim === 'leve_lampe_deux' && t > 1.02) || (qui.anim === 'repose_lampe' && t < 1.16); vie.force = qui.anim === 'souffle' ? force : 1; vie.flamme += dt * 7; bouger(dt, x, tenue); Object.assign(corps, o.pos, { frame: portrait(allumee, 'corps') }); Object.assign(prise, o.pos, { frame: portrait(allumee, 'prise'), mur: !souvenir }); /* un souvenir ôte ses couleurs au décor, pas à elle */
}
function bouger(dt: number, x: number, tenue: boolean) {
  // ce que la main accélère, le poids au bout de l'anneau le contredit ; posée, plus rien ne bouge
  const v = dt > 0 ? (x - avant) / dt : 0; avant = x; if (!tenue) { vie.penche = penche = elan = 0; return; }
  elan += (-penche * 46 - elan * 3.2 - Math.max(-60, Math.min(60, v)) * 7) * Math.min(dt, .05); penche = Math.max(-3, Math.min(3, penche + elan * Math.min(dt, .05))); vie.penche = penche;
}
