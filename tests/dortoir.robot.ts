/** Un joueur qui a compris le dortoir : il attend que les têtes tombent, réagit avec un temps humain, avance tant que ça résonne, et se fige. Sert aux tests et au singe. */
import type { createInput } from '../src/input/input';
import type { GameWorld } from '../src/world/index';
import type { Robot } from '../src/world/robot';

/** De la chambre à la porte, en contournant le poêle, les chaînes et les gamelles. */
const CHEMIN: readonly (readonly [number, number])[] = [[222, 1520], [290, 1436], [240, 1290], [240, 1205], [236, 1020], [272, 940], [262, 880], [304, 800], [304, 760], [186, 740], [180, 660], [220, 640], [214, 570], [222, 470], [240, 330], [300, 240], [382, 196]];

export function dormeur(r: Robot, w: GameWorld, input: ReturnType<typeof createInput>, /** s : il réagit, il ose */ o: { reflexe?: number; audace?: number; court?: boolean } = {}) {
  const { reflexe = .3, audace = 1.4, court = false } = o, baissees = () => w.watchers.some(v => v.anim === 'salue'), pousse = (y: number, f: () => boolean, s: number) => { input.injectMove({ x: 0, y }); r.until(f, s); input.injectMove({ x: 0, y: 0 }); };
  /** attend le prochain coup, puis réagit */
  const coup = () => { r.until(() => !baissees(), 3); const ok = r.until(baissees, 12); r.wait(reflexe); return ok; };
  const aller = (x: number, y: number) => { for (let i = 0; i < 10; i++) { if (!coup()) return false; if (w.player.frozen) { r.until(() => !w.player.frozen, 12); continue; } if (court) r.press('sprint', true); const d = r.walkTo(x, y, { near: 3, seconds: audace }); if (court) r.press('sprint', false); if (d < 5) return true; } return false; };
  /** du lit au sol, la cloche en main */
  const lever = () => { input.injectMove({ x: 1, y: 0 }); r.until(() => w.player.anim !== 'lit_dort', 12); input.injectMove({ x: 0, y: 0 }); r.until(() => !w.player.frozen, 14); if (!w.player.hasHelmet) { r.use('casque'); r.wait(.2); r.until(() => !w.player.frozen, 8); } };
  const nef = () => { for (const [x, y] of CHEMIN) if (y < w.player.pos.y + 6 && !aller(x, y)) return false; return true; };
  const porte = () => { for (let i = 0; i < 8 && !w.flags.dortoir_porte; i++) { coup(); r.use('porte'); r.until(() => !w.player.frozen, 3); } return !!w.flags.dortoir_porte; };
  const passer = () => { r.walkTo(382, 176, { near: 3 }); pousse(-1, () => w.player.frozen, 3); return r.until(() => w.player.pos.x > 496 && !w.player.frozen, 4); };
  /** l'heure ne sonne plus : il la sonne lui-même, au même pas, à `ecart` près (.25 : un quart de trop ou de moins, au hasard). Au bout, celui de l'arche attend du bronze sous sa main */
  const vestiaire = (rythme = 5.4, ecart = 0, hasard: () => number = Math.random) => {
    let il = r.until(() => w.watchers.some(v => v.anim === 'salue' && v.id !== 'portier'), 4) ? w.time : w.time - 2; // le dernier coup, ou l'heure qui manque
    for (let i = 0; i < 40 && w.player.pos.y > 512; i++) { r.wait(Math.max(.05, il + rythme * (1 + ecart * (2 * hasard() - 1)) - w.time)); if (w.player.frozen) r.until(() => !w.player.frozen, 8); if (!w.player.hasHelmet) { r.use('casque'); r.until(() => w.player.hasHelmet, 3); } il = w.time; r.ring(); r.wait(.15); r.walkTo(736, 506, { near: 3, seconds: audace }); }
    if (!w.flags.dortoir_tete) { r.wait(2); r.helmet(true); r.until(() => !!w.flags.dortoir_tete, 16); } r.walkTo(736, 480, { near: 2, seconds: 4 }); pousse(-1, () => w.player.frozen, 2); r.wait(1.5);
  };
  return { coup, aller, lever, nef, porte, passer, vestiaire };
}
