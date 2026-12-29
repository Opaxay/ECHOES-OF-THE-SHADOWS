/**
 * CE QUI SE PASSE AU-DESSUS. On est sous la scène, et cela doit se voir avant qu'on ait réfléchi : la lumière de la salle passe entre les lames et tombe par la trappe,
 * et quand quelqu'un marche là-haut, elle s'éteint sous ses pieds, lame après lame, avec un peu de poussière.
 * Ce qu'on entend et la couleur de cette lumière dépendent de ce qu'on a laissé derrière soi : des gens qui s'en vont, ou des gens qui attendent encore.
 */
import type { DrawSprite, Frame, Light, Pixels, RGB, Shaft, Surface } from '../core/types';
import type { World } from './api';
import { DESSOUS_GEO as G, FENTES } from './dessous.room';

const N = G.nord, T = G.trappe, AXE = (T.x0 + T.x1) / 2, px = (w: number, h: number): Pixels => ({ w, h, data: new Uint8ClampedArray(w * h * 4) }), vide = (w: number, h: number): Surface => ({ albedo: px(w, h), geo: px(w, h), mat: px(w, h) });
const peint = (s: Surface, x: number, y: number, c: RGB, haut: boolean, z: number, lueur: number) => { const i = (y * s.albedo.w + x) * 4; s.albedo.data.set([...c, 255], i); s.geo.data.set([128, haut ? 250 : 128, Math.max(0, Math.min(255, z)), 255], i); s.mat.data.set([lueur * 255, 0, 0, 255], i); };
const met = (s: Surface, x: number, y: number, c: number, haut: boolean, z: number, lueur: number) => { const i = (y * s.albedo.w + x) * 4; s.albedo.data.set([c, c, c, 255], i); s.geo.data.set([128, haut ? 250 : 128, Math.max(0, Math.min(255, z)), 255], i); s.mat.data.set([lueur * 255, 0, 0, 255], i); };
/** Une fente : un trait de lumière, puis ce qui en reste sur l'arête de la lambourde, et trois miettes plus bas. */
const FENTE: Frame = (() => { const s = vide(1, 24); for (let y = 0; y < 24; y++) if (y < 15 || y === 15 || y === 19 || y === 23) met(s, 0, y, y < 15 ? 255 - y * 4 : y === 15 ? 200 : 110, false, 157 - y, y < 15 ? .95 : .6); return { surface: s, ax: 0, ay: 23 }; })();
/** Le jour de la trappe, vu d'en dessous : l'épaisseur du plancher sur trois côtés, puis de la lumière, plus vive au milieu ; `nuit` : la salle est éteinte, il reste les étoiles. */
const JOUR_R: readonly RGB[] = [[96, 58, 44], [168, 96, 52], [226, 146, 72], [250, 194, 112], [255, 232, 178]], NUIT_R: readonly RGB[] = [[18, 20, 46], [26, 34, 74], [34, 48, 100], [46, 66, 128], [60, 84, 150]];
const jour = (nuit: boolean): Frame => {
  const w = T.x1 - T.x0, h = 24, s = vide(w, h), R = nuit ? NUIT_R : JOUR_R, B = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const b = Math.min(x, w - 1 - x), etoile = nuit && [[9, 5], [15, 14], [29, 4], [34, 12], [24, 19], [7, 17]].some(([u, v]) => u === x && v === y), q = 1.12 - Math.hypot((x - w / 2) / (w * .56), (y - 5) / 25), n = Math.max(0, Math.min(4, Math.floor(q * 4.4 + (B[(y & 3) * 4 + (x & 3)]! / 16 - .5) * .9)));
    const c: RGB = etoile ? [226, 236, 255] : b < 3 ? (b === 2 ? R[1]! : R[0]!) : R[n]!; peint(s, x, y, c, false, 152 - y, etoile ? 1 : b < 3 ? .35 : nuit ? .7 : .9);
  } return { surface: s, ax: 0, ay: h - 1 };
};
/** La nappe au pied de l'échelle : elle a quatre coins, comme la trappe. En trame : le plancher reste dessous. */
const nappe = (c: RGB): Frame => { const w = T.x1 - T.x0 + 12, h = 22, s = vide(w, h); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const b = Math.min(x - (h - y) * .3, w - 1 - x - y * .3, y, h - 1 - y); if (b < 0 || (x + y & 1) || b < 2 && (x & 2)) continue; peint(s, x, y, c, true, 0, .3); } return { surface: s, ax: w >> 1, ay: 0 }; };
/** Deux lames manquent, juste au-dessus du géant : on voit leur épaisseur et ce qui en est resté, cassé net ; et tout le jour de là-haut tombe sur lui. */
const TROU: Frame = (() => {
  const w = 19, s = vide(w, 24), reste = [0, 0, 5, 6, 4, 6, 3, 2, 3, 0, 0, 0, 0, 2, 4, 3, 5, 0, 0]; for (let y = 0; y < 20; y++) for (let x = 0; x < w; x++) {
    const bois = y < reste[x]! || x < 2 || x > w - 3, bord = !bois && (x === 2 || x === w - 3 || y === reste[x]!); met(s, x, y, bois ? (y === reste[x]! - 1 && x > 1 && x < w - 2 ? 120 : 34) : bord ? 150 : 255 - Math.round(Math.abs(x - 9) * 5) - y * 2, false, 157 - y, bois ? .12 : bord ? .6 : .98);
  } return { surface: s, ax: 9, ay: 23 };
})();
/** Une lame fendue, au-dessus de l'affiche : un jour de quatre pixels, et tout ce qu'il laisse passer tombe sur elle. */
const FELURE: Frame = (() => { const w = 6, s = vide(w, 24), bord = [2, 1, 1, 0, 0, 0, 1, 1, 0, 0, 0, 0, 1, 1, 1, 0, 0, 1, 1, 2]; for (let y = 0; y < 20; y++) for (let x = 0; x < w; x++) { const d = Math.min(x, w - 1 - x); if (d >= bord[y]!) met(s, x, y, d === bord[y] ? 170 : 255 - y * 2, false, 157 - y, d === bord[y] ? .6 : .98); } return { surface: s, ax: 3, ay: 23 }; })();
/** Où il tombe : une flaque aux pieds du géant, en trame ; une lame sur deux la reçoit un peu plus loin. */
const FLAQUE: Frame = (() => { const w = 60, h = 20, s = vide(w, h); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const q = Math.hypot((x - w / 2 + (y >> 2 & 1) * 5 - 2) / (w / 2 - 4), (y - h / 2) / (h / 2)); if (q > 1 || (x + y & 1)) continue; met(s, x, y, q > .7 ? 150 : 215, true, 0, .2); } return { surface: s, ax: w >> 1, ay: h >> 1 }; })();
/** Un pas là-haut : d'où, vers où, à quelle allure, quand. */
interface Passant { x: number; v: number; t: number; pas: number; loin: number }
const CHAUD: RGB = [1, .74, .4], NUIT: RGB = [.6, .74, 1];
export class Dessus {
  private readonly fentes: { s: DrawSprite; x: number; k: number }[] = []; private readonly couleur: RGB; private readonly gens: Passant[] = []; private readonly bruits: { t: number; id: 'seat_up' | 'audience_cough'; x: number; g: number }[]; private readonly lampe: Light | undefined; private readonly jourLampe: number; private readonly soupirail: Light | undefined; private readonly rais: { r: Shaft; f: { s: DrawSprite; k: number } }[]; private t = 0; private readonly fond: number; private readonly surLui: Light; private readonly surElle: Light; private readonly felure: DrawSprite; private readonly filet: Shaft; private readonly trou: DrawSprite; private readonly flaque: DrawSprite; private readonly rai: Shaft; private vif = 1;
  /** `vides` : la salle a eu sa fin, on l'entend s'en aller ; sinon elle attend, et elle tousse. `tard` : on reprend plus loin, ils sont déjà partis. */
  constructor(private readonly w: World, private readonly vides: boolean, tard: boolean) {
    this.couleur = vides ? NUIT : CHAUD; this.fond = vides ? .78 : .74; const c = this.couleur;
    FENTES.forEach((x, i) => { if (x > T.x0 - 6 && x < T.x1 + 6 || Math.abs(x - G.geant.x) < 13 || Math.abs(x - (G.affiche.x0 + G.affiche.x1) / 2) < 5) return; const k = [1, .3, .72, 0, .9, .5, .16, .84][(i * 5 + (i >> 2)) % 8]!; if (!k) return; const s: DrawSprite = { frame: FENTE, x, y: N + 10.5, z: 134, tint: c }; this.fentes.push({ s, x, k }); w.extraSprites.push(s); });
    w.extraSprites.push({ frame: jour(vides), x: T.x0, y: N + 1.6, z: 129 }, { frame: nappe(vides ? [62, 78, 128] : [214, 138, 66]), x: AXE + 5, y: N + 12, z: 0 });
    this.lampe = w.lights.find(l => l.id === 'trappe'); if (this.lampe) { this.lampe.color = vides ? [.5, .62, 1] : [1, .72, .42]; this.lampe.intensity = vides ? 1.05 : .9; } this.jourLampe = this.lampe?.intensity ?? 0; this.soupirail = w.lights.find(l => l.id === 'soupirail');
    // et le géant : on voit d'abord d'où vient la lumière, puis sur qui elle tombe
    const X = G.geant.x; this.trou = { frame: TROU, x: X, y: N + 10.6, z: 134, tint: c }; this.flaque = { frame: FLAQUE, x: X, y: G.geant.y + 6, z: 0, tint: c }; w.extraSprites.push(this.trou, this.flaque); this.surLui = { id: 'trou', pos: { x: X, y: G.geant.y + 26, z: 122 }, radius: 112, color: c, intensity: 0, flicker: 0, castsShadow: false, lointaine: true }; w.lights.push(this.surLui);
    // et l'affiche, sur le chemin : on y a vu un ange avant de voir son ombre. Presque blanc dans les deux cas, sinon l'or et le rouge s'y perdent
    const A = (G.affiche.x0 + G.affiche.x1) / 2, clair: RGB = vides ? [.92, .92, 1] : [1, .86, .6]; this.felure = { frame: FELURE, x: A, y: N + 10.6, z: 134, tint: c }; w.extraSprites.push(this.felure); this.surElle = { id: 'affiche', pos: { x: A, y: N + 22, z: 98 }, radius: 78, color: clair, intensity: 0, flicker: 0, castsShadow: false, lointaine: true }; w.lights.push(this.surElle);
    // la poussière montre le chemin de la lumière : la trappe, et les six fentes les plus larges de ce côté-ci. Pas dans la loge : là-bas, ce sont les ombres qu'on lit
    const larges = this.fentes.filter(f => f.x < G.loge.x0 && f.k > .85).filter((_, i) => i % 2 === 0).slice(0, 6); w.ambience.shafts = [{ x0: T.x0 + 1, x1: T.x1 + 1, top: 22, bottom: N + 44, slant: .06, strength: vides ? 1 : 1.05 }, this.rai = { x0: X - 7, x1: X + 7, top: 24, bottom: N + 40, slant: 0, strength: 0 }, this.filet = { x0: A - 3, x1: A + 3, top: 24, bottom: N - G.affiche.z0, slant: 0, strength: 0 }];
    this.rais = larges.map(f => { const r: Shaft = { x0: f.x - 2, x1: f.x + 3, top: 26, bottom: N + 70, slant: .03, strength: 0 }; w.ambience.shafts.push(r); return { r, f }; });
    // cinq qui descendent de la scène l'un après l'autre et s'en vont vers la rue ; les autres, on ne les entend que se lever
    if (vides && !tard) this.gens.push(...([[96, 44, 1.2], [140, 52, 3.1], [70, 40, 5.4], [210, 47, 7.2], [120, 36, 10.5]] as const).map(([x, v, t], i) => ({ x, v, t, pas: 0, loin: i })));
    this.bruits = tard ? [] : vides ? [{ t: .6, id: 'seat_up', x: 150, g: .2 }, { t: 4.4, id: 'seat_up', x: 260, g: .14 }, { t: 8.8, id: 'seat_up', x: 330, g: .1 }] : [{ t: 1.6, id: 'audience_cough', x: 210, g: .4 }, { t: 9, id: 'audience_cough', x: 330, g: .28 }, { t: 21, id: 'audience_cough', x: 150, g: .22 }];
  }
  update(dt: number) {
    const w = this.w; this.t += dt; const l = w.allLights().find(q => q.id === 'lanterne'), pres = l && l.intensity > .3 ? Math.max(0, 1 - Math.hypot(l.pos.x - G.geant.x, l.pos.y - G.geant.y) / 150) : 0;
    // notre flamme approche : à côté d'elle, ce jour-là ne compte plus, et rien ne pâlit les ombres du mur
    this.vif += (1 - .82 * Math.min(1, pres * 2.2) - this.vif) * Math.min(1, dt * 3); let q = this.vides ? 1 : .94 + .06 * Math.sin(this.t * 1.3); while (this.bruits.length && this.bruits[0]!.t < this.t) { const b = this.bruits.shift()!; w.audio.sfx(b.id, { x: b.x, y: N - 40, gain: b.g, rate: .8 }); }
    for (const g of this.gens) {
      if (this.t < g.t) continue; g.x += g.v * dt; g.pas -= dt; if (g.pas > 0) continue; g.pas = 21 / g.v; if (g.x > 620) continue;
      w.audio.sfx('step_wood', { x: g.x, y: N - 40, gain: .34 * Math.exp(-(this.t - g.t) * .16), rate: .62 }); if (g.x < 420) w.burst('dust', { x: g.x + 3, y: N + 11, z: 133 }, 2);
    }
    let e = this.vides ? 1 : .94 + .06 * Math.sin(this.t * 1.3 + 2); for (const g of this.gens) if (this.t > g.t) { const d = Math.abs(G.geant.x - g.x), da = Math.abs(this.felure.x - g.x); if (d < 20) q *= d < 11 ? .25 : .6; if (da < 14) e *= da < 8 ? .3 : .6; }
    // le moteur n'éclaire qu'avec six lumières à la fois : celles qui ne touchent rien de l'image s'effacent, sinon c'est l'auréole qui manque
    const x = w.player.pos.x; if (this.lampe) this.lampe.intensity = this.jourLampe * Math.max(0, Math.min(1, (440 - x) / 30)); if (this.soupirail) this.soupirail.intensity = .42 * Math.max(0, Math.min(1, (x - 440) / 40));
    const C = this.couleur, teinte = (k: number): RGB => [C[0] * k, C[1] * k, C[2] * k]; this.trou.tint = teinte(q); this.flaque.tint = teinte(q * (.35 + .65 * this.vif)); this.surLui.intensity = x > 620 ? 0 : (this.vides ? 1.15 : 1) * q * this.vif; this.felure.tint = teinte(e); this.surElle.intensity = x > 510 ? 0 : 1.25 * e * (.22 + .78 * this.vif); this.filet.strength = 1.1 * e * (.4 + .6 * this.vif); this.rai.strength = (this.vides ? 1.5 : 1.35) * q * (.3 + .7 * this.vif);
    // sous un pied, la lame ne laisse plus rien passer ; la salle, elle, respire un peu
    for (const f of this.fentes) { let k = f.k * (this.fond + (this.vides ? 0 : .1 * Math.sin(this.t * 1.3 + f.x * .05))); for (const g of this.gens) if (this.t > g.t) { const d = Math.abs(f.x - g.x); if (d < 15) k *= d < 9 ? .04 : .4; } const c = this.couleur; f.s.tint = [c[0] * k, c[1] * k, c[2] * k]; const r = this.rais.find(q => q.f === f); if (r) r.r.strength = 2.1 * k; }
  }
}
