/**
 * CEUX QUI MARCHENT. Le même découpage sert trois fois : le corps debout (une vraie image, qui passe devant et derrière), son ombre couchée au sol (la marionnette elle-même, voir route.gens.ts), et la foule peinte (tools/rooms/plaine.ts).
 * Un corps n'a ni dos ni visage. Ce qu'il porte, lui, a une couleur : c'est à cela qu'on reconnaît d'où il vient.
 */
import type { Frame, Puppet, PuppetKind, Surface } from '../core/types';
import { peindre, setAnim, updatePuppet } from '../puppets/index';

export interface Decoupe { w: number; h: number; ax: number; ay: number; /** 1 = corps */ noir: Uint8Array; /** 0..1 lueur des yeux */ oeil: Float32Array }
/** Une découpe vide. */
export const vierge = (w: number, h: number, ax: number): Decoupe => ({ w, h, ax, ay: h, noir: new Uint8Array(w * h), oeil: new Float32Array(w * h) });
const V = { w: 480, h: 270, x: 240, y: 200 }, toile = new Uint8ClampedArray(V.w * V.h * 4);

/** L'image de cette marionnette dans cette pose, seule sur un fond vide. */
export const decouper = (p: Puppet): Decoupe => relever({ ...p, x: V.x, z: 0, screenId: '' });
/** La marionnette elle-même, à cet instant de sa vie : ce qui pend et ce qui traîne sont là où son ombre les montre. */
export function saisir(p: Puppet, eyes: number): Decoupe {
  const garde = { ...p }; Object.assign(p, { x: V.x, z: 0, screenId: '', floor: undefined, echo: undefined, alpha: 1, eyes }); const d = relever(p); Object.assign(p, garde); return d;
}
function relever(p: Puppet): Decoupe {
  peindre({ cam: { x: 0, y: 0 }, puppets: [p], screens: [{ id: '', y: V.y, x0: 0, x1: V.w, z0: 0, z1: V.y }], time: 0 }, toile);
  let x0 = V.w, x1 = 0, y0 = V.h; for (let y = 50; y < V.y; y++) for (let x = V.x - 110; x < V.x + 110; x++) if (toile[(y * V.w + x) * 4]! > 90) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; }
  const g = Math.max(1, V.x - x0), d = Math.max(1, x1 + 1 - V.x), w = g + d, h = Math.max(1, V.y - y0), noir = new Uint8Array(w * h), oeil = new Float32Array(w * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = ((y0 + y) * V.w + V.x + x - g) * 4; if (toile[i]! > 110) { noir[y * w + x] = 1; oeil[y * w + x] = toile[i + 1]! / 255; } }
  return { w, h, ax: g, ay: h, noir, oeil };
}
/** Ce qu'on emporte quand on ne revient pas : noir comme le reste, seule la forme parle. */
export type Charge = 'ballot' | 'baton' | 'valise' | 'matelas' | 'cage' | 'chaise';
/** Le même corps, arrêté en pleine marche : un talon levé, le corps qui penche vers l'avant de sa route, et ce qu'il porte. Vu de dos, il n'a ni bretelles ni boutons. */
export function enMarche(d: Decoupe, o: { talon?: 1 | -1; charge?: Charge; /** il s'est arrêté : le talon est retombé */ pose?: boolean } = {}): Decoupe {
  const m = 40, w = d.w + m * 2, h = d.h + 14, noir = new Uint8Array(w * h), ax = d.ax + m, la = (u: number, z: number) => { const x = d.ax + u, y = d.h - 1 - z; return x >= 0 && y >= 0 && x < d.w && y < d.h && d.noir[y * d.w + x] === 1; };
  const met = (u: number, z: number) => { const x = ax + Math.round(u), y = h - 1 - Math.round(z); if (x >= 0 && y >= 0 && x < w && y < h) noir[y * w + x] = 1; }, t = o.talon ?? 1;
  for (let z = 0; z < d.h; z++) for (let u = -d.ax; u < d.w - d.ax; u++) {
    const plein = la(u, z) || (z > d.h * .3 && la(u - 1, z) && la(u + 1, z)) || (z > d.h * .3 && (la(u - 1, z) || la(u - 2, z)) && (la(u + 1, z) || la(u + 2, z)) && la(u, z + 3) && la(u, z - 3)); if (!plein) continue;
    const leve = !o.pose && u * t > 0 && z < d.h * .42; if (leve && z < 4) continue; met(u + (leve && z < 8 ? -t : 0), z);
  }
  const H = d.h, rect = (x0: number, x1: number, z0: number, z1: number, r = 0) => { for (let z = z0; z < z1; z++) for (let x = x0; x < x1; x++) { const a = Math.min(x - x0, x1 - 1 - x), b = Math.min(z - z0, z1 - 1 - z); if (a + b >= r) met(x, z); } };
  if (o.charge === 'ballot') { for (let z = 0; z < 27; z++) for (let x = -17; x <= 17; x++) if (Math.hypot(x / (15 + 1.5 * Math.sin(z * .5)), (z - 13) / 13) < 1) met(x, H * .46 + z); rect(-2, 3, Math.round(H * .46) + 25, Math.round(H * .46) + 31, 1); }
  if (o.charge === 'baton') { for (let k = -9; k < 27; k++) { met(4 + k, H * .74 + k * .42); met(4 + k, H * .74 + k * .42 + 1); } for (let z = -11; z < 2; z++) for (let x = -7; x <= 7; x++) if (Math.hypot(x / 6.5, (z + 5) / 6) < 1 || (Math.abs(x) < 2 && z > -1)) met(29 + x, H * .74 + 11 + z); }
  if (o.charge === 'valise') { const x = 9 * t; rect(x - 7, x + 8, 10, 21, 1); rect(x - 2, x + 3, 21, 23); }
  if (o.charge === 'matelas') { rect(-19, 20, Math.round(H * .62), Math.round(H * .62) + 13, 5); for (const x of [-8, 7]) rect(x, x + 2, Math.round(H * .52), Math.round(H * .62) + 14); }
  if (o.charge === 'cage') { const x = 13 * t; for (let z = 0; z < 17; z++) { const l = z > 11 ? Math.round(Math.sqrt(Math.max(0, 25 - (z - 11) ** 2))) : 5; for (let u = -l; u <= l; u++) if (z < 2 || Math.abs(u) === l || u % 2 === 0 && z !== 7) met(x + u, 13 + z); } rect(x, x + 1, 29, 32); met(x, 17); met(x + 1, 18); met(x - 1, 17); }
  if (o.charge === 'chaise') { const z = Math.round(H * .5); rect(-10, 11, z + 12, z + 15); rect(-10, -7, z, z + 32); rect(8, 11, z, z + 32); rect(-10, 11, z + 28, z + 31); rect(-10, 11, z + 21, z + 23); }
  return { ...vierge(w, h, ax), noir };
}
export function naitre(kind: PuppetKind, forme: number, scale: number, anim: string, t = 0, o: Partial<Puppet> = {}): Puppet {
  const p: Puppet = { kind, x: V.x, z: 0, screenId: '', scale, facing: 1, anim, animTime: 0, alpha: 1, eyes: 0, dread: 0, forme, ...o }; setAnim(p, anim, { fondu: 0 }); for (let k = 0; k <= t; k += 1 / 30) updatePuppet(p, 1 / 30); return p;
}

/** Les choses en couleur, dessinées une à une : une lettre par pixel, `.` = vide. */
const TEINTES: Record<string, readonly [number, number, number, number?]> = {
  n: [38, 24, 34], b: [122, 74, 40], B: [196, 132, 62], o: [232, 176, 84], O: [255, 224, 140, 1], J: [255, 246, 200, 1], // laiton, verre
  r: [122, 20, 40], R: [186, 36, 48], V: [226, 74, 62], g: [214, 160, 66, .3], // velours, galon
  v: [44, 70, 66], c: [98, 124, 96], C: [168, 176, 118], Y: [236, 224, 160], // bronze
};
export const CHOSES = {
  lampe: ['...nn...', '..n..n..', '..n..n..', '.bBBBBb.', '..nBBn..', '.nOJJOn.', '.nOJJOn.', '.nOJJOn.', '.nOOOOn.', '.bBooBb.', 'bBBBBBBb'],
  coussin: ['.g............g.', 'gRRRRRRRRRRRRRRg', '.RVVVVVVVVVVRRR.', '.RVVVVRRRRRRRRr.', '.RVVRRRRRRRRRRr.', '.RVRRRRggRRRRRr.', '.RVRRRRggRRRRRr.', '.RVRRRRRRRRRRRr.', '.RRRRRRRRRRRRrr.', '.RRRRRRRRRRrrrr.', 'gRrrrrrrrrrrrrRg', '.g............g.'],
  assise: ['g.....................g', '.RRRRRRRRRRRRRRRRRRRRR.', 'gRVVVVVRRRRRRRRRRRRRRRg', '.rrrrrrrrrrrrrrrrrrrrr.'],
  cloche: ['....vv....', '...v..v...', '...vCCv...', '..vCYCcv..', '..vCYCcv..', '..cCYCcv..', '.vcCYCccv.', '.vcCYCccv.', '.vcCCCccv.', 'vcCCCCcccv', 'vvvvvvvvvv', '....cv....'],
} as const;
export type Chose = keyof typeof CHOSES;

/** Le contour d'une découpe, pour `ombre` : ce que son ombre couvre vraiment. */
export function profil(d: Decoupe, n = 9): (readonly [number, number, number])[] {
  return Array.from({ length: n }, (_, i) => { const y0 = d.h - 1 - Math.floor((d.h - 1) * i / (n - 1)); let g = 0, r = 0; for (let y = Math.max(0, y0 - 2); y <= Math.min(d.h - 1, y0 + 2); y++) for (let x = 0; x < d.w; x++) if (d.noir[y * d.w + x]) { g = Math.max(g, d.ax - x); r = Math.max(r, x - d.ax + 1); } return [i / (n - 1), g, r] as const; });
}
/** L'image d'un corps, avec ce qu'il porte dans le dos : `chose`, dont le haut est au point (u, v) depuis ses pieds. */
export function corps(d: Decoupe, o: { chose?: Chose; u?: number; v?: number; /** largeur apparente de la chose, 1 = entière, quand il tourne ou qu'il la couche */ large?: number; /** sa hauteur, de même */ haut?: number; /** elle passe derrière lui */ derriere?: boolean; /** ce qui pend se balance : de combien il penche, px vers la droite par ligne. Il tourne autour de son anneau */ penche?: number } = {}): Frame {
  const m = 14, w = d.w + m * 2, h = d.h + 6, n = w * h * 4, s: Surface = { albedo: { w, h, data: new Uint8ClampedArray(n) }, geo: { w, h, data: new Uint8ClampedArray(n) }, mat: { w, h, data: new Uint8ClampedArray(n) } }, ax = d.ax + m, ay = h;
  const la = (x: number, y: number) => x >= 0 && y >= 0 && x < d.w && y < d.h && d.noir[y * d.w + x] === 1;
  function peindreChose() {
    if (!o.chose) return;
    const l = CHOSES[o.chose], H = Math.max(1, Math.round(l.length * (o.haut ?? 1))), W = Math.max(1, Math.round(l[0].length * (o.large ?? 1))), a = Math.atan(o.penche ?? 0), c = Math.cos(a), si = Math.sin(a), x0 = ax + Math.round(o.u ?? 0), y0 = ay - Math.round(o.v ?? 24), m = a ? Math.ceil(H * Math.abs(si)) + 1 : 0;
    for (let y = y0 - (a ? 2 : 0); y < y0 + H + (a ? 1 : 0); y++) for (let x = x0 - (W >> 1) - m; x < x0 - (W >> 1) + W + m; x++) {
      const dx = x - x0, dy = y - y0, k = Math.round(dx * c - dy * si) + (W >> 1), j = Math.round(dx * si + dy * c); if (k < 0 || k >= W || j < 0 || j >= H) continue;
      const r = l[Math.floor((j + .5) / H * l.length)]!, t = TEINTES[r[Math.floor((k + .5) / W * r.length)]!], i = (y * w + x) * 4; if (!t || x < 0 || y < 0 || x >= w || y >= h) continue;
      s.albedo.data.set([t[0], t[1], t[2], 255], i); s.geo.data.set([128 + (k < 2 ? -50 : k > W - 3 ? 50 : 0), j < 2 ? 210 : 150, h - y, 255], i); s.mat.data.set([(t[3] ?? .16) * 200, 0, 0, 255], i);
    }
  }
  if (o.derriere) peindreChose();
  // un jour entre deux bretelles n'est pas un trou : on ne voit pas au travers de lui
  const jour = (x: number, y: number) => !la(x, y) && y < d.h * .5 && (la(x - 1, y) || la(x - 2, y)) && (la(x + 1, y) || la(x + 2, y));
  for (let y = 0; y < d.h; y++) for (let x = 0; x < d.w; x++) {
    if (jour(x, y)) { const i = ((y + 6) * w + x + m) * 4; if (s.albedo.data[i + 3]) continue; s.albedo.data.set([48, 34, 66, 255], i); s.geo.data.set([128, 128, Math.min(255, d.h - y), 255], i); s.mat.data.set([0, 0, 0, 255], i); continue; }
    if (!la(x, y)) continue; const i = ((y + 6) * w + x + m) * 4, e = d.oeil[y * d.w + x]!; let g = 0, r = 0, t = 0; while (g < 5 && la(x - g - 1, y)) g++; while (r < 5 && la(x + r + 1, y)) r++; while (t < 3 && la(x, y - t - 1)) t++;
    s.albedo.data.set(e > .15 ? [98 + 80 * e, 200 + 40 * e, 214 + 30 * e, 255] : [20, 13, 30, 255], i); s.geo.data.set([128 + 118 * Math.max(-1, Math.min(1, (g < r ? -(1 - g / 5) : r < g ? 1 - r / 5 : 0))), 128 + 100 * (1 - t / 3), Math.min(255, d.h - y), 255], i); s.mat.data.set([e > .15 ? 255 * e : 0, 0, 0, 255], i);
  }
  if (!o.derriere) peindreChose();
  return { surface: s, ax, ay };
}
