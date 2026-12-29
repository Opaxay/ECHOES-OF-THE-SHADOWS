/** Petites images des coulisses, faites par le code : la toile de nuit vue de dos, la roue du treuil, les crochets au bout de leurs cordes, les poids auxquels on croit ; et, dans le souvenir, la porte de la rue. */
import type { DrawSprite, Frame, RGB, Surface } from '../core/types';
import { ETOILES } from './coulisses.ciel';
import { COULISSES_GEO as G } from './coulisses.room';
import { CRANS, grand_a_la_porte } from '../puppets/grand_a_la_porte';


interface Point { c: RGB; /** émission */ e?: number; nx?: number; nz?: number }
const R = Math.round, bruit = (x: number, y: number) => { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s); };
/** Image dressée face à nous ; z = 0 en bas. */
function image(w: number, h: number, peint: (x: number, z: number) => Point | null, ax = w >> 1): Frame {
  const p = () => ({ w, h, data: new Uint8ClampedArray(w * h * 4) }), s: Surface = { albedo: p(), geo: p(), mat: p() };
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const z = h - 1 - y, q = peint(x, z); if (!q) continue; const i = (y * w + x) * 4;
    s.albedo.data.set([...q.c, 255], i); s.geo.data.set([128 + (q.nx ?? 0) * 110, 128 + (q.nz ?? 0) * 110, Math.min(255, z), 255], i); s.mat.data.set([(q.e ?? 0) * 255, 0, 0, 255], i);
  }
  return { surface: s, ax, ay: h - 1 };
}
const mel = (a: RGB, b: RGB, k: number): RGB => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];

// ───── la toile de nuit ─────
const T = G.toile;
/** Vue de dos : la peinture a traversé, les coutures tiennent, et le jour de la scène passe par chaque étoile. Une perche de bois en leste le bas. */
export const toile = (): DrawSprite => ({ x: T.x, y: T.y, z: 0, frame: image(T.w, T.h, (x, z) => {
  const u = x - T.w / 2, bord = Math.min(x, T.w - 1 - x);
  if (z < 3) return { c: z === 2 ? [176, 120, 82] : z === 1 ? [128, 80, 62] : [70, 42, 48], nz: z === 2 ? .8 : 0 };
  if (z > T.h - 4) return { c: z === T.h - 1 ? [160, 108, 78] : [104, 66, 58] };
  const s = ETOILES.find(e => Math.hypot(u - e.x, z - e.z) < e.r + .3), halo = Math.max(0, ...ETOILES.map(e => 1 - Math.hypot(u - e.x, z - e.z) / (2.4 + e.r * 2.2)));
  if (s) return { c: s.r > 1 ? [255, 236, 180] : [255, 214, 140], e: 1 };
  // plis verticaux, larges ; le bleu s'éclaircit vers le bas, où le ciel touchait la terre
  const pli = Math.sin(u * .19 + Math.sin(z * .03) * .8), k = 1 - z / T.h, lave = Math.sin(x * .11 + z * .05) * Math.sin(z * .09 - x * .03) * .07 + (bruit(x, z) - .5) * .05;
  // des collines, au bas : deux coups de brosse, et le bord d'un toit
  const loin = 25 + 6 * Math.sin(u * .062 + 1) + 2 * Math.sin(u * .2), pres = 13 + 5 * Math.sin(u * .05 - 1.4), t = Math.max(0, Math.min(1, (z < pres ? .1 : z < loin ? .3 : .3 + k * .5) + pli * .13 + lave));
  const c = mel(t < .5 ? mel([22, 26, 62], [44, 60, 116], t * 2) : mel([44, 60, 116], [92, 108, 158], t * 2 - 1), [255, 176, 96], halo * .5), couture = z % 40 === 0 && x % 3 !== 0 || bord < 2;
  return { c: couture ? mel(c, [14, 14, 40], .5) : c, e: halo * .34, nx: Math.cos(u * .19) * .4 };
}) });

// ───── la roue du treuil ─────
const TOURS = 48, roues: Frame[] = [];
/** `a` en tours. Jante, six rayons, et la poignée sur l'un d'eux : c'est elle qu'on suit. */
export function roue(a: number): Frame {
  const n = ((R(a * TOURS) % TOURS) + TOURS) % TOURS, r = G.tambour.r, L = r + 3;
  return roues[n] ??= image(L * 2 + 1, L * 2 + 1, (X, Z) => {
    const x = X - L, z = Z - L, q = Math.hypot(x, z), b = n / TOURS * Math.PI * 2, px = Math.cos(b) * (r - 3), pz = Math.sin(b) * (r - 3), jour = (x * -.5 + z) / r;
    if (Math.hypot(x - px, z - pz) < 2.7) { const d = Math.hypot(x - px + .8, z - pz - .8); return { c: d < 1.2 ? [255, 226, 160] : d < 2.2 ? [214, 150, 80] : [122, 72, 52], nz: .3 }; }
    if (q < 3.6) return { c: q < 1.4 ? [30, 22, 40] : z > 0 ? [150, 148, 150] : [82, 80, 104] };
    if (q > r + .4) return null; if (q > r - 3.2) return { c: q > r - .8 || q < r - 2.4 ? [66, 38, 44] : mel([112, 68, 54], [196, 134, 86], .5 + jour * .5), nx: x / r * .4, nz: z / r * .5 };
    for (let i = 0; i < 6; i++) { const c = b + i * Math.PI / 3, l = x * Math.cos(c) + z * Math.sin(c), d = -x * Math.sin(c) + z * Math.cos(c); if (l > 0 && Math.abs(d) < 1.25) return { c: d > .3 ? [176, 118, 78] : [98, 58, 52] }; }
    return null;
  });
}
export const laRoue = (): DrawSprite => ({ frame: roue(.12), x: G.tambour.x, y: G.tambour.y, z: G.tambour.z - G.tambour.r - 3 });

// ───── l'ombre devenue plomb ─────
/** Un rond noir bordé d'or et sa corde, un doigt en avant du mur : il ne tient plus à lui, il pèse. `r` en px. */
export function poids(r: number): DrawSprite {
  const c = G.crochets, h = G.poutre.z0 - c.z + R(r), w = R(r) * 2 + 5, f = image(w, h + 2, (x, z) => {
    const u = x - (w >> 1), v = z - R(r) - 1, q = Math.hypot(u, v); if (q < r) return { c: [9, 6, 20] }; if (q < r + 1.3) return { c: [255, 186, 92], e: .85 };
    return v > 0 && u === 0 ? { c: z & 1 ? [255, 196, 110] : [150, 96, 70], e: .3 } : null;
  });
  return { frame: f, x: 0, y: G.nord + 3, z: c.z - R(r) - 1, alpha: 0 };
}

/** L'ombre qui a trouvé son rond : pleine de clair, le même disque que lui. `n` 0..ENCRE : l'encre y monte par le bas, une crête claire devant elle, et elle devient poids. */
export const ENCRE = 12; const pleines = new Map<number, Frame>();
export function pleine(n: number): Frame {
  n = Math.max(0, Math.min(ENCRE, R(n))); let f = pleines.get(n); if (f) return f; const r = G.crochets.r, m = R(r) + 1, haut = -r - 1 + (n / ENCRE) * (2 * r + 2);
  f = image(m * 2 + 1, m * 2 + 1, (x, z) => {
    const u = x - m, v = z - m, q = Math.hypot(u, v); if (q >= r + .6) return null; const noir = n > 0 && v < haut + Math.sin(u * .5 + n) * 1.1;
    if (q > r - 1) return { c: noir ? [70, 150, 170] : [150, 232, 232], e: .75 }; if (noir) return v > haut - 1.4 ? { c: [170, 240, 236], e: .9 } : { c: [9, 6, 20] };
    const g = Math.abs(Math.sin(x * 127.1 + z * 311.7) * 43758.5) % 1; return { c: [44 + 20 * g, 118 + 26 * g, 150 + 20 * g], e: .45 };
  }); pleines.set(n, f); return f;
}
export const lOmbrePleine = (): DrawSprite => ({ frame: pleine(0), x: 0, y: G.nord + 2, z: 0, alpha: 0 });

// ───── les crochets ─────
const cordes = new Map<number, Frame>();
/** Une corde qui descend de sa poulie, un crochet de fer au bout, rien dessus. `a` -3..3 : de combien elle balance, en px au crochet. */
export function crochet(a: number): Frame {
  a = Math.max(-3, Math.min(3, R(a))); let f = cordes.get(a); if (f) return f; const c = G.crochets, h = G.poutre.z0 - c.z - R(c.r) + 5, w = 19, m = w >> 1;
  f = image(w, h, (x, z) => {
    const k = 1 - z / (h - 1), u = x - m - a * k * k * (2 - k); if (z > 10) return Math.abs(u) <= .5 ? { c: z % 4 < 2 ? [226, 178, 112] : [150, 100, 70] } : Math.abs(u - 1) <= .5 ? { c: z % 4 < 2 ? [120, 78, 60] : [78, 48, 50] } : null;
    if (z > 7) return Math.abs(u - .5) < 1.9 ? { c: z === 10 ? [210, 206, 200] : [120, 116, 128], nz: .4 } : null;
    const q = Math.hypot(u - .5, z - 3.4); return q > 1.7 && q < 3.9 && !(u < -.4 && z > 3.4 && z < 6.4) ? { c: q > 3.1 || z > 5 ? [186, 180, 178] : [96, 92, 110], nz: .3 } : null;
  }); cordes.set(a, f); return f;
}
export const leCrochet = (cote: -1 | 1): DrawSprite => ({ frame: crochet(0), x: G.crochets.x + cote * G.crochets.ecart, y: G.nord + 4, z: G.crochets.z + R(G.crochets.r) - 5 });
// ───── la porte de la rue, ce soir-là ─────
/**
 * Ce qu'elle laisse voir : le bleu du dehors, et sur le seuil le grand à cloche (src/puppets/grand_a_la_porte.ts), qui n'entre pas : la porte est trop basse pour lui.
 * `ouverte` et `lueur` (la lampe qui vient vers lui) : 0..1. `salue` : 0 debout, le linteau coupe sa cloche ; `TINTE` elle le cogne ; 1 il s'est baissé, on la voit toute.
 */
export const RUE = { x0: 56, x1: 86, h: 72, crans: 6 } as const;
const portes = new Map<string, Frame>();
export function porteRue(ouverte: number, salue: number, lueur = 0): Frame {
  const cran = (v: number, n: number) => R(Math.max(0, Math.min(1, v)) * n), o = cran(ouverte, RUE.crans), s = cran(salue, CRANS), l = cran(lueur, 5), id = `${o}|${s}|${l}`; let f = portes.get(id); if (f) return f;
  const w = RUE.x1 - RUE.x0, h = RUE.h, chaud = l / 5, lui = grand_a_la_porte(s / CRANS), est = (x: number, z: number) => lui(x, z) > .5, jour = w * o / RUE.crans;
  // le bas de sa cloche : au-dessus, du bronze ; au-dessous, de l'étoffe. Elle est ce qu'il a de plus large sous le linteau
  let levre: number = h; for (let z = 34, m = 0; z < h; z++) { let n = 0; for (let x = 8; x < w; x++) if (est(x, z)) n++; if (n > m + 5) { m = n; levre = z; } }
  f = image(w, h, (x, z) => {
    if (o === 0) return null; if (x > jour) return x > jour + 2 ? null : { c: [40, 26, 40] }; // le battant se rabat contre le mur du dehors
    const k = 1 - z / h, pave = z < 9 ? (z % 4 === 0 || (x + (z >> 2) * 5) % 11 === 0 ? -.2 : 0) : 0, brume = .62 + .34 * k + pave + (bruit(x, z) - .5) * .05, dehors = mel(mel([44, 70, 128], [176, 212, 240], brume), [255, 200, 130], .3 * chaud * Math.max(0, 1 - z / 40) * (x / w)), v = lui(x, z);
    if (v < .06) return { c: dehors, e: .62 };
    // la lampe vient vers lui : le bronze d'abord, puis l'étoffe, la prennent du côté d'où elle arrive
    const bronze = z >= levre - 1; let d = 0; while (d < 9 && est(x + 1 + d, z)) d++; const prend = chaud * (bronze ? Math.max(d < 1 ? 1 : 0, .62 - d * .075) : d < 1 ? .8 : 0), nuit: RGB = !est(x, z + 1) || !est(x - 1, z) && bronze ? [70, 92, 140] : bronze ? [20, 20, 40] : [8, 8, 20];
    return { c: mel(mel(nuit, [255, 190, 104], prend), dehors, (1 - v) * .7), e: Math.max(nuit[0] > 60 ? .3 : 0, .7 * prend, (1 - v) * .4) };
  }, 0); portes.set(id, f); return f;
}

// ───── les deux charges ─────
/** Ce qui les fait reconnaître, pleines ou crevées : la même grosse toile, la même bande rouge. */
const TOILE: RGB = [200, 182, 152], ROUGE: RGB = [178, 48, 44], CORDE: RGB = [226, 178, 112], charges = new Map<number, Frame>();
/** Un sac de lest rond et plein, sa corde jusqu'à la poutre ; il est descendu de `d` px. Même place et même taille que les marques pâles du mur. */
export function sac(d: number): Frame {
  const n = Math.max(0, R(d / 4)); let f = charges.get(n); if (f) return f; const c = G.crochets, r = c.r, h = G.poutre.z0 - c.z + R(r) + n * 4, w = R(r) * 2 + 5, m = w >> 1;
  f = image(w, h, (x, z) => {
    const u = x - m, v = z - R(r), /* un sac, pas une balle : il pèse vers le bas et se fronce vers son noeud */ q = Math.hypot(u / (v > 0 ? 1 - .16 * (v / r) ** 2 : 1), v); if (q < r) {
      const jour = .5 + (-u * .35 + v * .8) / r * .42, pli = v > r * .2 && Math.abs(Math.sin(Math.atan2(u, r + 3 - v) * 9)) > .8 ? -.2 * (v / r) - .06 : 0, couture = Math.abs(u - 5 + v * v * .012) < .6 && (z & 1) ? -.22 : 0, k = Math.abs(v + 1 + u * u * .012); if (k < 2.6 && q < r - 1) return { c: mel([112, 28, 36], ROUGE, Math.max(0, Math.min(1, jour + .3))) };
      return { c: q > r - 1 ? [96, 66, 58] : mel([112, 90, 82], [232, 220, 194], Math.max(0, Math.min(1, jour + pli + couture + (bruit(x, z) - .5) * .12))), nx: u / r * .6, nz: v / r * .6 };
    }
    if (v > 0 && v < r + 2 && Math.abs(u) < 2.4) return { c: v > r - .5 ? [120, 72, 52] : TOILE }; if (v >= r + 2 && v < r + 6 && Math.abs(u) < 1.6 + (v - r - 2) * .7) return { c: u < 0 ? [238, 214, 176] : [158, 126, 98] };
    return v >= r + 6 ? Math.abs(u) <= .5 ? { c: z % 4 < 2 ? CORDE : [150, 100, 70] } : null : null;
  }); charges.set(n, f); return f;
}
export const leSac = (cote: -1 | 1): DrawSprite => ({ frame: sac(0), x: G.crochets.x + cote * G.crochets.ecart, y: G.nord + 3, z: G.crochets.z - R(G.crochets.r), alpha: 0 });
/** Les mêmes, aujourd'hui, sous leurs crochets : la toile affaissée, fendue, le sable répandu, un bout de corde. */
export function sacCreve(cote: -1 | 1): DrawSprite {
  const w = 45, h = 17, f = image(w, h, (X, z) => {
    const x = cote < 0 ? X : w - 1 - X, u = x - 20, sable = 5 * (1 - ((u - 8) / 9.5) ** 2) - (bruit(x, 3) - .5) * 1.2, dos = 14.4 * Math.sqrt(Math.max(0, 1 - ((u + 3) / 13) ** 2)) - 4.4 * Math.exp(-(((u + .5) / 3.6) ** 2)) - .8 * Math.sin(u * .9);
    if (z < sable) return { c: mel([176, 122, 66], [255, 214, 128], Math.min(1, z / 5 + bruit(x, z) * .4)), nz: .5 };
    const t = Math.hypot((u - 4) / 5, (z - 6.4) / 3.8) + (bruit(x, z) - .5) * .16; if (t < 1 && z < dos) return { c: [26, 18, 30] };
    if (z < dos) { if (t < 1.32) return { c: [246, 226, 188] }; if (Math.abs(u + 8.6 - (z - 4) * .3) < 2.1) return { c: mel([112, 28, 36], ROUGE, .4 + z / 14) }; return { c: z > dos - 1.2 ? [240, 218, 178] : mel([112, 90, 82], TOILE, Math.max(0, Math.min(1, .35 + z / 13 + .28 * Math.sin(u * 1.1 + z * .6)))), nz: z / 14 }; }
    // le col noué, et sa corde rompue qui retombe
    if (Math.abs(z - 3.6 - (u + 20) * -.5) < 1.5 && u > -20 && u < -14) return { c: u < -17 ? [130, 80, 56] : TOILE }; return null;
  });
  return { frame: f, x: G.crochets.x + cote * (G.crochets.ecart + 6), y: G.nord + 17, z: 0 };
}
