/**
 * LES PASSAGES de ce qu'on manie : du sol à la main, de la main au sol, du sac à la main, d'un cran à l'autre.
 * Pour l'image seulement. Le jeu a déjà pris, posé ou tourné à l'instant de l'appui : rien ici ne retient une touche ni ne change une ombre à reconnaître.
 */
import type { Flip, ItemId, PlacedObject, Vec3 } from '../core/types';
import { clamp, lerp, smooth } from './geom';

/** s : de sa place à la main une fois saisi ; du sac à la main, ou l'inverse. */
const MONTE = .24, SAC = .13;
/** Crans par seconde au moins, et de plus par cran de retard : une molette qui file ne laisse rien traîner. */
const CRANS = { au: 11, plus: 11 };
/** s d'un petit saut quand il bascule, et sa hauteur en px. */
const SAUT = { s: .15, z: 6 };

export interface Vol {
  model: ItemId; yaw: number; flip: Flip; /** d'où il part */ de: Vec3; /** objet du monde où il descend ; null : il va à celui qui le porte */ uid: number | null;
  t: number; /** s avant que la main le touche : d'ici là il n'a pas bougé */ attend: number; dur: number; /** il sort de sous la cape */ cape: boolean;
}
interface Tour { cran: number; saut: number; /** posé sur un autre, il tourne autour de lui */ axe: Vec3 | null }

export class Passages {
  vols: Vol[] = [];
  private tours = new Map<number, Tour>();
  clear() { this.vols = []; this.tours.clear(); }

  update(dt: number) {
    for (const v of this.vols) v.t += dt; this.vols = this.vols.filter(v => v.t < v.attend + v.dur);
    for (const [k, q] of this.tours) {
      const r = Math.abs(q.cran) - (CRANS.au + CRANS.plus * Math.abs(q.cran)) * dt; q.cran = r > 0 ? Math.sign(q.cran) * r : 0; q.saut = Math.max(0, q.saut - dt / SAUT.s);
      if (!q.cran && !q.saut) this.tours.delete(k);
    }
  }

  /** Ramassé : il reste où il est jusqu'au contact, puis monte avec la main. */
  prend(o: PlacedObject, attend: number) { this.tours.delete(o.uid); this.vols.push({ model: o.model as ItemId, yaw: o.yaw, flip: o.flip, de: { ...o.pos }, uid: null, t: 0, attend, dur: MONTE, cape: false }); }
  /** Posé : il descend de la main, et touche au bout du geste. */
  pose(o: PlacedObject, de: Vec3, dur: number, cape: boolean) { this.oublie(o.model); this.vols.push({ model: o.model as ItemId, yaw: o.yaw, flip: o.flip, de, uid: o.uid, t: 0, attend: 0, dur, cape }); }
  /** Sorti du sac, ou rangé. */
  sac(model: ItemId, yaw: number, flip: Flip, de: Vec3, cape: boolean) { this.oublie(model); this.vols.push({ model, yaw, flip, de, uid: null, t: 0, attend: 0, dur: SAC, cape }); }
  private oublie(model: string) { this.vols = this.vols.filter(v => v.model !== model); }

  /** Celui qui va vers la main, s'il est en chemin. */
  versMain(model: string | null): Vol | null { return this.vols.find(v => v.uid === null && v.model === model) ?? null; }
  /** Encore à sa place : la main ne l'a pas touché. */
  attend(model: string | null): Vol | null { const v = this.versMain(model); return v && v.t < v.attend ? v : null; }
  descend(uid: number): boolean { return this.vols.some(v => v.uid === uid); }

  /** Où le montrer entre sa place et l'arrivée `a` ; `cache` : il finit sous la cape. */
  ou(v: Vol, a: Vec3, cache: boolean): Vec3 & { alpha: number } {
    const k = clamp((v.t - v.attend) / v.dur, 0, 1), e = smooth(k), descend = v.uid !== null;
    return { x: lerp(v.de.x, a.x, e), y: lerp(v.de.y, a.y, e), z: lerp(v.de.z, a.z, descend ? k * k : 1 - (1 - k) ** 2), alpha: Math.min(v.cape ? smooth(k / .45) : 1, cache ? 1 - smooth((k - .4) / .6) : 1) };
  }

  /** Tourné de `crans`, basculé ou non. Clé : l'identifiant de l'objet ; `MAIN` pour celui qu'il tient. */
  tourne(uid: number, crans: number, bascule: boolean, axe: Vec3 | null = null) { const q = this.tours.get(uid) ?? { cran: 0, saut: 0, axe }; q.cran = clamp(q.cran + crans, -8, 8); if (bascule) q.saut = 1; q.axe = axe; this.tours.set(uid, q); }
  /** L'objet tel qu'on le voit pendant qu'il tourne ou retombe. */
  vu<T extends Pick<PlacedObject, 'yaw' | 'pos'>>(o: T, uid: number): T {
    const q = this.tours.get(uid); if (!q) return o; const c = Math.round(q.cran * 4) / 4, a = -c * Math.PI / 8, z = o.pos.z + SAUT.z * q.saut * q.saut; if (!q.axe || !c) return { ...o, yaw: o.yaw - c, pos: { ...o.pos, z } };
    const dx = o.pos.x - q.axe.x, dy = o.pos.y - q.axe.y; return { ...o, yaw: o.yaw - c, pos: { x: q.axe.x + dx * Math.cos(a) - dy * Math.sin(a), y: q.axe.y + dx * Math.sin(a) + dy * Math.cos(a), z } };
  }
}
/** Clé de l'objet qu'il tient, dans `Passages.tourne`. */
export const MAIN = -1;
