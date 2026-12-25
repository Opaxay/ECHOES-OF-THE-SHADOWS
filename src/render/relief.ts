/**
 * LE RELIEF DU DÉCOR PEINT, vu de dessus : pour chaque point du sol, de quelle hauteur à quelle hauteur l'image y dresse quelque chose. C'est ce qui permet à une lampe de faire tourner
 * l'ombre de centaines de tas ou d'une ville entière, sans un bloc à déclarer. Pyramide de min et de max : un rayon saute d'un coup les grands vides.
 */
export interface TallMap { w: number; h: number; z: Uint8Array }
export interface Relief { w: number; h: number; /** par étage : (bas, haut) entrelacés ; haut = 0 : rien */ levels: Uint8Array[] }
export const RELIEF_LEVELS = 6;
/** Ce qui touche le sol est peint par devant seulement : on lui suppose un peu d'épaisseur, jamais plus que ce qu'il cache lui-même. */
const DEPTH = 8, GROUND = 3;

export function reliefOf(t: TallMap): Relief {
  const cell = 1 << (RELIEF_LEVELS - 1), w = Math.ceil(t.w / cell) * cell, h = Math.ceil(t.h / cell) * cell, base = new Uint8Array(w * h * 2);
  for (let i = 0; i < base.length; i += 2) base[i] = 255;
  const add = (o: number, lo: number, hi: number) => { if (lo < base[o]!) base[o] = lo; if (hi > base[o + 1]!) base[o + 1] = hi; };
  for (let y = 0; y < t.h; y++) for (let x = 0; x < t.w; x++) { const z = t.z[y * t.w + x]!, Y = y + z; if (z >= 2 && Y < h) add((Y * w + x) * 2, z, z); }
  for (let y = 1; y < h; y++) for (let x = 0; x < w; x++) { const o = (y * w + x) * 2, lo = base[o]!, hi = base[o + 1]!; if (hi && lo <= GROUND) for (let k = Math.min(DEPTH, hi, y); k >= 0; k--) add(o - k * w * 2, 0, hi); }
  const levels = [base];
  for (let n = 1, W = w, H = h; n < RELIEF_LEVELS; n++) {
    const up = levels[n - 1]!, W2 = W >> 1, H2 = H >> 1, out = new Uint8Array(W2 * H2 * 2);
    for (let y = 0; y < H2; y++) for (let x = 0; x < W2; x++) { const a = (y * 2 * W + x * 2) * 2, b = a + W * 2, o = (y * W2 + x) * 2; out[o] = Math.min(up[a]!, up[a + 2]!, up[b]!, up[b + 2]!); out[o + 1] = Math.max(up[a + 1]!, up[a + 3]!, up[b + 1]!, up[b + 3]!); }
    levels.push(out); W = W2; H = H2;
  }
  return { w, h, levels };
}
export function reliefTexture(gl: WebGL2RenderingContext, r: Relief): WebGLTexture {
  const t = gl.createTexture()!; gl.bindTexture(gl.TEXTURE_2D, t); gl.texStorage2D(gl.TEXTURE_2D, RELIEF_LEVELS, gl.RG8, r.w, r.h); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
  r.levels.forEach((d, n) => { gl.texSubImage2D(gl.TEXTURE_2D, n, 0, 0, r.w >> n, r.h >> n, gl.RG, gl.UNSIGNED_BYTE, d); }); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST_MIPMAP_NEAREST); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST); return t;
}
