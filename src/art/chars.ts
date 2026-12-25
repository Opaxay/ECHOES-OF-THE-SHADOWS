/**
 * LES TROIS CORPS du jeu : héros, veilleur, corbeau. Atlas cuits par tools/chars (npx tsx tools/chars/build.ts).
 *
 * Clips nommés `<anim>_<dir>`. Un clip sans boucle se tient sur sa dernière image.
 *
 * HÉROS (n s e w). Suffixe `_l` = lanterne allumée peinte dans la main droite.
 *   idle idle_l | walk walk_l | run run_l | look_up(_l) kneel(_l) rise(_l) | pick(_l) place(_l) bell(_l) push_rotate(_l)
 *   raise_l (geste) -> raised_l (tenue) / raisewalk_l   |   veil_l (geste) -> veiled_l (tenue) / veilwalk_l ; veiled / veilwalk : à pas de loup, mains vides : ramassé sous sa cape, puis à tâtons ; veil veilup veilhalt veilwalkgo : les passages de l'un à l'autre
 *   put_l : pose la lanterne au sol, take_l : la reprend. `hand` à l'évènement 'put'/'take' donne l'endroit exact.
 *   snuffed : 'grab' -> 'snatch' (la lanterne est arrachée) -> 'slam' (plaqué au sol) -> 'clank' (elle roule)
 *   fall land(_l) refuse(_l) (non de la tête) | knock_n(_l) un seul coup, évènement 'knock' | climb_n | wake_s (6,6 s)
 *   lantern_lit (4 images), lantern_out : la lanterne seule, posée au sol.
 *   walk run raisewalk veilwalk veilwalkgo (et `_l`) sont peints sans les bottes : `leg_0..15` = botte droite, une tous les 22,5°, sens des aiguilles depuis l'est ; `leg_run_0..15` à la course.
 *   Planche 2 :
 *   `<anim>_c_<dir>` : la petite cloche sur la tête, sans lanterne (tout sauf wake et snuffed). Livrée en calque : la cloche seule, recomposée ici sur l'image nue.
 *   helm_on helm_off (0,36 s) : 'helm' = l'instant où elle touche la tête (0,18 s), où elle la quitte (0,09 s).
 *   lit_dort_s (boucle) -> lit_reveil_s (7,7 s : 'retient' 'tire' 'rejette' 'pieds' 'pas') ; lit_vide_s : la couverture là où il l'a laissée.
 *     Ancre = DORTOIR_SPRITES.couverture.at ; drap et couverture compris. Il finit debout, de face, en (+2, +7) de l'ancre.
 *   saisit_n (1,9 s, mains vides) : la main droite monte (0,9 s), s'ouvre au-dessus d'une anse, se referme ('main' 1,27 s ; `hand` = (1,7 ; -5,4 ; 34)). Se tient sur sa dernière image.
 *   s_affaisse (1,7 s) : part de l'idle. 'lache' -> 'sol' -> 'clochette' -> 'pose'. Se tient sur le tas.
 * VEILLEUR, sans ses jambes. Huit directions (e se s sw w nw n ne) :
 *   idle listen search alert | go (se met en marche) walk halt (finit son pas) | grope (cherche en marchant) charge
 *   spin_cw spin_ccw : tour complet sur lui-même, 32 images depuis l'est. bow_e bow_w.
 *   leg_walk_0..15 leg_charge_0..15 : jambe droite (la gauche est le miroir) ; shade : ombre de contact de chaque cap.
 *   Jambes comprises, e et w seulement : sleep wake slam.
 *   slam : 'swing' -> 'impact' (la cloche touche le sol au point `bell` de cette image) -> 'snuffed'.
 *   Planche 2, sans ses jambes : dort_debout (boucle, 5 s) remue (2,2 s, 'toll' 0,5 s) reveil_debout (1,6 s, 'toll' 0,4 s ; finit dans idle) : e se s sw w n.
 *     salue : n s e w ('main' 'salue' 'releve', 4,5 s) | penche_ecoute : n e w ('main' 'contact' 1,5 s, reste contre le mur ; pieds à 17 px d'un mur au nord, 33 px sur les côtés)
 *     tend_n (boucle, 6 s) | tord_n (4 s : 'prise' 'force' 'cede' 2,7 s 'lache') : `hand` = main droite, la gauche est en face ; barreaux à 10 px au nord, de ±8 à ±21,6.
 *   sonneur_attend (boucle) sonneur_sonne (2,2 s, 'toll' 0,5 s) sonneur_s_endort sonneur_dort (boucle) sonneur_se_reveille : d'un bloc, sans direction, corde comprise.
 *     Ancre au sol, sous le milieu du bord avant de sa pierre (assise à z 29, estrade à z 9).
 *   Planche 3, les attelés, vers l'est, jambes et ombre de contact COMPRISES ; `hand` = l'anneau de la bricole, dans le dos, où s'attache la corde.
 *     attele_e attele2_e (boucles, 4,6 s, le second une main sur la sangle ; mêmes corps, ils tirent avec le même clip).
 *     tire_e (1,85 s : 'toll' 'tend' 0,4 s 'pas') : l'image `i` se pose à HALAGE_BONDS[i] px du départ (src/art/stride.ts), jamais entre deux, sinon les pieds glissent. force_e : même durée, sur place ('lache').
 *     detele_e (3 s : 'toll' 0,5 'main' 1,1 'lache' 2,1 = la sangle quitte sa main) -> libre_e (boucle ; c'est `idle_e`, avec ses jambes). rattele_e (3,2 s : 'main' 0,8 'epaule' 1,8) : l'inverse.
 *     incline_e (3,4 s : 'main' 1,3 'salue' 2,4) : se tient sur sa dernière image.
 *     vieux_gisant (une image) -> vieux_part (3 s : 'cendre' 0,5 'etoffe' 1,8 ; il ne reste que l'étoffe). Ancre au sol, au milieu du corps, tête à l'est.
 *     vieux_cloche_roule (12 images pour un tour, vers l'est ; à l'envers vers l'ouest ; `stride` = px par tour), vieux_cloche_debout. bricole_vide bricole_petite : pendues, l'ancre au sol dessous, `hand` = le crochet, à z 33.
 * CORBEAU (e w ; vol aussi n s). Suffixe `_item` = tient un éclat de bronze au bec ; `hand` = bout du bec.
 *   idle look (tourne la tête vers nous) stare (nous regarde, en boucle) croak hop takeoff fly glide land drop
 *
 * MARCHE SANS GLISSER : le jeu pose les pieds sur le sol (src/world/feet.ts) et les y laisse. L'origine d'une image de jambe est l'endroit où elle porte.
 * Le reste du corps avance selon la distance, pas le temps : une foulée (`stride`) par cycle.
 */
import type { Clip, Frame, Pixels, Surface, Vec3 } from '../core/types';

/** Points d'attache en décalage monde depuis (x, y) de l'entité : écran = (x + p.x, y + p.y - p.z). */
export interface CharFrame extends Frame { flame?: Vec3; hand?: Vec3; bell?: Vec3 }
export interface CharClip extends Clip { frames: CharFrame[]; /** px parcourus par cycle */ stride?: number }
export type CharSet = Record<string, CharClip>;
export type CharId = 'hero' | 'veilleur' | 'corbeau';

type Point = [number, number, number] | 0;
export interface AtlasJson {
  clips: Record<string, { fps: number; loop: boolean; stride?: number; /** calque : clip que ces images complètent */ over?: string; events?: Record<number, string>; /** x, y, w, h, ax, ay */ frames: [number, number, number, number, number, number][]; pts: { flame?: Point[]; hand?: Point[]; bell?: Point[] } }>;
}

const url = (id: string, ext: string) => `${import.meta.env.BASE_URL}art/chars/${id}.${ext}`;
const get = async (u: string) => { const r = await fetch(u); if (!r.ok) throw new Error(`Personnage introuvable : ${u}`); return r; };

async function pixels(u: string): Promise<Pixels> {
  // les canaux geo et mat sont des nombres, pas des couleurs : aucune conversion permise
  const b = await createImageBitmap(await (await get(u)).blob(), { premultiplyAlpha: 'none', colorSpaceConversion: 'none' });
  const c = new OffscreenCanvas(b.width, b.height).getContext('2d', { willReadFrequently: true })!; c.drawImage(b, 0, 0); b.close();
  const d = c.getImageData(0, 0, c.canvas.width, c.canvas.height); return { w: d.width, h: d.height, data: d.data };
}
function cut(a: Pixels, x: number, y: number, w: number, h: number): Pixels {
  const data = new Uint8ClampedArray(w * h * 4); for (let j = 0; j < h; j++) data.set(a.data.subarray(((y + j) * a.w + x) * 4, ((y + j) * a.w + x + w) * 4), j * w * 4); return { w, h, data };
}
/** Pose un calque sur l'image qu'il complète, ancres confondues. */
export function compose(base: Frame, over: Frame): Frame {
  const b = base.surface.albedo, o = over.surface.albedo, ax = Math.max(base.ax, over.ax), ay = Math.max(base.ay, over.ay), w = ax + Math.max(b.w - base.ax, o.w - over.ax), h = ay + Math.max(b.h - base.ay, o.h - over.ay), blank = (): Pixels => ({ w, h, data: new Uint8ClampedArray(w * h * 4) }), s: Surface = { albedo: blank(), geo: blank(), mat: blank() };
  for (const f of [base, over]) { const a = f.surface.albedo; for (let y = 0; y < a.h; y++) for (let x = 0; x < a.w; x++) { const i = (y * a.w + x) * 4, q = ((y + ay - f.ay) * w + x + ax - f.ax) * 4; if (a.data[i + 3]) for (const c of ['albedo', 'geo', 'mat'] as const) s[c].data.set(f.surface[c].data.subarray(i, i + 4), q); } }
  return { surface: s, ax, ay };
}
/** Un calque posé sur son image, à la première utilisation ; toujours le même objet ensuite, la carte graphique le reconnaît. */
function layered(base: CharFrame, over: CharFrame): CharFrame {
  let f: Frame | null = null; const get = () => (f ??= compose(base, over)); return { get surface() { return get().surface; }, get ax() { return get().ax; }, get ay() { return get().ay; }, flame: base.flame, hand: base.hand, bell: base.bell };
}
/** Transforme un atlas décodé en clips. Les images ne sont découpées qu'à leur première utilisation. `base` : les clips que ses calques complètent. */
export function sliceAtlas(atlas: Surface, json: AtlasJson, base: CharSet = {}): CharSet {
  const pt = (l: Point[] | undefined, i: number): Vec3 | undefined => { const p = l?.[i]; return p ? { x: p[0], y: p[1], z: p[2] } : undefined; }, seen = new Map<string, Surface>();
  return Object.fromEntries(Object.entries(json.clips).map(([name, c]) => [name, {
    fps: c.fps, loop: c.loop, stride: c.stride, events: c.events,
    frames: c.frames.map(([x, y, w, h, ax, ay], i): CharFrame => { const under = c.over ? base[c.over]?.frames[i] : undefined, f: CharFrame = {
      get surface() { const k = `${x},${y}`; let s = seen.get(k); if (!s) { s = { albedo: cut(atlas.albedo, x, y, w, h), geo: cut(atlas.geo, x, y, w, h), mat: cut(atlas.mat, x, y, w, h) }; seen.set(k, s); } return s; },
      ax, ay, flame: pt(c.pts.flame, i), hand: pt(c.pts.hand, i), bell: pt(c.pts.bell, i),
    }; return under ? layered(under, f) : f; }),
  }]));
}
async function load(id: string, base?: CharSet): Promise<CharSet> {
  const [json, albedo, geo, mat] = await Promise.all([get(url(id, 'json')).then(r => r.json() as Promise<AtlasJson>), pixels(url(id, 'albedo.png')), pixels(url(id, 'geo.png')), pixels(url(id, 'mat.png'))]);
  return sliceAtlas({ albedo, geo, mat }, json, base);
}
let once: Promise<Record<CharId, CharSet>> | null = null;
export function loadChars(): Promise<Record<CharId, CharSet>> {
  return (once ??= Promise.all([load('hero'), load('veilleur'), load('corbeau')]).then(([hero, veilleur, corbeau]) => ({ hero, veilleur, corbeau })));
}
let late: Promise<void> | null = null;
/** Les planches des épisodes 3 et 6, fondues dans les mêmes clips : on les attend devant un écran noir, avant d'entrer dans un lieu. Sans elles le jeu tourne : il se rabat sur les poses communes. */
export function lateChars(): Promise<void> {
  return (late ??= loadChars().then(c => Promise.all(([['hero', 'hero2'], ['veilleur', 'veilleur2'], ['veilleur', 'veilleur3']] as const).map(async ([id, planche]) => { Object.assign(c[id], await load(planche, c[id])); }))).then(() => undefined, e => { console.warn(e); late = null; }));
}
