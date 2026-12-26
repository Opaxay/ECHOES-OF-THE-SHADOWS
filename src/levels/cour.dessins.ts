/** Petits dessins que seule la cour emploie : volets, potence de l'enseigne, cordes, roue du treuil, toile et linge au vent, et ce qui reste par terre du drap et de la barricade. */
import type { Frame, RGB, Surface } from '../core/types';

interface Point { c: RGB; /** normale */ nx?: number; nz?: number; /** hauteur ; défaut : celle du pixel, dessin dressé */ z?: number; /** 0..1 : ce qui brûle de soi-même ; les ombres des gens s'y lisent alors, comme sur un drap */ luit?: number }
function image(w: number, h: number, peint: (x: number, z: number) => Point | null, ax = w >> 1): Frame {
  const p = () => ({ w, h, data: new Uint8ClampedArray(w * h * 4) }), s: Surface = { albedo: p(), geo: p(), mat: p() };
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const z = h - 1 - y, q = peint(x, z); if (!q) continue; const i = (y * w + x) * 4;
    s.albedo.data.set([...q.c, 255], i); s.geo.data.set([128 + (q.nx ?? 0) * 127, 128 + (q.nz ?? 0) * 127, q.z ?? z, 255], i); s.mat.data.set([(q.luit ?? 0) * 255, 0, q.luit ? 255 : 0, 255], i);
  }
  return { surface: s, ax, ay: h - 1 };
}
const rampe = (t: string): RGB[] => t.split(' ').map(h => [0, 2, 4].map(i => parseInt(h.slice(i, i + 2), 16)) as RGB);
const ton = (r: RGB[], t: number): RGB => r[Math.max(0, Math.min(r.length - 1, Math.floor(t * r.length)))]!;
const hacher = (x: number, y: number, s: number) => { let h = Math.imul(x | 0, 374761393) ^ Math.imul(y | 0, 668265263) ^ Math.imul(s + 7, 2246822519); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
const lisse = (x: number, y: number, s: number) => { const i = Math.floor(x), j = Math.floor(y), a = x - i, b = y - j, u = a * a * (3 - 2 * a), v = b * b * (3 - 2 * b); return (hacher(i, j, s) * (1 - u) + hacher(i + 1, j, s) * u) * (1 - v) + (hacher(i, j + 1, s) * (1 - u) + hacher(i + 1, j + 1, s) * u) * v; };
const NUIT = rampe('0c0a1c 14102a 1c1838 262248'), VERT = rampe('101c2c 1c3440 305450 507c5c 84a470'), CORDE = rampe('2a1c28 50383a 80604c b08c62 dcbc84'), FER = rampe('17142a 2c2a42 4a4a62 74768a a8a8b0'), BOIS = rampe('2a1a2c 4c2e3a 744a48 9c6c58 c4946c'), TOILE = rampe('4a4868 686582 878296 a59fa6 beb6b2 d3c9bb e4d9c4');

/** Étapes d'un volet qui se rabat. */
export const VOLET = 8;
const volets = new Map<string, Frame>();
/** Les deux battants d'une fenêtre, fermés de k / VOLET ; à 0, une image vide. Ancre en bas à gauche. */
export function volet(w: number, h: number, k: number): Frame {
  const cle = `${w}|${h}|${k}`; let f = volets.get(cle); if (f) return f; const demi = w / 2, la = demi * k / VOLET;
  volets.set(cle, f = image(w, h, (x, z) => { const u = x < demi ? x : w - 1 - x; if (u >= la) return null; const bord = u < 1 || u >= la - 1, t = .42 + (hacher(x, z >> 2, w) - .5) * .12 - (bord ? .2 : 0) - (z % 4 === 0 ? .2 : z % 4 === 3 ? -.1 : 0) - (z > h - 3 ? .16 : 0) - (1 - k / VOLET) * .1; return { c: ton(VERT, t), nx: (x < demi ? .7 : -.7) * (1 - k / VOLET) }; }, 0)); return f;
}

/** La potence scellée dans le flanc de la loge, et les deux chaînes de l'enseigne : sans ombre, deux barres sur le drap ne diraient rien. Le poisson, lui, est un vrai objet (`poisson_tole`). */
const ENSEIGNE = { h: 8, /** longues : poussée par le vent, elle va loin sans presque monter */ chaine: 22, l: 14 } as const;
const BRAS = ENSEIGNE.chaine + 4, potences = new Map<number, Frame>();
/** De combien l'enseigne remonte quand le vent l'a poussée de `dx` px : moins que des chaînes raides, son ombre doit rester sur le buste de l'homme, chapeau compris. */
export const monte = (dx: number) => .44 * (BRAS - Math.sqrt(BRAS * BRAS - dx * dx));
/** Ancre : sous le milieu du poisson au repos ; le mur est à `mur` px à gauche. */
export function potence(dx: number, mur: number): Frame {
  let f = potences.get(dx); if (f) return f; const { h, chaine, l } = ENSEIGNE, z0 = h + chaine, bas = h - 1 + Math.round(monte(dx)), bout = l / 2 - 1;
  potences.set(dx, f = image(mur + bout + 8, z0 + 9, (x, z) => {
    const u = x - mur; if (u <= bout && (z === z0 || z === z0 + 1)) return { c: ton(FER, z === z0 ? .3 : .62), nz: .3 }; if (u < 2 && Math.abs(z - z0 - 7 + x * 6 / (mur + 2)) < .8) return { c: ton(FER, .44) };
    if (z >= bas && z < z0) for (const a of [-3, 3]) if (u === a + Math.round(dx * (z0 - z) / (z0 - bas))) return { c: ton(FER, z % 2 ? .75 : .4) };
    return null;
  }, mur)); return f;
}

const SOIR = rampe('3c1c2e 5a2a30 7a3c32 985434 b06c3e c08450');
/** Sous l'arc de la fenêtre en saillie, le même que dans le décor peint. */
const sousArc = (x: number, z: number) => z >= 1 && z <= 51.5 - (1 - Math.sqrt(Math.max(0, 1 - ((x - 26) / 27) ** 2))) * 14.6;
/** La pièce de la vieille, sa lampe soufflée : le même intérieur, où n'entre plus que le soir. Une image pleine, pour qu'on y lise encore les gens. Ancre en bas à gauche. */
export const PIECE_SOIR = image(53, 52, (x, z) => {
  if (!sousArc(x, z)) return null; const v = z - 1, d = Math.abs(x - 23), noir = (v > 33 && v < 35.5 && x < 17) || (v >= 35.5 && v < 39 && [6, 11].some(c => Math.abs(x - c) < 2.4 - (39 - v) * .3)) || (v > 34 && Math.abs(x - 48) < 1.6 + Math.sin(v * 1.3) * .9);
  if (x < 3 || noir) return { c: noir ? ton(NUIT, .3) : ton(BOIS, .1), luit: .1 };
  const croisee = (d < .8 || Math.abs(d - 12) < .7) && v > 6 || Math.abs(v - 24) < .7 && d < 12; return { c: ton(SOIR, .3 + v / 49 * .4 - (croisee ? .2 : 0) + (d < 12 && v > 6 ? .12 : -.06) + (lisse(x * .12, z * .1, 77) - .5) * .2 + ((x + z) % 2 ? .035 : -.035)), luit: .5 };
}, 0);
/** La même quand il n'y a plus personne : volets tirés au fond, un reste de bleu sur la croisée. */
export const PIECE_VIDE = image(53, 52, (x, z) => {
  if (!sousArc(x, z)) return null; const lame = z % 5 === 0 ? .1 : 0, croisee = Math.abs(x - 23) < .8 && z > 6 || Math.abs(z - 24) < .7 && Math.abs(x - 23) < 12;
  return { c: ton(NUIT, .34 + z / 50 * .3 - lame - (croisee ? .3 : 0) + (lisse(x * .12, z * .1, 12) - .5) * .3), nz: .1 };
}, 0);

/** Ce que des points allument, un par un : une corde, un fil. */
function trace(w: number, h: number, ax: number, dessiner: (point: (x: number, y: number, c: RGB) => void) => void): Frame {
  const m = new Map<number, RGB>(); dessiner((x, y, c) => { if (x >= 0 && x < w && y >= 0 && y < h) m.set(y * w + x, c); }); return image(w, h, (x, z) => { const c = m.get((h - 1 - z) * w + x); return c ? { c, nz: .3 } : null; }, ax);
}
const brins = new Map<number, Frame>();
/** Un bout de corde, de (0, 0) à (dx, dy) dans l'image, y vers le bas : un toron clair, son ombre dessous. Ancre : le premier point en x, le plus bas des deux en y. */
export function brin(dx: number, dy: number): Frame {
  const cle = dx * 256 + dy; let f = brins.get(cle); if (f) return f; const w = Math.abs(dx) + 1, h = Math.abs(dy) + 2, n = Math.max(w - 1, h - 2, 1), ax = Math.max(0, -dx), y0 = Math.max(0, -dy);
  brins.set(cle, f = trace(w, h, ax, point => { for (let i = 0; i <= n; i++) point(ax + Math.round(dx * i / n), y0 + Math.round(dy * i / n) + 1, ton(CORDE, .1)); for (let i = 0; i <= n; i++) point(ax + Math.round(dx * i / n), y0 + Math.round(dy * i / n), ton(CORDE, i % 3 === 2 ? .66 : .92)); })); return f;
}
/** La corde qui retient la barricade : du taquet, en bas (l'ancre), jusqu'à `w` px de côté et `h` px plus haut. `fleche` : elle tremble. */
const cables = new Map<number, Frame>();
export function cable(w: number, h: number, fleche: number): Frame {
  let f = cables.get(fleche); if (f) return f; const m = 6 + Math.max(0, -w); f = image(Math.abs(w) + 12, h, (x, z) => { const u = z / (h - 1), X = m + w * u + Math.sin(u * Math.PI) * fleche; return Math.abs(x - X) < 1 ? { c: ton(CORDE, x > X ? .2 : z % 4 ? .46 : .32), nz: .1 } : null; }, m); cables.set(fleche, f); return f;
}

/** Images de la corde qui lâche, et la durée du tout, s. */
export const LACHE = { n: 24, s: 1.15 };
const laches: Frame[] = [];
/** La même corde, défaite : le bout libre fouette, l'onde remonte jusqu'à la tête du mât, et la barricade qui tombe l'avale par en haut. */
export function cableLache(w: number, h: number, n: number): Frame {
  if (laches[n]) return laches[n]; const t = n / LACHE.n * LACHE.s, tire = Math.max(0, (t - .3) / (LACHE.s - .3)) ** 1.7, long = h * (1 - tire), tete = 40;
  return laches[n] = trace(110, h, tete - w, point => {
    for (let i = 0; i <= long; i++) { const u = i / h, s = Math.max(0, t - .22 * (1 - u)), x = tete + Math.round(-w * u * Math.exp(-1.5 * s) * Math.cos(5.4 * s) + 16 * u * Math.exp(-2.6 * s) * Math.min(1, s * 7) * Math.sin(u * 9 - s * 15)); point(x, i, ton(CORDE, i % 4 ? .46 : .32)); point(x + 1, i, ton(CORDE, .2)); }
  });
}

/** Crans d'un tour de roue ; six poignées, les mains du héros en tiennent une (tools/chars, `roue_tourne`). */
const CRANS = 48, roues: Frame[] = [];
/** La roue du treuil, tournée de `angle` radians dans le sens des aiguilles. Une poignée est ficelée : c'est elle qu'on suit des yeux. Moyeu à 17 px du sol. */
export function roue(angle: number): Frame {
  const n = ((Math.round(angle / (Math.PI * 2) * CRANS) % CRANS) + CRANS) % CRANS; if (roues[n]) return roues[n]; const a = n / CRANS * Math.PI * 2;
  return roues[n] = image(35, 35, (x, z) => {
    const u = x - 17, v = z - 17, r = Math.hypot(u, v), t = Math.atan2(u, v) - a, k = Math.round(t / (Math.PI / 3)), loin = Math.abs(r * Math.sin(t - k * Math.PI / 3)), clair = v > 0 ? .14 : u < 0 ? .04 : -.06, n1 = { nx: u / 20, nz: v / 20 };
    if (r < 3.2) return { c: ton(FER, r < 1.3 ? .3 : .62 + clair), ...n1 };
    if (r > 10.2 && r < 12.8) return { c: ton(BOIS, .5 + clair + (r > 11.9 ? .12 : 0) - (loin < 1.4 ? .22 : 0)), ...n1 };
    if (r >= 12.8 && r < 17.2 && loin < 1.3) return { c: ((k % 6) + 6) % 6 === 0 ? ton(CORDE, r > 14 && r < 15 ? .5 : .95) : ton(BOIS, .72 + clair), ...n1 };
    return r < 10.6 && loin < .85 ? { c: ton(BOIS, .34 + clair), ...n1 } : null;
  });
}

const LONG = 236, ondes = new WeakMap<Frame, Map<number, Frame>>(), garde = (f: Frame, cle: number, fait: () => Frame): Frame => { let m = ondes.get(f); if (!m) ondes.set(f, m = new Map()); let g = m.get(cle); if (!g) m.set(cle, g = fait()); return g; };
/** Reprend chaque pixel d'une image ailleurs dans la même ; `de` rend la source, ou null ; `clair` : ce que le pli y gagne de jour. */
function tordre(f: Frame, w: number, ax: number, de: (x: number, y: number) => readonly [x: number, y: number, clair?: number] | null): Frame {
  const { albedo: A, geo: G, mat: M } = f.surface, h = A.h, p = () => ({ w, h, data: new Uint8ClampedArray(w * h * 4) }), s: Surface = { albedo: p(), geo: p(), mat: p() };
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const o = de(x, y); if (!o) continue; const [X, Y, clair = 0] = o; if (X < 0 || X >= A.w || Y < 0 || Y >= h) continue; const i = (y * w + x) * 4, j = (Y * A.w + X) * 4; if (!A.data[j + 3]) continue;
    for (let c = 0; c < 4; c++) { s.albedo.data[i + c] = A.data[j + c]! * (c < 3 ? 1 + clair : 1); s.geo.data[i + c] = G.data[j + c]!; s.mat.data[i + c] = M.data[j + c]!; }
    s.geo.data[i + 2]! += Y - y; // la lumière lit là sa hauteur : celle d'où il est à présent, pas d'où il vient
  }
  return { surface: s, ax, ay: f.ay };
}
/** Temps d'une ondulation de la toile. */
export const ONDES = 12;
/** Un pan du grand drap sous la rafale : l'ourlet se soulève, un pli court d'un bord à l'autre. `x0` : où il est, pour que l'onde passe d'un pan au suivant ; `force` 1 ou 2. */
export const ondule = (f: Frame, x0: number, n: number, force: number): Frame => garde(f, n * 4 + force, () => {
  const h = f.surface.albedo.h, a = n / ONDES * Math.PI * 2; return tordre(f, f.surface.albedo.w, f.ax, (x, y) => { const v = y / h, X = x0 + x; return [x + Math.round(.8 * force * v * Math.sin(v * 5 - a)), y + Math.round(force * v * v * (1 + .8 * Math.sin(X * .055 - a))), .055 * force * v * Math.sin(X * .11 - a * 2 + v * 2.4)]; });
});
/** Images d'un pan qui tombe. */
export const CHUTE = 14;
/** Un pan décroché : le haut descend, un coin avant l'autre, et la toile s'enfonce dans son tas. */
export const choit = (f: Frame, n: number): Frame => garde(f, 1000 + n, () => {
  const { w, h } = f.surface.albedo, k = n / CHUTE; return tordre(f, w, f.ax, (x, y) => { const d = h * Math.min(1, k * k * (1 + .34 * (1 - k) * x / w * 2)) + 5 * Math.sin(x * .16 + k * 5) * Math.sin(k * Math.PI), Y = y - Math.round(d); return Y < 0 ? null : [x + Math.round(2.4 * k * Math.sin(y * .09 + k * 6)), Y, .12 * k * Math.sin(x * .2 + k * 9)]; });
});
/** Du linge pendu, l'ourlet écarté de `ecart` px, 9 au plus : il tourne autour de sa corde, à `corde` px de haut. */
export const balance = (f: Frame, ecart: number, corde: number): Frame => garde(f, 2000 + ecart, () => tordre(f, f.surface.albedo.w + 18, f.ax + 9, (x, y) => [x - 9 - Math.round(ecart * Math.max(0, 1 - (f.ay - y) / corde) ** 1.2), y]));

/** Le drap tombé, en quatre tas, un par pan : où chacun commence, et la hauteur où il se pose (au-delà, il est encore gonflé d'air). */
export const TAS = { x: [0, 61, 118, 175, LONG], pose: 6, gonfle: 8 } as const;
const tas = new Map<number, Frame>();
/** Un long bourrelet au bord du quai, un pan qui pend dans le vide. Couché : le soleil le prend de dos. `k` : ce qui en est déjà par terre ; `voisin` : ce qu'il y a du tas de gauche, où le sien descend rejoindre. */
export function tasDrap(i: number, k: number, voisin: number): Frame {
  const cle = i * 100 + k * 10 + voisin; let f = tas.get(cle); if (f) return f; const de = TAS.x[i]!;
  tas.set(cle, f = image(TAS.x[i + 1]! - de, 28, (lx, z) => {
    const x = de + lx, q = Math.min(1, lx / 16), g = (i ? voisin + (k - voisin) * q * q * (3 - 2 * q) : k) / TAS.pose; if (g <= .04) return null;
    const bord = Math.sin(x / (LONG - 1) * Math.PI) ** .35, haut = 13 + 9 * lisse(x * .045, 1, 3) * bord + 3 * lisse(x * .16, 2, 4), bas = 9 - 8 * lisse(x * .035 + 3, 5, 6) * bord, h = 16 + (haut - 16) * g, b = 15 + (bas - 15) * Math.min(1, g); if (z > h || z < b) return null;
    const pli = Math.sin(x * .24 + z * .5 + lisse(x * .05, z * .2, 8) * 9 + (g - 1) * 3), pli2 = Math.sin(x * .09 - z * .8 + lisse(x * .07, z * .1, 9) * 7), t = .5 + pli * .16 + pli2 * .14 + (z - b) / Math.max(4, h - b) * .24 - (z < b + 1.5 ? .24 : 0);
    return { c: ton(TOILE, t), nx: pli * .5, nz: .86, z: Math.max(0, Math.min(6, z - 8)) };
  }, 0)); return f;
}
/** Ce que la rue avait dressé là, couché sur les dalles. */
export const BARRICADE_A_TERRE = image(72, 20, (x, z) => {
  const piece = (x0: number, x1: number, z0: number, z1: number, biais: number, g: number) => { const X = x - (z - z0) * biais; if (X < x0 || X >= x1 || z < z0 || z >= z1) return null; const u = (X - x0) | 0; return ton(BOIS, .5 + (hacher(u >> 2, x >> 3, g) - .5) * .3 - (z === z0 ? .3 : z === z1 - 1 ? -.16 : 0) - (u === 0 || X >= x1 - 1 ? .2 : 0) - ((z - z0) % 4 === 0 ? .14 : 0)); };
  const c = piece(48, 66, 6, 9, -.4, 5) ?? piece(50, 52, 2, 14, .5, 6) ?? piece(60, 62, 2, 13, .5, 7) ?? piece(20, 46, 8, 18, .35, 2) ?? piece(2, 34, 1, 11, -.25, 1); return c ? { c, nz: .9, z: 1 } : null;
}, 0);
