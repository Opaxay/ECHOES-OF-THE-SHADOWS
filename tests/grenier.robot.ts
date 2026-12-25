/** Un joueur du grenier : il lit la lampe, marche avec elle, et sait où remettre ce qui traîne. Partagé par les essais et le joueur fou. */
import type { Input } from '../src/core/types';
import { PLAN as P, place } from '../src/levels/grenier.room';
import type { GameWorld } from '../src/world/index';
import type { Robot } from '../src/world/robot';

const BANDE = P.a + 14;
export function rang(r: Robot, w: GameWorld, input: Input) {
  const flamme = () => w.allLights().find(l => l.id === 'ronde:veille' && l.intensity > .3)?.pos ?? null, vers = (x: number, y = 0) => { input.injectMove({ x, y }); };
  /** 1 vers l'est, -1 quand elle rentre */
  const dir = () => Math.sign(w.rondes.find(q => q.id === 'veille')?.dir.x ?? 0);
  const lampe = (x: number, y: number) => w.objects.filter(o => o.model === 'veilleuse').sort((a, b) => Math.hypot(a.pos.x - x, a.pos.y - y) - Math.hypot(b.pos.x - x, b.pos.y - y))[0];
  const juste = (n: number) => { const q = place(n), o = lampe(q.x, q.y); return !!o && Math.max(Math.abs(o.pos.x - q.x), Math.abs(o.pos.y - q.y)) <= 9; };
  const estLa = () => w.player.pos.x > P.bande.x1 + 4, auBord = () => { if (w.player.pos.x > 122 || w.player.pos.y > P.a + 24) { r.walkTo(28, P.a + 60, { near: 5, seconds: 14 }); r.walkTo(28, BANDE, { near: 4 }); } r.walkTo(108, BANDE, { near: 3 }); };
  /** remet la lampe `o` à la place de la n-ième */
  const remettre = (n: number, de?: { x: number; y: number }) => {
    if (juste(n)) return true; const q = place(n), at = de ?? q, o = lampe(at.x, at.y); if (!w.player.bag.includes('veilleuse')) { if (!o) return false; r.pick(o.uid); } r.stow(); return !!r.place('veilleuse', q.x, q.y, 0, 0);
  };
  /** la lampe de quelqu'un : on y touche, il lève la tête ; on insiste, elle est à nous */
  const voler = (n: number) => { const q = place(n); r.stow(); r.walkTo(q.x, q.y + 24, { near: 3, seconds: 8 }); r.aim(q.x, q.y - 4, 4); r.step(2); r.tap('use'); r.wait(.45); return r.pick(lampe(q.x, q.y)!.uid); };
  /** marche avec la lampe jusqu'à l'autre bord ; `ramasse` ce qui est tombé en chemin. Faux s'il est tombé. */
  const traverser = (ramasse = true, ecart = -6): boolean => {
    auBord(); if (!r.until(() => { const f = flamme(); return !!f && f.x > 128 && f.x < 190 && dir() > 0; }, 70)) return false; let pris = !ramasse, x0 = w.player.pos.x;
    for (let i = 0; i < 60 * 30 && !estLa(); i++) {
      const f = flamme(), p = w.player.pos; if (w.hero.mode === 'plunge' || (x0 > 200 && p.x < 130)) { vers(0); r.wait(2); return false; } x0 = p.x; const but = f ? Math.max(114, f.x + ecart) : p.x;
      const o = pris ? undefined : lampe(606, P.a + 16); if (o && o.pos.y < P.a + 26 && Math.abs(o.pos.x - p.x) < 34 && w.hero.canAct) { vers(0); r.aim(o.pos.x, o.pos.y, 4); r.step(2); r.tap('use'); pris = w.player.bag.includes('veilleuse'); input.injectAim(null); continue; }
      vers(p.x < but - 2 ? 1 : p.x > but + 14 ? -1 : 0, p.y > BANDE + 3 ? -.5 : p.y < BANDE - 3 ? .5 : 0); r.step();
    }
    vers(0); return estLa();
  };
  /** l'autre chemin, avec la lampe qui rentre */
  const rentrer = (): boolean => {
    r.walkTo(708, P.a + 60, { near: 5 }); r.walkTo(708, BANDE, { near: 3 }); if (!r.until(() => { const f = flamme(); return !!f && dir() < 0 && f.x < 690 && f.x > 640; }, 90)) return false;
    for (let i = 0; i < 60 * 30 && w.player.pos.x > 112; i++) { const f = flamme(), p = w.player.pos; if (!f || w.hero.mode === 'plunge') break; vers(p.x > f.x + 6 ? -1 : 0, p.y > BANDE + 3 ? -.5 : p.y < BANDE - 3 ? .5 : 0); r.step(); }
    vers(0); r.wait(1.5); return w.player.pos.x < 130;
  };
  const mains = () => w.hotspots.find(h => h.id === 'mains')?.enabled ?? false;
  /** au pied de la mezzanine : il attend qu'on lui tende les mains, et y met le pied */
  const monter = (): boolean => { r.stow(); r.walkTo(742, P.a + 20, { near: 5 }); r.walkTo(772, P.a + 12, { near: 3, seconds: 4 }); if (!r.until(mains, 100)) return false; vers(0, -1); r.until(() => w.player.frozen, 2); vers(0); return r.until(() => w.player.z > 70 && !w.player.frozen, 8); };
/** il attend que l'image lui revienne, puis pousse vers la porte */
  const sortir = (): boolean => { const parti = () => w.player.frozen && !w.camera.focus; for (let k = 0; k < 8; k++) { r.until(() => !w.camera.focus && !w.player.frozen, 30); r.walkTo(P.mezza.porte.x, P.mezza.y0 + 12, { near: 4, seconds: 5 }); vers(0, -1); r.until(parti, 3); vers(0); r.wait(1.5); if (parti()) return true; } return false; };
  return { flamme, juste, lampe, remettre, voler, traverser, rentrer, monter, sortir, estLa, mains, auBord, dir };
}
