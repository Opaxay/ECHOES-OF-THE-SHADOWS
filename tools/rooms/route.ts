/** Peintre de LA ROUTE. Cotes : src/levels/route.room.ts. Pinceaux communs : plaine.ts. Quatre plis peints dans une seule image ; au-dessus de chaque crête le décor est percé, et l'on y voit le ciel. */
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { BATTANT, CHOSES_AU_SOL, chose, crete, foyer, LARGE, PASSANTS, type Pli, PLIS, pli, rives, TAILLE, VIVANTS as V } from '../../src/levels/route.room';
import type { Pixels } from '../../src/core/types';
import { Painter, type Rng, ramp, rng, savePng, saveSurface } from '../paint/kit';
import { BRUME, brins, ciel, debout, decouper, dedans, enMarche, herbe, lisere, lointain, MORTE, naitre, Nuit, pres } from './plaine';
import { Toile } from './dehors';
import { clamp01, fbm, noise, smooth } from './seuil.brushes';

const OUT = join(dirname(fileURLToPath(import.meta.url)), '../../public/art/rooms');
const BOIS = ramp('140c1c 24141f 3a2026 54302c 744634 98643e'), TOILE = ramp('1c1226 34203a 54344a 7a5054 a87a62 cca47a'), ROC = ramp('120c22 1e1634 30223f 48304a 684858 9a705c'), FER = ramp('100c1a 1e1a2c 343044 565064');

/** Ce qui se dresse : son dessin, vu de face, `null` là où il n'y a rien. (u depuis l'axe, z depuis le sol) */
type Dessin = (u: number, z: number) => readonly [typeof BOIS, number] | null;
const roue = (cx: number, cz: number, r: number, n: number, dep = .2): Dessin => (u, z) => { const x = u - cx, y = z - cz, d = Math.hypot(x, y); if (d > r) return null; if (d > r - 3.2) return [BOIS, d > r - 1.2 ? .55 : .4]; if (d < 3.6) return [FER, .7]; const a = ((Math.atan2(y, x) + dep) / (Math.PI * 2) * n % 1 + 1) % 1, e = Math.min(a, 1 - a) * Math.PI * 2 / n * d; return e < 1.2 ? [BOIS, .45] : null; };
const DESSINS: Record<typeof CHOSES_AU_SOL[number]['id'], Dessin> = {
  // une charrette dételée, haute de tout ce qu'une maison peut tenir sous une bâche nouée
  charrette: (u, z) => {
    const r = roue(-24, 15, 15, 8)(u, z) ?? roue(26, 15, 15, 8, .5)(u, z); if (r) return r;
    if (z >= 17 && z < 27 && Math.abs(u) < 44) return [BOIS, .34 + (z % 5 === 0 ? -.2 : 0) + (noise(u * .4, z * .1, 4) - .5) * .3 + (z > 25 ? .2 : 0)];
    const haut = 27 + 32 * Math.sqrt(Math.max(0, 1 - (u / 43) ** 4)) + 3 * Math.sin(u * .22) ; if (z >= 27 && z < haut && Math.abs(u) < 42) { const pli2 = Math.sin(u * .34 + z * .06 + 2 * Math.sin(z * .09)), corde = Math.abs(((u + z * .35) % 26 + 26) % 26 - 13) < .8 || Math.abs(((u - z * .35) % 26 + 26) % 26 - 13) < .8; return [TOILE, corde ? .1 : .34 + pli2 * .13 + (z - 27) / 90 + (noise(u * .2, z * .2, 8) - .5) * .14]; }
    if (z < 17 && z > 13 && Math.abs(u) < 40) return [FER, .5]; return null;
  },
  borne: (u, z) => { const w = z < 32 ? 14.5 - (z > 3 ? 1.5 : 0) : 13 * Math.sqrt(Math.max(0, 1 - ((z - 32) / 14) ** 2)); if (Math.abs(u) > w) return null; const soleil = Math.hypot(u, z - 29), rayon = soleil > 6 && soleil < 9.5 && Math.abs(Math.sin(Math.atan2(z - 29, u) * 4)) > .8; return [ROC, .36 + (fbm(u * .12, z * .12, 5) - .5) * .5 + (soleil < 4.4 || rayon ? .28 : 0) + (z < 4 ? -.12 : 0)]; },
  // un drap tendu sur deux piquets : quelqu'un s'est reposé là
  tente: (u, z) => { if (z >= 66) return null; if ((Math.abs(u - 40) < 1.6 || Math.abs(u + 40) < 1.6) && z < 66) return [BOIS, .6]; const h = 62 - 5 * Math.sin((u + 40) / 80 * Math.PI) + Math.sin(u * .5), b = 2 + 1.5 * Math.sin(u * .3) + Math.max(0, 3 * Math.sin(u * .11)); if (Math.abs(u) > 40 || z > h || z < b) return null; const p = Math.sin(u * .28 + Math.sin(z * .05) * 1.4); return [TOILE, .42 + p * .16 + (z > h - 3 ? .2 : 0) + (noise(u * .12, z * .12, 12) - .5) * .16 + (Math.abs(z - 20) < 1 || Math.abs(z - 15) < 1 ? -.16 : 0)]; },
  malles: (u, z) => { const m = (x0: number, x1: number, z0: number, z1: number, s: number) => { if (u < x0 || u >= x1 || z < z0 || z >= z1) return null; const c = (x0 + x1) / 2, bord = u < x0 + 1 || u >= x1 - 1 || z < z0 + 1; return (Math.abs(Math.abs(u - c) - (x1 - x0) * .28) < 1.4 || Math.abs(z - (z0 + (z1 - z0) * .62)) < .8 ? [FER, .85] : Math.hypot(u - c, z - (z0 + (z1 - z0) * .55)) < 2.4 ? [FER, 1] : [BOIS, (bord ? .15 : .42) + (noise(u * .1, z * .6, s) - .5) * .3 + (z > z1 - 3 ? .2 : 0)]) as readonly [typeof BOIS, number]; }; return m(-28, 26, 0, 20, 2) ?? m(-22, 28, 20, 38, 3) ?? m(-18, 14, 38, 52, 4); },
  roue: (u, z) => roue(0, 27, 27, 10, .1)(u, z) ?? (Math.abs(u) < 26 && z < 56 && Math.hypot(u, z - 27) < 26 ? [TOILE, .22 + .1 * Math.sin(u * .5)] : null) ?? (Math.abs(u - 6) < 2 && z < 56 ? [BOIS, .5] : null),
  tronc: () => null,
};

/** L'arbre mort : un tronc nu, des branches qui s'écartent toutes du soleil ; [x0, z0, x1, z1, épaisseur]. */
export const ARBRE: readonly (readonly [number, number, number, number, number])[] = (() => {
  const l: [number, number, number, number, number][] = [], R = rng(64), br = (x: number, z: number, a: number, len: number, w: number, n: number) => { const x1 = x + Math.cos(a) * len, z1 = z + Math.sin(a) * len; l.push([x, z, x1, z1, w]); if (n <= 0) return; const c = n > 2 ? 2 : R.int(1, 2); for (let i = 0; i < c; i++) br(x1, z1, a + (i ? 1 : -1) * R.range(.25, .62), len * R.range(.55, .74), Math.max(.6, w * .6), n - 1); };
  l.push([0, 0, 1, 34, 7], [1, 34, -1, 70, 5.4], [-1, 70, 2, 92, 3.4]); br(1, 56, 2.45, 27, 2.7, 4); br(0, 64, .72, 30, 2.8, 4); br(2, 90, 1.85, 13, 2.2, 3); br(1, 82, .98, 19, 2.1, 3); br(-1, 40, 2.75, 19, 1.7, 2); return l;
})();
const surArbre = (u: number, z: number) => ARBRE.some(([a, b, c, d, w]) => { const l = (c - a) ** 2 + (d - b) ** 2, t = clamp01(((u - a) * (c - a) + (z - b) * (d - b)) / l); return Math.hypot(u - a - (c - a) * t, z - b - (d - b) * t) < w * (1 - .25 * t) + (z < 7 && w > 6 ? (7 - z) * .7 : 0); });
DESSINS.tronc = (u, z) => surArbre(u, z) ? [BOIS, .30 + (noise(u * .7, z * .06, 3) - .5) * .5 + (Math.sin(u * 1.1 + z * .05) > .6 ? -.14 : 0)] : null;

function dresser(d: Painter, x: number, y: number, h: number, g: number, f: Dessin) {
  for (let z = 0; z < h; z++) for (let u = -g; u <= g; u++) { const c = f(u, z); if (c) d.put(x + u, y - 1 - z, { ramp: c[0], dither: .5 }, clamp01(c[1]), 0, .1, z); }
  lisere(d, (i, j) => f(i - g, h - 1 - j) !== null, x - g, y - h, g * 2 + 1, h);
}
/** La faille : une falaise à contre-jour, et de la brume qui brûle tout au fond. */
function faille(d: Painter, p: Pli, R: Rng) {
  // vol : des bancs de brume vus de haut, longs et étagés ; ils s'éclairent en descendant vers nous
  const vol = (x: number, y: number) => fbm(x * .011 + .6 * noise(x * .02, y * .05, 90), y * .052, 91, 4);
  for (let x = p.x; x < p.x + p.w; x++) {
    const r = rives(p, x)!, mur = 25 + Math.round(6 * noise(x * .05, 1, 8) + 5 * noise(x * .19, 2, 8)), fin = Math.min(p.y + p.h, r.s);
    for (let y = r.n; y < fin; y++) {
      const z = y - r.n, q = clamp01((z - mur) / 40), v = vol(x, y);
      // la face de la falaise est à contre-jour : marquée comme un sol, pour que les ombres vivantes y passent, mais jamais au soleil
      if (z < mur) { const fente = noise(x * .3, z * .02, 7) > .78 ? -.16 : 0; d.put(x, y, { ramp: ROC, dither: .5 }, clamp01(.46 - z / mur * .34 + Math.sin(z * .7 + 3 * noise(x * .04, 0, 6)) * .1 + fente + (noise(x * .11, z * .13, 7) - .5) * .3 + (z < 2 ? .4 : 0)), 0, 1, 0); }
      else { const bord = v - vol(x, y + 2) > .012 ? .16 : 0; d.put(x, y, { ramp: BRUME, dither: .7, emit: .12 + .2 * q }, clamp01(-.12 + 1.05 * q ** .7 * .5 + 1.35 * (v - .34) + bord), 0, 1, 0); }
    }
    // la rive d'ici cache le reste : une lèvre d'herbe, et sa tranche noire
    if (r.s < p.y + p.h) { for (let k = 1; k < 4; k++) d.put(x, r.s - k, { ramp: ROC, dither: .4 }, .12 + .06 * k, 0, 1, 0); d.put(x, r.s, { ramp: MORTE }, 1, 0, 1, 0); if (R.chance(.36)) for (let k = 1; k < R.int(2, 6); k++) d.put(x, r.s - k, { ramp: MORTE }, .5 + k * .12, 0, 1, 0); }
  }
}
/** Le chemin : là où mille ans de pas ont fini par user l'herbe. */
const chemins = (p: Pli) => (x: number, y: number) => {
  const u = x - p.x, v = y - p.y, au = p.passe, t = clamp01((v - 126) / 200), c = p.id === 'start' ? au + (120 - au) * t ** 1.4 : p.id === 'champ' ? au + (90 - au) * smooth(0, 1, t * 1.25) : p.id === 'faille' ? au + (120 - au) * t ** 1.2 : au + (90 - au) * t ** 1.3, pente = p.id === 'champ' ? 34 : 24, l = pente + 34 * t + 14 * (fbm(x * .02, y * .03, 77) - .5) - Math.abs(u - c) * (.5 + .3 * (1 - t)); const k = clamp01(l / 16 + (noise(x * .35, y * .35, 71) - .5) * .9), o = Math.abs(Math.abs(u - c + 3 * noise(y * .05, 3, 5)) - pente * .42 - 4 * t); // les ornières des charrettes
  return o < 1.6 + t && noise(x * .06, y * .09, 73) > .3 ? Math.max(k, 1.2) : k;
};

export function peindreRoute() {
  const d = new Painter(LARGE.w, LARGE.h), nuit = new Nuit(LARGE.w, LARGE.h), gens = PASSANTS.map(q => { const p = pli(q.pli), decoupe = enMarche(decouper(naitre(q.kind, q.f, q.s, q.anim, q.t, { facing: q.face })), { talon: q.face, charge: q.charge }); return { ...q, x: q.x + p.x, y: q.y + p.y, p, decoupe }; });
  const dansPli = (p: Pli) => (x: number, y: number) => x >= p.x && x < p.x + p.w && y >= p.y && y < p.y + p.h;
  // 1. les ombres : ce qui se dresse, couché au sol
  for (const { id, h } of CHOSES_AU_SOL) { const c = chose(id), p = pli(c.pli), f = DESSINS[id]; nuit.couche(foyer(p), c.x, c.y, h, 74, (u, z) => f(u, z) !== null, dansPli(p)); }
  for (const g of gens) nuit.couche(foyer(g.p), g.x, g.y, g.decoupe.h, 60, dedans(g.decoupe), dansPli(g.p));
  // ceux qui bougeront laissent du vert sous leur ombre, et rien dans le masque
  const mobiles = [V.lampe1, V.banc1, V.lampe2, ...V.bancs].map((q, i) => { const p = i < 2 ? pli('faille') : pli('arbre'); return { q, p, e: i < 2 ? 1 : TAILLE, face: q === V.lampe2 ? -1 as const : 1 as const }; });
  for (const { q, p, e, face } of mobiles) { const c = decouper(naitre('marcheur', q.f, 1.25 * e, 'de_dos', 0, { facing: face })); nuit.couche(foyer(p), q.x, q.y, c.h, 30, dedans(c), dansPli(p), nuit.mobile); }
  V.portes.forEach((q, i) => { const b = BATTANT[i]!; nuit.couche(foyer(pli('champ')), q.x, q.y, b.z + b.h, 17, u => Math.abs(u) <= b.w / 2, undefined, nuit.mobile); });
  { const g = decouper(naitre('eteigneur', 0, 1.2, 'debout')); nuit.couche(foyer(pli('champ')), V.geant.x, V.geant.y, g.h, 40, dedans(g), dansPli(pli('champ')), nuit.mobile); }
  // 2. le sol
  for (const p of PLIS) {
    const haut = (x: number) => crete(p, x), R = rng(100 + p.graine), dans = (x: number, y: number) => { const r = rives(p, x | 0); return !r || y < r.n || y >= r.s; };
    herbe(d, p, foyer(p), haut, nuit, R, 200 + p.graine * 17, dans, chemins(p)); if (rives(p, p.x)) faille(d, p, R); brins(d, p.x, p.x + p.w, haut, R);
  }
  // 3. ce qui est debout, du fond vers nous
  const debouts = [...CHOSES_AU_SOL.map(q => { const c = chose(q.id); return { y: c.y, f: () => dresser(d, c.x, c.y, c.h, q.id === 'tronc' ? 74 : c.g + 1, DESSINS[q.id]) }; }), ...gens.map(g => ({ y: g.y, f: () => debout(d, g.decoupe, g.x, g.y) }))].sort((a, b) => a.y - b.y); for (const q of debouts) q.f();
  const falaise = (x: number, y: number) => { const p = PLIS.find(q => dansPli(q)(x, y)), r = p && rives(p, x); return !!r && y >= r.n && y < r.n + 27; };
  // 4. le masque du soleil : tout le sol qui n'est pas à l'ombre
  const m: Pixels = { w: LARGE.w, h: LARGE.h, data: new Uint8ClampedArray(LARGE.w * LARGE.h * 4) }; for (let i = 0; i < LARGE.w * LARGE.h; i++) { m.data[i * 4 + 3] = 255; if (d.s.albedo.data[i * 4 + 3] && !nuit.m[i] && !falaise(i % LARGE.w, Math.floor(i / LARGE.w))) m.data[i * 4] = 255; }
  return { d, m };
}
/** Les lointains, un écran par pli. */
export function peindreLoin() {
  const n = PLIS.length, c = new Toile(480 * n, 270), l = new Toile(520 * n, 270), q = new Toile(640 * n, 270);
  PLIS.forEach((p, i) => { ciel(c, 480 * i, 480, p.k, p.graine); lointain(l, 520 * i, 520, 260, 101, p.k, rng(300 + p.graine), p.graine); const R = rng(400 + p.graine), gens = Array.from({ length: 34 - i * 4 }, () => [Math.round(320 + (R() - .5) * (R.chance(.5) ? 200 : 620)), R.int(11, 19)] as const).filter(([x]) => x > 6 && x < 634); pres(q, 640 * i, 640, 320, 118, p.k, R, p.graine, gens); });
  return { c, l, q };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const { d, m } = peindreRoute(), { c, l, q } = peindreLoin(); saveSurface(d.s, join(OUT, 'route')); savePng(m, join(OUT, 'route.sun.png'));
  savePng(c, join(OUT, 'route.ciel.png')); savePng(l, join(OUT, 'route.loin.png')); savePng(q, join(OUT, 'route.pres.png'));
}
