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
/** Son chapeau qui roule comme une roue, sur son bord, la calotte vers nous : seize seizièmes de tour. C'est la plume qui dit qu'il tourne. Son milieu est à 11 px du plancher. */
export const CHAPEAU: { roule: readonly Frame[] } = { roule: (() => {
  const R = 11, L = 16, trait: RGB = [16, 10, 28], feutre: RGB = [64, 40, 92], clair: RGB = [148, 100, 152], or: RGB = [222, 168, 84], plume: readonly RGB[] = [[255, 252, 244], [240, 214, 180], [176, 112, 84]];
  // la plume, dans le repère du chapeau : elle sort du galon, dépasse du bord et se recourbe
  const tige = Array.from({ length: 22 }, (_, n) => { const t = n / 21, a = .2 + t * 2.1, r = 5 + 9.4 * Math.sin(t * 1.9); return { x: Math.cos(a) * r, y: Math.sin(a) * r, e: 2.9 - 1.5 * t }; });
  return Array.from({ length: 16 }, (_, k) => {
    const s = vide(L * 2 + 1, L * 2 + 1), a = k / 16 * Math.PI * 2, c = Math.cos(a), q = Math.sin(a);
    for (let j = -L; j <= L; j++) for (let i = -L; i <= L; i++) {
      const u = i / .88, r = Math.hypot(u, j), p = u * c + j * q, v = -u * q + j * c, cr = Math.hypot(u + 1.4, j - 1), haut = (j - u * .5) / R; let d = 9; for (const g of tige) d = Math.min(d, Math.hypot(p - g.x, v - g.y) / g.e);
      // un côté du bord est relevé : il prend la lumière
      const releve = Math.abs(Math.atan2(v, p) + 1.7) < .75, col = d < 1.25 ? (d < .45 ? plume[0]! : d < .95 ? plume[1]! : plume[2]!) : r > R + .6 ? null : r > R - .5 ? trait : cr < 5.2 ? (cr < 4.4 ? fois(feutre, 1.15 + .5 * haut) : fois(clair, .8 + .4 * haut)) : cr < 6.4 ? fois(or, .85 + .3 * haut) : cr < 7.2 ? trait : releve ? fois(clair, 1 + .2 * haut) : fois(feutre, .95 + .4 * haut);
      if (col) met(s, i + L, L - j, col, i / L * .4, .35 + .25 * haut, L + j, .1);
    }
    return { surface: s, ax: L, ay: L + R };
  });
})() };

/** Une chose debout qui se couche : son image tourne autour de son pied, `deg` vers la droite. `bas` : ce qui reste debout, tout en bas, et ne tourne pas avec elle, px. */
export function basculer(f: Frame, deg: number, bas: number): Frame {
  const { w, h } = f.surface.albedo, R = Math.ceil(Math.hypot(w, h)), W = R * 2 + 1, H = R + 8, s = vide(W, H), c = Math.cos(deg * Math.PI / 180), q = Math.sin(deg * Math.PI / 180);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const u = x - R, v = H - 8 - y, X = Math.round(f.ax + u * c - v * q), haut = u * q + v * c, Y = Math.round(f.ay - haut); if (haut < bas || X < 0 || X >= w || Y < 0 || Y >= h) continue; const i = (Y * w + X) * 4, o = (y * W + x) * 4; if (!f.surface.albedo.data[i + 3]) continue;
    for (const n of ['albedo', 'geo', 'mat'] as const) s[n].data.set(f.surface[n].data.subarray(i, i + 4), o); s.geo.data[o + 2] = Math.max(0, Math.min(255, v));
  }
  return { surface: s, ax: R, ay: H - 8 };
}
/** Une étoffe qui s'affaisse : la même image, `k` fois plus haute, puis de moins en moins. */
export function gonfler(f: Frame, k: number): Frame {
  const { w, h } = f.surface.albedo, H = Math.round(h * k), s = vide(w, H); for (let y = 0; y < H; y++) for (const n of ['albedo', 'geo', 'mat'] as const) { const Y = Math.min(h - 1, Math.floor(y / k)) * w * 4; s[n].data.set(f.surface[n].data.subarray(Y, Y + w * 4), y * w * 4); }
  return { surface: s, ax: f.ax, ay: Math.round(f.ay * k) };
}
/** Une paire de souliers à boucle, vides, bien droits, talon contre talon et les pointes en dehors, comme sur le portant : on voit le noir dedans. */
export const SOULIERS: Frame = (() => {
  const l = ['KKKKK.....', 'KvvvvK....', 'KdvvhK....', 'KddGGK....', 'KbdGGhKK..', 'KbbbbbhhK.', 'KbbbbbbhhK', 'KKKKKKKKKK', 'KKK.......'], n = l[0]!.length, s = vide(n * 2, l.length);
  const C: Record<string, RGB> = { K: [30, 18, 34], d: [140, 84, 70], v: [14, 8, 18], b: [104, 56, 52], h: [196, 132, 102], G: [250, 204, 104] };
  l.forEach((q, y) => { [...q].forEach((c, x) => { const k = C[c]; if (k) for (const d of [0, 1]) met(s, d ? n + x : n - 1 - x, y, k, d ? .4 : -.4, .5, l.length - 1 - y); }); }); return { surface: s, ax: n, ay: l.length - 1 };
})();
/** Deux cordes qui descendent des cintres, avec leurs crochets : ce qui a fini de servir remonte. */
export const CINTRES: Frame = (() => {
  const H = 180, D = 9, W = D * 2 + 3, s = vide(W, H); for (const c of [1, W - 2]) for (let z = 0; z < H; z++) { const k: RGB = z < 3 ? [196, 190, 160] : z % 5 < 2 ? [214, 172, 116] : [150, 104, 72]; met(s, c, H - 1 - z, k, c < W / 2 ? -.3 : .3, .3, z); if (z > 2 && z % 5 === 0) met(s, c + 1, H - 1 - z, [96, 62, 56], .5, .2, z); if (z === 0) met(s, c + (c < W / 2 ? 1 : -1), H - 1, k, 0, .4, z); }
  return { surface: s, ax: D + 1, ay: H - 1 };
})();
/** « Ici » : un rond de craie au bord du trou, là où elle voudrait une lampe. `n` 0..1 : ce qu'elle en a tracé. */
export const ROND: readonly Frame[] = [.25, .5, .75, 1].map(n => {
  const W = 35, H = 17, s = vide(W, H); for (let a = 0; a < 150 * n; a++) { const g = -Math.PI / 2 + a / 150 * Math.PI * 2, tremble = .5 * Math.sin(a * .9) + .3 * Math.sin(a * 2.3); for (const e of [0, 1]) { if (e && a % 5 < 2) continue; const x = Math.round(17 + Math.cos(g) * (15.5 - e + tremble * .5)), y = Math.round(8 + Math.sin(g) * (7 - e * .8 + tremble * .3)); met(s, x, y, a % 7 === 0 ? [214, 190, 150] : [255, 238, 200], 0, .9, 1, .36); } }
  return { surface: s, ax: 17, ay: 8 };
});
/** « Là » : la petite croix de craie, trait pour trait celle du plancher (tools/rooms/salle.scene.ts), quand elle s'éclaire. */
export const CROIX: Frame = (() => { const s = vide(23, 15); for (let q = -9; q <= 9; q += .5) for (const e of [0, 1]) for (const c of [-1, 1]) met(s, Math.round(11 + q + e), Math.round(7 + c * q * .62), e ? [255, 226, 168] : [255, 246, 220], 0, .9, 1, .9); return { surface: s, ax: 11, ay: 7 }; })();
/** Ce que `a` a de plus que `b`, les deux vues du même endroit : une image ancrée au milieu de son bas ; `haut`, `dx` : où ce bas était, depuis leur point d'appui. */
export function seulement(a: Frame, b: Frame): { f: Frame; haut: number; dx: number } {
  const A = a.surface.albedo, B = b.surface.albedo, l: [number, number][] = []; for (let y = 0; y < A.h; y++) for (let x = 0; x < A.w; x++) { const i = (y * A.w + x) * 4; if (!A.data[i + 3]) continue; const X = x - a.ax + b.ax, Y = y - a.ay + b.ay, j = (Y * B.w + X) * 4, la = X >= 0 && Y >= 0 && X < B.w && Y < B.h && B.data[j + 3]; if (!la || Math.abs(A.data[i]! - B.data[j]!) + Math.abs(A.data[i + 1]! - B.data[j + 1]!) + Math.abs(A.data[i + 2]! - B.data[j + 2]!) > 24) l.push([x, y]); }
  // le bord du chapeau est sa ligne la plus large : le milieu de celle-là
  const rang = new Map<number, [number, number]>(); for (const [x, y] of l) { const r = rang.get(y); if (r) { r[0] = Math.min(r[0], x); r[1] = Math.max(r[1], x); } else rang.set(y, [x, x]); } const y1 = Math.max(...rang.keys()), bas = [...rang].filter(([y]) => y > y1 - 5).sort((p, q) => q[1][1] - q[1][0] - p[1][1] + p[1][0])[0]![1], xm = Math.round((bas[0] + bas[1]) / 2);
  const s = vide(A.w, A.h); for (const [x, y] of l) { const i = (y * A.w + x) * 4; for (const n of ['albedo', 'geo', 'mat'] as const) s[n].data.set(a.surface[n].data.subarray(i, i + 4), i); }
  return { f: { surface: s, ax: xm, ay: y1 }, haut: a.ay - y1, dx: xm - a.ax };
}
/** La même image, tournée autour de son point d'appui, `deg` vers la droite. */
export function tourner(f: Frame, deg: number): Frame {
  const { w, h } = f.surface.albedo, a = f.surface.albedo.data; let R = 0; for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (a[(y * w + x) * 4 + 3]) R = Math.max(R, Math.ceil(Math.hypot(x - f.ax, y - f.ay))); R++;
  const W = R * 2 + 1, s = vide(W, W), c = Math.cos(deg * Math.PI / 180), q = Math.sin(deg * Math.PI / 180);
  for (let y = -R; y <= R; y++) for (let x = -R; x <= R; x++) { const X = Math.round(f.ax + x * c + y * q), Y = Math.round(f.ay - x * q + y * c); if (X < 0 || Y < 0 || X >= w || Y >= h) continue; const i = (Y * w + X) * 4; if (!a[i + 3]) continue; const o = ((y + R) * W + x + R) * 4; for (const n of ['albedo', 'geo', 'mat'] as const) s[n].data.set(f.surface[n].data.subarray(i, i + 4), o); }
  return { surface: s, ax: R, ay: R };
}
/** Une toile d'araignée, d'un chapeau à celui d'à côté, `w` px plus loin et `d` px plus bas : accrochée haut d'un côté, elle s'ouvre en éventail et pend de travers ; des fils, et des barreaux qui les relient. Ancrée au premier chapeau. */
export function toileEntre(w: number, d: number): Frame {
  const h = Math.ceil(Math.abs(d) + w * .7 + 6), s = vide(w + 1, h), y0 = d < 0 ? -d : 0, L = [[1, .06, 0], [1, .16, 4], [.72, .3, 9], [.4, .34, 13]] as const, y = (x: number, n: number) => { const [l, c, b] = L[n]!, u = x / (w * l); return y0 + d * u + b * u + c * w * 4 * u * (1 - u) * (1 - .35 * u); }, trait = (x: number, Y: number, c: number) => met(s, x, Math.round(Y), fois([170, 164, 186], c), 0, .7, 30, .05 * c);
  for (const n of [0, 1, 2, 3]) for (let x = 0; x <= w * L[n]![0]; x++) trait(x, y(x, n), n ? .8 : 1);
  for (const u of [.16, .3, .46, .64]) for (const n of [0, 1, 2]) { if (u > L[n + 1]![0] - .04) continue; const x = w * u, a = y(x, n), b = y(x, n + 1); for (let k = 0; k <= 1; k += 1 / Math.max(1, b - a)) trait(Math.round(x - 1.6 * Math.sin(k * Math.PI)), a + (b - a) * k, .6); }
  return { surface: s, ax: 0, ay: y0 };
}
