/**
 * LA GRAVURE. Là où un mur se souvient, quelqu'un a creusé un signe, il y a longtemps. Elle est prise dans la matière même du mur : le rendu assombrit, éclaire et incline ce qu'il y a dessous (DrawSprite.creux), pierre, bois ou brique.
 * Elle ne bouge jamais. Creuse : il reste ici un souvenir à voir. Au coup de cloche qui le réveille, l'encre des ombres remplit le trait, une fois, et y reste le temps du souvenir.
 * Vu jusqu'au bout : l'encre a séché, le trait est comblé, pâle, à fleur de mur. Quitté avant la fin : l'encre se retire et le creux est comme avant.
 */
import type { DrawSprite, Frame } from '../core/types';
import type { GravureAt } from '../levels/api';
import type { GameWorld } from './index';

/** LE MOTIF, le même dans tout le jeu : 1 la cloche, 2 les cernes, 3 la coquille. */
export const MOTIF: Motif = 1;
export type Motif = 1 | 2 | 3;
export type EtatGravure = 'creuse' | 'encre' | 'comblee';

/** Un trait de burin : par où il passe (x vers la droite, z vers le haut, px, depuis le milieu), et sa largeur. `d` : l'encre y entre. */
interface Trait { l: [number, number][]; e: number; d?: boolean }
const arc = (cx: number, cz: number, r: number, a0: number, a1: number, rz = r): [number, number][] => Array.from({ length: 25 }, (_, i) => { const a = a0 + (a1 - a0) * i / 24; return [cx + r * Math.cos(a), cz + rz * Math.sin(a)]; });
const T = Math.PI * 2, /** la spire de la coquille, qui se resserre vers le coeur */ spire = (a: number, k = 1): [number, number] => { const r = 14.8 * Math.exp(-.168 * a) * k; return [-.4 + r * Math.cos(a + .25), .8 - r * Math.sin(a + .25)]; };
/** Un cerne : jamais rond, serré d'un côté, comme dans une souche. */
const cerne = (r: number, g: number, a0: number, a1: number): [number, number][] => Array.from({ length: 41 }, (_, i) => { const a = a0 + (a1 - a0) * i / 40, q = r * (1 + .07 * Math.sin(2 * a + g) + .05 * Math.sin(3 * a + 2 * g)); return [q * Math.cos(a) + r * .13, q * .94 * Math.sin(a) - r * .08]; });
const MOTIFS: Record<Motif, Trait[]> = {
  // une clochette à main, telle qu'on la porte : l'anse, la robe, le bourrelet, le battant
  1: [
    { l: arc(0, 10.2, 2.9, 0, T), e: 1.6 }, { l: [[-10, -7.6], [-8, -5.6], [-6.5, -1], [-5.9, 2.8], [-4, 5.8], [0, 7], [4, 5.8], [5.9, 2.8], [6.5, -1], [8, -5.6], [10, -7.6]], e: 1.9 },
    { l: [[-10, -7.6], [-5, -8.4], [0, -8.6], [5, -8.4], [10, -7.6]], e: 1.9 }, { l: [[-6.6, -3.4], [0, -4.1], [6.6, -3.4]], e: 1 }, { l: [[0, -11.4], [0, -11.8]], e: 3.2, d: true },
  ],
  // des cernes, ceux d'une souche ou d'un bruit qui s'éloigne ; une fente les traverse, par où tout est entré
  2: [{ l: [[0, 0], [.4, 0]], e: 3.4, d: true }, { l: cerne(5, .4, .2, T - .1), e: 1.5 }, { l: cerne(9, 1.3, -.35, T - .75), e: 1.9 }, { l: cerne(13, 2.1, .9, T + .45), e: 1.6 }, { l: [[1, 1], [4, 3.4], [6.2, 4.4], [9.4, 7.6], [12.4, 9.2]], e: 1 }],
  // une coquille : la pierre garde ce qui a vécu, et la coquille garde le bruit
  3: [
    { l: Array.from({ length: 100 }, (_, i) => spire(i / 99 * T * 2.1)), e: 2 },
    ...Array.from({ length: 9 }, (_, i): Trait => { const a = .62 + i * .6; return { l: [.93, .78, .62, .5].map((k, n) => spire(a + n * .13, k)), e: 1 }; }),
    { l: [spire(0), spire(-.12, .8), spire(-.1, .58), spire(0, .36)], e: 1.8, d: true },
  ],
};

const TAILLE = 31, C = TAILLE >> 1, PAS = 16, hasard = (x: number, y: number) => { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s); };
/** la main qui dévie, sur une longueur de six px, -1..1 */
const devie = (x: number, y: number, g: number) => { const u = x / 6, v = y / 6, i = Math.floor(u), j = Math.floor(v), a = lisse(u - i), b = lisse(v - j), h = (p: number, q: number) => hasard(p + g, q - g); return 2 * ((h(i, j) * (1 - a) + h(i + 1, j) * a) * (1 - b) + (h(i, j + 1) * (1 - a) + h(i + 1, j + 1) * a) * b) - 1; }, lisse = (k: number) => k * k * (3 - 2 * k);
interface Forme { /** creux de chaque pixel, 0..1 */ creux: Float32Array; /** à quel moment l'encre l'atteint, 0..1 */ quand: Float32Array }
const formes = new Map<string, Forme>();
function forme(m: Motif, e: number): Forme {
  const deja = formes.get(`${m}|${e}`); if (deja) return deja; const creux = new Float32Array(TAILLE * TAILLE), quand = new Float32Array(TAILLE * TAILLE).fill(1e9), file: number[] = [];
  const loin = (x: number, z: number, l: [number, number][]) => { let b = 1e9; for (let i = 1; i < l.length; i++) { const [ax, az] = l[i - 1]!, [bx, bz] = l[i]!, ex = bx - ax, ez = bz - az, u = Math.max(0, Math.min(1, ((x - ax) * ex + (z - az) * ez) / (ex * ex + ez * ez || 1))); b = Math.min(b, Math.hypot(x - ax - ex * u, z - az - ez * u)); } return b; };
  for (let y = 0; y < TAILLE; y++) for (let x = 0; x < TAILLE; x++) {
    let p = 0, d = false; for (const t of MOTIFS[m]) { const k = Math.max(0, Math.min(1, Math.max(1, t.e * Math.sqrt(e)) / 2 + .55 - e * loin((x - C) / e + .9 * devie(x, y, 3), (C - y) / e + .9 * devie(x, y, 11), t.l))) * (t.e < 1.2 ? .62 : 1); if (k > p) p = k; if (t.d && k > .5) d = true; }
    // des siècles : le trait s'émousse par endroits, sans que le dessin se perde
    const use = .2 * hasard(x >> 1, y >> 1) + .34 * Math.max(0, devie(x, y, 23)) + .1 * hasard(x + 9, y); p = p > .4 ? Math.max(.3, p - use) : 0; creux[y * TAILLE + x] = p; if (d) { quand[y * TAILLE + x] = 0; file.push(y * TAILLE + x); }
  }
  // l'encre court dans le trait ; la pierre pleine, elle la passe à peine
  while (file.length) { const i = file.shift()!, x = i % TAILLE, y = (i / TAILLE) | 0; for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, 1], [1, -1], [-1, -1]] as const) { const X = x + dx, Y = y + dy; if (X < 0 || Y < 0 || X >= TAILLE || Y >= TAILLE) continue; const j = Y * TAILLE + X, q = quand[i]! + Math.hypot(dx, dy) * (creux[j]! >= .3 ? 1 : 3); if (q < quand[j]! - 1e-6) { quand[j] = q; file.push(j); } } }
  let fin = 1; for (let i = 0; i < quand.length; i++) if (creux[i]! >= .3) fin = Math.max(fin, quand[i]!); for (let i = 0; i < quand.length; i++) quand[i] = Math.min(1, quand[i]! / fin); const f = { creux, quand }; formes.set(`${m}|${e}`, f); return f;
}

const images = new Map<string, Frame>();
/**
 * La gravure en train de passer d'un état à l'autre, `n` seizièmes. Ce n'est pas une couleur, c'est ce qu'elle fait au mur : albedo R = combien il en reste (128 : tel quel), G = encre, B = comblé ; geo = de combien la surface penche ; mat R = lueur turquoise.
 */
export function imageGravure(m: Motif, de: EtatGravure, vers: EtatGravure, n: number, e = 1): Frame {
  if (n <= 0) { n = PAS; vers = de; } if (n >= PAS) de = vers; const cle = `${m}${de}${vers}${n}|${e}`, deja = images.get(cle); if (deja) return deja;
  const px = () => ({ w: TAILLE, h: TAILLE, data: new Uint8ClampedArray(TAILLE * TAILLE * 4) }), s = { albedo: px(), geo: px(), mat: px() }, { creux, quand } = forme(m, e), k = n / PAS, p = (x: number, y: number) => x < 0 || y < 0 || x >= TAILLE || y >= TAILLE ? 0 : creux[y * TAILLE + x]!;
  for (let y = 0; y < TAILLE; y++) for (let x = 0; x < TAILLE; x++) {
    const i = y * TAILLE + x, c = creux[i]!, trait = c >= .3, bord = !trait && Math.max(p(x - 1, y), p(x, y - 1)) >= .3; if (!trait && !bord) continue;
    const t = quand[i]!, passe = de === vers || t <= k, etat = passe ? vers : de, front = de !== vers && vers === 'encre' && passe && k - t < .13 && n < PAS, q = i * 4;
    const gx = (p(x + 1, y) - p(x - 1, y)) * .4, gz = (p(x, y - 1) - p(x, y + 1)) * .4, relief = bord ? 0 : etat === 'creuse' ? 1 : etat === 'encre' ? .25 : .12;
    // l'oeil croit toujours que la lumière tombe : l'ombre se loge sous l'arête du haut, le fond remonte vers le bas, et la lèvre du bas, polie par les mains, accroche la lumière. À l'envers, on lirait un trait en relief
    const haut = p(x, y - 1) < .3 || p(x - 1, y) < .3, bas = p(x, y + 1) < .3 || p(x + 1, y) < .3, fond = haut && !bas ? .3 : bas && !haut ? .7 : haut ? .48 : .42;
    const reste = etat === 'comblee' ? 1 : trait ? 1 - (1 - fond) * Math.min(1, .3 + .95 * c) : 1.5 + .25 * hasard(x, y), encre = etat === 'encre' && trait ? .6 + .4 * Math.min(1, c * 1.3) : 0, comble = etat === 'comblee' && trait ? .45 + .4 * c : 0, lueur = front && trait ? .85 : etat === 'encre' && bord ? .1 : 0;
    s.albedo.data.set([reste * 128, encre * 255, comble * 255, 255], q); s.geo.data.set([128 + 127 * gx * relief, 128 + 127 * gz * relief, 0, 255], q); s.mat.data.set([lueur * 255, 0, 0, 255], q);
  }
  const f: Frame = { surface: s, ax: C, ay: C }; images.set(cle, f); return f;
}

/** s : l'encre entre, elle sèche, elle se retire, un trait comblé se rouvre */
const DUREE = { entre: 1.3, seche: 2.6, retire: 1.1, rouvre: 2.6 };
interface Une { at: GravureAt; ids: Set<string>; etat: EtatGravure; de: EtatGravure; k: number; s: DrawSprite }

export class Gravures {
  readonly sprites: DrawSprite[] = []; private toutes = new Map<string, Une>(); private pose = false;
  /** Le motif montré ; seule la planche de choix en change. */
  motif: Motif = MOTIF;
  constructor(private w: GameWorld) {}
  enter() { this.toutes.clear(); this.sprites.length = 0; this.pose = false; }
  /** Pour les essais : l'état de la gravure de ce souvenir, ou null si aucun mur n'en porte. */
  etat(id: string): EtatGravure | null { return this.de(id)?.etat ?? null; }
  de(id: string): Readonly<Une> | null { for (const q of this.toutes.values()) if (q.ids.has(id)) return q; return null; }
  update(dt: number) {
    const w = this.w, l = w.level, joue = w.echoId; for (const at of l.gravures ?? []) this.creuser(at); for (const e of l.echoes) if (e.gravure) this.creuser(e.gravure).ids.add(e.id);
    for (const q of this.toutes.values()) {
      const vu = (id: string) => !!w.flags['echo_' + id], la = l.echoes.filter(e => q.ids.has(e.id)), reste = la.filter(e => !vu(e.id));
      // un souvenir hors de portée pour l'instant ne referme rien ; un trait comblé ne se rouvre que pour un souvenir qu'on peut vraiment réveiller
      const but: EtatGravure = joue && q.ids.has(joue) && !vu(joue) ? 'encre' : reste.some(e => e.r > 0) ? 'creuse' : reste.length && q.etat !== 'comblee' ? 'creuse' : 'comblee';
      if (!this.pose) { q.etat = q.de = reste.length && !joue && !reste.some(e => e.r > 0) ? 'comblee' : but; q.k = 1; } else if (but !== q.etat && (q.k >= 1 || q.etat === 'encre')) { q.k = q.k < 1 && but === q.de ? 1 - q.k : 0; q.de = q.etat; q.etat = but; }
      if (q.k < 1) q.k = Math.min(1, q.k + dt / (q.etat === 'encre' ? DUREE.entre : q.etat === 'comblee' ? DUREE.seche : q.de === 'encre' ? DUREE.retire : DUREE.rouvre));
      // l'encre qui se retire repart par où elle est entrée
      const recule = q.etat === 'creuse' && q.de === 'encre'; q.s.frame = recule ? imageGravure(this.motif, 'creuse', 'encre', Math.round((1 - q.k) * PAS), q.at.e) : imageGravure(this.motif, q.de, q.etat, Math.round(q.k * PAS), q.at.e);
    }
    this.pose = true;
  }
  private creuser(at: GravureAt): Une {
    const cle = `${at.x},${at.y},${at.z}`; let q = this.toutes.get(cle); if (q) return q;
    q = { at, ids: new Set(), etat: 'comblee', de: 'comblee', k: 1, s: { frame: imageGravure(this.motif, 'comblee', 'comblee', PAS, at.e), x: at.x, y: at.y, z: at.z, mur: true, creux: true } }; this.toutes.set(cle, q); this.sprites.push(q.s); return q;
  }
}
