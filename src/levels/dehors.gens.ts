/**
 * CEUX DE LA VILLE. Ils sont peu, et chacun est quelqu'un : une ligne de PASSANTS par silhouette, posée sur la couche `mid`, peinte par tools/rooms/dehors.gens.ts.
 * Le nombre, ce sont les fenêtres noires qui le disent (dehors.yeux.ts) : des yeux s'y ouvrent, l'un après l'autre, sur celui qui marche.
 */
import type { DrawSprite, Frame, Pixels } from '../core/types';
import { DEHORS } from './dehors.room';
import { YEUX } from './dehors.yeux';

/** Une case de la planche : les pieds à `sol`, au milieu. Colonnes : ce qu'il faisait avant nous (0..3), deux où il se tourne, puis son regard, à gauche, vers nous, à droite. Ensuite une ligne pour le drap, puis celui qui guette. */
export const CASE = { w: 56, h: 54, sol: 44, passage: 2, colonnes: 9 } as const;
/** Ses images : cran par cran, ce qui lui manque pour être debout (0 : accroupi, 5 : les yeux au ras de la pierre) ; puis, au rang donné, la joue sur le bras, ses regards, et l'entre-deux. */
export const GUET = { crans: [21, 21, 17, 14, 12, 11, 9, 7, 5, 3, 1], joue: 11, regards: 13, entre: 23, total: 24 } as const;
/** `cote` : où est le soleil. `avant` : où il regardait, -2 .. 2. `rythme` : images par seconde de ce qu'il faisait. */
export interface Passant { id: string; x: number; y: number; cote: 1 | -1; avant: number; rythme?: number; marionnettes?: { forme: number; dx: number; s: number; anim: string; t: number; avant: number }[] }
export const PASSANTS: readonly Passant[] = [
  { id: 'perche', x: 88, y: 146, cote: 1, avant: 2, rythme: 5 },
  { id: 'pere', x: 130, y: 168, cote: 1, avant: 2 },
  { id: 'lavandiere', x: 193, y: 169, cote: 1, avant: -2, rythme: 1.6 },
  { id: 'couple', x: 508, y: 168, cote: -1, avant: -1, marionnettes: [{ forme: 13, dx: -4, s: .58, anim: 'ecoute', t: 3, avant: 1 }, { forme: 10, dx: 4, s: .56, anim: 'accoude', t: 8.2, avant: -1 }] },
  { id: 'berceau', x: 598, y: 168, cote: -1, avant: 2, marionnettes: [{ forme: 17, dx: 0, s: .56, anim: 'ecoute', t: 3, avant: -1.6 }] },
];
/** Lignes de la planche. */
export const RANGS = PASSANTS.length + 1 + Math.ceil(GUET.total / CASE.colonnes);
const L = CASE.w, H = CASE.h, CYAN = [98, 200, 214] as const, NOIR = [16, 10, 34] as const;
/** Rangs des couches dans DEHORS.art.layers. */
const PRES = 3, LOIN = 2, vitesse = (c: number) => DEHORS.art.layers![c]!.vitesse;
const decouper = (p: Pixels, X: number, Y: number, w: number, h: number, ax: number, ay: number, fermes = false): Frame => {
  const s: Pixels = { w, h, data: new Uint8ClampedArray(w * h * 4) }; for (let y = 0; y < h; y++) s.data.set(p.data.subarray(((Y + y) * p.w + X) * 4, ((Y + y) * p.w + X + w) * 4), y * w * 4);
  if (fermes) for (let i = 0; i < s.data.length; i += 4) if (s.data[i] === CYAN[0] && s.data[i + 1] === CYAN[1]) s.data.set(NOIR, i); return { surface: { albedo: s, geo: s, mat: s }, ax, ay };
};
/** Celui qui s'est glissé derrière le parapet. Il se hisse, croise les bras sur la pierre, et nous suit des yeux ; de temps en temps, la joue sur le bras. */
export interface Guetteur { d: DrawSprite; avance(x: number, dt: number): void }
/** Quand il commence à se lever, et quand il l'est. */
const YEUX_SEULS = 3, DEBOUT = YEUX_SEULS + .1 * (GUET.crans.length - 6);
/** Sans sa planche il est là quand même, invisible : la partie ne dépend pas d'une image. */
export function guetteur(planche: Pixels | null, x: number, y: number): Guetteur {
  const p = planche ?? { w: L * CASE.colonnes, h: H * RANGS, data: new Uint8ClampedArray(L * CASE.colonnes * H * RANGS * 4) };
  const image = (n: number, fermes = false): Frame => {
    const f = decouper(p, n % CASE.colonnes * L, (PASSANTS.length + 1 + Math.floor(n / CASE.colonnes)) * H, L, H, L / 2, CASE.sol - 1, fermes), { albedo } = f.surface, geo: Pixels = { w: L, h: H, data: new Uint8ClampedArray(L * H * 4) }, mat: Pixels = { w: L, h: H, data: new Uint8ClampedArray(L * H * 4) };
    // ses bords et ses yeux brillent d'eux-mêmes : notre lampe n'éclaire pas une ombre
    for (let i = 0; i < albedo.data.length; i += 4) if (albedo.data[i + 3]) { geo.data.set([128, 128, Math.max(0, CASE.sol - 1 - Math.floor(i / 4 / L)), 255], i); mat.data.set([albedo.data[i] === NOIR[0] ? 0 : 200, 0, 0, 255], i); } return { ...f, surface: { albedo, geo, mat } };
  };
  const paire = (n: number) => [image(n), image(n, true)] as const, leve = GUET.crans.map((_, n) => paire(n)), joue = [0, 1].map(n => paire(GUET.joue + n)), entre = paire(GUET.entre), regards = [0, 5].map(n => GUET.regards + n).map(n => [0, 1, 2, 3, 4].map(r => paire(n + r))), d: DrawSprite = { frame: leve[0]![0], x, y, alpha: 0 }; let t = 0, r = 0;
  return { d, avance(ici, dt) {
    t += dt; d.alpha = Math.min(1, t / .3); const clin = t % 4.7 < .13 ? 1 : 0;
    // accroupi derrière les balustres ; les doigts ; puis les yeux seuls au ras de la pierre, un bon moment ; et il se décide
    if (t < DEBOUT) { d.frame = leve[t < .6 ? 0 : t < 1 ? 1 : t < YEUX_SEULS ? Math.min(5, 2 + Math.floor((t - 1) / .1)) : 6 + Math.floor((t - YEUX_SEULS) / .1)]![t > 2.1 && t < 2.23 ? 1 : 0]; return; }
    r += borne(borne((ici - x) / 45, -2, 2) - r, -dt * 3, dt * 3); const s = t % 3.2 > 1.7 ? 1 : 0; d.frame = (t % 19 > 15 ? t % 19 < 15.12 || t % 19 > 18.88 ? entre : joue[s]! : regards[s]![2 + Math.round(r)]!)[clin];
  } };
}
let images: Promise<Pixels> | null = null;
async function charger(): Promise<Pixels> {
  const r = await fetch(`${import.meta.env.BASE_URL}art/rooms/dehors.gens.png`); if (!r.ok) throw new Error('Planche introuvable : dehors.gens'); const b = await createImageBitmap(await r.blob(), { premultiplyAlpha: 'none', colorSpaceConversion: 'none' }), c = new OffscreenCanvas(b.width, b.height).getContext('2d', { willReadFrequently: true })!; c.drawImage(b, 0, 0);
  return { w: b.width, h: b.height, data: c.getImageData(0, 0, b.width, b.height).data };
}
/** Chargée une fois. null hors navigateur : la simulation s'en passe. */
export const chargerGens = () => typeof createImageBitmap === 'undefined' ? null : (images ??= charger());

/** `x` : le joueur ; `cam` : la caméra ; `part` : 0 on vient de sortir, 1 on a tout traversé. */
export interface Ville { sprites: DrawSprite[]; avance(x: number, cam: number, part: number, dt: number): void }
const borne = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v)), hasard = (n: number) => { const s = Math.sin(n * 12.9898 + 4.1) * 43758.5453; return s - Math.floor(s); };
export function ville(p: Pixels): Ville {
  const linge = Array.from({ length: 6 }, (_, k) => decouper(p, k * L, PASSANTS.length * H, 30, 30, 29, 28)), drap: DrawSprite = { frame: linge[0]!, x: 185, y: 168, loin: PRES }; let t = 0;
  const gens = PASSANTS.map((q, n) => { const im = (c: number, f: boolean) => decouper(p, c * L, n * H, L, H, L / 2, CASE.sol - 1, f), avant = [0, 1, 2, 3].map(c => im(c, true)), d: DrawSprite = { frame: avant[0]!, x: q.x, y: q.y, loin: PRES }; return { q, avant, passage: [4, 5, q.avant < 0 ? 6 : 8].map(c => im(c, true)), regards: [6, 7, 8].map(c => im(c, false)), r: Math.sign(q.avant), vu: 0, d }; });
  const paire = (l: number): Frame => { const s: Pixels = { w: l, h: 1, data: new Uint8ClampedArray(l * 4) }; for (const x of [0, l - 1]) s.data.set([...CYAN, 255], x * 4); return { surface: { albedo: s, geo: s, mat: s }, ax: 0, ay: 0 }; }, deux = paire(3), un = paire(1);
  // les plus proches d'abord, puis de plus en plus loin, jusqu'à ce qu'il n'y ait plus une fenêtre vide
  const yeux = YEUX.map(([c, x, y], n) => ({ d: { frame: c ? deux : un, x, y, loin: c ? PRES : LOIN, alpha: 0 } as DrawSprite, c, tour: (c ? .04 : .3) + hasard(n) * (c ? .7 : .62), t: 0, clin: 3 + hasard(n + .5) * 9 }));
  return {
    sprites: [drap, ...yeux.map(o => o.d), ...gens.map(g => g.d)],
    avance(x, cam, part, dt) {
      t += dt; drap.frame = linge[Math.floor(t * 5) % 6]!; const ici = x - cam;
      for (const g of gens) {
        const sx = g.q.x - cam * vitesse(PRES); if (g.vu > 0 || (sx > 20 && sx < 470 && Math.abs(sx - ici) < part * 800 - 4)) g.vu += dt;
        if (g.vu <= 0) { const k = Math.floor(t * (g.q.rythme ?? 0)) % 6; g.d.frame = g.avant[k > 3 ? 6 - k : k]!; continue; }
        // il s'arrête ; la tête vient ; les yeux s'ouvrent. Ensuite il ne nous quitte plus.
        if (g.vu < .5) continue; if (g.vu < 1.3) { g.d.frame = g.passage[Math.min(2, Math.floor((g.vu - .5) / .15))]!; continue; }
        g.r += borne(borne((ici - sx) / 150, -1, 1) - g.r, -dt * 1.6, dt * 1.6); g.d.frame = g.regards[Math.round(g.r) + 1]!;
      }
      for (const o of yeux) { if (part < o.tour) continue; o.t += dt; const u = (o.t + o.clin) % (o.clin + 4); o.d.alpha = borne(o.t / .7, 0, 1) * (u < .13 && o.t > 2 ? 0 : 1); }
    },
  };
}
