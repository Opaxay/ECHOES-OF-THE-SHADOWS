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
 *   fall land(_l) refuse(_l) (non de la tête) | knock_n(_l) un seul coup, 'knock' à 0,13 s, le poing contre le bois jusqu'à 0,2 s ; `hand` = ce poing | climb_n | wake_s (6,6 s) -> wake_haut_s (3,8 s, il cherche d'où vient le jour ; finit dans idle)
 *   lantern_lit (4 images), lantern_out : la lanterne seule, posée au sol.
 *   walk run raisewalk veilwalk veilwalkgo (et `_l`) sont peints sans les bottes : `leg_0..15` = botte droite, une tous les 22,5°, sens des aiguilles depuis l'est ; `leg_run_0..15` à la course.
 *   Planche 2 :
 *   `<anim>_c_<dir>` : la petite cloche sur la tête, sans lanterne (tout sauf wake et snuffed). Livrée en calque : la cloche seule, recomposée ici sur l'image nue.
 *   Planche 3 (tools/chars/hero_portee.ts), quand il a la petite cloche sur lui sans l'avoir sur la tête : `_b` à la main droite, `_ob` à la sangle, dans son dos, les deux mains prises. Images entières. `take_lb` : elle rentre sous la cape, il prend sa lanterne ; `put_b` : l'inverse ; `sort_b` (0,25 s) : elle en sort. `helm_on_b helm_off_b` : de sa main à sa tête, et retour.
 *   tete_nue (1,1 s, 'tape' à 0,36 et 0,57 s ; planche 4) : il allait partir sans sa petite cloche, les deux mains montent à sa tête et ne trouvent rien.
 *   helm_on helm_off (0,36 s) : 'helm' = l'instant où elle touche la tête (0,18 s), où elle la quitte (0,09 s).
 *   lit_dort_s (boucle) -> lit_reveil_s (7,7 s : 'retient' 'tire' 'rejette' 'pieds' 'pas') ; lit_vide_s : la couverture là où il l'a laissée.
 *     Ancre = DORTOIR_SPRITES.couverture.at ; drap et couverture compris. Il finit debout, de face, en (+2, +7) de l'ancre.
 *   saisit_n (1,9 s, mains vides) : la main droite monte (0,9 s), s'ouvre au-dessus d'une anse, se referme ('main' 1,27 s ; `hand` = (1,7 ; -5,4 ; 34)). Se tient sur sa dernière image.
 *   hesite_n (6,7 s, mains vides) : la même anse, mais la main tremble au-dessus, recule ; il se tourne vers sa gauche (3,2 s), baisse la tête (4,2 s), y retourne et la ferme ('main' 5,5 s, même `hand`). Se tient sur sa dernière image.
 *   pick_haut_n (1,4 s, 'prise' 0,64 s) place_haut_n (1,5 s, 'pose' 0,79 s) : une chose légère, debout sur un appui, prise et reposée des deux mains, par ses bords. De l'idle à l'idle_o, et retour.
 *   roue_prend_n(_l) (0,44 s) -> roue_tourne_n(_l) (boucle = un demi-tour de la roue du lavoir, image par image) -> roue_lache_n(_l) : debout à 15 px devant le moyeu. Lampe en main, la gauche travaille seule.
 *   monte_n(_l) (boucle, MONTEE de src/art/stride.ts) : deux marches ; bottes comprises. Le corps ne se déplace qu'en changeant d'image.
 *   sonde_e(_l) (1,8 s) -> [sonde_tient_e(_l) (2,5 s, il regarde derrière lui)] -> sonde_sort_e(_l) (1,5 s) : un genou au bord de l'eau, la main touche à 0,68 s, s'enfonce à 1,08 s, 13 px devant lui ; elle ressort, il se relève. Chacun se tient sur sa dernière image.
 *   s_affaisse (1,7 s) : part de l'idle. 'lache' -> 'sol' -> 'clochette' -> 'pose'. Se tient sur le tas.
 *   hale(_l) (boucle, 1 s, 'pas') hale_tient(_l) (boucle, 2 s) : il tire une corde derrière lui, bottes comprises ; il avance de `stride` px par boucle. `hand` = où la corde sort derrière son épaule gauche.
 *   LES RACCORDS (tools/chars/hero_gestes.ts, choisis par src/world/raccords.ts) : rien, `_l`, `_o` à deux mains sur un objet ; `_c` et `_oc` avec la petite cloche. `nu` : sans les bottes, que le jeu pose.
 *     idle_o walk_o run_o : il porte. `hand`, image par image dans tous les `_o`, `pick` et `place` : le point que serrent ses deux mains (la gauche seule avec la lanterne).
 *     nu : frein (3 images, il plante le pied et regarde encore devant) -> volte_<de><vers> sans autre direction (volte_ew_l : 3 images, 5 les bras chargés, 1 pour un quart de tour) | arret (0,35 s) derape (0,5 s)
 *     nu : depart (2 images, du repos au premier pas) | volte_haut_<de><vers>_l (lanterne levée) volte_voile_<de><vers>(_l _c) (voilé) : 3 images en demi-tour, 1 en quart de tour
 *     nu : cape_vient cape_va (marche <-> marche voilée), bras_monte_l bras_baisse_l (marche <-> lanterne levée), 0,2 s | sur place, bottes comprises : decouvre_l rabaisse_l | leve_poing_n(_l _c) (2 images) -> knock -> baisse_poing_n(_l _c) (0,3 s)
 *     pushwalk(_l _c) : marche de poussée, sans les bottes ; `push_rotate` y passe seul dès qu'un script déplace le corps. Mains à 14 px devant lui, z 20 (la gauche seule avec la lanterne). -> nu : lache_pousse (0,35 s)
 *     epaule_n(_l _c) (0,6 s) : un coup d'épaule dans ce qui ne cède pas, 'choc' à 0,17 s ; il est renvoyé d'un petit pas, dessiné sur place.
 *     échelle, n seulement : prend_echelle -> climb(_l) -> lache_echelle (en bas), enjambe (en haut, nu), descend (d'en haut). fall_l.
 *     tombe(_l) (0,5 s) : déséquilibre, bascule, 'plouf' (0,23 s), puis il s'enfonce, coupé à la surface.
 *     renverse(_l) (1,3 s) : 'choc' -> 'land' (assis) -> 'rise' ; il garde la lanterne. gisant_s (boucle, 4,8 s) : à terre, il respire ; se raccorde à la première image de wake.
 * VEILLEUR, sans ses jambes. Huit directions (e se s sw w nw n ne) :
 *   idle listen search alert | go (se met en marche) walk halt (finit son pas) | grope (cherche en marchant)
 *   spin_cw spin_ccw : tour complet sur lui-même, 32 images depuis l'est. bow_e bow_w (part de la dernière image de slam).
 *   Les passages, choisis par src/world/body.ts : cherche_cw cherche_ccw : le même tour, penché, en cherchant ; cesse_cw_e... (0,47 s) : il finit ce tour dans ce cap -> search.
 *     part (0,5 s) : go, quand il écoutait la main levée. Planche 2 : sursaut (5 images à 30 par seconde : reveil_debout entre 0,23 et 0,4 s) | oreille (10 images à 18 par seconde : listen de 0,06 à 0,33 s, puis de 1,56 à 1,83 s) | somme_cw somme_ccw : le tour complet, en dormant | plonge (0,53 s) : dort_debout -> le bas de salue, n s e w.
 *   leg_walk_0..15 : jambe droite (la gauche est le miroir) ; shade : ombre de contact de chaque cap.
 *   Jambes comprises, e et w seulement : sleep wake slam | elan (0,35 s, charge -> les bras levés de slam) | chute (2 images à 60 par seconde : slam entre 0,467 s et le choc).
 *   slam : 'swing' -> 'impact' (la cloche touche le sol au point `bell` de cette image) -> 'snuffed'.
 *   Planche 2, sans ses jambes : dort_debout (boucle, 5 s) remue (2,2 s, 'toll' 0,5 s) reveil_debout (1,6 s, 'toll' 0,4 s ; finit dans idle) : e se s sw w n.
 *     salue : n s e w ('main' 'salue' 'releve', 4,5 s) | penche_ecoute : n e w ('main' 'contact' 1,5 s, reste contre le mur ; pieds à 17 px d'un mur au nord, 33 px sur les côtés)
 *     effleure : e w ('souffle' 'contact' 1,5 s : son index touche la petite cloche ; 'retire' ; 3,8 s) | effleure_tete : e w (planche `tete`, 3,4 s, 'contact' 'contact' 'compris' : il cherche la petite cloche sur notre tête, et n'y trouve rien) | avale : e w, jambes comprises ('empoigne' 'haut' 'avale' 1 s 'ecrase' 1,5 s 'mange' 2,1 s), se tient sur sa dernière image : tools/chars/gardiens_prise.ts, distances et instants dans src/art/prise.ts.
 *     tend_n (boucle, 6 s) | tord_n (4 s : 'prise' 'force' 'cede' 2,7 s 'lache') : `hand` = main droite, la gauche est en face ; barreaux à 10 px au nord, de ±8 à ±21,6.
 *     empoigne (0,57 s, 'main') ouvre (marche, une main derrière lui) : e w, un battant et son anneau, à 25 px au nord et 48 px de haut.
 *   sonneur_attend (boucle) sonneur_sonne (2,2 s, 'toll' 0,5 s) sonneur_s_endort sonneur_dort (boucle) sonneur_se_reveille : d'un bloc, sans direction, corde comprise.
 *     Ancre au sol, sous le milieu du bord avant de sa pierre (assise à z 29, estrade à z 9).
 *   Planche 3, les attelés, vers l'est, jambes et ombre de contact COMPRISES ; `hand` = l'anneau de la bricole, dans le dos, où s'attache la corde.
 *     attele_e attele2_e (boucles, 4,6 s, le second une main sur la sangle ; mêmes corps, ils tirent avec le même clip).
 *     tire_e (1,85 s : 'toll' 'tend' 0,4 s 'pas') : l'image `i` se pose à HALAGE_BONDS[i] px du départ (src/art/stride.ts), jamais entre deux, sinon les pieds glissent. force_e : même durée, sur place ('lache').
 *     detele_e (3 s : 'toll' 0,5 'main' 1,1 'lache' 2,1 = la sangle quitte sa main) -> libre_e (boucle ; c'est `idle_e`, avec ses jambes). rattele_e (3,2 s : 'main' 0,8 'epaule' 1,8) : l'inverse.
 *     incline_e (3,4 s : 'main' 1,3 'salue' 2,4) : se tient sur sa dernière image.
 *     vieux_gisant (une image) -> vieux_part (3,5 s : 'cendre' 0,5 'etoffe' 1,8 ; les pieds d'abord, la main tendue en dernier ; il ne reste que l'étoffe). Ancre au sol, au milieu du corps, tête à l'est.
 *     vieux_cloche_roule (12 images pour un tour, vers l'est ; à l'envers vers l'ouest ; `stride` = px par tour), vieux_cloche_debout. bricole_vide bricole_petite : pendues, l'ancre au sol dessous, `hand` = le crochet, à z 33.
 *   Planche 4 (tools/chars/veilleur_veille.ts), le gardien du lavoir. Peintes vers l'est, jambes comprises, retournées par le jeu vers l'ouest ; `_lui` et `_reste` (le lit, ou le héros couché) ont la même ancre, ses pieds, et se jouent ensemble :
 *     chevet (8,8 s : au chevet d'un lit ; part d'idle et y revient) quitte (2,2 s : on l'a dérangé ; part de chevet à 5,25 s) | apres (7 s) court (2,5 s) : après son coup, il se tient sur sa dernière image.
 *     vers (sans ses jambes) -> arrache (0,35 s, comme elan) : ses mains vont à la lampe, entre la course et slam. agenouille (2,7 s, idle -> sleep). e w.
 * HÉROS, planche 4 : revient_s(_l) (2,25 s) : couché, il reprend sa lanterne (`_l`) et sa clochette par terre et se relève ; revient_seul_s(_l) : la clochette est restée à sa ceinture.
 *   main_vide_s (1,4 s, finit sur idle) : la main qui tient d'habitude la lanterne monte, vide ; il la regarde, la referme, la rouvre. tend_main_w (1,7 s, 'main' à 0,79 s, se tient sur sa dernière image) : la main ouverte va chercher ce qu'on lui tend, plus haut que ses yeux.
 * CORBEAU (e w). `hand` = la pointe du bec, image par image ; les lois du vol et les instants des gestes sont dans src/art/envol.ts, l'enchaînement dans src/world/crow.ts.
 *   idle look (tourne la tête vers nous) stare (nous regarde, en boucle) croak ('croak' : le bec s'ouvre) turn (demi-tour, finit de l'autre côté) pince ('prise') drop ('lache')
 *   takeoff ('pousse') -> fly (boucle) -> plane -> land ('wings' 'land') : chacun commence où finit l'autre, et commence ou finit sur `idle`.
 *   Avec le manteau, peint avec lui : prend_manteau ('mord' 'cede' 'tombe' 'prise') emporte_manteau (du sol) takeoff_manteau (d'un perchoir) fly_manteau land_manteau idle_manteau
 *     depose_manteau ('lache', encore en l'air) -> l'oiseau reprend `fly`, le manteau seul finit sur `tombe_manteau`, ancré où il s'arrête.
 *   Avec la lanterne du héros, que le jeu pend à `hand` (src/levels/oubli.corbeau.ts ; images et instants : envol.ts, RETOUR) : prend_lanterne -> emporte_lanterne -> fly_lanterne (boucle)
 *     vient_lanterne (planés, battements, freinage, il touche, plie, replie ses ailes) -> garde_lanterne (posé, il attend, en boucle) -> tend_lanterne -> offre_lanterne (penché, il la tient à portée de main).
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
  const out: CharSet = {}; for (const [name, c] of Object.entries(json.clips)) out[name] = {
    fps: c.fps, loop: c.loop, stride: c.stride, events: c.events,
    frames: c.frames.map(([x, y, w, h, ax, ay], i): CharFrame => { const under = c.over ? (base[c.over] ?? out[c.over])?.frames[i] : undefined, f: CharFrame = {
      get surface() { const k = `${x},${y}`; let s = seen.get(k); if (!s) { s = { albedo: cut(atlas.albedo, x, y, w, h), geo: cut(atlas.geo, x, y, w, h), mat: cut(atlas.mat, x, y, w, h) }; seen.set(k, s); } return s; },
      ax, ay, flame: pt(c.pts.flame, i), hand: pt(c.pts.hand, i), bell: pt(c.pts.bell, i),
    }; return under ? layered(under, f) : f; }),
  };
  return out;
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
/** Les planches des épisodes 3 et 6, puis la cloche gravée qui se pose dessus, fondues dans les mêmes clips : on les attend devant un écran noir, avant d'entrer dans un lieu. Sans elles le jeu tourne : il se rabat sur les poses communes. */
export function lateChars(): Promise<void> {
  return (late ??= loadChars().then(c => Promise.all(([['hero', 'hero2'], ['hero', 'hero3'], ['veilleur', 'veilleur2'], ['veilleur', 'veilleur3'], ['veilleur', 'veilleur4'], ['hero', 'hero4'], ['veilleur', 'course'], ['veilleur', 'tete'], ['veilleur', 'bras']] as const).map(async ([id, planche]) => { Object.assign(c[id], await load(planche, c[id])); })).then(async () => { Object.assign(c.veilleur, await load('oiseau', c.veilleur)); const g = await load('veilleur5'); for (const k of Object.keys(g)) delete c.veilleur[`oiseau_${k}`]; Object.assign(c.veilleur, g);
    // la planche du lit : ses gestes à lui, et celui du héros dont la main est prise
    for (const [k, q] of Object.entries(await load('lit'))) c[k.startsWith('chevet_') ? 'veilleur' : 'hero'][k] = q;
    // le lit vide : ce qu'il fait quand il s'en aperçoit
    Object.assign(c.veilleur, await load('decouvre')); })).then(() => undefined, e => { console.warn(e); late = null; }));
}
