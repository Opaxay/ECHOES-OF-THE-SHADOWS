/**
 * RENDU. WebGL2 pur, image interne 480x270.
 *   G-buffer → visibilité par lumière (rayons dans les voxels) → éclairage → air → particules → flou → étalonnage → écran
 * Tout ce qui vit sur la carte graphique est dans Gpu et se reconstruit après une perte de contexte.
 */
import { VIEW_H, VIEW_W, type DrawSprite, type Frame, type Light, type Occluder, type PlacedObject, type RoomArt, type Renderer, type Scene, type Screen, type Sonar, type Vec2, type VoxelModel } from '../core/types';
import { braseroAllume, bougieAllumee } from '../art/models/props';
import { lampeAllumee } from '../art/models/rue';
import { rampe } from '../art/models/theatre';
import { depthFactor, voxelFrame } from '../art/voxsprite';
import { paintShade } from '../puppets';
import { Allure, Montre } from './allure';
import { type TallMap, reliefOf, reliefTexture } from './relief';
import { SpriteAtlas } from './atlas';
import { bindTarget, Program, target, texture, type GL, type Target } from './gl';
import { AIR_FS, PARTICLE_FS, PARTICLE_VS } from './shaders/air';
import { QUAD } from './shaders/common';
import { DECOR_FS, SPRITE_FS, SPRITE_VS } from './shaders/gbuffer';
import { DISC_FS, LAYER_FS, LAYER_VS, LIGHT_FS } from './shaders/light';
import { BLIT_FS, DOWN_FS, EMBER_FS, EMBER_VS, EMBERS, POST_FS, UP_FS } from './shaders/post';
import { HERO_SHADOW_FS, SHADOW_FS } from './shaders/shadow';
import { HELMET_FS, SOUND_FS } from './shaders/son';
import { letsOut, madeBy, MAX_WAVES } from '../world/son';
import { fitViewport, type Viewport } from './viewport';
import { PosedVoxels, shadowModel, VoxelAtlas } from './voxels';

const unit = (k: number) => Math.min(1, Math.max(0, k));
const MAX_LIGHTS = 6, MAX_OBJ = 16, MAX_OCC = 32, MAX_CLOTH = 8, MAX_SCREEN = 16, MAX_BELIEF = 8, MAX_SHAFT = 8, MAX_SPRITES = 256, MAX_PART = 2048, MAX_HEAT = 12;
/** Mêmes formes, braises en plus : l'image change quand une flamme brûle là, l'ombre non. */
const LIT: Partial<Record<VoxelModel['id'], VoxelModel>> = { brasero: braseroAllume(), bougie: bougieAllumee(), lampe_fenetre: lampeAllumee(), lampe_rampe: rampe(0, true), lampe_rampe_mi: rampe(1, true), lampe_rampe_haut: rampe(2, true) };
/** Ce que le son en dit : le métal répond longtemps et serré, l'étoffe presque pas, le reste entre les deux. */
const METAL = new Set<string>(['cage', 'poisson_tole', 'seau', 'chandelier', 'brasero', 'lampe_fenetre', 'patere', 'cloche_petite', 'lampe_rampe', 'lampe_rampe_mi', 'lampe_rampe_haut', 'chariot', 'tas_lampiste']), SOFT = new Set<string>(['manteau', 'grand_manteau', 'manteau_linge', 'drap', 'chapeau', 'poupee', 'cerfvolant', 'habit', 'chale', 'cape_theatre', 'grand_cerfvolant']);
const KIND_DECOR = 1, KIND_CLOTH = 2, KIND_SPRITE = 3, KIND_VOXEL = 4, /** drap mobile : au soleil partout */ LOOSE = 2, /** corps que le son ne dessine pas */ MUTE = 1, /** trait creusé dans le décor */ CREUX = 3, SPRITE_STRIDE = 16, PART_STRIDE = 9;

/** Masque du soleil réduit par carreaux de 8 px : dit si une flamme se trouve en plein jour. */
interface DayMap { w: number; h: number; r: Float32Array; g: Float32Array }
/** Images d'une salle, gardées en mémoire pour survivre à une perte de contexte. */
interface RoomImages { art: RoomArt; albedo: ImageBitmap; geo: ImageBitmap; mat: ImageBitmap; sun: ImageBitmap | null; layers: ImageBitmap[]; day: DayMap | null; tall: TallMap }
interface RoomTextures { w: number; h: number; albedo: WebGLTexture; geo: WebGLTexture; mat: WebGLTexture; sun: WebGLTexture | null; noon: WebGLTexture | null; tall: TallMap; relief: WebGLTexture | null; art: RoomArt; layers: { tex: WebGLTexture; w: number; h: number }[] }

class Gpu {
  readonly gbuf: Target; readonly sh0: Target; readonly sh1: Target; readonly lit: Target; readonly air: Target; readonly post: Target; readonly bloom: Target[];
  /** sous la cloche : ombres des ondes (8 canaux), traits, image finale */
  readonly sw0: Target; readonly sw1: Target; readonly lines: Target; readonly helm: Target; readonly pSound: Program; readonly pHelm: Program;
  readonly pDecor: Program; readonly pSprite: Program; readonly pShadow: Program; readonly pHero: Program; readonly pLight: Program; readonly pLayer: Program; readonly pDisc: Program;
  readonly pAir: Program; readonly pPart: Program; readonly pDown: Program; readonly pUp: Program; readonly pPost: Program; readonly pEmber: Program; readonly pBlit: Program;
  readonly empty: WebGLVertexArrayObject; readonly vaoSprite: WebGLVertexArrayObject; readonly vaoPart: WebGLVertexArrayObject; readonly bufSprite: WebGLBuffer; readonly bufPart: WebGLBuffer;
  readonly atlas: SpriteAtlas; readonly shade: WebGLTexture; vox: VoxelAtlas; shadeClean = false;
  readonly rooms = new Map<string, RoomTextures>();

  constructor(readonly gl: GL, models: readonly VoxelModel[]) {
    if (!gl.getExtension('EXT_color_buffer_float') && !gl.getExtension('EXT_color_buffer_half_float') && !gl.isContextLost()) throw new Error('cibles flottantes indisponibles');
    const W = VIEW_W, H = VIEW_H, C8 = gl.RGBA8, HDR = gl.RGBA16F;
    this.gbuf = target(gl, W, H, [C8, C8, C8], { depth: true });
    this.sh0 = target(gl, W, H, [C8]); this.sh1 = target(gl, W, H, [C8]);
    this.lit = target(gl, W, H, [HDR]); this.air = target(gl, W, H, [HDR], { linear: true }); this.post = target(gl, W, H, [C8], { linear: true });
    this.bloom = [1, 2, 3, 4].map(k => target(gl, W >> k, H >> k, [HDR], { linear: true }));
    this.sw0 = target(gl, W, H, [C8]); this.sw1 = target(gl, W, H, [C8]); this.lines = target(gl, W, H, [C8], { linear: true }); this.helm = target(gl, W, H, [C8], { linear: true });
    this.pSound = new Program(gl, 'son', QUAD, SOUND_FS); this.pHelm = new Program(gl, 'cloche', QUAD, HELMET_FS);
    this.pDecor = new Program(gl, 'decor', QUAD, DECOR_FS); this.pSprite = new Program(gl, 'sprite', SPRITE_VS, SPRITE_FS);
    this.pShadow = new Program(gl, 'ombre', QUAD, SHADOW_FS); this.pHero = new Program(gl, 'heros', QUAD, HERO_SHADOW_FS);
    this.pLight = new Program(gl, 'lumiere', QUAD, LIGHT_FS); this.pLayer = new Program(gl, 'lointain', LAYER_VS, LAYER_FS); this.pDisc = new Program(gl, 'grand soleil', QUAD, DISC_FS); this.pAir = new Program(gl, 'air', QUAD, AIR_FS);
    this.pPart = new Program(gl, 'particules', PARTICLE_VS, PARTICLE_FS); this.pDown = new Program(gl, 'descente', QUAD, DOWN_FS);
    this.pUp = new Program(gl, 'montee', QUAD, UP_FS); this.pPost = new Program(gl, 'etalonnage', QUAD, POST_FS); this.pEmber = new Program(gl, 'braises', EMBER_VS, EMBER_FS); this.pBlit = new Program(gl, 'ecran', QUAD, BLIT_FS);
    for (const p of [this.pDecor, this.pSprite, this.pShadow, this.pHero, this.pLight, this.pLayer, this.pDisc, this.pAir, this.pPart, this.pDown, this.pUp, this.pPost, this.pEmber, this.pBlit, this.pSound, this.pHelm]) p.check();
    this.empty = gl.createVertexArray()!;
    const instanced = (stride: number, sizes: number[], count: number): [WebGLVertexArrayObject, WebGLBuffer] => {
      const vao = gl.createVertexArray()!, buf = gl.createBuffer()!; gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, buf); gl.bufferData(gl.ARRAY_BUFFER, count * stride * 4, gl.DYNAMIC_DRAW);
      let off = 0; sizes.forEach((n, i) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, n, gl.FLOAT, false, stride * 4, off * 4); gl.vertexAttribDivisor(i, 1); off += n; });
      return [vao, buf];
    };
    [this.vaoSprite, this.bufSprite] = instanced(SPRITE_STRIDE, [4, 4, 4, 4], MAX_SPRITES);
    [this.vaoPart, this.bufPart] = instanced(PART_STRIDE, [4, 4, 1], MAX_PART);
    this.atlas = new SpriteAtlas(gl); this.vox = new VoxelAtlas(gl, models); this.shade = texture(gl, W, H, C8);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE);
  }
  addRoom(r: RoomImages) {
    const gl = this.gl, up = (b: ImageBitmap) => { const t = texture(gl, b.width, b.height, gl.RGBA8); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, gl.RGBA, gl.UNSIGNED_BYTE, b); return t; };
    this.dropRoom(r.art.id);
    this.rooms.set(r.art.id, { w: r.albedo.width, h: r.albedo.height, albedo: up(r.albedo), geo: up(r.geo), mat: up(r.mat), sun: r.sun ? up(r.sun) : null, noon: r.day && noonMap(gl, r.day), tall: r.tall, relief: null, art: r.art, layers: r.layers.map(b => ({ tex: up(b), w: b.width, h: b.height })) });
  }
  dropRoom(id: string) { const t = this.rooms.get(id); if (!t) return; for (const x of [t.albedo, t.geo, t.mat, t.sun, t.noon, t.relief, ...t.layers.map(l => l.tex)]) this.gl.deleteTexture(x); this.rooms.delete(id); }
}

/** Images du lieu suivant, demandées pendant qu'on joue : le noir entre deux lieux n'attend plus le réseau. */
const avance = new Map<string, Promise<Blob>>();
async function demander(path: string, priority: RequestPriority = 'auto'): Promise<Blob> { const res = await fetch(import.meta.env.BASE_URL + path, { priority }); if (!res.ok) throw new Error(`image introuvable : ${path}`); return res.blob(); }
export function devancer(art: RoomArt): void {
  avance.clear(); for (const p of [art.albedo, art.geo, art.mat, art.sun, ...(art.layers ?? []).map(l => l.image)]) if (p) { const q = demander(p, 'low'); q.catch(() => { avance.delete(p); }); avance.set(p, q); }
}
async function loadImage(path: string): Promise<ImageBitmap> {
  const q = avance.get(path); avance.delete(path);
  return createImageBitmap(await (q ? q.catch(() => demander(path)) : demander(path)), { premultiplyAlpha: 'none', colorSpaceConversion: 'none' }); // ce sont des données, pas une photo
}

function dayMap(sun: ImageBitmap): DayMap {
  const W = sun.width, H = sun.height, c = new OffscreenCanvas(W, H).getContext('2d')!; c.drawImage(sun, 0, 0);
  const px = c.getImageData(0, 0, W, H).data, w = Math.ceil(W / 8), h = Math.ceil(H / 8), r = new Float32Array(w * h), g = new Float32Array(w * h);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const i = (y * W + x) * 4, k = (y >> 3) * w + (x >> 3); r[k]! += px[i]! / 255 / 64; g[k]! += px[i + 1]! / 255 / 64; }
  return { w, h, r, g };
}
/** Où le soleil peint arrive (une case de marge) : ailleurs, inutile de chercher ce qui l'arrête. */
function noonMap(gl: GL, d: DayMap): WebGLTexture {
  const t = texture(gl, d.w, d.h, gl.RG8), out = new Uint8Array(d.w * d.h * 2);
  for (let y = 0; y < d.h; y++) for (let x = 0; x < d.w; x++) for (let j = Math.max(0, y - 1); j <= Math.min(d.h - 1, y + 1); j++) for (let i = Math.max(0, x - 1); i <= Math.min(d.w - 1, x + 1); i++) { const k = j * d.w + i, o = (y * d.w + x) * 2; if (d.r[k]! > 0) out[o] = 255; if (d.g[k]! > 0) out[o + 1] = 255; }
  gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, d.w, d.h, gl.RG, gl.UNSIGNED_BYTE, out); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4); return t;
}
/** Hauteur de chaque pixel du décor : de quoi savoir ce qui passe devant le héros. */
function tallMap(geo: ImageBitmap): TallMap {
  const w = geo.width, h = geo.height, c = new OffscreenCanvas(w, h).getContext('2d')!; c.drawImage(geo, 0, 0); const px = c.getImageData(0, 0, w, h).data, z = new Uint8Array(w * h);
  for (let i = 0; i < z.length; i++) z[i] = px[i * 4 + 2]!; return { w, h, z };
}
/** Part du corps (0..1) masquée par un pilier, un drap, un mur, un géant : quinze points, des bottes au capuchon. `front` : draps mobiles et grands corps, absents du décor peint. */
function hiddenAt(t: TallMap, x: number, y: number, z: number, front: readonly DrawSprite[]): number {
  const veiled = (X: number, Y: number) => front.some(d => { const a = d.frame.surface.albedo, w = a.w, i = X - Math.round(d.x) + (d.flipX ? w - 1 - d.frame.ax : d.frame.ax), j = Y - Math.round(d.y) + Math.round(d.z ?? 0) + d.frame.ay; return i >= 0 && j >= 0 && i < w && j < a.h && a.data[(j * w + (d.flipX ? w - 1 - i : i)) * 4 + 3]! > 127; });
  let n = 0; for (const up of [6, 13, 20, 27, 34]) for (const dx of [-5, 0, 5]) { const X = Math.round(x + dx), Y = Math.round(y - z - up); if (veiled(X, Y) || (X >= 0 && Y >= 0 && X < t.w && Y < t.h && Y + t.z[Y * t.w + X]! > y + 3)) n++; } return n / 15;
}
/** Ensoleillement 0..1 autour d'un point du sol, assez flou pour qu'un rayon de roue ne fasse pas clignoter la lanterne. */
function dayAt(d: DayMap, ch: 'r' | 'g', x: number, y: number): number {
  const v = d[ch];
  let s = 0, k = 0; const cx = x / 8 - .5, cy = y / 8 - .5;
  for (let j = Math.floor(cy) - 2; j <= cy + 3; j++) for (let i = Math.floor(cx) - 2; i <= cx + 3; i++) {
    const w = Math.max(0, 3 - Math.abs(i - cx)) * Math.max(0, 3 - Math.abs(j - cy)); k += w; if (i >= 0 && j >= 0 && i < d.w && j < d.h) s += w * v[j * d.w + i]!;
  }
  return s / k;
}

class GameRenderer implements Renderer {
  private canvas!: HTMLCanvasElement; private gl!: GL; private gpu: Gpu | null = null;
  private readonly models = new Map<string, { model: VoxelModel; tile: number }>(); private modelList: VoxelModel[] = [];
  private readonly rooms = new Map<string, RoomImages>(); private current = '';
  private readonly view: Viewport = { x: 0, y: 0, w: VIEW_W, h: VIEW_H, scale: 1, integer: true }; private dpr = 1;
  private readonly shadeCtx = new OffscreenCanvas(VIEW_W, VIEW_H).getContext('2d', { alpha: false, willReadFrequently: true })!;

  // tampons réutilisés à chaque image
  private readonly posed = Array.from({ length: MAX_OBJ }, () => new PosedVoxels()); private nPosed = 0;
  private readonly lp = new Float32Array(28); private readonly lc = new Float32Array(28); private readonly front = new Float32Array(28); private nL = 0; private nLSun = 0;
  private readonly rows = [0, 1, 2, 3, 4, 5].map(() => new Float32Array(MAX_OBJ * 4));
  private readonly base = new Float32Array(MAX_OBJ * 4); private nBase = 0;
  private readonly occA = new Float32Array(MAX_OCC * 4); private readonly occB = new Float32Array(MAX_OCC * 4);
  private readonly cloth = new Float32Array(MAX_CLOTH * 4); private readonly clothY = new Float32Array(MAX_CLOTH * 4); private nCloth = 0;
  private readonly scr = new Float32Array(MAX_SCREEN * 4); private readonly scrY = new Float32Array(MAX_SCREEN * 4); private nScr = 0;
  private readonly contact = new Float32Array(MAX_OBJ * 4); private readonly contactLow = new Float32Array(MAX_OBJ * 4);
  private readonly wave = new Float32Array(MAX_WAVES * 4); private readonly waveAt = new Float32Array(MAX_WAVES * 4); private readonly heat = new Float32Array(MAX_HEAT * 4); private readonly hard = new Float32Array(17);
  private readonly bRect = new Float32Array(MAX_BELIEF * 4); private readonly bAmt = new Float32Array(MAX_BELIEF * 4);
  private readonly shaft0 = new Float32Array(MAX_SHAFT * 4); private readonly shaft1 = new Float32Array(MAX_SHAFT * 4);
  private readonly inst = new Float32Array(MAX_SPRITES * SPRITE_STRIDE); private nInst = 0; private readonly part = new Float32Array(MAX_PART * PART_STRIDE);
  /** ce que la cloche écrase : la lanterne près du héros telle qu'on l'a vue brûler (le jeu l'a peut-être déjà coupée), sinon lui */
  private readonly lamp = { x: 0, y: 0, z: 0, radius: 150, r: 1, g: .7, b: .4, lit: false };
  private readonly carried: boolean[] = []; private readonly relief: boolean[] = [];
  private camX = 0; private camY = 0; private shakeX = 0; private shakeY = 0; private heroOn = false; private ghost = 0; private vu = 0;

  async init(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    const gl = canvas.getContext('webgl2', { alpha: false, antialias: false, depth: false, stencil: false, powerPreference: 'high-performance' });
    if (!gl) throw new Error('WebGL2 est nécessaire');
    this.gl = gl; this.rebuild(); const info = gl.getExtension('WEBGL_debug_renderer_info'); this.card = String(gl.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : gl.RENDERER));
    canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); this.gpu = null; });
    canvas.addEventListener('webglcontextrestored', () => this.rebuild());
  }
  private rebuild() { this.montre = new Montre(this.gl); this.gpu = new Gpu(this.gl, this.modelList); for (const r of this.rooms.values()) this.gpu.addRoom(r); }

  async loadRoom(art: RoomArt) {
    if (!this.rooms.has(art.id)) {
      const [albedo, geo, mat, sun, layers] = await Promise.all([loadImage(art.albedo), loadImage(art.geo), loadImage(art.mat), art.sun ? loadImage(art.sun) : null, Promise.all((art.layers ?? []).map(l => loadImage(l.image)))]);
      const r: RoomImages = { art, albedo, geo, mat, sun, layers, day: sun && dayMap(sun), tall: tallMap(geo) }; this.rooms.set(art.id, r); this.gpu?.addRoom(r);
    }
    // un lieu rouvert a ses propres lointains, qu'il fait glisser : ce sont les siens qu'on dessine, pas ceux de la première fois
    for (const r of [this.rooms.get(art.id), this.gpu?.rooms.get(art.id)]) if (r) r.art = art;
    const old = [...this.rooms.keys()].filter(k => k !== art.id && k !== this.current); // la salle courante et la précédente suffisent
    for (const k of old) { this.rooms.delete(k); this.gpu?.dropRoom(k); }
    this.current = art.id;
  }

  registerModels(models: VoxelModel[]) {
    for (const m of models) { const known = this.models.get(m.id); if (known) { this.modelList[known.tile] = m; known.model = m; } else { this.models.set(m.id, { model: m, tile: this.modelList.length }); this.modelList.push(m); } }
    if (this.gpu) { this.gl.deleteTexture(this.gpu.vox.tex); this.gpu.vox = new VoxelAtlas(this.gl, this.modelList); }
  }

  resize(cssW: number, cssH: number, dpr: number) {
    this.dpr = dpr; const w = Math.max(1, Math.round(cssW * dpr)), h = Math.max(1, Math.round(cssH * dpr));
    if (this.canvas.width !== w || this.canvas.height !== h) { this.canvas.width = w; this.canvas.height = h; }
    fitViewport(w, h, this.view);
  }
  private readonly allure = new Allure(); private montre: Montre | null = null; private drawn = false; private card = '';
  pace(ms: number) { if (this.drawn) this.allure.pas(ms, this.montre?.prendre()); this.drawn = false; } // rien de dessiné entre-temps (une page couvre tout) : ça ne dit rien
  get measure() { const a = this.allure, r = (x: number) => Math.round(x * 10) / 10; return { frame: r(a.image), gpu: r(a.carte), level: a.palier, card: this.card }; }
  /**
   * Sous le noir du lancement (les scènes données sont fondues au noir). Le pilote ne finit ses programmes qu'à la première image qui s'en sert : dessinées ici, elles ne figeront pas le menu une ou plusieurs secondes sous la souris.
   * Puis on chronomètre : une carte lente part tout de suite du palier qu'elle tient, au lieu d'y arriver après cinq secondes de retard.
   */
  async roder(scenes: readonly Scene[]) {
    const last = scenes[scenes.length - 1]; if (!last || !this.gpu) return; for (const s of scenes) { this.render(s); this.finir(); await new Promise(r => { setTimeout(r); }); } // un souffle entre deux : la braise vit, la musique se prépare
    this.allure.partir(this.mesurer(last), () => this.mesurer(last)); this.drawn = false;
  }
  private finir() { this.gl.readPixels(0, 0, 1, 1, this.gl.RGBA, this.gl.UNSIGNED_BYTE, new Uint8Array(4)); }
  /** ce que la carte met à finir une image, ms : la meilleure de trois, le premier essai la trouve parfois endormie. Occupée ailleurs (processeur), elle n'attend pas : 0 */
  private mesurer(s: Scene): number {
    let best = Infinity; for (let i = 0; i < 3 && best > 8; i++) { const a = performance.now(); this.render(s); const b = performance.now(); this.finir(); const c = performance.now(); best = Math.min(best, c - b < 3 ? 0 : c - a); } return best;
  }
  /** Palier imposé, pour comparer au labo. */
  set level(n: number) { this.allure.palier = n; }
  toView(cssX: number, cssY: number): Vec2 { const v = this.view; return { x: (cssX * this.dpr - v.x) / v.scale, y: (cssY * this.dpr - v.y) / v.scale }; }

  render(scene: Scene) {
    const gpu = this.gpu, gl = this.gl; if (!gpu || gl.isContextLost()) return;
    const room = gpu.rooms.get(scene.roomId) ?? gpu.rooms.get(this.current) ?? null;
    this.collect(scene); this.drawn = true; this.montre?.debut();
    gl.disable(gl.BLEND); gl.disable(gl.SCISSOR_TEST); gl.disable(gl.CULL_FACE);
    const son = scene.sonar && scene.sonar.k > 0 ? scene.sonar : null, seen = !son || son.k < 1; // cloche en place : plus une lumière à calculer
    this.drawGBuffer(gpu, room, scene); if (seen) this.drawShadows(gpu, room, scene); this.drawShade(gpu, scene);
    gl.bindVertexArray(gpu.empty);
    if (seen) { this.drawLight(gpu, room, scene); this.drawAir(gpu, scene); this.drawParticles(gpu, scene); this.drawPost(gpu, scene); }
    if (son) this.drawSound(gpu, scene, son);
    this.present(son ? gpu.helm : gpu.post); this.montre?.fin();
  }

  // ───────────── préparation ─────────────
  private collect(s: Scene) {
    const k = s.post.shake, t = s.time; // secousse en pixels entiers, deux fréquences incommensurables pour ne pas osciller
    this.shakeX = Math.round(k * Math.sin(t * 71.3) * (.6 + .4 * Math.sin(t * 133.7))); this.shakeY = Math.round(k * .8 * Math.sin(t * 93.1 + 1.7)) - (s.post.jolt ?? 0);
    this.camX = Math.round(s.cam.x) + this.shakeX; this.camY = Math.round(s.cam.y) + this.shakeY;

    const lights = s.lights, m = this.lamp, hero = s.heroShadow.pos; let n = 0, lantern: Light | null = null;
    for (const l of lights) if (n < MAX_LIGHTS && l.intensity > 0 && l.radius > 0) { this.putLight(n++, l, s); if (isLantern(l)) lantern = l; }
    if (s.post.snuff === 0) {
      m.lit = lantern !== null && Math.hypot(lantern.pos.x - hero.x, lantern.pos.y - hero.y) < 80;
      if (lantern && m.lit) { m.x = lantern.pos.x; m.y = lantern.pos.y; m.z = lantern.pos.z; m.radius = lantern.radius; m.r = lantern.color[0]; m.g = lantern.color[1]; m.b = lantern.color[2]; } else { m.x = hero.x; m.y = hero.y; m.z = 18; }
    } else if (m.lit && !lantern && s.post.snuff < .4 && n < MAX_LIGHTS) { const o = n++ * 4; this.lp[o] = m.x; this.lp[o + 1] = m.y; this.lp[o + 2] = m.z; this.lp[o + 3] = m.radius; this.lc[o] = m.r; this.lc[o + 1] = m.g; this.lc[o + 2] = m.b; this.lc[o + 3] = 1; this.front[o] = s.ambience.sunWash ?? 1; this.front[o + 1] = m.radius; }
    this.nL = n; const a = s.ambience, sun = a.sunColor[0] + a.sunColor[1] + a.sunColor[2] > .001; this.nLSun = n + (sun ? 1 : 0);
    if (sun) { const d = a.sunDir, h = Math.hypot(d.x, d.y, d.z) || 1, o = n * 4; this.lp[o] = d.x / h; this.lp[o + 1] = d.y / h; this.lp[o + 2] = d.z / h; this.lp[o + 3] = -1; this.lc[o] = a.sunColor[0]; this.lc[o + 1] = a.sunColor[1]; this.lc[o + 2] = a.sunColor[2]; this.lc[o + 3] = 1; }

    for (let i = 0; i < s.objects.length && i < MAX_OBJ; i++) { const o = s.objects[i]!, m = this.models.get(o.model), q = i * 4, b = this.base; b[q] = Math.round(o.pos.y); b[q + 1] = o.pos.y; b[q + 2] = m ? 1 / depthFactor(m.model) : 1; b[q + 3] = o.pos.x - Math.round(o.pos.x); }
    this.nBase = Math.min(MAX_OBJ, s.objects.length); this.nPosed = 0;
    for (let i = 0; i < s.objects.length && this.nPosed < MAX_OBJ; i++) {
      const o = s.objects[i]!, m = this.models.get(o.model); if (!m || !o.castsShadow) continue;
      const p = this.posed[this.nPosed]!, q = this.nPosed++ * 4; p.set(o, shadowModel(m.model), this.gpu!.vox.tile[m.tile]!, i + 1); p.auSol = typeof o.auSol === 'number' ? 1 + o.auSol : o.auSol ? .5 : 0;
      this.contact[q] = p.cx; this.contact[q + 1] = p.cy; this.contact[q + 2] = o.visible ? Math.max(3, p.foot + 2.5) : .01; this.contactLow[q] = p.low;
    }
    let c = 0;
    // les plus proches de l'image d'abord : une rue peut avoir vingt fenêtres
    const off = (e: Screen) => Math.max(e.x0 - this.camX - VIEW_W, this.camX - e.x1, 0) + Math.max(e.y - e.z1 - this.camY - VIEW_H, this.camY - e.y + e.z0, 0), near = [...s.screens].sort((a, b) => off(a) - off(b));
    const loose = (e: Screen) => s.sprites.some(d => d.cloth && Math.abs(d.y - e.y) < 1.5 && d.x < e.x1 && d.x >= e.x0 - d.frame.surface.albedo.w);
    const still = (e: Screen) => e.sunny && !loose(e);
    for (const e of [...near.filter(e => !still(e)), ...near.filter(still)]) if (e.cloth && c < MAX_CLOTH) { const q = c++ * 4; this.cloth[q] = e.x0; this.cloth[q + 1] = e.x1; this.cloth[q + 2] = e.z0; this.cloth[q + 3] = e.z1; this.clothY[q] = e.y; this.clothY[q + 1] = still(e) ? 1 : 0; }
    this.nCloth = c; c = 0;
    for (const e of near) if (c < MAX_SCREEN && off(e) < 40) { const q = c++ * 4; this.scr[q] = e.x0; this.scr[q + 1] = e.x1; this.scr[q + 2] = e.z0; this.scr[q + 3] = e.z1; this.scrY[q] = e.y; this.scrY[q + 1] = e.cloth ? 1 : 0; this.scrY[q + 2] = e.sunny ? 1 : 0; }
    this.nScr = c;
  }
  private putLight(i: number, l: Light, s: Scene) {
    const t = s.time * 9 + i * 7.31, w = Math.sin(t) * .5 + Math.sin(t * 2.17 + 1.3) * .3 + Math.sin(t * .37) * .2; // la flamme respire ; sa position ne bouge pas, les ombres du joueur doivent rester fiables
    // l'œil s'accommode : en plein soleil une flamme pâlit, sans quoi le sol sature et les ombres du soleil s'effacent
    const c = s.ambience.sunColor, room = this.rooms.get(s.roomId), day = room?.day ? dayAt(room.day, s.ambience.sunChannel ?? 'r', l.pos.x, l.pos.y) * Math.min(1, Math.max(c[0], c[1], c[2])) : 0;
    const k = l.intensity * (1 + l.flicker * .16 * w) * (1 - .62 * day), o = i * 4;
    this.lp[o] = l.pos.x; this.lp[o + 1] = l.pos.y; this.lp[o + 2] = l.pos.z; this.lp[o + 3] = l.radius * (1 + l.flicker * .025 * w);
    this.lc[o] = l.color[0] * k; this.lc[o + 1] = l.color[1] * k; this.lc[o + 2] = l.color[2] * k; this.lc[o + 3] = l.castsShadow ? 1 : l.lointaine ? .25 : 0; this.front[o] = l.intensity * (s.ambience.sunWash ?? 1); this.front[o + 1] = l.radius; this.carried[i] = isLantern(l) || l.id.startsWith('lampe:'); this.relief[i] = !!l.relief;
  }

  // ───────────── passes ─────────────
  private drawGBuffer(gpu: Gpu, room: RoomTextures | null, s: Scene) {
    const gl = this.gl; bindTarget(gl, gpu.gbuf); gl.enable(gl.DEPTH_TEST); gl.depthMask(true); gl.depthFunc(gl.ALWAYS); gl.bindVertexArray(gpu.empty);
    gpu.pDecor.use().i2('u_cam', this.camX, this.camY).tex('u_alb', 0, room?.albedo ?? null).tex('u_geo', 1, room?.geo ?? null).tex('u_mat', 2, room?.mat ?? null).i2('u_size', room?.w ?? 0, room?.h ?? 0).f('u_crest', s.ambience.crest ?? 0)
      .i('u_nScr', this.nScr).v4('u_scr', this.scr, this.nScr).v4('u_scrY', this.scrY, this.nScr);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.depthFunc(gl.LEQUAL);
    if (!this.packSprites(gpu, s)) this.packSprites(gpu, s); // l'atlas a débordé et s'est vidé : un second essai suffit
    if (this.nInst) {
      gl.bindVertexArray(gpu.vaoSprite); gl.bindBuffer(gl.ARRAY_BUFFER, gpu.bufSprite); gl.bufferSubData(gl.ARRAY_BUFFER, 0, this.inst, 0, this.nInst * SPRITE_STRIDE);
      gpu.pSprite.use().i2('u_cam', this.camX, this.camY).f2('u_pied', s.heroShadow.pos.x, s.heroShadow.pos.y).tex('u_alb', 0, gpu.atlas.tex[0]!).tex('u_geo', 1, gpu.atlas.tex[1]!).tex('u_mat', 2, gpu.atlas.tex[2]!)
        .tex('u_murA', 3, room?.albedo ?? null).tex('u_murG', 4, room?.geo ?? null).tex('u_murM', 5, room?.mat ?? null);
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, this.nInst);
      this.drawThrough(gpu, s);
    }
    gl.disable(gl.DEPTH_TEST); gl.depthMask(false);
  }
  /** Derrière un pilier ou un grand drap on ne savait plus où l'on était : le corps presque entièrement caché revient en trame, là seulement où quelque chose le couvre. */
  private drawThrough(gpu: Gpu, s: Scene) {
    const gl = this.gl, d = s.sprites.find(q => q.through), t = this.rooms.get(s.roomId)?.tall, k = d && t ? hiddenAt(t, d.x, d.y, d.z ?? 0, s.sprites.filter(q => q.y > d.y && (q.cloth || (q.frame.surface.albedo.h > 50 && !q.mute && (q.alpha ?? 1) > .6)))) : 0;
    // au temps du jeu, pas au nombre d'images : à 30 images par seconde il mettait deux fois plus longtemps à reparaître
    const dt = Math.max(0, Math.min(1, s.time - this.vu)); this.vu = s.time; this.ghost += ((k > .55 ? 1 : k < .4 ? 0 : this.ghost > .5 ? 1 : 0) - this.ghost) * (1 - Math.exp(-10.5 * dt)); if (!d || this.ghost < .06) return;
    this.nInst = 0; if (!this.push(gpu, d.frame, d.x, d.y, d.z ?? 0, KIND_SPRITE, 0, { ...d, alpha: (typeof d.through === 'number' ? d.through : .5) * this.ghost }) || !this.nInst) return;
    gl.depthFunc(gl.GREATER); gl.depthMask(false); gl.bufferSubData(gl.ARRAY_BUFFER, 0, this.inst, 0, this.nInst * SPRITE_STRIDE); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, this.nInst);
  }
  private packSprites(gpu: Gpu, s: Scene): boolean {
    this.nInst = 0;
    for (let i = 0; i < s.objects.length; i++) {
      const o: PlacedObject = s.objects[i]!, m = this.models.get(o.model); if (!o.visible || !m) continue;
      let model = m.model; const lit = LIT[o.model];
      if (lit) for (const l of s.lights) if (l.intensity > .05 && Math.abs(l.pos.x - o.pos.x) < 4 && Math.abs(l.pos.y - o.pos.y) < 4 && l.pos.z > o.pos.z + 6) model = lit;
      if (!this.push(gpu, voxelFrame(model, o.yaw, o.flip), o.pos.x, o.pos.y, o.pos.z, KIND_VOXEL, i + 1)) return false;
    }
    for (const d of s.sprites) {
      const i = d.corps === undefined ? 0 : s.objects.findIndex(o => o.uid === d.corps) + 1; // le corps d'un objet montré ailleurs : sans son rang, il recevrait sa propre ombre
      if (d.loin !== undefined ? !gpu.atlas.get(d.frame) : !this.push(gpu, d.frame, d.x, d.y, d.z ?? 0, d.cloth ? KIND_CLOTH : i ? KIND_VOXEL : d.mur ? KIND_DECOR : KIND_SPRITE, d.cloth ? LOOSE : d.mute ? MUTE : d.creux ? CREUX : i, d)) return false;
    }
    return true;
  }
  private push(gpu: Gpu, f: Frame, x: number, y: number, z: number, kind: number, id: number, d?: DrawSprite): boolean {
    if (this.nInst >= MAX_SPRITES) return true;
    const w = f.surface.albedo.w, h = f.surface.albedo.h, flip = d?.flipX ?? false;
    const X = Math.round(x) - (flip ? w - 1 - f.ax : f.ax) - this.camX, Y = Math.round(y) - Math.round(z) - f.ay - this.camY;
    if (X >= VIEW_W || Y >= VIEW_H || X + w <= 0 || Y + h <= 0) return true;
    const slot = gpu.atlas.get(f); if (!slot) return false;
    const a = this.inst, o = this.nInst++ * SPRITE_STRIDE, t = d?.tint;
    a[o] = X; a[o + 1] = Y; a[o + 2] = w; a[o + 3] = h; a[o + 4] = slot.u; a[o + 5] = slot.v; a[o + 6] = flip ? 1 : 0; a[o + 7] = Math.round(z);
    a[o + 8] = t ? t[0] : 1; a[o + 9] = t ? t[1] : 1; a[o + 10] = t ? t[2] : 1; a[o + 11] = d?.alpha ?? 1; a[o + 12] = kind; a[o + 13] = id; a[o + 14] = d?.devant ?? (kind === KIND_CLOTH ? 0 : 1); a[o + 15] = d?.pale ?? 0; // à égalité de profondeur, un corps passe devant un drap ; au-delà de 1, c'est le plan `devant`
    return true;
  }

  private gread(p: Program, gpu: Gpu) { return p.use().i2('u_cam', this.camX, this.camY).tex('u_g0', 0, gpu.gbuf.tex[0]!).tex('u_g1', 1, gpu.gbuf.tex[1]!).tex('u_g2', 2, gpu.gbuf.tex[2]!).v4('u_obj', this.base, this.nBase); }

  private drawShadows(gpu: Gpu, room: RoomTextures | null, s: Scene) {
    const gl = this.gl; gl.bindVertexArray(gpu.empty); gl.clearColor(1, 1, 1, 1);
    bindTarget(gl, gpu.sh1); gl.clear(gl.COLOR_BUFFER_BIT); bindTarget(gl, gpu.sh0); gl.clear(gl.COLOR_BUFFER_BIT);
    const p = this.shadowPass(gpu, 0).tex('u_noon', 4, room?.noon ?? null).i('u_noonCh', !room?.noon ? -1 : s.ambience.sunChannel === 'g' ? 1 : 0), level = this.allure.palier;
    gl.enable(gl.SCISSOR_TEST);
    for (let i = 0; i < this.nLSun; i++) {
      const o = i * 4, sun = i === this.nL, x = this.lp[o]!, y = this.lp[o + 1]!, z = this.lp[o + 2]!, r = this.lp[o + 3]!; if (!sun && this.lc[o + 3]! < .5) continue;
      const ch = sun ? 6 : i; p.f('u_soft', level < 1 || (level < 2 && (sun || this.carried[i])) ? .55 : 0); // pénombre : d'abord ôtée aux lampes fixes, puis à toutes
      const rel = !sun && room !== null && this.relief[i] === true; if (rel) p.tex('u_relief', 5, room.relief ??= reliefTexture(gl, reliefOf(room.tall))); p.i('u_rel', rel ? 1 : 0); // la carte se fait la première fois qu'une lumière la demande
      this.cast(p, x, y, z, r, ch < 4 ? gpu.sh0 : gpu.sh1, ch & 3, s.occluders);
    }
    gl.disable(gl.SCISSOR_TEST);
    this.heroOn = s.heroShadow.strength > 0 && this.nLSun > 0;
    if (this.heroOn) {
      const crew = Float32Array.from((s.heroShadow.crew ?? []).slice(0, 8)), ease = (k: number) => { const t = Math.min(1, Math.max(0, (k - .5) / .4)); return t * t * (3 - 2 * t); }; // même seuil que `big` dans light.ts
      bindTarget(gl, gpu.sh1); gl.colorMask(false, false, false, true);
      this.lights(this.gread(gpu.pHero, gpu), this.nLSun).f2('u_hero', s.heroShadow.pos.x, s.heroShadow.pos.y).f('u_nature', s.heroShadow.nature).f('u_big', ease(s.heroShadow.strength)).f('u_time', s.time).i('u_nCrew', crew.length); if (crew.length) gpu.pHero.fv('u_crew', crew); gl.drawArrays(gl.TRIANGLES, 0, 3);
    }
    gl.colorMask(true, true, true, true);
  }
  /** Lisières des formes reconnues, vues à la lumière comme au son. */
  private putBeliefs(s: Scene) {
    let n = 0; for (const b of s.belief) if (b.amount > 0 && n < MAX_BELIEF) { const o = n++ * 4, r = b.rect; this.bRect[o] = r.x; this.bRect[o + 1] = r.y; this.bRect[o + 2] = r.w; this.bRect[o + 3] = r.h; this.bAmt[o] = Math.min(1, b.amount) * (b.vide ? -1 : 1); this.bAmt[o + 1] = (b.onFloor ? 1 : 0) + unit(b.prise ?? 0) * .4; this.bAmt[o + 2] = unit(b.trouble ?? 0) - unit(b.eclat ?? 0); this.bAmt[o + 3] = b.pale ? Math.floor(unit(b.pale.u) * 63) + Math.min(.99, unit(b.pale.k)) : 0; }
    return n;
  }
  private shadowPass(gpu: Gpu, soft: number) {
    return this.gread(gpu.pShadow, gpu).tex('u_vox', 3, gpu.vox.tex, this.gl.TEXTURE_3D).f('u_soft', soft)
      .tex('u_noon', 4, null).i('u_noonCh', -1).tex('u_relief', 5, null).i('u_rel', 0) // rien d'oublié d'une passe précédente : on dessinerait dans une image encore lue
      .i('u_nCloth', this.nCloth).v4('u_cloth', this.cloth, this.nCloth).v4('u_clothY', this.clothY, this.nCloth);
  }
  /** Visibilité d'une source (r < 0 : le soleil), dans un canal de `to`. */
  private cast(p: Program, x: number, y: number, z: number, r: number, to: Target, c: number, occluders: readonly Occluder[], skip?: (k: number) => boolean) {
    const gl = this.gl, sun = r < 0, wide = sun ? 3.5 : .7; // marge des tests de rejet : l'écart des rayons de pénombre
    if (sun) gl.scissor(0, 0, VIEW_W, VIEW_H);
    else { // rectangle d'écran de la sphère éclairée : sy = y - z, d'où √2 en vertical
      const x0 = Math.max(0, Math.floor(x - r - this.camX)), x1 = Math.min(VIEW_W, Math.ceil(x + r - this.camX)), y0 = Math.max(0, Math.floor(y - z - r * 1.4143 - this.camY)), y1 = Math.min(VIEW_H, Math.ceil(y - z + r * 1.4143 - this.camY));
      if (x1 <= x0 || y1 <= y0) return; gl.scissor(x0, y0, x1 - x0, y1 - y0);
    }
    let n = 0, m = 0; // seul ce qui est assez proche de cette lumière entre dans les boucles
    for (let k = 0; k < this.nPosed; k++) {
      const v = this.posed[k]!; if ((!sun && Math.hypot(v.cx - x, v.cy - y, v.cz - z) > r + v.rad) || skip?.(k)) continue;
      const R = this.rows, q = n++ * 4, b = R[5]!; R[0]!.set(v.r0, q); R[1]!.set(v.r1, q); R[2]!.set(v.r2, q); R[3]!.set(v.min, q); R[4]!.set(v.max, q); b[q] = v.cx; b[q + 1] = v.cy; b[q + 2] = v.rad + wide; b[q + 3] = v.auSol;
    }
    for (const o of occluders) if (m < MAX_OCC) {
      const box = o.kind === 'box', cx = box ? (o.x0 + o.x1) / 2 : o.x, cy = box ? (o.y0 + o.y1) / 2 : o.y, w = box ? (o.x1 - o.x0) / 2 : o.r, h = box ? (o.y1 - o.y0) / 2 : o.r;
      if (!sun && Math.hypot(Math.max(0, Math.abs(cx - x) - w), Math.max(0, Math.abs(cy - y) - h), Math.max(0, o.z0 - z, z - o.z1)) > r) continue;
      const q = m++ * 4, A = this.occA, B = this.occB; A[q] = box ? o.x0 : cx; A[q + 1] = box ? o.y0 : cy; A[q + 2] = box ? o.x1 : w; A[q + 3] = box ? o.y1 : 0; B[q] = o.z0; B[q + 1] = o.z1; B[q + 2] = box ? 0 : 1; B[q + 3] = (box ? Math.hypot(w, h) : w) + wide;
    }
    const R = this.rows; p.i('u_nObj', n).v4('u_r0', R[0]!, n).v4('u_r1', R[1]!, n).v4('u_r2', R[2]!, n).v4('u_min', R[3]!, n).v4('u_max', R[4]!, n).v4('u_ball', R[5]!, n).f4('u_light', x, y, z, r)
      .i('u_nOcc', m).v4('u_occA', this.occA, m).v4('u_occB', this.occB, m);
    bindTarget(gl, to); gl.colorMask(c === 0, c === 1, c === 2, c === 3); gl.drawArrays(gl.TRIANGLES, 0, 3);
  }

  // ───────────── sous la cloche ─────────────
  private drawSound(gpu: Gpu, s: Scene, son: Sonar) {
    const gl = this.gl, few = this.allure.palier > 1 && son.waves.length > 5, waves = few ? [...son.waves].sort((a, b) => b.power - a.power).slice(0, 5) : son.waves, n = Math.min(MAX_WAVES, waves.length), casters = s.objects.filter(o => this.models.has(o.model) && o.castsShadow);
    gl.bindVertexArray(gpu.empty); gl.clearColor(1, 1, 1, 1); for (const t of [gpu.sw0, gpu.sw1]) { bindTarget(gl, t); gl.clear(gl.COLOR_BUFFER_BIT); }
    const p = this.shadowPass(gpu, 0); gl.enable(gl.SCISSOR_TEST); // un trou net : le son part d'un point
    for (let i = 0; i < n; i++) {
      const w = waves[i]!, o = i * 4, P = w.pos; this.wave[o] = P.x; this.wave[o + 1] = P.y; this.wave[o + 2] = P.z; this.wave[o + 3] = w.reach; this.waveAt[o] = w.r; this.waveAt[o + 1] = w.age; this.waveAt[o + 2] = w.power;
      this.cast(p, P.x, P.y, P.z, w.reach, i < 4 ? gpu.sw0 : gpu.sw1, i & 3, s.occluders.filter(q => !letsOut(q, P)), k => madeBy(casters[k]!, P));
    }
    gl.disable(gl.SCISSOR_TEST); gl.colorMask(true, true, true, true);
    for (let i = 0; i < MAX_OBJ && i < s.objects.length; i++) { const m = s.objects[i]!.model; this.hard[i] = SOFT.has(m) ? .05 : METAL.has(m) ? 1 : .5; }
    let shade = 0; for (const q of s.puppets) shade |= q.floor ? 3 : 1; const nB = this.putBeliefs(s), moi = son.moi;
    bindTarget(gl, gpu.lines);
    this.gread(gpu.pSound, gpu).tex('u_sw0', 3, gpu.sw0.tex[0]!).tex('u_sw1', 4, gpu.sw1.tex[0]!).tex('u_shade', 5, gpu.shade).i('u_shadeOn', shade).i2('u_shake', this.shakeX, this.shakeY).f('u_time', s.time).f('u_soft', son.soft ? 1 : 0).f4('u_me', moi?.pos.x ?? 0, moi?.pos.y ?? 0, moi?.pos.z ?? 0, moi?.k ?? 0)
      .i('u_nW', n).v4('u_w', this.wave, n).v4('u_wv', this.waveAt, n).fv('u_hard', this.hard).i('u_nB', nB).v4('u_bRect', this.bRect, nB).v4('u_bA', this.bAmt, nB);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    this.blur(gpu, gpu.lines);
    let h = 0; for (const q of son.heat) if (h < MAX_HEAT && q.k > 0) { const o = h++ * 4; this.heat[o] = Math.round(q.pos.x) - this.camX; this.heat[o + 1] = Math.round(q.pos.y - q.pos.z) - this.camY; this.heat[o + 2] = q.plat ? -q.r : q.r; this.heat[o + 3] = q.k; }
    bindTarget(gl, gpu.helm);
    gpu.pHelm.use().tex('u_base', 0, gpu.post.tex[0]!).tex('u_lines', 1, gpu.lines.tex[0]!).tex('u_glow', 2, gpu.bloom[0]!.tex[0]!).i2('u_cam', this.camX, this.camY).f('u_k', son.k).f('u_time', s.time)
      .i('u_nH', h).v4('u_heat', this.heat, h).f3('u_moi', moi ? Math.round(moi.pos.x) - this.camX : 0, moi ? Math.round(moi.pos.y - moi.pos.z) - this.camY : 0, moi?.k ?? 0).f('u_fade', s.post.fade).rgb('u_fadeCol', s.post.fadeColor);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
  private lights(p: Program, n: number) { return p.i('u_nL', n).v4('u_lp', this.lp, n).v4('u_lc', this.lc, n); }

  private drawShade(gpu: Gpu, s: Scene) {
    if (!s.puppets.length && gpu.shadeClean) return;
    const gl = this.gl, c = this.shadeCtx; c.globalAlpha = 1; c.globalCompositeOperation = 'source-over'; c.setTransform(1, 0, 0, 1, 0, 0); c.fillStyle = '#000'; c.fillRect(0, 0, VIEW_W, VIEW_H);
    if (s.puppets.length) {
      const past = s.puppets.filter(p => p.echo && s.screens.some(e => e.sunny && e.id === p.screenId));
      if (past.length) { // au soleil, une lampe efface les ombres du présent et pas celles du souvenir : une trace invisible dans le bleu les distingue
        paintShade(c, { ...s, puppets: past }); const m = c.getImageData(0, 0, VIEW_W, VIEW_H).data; paintShade(c, s); const all = c.getImageData(0, 0, VIEW_W, VIEW_H), d = all.data;
        for (let i = 0; i < d.length; i += 4) if (m[i]! > 0 && d[i + 2]! < 1) d[i + 2] = 1; c.putImageData(all, 0, 0);
      } else paintShade(c, s);
    }
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, gpu.shade); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, gl.RGBA, gl.UNSIGNED_BYTE, c.canvas); gpu.shadeClean = !s.puppets.length;
  }

  private echo(p: Program, s: Scene) { const w = s.post.echoWave, h = s.heroShadow.pos; return p.f4('u_echo', s.ambience.echo, w > 0 && w < 1 ? w * 590 : 0, h.x - this.camX, h.y - 14 - this.camY); }

  private drawLight(gpu: Gpu, room: RoomTextures | null, s: Scene) {
    const gl = this.gl, a = s.ambience, sun = this.nLSun > this.nL; bindTarget(gl, gpu.lit);
    const p = this.lights(this.gread(gpu.pLight, gpu), this.nL).tex('u_sh0', 3, gpu.sh0.tex[0]!).tex('u_sh1', 4, gpu.sh1.tex[0]!).tex('u_shade', 5, gpu.shade).tex('u_sunMask', 6, room?.sun ?? null);
    p.v4('u_front', this.front, this.nL).i2('u_size', room?.w ?? 0, room?.h ?? 0).f('u_time', s.time).rgb('u_amb', a.ambient).rgb('u_ambG', a.ambientGround).rgb('u_sunCol', a.sunColor).i('u_sun', sun ? (room?.sun ? 2 : 1) : 0).i('u_sunCh', a.sunChannel === 'g' ? 1 : 0).f('u_lampShade', a.lampShade ?? 0);
    if (sun) p.f3('u_sunDir', this.lp[this.nL * 4]!, this.lp[this.nL * 4 + 1]!, this.lp[this.nL * 4 + 2]!);
    p.i('u_nCt', this.nPosed).v4('u_ct', this.contact, this.nPosed).v4('u_ctLow', this.contactLow, this.nPosed);
    let shade = 0; for (const q of s.puppets) shade |= q.floor ? 3 : 1; p.i('u_shadeOn', shade).i2('u_shake', this.shakeX, this.shakeY);
    const n = this.putBeliefs(s);
    p.i('u_nB', n).v4('u_bRect', this.bRect, n).v4('u_bA', this.bAmt, n).f4('u_hero', this.heroOn ? s.heroShadow.strength : 0, s.heroShadow.nature, 0, 0);
    this.echo(p, s); gl.drawArrays(gl.TRIANGLES, 0, 3);
    const layers = room?.layers ?? []; if (!layers.length && !a.disc) return;
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.colorMask(true, true, true, false); // alpha = « corps réel », à préserver
    const shine = Math.max(a.sunColor[0], a.sunColor[1], a.sunColor[2]);
    if (!layers.length) this.drawDisc(gpu, a.disc!, shine, s.time);
    for (let i = 0; i < layers.length; i++) {
      const l = layers[i]!, d = room!.art.layers![i]!, gain = d.sun ? Math.min(2, shine / d.sun) : 1;
      this.gread(gpu.pLayer, gpu).tex('u_img', 3, l.tex).f4('u_rect', Math.round(d.x - (this.camX - this.shakeX) * d.vitesse) - this.shakeX, d.y - this.shakeY, l.w, l.h).f3('u_src', 0, 0, 1).f('u_gain', gain).f('u_burn', d.sun ? .8 : 0); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      this.drawFar(gpu, s, i, d);
      if (i === 0 && a.disc) this.drawDisc(gpu, a.disc, shine, s.time);
    }
    gl.colorMask(true, true, true, true); gl.disable(gl.BLEND);
  }

  /** Ce qui vit dans une couche de lointain : collé à elle, au pixel, donc jamais un tremblement entre les deux. */
  private drawFar(gpu: Gpu, s: Scene, i: number, d: { vitesse: number; x: number; y: number }) {
    let p: Program | null = null; const gl = this.gl, ox = Math.round(d.x - (this.camX - this.shakeX) * d.vitesse) - this.shakeX, oy = d.y - this.shakeY;
    for (const q of s.sprites) {
      if (q.loin !== i || q.alpha === 0) continue; const { w, h } = q.frame.surface.albedo, x = ox + Math.round(q.x) - q.frame.ax, y = oy + Math.round(q.y) - q.frame.ay; if (x >= VIEW_W || y >= VIEW_H || x + w <= 0 || y + h <= 0) continue;
      const c = gpu.atlas.get(q.frame); if (!c) continue; p ??= this.gread(gpu.pLayer, gpu).tex('u_img', 3, gpu.atlas.tex[0]!).f('u_gain', 1).f('u_burn', 0);
      p.f4('u_rect', x, y, w, h).f3('u_src', c.u, c.v, q.alpha ?? 1); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    }
  }

  /** 1.5 : l'éclat pour lequel les soleils des salles sont peints. */
  private drawDisc(gpu: Gpu, d: NonNullable<Scene['ambience']['disc']>, sun: number, time: number) {
    this.gread(gpu.pDisc, gpu).f4('u_disc', d.x - this.shakeX, d.y - this.shakeY, d.r, d.horizon ?? VIEW_H).f('u_spot', Math.min(1, d.spot ?? 0)).f('u_time', time).f('u_gain', Math.min(2, sun / 1.5)).f('u_burn', .8); this.gl.drawArrays(this.gl.TRIANGLES, 0, 3);
  }

  private drawAir(gpu: Gpu, s: Scene) {
    const gl = this.gl, a = s.ambience; bindTarget(gl, gpu.air); let n = 0;
    for (const f of a.shafts) if (n < MAX_SHAFT && f.strength > 0) { const o = n++ * 4, A = this.shaft0, B = this.shaft1; A[o] = f.x0; A[o + 1] = f.x1; A[o + 2] = f.top; A[o + 3] = f.bottom; B[o] = f.slant; B[o + 1] = f.strength; }
    this.lights(this.gread(gpu.pAir, gpu), this.nL).i('u_ease', this.allure.palier).tex('u_lit', 3, gpu.lit.tex[0]!).tex('u_sh0', 4, gpu.sh0.tex[0]!).tex('u_sh1', 5, gpu.sh1.tex[0]!).f('u_time', s.time)
      .rgb('u_fog', a.fog).rgb('u_amb', a.ambient).f('u_fogAmt', a.fogAmount).rgb('u_sunCol', a.sunColor).i('u_nS', n).v4('u_s0', this.shaft0, n).v4('u_s1', this.shaft1, n);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }

  private drawParticles(gpu: Gpu, s: Scene) {
    const gl = this.gl, a = this.part; let n = 0;
    for (const p of s.particles) {
      if (n >= MAX_PART) break; if (p.alpha <= 0) continue; const sx = p.x - this.camX, sy = p.y - p.z - this.camY; if (sx < -8 || sy < -8 || sx > VIEW_W + 8 || sy > VIEW_H + 8) continue;
      const o = n++ * PART_STRIDE; a[o] = p.x; a[o + 1] = p.y; a[o + 2] = p.z; a[o + 3] = p.size; a[o + 4] = p.color[0]; a[o + 5] = p.color[1]; a[o + 6] = p.color[2]; a[o + 7] = p.alpha; a[o + 8] = p.glow;
    }
    if (!n) return;
    gl.bindVertexArray(gpu.vaoPart); gl.bindBuffer(gl.ARRAY_BUFFER, gpu.bufPart); gl.bufferSubData(gl.ARRAY_BUFFER, 0, a, 0, n * PART_STRIDE);
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    this.lights(this.gread(gpu.pPart, gpu), this.nL).rgb('u_amb', s.ambience.ambient); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, n);
    gl.disable(gl.BLEND); gl.bindVertexArray(gpu.empty);
  }

  /** Halo de ce qui brille le plus dans `src`, laissé dans gpu.bloom[0]. */
  private blur(gpu: Gpu, src: Target) {
    const gl = this.gl, B = gpu.bloom;
    B.forEach((t, i) => { bindTarget(gl, t); gpu.pDown.use().tex('u_src', 0, src.tex[0]!).f2('u_texel', 1 / src.w, 1 / src.h).f('u_first', i ? 0 : 1); gl.drawArrays(gl.TRIANGLES, 0, 3); src = t; });
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); // chaque étage remonte sur le précédent : halo serré et halo large à la fois
    for (let i = B.length - 2; i >= 0; i--) { const t = B[i]!, u = B[i + 1]!; bindTarget(gl, t); gpu.pUp.use().tex('u_src', 0, u.tex[0]!).f2('u_texel', 1 / u.w, 1 / u.h); gl.drawArrays(gl.TRIANGLES, 0, 3); }
    gl.disable(gl.BLEND);
  }
  private drawPost(gpu: Gpu, s: Scene) {
    const gl = this.gl, f = s.post; this.blur(gpu, gpu.air);
    bindTarget(gl, gpu.post); const m = this.lamp;
    this.echo(gpu.pPost.use(), s).tex('u_scene', 0, gpu.air.tex[0]!).tex('u_bloom', 1, gpu.bloom[0]!.tex[0]!).tex('u_g0', 2, gpu.gbuf.tex[0]!).i2('u_cam', this.camX, this.camY).f('u_time', s.time).f3('u_feel', f.peur ?? 0, f.battement ?? 0, f.brule ?? 0)
      .f3('u_snuff', Math.min(1, f.snuff), Math.round(m.x) - this.camX, Math.round(m.y - m.z) - this.camY).f4('u_fx', f.fade, f.flash, f.vignette, f.desat).rgb('u_fadeCol', f.fadeColor);
    gl.drawArrays(gl.TRIANGLES, 0, 3); if (f.snuff <= .34) return;
    gpu.pEmber.use().i2('u_cam', this.camX, this.camY).f3('u_snuff', Math.min(1, f.snuff), Math.round(m.x) - this.camX, Math.round(m.y - m.z) - this.camY).f4('u_fx', f.fade, f.flash, f.vignette, f.desat).rgb('u_fadeCol', f.fadeColor);
    gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, EMBERS);
  }
  private present(t: Target) {
    const gl = this.gl, v = this.view; gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, this.canvas.width, this.canvas.height); gl.clearColor(0, 0, 0, 1); gl.clear(gl.COLOR_BUFFER_BIT);
    const by = this.canvas.height - v.y - v.h; gl.viewport(v.x, by, v.w, v.h);
    this.gpu!.pBlit.use().tex('u_src', 0, t.tex[0]!).f4('u_view', v.x, by, v.w, v.h).f('u_scale', v.scale).i('u_exact', v.integer ? 1 : 0); gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
}
/** La lanterne du héros parmi les lumières de la scène. */
const isLantern = (l: Light) => /^lan?tern/.test(l.id);

export const createRenderer = (): Renderer => new GameRenderer();
