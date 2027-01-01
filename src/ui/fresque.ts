/**
 * LA FRESQUE DE L'ACCUEIL. Quelqu'un a peint ces scènes sur le mur, il y a longtemps ; la lanterne les fait sortir de la brique, des pieds vers le haut, une par ligne du menu.
 * Le mur ne bouge pas : ses éclats et ses joints restent où ils sont, et c'est la peinture qui passe dessous. Une seule image, recomposée quand une pose change, éclairée par le moteur comme le reste du mur.
 * Cuisson : tools/fresque/cuire.ts. Pose au pixel : fresque.compo.ts.
 */
import { type DrawSprite, type Frame, type Particle, type Pixels } from '../core/types';
import { ACCUEIL_GEO as G } from '../levels/accueil.room';
import type { Acte } from './accueil';
import { type Carton, type Mur, PAN, pose, type Pose, rangees } from './fresque.compo';
import { clamp, hash, smooth } from './gfx';

/** ce que l'accueil sait à cet instant */
export interface Etat { /** la flamme, 0..1 */ feu: number; /** chapitres déjà ouverts */ ouverts: number; /** chapitre désigné */ choix: number | null; /** « réduire les flashs » */ sobre: boolean; depart: { vers: 'new' | 'continue' | 'quit' | 'nuit'; t: number } | null }
interface Image { w: number; h: number; c: Uint8Array; g: Uint8Array }
interface Planche { carton: Carton; mur: Mur; images: Image[] }

const N = PAN.w * PAN.h, HAUT = G.wallY - PAN.y;
/** secondes : la première sort de la pierre ; ensuite l'une remplace l'autre, brique par brique, dans un seul mouvement. `FRAIS` : épaisseur du front encore chaud, en rangs */
const SORT = 1, CHANGE = .62, FRAIS = 34;
/** Le chien rentre : il finit son battement de queue, se lève, puis trotte jusqu'à la porte, une pose tous les 4 px ; passé le montant il n'est plus là. */
const CHIEN = { leve: .34, pas: 4, vitesse: 118, montant: 181, queue: 4 };
/** ceux dont le geste du départ prend la place */
const REMPLACES = new Set(['chien', 'queue', 'volant', 'geant']);
/** L'homme à la cloche traverse le mur, une pose tous les 2 px : ses pieds ne glissent pas. */
const PASSANT = { pas: 2, vitesse: 15, sol: 153, x: 60, y: 112, bord: 46 };
/** l'or scintille à ce rythme, images par seconde */
const ECLATS = 15;

// ── les images cuites : lues pendant que la vue descend, sans que rien ne les attende ──
let chargee: Promise<Planche | null> | null = null, planche: Planche | null = null;
/** à part, pour que les essais l'ouvrent sans navigateur */
export function ouvrir(f: Pixels, m: Pixels, carton: Carton): Planche {
  const mur: Mur = { ton: new Uint8Array(N), ecaille: new Uint8Array(N), rang: new Uint8Array(N), nx: new Int8Array(N), nz: new Int8Array(N) };
  for (let i = 0; i < N; i++) { const q = i * 4, p = (i + N) * 4; mur.ton[i] = m.data[q]! >> 5; mur.ecaille[i] = m.data[q + 1]!; mur.rang[i] = m.data[q + 2]!; mur.nx[i] = m.data[p]! - 128; mur.nz[i] = m.data[p + 1]! - 128; }
  const images = carton.images.map(([x, y, w, h]) => { const c = new Uint8Array(w * h), g = new Uint8Array(w * h); for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const q = ((y + j) * f.w + x + i) * 4; c[j * w + i] = f.data[q]!; g[j * w + i] = f.data[q + 1]!; } return { w, h, c, g }; });
  return (planche = { carton, mur, images });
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
  private readonly morceaux: { nom: string; ips: number; geste: boolean; poses: Pose[]; x: number; y: number; niche: number }[]; private vu = '';
  /** le temps des boucles ; `geste` : depuis quand celui du départ se joue, -1 pas encore */
  private tour = 0; private geste = -1; private cible = -1; private vite = 1;
  constructor(private readonly p: Planche, readonly acte: Acte, readonly n: number, readonly duree: number) {
    const s = p.carton.scenes[acte]; this.zone = s ? null : new Uint8Array(N); if (s) this.coller(s.fond, 0, 0, this.fond.c, this.fond.g);
    this.morceaux = s ? s.parties.map(q => ({ ...q, geste: !!q.geste, x: 0, y: 0, niche: 0 })) : rangees(n).map((r, i) => ({ ...p.carton.niches[r.nom]!, nom: r.nom, geste: false, x: r.x, y: r.y, niche: i + 1 }));
  }
  private coller([id, x, y]: Pose, dx: number, dy: number, c: Uint8Array, g: Uint8Array, droite: number = PAN.w, niche = 0) {
    const m = this.p.images[id]!, X = x + dx, Y = y + dy; for (let j = Math.max(0, -Y); j < m.h && Y + j < PAN.h; j++) for (let i = Math.max(0, -X), o = (Y + j) * PAN.w + X + i; i < m.w && X + i < droite; i++, o++) { const v = m.c[j * m.w + i]!; if (v) { c[o] = v; g[o] = m.g[j * m.w + i]!; if (niche) this.zone![o] = niche; } }
  }
  /** vrai si l'image a changé */
  avance(dt: number, d: Etat['depart']): boolean {
    const M = this.morceaux;
    if (d?.vers === this.acte && this.geste < 0) { // la boucle revient d'abord, par le plus court, là où le geste commence
      if (this.cible < 0) { const b = M.find(m => m.nom === 'chien' || m.nom === 'volant'), n = b ? (b.nom === 'chien' ? CHIEN.queue : b.poses.length) / b.ips : 0; this.cible = n ? Math.round(this.tour / n) * n : this.tour; this.vite = Math.max(1, Math.abs(this.cible - this.tour) / .4); }
      const reste = this.cible - this.tour, s = dt * this.vite; if (Math.abs(reste) <= s) { this.tour = this.cible; this.geste = 0; } else this.tour += Math.sign(reste) * s;
    } else { this.tour += dt; if (this.geste >= 0) this.geste += dt; }
    const pris = this.geste >= 0, k: string[] = [], liste: (() => void)[] = [];
    for (const [i, m] of M.entries()) {
      let n = -1, dx = 0, droite: number = PAN.w; const boucle = Math.floor(this.tour * m.ips + 1e-6) % m.poses.length;
      if (!pris) { if (!m.geste) n = boucle; }
      else if (m.nom === 'leve') { if (this.geste < CHIEN.leve) n = Math.min(m.poses.length - 1, Math.floor(this.geste / CHIEN.leve * m.poses.length)); }
      else if (m.nom === 'trotte') { const q = this.geste - CHIEN.leve; if (q >= 0) { const pas = Math.floor(CHIEN.vitesse * (q < .3 ? q * q / .6 : q - .15) / CHIEN.pas); dx = pas * CHIEN.pas; n = (pas + 3) % m.poses.length; droite = CHIEN.montant; } }
      else if (m.geste) n = Math.min(m.poses.length - 1, Math.floor(this.geste * m.ips));
      else if (!REMPLACES.has(m.nom)) n = boucle;
      if (n < 0) continue; k.push(`${i}.${m.poses[n]![0]}.${dx}`); liste.push(() => { this.coller(m.poses[n]!, m.x + dx, m.y, this.c, this.g, droite, m.niche); });
    }
    const cle = k.join(); if (cle === this.vu) return false; this.vu = cle; this.c.set(this.fond.c); this.g.set(this.fond.g); for (const f of liste) f(); return true;
  }
}

export class Fresque {
  private readonly image: Frame & { vif: number }; private couches: Couche[] = []; private voulu: Acte | null = null; private n = 0; private time = 0; private tic = -1; private frais = true;
  /** clarté de chaque niche ; celui qui passe : son chemin, px, et 0..1 s'il est là */
  private readonly clarte = new Float32Array(7).fill(1); private passant: { d: number; k: number; part: boolean; vu: number } | null = null; private sobre = false;
  constructor() {
    const px = (): Pixels => ({ w: PAN.w, h: PAN.h, data: new Uint8ClampedArray(N * 4) }); this.image = { surface: { albedo: px(), geo: px(), mat: px() }, ax: 0, ay: HAUT, vif: 0 };
    if (!planche && typeof createImageBitmap === 'function' && typeof OffscreenCanvas === 'function') void charger();
  }
  reset() { this.couches = []; this.voulu = null; this.passant = null; this.clarte.fill(1); this.frais = true; }
  /** la ligne du menu qui est allumée */
  montrer(a: Acte) { this.voulu = a; }
  /** Personne ne touche à rien : quelqu'un d'autre passe, peint lui aussi. Devant la dernière lampe, il y est déjà. */
  passer() { if (this.voulu !== 'quit') this.passant = { d: 0, k: 0, part: false, vu: -1 }; }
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
    const w = this.passant; if (w) { w.k = clamp(w.k + (w.part ? -dt / .45 : dt / .8)); w.d += dt * PASSANT.vitesse; if ((w.part && w.k <= 0) || w.d > PAN.w + 70) this.passant = null; const pas = Math.floor(w.d / PASSANT.pas); if (pas !== w.vu || w.k < 1) { w.vu = pas; refaire = true; } }
    const tic = Math.floor(this.time * ECLATS); if (tic !== this.tic) { this.tic = tic; refaire = true; } if (refaire && C.length) this.composer(p, e.feu * (d?.vers === 'quit' && d.t >= .5 ? 0 : 1), d ? d.t : 0);
  }

  private composer(p: Planche, feu: number, parti: number) {
    const { mur } = p, C = this.couches, s = this.image.surface, a = s.albedo.data, w = this.passant, X = w ? w.d - 34 : 0, T = Math.floor(this.time * ECLATS) / ECLATS, or = new Float32Array(256);
    // la feuille d'or ne brille jamais partout à la fois : l'éclat court dessus
    for (let g = 0; g < 256; g++) or[g] = feu * (this.sobre ? .3 : .14 + .8 * (.5 + .5 * Math.sin(T * 1.7 + g / 256 * Math.PI * 2)) ** 7) + Math.min(.3, parti * .3) * feu;
    for (let i = 0, y = 0; y < PAN.h; y++) for (let x = 0; x < PAN.w; x++, i++) {
      let q: Couche | null = null, f = 0; for (let k = C.length - 1; k >= 0; k--) { f = C[k]!.front * (256 + FRAIS) - mur.rang[i]!; if (f > 0) { q = C[k]!; break; } }
      const v = q ? q.c[i]! : 0; if (!v) { a[i * 4 + 3] = 0; continue; } const c = v & 31; let o = c >= 24 ? or[q!.g[i]!]! : 0; if (w && o) o *= 1 - .8 * w.k * Math.exp(-(((x - X) / 30) ** 2));
      const z = q!.zone?.[i], k = z ? this.clarte[z - 1]! : 1; pose(s, i, mur, i, HAUT - y, c, v >> 5, o * k, q!.front < 1 ? Math.max(0, 1 - f / FRAIS) * feu * (this.sobre ? .25 : 1) : 0, k);
    }
    if (w) { // il sort de la peinture par un bord, y rentre par l'autre
      const P = p.carton.passant, [id, mx, my] = P[Math.floor(w.d / PASSANT.pas) % P.length]!, m = p.images[id]!, x0 = Math.floor(w.d / PASSANT.pas) * PASSANT.pas - 34 - PASSANT.x + mx, y0 = PASSANT.sol - PASSANT.y + my;
      for (let j = 0; j < m.h; j++) for (let i = 0; i < m.w; i++) { const v = m.c[j * m.w + i]!, x = x0 + i, y = y0 + j; if (!v || x < 0 || x >= PAN.w || y < 0 || y >= PAN.h) continue; const o = y * PAN.w + x, la = w.k * smooth(0, PASSANT.bord, x) * smooth(PAN.w, PAN.w - PASSANT.bord, x); if (((mur.ecaille[o]! * 7 + mur.rang[o]! * 13) & 255) / 256 < la) pose(s, o, mur, o, HAUT - y, v & 31, v >> 5, (v & 31) >= 24 ? .25 * feu : 0, 0, 1); }
    }
    this.image.vif++;
  }

  get sprites(): DrawSprite[] { return this.couches.length ? [{ frame: this.image, x: PAN.x, y: G.wallY, mur: true }] : []; }
  /** la poussière de pigment que le front fait tomber, le long des briques qu'il vient de rendre */
  poussieres(feu: number): Particle[] {
    const out: Particle[] = []; for (const q of this.couches) if (q.front < 1) for (let i = 0; i < 22; i++) { const ne = hash(i, 11) * .8, age = (q.front - ne) * q.duree; if (age < 0 || age > .42) continue; const x = PAN.x + 24 + hash(i, 12) * (PAN.w - 48), z = 14 + ne * 150 + 6 * hash(i, 13) - 70 * age * age; if (z < 3 || G.wallY - z < PAN.y - 4) continue; out.push({ x: x + (hash(i, 14) - .5) * 20 * age, y: G.wallY + 2 + 4 * hash(i, 15), z, size: 1, color: i % 3 ? [1, .72, .36] : [1, .42, .22], alpha: (1 - age / .42) * .8 * feu * (this.sobre ? .4 : 1), glow: .5 }); } return out;
  }
}
