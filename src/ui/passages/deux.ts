/** I -> II, BARRICADES. Il redescend vers la ville, le soleil dans le dos des maisons. Sur son passage les volets se ferment ; puis tout ce qu'on avait dans les maisons tombe dans la rue. */
import type { CharSet } from '../../art/chars';
import { bayer, Buf, clamp, mix, noise, rng, smooth, hash } from '../gfx';
import { corps, halo, Heros, type Jour } from './corps';
import { Ciel, FORMES, grains, maisons, noir, Plan, poser, poudre, SOIR, teinte, tourner, vignette, type Fenetre, type Grain, type Note, type Passage, type Piece } from './decor';
import { Nom } from './lettres';

const SOL = 214, SX = 318, SY = 112, FIN_X = 560, V = 62;
/** où l'on s'arrête, à l'écran */
const PLACE = 118;
interface Chute { p: Piece; f: string; a: number; x: number; y: number; t: number; tour: number; ton: number; fait: boolean }
export class Deux implements Passage {
  readonly dur = 14.2; readonly notes: Note[] = []; private t = 0; private cam = 0; private readonly h: Heros; private readonly ciel = new Ciel(SX, 150, 60); private readonly R = rng(41);
  private readonly loin = maisons(700, 74, 5, [13, 30, 14, 58], { fen: 'points' }); private readonly milieu = maisons(900, 96, 12, [22, 46, 26, 74], { fen: 'points' });
  private readonly rue: Plan; private readonly nom = new Nom('II', 'BARRICADES'); private readonly chutes: Chute[] = []; private readonly tas: Plan; private readonly poussiere: Grain[] = []; private secousse = 0; private dernier = 0; private lampe = 1;
  constructor(set: CharSet) {
    this.h = new Heros(set, 96, SOL + 3); this.rue = maisons(1300, 200, 23, [64, 104, 104, 176], { fen: 'vraies', trous: [[262, 318], [566, 1300]], toit: 1.5 });
    this.tas = new Plan(360, 250); this.empiler(); this.cam = 0;
  }
  /** La barricade : chaque chose descend jusqu'à se coincer dans ce qui est déjà tombé. Le tas monte vers la droite et finit par boucher le soleil. */
  private empiler() {
    const W = this.tas.w, H = this.tas.h, O = new Uint8Array(W * H), R = rng(77), vise = (x: number) => 22 + 150 * smooth(34, 128, x) + 8 * Math.sin(x * .07) + 6 * Math.sin(x * .19);
    const essai = (f: string, x: number, a: number, serre: number) => {
      const p = tourner(FORMES[f]!, a), L: [number, number][] = []; let bas = 0, haut = 999; for (let j = 0; j < p.h; j++) for (let i = 0; i < p.w; i++) if (p.m[j * p.w + i]) { L.push([i, j]); bas = Math.max(bas, j); haut = Math.min(haut, j); }
      const trop = (y: number) => { if (y + bas > H - 1) return true; let n = 0; const max = L.length * serre; for (const [i, j] of L) { const X = x - p.ax + i, Y = y + j; if (X >= 0 && X < W && Y >= 0 && O[Y * W + X]) if (++n > max) return true; } return false; };
      let y = -bas; while (!trop(y + 6)) y += 6; while (!trop(y + 1)) y++; return { p, L, x, y, f, a, haut: H - y - haut };
    };
    const garde = (e: ReturnType<typeof essai>, t: number) => { for (const [i, j] of e.L) { const X = e.x - e.p.ax + i, Y = e.y + j; if (X >= 0 && X < W && Y >= 0) O[Y * W + X] = 1; } this.chutes.push({ p: e.p, f: e.f, a: e.a, x: e.x, y: e.y + e.p.ay, t, tour: (R() - .5) * 3.4, ton: (R() - .5) * .11, fait: false }); };
    garde(essai('planche', 58, .1, 0), 6.15); garde(essai('charrette', 172, -.07, 0), 7.02); garde(essai('armoire', 292, 1.5, .1), 7.34); garde(essai('table', 84, 3.05, .08), 7.56);
    const suite = ['porte', 'tonneau', 'armoire', 'caisse', 'lit', 'volet', 'table', 'caisse', 'porte', 'chaise', 'tonneau', 'armoire', 'caisse', 'volet', 'banc', 'porte', 'armoire', 'caisse', 'roue', 'table', 'tonneau', 'cadre', 'porte', 'lit', 'caisse', 'poutre', 'volet', 'armoire', 'chaise', 'echelle'];
    const long0 = (f: string) => f === 'planche' || f === 'poutre' || f === 'echelle'; let t = 7.72; for (let i = 0; i < 110; i++) {
      const f = suite[i % suite.length]!; let mieux: ReturnType<typeof essai> | null = null, note = -1e9;
      for (let k = 0; k < 20; k++) { const x = Math.round((long0(f) ? 90 : 26) + R() * (W - (long0(f) ? 110 : 34))), long = f === 'planche' || f === 'poutre', a = long ? (R() < .5 ? -1 : 1) * (.45 + R() * .6) : f === 'echelle' ? 1.57 + (R() - .5) * 1.2 : Math.round(R() * 4) * Math.PI / 2 + (R() - .5) * .5, e = essai(f, x, a, .27), reste = vise(x) - e.haut, n = reste < -8 ? -1e6 : e.y * .8 + Math.min(reste, 60) * .5; if (n > note) { note = n; mieux = e; } }
      if (!mieux || note < -1e5) continue; garde(mieux, t); t += mix(.12, .024, Math.min(1, i / 36));
    }
    garde(essai('chaise', 104, .35, .06), t + .34); this.fin = t + .34;
  }
  /** la dernière chose est tombée */
  private fin = 10;
  private note(nom: string, x = 240, gain = .5, rate = 1) { this.notes.push([this.t, nom, { x, gain, rate }]); }
  step(dt: number) {
    const t = this.t += dt, h = this.h, X1 = FIN_X + PLACE - 118;
    // il marche ; la première planche l'arrête
    if (h.x < X1 && t < 6.2) { const v = V * smooth(0, .3, t + .2); if (h.marche(v * dt, 'walk_l_e')) this.note('step_stone', h.x - this.cam, .3, .95 + this.R() * .1); }
    else if (t < 6.62) { if (h.arrete('arret_l_e', dt)) this.note('step_stone', h.x - this.cam, .18, .9); } else if (t < 9.0) h.tient('idle_l_e', dt); else if (t < 11.6) h.tient('look_up_l_e', dt); else h.tient('look_up_l_e', dt);
    const but = clamp(h.x - PLACE - 26 * smooth(5.2, .5, t), 0, 900) + 0, k = smooth(0, 1.2, t); this.cam += (Math.max(0, h.x - mix(176, PLACE, smooth(3.4, 6.6, t))) - this.cam) * Math.min(1, dt * (2.2 + 2 * k)) + but * 0;
    // les volets
    for (const f of this.rue.fen) { const x = f.x - this.cam; if (f.a > 1e8 && x < h.x - this.cam + 34 + (f.qui * 13) % 30 && t > .7) { f.a = t; if (x > -20) this.note(this.R() < .5 ? 'shutter' : 'door_push', x, .42, .9 + this.R() * .3); } }
    // ce qui tombe
    for (const c of this.chutes) if (!c.fait && t >= c.t) {
      c.fait = true; const gros = c.p.w * c.p.h > 2400; this.secousse = Math.max(this.secousse, gros ? 2.4 : 1.2); this.dernier = t; const x0 = this.tasX + c.x; poudre(this.poussiere, x0, Math.min(SOL, this.tasY + c.y + c.p.ay - 4), c.p.w * .8, gros ? 14 : 7, this.R, gros ? 1.2 : .8);
      const P = this.tas; for (let j = 0; j < c.p.h; j++) for (let i = 0; i < c.p.w; i++) { const q = c.p.m[j * c.p.w + i]!; if (q) P.pix(c.x - c.p.ax + i, Math.round(c.y) - c.p.ay + j, c.ton + (q === 2 ? -.045 : 0)); } P.neuf(); // chacun garde son contour
      for (let j = 0; j < c.p.h; j++) for (let i = 0; i < c.p.w; i++) if (c.p.m[j * c.p.w + i] && (j === 0 || !c.p.m[(j - 1) * c.p.w + i] || !c.p.m[j * c.p.w + i - 1])) { const X = c.x - c.p.ax + i, Y = Math.round(c.y) - c.p.ay + j; if (X >= 0 && X < P.w && Y >= 0 && Y < P.h) P.t[Y * P.w + X]! += .085; }
      const son = c.f === 'planche' || c.f === 'poutre' || c.f === 'echelle' ? 'plank_fall' : c.f === 'roue' || c.f === 'charrette' ? 'roue_bois' : c.f === 'seau' ? 'item_drop_metal' : c.f === 'cadre' ? 'vaisselle' : gros ? 'planches' : 'item_drop_bois'; this.note(son, x0 - this.cam, gros ? .62 : .46, .85 + this.R() * .3); if (gros) this.note('land', x0 - this.cam, .5, .7);
    }
    this.secousse *= Math.exp(-dt * 11); this.lampe = 1 + .06 * Math.sin(t * 9) + .04 * Math.sin(t * 23);
  }
  private get tasX() { return FIN_X - PLACE + 146; } private get tasY() { return SOL - this.tas.h + 4; }
  draw(b: Buf) {
    const t = this.t, sec = this.secousse > .25 ? Math.round(this.secousse * (Math.floor(t * 30) % 2 ? .5 : -.5)) : 0, cam = Math.round(this.cam), y = sec; const f = this.h;
    this.ciel.draw(b, cam * .02, 0); this.loin.draw(b, cam * .08 + 20, 96, { R: SOIR, fond: .36, voile: .34, fil: .3, sx: SX, sy: SY, portee: 90, fen: w => ({ k: 1.1 * smooth(w.x * .012 + 1.6, w.x * .012 + 1.2, t), ouvert: 1 }) });
    this.milieu.draw(b, cam * .26 + 10, 118, { R: SOIR, fond: .2, voile: .26, fil: .5, sx: SX, sy: SY, portee: 100, fen: w => ({ k: 1.05 * smooth(w.x * .008 + 2.9, w.x * .008 + 2.5, t), ouvert: 1 }) });
    // la rue où il marche, et ses maisons
    const ouvre = (w: Fenetre) => { const q = t - w.a; return { k: q < 0 ? 1 : 1 - smooth(.34, .95, q), ouvert: q < 0 ? 1 : (1 - clamp(q / .24)) ** 1.6 }; };
    this.rue.draw(b, cam, SOL - 200 + y, { R: SOIR, fond: .19, voile: .05, fil: .62, sx: SX, sy: SY, portee: 130, fen: ouvre });
    this.sol(b, cam, y);
    // le tas, et ce qui est encore en l'air
    this.tas.draw(b, cam - this.tasX, this.tasY + y, { R: SOIR, fond: .1, voile: .1, fil: .5, sx: SX, sy: SY, portee: 105 });
    for (const c of this.chutes) if (!c.fait && c.t - t < .62) { const q = c.t - t, yy = this.tasY + c.y - 1050 * q * q - 60 * q; if (yy < -70) continue; poser(b, q < .02 ? c.p : tourner(FORMES[c.f]!, c.a + c.tour * q), this.tasX + c.x - cam, yy + y, { R: SOIR, fond: .1 + c.ton, fil: .55, sx: SX, sy: SY }); }
    grains(b, this.poussiere, 1 / 60, cam, SOIR, SX, SY);
    // lui
    const X = Math.round(f.x) - cam, fl = f.flamme(cam), jour: Jour = { ramp: SOIR, vers: SX > X ? [1, -.4] : [-1, -.4], fil: .5, fond: .2, rouge: 1.05, ...(fl ? { lampe: { ...fl, k: .8 * this.lampe, r: 26 } } : {}) };
    if (fl) { halo(b, fl.x, fl.y + y, 46 * this.lampe, .42); } f.draw(b, cam, jour);
    if (fl) { b.set(fl.x, fl.y, SOIR[SOIR.length - 1]!); b.set(fl.x, fl.y - 1, SOIR[SOIR.length - 1]!); }
    vignette(b, .75); this.nom.draw(b, 240, 50, smooth(this.fin + .5, this.fin + 2, t), { x: SX, y: 170 }, t);
    noir(b, Math.max(1 - smooth(0, .9, t), smooth(this.dur - .9, this.dur - .1, t)));
  }
  /** Le pavé. Le soleil rase : chaque maison, le tas et lui-même couchent leur ombre vers nous. */
  private readonly hauts = new Float32Array(480);
  private sol(b: Buf, cam: number, y0: number) {
    const H = this.hauts.fill(0), g = this.h.frame.surface.albedo, tx = Math.round(this.tasX) - cam; const jour = new Float32Array(480);
    for (let x = 0; x < 480; x++) {
      const i = x + cam; if (i < this.rue.w) for (let j = 0; j < 200; j += 2) if (this.rue.m[j * this.rue.w + i]) { H[x] = 200 - j; break; }
      const q = x - tx; if (q >= 0 && q < this.tas.w) { let trous = 0; for (let j = this.tas.h - 74; j < this.tas.h - 4; j++) if (!this.tas.m[j * this.tas.w + q]) trous++; let haut = 0; for (let j = 0; j < this.tas.h; j++) if (this.tas.m[j * this.tas.w + q]) { haut = this.tas.h - j; break; } if (haut > H[x]!) { H[x] = haut; jour[x] = haut > 70 ? trous / 70 : 0; } }
    }
    const fx = Math.round(this.h.x) - cam, f = this.h.frame;
    for (let y = SOL + y0; y < 270; y++) for (let x = 0; x < 480; x++) {
      const d = y - SOL - y0, z = 1 + d / 40, wx = (x - 240) / z + 240 + cam, row = Math.floor(Math.log(1 + d / 14) * 7), cx = Math.floor((wx + (row % 2) * 9) / 18), g0 = Math.exp(-(((x - SX) / (120 + d)) ** 2)); let t = .13 + (hash(cx, row, 9) - .5) * .05 + (noise(wx * .3, d * .8, 4) - .5) * .05, l = .5 * g0 * Math.exp(-d / 60) + .1;
      const v = Math.min(1, clamp((d - H[clamp(x, 0, 479)]! * 1.3) / 8 + .5)); l *= Math.max(v, .75 * jour[x]!);
      const u = Math.round((x - fx) / (1 + d / 110)) + f.ax, hh = f.ay - Math.round((d - 3) / 1.35); if (d > 2 && u >= 0 && u < g.w && hh >= 0 && hh < g.h && g.data[(hh * g.w + u) * 4 + 3]! > 127) l *= .12;
      if (d === 0) t += .1 * g0; b.px[y * 480 + x] = teinte(SOIR, t * (1 - d / 90) + l, x + cam, y);
    }
  }
}
export { corps, bayer };
