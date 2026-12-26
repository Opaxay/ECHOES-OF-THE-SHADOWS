/** I -> II, BARRICADES. Il redescend vers la ville, le soleil dans le dos des maisons. Sur son passage les volets se ferment.
 *  Puis la caméra recule : on le regardait depuis une fenêtre. Ceux qui sont là la bouchent, planche après planche. */
import type { CharSet } from '../../art/chars';
import { bayer, Buf, clamp, mix, noise, rng, smooth, hash } from '../gfx';
import { halo, Heros, type Jour } from './corps';
import { Ciel, fonte, grains, maisons, noir, Plan, poudre, SOIR, teinte, vignette, voltige, type Fenetre, type Grain, type Note, type Passage, type Pt } from './decor';
import { Nom } from './lettres';

const SOL = 214, SX = 318, SY = 112, DEPART = 190, FIN_X = 640, V = 62, PLACE = 214, W = 480, H = 270;
/** l'ouverture de la fenêtre, et le milieu du recul */
const G = 84, D = 396, HAUT = 26, BAS = 232, CX = 240, CY = 150;
/** où les quatre mains tiennent la planche, où les clous entrent */
const PRISE_F = 156, PRISE_H = 306, CLOU_F = 80, CLOU_H = 404;
interface Planche { y: number; a: number; h: number; t: number; g: number; d: number; ton: number; grain: Float32Array }
/** hauteur, pente, largeur, instant où elle touche le mur. La première y est déjà ; la dernière attend. */
const POSE: readonly (readonly [number, number, number, number])[] = [[43, .008, 34, -5], [80, -.012, 34, 7.95], [115, .014, 33, 9.12], [220, -.014, 32, 10.25], [148, .006, 32, 11.34], [182, -.008, 33, 12.95]];
const ARRIVE = 7.25, FINI = 13.55;
/** coups de marteau après la pose : lui, elle, lui, elle */
const COUPS_H = [.12, .38], COUPS_F = [.25, .5], LACHE = .54, MONTE = .4;
interface Bras { x: number; y: number }
/** le pavé fuit vers nous ; il ne glisse pas sous ses bottes, qui sont à la ligne 3 */
const PASR = 20, FAIBLIT = Float32Array.from({ length: PASR }, (_, k) => .955 ** k / PASR);
/** ce qu'il reste du jour, loin de la fente où il entre ; et ce que renvoie chaque face des pierres */
const LOIN = Float32Array.from({ length: 121 * 69 }, (_, i) => Math.exp(-Math.hypot(Math.min(W - 1, i % 121 * 4) - SX, Math.min(H - 1, Math.floor(i / 121) * 4) - SY) / 85) + .1), RENVOI = [0, .5, .55, 1.5, 0, 1.7, 1.2];
const zone = (d: number) => (1 + d / 40) / (1 + 3 / 40), DL = 2600;

export class Deux implements Passage {
  readonly dur = 16.2; readonly notes: Note[] = []; private t = 0; private vie = 0; private cam = 0; private readonly h: Heros; private readonly ciel = new Ciel(SX, 150, 60); private readonly R = rng(41);
  private readonly loin = maisons(700, 74, 5, [13, 30, 14, 58], { fen: 'points' }); private readonly milieu = maisons(900, 96, 12, [22, 46, 26, 74], { fen: 'points' });
  private readonly rue: Plan; private readonly nom = new Nom('II', 'BARRICADES'); private readonly poussiere: Grain[] = []; private secousse = 0; private lampe = 1;
  private readonly planches: Planche[]; private readonly mur = new Float32Array(W * H); private readonly face = new Uint8Array(W * H); /** ce qui cache le dehors : 0 rien, 1 mur, 2 planche, 3 quelqu'un */ private readonly M = new Uint8Array(W * H); private readonly T = new Float32Array(W * H);
  private readonly F = new Float32Array(W * H); private readonly O = new Float32Array(W * H); private C = this.F; private readonly jour = new Float32Array(121 * 69); private readonly rais = new Float32Array(121 * 69); private corpsH = 0; private corpsF = 0; private elan = 0; private elanF = 0;
  /** tout ce qui ne bouge pas : le grain des étoffes, la lueur de l'âtre, les pavés */
  private readonly etoffe = new Float32Array(W * H); private readonly feuX = Float32Array.from({ length: W }, (_, x) => .115 * Math.exp(-(((x - 236) / 210) ** 2) * 1.25)); private readonly feuY = Float32Array.from({ length: H }, (_, y) => Math.exp(-(((y - 236) / 150) ** 2) * 1.25)); private readonly paves = new Float32Array(DL * (H - SOL));
  constructor(set: CharSet) {
    this.h = new Heros(set, DEPART, SOL + 3); this.rue = maisons(1300, 200, 23, [64, 104, 104, 176], { fen: 'vraies', trous: [[262, 318], [566, 1300]], toit: 1.5 });
    this.planches = POSE.map(([y, a, h, t], i) => {
      const g = 66 + Math.round(hash(i, 1) * 9), d = 405 + Math.round(hash(i, 2) * 10), grain = new Float32Array((d - g) * h), nx = 60 + hash(i, 5) * 230, ny = h * (.3 + .4 * hash(i, 6));
      for (let v = 0; v < h; v++) for (let u = 0; u < d - g; u++) { const r = Math.hypot((u - nx) * .3, v - ny), pli = v + 5 * Math.exp(-r / 5) * Math.sign(v - ny) * .8; let k = (noise(u * .02 + i * 9, pli * .55, 3) - .5) * .13 + (noise(u * .09, pli * 1.3, i + 7) - .5) * .06; if (r < 2.6) k -= .09 - r * .015; if (v < 1) k += .05; if (v > h - 2) k -= .06; if (u < 2 || u > d - g - 3) k -= .05; grain[v * (d - g) + u] = k; }
      return { y, a, h, t, g, d, ton: (hash(i, 3) - .5) * .05, grain };
    });
    this.batir();
  }
  /** Le mur vu de dedans : l'épaisseur de la pierre, le linteau de bois, la tablette. `face` : comment chaque bout prend la lumière. */
  private batir() {
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) this.etoffe[y * W + x] = .035 + (noise(x * .16, y * .1, 4) - .5) * .02;
    for (let d = 0; d < H - SOL; d++) { const row = Math.floor(Math.log(1 + d / 14) * 7); for (let i = 0; i < DL; i++) { const wx = i / 2 - 60, cx = Math.floor((wx + (row % 2) * 9) / 18); this.paves[d * DL + i] = (.13 + (hash(cx, row, 9) - .5) * .05 + (noise(wx * .3, d * .8, 4) - .5) * .05) * (1 - d / 90); } }
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const i = y * W + x, ep = 15; if (x >= G && x < D && y >= HAUT && y < BAS) { this.mur[i] = -1; continue; }
      const crepi = (noise(x * .045, y * .06, 5) - .5) * .06 + (noise(x * .3, y * .3, 8) - .5) * .025; let t = .135 + crepi, f = 1; const g = G - x, d = x - D + 1, h = HAUT - y, b = y - BAS + 1;
      if (h > 0 && h <= 22 && x > G - 26 && x < D + 26) { t = .125 + (noise(x * .025, y * .6, 11) - .5) * .09 - (h === 22 || h === 1 ? .05 : 0); f = h < 3 ? 6 : 1; }
      else if (b > 0 && b <= 13 && x > G - 20 && x < D + 20) { t = .15 + (noise(x * .03, y * .5, 12) - .5) * .06 + (b <= 7 ? .02 : -.05); f = b <= 7 ? 5 : 1; if (b === 8) t += .05; }
      else if (g > 0 && g <= ep && y < BAS) { const r = Math.floor((y + 5) / 17); t = .12 + (hash(r, 1, 3) - .5) * .05 + crepi - ((y + 5) % 17 < 1 ? .05 : 0); f = 3; if (g === ep) t -= .04; }
      else if (d > 0 && d <= ep && y < BAS) { const r = Math.floor((y + 11) / 17); t = .1 + (hash(r, 2, 3) - .5) * .05 + crepi - ((y + 11) % 17 < 1 ? .05 : 0); f = 2; if (d === ep) t -= .04; }
      this.mur[i] = t; this.face[i] = f;
    }
  }
  private note(nom: string, x = 240, gain = .5, rate = 1) { this.notes.push([this.t, nom, { x, gain, rate }]); }
  /** la planche qu'ils ont en main, ou qu'ils viennent de clouer */
  private get cours() { let n = 0; while (n < POSE.length - 1 && this.t > this.planches[n]!.t + LACHE) n++; return n; }
  /** où est la planche n : -1 si on ne la voit pas encore */
  private ou(p: Planche) { const q = (this.t - (p.t - MONTE)) / MONTE; if (q <= 0) return null; const k = q >= 1 ? 1 : 1 - (1 - q) ** 2.4; return { y: mix(BAS + 48, p.y, k) - 3 * Math.sin(Math.PI * clamp(q)) * (q < 1 ? 1 : 0), a: p.a + .055 * (1 - k) * (p.y > 100 ? 1 : -1) }; }
  step(dt: number) {
    this.vie += dt; const t0 = this.t, t = this.t = Math.min(this.dur, t0 + dt), h = this.h, passe = (a: number) => t0 < a && t >= a;
    // il marche, il s'arrête dans la lumière ; on vient de fermer une fenêtre de plus : il se tourne vers nous
    if (t < 9 && h.x < FIN_X) { const v = V * smooth(0, .3, t + .2); if (h.marche(v * dt, 'walk_l_e')) this.note('step_stone', h.x - this.cam, .3, .95 + this.R() * .1); }
    else if (t < 8.4) { if (h.anim !== 'idle_l_e' && h.arrete('arret_l_e', dt)) this.note('step_stone', h.x - this.cam, .18, .9); if (h.anim === 'idle_l_e' || t > ARRIVE + .75) h.tient('idle_l_e', dt); }
    else if (t < 11.6) h.tient('idle_l_s', dt); else if (t < 12.05) { if (passe(11.6)) this.note('lantern_raise', 215, .4); h.tient('raise_l_s', dt); } else if (t < 13.5) h.tient('raised_l_s', dt); else if (t < 14.2) h.tient('idle_l_s', dt); else if (h.x - this.cam < 540 && h.marche(V * .92 * smooth(14.2, 14.5, t) * dt, 'walk_l_e') && t0 < this.dur) this.note('step_stone', h.x - this.cam, .16, .92);
    const k = smooth(0, 1.2, t); if (t < 14.1) this.cam += (Math.max(0, h.x - mix(176, PLACE, smooth(4.6, 7, t))) - this.cam) * Math.min(1, dt * (2.2 + 2 * k));
    // les volets ; toute une rue se ferme, on n'en entend qu'un à la fois
    for (const f of this.rue.fen) { const x = f.x - this.cam; if (f.a > 1e8 && x < h.x - this.cam + 34 + (f.qui * 13) % 30 && t > .7) { f.a = t; const q = this.R() < .5 ? 'shutter' : 'door_push', v = .9 + this.R() * .3; if (x > -20 && t - this.claque > .18) { this.claque = t; this.note(q, x, .42, v); } } }
    // la planche monte, elle touche, on cloue
    this.planches.forEach((p, i) => {
      if (passe(p.t - MONTE)) this.note('masse_glisse', 240, .16, 1.5 + .1 * i); if (passe(p.t)) { this.note('item_drop', 240, .5, .72 + .04 * i); this.secousse = Math.max(this.secousse, 1); poudre(this.poussiere, 240, p.y - p.h / 2, 250, 6, this.R, .4); }
      COUPS_H.forEach((c, n) => { if (passe(p.t + c)) { this.note('marteau', CLOU_H, .62, .94 + .09 * n + this.R() * .04); this.secousse = 1.5; this.elan = 1; poudre(this.poussiere, CLOU_H - 8, HAUT + 2, 60, 4, this.R, .3); } });
      COUPS_F.forEach((c, n) => { if (passe(p.t + c)) { this.note('marteau', CLOU_F, .5, 1.08 + .09 * n + this.R() * .04); this.secousse = Math.max(this.secousse, 1.1); this.elanF = 1; poudre(this.poussiere, CLOU_F + 14, HAUT + 2, 60, 3, this.R, .3); } });
    });
    const Y = this.planches[this.cours]!.y, bas = clamp((Y - 130) * .17, -9, 17); this.corpsH += (bas - this.corpsH) * Math.min(1, dt * 6); this.corpsF += (bas * 1.15 - this.corpsF) * Math.min(1, dt * 5); this.elan *= Math.exp(-dt * 13); this.elanF *= Math.exp(-dt * 13);
    this.secousse *= Math.exp(-dt * 14); this.lampe = 1 + .06 * Math.sin(this.vie * 9) + .04 * Math.sin(this.vie * 23);
  }
  get coeur(): Pt { return [SX, SY + 60]; }
  draw(b: Buf) {
    const t = this.t, y = this.secousse > .3 ? Math.round(this.secousse * (Math.floor(t * 30) % 2 ? .5 : -.5)) : 0, cam = Math.round(this.cam);
    const r = smooth(5.1, 7.3, t), D = this.dehors; if (r > .1 && D && this.tour++ % 2) b.px.set(D); else { this.laRue(b, cam); if (r > .1) (this.dehors ??= new Uint32Array(W * H)).set(b.px); }
    if (r > 0) this.dedans(b, 1 / mix(1 / 2.4, 1, r), y);
    vignette(b, .75); this.nom.draw(b, 240, 50, smooth(FINI - .1, FINI + 1.2, t), { x: SX, y: 170 }, this.vie);
    noir(b, 1 - smooth(0, .9, t));
  }
  /** La rue, et lui. Dès que la fenêtre passe devant, une image sur deux suffit : rien n'y bouge plus que son souffle. */
  private dehors: Uint32Array | null = null; private tour = 0; private claque = -1;
  private laRue(b: Buf, cam: number) {
    const t = this.t, f = this.h; this.ciel.draw(b, cam * .02, 0); this.loin.draw(b, cam * .08 + 20, 96, { R: SOIR, fond: .36, voile: .34, fil: .3, sx: SX, sy: SY, portee: 90, fen: w => ({ k: 1.1 * smooth(w.x * .012 + 1.6, w.x * .012 + 1.2, t), ouvert: 1 }) });
    this.milieu.draw(b, cam * .26 + 10, 118, { R: SOIR, fond: .2, voile: .26, fil: .5, sx: SX, sy: SY, portee: 100, fen: w => ({ k: 1.05 * smooth(w.x * .008 + 2.9, w.x * .008 + 2.5, t), ouvert: 1 }) });
    const ouvre = (w: Fenetre) => { const q = t - w.a; return { k: q < 0 ? 1 : 1 - smooth(.34, .95, q), ouvert: q < 0 ? 1 : (1 - clamp(q / .24)) ** 1.6 }; };
    this.rue.draw(b, cam, SOL - 200, { R: SOIR, fond: .19, voile: .05, fil: .62, sx: SX, sy: SY, portee: 130, fen: ouvre });
    this.sol(b, cam, 0);
    const X = Math.round(f.x) - cam, fl = f.flamme(cam), jour: Jour = { ramp: SOIR, vers: SX > X ? [1, -.4] : [-1, -.4], fil: .5, fond: .2, rouge: 1.05, ...(fl ? { lampe: { ...fl, k: .8 * this.lampe, r: 26 } } : {}) };
    if (fl) halo(b, fl.x, fl.y, 46 * this.lampe, .42); f.draw(b, cam, jour); if (fl) { b.set(fl.x, fl.y, SOIR[SOIR.length - 1]!); b.set(fl.x, fl.y - 1, SOIR[SOIR.length - 1]!); }
  }
  // ───── dedans ─────
  /** une forme ronde qui va d'un point à l'autre, fondue dans ce qui est déjà là. En pixels de la pièce ; `z` l'agrandit pendant le recul. */
  private z = 1; private dy = 0; private readonly rai = new Float32Array(121); /** de chaque point vers le soleil : les cases que son rai traverse */ private readonly vers = Uint16Array.from({ length: 121 * 69 * PASR }, (_, o) => { const n = Math.floor(o / PASR), u = (o % PASR) / PASR, i = n % 121, j = Math.floor(n / 121); return Math.round(j + (SY / 4 - j) * u) * 121 + Math.round(i + (SX / 4 - i) * u); });
  private os(x0: number, y0: number, r0: number, x1: number, y1: number, r1: number, fondu = 3) {
    const z = this.z, F = this.C; x0 = CX + (x0 - CX) * z; x1 = CX + (x1 - CX) * z; y0 = CY + (y0 - CY) * z + this.dy; y1 = CY + (y1 - CY) * z + this.dy; r0 *= z; r1 *= z; fondu *= z; const m = Math.max(r0, r1) + fondu + 1, dx = x1 - x0, dy = y1 - y0, l = dx * dx + dy * dy || 1;
    for (let y = Math.max(0, Math.floor(Math.min(y0, y1) - m)); y < Math.min(H, Math.max(y0, y1) + m); y++) for (let x = Math.max(0, Math.floor(Math.min(x0, x1) - m)); x < Math.min(W, Math.max(x0, x1) + m); x++) {
      const px = x - x0, py = y - y0, u = clamp((px * dx + py * dy) / l), ex = px - dx * u, ey = py - dy * u, d = Math.sqrt(ex * ex + ey * ey) - r0 - (r1 - r0) * u, i = y * W + x, a = F[i]!, h = Math.max(0, fondu - Math.abs(a - d)); F[i] = Math.min(a, d) - (fondu > 0 ? h * h / (4 * fondu) : 0);
    }
  }
  /** épaule, coude, main : le coude sort du côté `s` */
  private bras(e: Bras, m: Bras, l1: number, l2: number, s: number, gros: number) {
    const dx = m.x - e.x, dy = m.y - e.y, D0 = Math.hypot(dx, dy), q = Math.min(1, (D0 * 1.1 + 9) / (l1 + l2)); l1 *= q; l2 *= q; const d = Math.min(D0, l1 + l2 - .5), a = Math.atan2(dy, dx), c = Math.acos(clamp((l1 * l1 + d * d - l2 * l2) / (2 * l1 * d), -1, 1)), k = { x: e.x + Math.cos(a + s * c) * l1, y: e.y + Math.sin(a + s * c) * l1 };
    this.os(e.x, e.y, 11 * gros, k.x, k.y, 8.6 * gros, 5); this.os(k.x, k.y, 8.4 * gros, e.x + Math.cos(a) * d, e.y + Math.sin(a) * d, 5 * gros, 2.5); return { x: e.x + Math.cos(a) * d, y: e.y + Math.sin(a) * d };
  }
  /** Une main à plat sur le bois : la paume, quatre doigts écartés, le pouce vers l'autre main. */
  private main(x: number, y: number, s: number, k: number, leve = 1) { this.os(x, y, 5.6 * k, x + s * .6, y - 4 * k, 5.4 * k, 2); for (let i = 0; i < 4; i++) { const a = -1.57 + s * (i - 1.4) * .2, l = [11, 13, 12.4, 9.6][i]! * k * leve, bx = x + s * (i - 1.4) * 2.9 * k, by = y - 5 * k; this.os(bx, by, 1.75 * k, bx + Math.cos(a) * l, by + Math.sin(a) * l, 1.35 * k, .6); } this.os(x - s * 4 * k, y - 1, 2 * k, x - s * 9.5 * k, y - 6.5 * k, 1.5 * k, 1); }
  /** Un poing et son marteau. `c` 0 levé, 1 sur le clou. */
  private marteau(e: Bras, n: Bras, c: number, repos: number, r: Bras, s: number, l1: number, l2: number, gros: number, corps: number) {
    const a0 = -1.02, a1 = -2.02, a = mix(a0, a1, c), hx = mix(n.x + s * 25, n.x + s * 13, c), hy = mix(n.y + 3, n.y + 27, c), x = mix(hx, r.x, repos), y = mix(hy, r.y + corps, repos), an = mix(a, -1.2, repos), m = this.bras(e, { x, y }, l1, l2, s, gros), ux = Math.cos(an) * s, uy = Math.sin(an);
    this.os(m.x, m.y, 5.8 * gros, m.x + ux * 3, m.y + uy * 3, 5.2 * gros, 2); this.C = this.O; this.os(m.x - ux * 7, m.y - uy * 7, 1.7, m.x + ux * 27, m.y + uy * 27, 1.6, .5); const tx = m.x + ux * 28, ty = m.y + uy * 28; this.os(tx - uy * s * 6.5, ty + ux * s * 6.5, 3.6, tx + uy * s * 5.5, ty - ux * s * 5.5, 3.2, .4); this.C = this.F;
  }
  /** le geste du marteau : il se lève, reste, tombe. Rend (coup, repos). */
  private frappe(coups: readonly number[]): [number, number] {
    const t = this.t, p = this.planches[this.cours]!, q = t - p.t, A = coups[0]!, B = coups[1]!; let c = 0; for (const k of coups) { const u = q - k; if (u > -.055 && u <= 0) c = ((u + .055) / .055) ** 1.6; else if (u > 0 && u < .22) c = 1 - smooth(.05, .22, u); }
    const pret = smooth(A - .42, A - .1, q), fin = smooth(B + .06, B + .34, q); return [q > B ? 1 - smooth(B + .05, B + .2, q) * .0 : c, 1 - pret * (1 - fin)];
  }
  /** les mains qui tiennent : elles vont chercher la planche en bas, la montent, la gardent jusqu'au dernier clou */
  private tenue(): number { const t = this.t, n = this.cours, p = this.planches[n]!, o = this.ou(p), av = n ? this.planches[n - 1]! : null; if (o) return o.y + 5; if (!av) return BAS + 50; return mix(av.y + 5, BAS + 53, smooth(0, p.t - MONTE - av.t - LACHE, t - av.t - LACHE)); }
  private gens() {
    const t = this.t, souffle = Math.sin(this.vie * 1.9) * .7, fin = smooth(FINI, FINI + 1, t), y = mix(this.tenue(), 212, fin), n = this.planches[this.cours]!, o = this.ou(n), Yc = o ? n.y : BAS, pente = o ? Math.tan(o.a) : 0; this.F.fill(1e3); this.O.fill(1e3);
    { // lui : la casquette, de larges épaules, les manches roulées
      const [c, r] = this.frappe(COUPS_H), dy = this.corpsH + souffle, dx = -2.2 * this.elan, X = 366 + dx + 1.1 * Math.sin(this.vie * .37), reg = clamp((y - 150) * .02, -1.5, 2);
      this.os(X, 178 + dy, 31, X + 1, 300, 33, 0); this.os(X - 27, 153 + dy, 14.5, X + 27, 153 + dy, 14.5, 16); this.os(X, 128 + dy, 11.5, X, 146 + dy, 15, 12); this.os(X - 1, 112 + dy + reg, 14.6, X - 1, 119 + dy + reg, 13, 4);
      this.os(X + 13.4, 115 + dy + reg, 2.7, X + 13, 119 + dy + reg, 2.1, 1.2); this.os(X - 13, 105 + dy + reg, 6.6, X + 10, 104 + dy + reg, 6.8, 3); this.os(X - 9, 99 + dy + reg, 6, X + 8, 98 + dy + reg, 6.6, 6); this.os(X - 15, 107 + dy + reg, 2.6, X - 24, 109.5 + dy + reg, 1.5, 2.5);
      const m = this.bras({ x: X - 30, y: 156 + dy }, { x: PRISE_H, y: y + (PRISE_H - 240) * pente }, 52, 52, mix(.9, -.5, smooth(110, 200, y)), 1.08); this.main(m.x, m.y, 1, 1.1); this.marteau({ x: X + 30, y: 156 + dy }, { x: CLOU_H, y: Yc + (CLOU_H - 240) * pente }, c, r, { x: 418, y: 214 }, 1, 50, 48, 1, dy);
    }
    { // elle : le chignon, le châle
      const [c, r] = this.frappe(COUPS_F), dy = this.corpsF - souffle, X = 101 + 2 * this.elanF + .9 * Math.sin(this.vie * .43 + 2), reg = clamp((y - 150) * .02, -1.5, 2);
      this.os(X, 200 + dy, 26, X - 2, 300, 38, 0); this.os(X - 19, 174 + dy, 11.5, X + 19, 174 + dy, 11.5, 18); this.os(X, 153 + dy, 7.6, X, 167 + dy, 12, 10); this.os(X, 137 + dy + reg, 12.6, X + .6, 144 + dy + reg, 10.2, 4); this.os(X - 2, 122.5 + dy + reg, 6.8, X, 121.5 + dy + reg, 6.6, 2.4);
      this.os(X + 3, 117 + dy + reg, 1.1, X + 7, 112.5 + dy + reg, .6, .6); this.os(X - 10, 147 + dy + reg, 1.2, X - 12.5, 156 + dy + reg, .7, 1); this.os(X + 12, 141 + dy + reg, 1.8, X + 12, 143.5 + dy + reg, 1.5, 1);
      const m = this.bras({ x: X + 18, y: 176 + dy }, { x: PRISE_F, y: y + (PRISE_F - 240) * pente + 2 }, 47, 47, mix(-.9, .5, smooth(120, 205, y)), .82); this.main(m.x, m.y, -1, .92); this.marteau({ x: X - 19, y: 176 + dy }, { x: CLOU_F, y: Yc + (CLOU_F - 240) * pente }, c, r, { x: 55, y: 226 }, -1, 46, 45, .82, dy);
    }
    { // le petit, au ras de la tablette. Il lui fait signe.
      const X = 262, k = smooth(9.3, 10.3, t), s = smooth(10.8, 11.2, t) * (1 - smooth(12.6, 13, t)), dy = mix(40, 0, k) + .5 * Math.sin(this.vie * 2.6), v = Math.sin(t * 9.5) * s; if (k > 0) {
        this.os(X, 252 + dy, 13, X, 300, 15, 0); this.os(X - 9, 243 + dy, 6.6, X + 9, 243 + dy, 6.6, 8); this.os(X, 228 + dy, 5, X, 238 + dy, 6, 5); this.os(X, 213 + dy, 10.4, X, 220 + dy, 8.6, 3); this.os(X + 1, 205 + dy, 3, X + 5, 200.5 + dy, 1.2, 3); this.os(X - 3, 204 + dy, 3, X - 6.5, 202 + dy, 1, 3); this.os(X - 10, 218 + dy, 1.6, X - 10, 219 + dy, 1.6, 1); this.os(X + 10, 218 + dy, 1.6, X + 10, 219 + dy, 1.6, 1);
        if (s > 0) { const mx = mix(X - 14, X - 24 + 5 * v, s), my = mix(262, 206, s) + dy; const m = this.bras({ x: X - 9, y: 245 + dy }, { x: mx, y: my }, 24, 24, -1, .5); this.main(m.x, m.y, -1, .52); }
      }
    }
  }
  /** la lueur d'un âtre dans notre dos */
  private readonly M0 = new Uint8Array(W * H); private readonly T0 = new Float32Array(W * H); private fige = -1;
  /** le mur, qui rentre par les bords, et les `n` premières planches */
  private readonly U = new Uint16Array(W);
  private fond(s: number, sec: number, n: number) {
    const { M, T, U, mur } = this; for (let y = 0, i = 0; y < H; y++) { const j = clamp(Math.round((y - sec - CY) / s + CY), 0, H - 1) * W; for (let x = 0; x < W; x++, i++) { const m = mur[j + U[x]!]!; M[i] = m < 0 ? 0 : 1; T[i] = m; } }
    for (let i = 0; i < n; i++) this.planche(this.planches[i]!, s, sec);
  }
  private planche(p: Planche, s: number, sec: number) {
    const { M, T, t } = this, o = this.ou(p); if (!o) return; const w = p.d - p.g, ta = Math.tan(o.a), X1 = Math.min(W, CX + (p.d - CX) * s), hh = Math.round(p.h * s);
    for (let X = Math.max(0, Math.ceil(CX + (p.g - CX) * s)); X < X1; X++) { const x = clamp(Math.floor((X - CX) / s + CX), p.g, p.d - 1), y0 = Math.round(CY + (o.y + (x - 240) * ta - p.h / 2 - CY) * s) + sec; for (let j = 0; j < hh; j++) { const y = y0 + j, v = Math.min(p.h - 1, Math.floor(j / s)); if (y < 0 || y >= H || (v < 1 && hash(x >> 3, p.h, 2) > .7)) continue; const i = y * W + X; M[i] = 2; T[i] = .2 + p.ton + p.grain[v * w + x - p.g]! * 1.15; } }
    if (s < 1.01) { const cloue = (x: number, n: number) => { for (let q = 0; q < n; q++) { const X = x + (q ? 5 : -3), Y = Math.round(o.y + (X - 240) * ta) + (q ? 7 : -6) + sec; for (const [i, j, k] of [[0, 0, .1], [1, 0, .06], [0, 1, .04], [1, 1, .02], [0, -1, .34]] as const) if (Y + j >= 0 && Y + j < H) T[(Y + j) * W + X + i] = k; } }; cloue(CLOU_H - 8, COUPS_H.filter(c => t >= p.t + c).length); cloue(CLOU_F - 2, COUPS_F.filter(c => t >= p.t + c).length); }
  }
  private dedans(b: Buf, s: number, sec: number) {
    const { M, T, F, O } = this, t = this.t; this.z = 1 + (s - 1) * 1.5; this.dy = sec; this.gens(); for (let x = 0; x < W; x++) this.U[x] = clamp(Math.round((x - CX) / s + CX), 0, W - 1);
    // le mur et les planches clouées ne changent qu'à chaque planche : on garde leur image. Seules celles qui bougent se redessinent.
    const repos = s < 1.0001 && !sec, clouees = this.planches.filter(p => t >= p.t + COUPS_F[1]!).length; if (!repos || this.fige !== clouees) { this.fond(s, sec, clouees); this.fige = repos ? clouees : -1; this.M0.set(M); this.T0.set(T); } else { M.set(this.M0); T.set(this.T0); }
    for (let n = clouees; n < this.planches.length; n++) this.planche(this.planches[n]!, s, sec);
    for (let i = 0; i < W * H; i++) if (F[i]! < 0) M[i] = 3; else if (O[i]! < 0) M[i] = 4;
    // la lumière qui passe encore, et ses rais
    const J = this.jour, Q = this.rais, w = 121, voile = 1 + .07 * Math.sin(this.vie * .41) + .05 * Math.sin(this.vie * .73 + 2); // un nuage, dehors, passe devant le soleil
    for (let j = 0; j < 69; j++) for (let i = 0; i < w; i++) { const x = Math.min(W - 1, i * 4), y = Math.min(H - 1, j * 4); let n = 0; for (let q = 0; q < 4; q++) { const Y = Math.min(H - 1, y + q); if (!M[Y * W + x]) n++; } J[j * w + i] = n / 4 * voile * LOIN[j * w + i]!; }
    const V = this.vers; for (let i = 0, o = 0; i < Q.length; i++) { let a = 0; for (let k = 0; k < PASR; k++) a += J[V[o++]!]! * FAIBLIT[k]!; Q[i] = a; }
    const px = b.px, n1 = SOIR.length - 1, chaud = this.lampe * .5 + .5, at = (x: number, y: number) => F[clamp(y, 0, H - 1) * W + clamp(x, 0, W - 1)]!;
    const at4 = (x: number, y: number) => O[clamp(y, 0, H - 1) * W + clamp(x, 0, W - 1)]!;
    const li = this.rai; for (let y = 0; y < H; y++) { const j = y >> 2, v = (y & 3) / 4; for (let q = 0; q < w; q++) li[q] = Q[j * w + q]! * (1 - v) + Q[j * w + w + q]! * v; const fy = this.feuY[y]! * chaud, jy = clamp(Math.round((y - sec - CY) / s + CY), 0, H - 1) * W; for (let x = 0; x < W; x++) {
      const i = y * W + x, m = M[i]!; if (!m) continue; const c = x >> 2, h = (x & 3) / 4, r = li[c]! * (1 - h) + li[c + 1]! * h; let k: number;
      if (m === 4) { k = .27 + (at4(x, y - 2) > 0 || at4(x - 1, y - 1) > 0 ? .2 : 0) + r * .5; }
      else if (m === 3) {
        const d = -F[i]!, bord = clamp(1 - d / 2.6); k = this.etoffe[i]! + .045 * clamp(d / 16) + r * .22 + .3 * this.feuX[x]! * fy; if (bord > 0) { const gx = at(x + 1, y) - at(x - 1, y), gy = at(x, y + 1) - at(x, y - 1), g = Math.hypot(gx, gy) || 1, sx = SX - x, sy = SY - y, D0 = Math.hypot(sx, sy) || 1, l = Math.max(0, (gx * sx + gy * sy) / (g * D0)); k += bord * (.1 + (.25 + .75 * l) * Math.min(1.1, r * 3.4)); }
      } else {
        k = T[i]! + (m === 1 ? .7 : 1) * this.feuX[x]! * fy; const f = m !== 1 ? 0 : repos ? this.face[i]! : this.face[jy + this.U[x]!]!; k += r * (m === 2 ? .62 : RENVOI[f]!);
        if ((y > 0 && !M[i - W]) || (y < H - 1 && !M[i + W])) k += .1 + 1.1 * r; else if ((x > 0 && !M[i - 1]) || (x < W - 1 && !M[i + 1])) k += .06 + .8 * r;
      }
      const v = Math.round((k > .92 ? .92 : k) * n1 + (bayer(x, y) - .5) * 1.05); px[i] = SOIR[v < 0 ? 0 : v > n1 ? n1 : v]!;
    } }
    for (const p of this.planches) for (const [x, cs] of [[CLOU_H - 8, COUPS_H], [CLOU_F - 2, COUPS_F]] as const) cs.forEach((c, n) => { const q = t - p.t - c; if (q < 0 || q > .07) return; const X = x + (n ? 5 : -3), Y = Math.round(p.y + (X - 240) * Math.tan(p.a)) + (n ? 7 : -6) + sec, l = q < .035 ? 3 : 5; for (const [i, j] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) for (let k = q < .035 ? 0 : 3; k < l; k++) b.set(X + i * k, Y + j * k, SOIR[SOIR.length - 1 - k]!); });
    if (s < 1.01) voltige(b, this.vie, 60, SX - 40, 168, 190, 84, SOIR[20]!, .75, 7); grains(b, this.poussiere, 1 / 60, 0, SOIR, SX, SY);
  }
  /** Le pavé. Le soleil rase : chaque maison, le tas et lui-même couchent leur ombre vers nous. */
  private readonly hauts = new Float32Array(480);
  private sol(b: Buf, cam: number, y0: number) {
    const H = this.hauts.fill(0), g = this.h.frame.surface.albedo;
    for (let x = 0; x < 480; x++) {
      const i = x + cam; if (i < this.rue.w) for (let j = 0; j < 200; j += 2) if (this.rue.m[j * this.rue.w + i]) { H[x] = 200 - j; break; }
    }
    const fx = Math.round(this.h.x) - cam, f = this.h.frame;
    for (let y = SOL + y0; y < 270; y++) for (let x = 0; x < 480; x++) {
      const d = y - SOL - y0, g1 = (x - SX) / (120 + d), g0 = fonte(g1 * g1); let t = this.paves[d * DL + Math.round(((x - 240) / zone(d) + 300 + cam) * 2)]!, l = .5 * g0 * fonte(d / 60) + .1;
      const v = Math.min(1, clamp((d - H[clamp(x, 0, 479)]! * 1.3) / 8 + .5)); l *= v;
      const u = Math.round((x - fx) / (1 + d / 110)) + f.ax, hh = f.ay - Math.round((d - 3) / 1.35); if (d > 2 && u >= 0 && u < g.w && hh >= 0 && hh < g.h && g.data[(hh * g.w + u) * 4 + 3]! > 127) l *= .12;
      if (d === 0) t += .1 * g0; b.px[y * 480 + x] = teinte(SOIR, t + l, x + cam, y);
    }
  }
}
