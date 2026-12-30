/** Petites images des toits, faites par le code : ce qui tient la cage, une girouette, une lampe derrière des volets, l'échelle à laquelle on croit. */
import type { DrawSprite, Frame, RGB, Surface } from '../core/types';
import { CORDES, PLAN } from './toits.room';

interface Point { c: RGB; /** émission */ e?: number; /** regarde le ciel */ haut?: boolean }
/** Image dressée face à nous ; z = 0 en bas. */
function image(w: number, h: number, peint: (x: number, z: number) => Point | null, ax = w >> 1): Frame {
  const p = () => ({ w, h, data: new Uint8ClampedArray(w * h * 4) }), s: Surface = { albedo: p(), geo: p(), mat: p() };
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const z = h - 1 - y, q = peint(x, z); if (!q) continue; const i = (y * w + x) * 4;
    s.albedo.data.set([...q.c, 255], i); s.geo.data.set([128, q.haut ? 235 : 128, z, 255], i); s.mat.data.set([(q.e ?? 0) * 255, 0, 0, 255], i);
  }
  return { surface: s, ax, ay: h - 1 };
}
const P = PLAN;

// ───── la cage du passage ─────
/** À un fil, sous une potence peinte (PLAN.potence) : le vent la balance. */
export const CAGE = { x: P.potence.x, y: P.potence.y, z: 23, haut: 28 } as const;
const FIL = P.potence.z - CAGE.z - CAGE.haut, AMPLE = 3, fils = new Map<number, Frame>();
/** Le fil, quand la cage est à `dx` de l'aplomb. */
export function fil(dx: number): Frame {
  let f = fils.get(dx); if (!f) fils.set(dx, f = image(AMPLE * 2 + 1, FIL, (x, z) => (x - AMPLE === Math.round(dx * (1 - z / FIL)) ? { c: z & 1 ? [150, 104, 84] : [104, 70, 70] } : null))); return f;
}

// ───── la girouette ─────
/** Un coq de fer sur le pigeonnier. Il ne tourne que par à-coups : son pivot a rouillé. */
export const GIROUETTE = { x: 541, y: P.nord - 1, z: 111 } as const;
const COQ = ['...........k.k...', '.k.........kkk...', 'kkk.......kkkkk..', 'k.kk......kkkkkk.', '..kkk....kkkk....', 'k..kkkkkkkkkk....', 'kkkkkkkkkkkkk....', '.kkkkkkkkkkk.....', '...kkkkkkkkk.....', '.....kkkkk.......', '.......k.........', '.......k.........'];
/** `cap` : 0..11, un douzième de tour. */
export const COQS: Frame[] = Array.from({ length: 12 }, (_, n) => {
  const c = Math.cos(n * Math.PI / 6), mince = Math.abs(c) < .12;
  const fer = (x: number, z: number) => {
    if (z >= 13) { const r = COQ[24 - z]; return !!r && (mince ? x === 0 && z < 23 : r[Math.round(x / c) + 7] === 'k'); }
    // le mât, puis la flèche qu'il chevauche, et sa pointe
    return x === 0 || z === 11 && Math.abs(x) <= 9 * Math.abs(c) || !mince && Math.abs(z - 11) === 1 && Math.round(x / c) === 7;
  };
  return image(21, 26, (X, z) => { const x = X - 10; return !fer(x, z) ? null : fer(x, z + 1) ? { c: [50, 34, 58] } : { c: [255, 150, 86], e: .45, haut: true }; });
});

// ───── les maisons ─────
/** Derrière des volets clos, une lampe : des fentes d'or. */
export function fentes(i: number): DrawSprite {
  const v = P.volets[i]!, w = v.x1 - v.x0, h = v.z1 - v.z0, f = image(w, h, (x, z) => {
    const c = Math.abs(x - w / 2 + .5), centre = c < 1, lame = (z + v.z0 + 1) % 3 === 0 && c > 1.6 && x > 1 && x < w - 2; if (!centre && !lame) return null;
    const k = 1 - Math.hypot(c / w, (z - h * .42) / h) * .75; return { c: [250 * k, 176 * k ** 1.3, 82 * k ** 2], e: 1 };
  });
  return { frame: f, x: v.x0 + (w >> 1), y: P.ruelle.y + 1, z: v.z0 + 1, alpha: 0 };
}

// ───── l'ombre devenue bois ─────
/** Ce qu'il y a d'échelle sur le drap de la corde `i` : bas et haut, en px au-dessus du toit. */
export const etendue = (i: number) => { const c = CORDES[i]!; return { z0: Math.max(0, c.pied), z1: Math.min(c.drap.z1, c.pied + P.echelle.h) }; };
/** Est-ce du bois, `u` px à droite de l'axe et `z` px au-dessus de son bas ? */
const LARGE = P.echelle.demi, bois = (i: number) => { const { z0, z1 } = etendue(i), bas = Math.round(z0), h = Math.round(z1) - bas, pied = CORDES[i]!.pied; return { bas, h, noir: (u: number, z: number) => { const a = Math.abs(u), q = ((z + bas - pied + 6) % 12 + 12) % 12; return z >= 0 && z < h && (a <= LARGE && a > LARGE - 4 || a <= LARGE && (q < 1.5 || q > 10.5)); } }; };
const teinte = (ici: boolean, bord: boolean): Point | null => (ici ? { c: [9, 6, 20] } : bord ? { c: [255, 186, 92], e: .85 } : null);
/** Noire et bordée d'or, un doigt en avant du tissu : elle ne tient plus à lui. */
export const OMBRES: readonly DrawSprite[] = CORDES.map((c, i) => {
  const { bas, h, noir } = bois(i); return { frame: image(LARGE * 2 + 5, h, (x, z) => { const u = x - LARGE - 2; return teinte(noir(u, z), noir(u - 1, z) || noir(u + 1, z)); }), x: Math.round(c.axe), y: c.y + 2, z: bas, alpha: 0 };
});
const montees = new Map<number, Frame>();
/** Celle qui mène en haut, vraie jusqu'à `haut` px de son pied : le reste n'est encore qu'une ombre. Même ancre que l'image entière. */
export function jusqu(haut: number): Frame {
  const { h, noir } = bois(1), n = Math.max(1, Math.min(h, Math.round(haut))); if (n === h) return OMBRES[1]!.frame; let f = montees.get(n);
  if (!f) montees.set(n, f = image(LARGE * 2 + 5, n, (x, z) => { const u = x - LARGE - 2; return teinte(noir(u, z), noir(u - 1, z) || noir(u + 1, z)); })); return f;
}
/** L'angle couché, en crans : assez fins pour que rien ne saute. */
export const COUCHE = 45;
const penchees = new Map<number, Frame>();
/** La dernière, trop courte, penchée de `cran` (0..COUCHE) sur son montant gauche. Même ancre que l'image debout. */
export function penchee(cran: number): Frame {
  let f = penchees.get(cran); if (f) return f;
  const { h, noir } = bois(2), g = h + 6, a = cran / COUCHE * 1.5, c = Math.cos(a), s = Math.sin(a), ici = (X: number, z: number) => noir(X * c + z * s - LARGE, -X * s + z * c);
  penchees.set(cran, f = image(g + LARGE * 2 + 4, h + 10, (x, z) => { const X = x - g; return teinte(ici(X, z), ici(X - 1, z) || ici(X + 1, z)); }, g + LARGE)); return f;
}
