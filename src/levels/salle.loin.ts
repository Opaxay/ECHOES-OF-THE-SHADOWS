/**
 * DU DERNIER BALCON. Une seule image, deux fois : la salle pleine qui attend, et la même, vide.
 * Les rangs lointains sont des paquets de cinq têtes ; les proches, une image par personne. Tout est noir tant que la toile l'est.
 */
import type { DrawSprite, Frame, Light, Pixels, RGB } from '../core/types';
import type { Script, World } from './api';
import { dos, GENS, paquet } from './salle.dos';
import { bruit, qui } from './salle.gens';
import { ETOILES, LOIN as L, LUMIERE_LOIN, PLACES_LOIN, SALLE_GEO as G, type Place } from './salle.room';

interface Groupe { sprite: DrawSprite; /** de face au fond, tourné à gauche, tourné à droite */ images: readonly [Frame, Frame, Frame]; rang: number; cote: -1 | 1; q: number; vers: 0 | 1 | 2; dans: number; envie: number }
const toile = (w: number, h: number): Pixels => ({ w, h, data: new Uint8ClampedArray(w * h * 4) });
/** Une image faite de lumière seule. */
function lueur(w: number, h: number, f: (x: number, y: number) => readonly [RGB, number] | null): Frame { const s = { albedo: toile(w, h), geo: toile(w, h), mat: toile(w, h) }; for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const q = f(x, y); if (!q) continue; const i = (y * w + x) * 4; s.albedo.data.set([...q[0], 255], i); s.geo.data.set([128, 128, 0, 255], i); s.mat.data.set([q[1] * 255, 0, 0, 255], i); } return { surface: s, ax: 0, ay: h - 1 }; }
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
/** La toile éclairée, vue de si loin : plus claire autour de celui qui porte la lampe. Huit degrés, de l'aube au plein feu. */
const T = L.toile, TW = T.x1 - T.x0, TH = T.y1 - T.y0 - 2;
let toiles: readonly Frame[] | null = null; const lesToiles = () => (toiles ??= Array.from({ length: 9 }, (_, n) => lueur(TW, TH, (x, y) => {
  const k = n / 8, d = Math.hypot((x - TW * (.02 + .3 * k)) / (TW * (.18 + .95 * k)), (y - TH * .8) / (TH * (.6 + 1.1 * k))), v = Math.max(0, 1 - d * d * .8) * (.35 + .65 * k), q = v * 5 + (BAYER[(y & 3) * 4 + (x & 3)]! / 16 - .5) * .9, e = Math.max(0, Math.min(5, Math.round(q)));
  return e ? [([[70, 34, 50], [122, 58, 54], [186, 98, 60], [232, 152, 84], [255, 208, 136]] as RGB[])[e - 1]!, .16 + e * .13] : null;
})));
/** Lui, à cette distance : sept pixels de cape, et un point d'or. */
const PETIT: readonly Frame[] = [0, 1].map(n => { const l = ['..kk....', '.kkkk...', '.kkkrr..', '.kkk.rr.', 'kkkkk...', 'kkkkk..o', 'kkkkk.oO', n ? 'k..kk..o' : '.kk.k..o'], f = lueur(8, 8, (x, y) => ({ k: [[16, 12, 26], 0], r: [[190, 44, 44], .25], o: [[255, 170, 70], .7], O: [[255, 240, 190], 1] } as Record<string, [RGB, number]>)[l[y]![x]!] ?? null); return { ...f, ax: 3 }; });

/** Une étoile, de si loin : un point, ou une petite croix. */
const POINT: readonly Frame[] = [0, 1].map(n => ({ ...lueur(3, 3, (x, y) => (x === 1 && y === 1 ? [[255, 246, 222], 1] : n && (x === 1 || y === 1) ? [[150, 160, 210], .5] : null)), ax: 1, ay: 1 }));
/** Ce qui coupe la salle en deux, vu dans l'axe : une arête qui fuit vers la scène, et le bout, tout près. */
const CLOISON: Frame = (() => {
  const w = 15, y0 = 136, h = L.h - y0, s = { albedo: toile(w, h), geo: toile(w, h), mat: toile(w, h) }, fin = 124 + 4.6 * 13.5;
  for (let j = 0; j < h; j++) for (let x = 0; x < w; x++) { const y = y0 + j, r = Math.min(13.5, (y - 124) / 4.6), l = .36 * r, u = x + .5 - w / 2; if (Math.abs(u) > l) continue; const dessus = y < fin, joint = dessus ? Math.floor(26 / r) !== Math.floor(26 / ((y - 125) / 4.6)) : (x % 4 === 0), k = dessus ? (joint ? .6 : 1.3) : y - fin < 1.5 ? 1.9 : joint ? .5 : .8, i = (j * w + x) * 4; s.albedo.data.set([98 * k, 66 * k, 58 * k, 255], i); s.geo.data.set([128, dessus || y - fin < 1.5 ? 250 : 140, 0, 255], i); s.mat.data.set([0, 0, 0, 255], i); }
  return { surface: s, ax: 7, ay: h - 1 };
})();

export class Loin {
  readonly groupes: Groupe[] = []; readonly heros: DrawSprite; private ecran: DrawSprite; private cloison: DrawSprite | null = null; private jour: Light; private t = 0; /** clarté de la toile, 0..1 */ clarte = 0; marche = false; /** ils l'ont vu entrer */ vus = false; private noir = false; private etoiles: DrawSprite[] = [];
  constructor(private w: World, plein: boolean, cloison = plein) {
    const parQui = new Map<string, readonly [Frame, Frame, Frame]>(), de = (r: number, n: number) => { const id = r.toFixed(2) + ':' + n; let q = parQui.get(id); if (!q) parQui.set(id, q = [0, -1, 1].map(tour => dos(GENS[n]!, r, tour, 4.6, n)) as unknown as readonly [Frame, Frame, Frame]); return q; };
    const poser = (l: Place[]) => { const p = l[0]!, gens = l.map(q => ({ q, f: de(q.r, qui(q.cote, bruit(q.rang * 31 + q.k * 7 + q.cote * 3))) })), images = l.length > 1 ? [0, 1, 2].map(i => paquet(gens.map(g => ({ f: g.f[i]!, x: g.q.x })))) as unknown as readonly [Frame, Frame, Frame] : gens[0]!.f, u = bruit(p.rang * 13 + p.k * 5 + p.cote);
      const sprite: DrawSprite = { frame: images[0], x: l.length > 1 ? 0 : Math.round(p.x), y: Math.round(p.y + p.r * 2.3) }; this.groupes.push({ sprite, images, rang: p.rang, cote: p.cote, q: u, vers: 0, dans: 0, envie: 1 + u * 7 }); w.extraSprites.push(sprite); };
    if (plein) for (let rang = 0; rang < L.rangs.length; rang++) for (const cote of [-1, 1]) { const l = PLACES_LOIN.filter(p => p.rang === rang && p.cote === cote), n = rang < 6 ? 5 : 1; for (let i = 0; i < l.length; i += n) poser(l.slice(i, i + n)); }
    if (cloison) w.extraSprites.push(this.cloison = { frame: CLOISON, x: L.axe, y: L.h - 1 });
    this.ecran = { frame: lesToiles()[0]!, x: T.x0, y: T.y1 - 1, alpha: 0 }; this.heros = { frame: PETIT[0]!, x: L.axe - 74, y: L.scene.y1 - 5, alpha: 0 }; w.extraSprites.push(this.ecran, this.heros); this.jour = { ...LUMIERE_LOIN, pos: { ...LUMIERE_LOIN.pos } }; w.lights.push(this.jour); this.eclaire();
  }
  private eclaire() { const k = this.clarte; this.ecran.frame = lesToiles()[Math.round(k * 8)]!; this.ecran.alpha = k > .02 ? 1 : 0; const j = this.jour; if (this.noir) { j.color = [.42, .52, .95]; j.intensity = .16 + .75 * this.etoiles.length / ETOILES.length; j.pos.x = L.axe; } else { j.intensity = 1.5 * k; j.pos.x = L.axe - 40 * (1 - k); } }
  /** Une vague : ceux que la toile éclaire les premiers se redressent les premiers. */
  regarder(vers: 0 | 1 | 2 | ((g: Groupe) => 0 | 1 | 2), retard: (g: Groupe) => number = g => g.q * .6) { for (const g of this.groupes) { g.vers = typeof vers === 'function' ? vers(g) : vers; g.dans = retard(g); } }
  update(dt: number, inquiet = 1) {
    this.t += dt; this.eclaire(); this.heros.frame = PETIT[this.marche ? Math.floor(this.t * 5) % 2 : 0]!;
    for (const g of this.groupes) {
      const vue = g.images.indexOf(g.sprite.frame); if (g.dans > 0) { g.dans -= dt; if (g.dans <= 0) { g.sprite.frame = g.images[g.vers]; g.envie = 2 + g.q * 6; } }
      else if (inquiet > 0 && (g.envie -= dt * inquiet) <= 0) { g.sprite.frame = g.images[vue === g.vers ? (g.q * 97 + this.t) % 2 < 1 ? 1 : 2 : g.vers]; g.envie = vue === g.vers ? .7 + g.q * 1.4 : 3 + ((g.q * 57 + this.t) % 6); }
    }
  }
  /** Plus une flamme. On ne voit d'abord que des bords de chapeaux, d'un bleu qui est à peine une couleur. */
  nocturne() { this.noir = true; this.clarte = 0; this.heros.alpha = 0; this.w.extraSprites = this.w.extraSprites.filter(q => q !== this.heros); }
  /**
   * Un siège se relève. Il n'y a plus personne dedans. Une étoile s'allume dans la toile. Puis un autre siège.
   * De plus en plus vite, comme la pluie ; à la fin il n'en reste qu'un, au premier rang à gauche, qui prend son temps.
   */
  *partir(bruitage: (x: number, y: number, n: number) => void): Script {
    const derniere = this.groupes.filter(g => g.rang === 0 && g.cote < 0)[0]!, l = [...this.groupes].sort((a, b) => a.q - b.q).filter(g => g !== derniere), N = l.length, ciel = ETOILES.map((e, i) => ({ e, q: bruit(i * 3 + 1) })).sort((a, b) => a.q - b.q).map(q => q.e), sx = TW / (G.toile.x1 - G.toile.x0), sz = TH / 112;
    // le tout premier est au premier plan, en pleine vue
    const premier = l.findIndex(g => g.rang === 8 && g.cote > 0); l.unshift(...l.splice(premier, 1));
    const oter = (g: Groupe, n: number) => { this.w.extraSprites = this.w.extraSprites.filter(q => q !== g.sprite); bruitage(g.sprite.x || L.axe + g.cote * 60, g.sprite.y, n); while (this.etoiles.length < Math.round((n + 1) / (N + 1) * ciel.length)) { const e = ciel[this.etoiles.length]!, s: DrawSprite = { frame: POINT[e.r > 1 ? 1 : 0]!, x: Math.round(L.axe + e.x * sx), y: T.y1 - 1, z: Math.round(e.z * sz) }; this.etoiles.push(s); this.w.extraSprites.push(s); } };
    for (let n = 0; n < N; n++) { oter(l[n]!, n); yield n === 0 ? 2.6 : n === 1 ? 1.7 : n < 5 ? 1.1 - n * .1 : n > N - 5 ? .5 + (n - N + 5) * .28 : .05 + .3 * Math.exp(-(n - 5) * .16) + bruit(n) * .05; }
    yield 1.6; derniere.sprite.frame = derniere.images[2]; yield 1.8; derniere.sprite.frame = derniere.images[0]; yield 1.4; oter(derniere, N); this.groupes.length = 0;
  }
  vider() { const s = new Set<DrawSprite>([this.ecran, this.heros, ...(this.cloison ? [this.cloison] : []), ...this.groupes.map(g => g.sprite)]); this.w.extraSprites = this.w.extraSprites.filter(q => !s.has(q) && !this.etoiles.includes(q)); this.w.lights = this.w.lights.filter(q => q !== this.jour); }
}
