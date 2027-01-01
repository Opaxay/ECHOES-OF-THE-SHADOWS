/** LE TEMPS DES GESTES : rien ne part ni ne s'arrête d'un coup, et ce qui pend arrive après. Tout se dit en secondes. */
type Courbe = (s: number) => number;
const mod = (s: number, T: number) => ((s % T) + T) % T;
/**
 * Une valeur le long d'une boucle de `T` secondes, donnée à quelques instants ; entre deux, une courbe sans à-coup, qui ne dépasse pas ce qu'on lui a dit. `T` nul : un geste, tenu avant et après.
 */
export function piste(T: number, cles: readonly (readonly [number, number])[]): Courbe {
  const n = cles.length, at = (i: number): [number, number] => { if (!T) return [cles[Math.max(0, Math.min(n - 1, i))]![0], cles[Math.max(0, Math.min(n - 1, i))]![1]]; const k = Math.floor(i / n); return [cles[i - k * n]![0] + k * T, cles[i - k * n]![1]]; };
  const pente = (i: number) => { const [a, u] = at(i - 1), [b, v] = at(i), [c, w] = at(i + 1); if (a === b || b === c) return 0; const p = (v - u) / (b - a), q = (w - v) / (c - b); return p * q <= 0 ? 0 : 2 * p * q / (p + q); };
  return s => {
    if (T) { s = mod(s, T); if (s < cles[0]![0]) s += T; } else if (s <= cles[0]![0]) return cles[0]![1]; else if (s >= cles[n - 1]![0]) return cles[n - 1]![1];
    let i = 0; while (i + 1 < n && s >= cles[i + 1]![0]) i++; const [a, u] = at(i), [b, v] = at(i + 1), h = b - a || 1, t = (s - a) / h, t2 = t * t, t3 = t2 * t; return (2 * t3 - 3 * t2 + 1) * u + (t3 - 2 * t2 + t) * h * pente(i) + (3 * t2 - 2 * t3) * v + (t3 - t2) * h * pente(i + 1);
  };
}
/** Ce qui est attaché par un ressort : il suit `f` en retard, dépasse, et se calme. `hz` : sa raideur ; `amorti` : 1, il ne dépasse pas ; .3, il balance. `T` : la boucle, ou (`geste`) la durée, parti du repos. */
export function ressort(f: Courbe, T: number, hz: number, amorti: number, geste = false): Courbe {
  const PAS = 480, n = Math.round(T * PAS), w = hz * Math.PI * 2, h = 1 / PAS, v = new Float64Array(n + 1); let x = f(0), e = 0;
  for (let tour = geste ? 1 : Math.max(2, Math.ceil(3 / (amorti * w * T)) + 1); tour > 0; tour--) for (let i = 0; i <= n; i++) { v[i] = x; if (i === n) break; e += (w * w * (f(i * h) - x) - 2 * amorti * w * e) * h; x += e * h; }
  return s => { const q = geste ? Math.max(0, Math.min(T, s)) * PAS : mod(s, T) * PAS, i = Math.min(n - 1, Math.floor(q)), t = q - i; return v[i]! + (v[i + 1]! - v[i]!) * t; };
}
/** ce que `f` avance en une seconde, à l'instant `s` */
export const allure = (f: Courbe, s: number) => (f(s + .01) - f(s - .01)) / .02;
