/**
 * DÉCOR DE LA FONDERIE. `npx tsx tools/rooms/fonderie.ts` écrit public/art/rooms/fonderie.{albedo,geo,mat,sun}.png et ses pièces mobiles.
 * Les cotes viennent de src/levels/fonderie.room.ts ; les règles du trait sont en tête de fonderie.brushes.ts.
 */
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { outilsPoses } from '../chars/gardiens_forge';
import { rng, savePng, saveSurface } from '../paint/kit';
import { FONDERIE, FONDERIE_GEO as G, FONDERIE_SPRITES as S, dansMoule } from '../../src/levels/fonderie.room';
import { Atelier, CENDRE, M, SUIE, VERDIGRIS, appareil, clamp01, dallage, fbm, hash, metal, noise, seg, smooth, tram } from './fonderie.brushes';
import { derriere, murs, profil } from './fonderie.murs';

const OUT = join(dirname(fileURLToPath(import.meta.url)), '../../public/art/rooms'), W = G.wallY, Q = G.moule, TAU = Math.PI * 2;

// ───────────── SOL ─────────────
/** Échelle du contour du moule qui passe par (x, y) : 1 au bord, moins dedans. */
const cache = new Map<number, number>();
function anneau(x: number, y: number): number {
  const key = Math.round(x) * 2048 + Math.round(y), old = cache.get(key); if (old !== undefined) return old;
  const dx = x - Q.cx, dy = y - Q.yc; let a = .02, b = 4; for (let i = 0; i < 16; i++) { const s = (a + b) / 2; if (dansMoule(Q.cx + dx / s, Q.yc + dy / s)) b = s; else a = s; }
  cache.set(key, b); return b;
}
/** Terre à mouler : l'aire de coulée, au sud-ouest ; bord irrégulier sur les dalles. */
const terre = (x: number, y: number) => y > 334 + (fbm(x * .03, 2, 7) - .5) * 26 + smooth(300, 180, x) * -30 && x < 566 + (fbm(y * .05, 9, 3) - .5) * 40 && y > 262;
const rigole = (x: number, y: number) => { let d = 1e9; for (let i = 1; i < G.rigole.length; i++) { const a = G.rigole[i - 1]!, b = G.rigole[i]!; d = Math.min(d, seg(x, y, [a.x, a.y], [b.x, b.y])); } return d; };

function sol(p: Atelier) {
  const R = rng(3107), rails = [G.rails.etroite, G.rails.large];
  for (const b of dallage({ x: 0, y: W, w: G.w, h: G.h - W }, R, 13, 11)) {
    const t0 = .47 + R.range(-.1, .1), a = R.range(0, TAU), tx = Math.cos(a) * .3, ty = Math.sin(a) * .1, nz = Math.sqrt(1 - tx * tx) - Math.abs(ty), sd = R.int(0, 9999), casse = R.chance(.16), chaud = R.chance(.3);
    for (let j = 0; j < b.h; j++) for (let i = 0; i < b.w; i++) {
      const x = b.x + i, y = b.y + j, coin = (i < 3 || i > b.w - 3) && (j < 2 || j > b.h - 3) && hash(x >> 1, y >> 1, sd) > .55, chemin = Math.exp(-(((y - 236) / 40) ** 2)) * .07 + Math.exp(-(((x - Q.cx) / 70) ** 2)) * .06;
      let t = t0 + chemin + (fbm(x * .07, y * .12, sd) - .5) * .4 + (hash(x, y, sd) > .955 ? -.13 : 0) + (i / b.w - .5) * tx * .16;
      if (j === b.h - 1 || i === b.w - 1 || coin) t = .1 + noise(x * .25, y * .25, 8) * .12; else if (j === 0) t += .16; else if (i === 0) t += .1; else if (j === b.h - 2) t -= .12;
      if (casse && Math.abs(i - b.w * .5 - (noise(j * .3, sd, 2) - .5) * 14) < .8) t = .14;
      const use = noise(x * .02, y * .03, 15); p.put(x, y, { ...(chaud ? M.dalleChaude : M.dalle), wet: use > .62 ? .3 : 0 }, t - (use > .62 ? .05 : 0), tx, nz, 0);
    }
  }
  // voies : traverses, puis rails
  for (const k of rails) for (const s of k === G.rails.etroite ? [0] : [-1, 1]) {
    const x0 = Q.cx + s * k, large = s === 0 ? 27 : 11, fin = (x: number) => { let y = W + 60; while (!dansMoule(x, y + 1)) y++; return y; };
    for (let y = W + 6; y < fin(x0) - 14; y += s === 0 ? 13 : 19) { const w = large + R.int(-2, 2); p.flat(0, x0 - w, x0 + w, y, y + (s === 0 ? 6 : 7), s === 0 ? M.bois : M.pierre, (x, q) => ({ t: .34 + (fbm(x * .06, q * .8, y) - .5) * .5 + (q === y ? .2 : q === y + (s === 0 ? 5 : 6) ? -.22 : 0) - (x === x0 - w || x === x0 + w - 1 ? .16 : 0), nz: q === y + (s === 0 ? 5 : 6) ? .45 : 1 })); }
    for (const q of s === 0 ? [-1, 1] : [0]) { const c = x0 + q * k * (s === 0 ? 1 : 0), end = fin(c) - 8; for (let y = W; y < end; y++) for (let i = -2; i <= 2; i++) p.put(c + i, y, i === 2 || i === -2 ? M.fer : { ...M.fer, wet: .4 }, i === -2 ? .5 : i === 2 ? .08 : i === -1 ? .95 : .7 - (noise(y * .3, c, 3) > .7 ? .2 : 0), i === -2 ? -.75 : i === 2 ? .75 : 0, i === 2 || i === -2 ? .5 : 1, 0); p.shade(c + 3, end, .6); for (let i = -4; i <= 4; i++) for (let j = 0; j < 3; j++) p.put(c + i, end + j, M.fer, j === 0 ? .8 : .3, 0, j === 0 ? .9 : .1, 0); }
  }
  epure(p); adieu(p); flaque(p);
  // aire de terre : ratissée en longues vagues, piétinée
  for (let y = 260; y < G.h; y++) for (let x = 0; x < 600; x++) {
    if (!terre(x, y)) { if (terre(x, y + 3) && tram(x, y, .5)) p.shade(x, y, .6); continue; }
    const v = Math.sin(y * .9 + fbm(x * .012, y * .03, 4) * 22), n = fbm(x * .09, y * .13, 23), bord = !terre(x, y - 1) || !terre(x + 1, y) || !terre(x - 1, y);
    p.put(x, y, M.sable, bord ? .62 : .36 + (n - .5) * .42 + v * .05 + (hash(x, y, 9) > .97 ? .2 : 0), bord ? 0 : (noise(x * .08, y * .1, 14) - .5) * .2, bord ? .45 : .98, 0);
  }
}

/** L'aire à tracer : la coupe d'une cloche, à la taille vraie, gravée dans les dalles. À côté, la même, toute petite. */
function epure(p: Atelier) {
  const trait = (x: number, y: number, k: number) => { x = Math.round(x); y = Math.round(y); if (noise(x * .13, y * .13, 51) < .22 || p.zAt(x, y) > 0) return; p.put(x, y, M.chaux, .56 + k * .36, 0, .55, 0); p.shade(x, y + 1, .72); };
  const ligne = (x0: number, y0: number, x1: number, y1: number, k: number, pas = 0) => { const n = Math.ceil(Math.hypot(x1 - x0, y1 - y0) * 1.2); for (let i = 0; i <= n; i++) if (!pas || i % pas < pas * .6) trait(x0 + (x1 - x0) * i / n, y0 + (y1 - y0) * i / n, k); };
  const coupe = (cx: number, bas: number, h: number, k: number) => { for (const s of [-1, 1]) { let q = profil(0) * h, z0 = 0; for (let z = 1; z <= h; z++) { const r = profil(z / h) * h; ligne(cx + s * q, bas - z0, cx + s * r, bas - z, k); q = r; z0 = z; } } ligne(cx - profil(0) * h, bas, cx + profil(0) * h, bas, k); };
  const cx = 330, bas = 322, h = 92; coupe(cx, bas, h, 1); coupe(cx, bas, h * .9, .35); ligne(cx, bas - h - 10, cx, bas + 8, .5, 7);
  for (let a = 200; a < 340; a += .5) { const c = Math.cos(a * TAU / 360), s = Math.sin(a * TAU / 360); trait(cx + c * 118, bas + s * 118, .1); }
  for (const z of [.12, .45, .82]) ligne(cx - h * .62, bas - z * h, cx + h * .62, bas - z * h, .15, 5);
  coupe(442, bas, 24, 1); ligne(442, bas - 32, 442, bas + 5, .4, 5);
}
/** Là où tombe l'autre goutte : une flaque dans le creux d'une dalle. */
function flaque(p: Atelier) {
  const f = G.goutte2; for (let y = f.y - 9; y <= f.y + 9; y++) for (let x = f.x - 19; x <= f.x + 19; x++) {
    const d = Math.hypot((x - f.x) / 16, (y - f.y) / 6.6) + (fbm(x * .12, y * .2, 41) - .5) * .5; if (d > 1.12) continue;
    if (d > 1) { p.shade(x, y, .7); continue; } p.put(x, y, { ...M.dalle, wet: 1 }, d > .86 ? .62 : .2 + (Math.sin(d * 21) > .8 ? .16 : 0) + noise(x * .2, y * .4, 6) * .08, 0, .9, 0);
  }
}
/** La place des adieux : une dalle polie par les genoux, un petit rond brûlé. */
function adieu(p: Atelier) {
  const { tas, lampe } = G.adieu;
  for (let y = tas.y - 16; y < tas.y + 18; y++) for (let x = tas.x - 40; x < tas.x + 40; x++) { const d = Math.hypot((x - tas.x) / 38, (y - tas.y) / 15) + (fbm(x * .1, y * .1, 4) - .5) * .4; if (d < 1 && y > W + 1 && tram(x, y, (1 - d) * 1.4)) p.tint(x, y, CENDRE, .2); }
  for (let y = lampe.y - 6; y <= lampe.y + 6; y++) for (let x = lampe.x - 9; x <= lampe.x + 9; x++) { const d = Math.hypot((x - lampe.x) / 8, (y - lampe.y) / 5); if (d > .62 && d < 1 && noise(x * .5, y * .5, 7) > .25) p.shade(x, y, .52); else if (d <= .62) p.tint(x, y, CENDRE, .16); }
}

// ───────────── MOULE ─────────────
/** Coupe de la fosse, du bord vers le fond : [échelle du contour, profondeur du haut, profondeur du bas]. Les filets sont ceux d'une cloche. */
const FOSSE: [number, number, number][] = [[1, 0, 11], [.972, 11, 14], [.956, 14, 17], [.94, 17, 20], [.925, 20, 35], [.908, 35, 38], [.893, 38, 41], [.868, 41, 53]];
const FOND = 53;
const ROBE = FONDERIE.spawn.robe!;
const JOUR = { x: Q.cx + (Q.jour.x - Q.cx) * .868, y: Q.yc + (Q.jour.y - Q.yc) * .868 + FOND, rx: Q.jour.rx * .868, ry: Q.jour.ry * .868 };
/** Frise en creux : une foule de gens tout petits, en marche vers l'est. Une lettre par personne. */
const GENS = [['.x..', 'xxx.', '.x..', 'xxx.', 'xxx.', 'xxx.', '.x..', 'x.x.', 'x.x.'], ['....', '.x..', '.x..', 'xxxx', '.xx.', '.xx.', '.xx.', '.x.x', '.x.x'], ['....', '....', '.x..', '.x..', 'xx..', '.x..', '.xx.', 'xxx.', 'xxx.'], ['....', '....', '....', '.x..', '.x..', 'xxx.', '.x..', 'x.x.', '....']];
function moule(p: Atelier) {
  const ang = (x: number, y: number) => Math.atan2((y - Q.yc) * 1.9, x - Q.cx);
  // margelle : pierres rayonnantes, un peu plus hautes que le sol
  for (let y = 262; y < 452; y++) for (let x = 545; x < 1036; x++) {
    const s = anneau(x, y), d = (s - 1) * Math.min(Q.yc - Q.y0, 400); if (s < 1 || s > 1.13) continue;
    const n = 64, a = (ang(x, y) / TAU + .5) * n, k = Math.floor(a), f = a - k, sd = hash(k, 1, 33), ext = s > 1.118, joint = f < .07;
    p.put(x, y, M.pierre, ext ? .16 : joint ? .12 : .58 + (sd - .5) * .16 + (fbm(x * .13, y * .16, 40 + k) - .5) * .3 + (d < 1.6 ? .22 : d > 7 ? -.06 : 0), (k & 1 ? .26 : -.26), ext ? .5 : .95, 0);
  }
  // la lèvre, polie par mille cordes, prend le feu le plus proche : un fil de lueur, coupé par les joints
  for (let y = 262; y < 452; y++) for (let x = 545; x < 1036; x++) {
    const e = anneau(x, y); if (e < 1 || e > 1.05) continue; const bord = anneau(x, y + 1) < 1 || anneau(x, y - 1) < 1 || anneau(x + 1, y) < 1 || anneau(x - 1, y) < 1, f = ((ang(x, y) / TAU + .5) * 64) % 1; if (f < .07) continue;
    let k = 0; for (const b of G.braises) k = Math.max(k, smooth(250, 40, Math.hypot(x - b.x, (y - b.y) * 1.25))); if (bord ? k > .12 && noise(x * .3, y * .3, 44) > .28 : tram(x, y, k * .75)) p.put(x, y, bord ? { ...M.braise, emit: .2 + k * .5, wet: .5 } : { ...M.bronze, emit: .05 + k * .12, wet: .6 }, bord ? .5 + k * .24 : .5 + k * .24, 0, .7, 0);
  }
  for (let y = Q.y0 - 1; y < Q.y1 + 2; y++) for (let x = Q.x0 - 1; x <= Q.x1; x++) {
    if (anneau(x, y) >= 1) continue;
    let fait = false;
    for (const [n, [s, h0, h1]] of FOSSE.entries()) {
      const s0 = anneau(x, y - h0);
      if (n > 0 && s0 >= s) { // plat d'un gradin
        p.put(x, y, M.argile, .5 - h0 * .004 + (noise(x * .2, y * .2, n) - .5) * .16 + (anneau(x, y - h0 + 1) < s ? .2 : 0), 0, 1, 0); fait = true; break;
      }
      let d = -1; for (let q = h0 + 1; q <= h1; q++) if (anneau(x, y - q) >= s) { d = q; break; } if (d < 0) continue;
      const gx = anneau(x + 2, y - d) - anneau(x - 2, y - d), gy = anneau(x, y - d + 2) - anneau(x, y - d - 2), l = Math.hypot(gx, gy) || 1, nx = -gx / l, u = Math.sign(x - Q.cx) * Math.hypot(x - Q.cx, (y - d - Q.yc) * .8), v = h1 - d, H = h1 - h0;
      let t = .42 - d * .004 - Math.abs(nx) * .1 + (fbm(u * .08, d * .2, 6) - .5) * .26, bx = 0, nz = 0, m: typeof M.argile = M.argile;
      if (n === 0) { const b = appareil(u + 900, v, 15, 5, 12); t = .4 + b.t; bx = b.du * .5; nz = b.dv * .7; m = M.brique; }
      else if (H <= 3) { t += v === H - 1 ? .24 : v === 0 ? -.2 : .04; nz = v === H - 1 ? .6 : v === 0 ? -.5 : 0; }
      else if (n === 4) { // la frise
        const c = Math.floor((u + 900) / 6), i = Math.floor(u + 900) - c * 6, g = GENS[Math.floor(hash(c, 2, 5) * 3.99)]!, row = g[g.length - (v - 2)], on = row?.[i] === 'x' && hash(c, 8, 6) > .1;
        if (on) { t -= .28; nz = -.5; } else if (v < 2) { t += v === 1 ? .16 : -.1; nz = v === 1 ? .5 : 0; } else if (v > 12) { t += .12; nz = .4; }
      } else if (n === 7) { const c = Math.sin(v * 1.6 + fbm(u * .05, 1, 3) * 3); t += c * .06; }
      p.put(x, y, m, t, Math.max(-.95, Math.min(.95, nx + bx)), nz, 0); fait = true; break;
    }
    if (fait) continue;
    // fond : terre lissée au compas
    const yy = y - FOND, s = anneau(x, yy) / .868, r = s * 26, cercle = Math.abs(r - Math.round(r)) < .09 && Math.round(r) % 4 === 0, fente = noise(x * .05, yy * .08, 17);
    const clair = Math.hypot((x - JOUR.x) / JOUR.rx, (y - JOUR.y) / JOUR.ry); p.put(x, y, clair < 1.5 && tram(x, y, (1.6 - clair) * 1.4) ? M.dalleClaire : M.argile, cercle ? .22 : .46 + smooth(1.3, .6, clair) * .2 + (fbm(x * .05, yy * .08, 18) - .5) * .34 - smooth(.8, 1, s) * .16 + (Math.abs(fente - .5) < .012 ? -.24 : 0), 0, cercle ? .5 : 1, 0);
  }
  trousse(p, 215);
}
/** L'axe, le bras et la planche qui a taillé la fosse : la même que celles du mur, en géant. Son bord épouse chaque filet. */
function trousse(p: Atelier, rayon: number) {
  const cx = Q.cx, y = Math.round(Q.yc), bras = 24, bout = cx + rayon * .93, fond = (d: number) => { const f = FOSSE.find(q => d <= q[2]) ?? FOSSE[FOSSE.length - 1]!; return cx + rayon * f[0] - 3; };
  // z négatif : on peint à hauteur nulle, la ligne d'écran fait foi
  const pt = (x: number, z: number, m: typeof M.bois, t: number, nx = 0, nz = 0) => { const X = Math.round(x), Y = y - Math.round(z); if (z >= 0 || anneau(X, Y) < 1) p.put(X, Y, m, t, nx, nz, Math.max(0, Math.round(z))); };
  for (let z = bras - 1; z >= -FOND + 3; z--) { const x1 = z > -2 ? cx + rayon * 1 - 4 : fond(-z); const x0 = cx + rayon - 62 - z * .1; for (let x = Math.round(x0); x < x1; x++) { const lame = x >= Math.floor(x1) - 2, lat = Math.floor((x - x0) / 14), j = (x - Math.round(x0)) % 14 === 0; pt(x, z, lame ? M.fer : M.bois, lame ? .34 : .27 + (fbm(x * .5, z * .05, 7 + lat) - .5) * .46 + (j ? -.24 : 0) + (z === bras - 1 ? .16 : 0), x === Math.round(x0) ? -.7 : lame ? .75 : j ? .5 : 0, z === -FOND + 3 ? -.6 : 0); } }
  for (const z0 of [6, -34]) for (let x = cx + rayon - 64; x < cx + rayon - 24; x++) for (let k = 0; k < 4; k++) pt(x, z0 + k, M.bois, .56 + (k === 3 ? .2 : k === 0 ? -.3 : 0) + (noise(x * .1, k, 3) - .5) * .2, 0, k === 3 ? .7 : k === 0 ? -.6 : 0);
  for (let x = cx - 58; x < bout; x++) for (let k = 0; k < 7; k++) { const fr = (x - cx + 58) % 41 < 3; pt(x, bras + k, fr ? M.fer : M.bois, (fr ? .5 : .5 + (fbm(x * .05, k * .7, 3) - .5) * .5) + (k === 6 ? .22 : k === 0 ? -.3 : 0), 0, k === 6 ? .8 : k === 0 ? -.7 : 0); }
  for (let i = 0; i < 120; i++) { const x = cx + 5 + i, z = Math.round(-38 + i * .515); for (let k = 0; k < 5; k++) pt(x, z + k, M.bois, .5 + (k === 4 ? .22 : k === 0 ? -.24 : 0) + (noise(i * .2, k, 5) - .5) * .2, 0, k === 4 ? .7 : k === 0 ? -.6 : 0); }
  for (let z = -FOND; z < 46; z++) for (let i = -4; i <= 4; i++) { const cercle = z > 40 || z < -FOND + 7 || Math.abs(z - bras - 3) < 7; if (Math.abs(i) > (cercle ? 4 : 3)) continue; const nx = i / 4.6; pt(cx + i, z + (z < -FOND + 7 ? -Math.round(Math.sqrt(1 - nx * nx) * 2) : 0), cercle ? M.fer : M.bois, metal(nx) * (cercle ? .95 : .7) + .08 + (z === 45 ? .2 : 0), nx * .95, z === 45 ? .6 : 0); }
  // contrepoids de pierre à l'autre bout du bras, dans son étrier
  for (let z = 0; z < 22; z++) { const h = 11 - z * .14; for (let i = -Math.round(h); i <= h; i++) { const e = h - Math.abs(i), sangle = Math.abs(i) < 2 || z > 6 && z < 10; if (z === 0 && e < 2) continue; pt(cx - 48 + i, z + 1, sangle ? M.fer : M.pierre, sangle ? .56 - i * .02 : .52 + (fbm(i * .2, z * .2, 6) - .5) * .34 - i * .016 + (z === 21 ? .22 : 0) - (z < 2 ? .22 : 0), e < 1 ? Math.sign(i) * .75 : sangle && Math.abs(i) === 1 ? i * .6 : 0, z === 21 ? .7 : z === 0 ? -.6 : z === 9 ? .5 : 0); } }
}

// ───────────── AIRE DE COULÉE ─────────────
function coulee(p: Atelier) {
  const fige = (x: number, y: number) => x < 492 + (y - 386) * (y - 386) * -.35; // le métal s'est arrêté avant le moule
  for (let y = 344; y < 402; y++) for (let x = 90; x < 600; x++) {
    const d = rigole(x, y); if (d > 10.5 || anneau(x, y) < 1.0) continue; const nord = y < 386 && d > 5 && d <= 7.5 && x > 116 && rigole(x, y - 1) > d;
    if (d > 7.5) { const k = Math.floor((x + y * .5) / 17), j = ((x + y * .5) / 17) % 1 < .07; p.put(x, y, M.pierre, j ? .14 : .56 + (hash(k, y > 386 ? 1 : 0, 3) - .5) * .2 + (fbm(x * .2, y * .2, 5) - .5) * .24 + (d > 9.7 ? -.2 : 0), k & 1 ? .28 : -.28, d > 9.7 ? .55 : .95, 0); }
    else if (nord) p.put(x, y, M.brique, .28 + (x % 9 === 0 ? -.14 : 0), 0, 0, 0);
    else if (d > 6.2) p.put(x, y, M.brique, .5, 0, .5, 0);
    else if (fige(x, y)) { const v = Math.sin(x * .16 + Math.cos(y * .55 + x * .02) * 2.2), cr = fbm(x * .1, y * .3, 12), chaud = x < 150 ? smooth(150, 109, x) * smooth(376, 358, y) : 0, f = Math.abs(noise(x * .22, y * .3, 19) - .5) < .06 * chaud + .02 * chaud; p.put(x, y, f ? { ...M.braise, emit: .75 } : { ...M.bronze, wet: .68 }, f ? .7 : .4 + v * .09 + (cr - .5) * .3 + (d > 5 ? .22 : 0), 0, 1, 0); }
    else { const bout = fige(x - 2, y); p.put(x, y, bout ? M.bronze : M.sable, bout ? .8 : .34 + (fbm(x * .1, y * .3, 4) - .5) * .3 + (Math.sin(x * .5) > .93 ? .12 : 0), bout ? .7 : 0, bout ? .5 : 1, 0); }
  }
  // une goulotte par chape
  for (const [n, c] of G.chapes.entries()) for (let y = c.y + 6; y < 380; y++) for (let i = -4; i <= 4; i++) { const b = Math.abs(i) === 4; p.put(c.x + i, y, b ? M.pierre : { ...M.bronze, wet: .6 }, b ? .6 : .46 + (noise(i * .5, y * .2, n) - .5) * .3, b ? Math.sign(i) * .6 : 0, b ? .7 : 1, 0); }
  for (const [n, c] of G.chapes.entries()) {
    p.pied(c.x, c.y + 3, c.r * 1.7, c.r * 1.05, .5);
    for (let a = 0; a < 70; a++) { const q = a / 70 * TAU, r = c.r * (1.12 + hash(a, n, 4) * .22); p.put(c.x + Math.cos(q) * r, c.y + Math.sin(q) * r * .62 + 1, M.sable, .5 + hash(a, n, 7) * .3, 0, .6, 0); }
    const prof = Array.from({ length: c.h }, (_, z) => { const u = z / c.h; return c.r * (u < .06 ? 1 : u < .8 ? 1 - u * .2 : .84 * Math.sqrt(Math.max(.1, 1 - ((u - .8) / .22) ** 2)) + .02); });
    p.tour(c.x, c.y, 0, prof, M.argile, .6, (nx, z) => { const cercle = z === 8 || z === 9 || z === 20 || z === 21, f = Math.abs(noise(Math.asin(nx) * 3 + n * 7, z * .12, 8) - .5) < .02; return cercle ? { m: M.fer, t: .42 + (z & 1 ? .2 : -.05) - nx * .2, nz: z & 1 ? .6 : -.5 } : { t: .52 - nx * .16 - nx * nx * .22 + (fbm(Math.asin(nx) * 5 + n * 9, z * .16, 9) - .5) * .34 - (f ? .24 : 0) - (z < 3 ? .16 : 0) + (z > c.h - 6 ? .1 : 0), nz: z > c.h - 6 ? .5 : 0 }; });
    p.rond(c.x, c.y, c.h, c.r * .5, .6, d => d > .8 ? { m: M.argile, t: .8, nz: .7 } : { m: { ...M.bronze, wet: .5 }, t: .5 + (1 - d) * .2 });
  }
}

function four(p: Atelier) {
  const f = G.four, cx = (f.x0 + f.x1) / 2, cy = (f.y0 + f.y1) / 2, R0 = (f.x1 - f.x0) / 2, k = (f.y1 - f.y0) / (f.x1 - f.x0), g = f.gueule;
  const prof = Array.from({ length: f.h }, (_, z) => z < 9 ? R0 : z < 11 ? R0 - 3 : z < 84 ? R0 - 5 - (z - 11) * .27 : z < 88 ? R0 - 21 + (z - 84) * 1.2 : z < 97 ? R0 - 16 : R0 - 18);
  p.pied(cx, cy + 6, R0 + 16, 36, .5);
  const arc = (x: number, z: number) => z <= g.h - g.half ? Math.abs(x - g.x) - g.half : Math.hypot(x - g.x, z - g.h + g.half) - g.half;
  p.tour(cx, cy, 0, prof, M.brique, k, (nx, z, r) => {
    const x = cx + nx * r, d = arc(x, z), u = Math.asin(Math.max(-1, Math.min(1, nx))) * R0; if (d < 0) return null;
    if (d < 8) { const a = z > g.h - g.half ? Math.atan2(z - g.h + g.half, x - g.x) * 26 : (x < g.x ? -1 : 1) * (z + 50), q = Math.floor(a / 9), j = ((a / 9) % 1 + 1) % 1 < .12; return { m: M.pierre, t: j ? .14 : .56 + (hash(q, 1, 4) - .5) * .2 + (d < 1.2 ? .24 : d > 7 ? -.2 : 0), du: q & 1 ? .4 : -.4 }; }
    if (z < 11) { const j = Math.abs(((u + 200) / 21) % 1) < .06; return { m: M.pierre, t: j ? .14 : .46 + (fbm(u * .15, z * .2, 3) - .5) * .3 + (z === 8 ? .22 : 0) - nx * .12, nz: z >= 8 ? .7 : 0 }; }
    const bande = z >= 50 && z < 55 || z >= 76 && z < 81; if (bande) { const b = z >= 76 ? z - 76 : z - 50, clou = Math.abs(((u + 300) % 17) - 8) < 1.4 && b > 0 && b < 4; return { m: M.fer, t: .44 + (b === 4 ? .26 : b === 0 ? -.26 : 0) + (clou ? .3 : 0) - nx * .16, nz: b === 4 ? .7 : b === 0 ? -.7 : 0 }; }
    if (z >= 84) return { m: M.pierre, t: .5 - nx * .16 + (z === 96 || z === 103 ? .24 : z === 88 || z === 97 ? -.26 : 0) + (fbm(u * .2, z * .2, 7) - .5) * .24, nz: z === 96 || z === 103 ? .7 : z >= 84 && z < 88 ? -.6 : 0 };
    const b = appareil(u + 400, z, 14, 6, 27), noir = clamp01(smooth(38, 6, Math.abs(x - g.x) + (noise(x * .2, z * .1, 4) - .5) * 16) * smooth(30, 44, z)) * .2;
    return { t: .5 + b.t - nx * .14 - nx * nx * .14 - noir, du: b.du * .7, nz: b.dv };
  });
  // la gueule : un couloir de braises
  for (let z = 1; z <= g.h; z++) for (let x = g.x - g.half; x <= g.x + g.half; x++) { if (arc(x, z) >= 0) continue; const y = f.y1 - 8, e = -arc(x, z), lit = 11 + noise(x * .2, 1, 8) * 6; if (z < lit) { const n = noise(x * .35, z * .55, 5), q = clamp01(1.05 - Math.abs(noise(x * .22, z * .4, 6) - .5) * 3.4 - (lit - z) * .02 + n * .2); p.pose(x, y, z, { ...M.braise, emit: .45 + q * .5 }, q, 0, z > lit - 2 ? .6 : 0); } else { const h = clamp01(1 - (z - lit) / 30) * (1 - Math.exp(-e * .4)); p.pose(x, y - 6, z, { ...M.braise, emit: .25 + h * .4 }, tram(x, z, h) ? .28 : .1, 0, 0); } }
  for (let x = g.x - g.half; x <= g.x + g.half; x++) for (let z = 0; z < 4; z++) p.pose(x, f.y1, z, M.pierre, z === 3 ? .8 : .3, 0, z === 3 ? .8 : 0);
  // le gueulard, vu de dessus
  p.rond(cx, cy, f.h, R0 - 18, k, d => d > .8 ? { m: M.pierre, t: .66 - (d > .95 ? .2 : 0), nz: .95 } : d > .7 ? { m: { ...M.braise, emit: .3 }, t: .24, nz: .2 } : null);
  p.lit(cx, cy + 3, f.h - 6, (R0 - 18) * .74, k, 5, .9);
}

/** `k` : 0 vidé, 1 plein. Le décor le garde vidé, sans son levier ; le jeu pose par-dessus l'image du moment (SPRITES.soufflet), qui le recouvre toujours. `D` : la case où on le peint. */
function soufflet(p: Atelier, k = 0, D?: { x: number; y: number }) {
  const s = G.soufflet, y = s.y1, L = s.x1 - s.x0, pose: Atelier['pose'] = (x, q, z, ...r) => p.pose(x - (D?.x ?? 0), q - (D?.y ?? 0), z, ...r);
  if (!D) p.pied((s.x0 + s.x1) / 2, y - 6, L * .62, 20, .5);
  const haut = (x: number) => 9 + (x - s.x0) / L * (8 + 11 * k), bas = (x: number) => 5 - (x - s.x0) / L * 2;
  for (let q = s.y0; q <= y; q++) for (let x = s.x0; x < s.x1; x++) { const e = Math.abs(q - (s.y0 + y) / 2) / 14, w = .45 + (x - s.x0) / L * .55; if (e > w) continue; const z = haut(x) + 3; pose(x, q, z, M.bois, .54 + (fbm(x * .05, q * .5, 3) - .5) * .5 + (e > w - .1 ? .1 : 0) - ((q - s.y0) % 9 === 0 ? .26 : 0), 0, .92); }
  for (let x = s.x0; x < s.x1; x++) {
    const w = .45 + (x - s.x0) / L * .55, yy = (s.y0 + y) / 2 + 14 * w, h = haut(x), b = bas(x), creux = 2.4 + 1.6 * k;
    for (let z = Math.floor(b); z < h; z++) { const v = (z - b) / (h - b) * 4, c = v - Math.floor(v); pose(x, yy - (c < .5 ? c * creux : (1 - c) * creux), z, M.cuir, .3 + (c < .5 ? .1 : .36) + (noise(x * .2, z * .3, 4) - .5) * .2 - (c < .14 ? .2 : 0), 0, c < .5 ? -.6 : .6); }
    for (let z = 0; z < 4; z++) { pose(x, yy, h + z, M.bois, .5 + (z === 3 ? .28 : z === 0 ? -.2 : 0), 0, z === 3 ? .7 : 0); pose(x, yy, b - 3 + z, M.bois, .44 + (z === 3 ? .2 : 0), 0, 0); }
    if ((x - s.x0) % 9 === 4) pose(x, yy + 1, h + 1, M.bronze, .9, 0, 0);
  }
  for (const [x0, x1] of [[s.x1 - 5, s.x1], [s.x0 + 30, s.x0 + 35]] as const) for (let x = x0; x < x1; x++) for (let z = 0; z < (x0 > s.x0 + 40 ? 32 : 9); z++) pose(x, y + 1, z, M.bois, .5 + (x === x0 ? .18 : x === x1 - 1 ? -.2 : 0) + (z > 29 ? .16 : 0) + (noise(x, z * .2, 6) - .5) * .2, x === x0 ? -.7 : x === x1 - 1 ? .7 : 0, z > 30 ? .6 : 0);
  for (let x = 172; x < s.x0 + 2; x++) for (let c = -4; c <= 4; c++) pose(x, 336 + Math.sqrt(16.5 - c * c), 8 + c, M.fer, .5 + c * .07 - (x % 7 === 0 ? .2 : 0), 0, c / 4.6);
  // le levier : son bout est tenu, le plateau le lève
  if (D) { const a = haut(s.x1) + 3; for (let x = s.x1 - 6; x < s.x1 + 20; x++) for (let c = 0; c < 5; c++) pose(x, 338, a + (31 - a) * Math.max(0, x - s.x1) / 20 + c, M.bois, .5 + (c === 4 ? .26 : c === 0 ? -.2 : 0), 0, c === 4 ? .7 : 0); }
}
/** Le soufflet qui respire : une image par degré, du vide au plein. */
function souffle() {
  const D = S.soufflet, p = new Atelier(D.w * D.frames, D.h); for (let f = 0; f < D.frames; f++) soufflet(p, f / (D.frames - 1), { x: D.at.x - D.ax - f * D.w, y: D.at.y - D.ay });
  saveSurface(p.s, join(OUT, 'fonderie.soufflet'));
}

function braises(p: Atelier) {
  for (const [n, b] of G.braises.entries()) {
    p.pied(b.x, b.y + 2, b.r * 1.9, b.r * 1.2, .5);
    // une cloche retournée, maçonnée dans une couronne de briques : trois pierres rondes dessous faisaient des roulettes, et l'on voulait la pousser
    for (const [z0, r] of [[0, 1.02], [4, .9]] as const) { p.tour(b.x, b.y + 1, z0, Array.from({ length: 4 }, () => b.r * r), M.brique, .6, (nx, z) => { const a = Math.asin(Math.max(-1, Math.min(1, nx))) * b.r / 5.2 + z0 * .37 + n, joint = ((a % 1) + 1) % 1 < .16 || z - z0 >= 3; return { t: joint ? .16 : .44 - nx * .2 + (hash(Math.floor(a), z0, n) - .5) * .22, nz: joint ? -.3 : z - z0 === 2 ? .5 : 0, m: joint ? M.pierre : M.brique }; }); p.rond(b.x, b.y + 1, z0 + 4, b.r * r, .6, () => ({ m: M.brique, t: .5, nz: .9 })); }
    const prof = Array.from({ length: b.h }, (_, z) => Math.max(3, profil(1 - z / b.h) / .52 * b.r));
    p.tour(b.x, b.y, 0, prof, M.bronze, .62, (nx, z) => { const u = z / b.h, filet = Math.abs(u - .55) < .03 || Math.abs(u - .82) < .03; return { t: metal(nx) + (filet ? .24 : 0) - (1 - u) * .1 + (u > .95 ? .14 : 0), nz: filet ? .5 : u > .95 ? .4 : -.3, m: fbm(Math.asin(nx) * 2 + n * 5, z * .12, 6) > .66 ? M.vert : M.bronze }; });
    p.rond(b.x, b.y, b.h, b.r, .62, d => d > .8 ? { m: M.bronze, t: .86 - (d - .8), nz: .9 } : null);
    p.lit(b.x, b.y, b.h - 1, b.r * .82, .62, 11 + n);
    for (let i = 0; i < 26; i++) { const a = hash(i, n, 3) * TAU, r = b.r * (1.1 + hash(i, n, 5) * 1.2); p.put(b.x + Math.cos(a) * r, b.y + 3 + Math.sin(a) * r * .6, M.sable, .2 + hash(i, n, 6) * .5, 0, 1, 0); }
  }
}
/** La marche : une dalle basse contre la porte, creusée au milieu par deux petits pieds, à force d'attendre là. */
function marche(p: Atelier) {
  const b = G.marche, creux = (x: number, y: number) => Math.min(1, Math.min(...[-5, 5].map(d => Math.hypot((x - b.place - d) / 5.4, (y - b.y0 - 11) / 6.4))));
  p.under(b.x0, b.x1, b.y0 + 4, b.y1 + 2, .45, 5);
  p.flat(b.h, b.x0, b.x1, b.y0, b.y1, M.pierre, (x, y) => { const e = Math.min(x - b.x0, b.x1 - 1 - x, y - b.y0, b.y1 - 1 - y), c = creux(x, y), bord = c > .82 && c < 1; return { t: .6 + (fbm(x * .12, y * .16, 3) - .5) * .28 + (e === 0 ? .14 : 0) + (1 - c) * .26 - (bord ? (y < b.y0 + 9 ? .24 : -.1) : 0) - (hash(x, y, 5) > .96 ? .14 : 0), nz: bord ? .6 : .98 }; });
  p.face(b.y1, b.x0, b.x1, 0, b.h, M.pierre, (x, z) => { const e = Math.min(x - b.x0, b.x1 - 1 - x), use = Math.max(0, 1 - Math.abs(x - b.place) / 11); return { t: .4 + (fbm(x * .14, z * .18, 1) - .5) * .34 + (z >= b.h - 1 ? .2 + use * .16 : z < 2 ? -.16 : 0) + (x === b.x0 ? .1 : x === b.x1 - 1 ? -.14 : 0), nx: e === 0 ? (x < b.place ? -.7 : .7) : 0, nz: z === b.h ? .5 : 0 }; });
}
/** L'enclume : une bigorne vers l'est, une table polie, un billot cerclé ; autour, des battitures. */
function enclume(p: Atelier) {
  const { x: X, y: Y, h: H } = G.enclume; p.pied(X + 1, Y + 3, 26, 11, .5);
  for (let i = 0; i < 90; i++) { const a = hash(i, 1, 13) * TAU, r = 1 + hash(i, 1, 15) * 1.1, x = X + Math.cos(a) * 17 * r, y = Y + 5 + Math.sin(a) * 8 * r; if (p.zAt(x, y) === 0) p.put(x, y, i % 7 ? M.fer : M.bronze, .3 + hash(i, 1, 17) * .5, 0, .8, 0); }
  p.tour(X, Y, 0, Array.from({ length: 12 }, (_, z) => z < 1 ? 12.4 : 11.6 - z * .06), M.bois, .55, (nx, z) => { const c = z === 2 || z === 3 || z === 8 || z === 9; return c ? { m: M.fer, t: .5 + (z & 1 ? .2 : -.08) - nx * .24, nz: z & 1 ? .6 : -.5 } : { t: .46 - nx * .2 + (noise(Math.asin(nx) * 9, z * .16, 4) - .5) * .42 }; });
  p.rond(X, Y, 12, 11, .55, d => ({ m: M.bois, t: .56 + Math.sin(d * 16) * .1 - (d > .9 ? .16 : 0) }));
  // pied, taille, table : vus de face, la table dépasse des deux côtés et la bigorne file
  const larg = (z: number): [number, number] => z < 15 ? [-9, 9] : z < 17 ? [-7, 7] : z < 19 ? [-6, 6] : [-11, 13];
  for (let z = 12; z <= H; z++) { const [a, b] = larg(z); for (let i = a; i <= b; i++) { const u = (i - a) / (b - a), nx = u * 2 - 1; p.pose(X + i, Y + (z < 19 ? 3 : 5), z, M.fer, metal(nx * .9) * .8 + .1 + (z === H ? .3 : z === 19 ? -.18 : z === 12 ? -.1 : 0) + (fbm(i * .3, z * .3, 6) - .5) * .16, nx * .7, z === H ? .6 : z === 19 ? -.5 : 0); } }
  for (let j = -4; j <= 5; j++) for (let i = -11; i <= 13; i++) p.pose(X + i, Y + j, H, { ...M.fer, wet: .5 }, .78 + (j === -4 ? .16 : j === 5 ? .1 : 0) - (hash(i, j, 3) > .86 ? .2 : 0) - (Math.hypot(i / 9, j / 4) < 1 ? 0 : .14), 0, .98);
  for (let i = 14; i < 25; i++) { const r = Math.max(.6, 4.2 * (1 - ((i - 13) / 12) ** 1.5)); for (let k = -r; k <= r; k++) p.pose(X + i, Y + 1 + Math.sqrt(Math.max(0, r * r - k * k)) * .6, H - 1 - r + k, M.fer, .5 + k / r * .3, .3, k / r * .8); }
}

/** Les murs de l'ouest, de l'est et du sud sont coupés : on n'en voit que le dessus, noir. */
function coupes(p: Atelier) {
  for (let y = 0; y < G.h; y++) for (let x = 0; x < G.w; x++) {
    const n = (fbm(x * .05, y * .05, 60) - .5) * 5, d = Math.max(G.west - 4 - x + n * .4, x - G.east - 4 + n * .4, y - G.south - 6 + n); if (d < 0 || y < W && d < 6 && x > 200 && x < 1000) continue; if (y < W && x > 60 && x < 1040) continue;
    const j = d < 3 ? .8 : .36 - Math.min(.3, d * .02); p.put(x, y, d < 3 ? M.pierre : M.nuit, d < 1 ? .5 : d < 3 ? .3 + (noise(x * .2, y * .2, 3) - .5) * .2 : j + (noise(x * .1, y * .1, 9) - .5) * .4, 0, d < 1 ? .5 : 1, 0);
  }
}

function soleil(p: Atelier) {
  const s = { w: G.w, h: G.h, data: new Uint8ClampedArray(G.w * G.h * 4) };
  const rond = (x: number, y: number, cx: number, cy: number, rx: number, ry: number, sd: number) => smooth(1.06, .86, Math.hypot((x - cx) / rx, (y - cy) / ry) + (fbm(x * .07, y * .1, sd) - .5) * .5);
  for (let y = 0; y < G.h; y++) for (let x = 0; x < G.w; x++) {
    let k = 0, doux = 0; if (y > W + 20) { k = anneau(x, y) < 1 ? rond(x, y, JOUR.x, JOUR.y, JOUR.rx, JOUR.ry, 3) * .62 : 0; const traine = Math.max(0, 1 - Math.hypot((x - JOUR.x) / 210, (y - JOUR.y + 16) / 105)), autour = Math.max(0, 1 - Math.hypot((x - G.goutte.x) / 90, (y - G.goutte.y) / 48)), voie = Math.max(0, 1 - Math.hypot((x - Q.cx - 6) / 86, (y - 232) / 62)); doux = Math.max(traine ** 1.5 * .46, voie * .42) + autour ** 1.5 * .3; doux = Math.max(doux, Math.max(0, 1 - Math.hypot((x - 400) / 190, (y - 318) / 92)) ** 1.3 * .4); doux = Math.max(doux, Math.max(0, 1 - Math.hypot((x - ROBE.x) / 40, (y - ROBE.y + 4) / 24)) * .5); // un peu de jour froid sur la robe : dans l'orange du four, elle garde sa couleur à elle
      if (Math.abs(x - Q.cx - 9 - (Q.yc + FOND - y) * .28) < 3 && y < Q.yc + FOND) k *= .2; if (p.zAt(x, y) < 1) k = Math.max(k, Math.max(rond(x, y, G.goutte.x, G.goutte.y + 2, 27, 13, 8), rond(x, y, G.goutte2.x, G.goutte2.y, 21, 9, 9) * .8) * .8); }
    if (y < W) doux = Math.max(0, 1 - Math.hypot((x - G.porte.petit.x) / 30, (y - W + 20) / 30)) ** 1.2 * .4; // un reste de jour jusqu'au petit anneau
    const i = (y * G.w + x) * 4, q = k > .9 ? 1 : (Math.floor(k * 4) + (tram(x, y, (k * 4) % 1) ? 1 : 0)) / 4; s.data[i] = s.data[i + 1] = s.data[i + 2] = Math.min(1, Math.max(q, doux)) * 255; s.data[i + 3] = 255;
  }
  savePng(s, join(OUT, 'fonderie.sun.png'));
}

/** Les battants tels qu'ils sont au mur, suie et vert-de-gris compris : le jeu les fait glisser au pixel. Puis ce qu'ils cachent, à leur place. */
function porte(d: Atelier) {
  const D = S.porte, p = new Atelier(D.w, D.h);
  for (const k of ['albedo', 'geo', 'mat'] as const) for (let y = 0; y < D.h; y++) { const i = (y * G.w + G.porte.x0) * 4; p.s[k].data.set(d.s[k].data.subarray(i, i + D.w * 4), y * D.w * 4); }
  // toute la porte est un écran : les souvenirs s'y peignent, et le contour d'une ombre reconnue
  for (let i = 0; i < p.s.mat.data.length; i += 4) if (p.s.albedo.data[i + 3]) p.s.mat.data[i + 2] = 255;
  saveSurface(p.s, join(OUT, 'fonderie.porte')); derriere(d);
}

/** La poche au bout de sa chaîne : une image par écart. */
function poche() {
  const D = S.poche, p = new Atelier(D.w * D.frames, D.h), c = G.poche;
  for (let f = 0; f < D.frames; f++) {
    const e = (f - (D.frames - 1) / 2) * D.pas, X = (z: number) => f * D.w + D.ax + e * (260 - z) / (260 - 48);
    for (let z = D.h - 1; z > c.z1 + 6; z -= 9) p.chaine(X(z), D.ay, z - 9, z);
    for (const s of [-1, 1]) for (let i = 0; i <= 10; i++) p.pose(X(c.z1) + s * i * .8, D.ay, c.z1 + 10 - i, M.fer, .6 - s * .16, s * .7, .3);
    const prof = Array.from({ length: c.z1 - c.z0 }, (_, z) => z < 3 ? 4 + z * 1.6 : z > 14 ? 9.4 : 8.6);
    p.tour(X(c.z0 + 9), D.ay - 4, c.z0, prof, M.fer, .5, (nx, z) => ({ t: metal(nx) * .9 + (z === 17 ? .2 : z === 14 ? -.2 : 0), nz: z >= 15 ? .5 : z < 3 ? -.6 : 0 }));
    p.rond(X(c.z1), D.ay - 4, c.z1, 9.4, .5, d => d > .76 ? { m: M.fer, t: .8, nz: .9 } : { m: { ...M.bronze, wet: .5 }, t: .3 });
  }
  saveSurface(p.s, join(OUT, 'fonderie.poche'));
}

/** Le marteau et la barre, tels que le forgeron les couche. */
function outils() { const D = S.outils, p = new Atelier(D.w, D.h), f = outilsPoses(D); p.stamp(f.surface, D.ax - f.ax, D.ay - f.ay); saveSurface(p.s, join(OUT, 'fonderie.outils')); }

/** `mur` : appelé quand les murs sont finis et que rien ne se dresse encore devant. */
export function peindre(mur?: (p: Atelier) => void): Atelier {
  const p = new Atelier(G.w, G.h);
  sol(p); murs(p); p.contact(0, 575, W, 9, .4); p.contact(1005, G.w, W, 9, .4); p.contact(575, 1005, W, 7, .45); mur?.(p);
  moule(p); coulee(p); four(p); soufflet(p); braises(p); marche(p); enclume(p); coupes(p);
  // suie au sol autour des feux ; vert-de-gris au bord du moule
  for (const b of G.braises) for (let y = b.y - 20; y < b.y + 26; y++) for (let x = b.x - 34; x < b.x + 34; x++) { const d = Math.hypot((x - b.x) / 32, (y - b.y - 2) / 22); if (d < 1 && y > W && p.zAt(x, y) === 0 && tram(x, y, (1 - d) * .9)) p.tint(x, y, SUIE, .4); }
  for (let y = 262; y < 452; y++) for (let x = 545; x < 1036; x++) { const s = anneau(x, y); if (s >= 1 && s < 1.13 && fbm(x * .05, y * .08, 72) > .6 && tram(x, y, .5)) p.tint(x, y, VERDIGRIS, .3); }
  return p;
}
if (process.argv[1]?.endsWith('fonderie.ts')) { const p = peindre(porte); saveSurface(p.s, join(OUT, 'fonderie')); soleil(p); poche(); outils(); souffle(); }
