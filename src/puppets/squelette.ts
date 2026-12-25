/**
 * OS ET RESSORTS. Repère local d'une marionnette : u vers l'avant (là où elle regarde), v vers le haut,
 * origine au point d'appui. Angles en degrés, 0 = vertical, positif = penché vers l'avant.
 */
import type { PuppetPose } from '../core/types';
import { mel } from './pose';

export interface P { u: number; v: number }
export const p = (u: number, v: number): P => ({ u, v });
export const RAD = Math.PI / 180;
export const dir = (deg: number): P => ({ u: Math.sin(deg * RAD), v: Math.cos(deg * RAD) });
export const va = (a: P, d: P, k = 1): P => ({ u: a.u + d.u * k, v: a.v + d.v * k });
export const entre = (a: P, b: P, k: number): P => ({ u: mel(a.u, b.u, k), v: mel(a.v, b.v, k) });
export const angle = (a: P, b: P) => Math.atan2(b.u - a.u, b.v - a.v) / RAD;
/** point (avant, haut) d'un repère posé en `o`, incliné de `deg`, éventuellement retourné */
export const dans = (o: P, deg: number, a: number, b: number, sens = 1): P => { const c = Math.cos(deg * RAD), s = Math.sin(deg * RAD); a *= sens; return { u: o.u + a * c + b * s, v: o.v - a * s + b * c }; };

/**
 * Deux os vers une cible. `pli` -1..1 choisit le côté du pli en continu : à mi-chemin le membre passe
 * par la ligne droite, comme un bras vu en raccourci. Hors de portée, la main s'arrête au bout du bras.
 */
export function deuxOs(a: P, cible: P, l1: number, l2: number, pli: number): { coude: P; bout: P } {
  const dx = cible.u - a.u, dy = cible.v - a.v, d0 = Math.hypot(dx, dy) || 1e-4, max = (l1 + l2) * 0.998;
  // approche douce de l'extension complète : pas de genou qui claque
  // (et, à l'inverse, un membre ne se replie pas plus court que l'écart de ses deux os)
  const s = max * 0.94, d = d0 < s ? Math.max(d0, Math.abs(l1 - l2) + 0.2) : s + (max - s) * (1 - Math.exp(-(d0 - s) / (max - s)));
  pli = Math.max(-1, Math.min(1, pli));
  const ux = dx / d0, uy = dy / d0, m = (l1 * l1 - l2 * l2 + d * d) / (2 * d), h = Math.sqrt(Math.max(0, l1 * l1 - m * m));
  return { coude: { u: a.u + ux * m + uy * h * pli, v: a.v + uy * m - ux * h * pli }, bout: { u: a.u + ux * d, v: a.v + uy * d } };
}

export interface Gabarit {
  cuisse: number; tibia: number; reins: number; buste: number; cou: number; crane: number; bras: number; avant: number;
  /** écart des deux épaules sur le profil : léger trois-quarts */
  carrure: number;
}
export interface Corps {
  bassin: P; taille: P; nuque: P; crane: P;
  /** angles absolus */
  aBassin: number; aBuste: number; aTete: number; tf: number; /** tête comme si elle regardait devant */ hoche: number;
  ep1: P; ep2: P; co1: P; co2: P; po1: P; po2: P; am1: number; am2: number; o1: number; o2: number;
  ge1: P; ge2: P; ch1: P; ch2: P; pi1: number; pi2: number;
  /** où pointent le buste et les souliers, -1..1 */
  tb: number; s1: number; s2: number;
  /** poumons 0..1 */
  air: number;
}

/** Pose de repos commune : debout, bras ballants. */
export const REPOS: PuppetPose = {
  bx: 0, by: 0, bust: 0, dos: 4, cou: 8, tete: 0, tf: 1, ep: 0,
  m1x: 1.5, m1y: 0, m2x: 0, m2y: 0, t1x: 0, t1y: 0, t2x: 0, t2y: 0, c1: 0, c2: 0, a1: 0, a2: 0, o1: 0.25, o2: 0.25, k1: 1, k2: 1,
  f1x: 1.5, f1y: 0, f1a: 0, f2x: -2, f2y: 0, f2a: 0, g1: 1, g2: 1,
  rf: 0.26, ra: 1, trem: 0, ech: 1, dx: 0, dz: 0, front: 0, frontx: 0,
  // demi-tour : le buste (tb) et chaque soulier (s1 s2), 1 devant, 0 vers nous, -1 de l'autre côté
  tb: 1, s1: 1, s2: 1,
};

export function corps(q: PuppetPose, g: Gabarit, air: number): Corps {
  const v = (k: string) => q[k] ?? 0, a = (air - 0.5) * v('ra'), cote = (k: string) => Math.max(-1, Math.min(1, q[k] ?? 1));
  const pose = (bx: number): Corps => {
    const bassin = p(bx, v('by')), aB = v('bust') - a * 0.8, aC = aB + v('dos') - a * 1.2;
    const taille = va(bassin, dir(aB), g.reins), nuque = va(taille, dir(aC), g.buste + a * 0.7);
    const aCou = aC + v('cou') + a * 0.8, tf = profil(v('tf')), aT = v('tete');
    const base = va(nuque, dir(aCou), g.cou), crane = dans(base, aT * tf, 0.7, g.crane, tf);
    const h = v('ep') + a * 0.9, ep = dans(nuque, aC, 0, -2.2 + h);
    const ec = g.carrure * cote('tb'), ep1 = dans(ep, aC, -ec, 0), ep2 = dans(ep, aC, ec, 0.4);
    const main = (s: P, i: 1 | 2) => {
      const c = v('c' + i), libre = p(s.u + v(`m${i}x`), s.v + v(`m${i}y`)), prise = p(v(`t${i}x`), v(`t${i}y`));
      const r = deuxOs(s, entre(libre, prise, c), g.bras, g.avant, v('k' + i));
      // libre : la main prolonge l'avant-bras ; en appui : elle garde l'angle de la surface
      const av = angle(r.coude, r.bout); return { ...r, am: av + mel(v('a' + i), courtChemin(v('a' + i) - av), c) };
    };
    const m1 = main(ep1, 1), m2 = main(ep2, 2);
    const pied = (i: 1 | 2) => {
      const f = v(`f${i}a`), ch = p(v(`f${i}x`), v(`f${i}y`) + 2 + Math.max(0, -Math.sin(f * RAD)) * 3.4);
      const r = deuxOs(bassin, ch, g.cuisse, g.tibia, -v('g' + i)); return { ge: p(r.coude.u, Math.max(3, r.coude.v)), ch: r.bout, f };
    };
    const j1 = pied(1), j2 = pied(2);
    return {
      bassin, taille, nuque, crane, aBassin: aB, aBuste: aC, aTete: aT * tf, tf, hoche: aT, ep1, ep2, co1: m1.coude, co2: m2.coude, po1: m1.bout, po2: m2.bout,
      am1: m1.am, am2: m2.am, o1: v('o1'), o2: v('o2'), ge1: j1.ge, ge2: j2.ge, ch1: j1.ch, ch2: j2.ch, pi1: j1.f, pi2: j2.f, tb: cote('tb'), s1: cote('s1'), s2: cote('s2'), air,
    };
  };
  const c = pose(v('bx')), f = v('front'); if (!f) return c;
  // front posé contre un plan vertical : tout le corps suit le contact, les pieds restent. La tête peut se retourner, le corps garde la place que ce front lui donnait
  const d = c.tf === 1 ? c : corps({ ...q, tf: 1, front: 0 }, g, air);
  return pose(v('bx') + (v('frontx') - dans(d.crane, d.aTete, g.crane * 0.92, g.crane * 0.35, d.tf).u) * f);
}
/** Une tête qui se retourne passe de face : elle s'amincit, elle ne disparaît pas sur la tranche. */
const profil = (t: number) => { const k = Math.min(1, Math.abs(t)); return (t < 0 ? -1 : 1) * (0.45 + 0.55 * k * k * (3 - 2 * k)); };
const courtChemin = (d: number) => { d = ((d + 180) % 360 + 360) % 360 - 180; return d; };

/** Ce qui pend de la tête est simulé comme si elle regardait devant, puis retourné avec elle : le chignon passe derrière le crâne au lieu de faire le tour. */
export function surTete(c: Corps, pts: P[]): P[] {
  const s = Math.sin(c.hoche * RAD), k = Math.cos(c.hoche * RAD);
  return pts.map(a => { const u = a.u - c.crane.u, v = a.v - c.crane.v; return dans(c.crane, c.aTete, u * k - v * s, u * s + v * k, c.tf); });
}

// ───────── ressorts : cheveux, ourlets, queue, franges ─────────
export interface Lien {
  /** nombre de maillons, longueur d'un maillon */
  n: number; l: number;
  /** direction de repos en degrés, et part de rotation héritée du parent (0 = pend toujours vers le bas) */
  a: number; suit: number;
  /** courbure ajoutée par maillon */
  courbe?: number;
  /** fréquence propre (Hz) et amortissement */
  hz: number; z: number;
  /** part du poids : tire les maillons vers le bas */
  poids?: number;
}
export class Chaine {
  readonly pts: P[] = []; private vit: P[] = []; private pret = false;
  constructor(readonly def: Lien) { for (let i = 0; i <= def.n; i++) { this.pts.push(p(0, 0)); this.vit.push(p(0, 0)); } }
  /** (du, dv) : déplacement de la marionnette entière pendant dt, ressenti à l'envers par ce qui pend */
  suivre(o: P, parent: number, dt: number, du: number, dv: number, repos?: { a?: number; courbe?: number; vent?: number }) {
    const d = this.def, pts = this.pts; let a = (repos?.a ?? d.a) + parent * d.suit; const cb = repos?.courbe ?? d.courbe ?? 0;
    pts[0] = o;
    const w = d.hz * Math.PI * 2, pas = dt > 0 ? Math.max(1, Math.ceil(dt * 120)) : 0, h = pas ? dt / pas : 0;
    for (let i = 1; i <= d.n; i++) {
      const q = pts[i]!, s = this.vit[i]!, av = pts[i - 1]!; a += cb;
      const e = dir(a), cu = av.u + e.u * d.l + (repos?.vent ?? 0) * i, cv = av.v + e.v * d.l - (d.poids ?? 0);
      if (!this.pret) { q.u = cu; q.v = cv; s.u = s.v = 0; } else {
        q.u -= du; q.v -= dv;
        for (let k = 0; k < pas; k++) { s.u += ((cu - q.u) * w * w - s.u * 2 * d.z * w) * h; s.v += ((cv - q.v) * w * w - s.v * 2 * d.z * w) * h; q.u += s.u * h; q.v += s.v * h; }
      }
      const x = q.u - av.u, y = q.v - av.v, m = Math.hypot(x, y) || 1; q.u = av.u + x / m * d.l; q.v = av.v + y / m * d.l;
    }
    this.pret = true;
  }
  lacher() { this.pret = false; }
  /** le même, vu de l'autre bord */
  miroir() { for (const a of [...this.pts, ...this.vit]) a.u = -a.u; }
  /** le même, porté ailleurs d'un coup */
  porter(du: number) { for (const a of this.pts) a.u += du; }
}
