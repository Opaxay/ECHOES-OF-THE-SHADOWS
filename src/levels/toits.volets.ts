/**
 * LES VOLETS D'EN FACE. Quatre fenêtres de la rue ont de vrais battants : quand elle prend peur, on les voit claquer en même temps qu'on les entend.
 * Le peintre du lieu les laisse au code (`VOLETS`) ; rabattus, ils sont dessinés trait pour trait comme ceux des fenêtres voisines, qui sont peints.
 */
import type { DrawSprite, Frame, RGB, Surface } from '../core/types';
import type { World } from './api';
import { BAIES, PLAN, VOLETS } from './toits.room';

const RAMPES = ['10222e 1e3c4a 34606a 5a8a88 8cb4a4 c4d8bc', '1a1a30 2c3448 48566a 6e8088 9caca4 ccd4c0'].map(r => r.split(' ').map(h => [0, 2, 4].map(i => parseInt(h.slice(i, i + 2), 16)) as RGB)), OR: RGB = [255, 196, 92];
const TRAME = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
/** largeur d'un battant rabattu contre le mur, vu en raccourci ; et de combien son bord libre descend dans l'image quand il passe devant nous */
const RABATTU = 7, DESCEND = 3;
/** s : claquer, rebondir, rouvrir */
const CLAQUE = .3, REBOND = .2, ROUVRE = 1.25;
/** le temps d'un regard entre deux battants, s */
const FENTE = 1.9;

/** Un battant. `c` : sa largeur à l'image depuis ses gonds, négative du côté du mur, positive devant la fenêtre. */
function battant(gauche: boolean, c: number, plein: number, h: number, rampe: readonly RGB[], x0: number, y0: number): Frame {
  const n = Math.max(1, Math.abs(c)), H = h + DESCEND, px = () => ({ w: n, h: H, data: new Uint8ClampedArray(n * H * 4) }), s: Surface = { albedo: px(), geo: px(), mat: px() }, ouvert = (c + RABATTU) / (plein + RABATTU), penche = DESCEND * Math.sin(Math.PI * Math.min(1, Math.max(0, ouvert)));
  for (let i = 0; i < n; i++) for (let l = 0; l < h; l++) {
    // `loin` : du gond (0) au bord libre ; à l'image, le gond est vers la fenêtre quand il est rabattu, vers le mur quand il est clos
    const loin = gauche === c > 0 ? i : n - 1 - i, y = h - 1 - l + Math.round(penche * (n > 1 ? loin / (n - 1) : .5)), vif = c > 0 && l > 1 && l < h - 3 && (l + 1) % 3 === 0 && loin > 0 && loin < n - 1, cadre = n < 3 || loin === 0 || loin === n - 1 || l < 1 || l > h - 3;
    const t = cadre ? .54 + (loin === (c < 0 ? 0 : n - 1) ? .1 : 0) : (l + 1) % 3 === 0 ? .16 : .42, q = Math.max(0, Math.min(5, Math.round(t * 5 + .4 * (TRAME[((y0 + y) & 3) * 4 + ((x0 + i) & 3)]! / 16 - .47)))), k = (y * n + i) * 4;
    s.albedo.data.set([...(vif ? OR : rampe[q]!), 255], k); s.geo.data.set([128 + (gauche ? -.3 : .3) * 127, 128, l + 1, 255], k); s.mat.data.set([vif ? .7 * 255 : 0, 0, 0, 255], k);
  }
  return { surface: s, ax: 0, ay: H - 1 };
}

interface Paire { x0: number; x1: number; z0: number; h: number; plein: number; rampe: number; vus: Map<number, Frame>; s: [DrawSprite, DrawSprite]; /** 0 rabattus, 1 clos */ k: number; vers: 0 | 1; dans: number; t: number; de: number; /** clos, on l'entrouvre : depuis quand, s ; jusqu'où */ fente: number; large: number }
export class Volets {
  private readonly paires = new Map<number, Paire>();
  constructor(w: World) {
    for (const i of VOLETS) {
      const b = BAIES[i]!, p: Paire = { x0: b.x0 - 1, x1: b.x1, z0: b.z0 + 1 - DESCEND, h: b.z1 - b.z0 + 1, plein: (b.x1 - b.x0) / 2 + 1, rampe: i < 3 ? 0 : 1, vus: new Map(), s: [0, 1].map(() => ({ frame: null as unknown as Frame, x: 0, y: PLAN.nord + .6, z: b.z0 + 1 - DESCEND, mur: true })) as [DrawSprite, DrawSprite], k: 0, vers: 0, dans: 0, t: 9, de: 0, fente: 9, large: 0 };
      this.paires.set(i, p); this.poser(p); w.extraSprites.push(...p.s);
    }
  }
  private poser(p: Paire) {
    const v = -RABATTU + (p.plein + RABATTU) * p.k, c = Math.abs(v) < .5 ? 1 : Math.round(v), y0 = PLAN.nord - p.z0 - p.h - DESCEND + 1;
    p.s.forEach((s, d) => {
      // rabattu, il laisse voir le montant de la fenêtre ; clos, il le couvre
      const gauche = d === 0, x = gauche ? (c > 0 ? p.x0 : p.x0 - 1 + c) : (c > 0 ? p.x1 + 1 - c : p.x1 + 2), cle = c * 2 + d; let f = p.vus.get(cle); if (!f) p.vus.set(cle, f = battant(gauche, c, p.plein, p.h, RAMPES[p.rampe]!, x, y0)); s.frame = f; s.x = x;
    });
  }
  /** Clos dès qu'on arrive, sans bruit. */
  clore() { for (const p of this.paires.values()) { p.k = 1; p.vers = 1; p.t = 9; p.dans = 0; this.poser(p); } }
  /** Quelqu'un derrière un volet clos l'écarte d'un doigt, regarde, et le laisse retomber. */
  entrouvrir(i: number, large = .15) { const p = this.paires.get(i); if (p?.vers === 1 && p.t > 1 && p.fente > FENTE) { p.fente = 0; p.large = large; } }
  /** `dans(i)` : secondes avant que ceux de la fenêtre `i` bougent. Rend celles qui restent avant chaque choc. */
  fermer(dans: (i: number, rang: number) => number): number[] { return [...this.paires].map(([i, p], n) => { const s = dans(i, n); if (p.vers === 0) { p.vers = 1; p.dans = s; p.t = -1; } return s + CLAQUE; }); }
  /** `bruit` au moment où ils cèdent */
  ouvrir(dans: (i: number) => number, bruit: (x: number) => void, lesquels: (i: number) => boolean = () => true) { for (const [i, p] of this.paires) if (p.vers === 1 && lesquels(i)) { p.vers = 0; p.dans = dans(i); p.t = -1; this.bruit = bruit; } }
  private bruit: (x: number) => void = () => {};
  update(dt: number) {
    for (const p of this.paires.values()) {
      if (p.vers === 1 && p.t > 2 && p.fente <= FENTE) { p.fente += dt; const u = Math.min(1, p.fente / .35), v = Math.max(0, Math.min(1, (p.fente - 1.45) / .3)); p.k = 1 - p.large * u * u * (3 - 2 * u) * (1 - v * v); if (p.fente > FENTE) p.k = 1; this.poser(p); continue; }
      if (p.dans > 0) { p.dans -= dt; continue; } if (p.t < 0) { p.t = 0; p.de = p.k; if (!p.vers) this.bruit((p.x0 + p.x1) / 2); } if (p.t > 2) continue; p.t += dt; const t = p.t;
      if (p.vers) { const u = Math.min(1, t / CLAQUE), r = Math.max(0, Math.min(1, (t - CLAQUE) / REBOND)); p.k = p.de + (1 - p.de) * u * u - .15 * Math.sin(Math.PI * r); }
      // d'abord une fente, le temps de regarder ; puis en grand, jusqu'au mur
      else { const u = Math.min(1, t / .3), v = Math.max(0, Math.min(1, (t - .65) / (ROUVRE - .65))); p.k = p.de * (1 - .2 * u * u * (3 - 2 * u) - .8 * v * v * (3 - 2 * v)); }
      this.poser(p);
    }
  }
}
