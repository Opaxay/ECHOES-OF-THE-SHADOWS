/** UNE SUITE DE POSES, de la peinture à ce que le jeu relit : chaque image retrouve les touches de la précédente, et aucun pixel ne clignote tout seul. */
import type { Cadrage } from '../../src/ui/fresque.suite';
import type { Partie } from './scene';
import { Toile } from './toile';

export interface Image { c: Uint8Array; g: Uint8Array }
export interface Peinte { w: number; h: number; ips: number; boucle: boolean; images: Image[] }
/** poses d'une partie ; refuse une durée qui ne tombe pas juste */
export const compte = (p: Partie) => { const n = p.duree * (p.ips ?? 60); if (Math.abs(n - Math.round(n)) > 1e-6) throw new Error(`${p.nom} : ${n} poses`); return Math.max(1, Math.round(n)); };
const brute = (t: Toile): Image => { const c = new Uint8Array(t.c.length), g = new Uint8Array(t.c.length); for (let i = 0; i < c.length; i++) { const v = t.c[i]!; c[i] = v ? v | t.r[i]! << 5 : 0; g[i] = v >= 24 ? t.g[i]! : 0; } return { c, g }; };

export function peindre(p: Partie, w?: number, h?: number, apres?: (t: Toile) => void): Peinte {
  const n = compte(p), ips = p.ips ?? 60, boucle = !p.geste && n > 1, images: Image[] = []; let avant: Toile | null = null;
  const image = (k: number) => { const t: Toile = new Toile(w, h); t.avant = avant; t.vivant = n > 1; p.dessine(t, k / ips); apres?.(t); if (avant) { avant.avant = null; avant.formes = []; } avant = t; return brute(t); };
  for (let k = 0; k < n; k++) images.push(image(k));
  // une boucle se souvient de sa fin : on la reprend au début, jusqu'à ce que ses touches retombent sur celles du premier tour
  if (boucle) for (let k = 0, pareilles = 0; k < n && pareilles < 4; k++) { const q = image(k); pareilles = Buffer.compare(q.c, images[k]!.c) ? 0 : pareilles + 1; images[k] = q; }
  const z = new Toile(w, h); calmer(images, z.w, z.h, boucle, Math.round(ips * .1)); return { w: z.w, h: z.h, ips, boucle, images };
}
/** Un pixel qui change et revient aussitôt, seul de son avis et de sa couleur : il n'a rien à dire. Ce qui passe vraiment, même un trait fin, change avec ses voisins. */
export function calmer(L: Image[], w: number, h: number, boucle: boolean, court: number, seuls = 2) {
  const n = L.length; if (n < 3) return; const at = (k: number) => L[((k % n) + n) % n]!, change = new Uint8Array(w * h);
  for (let tour = 0; tour < 2; tour++) for (let a = boucle ? 0 : 1; a < n; a++) {
    const A = at(a - 1).c, B = at(a).c, qui: number[] = []; for (let i = 0; i < w * h; i++) if (A[i] !== B[i]) { change[i] = 1; qui.push(i); }
    for (const i of qui) {
      let b = 1; while (b <= court && at(a + b).c[i] !== A[i]) b++; if (b > court || (!boucle && a + b >= n)) continue;
      const x = i % w; let v = 0, pareils = 0; for (const [dx, dy] of [[-1, -1], [0, -1], [1, -1], [-1, 0], [1, 0], [-1, 1], [0, 1], [1, 1]] as const) { const j = i + dy * w + dx; if (x + dx >= 0 && x + dx < w && j >= 0 && j < w * h ) { if (change[j]) v++; if (B[j] === B[i]) pareils++; } }
      if (v <= seuls && pareils < 2) for (let k = 0; k < b; k++) { at(a + k).c[i] = A[i]!; at(a + k).g[i] = at(a - 1).g[i]!; }
    }
    for (const i of qui) change[i] = 0;
  }
}
/** ne garde que le cadre où il se passe quelque chose */
export function cadrer({ w, h, boucle, images }: Peinte): { cadre: Cadrage; poses: Image[] } {
  let x0 = w, y0 = h, x1 = 0, y1 = 0; for (const { c } of images) for (let y = 0, i = 0; y < h; y++) for (let x = 0; x < w; x++, i++) if (c[i]) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; } if (x1 < x0) x0 = y0 = x1 = y1 = 0;
  const W = x1 - x0 + 1, H = y1 - y0 + 1, coupe = (a: Uint8Array) => { const o = new Uint8Array(W * H); for (let y = 0; y < H; y++) o.set(a.subarray((y + y0) * w + x0, (y + y0) * w + x0 + W), y * W); return o; };
  return { cadre: [x0, y0, W, H, images.length, boucle ? 1 : 0], poses: images.map(p => ({ c: coupe(p.c), g: coupe(p.g) })) };
}
