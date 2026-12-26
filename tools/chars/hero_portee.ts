/**
 * LA PETITE CLOCHE, QUAND IL NE L'A PAS SUR LA TÊTE. Il la porte à la main droite, le poing fermé sur l'anse ; dès qu'il lui faut ses deux mains, elle passe dans son dos, au bout d'une sangle jetée sur l'épaule gauche.
 * Peinte avec lui : même jour, mêmes plis, et ce qu'elle cache ou ce qui la cache est juste. Suffixes `_b`, et `_ob` les bras chargés.
 */
import { REST, type HeroPose, type HeroSim, type Rig } from './hero';
import { ACTS, GESTES, attendNu, bake, breath, seq, type Act, type Dir, type Extra } from './hero_clips';
import { Ballant, M, petiteCloche } from './hero_cloche';
import { passagesJobs } from './hero_gestes';
import { ROOT, add, at, child, deg, dot, keys, lerp, mad, mix, mul, norm, smooth, sub, type Bone, type Ease, type V } from './math';
import type { CMat, Mesh } from './mesh';
import type { Jobs } from './types';
import { franchit, FRANCHIT_B } from './hero_trappe';
import { ramp } from '../paint/kit';

/** Au bout du bras elle ne fait que les trois quarts de ce qu'elle fait sur sa tête : tout juste plus large que la capuche. À sa vraie taille, vue de côté, elle le cacherait. */
export const TAILLE = .72;
/** L'anse : demi-largeur, hauteur au-dessus de l'épaule de bronze. De là, le poids et le bord, px. */
const ANSE = { l: 2.3, h: 4 }, EPAULE = 9 * TAILLE, HAUT = EPAULE + ANSE.h, POIDS = 6.6, RAYON = 5.3 * TAILLE;
/** Où est sa main droite quand elle la porte, selon le côté qu'il montre : assez loin du corps pour qu'on voie le bronze. */
const MAIN: Record<Dir, Partial<HeroPose>> = { s: { rx: -8.2, ry: 3, rz: 16.4 }, n: { rx: -9.6, ry: -1, rz: 16.4 }, e: { rx: -5.6, ry: 4.6, rz: 17 }, w: { rx: -4.2, ry: 8.8, rz: 16.4 } };
/** Où la sangle la laisse pendre, dans le repère du bassin. */
const DOS: Record<Dir, V> = { s: [-8.8, -2.2, 2.4], n: [-5.4, -5.4, 1.6], e: [-6, -4.6, 1.6], w: [-1.4, -9.4, 1.8] };
/** Et sous la cape, contre son flanc droit. */
const SOUS: V = [-2.6, -1.4, 5];
const CUIR: CMat = { ramp: ramp('1a0f1c 3a2030 60343a 8a5040 b87850'), base: .55, pri: 1.5, bias: 1.7 }, POING: CMat = { ramp: ramp('2c2844 5a5478 88809a b8acb0'), base: .66, form: 1, pri: 3.4, bias: 1.4 };

/** Où elle est, au fil du geste, 0..1. `k` : 0 dans sa main, 1 à la sangle ; `main` : la main rendue à son geste (sinon elle suit `k`) ; `c` : 1 rentrée sous la cape, là où il la garde quand il tient une lanterne. */
export interface Suivi { k: (t: number) => number; main?: (t: number) => number; c?: (t: number) => number; /** la sangle remontée, px : elle passe un rebord sans le cogner */ l?: (t: number) => number }
const zero = () => 0, un = () => 1, MAINS: Suivi = { k: zero }, SANGLE: Suivi = { k: un };
/** Il pivote : d'un côté à l'autre, ses places aussi. */
type Tour = { de: Dir; vers: Dir };
const entre = (l: Record<Dir, V>, d: Tour, t: number) => mix(l[d.de], l[d.vers], smooth(0, 1, t)), MAIN_V = Object.fromEntries(Object.entries(MAIN).map(([d, m]) => [d, [m.rx, m.ry, m.rz]])) as Record<Dir, V>;
class Portee implements Extra {
  apart = false; private b: V | null = null; private v: V = [0, 0, 0]; private o: V = [0, 0, 0]; /** du corps vers elle ; à quel point elle est passée derrière lui */ private n: V = [0, 0, 0]; private dehors = 0;
  /** `poing` : la tenir là, dans le repère du personnage, quoi que fasse sa main ; `sol` : il y en a un sous elle */
  constructor(private d: Tour, private s: Suivi, private sol = true, private poing: V | null = null) {}
  private taille(t: number) { return TAILLE * lerp(1, .5, this.s.c?.(t) ?? 0); }
  private anse(r: Rig, t: number): V {
    const c = this.s.c?.(t) ?? 0, o = mix(mix(this.poing ? at(r.root, this.poing) : r.haR, add(at(r.hip, entre(DOS, this.d, t)), [0, 0, this.s.l?.(t) ?? 0]), this.s.k(t)), at(r.hip, SOUS), c);
    // accroupi, elle touche le sol avant sa main : elle s'y pose, elle ne s'y enfonce pas
    return this.sol ? [o[0], o[1], Math.max(o[2], HAUT + .3)] : o;
  }
  step(r: Rig, dt: number, t: number) {
    const o = this.o = this.anse(r, t); this.b ??= add(o, [0, 0, -POIDS]);
    // un poids au bout d'une anse : il part après elle, la dépasse d'un rien, et revient
    this.v = mul(add(this.v, [0, 0, -620 * dt]), 1 - 9 * dt); let u = norm(sub(add(this.b, mul(this.v, dt)), o)); const l = Math.hypot(u[0], u[1]), L = lerp(.4, .22, this.s.k(t)); if (l > L || u[2] > 0) u = [u[0] / l * L, u[1] / l * L, -Math.sqrt(1 - L * L)];
    const q = add(o, mul(u, POIDS)); this.v = mul(sub(q, this.b), 1 / dt); this.b = q; this.n = sub(q, r.hip.o); const c = this.s.c?.(t) ?? 0; this.dehors = c > .6 ? -1 : c > 0 ? 1 : this.s.k(t);
  }
  /** À la sangle, elle pend par-dessus la cape : l'étoffe qu'elle croise reste entre elle et lui. */
  contre(sim: HeroSim) {
    if (this.dehors < .2 || !this.b) return; const o = this.o, u = norm(sub(this.b, o)), c = sim.cape, l = Math.hypot(this.n[0], this.n[1]) || 1, nx = this.n[0] / l, ny = this.n[1] / l;
    for (let e = 0; e < c.n; e++) {
      const k = e * 3, h = o[2] - c.p[k + 2]!; if (!c.inv[e] || h < -.5 || h > HAUT + 1) continue; const x = c.p[k]! - o[0] - u[0] * h, y = c.p[k + 1]! - o[1] - u[1] * h, R = (h < ANSE.h ? .8 : lerp(.72, 1.05, (h - ANSE.h) / EPAULE) * RAYON) + .7, cote = x * ny - y * nx; if (Math.abs(cote) >= R) continue;
      const trop = x * nx + y * ny + Math.sqrt(R * R - cote * cote); if (trop > 0) { c.p[k] = c.p[k]! - nx * trop; c.p[k + 1] = c.p[k + 1]! - ny * trop; c.v[k] = c.v[k]! * .3; c.v[k + 1] = c.v[k + 1]! * .3; }
    }
  }
  caps() { return this.dehors < .2 && this.dehors >= 0 && this.b ? [{ a: mix(this.o, this.b, .5), b: mad(this.b, norm(sub(this.b, this.o)), 2.4), ra: RAYON * .8, rb: RAYON }] : []; }
  rejoint(but: Extra, k: number) { const b = but as Portee; if (b.b && this.b) this.b = add(this.b, mul(sub(sub(b.b, b.o), sub(this.b, this.o)), k)); }
  /** Son repère, l'origine au milieu de sa bouche ; les axes ont sa taille. */
  os(r: Rig, t: number): Bone {
    const o = this.anse(r, t), z = norm(sub(o, this.b!)), y = norm(sub(r.root.y, mul(z, dot(r.root.y, z)))), x: V = [y[1] * z[2] - y[2] * z[1], y[2] * z[0] - y[0] * z[2], y[0] * z[1] - y[1] * z[0]], s = this.taille(t);
    return { o: mad(o, z, -HAUT * s / TAILLE), x: mul(x, s), y: mul(y, s), z: mul(z, s) };
  }
  mesh(m: Mesh, r: Rig, t: number) {
    const k = this.s.k(t), c = this.s.c?.(t) ?? 0; if (c >= 1) return;
    const o = this.anse(r, t), b = this.os(r, t), s = this.taille(t); petiteCloche(m, b, false);
    // l'anse se montre toujours de face : de profil, un trait se confondrait avec sa manche
    const pied = mad(b.o, b.z, (EPAULE - .4) / TAILLE), h = (ANSE.h + .4) / TAILLE; m.tube([-1, -.94, -.7, 0, .7, .94, 1].map((q, i): V => add(mad(pied, b.z, h * [0, .45, .85, 1, .85, .45, 0][i]!), [q * ANSE.l, 0, 0])), .48, M.anse, 6);
    if (k < .3 && c < .3) m.ell({ ...ROOT, o }, [0, 0, .1], [1.5, 1.4, 1.2], POING, 8);
    else if (k > .3) for (const e of [1, -1]) m.tube([...[[2.6, 2.2, 8.9], [.4, 3.9, 6.2], [-2.6, 4, 2.6]].map(q => at(r.chest, [q[0]!, q[1]! * e - .3, q[2]!])), o], .45, CUIR, 5);
  }
}
/** Le bras qui la porte : il garde un peu du geste, et suit les genoux quand il se baisse. */
const garde = (d: Tour, p: HeroPose, k: number, t: number, sol = true): HeroPose => {
  const m = entre(MAIN_V, d, t), a = (i: 0 | 1 | 2, q: 'rx' | 'ry' | 'rz', f: number, bas = 0) => lerp(m[i] + (p[q] - REST[q]) * f + bas, p[q], k), bas = Math.min(0, p.hz - REST.hz + .8) * .85;
  return { ...p, rx: a(0, 'rx', .2), ry: a(1, 'ry', .3), rz: Math.max(a(2, 'rz', .3, bas), sol ? lerp(HAUT + .3, 0, k) : -99), openR: lerp(Math.max(p.openR, .8), p.openR, k), side: p.side + 2.5 * (1 - k) };
};
/** Le même geste, la cloche avec lui. */
export function avecCloche(a: Act, d: Dir | Tour, s: Suivi = MAINS): Act {
  const tour = typeof d === 'string' ? { de: d, vers: d } : d, fixe = (t: number): Suivi => ({ k: () => s.k(t), main: () => (s.main ?? s.k)(t), c: s.c && (() => s.c!(t)) });
  return { ...a, avec: () => new Portee(tour, s, !a.eau), pose: (t, q) => garde(tour, a.pose(t, q), (s.main ?? s.k)(t), t, !a.eau), ...(a.apres ? { apres: (q: Dir) => avecCloche(a.apres!(q), q, fixe(0)) } : {}), ...(typeof a.suite === 'function' ? { suite: (q: Dir) => avecCloche((a.suite as (d: Dir) => Act)(q), q, fixe(1)) } : {}) };
}

// ── de sa main à sa tête, et retour ──
/** `x y z` : sa bouche ; `p` : inclinaison ; `on` : 1 posée sur la tête ; `u` : 0 au bout de son bras, 1 à deux mains */
interface Tenue { x: number; y: number; z: number; p: number; on: number; u: number }
class Coiffee implements Extra {
  apart = false; private port: Portee; private tete = new Ballant();
  constructor(d: Dir, private tenue: (t: number) => Tenue) { this.port = new Portee({ de: d, vers: d }, MAINS, true, MAIN_V[d]); }
  step(r: Rig, dt: number) { this.port.step(r, dt, 0); this.tete.step(r, dt); }
  mesh(m: Mesh, r: Rig, t: number) {
    const c = this.tenue(t); if (c.u < .05) { this.port.mesh(m, r, t); return; }
    const bas = this.port.os(r, t), deux = child(r.root, [c.x, c.y, c.z], 0, c.p * deg), sur = this.tete.bone(r), o = c.on, u = c.u, q = o > .5 ? sur : deux, e = lerp(TAILLE, 1, u);
    petiteCloche(m, o >= 1 ? sur : { o: mix(mix(bas.o, deux.o, u), sur.o, o), x: mul(q.x, e), y: mul(q.y, e), z: mul(q.z, e) });
  }
}
type Cle = [number, Partial<HeroPose>, Partial<Tenue>, Ease?];
/** `libre(i)` : ses mains la quittent */
const coiffer = (d: Dir, n: number, events: Record<number, string>, cles: Cle[], libre: (i: number) => number): [Act, Extra] => {
  const tour = { de: d, vers: d }, repos = garde(tour, REST, 0, 0), corps = seq(n, repos, cles.map(([i, p, , e]) => [i, p, e])), l = keys<Tenue>({ x: 0, y: 6, z: 12, p: 0, on: 0, u: 0 }, [...(cles[0]![0] ? [[0, {}] as [number, Partial<Tenue>]] : []), ...cles.map(([i, , c, e]): [number, Partial<Tenue>, Ease?] => [i, c, e])]), tenue = (t: number) => l(t * (n - 1));
  return [{ n, fps: 22, events, pose: t => {
    const p = corps(t), c = tenue(t), k = libre(t * (n - 1)), g = Math.min(1, c.u * 1.3), [mx, my, mz] = MAIN_V[d], r = (a: number, b: number, q: number) => lerp(lerp(a, b, c.u), q, k), y = c.y + .6, z = c.z + 2.6;
    return { ...p, rx: r(mx, c.x - 5.9, p.rx), ry: r(my, y, p.ry), rz: r(mz, z, p.rz), lx: lerp(lerp(p.lx, c.x + 5.9, g), p.lx, k), ly: lerp(lerp(p.ly, y, g), p.ly, k), lz: lerp(lerp(p.lz, z, g), p.lz, k) };
  } }, new Coiffee(d, tenue)];
};
/** Il la ramène devant lui, l'autre main la prend ; elle monte à bout de bras et descend sur les yeux ; puis le poids arrive dans les genoux. */
const mise = (d: Dir) => coiffer(d, 9, { 5: 'helm' }, [
  [1, { hz: 13.5, lean: 8, npitch: 18, side: 1, openR: .6, openL: .5 }, { x: -2, y: 7, z: 13, p: 12, u: .6 }, 'lin'], [2, { hz: 13.8, lean: 5, npitch: 10, side: 0 }, { x: 0, y: 7.6, z: 21, p: 4, u: 1 }, 'lin'], [3, { hz: 14.9, lean: -4, npitch: -12 }, { y: 5, z: 31.5, p: -16 }, 'lin'], [4, { hz: 15.1, lean: -3, npitch: -4 }, { y: 1.4, z: 35.4, p: -3 }, 'out'],
  [5, { hz: 14.4, lean: 1, npitch: 2 }, { y: .7, z: 30, p: 0, on: .2 }, 'in'], [6, { hz: 12.1, lean: 6, npitch: 9 }, { y: .8, z: 23.4, on: 1 }, 'lin'], [7, { hz: 13.1, lean: 5, npitch: 5, openR: .35, openL: .3 }, { z: 24.6 }], [8, REST, { z: 25.4 }],
], i => (i < 6.5 ? 0 : i < 7.5 ? .45 : 1));
/** Il la soulève d'un coup sec, respire, et la laisse redescendre au bout de son bras. */
const otee = (d: Dir) => { const r = garde({ de: d, vers: d }, REST, 0, 0); return coiffer(d, 10, { 2: 'helm' }, [
  [0, { ...REST, hz: 13.2, lean: 6, npitch: 8, openR: .4, openL: .4 }, { x: 0, y: .8, z: 24.6, p: 4, on: 1, u: 1 }], [1, { hz: 12.9, lean: 7, npitch: 10 }, { z: 24.2 }], [2, { hz: 14.8, lean: -2, npitch: 0 }, { y: 1.4, z: 32, p: -4, on: 0 }, 'lin'], [3, { hz: 15, lean: -4, npitch: -12 }, { y: 4, z: 35.2, p: -14 }, 'out'],
  [4, { hz: 14.3, lean: 0, npitch: -4, nyaw: 10 }, { y: 8.4, z: 26, p: -2 }], [5, { hz: 13.8, lean: 5, npitch: 10, nyaw: -4 }, { y: 8, z: 16, p: 10 }, 'lin'], [6, { hz: 13.6, lean: 5, npitch: 9, side: 1.4, openR: .7 }, { x: -2.4, y: 7, z: 11, p: 8, u: .55 }, 'lin'], [7, { ...r, hz: 13.8, lean: 4, npitch: 4 }, { u: .12 }, 'lin'], [8, { ...r, hz: 14.4 }, { u: 0 }, 'out'], [9, r, {}],
], () => 0); };

// ── quels gestes, et où elle passe ──
/** de l'image `a` à l'image `b` d'un geste de `n` */
const va = (n: number, a: number, b: number, de = 0, vers = 1) => (t: number) => lerp(de, vers, smooth(a, b, t * (n - 1)));
const LEVE: Suivi = { k: zero, c: va(7, 1.4, 4.8, 1, 0), main: va(7, 1, 4.8, 1, 0) };
/** Les deux mains prises ou rendues en route. Tout autre geste se fait de la gauche, elle dans la droite. */
const SUIVIS: Record<string, Suivi> = {
  // les mains partent les premières ; elle passe derrière lui dans leur élan
  pick: { k: va(11, 2.6, 6.4), main: va(11, 1.6, 4.4) }, place: { k: va(11, 6, 9.4, 1, 0), main: va(11, 7, 10, 1, 0) }, pick_haut: { k: va(20, 1, 7), main: va(20, .6, 5) }, place_haut: { k: va(21, 12, 18, 1, 0), main: va(21, 13, 19, 1, 0) },
  // il ne la porte pas en plus d'une lanterne : elle rentre sous la cape avant que la main ne se ferme, et en ressort quand elle s'est ouverte
  put: { k: zero, c: va(12, 5, 9.4, 1, 0), main: va(12, 4, 9, 1, 0) }, take: { k: zero, c: va(10, .3, 2.8), main: va(10, 0, 1.6) }, sort: { k: zero, c: va(6, 0, 4, 1, 0), main: va(6, 1, 4.6, 1, 0) },
  saisit: { k: va(28, 1, 7), main: va(28, .6, 5) }, hesite: { k: va(80, 1, 7), main: va(80, .6, 5) }, roue_prend: { k: va(8, .6, 5, 1, 0), main: va(8, 2, 6.4, 1, 0) }, roue_tourne: SANGLE, roue_lache: { k: va(10, 4, 8.4, 1, 0), main: va(10, 5, 9, 1, 0) },
  // caché, il est tout entier sous l'étoffe, elle aussi ; elle en ressort avec lui (les deux gestes n'en font qu'un, à l'endroit et à l'envers)
  veil: LEVE, veilup: LEVE, cape_vient: { k: zero, c: va(5, .4, 3), main: va(5, 0, 3) }, cape_va: { k: zero, c: va(5, .4, 3, 1, 0), main: va(5, .4, 3, 1, 0) },
  climb: SANGLE, fall: MAINS, pushwalk: SANGLE, lache_pousse: { k: va(8, 2, 6, 1, 0) }, prend_echelle: { k: va(5, .4, 3.6), main: va(5, 0, 2.6) }, lache_echelle: { k: va(7, 1.6, 5.4, 1, 0) }, enjambe: { k: va(7, 2.6, 5.4, 1, 0) }, descend: { k: va(7, .6, 4.4), main: va(7, .2, 3) },
};
/** Ce qu'il fait une cloche à la main : tout ce qu'il fait les mains vides, et ce qu'il porte à deux mains. */
export function porteeJobs(): Jobs {
  const out: Jobs = {}, met = (nom: string, d: Dir, a: () => Act, vers = d) => {
    if (/^(?:veiled|veilwalk|veilhalt|volte_voile)/.test(nom)) return; /* rien d'elle ne dépasse : ce sont les images de qui n'en a pas */ const deux = /_o$/.test(nom), cle = nom.replace(/_o$/, ''); out[`${cle}${deux ? '_ob' : '_b'}${vers === d ? `_${d}` : ''}`] = () => bake(avecCloche(a(), { de: d, vers }, deux ? SANGLE : SUIVIS[cle] ?? MAINS), d);
  };
  for (const [nom, { dirs, act }] of Object.entries(ACTS)) if (!/_l$|^wake|^snuffed$/.test(nom)) for (const d of dirs ?? (['s', 'n', 'e', 'w'] as Dir[])) met(nom, d, () => act(d));
  passagesJobs(met); for (const [nom, act] of Object.entries(GESTES)) met(nom, 'n', act);
  out.franchit_b_n = () => bake(avecCloche(franchit(), 'n', FRANCHIT_B), 'n');
  for (const d of ['s', 'n', 'e', 'w'] as Dir[]) {
    const geste = (nom: string, cle: string, act: () => Act) => { out[`${nom}_${d}`] = () => bake(avecCloche(act(), d, SUIVIS[cle]), d); };
    geste('put_b', 'put', () => ACTS.put_l!.act(d)); geste('take_lb', 'take', () => ACTS.take_l!.act(d));
    // il l'avait sous la cape, et plus rien ne lui prend la main : elle en sort
    geste('sort_b', 'sort', () => ({ n: 6, fps: 20, de: 1, suite: attendNu, pose: seq(6, breath(0, REST), [[2, { lean: 5, npitch: 5, rx: -3.4, ry: -1, rz: 15 }], [5, breath(0, REST)]]) }));
    out[`helm_on_b_${d}`] = () => { const [a, x] = mise(d); return bake(a, d, x); }; out[`helm_off_b_${d}`] = () => { const [a, x] = otee(d); return bake(a, d, x); };
    // les bras chargés, il s'agenouille sans rien lâcher de ce qui pend dans son dos
    for (const nom of ['kneel', 'rise']) out[`${nom}_ob_${d}`] = () => bake(avecCloche(ACTS[nom]!.act(d), d, SANGLE), d);
  }
  return out;
}
