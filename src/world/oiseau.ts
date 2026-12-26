/**
 * CELUI À L'OISEAU. Un gardien comme les autres (`Watcher.oiseau`), un oiseau gravé au clou sur sa cloche ; et quand elle sonne, une seconde petite note, claire, juste après.
 * On doit pouvoir le reconnaître les yeux fermés : tout coup de sa cloche passe par `glas`.
 */
import type { CharSet } from '../art/chars';
import type { AudioEngine, Vec2 } from '../core/types';

/** La petite note : le retard sur le coup (s), sa hauteur, sa force. */
export const NOTE = { delay: .42, rate: 2.1, gain: .2 };
interface Voix { audio: AudioEngine }
export const note = (w: Voix, at: Vec2, k = 1) => { w.audio.sfx('bell', { x: at.x, y: at.y, ...NOTE, gain: NOTE.gain * k }); };
/** Un coup de sa cloche. `gain`, `rate` : ceux de `watcher_toll`. */
export const glas = (w: Voix, at: Vec2, gain = .8, rate = 1) => { w.audio.sfx('watcher_toll', { x: at.x, y: at.y, gain, rate }); note(w, at, gain / .8); };
/** Le nom du clip à peindre pour ce gardien ; sans sa planche, le clip de tout le monde. */
export const grave = (set: CharSet, clip: string, oiseau?: boolean) => (oiseau && set['oiseau_' + clip] ? 'oiseau_' + clip : clip);
