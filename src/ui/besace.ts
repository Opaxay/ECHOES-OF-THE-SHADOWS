/**
 * LE SAC, EN GRAND. Le même pan de cape que la barre du bas, posé à plat devant nous : à gauche les outils, et dessous la ceinture avec ses deux passants, un par touche rapide ; à droite les quatre poches et ce qu'on transporte.
 * On va sur un outil, on appuie sur l'une des deux touches : il passe dans ce passant. S'il était dans l'autre, les deux se croisent. À la souris, on le prend et on le pose.
 * La clochette a sa touche à elle et ne va pas à la ceinture. Un rond pointillé : rien encore.
 */
import { MODELS } from '../art/models';
import { voxelFrame } from '../art/voxsprite';
import type { AudioEngine, Flip, ItemId, VoxelModel } from '../core/types';
import type { GameInput } from '../input/input';
import { estOutil, paireDe, ranger, RAPIDES, type Outil } from '../input/outils';
import { drawText, TEXT, textWidth } from './font';
import { bayer, Buf, clamp, easeOut, hash, hex, INK, IVORY, noise, RAMP, rgba, type Color } from './gfx';
import { codeFor, drawIcon, iconWidth } from './icons';
import type { HudWorld } from './index';
import type { Options } from './options';
import { outil, TOUS, type Dessin } from './outils';
import { tr } from './strings';

/** Le pan d'étoffe ; les outils ; la ceinture ; les poches. En px d'écran. */
const P = { x: 42, y: 24, w: 396, h: 224 }, RONDS = { x: [94, 150, 206], y: [80, 131], r: 23 }, NOM = 159, CEINTURE = { x0: 62, x1: 240, y: 194, h: 24, x: [116, 184], r: 20 }, POCHES = { x: [266, 346], y: [52, 142], w: 72, h: 82 };
const FIL = hex('a8b8e0'), CUIR = [hex('2a1626'), hex('4a2832'), hex('60343a'), hex('8a5040')] as const, OMBRE = hex('0d0b1e');
/** s : un outil passe d'un passant à l'autre ; une chose refusée tremble */
const VOL = .3, NON = .32;
type Monde = HudWorld & { flags?: Record<string, number> };

/** Un rond cousu. `vide` : seulement le pointillé, pour ce qui viendra. */
function rond(r: number, vide = false): Buf {
  const D = r * 2 + 1, b = new Buf(D, D), R = RAMP.robe; for (let y = 0; y < D; y++) for (let x = 0; x < D; x++) {
    const a = Math.atan2(y - r, x - r), d = Math.hypot(x - r, y - r), bord = r + .2 - hash(Math.round(a * 14), 4) * 1.1; if (d > bord) continue; const fil = Math.abs(d - (r - 3.2)) < .55;
    if (fil) { if (Math.floor((a + Math.PI) * r * .36) % 2) b.set(x, y, vide ? R[2]! : FIL); else if (!vide) b.set(x, y, R[0]!); continue; } if (vide) continue;
    b.set(x, y, d > r - 3.2 ? R[Math.round(clamp(1.5 + (-(y - r) - (x - r) * .4) / r * .6 + (bayer(x, y) - .5) * .8, 0, 2))]! : R[bayer(x, y) + y / 190 > .84 ? 1 : 0]!);
  } return b;
}
const pointille = (b: Buf, x0: number, y0: number, x1: number, y1: number, c: Color, pas = 5, plein = 3) => { const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0)); for (let i = 0; i <= n; i++) if (i % pas < plein) b.set(Math.round(x0 + (x1 - x0) * i / n), Math.round(y0 + (y1 - y0) * i / n), c); };

/** Tout ce qui ne bouge pas : l'étoffe et ses plis, l'ourlet, la couture du milieu, la ceinture, les quatre poches. */
function tisser(): Buf {
  const b = new Buf(P.w, P.h), R = RAMP.robe;
  for (let y = 0; y < P.h; y++) for (let x = 0; x < P.w; x++) {
    const fx = Math.floor(hash(y >> 1, x < 9 ? 1 : 2) * 3.4), fy = Math.floor(hash(x >> 1, y < 9 ? 7 : 9) * 2.6); if (x < fx || x >= P.w - fx || y < fy || y >= P.h - fy) continue;
    const pli = Math.sin(x * .045 + y * .016 + 1.2) * .55 + Math.sin(x * .101 - y * .022) * .28 + (noise(x * .04, y * .012, 3) - .5) * .5, loin = Math.hypot((x - 120) / 360, (y - 46) / 230), v = 1.34 + pli * .5 - loin * 1.15;
    b.set(x, y, R[Math.round(clamp(v + (bayer(x, y) - .5) * .7, 0, 2))]!);
  }
  // l'ourlet : le bord rabattu, son ombre, et le fil qui le tient
  const o = 8; for (let y = 3; y < P.h - 3; y++) for (let x = 3; x < P.w - 3; x++) { const d = Math.min(x, y, P.w - 1 - x, P.h - 1 - y); if (d === o) b.set(x, y, R[0]!); else if (d === o - 1 && (x < o || y < o)) b.set(x, y, R[2]!); }
  for (const [x0, y0, x1, y1] of [[6, 5, P.w - 7, 5], [6, P.h - 6, P.w - 7, P.h - 6], [5, 6, 5, P.h - 7], [P.w - 6, 6, P.w - 6, P.h - 7]] as const) pointille(b, x0, y0, x1, y1, FIL, 6, 4);
  // la couture du milieu, au fil de l'écharpe : de petites croix
  const mx = 210; for (let y = 16; y < P.h - 16; y++) { b.set(mx, y, R[0]!); b.set(mx + 1, y, R[2]!); } for (let y = 20; y < P.h - 20; y += 9) for (let i = -2; i <= 2; i++) { b.set(mx + i, y + i, RAMP.echarpe[2]!); b.set(mx + i, y - i, RAMP.echarpe[1]!); }
  // la ceinture : une lanière de cuir, ses trous, sa boucle
  const C = CEINTURE, cy = C.y - P.y, h2 = C.h / 2; for (let y = cy - h2; y <= cy + h2; y++) for (let x = C.x0 - P.x; x <= C.x1 - P.x; x++) { const u = (y - cy) / h2, reste = C.x1 - P.x - x, bout = reste < 11 && Math.abs(u) > Math.sqrt(1 - ((11 - reste) / 11.5) ** 2); if (bout) continue; const e = Math.abs(u) > .93, c = e ? CUIR[0] : CUIR[Math.round(clamp(2 - u * 1.1 + (hash(x >> 1, y, 5) > .86 ? -1 : 0) + (bayer(x, y) - .5) * .8, 1, 3))]!; b.set(x, y, c); }
  for (let x = C.x0 - P.x; x <= C.x1 - P.x - 8; x++) for (let k = 1; k < 4; k++) b.set(x, cy + h2 + k, k < 3 || bayer(x, k) > .5 ? OMBRE : b.get(x, cy + h2 + k)); pointille(b, C.x0 - P.x + 18, cy - h2 + 3, C.x1 - P.x - 10, cy - h2 + 3, RAMP.papier[2]!, 5, 3); pointille(b, C.x0 - P.x + 18, cy + h2 - 3, C.x1 - P.x - 10, cy + h2 - 3, RAMP.papier[1]!, 5, 3);
  const bx = C.x0 - P.x + 6; for (let y = -16; y <= 16; y++) for (let x = -7; x <= 7; x++) { const a = Math.abs(x), v = Math.abs(y), cadre = a <= 7 && v <= 16 && !(a < 4 && v < 13) && !(a === 7 && v === 16); if (cadre) b.set(bx + x, cy + y, a === 7 || v === 16 || (a === 4 && v < 13) || (v === 13 && a < 4) ? RAMP.bronze[1]! : RAMP.bronze[clamp(Math.round(3.4 - x * .18 - y * .05), 2, 5)]!); } for (let x = -5; x < 10; x++) { b.set(bx + x, cy, RAMP.bronze[4]!); b.set(bx + x, cy + 1, RAMP.bronze[1]!); }
  for (const X of [C.x1 - P.x - 14, C.x1 - P.x - 24]) { b.rect(X, cy - 1, 3, 3, CUIR[0]); b.set(X + 2, cy + 1, CUIR[3]); }
  // les poches : le dedans sombre, le bord rabattu, la couture en pointillé
  for (const Y of POCHES.y) for (const X of POCHES.x) { const x0 = X - P.x, y0 = Y - P.y, { w, h } = POCHES; for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const coin = (x < 4 || x > w - 5) && y > h - 5 && Math.hypot(Math.max(0, 4 - x, x - w + 5), y - h + 5) > 4.2; if (coin) continue; const e = x === 0 || x === w - 1 || y === h - 1; if (e) { b.set(x0 + x, y0 + y, R[0]!); continue; }
      if (y < 7) b.set(x0 + x, y0 + y, y === 6 ? OMBRE : y === 3 && x % 5 < 3 && x > 2 && x < w - 4 ? FIL : R[y < 1 ? 3 : bayer(x, y) > .6 ? 2 : 1]!); else b.set(x0 + x, y0 + y, (x === 2 || x === w - 3 || y === h - 3) && (x + y) % 5 < 3 && y > 9 ? R[3]! : y < 11 && bayer(x, y) > (y - 7) / 5 ? OMBRE : R[bayer(x, y) + y / 400 > .86 ? 1 : 0]!); } }
  return b;
}

/** Le même modèle, vu de plus près : sculpté à la taille de la poche au lieu d'être agrandi. */
const proches = new Map<ItemId, VoxelModel>();
function deplus(id: ItemId, w: number, h: number): VoxelModel {
  let m = proches.get(id); if (m) return m; const o = MODELS[id], v = (o.dessin ?? o).fine ?? o.dessin ?? o, s = voxelFrame(o, 0, 0).surface.albedo, k = Math.min(w / s.w, h / s.h, 2.6); m = o.peint || k <= 1 ? o : { ...v, scale: (v.scale ?? 1) * k, dessin: undefined, fine: undefined }; proches.set(id, m); return m;
}
/** Ce qu'on transporte, peint : ses vraies couleurs, et une lampe en haut à gauche. Réduit s'il le faut, pour tenir dans sa poche. */
const objets = new Map<string, Buf>();
function objet(id: ItemId, yaw: number, flip: Flip, w: number, h: number): Buf {
  const cle = `${id},${yaw},${flip}`; let b = objets.get(cle); if (b) return b; const s = voxelFrame(deplus(id, w, h), yaw, flip).surface, { w: W, h: H, data: A } = s.albedo, G = s.geo.data, M = s.mat.data;
  let x0 = W, x1 = 0, y0 = H, y1 = 0; for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (A[(y * W + x) * 4 + 3]) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
  const k = Math.max(1, (x1 - x0 + 1) / w, (y1 - y0 + 1) / h), n = Math.max(1, Math.round((x1 - x0 + 1) / k)), m = Math.max(1, Math.round((y1 - y0 + 1) / k)); b = new Buf(n, m);
  const teinte = (i: number): Color => { const nx = (G[i]! - 128) / 127, nz = (G[i + 1]! - 128) / 127, ny = Math.sqrt(Math.max(0, 1 - nx * nx - nz * nz)), l = Math.max(.3, .34 + .95 * Math.max(0, -.5 * nx + .62 * nz + .6 * ny)) + M[i]! / 255; return rgba(Math.min(255, A[i]! * l * 1.12), Math.min(255, A[i + 1]! * l * .98), Math.min(255, A[i + 2]! * l * .92 + 6)); };
  for (let y = 0; y < m; y++) for (let x = 0; x < n; x++) { if (k === 1) { const i = ((y + y0) * W + x + x0) * 4; if (A[i + 3]) b.set(x, y, teinte(i)); continue; }
    // réduit : la teinte la plus présente, et une tige fine garde son point
    let best = -1, lum = -1, pleins = 0; for (let j = 0; j < 9; j++) { const X = Math.min(x1, Math.floor(x0 + (x + (j % 3 + .5) / 3) * k)), Y = Math.min(y1, Math.floor(y0 + (y + (Math.floor(j / 3) + .5) / 3) * k)), i = (Y * W + X) * 4; if (!A[i + 3]) continue; pleins++; const v = A[i]! + A[i + 1]! + A[i + 2]!; if (v > lum) { lum = v; best = i; } } if (pleins >= 3) b.set(x, y, teinte(best)); }
  objets.set(cle, b); return b;
}

interface Vol { o: Outil; x0: number; y0: number; t: number; vers: 0 | 1 }
export class Besace {
  private sel = 0; private time = 0; private vols: Vol[] = []; private non = 0; private touche = [0, 0]; private pris: Outil | null = null; private tire = false;
  private fond: Buf | null = null; private readonly rond = rond(RONDS.r); private readonly vide = rond(RONDS.r, true); private readonly passant = rond(CEINTURE.r);
  /** `range` : les touches ont changé de main, à garder */
  constructor(private readonly input: GameInput, private readonly audio: AudioEngine, private readonly options: Options, private readonly range: () => void) {}
  warm() { this.fond ??= tisser(); }
  ouvre() { this.vols = []; this.pris = null; this.tire = false; this.non = 0; this.touche = [0, 0]; }

  private a(w: Monde | null, d: Dessin) { const p = w?.player; return !!p && (d === 'lantern' ? p.hasLantern !== false || !!w!.lantern && !w!.lantern.carried : d === 'bell' ? p.hasBell !== false : !!p.hasHelmet); }
  /** Loin de lui : posée quelque part, on ne voit que son creux. */
  private loin(w: Monde | null, d: Dessin) { return d === 'lantern' && !!w?.lantern && !w.lantern.carried; }
  private place(i: 0 | 1) { return { x: CEINTURE.x[i]!, y: CEINTURE.y }; }
  private mettre(w: Monde, d: Dessin, i: 0 | 1, x = RONDS.x[TOUS.indexOf(d)]!, y = RONDS.y[0]!) {
    if (!estOutil(d) || !this.a(w, d)) { this.non = NON; this.audio.sfx('item_refuse', { gain: .5 }); return; }
    const avant = paireDe(w.flags ??= {}), de = avant.indexOf(d); this.touche[i] = 1; if (!ranger(w.flags, d, i)) { this.audio.sfx('touch', { gain: .6 }); return; }
    // celui qui était là prend la place laissée : les deux se croisent
    this.vols = [{ o: d, x0: de < 0 ? x : this.pris ? x : this.place(de as 0 | 1).x, y0: de < 0 || this.pris ? y : CEINTURE.y, t: 0, vers: i }]; if (de >= 0) this.vols.push({ o: avant[i], ...{ x0: this.place(i).x, y0: CEINTURE.y }, t: 0, vers: (1 - i) as 0 | 1 });
    this.input.porter?.(paireDe(w.flags)); this.audio.sfx('grip', { gain: .7, rate: 1.1 }); this.audio.sfx('cape', { gain: .35, rate: 1.4 }); this.range();
  }
  /** Le rond sous ce point : un outil, ou un passant. */
  private sous(x: number, y: number): { d: Dessin } | { i: 0 | 1 } | null { for (const [n, d] of TOUS.entries()) if (Math.hypot(x - RONDS.x[n]!, y - RONDS.y[0]!) < RONDS.r + 2) return { d }; for (const i of [0, 1] as const) if (Math.abs(x - CEINTURE.x[i]!) < CEINTURE.r + 8 && y > CEINTURE.y - CEINTURE.r - 4 && y < CEINTURE.y + CEINTURE.r + 20) return { i }; return null; }

  /** Renvoie vrai quand le joueur referme. */
  update(dt: number, w: Monde | null): boolean {
    this.time += dt; this.non = Math.max(0, this.non - dt); for (const i of [0, 1]) this.touche[i] = Math.max(0, this.touche[i]! - dt / .3);
    for (const v of this.vols) { const t = v.t; v.t += dt / VOL; if (t < 1 && v.t >= 1) { this.touche[v.vers] = 1; this.audio.sfx('touch', { gain: .7, rate: v.vers ? 1.05 : .95 }); } } this.vols = this.vols.filter(v => v.t < 1);
    const { input } = this, p = input.pointer; if (!w) return input.pressed('cancel') || input.pressed('journal') || input.pressed('pause'); const cur = TOUS[this.sel]!, rapide = RAPIDES.findIndex(q => input.pressed(q)); if (!this.a(w, cur)) this.sel = 0;
    // une touche rapide passe avant tout, quelle qu'elle soit : le joueur a pu la mettre sur une touche de menu
    if (rapide >= 0 && !(p.click && this.sous(p.x, p.y))) { this.pris = null; this.mettre(w, TOUS[this.sel]!, rapide as 0 | 1); return false; }
    if (input.pressed('journal') || input.pressed('cancel') || input.pressed('pause') || (p.back && !this.pris)) return true; if (p.back) this.pris = null;
    const q = this.sous(p.x, p.y); if (p.moved && q && 'd' in q && !this.pris && this.a(w, q.d) && TOUS[this.sel] !== q.d) { this.sel = TOUS.indexOf(q.d); this.audio.sfx('ui_move', { gain: .6 }); }
    if (p.click) {
      if (this.pris) { if (q && 'i' in q) this.mettre(w, this.pris, q.i, p.x, p.y); this.pris = null; }
      else if (q) { const d = 'd' in q ? q.d : paireDe(w.flags ?? {})[q.i]; if (!this.a(w, d)) { /* un rond vide ne répond pas */ } else if (!estOutil(d)) { this.sel = TOUS.indexOf(d); this.mettre(w, d, 0); } else { this.sel = TOUS.indexOf(d); this.pris = d; this.tire = true; this.audio.sfx('touch', { gain: .6, rate: 1.2 }); } }
      else if (p.x < P.x - 6 || p.x > P.x + P.w + 6 || p.y < 18 || p.y > P.y + P.h + 6) return true;
    } else if (this.pris && this.tire && !p.down) { this.tire = false; if (q && 'i' in q && paireDe(w.flags ?? {})[q.i] !== this.pris) { this.mettre(w, this.pris, q.i, p.x, p.y); this.pris = null; } } // lâché sur un passant ; lâché là où on l'a pris, il reste au bout de la souris
    const pas = (input.pressed('right') || input.pressed('down') ? 1 : 0) - (input.pressed('left') || input.pressed('up') ? 1 : 0) + Math.sign(p.wheel);
    if (pas) { const n = TOUS.length; for (let k = 1; k <= n; k++) { const s = (this.sel + pas * k + n * k) % n; if (this.a(w, TOUS[s]!)) { if (s !== this.sel) { this.sel = s; this.audio.sfx('ui_move'); } break; } } this.pris = null; }
    // sans toucher aux touches rapides : valider le fait passer de l'autre côté
    if (input.pressed('confirm') && !p.click) { const d = TOUS[this.sel]!, i = estOutil(d) ? paireDe(w.flags ?? {}).indexOf(d) : 0; this.mettre(w, d, i === 0 ? 1 : 0); }
    return false;
  }

  /** Le tampon est vide. `k` 0..1 : il monte du bas de l'image. */
  draw(b: Buf, w: Monde | null, k: number) {
    this.fond ??= tisser(); const dy = Math.round((1 - easeOut(k)) * 262), { px } = b, { input, options: o } = this, T = this.time; for (let i = 0; i < px.length; i++) px[i] = ((Math.round(VOILE[i]! * easeOut(k)) << 24) | 0x1e0b0d) >>> 0; b.blit(this.fond, P.x, P.y + dy); if (!w) return;
    const mot = (s: string, x: number, y: number, c: Color, align: 'left' | 'center' = 'center') => { for (const [u, v] of [[-1, 0], [1, 0], [0, -1], [0, 1], [1, 1]] as const) drawText(b, TEXT, s, x + u, y + v + dy, INK, { align }); drawText(b, TEXT, s, x, y + dy, c, { align }); };
    mot(tr(o.lang, 'tools'), 150, 36, FIL); mot(tr(o.lang, 'items'), 342, 36, FIL);
    const pair = paireDe(w.flags ?? {}), pad = input.device === 'pad', kind = o.pad === 'auto' ? input.padKind : o.pad, cle = (a: Parameters<typeof codeFor>[0]) => codeFor(a, input, pad ? 'pad' : 'kbm') ?? codeFor(a, input, pad ? 'kbm' : 'pad');
    const jour = (x: number, y: number, r: number, l: number) => { for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i++) { const d = Math.hypot(i, j) / (r - 3.8); if (d >= 1) continue; const t = l * (.72 - d * d * .5) + (bayer(x + i, y + j) - .5) * .13; if (t > .16) b.set(x + i, y + j, RAMP.pierre[Math.round(clamp(t) * 7)]!); } };
    const pose = (d: Dessin, H: number, x: number, y: number, creux: boolean) => { const s = outil(d, H, creux ? 'creux' : 'la'); b.blit(s, Math.round(x - (s.w - 1) / 2), Math.round(y - (s.h - 1) / 2)); };
    // les outils
    TOUS.forEach((d, n) => {
      const x = RONDS.x[n]!, y = RONDS.y[0]! + dy, la = this.a(w, d), hot = la && n === this.sel, secoue = hot && this.non > 0 ? Math.round(Math.sin(this.non * 44) * 2.4) : 0; b.blit(la ? this.rond : this.vide, x - RONDS.r, y - RONDS.r); if (!la) return;
      if (hot) { jour(x, y, RONDS.r, 1); for (let a = 0; a < 72; a++) if ((a + Math.floor(T * 5)) % 6 < 4) { const q = a / 72 * Math.PI * 2; b.set(Math.round(x + Math.cos(q) * (RONDS.r + 1.6)), Math.round(y + Math.sin(q) * (RONDS.r + 1.6)), IVORY); } }
      if (this.pris === d) pose(d, d === 'helmet' ? 30 : 33, x, y, true); else pose(d, d === 'helmet' ? 30 : 33, x + secoue, y - (hot ? 1 : 0), this.loin(w, d));
    });
    for (const x of RONDS.x) b.blit(this.vide, x - RONDS.r, RONDS.y[1]! + dy - RONDS.r);
    // ce qu'on désigne, et la touche qui attend
    const d = TOUS[this.sel]!, libre = estOutil(d); if (this.a(w, d)) { const nom = tr(o.lang, d); if (libre) mot(nom, 150, NOM, IVORY); else { const c = cle('bell'), lw = c ? iconWidth(c, input, kind) : 0, W = textWidth(TEXT, nom) + 7 + lw, x0 = 150 - (W >> 1); mot(nom, x0, NOM, IVORY, 'left'); if (c) drawIcon(b, c, x0 + W - lw, NOM - 2 + dy, input, { down: T % 1.6 > 1.3 }, kind); } }
    // la ceinture
    for (const i of [0, 1] as const) {
      const { x } = this.place(i), saut = Math.round(Math.sin(this.touche[i]! * Math.PI) * 3), y = CEINTURE.y + dy - saut, q = pair[i], vise = this.pris !== null && Math.abs(input.pointer.x - x) < CEINTURE.r + 8 && Math.abs(input.pointer.y - CEINTURE.y) < CEINTURE.r + 10; b.blit(this.passant, x - CEINTURE.r, y - CEINTURE.r); if (q === d || vise) jour(x, y, CEINTURE.r, vise ? .9 : .55);
      if (!this.vols.some(v => v.vers === i) && this.a(w, q)) pose(q, q === 'helmet' ? 25 : 28, x, y - 1, this.loin(w, q) || this.pris === q);
      const c = cle(RAPIDES[i]); if (c) drawIcon(b, c, x - (iconWidth(c, input, kind) >> 1), CEINTURE.y + CEINTURE.r - 3 + dy, input, { down: this.touche[i]! > .5 || libre && !this.vols.length && (T + i * .8) % 1.6 > 1.38 }, kind);
    }
    // les poches
    for (let i = 0; i < 4; i++) {
      const x = POCHES.x[i % 2]!, y = POCHES.y[i >> 1]! + dy, it = w.player.bag[i]; if (!it) continue; const cx = x + POCHES.w / 2, cy = y + 46, l = i === w.player.slot ? .95 : .62;
      for (let v = 8; v < POCHES.h - 3; v++) for (let u = 3; u < POCHES.w - 3; u++) { const r = Math.hypot((u - POCHES.w / 2) / 33, (v - 48) / 36), t = l * (.78 - r * r * .6) + (bayer(u, v) - .5) * .13; if (t > .16) b.set(x + u, y + v, RAMP.pierre[Math.round(clamp(t) * 7)]!); }
      const pz = w.hand?.pose?.[i] ?? { yaw: 0, flip: 0 as Flip }, s = objet(it, pz.yaw, pz.flip, 52, 56), X = Math.round(cx - s.w / 2), Y = Math.round(cy - s.h / 2); for (let v = 0; v < s.h; v++) for (let u = 0; u < s.w; u++) { const c = s.px[v * s.w + u]!; if (c) { for (const [e, f] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) if (!s.get(u + e, v + f)) b.set(X + u + e, Y + v + f, OMBRE); } } b.blit(s, X, Y);
    }
    for (const v of this.vols) { const t = easeOut(v.t), A = this.place(v.vers), x = v.x0 + (A.x - v.x0) * t, y = v.y0 + (A.y - v.y0) * t - Math.sin(t * Math.PI) * (v.vers ? 15 : -11); pose(v.o, v.o === 'helmet' ? 25 : 28, x, y + dy, false); }
    if (this.pris) pose(this.pris, this.pris === 'helmet' ? 25 : 28, input.pointer.x + 2, input.pointer.y + 4, false);
  }
}
/** Le même voile que sous le carnet, pour passer de l'un à l'autre sans que l'ombre bouge. */
const VOILE = Uint8Array.from({ length: 480 * 270 }, (_, i) => Math.round(255 * clamp(.62 + Math.hypot((i % 480 - 240) / 300, (i / 480 - 130) / 190) * .3)));
