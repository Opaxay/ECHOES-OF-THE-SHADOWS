/**
 * PARTI SANS SA LANTERNE. Il l'a toujours en main au lieu suivant : sans un geste, elle aurait l'air de l'avoir suivi toute seule.
 * Au moment de sortir il s'arrête, la cherche des yeux, et revient sur ses pas ; le noir couvre le chemin.
 */
import type { Vec2 } from '../core/types';
import type { Script, World } from './api';
import { pendant } from './seuil.echos';

/** Sort vers le nord, par `partir` (le `w.goto` du lieu). `cadre` : pour un lieu qui tient lui-même la caméra. */
export function* sortirAvecElle(w: World, partir: () => void, cadre: (f: Vec2 | null) => void = f => { w.camera.focus = f; }): Script {
  const p = w.player, l = w.lantern, oubli = !l.carried; p.frozen = true; p.facing = 'n'; p.vel.x = p.vel.y = 0;
  if (oubli) { p.anim = 'refuse'; yield .5; p.anim = null; p.facing = Math.abs(l.pos.x - p.pos.x) > 60 ? (l.pos.x < p.pos.x ? 'w' : 'e') : 's'; cadre({ x: l.pos.x, y: l.pos.y - 20 }); yield 1.3; cadre(null); p.facing = 's'; yield .5; }
  partir(); const y0 = p.pos.y; p.anim = 'walk'; yield* pendant(oubli ? .9 : .7, k => { p.pos.y = y0 + (oubli ? 28 : -10) * k; }); if (oubli) w.audio.sfx('lantern_take', { x: p.pos.x, y: p.pos.y, gain: .7 });
}
