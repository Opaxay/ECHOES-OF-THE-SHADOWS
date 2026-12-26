/** Un joueur qui a compris le dortoir : il remplit le petit lit, puis attend que les têtes tombent, réagit avec un temps humain, avance tant que ça résonne, et se fige. Sert aux tests et au singe. */
import type { createInput } from '../src/input/input';
import type { GameWorld } from '../src/world/index';
import type { Robot } from '../src/world/robot';

/** De la chambre à la porte, en contournant le poêle, les chaînes et les gamelles. */
const CHEMIN: readonly (readonly [number, number])[] = [[300, 1062], [240, 920], [240, 837], [272, 700], [196, 640], [186, 572], [220, 500], [304, 440], [304, 392], [240, 330], [300, 240], [382, 196]];

export function dormeur(r: Robot, w: GameWorld, input: ReturnType<typeof createInput>, /** s : il réagit, il ose */ o: { reflexe?: number; audace?: number; court?: boolean } = {}) {
  const { reflexe = .3, audace = 1.4, court = false } = o, baissees = () => w.watchers.some(v => v.anim === 'salue');
  /** attend le prochain coup, puis réagit */
  const coup = () => { r.until(() => !baissees(), 3); const ok = r.until(baissees, 12); r.wait(reflexe); return ok; };
  const aller = (x: number, y: number) => { for (let i = 0; i < 10; i++) { if (!coup()) return false; if (w.player.frozen) { r.until(() => !w.player.frozen, 12); continue; } if (court) r.press('sprint', true); const d = r.walkTo(x, y, { near: 3, seconds: audace }); if (court) r.press('sprint', false); if (d < 5) return true; } return false; };
  /** du lit au sol, la cloche en main */
  const lever = () => { input.injectMove({ x: 1, y: 0 }); r.until(() => w.player.anim !== 'lit_dort', 12); input.injectMove({ x: 0, y: 0 }); r.until(() => !w.player.frozen, 14); if (!w.player.hasHelmet) { r.use('casque'); r.wait(.2); r.until(() => !w.player.frozen, 8); } };
  const libre = (s = 40) => r.until(() => !w.player.frozen && !w.inEcho, s), clochette = () => { if (!w.player.hasHelmet && w.hotspots.some(h => h.id === 'casque')) { r.use('casque'); r.wait(.2); libre(8); } };
  /** le lit est vide, il l'a vu : il y met quelqu'un, et repart. `vu` : il n'a pas besoin qu'on le lui montre */
  const chambre = (vu = false) => {
    const f = w.flags, seuil = () => { for (let i = 0; i < 6 && !w.player.frozen && !f.dortoir_lit; i++) if (!aller(300, 1070)) break; }; if (!f.dortoir_lit) {
      if (!vu && !f.vu_vide) { seuil(); libre(); clochette(); }
      for (let i = 0; i < 4 && !f.dortoir_lit; i++) { clochette(); aller(230, 1168); aller(306, 1176); aller(372, 1172); coup(); r.use('traversin'); libre(6); aller(300, 1178); aller(200, 1172); aller(110, 1138); r.use('petit_lit'); libre(6); r.use('petit_lit'); libre(6); aller(200, 1172); seuil(); libre(40); }
      if (!f.dortoir_lit) return false; aller(200, 1150);
    }
    for (let i = 0; i < 6 && f.dortoir_lit === 1; i++) { aller(88, 1140); if (!coup()) return false; r.use('oreiller'); libre(6); } if (f.dortoir_lit !== 2) return false; aller(200, 1172); aller(300, 1120); return true;
  };
  const nef = () => { for (const [x, y] of CHEMIN) if (y < w.player.pos.y + 6 && !aller(x, y)) return false; return true; };
  /** une poussée, et l'on est parti */
  const porte = () => { r.use('porte'); return r.until(() => !!w.flags.dortoir_porte, 6) && r.until(() => w.post.fade >= 1, 4); };
  return { coup, aller, lever, chambre, clochette, nef, porte };
}
