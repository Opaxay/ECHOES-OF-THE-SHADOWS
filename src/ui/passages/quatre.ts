/** III -> IV. Une nuit au bord de l'eau, trop belle. Un corbeau se pose sur la lune, et elle se balance. Un peu plus loin, la mer s'arrête, le ciel a un bord, et quelqu'un tourne la manivelle des vagues. */
import type { CharSet } from '../../art/chars';
import { bayer, Buf, clamp, expand, fbm, hash, mix, noise, ramp, smooth } from '../gfx';
import { arriver, corps, halo, Habitant, Heros, ombre, partir, type Jour, type Oiseau } from './corps';
import { FOND, fonte, FORMES, ligne, maisons, noir, Plan, poser, SOIR, teinte, tourner, vignette, type Note, type Passage, type Pt } from './decor';
import { CONTACT } from '../../puppets/contacts';
import { Nom } from './lettres';

const SOL = 214, FIN = 400, V = 62, L = { x: 356, y: 96, r: 33 }, PIVOT = -150;
/** chaque plan du décor : de combien il défile quand on avance d'un pixel (tout est à quelques pas), et où il s'arrête à l'écran, à la fin */
const P = { mur: .5, ciel: .8, loin: .84, villes: .88, vagues: [.92, .95, .98] }, BORD = { ciel: 184, loin: 150, villes: 188, vagues: [198, 208, 220] }, large = (f: number, bord: number) => Math.round(bord + f * FIN);
const RIDEAU = expand(ramp('07060f 190818 360d20 5e1628 8e2630 c04a38 ee8c54'), 3), CX = 730, HOMME = 300 + P.mur * FIN, ECH = 1.9, /** l'axe et la poignée de la roue, là où les mains de l'ombre la tiennent */ AXE = { x: HOMME - CONTACT.treuil.x * ECH, y: SOL - CONTACT.treuil.z * ECH, r: CONTACT.treuil.r * ECH };
/** instants : il s'arrête, le corbeau touche, repart ; il se remet en marche ; la manivelle s'arrête */
const T = { pose: 3.3, halte: 4.05, envol: 5.75, marche: 6.35, cran: 10.7 };
const zone = (d: number) => (1 + d / 40) / (1 + 6 / 40), DL = 3400;
/** l'ombre de la roue, sur la brique */
const ombre2 = (b: Buf, x: number, y: number) => { for (let j = -18; j <= 18; j++) for (let i = -18; i <= 18; i++) { const d = Math.hypot(i, j); if ((d < 18 && d > 14) || d < 4) b.blend(x + i, y + j, SOIR[1]!, .6); } };
export class Quatre implements Passage {
  readonly dur = 15.2; readonly notes: Note[] = []; doux = false; private t = 0; private vie = 0; private cam = 0; private readonly h: Heros; private readonly nom = new Nom('IV', 'ILLUSION', false, 12);
  private readonly wc = large(P.ciel, BORD.ciel); private readonly ciel = new Float32Array(this.wc * SOL); private readonly wm = 480 + P.mur * FIN; private readonly mur = new Float32Array(this.wm * SOL); private readonly planches = new Float32Array(DL * (270 - SOL)); private readonly lune = new Float32Array(80 * 80);
  private readonly loin = maisons(large(P.loin, BORD.loin), 80, 19, [13, 30, 14, 58], { fen: 'points' }); private readonly villes = maisons(large(P.villes, BORD.villes), 104, 44, [22, 44, 28, 82], { fen: 'points' });
  private readonly vagues: Plan[]; private readonly cintres = new Plan(900, 200); private readonly homme = new Habitant('machiniste', HOMME, SOL, 'tourne', ECH, -1); private readonly nuage = new Plan(116, 24); private readonly porte = new Plan(96, 270); private readonly rideau = new Float32Array(260 * 232);
  /** la roue, et les vagues qui la suivent avec un peu de mou */ private tour = 0; private houle = 0; private arret = false; private crans = 0; private frole = false;
  constructor(hero: CharSet, private readonly corbeau: CharSet) { this.homme.p.forme = 1; this.h = new Heros(hero, 14, SOL + 6); this.vagues = P.vagues.map((f, i) => this.vague(large(f, BORD.vagues[i]!), i)); this.toile(); this.fondDeScene(); this.etoffe(); this.carton(); }

  // ───── le décor ─────
  /** Le ciel peint : des nuages à la brosse, et au bout la toile, son ourlet, ses oeillets, la corde qui la tend sur son montant. */
  private toile() {
    const W = this.wc, C = this.ciel; for (let y = 0; y < SOL; y++) for (let x = 0; x < W; x++) {
      const b = fbm(x * .013 + 9, y * .075, 6, 4), u = fbm(x * .013 + 9, (y + 1.6) * .075, 6, 4), n = smooth(.5, .62, b) * smooth(176, 90, y); let t = .2 + .15 * smooth(20, 190, y) - .05 * n + (u < b - .02 ? .07 * n : 0);
      const r = W - x, pli = Math.sin(x * .16 + .8 * Math.sin(y * .02)) * smooth(130, 10, r); t += .022 * pli + (noise(x * .5, y * .5, 3) - .5) * .012 * smooth(160, 40, r); if (r < 13) t += r === 12 ? -.07 : r === 11 ? .05 : .02; if (r > 4 && r < 9 && (y + 4) % 17 < 4) t = (y + 4) % 17 === 0 || r === 5 ? .44 : .06; C[y * W + x] = t;
    }
    for (let j = 0; j < 80; j++) for (let i = 0; i < 80; i++) { const x = i - 40, y = j - 40, d = Math.hypot(x, y); if (d < L.r) this.lune[j * 80 + i] = (d > L.r - 1.6 ? .8 : .985) - .1 * smooth(.55, .7, noise(i * .13, j * .13, 12)) - .06 * smooth(.6, .72, noise(i * .3, j * .3, 5)) - (Math.abs(x + 7) < .6 ? .03 : 0); }
  }
  /** Une rangée de vagues découpées dans des planches ; la lune y a été peinte, elle aussi. */
  private vague(w: number, i: number) {
    const h = 66 - i * 14, p = new Plan(w + 12, h), pas = 34 - i * 2; for (let x = 0; x < w; x++) { const u = ((x + i * 13) % pas) / pas, c = u < .72 ? 11 * (1 - (u / .72) ** 1.5) : 11 * ((u - .72) / .28) ** .7, y0 = Math.round(1 + c); for (let y = y0; y < h; y++) { const g = x - 356, e = hash(x >> 2, (y >> 1) * 3 + i, 8) < .5 * Math.exp(-((g / (26 + y * .7)) ** 2)) && y % 2; p.pix(x, y, (y - y0 < 2 ? .06 : 0) + (e ? .36 : 0) + (Math.floor((y - c * .6) / 9) % 2 ? -.018 : 0) + (noise(x * .5, y * .16, 4 + i) - .5) * .02); } }
    p.rect(w - 4, 6, 4, h - 6, .1); p.rect(w - 4, 6, 1, h - 6, -.06); for (const y of [12, 26]) if (y < h) p.rect(w - 3, y, 2, 2, .1); return p;
  }
  /** Le nuage qui passe devant la lune, découpé lui aussi ; et la porte de pierre d'où il sort, avec ses petites cloches. */
  private carton() {
    const n = this.nuage, R = [[24, 13, 7], [38, 9, 8], [54, 7, 7], [70, 9, 8], [86, 13, 6], [12, 16, 4], [100, 16, 4]] as const; for (let y = 0; y < 24; y++) for (let x = 0; x < 116; x++) if ((y < 19 && R.some(([a, b, r]) => ((x - a) / 1.5) ** 2 + (y - b) ** 2 < r * r)) || (y > 12 && y < 18 && Math.abs(x - 57) < 52 - (y - 12) * 3)) n.pix(x, y, (noise(x * .1, y * .4, 7) - .5) * .05 + (y > 14 ? .03 : 0));
    const p = this.porte; for (let y = 0; y < 270; y++) for (let x = 0; x < 62 + (y > 234 ? 8 : 0) + (y < 12 ? 6 : 0); x++) { const r = Math.floor(y / 15), q = x + (r % 2) * 12; p.pix(x, y, (hash(Math.floor(q / 25), r, 3) - .5) * .03 - (q % 25 < 1 || y % 15 < 1 ? .03 : 0)); }
    for (let j = 0; j < 6; j++) for (const cx of [14, 38]) { const y0 = 22 + j * 36; for (let y = 0; y < 26; y++) for (let x = -8; x <= 8; x++) { const d = y < 8 ? Math.hypot(x, y - 8) : Math.abs(x); if (d < 8) p.pix(cx + x, y0 + y, -.05); const w = y < 7 ? 0 : y < 10 ? 2.4 + (y - 7) : 5 + (y - 10) * .16; if (Math.abs(x) < w && y < 21) p.pix(cx + x, y0 + y, .02 + (x === -Math.floor(w - .1) ? 0 : x > 1 && x < 4 ? .12 : 0) + (y === 20 ? .07 : 0)); } }
  }
  /** Derrière la toile : la brique, une échelle, des cordes à des crochets ; la lumière monte de la rampe, à droite. */
  private fondDeScene() {
    const W = this.wm, M = this.mur; for (let y = 0; y < SOL; y++) for (let x = 0; x < W; x++) { const r = Math.floor(y / 9), q = x + (r % 2) * 9, c = Math.floor(q / 18), j = q % 18 < 1 || y % 9 < 1, k = Math.exp(-Math.hypot(x - (500 + P.mur * FIN), (y - 236) * 1.15) / 190); M[y * W + x] = .1 + .56 * k + ((hash(c, r, 4) - .5) * .07 - (j ? .06 : y % 9 === 1 ? .025 : 0) + (noise(x * .05, y * .07, 2) - .5) * .07) * (.45 + 1.3 * k) - (y > SOL - 8 ? .06 : 0); }
    const trait = (x: number, y: number, w: number, h: number, t: number) => { for (let j = Math.max(0, y); j < Math.min(SOL, y + h); j++) for (let i = x; i < x + w; i++) M[j * W + i]! += t; }, X = 372 + P.mur * FIN;
    for (const x of [X, X + 16]) { trait(x, 30, 3, SOL - 30, .1); trait(x + 3, 30, 2, SOL - 30, -.1); } for (let y = 38; y < SOL; y += 13) { trait(X + 3, y, 13, 2, .09); trait(X + 3, y + 2, 13, 1, -.09); }
    // pendus dans les cintres : des cordes, des sacs de lest, un nuage de carton
    const p = this.cintres; for (const [x, h, k] of [[566, 58, 1], [604, 96, 1], [640, 200, 0], [676, 40, 1], [712, 74, 1], [592, 200, 0]] as const) { for (let y = 0; y < h; y++) { p.pix(x, y, 0); if (k || y % 3) p.pix(x + 1, y, -.03 + (y % 4 === 0 ? .03 : 0)); }; if (k) { p.poly([[x - 1, h - 4], [x + 3, h - 4], [x + 8, h + 5], [x + 7, h + 17], [x - 5, h + 17], [x - 6, h + 5]], .03); p.rect(x - 2, h - 3, 6, 2, .12); p.rect(x - 5, h + 10, 12, 1, -.03); } }
    for (const [x, y, r] of [[622, 34, 9], [634, 28, 13], [650, 32, 11], [661, 37, 7]] as const) p.poly(Array.from({ length: 16 }, (_, i) => [x + Math.cos(i / 16 * 6.283) * r, y + Math.sin(i / 16 * 6.283) * r * .8] as Pt), .1); p.rect(618, 38, 48, 5, .1); for (const x of [626, 654]) for (let y = 0; y < 26; y++) p.pix(x, y, 0);
    for (let d = 0; d < 270 - SOL; d++) { const z = zone(d), rg = (q: number) => Math.floor(Math.log(1 + q / 16) * 7), r = rg(d); for (let i = 0; i < DL; i++) { const wx = i / 2 - 400, q = wx + (r * 37 % 90), c = Math.floor(q / 90), bout = ((q % 90) + 90) % 90 < 1 / z + .2, clou = Math.abs(((q % 90) + 90) % 90 - 4) < .6 && rg(d + 2) !== r; this.planches[d * DL + i] = .15 + (hash(c, r, 6) - .5) * .05 + (noise(wx * .05 + r * 7, d * 1.3, 2) - .5) * .06 - (rg(d + 1) !== r ? .07 : bout ? .08 : clou ? .05 : 0) - d * .0008 - (d < 1 ? .06 : 0); } }
  }
  /** Le grand rideau et ses plis ; la rampe l'éclaire par en bas. */
  private etoffe() { for (let y = 0; y < 232; y++) for (let x = 0; x < 260; x++) { const u = x * .21 + .5 * Math.sin(x * .043) + .05 * Math.sin(y * .03), pli = Math.cos(u), bas = Math.exp(-(231 - y) / 74); this.rideau[y * 260 + x] = .15 + .1 * pli + bas * (.36 + .2 * pli) + (noise(x * .3, y * .04, 5) - .5) * .05 + (y > 226 ? .07 : y > 224 ? -.08 : 0) - .05 * smooth(8, 0, x); } }

  // ───── le jeu ─────
  private note(nom: string, gain = .5, rate = 1, x = 240) { this.notes.push([this.t, nom, { x, gain, rate }]); }
  /** Où est la lune, et de combien elle penche : elle pend au bout d'une corde. */
  private get astre() { const t = this.vie, a = (t0: number, A: number) => t < t0 ? 0 : A * Math.exp(-(t - t0) * .26) * Math.sin((t - t0) * 2.5), th = a(T.pose, .046) + a(T.envol + .2, -.03) + .0035 * smooth(8, 14, t) * (Math.sin(t * 2.5 - 1) + .5 * Math.sin(t * .83)), dip = t < T.pose ? 0 : 3 * (1 - Math.exp(-(t - T.pose) * 9)) * (t < T.envol + .2 ? 1 : Math.exp(-(t - T.envol - .2) * 6)), R = L.y - PIVOT; return { x: L.x - this.cam * P.ciel + Math.sin(th) * R, y: PIVOT + Math.cos(th) * R + dip, th }; }
  /** le corbeau, à l'écran */
  private oiseau(m: { x: number; y: number; th: number }): Oiseau & { X: number; Y: number } | null {
    const t = this.t, H = L.r + 12, px = m.x + Math.sin(m.th) * H - 3, py = Math.round(m.y - Math.cos(m.th) * H - 3 * Math.sin(m.th)); if (t < T.envol) { const o = arriver(this.corbeau, 1, T.pose - t); return { ...o, X: px + o.x, Y: py - o.z }; } const o = partir(this.corbeau, 1, t - T.envol); return o.x > 420 ? null : { ...o, X: px + o.x, Y: py - o.z };
  }
  step(dt: number) {
    this.vie += dt; const t0 = this.t, t = this.t = Math.min(this.dur, t0 + dt), h = this.h, marque = (a: number) => t >= a && t0 < a;
    if (t < T.halte) { if (h.marche(V * smooth(0, .3, t + .25) * dt, 'walk_l_e')) this.note('step_wood', .3, .95, h.x - this.cam); } else if (t < T.halte + .4) { if (h.arrete('arret_l_e', dt)) this.note('step_wood', .18, .9, h.x - this.cam); } else if (t < T.marche) h.tient('look_up_l_e', dt); else if (h.x < CX + 60 && h.marche(V * smooth(0, .25, t - T.marche + .05) * dt, 'walk_l_e')) this.note('step_wood', h.x > CX + 20 ? .18 : .3, .95, h.x - this.cam);
    if (marque(.7)) this.note('crow_wings', .4, 1, 60); if (marque(T.pose + .05)) this.note('rope', .45, .8, 300); if (marque(T.envol - .25)) this.note('crow', .4, 1, 310); if (marque(T.envol + .2)) this.note('crow_wings', .5, 1, 320); if (marque(T.envol + .5)) this.note('rope', .25, .9, 310); if (h.x > CX - 12 && !this.frole) { this.frole = true; this.note('sheet_on', .4, .7, 350); }
    // la main de l'ombre et la roue vont du même pas ; elle ne lâche que lorsque la poignée arrive où sa main se repose
    const w = this.homme.p.animTime / 1.7; if (!this.arret) { this.tour = 6.283 * (w + .07 * Math.sin(w * 6.283)); if (Math.floor(w) > this.crans) { this.crans = Math.floor(w); if (t > 7) this.note('wheel', .34, .8, 300); } if (t > T.cran && w % 1 > .264 && w % 1 < .3) { this.arret = true; this.tour = 6.283 * (Math.floor(w) + 1 / 3); this.homme.joue('attend_main', .5); } } this.homme.step(dt); this.houle += (this.tour - this.houle) * Math.min(1, dt * 5);
    const but = clamp((h.x - 262) * FIN / 400, 0, FIN); this.cam += (but - this.cam) * Math.min(1, dt * 3.2);
  }
  draw(b: Buf) {
    const t = this.t, cam = this.cam, m = this.astre, S = { sx: m.x, sy: m.y }, ic = Math.round(cam * P.ciel), im = Math.round(cam * P.mur), W = this.wc, xb = Math.min(480, W - ic), C = this.ciel, n = FOND.length - 1;
    // la toile, que la lune éclaire ; puis ce qu'il y a derrière
    for (let y = 0; y < SOL; y++) { const dy = (y - m.y) ** 2, r = y * W + ic, o = y * 480; for (let x = 0; x < xb; x++) { const dx = x - m.x, v = Math.round((C[r + x]! + .34 * fonte(Math.sqrt(dx * dx + dy) / 62)) * n + (bayer(x + ic, y) - .5) * 1.05); b.px[o + x] = FOND[v < 0 ? 0 : v > n ? n : v]!; } if (xb < 480) ligne(b, y, this.mur, y * this.wm + im, SOIR, Math.max(0, xb), 480, im); }
    if (xb < 480) { this.roue(b, im); this.homme.draw(b, im, .74, x => x > xb); for (let y = 0; y < SOL; y++) for (let x = xb; x < Math.min(480, xb + 5); x++) b.px[y * 480 + x] = teinte(SOIR, x === xb ? .1 : x < xb + 4 ? .36 - .06 * (x - xb) : .08, x, y); }
    this.astreDraw(b, m); const o = this.oiseau(m); if (o) { ombre(b, o.f, m.x + (o.X - m.x) * 1.45, m.y + (o.Y - 6 - m.y) * 1.45 + 8, 1.35, .3 * smooth(260, 60, Math.hypot(o.X - m.x, o.Y - m.y))); }
    if (o) { const j: Jour = { ramp: FOND, vers: [o.X < m.x ? 1 : -1, .8], fil: .4, fond: .16 }; corps(b, o.f, o.X, o.Y, j); const q = o.f?.hand; if (q) this.feuille(b, o.X + q.x, o.Y + q.y - q.z); }
    const fen = () => ({ k: .95, ouvert: 1 }); this.loin.draw(b, cam * P.loin, 88, { R: FOND, fond: .2, voile: .14, fil: .4, ...S, portee: 80, fen }); this.villes.draw(b, cam * P.villes, 70, { R: FOND, fond: .115, voile: .12, fil: .55, ...S, portee: 90, fen });
    // les vagues, et ce qui les pousse
    const cr = Math.round(cam), bouts: Pt[] = []; this.vagues.forEach((v, i) => { const a = this.houle + i * 2.1, dx = Math.sin(a) * 8, dy = Math.cos(a) * 1.6, x0 = cam * P.vagues[i]! + 6 - dx, y0 = 152 + i * 13 + dy; v.draw(b, x0, y0, { R: FOND, fond: .15 - i * .022, voile: .1, fil: .5, sx: m.x, sy: 60, portee: 120 }); bouts.push([v.w - 12 - x0, y0 + 14]); });
    this.sol(b, cr, m); this.cintres.draw(b, cam * .94, 0, { R: SOIR, fond: .1, voile: .3, fil: .5, sx: CX - cam, sy: 240, portee: 150 }); this.tringles(b, im, bouts);
    const fl = this.h.flamme(cr), k = 1 + .05 * Math.sin(this.vie * 9) + .03 * Math.sin(this.vie * 23), X = Math.round(this.h.x) - cr, jour: Jour = { ramp: FOND, vers: m.x > X ? [1, -.8] : [-1, -.6], fil: .34, fond: .26, rouge: 1.1, ...(fl ? { lampe: { ...fl, k: .8 * k, r: 26 } } : {}) };
    if (fl) halo(b, fl.x, fl.y, 46 * k, .4); this.h.draw(b, cr, jour); if (fl) { const c = SOIR[SOIR.length - 1]!; b.set(fl.x, fl.y, c); b.set(fl.x, fl.y - 1, c); }
    this.voile(b, cr); if (cam < 90) this.porte.draw(b, cam * 1.5, 0, { R: FOND, fond: .07, fil: .34, voile: .1, ...S, portee: 260 }); vignette(b, .7); this.nom.draw(b, 240, 46, smooth(10.4, 12.2, t), { x: 420, y: 250 }, this.vie); noir(b, 1 - smooth(0, 1, t));
  }
  /** La lune, sa barre, sa corde. */
  private astreDraw(b: Buf, m: { x: number; y: number; th: number }) {
    const c = Math.cos(m.th), s = Math.sin(m.th), X = Math.round(m.x), Y = Math.round(m.y), n = 38; for (let j = -n; j <= n; j++) for (let i = -n; i <= n; i++) { const u = Math.round(i * c + j * s) + 40, v = Math.round(-i * s + j * c) + 40, q = this.lune[v * 80 + u]!; if (q > 0 && X + i >= 0 && X + i < 480 && Y + j >= 0) b.px[(Y + j) * 480 + X + i] = teinte(FOND, q, X + i, Y + j); }
    // un nuage de carton pend avec elle ; les cordes ne se voient que si on les cherche
    const X1 = m.x + s * (L.r - 1), Y1 = m.y - c * (L.r - 1), n1 = Math.round(X1) - 57, b1 = Math.round(Y1) - 14; for (const u of [-34, 34]) b.line(X1 + u * c, Y1 + u * s - 4, X1 + u * c - Math.tan(m.th) * (Y1 + 20), 0, FOND[5]!);
    const N = this.nuage; for (let x = 0; x < N.w; x++) { const dy = Math.round((x - 57) * s); for (let y = 0; y < N.h; y++) { const o = y * N.w + x; if (!N.m[o]) continue; const X2 = n1 + x, Y2 = b1 + y + dy; if (X2 < 0 || X2 >= 480 || Y2 < 0) continue; const e = !N.plein(x, y + 1) || !N.plein(x, y + 2), g = fonte(Math.abs(x - 57) / 34); b.px[Y2 * 480 + X2] = teinte(FOND, .27 + N.t[o]! + (e ? .5 * g + .05 : 0) + .1 * g * y / 20, X2, Y2); } }
  }
  /** le dessin qu'il a au bec */
  private feuille(b: Buf, x: number, y: number) { x = Math.round(x); y = Math.round(y); for (let j = 0; j < 7; j++) for (let i = -4; i < 5; i++) if (Math.abs(i + j * .3) < 4.4) b.set(x + i + 1, y + j, FOND[(i + j) % 5 === 0 && j > 1 && j < 6 ? 13 : 18]!); }
  /** Une vraie roue, scellée dans la brique. Celui qui la tourne n'est qu'une ombre. */
  private roue(b: Buf, im: number) {
    const x = Math.round(AXE.x - im), y = Math.round(AXE.y), o = { R: SOIR, fond: .24, fil: .5, sx: x + 160, sy: 240, portee: 170, voile: .1 }; ombre2(b, x - 7, y + 4); poser(b, tourner(FORMES.roue!, -this.tour), x, y, o);
    const hx = Math.round(x - Math.sin(this.tour) * AXE.r), hy = Math.round(y - Math.cos(this.tour) * AXE.r); for (let j = -1; j < 2; j++) for (let i = -1; i < 2; i++) b.set(hx + i, hy + j, SOIR[i < 1 && j < 1 ? 16 : 11]!);
  }
  /** Trois tringles vont de la roue aux vagues. */
  private tringles(b: Buf, im: number, bouts: readonly Pt[]) { const x = AXE.x - im, y = AXE.y; if (x > 520) return; bouts.forEach((p, i) => { const a = this.houle + i * 2.1, q: Pt = [x - Math.sin(a) * 7, y - Math.cos(a) * 3 + i * 2]; if (q[0] < p[0]) return; b.line(p[0], p[1], q[0], q[1], SOIR[10]!); b.line(p[0], p[1] + 1, q[0], q[1] + 1, SOIR[5]!); }); }
  private sol(b: Buf, cam: number, m: { x: number }) {
    const A = this.planches, cx = CX - cam; for (let y = SOL; y < 270; y++) { const d = y - SOL, z = zone(d), l = .26 * Math.exp(-d / 30), n = FOND.length - 1, q = (y - 236) * 2.2; for (let x = 0; x < 480; x++) { const v = A[d * DL + Math.round(((x - 240) / z + 640 + cam) * 2)]!, g = (x - m.x) / (60 + d), r = x - cx, c = fonte(Math.sqrt(r * r + q * q) / 120); if (c > .24 + bayer(x + 3, y + 5) * .2) b.px[y * 480 + x] = teinte(SOIR, v + .5 * c, x + cam, y); else { const w = Math.round((v + l * fonte(g * g) + .3 * c) * n + (bayer(x + cam, y) - .5) * 1.05); b.px[y * 480 + x] = FOND[w < 0 ? 0 : w > n ? n : w]!; } } }
  }
  /** Le rideau passe devant tout. Là où quelqu'un le frôle, ses plis s'écartent. La rampe brûle à son pied. */
  private voile(b: Buf, cam: number) {
    const X0 = CX - cam; if (X0 > 500) return; const hx = this.h.x - cam, H = this.rideau, vif = 1 + .02 * Math.sin(this.vie * 7) + .02 * Math.sin(this.vie * 17); for (let y = 0; y < 232; y++) { const k = y / 232, A = 7 * k * k; for (let x = Math.max(0, X0); x < 480; x++) { const u = (x - hx) / 15, i = clamp(Math.round(x - X0 + 1 + A * u * Math.exp(-u * u) * 1.6 + 2.6 * k * (Math.sin(this.vie * .7 + y * .012 - x * .02) + .5 * Math.sin(this.vie * 1.13 - x * .05))), 0, 259); b.px[y * 480 + x] = teinte(RIDEAU, H[y * 260 + i]! * mix(1, vif, k), x + cam, y); } }
    for (let i = 0; i < 7; i++) { const x = X0 + 14 + i * 25, y = 238, n = SOIR.length - 1; if (x > 500) continue; halo(b, x, y - 3, 20 * vif, .5); for (let j = 0; j < 7; j++) for (let q = -6; q <= 6; q++) if (Math.hypot(q / 6.5, (j - 7) / 7.5) < 1) b.set(x + q, y + j - 3, SOIR[Math.abs(q) > 4 ? 3 : j < 2 ? 7 : 2]!); for (let q = -2; q <= 2; q++) b.set(x + q, y - 4, SOIR[n]!); b.set(x, y - 5, SOIR[n]!); b.set(x - 1, y - 5, SOIR[n - 1]!); }
  }
}
