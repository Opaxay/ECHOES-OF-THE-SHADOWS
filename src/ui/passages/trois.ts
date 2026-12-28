/** II -> III, INFILTRATION. Il longe la grande muraille. La couleur s'en va, le son avec elle ; dans les niches, des géants à cloche dorment debout. Il cache sa lampe et retient ses pas. */
import type { CharSet } from '../../art/chars';
import { bayer, blendOpaque, Buf, clamp, hash, hex, mix, noise, smooth } from '../gfx';
import { corps, Geant, griser, halo, Heros, type Jour } from './corps';
import { brume, fonte, GRAIN, noir, Plan, SOIR, teinte, vignette, type Note, type Passage, type Pt } from './decor';
import { Nom } from './lettres';

const SOL = 214, NICHES = [98, 230, 362, 494, 626, 758], REVEIL = 2, DEMI = 33, HAUT = 126;
/** Les dalles vues en biais. À la hauteur de ses bottes elles défilent d'autant que lui : un pas posé ne glisse pas. */
const zone = (d: number) => (1 + d / 36) / (1 + 8 / 36), DL = 3400, /** le sol qu'on peut voir passer : de `-BORD` à `LARGE - BORD` */ LARGE = 1300, BORD = 200;
export class Trois implements Passage {
  readonly dur = 15; readonly notes: Note[] = []; private t = 0; private vie = 0; private cam = -40; private readonly h: Heros; private readonly geants: Geant[]; private readonly mur = new Plan(980, 270); private readonly avant = new Plan(1500, 270); private readonly nom = new Nom('III', 'INFILTRATION', true, 9); private peur = 0; private battu = 0; private dernier = -9; private lampe = 1;
  /** les tons du mur et des dalles, calculés une fois ; les dalles par demi-pixel, une ligne par rangée d'écran */
  private readonly peint = new Float32Array(980 * SOL); private readonly dalles = new Float32Array(DL * (270 - SOL)); /** la muraille en couleurs, sa trame comprise : elle tient au mur, pas à l'écran, il n'y a plus qu'à la copier */ private readonly pierre = new Uint32Array(980 * SOL); /** ce que le couchant et les fentes posent sur les dalles, à chaque place du sol */ private readonly jours = new Float64Array(LARGE * (270 - SOL)); private readonly joue = new Uint8Array(256);
  constructor(hero: CharSet, veilleur: CharSet) {
    this.h = new Heros(hero, 36, SOL + 6); this.geants = NICHES.map((x, i) => new Geant(veilleur, x + (i === REVEIL ? -2 : 0), SOL - 6, i === REVEIL ? 'dort_debout_e' : i % 3 === 1 ? 'dort_debout_s' : i % 3 === 0 ? 'dort_debout_e' : 'dort_debout_w', i * 1.37)); this.macon(); this.colonnes(); this.peindre(); this.poser();
  }
  private macon() {
    const m = this.mur; for (let y = 0; y < SOL; y++) for (let x = 0; x < m.w; x++) { const r = Math.floor(y / 17), q = x + (r % 2) * 19, c = Math.floor(q / 38), jx = q % 38, jy = y % 17; m.pix(x, y, (hash(c, r, 3) - .5) * .055 + (noise(x * .09, y * .16, 5) - .5) * .06 + (jx < 1 || jy < 1 ? -.075 : jy < 2 ? .035 : jx < 2 ? .02 : 0) - .05 * smooth(120, 0, y)); }
    const arc = (cx: number, r: number, haut: number): Pt[] => { const P: Pt[] = [[cx - r, SOL + 1], [cx - r, SOL - haut + r]]; for (let i = 0; i <= 14; i++) { const a = Math.PI + i / 14 * Math.PI; P.push([cx + Math.cos(a) * r, SOL - haut + r + Math.sin(a) * r]); } P.push([cx + r, SOL + 1]); return P; };
    for (const cx of NICHES) {
      m.poly(arc(cx, DEMI + 8, HAUT + 8), .05); for (let i = 1; i < 12; i++) { const a = Math.PI + i / 12 * Math.PI; for (let q = DEMI; q < DEMI + 8; q++) m.pix(cx + Math.cos(a) * q, SOL - HAUT + DEMI + Math.sin(a) * q, -.05); } for (let y = SOL - HAUT + DEMI; y < SOL; y += 12) for (const s of [-1, 1]) m.rect(s < 0 ? cx - DEMI - 8 : cx + DEMI, y, 8, 1, -.05);
      m.poly(arc(cx, DEMI, HAUT), -.13); for (let y = SOL - HAUT; y < SOL; y++) for (let x = cx - DEMI; x < cx + DEMI; x++) { const i = y * m.w + x; if (m.t[i] === Math.fround(-.13)) m.t[i] = -.135 + (y % 17 < 1 || (x + Math.floor(y / 17) % 2 * 13) % 26 < 1 ? -.02 : 0) + .035 * smooth(DEMI, 0, Math.abs(x - cx)) + (x > cx + DEMI - 5 ? .05 : 0); }
      m.rect(cx - DEMI - 14, SOL - 5, DEMI * 2 + 28, 5, .07); m.rect(cx - DEMI - 14, SOL - 1, DEMI * 2 + 28, 1, -.06);
      // entre deux niches : un pilier, et tout en haut une fente de jour
      const p = cx + 66; m.rect(p - 11, 40, 22, SOL - 40, .035); m.rect(p - 11, 40, 1, SOL - 40, .1); m.rect(p + 10, 40, 1, SOL - 40, -.08); for (let y = 52; y < SOL; y += 17) m.rect(p - 10, y, 20, 1, -.04); m.rect(p - 15, 34, 30, 7, .08); m.rect(p - 15, 41, 30, 1, -.08); m.rect(p - 15, SOL - 10, 30, 10, .06);
      m.rect(p - 3, 6, 6, 24, .62);
    }
  }
  private peindre() {
    const m = this.mur; for (let y = 0; y < SOL; y++) for (let X = 0; X < m.w; X++) { const v = m.t[y * m.w + X]!, chaud = Math.exp(-Math.max(0, X + 40) / 165); this.peint[y * m.w + X] = v > .5 ? .82 : .3 + v * (1.15 + chaud) + .34 * chaud * smooth(20, 150, y) + .035 * smooth(0, 90, y); }
    for (let d = 0; d < 270 - SOL; d++) { const z = zone(d), rang = (q: number) => Math.floor(Math.log(1 + q / 12) * 6), r = rang(d); for (let i = 0; i < DL; i++) { const wx = i / 2 - 400, q = wx + (r % 2) * 20, c = Math.floor(q / 40), bord = (((q % 40) + 40) % 40) < 1.1 / z + .3 || rang(d + 1) !== r; this.dalles[d * DL + i] = .25 + (hash(c, r, 6) - .5) * .06 + (noise(wx * .12, d * .5, 2) - .5) * .05 - (bord ? .07 : 0) - d * .0024 - (d < 2 ? .08 : 0); } }
  }
  /** Ce qui ne change pas d'une image à l'autre, une fois pour toutes. */
  private poser() {
    const m = this.mur; for (let y = 0, i = 0; y < SOL; y++) for (let X = 0; X < m.w; X++, i++) this.pierre[i] = teinte(SOIR, this.peint[i]!, X, y);
    for (let d = 0, i = 0; d < 270 - SOL; d++) for (let k = 0; k < LARGE; k++, i++) { const X = k - BORD; let t = .36 * fonte(Math.max(0, X + 40) / 165); for (const n of NICHES) { const ex = (X - (n + 66 - (SOL - 8) * .42)) / 30, ey = (d - 13) / 9, e = ex * ex + ey * ey; if (e < 1) t += .13 * (1 - Math.sqrt(e)) * 1.6 * smooth(60, 260, n); } this.jours[i] = t; }
  }
  private colonnes() { for (const x of [170, 1400]) { const a = this.avant; a.rect(x, 0, 44, 270); a.rect(x - 6, 226, 56, 44); a.rect(x - 3, 0, 50, 12); } }
  private note(nom: string, gain = .5, rate = 1, x = 240) { this.notes.push([this.t, nom, { x, gain, rate }]); }
  step(dt: number) {
    this.vie += dt; const t0 = this.t, t = this.t = Math.min(this.dur, t0 + dt), h = this.h, g = this.geants[REVEIL]!; for (const q of this.geants) q.t += dt * (q === g || q.anim.startsWith('dort') ? 1 : 1);
    if (t < 3.35) { if (h.marche(58 * smooth(0, .3, t + .2) * dt, 'walk_l_e')) this.note('step_stone', .3 * (1 - .45 * smooth(1, 3.3, t)), .95); }
    else if (t < 3.55) h.marche(40 * dt, 'cape_vient_l_e', t - 3.35); else if (t < 6.72 || (t > 9.35 && t < 13.1)) { if (h.marche((t < 7 ? 25 : 28) * dt, 'veilwalk_l_e')) this.note('step_cloth', .3, .9); } else h.tient('veiled_l_e', dt);
    const marque = (a: number) => t >= a && t0 < a; if (marque(3.35)) this.note('lantern_veil', .5); if (marque(6.3)) { g.joue('remue_e'); this.note('cape', .35, .7, 300); } if (marque(6.8)) this.note('watcher_toll', .42, .8, 300); if (marque(8.5)) { g.joue('dort_debout_e'); this.note('sleep_breath', .5, .8, 300); }
    if (marque(12.0)) { g.joue('reveil_debout_e'); this.note('watcher_toll', .55, .72, 200); } if (g.anim === 'reveil_debout_e' && g.t > 1.6) g.joue('idle_e');
    // la peur : les battements creusent l'image
    const fort = Math.max(smooth(6.5, 7.1, t) * (1 - smooth(8.7, 10, t)), smooth(12.1, 12.9, t) * (1 - .8 * smooth(this.dur, this.dur + 6, this.vie))), reste = 1 - smooth(this.dur + 1, this.dur + 6, this.vie); this.peur += (fort - this.peur) * Math.min(1, dt * 5); const pouls = t < 3 ? 9 : mix(1.15, .74, this.peur); if (this.vie - this.dernier > pouls && t > 3.2 && reste > .06) { this.dernier = this.vie; this.battu = reste; /* ce qui bat est dans la poitrine du géant, et sonne là où il est */ this.note('coeur_bronze', (.35 + .5 * this.peur) * reste, 1, g.x - this.cam); } this.battu *= Math.exp(-dt * 5.2);
    this.lampe += ((t < 3.4 ? 1 : .34) - this.lampe) * Math.min(1, dt * 7); this.cam += (h.x - mix(150, 208, smooth(3, 7, t)) + 16 * smooth(9.5, 12.5, t) - this.cam) * Math.min(1, dt * 3.4);
  }
  /** où est partie la couleur */
  private gris(x: number) { return smooth(70, 330, x + this.cam) * .75 + .25 * smooth(2, 4.4, this.t); }
  get coeur(): Pt { return [Math.round(this.h.x - this.cam), this.h.y - 22]; }
  draw(b: Buf) {
    const t = this.t, cam = Math.round(this.cam), h = this.h, S = { sx: -70 - cam * .7, sy: 120 }, B = this.battu * smooth(0, .09, this.vie - this.dernier), P = this.peur, m = this.mur;
    // la muraille : le couchant à gauche, puis plus rien que du jour froid
    const a = clamp(-cam, 0, 480), z = clamp(m.w - cam, 0, 480); for (let y = 0; y < SOL; y++) { const r = y * m.w + cam; b.px.set(this.pierre.subarray(r + a, r + z), y * 480 + a); for (let x = 0; x < a; x++) b.px[y * 480 + x] = teinte(SOIR, this.peint[y * m.w]!, x + cam, y); }
    this.sol(b, cam);
    for (const g of this.geants) if (g.x - cam > -60 && g.x - cam < 540) { const eveil = g === this.geants[REVEIL] ? P : 0, chaud = Math.exp(-Math.max(0, g.x) / 190), j: Jour = { ramp: SOIR, vers: g.x < 180 ? [-1, -.5] : [.35, -1], fil: .36 + .3 * chaud + .16 * eveil, fond: .62 + .16 * eveil, bronze: .17 + .14 * eveil }; g.draw(b, cam, j); }
    this.rais(b, cam);
    const X = Math.round(h.x) - cam, fl = h.flamme(cam), L = this.lampe * (1 + .05 * Math.sin(this.vie * 9) + .03 * Math.sin(this.vie * 23));
    const f = h.frame.surface.albedo; for (let j = 0; j < 7; j++) for (let i = -13; i < 14; i++) if (Math.hypot(i / 13, (j - 3) / 3.4) < 1 && bayer(X + i, SOL + 3 + j) < .7) { const o = (SOL + 3 + j) * 480 + X + i; if (X + i >= 0 && X + i < 480) b.px[o] = teinte(SOIR, .06, X + i, j); } void f;
    const o: Jour = { ramp: SOIR, vers: h.x < 200 ? [-1, -.5] : [.4, -1], fil: .42, fond: .3, rouge: 1.12, ...(fl ? { lampe: { ...fl, k: .75 * L, r: 24 } } : {}) }; if (fl) halo(b, fl.x, fl.y, 20 + 30 * L, .5 * L); h.draw(b, cam, o); if (fl && L > .6) { b.set(fl.x, fl.y, SOIR[SOIR.length - 1]!); b.set(fl.x, fl.y - 1, SOIR[SOIR.length - 1]!); }
    this.avant.draw(b, cam * 1.75 + 30, 0, { R: SOIR, fond: .035, fil: .22, sx: S.sx, sy: 60, portee: 400 });
    griser(b, 1, x => this.gris(x)); vignette(b, .8 + .35 * P + .3 * B * (.35 + P), hex('030304'));
    if (P > .02) { const d = B * P; const q = 1 - .16 * P - .16 * d, L = this.joue, px = b.px; for (let v = 0; v < 256; v++) L[v] = clamp(Math.round(((v / 255 - .3) * (1 + .35 * P) + .3) * q * 255), 0, 255);
      for (let i = 0; i < px.length; i++) { const c = px[i]!, r = c & 255, g = c >>> 8 & 255, u = c >>> 16 & 255; if (r > 90 && r > g * 2.2 && r > u * 1.8) continue; px[i] = (0xff000000 | L[u]! << 16 | L[g]! << 8 | L[r]!) >>> 0; } }
    this.nom.draw(b, 240, 56, smooth(9.9, 11.7, t), { x: 240, y: -40 }, this.vie); noir(b, 1 - smooth(0, 1, t));
  }
  /** Le jour tombe des fentes, en biais, et s'arrête sur les dalles. */
  private rais(b: Buf, cam: number) { const V = brume(), g = Math.round(this.vie * 4), C = SOIR[SOIR.length - 2]!, px = b.px; for (const cx of NICHES) { const x0 = cx + 66 - cam; if (x0 < -160 || x0 > 520) continue; const f = .2 * smooth(60, 260, cx); if (f < .02) continue; for (let y = 8; y < SOL + 26; y++) { const u = y - 8, c = x0 - u * .42, w = 3 + u * .085, bas = f * (1 - u / 420), r = (y - g & 255) << 8, o = y * 480, fin = Math.min(480, c + w); for (let x = Math.max(0, Math.floor(c - w)); x < fin; x++) { const k = bas * smooth(w, w * .55, Math.abs(x - c)) * (.8 + .4 * V[r | (x + cam & 255)]!), q = k * 14 + bayer(x, y) | 0; if (q > 0) px[o + x] = blendOpaque(px[o + x]!, C, Math.round(q / 14 * 256)); } } } }
  private sol(b: Buf, cam: number) {
    const T = this.dalles, J = this.jours, R = SOIR, n = R.length - 1, px = b.px;
    for (let y = SOL; y < 270; y++) { const d = y - SOL, z = zone(d), D = d * DL, l = d * LARGE + BORD + cam, G = (y & 7) << 3, o = y * 480; for (let x = 0; x < 480; x++) { const v = (T[D + ((((x - 240) / z + 640 + cam) * 2 + .5) | 0)]! + J[l + x]!) * n + GRAIN[G | (x + cam & 7)]! | 0; px[o + x] = R[v < 0 ? 0 : v > n ? n : v]!; } }
  }
}
export { corps };
