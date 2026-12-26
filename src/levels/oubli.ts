/**
 * PARTI SANS SA LANTERNE. Il l'a toujours en main au lieu suivant : sans un geste, elle aurait l'air de l'avoir suivi toute seule.
 * Au moment de sortir il s'arrête, la cherche des yeux, et revient sur ses pas ; le noir couvre le chemin.
 */
import type { Vec2 } from '../core/types';
import type { Script, World } from './api';
import { pendant } from './seuil.echos';

/** Sort vers le nord, par `partir` (le `w.goto` du lieu). `cadre` : pour un lieu qui tient lui-même la caméra ; `porte` : le milieu du passage, qu'il gagne en marchant. */
export function* sortirAvecElle(w: World, partir: () => void, cadre: (f: Vec2 | null) => void = f => { w.camera.focus = f; }, porte?: number): Script {
  const p = w.player, l = w.lantern, oubli = !l.carried; p.frozen = true; p.facing = 'n'; p.vel.x = p.vel.y = 0;
  if (oubli) { p.anim = 'refuse'; yield .5; p.anim = null; p.facing = Math.abs(l.pos.x - p.pos.x) > 60 ? (l.pos.x < p.pos.x ? 'w' : 'e') : 's'; cadre({ x: l.pos.x, y: l.pos.y - 20 }); yield 1.3; cadre(null); p.facing = 's'; yield .5; }
  // il marche encore quand tout est noir : arrêté plus tôt, on le verrait ramener ses pieds sous lui
  partir(); const { x: x0, y: y0 } = p.pos, x1 = oubli ? x0 : porte ?? x0; let pris = !oubli; p.anim = 'walk';
  yield* pendant(1.2, k => { p.pos.x = x0 + (x1 - x0) * Math.min(1, k * 1.8); p.pos.y = y0 + (oubli ? 37 : -17) * k; if (!pris && k > .74) { pris = true; w.audio.sfx('lantern_take', { x: p.pos.x, y: p.pos.y, gain: .7 }); } });
}
