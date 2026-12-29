/**
 * LA FONDERIE. Un bruit est une lampe, et des aveugles croient à ses ombres. Deux géants tiennent une porte et attendent leur petit ; deux autres travaillent, et l'on passe derrière eux au rythme du marteau (fonderie.forge.ts).
 * Vérité et solutions du lieu : docs/SPOILERS_HISTOIRE.md, épisode 3, lieu 2 ; cotes dans docs/SOLUTIONS.md. Géométrie : fonderie.room.ts.
 *
 * L'idée se montre toute seule avant d'être demandée : deux gouttes tombent l'une après l'autre devant la même poche, et son trou noir saute d'un endroit du mur à l'autre.
 * À la porte, un seul geste répond à chaque coup de cloche : la main de l'un d'eux descend à la hauteur de la dernière encoche, là où quelqu'un manque. Ce qu'elle trouve dit au joueur ce qui ne va pas.
 */
import type { DrawSprite, Flip, Frame, ItemId, Light, MusicId, PlacedObject, SfxId, Vec2, Vec3 } from '../core/types';
import { MAIN } from '../art/forge';
import type { Level, Script, Watcher, World } from './api';
import { Cape } from './cape';
import { glas } from '../world/oiseau';
import { Ronds } from './dortoir.ronds';
import { ChosesForge } from './fonderie.choses';
import { encoche, veillee, type Regie } from './fonderie.echos';
import { Forge } from './fonderie.forge';
import { Souffle } from './fonderie.souffle';
import { FONDERIE, FONDERIE_GEO as G, FONDERIE_SPRITES as SPRITES, OREILLE, pocheOmbre, PORTE_FERMEE } from './fonderie.room';
import { Porte } from './fonderie.porte';
import { atteint, avaler, effleurer, marcher } from './geants';
import { Nuit } from './nuit';
import { PetiteCloche } from './petite_cloche';
import { pendant } from './seuil.echos';
import { chemin, CORPS, libre, suivre } from './voie';

/** l'image de la poche au repos */
const MI = (SPRITES.poche.frames - 1) / 2;
const S = FONDERIE.spawn, P = G.porte, C = G.chariot, MUR = { x: P.x0, y: 0, w: P.x1 - P.x0, h: 148 };
/**
 * Réglages. ouie : distance où un géant endormi entend la cloche, 70 px : on ne sonne pas à leurs pieds. ancien : hauteur de l'ombre, px. calme : s sans un geste, une fois la main posée ; sursis : le temps de s'arrêter ;
 * ecart : ce que l'ombre lue peut s'écarter de celle qu'on attend (un géant endormi en fait une aussi). lire : quand on lit le mur après un coup, s ; en face : les deux feuilles de route du porteur. ecouteur : son ouïe pour la cloche, et ce qu'un pas y gagne.
 * attente : s passées devant la porte avant qu'il fasse son geste tout seul. arrivee : la robe est là, personne n'y a touché ; presque tout de suite, pour qu'on ait vu qui il cherche avant d'avoir rien essayé. vide : la marche est vide. encore : entre deux. pose : on vient de poser quelque chose à côté de lui, il l'a entendu ; monte : la même attente, quand c'est nous qui nous tenons sur la marche ; la première fois il répond aussitôt, et sa main va `vif` fois plus vite : on sait tout de suite que ce n'est pas nous. ecoute : s qu'il passe la cloche tendue, à attendre un bruit.
 * recul : collé au chariot, l'ombre du coup débordait du mur, et deux pas plus loin elle se lisait ; à chaque cran, d'où le bronze sonne au moins, px derrière lui.
 */
const K = { ouie: 27, eveille: 92, allure: 40, ancien: 60, recul: [35, 37, 42], calme: 5, sursis: .9, ecart: 16, lire: .4, bruit: 230, ecouteur: { ouie: 34, pas: 2.6 }, attente: { arrivee: 1.6, vide: 16, encore: 26, pose: 5 }, monte: [.9, 5], vif: 1.9, ecoute: 4.5 } as const;
/** La taille de celui qu'on attend : le haut de l'ombre, px. En dessous, on est trop petit ; au-dessus, ce n'est plus un enfant. `cote` : de combien le géant se décale pour que sa main tombe juste. */
const TAILLE = { min: 44.5, max: 54.5, pas: 14 };
const im = (n: number, c: { fps: number }) => n / c.fps, PLACE = G.marche.place, M = G.marche;
/** Ce qu'un coup de cloche a dessiné à la place vide : rien, trop petit, trop grand, ou lui ; ecoute : tout y est, il ne manque qu'un bruit. `figure` : où étaient les objets à cet instant. */
type Temps = [number, () => void];
interface Lu { quoi: 'vide' | 'bas' | 'trop' | 'juste' | 'ecoute'; x: number; h: number; l: number; bruit: Vec3; figure: string }
/** D'où la petite cloche alerte le forgeron, px : au mur des adieux, oui ; à la grande porte, non. */
const K_CLOCHE = 330, /** ce qu'un géant arrêté net reprend d'allure, px/s */ K_ALLURE = 40;
/** Un coup de cloche vu comme une lumière : d'où à où il s'ouvre, px ; en combien de temps, s ; sa force au mur. */
const ONDE = { r0: 34, r: 215, vie: .55, force: .95 };
/** Les deux gouttes : sur le seau, puis dans la flaque ; un souffle entre les deux, un plus long après. */
const GOUTTES = { cycle: 4.4, seconde: 1.7 };
const RONDES: [Vec2[], Vec2[]] = [[{ x: 692, y: 226 }, { x: 590, y: 240 }, { x: 640, y: 172 }], [{ x: 888, y: 226 }, { x: 990, y: 240 }, { x: 940, y: 172 }]];
const borne = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v)), loin = (a: Vec2, b: Vec2) => Math.hypot(a.x - b.x, a.y - b.y);
/** Où tombe sur le mur l'ombre d'une chose, pour un bruit parti de là. */
const projete = (o: Vec2, bruit: Vec2) => bruit.x + (o.x - bruit.x) * (bruit.y - G.wallY) / Math.max(4, bruit.y - o.y);
const caisse = (y: number): Vec2[] => { const { x, y: h } = C.demi; return [{ x: C.x - x, y: y - h }, { x: C.x + x, y: y - h }, { x: C.x + x, y: y + h }, { x: C.x - x, y: y + h }]; };

// ───────────── objets posés, gardés d'une reprise à l'autre ─────────────
const GARDE: ItemId[] = ['habit', 'seau'];
const case_ = (m: ItemId) => 'fonderie_pose_' + m;
const range = (o: PlacedObject) => 1 + Math.round(o.pos.x) + Math.round(o.pos.y) * 2048 + Math.round(o.pos.z) * 2 ** 21 + o.yaw * 2 ** 28 + o.flip * 2 ** 32;
const sors = (v: number) => { const n = v - 1; return { x: n % 2048, y: Math.floor(n / 2048) % 1024, z: Math.floor(n / 2 ** 21) % 128, yaw: Math.floor(n / 2 ** 28) % 16, flip: Math.floor(n / 2 ** 32) as Flip }; };

/** Images animées du décor. Hors navigateur (tests), le lieu se joue sans elles. */
async function bande(id: keyof typeof SPRITES): Promise<Frame[]> {
  const q = SPRITES[id];
  const [albedo, geo, mat] = await Promise.all((['albedo', 'geo', 'mat'] as const).map(async part => {
    const r = await fetch(`${import.meta.env.BASE_URL}${q.file}.${part}.png`); if (!r.ok) throw new Error(`Image introuvable : ${q.file}`);
    const b = await createImageBitmap(await r.blob(), { premultiplyAlpha: 'none', colorSpaceConversion: 'none' }), c = new OffscreenCanvas(b.width, b.height).getContext('2d', { willReadFrequently: true })!; c.drawImage(b, 0, 0); b.close(); return c;
  }));
  const cut = (c: OffscreenCanvasRenderingContext2D, i: number) => ({ w: q.w, h: q.h, data: c.getImageData(i * q.w, 0, q.w, q.h).data });
  return Array.from({ length: q.frames }, (_, i) => ({ surface: { albedo: cut(albedo!, i), geo: cut(geo!, i), mat: cut(mat!, i) }, ax: q.ax, ay: q.ay }));
}

/** L'eau au ras du seau, trois images : calme, et le rond de la goutte qui s'ouvre. */
const EAU: Frame[] = [0, 1, 2].map(n => {
  const W = 15, H = 7, px = () => ({ w: W, h: H, data: new Uint8ClampedArray(W * H * 4) }), f = { albedo: px(), geo: px(), mat: px() };
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const e = Math.hypot((x - 7) / 7.4, (y - 3) / 3.4), q = (y * W + x) * 4; if (e > 1) continue; const c = n && Math.abs(e - (n === 2 ? .35 : .72)) < .14 ? [188, 214, 226] : y < 2 ? [26, 38, 66] : e < .5 && x < 7 ? [96, 132, 168] : [44, 66, 104]; f.albedo.data.set([...c, 255], q); f.geo.data.set([128, 255, 0, 255], q); f.mat.data.set([0, 220, 0, 255], q); }
  return { surface: f, ax: 7, ay: 3 };
});

export default function fonderie(): Level {
  const cadre = caisse(C.crans[C.depart]!), salle = { ...FONDERIE, solids: [...FONDERIE.solids, cadre], occluders: [...FONDERIE.occluders] }, plein = salle.solids.length;
  const poche = pocheOmbre(0), poches = Array.from({ length: SPRITES.poche.frames }, (_, i) => pocheOmbre((i - MI) * SPRITES.poche.pas)); salle.occluders.push(...poche);
  /** tient : la porte est fermée, on peut essayer. geste : sa main cherche. epreuve : elle s'est posée, on ne bouge plus. ouverte, chasse : les deux issues. */
  let w!: World, etape: 'tient' | 'geste' | 'epreuve' | 'ouverte' | 'chasse' = 'tient', t = 0, cran: number = C.depart, musique = '', occupe = false, sorti = false, salues = false, encore = false, /** l'appui qui vient de lancer la scène : il ne compte pas deux fois */ appui = false;
  let ouest!: Watcher, est!: Watcher, ecouteur!: Watcher, forge!: Forge, souffle!: Souffle, chariot!: PlacedObject, cape!: Cape, cloche!: PetiteCloche, ronds!: Ronds, choses!: ChosesForge; const nuit = new Nuit(1.9, false);
  /** ce qu'on guette après un coup de cloche */
  const guet = { coups: 0, vu: 0, lu: null as Lu | null, /** s depuis son dernier geste, et ce qu'il attend avant de le refaire tout seul */ seul: 0, attend: K.attente.vide as number, /** où étaient les objets */ figure: '', /** s sans bouger sur la marche ; et si l'on y a déjà été touché */ la: 0, touche: false, /** on vient d'y monter */ vif: false, fois: 0, /** l'ombre de l'autre est au mur : d'où l'on a sonné */ ancien: null as Vec3 | null, /** ce coup-là a rompu l'épreuve : il l'a dérangé, il ne lui a rien demandé */ rompu: false };
  /** les cinq secondes */
  const calme = { t: 0, bruit: { x: 0, y: 0 } as Vec2, ancre: { x: 0, y: 0 } as Vec2, figure: '', echo: 0, ombre: { x: 0, y: 0, w: 0, h: 0 }, fin: null as (() => void) | null };
  /** la main qui descend : à arrêter si l'on sonne pour l'autre, ou s'il nous trouve */ let main: (() => void) | null = null;
  const porte = { k: 0, image: null as Porte | null }, balance = { i: MI, elan: 0, ample: 0, images: null as Frame[] | null, s: null as DrawSprite | null };
  /** ce que les deux feux de la porte donnent en plus, 0..1, et vers quoi ils vont */
  const tirage = { k: 0, vers: 0 }, goutte = { t: GOUTTES.cycle - 1.2, a: false, b: false }; let sonne: { s: number; f: () => void }[] = [], jour = 1; const feux = new Map<string, { i: number; r: number }>();

  const jouer = (id: MusicId, fondu: number) => { if (musique !== id) { musique = id; w.audio.music(id, fondu); } };
  const son = (id: SfxId, at: Vec2, gain = 1, rate = 1) => { w.audio.sfx(id, { x: at.x, y: at.y, gain, rate }); };
  const geants = () => [ouest, est], chose = (m: ItemId) => w.objects.find(o => o.model === m) ?? null, dansTemps = (s: number, f: () => void) => { sonne.push({ s, f }); };
  const placer = (at: Vec2) => { const p = w.player; p.pos.x = at.x; p.pos.y = at.y; p.vel.x = p.vel.y = 0; p.z = 0; };
  /** L'anneau qu'il tient quand il ouvre ; et là où il dort : l'un des deux dort près de la marche. */
  const anneau = (v: Watcher): Vec2 => ({ x: P.anneaux[v === ouest ? 0 : 1] + (v === ouest ? -1 : 1) * P.course * porte.k, y: S.geant_o!.y }), poste = (v: Watcher): Vec2 => (porte.k > 0 || v !== ouest ? anneau(v) : { ...S.geant_o! });
  const pose = (v: Watcher, anim: string) => { v.anim = anim; v.animTime = 0; }, vers = (v: Watcher, x: number) => { v.cap = x < v.pos.x ? Math.PI : 0; };
  /** Chaque objet, exactement où il est : le déplacer d'un rien, c'est bouger. */
  const figure = () => GARDE.map(m => { const o = chose(m); return o ? range(o) + Math.round(assise(o)) - Math.round(o.pos.x) : 0; }).join();
  /** Un seau qui branle est toujours posé là où on l'a posé : c'est cette place-là qui compte. */ const branle = { uid: -1, x: 0 }, assise = (o: PlacedObject) => (o.uid === branle.uid ? branle.x : o.pos.x);
  function noter() { for (const m of GARDE) { const o = chose(m); if (o) w.flags[case_(m)] = range(o); else delete w.flags[case_(m)]; } w.flags.fonderie_cran = cran; }
  const reprise = (id: string) => { noter(); w.checkpoint(id); };

  // ───── les géants ─────
  const naitre = (id: 'geant_o' | 'geant_e'): Watcher => { const at = S[id]!, v: Watcher = { id, pos: { ...at }, facing: id === 'geant_o' ? 1 : -1, state: 'dort', path: [{ ...at }], speed: K.allure, hearing: K.ouie, heat: 0, target: null, anim: 'dort_debout', animTime: id === 'geant_o' ? 0 : 2.3, standing: true, cap: sommeil(id === 'geant_o'), ...(id === 'geant_o' ? { oiseau: true } : {}) }; w.watchers.push(v); return v; };
  /** Où il regarde en dormant : celui de l'ouest est tourné vers la marche, où il n'y a personne. */
  const sommeil = (o: boolean) => (o && porte.k === 0 ? 0 : Math.PI / 2);
  function* rendormir(v: Watcher): Script { v.path = [poste(v)]; v.state = 'retour'; v.hearing = 1; yield () => v.state === 'dort'; v.cap = sommeil(v === ouest); pose(v, 'dort_debout'); if (etape === 'tient') v.hearing = K.ouie; }
  /** Celui qui va d'un moule à l'autre et écoute si le bronze a pris. */
  const TOURNEE: Vec2[] = [{ x: 336, y: 336 }, { x: 400, y: 335 }, { x: 468, y: 333 }];
  const engager = (): Watcher => { const v: Watcher = { id: 'ecouteur', pos: { ...TOURNEE[2]! }, facing: -1, state: 'ronde', path: TOURNEE.map(q => ({ ...q })), speed: 30, hearing: K.ecouteur.ouie, heat: 0, target: null, anim: 'listen', animTime: 0 }; w.watchers.push(v); return v; };
  const ouvriers = () => [forge.v, ecouteur], tous = () => [...geants(), ...ouvriers()];
  // ───── ce que le coup de cloche a dessiné ─────
  /** Tout le mur d'abord, puis autour de la figure seule : l'ombre basse d'une pierre la relie parfois à celle du chariot, et les deux ne feraient qu'une tache. */
  function petit(h: PlacedObject, o: { maxH: number; loose?: boolean }, de: Vec2) {
    const q = { sound: true, ...o }, tout = w.findShape('petit_cloche', 'porte', MUR, q); if (tout && Math.abs(tout.x - projete(h.pos, tout.light.pos)) <= K.ecart) return tout;
    const x = projete(h.pos, de), x0 = Math.max(P.x0, x - 40), x1 = Math.min(P.x1, x + 40), pres = x1 - x0 < 40 ? null : w.findShape('petit_cloche', 'porte', { ...MUR, x: x0, w: x1 - x0 }, q); return pres && Math.abs(pres.x - x) <= K.ecart ? pres : null;
  }
  /** Le coup vient de partir : quand l'onde a touché le mur, on lit une fois, et une seule. Avant qu'un souvenir ne s'ouvre : ce qui était là au moment du coup compte quand même. */
  function lire() {
    const b = w.sons.bell; if (b && w.sons.strikes !== guet.vu) { guet.vu = w.sons.strikes; if (etape !== 'chasse') Object.assign(b.pos, recule(b.pos)); } if (!b || w.sons.strikes === guet.coups || b.age < K.lire) return; guet.coups = w.sons.strikes; if (guet.rompu) { guet.rompu = false; return; } if (occupe && etape !== 'geste' || etape === 'epreuve' || etape === 'ouverte' || etape === 'chasse' || !devant(b.pos)) return;
    const a = w.findShape('ancien', 'porte', MUR, { sound: true, minH: K.ancien }), h = chose('habit'), m = h ? petit(h, { maxH: 140 }, b.pos) : null;
    // LE PREMIER COUP DEVANT LA PORTE NE L'OUVRE JAMAIS, même si tout était en place sans qu'on le sache : il montre le souvenir, puis la main dans le vide. L'histoire passe avant la réussite. Le bronze s'est tu entre-temps, il n'y a plus d'ombre à toucher.
    const premier = !w.flags.fonderie_appel && souvient(b.pos); w.flags.fonderie_appel = 1; if (premier) { lueur.sonnee = !m && !a; guet.ancien = null; guet.lu = { quoi: entiere() ? 'ecoute' : 'vide', x: PLACE, h: 0, l: 0, bruit: { ...b.pos }, figure: figure() }; return; }
    // le petit, d'abord : si les deux ombres sont au mur, c'est lui qu'ils cherchent
    if (!m && a && Math.abs(a.x - projete(chariot.pos, a.light.pos)) <= K.ecart * 1.5) { guet.ancien = { ...a.light.pos }; return; } guet.ancien = null;
    const haut = m ? m.z + m.heightPx : 0, ici = !!m && Math.abs(m.x - PLACE) <= TAILLE.pas, l = m?.widthPx ?? 0;
    guet.lu = { quoi: !ici ? 'vide' : haut > TAILLE.max ? 'trop' : haut < TAILLE.min ? 'bas' : 'juste', x: ici ? m!.x : PLACE, h: haut, l, bruit: { ...b.pos }, figure: figure() };
  }
  const devant = (q: Vec2) => q.x > 600 && q.x < 960 && q.y < 300;
  /** D'où ce coup éclaire le chariot (`K.recul`). S'il y a quelque chose sur la marche, c'est elle qu'on lit, et rien ne bouge. */
  function recule(b: Vec3): Vec3 {
    const y0 = C.crans[cran]!, dx = b.x - C.x; if (cran === C.depart || Math.abs(dx) > 50 || b.y < y0 + 4 || GARDE.some(m => { const o = chose(m); return !!o && surMarche(o.pos); })) return b;
    return { ...b, x: C.x + borne(dx, -30, 30), y: Math.max(b.y, y0 + K.recul[cran]!) };
  }
  const surMarche = (q: Vec2, d = 0) => q.x > M.x0 + d && q.x < M.x1 - d && q.y < M.y1 - d;
  /** Ce qui est sur la marche, du plus bas au plus haut. */
  const dessus = () => GARDE.map(chose).filter((o): o is PlacedObject => !!o && surMarche(o.pos)).sort((a, b) => a.pos.z - b.pos.z);
  /** La robe, et le seau retourné dessus : il ne lui manque que d'être entendu. */
  const entiere = () => { const [r, q] = dessus(); return r?.model === 'habit' && q?.model === 'seau' && q.flip === 1 && q.pos.z > r.pos.z + 8 && Math.abs(assise(q) - r.pos.x) < 5; };
  /** On y monte comme on veut : six pixels, sans un geste, le pied trouve la dalle. */
  function monter() { const p = w.player, q = p.pos; if (danger.tient || p.z > M.h + .5) return; const k = borne(Math.min(q.x - M.x0, M.x1 - q.x, M.y1 - q.y) / 3 + .5, 0, 1); p.z = Math.round(M.h * k * 2) / 2; }

  // ───── la main ─────
  /**
   * Il s'éveille, et son doigt suit la planche, une encoche après l'autre, jusqu'à la dernière ; sa main se lève au-dessus de la marche, et descend à cette hauteur-là, où quelqu'un manque. Toujours le même geste, lent, sans autre bruit.
   * Personne : elle tapote le vide, cherche plus bas, et revient à l'encoche. Trop petit : elle passe l'encoche, tapote tout en bas, et remonte la montrer. Trop grand : elle bute, saute, et repousse. Juste : elle s'arrête, et la cloche s'incline.
   * Un nouveau coup de cloche pendant ce temps n'est pas perdu : il recommence avec ce que ce coup-là a dessiné.
   */
  function* chercher(): Script {
    etape = 'geste'; const v = ouest; guet.fois++; let debout = v.state !== 'dort' || v.anim !== 'dort_debout'; v.state = 'script'; v.cap = 0; v.hearing = 1; est.hearing = 1; tirage.vers = .8;
    forge.tendre(true, ouest.pos); // le marteau aussi attend
    w.audio.hush?.({ depth: .85, fade: .9, keep: ['watcher_step', 'watcher_toll', 'breath_giant', 'touch', 'knock', 'bell', 'helm_on', 'helm_off'] });
    while (guet.lu) {
      const lu: Lu = guet.lu; guet.lu = null; if (lu.quoi === 'ecoute') { yield* tendre(v, !debout, PLACE); debout = true; continue; } if (!debout) { pose(v, 'reveil_debout'); yield 1.5; debout = true; }
      if (lu.quoi === 'vide' && (surMarche(w.player.pos) || seul())) lu.x = borne((surMarche(w.player.pos) ? w.player.pos : seul()!.pos).x, PLACE - 12, PLACE + 12); yield* decaler(v, S.geant_o!.x + lu.x - PLACE);
      const vif = guet.vif; guet.vif = false; if (vif) w.run((function* (): Script { while (v.anim === 'main_va' || v.anim === 'idle') { if (v.anim === 'main_va') v.animTime += (K.vif - 1) / 60; yield 0; } })());
      son('breath_giant', v.pos, .8); yield* geste(v, 'main_va', vif ? { ...MAIN.va, fps: MAIN.va.fps * K.vif } : MAIN.va, MAIN.va.crans.map((n, i): Temps => [n, () => { cran_(.3 + .05 * i, 1.62 + .05 * i, i); }]));
      const quoi = figure() === lu.figure ? lu.quoi : 'vide', la = { x: lu.x, y: G.wallY }; if (quoi === 'juste') { main = null; commencer(lu); return; }
      if (quoi === 'vide' && surMarche(w.player.pos) && Math.abs(w.player.pos.x - lu.x) < 13) yield* toucher(v, lu.x);
      else if (quoi === 'vide' && seul()) yield* tater(v, lu.x);
      else if (quoi === 'vide' && entiere() && figure() !== lu.figure) yield* tendre(v, false, PLACE); // on vient de finir de le composer sous sa main : il écoute
      else if (quoi === 'bas') yield* geste(v, 'main_bas', MAIN.bas, [[MAIN.bas.passe, () => { cran_(.5); }], ...[0, 4, 8, 12].map((n, i): Temps => [MAIN.bas.contact + n, () => { son('touch', la, .5, 1.3); son('spoon', la, .5 - .07 * i, 1.75 + .06 * i); w.ping({ ...la, z: MAIN.haut - MAIN.manque }, .35); }]), [MAIN.bas.retour, () => { cran_(.6); }], [MAIN.bas.retour + 5, () => { cran_(.6); }]]);
      else if (quoi === 'trop') yield* geste(v, 'main_trop', MAIN.trop, [[MAIN.trop.contact, () => { son('touch', la, 1, .6); son('beam', la, .8, .62); son('watcher_alert', v.pos, .6, .7); w.camera.shake(2, .3); w.ping({ ...la, z: MAIN.haut + MAIN.leve }, .9); w.run(bondir(v)); }], [MAIN.trop.pousse, () => { son('cape', v.pos, .7, .8); son('breath_giant', v.pos, 1, .75); }]]);
      else yield* geste(v, 'main_cherche', MAIN.cherche, [[MAIN.cherche.contact, () => { cran_(.55); }], [MAIN.cherche.retour, () => { cran_(.5); }]]);
      pose(v, 'idle'); yield .3;
    }
    main = null; w.audio.hush?.(null, 1.4); tirage.vers = 0; etape = 'tient'; forge.relacher(); est.hearing = K.ouie; guet.seul = 0; guet.attend = K.attente.encore; yield* decaler(v, S.geant_o!.x); if (v.state !== 'script' || etape !== 'tient') return; v.pos = { ...S.geant_o! }; v.state = 'dort'; v.path = [poste(v)]; pose(v, 'dort_debout'); v.hearing = K.ouie;
  }
  /** Un pas de côté, sans se détourner de la marche. Revenu à sa place en marchant, il tournait le dos et allait vers son anneau : on croyait qu'il ouvrait. */
  function* decaler(v: Watcher, x: number): Script { const x0 = v.pos.x, d = Math.abs(x - x0); if (d < 1) return; v.cap = 0; pose(v, 'idle'); son('watcher_step', v.pos, .4); yield* pendant(d / 26, k => { v.pos.x = x0 + (x - x0) * k; }); yield .25; }
  /** Trop grand : sa main a heurté quelqu'un d'immense. Il saute en arrière, et reste à distance. */
  function* bondir(v: Watcher): Script { const x0 = v.pos.x; w.burst('dust', { x: x0, y: v.pos.y + 2, z: 2 }, 6); yield* pendant(.28, k => { v.pos.x = x0 - 15 * k * (2 - k); }); son('watcher_step', v.pos, .9, .85); const autre = () => est.state === 'dort' && est.anim; if (autre() !== 'dort_debout') return; pose(est, 'remue'); yield 2.2; if (autre() === 'remue') pose(est, 'dort_debout'); /* l'autre l'a entendu sursauter */ }
  /** Posé de travers, le seau branle sur la robe et ferraille : c'est le bronze qui le dit, dès qu'on le pose, et de nouveau quand la main le trouve. */
  function* branler(o: PlacedObject, fort = 1): Script {
    if (branle.uid === o.uid) return; const x0 = o.pos.x; branle.uid = o.uid; branle.x = x0; let cote = 0; try { yield* pendant(1.05, k => { if (!w.objects.includes(o)) return; const u = 2.6 * fort * Math.exp(-2.6 * k) * Math.sin(k * 23), n = Math.sign(Math.round(u)); if (n && n !== cote) { cote = n; son('bell_cracked', o.pos, .34 * fort * (1 - .6 * k), 1.7 + .12 * n); son('spoon', o.pos, .5 * fort * (1 - .6 * k), .8); w.ping({ x: x0, y: o.pos.y, z: o.pos.z + 12 }, .3); } o.pos.x = x0 + Math.round(u); }); } finally { o.pos.x = x0; branle.uid = -1; }
  }
  /** Ce que la petite pile dit d'elle-même quand on vient de la composer : d'aplomb, le seau coiffe la robe et tinte clair ; de travers, il branle. */
  let pile = ''; const empiler = () => { const [a, b] = dessus(); return !b ? '' : entiere() ? 'juste' : b.pos.z > a!.pos.z + 8 ? 'travers' : ''; };
  function poser() { const q = empiler(); if (q === pile) return; pile = q; const o = dessus()[1]; if (!o || etape !== 'tient' && etape !== 'geste') return; if (q === 'juste') { son('helm_on', o.pos, .5, 1.25); son('bell', o.pos, .16, 1.7); souffle.froler(.5); w.ping({ ...o.pos, z: o.pos.z + 12 }, .5); } else if (q === 'travers') w.run(branler(o)); }
  /**
   * Il s'est mis lui-même à la place vide. La main passe l'encoche, se pose sur sa tête, un peu trop bas ; elle descend à l'épaule, tâte la cape, la rend, et remonte montrer l'encoche. Personne ne le punit : il n'est pas celui qu'on attend, et c'est ce qu'il doit lire.
   * Le lieu ne le tient que le temps où elle est sur lui.
   */
  let dessous = false;
  function* toucher(v: Watcher, x: number): Script {
    const p = w.player, T = MAIN.tete, c = p.helmet, la = { x, y: G.wallY + 12 }, clip = c ? 'main_tete_c' : 'main_tete'; occupe = p.frozen = dessous = true;
    w.run((function* (): Script { yield* aller({ x: dessus().length ? p.pos.x : x + 1, y: 163 }); p.facing = 's'; p.anim = 'look_up'; yield () => v.animTime >= im(T.contact, T) || v.anim !== clip; p.anim = null; })());
    /** sous la cloche on ne voit que ce qui sonne et ce qui est tiède : la main se dessine quand elle touche, et sa chaleur reste sur nous, du sommet à l'épaule, tant qu'elle y est */ const luit = (z: number, f: number) => { w.ping({ x: x - 6, y: la.y, z }, f); };
    w.run((function* (): Script { const h = T.haut[c ? 'cloche' : 'capuche'], a = im(T.contact, T), b = im(T.etoffe, T), f = im(T.lache, T); yield .05; while (v.anim === clip && v.animTime < f + .4) { const q = borne((v.animTime - a - .45) / (b - a - .7), 0, 1), k = borne((v.animTime - a + .5) / .5, 0, 1) * borne((f + .4 - v.animTime) / .4, 0, 1); w.warm = { pos: { x: x - 7 * q, y: la.y, z: h + (26 - h) * q * q * (3 - 2 * q) }, r: 9, k: .8 * k }; yield 0; } w.warm = null; })());
    yield* geste(v, clip, T, [[T.encoche, () => { cran_(.4); luit(48, .5); }], [T.contact, () => { son('touch', la, .9, .8); luit(T.haut[c ? 'cloche' : 'capuche'], .75); }], [T.contact + 7, () => { if (c && p.helmet) { son('helm_off', la, .7, .9); p.helmet = false; } /* il nous l'ôte : ce qu'il y a dessous n'est pas lui, et la suite se voit au grand jour */ }], [T.etoffe, () => { son('cape', la, .35, .7); luit(24, .55); }], [T.lache, () => { luit(24, .4); son('breath_giant', v.pos, .6); occupe = p.frozen = dessous = false; }], [T.montre, () => { cran_(.55); }]]);
  }
  /** Il y a quelque chose sur la marche, et ce n'est pas encore lui. */
  const seul = () => (entiere() ? null : dessus()[0] ?? null);
  /**
   * CE QU'IL ATTEND, ET POURQUOI IL REFUSE. La même main que sur nous, sur ce qui est posé là : à la dernière encoche elle cherche une tête et ne trouve que de l'air, elle descend jusqu'à l'étoffe, la prend entre deux doigts, la lâche, l'étoffe retombe vide, et l'ongle revient à l'encoche.
   * Elle dit qui (sa robe), quelle taille (l'encoche) et ce qui manque (tout ce qu'il y a entre les deux). Elle ne dit pas avec quoi.
   */
  function* tater(v: Watcher, x: number): Script {
    const T = MAIN.tete, haut = dessus()[1], la = { x, y: G.wallY + 12 }, etoffe = () => !haut && dessus()[0]?.model === 'habit', secoue = (f: number) => { const o = dessus()[1]; if (o && o === haut) w.run(branler(o, f)); };
    yield* geste(v, 'main_tete', T, [[T.encoche, () => { cran_(.45); }], [T.contact, () => { if (haut) son('touch', la, .8, .8); secoue(1); w.ping({ ...la, z: T.haut.capuche }, .4); }],
      [T.etoffe, () => { son(etoffe() ? 'cape' : 'touch', la, .55, .8); w.ping({ ...la, z: 26 }, .5); if (etoffe()) souffle.froler(1); secoue(.8); }], [T.lache, () => { if (etoffe()) { son('cape', la, .3, 1.2); souffle.froler(-.7); } son('breath_giant', v.pos, .6); }], [T.montre, () => { cran_(.6); }]]);
  }
  /** Rien à montrer : il tend sa cloche et attend qu'on sonne. C'est comme ça qu'ils entendent venir quelqu'un. */
  function* tendre(v: Watcher, dort: boolean, x: number): Script {
    const y = x === PLACE ? M.y0 : C.crans[cran]!; if (dort) { pose(v, 'reveil_debout'); yield 1.5; } son('watcher_toll', v.pos, .35); v.cap = Math.atan2(y - v.pos.y, x - v.pos.x); pose(v, 'listen'); let s = K.ecoute; while (s > 0 && !guet.lu && !guet.ancien) { s -= 1 / 60; yield 0; } v.cap = 0; pose(v, 'idle'); if (guet.lu) yield .2;
  }
  /** Un geste jusqu'à sa dernière image, et ce qui sonne en route. */
  function* geste(v: Watcher, anim: string, c: { n: number; fps: number }, quand: Temps[] = []): Script { pose(v, anim); let t = 0; for (const [n, f] of quand) { yield im(n, c) - t; t = im(n, c); f(); } yield im(c.n - 1, c) - t; }
  /** L'ongle dans une encoche : du bois, tout petit. */
  const cran_ = (gain: number, rate = 1.9, n = 4) => { son('knock', { x: G.porte.encoches.x0, y: G.wallY }, gain, rate); /* ce qui sonne se dessine : sous la cloche aussi, on suit son doigt */ w.ping({ x: G.porte.encoches.x0, y: G.wallY, z: G.porte.encoches.z[n]! }, .3 + .5 * gain); };
  /** Rien ne vient ? Il le fait aussi en dormant : il attend quelqu'un, avec ou sans nous. */
  function veiller(dt: number) {
    if (w.inEcho || occupe) return; // rien ne s'ouvre derrière un souvenir
    if (heurter) { heurter = false; if (etape === 'tient' && est.state === 'dort') w.run(cogner()); }
    if (guet.ancien && (etape === 'tient' || etape === 'geste')) { const de = guet.ancien; guet.ancien = guet.lu = null; main?.(); main = null; w.audio.hush?.(null, .4); w.run(obeir(de)); return; }
    if (etape !== 'tient') return; if (guet.lu && (ouest.state === 'dort' || ouest.state === 'retour')) { main = w.run(chercher()); return; }
    if (!devant(w.player.pos) || ouest.state !== 'dort' || ouest.anim !== 'dort_debout') return; guet.seul += dt; if (figure() !== guet.figure) { guet.figure = figure(); guet.seul = 0; guet.attend = dessus().length ? K.attente.pose : K.attente.encore; } const monte = surMarche(w.player.pos, dessus().length ? 0 : 3) && Math.hypot(w.player.vel.x, w.player.vel.y) < 8; guet.la = monte ? guet.la + dt : 0; if (guet.la > K.monte[guet.touche ? 1 : 0] || guet.seul > guet.attend) { guet.vif = monte && !guet.touche; if (monte) guet.touche = true; guet.la = 0; guet.seul = 0; guet.lu = { quoi: entiere() ? 'ecoute' : 'vide', x: PLACE, h: 0, l: 0, bruit: { ...w.player.pos, z: OREILLE }, figure: figure() }; }
  }

  /** Le souvenir de la porte se joue sur le mur juste derrière lui : le vrai s'efface devant, et revient à la même place, dans la même pose. */
  const effacer = () => { const k = w.player.pos.x > 480 /* on réveille ce souvenir d'aussi loin : il restait alors devant, et cachait la main */ ? w.echoAmount : 0; ouest.alpha = 1 - .94 * k; est.alpha = 1 - .6 * k; };
  /**
   * UN BRUIT EST UNE LAMPE, et ici on le voit. Le coup de cloche éclaire la porte de l'endroit même où il a sonné, le temps que la main cherche : ce qui l'arrête laisse au mur la forme noire que le géant touchera, à côté des encoches.
   * C'est la même ombre que celle qu'il entend (`findShape`, `sound`) : même point de départ, même mur. Elle s'en va avec lui.
   * QUI l'allume : on a cru qu'une lampe s'était allumée toute seule. La clarté part donc de NOTRE cloche, blanche comme un bruit et non orangée comme les braises : elle naît dans sa main, s'ouvre en rond jusqu'au mur, où l'ombre se lève quand elle y arrive ; et tant que le bronze chante, il luit là où l'on a sonné.
   */
  const lueur = { k: 0, reste: 0, /** ce geste-là répond à une cloche, même si un souvenir s'est joué entre les deux */ sonnee: false, /** s depuis le coup */ age: 9, /** le bronze qui luit dans sa main */ main: { id: 'bruit_main', pos: { x: 0, y: 0, z: 0 }, radius: 40, color: [.7, .9, 1], intensity: 0, flicker: 0, castsShadow: false, vive: true } as Light };
  function luire(dt: number) {
    const l = w.lights.find(q => q.id === 'bruit'), b = w.sons.bell; if (!l) return; lueur.reste -= dt; lueur.age += dt;
    if (b && b.age < .1 && etape !== 'chasse' && devant(b.pos)) { if (lueur.age > .2) { lueur.age = 0; lueur.k *= .35; ronds.onde(b.pos, ONDE.r, ONDE.vie); } l.pos = { ...b.pos }; lueur.reste = 3; lueur.sonnee = true; } if (etape === 'tient' && !guet.lu && lueur.reste <= 0 && !w.inEcho) lueur.sonnee = false;
    const oui = !w.inEcho && lueur.reste > 0 || etape === 'epreuve' || (etape === 'ouverte' && occupe && porte.k < .02); if (etape === 'geste' && lueur.sonnee) lueur.reste = Math.max(lueur.reste, .3);
    lueur.k += borne(+oui - lueur.k, -dt / 1.6, dt / .3); const va = 1 - w.echoAmount, u = borne(lueur.age / ONDE.vie, 0, 1); l.intensity = ONDE.force * lueur.k * va; l.radius = ONDE.r0 + (ONDE.r - ONDE.r0) * u * (2 - u);
    const m = lueur.main; m.pos = { x: l.pos.x, y: l.pos.y + 10, z: 22 }; m.intensity = va * lueur.k * (1 + 1.6 * Math.max(0, 1 - lueur.age / .7) + .7 * Math.max(0, calme.echo - .6)); if (m.intensity > .01 !== w.lights.includes(m)) w.lights = m.intensity > .01 ? [...w.lights, m] : w.lights.filter(o => o !== m);
    // sans cloche, quand il refait son geste tout seul, c'est le reflet des braises qui monte sur la marche
    const s = w.lights.find(q => q.id === 'seuil'), q = feux.get('seuil'); if (s && q) s.intensity = q.i * jour * (1 + tirage.k * (.6 - .7 * lueur.k));
  }
  /** Le cadre se pose sur la marche, l'anneau et la planche tant que la main cherche ; s'il s'écarte, il reste à l'image. */
  let cadree = false;
  function cadrer() {
    // une chose à la main, il vise : la vue glissait sous la souris quand le géant s'éveillait, et la chose tombait à côté. Elle attend qu'il l'ait posée
    if (enMain() && (etape === 'geste' || etape === 'tient') && !w.inEcho) return;
    const oui = (etape === 'geste' || etape === 'epreuve' || (etape === 'ouverte' && occupe)) && !w.inEcho, p = w.player.pos; if (oui) w.camera.focus = { x: borne(PLACE + 18, p.x - 200, p.x + 200), y: borne(168, p.y - 104, p.y + 104) }; else if (cadree && !w.inEcho) w.camera.focus = null; cadree = oui;
  }

  const enMain = () => !!(w as unknown as { hand: { item: ItemId | null } }).hand.item;

  // ───── la première issue ─────
  function commencer(lu: Lu) {
    etape = 'epreuve'; sonne = []; calme.t = 0; calme.bruit = { x: lu.bruit.x, y: lu.bruit.y }; calme.ancre = { ...w.player.pos }; calme.figure = figure(); calme.echo = .2; calme.ombre = { x: lu.x - lu.l / 2 - 2, y: 0, w: lu.l + 4, h: lu.h + 2 };
    // toute la forge se tait : le marteau reste en l'air, l'autre s'arrête où il est
    w.audio.hush?.({ depth: 1, fade: .5, keep: ['watcher_step', 'watcher_toll', 'choice_low', 'breath_giant', 'touch', 'bell', 'helm_on', 'helm_off'] }); forge.tendre(true); forge.sourd = true; arreter(); calme.fin = w.run(accueillir(lu.x));
  }
  function arreter() { ecouteur.state = 'script'; ecouteur.cap = Math.atan2(G.wallY + 20 - ecouteur.pos.y, PLACE - ecouteur.pos.x); pose(ecouteur, 'listen'); }
  function reprendre() { forge.relacher(); if (ecouteur.state === 'script') ecouteur.state = 'ronde'; ecouteur.hearing = etape === 'tient' ? K.ecouteur.ouie : 1; forge.sourd = etape !== 'tient'; }
  /** Sa main est posée. Il ne sait pas que nous sommes là. */
  function* accueillir(x: number): Script {
    const v = ouest, autre = est; for (const g of geants()) g.hearing = 1; tirage.vers = 1; yield* geste(v, 'main_juste', MAIN.juste, [[MAIN.juste.contact, () => { cran_(.55); son('touch', { x, y: G.wallY }, .8, .7); }], [MAIN.juste.contact + 10, () => { glas(w, v.pos, .16, .62); }]]); pose(v, 'main_tient'); yield () => calme.t >= K.calme;
    // c'est lui
    const p = w.player; etape = 'ouverte'; occupe = p.frozen = true; calme.fin = null; w.setBelief('petit', 1, calme.ombre, false, { reelle: true }); w.flags.fonderie = 1; w.weigh(.3); yield* geste(v, 'main_quitte', MAIN.quitte); pose(v, 'salue'); yield 1.9; vers(autre, x); pose(autre, 'salue'); for (const o of ouvriers()) if (o === ecouteur) pose(o, 'bow'); yield 2.4; w.setBelief('petit', 0, calme.ombre); w.run(liberer(.8)); yield 2; autre.state = 'script'; pose(autre, 'idle'); // il attend l'autre : à se rendormir, il partirait la tête encore basse
    yield* ranger(autre);
    // ils ouvrent eux-mêmes ce qu'ils tenaient fermé depuis mille ans
    pose(v, 'idle'); yield .2; yield* marcher(w, v, anneau(v), 40, Math.PI); w.audio.hush?.(null, 2.5); delaisser(); yield* tirer(3.6); tirage.vers = .3; reprendre(); reprise('ouverte');
  }
  function* liberer(s: number): Script { yield s; occupe = w.player.frozen = false; }
  /** Les cinq secondes. Le bronze chante encore : l'ombre reste au mur tant que rien ne bouge. */
  function tenir(dt: number) {
    if (etape !== 'epreuve' && !(etape === 'ouverte' && occupe)) return;
    if ((calme.echo -= dt) <= 0) { calme.echo = 1.1; w.ping({ ...calme.bruit, z: OREILLE }, .55); ronds.onde(calme.bruit, 46, .8); }
    if (etape !== 'epreuve' || w.inEcho) return; const p = w.player; calme.t += dt; if (calme.t < K.sursis) calme.ancre = { ...p.pos }; else if (loin(p.pos, calme.ancre) > 2.5 || figure() !== calme.figure) { rompre(); return; }
    w.setBelief('petit', borne(calme.t / K.calme, 0, 1), calme.ombre);
  }
  /** Un geste. Il retire sa main, tend sa cloche vers nous, et retourne dormir : on peut recommencer. */
  function rompre() { if (etape !== 'epreuve') return; calme.fin?.(); calme.fin = null; etape = 'tient'; tirage.vers = 0; w.setBelief('petit', 0, calme.ombre); w.audio.hush?.(null, .5); reprendre(); w.run(renoncer(ouest)); est.hearing = K.ouie; }
  function* renoncer(v: Watcher): Script {
    v.state = 'script'; pose(v, 'main_quitte'); son('watcher_alert', v.pos, .3, .8); while (v.animTime < im(MAIN.quitte.n - 1, MAIN.quitte)) { v.animTime += .012; yield 0; } // plus vite que d'habitude : on a bougé
    const p = w.player.pos; v.cap = Math.atan2(p.y - v.pos.y, p.x - v.pos.x); pose(v, 'listen'); yield 1.6; if (v.state === 'script' && etape === 'tient') yield* rendormir(v);
  }

  /** Plus rien ici n'attend quoi que ce soit : ce qui est posé devient du décor. Ce qu'il porte reste dans son sac : rien n'en sort sans lui. */
  function delaisser() { const l = GARDE.map(chose).filter((o): o is PlacedObject => !!o).map(o => ({ m: o.model as ItemId, pos: { ...o.pos }, yaw: o.yaw, flip: o.flip, uid: o.uid })).sort((a, b) => a.pos.z - b.pos.z); /* tout ensemble : ôtée la première, la robe laissait tomber le seau, qu'on retrouvait derrière elle */ for (const o of l) w.removeObject(o.uid); for (const o of l) w.addObject(o.m, o.pos, o.yaw, o.flip, { pickable: false }); }

  /** Le chariot barrait le passage : avant d'ouvrir, celui de l'est pose la main dessus et le remmène au bout de sa voie, puis revient à son anneau. */
  function* ranger(v: Watcher): Script {
    const bout = C.crans.length - 1; if (cran >= bout) return; const cote = C.demi.x + 17, p = w.player;
    yield* marcher(w, v, { x: C.x + cote, y: C.crans[cran]! + 1 }, 58, Math.PI); pose(v, 'idle'); yield .25; son('touch', chariot.pos, .8, .6); yield .3;
    const y0 = C.crans[cran]!, y1 = C.crans[bout]!; son('wheel', chariot.pos, .9, .74); pose(v, 'walk'); v.cap = Math.PI / 2;
    yield* pendant((y1 - y0) / 30, k => {
      const y = y0 + (y1 - y0) * k * k * (3 - 2 * k); rouler(y); v.pos.x = C.x + cote; v.pos.y = y + 1; ceder(v);
      // si l'on est sur sa voie, il nous écarte, sans plus
      const dx = p.pos.x - C.x, d = dx < 8 ? -1 : 1; if (Math.abs(dx) < C.demi.x + CORPS.heros && Math.abs(p.pos.y - y) < C.demi.y + CORPS.heros + 1) p.pos.x += d * 1.6;
    });
    cran = bout; rouler(y1); borner(); w.flags.fonderie_cran = cran; son('beam', chariot.pos, .5, .85); w.camera.shake(1, .15); pose(v, 'idle'); yield .3; yield* marcher(w, v, anneau(v), 58, 0); pose(v, 'idle');
  }

  // ───── l'autre ─────
  /** On ne s'approche pas de celui-là : on obéit. Ils ouvrent d'un coup, et viennent où il a sonné. */
  function* obeir(bruit: Vec3): Script {
    etape = 'chasse'; sonne = []; jouer('silence', 1.2); forge.tendre(true); forge.sourd = true; arreter(); for (const v of geants()) { v.state = 'script'; v.cap = Math.PI / 2; pose(v, 'reveil_debout'); } yield .4; for (const v of geants()) son('watcher_toll', v.pos, .9); yield .8;
    // devant celui-là, toute la forge baisse la tête ; puis ils courent à leurs anneaux
    for (const v of geants()) pose(v, 'salue'); pose(ecouteur, 'bow'); yield 2.6; pose(ouest, 'idle'); yield* marcher(w, ouest, anneau(ouest), 74, Math.PI); for (const v of geants()) empoigner(v); yield .3;
    w.flags.fonderie = -1; w.weigh(-.3); w.camera.shake(3, .6); delaisser(); yield* tirer(1); reprise('chasse');
    yield* comprendre(); if (sorti) return;
    // ce n'était que nous. Les deux cloches se tournent ensemble, et cette fois c'est nous qu'elles visent : on a le temps de le voir, puis ils viennent
    const p = w.player.pos; for (const v of geants()) { v.state = 'script'; v.cap = Math.atan2(p.y - v.pos.y, p.x - v.pos.x); pose(v, 'alert'); } son('watcher_alert', ouest.pos, .9); danger.k = .5; yield .45; son('watcher_alert', est.pos, .9, .9); yield .75; if (sorti) return; lacher(); w.noise(loin(p, bruit) < 60 ? bruit : p, 520);
  }
  /**
   * Ils ont ouvert pour lui, et il ne passe pas. L'un reste incliné ; l'autre va le chercher, lui pose la main sur la cloche, cherche l'épaule : la robe est vide. C'est là qu'ils comprennent, et nous avec eux.
   * Rien ne nous retient pendant ce temps : on peut déjà être dehors. Alors c'est du seuil qu'on les voit comprendre (`sortir`).
   */
  let compris = false;
  function* comprendre(): Script {
    const L = MAIN.leurre, la = { x: C.x + L.x, y: C.crans[cran]! + L.y }, ici = { x: C.x, y: C.crans[cran]! }; est.state = 'script'; est.cap = Math.PI; pose(est, 'salue'); son('breath_giant', est.pos, .6); yield .3; let va = true; w.run((function* (): Script { while (va) { ceder(ouest); yield 0; } })());
    yield* marcher(w, ouest, la, 62, 0); pose(ouest, 'idle'); yield .25;
    yield* geste(ouest, 'main_leurre', { ...L, n: 46 }, [[L.contact, () => { son('touch', ici, 1, .55); son('bell_cracked', ici, .16, .5); }], [L.robe, () => { son('cape', ici, .4, .6); }], [L.creux, () => { son('cape', ici, .6, 1.1); }], [L.recule, () => { compris = true; jouer('veilleur', .5); son('watcher_alert', ouest.pos, .7, .8); est.cap = Math.atan2(ici.y - est.pos.y, ici.x - est.pos.x); pose(est, 'alert'); }]]); va = false;
  }
  /** Il vient droit sur nous sans nous savoir là : on s'écarte d'un pas, il ne nous passe pas à travers. */
  function ceder(v: Watcher) { const p = w.player, d = loin(p.pos, v.pos); if (d > 24 || d < .1 || p.frozen) return; for (const a of [0, .8, -.8, 1.6, -1.6]) { const c = Math.atan2(p.pos.y - v.pos.y, p.pos.x - v.pos.x) + a, q = { x: p.pos.x + Math.cos(c) * 1.3, y: p.pos.y + Math.sin(c) * 1.3 }; if (libre(w, q, CORPS.heros) && loin(q, v.pos) > d - .4) { p.pos.x = q.x; p.pos.y = q.y; return; } } }
  function lacher() { geants().forEach((v, i) => { v.path = RONDES[i]!.map(q => ({ ...q })); v.hearing = K.eveille; v.speed = 30; v.state = 'ronde'; pose(v, 'listen'); }); }

  // ───── la porte ─────
  /** Il se tourne vers son jambage et prend l'anneau. */
  function empoigner(v: Watcher) { v.state = 'script'; v.cap = v === ouest ? Math.PI : 0; if (v.anim !== 'empoigne') pose(v, 'empoigne'); }
  /** Chacun son battant, la main dans l'anneau : rien ne bouge avant qu'elle se soit refermée. */
  function* tirer(s: number): Script {
    const vite = s < 2, prise = vite ? .4 : .3; for (const h of w.hotspots) if (h.id.startsWith('chariot')) h.enabled = false; for (const v of geants()) empoigner(v); son(vite ? 'gate' : 'bronze_push', { x: P.cx, y: G.wallY }, 1, vite ? 1.15 : .82); son('chain', { x: P.cx, y: G.wallY }, vite ? .9 : .4, .8);
    let pas = 0; yield* pendant(s, k => { const u = Math.max(0, (k - prise) / (1 - prise)); porte.k = vite ? u ** 1.5 : u * u * (3 - 2 * u); for (const v of geants()) { if (u > 0 && v.anim !== 'ouvre') pose(v, 'ouvre'); v.pos = anneau(v); } if (porte.k > .55) degager(); if (Math.floor(u * 3.99) > pas) { pas = Math.floor(u * 3.99); son('watcher_step', (pas % 2 ? ouest : est).pos, vite ? 1 : .7); w.burst('dust', { x: P.cx + (pas % 2 ? -1 : 1) * P.course * porte.k, y: G.wallY + 4, z: 3 }, 5); } });
    porte.k = 1; degager(); if (vite) { w.camera.shake(4, .35); son('beam', { x: P.cx, y: G.wallY }, 1, .8); } if (etape !== 'ouverte') return;
    for (const v of geants()) { v.path = [anneau(v)]; v.hearing = 1; v.cap = Math.PI / 2; v.state = 'dort'; pose(v, 'dort_debout'); }
  }
  function degager() { const i = salle.solids.indexOf(PORTE_FERMEE); if (i >= 0) salle.solids.splice(i, 1); }

  // ───── le chariot ─────
  const sens = { chariot_s: -1, chariot_n: 1 } as const;
  /** Le pointeur est sur le chariot : c'est bien lui qu'il veut, où qu'il regarde. */
  const montre = () => { const a = w.input.device === 'pad' ? null : w.input.aim, c = (w as unknown as { cameraPos: Vec2 }).cameraPos; return !!a && Math.abs(a.x + c.x - C.x) < 26 && a.y + c.y > C.crans[cran]! - 74 && a.y + c.y < C.crans[cran]! + 14; };
  /** Les prises de part et d'autre : on pousse, on ne tire pas. Tourné vers la porte, le chariot dans le dos, c'est à la porte qu'on veut toucher. */
  function prises() { const p = w.player, dos = p.facing === 'n' && !occupe && p.pos.y < C.crans[cran]! && loin(p.pos, chariot.pos) < 60 && !montre(); for (const h of w.hotspots) if (h.id in sens) { const d = sens[h.id as keyof typeof sens]; h.x = C.x; h.y = C.crans[cran]! - d * 15; h.enabled = etape === 'tient' && !!C.crans[cran + d] && !(d > 0 && dos); } }
  function rouler(y: number) { chariot.pos.y = y; const n = caisse(y); cadre.forEach((q, i) => { q.y = n[i]!.y; }); }
  /** Les géants cherchent leur chemin d'après le nombre d'obstacles : des bornes au loin disent que le chariot a changé de place. */
  function borner() { while (salle.solids.length > plein && salle.solids.at(-1)![0]!.x < -900) salle.solids.pop(); for (let i = 0; i < cran; i++) salle.solids.push([{ x: -990, y: -990 }, { x: -980, y: -990 }, { x: -980, y: -980 }]); }
  function* pousser(d: -1 | 1): Script {
    const p = w.player, fond = C.demi.x + 7; occupe = p.frozen = true; p.facing = d < 0 ? 'n' : 's'; encore = true;
    // un geste en attend un autre : un appui donné pendant que ça roule compte, le suivant part dès que celui-ci finit (voir update)
    while (encore) {
      encore = false; const y0 = C.crans[cran]!, y1 = C.crans[cran + d]; if (y1 === undefined) break; const by = y0 - d * 18, cote = Math.abs(p.pos.x - C.x) > C.demi.x ? Math.sign(p.pos.x - C.x) : 0;
      // pris par le côté, il fait le tour du coin
      if (cote) yield* aller({ x: C.x + cote * fond, y: by }); yield* aller({ x: borne(p.pos.x, C.x - 11, C.x + 11), y: by }); p.facing = d < 0 ? 'n' : 's'; p.anim = 'push_rotate';
      const devant = [...w.objects.filter(o => o !== chariot).map(o => o.pos), ...w.watchers.map(v => v.pos)].some(q => Math.abs(q.x - C.x) < C.demi.x + 9 && (q.y - y0) * d > 0 && Math.abs(q.y - y0) < Math.abs(y1 - y0) + C.demi.y + 9);
      if (devant) { son('beam', chariot.pos, .35, 1.1); yield* pendant(.5, k => { const a = 2 * d * Math.sin(k * Math.PI); rouler(y0 + a); p.pos.y = by + a; }); encore = false; break; }
      son('wheel', chariot.pos, .9, .8); w.noise(chariot.pos, K.bruit); forge.entendre(chariot.pos, K.bruit, false); yield* pendant(1.15, k => { const a = (y1 - y0) * k * k * (3 - 2 * k); rouler(y0 + a); p.pos.y = by + a; });
      cran += d; rouler(y1); borner(); son('beam', chariot.pos, cran ? .45 : .8, cran ? .9 : .7); w.camera.shake(cran ? 1 : 2, .2); w.flags.fonderie_cran = cran; if (!cran) heurter = true; yield .12;
    }
    p.anim = null; occupe = p.frozen = encore = false; prises();
  }
  /** Le chariot vient de cogner la porte, au bout de sa voie : celui de l'est tend sa cloche vers lui, et attend. Il ne vient pas : ce n'est que du bronze sur des roues, tant que rien n'a sonné. */
  let heurter = false; function* cogner(): Script { const v = est; v.state = 'script'; pose(v, 'reveil_debout'); yield 1.5; if (etape !== 'tient' && etape !== 'geste' || v.state !== 'script') return; son('watcher_toll', v.pos, .35); v.cap = Math.atan2(chariot.pos.y - v.pos.y, chariot.pos.x - v.pos.x); pose(v, 'listen'); let s = K.ecoute; while (s > 0) { if (v.anim !== 'listen') return; s -= 1 / 60; yield 0; } v.path = [poste(v)]; yield* rendormir(v); }
  /** Quelques pas menés par une scène, en contournant le chariot. */
  function* aller(b: Vec2): Script { const p = w.player, d = loin(p.pos, b), l = chemin(w, p.pos, b, CORPS.heros) ?? chemin(w, p.pos, b, 3) ?? [b]; if (d < 1) return; if (d > 6) p.anim = 'walk'; yield* suivre(p, l, 90, c => { if (d > 6) p.facing = Math.abs(Math.cos(c)) > Math.abs(Math.sin(c)) ? (Math.cos(c) > 0 ? 'e' : 'w') : Math.sin(c) > 0 ? 's' : 'n'; }); }

  /** La porte par où l'on est venu est refermée : poussée, elle répond, et ne cède pas. */
  const clos = { t: 0 };
  function repousser(dt: number) {
    const p = w.player, E = G.entree, pousse = !p.frozen && !w.inEcho && p.pos.x > E.x0 && p.pos.x < E.x1 && p.pos.y < G.wallY + 6 && w.input.move.y < -.5; if (!pousse) { clos.t = 0; return; }
    const avant = clos.t; clos.t += dt; if (avant < .2 && clos.t >= .2) { son('beam', { x: p.pos.x, y: G.wallY }, .45, 1.25); w.camera.shake(1, .12); w.burst('dust', { x: (E.x0 + E.x1) / 2, y: G.wallY, z: 2 }, 3); }
  }

  // ───── le corbeau montre la règle ─────
  const PERCHOIR = { x: 378, y: 152 }; let corbeau = 0;
  /** Il croasse dans un silence : le marteau remonte, la grande cloche se tourne, attend, et le travail reprend. C'est là qu'on apprend à lire ce signe, avant de le mériter. Puis il s'envole à grand bruit pendant les coups, et personne ne bouge. */
  function saluerCorbeau() {
    if (corbeau > 2 || etape !== 'tient' || w.inEcho) return; if (corbeau === 0 && t > 2 && forge.etat === 'bat' && forge.ecoute) { corbeau = 1; son('crow', PERCHOIR, .9); w.ping({ ...PERCHOIR, z: 95 }, .5); forge.tendre(false, PERCHOIR); }
    else if (corbeau === 1 && forge.etat === 'bat' && forge.couvre && forge.t > .9) { corbeau = 3; son('crow', PERCHOIR, 1); w.ping({ ...PERCHOIR, z: 95 }, .7); w.crow({ ...PERCHOIR }, { z: 93, seconds: .05 }); }
  }

  // ───── être pris ─────
  /** depuis quand celui des moules nous a entendus, s ; 0 : il travaille */ let su = 0;
  /** On l'a frôlé en plein ouvrage. Il ne prend pas d'un coup : il s'arrête, sa cloche se tourne vers nous, il gronde ; le temps de voir qui nous a entendus et de s'écarter d'un pas. */
  function* sursauter(v: Watcher): Script {
    const p = w.player; v.state = 'script'; v.cap = Math.atan2(p.pos.y - v.pos.y, p.pos.x - v.pos.x); pose(v, 'alert'); son('watcher_alert', v.pos, .8); danger.k = Math.max(danger.k, PEUR.tend);
    while (su < SURSAUT) { if (etape !== 'tient' && etape !== 'geste') return; /* la porte l'a arrêté */ if (occupe || w.inEcho) { v.state = 'ronde'; return; } yield 0; } if (v.state !== 'script') return; v.state = 'ronde'; if (cape.tient) return;
    if (loin(p.pos, v.pos) < 27 && atteint(w, v) && !p.frozen) { occupe = p.frozen = true; w.run(prendre(v)); } else w.noise(p.pos, K.eveille * 3);
  }
  /**
   * LA PREMIÈRE FOIS QU'ON NOUS REJOINT ICI, c'est le héros qui se souvient : il tire la cape sur lui, d'instinct, et ne bouge plus. La main passe, touche la petite cloche, et s'en va ; il ne se découvre qu'au premier coup de marteau.
   * Les deux règles du dortoir et de la nef, remontrées une fois, sans rien perdre. La fois d'après, on est pris.
   */
  const epargne = () => etape === 'tient' && !w.revenu && !w.flags.forge_cape;
  function* rappeler(v: Watcher): Script {
    const p = w.player; w.flags.forge_cape = 1; su = 0; p.vel.x = p.vel.y = 0; v.state = 'script'; v.speed ||= K_ALLURE; v.cap = Math.atan2(p.pos.y - v.pos.y, p.pos.x - v.pos.x); pose(v, 'listen'); son('watcher_alert', v.pos, .5, .9); p.facing = Math.abs(v.pos.x - p.pos.x) > 12 ? (v.pos.x > p.pos.x ? 'e' : 'w') : v.pos.y > p.pos.y ? 's' : 'n';
    w.audio.hush?.({ depth: .7, fade: .4, keep: ['breath_giant', 'cape', 'bell', 'touch', 'watcher_step', 'watcher_toll', 'watcher_alert', 'forge'] });
    try {
      yield .25; p.anim = 'veiled'; son('cape', p.pos, 1); yield .45; yield* effleurer(w, v, () => false, 58); pose(v, 'idle'); yield .3; if (v === forge.v) forge.rentrer(); else v.state = 'retour';
      let s = 0; yield () => (forge.etat === 'bat' && forge.couvre && forge.t > .3 && forge.t < 1.6) || (s += 1 / 60) > 16; yield .3;
    } finally { p.anim = null; occupe = p.frozen = false; w.audio.hush?.(null, 1.2); }
  }
  /** La forge recommence entière, à son entrée. */
  function* prendre(v: Watcher): Script { if (epargne()) { yield* rappeler(v); return; } w.reprise.inscrit(); danger.tient = true; yield* avaler(w, v, w.revenu); w.recommencer(); }

  /**
   * LE DANGER, 0..1 (Level.peur) : le plus grand de ceux qui nous cherchent. Tant que l'un d'eux est debout et cherche à moins de `pres` px, il ne redescend jamais ; ensuite il s'en va en `s` s. Une main s'est refermée : il reste entier jusqu'au noir.
   * Devant la porte et sans personne à nos trousses, rien à craindre : c'est là qu'on doit prendre le temps de regarder.
   */
  const SURSAUT = .75, PEUR = { fond: .3, pres: 90, s: 2, tend: .35, vient: .7 }, danger = { k: 0, tient: false };
  const cherche = (v: Watcher) => (v === forge.v ? forge.alarme >= .5 : v.state === 'cherche' || v.state === 'charge' || v.state === 'ecoute');
  function craindre(dt: number) {
    if (danger.tient) { danger.k = 1; return; } const at = w.player.pos, l = tous().filter(cherche), k = Math.max(forge.alarme, ...l.map(v => (v.state === 'ecoute' ? PEUR.tend : PEUR.vient)));
    danger.k = Math.max(k, l.some(v => loin(v.pos, at) < PEUR.pres) ? danger.k : danger.k - dt / PEUR.s, 0);
  }

  // ───── les gouttes, la poche ─────
  /** L'eau du seau : là tant qu'il est debout sous sa goutte, renversée quand on le prend. */
  const eau = { s: null as DrawSprite | null, onde: 0 };
  function remplir(dt: number) {
    const A = G.goutte, o = w.objects.find(q => q.model === 'seau' && q.flip === 0 && loin(q.pos, A) < 7 && q.pos.z < 1); eau.onde = Math.max(0, eau.onde - dt * 1.6); const f = EAU[Math.min(2, Math.ceil(eau.onde * 2))]!;
    if (o && !eau.s) { eau.s = { frame: f, x: o.pos.x, y: o.pos.y + 1, z: 17 }; w.extraSprites.push(eau.s); }
    else if (!o && eau.s) { w.extraSprites.splice(w.extraSprites.indexOf(eau.s), 1); eau.s = null; if (!w.inEcho) { w.burst('drop', { x: A.x, y: A.y + 3, z: 8 }, 9); w.ripple(A, .6); son('splash', A, .35, 1.4); } }
    if (eau.s) eau.s.frame = f;
  }
  function goutter(dt: number) {
    if (w.inEcho || etape === 'epreuve' || (etape === 'ouverte' && occupe)) return; const g = goutte, A = G.goutte, B = G.goutte2, h = 150, chute = Math.sqrt(2 * h / 520), seau = w.objects.find(o => o.model === 'seau' && loin(o.pos, A) < 7), debout = seau?.flip === 0, p = w.player.pos, pres = Math.abs(p.x - A.x) < 340;
    g.t += dt; if (g.t >= GOUTTES.cycle) { g.t -= GOUTTES.cycle; g.a = g.b = false; }
    if (!g.a) { g.a = true; if (pres) { w.burst('drop', { x: A.x, y: A.y, z: h }, 1); dansTemps(chute - .02, () => { balance.elan = 1; if (debout) { son('drip', A, 1, .74); eau.onde = 1; w.ping({ x: A.x, y: A.y, z: 17 }, .55); } else if (seau) { son('spoon', A, .8, .72); w.ping({ x: A.x, y: A.y, z: 17 }, .55); } else { son('drip', A, .9); w.ping({ x: A.x, y: A.y, z: 2 }, .5); } }); } }
    if (!g.b && g.t >= GOUTTES.seconde) { g.b = true; if (pres) { w.burst('drop', { x: B.x, y: B.y, z: h }, 1); dansTemps(chute - .02, () => { son('drip', B, 1, .9); w.ripple(B, .7); w.ping({ x: B.x, y: B.y, z: 2 }, .5); }); } }
  }
  /** La poche tourne au bout de sa chaîne ; ce qu'elle arrête bouge avec elle. */
  function balancer(dt: number) {
    // la goutte la relance sans à-coup : l'élan se donne d'un coup, l'ampleur le rejoint
    balance.elan = Math.max(0, balance.elan - dt / 6); balance.ample += (balance.elan - balance.ample) * Math.min(1, dt * 1.6); const i = borne(MI + Math.round((3.5 + 4.5 * balance.ample) * Math.sin(t * 1.25)), 0, 2 * MI); if (i !== balance.i) { balance.i = i; poche.forEach((o, n) => Object.assign(o, poches[i]![n])); }
    if (balance.s) balance.s.frame = balance.images![i]!;
  }
  /** Les feux d'aujourd'hui : baissés par un souvenir, ravivés près de la porte quand quelqu'un s'y penche. */
  function feu(k = jour) { jour = k; if (forge) forge.sourdine = k; for (const l of w.lights) { const q = feux.get(l.id); if (!q || l.id === 'enclume' || l.id === 'bruit' || l.id === 'seuil') continue; const plus = l.id === 'braise2' || l.id === 'braise3' ? tirage.k : 0; l.intensity = q.i * jour * (1 + .45 * plus) * (l.id === 'four' && souffle ? souffle.eclat : 1); l.radius = q.r * (1 + .4 * plus); } }

  const regie: Regie = { feux: k => feu(k), musique: (id, f) => jouer(id, f), silence: (q, back) => { w.audio.hush?.(q, back); }, ceder: () => { if (surMarche(w.player.pos, -8)) w.run(aller({ x: 768, y: 206 })); } };
  /** Un coup de cloche donné sous le marteau : celui des moules l'entend dès que le métal s'est tu. */ let appel: Vec2 | null = null, attend = 0;
  /** Un coup sonné là réveille un souvenir, une fois. Après, à la porte, c'est le géant lui-même qui refait le geste ; à la forge, une cloche n'est plus qu'une cloche, et l'on vient. */
  const souvient = (at: Vec2) => w.level.echoes.some(e => loin(e.at, at) <= e.r && !(e.once && w.flags['echo_' + e.id]));
  return {
    id: 'fonderie', room: salle, peur: { fond: PEUR.fond, danger: () => (etape === 'ouverte' || etape === 'epreuve' || (danger.k <= 0 && (etape === 'geste' || devant(w.player.pos))) ? null : danger.k) }, echoes: [{ ...veillee(regie), once: true }, { ...encoche(regie), once: true }],
    init(monde, point) {
      w = monde; ronds = new Ronds(w); const p = w.player, f = w.flags; p.hasLantern = false; if (!(point in S)) point = 'start';
      if (point === 'start' || point === 'dortoir') for (const k of Object.keys(f)) if (k.startsWith('fonderie')) delete f[k];
      for (const l of w.lights) feux.set(l.id, { i: l.intensity, r: l.radius });
      if (point === 'ouverte') f.fonderie = 1; if (point === 'chasse') f.fonderie = -1; const issue = f.fonderie ?? 0; etape = issue > 0 ? 'ouverte' : issue < 0 ? 'chasse' : 'tient';
      // la même règle qu'au dortoir : voilé et immobile, il n'y a personne
      cape = new Cape(w, { pris: v => { if (!occupe) { occupe = w.player.frozen = true; w.run(prendre(v)); } }, rentre: v => { if (v === forge.v) forge.rentrer(); else if (v === ecouteur || etape === 'chasse') v.state = 'retour'; else w.run(rendormir(v)); } });
      if (issue) porte.k = 1; ouest = naitre('geant_o'); est = naitre('geant_e'); souffle = new Souffle(w, { x: 214, y: 364 }); forge = new Forge(w, () => (w.inEcho ? 0 : etape === 'ouverte' ? .45 : etape === 'geste' ? .3 : 1)); ecouteur = engager(); cran = borne(f.fonderie_cran ?? C.depart, 0, C.crans.length - 1); chariot = w.addObject('chariot', { x: C.x, y: C.crans[cran]!, z: 0 }, 0, 0, { pickable: false }); rouler(C.crans[cran]!); borner();
      w.addObject('tas_fondeur', { ...G.adieu.tas, z: 0 }, 0, 0, { pickable: false });
      // la robe attend sur la marche, sauf si on l'a déjà ; le seau est retourné sous sa goutte, qui le fait tinter
      for (const m of GARDE) { if (p.bag.includes(m)) continue; const v = f[case_(m)], q = v ? sors(v) : m === 'seau' ? { ...S.seau!, z: 0, yaw: 0, flip: 1 as Flip } : { ...S.robe!, z: M.h, yaw: 0, flip: 0 as Flip }; w.addObject(m, { x: q.x, y: q.y, z: q.z }, q.yaw, q.flip, { pickable: !issue }); }
      for (const id of ['chariot_s', 'chariot_n']) w.hotspots.push({ id, x: C.x, y: C.crans[cran]!, r: 38, enabled: false, hint: true, prop: chariot.uid }); prises(); guet.figure = figure(); pile = empiler(); if (seul()) guet.attend = K.attente.arrivee;
      if (issue > 0) { tirage.k = tirage.vers = .3; feu(); } if (issue) { degager(); for (const v of geants()) { v.pos = poste(v); v.path = [poste(v)]; v.hearing = 1; } forge.sourd = true; ecouteur.hearing = 1; if (issue < 0) { compris = true; forge.tendre(true); arreter(); lacher(); } }
      p.facing = point === 'start' || point === 'dortoir' || point === 'chasse' ? 'e' : 'n';
      cloche = new PetiteCloche(w, 'fonderie', { libre: () => !occupe && !p.frozen, tient: oui => { occupe = p.frozen = oui; } }); cloche.commencer();
      choses = new ChosesForge(w, { tenir: () => { occupe = p.frozen = true; p.vel.x = p.vel.y = 0; }, rendre: () => { p.anim = null; p.animSpeed = 1; occupe = p.frozen = false; }, son, pousser: () => { balance.elan = 1.6; }, souffler: () => { souffle.froler(.6); } }); jouer(issue < 0 ? 'veilleur' : 'fonderie', 4); if (etape === 'tient') w.crow({ ...PERCHOIR }, { perched: true, z: 93, seconds: 90, stare: G.forgeron });
      if (typeof createImageBitmap === 'function') for (const id of ['porte', 'poche', 'outils', 'soufflet'] as const) void bande(id).then(images => { if (w.level !== this) return; if (id === 'porte') porte.image = new Porte(w, images[0]!); else if (id === 'soufflet') souffle.charger(images); else if (id === 'outils') w.extraSprites.push(forge.outils = { frame: images[0]!, ...SPRITES.outils.at, alpha: 0 }); else { balance.images = images; w.extraSprites.push(balance.s = { frame: images[balance.i]!, ...SPRITES.poche.at }); } });
    },
    update(_, dt) {
      t += dt; const p = w.player; w.room.sac = p.pos.x > 600 ? 380 : 240; /* devant la porte, le sac s'ouvre à côté des rails : au milieu il cachait le chariot */ for (const q of [...sonne]) if ((q.s -= dt) <= 0) { sonne.splice(sonne.indexOf(q), 1); q.f(); }
      // même quand une scène le tient, il choisit comment il la voit
      if (occupe && p.frozen && !dessous && p.anim === null && !w.inEcho && w.input.pressed('lantern')) p.helmet = !p.helmet;
      if (occupe && !appui && w.input.pressed('use')) encore = true; appui = false;
      if (Math.abs(tirage.k - tirage.vers) > .001) { tirage.k += borne(tirage.vers - tirage.k, -dt / 2.2, dt / 2.2); feu(); }
      su = ecouteur.state === 'ronde' || ecouteur.state === 'retour' ? 0 : su + dt;
      if (appel && !forge.couvre && (attend -= dt) <= 0) { w.noise(appel, 520); appel = null; } if (!appel) attend = .08;
      poser(); goutter(dt); remplir(dt); balancer(dt); lire(); veiller(dt); tenir(dt); luire(dt); ronds.update(dt); forge.update(dt); souffle.update(dt, chose('habit') ?? null); feu(); monter(); saluerCorbeau(); cadrer(); effacer(); repousser(dt); craindre(dt); prises(); nuit.update(w, dt, undefined, cape.fondu); if (!occupe && etape !== 'ouverte' && etape !== 'epreuve') cape.update(tous());
      porte.image?.ouvrir(porte.k); cloche.update(dt); choses.guetter(); if (!occupe && etape !== 'epreuve' && etape !== 'chasse' && danger.k < .3 /* cherché, on a mieux à faire, et la main qui touche ne protège de rien */) choses.montrer();
      if (etape === 'tient' && !occupe && !w.flags.fonderie_porte && p.pos.x > 640 && geants().every(v => v.state === 'dort')) { w.flags.fonderie_porte = 1; reprise('porte'); }
      if (etape === 'ouverte' && !salues && porte.k >= 1 && !occupe && p.pos.y < 218 && Math.abs(p.pos.x - P.cx) < 74) { salues = true; w.run(effacement()); }
      if (!sorti && porte.k >= 1 && !occupe && !cloche.oubliee(p.pos.y < G.wallY + 12 && Math.abs(p.pos.x - P.cx) < P.course) && p.pos.y < G.wallY + 1 && Math.abs(p.pos.x - P.cx) < P.course) { sorti = true; w.run(sortir()); }
    },
    onUse(_, id) { if (occupe) encore = true; else if (cloche.utiliser(id)) return; else if (!w.inEcho && etape === 'tient' && id in sens) { appui = true; w.run(pousser(sens[id as keyof typeof sens])); } },
    onBell(_, at) {
      // devant un souvenir, et devant la porte, le lieu se tait : personne ne vient, on répond
      if (etape === 'epreuve') { rompre(); guet.rompu = true; } if (souvient(at) || (devant(at) && etape !== 'chasse')) w.cover(.3); else { forge.sonner(at, K_CLOCHE); appel = { ...at }; }
    },
    // celui des moules a l'oreille dure pour la cloche, et fine pour les pas : c'est sa ronde qu'on évite, pas la porte qu'il garde
    onStep(_, at, porte) { forge.entendre(at, porte); if (!forge.couvre && etape === 'tient' && at.x < 600) w.noise(at, porte * K.ecouteur.pas); },
    onCaught(_, v) { if (occupe || w.player.frozen || etape === 'ouverte' || etape === 'epreuve' || cape.tient || v.anim === 'reveil_debout' /* il se redresse à peine : il ne tient encore personne */ || !atteint(w, v) || (v === ouest && etape === 'geste')) return true; if (v === ecouteur && etape === 'tient' && su < SURSAUT) { w.run(sursauter(v)); return true; } occupe = w.player.frozen = true; w.run(prendre(v)); return true; },
  };
  /** Ils nous laissent passer : les deux cloches s'inclinent, l'une après l'autre, de part et d'autre du passage. */
  function* effacement(): Script { for (const v of [ouest, est]) { v.state = 'script'; vers(v, P.cx); pose(v, 'salue'); son('breath_giant', v.pos, .5); yield .35; } }
  /**
   * Deux sorties qu'on ne confond pas. Attendu : il passe lentement entre deux cloches baissées, et le noir ne vient qu'après. Chassé : il file, et ceux qui le serraient s'arrêtent sur le seuil, la cloche encore tendue vers lui.
   */
  function* sortir(): Script {
    const p = w.player, y = p.pos.y, x = p.pos.x, attendu = etape === 'ouverte', s = attendu ? 1.15 : .4; occupe = p.frozen = true; p.facing = 'n'; p.anim = attendu ? 'walk' : 'run'; if (attendu) p.animSpeed = .5; w.camera.focus = { x: P.cx, y: 146 };
    w.run(pendant(s, k => { p.pos.y = y - 40 * k; p.pos.x = x + (P.cx - x) * .5 * k; if (k >= 1) { p.anim = null; p.animSpeed = 1; } }));
    if (!attendu && !compris) { yield s; p.facing = 's'; yield () => compris; yield .5; for (const v of geants()) { v.cap = Math.atan2(G.wallY - 20 - v.pos.y, P.cx - v.pos.x); pose(v, 'alert'); } son('watcher_alert', est.pos, .8, .9); yield .9; }
    else if (!attendu) for (const v of geants()) { v.state = 'script'; v.cap = Math.atan2(G.wallY - 20 - v.pos.y, P.cx - v.pos.x); pose(v, 'listen'); } else yield 1.2;
    w.goto('lampes', 'start');
  }
}
