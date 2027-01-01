/**
 * CE QUI BOUGE SUR LA FRESQUE : des suites de poses, soixante par seconde. D'une pose à l'autre presque rien ne change, alors une suite ne garde que cela : la première pose, puis les pixels qui changent.
 * Chaque changement se fait et se défait par la même opération : une suite se joue dans les deux sens, et une boucle se referme. Écrit par tools/fresque/cuire.ts, relu par le jeu.
 */
/** Où une suite se pose dans le pan, sa taille, combien de poses, et si la dernière rejoint la première. */
export type Cadrage = [x: number, y: number, w: number, h: number, poses: number, boucle: 0 | 1];
export interface Suite { x: number; y: number; w: number; h: number; n: number; boucle: boolean; /** où commence chaque pas, de rien à la première pose, puis de chacune à la suivante */ debut: Uint32Array; /** le pixel, et ce qui bascule : pigment et relief, éclat */ ou: Uint16Array; c: Uint8Array; g: Uint8Array }
/** octets de chaque filet : combien de pixels à chaque pas ; d'un pixel au suivant ; les pigments ; les éclats */
export type Filets = [number, number, number, number];
const SAUT = 255, estOr = (v: number) => (v & 31) >= 24;

export function relire(o: Uint8Array, filets: Filets, cadres: Cadrage[]): Suite[] {
  let a = 0, b = filets[0], c = b + filets[1], d = c + filets[2];
  return cadres.map(([x, y, w, h, n, boucle]) => {
    const pas = n + boucle, debut = new Uint32Array(pas + 1); for (let k = 0; k < pas; k++, a += 2) debut[k + 1] = debut[k]! + o[a]! + o[a + 1]! * 256;
    const t = debut[pas]!, s: Suite = { x, y, w, h, n, boucle: !!boucle, debut, ou: new Uint16Array(t), c: new Uint8Array(t), g: new Uint8Array(t) }, C = new Uint8Array(w * h), G = new Uint8Array(w * h);
    for (let k = 0, q = 0; k < pas; k++) for (let i = -1; q < debut[k + 1]!; q++) { let e = o[b++]!; i++; while (e === SAUT) { i += SAUT; e = o[b++]!; } i += e; const v = o[c++]!, g = estOr(v) ? o[d++]! : 0; s.ou[q] = i; s.c[q] = C[i]! ^ v; s.g[q] = G[i]! ^ g; C[i] = v; G[i] = g; }
    return s;
  });
}
/** L'inverse, pour l'outil : `poses` toutes de la taille du cadre. */
export function ecrire(suites: { cadre: Cadrage; poses: { c: Uint8Array; g: Uint8Array }[] }[]): { octets: Uint8Array; filets: Filets } {
  const F: number[][] = [[], [], [], []];
  for (const { cadre: [, , w, h, n, boucle], poses } of suites) { let C = new Uint8Array(w * h), G = new Uint8Array(w * h); for (let k = 0; k < n + boucle; k++) { const p = poses[k % n]!; let m = 0, av = -1; for (let i = 0; i < w * h; i++) { const v = p.c[i]!, g = estOr(v) ? p.g[i]! : 0; if (v === C[i] && g === G[i]) continue; let e = i - av - 1; while (e >= SAUT) { F[1]!.push(SAUT); e -= SAUT; } F[1]!.push(e); av = i; F[2]!.push(v); if (estOr(v)) F[3]!.push(g); m++; } if (m > 65535) throw new Error('trop de pixels en un pas'); F[0]!.push(m & 255, m >> 8); C = Uint8Array.from(p.c); G = Uint8Array.from(p.g, (g, i) => estOr(p.c[i]!) ? g : 0); } }
  return { octets: Uint8Array.from(F.flat()), filets: F.map(f => f.length) as Filets };
}

/** Une suite en train de se jouer : la pose où elle en est, pixel par pixel. */
export class Lecture {
  readonly c: Uint8Array; readonly g: Uint8Array; private en = -1;
  constructor(readonly s: Suite) { this.c = new Uint8Array(s.w * s.h); this.g = new Uint8Array(s.w * s.h); }
  private pas(k: number): boolean { const { debut, ou, c, g } = this.s, a = debut[k]!, b = debut[k + 1]!; for (let q = a; q < b; q++) { const i = ou[q]!; this.c[i] = this.c[i]! ^ c[q]!; this.g[i] = this.g[i]! ^ g[q]!; } return b > a; }
  /** va à la pose `k`, par le plus court ; vrai si quelque chose a changé */
  va(k: number): boolean {
    const { n, boucle } = this.s; let vu = false; if (this.en < 0) { vu = this.pas(0); this.en = 0; }
    let d = k - this.en; if (boucle && Math.abs(d) > n / 2) d -= Math.sign(d) * n;
    for (; d > 0; d--) { vu = this.pas(++this.en) || vu; if (this.en === n) this.en = 0; }
    for (; d < 0; d++) { if (this.en === 0) this.en = n; vu = this.pas(this.en--) || vu; } return vu;
  }
}
