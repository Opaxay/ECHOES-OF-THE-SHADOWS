/** Petits dessins que seule la cour emploie : volets, enseigne au vent, cordes, manivelle, et ce qui reste par terre du drap et de la barricade. */
import type { Frame, RGB, Rect, Surface } from '../core/types';

interface Point { c: RGB; /** normale */ nx?: number; nz?: number; /** hauteur ; défaut : celle du pixel, dessin dressé */ z?: number }
function image(w: number, h: number, peint: (x: number, z: number) => Point | null, ax = w >> 1): Frame {
  const p = () => ({ w, h, data: new Uint8ClampedArray(w * h * 4) }), s: Surface = { albedo: p(), geo: p(), mat: p() };
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const z = h - 1 - y, q = peint(x, z); if (!q) continue; const i = (y * w + x) * 4;
    s.albedo.data.set([...q.c, 255], i); s.geo.data.set([128 + (q.nx ?? 0) * 127, 128 + (q.nz ?? 0) * 127, q.z ?? z, 255], i); s.mat.data.set([0, 0, 0, 255], i);
  }
  return { surface: s, ax, ay: h - 1 };
}
const rampe = (t: string): RGB[] => t.split(' ').map(h => [0, 2, 4].map(i => parseInt(h.slice(i, i + 2), 16)) as RGB);
const ton = (r: RGB[], t: number): RGB => r[Math.max(0, Math.min(r.length - 1, Math.floor(t * r.length)))]!;
const hacher = (x: number, y: number, s: number) => { let h = Math.imul(x | 0, 374761393) ^ Math.imul(y | 0, 668265263) ^ Math.imul(s + 7, 2246822519); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
const lisse = (x: number, y: number, s: number) => { const i = Math.floor(x), j = Math.floor(y), a = x - i, b = y - j, u = a * a * (3 - 2 * a), v = b * b * (3 - 2 * b); return (hacher(i, j, s) * (1 - u) + hacher(i + 1, j, s) * u) * (1 - v) + (hacher(i, j + 1, s) * (1 - u) + hacher(i + 1, j + 1, s) * u) * v; };
const NUIT = rampe('0c0a1c 14102a 1c1838 262248'), VERT = rampe('101c2c 1c3440 305450 507c5c 84a470'), CORDE = rampe('2a1c28 50383a 80604c b08c62 dcbc84'), FER = rampe('17142a 2c2a42 4a4a62 74768a a8a8b0'), BOIS = rampe('2a1a2c 4c2e3a 744a48 9c6c58 c4946c'), ETAIN = rampe('1c1c2c 39404c 5c6870 84928e b2bab0 d6d8c8'), TOILE = rampe('4a4868 686582 878296 a59fa6 beb6b2 d3c9bb e4d9c4');

/** Étapes d'un volet qui se rabat. */
export const VOLET = 4;
const volets = new Map<string, Frame>();
/** Les deux battants d'une fenêtre, fermés de k / VOLET. Ancre en bas à gauche. */
export function volet(w: number, h: number, k: number): Frame {
  const cle = `${w}|${h}|${k}`; let f = volets.get(cle); if (f) return f; const demi = w / 2, la = demi * k / VOLET;
  volets.set(cle, f = image(w, h, (x, z) => { const u = x < demi ? x : w - 1 - x; if (u >= la) return null; const bord = u < 1 || u >= la - 1, t = .42 + (hacher(x, z >> 2, w) - .5) * .12 - (bord ? .2 : 0) - (z % 4 === 0 ? .2 : z % 4 === 3 ? -.1 : 0) - (z > h - 3 ? .16 : 0) - (1 - k / VOLET) * .1; return { c: ton(VERT, t), nx: (x < demi ? .7 : -.7) * (1 - k / VOLET) }; }, 0)); return f;
}

/**
 * L'enseigne de la loge : un poisson de tôle à deux chaînes, sous une potence scellée dans le mur. Son contour est celui de son ombre, quatre fois plus grande sur le drap :
 * il faut qu'on le reconnaisse là-bas du premier coup. `o` : l'oeil, un trou.
 */
const POISSON = ['....####.....', '#..#######...', '##.########..', '#########o##.', '############.', '##.########..', '#...######...', '......##.....'], CHAINE = 10, enseignes = new Map<number, Frame>();
/** De la potence au milieu du poisson : le bras avec lequel il se balance. */
const BRAS = CHAINE + 4, monte = (dx: number) => Math.round(BRAS - Math.sqrt(BRAS * BRAS - dx * dx));
export const ENSEIGNE = { l: POISSON[0]!.length, h: POISSON.length, potence: POISSON.length + CHAINE } as const;
/** Poussée de `dx` px par le vent. Ancre en bas à gauche du poisson au repos ; le mur est à `mur` px à sa gauche. */
export function enseigne(dx: number, mur: number): Frame {
  let f = enseignes.get(dx); if (f) return f; const { l, h, potence } = ENSEIGNE, dz = monte(dx), g = mur + 10;
  enseignes.set(dx, f = image(l + g + 14, potence + 9, (x, z) => {
    const u = x - g, i = u - dx, j = z - dz, c = j >= 0 && j < h ? POISSON[h - 1 - j]?.[i] : undefined;
    if (c === '#') return { c: ton(ETAIN, .5 + (j > 4 ? .2 : j < 2 ? -.2 : 0) + ((i + j) % 3 === 0 && i > 3 && i < 9 ? -.16 : 0) - (i === 0 ? .1 : 0)), nz: (j - 3.5) * .16 };
    if (c === 'o') return { c: ton(ETAIN, 0) };
    // potence : un fer plat, sa jambe de force ; elle ne bouge pas
    if (u >= -mur && u < l - 1 && (z === potence || z === potence + 1)) return { c: ton(FER, z === potence ? .3 : .62), nz: .3 }; if (u >= -mur && u < 6 && Math.abs(z - potence - 7 + (u + mur) * 6 / (6 + mur)) < .8) return { c: ton(FER, .44) };
    if (z < potence && j >= h - 1) { const v = (potence - z) / (potence - dz - h + 1); for (const a of [4, 8]) if (u === a + Math.round(dx * v)) return { c: ton(FER, z % 2 ? .75 : .4) }; }
    return null;
  }, g)); return f;
}
/** Le même en boîtes (x, z, depuis l'ancre), pour la lumière : on réunit les cases pleines en rectangles. */
const MORCEAUX = (() => {
  const { l, h } = ENSEIGNE, libre = POISSON.map(r => [...r].map(c => c === '#')), l0: Rect[] = [];
  for (let r = 0; r < h; r++) for (let x = 0; x < l; x++) { if (!libre[r]![x]) continue; let x1 = x; while (libre[r]![x1]) x1++; let r1 = r + 1; while (r1 < h && libre[r1]!.slice(x, x1).every(Boolean)) r1++; for (let q = r; q < r1; q++) libre[q]!.fill(false, x, x1); l0.push({ x, y: h - r1, w: x1 - x, h: r1 - r }); } return l0;
})();
export function ombreEnseigne(dx: number, mur: number): Rect[] {
  const { l, h, potence } = ENSEIGNE, dz = BRAS - Math.sqrt(BRAS * BRAS - dx * dx), bas = h - 1 + dz, m = (potence - bas) / 2;
  return [...MORCEAUX.map(r => ({ ...r, x: r.x + dx, y: r.y + dz })), { x: -mur, y: potence, w: l - 1 + mur, h: 2 }, ...[4, 8].flatMap(a => [.75, .25].map((v, i) => ({ x: a + dx * v, y: bas + m * i, w: 1, h: m })))];
}

/** La pièce derrière la fenêtre en saillie quand il n'y a plus personne : volets tirés au fond, un reste de bleu sur la croisée. Même arc que le décor peint. Ancre en bas à gauche. */
export const PIECE_VIDE = image(53, 52, (x, z) => {
  const u = x - 26, haut = 51.5 - (1 - Math.sqrt(Math.max(0, 1 - (u / 27) ** 2))) * 14.6; if (z < 1 || z > haut) return null; const lame = z % 5 === 0 ? .1 : 0, croisee = Math.abs(x - 23) < .8 && z > 6 || Math.abs(z - 24) < .7 && Math.abs(x - 23) < 12;
  return { c: ton(NUIT, .34 + z / 50 * .3 - lame - (croisee ? .3 : 0) + (lisse(x * .12, z * .1, 12) - .5) * .3), nz: .1 };
}, 0);

/** Un brin de corde vu de loin : deux pixels. */
export const BRIN = [0, 1].map(k => image(2, 1, x => ({ c: ton(CORDE, k ^ x ? .75 : .4), nz: .4 }), 0));
/** La corde qui retient la barricade : du taquet, en bas (l'ancre), jusqu'à `w` px de côté et `h` px plus haut. `fleche` : elle tremble. */
const cables = new Map<number, Frame>();
export function cable(w: number, h: number, fleche: number): Frame {
  let f = cables.get(fleche); if (f) return f; const m = 6 + Math.max(0, -w); f = image(Math.abs(w) + 12, h, (x, z) => { const u = z / (h - 1), X = m + w * u + Math.sin(u * Math.PI) * fleche; return Math.abs(x - X) < 1 ? { c: ton(CORDE, x > X ? .2 : z % 4 ? .46 : .32), nz: .1 } : null; }, m); cables.set(fleche, f); return f;
}

/** Manivelle du treuil, huit positions. */
export const MANIVELLE = Array.from({ length: 8 }, (_, n) => { const a = n / 8 * Math.PI * 2, X = 8 + Math.cos(a) * 6, Z = 8 + Math.sin(a) * 6; return image(17, 17, (x, z) => { const u = ((x - 8) * (X - 8) + (z - 8) * (Z - 8)) / 36, d = Math.hypot(x - 8 - (X - 8) * Math.max(0, Math.min(1, u)), z - 8 - (Z - 8) * Math.max(0, Math.min(1, u))); return Math.hypot(x - X, z - Z) < 1.7 ? { c: ton(BOIS, .8) } : d < .9 ? { c: ton(FER, .7) } : null; }); });

/** Le drap tombé : un long bourrelet au bord du quai, un pan qui pend dans le vide. Couché : le soleil le prend de dos. */
export const DRAP_A_TERRE = image(236, 26, (x, z) => {
  const k = x / 235, bord = Math.sin(k * Math.PI) ** .35, haut = 8 + 9 * lisse(x * .045, 1, 3) * bord + 3 * lisse(x * .16, 2, 4), bas = 9 - 8 * lisse(x * .035 + 3, 5, 6) * bord; if (z > haut + 5 || z < bas) return null;
  const pli = Math.sin(x * .24 + z * .5 + lisse(x * .05, z * .2, 8) * 9), pli2 = Math.sin(x * .09 - z * .8 + lisse(x * .07, z * .1, 9) * 7), t = .5 + pli * .16 + pli2 * .14 + (z - bas) / (haut + 5 - bas) * .24 - (z < bas + 1.5 ? .24 : 0);
  return { c: ton(TOILE, t), nx: pli * .5, nz: .86, z: Math.max(0, Math.min(6, z - 8)) };
}, 0);
/** Ce que la rue avait dressé là, couché sur les dalles. */
export const BARRICADE_A_TERRE = image(72, 20, (x, z) => {
  const piece = (x0: number, x1: number, z0: number, z1: number, biais: number, g: number) => { const X = x - (z - z0) * biais; if (X < x0 || X >= x1 || z < z0 || z >= z1) return null; const u = (X - x0) | 0; return ton(BOIS, .5 + (hacher(u >> 2, x >> 3, g) - .5) * .3 - (z === z0 ? .3 : z === z1 - 1 ? -.16 : 0) - (u === 0 || X >= x1 - 1 ? .2 : 0) - ((z - z0) % 4 === 0 ? .14 : 0)); };
  const c = piece(48, 66, 6, 9, -.4, 5) ?? piece(50, 52, 2, 14, .5, 6) ?? piece(60, 62, 2, 13, .5, 7) ?? piece(20, 46, 8, 18, .35, 2) ?? piece(2, 34, 1, 11, -.25, 1); return c ? { c, nz: .9, z: 1 } : null;
}, 0);
