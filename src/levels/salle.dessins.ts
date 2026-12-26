/** Petites images de la salle : l'étoile, la cloison, le rideau de l'ouest, la trappe et ses battants, la roue et sa corde, la flamme de la souffleuse. */
import type { Frame, Pixels, RGB, Surface } from '../core/types';

const toile = (w: number, h: number): Pixels => ({ w, h, data: new Uint8ClampedArray(w * h * 4) });
const vide = (w: number, h: number): Surface => ({ albedo: toile(w, h), geo: toile(w, h), mat: toile(w, h) });
const met = (s: Surface, x: number, y: number, c: RGB, nx: number, nz: number, z: number, lueur = 0, mouille = 0) => {
  const { w, h } = s.albedo; if (x < 0 || y < 0 || x >= w || y >= h) return; const i = (y * w + x) * 4;
  s.albedo.data.set([...c, 255], i); s.geo.data.set([128 + nx * 127, 128 + nz * 127, Math.max(0, Math.min(255, z)), 255], i); s.mat.data.set([lueur * 255, mouille * 255, 0, 255], i);
};
const bruit = (n: number) => { const v = Math.sin(n * 91.7 + 3.1) * 43758.5453; return v - Math.floor(v); }, fois = (c: RGB, k: number): RGB => [c[0] * k, c[1] * k, c[2] * k];

/** Un trou d'épingle derrière lequel il y a de la lumière. Trois tailles. */
export const ETOILE: readonly Frame[] = [0, 1, 2].map(n => { const s = vide(9, 9); for (let j = -4; j <= 4; j++) for (let i = -4; i <= 4; i++) { const d = Math.hypot(i, j), croix = !i || !j; const k = d < .5 ? 1 : n > 0 && croix && d < 1.5 ? .7 : n > 1 && croix && d < 3.5 ? .4 : 0; if (k) met(s, 4 + i, 4 + j, [255 * (.5 + k * .5), 236 * (.5 + k * .5), 196 * (.55 + k * .45)], 0, 0, 0, k); } return { surface: s, ax: 4, ay: 4 }; });

/** Un pan de la cloison, vu de bout : des portes et des volets cloués ensemble. Long de 21 px dans la profondeur, haut de 34. */
export const CLOISON: { long: number; haut: number; pans: readonly Frame[] } = { long: 21, haut: 34, pans: [0, 1, 2].map(n => {
  const w = 7, s = vide(w, 21 + 34), bois: RGB = ([[96, 62, 54], [58, 74, 78], [84, 56, 72]] as RGB[])[n]!;
  for (let x = 0; x < w; x++) for (let j = 0; j < 55; j++) { const dessus = j < 21, z = dessus ? 34 : 55 - j, u = (x - 3) / 3.5, bord = x === 0 || x === w - 1, nœud = bruit(j * 7 + x * 3 + n) > .86; const k = dessus ? (j === 0 || j === 20 ? .7 : 1.5) - (bord ? .3 : 0) - (nœud ? .3 : 0) : .62 + (x === 2 || x === 5 ? -.18 : 0) - (z % 11 === 0 ? .2 : 0); met(s, x, j, fois(bois, k), u * .4, dessus ? .98 : .1, z); }
  return { surface: s, ax: 3, ay: 54 };
}) };

/** Le rideau de l'ouest, vu de bout : il tombe quand le conte commence. */
export const RIDEAU: Frame = (() => {
  const w = 13, h = 230, s = vide(w, h); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const z = h - 1 - y, pli = Math.sin(y * .5 + Math.sin(y * .11) * 2), bord = x > w - 3 + pli * .8; if (x > w - 1 + pli) continue; met(s, x, y, bord ? [190, 134, 66] : fois([112, 34, 54], .8 + pli * .22 + (x / w) * .3), .5 + pli * .2, z < 80 ? .1 : .5, Math.min(150, z)); }
  return { surface: s, ax: 0, ay: h - 1 };
})();
/** La trappe, ouverte depuis toujours : un puits de noir, une échelle, et mille ans de toiles d'araignées. À plat sur le plancher. */
export const TRAPPE_OUVERTE: Frame = (() => {
  const w = 56, h = 36, s = vide(w, h), fil = (x: number, y: number, k: number) => { if (x >= 3 && x < w - 3 && y >= 3 && y < h - 2) met(s, x, y, fois([176, 170, 190], k), 0, .9, 0); };
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const b = Math.min(x, w - 1 - x, y, h - 1 - y), prof = y - 3; if (b < 3) { met(s, x, y, fois([150, 96, 62], b === 1 ? 1.2 : .7), 0, .95, 0); continue; }
    const paroi = prof < 9, k = paroi ? .5 - prof * .045 : 0; met(s, x, y, paroi ? fois([104, 68, 60], Math.max(.08, k) * (x % 9 === 0 ? .6 : 1)) : [9, 6, 16], 0, paroi ? .3 : 1, 0);
  }
  for (const x of [w - 17, w - 9]) for (let y = 1; y < h - 6; y++) met(s, x, y, fois([150, 100, 70], 1.1 - y * .032), 0, .5, 0); for (let y = 4; y < h - 6; y += 6) for (let x = w - 16; x < w - 9; x++) met(s, x, y, fois([176, 120, 80], 1.1 - y * .032), 0, .8, 0);
  // les toiles : trois rayons par coin, et des arcs qui pendent
  for (const [cx, cy, dx, dy, n] of [[3, 3, 1, 1, 20], [3, h - 3, 1, -1, 15], [w - 22, 3, -1, 1, 11]] as const) { for (const a of [.1, .6, 1.1, 1.45]) for (let r = 0; r < n * (1.1 - Math.abs(a - .7) * .3); r++) fil(Math.round(cx + dx * Math.cos(a) * r), Math.round(cy + dy * Math.sin(a) * r), .8 - r * .018); for (let r = 4; r < n; r += 4) for (let a = .1; a < 1.45; a += .06) { const q = r - 1.3 * Math.sin(((a - .1) % .48) / .48 * Math.PI); fil(Math.round(cx + dx * Math.cos(a) * q), Math.round(cy + dy * Math.sin(a) * q), .62 - r * .012); } }
  return { surface: s, ax: 0, ay: 0 };
})();
/** Les battants lâchés : chacun tourne sur sa charnière, du bord vers le noir, et finit pendu contre la paroi, où on ne le voit plus. */
export const TOMBE: readonly Frame[] = [10, 24, 40, 56, 70, 81].map(a => {
  const o = TRAPPE_OUVERTE.surface, { w, h } = o.albedo, s = vide(w, h), c = Math.cos(a * Math.PI / 180), q = Math.sin(a * Math.PI / 180); for (const n of ['albedo', 'geo', 'mat'] as const) s[n].data.set(o[n].data);
  for (let y = 3; y < h - 2; y++) for (let x = 0; x < w; x++) {
    const gauche = x < w / 2, u = (gauche ? x : w - 1 - x) / c, v = y - u * q; if (u >= 27 || v < 1) continue; const U = gauche ? Math.floor(u) : w - 1 - Math.floor(u), joint = U % 11 === 0, jonc = u < 3 && u >= 1 || v < 3 || v >= h - 3, anneau = Math.abs(Math.hypot((u - 21) / 1.3, v - h / 2) - 2.6) < .7, noir = 1 - .62 * q * (.35 + .65 * u / 27);
    met(s, x, y, fois(anneau ? [214, 148, 92] : jonc ? [150, 96, 62] : joint ? [48, 32, 46] : bruit(U * 3 + Math.floor(v / 5)) > .7 ? [80, 52, 62] : [116, 78, 76], noir), (gauche ? .7 : -.7) * q, .9 - .5 * q, 0);
  } return { surface: s, ax: 0, ay: 0 };
});
/** Les battants qui se soulèvent, de un, deux, trois px au milieu : leurs bords remontent, le noir s'ouvre entre eux et dessous. À plat sur la trappe peinte. */
export const SOULEVE: readonly Frame[] = [1, 2, 3].map(n => {
  const w = 56, h = 36, haut = 4, s = vide(w, h + haut); for (let x = 0; x < w; x++) {
    const u = Math.abs(x - 27.5), l = Math.round(n * (1 - u / 30)), noir = u < .6 + n * .8, bord = u < 2 + n * .8, y = (v: number) => v + haut;
    for (let v = -l; v < h; v++) if (noir) met(s, x, y(v), [8, 5, 14], 0, .9, 0); else if (bord) met(s, x, y(v), [214, 148, 92], x < 28 ? .4 : -.4, .8, 1); else if (v < 1 - l) met(s, x, y(v), [198, 134, 84], 0, .9, 1); else if (v < 1) met(s, x, y(v), [140, 88, 60], 0, .9, 1); else if (v >= h - 1 - l) met(s, x, y(v), [8, 5, 14], 0, .9, 0);
  } return { surface: s, ax: 0, ay: haut };
});

/** La roue du petit treuil, `a` en tours : jante, six rayons, la manivelle de cuivre sur l'un d'eux. Son moyeu est à ROUE px au-dessus de son point d'appui. */
export const ROUE = 13;
const CRANS = 72, roues: Frame[] = [];
export function roueScene(a: number): Frame {
  const n = ((Math.round(a * CRANS) % CRANS) + CRANS) % CRANS, r = 11, L = r + 2, b = n / CRANS * Math.PI * 2; if (roues[n]) return roues[n]!;
  const w = L * 2 + 1, s = vide(w, w); for (let Y = 0; Y < w; Y++) for (let X = 0; X < w; X++) {
    const x = X - L, z = L - Y, q = Math.hypot(x, z), jour = (z - x * .5) / r, cote = Math.hypot(x - Math.cos(b) * (r - 1.6), z - Math.sin(b) * (r - 1.6));
    if (cote < 2) { met(s, X, Y, cote < 1 ? [255, 222, 150] : [196, 128, 70], .3, .3, z + L); continue; } if (q > r + .4) continue;
    if (q > r - 2.4) met(s, X, Y, fois([112, 68, 48], (q > r - .6 ? .55 : 1) * (1 + jour * .25)), x / r * .6, z / r * .4, z + L); else if (q < 2.6) met(s, X, Y, [168, 108, 66], 0, .2, z + L);
    else for (let k = 0; k < 6; k++) { const c = b + k * Math.PI / 3, l = x * Math.cos(c) + z * Math.sin(c), d = -x * Math.sin(c) + z * Math.cos(c); if (l > 0 && Math.abs(d) < .9) { met(s, X, Y, d > .1 ? [150, 100, 70] : [96, 60, 52], 0, 0, z + L); break; } }
  }
  return roues[n] = { surface: s, ax: L, ay: L * 2 }; // posée par le bas, comme toutes les images : sa hauteur dit si elle est devant ou derrière quelqu'un
}
/** La corde qui court du treuil à la trappe, quand on tire dessus : trois images d'une corde qui tremble, et une quatrième, tendue à se rompre. À plat sur le plancher. */
export const CORDE: readonly Frame[] = [1, -1, .5, 0].map(k => { const w = 7, h = 102, s = vide(w, h); for (let y = 0; y < h; y++) { const x = 3 + Math.round(k * 2 * Math.sin(y / h * Math.PI) * Math.cos(y / h * Math.PI * 3)); met(s, x, y, fois([206, 158, 104], y % 4 < 2 ? 1.1 : .8), 0, .9, 1); if (!k) met(s, x + 1, y, fois([206, 158, 104], y % 4 < 2 ? .7 : 1.2), 0, .9, 1); } return { surface: s, ax: 3, ay: 0 }; });

/** Ce qui brûle dans la petite fenêtre : la même flamme que sur la toile, de près. Grande, puis petite. */
export const FLAMMES: Record<'grande' | 'petite', readonly Frame[]> = (() => {
  const C: Record<string, readonly [RGB, number]> = { r: [[196, 72, 34], .55], o: [[255, 138, 44], .8], O: [[255, 200, 92], .95], W: [[255, 252, 224], 1], m: [[60, 26, 30], 0] };
  const faire = (l: readonly string[]): Frame => { const w = l[0]!.length, h = l.length, s = vide(w, h); l.forEach((q, y) => { [...q].forEach((c, x) => { const v = C[c]; if (v) met(s, x, y, v[0], 0, 0, h - 1 - y, v[1]); }); }); return { surface: s, ax: w >> 1, ay: h - 1 }; };
  return {
    grande: [
      ['.....r.....', '.....r.....', '.....o.....', '....ro.....', '....oo.....', '...roor....', '...oooo....', '..rooOor...', '..ooOOoo...', '.rooOOOor..', '.ooOOOOoo..', '.oOOWWOOor.', 'roOOWWWOoo.', 'ooOWWWWOoo.', 'roOWWWWOor.', '.ooOWWOoo..', '..roOmOo...', '.....m.....', '.....m.....'],
      ['...........', '......r....', '.....r.....', '.....o.....', '.....or....', '....roo....', '....ooor...', '...rooOo...', '...ooOOor..', '..rooOOoo..', '..oOOOOoor.', '.roOOWWOoo.', '.ooOWWWOoor', '.ooOWWWWOoo', '.roOWWWWOor', '..ooOWWOoo.', '...oOmOor..', '.....m.....', '.....m.....'],
      ['....r......', '...........', '....r......', '....or.....', '....oo.....', '...rooo....', '...oooor...', '..rooOoo...', '..ooOOOor..', '.rooOOOoo..', '.ooOOOOOor.', '.oOOWWOOoo.', 'roOWWWWOoo.', 'ooOWWWWOoo.', 'roOWWWWOor.', '.ooOWWOoo..', '..roOmOo...', '.....m.....', '.....m.....'],
    ].map(faire),
    petite: [['...r...', '...o...', '..ooo..', '..oOo..', '.oOOOo.', '.oOWOo.', '.oOWOo.', '..omo..'], ['..r....', '..oo...', '..ooo..', '.ooOo..', '.oOOOo.', '.oOWOo.', '.oOWOo.', '..omo..'], ['....r..', '...oo..', '..ooo..', '..oOoo.', '.oOOOo.', '.oOWOo.', '.oOWOo.', '..omo..']].map(faire),
  };
})();
