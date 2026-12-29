/**
 * LE CONTE. Ce que la salle a cru RESTE sur la toile : l'ombre quitte l'objet qui la faisait, et finit de se dessiner toute seule.
 * Ici : lire le petit qui approche, garder la fenêtre, d'abord froide, puis la réchauffer. L'homme et le petit : salle.homme.ts. Aucune logique de progression.
 */
import type { DrawSprite, Frame, Light, PlacedObject, ItemId, Rect, RGB, ShadowMask } from '../core/types';
import { castMask, rateShape } from '../world/shadowmask';
import { Approche, type Ouverture } from '../world/shadowscene';
import type { Script, World } from './api';
import { SALLE_GEO as G } from './salle.room';
import { pendant } from './seuil.echos';

const N = G.nord, T = G.toile;
/** Là où l'on lit : toute la toile, sous le lambrequin. */
export const CADRE: Rect = { x: T.x0, y: 0, w: T.x1 - T.x0, h: 112 };
const NOIR: RGB = [26, 17, 38], borne = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));

/** Une ombre gardée : des pixels noirs sur la toile. */
export interface Ombre { sprite: DrawSprite; frames: readonly Frame[]; /** milieu de la figure, et son écart au bord gauche de l'image */ x: number; dx: number; h: number }
function image(m: ShadowMask): Frame {
  const px = () => ({ w: m.w, h: m.h, data: new Uint8ClampedArray(m.w * m.h * 4) }), s = { albedo: px(), geo: px(), mat: px() };
  for (let r = 0; r < m.h; r++) for (let c = 0; c < m.w; c++) if (m.bits[r * m.w + c]) { const i = ((m.h - 1 - r) * m.w + c) * 4; s.albedo.data.set([...NOIR, 255], i); s.geo.data.set([128, 128, r, 255], i); s.mat.data.set([0, 0, 0, 255], i); }
  return { surface: s, ax: 0, ay: m.h - 1 };
}
/** Une flamme sur la toile : trois images. */
const FLAMME: readonly Frame[] = [0, 1, 2].map(n => { const l = [['..o..', '..o..', '.oOo.', '.oOo.', 'oOWOo', '.OWO.', '..r..'], ['.o...', '..o..', '.oO..', '.oOo.', '.OWOo', '.OWO.', '..r..'], ['...o.', '..o..', '..Oo.', '.oOo.', 'oOWO.', '.OWO.', '..r..']][n]!, px = () => ({ w: 5, h: 7, data: new Uint8ClampedArray(140) }), s = { albedo: px(), geo: px(), mat: px() }, C: Record<string, [number, number, number, number]> = { o: [255, 150, 60, 170], O: [255, 208, 110, 235], W: [255, 250, 216, 255], r: [180, 70, 40, 120] }; l.forEach((q, y) => { [...q].forEach((c, x) => { const v = C[c]; if (!v) return; const i = (y * 5 + x) * 4; s.albedo.data.set([v[0], v[1], v[2], 255], i); s.geo.data.set([128, 128, 0, 255], i); s.mat.data.set([v[3], 0, 0, 255], i); }); }); return { surface: s, ax: 2, ay: 6 }; });

/** La fenêtre du conte : quatre carreaux, deux volets, un rebord, une petite lampe à huile. `v` 0..1 : les volets, de rabattus à grands ouverts ; `c` 0..1 : la chaleur des carreaux, de la nuit à la flamme. Le milieu du dessin est celui de la fenêtre ; le bas, le plancher. */
const FEN = { w: G.marque.w, h: G.marque.h, z: G.marque.z, volet: 15, demi: 36, haut: 76 } as const;
const mele = (a: RGB, b: RGB, k: number): RGB => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];
function croisee(v: number, c = 0): Frame {
  const W = FEN.demi * 2 + 1, H = FEN.haut, px = () => ({ w: W, h: H, data: new Uint8ClampedArray(W * H * 4) }), s = { albedo: px(), geo: px(), mat: px() }, a = FEN.w / 2, z1 = FEN.z + FEN.h, vol = Math.round(FEN.volet * v);
  const pose = (x: number, z: number, q: RGB, l = 0) => { const u = x + FEN.demi, y = H - 1 - z; if (u < 0 || u >= W || y < 0 || y >= H) return; const i = (y * W + u) * 4; s.albedo.data.set([...q, 255], i); s.geo.data.set([128, 128, z, 255], i); s.mat.data.set([l, 0, 0, 255], i); };
  for (let x = -FEN.demi; x <= FEN.demi; x++) for (let z = 0; z < H; z++) {
    const e = Math.abs(x);
    // le rebord, puis le linteau et son petit toit : c'est une maison
    if (z >= FEN.z - 7 && z < FEN.z - 3 && e <= a + 7 || z >= FEN.z - 9 && z < FEN.z - 7 && Math.abs(e - a) < 1.6) { pose(x, z, NOIR); continue; }
    if (z >= z1 + 3 && z <= z1 + 5 + Math.max(0, 5 - e * .24) && e <= a + 7) { pose(x, z, NOIR); continue; }
    if (e <= a + 3 && z >= FEN.z - 3 && z < z1 + 3) {
      const cadre = e > a || z < FEN.z || z >= z1, croix = e < 1.5 || Math.abs(z - (FEN.z + FEN.h * .56)) < 1.2;
      // la petite lampe à huile sur l'appui : un ventre, un bec, sa flamme est posée par-dessus
      const huile = z >= FEN.z && z < FEN.z + 5 && Math.abs(x - 9) < 5 - Math.abs(z - FEN.z - 2) * .9 || z === FEN.z + 5 && Math.abs(x - 9) < 1.2;
      if (cadre || croix || huile) { pose(x, z, NOIR); continue; }
      const k = Math.hypot(x - 9, z - FEN.z - 9) / 34 + ((x + z) & 1) * .06, chaud: RGB = k < .34 ? [255, 222, 150] : k < .66 ? [252, 188, 104] : [224, 142, 80];
      // froide : une vitre, la nuit, et deux reflets en travers ; la chaleur part de la petite lampe
      const reflet = ((x - z * .5 + 200) % 17) < 2.4, froid: RGB = reflet ? [104, 146, 214] : z > FEN.z + FEN.h * .5 ? [34, 54, 128] : [46, 70, 146], q = Math.max(0, Math.min(1, c * 1.7 - k * .7 * (1 - c))); pose(x, z, mele(froid, chaud, q), (reflet ? 110 : 84) * (1 - q) + (k < .34 ? 200 : k < .66 ? 150 : 100) * q); continue;
    }
    // un volet : sa planche, deux traverses, un petit coeur découpé
    const u = e - a - 4; if (vol > 1 && u >= 0 && u < vol && z >= FEN.z - 1 + u * .16 && z < z1 + 1 - u * .16) { const q = Math.hypot((u / vol - .5) * 9, (z - z1 + 11) * .8) < 2.2; if (!q && !(vol > 8 && u % 5 === 4 && z % 13 !== 6)) pose(x, z, NOIR); }
  }
  return { surface: s, ax: FEN.demi, ay: H - 1 };
}
/** les volets s'ouvrent, froids ; puis, grands ouverts, les carreaux se réchauffent */
const CRANS = 8; let volets: Frame[] | null = null, chaleur: Frame[] | null = null; const lesVolets = () => (volets ??= [0, .2, .45, .7, .9, 1].map(v => croisee(v))), laChaleur = () => (chaleur ??= Array.from({ length: CRANS + 1 }, (_, i) => croisee(1, i / CRANS)));
/** La marque pâle que mille soirs ont laissée sur la toile : le cadre et la croisée, à la craie de lumière. C'est elle qu'on remplit. */
const MARQUE: Frame = (() => {
  const F = FEN, D = F.w / 2 + 4, W = D * 2 + 1, H = F.h + 8, px = () => ({ w: W, h: H, data: new Uint8ClampedArray(W * H * 4) }), s = { albedo: px(), geo: px(), mat: px() };
  for (let x = -D; x <= D; x++) for (let z = 0; z < H; z++) {
    const e = Math.abs(x), h = z - 4, dehors = e > F.w / 2 || h < 0 || h >= F.h, croix = e < 1.5 || Math.abs(h - F.h * .56) < 1.2, use = Math.abs(Math.sin(x * 12.9 + z * 78.2) * 43758.5) % 1; if (dehors || croix ? use < .05 : ((x & 1) || (z & 1))) continue;
    const i = ((H - 1 - z) * W + x + D) * 4, trait = dehors || croix; s.albedo.data.set(trait ? [255, 240, 206, 255] : [255, 226, 176, 255], i); s.geo.data.set([128, 128, z, 255], i); s.mat.data.set([trait ? 96 : 40, 0, 0, 255], i);
  }
  return { surface: s, ax: D, ay: H - 1 };
})();
const TRAME = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
/** Une image se défait dans une autre, grain par grain ; leurs bas sont au même endroit. `dx` : le milieu de la première, depuis son bord gauche. */
function fondre(de: Frame, dx: number, vers: Frame, k: number): Frame {
  const a = de.surface.albedo, b = vers.surface.albedo, W = b.w, H = Math.max(a.h, b.h), M = Math.max(dx, a.w - dx, vers.ax) + 1, w = M * 2 + 1, px = () => ({ w, h: H, data: new Uint8ClampedArray(w * H * 4) }), s = { albedo: px(), geo: px(), mat: px() };
  for (let z = 0; z < H; z++) for (let x = 0; x < w; x++) {
    const neuf = (TRAME[(z & 3) * 4 + (x & 3)]! + .5) / 16 < k, f = neuf ? vers : de, g = f.surface.albedo, u = neuf ? x - M + vers.ax : x - M + Math.round(dx), y = g.h - 1 - z; if (u < 0 || u >= (neuf ? W : a.w) || y < 0) continue; const i = (y * g.w + u) * 4; if (!g.data[i + 3]) continue;
    const o = ((H - 1 - z) * w + x) * 4; for (const c of ['albedo', 'geo', 'mat'] as const) s[c].data.set(f.surface[c].data.subarray(i, i + 4), o);
  } return { surface: s, ax: M, ay: H - 1 };
}

/** La fenêtre qu'on lui a faite. */
export interface Fenetre extends Ombre { flamme: DrawSprite; lampe: Light; /** les volets sont ouverts */ finie: boolean }
export class Conte {
  fenetre: Fenetre | null = null; /** 0..1, ce qu'on voit de la fenêtre et de sa lueur */ feu = 1; /** 0 : éteinte, froide .. 1 : elle brûle */ chaud = 0; /** 0..1, la marque pâle */ marque = 0; private trace: DrawSprite;
  readonly marche = new Approche(); private lu = { t: 0, m: null as { x: number; z: number; h: number } | null }; private t = 0; /** 0..1, la flamme de la fenêtre prend en montant */ private prise = 0;
  constructor(private w: World) { this.trace = { frame: MARQUE, x: G.marque.x, y: N + .2, z: G.marque.z - 4, alpha: 0 }; w.extraSprites.push(this.trace); }

  // ───── lire ─────
  /** L'ombre du pantin que fait la flamme qu'on PORTE. Lue dix fois par seconde. */
  portee(dt: number): { x: number; z: number; h: number } | null | undefined {
    const w = this.w; this.lu.t -= dt; if (this.lu.t > 0) return undefined; this.lu.t = .1; const l = w.allLights().find(q => q.id === this.main); if (!l || w.player.veiled) return (this.lu.m = null);
    const k = rateShape(w.mask({ light: l, target: { kind: 'wall', y: N, rect: CADRE }, cell: 2 }), 'marionnette', 2); return (this.lu.m = k && k.score >= .72 * w.threshold(1, 'confiance') ? { x: CADRE.x + k.x, z: k.z, h: k.heightPx } : null);
  }
  /** la lumière qu'il porte */
  private get main() { const w = this.w; return w.lantern.carried ? 'lanterne' : w.lamps.filter(l => l.carried).map(l => 'lampe:' + l.id)[0]; }

  // ───── garder ─────
  private garde(light: Pick<Light, 'pos'>, objets: readonly PlacedObject[], x: number, demi: number, h: number): Ombre {
    const x0 = Math.round(Math.max(T.x0, x - demi)), x1 = Math.round(Math.min(T.x1, x + demi)), haut = Math.round(Math.min(T.h - 34, h)), m = castMask({ light: { id: 'garde', radius: 400, color: [1, 1, 1], intensity: 1, flicker: 0, castsShadow: true, ...light }, objects: objets.map(o => ({ ...o, castsShadow: true })), occluders: [], target: { kind: 'wall', y: N, rect: { x: x0, y: 0, w: x1 - x0, h: haut } }, cell: 1, lisse: true });
    const f = image(m), sprite: DrawSprite = { frame: f, x: x0, y: N + .3, z: 0, alpha: 1 }; this.w.extraSprites.push(sprite); return { sprite, frames: [f], x: Math.round(x), dx: Math.round(x) - x0, h };
  }
  private objets(ids: readonly ItemId[]) { return this.w.objects.filter(o => (ids as readonly string[]).includes(o.model) && o.castsShadow); }
  /** L'objet a donné son ombre. Il ne lui en reste pas, même si on le reprend et qu'on le repose. */
  readonly sans = new Set<string>();
  prendre(...ids: ItemId[]) { for (const id of ids) this.sans.add(id); }
  /** Il retrouve la sienne. */
  rendre(id: ItemId) { if (!this.sans.delete(id)) return; for (const o of this.w.objects) if (o.model === id) o.castsShadow = true; }
  private lumiere(id: string) { return this.w.allLights().find(l => l.id === id)!; }
  /** L'encre prend : l'ombre du châssis reste sur la toile, là où elle est tombée. */
  garderFenetre(q: Ouverture, lampe: string) { const o = this.garde(this.lumiere(lampe), this.objets(['cape_theatre']), q.x, 60, q.z + q.h + 26); this.prendre('cape_theatre'); this.poser(o); }
  private poser(o: Ombre) {
    const flamme: DrawSprite = { frame: FLAMME[0]!, x: o.x + 9, y: N + .4, z: FEN.z + 6, alpha: 0 }, lampe: Light = { id: 'fenetre', pos: { x: o.x + 9, y: N + 15, z: FEN.z + 10 }, radius: 78, color: [1, .7, .36], intensity: 0, flicker: .4, castsShadow: false }; this.w.extraSprites.push(flamme); this.w.lights.push(lampe); this.fenetre = { ...o, flamme, lampe, finie: false };
  }
  /** Le bois a suffi pour qu'ils y croient ; le reste, c'est eux qui le voient : elle glisse sur sa marque, les carreaux, les volets qui s'ouvrent, le rebord. Personne n'y a allumé la petite lampe. */
  *finir(volet: () => void): Script {
    const f = this.fenetre!, brut = f.sprite.frame, dx = f.dx, l = lesVolets(), x0 = f.x; let n = -1;
    yield* pendant(1.2, k => { const q = Math.round(k * 12); f.x = Math.round(x0 + (G.marque.x - x0) * k * k * (3 - 2 * k)); if (q === n) return; n = q; const i = fondre(brut, dx, l[0]!, k); f.sprite.frame = i; f.dx = i.ax; }); f.dx = FEN.demi; f.sprite.frame = l[0]!; yield .2; volet();
    yield* pendant(.7, k => { f.sprite.frame = l[Math.min(l.length - 1, Math.round(k * (l.length - 1)))]!; }); this.caler();
  }
  private caler() { const f = this.fenetre!; f.x = G.marque.x; f.finie = true; f.flamme.x = f.lampe.pos.x = f.x + 9; }
  /** Une partie reprise : elle est là, finie ; froide, ou déjà allumée. */
  refaire(chaud = 1) { const x: number = G.marque.x, f = lesVolets().at(-1)!, sprite: DrawSprite = { frame: f, x: x - FEN.demi, y: N + .3, z: 0, alpha: 1 }; this.w.extraSprites.push(sprite); this.poser({ sprite, frames: [f], x, dx: FEN.demi, h: FEN.haut }); this.chaud = this.prise = chaud; this.caler(); }

  // ───── faire vivre ─────
  update(dt: number) {
    this.t += dt; this.trace.alpha = this.marque; const f = this.fenetre; if (this.sans.size) for (const o of this.w.objects) if (this.sans.has(o.model)) o.castsShadow = false; if (!f) return;
    // les images du dessin sont ancrées à gauche, comme les ombres brutes : `dx` les recentre toutes
    f.sprite.x = Math.round(f.x - f.dx + f.sprite.frame.ax); f.sprite.alpha = this.feu;
    f.flamme.frame = FLAMME[Math.floor(this.t * 7) % 3]!; if (f.finie) f.sprite.frame = laChaleur()[Math.round(borne(this.chaud, 0, 1) * CRANS)]!;
    // la petite flamme ne prend qu'une fois les carreaux chauds ; d'ici là, ils luisent
    this.prise = borne(this.prise + (this.chaud >= 1 ? dt : -dt) / .3, 0, 1); f.flamme.alpha = this.feu * this.prise; f.lampe.intensity = this.feu * Math.max(.5 * this.prise, .3 * this.chaud);
  }
  /** Il n'y a plus personne à guetter, ou plus rien pour y croire. */
  effacer() { const f = this.fenetre; if (!f) return; this.w.extraSprites = this.w.extraSprites.filter(q => q !== f.sprite && q !== f.flamme); this.w.lights = this.w.lights.filter(q => q !== f.lampe); this.fenetre = null; }
}
