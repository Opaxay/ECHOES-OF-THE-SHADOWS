/**
 * CE QUE CHAQUE BRUIT DESSINE sous la petite cloche. Deux entrées : un son placé quelque part (`audio.sfx`), ou un bruit qu'un veilleur peut entendre (`noise`).
 * Un même choc passe souvent par les deux : il ne fait qu'une onde (voir `World.ping`).
 */
import type { SfxId } from '../core/types';
import { clamp } from './geom';

/** Force 0..1 et hauteur d'où le son part. Absent : ne dessine rien (gestes contre soi, interface, souvenirs, croyances). La petite cloche part de la tête : voir `ring`. */
const SONS: Partial<Record<SfxId, readonly [power: number, z: number]>> = {
  step_stone: [.16, 2], step_water: [.2, 1], step_wood: [.18, 2], step_dirt: [.12, 2], step_cloth: [.1, 2],
  item_put: [.12, 3], item_drop: [.3, 3], item_rotate: [.1, 3], item_flip: [.1, 3], land: [.3, 2], kneel: [.1, 2], splash: [.5, 1], drip: [.2, 1],
  brazier_light: [.25, 20], brazier_out: [.2, 20], chain: [.35, 34], wheel: [.35, 24], gate: [.5, 20], door_open: [.4, 24], shutter: [.4, 40], shutter_open: [.4, 40], shutters: [.5, 40], beam: [.5, 20], vane: [.3, 60], rope: [.18, 50], sheet_on: [.14, 40], sheet_off: [.14, 40], pebbles: [.14, 1],
  knock: [.24, 20], knock_loud: [.5, 30], spoon: [.16, 16], bell_cracked: [.8, 30],
  watcher_step: [.38, 2], watcher_toll: [.5, 50], watcher_alert: [.5, 50], watcher_slam: [.8, 2],
  crow: [.35, 14], crow_wings: [.16, 14], dog_bark: [.4, 14], dog_growl: [.2, 14], dog_whine: [.2, 14], dog_happy: [.25, 14],
  child_laugh: [.25, 24], child_cough: [.25, 24], child_call: [.35, 24], mother_voice: [.25, 34], mother_sob: [.2, 34], mother_scream: [.6, 34], mother_breath: [.1, 34],
  dying_murmur: [.16, 14], dying_terror: [.35, 14], dying_relief: [.2, 14], old_voice: [.25, 34], old_joy: [.3, 34], man_call: [.45, 34], washer_scream: [.6, 34], gasp: [.3, 34],
};
/** Ce que dessine ce son ; null s'il ne dessine rien. */
export function dessin(id: SfxId, gain = 1): { power: number; z: number } | null { const s = SONS[id]; return s && gain > 0 ? { power: s[0] * Math.sqrt(Math.min(1.3, gain)), z: s[1] } : null; }
/** Portée de `World.noise` (100 = un pas sur la pierre, 520 = la cloche) en force d'onde. Même un pas voilé montre où l'on met les pieds. */
export const powerOf = (radius: number) => clamp(radius / 520, .1, 1);
