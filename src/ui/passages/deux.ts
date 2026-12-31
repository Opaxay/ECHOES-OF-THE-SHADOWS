/** I -> II, BARRICADES. Il redescend vers la ville, le soleil dans le dos des maisons. Sur son passage les volets se ferment.
 *  Puis la caméra recule : on le regardait depuis une fenêtre. Ceux qui sont là la bouchent, planche après planche. */
import type { CharSet } from '../../art/chars';
import { Buf, clamp, mix, noise, rng, smooth, hash } from '../gfx';
import { halo, Heros, type Jour } from './corps';
import { Ciel, fonte, GRAIN, grains, maisons, noir, Plan, poudre, SOIR, teinte, vignette, voltige, type Fenetre, type Grain, type Note, type Passage, type Pt } from './decor';
import { Nom } from './lettres';

export const SOL = 214, SX = 318, ZENITH = 112, SY = ZENITH, DEPART = 190, FIN_X = 640, V = 62, PLACE = 214, W = 480, H = 270;
/** l'ouverture de la fenêtre, et le milieu du recul */
export const G = 84, D = 396, HAUT = 26, BAS = 232, CX = 240, CY = 150;
/** où les quatre mains tiennent la planche, où les clous entrent */
export const PRISE_F = 156, PRISE_H = 306, CLOU_F = 80, CLOU_H = 404;
export interface Planche { y: number; a: number; h: number; t: number; g: number; d: number; ton: number; grain: Float32Array }
/** hauteur, pente, largeur, instant où elle touche le mur. La première y est déjà ; la dernière attend. */
export const POSE: readonly (readonly [number, number, number, number])[] = [[43, .008, 34, -5], [80, -.012, 34, 7.95], [115, .014, 33, 9.12], [220, -.014, 32, 10.25], [148, .006, 32, 11.34], [182, -.008, 33, 12.95]];
export const ARRIVE = 7.25, FINI = 13.55;
/** coups de marteau après la pose : lui, elle, lui, elle */
export const COUPS_H = [.12, .38], COUPS_F = [.25, .5], LACHE = .54, MONTE = .4;
/** le pavé fuit vers nous ; il ne glisse pas sous ses bottes, qui sont à la ligne 3 */
const PASR = 20, FAIBLIT = Float32Array.from({ length: PASR }, (_, k) => .955 ** k / PASR);
/** ce qu'il reste du jour, loin de la fente où il entre ; et ce que renvoie chaque face des pierres */
const loin = (sy: number) => Float32Array.from({ length: 121 * 69 }, (_, i) => Math.exp(-Math.hypot(Math.min(W - 1, i % 121 * 4) - SX, Math.min(H - 1, Math.floor(i / 121) * 4) - sy) / 85) + .1), RENVOI = [0, .5, .55, 1.5, 0, 1.7, 1.2];
/** La fenêtre et ce qu'on y cloue. `pres` : de combien on en est près quand il commence ; `clouF`, `clouH` : où l'on frappe. */
export interface Cadre { g: number; d: number; haut: number; bas: number; cx: number; cy: number; pres: number; clouF: number; clouH: number; pose: readonly (readonly [number, number, number, number])[] }
export const CADRE: Cadre = { g: G, d: D, haut: HAUT, bas: BAS, cx: CX, cy: CY, pres: 2.4, clouF: CLOU_F - 2, clouH: CLOU_H - 8, pose: POSE };
/** Les bandes à peindre, par rangées de 8 : une de plus de chaque côté si la fenêtre tremble. */
const bandes = (J: Uint8Array) => { const l: [number, number][] = []; for (let a = 0; a < H; a += 8) { let o = 0; for (let y = a - 2; y < a + 10; y++) o |= J[y] ?? 0; if (!o) continue; const z = Math.min(H, a + 8), d = l.at(-1); if (d && d[1] === a) d[1] = z; else l.push([a, z]); } return l; };
const zone = (d: number) => (1 + d / 40) / (1 + 3 / 40), DL = 2600;

export abstract class Deux implements Passage {
  readonly dur = 16.2; readonly notes: Note[] = []; protected t = 0; protected vie = 0; protected cam = 0; protected readonly h: Heros; protected readonly ciel = new Ciel(SX, 150, 60); protected readonly R = rng(41);
  protected readonly loin = maisons(700, 74, 5, [13, 30, 14, 58], { fen: 'points' }); protected readonly milieu = maisons(900, 96, 12, [22, 46, 26, 74], { fen: 'points' });
  protected readonly rue: Plan; protected readonly nom = new Nom('II', 'BARRICADES'); protected readonly poussiere: Grain[] = []; protected secousse = 0; protected lampe = 1;
  protected readonly planches: Planche[]; protected readonly mur = new Float32Array(W * H); protected readonly face = new Uint8Array(W * H); /** ce qui cache le dehors : 0 rien, 1 mur, 2 planche, 3 quelqu'un */ protected readonly M = new Uint8Array(W * H); protected readonly T = new Float32Array(W * H);
  protected readonly jour = new Float32Array(121 * 69); protected readonly rais = new Float32Array(121 * 69); protected elan = 0; protected elanF = 0;
  /** tout ce qui ne bouge pas : la lueur de l'âtre, les pavés */
  protected readonly feuX = Float32Array.from({ length: W }, (_, x) => .115 * Math.exp(-(((x - 236) / 210) ** 2) * 1.25)); protected readonly feuY = Float32Array.from({ length: H }, (_, y) => Math.exp(-(((y - 236) / 150) ** 2) * 1.25)); protected readonly paves = new Float32Array(DL * (H - SOL));
  protected readonly LOIN = loin(SY); /** de chaque point vers le soleil : les cases que son rai traverse */ protected readonly vers: Uint16Array;
  protected readonly cadre = CADRE;
  constructor(set: CharSet) {
     this.vers = Uint16Array.from({ length: 121 * 69 * PASR }, (_, o) => { const n = Math.floor(o / PASR), u = (o % PASR) / PASR, i = n % 121, j = Math.floor(n / 121); return Math.round(j + (SY / 4 - j) * u) * 121 + Math.round(i + (SX / 4 - i) * u); });
    this.h = new Heros(set, DEPART, SOL + 3); this.rue = maisons(1300, 200, 23, [64, 104, 104, 176], { fen: 'vraies', trous: [[262, 318], [566, 1300]], toit: 1.5 });
    this.planches = CADRE.pose.map(([y, a, h, t], i) => {
      const g = CADRE.g - 18 + Math.round(hash(i, 1) * 9), d = CADRE.d + 9 + Math.round(hash(i, 2) * 10), grain = new Float32Array((d - g) * h), nx = 60 + hash(i, 5) * 230, ny = h * (.3 + .4 * hash(i, 6));
      for (let v = 0; v < h; v++) for (let u = 0; u < d - g; u++) { const r = Math.hypot((u - nx) * .3, v - ny), pli = v + 5 * Math.exp(-r / 5) * Math.sign(v - ny) * .8; let k = (noise(u * .02 + i * 9, pli * .55, 3) - .5) * .13 + (noise(u * .09, pli * 1.3, i + 7) - .5) * .06; if (r < 2.6) k -= .09 - r * .015; if (v < 1) k += .05; if (v > h - 2) k -= .06; if (u < 2 || u > d - g - 3) k -= .05; grain[v * (d - g) + u] = k; }
      return { y, a, h, t, g, d, ton: (hash(i, 3) - .5) * .05, grain };
    });
    this.batir();
  }
  /** Le mur vu de dedans : l'épaisseur de la pierre, le linteau de bois, la tablette. `face` : comment chaque bout prend la lumière. */
  protected batir() {
    const { g: G, d: D, haut: HAUT, bas: BAS } = this.cadre;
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
  protected note(nom: string, x = 240, gain = .5, rate = 1) { this.notes.push([this.t, nom, { x, gain, rate }]); }
  /** la planche qu'ils ont en main, ou qu'ils viennent de clouer */
  protected get cours() { let n = 0; while (n < this.planches.length - 1 && this.t > this.planches[n]!.t + LACHE) n++; return n; }
  /** où est la planche n : -1 si on ne la voit pas encore */
  protected ou(p: Planche) { const q = (this.t - (p.t - MONTE)) / MONTE; if (q <= 0) return null; const k = q >= 1 ? 1 : 1 - (1 - q) ** 2.4; return { y: mix(this.cadre.bas + 48, p.y, k) - 3 * Math.sin(Math.PI * clamp(q)) * (q < 1 ? 1 : 0), a: p.a + .055 * (1 - k) * (p.y > 100 ? 1 : -1) }; }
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
      COUPS_H.forEach((c, n) => { if (passe(p.t + c)) { this.note('marteau', CLOU_H, .62, .94 + .09 * n + this.R() * .04); this.secousse = 1.5; this.elan = 1; poudre(this.poussiere, this.cadre.clouH, Math.max(0, this.cadre.haut) + 2, 60, 4, this.R, .3); } });
      COUPS_F.forEach((c, n) => { if (passe(p.t + c)) { this.note('marteau', CLOU_F, .5, 1.08 + .09 * n + this.R() * .04); this.secousse = Math.max(this.secousse, 1.1); this.elanF = 1; poudre(this.poussiere, this.cadre.clouF + 16, Math.max(0, this.cadre.haut) + 2, 60, 3, this.R, .3); } });
    });
    this.elan *= Math.exp(-dt * 13); this.elanF *= Math.exp(-dt * 13);
    this.secousse *= Math.exp(-dt * 14); this.lampe = 1 + .06 * Math.sin(this.vie * 9) + .04 * Math.sin(this.vie * 23);
  }
  get coeur(): Pt { return [SX, SY + 60]; }
  draw(b: Buf) {
    const t = this.t, y = this.secousse > .3 ? Math.round(this.secousse * (Math.floor(t * 30) % 2 ? .5 : -.5)) : 0, cam = Math.round(this.cam);
    const r = smooth(5.1, 7.3, t), D = this.dehors, c = this.cadre, s = 1 / mix(1 / c.pres, 1, r);
    if (r > .1 && D && !this.repeint()) b.px.set(D); else { const J = r < .1 ? null : r < 1 ? this.vitre(s) : this.jours; if (!J) this.laRue(b, cam); else for (const [a, z] of bandes(J)) this.laRue(new Buf(W, z - a, b.px.subarray(a * W, z * W)), cam, a); if (r > .1) (this.dehors ??= new Uint32Array(W * H)).set(b.px); }
    if (r > 0) this.dedans(b, s, y);
    vignette(b, .75); this.nom.draw(b, 240, 50, smooth(FINI - .1, FINI + 1.2, t), { x: SX, y: 170 }, this.vie);
    noir(b, 1 - smooth(0, .9, t));
  }
  /** La rue, et lui. Dès que la fenêtre passe devant, une image sur deux suffit : rien n'y bouge plus que son souffle. */
  protected dehors: Uint32Array | null = null; protected tour = 0; protected claque = -1;
  protected rythme() { return 2; }
  protected repeint() { return !(this.tour++ % this.rythme()); }
  /** les rangées où le mur et les planches clouées laissent encore voir dehors */
  protected jours: Uint8Array | null = null;
  /** pendant le recul, le mur entre par les bords : les rangées qu'il laisse */
  protected readonly rangs = new Uint8Array(H);
  protected vitre(s: number) { const { haut, bas, cy } = this.cadre; return this.rangs.fill(0).fill(1, clamp(Math.floor(cy + (haut - cy) * s) - 3, 0, H), clamp(Math.ceil(cy + (bas - cy) * s) + 3, 0, H)); }
  /** `de` : la première rangée que `b` montre, un multiple de 8 pour que la trame tombe juste */
  protected laRue(b: Buf, cam: number, de = 0) {
    const t = this.t, f = this.h, SY = ZENITH - de; this.ciel.draw(b, cam * .02, de); this.loin.draw(b, cam * .08 + 20, 96 - de, { R: SOIR, fond: .36, voile: .34, fil: .3, sx: SX, sy: SY, portee: 90, fen: w => ({ k: 1.1 * smooth(w.x * .012 + 1.6, w.x * .012 + 1.2, t), ouvert: 1 }) });
    this.milieu.draw(b, cam * .26 + 10, 118 - de, { R: SOIR, fond: .2, voile: .26, fil: .5, sx: SX, sy: SY, portee: 100, fen: w => ({ k: 1.05 * smooth(w.x * .008 + 2.9, w.x * .008 + 2.5, t), ouvert: 1 }) });
    const ouvre = (w: Fenetre) => { const q = t - w.a; return { k: q < 0 ? 1 : 1 - smooth(.34, .95, q), ouvert: q < 0 ? 1 : (1 - clamp(q / .24)) ** 1.6 }; };
    this.rue.draw(b, cam, SOL - 200 - de, { R: SOIR, fond: .19, voile: .05, fil: .62, sx: SX, sy: SY, portee: 130, fen: ouvre });
    this.sol(b, cam, de);
    const X = Math.round(f.x) - cam, fl = f.flamme(cam); if (fl) fl.y -= de; const jour: Jour = { ramp: SOIR, vers: SX > X ? [1, -.4] : [-1, -.4], fil: .5, fond: .2, rouge: 1.05, ...(fl ? { lampe: { ...fl, k: .8 * this.lampe, r: 26 } } : {}) };
    if (fl) halo(b, fl.x, fl.y, 46 * this.lampe, .42); f.draw(b, cam, jour, de); if (fl) { b.set(fl.x, fl.y, SOIR[SOIR.length - 1]!); b.set(fl.x, fl.y - 1, SOIR[SOIR.length - 1]!); }
  }
  // ───── dedans ─────
  protected readonly rai = new Float32Array(121);
  /** les mains qui tiennent : elles vont chercher la planche en bas, la montent, la gardent jusqu'au dernier clou */
  protected tenue(): number { const t = this.t, n = this.cours, p = this.planches[n]!, o = this.ou(p), av = n ? this.planches[n - 1]! : null; if (o) return o.y + 5; if (!av) return BAS + 50; return mix(av.y + 5, BAS + 53, smooth(0, p.t - MONTE - av.t - LACHE, t - av.t - LACHE)); }
  /** la lueur d'un âtre dans notre dos */
  protected readonly M0 = new Uint8Array(W * H); protected readonly T0 = new Float32Array(W * H); protected fige = -1; /** la caméra ne bouge plus */ protected repos = false;
  /** le mur, qui rentre par les bords, et les `n` premières planches */
  protected readonly U = new Uint16Array(W);
  protected fond(s: number, sec: number, n: number) {
    const { M, T, U, mur } = this, CY = this.cadre.cy; for (let y = 0, i = 0; y < H; y++) { const j = clamp(Math.round((y - sec - CY) / s + CY), 0, H - 1) * W; for (let x = 0; x < W; x++, i++) { const m = mur[j + U[x]!]!; M[i] = m < 0 ? 0 : 1; T[i] = m; } }
    for (let i = 0; i < n; i++) this.planche(this.planches[i]!, s, sec);
  }
  protected planche(p: Planche, s: number, sec: number) {
    const { M, T, t } = this, { cx: CX, cy: CY, clouF, clouH } = this.cadre, o = this.ou(p); if (!o) return; const w = p.d - p.g, ta = Math.tan(o.a), X1 = Math.min(W, CX + (p.d - CX) * s), hh = Math.round(p.h * s);
    for (let X = Math.max(0, Math.ceil(CX + (p.g - CX) * s)); X < X1; X++) { const x = clamp(Math.floor((X - CX) / s + CX), p.g, p.d - 1), y0 = Math.round(CY + (o.y + (x - 240) * ta - p.h / 2 - CY) * s) + sec; for (let j = 0; j < hh; j++) { const y = y0 + j, v = Math.min(p.h - 1, Math.floor(j / s)); if (y < 0 || y >= H || (v < 1 && hash(x >> 3, p.h, 2) > .7)) continue; const i = y * W + X; M[i] = 2; T[i] = .2 + p.ton + p.grain[v * w + x - p.g]! * 1.15; } }
    if (s < 1.01) { const cloue = (x: number, n: number) => { for (let q = 0; q < n; q++) { const X = x + (q ? 5 : -3), Y = Math.round(o.y + (X - 240) * ta) + (q ? 7 : -6) + sec; for (const [i, j, k] of [[0, 0, .1], [1, 0, .06], [0, 1, .04], [1, 1, .02], [0, -1, .34]] as const) if (Y + j >= 0 && Y + j < H) T[(Y + j) * W + X + i] = k; } }; cloue(clouH, COUPS_H.filter(c => t >= p.t + c).length); cloue(clouF, COUPS_F.filter(c => t >= p.t + c).length); }
  }
  /** la pièce et ceux qui y sont, par-dessus la rue */
  protected abstract dedans(b: Buf, s: number, sec: number): void;
  /** Le mur et les planches clouées ne changent qu'à chaque planche : on garde leur image. Seules celles qui bougent se redessinent. */
  protected batisse(s: number, sec: number) {
    const { M, T, t } = this; for (let x = 0; x < W; x++) this.U[x] = clamp(Math.round((x - this.cadre.cx) / s + this.cadre.cx), 0, W - 1); this.repos = s < 1.0001 && !sec; const clouees = this.planches.filter(p => t >= p.t + COUPS_F[1]!).length;
    if (!this.repos || this.fige !== clouees) { this.fond(s, sec, clouees); this.fige = this.repos ? clouees : -1; this.M0.set(M); this.T0.set(T); if (this.repos) { const J = this.jours ??= new Uint8Array(H); for (let y = 0; y < H; y++) { let o = 0; for (let i = y * W; i < y * W + W; i++) if (!M[i]) { o = 1; break; } J[y] = o; } } } else { M.set(this.M0); T.set(this.T0); }
    for (let n = clouees; n < this.planches.length; n++) this.planche(this.planches[n]!, s, sec);
  }
  /** la lumière qui passe encore, et ses rais */
  protected lumiere() {
    const { M, jour: J, rais: Q, vers: V } = this, w = 121, voile = 1 + .07 * Math.sin(this.vie * .41) + .05 * Math.sin(this.vie * .73 + 2); // un nuage, dehors, passe devant le soleil
    for (let j = 0; j < 69; j++) for (let i = 0; i < w; i++) { const x = Math.min(W - 1, i * 4), y = Math.min(H - 1, j * 4); let n = 0; for (let q = 0; q < 4; q++) { const Y = Math.min(H - 1, y + q); if (!M[Y * W + x]) n++; } J[j * w + i] = n / 4 * voile * this.LOIN[j * w + i]!; }
    for (let i = 0, o = 0; i < Q.length; i++) { let a = 0; for (let k = 0; k < PASR; k++) a += J[V[o++]!]! * FAIBLIT[k]!; Q[i] = a; }
  }
  /** Le ton des rais sur toute une ligne. */
  protected ligneDeRais(y: number) { const li = this.rai, Q = this.rais, w = 121, j = y >> 2, v = (y & 3) / 4; for (let q = 0; q < w; q++) li[q] = Q[j * w + q]! * (1 - v) + Q[j * w + w + q]! * v; return li; }
  /** les pierres et les planches, à la lueur de l'âtre et de ce qui reste du jour */
  protected murs(b: Buf, s: number, sec: number) {
    const { M, T, repos, face, feuX, U } = this, CY = this.cadre.cy, px = b.px, n1 = SOIR.length - 1, chaud = this.lampe * .5 + .5;
    for (let y = 0; y < H; y++) { const li = this.ligneDeRais(y), fy = this.feuY[y]! * chaud, jy = clamp(Math.round((y - sec - CY) / s + CY), 0, H - 1) * W, B = (y & 7) << 3, o = y * W, haut = y > 0, bas = y < H - 1; for (let x = 0; x < W; x++) {
      const i = o + x, m = M[i]!; if (m !== 1 && m !== 2) continue; const c = x >> 2, h = (x & 3) / 4, r = li[c]! * (1 - h) + li[c + 1]! * h; let k = T[i]!; if (m === 1) k += .7 * feuX[x]! * fy + r * RENVOI[repos ? face[i]! : face[jy + U[x]!]!]!; else k += feuX[x]! * fy + r * .62;
      if (haut && !M[i - W] || bas && !M[i + W]) k += .1 + 1.1 * r; else if (x > 0 && !M[i - 1] || x < W - 1 && !M[i + 1]) k += .06 + .8 * r;
      const v = (k > .92 ? .92 : k) * n1 + GRAIN[B | x & 7]! | 0; px[i] = SOIR[v < 0 ? 0 : v > n1 ? n1 : v]!;
    } }
  }
  /** l'étincelle d'un clou frappé */
  protected eclats(b: Buf, sec: number) { const t = this.t; for (const p of this.planches) for (const [x, cs] of [[this.cadre.clouH, COUPS_H], [this.cadre.clouF, COUPS_F]] as const) cs.forEach((c, n) => { const q = t - p.t - c; if (q < 0 || q > .07) return; const X = x + (n ? 5 : -3), Y = Math.round(p.y + (X - 240) * Math.tan(p.a)) + (n ? 7 : -6) + sec, l = q < .035 ? 3 : 5; for (const [i, j] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) for (let k = q < .035 ? 0 : 3; k < l; k++) b.set(X + i * k, Y + j * k, SOIR[SOIR.length - 1 - k]!); }); }
  /** la poussière dans la pièce */
  protected airs(b: Buf, s: number) { if (s < 1.01) voltige(b, this.vie, 60, SX - 40, 168, 190, 84, SOIR[20]!, .75, 7); grains(b, this.poussiere, 1 / 60, 0, SOIR, SX, SY); }
  /** Le pavé. Le soleil rase : chaque maison, le tas et lui-même couchent leur ombre vers nous. */
  protected readonly hauts = new Float32Array(480);
  protected sol(b: Buf, cam: number, de: number) {
    if (de + b.h <= SOL) return; const H = this.hauts.fill(0), g = this.h.frame.surface.albedo;
    for (let x = 0; x < 480; x++) {
      const i = x + cam; if (i < this.rue.w) for (let j = 0; j < 200; j += 2) if (this.rue.m[j * this.rue.w + i]) { H[x] = 200 - j; break; }
    }
    const fx = Math.round(this.h.x) - cam, f = this.h.frame;
    for (let y = Math.max(SOL, de); y < de + b.h; y++) for (let x = 0; x < 480; x++) {
      const d = y - SOL, g1 = (x - SX) / (120 + d), g0 = fonte(g1 * g1); let t = this.paves[d * DL + Math.round(((x - 240) / zone(d) + 300 + cam) * 2)]!, l = .5 * g0 * fonte(d / 60) + .1;
      const v = Math.min(1, clamp((d - H[clamp(x, 0, 479)]! * 1.3) / 8 + .5)); l *= v;
      const u = Math.round((x - fx) / (1 + d / 110)) + f.ax, hh = f.ay - Math.round((d - 3) / 1.35); if (d > 2 && u >= 0 && u < g.w && hh >= 0 && hh < g.h && g.data[(hh * g.w + u) * 4 + 3]! > 127) l *= .12;
      if (d === 0) t += .1 * g0; b.px[(y - de) * 480 + x] = teinte(SOIR, t + l, x + cam, y);
    }
  }
}
