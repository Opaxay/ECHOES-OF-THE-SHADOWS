/**
 * LE PUITS : définition de salle. Le générateur du décor (tools/rooms/puits.ts) lit CETTE géométrie :
 * dessin et collisions ne peuvent donc pas diverger.
 */
import type { RoomDef, Vec2 } from '../core/types';

export const PUITS_GEO = {
  w: 760, h: 440,
  /** plan du mur nord (écran) et centre du puits */
  wallY: 196, cx: 380,
  /** partie plane du mur ; au-delà, la maçonnerie tourne vers la caméra */
  flat: { x0: 136, x1: 624 },
  /** bords extrêmes du puits et profondeur où la paroi devient tangente à la vue */
  rim: { x0: 36, x1: 724, y: 318, south: 422 },
  /** contreforts : pied, hauteur du parement */
  butL: { x0: 116, x1: 146, y1: 222, z1: 128 }, butR: { x0: 616, x1: 646, y1: 222, z1: 128 },
  /** galerie de sortie et échelle cassée (mêmes axes) */
  gallery: { x: 572, half: 25, z: 96, top: 148 }, ladder: { x: 572, half: 15, z0: 62, z1: 96 },
  /** eau rase (praticable) et trou d'eau noire */
  pool: { x: 300, y: 304, rx: 90, ry: 40 }, hole: { x: 494, y: 324, rx: 48, ry: 23 },
  /** rond de soleil direct et reflet de la margelle dans l'eau */
  sun: { x: 368, y: 243, rx: 76, ry: 38 }, mirror: { x: 300, y: 303, rx: 40, ry: 22 },
  /** couche du chien ; tambour */
  nest: { x: 156, y: 239 }, drum: { x: 634, y: 258 },
  /** épaves (centre au sol, lacet) : elles barrent le passage sud, qu'il faut contourner par le trou d'eau noire */
  wardrobe: { x: 312, y: 384, yaw: -.24 }, wheel: { x: 380, y: 353 }, beam: { a: [398, 372, 0], b: [456, 329, 9] },
  cradle: { x: 104, y: 288, yaw: -.3 }, bed: { x: 122, y: 344, yaw: .22 }, tub: { x: 598, y: 384 }, horse: { x: 660, y: 292 },
} as const;
const G = PUITS_GEO;

/** y du pied de la paroi nord pour une colonne x ; `inset` rapproche l'anneau (encorbellements). */
export function wallFoot(x: number, inset = 0): number {
  const l = G.rim.x0 + inset, r = G.rim.x1 - inset, y = G.wallY + inset, b = G.rim.y - G.wallY;
  if (x >= G.flat.x0 && x <= G.flat.x1) return y;
  const k = x < G.flat.x0 ? (G.flat.x0 - x) / (G.flat.x0 - l) : (x - G.flat.x1) / (r - G.flat.x1);
  return k >= 1 ? Infinity : y + b * (1 - Math.sqrt(1 - k * k));
}
/** y de la limite sud praticable (paroi proche, coupée). */
export function southRim(x: number): number {
  const k = (x - G.cx) / ((G.rim.x1 - G.rim.x0) / 2);
  return Math.abs(k) >= 1 ? -Infinity : G.rim.y + (G.rim.south - G.rim.y) * Math.sqrt(1 - k * k);
}

/** Rive de l'eau rase : ellipse ondulée, assez régulière pour rester une collision propre. */
export const POOL_EDGE = (a: number) => 1 + .09 * Math.sin(2 * a + 1.1) + .07 * Math.sin(3 * a + 4) + .04 * Math.sin(5 * a + .6) + .025 * Math.sin(9 * a + 2);
/** Coordonnée radiale dans l'eau : < 1 = dedans. */
export function poolK(x: number, y: number): number {
  const dx = (x - G.pool.x) / G.pool.rx, dy = (y - G.pool.y) / G.pool.ry;
  return Math.hypot(dx, dy) / POOL_EDGE(Math.atan2(dy, dx));
}
const P = (s: string): Vec2[] => s.trim().split(/\s+/).map(c => { const [x, y] = c.split(',').map(Number); return { x: x!, y: y! }; });
/** Dallage effondré sur l'eau noire : arêtes droites, comme des dalles rompues. */
export const HOLE = P('447,320 460,306 482,303 501,298 527,304 541,315 545,329 531,342 509,347 487,350 465,344 451,335');

/** Rectangle tourné. */
const obb = (x: number, y: number, hw: number, hd: number, yaw: number): Vec2[] => [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([i, j]) => ({ x: x + i! * hw * Math.cos(yaw) - j! * hd * Math.sin(yaw), y: y + i! * hw * Math.sin(yaw) + j! * hd * Math.cos(yaw) }));
const ring = (x: number, y: number, rx: number, ry: number, n = 10): Vec2[] => Array.from({ length: n }, (_, i) => { const a = (i + .5) / n * Math.PI * 2; return { x: x + rx * Math.cos(a), y: y + ry * Math.sin(a) }; });
const box = (x0: number, y0: number, x1: number, y1: number): Vec2[] => [{ x: x0, y: y0 }, { x: x1, y: y0 }, { x: x1, y: y1 }, { x: x0, y: y1 }];
/** Rive de l'eau rase en polygone. */
const poolPoly = (): Vec2[] => Array.from({ length: 28 }, (_, i) => { const a = i / 28 * Math.PI * 2, r = POOL_EDGE(a); return { x: G.pool.x + Math.cos(a) * G.pool.rx * r, y: G.pool.y + Math.sin(a) * G.pool.ry * r }; });
/** Parois en morceaux convexes : le mur plat, puis des coins qui suivent les courbes vers l'extérieur. */
function shell(): Vec2[][] {
  const out: Vec2[][] = [box(G.flat.x0, 60, G.flat.x1, G.wallY)], { rim, flat, wallY, cx } = G, arc = (n: number, at: (k: number) => Vec2, far: number, c: Vec2) => {
    for (let i = 0; i < n; i++) { const a = at(i / n), b = at((i + 1) / n), o = (p: Vec2): Vec2 => { const l = Math.hypot(p.x - c.x, p.y - c.y); return { x: p.x + (p.x - c.x) / l * far, y: p.y + (p.y - c.y) / l * far }; }; out.push([a, b, o(b), o(a)]); }
  };
  const q = Math.PI / 2, ry = rim.y - wallY;
  arc(7, k => ({ x: flat.x0 - (flat.x0 - rim.x0) * Math.sin(k * q), y: rim.y - ry * Math.cos(k * q) }), 80, { x: flat.x0, y: rim.y });
  arc(7, k => ({ x: flat.x1 + (rim.x1 - flat.x1) * Math.sin(k * q), y: rim.y - ry * Math.cos(k * q) }), 80, { x: flat.x1, y: rim.y });
  arc(16, k => ({ x: cx - (cx - rim.x0) * Math.cos(k * 2 * q), y: rim.y + (rim.south - rim.y) * Math.sin(k * 2 * q) }), 60, { x: cx, y: rim.y });
  return out;
}

export const PUITS: RoomDef = {
  id: 'puits',
  art: { id: 'puits', w: G.w, h: G.h, albedo: 'art/rooms/puits.albedo.png', geo: 'art/rooms/puits.geo.png', mat: 'art/rooms/puits.mat.png', sun: 'art/rooms/puits.sun.png' },
  // un seul mur, d'un contrefort à l'autre : le chien doit pouvoir le longer jusqu'à l'échelle
  screens: [{ id: 'mur', y: G.wallY, x0: G.butL.x1, x1: G.butR.x0, z0: 0, z1: 146 }],
  occluders: [
    { kind: 'box', x0: G.butL.x0, x1: G.butL.x1, y0: G.wallY, y1: G.butL.y1, z0: 0, z1: G.butL.z1 },
    { kind: 'box', x0: G.butR.x0, x1: G.butR.x1, y0: G.wallY, y1: G.butR.y1, z0: 0, z1: G.butR.z1 },
    // ouest
    { kind: 'box', x0: 68, x1: 97, y0: 233, y1: 252, z0: 0, z1: 27, noSupport: true },
    { kind: 'box', x0: 87, x1: 121, y0: 278, y1: 297, z0: 0, z1: 19, noSupport: true },
    { kind: 'box', x0: 94, x1: 150, y0: 329, y1: 359, z0: 0, z1: 14 },
    { kind: 'cyl', x: 206, y: 386, r: 11, z0: 0, z1: 13, noSupport: true },
    // sud : l'armoire de biais, en deux moitiés
    { kind: 'box', x0: 278, x1: 312, y0: 374, y1: 408, z0: 0, z1: 14 }, { kind: 'box', x0: 312, x1: 347, y0: 360, y1: 395, z0: 0, z1: 14 },
    { kind: 'cyl', x: G.wheel.x, y: G.wheel.y - 1, r: 4, z0: 0, z1: 26, noSupport: true },
    // est
    { kind: 'box', x0: 651, x1: 677, y0: 232, y1: 250, z0: 0, z1: 30, noSupport: true },
    { kind: 'box', x0: 679, x1: 701, y0: 256, y1: 272, z0: 0, z1: 60, noSupport: true },
    { kind: 'box', x0: 646, x1: 674, y0: 286, y1: 298, z0: 9, z1: 24, noSupport: true },
    { kind: 'box', x0: 628, x1: 678, y0: 333, y1: 360, z0: 0, z1: 16 },
    { kind: 'cyl', x: G.drum.x, y: G.drum.y, r: 7.5, z0: 0, z1: 10 },
    { kind: 'cyl', x: G.tub.x, y: G.tub.y, r: 12, z0: 0, z1: 10, noSupport: true },
  ],
  solids: [
    ...shell(),
    // on ne bute que sur ce qui est gros : manche, souliers, tambour et cadre se traversent, le décor passe devant ou derrière nous
    box(G.butL.x0, G.wallY - 4, G.butL.x1, G.butL.y1 + 1), box(G.butR.x0, G.wallY - 4, G.butR.x1, G.butR.y1 + 1),
    P('175,203 200,204 207,212 203,221 186,222 172,227 169,221 176,215'),                                                   // l'enfant : on ne marche pas dessus
    P('38,252 64,228 100,222 124,236 128,250 121,262 98,280 70,290 42,292'),                                // tas des familles
    obb(G.cradle.x, G.cradle.y - 6, 17, 7, G.cradle.yaw), obb(G.bed.x, G.bed.y - 3, 29, 11, G.bed.yaw),
    P('176,400 184,391 200,386 216,385 232,391 236,402 230,410 180,408'),                                    // balluchons
    obb(G.wardrobe.x, G.wardrobe.y, 36, 18, G.wardrobe.yaw),
    ring(G.wheel.x, G.wheel.y, 28, 23, 14), P('394,366 452,323 462,335 404,378'), P('334,372 356,346 364,376 344,392'),
    box(536, 391, 560, 404),                                                                                // vaisselle : juste de quoi ne pas marcher dedans
    P('648,226 692,226 716,268 706,290 680,297 644,297 641,284 646,262'),                       // horloge, commode, cheval
    P('628,342 636,330 664,328 682,340 680,353 634,354'), ring(G.tub.x, G.tub.y, 11, 8), // literie, cuve
  ],
  voids: [HOLE],
  ambience: {
    ambient: [.23, .19, .4], ambientGround: [.17, .13, .32],
    sunDir: { x: .1, y: .12, z: .988 }, sunColor: [.82, .48, .26],
    fog: [.12, .11, .24], fogAmount: .36,
    shafts: [{ x0: 308, x1: 472, top: 0, bottom: 264, slant: -.1, strength: .26 }, { x0: 336, x1: 436, top: 0, bottom: 256, slant: -.1, strength: .17 }, { x0: 376, x1: 404, top: 0, bottom: 246, slant: -.1, strength: .15 }],
    echo: 0,
  },
  // lueur d'eau noire, venue de sous le sol : elle ne touche que le mur, car une ombre ne se lit que devant quelque chose d'un peu clair
  lights: [{ id: 'eau', pos: { x: 372, y: 316, z: -150 }, radius: 470, color: [.34, .54, .88], intensity: .66, flicker: .06, castsShadow: false }],
  spawn: {
    // le réveil : le tas à 20 px du mur, sous le rond de soleil ; sa flamme juste est à (+24, +36), sur le sec
    // `hero` doit rester en tête : c'est l'arrivée par défaut
    hero: { x: 352, y: 238 }, lantern: { x: 312, y: 246 }, tas_puits: { x: 384, y: 216 },
    // reprises : après le réveil, le chien apprivoisé, la vraie échelle descendue
    reveil: { x: 352, y: 238 }, ami: { x: 268, y: 272 }, remonte: { x: 556, y: 214 },
    // mur ouest
    corps: { x: 191, y: 213 }, manteau: { x: 190, y: 213 }, cerfvolant: { x: 214, y: 217 }, chien: { x: 192, y: G.wallY }, bougie: { x: 236, y: 262 },
    // à trouver
    balle: { x: 252, y: 318 },
    // il l'avait tirée sous l'échelle : qui vient de l'ouest la lanterne en main voit son ombre traverser les barreaux dessinés
    chaise: { x: 548, y: 218 },
    // sortie : pied de l'échelle, seuil de la galerie (z = PUITS_GEO.gallery.z), crochet scellé dans l'arche, à portée de main
    echelle: { x: G.ladder.x, y: 204 }, galerie: { x: G.gallery.x, y: 188 }, crochet: { x: 602, y: G.wallY },
    // perchoirs du corbeau : larmiers des contreforts (z = butL.z1 / butR.z1)
    corbeau: { x: 631, y: 224 },
  },
  // le dernier polygone qui contient le pas l'emporte
  floors: [
    { poly: P('40,300 90,292 150,268 190,266 212,276 206,300 214,328 262,344 330,352 356,376 400,372 432,348 470,378 560,366 640,316 720,300 720,440 40,440'), mat: 'dirt' },
    { poly: P('150,196 340,196 330,204 262,206 200,204 176,222 150,214'), mat: 'dirt' }, { poly: P('624,240 720,240 720,330 624,330 632,300 660,286 628,276'), mat: 'dirt' },
    { poly: P('448,262 470,256 512,258 524,268 508,284 470,284 450,276'), mat: 'dirt' }, { poly: P('392,268 424,276 436,300 418,306 396,292'), mat: 'dirt' },
    { poly: poolPoly(), mat: 'water' },
    { poly: P('40,298 94,292 96,302 66,310 40,312'), mat: 'water' }, { poly: P('40,340 66,344 82,356 124,362 116,392 60,380 44,360'), mat: 'water' }, { poly: P('166,320 200,316 206,324 180,328'), mat: 'water' },
    { poly: P('214,338 252,342 256,362 232,368 214,358'), mat: 'water' }, { poly: P('344,352 440,344 444,356 388,386 346,388'), mat: 'water' }, { poly: P('560,346 624,352 620,376 590,384 566,372'), mat: 'water' }, { poly: P('628,250 676,246 690,254 660,270 630,268'), mat: 'water' },
    { poly: P('439,392 473,385 474,403 441,410'), mat: 'wood' }, { poly: ring(G.nest.x, G.nest.y, 16, 10), mat: 'cloth' },
  ],
  // à deux pas de l'enfant. Le chien et tout ce qui répond à une énigme passent : sa balle peut courir sur ce mur pendant qu'on est là
  silences: [{ id: 'enfant', rect: { x: 156, y: 196, w: 70, h: 50 }, depth: .55, fade: 4, back: 5, after: 1.4, once: true, keep: ['corps', 'bell', 'echo_in', 'brazier_light', 'dog_growl', 'dog_bark', 'dog_whine', 'dog_happy', 'belief_rise', 'belief_lock', 'belief_break', 'shadow_solid'] }],
  drips: [{ x: 262, y: 292, z: 190 }, { x: 344, y: 310, z: 200 }, { x: 500, y: 322, z: 190 }, { x: 318, y: 214, z: 96 }, { x: 226, y: 350, z: 180 }, { x: 604, y: 240, z: 170 }],
  motes: 34,
};
