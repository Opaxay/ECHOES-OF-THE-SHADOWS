/**
 * LA GRAVURE. Là où un mur se souvient, il porte une marque (marques.ts) : jamais la même, prise dans la matière même du lieu. Le rendu assombrit, éclaire et incline ce qu'il y a dessous (DrawSprite.creux), pierre, bois, plâtre ou toile.
 * Elle ne bouge jamais. Creuse : il reste ici un souvenir à voir, et quelque chose luit au fond, un peu plus quand on s'approche : c'est à cela qu'on la reconnaît d'une fissure ordinaire. Au coup de cloche qui le réveille, l'encre des ombres la remplit, une fois, et y reste le temps du souvenir.
 * Vu jusqu'au bout : l'encre a séché, la plaie est comblée, pâle, à fleur de mur. Quitté avant la fin : l'encre se retire et le creux est comme avant.
 */
import type { DrawSprite, Frame } from '../core/types';
import type { GravureAt } from '../levels/api';
import type { GameWorld } from './index';
import { MARQUES, type Coup, type Marque } from './marques';

export type EtatGravure = 'creuse' | 'encre' | 'comblee';
/** De combien le fond luit, en crans : de loin, et tout contre. */
export const LUEURS = 6;

const TAILLE = 55, C = TAILLE >> 1, PAS = 16, hasard = (x: number, y: number) => { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s); };
/** la matière qui résiste, sur une longueur de six px, -1..1 */
const devie = (x: number, y: number, g: number) => { const u = x / 6, v = y / 6, i = Math.floor(u), j = Math.floor(v), a = lisse(u - i), b = lisse(v - j), h = (p: number, q: number) => hasard(p + g, q - g); return 2 * ((h(i, j) * (1 - a) + h(i + 1, j) * a) * (1 - b) + (h(i, j + 1) * (1 - a) + h(i + 1, j + 1) * a) * b) - 1; }, lisse = (k: number) => k * k * (3 - 2 * k);
interface Forme { /** profondeur de chaque pixel, 0..1 */ creux: Float32Array; /** la surface tombée : ce qu'il reste de sa clarté ; 0 : intacte */ peau: Float32Array; /** éclats clairs */ clair: Float32Array; /** à quel moment l'encre l'atteint, 0..1 */ quand: Float32Array; /** loin de tout bord, 0..1 : là où cela luit */ fond: Float32Array }
type Pt = readonly [number, number];
const formes = new Map<Marque, Forme>(), dedans = (l: readonly Pt[], x: number, z: number) => { let d = false; for (let i = 0, j = l.length - 1; i < l.length; j = i++) { const [ax, az] = l[i]!, [bx, bz] = l[j]!; if (az > z !== bz > z && x < (bx - ax) * (z - az) / (bz - az) + ax) d = !d; } return d; };
/** Le plus près d'une ligne brisée : à quelle distance, et où le long d'elle, 0..1. */
function pres(l: readonly Pt[], x: number, z: number): [number, number] {
  let b = 1e9, ou = 0, fait = 0; const long = l.slice(1).reduce((s, q, i) => s + Math.hypot(q[0] - l[i]![0], q[1] - l[i]![1]), 0);
  for (let i = 1; i < l.length; i++) { const [ax, az] = l[i - 1]!, [bx, bz] = l[i]!, ex = bx - ax, ez = bz - az, n = Math.hypot(ex, ez), u = Math.max(0, Math.min(1, ((x - ax) * ex + (z - az) * ez) / (n * n || 1))), d = Math.hypot(x - ax - ex * u, z - az - ez * u); if (d < b) { b = d; ou = (fait + n * u) / long; } fait += n; } return [b, ou];
}
function forme(m: Marque): Forme {
  const deja = formes.get(m); if (deja) return deja; const N = TAILLE * TAILLE, creux = new Float32Array(N), peau = new Float32Array(N), clair = new Float32Array(N), quand = new Float32Array(N).fill(1e9), fond = new Float32Array(N), file: number[] = [];
  for (let y = 0; y < TAILLE; y++) for (let x = 0; x < TAILLE; x++) {
    const i = y * TAILLE + x, X = x - C, Z = C - y, tx = .9 * devie(x, y, 3), tz = .9 * devie(x, y, 11);
    for (const c of MARQUES[m] as readonly Coup[]) {
      if ('f' in c) { const k = c.droit ? .35 : 1, [d, u] = pres(c.f, X + tx * k, Z + tz * k), e = u < .5 ? c.e[0] + (c.e[1] - c.e[0]) * lisse(u * 2) : c.e[1] + (c.e[2] - c.e[1]) * lisse(u * 2 - 1), q = e / 2 + .35 - d; if (q > 0) creux[i] = Math.max(creux[i]!, Math.min(1, .5 + q * .32)); }
      else if ('t' in c) { if (dedans(c.t, X + tx * .5, Z + tz * .5)) creux[i] = 1; }
      else if ('l' in c) { if (pres(c.l, X, Z)[0] < (c.e ?? 1) / 2 + .15) clair[i] = 1; }
      else if (dedans(c.p, X + tx, Z + tz)) {
        let t = c.ton ?? .7; const s = c.sous; if (s?.[0] === 'pierre') { const [, l, h, o] = s, r = Math.floor((Z + 40) / h), px = X + 40 + (r % 2 ? l / 2 : 0) + o, joint = (Z + 40) - r * h < 1 || px - Math.floor(px / l) * l < 1; t = joint ? t * .55 : t * (.92 + .22 * hasard(Math.floor(px / l), r)); }
        else if (s?.[0] === 'latte') { const [, , h, o] = s, q = ((Z + 40 + o) % h); t = q < 1 ? t * .42 : t * (q > h - 1.01 ? 1.3 : 1) * (.94 + .12 * hasard(x >> 2, Math.floor((Z + 40 + o) / h))); }
        peau[i] = t * (.94 + .12 * hasard(x, y));
      }
    }
  }
  // ce qui est à plus d'un pixel de tout bord est vraiment profond
  const cr = (x: number, y: number) => x < 0 || y < 0 || x >= TAILLE || y >= TAILLE ? 0 : creux[y * TAILLE + x]!; for (let y = 0; y < TAILLE; y++) for (let x = 0; x < TAILLE; x++) if (cr(x, y)) { let n = 0, l = 0; for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) { if (cr(x + a, y + b)) n++; if (cr(x + 2 * a, y + 2 * b)) l++; } let d = 1; while (d < 7 && cr(x, y - d)) d++; /* l'arête du haut fait de l'ombre au fond */ fond[y * TAILLE + x] = n < 4 ? 0 : (l === 4 ? .75 + .25 * hasard(x, y) : l > 1 && hasard(x + 3, y) > .45 ? .4 : 0) * (.3 + .1 * d); }
  // l'encre entre par le plus creux, au plus près du milieu, court dans la fente, et ne mouille la surface tombée qu'ensuite
  let d0 = 1e9, i0 = 0; for (let i = 0; i < N; i++) if (creux[i]!) { const d = Math.hypot(i % TAILLE - C, ((i / TAILLE) | 0) - C); if (d < d0) { d0 = d; i0 = i; } } quand[i0] = 0; file.push(i0);
  while (file.length) { const i = file.shift()!, x = i % TAILLE, y = (i / TAILLE) | 0; for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, 1], [1, -1], [-1, -1]] as const) { const X = x + dx, Y = y + dy; if (X < 0 || Y < 0 || X >= TAILLE || Y >= TAILLE) continue; const j = Y * TAILLE + X, q = quand[i]! + Math.hypot(dx, dy) * (creux[j]! ? 1 : 2.4); if (q < quand[j]! - 1e-6) { quand[j] = q; file.push(j); } } }
  let fin = 1; for (let i = 0; i < N; i++) if (creux[i]! || peau[i]!) fin = Math.max(fin, quand[i]!); for (let i = 0; i < N; i++) quand[i] = Math.min(1, quand[i]! / fin); const f = { creux, peau, clair, quand, fond }; formes.set(m, f); return f;
}

const images = new Map<string, Frame>();
/**
 * La marque en train de passer d'un état à l'autre, `n` seizièmes ; `lueur` 0..LUEURS, ce qui luit au fond. Ce n'est pas une couleur, c'est ce qu'elle fait au mur : albedo R = combien il en reste (128 : tel quel), G = encre, B = comblé ; geo = de combien la surface penche ; mat R = lueur turquoise.
 */
export function imageGravure(m: Marque, de: EtatGravure, vers: EtatGravure, n: number, lueur = 0): Frame {
  if (n <= 0) { n = PAS; vers = de; } if (n >= PAS) de = vers; const cle = `${m}${de}${vers}${n}|${lueur}`, deja = images.get(cle); if (deja) return deja;
  const px = () => ({ w: TAILLE, h: TAILLE, data: new Uint8ClampedArray(TAILLE * TAILLE * 4) }), s = { albedo: px(), geo: px(), mat: px() }, { creux, peau, clair, quand, fond } = forme(m), k = n / PAS, hors = (x: number, y: number) => x < 0 || y < 0 || x >= TAILLE || y >= TAILLE, p = (x: number, y: number) => hors(x, y) ? 0 : creux[y * TAILLE + x]!, a = (x: number, y: number) => hors(x, y) ? 0 : peau[y * TAILLE + x]!;
  for (let y = 0; y < TAILLE; y++) for (let x = 0; x < TAILLE; x++) {
    const i = y * TAILLE + x, c = creux[i]!, plaie = peau[i]!, fil = clair[i]!, sousTrou = !c && Math.max(p(x - 1, y), p(x, y - 1)) > 0, sousPeau = !plaie && !c && Math.max(a(x, y - 1), a(x - 1, y)) > 0; if (!c && !plaie && !fil && !sousTrou && !sousPeau) continue;
    const passe = de === vers || quand[i]! <= k, etat = passe ? vers : de, front = de !== vers && vers === 'encre' && passe && k - quand[i]! < .13 && n < PAS, q = i * 4, comble = etat === 'comblee';
    const gx = (p(x + 1, y) - p(x - 1, y)) * .45 + (Math.sign(a(x + 1, y)) - Math.sign(a(x - 1, y))) * .22, gz = (p(x, y - 1) - p(x, y + 1)) * .45 + (Math.sign(a(x, y - 1)) - Math.sign(a(x, y + 1))) * .22, relief = comble ? .12 : etat === 'encre' && c ? .25 : 1;
    // l'oeil croit toujours que la lumière tombe : l'ombre se loge sous l'arête du haut, le fond remonte vers le bas, et la lèvre du bas accroche la lumière. À l'envers, on lirait une bosse
    const haut = !p(x, y - 1) || !p(x - 1, y), bas = !p(x, y + 1) || !p(x + 1, y); let reste = 1, encre = 0, pale = 0, glow = 0;
    if (fil && !comble) reste = 1.5;
    else if (c) { reste = comble ? 1 : (haut && !bas ? .1 : bas && !haut ? .5 : haut ? .26 : .17) + .5 * (1 - c); encre = etat === 'encre' ? .72 + .28 * c : 0; pale = comble ? .42 + .3 * c : 0; glow = front ? .85 : etat === 'creuse' ? fond[i]! * lueur / LUEURS * .72 : 0; }
    else if (plaie) { const sous = !a(x, y - 1) && !p(x, y - 1) ? .55 : !a(x - 1, y) && !p(x - 1, y) ? .75 : 1; reste = comble ? 1 : plaie * sous * (sousTrou ? 1.25 : 1); encre = etat === 'encre' ? .3 : 0; pale = comble ? .26 : 0; glow = front ? .4 : 0; }
    else if (sousTrou || sousPeau) { reste = comble ? 1.06 : sousTrou ? 1.26 + .16 * hasard(x, y) : 1.16; glow = etat === 'encre' && sousTrou ? .1 : 0; }
    s.albedo.data.set([reste * 128, encre * 255, pale * 255, 255], q); s.geo.data.set([128 + 127 * gx * relief, 128 + 127 * gz * relief, 0, 255], q); s.mat.data.set([glow * 255, 0, 0, 255], q);
  }
  const f: Frame = { surface: s, ax: C, ay: C }; images.set(cle, f); return f;
}

/** s : l'encre entre, elle sèche, elle se retire, un trait comblé se rouvre */
const DUREE = { entre: 1.3, seche: 2.6, retire: 1.1, rouvre: 2.6 };
interface Une { at: GravureAt; ids: Set<string>; etat: EtatGravure; de: EtatGravure; k: number; /** 0..1, ce qui luit au fond */ luit: number; s: DrawSprite }

export class Gravures {
  readonly sprites: DrawSprite[] = []; private toutes = new Map<string, Une>(); private pose = false;
  constructor(private w: GameWorld) {}
  enter() { this.toutes.clear(); this.sprites.length = 0; this.pose = false; }
  /** Pour les essais : l'état de la gravure de ce souvenir, ou null si aucun mur n'en porte. */
  etat(id: string): EtatGravure | null { return this.de(id)?.etat ?? null; }
  de(id: string): Readonly<Une> | null { for (const q of this.toutes.values()) if (q.ids.has(id)) return q; return null; }
  update(dt: number) {
    const w = this.w, l = w.level, /** l'encre n'y entre que quand le sort la touche */ joue = w.sort.arrive ? w.echoId : null; for (const at of l.gravures ?? []) this.creuser(at); for (const e of l.echoes) if (e.gravure) this.creuser(e.gravure).ids.add(e.id);
    for (const q of this.toutes.values()) {
      const vu = (id: string) => !!w.flags['echo_' + id], la = l.echoes.filter(e => q.ids.has(e.id)), reste = la.filter(e => !vu(e.id));
      // un souvenir hors de portée pour l'instant ne referme rien ; un trait comblé ne se rouvre que pour un souvenir qu'on peut vraiment réveiller
      const but: EtatGravure = joue && q.ids.has(joue) && !vu(joue) ? 'encre' : reste.some(e => e.r > 0) ? 'creuse' : reste.length && q.etat !== 'comblee' ? 'creuse' : 'comblee';
      if (!this.pose) { q.etat = q.de = reste.length && !joue && !reste.some(e => e.r > 0) ? 'comblee' : but; q.k = 1; } else if (but !== q.etat && (q.k >= 1 || q.etat === 'encre')) { q.k = q.k < 1 && but === q.de ? 1 - q.k : 0; q.de = q.etat; q.etat = but; }
      if (q.k < 1) q.k = Math.min(1, q.k + dt / (q.etat === 'encre' ? DUREE.entre : q.etat === 'comblee' ? DUREE.seche : q.de === 'encre' ? DUREE.retire : DUREE.rouvre));
      // l'encre qui se retire repart par où elle est entrée
      const recule = q.etat === 'creuse' && q.de === 'encre'; q.s.frame = recule ? imageGravure(q.at.m, 'creuse', 'encre', Math.round((1 - q.k) * PAS)) : imageGravure(q.at.m, q.de, q.etat, Math.round(q.k * PAS), q.etat === 'creuse' && q.k >= 1 ? this.cran(q, dt) : 0);
    }
    this.pose = true;
  }
  /** Ce qui dort au fond respire à peine ; il s'éveille quand on approche avec la cloche. Sans souvenir à portée, il se tait. */
  private cran(q: Une, dt: number) {
    const w = this.w, p = w.player, e = w.level.echoes.find(s => q.ids.has(s.id) && s.r > 0 && !w.flags['echo_' + s.id]), d = e && p.hasBell ? Math.min(Math.hypot(p.pos.x - e.at.x, p.pos.y - e.at.y) / e.r, Math.hypot(p.pos.x - q.at.x, p.pos.y - q.at.y) / 60) : 9;
    const but = !e ? 0 : d < 1 ? 1 : d < 1.6 ? .55 : .3; q.luit += (but - q.luit) * Math.min(1, dt * 2.5); return Math.round(LUEURS * q.luit * (.86 + .14 * Math.sin(w.clock * 1.9 + q.at.x)));
  }
  private creuser(at: GravureAt): Une {
    const cle = `${at.x},${at.y},${at.z}`; let q = this.toutes.get(cle); if (q) return q;
    q = { at, ids: new Set(), etat: 'comblee', de: 'comblee', k: 1, luit: 0, s: { frame: imageGravure(at.m, 'comblee', 'comblee', PAS), x: at.x, y: at.y, z: at.z, mur: true, creux: true } }; this.toutes.set(cle, q); this.sprites.push(q.s); return q;
  }
}
