/**
 * LE SORT. Il sonne : on voit le son quitter le bronze. S'il dort ici un souvenir, un fil d'encre part de la cloche, file jusqu'à la marque du mur et y entre ; c'est de là que le passé gagne l'image.
 * Sans souvenir, rien que l'anneau pâle du coup, qui s'éteint : la cloche a répondu, le mur non.
 * Rien ici n'est tiré au sort : la même seconde donne la même image.
 */
import type { Light, Particle, RGB, Vec3 } from '../core/types';
import { clamp, lerp } from './geom';
import type { GameWorld } from './index';

const PALE: RGB = [1, .93, .7], EAU: RGB = [.4, .92, .9], ENCRE: RGB = [.025, .035, .085], T = Math.PI * 2;
/** px par seconde du fil, et bornes de son vol, s ; part du chemin que couvre sa traîne ; vie d'un anneau, s ; combien de temps la marque brille après le choc, s */
const V = 270, VOL = [.42, .85] as const, TRAINE = .5, ANNEAU = .6, CHOC = .7;

export class Sort {
  private de: Vec3 = { x: 0, y: 0, z: 0 }; private vers: Vec3 | null = null; private t = 99; private vol = 0; private semé = 0;
  constructor(private w: GameWorld) {}
  /** Le bronze vient de sonner en `de`. `vers` : la marque du souvenir qu'il réveille. */
  lancer(de: Vec3, vers: Vec3 | null) { this.de = { ...de }; this.vers = vers && { ...vers }; this.t = 0; this.semé = 0; this.vol = vers ? clamp(Math.hypot(vers.x - de.x, vers.y - vers.z - de.y + de.z) / V, ...VOL) : 0; }
  /** Plus rien en l'air : lieu quitté, souvenir coupé. */
  finir() { this.t = 99; this.vers = null; }
  /** le fil a touché la marque, ou rien ne vole */
  get arrive() { return !this.vers || this.t >= this.vol; }
  /** d'où le passé se répand : la marque touchée */
  get foyer(): Vec3 | null { return this.vers; }

  update(dt: number) {
    if (this.t > 9) return; const avant = this.t; this.t += dt; if (!this.vers) return;
    if (this.t < this.vol) { if ((this.semé -= dt) <= 0) { this.semé = .05; this.w.burst('spark', this.ou(this.tete(this.t)), 1); } } else if (avant < this.vol) this.w.burst('spark', this.vers, 12);
  }
  /** Il quitte la cloche d'un coup de poignet, et accélère vers le mur. */
  private tete(t: number) { const u = clamp(t / this.vol, 0, 1); return u * (.55 + .45 * u); }
  /** Un point du fil, 0 à la cloche, 1 au mur : il monte un peu, et ondule comme une fumée. */
  private ou(s: number, ecart = 0): Vec3 {
    const a = this.de, b = this.vers!, arc = Math.sin(Math.PI * s), dx = b.x - a.x, dz = (b.z - b.y) - (a.z - a.y), l = Math.hypot(dx, dz) || 1, onde = arc * 5.5 * Math.sin(s * 11 - this.t * 13) + ecart;
    return { x: lerp(a.x, b.x, s) - dz / l * onde, y: lerp(a.y, b.y, s), z: lerp(a.z, b.z, s) + dx / l * onde + arc * Math.min(16, l * .12) };
  }
  /** Ce que l'image en montre, à cet instant. */
  points(): Particle[] {
    const l: Particle[] = [], { t, de, vers } = this; if (t > 9) return l;
    const rond = (c: Vec3, r: number, a: number, color: RGB, glow: number) => { const n = Math.max(8, Math.ceil(T * r / 1.6)); for (let i = 0; i < n; i++) { if (a < .5 && (i & 1)) continue; const q = i / n * T; l.push({ x: c.x + r * Math.cos(q), y: c.y, z: c.z + r * Math.sin(q), size: 1, color, alpha: Math.min(1, a * 1.3), glow }); } };
    // l'anneau du coup ; trois s'il réveille quelque chose
    for (let i = 0; i < (vers ? 3 : 1); i++) { const u = (t - i * .11) / ANNEAU; if (u > 0 && u < 1) rond(de, 4 + (vers ? 40 : 20) * (1 - (1 - u) * (1 - u)), (1 - u) * (vers ? 1 : .55), i === 1 ? EAU : PALE, .9); }
    if (!vers) return l;
    const haut = this.tete(t), bas = clamp(haut - TRAINE * Math.min(1, t / .16), 0, 1), fin = t < this.vol ? 1 : 1 - clamp((t - this.vol) / .22, 0, 1), queue = lerp(haut, bas, fin);
    if (fin > 0) {
      const A = this.ou(queue), B = this.ou(haut), n = Math.max(2, Math.ceil(Math.hypot(B.x - A.x, B.z - B.y - A.z + A.y) * 1.15)), corps: Particle[] = [];
      for (let i = 0; i <= n; i++) {
        const k = i / n, s = lerp(queue, haut, k), g = .6 + 1.9 * k; if (k < .3 && (i & 1)) continue;
        for (const c of [-1, 1]) { const q = this.ou(s, c * (g * .5 + .9)); l.push({ ...q, size: 1, color: k > .8 ? PALE : EAU, alpha: .25 + .75 * k, glow: 1 }); }
        corps.push({ ...this.ou(s), size: k > .75 ? 3 : k > .35 ? 2 : 1, color: ENCRE, alpha: .95, glow: 0 });
      }
      l.push(...corps); if (t < this.vol) l.push({ ...B, size: 3, color: PALE, alpha: 1, glow: 1 });
    }
    // le mur l'a bu : la marque s'ouvre d'un dernier cerne
    const c = (t - this.vol) / CHOC; if (c > 0 && c < 1) { rond(vers, 5 + 26 * (1 - (1 - c) * (1 - c)), 1 - c, EAU, .9); }
    return l;
  }
  /** La lueur du coup, puis celle du fil, puis celle de la marque. */
  lumiere(): Light | null {
    const { t, vers, de, vol } = this; if (t > 9) return null; const lampe = (pos: Vec3, k: number, radius: number): Light | null => k > .02 ? { id: 'sort', pos: { ...pos, y: pos.y + 6 }, radius, color: [.55, .95, .9], intensity: k, flicker: 0, castsShadow: false } : null;
    if (!vers) return lampe(de, .35 * (1 - t / .35), 44); if (t < vol) return lampe(this.ou(this.tete(t)), .9, 78); return lampe(vers, 1.1 * (1 - (t - vol) / CHOC), 92);
  }
}
