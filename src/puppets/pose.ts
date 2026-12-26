/**
 * LE JEU DANS LE TEMPS : pistes de clés par articulation, raccords sans cassure, bruit doux.
 * Une clé ne cite que les articulations qui bougent : chacune a donc son propre rythme,
 * et c'est ce décalage (la tête après le buste, la main après l'épaule) qui fait le vivant.
 */
import type { PuppetPose } from '../core/types';

/**
 * souple : passe par la clé sans s'arrêter, sauf aux extrêmes (défaut)
 * choc   : arrive en pleine vitesse et s'arrête net (coup, chute, poids)
 * lin    : vitesse constante
 * tiens  : toutes les articulations déjà citées gardent leur dernière valeur à cet instant
 */
export type Mode = 'souple' | 'choc' | 'lin' | 'tiens';
export type Cle = [t: number, pose: PuppetPose, mode?: Mode];
export type Jeu = (t: number, q: PuppetPose) => void;
export interface Evenement { t: number; nom: string }
export interface Anim {
  /** secondes ; une animation qui ne boucle pas tient sa dernière pose */
  duree: number; boucle: boolean;
  /** passé `duree`, reprend en boucle depuis cet instant : une entrée jouée une fois, puis un geste qui dure */
  reprise?: number;
  /** px par seconde (échelle 1) à donner à `x` pour que les pieds ne glissent pas */
  vitesse?: number;
  /** px par seconde (échelle 1) à donner à `z` : grimper */
  monte?: number;
  /** chemin que le geste fait lui-même, en px devant lui depuis son début : `x` suit tout seul (voir `enRoute`) */
  avance?: (t: number) => number;
  /** même chose en hauteur : tomber, sauter d'un barreau */
  hausse?: (t: number) => number;
  /** raccord par défaut en secondes : court pour un sursaut, long pour un abandon */
  fondu?: number;
  evts?: Evenement[];
  /** demi-tour de tout le corps, à lancer en retournant `facing` : la première clé est l'ancien profil vu du nouveau côté (`Personnage.volte`) */
  volte?: boolean;
  /** secondes que prend le demi-tour ordinaire pendant ce geste-ci ; défaut : `Volte.duree` */
  tour?: number;
  jeu: Jeu;
}

interface Piste { nom: string; t: number[]; v: number[]; e: number[]; s: number[] }

export function pistes(base: PuppetPose, cles: Cle[], duree: number, boucle: boolean): Jeu {
  const m = new Map<string, { t: number; v: number; mode: Mode }[]>();
  // écrites geste par geste, donc pas forcément dans l'ordre
  for (const [t, pose, mode = 'souple'] of [...cles].sort((a, b) => a[0] - b[0])) {
    if (mode === 'tiens') { for (const l of m.values()) { const d = l[l.length - 1]!; if (d.t < t) l.push({ t, v: d.v, mode: 'souple' }); } }
    for (const nom in pose) {
      let l = m.get(nom); if (!l) m.set(nom, l = []);
      if (!l.length && t > 0) l.push({ t: 0, v: base[nom] ?? 0, mode: 'souple' });
      const d = l[l.length - 1]; if (d && d.t === t) { d.v = pose[nom]!; d.mode = mode; } else l.push({ t, v: pose[nom]!, mode });
    }
  }
  const out: Piste[] = [];
  for (const [nom, l] of m) {
    if (boucle) {
      const p = l[0]!; if (l[l.length - 1]!.t < duree) l.push({ t: duree, v: p.v, mode: 'souple' });
      const n = l.length, av = l[n - 2] ?? p, ap = l[1] ?? p;
      l.unshift({ ...av, t: av.t - duree }); l.push({ ...ap, t: ap.t + duree });
    }
    const n = l.length, e = new Array<number>(n).fill(0), s = new Array<number>(n).fill(0);
    for (let i = 0; i < n; i++) {
      const a = l[i - 1], b = l[i]!, c = l[i + 1];
      const p = a ? (b.v - a.v) / Math.max(1e-6, b.t - a.t) : 0, q = c ? (c.v - b.v) / Math.max(1e-6, c.t - b.t) : 0;
      // tangente nulle aux extrêmes : ni dépassement parasite, ni arrêt aux clés de passage
      const g = a && c && p * q > 0 ? 2 * p * q / (p + q) : 0;
      e[i] = s[i] = g;
      if (b.mode === 'choc') { e[i] = p * 2.6; s[i] = 0; }
      if (b.mode === 'lin') { e[i] = p; s[i] = q; if (a) s[i - 1] = p; }
    }
    out.push({ nom, t: l.map(k => k.t), v: l.map(k => k.v), e, s });
  }
  return (t, q) => {
    for (const p of out) {
      const n = p.t.length; let i = 0; while (i < n - 1 && p.t[i + 1]! <= t) i++;
      if (i >= n - 1 || t <= p.t[0]!) { q[p.nom] = p.v[t <= p.t[0]! ? 0 : n - 1]!; continue; }
      const h = p.t[i + 1]! - p.t[i]!, u = (t - p.t[i]!) / h, u2 = u * u, u3 = u2 * u;
      q[p.nom] = (2 * u3 - 3 * u2 + 1) * p.v[i]! + (u3 - 2 * u2 + u) * h * p.s[i]! + (3 * u2 - 2 * u3) * p.v[i + 1]! + (u3 - u2) * h * p.e[i + 1]!;
    }
  };
}

/** temps de lecture dans l'animation */
export const temps = (a: Anim, t: number) => a.boucle ? t % a.duree : t <= a.duree ? t : a.reprise === undefined ? a.duree : a.reprise + (t - a.reprise) % (a.duree - a.reprise);

/** Fabrique d'animations d'un personnage : ses clés partent toutes de sa pose de repos. */
export function atelier(base: PuppetPose) {
  return {
    cles(duree: number, boucle: boolean, cles: Cle[], o: Partial<Anim> & { plus?: Jeu } = {}): Anim {
      const f = pistes(base, cles, duree, boucle), { plus, ...reste } = o;
      return { duree, boucle, jeu: plus ? (t, q) => { f(t, q); plus(t, q); } : f, ...reste };
    },
  };
}

/** Un pas : quand le pied quitte le sol, quand il s'y repose, où (px devant le départ du geste), et de combien il se lève. */
export type Pas = readonly [part: number, pose: number, x: number, leve?: number];
/** Une valeur qui file d'une clé à l'autre, comme une articulation. */
export function courbe(cles: readonly (readonly [t: number, v: number, mode?: Mode])[], duree: number): (t: number) => number {
  const f = pistes({ v: 0 }, cles.map(([t, v, m]) => [t, { v }, m] as Cle), duree, false), o: PuppetPose = {}; return t => { f(t, o); return o.v!; };
}
/**
 * Un geste qui se déplace : le corps suit `route`, et chaque pied ne connaît que ses appuis. Entre deux pas il ne bouge plus, quoi que fasse le corps au-dessus.
 * `pieds` : pour chacun, où il est au départ, puis ses pas. Écrit `<pied>x`, `<pied>y`, et ajoute le déroulé du talon (`f1a`) ou du jarret (`j1`).
 */
export function enRoute(a: Anim, route: readonly (readonly [t: number, x: number, mode?: Mode])[], pieds: Record<string, readonly [number, ...Pas[]]>): Anim {
  const avance = courbe(route, a.duree);
  return { ...a, avance, jeu: (t, q) => {
    a.jeu(t, q); const r = avance(t);
    for (const k in pieds) {
      const [depart, ...pas] = pieds[k]!; let x = depart, y = 0, plie = 0, talon = 0;
      for (const [part, pose, ou, leve = 2] of pas) {
        talon += -26 * lisse(part - 0.14, part, t) * (1 - lisse(part, mel(part, pose, 0.6), t)) + 10 * lisse(mel(part, pose, 0.6), pose, t) * (1 - lisse(pose, pose + 0.08, t));
        if (t < part) break; if (t >= pose) { x = ou; continue; }
        const u = (t - part) / (pose - part); x = mel(x, ou, lisse(0, 1, u)); plie = Math.sin(u * Math.PI); y = plie * leve * (1.15 - 0.3 * u); break;
      }
      q[k + 'x'] = x - r; q[k + 'y'] = y;
      if (k[0] === 'f') plus(q, k + 'a', talon); else if (k[0] === 'p') plus(q, 'j' + k[1], 26 * plie);
    }
  } };
}

/**
 * Raccord par inertie : à la bascule, l'écart (position et vitesse) entre l'ancienne pose et la nouvelle
 * s'éteint sur un polynôme. Le geste interrompu se termine au lieu d'être coupé.
 */
export class Inertie {
  private a: Record<string, [number, number, number, number, number, number, number]> = {};
  private t = 0;
  lancer(pos: PuppetPose, vit: PuppetPose, npos: PuppetPose, nvit: PuppetPose, duree: number | ((k: string) => number)) {
    this.t = 0; this.a = {};
    for (const k in pos) {
      const x = pos[k]! - (npos[k] ?? pos[k]!); let v = (vit[k] ?? 0) - (nvit[k] ?? 0);
      if (Math.abs(x) < 1e-5 && Math.abs(v) < 1e-4) continue;
      let T = Math.max(1e-3, typeof duree === 'number' ? duree : duree(k));
      if (x * v < 0) T = Math.min(T, Math.max(0.05, -5 * x / v)); else v = Math.sign(v) * Math.min(Math.abs(v), Math.abs(x) * 2 / T);
      const ac = Math.sign(x) * Math.max(0, Math.sign(x) * (-8 * v * T - 20 * x) / (T * T));
      this.a[k] = [T, -(ac * T * T + 6 * v * T + 12 * x) / (2 * T ** 5), (3 * ac * T * T + 16 * v * T + 30 * x) / (2 * T ** 4), -(3 * ac * T * T + 12 * v * T + 20 * x) / (2 * T ** 3), ac / 2, v, x];
    }
  }
  avancer(dt: number) { this.t += dt; }
  ajouter(q: PuppetPose) {
    const t = this.t;
    for (const k in this.a) { const c = this.a[k]!; if (t >= c[0]) { delete this.a[k]; continue; } q[k] = (q[k] ?? 0) + ((((c[1] * t + c[2]) * t + c[3]) * t + c[4]) * t + c[5]) * t + c[6]; }
  }
}

// ── petites fonctions de jeu ──
export const TAU = Math.PI * 2;
export const borne = (v: number, a = 0, b = 1) => v < a ? a : v > b ? b : v;
export const mel = (a: number, b: number, k: number) => a + (b - a) * k;
export const lisse = (a: number, b: number, v: number) => { const t = borne((v - a) / (b - a)); return t * t * (3 - 2 * t); };
const h1 = (i: number, s: number) => { const v = Math.sin(i * 127.1 + s * 311.7) * 43758.5453; return (v - Math.floor(v)) * 2 - 1; };
/** bruit continu -1..1 */
export const bruit = (t: number, s: number) => { const i = Math.floor(t), u = t - i, k = u * u * (3 - 2 * u); return h1(i, s) * (1 - k) + h1(i + 1, s) * k; };
/** ajoute à une articulation */
export const plus = (q: PuppetPose, k: string, v: number) => { q[k] = (q[k] ?? 0) + v; };

/**
 * Sanglot : trois hoquets d'inspiration de plus en plus courts, un blocage, puis une longue expiration tremblée.
 * Rend 0 (vidé) .. 1 (plein). Période irrégulière pour ne jamais tomber en rythme.
 */
export function sanglot(t: number, periode = 2.6) {
  const n = Math.floor(t / periode), u = t / periode - n, j = h1(n, 5) * 0.03;
  const m = (a: number, b: number) => lisse(a + j, b + j, u);
  const monte = 0.38 * m(0.04, 0.1) + 0.34 * m(0.17, 0.225) + 0.28 * m(0.29, 0.335);
  return monte * (1 - lisse(0.42, 0.93, u)) + 0.05 * Math.sin(t * 41) * lisse(0.45, 0.55, u) * (1 - lisse(0.7, 0.9, u));
}
