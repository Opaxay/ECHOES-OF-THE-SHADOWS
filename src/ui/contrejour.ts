/**
 * LE LIVRE À CONTRE-JOUR. Livre ouvert, garder la lanterne levée la fait passer derrière la feuille : le devant s'éteint,
 * le papier s'allume par transparence, l'encre reste noire. Là où il a été gratté, il est plus mince.
 * Rien ne le signale nulle part : ni icône, ni texte, ni son qui ne soit déjà celui de la lanterne.
 */
import type { GameInput } from '../input/input';
import { bayer, blendOpaque, type Buf, clamp, expand, fbm, hash, hex, mix, noise, ramp, smooth, type Color } from './gfx';
import { Ink, oval, PAGE_H, PAGE_W, type Drawing, type Pt } from './ink';
import { RATURES, sketch } from './sketches';

/** [s] la lampe passe derrière ; elle revient devant ; elle s'écarte pour laisser tourner la page */
const PASSE = 1.9, REVIENT = .6, ECARTE = .28;
/** [s] ce que le trait met à s'ouvrir, à se refermer ; ce que la lampe reste derrière une page avant de glisser vers l'autre */
const OUVRE = 3.8, REFERME = 1.1, RESTE = 7.5;
const GX = 240, NUIT = hex('130a26'), SANG = hex('c02c28');
/** papier traversé : du brun de braise au jaune de la flamme ; le blanc est gardé pour le trait */
const TRAVERSE = expand(ramp('140c1c 2a1424 4a1e2a 7a3430 a8502e cc7236 e6963e f4b454 fcd07a ffe8b0 fffbe8'), 2), HAUT = TRAVERSE.length - 1;
/** part de lumière qui passe à travers chaque ton d'encre, puis de sanguine */
const PASSANT = [.03, .08, .2, .5, .34, .56];

const trait = { w: 1, j: .3, tone: 5 as const, taper: false }, fort = { ...trait, w: 1.42 }, fin = { ...trait, dry: .3 };
/** Traits que seule la lumière montre, dans l'ordre où ils s'ouvrent, à partir de la rature. */
const LUEURS: Record<string, (k: Ink) => void> = {
  temoin(k) {
    // les bottes, l'ourlet, puis le manteau qui monte
    k.pen([[134, 190], [133, 195], [127, 198], [139, 198], [140, 191]], trait); k.pen([[154, 192], [153, 196], [147, 199], [160, 199], [160, 191]], trait);
    k.pen([[130, 189], [138, 191], [147, 189], [156, 192], [165, 189]], fort);
    k.pen([[130, 189], [132, 172], [133, 158], [134, 146]], fort); k.pen([[165, 189], [164, 174], [163, 160]], fort); k.pen([[148, 158], [147, 174], [147, 189]], trait); k.pen([[139, 164], [138, 188]], fin); k.pen([[156, 162], [157, 190]], fin);
    k.pen([[134, 149], [141, 151], [149, 151], [160, 149]], trait); k.pen([[148, 127], [147, 138], [148, 150]], fin);
    // un bras le long du corps, l'autre ouvert vers la chaleur
    k.pen([[156, 122], [162, 124], [165, 131], [167, 146], [167, 158]], fort); k.pen([[159, 134], [161, 148], [161, 158]], trait); k.pen([[161, 158], [161, 164], [165, 166], [167, 158]], trait);
    k.pen([[140, 122], [134, 124], [131, 131], [128, 143], [121, 152], [114, 158]], fort); k.pen([[134, 137], [132, 148], [125, 157], [117, 163]], trait); k.pen([[114, 158], [109, 161], [108, 165]], trait); k.pen([[117, 163], [113, 166], [109, 166]], trait);
    // l'écharpe et son pan, le capuchon levé vers le mur
    k.pen([[142, 117], [148, 120], [154, 117]], fort); k.pen([[140, 122], [148, 125], [156, 121]], trait); k.pen([[142, 117], [140, 122]], trait); k.pen([[154, 117], [162, 118], [168, 125], [173, 129]], trait); k.pen([[157, 121], [163, 123], [167, 130], [173, 129]], trait);
    k.pen([[142, 117], [141, 112], [142, 107], [147, 103], [152, 104], [155, 109], [154, 117]], fort); k.pen([[144, 106], [143, 111], [146, 117]], trait);
  },
  laveuses(k) {
    // un pied à terre, l'autre en retrait
    k.pen([[111, 187], [109, 191], [102, 192], [101, 194], [115, 194], [116, 187]], trait); k.pen([[125, 188], [124, 191], [119, 192], [118, 194], [130, 194], [130, 188]], trait);
    k.pen([[111, 187], [111, 174], [109, 162], [112, 156]], fort); k.pen([[116, 187], [118, 174], [118, 166], [124, 163], [136, 163]], trait);
    k.pen([[112, 156], [118, 152], [128, 151], [137, 153]], fort);
    // le dos rond, penché vers l'oreiller ; le manteau retombe derrière le bord
    k.pen([[137, 117], [146, 124], [152, 137], [154, 153], [155, 170], [158, 186]], fort); k.pen([[158, 186], [150, 189], [142, 186], [134, 188]], trait); k.pen([[134, 188], [135, 176], [134, 164]], trait); k.pen([[145, 132], [148, 150], [147, 184]], fin); k.pen([[138, 126], [142, 140], [141, 180]], fin);
    k.pen([[128, 121], [125, 134], [125, 150]], trait);
    // le bras tendu, et ce qu'il tient du bout des doigts
    k.pen([[134, 123], [126, 130], [117, 132], [107, 128]], trait); k.pen([[135, 132], [127, 138], [116, 138], [106, 132]], fort); k.pen([[107, 128], [102, 127], [102, 131], [106, 132]], trait); k.pen([[103, 128], [97, 122]], trait); k.edge(oval(95.4, 120.6, 2, 1.4, .7), { ...trait, j: 0 });
    // l'écharpe, le capuchon baissé
    k.pen([[123, 113], [128, 118], [135, 118], [140, 113]], fort); k.pen([[124, 118], [129, 122], [136, 121], [142, 116]], trait); k.pen([[141, 113], [149, 115], [156, 124], [163, 128]], trait); k.pen([[142, 117], [149, 120], [155, 130], [163, 128]], trait);
    k.pen([[124, 113], [120, 109], [119, 103], [122, 97], [128, 94], [134, 96], [139, 101], [141, 107], [140, 113]], fort); k.pen([[123, 98], [123, 105], [127, 113]], trait);
  },
  enfant_doigt(k) {
    k.pen([[98, 96], [98, 98], [95, 100]], trait); k.pen([[108, 96], [108, 98], [111, 100]], trait); k.pen([[96, 95], [103, 96], [110, 95]], trait);
    k.pen([[96, 95], [97, 83], [97, 71]], trait); k.pen([[110, 95], [109, 83], [109, 71]], trait); k.pen([[103, 79], [103, 95]], trait); k.pen([[97, 76], [109, 76]], trait);
    k.pen([[100, 60], [96, 62], [94, 67], [93, 76], [94, 83]], trait); k.pen([[106, 60], [110, 62], [112, 67], [113, 76], [112, 83]], trait);
    k.pen([[100, 59], [103, 61], [106, 59]], trait); k.pen([[106, 59], [111, 59], [114, 63], [118, 64]], trait);
    k.pen([[100, 59], [99, 55], [101, 51], [105, 51], [107, 55], [106, 59]], trait);
  },
  coups_porte(k) {
    // deux, et deux : plus haut que les autres, et plus larges
    for (const [x, y, d] of [[46, 58, -1], [65, 55, 1], [116, 55, -1], [135, 57, 1]] as const) {
      for (let i = 0; i < 4; i++) k.fill(oval(x - 6 + i * 4, y - (i === 1 || i === 2 ? 2 : 0), 1.5, 1.8), { rough: 0, tone: 5 });
      for (const m of [0, 1]) { const r = 4 + m * 2, X = x + d * (10 + m * 3.4); k.pen([[X, y - r], [X + d * 1.8, y - 1], [X, y + r - 2]], { ...trait, j: .2 }); }
    }
  },
};

/** Certains traits ne viennent pas d'une seule coulée : part du dessin -> moment, 0..1. */
const RYTHME: Record<string, (u: number) => number> = { coups_porte: u => [.05, .17, .62, .74][Math.min(3, Math.floor(u * 4))]! + (u * 4 % 1) * .03 };

/** De la lumière en plus n'assombrit jamais : canal par canal, le plus clair des deux. */
const plusClair = (a: Color, b: Color): Color => { const r = Math.max(a & 255, b & 255), g = Math.max(a & 0xff00, b & 0xff00), v = Math.max(a & 0xff0000, b & 0xff0000); return (0xff000000 | v | g | r) >>> 0; };

/** Une feuille vue contre la lumière : ce qui passe à travers, et ce qui s'ouvre. */
interface Feuille { nu: Uint8Array; passe: Uint8Array; rouge: Uint8Array; mince: Uint8Array | null; ordre: Uint8Array; encre: number; ouvert: number }
/** Ce que le livre sait d'une page. `dos` : le dessin du verso, s'il a déjà été vu. `trace` : points d'encre déjà posés. */
export interface Page { n: number; id: string | null; dos: string | null; trace: number; face: Buf; cache: (x: number, y: number) => boolean }

export class ContreJour {
  private k = 0; private t = 0; private guide = false; private temps = 0;
  private readonly lampe = { x: GX, y: PAGE_H + 40 }; private readonly but = { x: GX, y: 108 };
  private readonly feuilles = new Map<string, Feuille>();
  /** chute de la lumière avec la distance au carré, par pas de 16 */
  private readonly halo = Uint8Array.from({ length: 16384 }, (_, i) => { const d = Math.sqrt(i * 16); return Math.round(255 * (.7 * Math.exp(-((d / 104) ** 2)) + .16 * Math.exp(-d / 200) + .14 * Math.exp(-((d / 13) ** 2)))); });
  get actif() { return this.k > 0; }
  /** tout à fait derrière : le devant du livre ne change plus */
  get plein() { return this.k >= 1; }
  /** Lampe derrière, la main tient les gauches et droites : elles déplacent la lumière, elles ne tournent plus les pages. */
  get tenue() { return this.k > .3; }

  /** `leve` : le geste est tenu ; `presse` : il faut dégager la feuille pour la tourner. */
  update(dt: number, leve: boolean, presse: boolean, input: GameInput, top: number, pages: readonly (string | null)[]) {
    this.temps += dt; const avant = this.k, p = input.pointer, m = input.move, L = this.lampe, B = this.but;
    this.k = clamp(this.k + (leve ? dt / PASSE : -dt / (presse ? ECARTE : REVIENT)));
    if (!this.k) { this.t = 0; for (const f of this.feuilles.values()) f.ouvert = 0; return; }
    // d'elle-même, la main va d'un dessin à l'autre ; dès qu'on la conduit, elle suit
    const cotes = [0, 1].filter(i => pages[i]); if (!cotes.length) cotes.push(1);
    if (!avant) { this.guide = false; this.t = 0; }
    if (this.k > .2) { if (p.moved) { this.guide = true; B.x = p.x; B.y = p.y - top; } else if (Math.hypot(m.x, m.y) > .2) { this.guide = true; B.x += m.x * 170 * dt; B.y += m.y * 170 * dt; } }
    if (!this.guide) { this.t += dt; const c = cotes[Math.floor(this.t / RESTE) % cotes.length]!; B.x = GX + (c ? 1 : -1) * (PAGE_W * .52) + Math.sin(this.temps * .7) * 13; B.y = 112 + Math.sin(this.temps * .47 + 1) * 11; }
    B.x = clamp(B.x, GX - PAGE_W + 12, GX + PAGE_W - 12); B.y = clamp(B.y, 14, PAGE_H - 14);
    if (!avant) { L.x = B.x; L.y = PAGE_H + 46; }
    const q = 1 - Math.exp(-dt * (this.guide ? 4.2 : 1.5)), vers = leve ? B.y : PAGE_H + 46; L.x += (B.x - L.x) * q; L.y += (vers - L.y) * (leve ? q : 1 - Math.exp(-dt * 3.4));
    // le trait ne s'ouvre que sur la feuille que la lampe touche, et une fois la lumière installée
    for (const [cle, f] of this.feuilles) { const n = +cle.split(',')[0]!, ici = (n % 2 ? L.x < GX : L.x >= GX) && this.k > .62 && leve; f.ouvert = clamp(f.ouvert + (ici ? dt / OUVRE : -dt / (leve ? 4 : REFERME))); }
  }

  /** Vrai s'il a fallu travailler : le livre n'en demande qu'une par image. */
  preparer(p: Page): boolean { if (this.feuilles.has(this.cle(p))) return false; this.feuille(p); return true; }
  private cle(p: Page) { return `${p.n},${p.id ?? ''},${p.dos ?? ''}`; }
  private feuille(p: Page): Feuille {
    const c = this.cle(p); let f = this.feuilles.get(c);
    if (!f) {
      if (this.feuilles.size > 8) this.feuilles.clear();
      const N = PAGE_W * PAGE_H, nu = new Uint8Array(N), G = p.n % 2 ? 1 : 0;
      for (let y = 0, i = 0; y < PAGE_H; y++) for (let x = 0; x < PAGE_W; x++, i++) {
        const c0 = p.face.px[i]!; if (!(c0 >>> 24)) continue; const g = G ? PAGE_W - 1 - x : x, e = Math.min(PAGE_W - 1 - g, y, PAGE_H - 1 - y);
        // la pâte : nuages épais, fibres, et la trame du tamis où elle a séché
        let t = .8 + (fbm(x * .035, y * .035, p.n + 300, 3) - .5) * .5 + (noise(x * .11 + y * .32, y * .07 - x * .2, p.n + 7) - .5) * .12 + (hash(x, y, p.n + 5) - .5) * .05;
        if ((x + p.n * 9) % 27 === 0) t += .05; if (y % 4 === 0) t -= .025; t -= .5 * Math.exp(-g / 8) + .16 * Math.exp(-e / 4);
        nu[i] = Math.round(255 * clamp(p.cache(x, y) ? t * .42 : t, .04, 1));
      }
      if (p.dos) { const d = sketch(p.dos, 0); for (let i = 0; i < d.n; i++) { const j = d.y[i]! * PAGE_W + PAGE_W - 1 - d.x[i]!, k = d.tone[i]!; if (k < 3) nu[j] = Math.max(60, nu[j]! * .85); } }
      f = { nu, passe: nu.slice(), rouge: new Uint8Array(N), mince: null, ordre: new Uint8Array(N), encre: 0, ouvert: 0 }; this.feuilles.set(c, f); if (p.id && LUEURS[p.id]) this.gratter(f, p.id);
    }
    // l'encre, au fur et à mesure que le dessin se trace
    if (p.id) {
      const d = sketch(p.id, 0), r = RATURES[p.id], n = Math.min(d.n, p.trace); for (let i = f.encre; i < n; i++) {
        const x = d.x[i]!, y = d.y[i]!, j = y * PAGE_W + x, k = d.tone[i]!; if (p.cache(x - 2, y)) continue;
        // une rature : l'encre y est revenue tant de fois que rien ne passe
        const lourd = k === 3 && r && x >= r[0] - 4 && x <= r[2] + 4 && y >= r[1] - 4 && y <= r[3] + 4; f.passe[j] = Math.round(f.nu[j]! * (lourd ? .04 : PASSANT[k]!)); f.rouge[j] = k > 3 ? 1 : 0;
      } f.encre = Math.max(f.encre, n);
    }
    return f;
  }
  /** Le papier aminci : d'abord la rature, rongée par le grattoir, puis chaque trait, avec sa lueur autour. */
  private gratter(f: Feuille, id: string) {
    const k = new Ink(77, 0); LUEURS[id]!(k); const d: Drawing = k.done(), rythme = RYTHME[id] ?? (u => u), m = f.mince = new Uint8Array(PAGE_W * PAGE_H), [x0, y0, x1, y1] = RATURES[id]!, cx = (x0 + x1) / 2, cy = (y0 + y1) / 2, rx = (x1 - x0) / 2 + 7, ry = (y1 - y0) / 2 + 6;
    f.ordre.fill(255); const poser = (x: number, y: number, v: number, o: number) => { if (x < 1 || y < 1 || x >= PAGE_W - 1 || y >= PAGE_H - 1) return; const i = y * PAGE_W + x; if (v > m[i]!) { m[i] = v; f.ordre[i] = o; } };
    for (let i = 0; i < d.n; i++) { const X = d.x[i]!, Y = d.y[i]!, o = Math.round(34 + 214 * rythme(i / d.n)); for (let y = -4; y <= 4; y++) for (let x = -4; x <= 4; x++) { const r = Math.hypot(x, y); if (r > 4.3) continue; poser(X + x, Y + y, r < .5 ? 255 : Math.round(74 * Math.exp(-r / 1.6)), o); } }
    for (let y = Math.floor(cy - ry); y <= cy + ry; y++) for (let x = Math.floor(cx - rx); x <= cx + rx; x++) { const r = Math.hypot((x - cx) / rx, (y - cy) / ry) + (noise(x * .16, y * .7, 5) - .5) * .7; if (r < 1) poser(x, y, Math.round((26 + 62 * (1 - r)) * (.6 + .7 * noise(x * .12, y * 1.3, 8))), Math.round(28 * r)); }
  }

  /** La lampe n'est plus devant : le livre déjà peint, et le monde sous le voile, s'enfoncent dans la nuit. */
  eteindre(b: Buf) {
    const { px } = b, nuit = Math.round(225 * smooth(0, .75, this.k)); if (!nuit) return;
    for (let i = 0; i < px.length; i++) { const c = px[i]!, a = c >>> 24; px[i] = a === 255 ? blendOpaque(c, NUIT, nuit) : ((Math.min(250, a + Math.round((255 - a) * nuit / 420)) << 24) | (c & 0xffffff)) >>> 0; }
  }
  /** Ce qui passe à travers les deux pages, par-dessus le livre éteint. */
  traverser(b: Buf, y0: number, pages: readonly (Page | null)[], calme: boolean) {
    if (!this.k) return; const { px } = b, k = smooth(0, 1, this.k);
    const vif = calme ? 1 : 1 + (noise(this.temps * 5.5, 2, 9) - .5) * .13, lx = this.lampe.x + (calme ? 0 : (noise(this.temps * 1.7, 5, 3) - .5) * 5), ly = this.lampe.y, amp = Math.round(256 * vif * k);
    pages.forEach((p, cote) => {
      if (!p) return; const f = this.feuille(p), X0 = cote ? GX : GX - PAGE_W, { nu, passe, rouge, mince, ordre } = f, front = smooth(0, 1, f.ouvert) * 275;
      for (let y = 0, i = 0; y < PAGE_H && y + y0 < b.h; y++) {
        const dy = (y - ly) * (y - ly), o = (y + y0) * b.w + X0; for (let x = 0; x < PAGE_W; x++, i++) {
          let t = passe[i]!; if (!t) continue; const m = mince ? mince[i]! : 0, s = m ? clamp((front - ordre[i]!) / 16) : 0, d = x + X0 - lx, q = (d * d + dy) >> 4, h = q < 16384 ? this.halo[q]! : 0;
          // la rature se défait : l'encre s'en va avec le papier
          if (s && ordre[i]! < 32) t = mix(t, nu[i]!, s); let v = t * h * amp / 16646400; if (s) v += (m / 255) * s * (.2 + .8 * h / 180) * amp / 256 * (1 - v * .35);
          const a = v * 3.4; if (a < .03) continue; let c = Math.round(v * HAUT * .98 + (bayer(x, y) - .5) * 1.2); c = c < 0 ? 0 : c > HAUT ? HAUT : c;
          const col: Color = rouge[i] ? blendOpaque(TRAVERSE[c]!, SANG, 120) : TRAVERSE[c]!; px[o + x] = plusClair(px[o + x]!, a >= 1 ? col : blendOpaque(px[o + x]!, col, Math.round(a * 256)));
        }
      }
    });
  }
}
