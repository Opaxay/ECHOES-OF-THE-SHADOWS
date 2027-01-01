/**
 * LA FRESQUE DE L'ACCUEIL. Quelqu'un a peint ces scènes sur le mur, il y a longtemps ; la lanterne les fait sortir de la brique, des pieds vers le haut, une par ligne du menu.
 * Le mur ne bouge pas : ses éclats et ses joints restent où ils sont, et c'est la peinture qui passe dessous. Une seule image, recomposée quand une pose change, éclairée par le moteur comme le reste du mur.
 * Cuisson : tools/fresque/cuire.ts. Pose au pixel : fresque.compo.ts.
 */
import { type DrawSprite, type Frame, type Particle, type Pixels } from '../core/types';
import { ACCUEIL_GEO as G } from '../levels/accueil.room';
import type { Acte } from './accueil';
import { type Carton, chemin, type Morceau, type Mur, PAN, PASSANT, pose, rangees } from './fresque.compo';
import { Lecture, relire, type Suite } from './fresque.suite';
import { clamp, hash, smooth } from './gfx';

/** ce que l'accueil sait à cet instant */
export interface Etat { /** la flamme, 0..1 */ feu: number; /** chapitres déjà ouverts */ ouverts: number; /** chapitre désigné */ choix: number | null; /** « réduire les flashs » */ sobre: boolean; depart: { vers: 'new' | 'continue' | 'quit' | 'nuit'; t: number } | null }
interface Planche { carton: Carton; mur: Mur; suites: Suite[] }

const N = PAN.w * PAN.h, HAUT = G.wallY - PAN.y;
/** secondes : la première sort de la pierre ; ensuite l'une remplace l'autre, brique par brique, dans un seul mouvement. `FRAIS` : épaisseur du front encore chaud, en rangs */
const SORT = 1, CHANGE = .62, FRAIS = 34;
/** l'or scintille à ce rythme, images par seconde : comme tout ce qui bouge ici, un diviseur de 60 */
export const ECLATS = 30;

// ── les suites cuites : lues pendant que la vue descend, sans que rien ne les attende ──
let chargee: Promise<Planche | null> | null = null, planche: Planche | null = null;
/** à part, pour que les essais l'ouvrent sans navigateur */
export function ouvrir(f: Pixels, m: Pixels, carton: Carton): Planche {
  const mur: Mur = { ton: new Uint8Array(N), ecaille: new Uint8Array(N), rang: new Uint8Array(N), nx: new Int8Array(N), nz: new Int8Array(N) };
  for (let i = 0; i < N; i++) { const q = i * 4, p = (i + N) * 4; mur.ton[i] = m.data[q]! >> 5; mur.ecaille[i] = m.data[q + 1]!; mur.rang[i] = m.data[q + 2]!; mur.nx[i] = m.data[p]! - 128; mur.nz[i] = m.data[p + 1]! - 128; }
  const o = new Uint8Array(f.w * f.h * 3); for (let i = 0, q = 0; q < o.length; i += 4) { o[q++] = f.data[i]!; o[q++] = f.data[i + 1]!; o[q++] = f.data[i + 2]!; }
  return (planche = { carton, mur, suites: relire(o, carton.filets, carton.suites) });
}
async function lire(nom: string): Promise<Pixels> {
  const r = await fetch(`${import.meta.env.BASE_URL}art/fresque/${nom}`); if (!r.ok) throw new Error(`fresque introuvable : ${nom}`);
  const b = await createImageBitmap(await r.blob(), { premultiplyAlpha: 'none', colorSpaceConversion: 'none' }), c = new OffscreenCanvas(b.width, b.height).getContext('2d', { willReadFrequently: true })!; c.drawImage(b, 0, 0); b.close(); const d = c.getImageData(0, 0, c.canvas.width, c.canvas.height); return { w: d.width, h: d.height, data: d.data };
}
const charger = () => chargee ??= Promise.all([lire('fresque.png'), lire('mur.png'), fetch(`${import.meta.env.BASE_URL}art/fresque/fresque.json`).then(r => r.json() as Promise<Carton>)]).then(([f, m, c]) => ouvrir(f, m, c), () => { chargee = null; return null; }); // hors ligne : le mur reste nu, le menu marche

/** Une scène en train de sortir, ou sortie : ses pigments, tels que ses poses les mettent à cet instant. */
class Couche {
  readonly c = new Uint8Array(N); readonly g = new Uint8Array(N); /** rang de la niche, plus un */ readonly zone: Uint8Array | null;
  /** 0..1 : jusqu'où elle est sortie */ front = 0; private readonly fond = { c: new Uint8Array(N), g: new Uint8Array(N) };
  private readonly morceaux: (Morceau & { l: Lecture; x: number; y: number })[] = []; private neuf = true;
  /** le temps des boucles ; `geste` : depuis quand celui du départ se joue, -1 pas encore */
  private tour = 0; private geste = -1; private cible: [number, number] | null = null; private vite = 1; /** ce qui vient de toucher le sol : sa force, sinon 0 */ choc = 0;
  constructor(private readonly p: Planche, readonly acte: Acte, readonly n: number, readonly duree: number) {
    const s = p.carton.scenes[acte], F = this.fond; this.zone = s ? null : new Uint8Array(N); const fixe = (id: number, x = 0, y = 0, niche = 0) => { const l = new Lecture(p.suites[id]!); l.va(0); this.coller(l, x, y, F.c, F.g, niche); }, vivent = (L: Morceau[], x = 0, y = 0) => { for (const m of L) this.morceaux.push({ ...m, l: new Lecture(p.suites[m.suite]!), x: x + (m.de?.[0] ?? 0), y: y + (m.de?.[1] ?? 0) }); };
    if (s) { fixe(s.fond); vivent(s.parties); } else { rangees(n).forEach((r, i) => { const q = p.carton.niches[r.nom]!; fixe(q.fond, r.x, r.y, i + 1); vivent(q.vie, r.x, r.y); }); vivent(p.carton.dessus[n - 1]!); }
  }
  /** pose une suite telle qu'elle est ; une niche marque la place qu'elle prend, et ce qui vit dedans la garde */
  private coller(l: Lecture, dx: number, dy: number, c: Uint8Array, g: Uint8Array, niche = 0) {
    const { w, h } = l.s, X = l.s.x + dx, Y = l.s.y + dy, i0 = Math.max(0, -X), i1 = Math.min(w, PAN.w - X); for (let j = Math.max(0, -Y); j < h && Y + j < PAN.h; j++) for (let q = j * w + i0, fin = j * w + i1, o = (Y + j) * PAN.w + X + i0; q < fin; q++, o++) { const v = l.c[q]!; if (v) { c[o] = v; g[o] = l.g[q]!; if (niche) this.zone![o] = niche; } }
  }
  /** vrai si l'image a changé */
  avance(dt: number, d: Etat['depart']): boolean {
    if (d?.vers === this.acte && this.geste < 0) { // la boucle va d'abord, par le plus court, là où le geste commence
      if (!this.cible) { const r = this.p.carton.scenes[this.acte]?.raccords; this.cible = [this.tour, 0]; if (r) { const pres = r.a.map(([s, g]): [number, number] => [s + Math.round((this.tour - s) / r.tour) * r.tour, g]); this.cible = pres.reduce((a, b) => Math.abs(b[0] - this.tour) < Math.abs(a[0] - this.tour) ? b : a); } this.vite = Math.max(1, Math.abs(this.cible[0] - this.tour) / (this.p.carton.scenes[this.acte]?.raccords?.en ?? .4)); }
      const reste = this.cible[0] - this.tour, s = dt * this.vite; if (Math.abs(reste) <= s) { this.tour = this.cible[0]; this.geste = this.cible[1]; } else this.tour += Math.sign(reste) * s;
    } else { this.tour += dt; if (this.geste >= 0) { const g = this.geste; this.geste += dt; this.choc = this.p.carton.scenes[this.acte]?.chocs?.find(([s]) => g < s && s <= this.geste)?.[1] ?? 0; } }
    const pris = this.geste >= 0, liste: Lecture[] = [], M = this.morceaux; let change = this.neuf; this.neuf = false;
    for (const m of M) {
      const L = m.l.s.n, vu = pris ? m.geste || !m.cede : !m.geste; if (!vu) continue;
      const n = m.geste ? Math.min(L - 1, Math.floor(this.geste * m.ips + .01)) : ((Math.floor(this.tour * m.ips + .01) % L) + L) % L; if (m.l.va(n)) change = true; liste.push(m.l);
    }
    if (!change) return false;
    this.c.set(this.fond.c); this.g.set(this.fond.g); for (const m of M) if (liste.includes(m.l)) this.coller(m.l, m.x, m.y, this.c, this.g); return true;
  }
}

export class Fresque {
  private readonly image: Frame & { vif: number }; private couches: Couche[] = []; private voulu: Acte | null = null; private n = 0; private time = 0; private tic = -1; private frais = true;
  /** ce que chaque pixel du mur montre déjà : pigment, or, clarté, chaleur ; seul ce qui change se repose */ private readonly su = new Uint32Array(N);
  /** clarté de chaque niche ; celui qui passe : son chemin, px, et 0..1 s'il est là */
  private readonly clarte = new Float32Array(7).fill(1); private passant: { t: number; k: number; part: boolean; vu: number; l: Lecture | null } | null = null; private sobre = false;
  constructor() {
    const px = (): Pixels => ({ w: PAN.w, h: PAN.h, data: new Uint8ClampedArray(N * 4) }); this.image = { surface: { albedo: px(), geo: px(), mat: px() }, ax: 0, ay: HAUT, vif: 0 };
    if (!planche && typeof createImageBitmap === 'function' && typeof OffscreenCanvas === 'function') void charger();
  }
  reset() { this.couches = []; this.voulu = null; this.passant = null; this.clarte.fill(1); this.frais = true; }
  /** la ligne du menu qui est allumée */
  montrer(a: Acte) { this.voulu = a; }
  /** Personne ne touche à rien : quelqu'un d'autre passe, peint lui aussi. Devant la dernière lampe, et parmi ceux qui saluent, il y est déjà. */
  passer() { if (this.voulu !== 'quit' && this.voulu !== 'credits') this.passant = { t: 0, k: 0, part: false, vu: -1, l: null }; }
  /** la balle qu'on vient d'entendre : sa force, sinon 0 */
  get choc() { return this.couches.reduce((k, q) => Math.max(k, q.choc), 0); }
  get passe() { return this.passant !== null; }
  /** il s'efface */
  laisser() { if (this.passant) this.passant.part = true; }
  /** de quoi vérifier, sans regarder : pixels peints à cet instant */
  get peints() { const a = this.image.surface.albedo.data; let n = 0; for (let i = 3; i < a.length; i += 4) if (a[i]) n++; return n; }

  update(dt: number, e: Etat) {
    const p = planche; this.time += dt; if (!p) return; let refaire = this.frais; this.frais = false; this.sobre = e.sobre; const d = e.depart, C = this.couches;
    const n = this.voulu === 'chapters' ? Math.max(1, Math.min(7, e.ouverts)) : 0, haut = C[C.length - 1];
    if (this.voulu && e.feu > .35 && !d && (haut?.acte !== this.voulu || this.n !== n)) { C.push(new Couche(p, this.voulu, n, haut ? CHANGE : SORT)); this.n = n; }
    for (const q of C) { if (q.front < 1) { q.front = Math.min(1, q.front + dt / q.duree); refaire = true; } if (q.avance(dt, d)) refaire = true; }
    // ce qu'une autre a fini de recouvrir n'est plus nulle part
    for (let i = C.length - 1; i > 0; i--) if (C[i]!.front >= 1) { C.splice(0, i); break; }
    for (let i = 0; i < this.clarte.length; i++) { const but = e.choix === null || e.choix === i ? 1 : .4, v = this.clarte[i]!; if (v !== but) { this.clarte[i] = Math.abs(but - v) < .01 ? but : v + (but - v) * Math.min(1, dt * 9); refaire = true; } }
    const w = this.passant; if (w) { w.k = clamp(w.k + (w.part ? -dt / .45 : dt / .8)); w.t += dt; w.vu = Math.floor(w.t * PASSANT.ips + .01); if ((w.part && w.k <= 0) || chemin(w.vu)[0] > PAN.w + 70) this.passant = null; refaire = true; }
    const tic = Math.floor(this.time * ECLATS + .01); if (tic !== this.tic) { this.tic = tic; refaire = true; } if (refaire && C.length) this.composer(p, e.feu * (d?.vers === 'quit' && d.t >= .5 ? 0 : 1), d ? d.t : 0);
  }

  private composer(p: Planche, feu: number, parti: number) {
    const { mur } = p, C = this.couches, s = this.image.surface, a = s.albedo.data, w = this.passant, X = w ? chemin(w.vu)[0] - 34 : 0, T = Math.floor(this.time * ECLATS + .01) / ECLATS, or = new Float32Array(256), su = this.su, haut = C.length - 1, seule = C[haut]!.front >= 1 ? C[haut]! : null; let change = false;
    // la feuille d'or ne brille jamais partout à la fois : l'éclat court dessus
    for (let g = 0; g < 256; g++) or[g] = feu * (this.sobre ? .3 : .14 + .8 * (.5 + .5 * Math.sin(T * 1.7 + g / 256 * Math.PI * 2)) ** 7) + Math.min(.3, parti * .3) * feu;
    for (let i = 0, y = 0; y < PAN.h; y++) for (let x = 0; x < PAN.w; x++, i++) {
      let q = seule, f = 0; if (!q) for (let k = haut; k >= 0; k--) { f = C[k]!.front * (256 + FRAIS) - mur.rang[i]!; if (f > 0) { q = C[k]!; break; } }
      const v = q ? q.c[i]! : 0; if (!v) { if (su[i]) { su[i] = 0; a[i * 4 + 3] = 0; change = true; } continue; } const c = v & 31; let o = c >= 24 ? or[q!.g[i]!]! : 0; if (w && o) o *= 1 - .8 * w.k * Math.exp(-(((x - X) / 30) ** 2));
      const z = q!.zone?.[i], k = z ? this.clarte[z - 1]! : 1, K = Math.round(k * 63), O = Math.min(63, Math.round(o * k * 48)), F = q!.front < 1 && f < FRAIS ? Math.round((1 - f / FRAIS) * feu * (this.sobre ? .25 : 1) * 63) : 0, n = v | O << 8 | K << 14 | F << 20;
      if (su[i] === n) continue; su[i] = n; change = true; pose(s, i, mur, i, HAUT - y, c, v >> 5, O / 48, F / 63, K / 63);
    }
    if (w) { // il sort de la peinture par un bord, y rentre par l'autre
      const l = w.l ??= new Lecture(p.suites[p.carton.passant]!), m = l.s, x0 = X - PASSANT.x + m.x, y0 = PASSANT.sol - PASSANT.y + m.y; l.va(w.vu % m.n); change = true;
      for (let j = 0; j < m.h; j++) for (let i = 0; i < m.w; i++) { const v = l.c[j * m.w + i]!, x = x0 + i, y = y0 + j; if (!v || x < 0 || x >= PAN.w || y < 0 || y >= PAN.h) continue; const o = y * PAN.w + x, la = w.k * smooth(0, PASSANT.bord, x) * smooth(PAN.w, PAN.w - PASSANT.bord, x); if (((mur.ecaille[o]! * 7 + mur.rang[o]! * 13) & 255) / 256 < la) { pose(s, o, mur, o, HAUT - y, v & 31, v >> 5, (v & 31) >= 24 ? .25 * feu : 0, 0, 1); su[o] = 0xffffffff; } }
    }
    if (change) this.image.vif++;
  }

  get sprites(): DrawSprite[] { return this.couches.length ? [{ frame: this.image, x: PAN.x, y: G.wallY, mur: true }] : []; }
  /** la poussière de pigment que le front fait tomber, le long des briques qu'il vient de rendre */
  poussieres(feu: number): Particle[] {
    const out: Particle[] = []; for (const q of this.couches) if (q.front < 1) for (let i = 0; i < 22; i++) { const ne = hash(i, 11) * .8, age = (q.front - ne) * q.duree; if (age < 0 || age > .42) continue; const x = PAN.x + 24 + hash(i, 12) * (PAN.w - 48), z = 14 + ne * 150 + 6 * hash(i, 13) - 70 * age * age; if (z < 3 || G.wallY - z < PAN.y - 4) continue; out.push({ x: x + (hash(i, 14) - .5) * 20 * age, y: G.wallY + 2 + 4 * hash(i, 15), z, size: 1, color: i % 3 ? [1, .72, .36] : [1, .42, .22], alpha: (1 - age / .42) * .8 * feu * (this.sobre ? .4 : 1), glow: .5 }); } return out;
  }
}
