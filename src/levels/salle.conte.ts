/**
 * LE CONTE. Ce que la salle a cru RESTE sur la toile : l'ombre quitte l'objet qui la faisait et se met à vivre seule.
 * Le père attend sous la fenêtre ; la lampe y brûle ; le petit finit par revenir. L'image entière se compose ainsi, tableau après tableau.
 * Ici : lire les tableaux, et garder les ombres. Aucune logique de progression.
 */
import type { DrawSprite, Frame, Light, PlacedObject, ItemId, Rect, RGB, ShadowMask } from '../core/types';
import { castMask, rateShape } from '../world/shadowmask';
import { Approche, type SceneMatch } from '../world/shadowscene';
import type { Script, World } from './api';
import { SALLE_GEO as G } from './salle.room';
import { pendant } from './seuil.echos';

const N = G.nord, T = G.toile;
/** Là où l'on lit : toute la toile, sous le lambrequin. */
export const CADRE: Rect = { x: T.x0, y: 0, w: T.x1 - T.x0, h: 112 };
/** Le plus bas qu'une image composée puisse être et rester crue. */
export const JUSTE = .3;
const NOIR: RGB = [26, 17, 38], borne = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));

/** Une ombre gardée : des pixels noirs sur la toile, qui peuvent glisser, sautiller et s'éloigner. */
export interface Ombre { sprite: DrawSprite; frames: readonly Frame[]; /** milieu de la figure, et son écart au bord gauche de l'image */ x: number; dx: number; h: number; /** ne tremble pas : la salle entière y croit */ sure: boolean; /** ce qu'on en voit, 0..1 : elle tremble sans claquer */ tient: number }
function image(m: ShadowMask, clair?: { x0: number; x1: number; z0: number; z1: number }): Frame {
  const px = () => ({ w: m.w, h: m.h, data: new Uint8ClampedArray(m.w * m.h * 4) }), s = { albedo: px(), geo: px(), mat: px() };
  for (let r = 0; r < m.h; r++) for (let c = 0; c < m.w; c++) {
    const noir = m.bits[r * m.w + c], jour = !noir && clair && c >= clair.x0 && c <= clair.x1 && r >= clair.z0 && r <= clair.z1; if (!noir && !jour) continue;
    const i = ((m.h - 1 - r) * m.w + c) * 4, u = clair ? Math.hypot((c - (clair.x0 + clair.x1) / 2) / (clair.x1 - clair.x0), (r - (clair.z0 + clair.z1) / 2) / (clair.z1 - clair.z0)) : 0, k = u + ((c + r) & 1) * .09;
    s.albedo.data.set(noir ? [...NOIR, 255] : [...(k < .28 ? [255, 214, 140] : k < .45 ? [250, 178, 96] : [214, 128, 74]), 255], i); s.geo.data.set([128, 128, r, 255], i); s.mat.data.set([noir ? 0 : k < .28 ? 190 : k < .45 ? 140 : 90, 0, 0, 255], i);
  }
  return { surface: s, ax: 0, ay: m.h - 1 };
}
/** La même, plus loin. Le pied reste au même endroit. */
function reduire(f: Frame, k: number): Frame {
  const a = f.surface.albedo, w = Math.max(1, Math.round(a.w * k)), h = Math.max(1, Math.round(a.h * k)), px = () => ({ w, h, data: new Uint8ClampedArray(w * h * 4) }), s = { albedo: px(), geo: px(), mat: px() };
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = (Math.floor(y / k) * a.w + Math.floor(x / k)) * 4, o = (y * w + x) * 4; for (const c of ['albedo', 'geo', 'mat'] as const) s[c].data.set(f.surface[c].data.subarray(i, i + 4), o); }
  return { surface: s, ax: 0, ay: h - 1 };
}
/** La même, sans son bas : la tige rentre dans le plancher. */
function rogner(f: Frame, n: number): Frame { const a = f.surface.albedo, h = Math.max(1, a.h - Math.round(n)), c = (g: { w: number; data: Uint8ClampedArray }) => ({ w: a.w, h, data: g.data.slice(0, a.w * h * 4) }), s = f.surface; return { surface: { albedo: c(s.albedo), geo: c(s.geo), mat: c(s.mat) }, ax: f.ax, ay: h - 1 }; }
const LOINTAIN = [1, .84, .7, .57, .45, .34, .24] as const;
/** Une flamme sur la toile : trois images. */
const FLAMME: readonly Frame[] = [0, 1, 2].map(n => { const l = [['..o..', '..o..', '.oOo.', '.oOo.', 'oOWOo', '.OWO.', '..r..'], ['.o...', '..o..', '.oO..', '.oOo.', '.OWOo', '.OWO.', '..r..'], ['...o.', '..o..', '..Oo.', '.oOo.', 'oOWO.', '.OWO.', '..r..']][n]!, px = () => ({ w: 5, h: 7, data: new Uint8ClampedArray(140) }), s = { albedo: px(), geo: px(), mat: px() }, C: Record<string, [number, number, number, number]> = { o: [255, 150, 60, 170], O: [255, 208, 110, 235], W: [255, 250, 216, 255], r: [180, 70, 40, 120] }; l.forEach((q, y) => { [...q].forEach((c, x) => { const v = C[c]; if (!v) return; const i = (y * 5 + x) * 4; s.albedo.data.set([v[0], v[1], v[2], 255], i); s.geo.data.set([128, 128, 0, 255], i); s.mat.data.set([v[3], 0, 0, 255], i); }); }); return { surface: s, ax: 2, ay: 6 }; });

export class Conte {
  pere: Ombre | null = null; petit: Ombre | null = null; fenetre: (Ombre & { flamme: DrawSprite; lampe: Light; w: number; /** demi-largeur du cadre entier */ demi: number }) | null = null; enfant: Ombre | null = null; /** 0..1, la lueur de la fenêtre */ feu = 1;
  readonly marche = new Approche(); private lu = { t: 0, m: null as { x: number; z: number; h: number } | null }; private t = 0; /** 0..1, la flamme de la fenêtre prend en montant */ private prise = 0;
  constructor(private w: World) {}

  // ───── lire ─────
  /** Le tableau à deux lampes, ou null si la salle n'y croirait pas. Un petit qui s'en va est vu de biais : on est moins sévère. */
  lire(id: 'sur_les_epaules' | 'grand_et_petit' | 'fenetre_allumee'): SceneMatch | null { const w = this.w, m = w.findScene(id, 'ecran', CADRE, { strict: w.threshold(id === 'grand_et_petit' ? .9 : 1, 'confiance') }); return m && m.score >= JUSTE ? m : null; }
  /** L'ombre du pantin que fait la flamme qu'on PORTE. Lue dix fois par seconde. */
  portee(dt: number): { x: number; z: number; h: number } | null | undefined {
    const w = this.w; this.lu.t -= dt; if (this.lu.t > 0) return undefined; this.lu.t = .1; const l = w.allLights().find(q => q.id === this.main); if (!l || w.player.veiled) return (this.lu.m = null);
    const k = rateShape(w.mask({ light: l, target: { kind: 'wall', y: N, rect: CADRE }, cell: 2 }), 'marionnette', 2); return (this.lu.m = k && k.score >= .72 * w.threshold(1, 'confiance') ? { x: CADRE.x + k.x, z: k.z, h: k.heightPx } : null);
  }

  /** la lumière qu'il porte */
  private get main() { const w = this.w; return w.lantern.carried ? 'lanterne' : w.lamps.filter(l => l.carried).map(l => 'lampe:' + l.id)[0]; }

  // ───── garder ─────
  private garde(light: Pick<Light, 'pos'>, objets: readonly PlacedObject[], x: number, demi: number, h: number, clair?: { x: number; w: number; z: number; h: number }): Ombre {
    const x0 = Math.round(Math.max(T.x0, x - demi)), x1 = Math.round(Math.min(T.x1, x + demi)), haut = Math.round(Math.min(T.h - 34, h)), m = castMask({ light: { id: 'garde', radius: 400, color: [1, 1, 1], intensity: 1, flicker: 0, castsShadow: true, ...light }, objects: objets.map(o => ({ ...o, castsShadow: true })), occluders: [], target: { kind: 'wall', y: N, rect: { x: x0, y: 0, w: x1 - x0, h: haut } }, cell: 1 });
    const f = image(m, clair && { x0: clair.x - clair.w / 2 - x0, x1: clair.x + clair.w / 2 - x0, z0: clair.z, z1: clair.z + clair.h }), sprite: DrawSprite = { frame: f, x: x0, y: N + .3, z: 0, alpha: 1 }; this.w.extraSprites.push(sprite); return { sprite, frames: [f], x, dx: x - x0, h, sure: true, tient: 1 };
  }
  private objets(ids: readonly ItemId[]) { return this.w.objects.filter(o => (ids as readonly string[]).includes(o.model) && o.castsShadow); }
  /** L'objet a donné son ombre. Il ne lui en reste pas, même si on le reprend et qu'on le repose. */
  readonly sans = new Set<string>();
  private prendre(l: readonly PlacedObject[]) { for (const o of l) this.sans.add(o.model); }
  /** Au retour d'un souvenir, l'objet retrouve la sienne. */
  rendre() { this.sans.delete('mannequin'); for (const o of this.w.objects) if (o.model === 'mannequin') o.castsShadow = true; }
  private lumiere(id: string) { return this.w.allLights().find(l => l.id === id)!; }
  garderDeux(m: SceneMatch) { const o = this.objets(['mannequin']); this.pere = this.garde(this.lumiere(m.a.lamp), o, m.a.x, m.a.h * .42, m.a.z + m.a.h + 3); this.petit = this.garde(this.lumiere(m.b.lamp), o, m.b.x, m.b.h * .42, m.b.z + m.b.h + 2); this.petit.frames = LOINTAIN.map(k => reduire(this.petit!.sprite.frame, k)); this.prendre(o); }
  garderFenetre(m: SceneMatch) { const o = this.objets(['cape_theatre', 'perche']); this.poserFenetre(this.garde(this.lumiere(m.a.lamp), o, m.a.x, 66, m.a.z + m.a.h + 26, m.a), m.a.w, m.b); this.prendre(o); }
  private poserFenetre(o: Ombre, w: number, f: { x: number; z: number }) { const flamme: DrawSprite = { frame: FLAMME[0]!, x: f.x, y: N + .4, z: Math.round(f.z) - 4, alpha: 0 }, lampe: Light = { id: 'fenetre', pos: { x: f.x, y: N + 15, z: f.z }, radius: 78, color: [1, .7, .36], intensity: 0, flicker: .4, castsShadow: false }; this.w.extraSprites.push(flamme); this.w.lights.push(lampe); let demi = 0; const a = o.sprite.frame.surface.albedo; for (let i = 3; i < a.data.length; i += 4) if (a.data[i]) demi = Math.max(demi, Math.abs((i >> 2) % a.w - o.dx)); this.fenetre = { ...o, flamme, lampe, w, demi: Math.min(58, demi) }; }
  garderEnfant(m: { x: number; h: number; z: number }) { const o = this.objets(['mannequin']); this.enfant = this.garde(this.lumiere(this.main!), o, m.x, m.h * .42, m.z + m.h + 3); this.enfant.frames = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map(k => rogner(this.enfant!.sprite.frame, m.z * k / 10)); this.prendre(o); }
  /** Une partie reprise : les mêmes ombres, faites par un pantin bien placé. */
  refaire(quoi: { pere?: number; fenetre?: number; enfant?: number }) {
    const pose = (model: ItemId, x: number, y: number): PlacedObject => ({ uid: -1, model, pos: { x, y: N + y, z: 0 }, yaw: 0, flip: 0, castsShadow: true, visible: true });
    if (quoi.pere !== undefined) this.pere = this.garde({ pos: { x: quoi.pere, y: N + 49, z: 62 } }, [pose('mannequin', quoi.pere, 26)], quoi.pere, 30, 74);
    if (quoi.fenetre !== undefined) { const x = quoi.fenetre; this.poserFenetre(this.garde({ pos: { x, y: N + 100, z: 10 } }, [pose('cape_theatre', x, 42), pose('perche', x, 46)], x, 66, 78, { x, w: 36, z: 26, h: 26 }), 36, { x, z: 38 }); }
    if (quoi.enfant !== undefined) { this.enfant = this.garde({ pos: { x: quoi.enfant, y: N + 64, z: 18 } }, [pose('mannequin', quoi.enfant, 26)], quoi.enfant, 26, 110); /* les pieds sur le plancher */ this.enfant.sprite.frame = rogner(this.enfant.sprite.frame, 41); }
  }

  // ───── faire vivre ─────
  /** Elle avance par petits bonds, comme au bout d'une tige que personne ne tient. */
  *aller(o: Ombre, x: number, vite = 26): Script { const de = o.x, d = Math.abs(x - de), pas = Math.max(1, Math.round(d / 9)); yield* pendant(d / vite, k => { o.x = de + (x - de) * k; o.sprite.z = Math.round(2.6 * Math.abs(Math.sin(k * pas * Math.PI))); }); o.x = x; o.sprite.z = 0; }
  /** Il descend de sa tige : elle s'enfonce, et ses pieds touchent terre. Il n'y a plus personne pour le tenir. */
  *descendre(o: Ombre): Script { const n = o.frames.length - 1; yield* pendant(1.5, k => { o.sprite.frame = o.frames[Math.round(k * k * (3 - 2 * k) * n)]!; }); }
  *bondir(o: Ombre, n = 2): Script { for (let i = 0; i < n; i++) { yield* pendant(.3, k => { o.sprite.z = Math.round(4 * Math.sin(k * Math.PI)); }); yield .08; } o.sprite.z = 0; }
  /** Le petit : de plus en plus petit. Il se retourne une fois. Puis il n'y en a plus. */
  *perdre(vers: 1 | -1): Script { const o = this.petit!, x = o.x, n = LOINTAIN.length - 1; const a = (k: number) => { o.sprite.frame = o.frames[Math.min(n, Math.round(k * n))]!; const f = LOINTAIN[Math.min(n, Math.round(k * n))]!; o.x = x + vers * 46 * k; o.dx = o.sprite.frame.surface.albedo.w / 2; o.sprite.z = Math.round(14 * k + 2 * f * Math.abs(Math.sin(k * 30))); }; yield* pendant(2.4, k => { a(k * .45); }); yield 1.1; yield* pendant(2.6, k => { a(.45 + .55 * k); o.sprite.alpha = 1 - Math.max(0, k - .7) / .3; }); this.oter(o); this.petit = null; }
  private oter(o: Ombre) { this.w.extraSprites = this.w.extraSprites.filter(q => q !== o.sprite); }
  update(dt: number) {
    this.t += dt; const f = this.fenetre; if (this.sans.size) for (const o of this.w.objects) if (this.sans.has(o.model)) o.castsShadow = false;
    for (const o of [this.pere, this.petit, f, this.enfant]) if (o) { o.sprite.x = Math.round(o.x - o.dx); if (o !== this.petit) { const v = o.sure ? 1 : .6 + .4 * Math.sign(Math.sin(this.t * 11 + o.x) + Math.sin(this.t * 4.3) * .8); o.tient += borne(v - o.tient, -dt * 9, dt * 9); o.sprite.alpha = o.tient * this.feu; } }
    if (f) { f.flamme.frame = FLAMME[Math.floor(this.t * 7) % 3]!; this.prise = Math.min(1, this.prise + dt / .3); f.flamme.alpha = this.feu * this.prise; f.lampe.intensity = .5 * this.feu * this.prise * (f.sure ? 1 : .7); }
  }
  /** La lumière de derrière traverse tout : plus aucune ombre ne tient. */
  effacer() { const f = this.fenetre, l = new Set([this.pere?.sprite, this.petit?.sprite, this.enfant?.sprite, f?.sprite, f?.flamme]); this.w.extraSprites = this.w.extraSprites.filter(q => !l.has(q)); if (f) this.w.lights = this.w.lights.filter(q => q !== f.lampe); this.pere = this.petit = this.enfant = this.fenetre = null; }
  /** Où se tenir près de la fenêtre. Le père prend son côté s'il y a la place ; l'enfant prend l'autre, ou se met tout contre lui. */
  attend(qui: 'pere' | 'enfant'): number {
    const f = this.fenetre!, p = this.pere, d = f.demi + 13, place = (c: number) => { const x = f.x + c * d; return x > T.x0 + 12 && x < T.x1 - 12; }, sien = p ? (p.x < f.x ? -1 : 1) : -1, c = place(sien) ? sien : -sien as 1 | -1;
    return this.borne(qui === 'pere' ? f.x + c * d : place(-c) ? f.x - c * d : f.x + c * (d + 40));
  }
  borne(x: number) { return borne(x, T.x0 + 16, T.x1 - 16); }
}
