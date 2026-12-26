/** Avant le chapitre I, ÉVEIL. Un corbeau traverse le soleil et perd une plume. Elle tombe sur la ville, dans la bouche du puits, tout au fond, jusqu'à la flaque de lumière où quelqu'un dort. */
import type { CharSet } from '../../art/chars';
import { bayer, Buf, clamp, hash, hex, mix, noise, smooth } from '../gfx';
import { corps, image, type Jour } from './corps';
import { Ciel, fonte, FOND, FORMES, maisons, noir, Plan, poser, SOIR, teinte, tourner, vignette, type Note, type Passage, type Pt } from './decor';
import { Nom } from './lettres';

const SX = 322, SY = 104, BOUCHE = 356, SOL = 868, X0 = 158, X1 = 326, MI = (X0 + X1) / 2, ROND = { x: 236, y: SOL + 27, rx: 74, ry: 20 }, FLAQUE = { x: 302, y: SOL + 42, rx: 34, ry: 9 }, FINCAM = SOL + 60 - 270;
/** demi-largeur du puits à cette profondeur : une bouteille */
const demi = (Y: number) => (X1 - X0) / 2 + 190 * smooth(SOL - 176, SOL - 62, Y) ** 1.5;
export class Un implements Passage {
  readonly dur = 13.6; readonly notes: Note[] = []; private t = 0; private vie = 0; private cam = 0; private readonly ciel = new Ciel(SX, 150, 58, 10, 40); private readonly loin = maisons(500, 86, 9, [13, 30, 16, 66], { fen: 'points' }); private readonly milieu = maisons(500, 120, 31, [22, 44, 30, 84], { fen: 'points' });
  private readonly puits = new Plan(480, SOL + 80 - 250); private readonly nom: Nom; private readonly p = { x: 244, y: 62, vy: 0, phi: 0, la: false, pose: -1 };
  /** La coupe, prête à poser : son ton, ce que le jet de lumière y ajoute, et la rampe de chaque point (0 vide, 1 le soir, 2 le fond, 3 et 4 : pareil, mais la flaque ou le bord du puits s'en mêlent). */
  private readonly ton: Float32Array; private readonly jet: Float32Array; private readonly quoi: Uint8Array; private readonly racine: [number, number, number][] = [];
  constructor(private readonly hero: CharSet, private readonly corbeau: CharSet, mot = 'ÉVEIL') { this.nom = new Nom('I', mot, false, mot.length < 7 ? 13 : 10); this.creuser(); const n = 480 * this.puits.h; this.ton = new Float32Array(n); this.jet = new Float32Array(n); this.quoi = new Uint8Array(n); this.peindre(); this.pousser(); }
  /** Le bord du puits, la terre et la pierre coupées en deux. y du plan = y du monde - 250. m : 1 devant, 2 le fond du puits. */
  private creuser() {
    const P = this.puits, h = P.h; for (let y = BOUCHE - 250; y < h; y++) for (let x = 0; x < 480; x++) {
      const Y = y + 250, bord = 2.4 * noise(Y * .11, 3, x < MI ? 1 : 2) + (Math.floor(Y / 13) % 2 ? 1.4 : 0), g = MI - demi(Y) - bord, d = MI + demi(Y) + bord, dedans = x > g && x < d && Y < SOL;
      if (dedans) { const u = (x - MI) / demi(Y), a = Math.asin(clamp(u, -1, 1)), r = Math.floor(Y / 13), q = a * demi(Y) * .69 + (r % 2) * 11, c = Math.floor(q / 22), jx = ((q % 22) + 22) % 22, jy = Y % 13; P.pix(x, y, (hash(c, r, 5) - .5) * .07 + (noise(x * .1, Y * .14, 6) - .5) * .06 - (jx < 1 || jy < 1 ? .075 : 0) + (jy === 1 ? .03 : 0) - .1 * u * u, 2); }
      else if (Y >= SOL) { const z = 1 + (Y - SOL) / 30, r = Math.floor(Math.log(1 + (Y - SOL) / 12) * 5), q = (x - MI) / z + (r % 2) * 14, c = Math.floor(q / 28); P.pix(x, y, (hash(c, r, 7) - .5) * .06 + (noise(x * .1, Y * .3, 4) - .5) * .06 - (((q % 28) + 28) % 28 < 1 ? .05 : 0), 3); }
      else { const l = Math.min(Math.abs(x - g), Math.abs(x - d)), mur = l < 17, r = Math.floor(Y / 13), c = Math.floor((x + (r % 2) * 8) / 17), couche = noise(x * .012, Y * .05 + noise(x * .03, Y * .03, 3) * 1.4, 9); P.pix(x, y, mur ? .1 + (hash(c, r, 8) - .5) * .06 - (Y % 13 < 1 || (x + (r % 2) * 8) % 17 < 1 ? .07 : 0) : -.02 + (couche > .56 ? .035 : 0) + (hash(x >> 2, Y >> 1, 4) > .985 ? .07 : 0) + .05 * smooth(BOUCHE + 26, BOUCHE, Y)); }
    }
    const y0 = BOUCHE - 250; // la margelle, les deux montants, la poutre et la poulie
    for (const [x, s] of [[X0 - 24, 1], [X1 - 2, -1]] as const) { P.rect(x, y0 - 21, 26, 21, .06); P.rect(x - 2, y0 - 25, 30, 5, .1); P.rect(x, y0 - 11, 26, 1, -.03); P.rect(x + 12, y0 - 20, 1, 9, -.03); P.rect(x + (s > 0 ? 9 : 11), y0 - 92, 6, 68, .02); } P.rect(X0 - 24, y0 - 96, X1 - X0 + 48, 6, .02); P.poly([[X0 - 12, y0 - 76], [X0 + 10, y0 - 92], [X0 + 14, y0 - 92], [X0 - 12, y0 - 70]] as Pt[], .02);
    const pou = tourner(FORMES.roue!, .2); for (let j = 0; j < pou.h; j++) for (let i = 0; i < pou.w; i++) if (pou.m[j * pou.w + i]) P.pix(X1 - 46 + i - pou.ax, y0 - 74 + j - pou.ay, .02);
    for (let x = 0; x < 480; x++) if (x < X0 - 24 || x > X1 + 24) { const n = Math.round(3.4 * noise(x * .4, 1, 5) ** 2 * 2); for (let j = 1; j <= n; j++) P.pix(x, y0 - j, .01); }
  }
  private peindre() {
    const P = this.puits; for (let j = 0; j < P.h; j++) for (let x = 0; x < 480; x++) {
      const i = j * 480 + x, m = P.m[i]; if (!m) continue; const Y = j + 250, prof = clamp((Y - BOUCHE) / (SOL - BOUCHE)), v = P.t[i]!, cone = Math.abs(x - MI - (Y - BOUCHE) * .012) / mix(70, 58, prof), jet = Math.exp(-((cone * 1.05) ** 4)); let q: number, fond = bayer(x + 3, Y + 5) < smooth(.03, .32, prof), vif = false;
      if (m === 2) { q = .19 + v - .05 * prof; this.jet[i] = jet * (.5 * Math.exp(-prof * 5) + .085); }
      else if (m === 3) { const e = Math.hypot((x - ROND.x) / ROND.rx, (Y - ROND.y) / ROND.ry); q = .17 + v + .1 * Math.exp(-e * .9);
        if (e < 1) { fond = false; const ux = (x - ROND.x) / ROND.rx, uy = (Y - ROND.y) / ROND.ry, an = ((Math.atan2(uy, ux) + .2) / (Math.PI / 4)) % 1, ray = Math.abs((an + 1) % 1 - .5) > .5 - .055 / Math.max(.12, e), ombre = (e > .6 && e < .72) || (e < .66 && ray) || e < .13; q = (ombre ? .3 : .68) + v * 1.2 - .08 * e; if (e > .94) q -= .12; }
        if (Math.hypot((x - FLAQUE.x) / FLAQUE.rx, (Y - FLAQUE.y) / FLAQUE.ry) < 1) { fond = false; vif = true; } }
      else { q = .1 + v + .05 * Math.exp(-prof * 9); if (Math.abs(x - MI) < demi(Y) + 4 && prof > 0) q += .16 * Math.exp(-prof * 4); vif = Y < BOUCHE + 2 && (!P.plein(x, j - 1) || !P.plein(x + (x < SX ? 1 : -1), j)); }
      if (m > 1 && Y > SOL - 176) q -= .07 * smooth(80, 230, Math.abs(x - MI)); this.ton[i] = q; this.quoi[i] = (fond ? 2 : 1) + (vif ? 2 : 0);
    }
  }
  private note(nom: string, gain = .5, rate = 1, x = 240) { this.notes.push([this.t, nom, { x, gain, rate }]); }
  step(dt: number) {
    this.vie += dt; const t0 = this.t, t = this.t = Math.min(this.dur, t0 + dt), p = this.p, marque = (a: number) => t >= a && t0 < a; if (marque(.5)) this.note('crow_wings', .5, 1, 60); if (marque(1.5)) this.note('crow', .5, .95, 260); if (marque(1.72)) { p.la = true; const c = this.oiseau(t); p.x = c.x - 6; p.y = c.y + 4; } if (marque(6.5)) this.note('drip', .5, 1, 300);
    if (p.la && p.pose < 0) {
      const dans = smooth(BOUCHE - 60, BOUCHE + 60, p.y), fond = smooth(SOL - 170, SOL + 10, p.y), v = (30 + 128 * smooth(1.9, 4.3, t)) * (1 - .74 * fond); p.phi += dt * mix(2.3, 3, dans) * (1 - .25 * fond); p.vy = v * (1 + .42 * Math.cos(p.phi * 2)); p.y += p.vy * dt;
      const axe = mix(mix(250, MI, smooth(80, BOUCHE - 40, p.y)), FLAQUE.x - 2, fond), A = mix(mix(20, 40, dans), 9, fond); p.x += (axe + A * Math.sin(p.phi) - p.x) * Math.min(1, dt * 7); if (p.y >= FLAQUE.y - 1) { p.y = FLAQUE.y - 1; p.pose = t; this.note('drip', .75, .7, 300); this.note('touch', .5, .7, 300); }
    }
    const but = clamp(p.y - 116 + 26 * smooth(3, 4.4, t), 0, FINCAM); if (p.la) this.cam += (but - this.cam) * Math.min(1, dt * mix(1.4, 5, smooth(1.8, 3.6, t)));
  }
  private oiseau(t: number) { const k = t - .3; return { x: -26 + 172 * k, y: 72 - 20 * Math.sin(k * 1.1) + 1.6 * Math.sin(k * 9) }; }
  get coeur(): Pt { return [ROND.x, ROND.y - 6 - Math.round(this.cam)]; }
  draw(b: Buf) {
    const t = this.t, vie = this.vie, cam = Math.round(this.cam), sy = SY - cam * .5; this.ciel.draw(b, 0, cam * .5); const n = (a: number) => 1.05 * (.5 + .5 * smooth(0, 1, t)) * a;
    if (cam < BOUCHE + 4) { this.loin.draw(b, 10, 140 - cam * .58, { R: SOIR, fond: .37, voile: .34, fil: .3, sx: SX, sy, portee: 90, fen: () => ({ k: n(1), ouvert: 1 }) }); this.milieu.draw(b, 6, 158 - cam * .74, { R: SOIR, fond: .21, voile: .26, fil: .5, sx: SX, sy, portee: 100, fen: () => ({ k: n(1), ouvert: 1 }) }); for (let y = Math.max(0, Math.round(276 - cam * .74)); y < 270; y++) for (let x = 0; x < 480; x++) b.px[y * 480 + x] = teinte(SOIR, .16, x, y); }
    // l'oiseau
    const c = this.oiseau(t); if (t > .2 && c.x < 510) corps(b, image(this.corbeau.fly_e, t), c.x, c.y - cam * .5 + 7, { ramp: SOIR, vers: [c.x < SX ? 1 : -1, -.2], fil: .3, fond: .12 });
    // la coupe du puits
    const P = this.puits, k = this.p.pose < 0 ? 0 : vie - this.p.pose, onde = k > 0 ? Math.exp(-k * .9) : 0, calme = .07 * smooth(1.5, 5, k), souffle = 1 + .03 * Math.sin(vie * 1.3) + .015 * Math.sin(vie * .47), { ton, jet, quoi } = this;
    for (let y = Math.max(0, 250 - cam); y < 270; y++) for (let x = 0, Y = y + cam, i = (Y - 250) * 480; x < 480; x++, i++) {
      const w = quoi[i]!; if (!w) continue; let q = ton[i]! + jet[i]! * souffle;
      if (w > 2) {
        if (Y > SOL) { const f = Math.hypot((x - FLAQUE.x) / FLAQUE.rx, (Y - FLAQUE.y) / FLAQUE.ry), r = Math.hypot(x - this.p.x, (Y - FLAQUE.y) * 3.6), w2 = k > 0 ? Math.sin(r * .55 - k * 9) * Math.exp(-r * .045) * onde * smooth(k * 34 + 4, k * 34 - 6, r) + calme * Math.sin(r * .42 - vie * 1.1) * Math.exp(-r * .03) + calme * .7 * Math.sin(x * .3 + vie) : .06 * Math.sin(x * .3 + vie); q = .5 + .22 * w2 + .16 * (1 - f) + .3 * onde * (1 - f); if (f > .9) q -= .2; }
        else { const ex = x - SX, ey = (y - sy) * .8, g = fonte(Math.sqrt(ex * ex + ey * ey) / 150); if (!P.plein(x, Y - 251)) q += .55 * (.2 + g); if (!P.plein(x + (x < SX ? 1 : -1), Y - 250)) q += .4 * (.15 + g); }
      }
      b.px[y * 480 + x] = teinte(w & 1 ? SOIR : FOND, q, x, Y);
    }
    this.racines(b, cam); if (cam > SOL - 330) this.dormeur(b, cam, k);
    this.poussiere(b, cam);
    // la plume
    const p = this.p; if (p.la) { const a = .95 * Math.cos(p.phi) * (p.pose < 0 ? 1 : Math.exp(-k * 5)) + .12 + .05 * smooth(.6, 3, k) * Math.sin(vie * .61), s = .55 + .45 * Math.abs(Math.sin(p.phi * .9 + .6)), dn = smooth(BOUCHE - 30, BOUCHE + 150, p.y); poser(b, tourner(FORMES.plume!, a, p.pose < 0 ? s : mix(s, .5, Math.min(1, k * 4))), p.x + 2 * smooth(.6, 4, k) * Math.sin(vie * .43 + 1), p.y - cam, { R: SOIR, fond: .03, fil: mix(.85, .72, dn), sx: dn > .5 ? p.x : SX, sy: dn > .5 ? p.y - cam - 90 : sy, portee: 220, voile: .04 }); }
    vignette(b, .55 + .35 * smooth(300, 500, cam)); this.nom.draw(b, 240, 62, k > 0 ? smooth(.45, 2.1, k) : 0, { x: 240, y: 300 }, vie); noir(b, 1 - smooth(0, .9, t));
  }
  /** racines et chaîne, devant la lumière */
  private pousser() { const L = this.racine; for (const [x0, y0, n, s] of [[X0 + 2, 420, 64, 1], [X1 - 2, 470, 52, -1], [X0 + 2, 566, 44, 1], [X1 - 2, 640, 70, -1]] as const) { let x: number = x0; for (let i = 0; i < n; i++) { x += s * (.34 - i * .004) + (noise(i * .16, x0 + y0, 2) - .5) * 1.1; const e = 3 - i / n * 2.4; for (let q = 0; q < e; q++) L.push([Math.round(x + q), y0 + i, q < 1 ? FOND[Math.round(mix(9, 5, (y0 - 420) / 260))]! : FOND[2]!]); if (i % 17 === 9) for (let q = 0; q < 9; q++) L.push([Math.round(x + s * q * .8), y0 + i + Math.round(q * 1.2), FOND[2]!]); } } }
  private racines(b: Buf, cam: number) {
    for (const [x, y, c] of this.racine) b.set(x, y - cam, c);
    const xc = X1 - 46 + 17; for (let y = BOUCHE - 74; y < 712; y++) { const Y = y - cam; if (Y < 0 || Y >= 270) continue; const bal = (Math.sin(this.vie * .9) + .35 * Math.sin(this.vie * .37 + 1)) * 2.6 * clamp((y - BOUCHE) / 350, 0, 1), X = Math.round(xc + bal), m = y % 6; const R = y > BOUCHE + 120 ? FOND : SOIR; if (m < 4) { b.set(X, Y, R[4]!); if (m === 1 || m === 2) b.set(X + 1, Y, R[7]!); } else b.set(X, Y, R[2]!); }
  }
  private dormeur(b: Buf, cam: number, k: number) { const j: Jour = { ramp: SOIR, vers: [0, -1], fil: .4, fond: .52, rouge: 1.1 }; for (let i = -19; i < 20; i++) for (let q = -3; q < 4; q++) if (Math.hypot(i / 19, q / 3.4) < 1 && bayer(ROND.x + i, q) < .8) b.set(ROND.x + i, ROND.y + q - cam, SOIR[4]!); corps(b, image(this.hero.gisant_s, this.vie), ROND.x, ROND.y + 2 - cam, j); void k; }
  private poussiere(b: Buf, cam: number) { for (let i = 0; i < 70; i++) { const y = BOUCHE + 30 + ((hash(i, 1) * 560 + this.vie * (3 + hash(i, 2) * 6)) % 540), x = MI + (hash(i, 3) - .5) * 124 + Math.sin(this.vie * .6 + i) * 5, a = .5 + .5 * Math.sin(this.vie * 1.2 + i * 2.1); if (a > .45) b.blend(x, y - cam, y > BOUCHE + 160 ? FOND[15]! : SOIR[17]!, .55 * a); } }
}
export { hex };
