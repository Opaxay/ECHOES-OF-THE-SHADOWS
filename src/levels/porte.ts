/**
 * LA PORTE DE LA PLAINE. Ce qui s'y joue et ses deux réponses : docs/SPOILERS_HISTOIRE.md §6, épisode 5, lieu 3.
 * Points : `start` ; `page` (il l'a finie, il part) ; `pendu` (accroché quelque part) ; `vol` (la réponse est donnée) ; `ouverte`.
 * Tout tient à trois distances : la lampe, la chose pendue, le mur (PLAN dans porte.room.ts). La lampe ne nous obéit jamais ; on ne fait que disposer.
 */
import { MODELS } from '../art/models/index';
import { VOL } from '../art/models/grenier';
import { voxelFrame } from '../art/voxsprite';
import type { DrawSprite, Light, PlacedObject, Puppet, Rect, RGB, SfxId, Vec2, Vec3 } from '../core/types';
import { PUPPET_ANIMS, setAnim, visibles } from '../puppets/index';
import type { Registre } from '../ui/registre';
import { hausse } from '../world/lampes';
import { flight } from '../world/shadowscene';
import { frontLight } from '../world/soleil';
import type { Hotspot, Level, Ronde, Script, World } from './api';
import { Bloque } from './bloque';
import { ALLURE, PENCHE } from './grenier.allure';
import { cordon } from '../world/bec';
import { BRIN, FEUILLETS, PAGE, ROUES, TOUR, brins, fil, pan, penchee, silhouette, type Points } from './porte.dessins';
import { CONTACT, Empreinte } from './porte.pas';
import { ECLAT, PASSAGE, PLAN as P, PORTE, caisse } from './porte.room';
import { CHUTE, TEMPS, TOUCHE, auLoin, feuille, fuite, patron, route, vue } from './porte.vol';
import { pendant } from './seuil.echos';

const MUR = P.mur, C = P.cloche, LAMPE = 'ronde:lui', PORTEE = 260, SOLEIL_PLEIN: RGB = [ECLAT, .84, .4];
/** On juge l'ombre pendant que sa lampe passe devant l'objet : de tant avant à tant après, px ; on peut déjà y croire à `sur`. */
const PASSE = { avant: 85, apres: 45, sur: 10, tous: .2 };
/** `vol` : ce qui suffit (voir flight) ; `presque` : il a cru voir quelque chose ; `pale` : notre lumière, en part de la sienne, au-delà de laquelle elle efface l'ombre */
const SEUIL = { vol: .6, presque: .2, pale: .34 };
/** L'ombre de la cloche sur la sienne : part couverte, combien de temps, s ; `fois` : il recule d'abord, le temps qu'on y change quelque chose. Tant qu'on n'a pas touché à la cloche, il ne fait que reculer : ne rien faire ne décide rien. */
const PEUR = { part: .5, temps: .7, fois: 2 };
/** Des essais pour rien : au bout de `des` passages, et tant qu'on a touché à quelque chose depuis `essai` s, il ne va plus jusqu'à la porte ; il revient sur ses pas et repasse, de tant avant la chose pendue, px. */
const RETOUR = { des: 2, essai: 25, avant: 130 };
/** Montrer le crochet ou sa corde suffit : à `large` px près, de `haut` px au-dessus à `bas` px au-dessous, si l'on est à `pas` px ; `garde` : s pendant lesquelles un clic de trop ne décroche pas. */
const CROC = { large: 26, haut: 28, bas: 30, pas: 110, garde: 1.1 };
/** Ses derniers pas dans le sable, les seuls qu'on voie bien, tout contre la porte : on y met le pied à `pres` px, ou en arrivant sous l'arche. `sort` : là, on est dehors. */
const SEUIL_SABLE = { pas: P.pas.slice(3), pres: 12, y: MUR + 12, sort: MUR - 14 };
/** La page qui se soulève : ce que ça dure, s. */
const EFFLEURE = 1.15;
/** La poutre de la porte barrée : où l'on peut y mettre les mains, de part et d'autre du milieu, px. */
const POUTRE = [-44, -22, 0, 22, 44];
/** Accrocher, s : le fil est au crochet, la toile est pendue ; la bobine quitte sa main, puis roule jusqu'à son piquet à cette allure, px/s ; `main` : la hauteur de sa main, px */
const HISSE = { fil: .15, monte: .5, part: .5, roule: 330, main: 15 };
/** Il a eu peur, ou il a cru entendre qu'on travaillait : il revient sur ses pas, à cette allure, px/s. */
const REVIENT = { peur: 104, doute: 84 };
/** Celui qui passe derrière la grille : jusqu'où il va de part et d'autre, px, assez loin pour qu'on ne le voie pas se retourner. */
const RONDE = 72;
/** La grande cloche, quand on cogne trop fort : de combien elle roule d'elle-même, px. Il faut ça pour qu'une aile dépasse de son ombre. */
const SECOUSSE = 22;
const borne = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v)), lisse = (a: number, b: number, v: number) => { const k = borne((v - a) / (b - a), 0, 1); return k * k * (3 - 2 * k); }, mel = (a: number, b: number, k: number) => a + (b - a) * k, ecart = (a: Vec2, b: Vec2) => Math.hypot(a.x - b.x, a.y - b.y), milieu = (r: Rect) => ({ x: r.x + r.w / 2, z: r.y + r.h / 2 });
const commun = (a: Rect, b: Rect) => Math.max(0, Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x)) * Math.max(0, Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y));

export default function porte(): Level {
  let w!: World, lui: Ronde | null = null, livre!: Registre, cerf: PlacedObject | null = null, bobine: PlacedObject | null = null, cloche!: PlacedObject, t = 0, occupe = false, regard: Vec2 | null = null, haut = 0, clarte = 0, fini = false, serie = 0, gros = -1;
  const pas = new Empreinte(), cadre = caisse(C.crans[C.depart]!);
  /** la cloche roule ; un appui donné pendant ce temps compte pour le cran d'après */
  let pousse = false, encore = false, elan = 0;
  /** ce passage-ci : lectures de l'ombre, prochaine lecture, déjà jugé ; secondes sous l'ombre de la cloche */
  let vues: ({ x: number; z: number; h: number } | null)[] = [], lire = 0, juge = false, couvert = 0;
  /** passages pour rien (pendre la chose derrière lui n'en est pas un) ; quand on a touché à quelque chose, quand on a accroché, et quand ils ont répondu, s ; il revient sur ses pas ; le crochet montré ; ce que la chose pendue balance encore */
  let rates = 0, touche = -99, pose = -99, reponse = -99, revient = false, vise = 0, balance = 0, bloque!: Bloque;
  let vantaux!: DrawSprite, lien: DrawSprite | null = null, roues: DrawSprite[] = [], lueur!: Light, reve!: Light, coup = 3, plume = 1.4, jeu = 0;
  /** derrière la porte barrée : ils écoutent ; prochain signe de tête, et de qui ; combien de temps l'autre reste hors de vue, s */
  let ecoute = false, signe = 2.4, tour = 0, dort = 3;
  /** on l'accroche : depuis quand, d'où sort la toile (sa main), et où est la bobine quand elle la quitte */
  let hisse: { t: number; de: Vec3; toile: Vec3; yaw: number; pose: boolean } | null = null;
  const son = (id: SfxId, at: Vec2, gain = 1, rate = 1) => { w.audio.sfx(id, { x: at.x, y: at.y, gain, rate }); };
  const clou = () => (w.flags.porte_clou ?? 0) - 1, pied = () => P.crans[w.flags.porte_cran ?? 0]!;

  // ───── ce qu'on accroche ─────
  function tendre(tendu = true) {
    if (lien) w.extraSprites = w.extraSprites.filter(s => s !== lien); lien = null; if (!cerf || !tendu) return; const x = P.crocs.x[clou()]!, y = P.crocs.y + 6; if (hisse) { w.extraSprites.push(lien = lancer(hisse, x, y)); return; }
    w.extraSprites.push(lien = { frame: fil(clou(), Math.round(cerf.pos.z), jeu), x, y, z: 0 });
  }
  /** Le fil en chemin : il monte de sa main au crochet, puis il hisse la toile, et la bobine le déroule derrière elle. */
  function lancer(h: { t: number; de: Vec3 }, x: number, y: number): DrawSprite {
    const croc = { x, z: P.crocs.z }, main = { x: h.de.x, z: h.de.z + y - h.de.y }, b = bobine!.pos, k = borne(h.t / HISSE.fil, 0, 1), haut = { x: mel(main.x, croc.x, k), z: mel(main.z, croc.z, k * (2 - k)) }, bout = b.x === P.bobine.x ? { x: b.x, z: P.bobine.z + 7 } : { x: b.x, z: b.z + 5 + y - b.y };
    const q = brins(k < 1 ? [[main, haut, 0]] : [[{ x: cerf!.pos.x, z: cerf!.pos.z + VOL.tete - 1 + P.crocs.y + 2 - cerf!.pos.y }, croc, 0], [croc, bout, 5 * lisse(HISSE.part, HISSE.part + .3, h.t)]]); return { frame: q.frame, x: q.x, y, z: q.z };
  }
  function accrocher(i: number, muet = false) {
    w.flags.porte_clou = i + 1; if (!muet) w.flags.porte_cran = 1; const b = w.player.bag, p = w.player.pos, tenu = (w as unknown as { hand?: { shown: Vec3 | null } }).hand?.shown; for (const id of ['grand_cerfvolant', 'bobine'] as const) { const k = b.indexOf(id); if (k >= 0) b[k] = null; }
    const la = { x: P.crocs.x[i]!, y: P.crocs.y + 2, z: pied() }, de = muet ? la : { ...(tenu ?? { x: p.x, y: p.y + 1 }), z: 16 }; // à bout de bras : plus bas, elle le repousserait
    const yaw = muet || tenu ? 0 : 4; cerf = w.addObject('grand_cerfvolant', { ...de }, yaw, 0, { pickable: false }); bobine = w.addObject('bobine', muet ? { ...P.bobine } : { x: p.x, y: p.y + 1, z: HISSE.main }, 2, 0, { pickable: false }); bobine.castsShadow = false; hisse = muet ? null : { t: 0, de: { x: p.x, y: p.y, z: HISSE.main + 4 }, toile: de, yaw, pose: false }; tendre(); prises();
    if (!muet) { touche = pose = t; son('rope', la, .7, 1.1); w.sketch('clou_fil'); w.checkpoint('pendu'); }
  }
  /** Rien ne surgit : le fil au crochet, la toile qui monte et s'ouvre, puis la bobine, qu'il laisse rouler jusqu'à son piquet. */
  function hisser(dt: number) {
    const h = hisse; if (!h || !cerf || !bobine) return; h.t += dt; const x = P.crocs.x[clou()]!, y = P.crocs.y + 2, d = h.de, b = bobine;
    if (!h.pose) {
      const k = lisse(HISSE.fil, HISSE.fil + HISSE.monte, h.t), q = lisse(HISSE.fil, HISSE.fil + HISSE.monte * .75, h.t), o = h.toile; cerf.pos = { x: mel(o.x, x, q), y: mel(o.y, y, q), z: mel(o.z, pied(), k) + 5 * Math.sin(Math.PI * k) }; cerf.yaw = Math.round(h.yaw * (1 - lisse(.15, .8, k)));
      if (k === 1) { h.pose = true; cerf.pos = { x, y, z: pied() }; balance = 1; }
    }
    // il la lâche : elle tombe, roule sur ses joues en suivant le fil, et saute sur son piquet
    const u = h.t - HISSE.part, l = Math.abs(P.bobine.x - d.x), T = .3 + l / HISSE.roule; if (u <= 0) { tendre(); return; }
    if (u < T) { const q = borne(u / T, 0, 1), f = q * (2 - q); b.pos = { x: mel(d.x, P.bobine.x - Math.sign(P.bobine.x - d.x) * 9, f), y: mel(d.y + 1, P.bobine.y + 5, Math.min(1, q * 1.6)), z: u < .16 ? HISSE.main * (1 - (u / .16) ** 2) : Math.max(0, 3.4 * Math.sin((u - .16) * 13) * (1 - q * 1.7)) }; b.flip = 2; b.yaw = 4 + Math.round(Math.sin(u * 15)); }
    else { const q = Math.min(1, (u - T) / .18), a = P.bobine; if (b.flip) { b.flip = 0; b.yaw = 2; } b.pos = { x: mel(a.x - Math.sign(a.x - d.x) * 9, a.x, q), y: mel(a.y + 5, a.y, q), z: a.z * q + 6 * Math.sin(Math.PI * q) }; if (q === 1) { hisse = null; b.pos = { ...a }; son('item_put', a, .4, 1.2); } }
    tendre();
  }
  /** Ce qu'on reprend revient à nous : la toile se replie de profil, la bobine rembobine, et le fil tombe du crochet. Au sac, tout y est déjà. */
  function* reprise(id: 'grand_cerfvolant' | 'bobine', de: Vec3, s: number, croc: number): Script {
    const d: DrawSprite = { frame: voxelFrame(MODELS[id], 0, 0), ...de }, y = P.crocs.y + 6, brin: DrawSprite = { frame: BRIN, x: 0, y, z: 0, alpha: 0 }, p = w.player.pos, roule = id === 'bobine'; w.extraSprites.push(d); if (roule) w.extraSprites.push(brin);
    yield* pendant(s, k => {
      const q = roule ? k : k * k * (3 - 2 * k); d.frame = roule ? voxelFrame(MODELS.bobine, 4 + Math.round(Math.sin(k * s * 15)), 2) : voxelFrame(MODELS.grand_cerfvolant, Math.round(4 * Math.min(1, k * 1.5)), 0); d.x = mel(de.x, p.x, q); d.y = mel(de.y, p.y - 1, q); d.z = roule ? Math.max(0, de.z * (1 - k * 5)) + 9 * lisse(.86, 1, k) : mel(de.z, 0, q); if (!roule) return;
      const main = { x: p.x, z: HISSE.main + y - p.y }, bout = { x: d.x, z: d.z + 5 + y - d.y }, c = lisse(0, .3, k), haut = { x: mel(croc, (main.x + bout.x) / 2, c), z: mel(P.crocs.z, (main.z + bout.z) / 2 - 4 * (1 - k), c) }, f = brins([[main, haut, 0], [haut, bout, 3 * (1 - k)]]); brin.frame = f.frame; brin.x = f.x; brin.z = f.z; brin.alpha = 1;
    });
    w.extraSprites = w.extraSprites.filter(q => q !== d && q !== brin);
  }
  function decrocher() {
    if (!cerf || !bobine) return; son('rope', cerf.pos, .5, 1.3); son('item_take', cerf.pos, .8); const croc = P.crocs.x[clou()]!; w.run(reprise('grand_cerfvolant', { ...cerf.pos }, .34, croc)); w.run(reprise('bobine', { ...bobine.pos }, Math.max(.3, ecart(bobine.pos, w.player.pos) / 460), croc));
    w.removeObject(cerf.uid); w.removeObject(bobine.uid); cerf = bobine = hisse = null; w.flags.porte_clou = 0; tendre();
    for (const id of ['grand_cerfvolant', 'bobine'] as const) { const k = w.player.bag.indexOf(null); if (k >= 0) w.player.bag[k] = id; } prises();
  }
  /** Sur ce qui pend : il se décroche. Mais pas au clic de trop qui suit celui qui l'a pendu : il se balance, c'est tout. */
  function reprendre() { if (t - pose > CROC.garde) { decrocher(); return; } balance = Math.max(balance, .8); son('rope', cerf!.pos, .2, 1.5); }
  /** Ce que montre la souris, dans le lieu ; null à la manette, ou tant qu'elle n'a pas bougé. */
  function souris(): Vec2 | null { const a = w.input.device === 'pad' ? null : w.input.aim, c = (w as unknown as { cameraPos: Vec2 }).cameraPos; return a && { x: a.x + c.x, y: a.y + c.y }; }
  /** Rien ne s'accroche ni ne se tourne parce qu'on est à côté : il faut montrer le crochet, ce qui y pend, ou sa place juste dessous. À la manette, être devant suffit. */
  function montre(i: number) { const q = souris(); if (!q) return true; const dx = Math.abs(q.x - P.crocs.x[i]!), croc = P.crocs.y - P.crocs.z; return (dx <= CROC.large && q.y >= croc - CROC.haut && q.y <= (cerf ? P.crocs.y + 14 : croc + CROC.bas)) || (dx <= 15 && q.y > P.crocs.y - 40 && q.y <= P.crocs.y + 18); }
  function montreBobine() { const q = souris(), b = P.bobine; return !q || (Math.abs(q.x - b.x - 2) <= 20 && q.y >= b.y - 40 && q.y <= b.y + 18); }
  /** Le crochet que la souris montre, là-haut sur le mur : `h` va sous elle, et l'on ira. Faux s'il n'y en a pas, si c'est trop loin, ou si la grande cloche barre le chemin. */
  function viser(h: Hotspot) {
    const a = souris(), p = w.player.pos; if (!a) return false; const { x, y } = a, i = P.crocs.x.findIndex(q => Math.abs(q - x) <= CROC.large), q = P.crocs.x[i];
    if (q === undefined || y > P.crocs.y - P.crocs.z + CROC.bas || y < P.crocs.y - P.crocs.z - CROC.haut || ecart(p, { x: q, y: P.crocs.y + 8 }) > CROC.pas) return false; if (p.y > C.y - C.demi.y && Math.min(p.x, q) < cloche.pos.x + C.demi.x + 8 && Math.max(p.x, q) > cloche.pos.x - C.demi.x - 8) return false;
    vise = i; h.x = x; h.y = y + 34; return true;
  }
  function* venir(i: number): Script { const p = w.player; p.frozen = true; p.vel = { x: 0, y: 0 }; yield* mener({ x: P.crocs.x[i]!, y: P.crocs.y + 4 }); p.anim = null; if (occupe) return; p.facing = 'n'; p.frozen = false; if (!cerf) accrocher(i); }
  /** Un cran de plus ou de moins ; au bout, la bobine résiste. `tour` : après le dernier, tout redescend. */
  function lever(d: number, tour: boolean) {
    const f = w.flags, n = (f.porte_cran ?? 0) + d, max = P.crans.length - 1; if (!bobine) return; touche = t;
    if (n < 0 || (n > max && !tour)) { son('item_refuse', bobine.pos, .5); return; } f.porte_cran = n > max ? 0 : n; son('rope', bobine.pos, n > max ? .8 : .45, n > max ? .8 : 1.05 + n * .05); bobine.yaw = (bobine.yaw + 16 + d * 3) % 16;
  }
  function prises() {
    const libre = !occupe && !cerf && w.player.bag.includes('grand_cerfvolant') && w.player.bag.includes('bobine');
    // le chariot se pousse du côté où l'on est, en montrant n'importe quel point de son image ; face à lui, du côté que montre la souris
    const cx = C.crans[rang()]!, dx = w.player.pos.x - cx, cote = Math.sign(Math.abs(dx) > 10 ? dx : (souris()?.x ?? cx + 1) - cx) || 1, seul = C.crans[rang() - cote] === undefined || C.crans[rang() + cote] === undefined;
    for (const h of w.hotspots) {
      const d = SENS[h.id]; if (d) { h.x = cx + d * 15; if (d === cote || seul) h.prop = cloche.uid; else delete h.prop; }
      if (h.id === 'pupitre') { h.enabled = !occupe && !pousse && !effleure && !!w.flags.porte_page; continue; }
      h.enabled = !occupe && !pousse && !fini && (d ? C.crans[rang() + d] !== undefined : h.id === 'bobine' ? !!cerf && montreBobine() : h.id.startsWith('ville') ? !bloque.actif : h.id === 'croc' ? libre && viser(h) : (libre || (!!cerf && h.id === 'clou' + clou())) && montre(+h.id.slice(4)));
    }
  }

  /** On pose la main sur le livre : la page se soulève, hésite, et se recouche. Rien n'y est écrit pour nous. */
  let effleure = false;
  function* feuilleter(): Script {
    const p = w.player, q = P.pupitre, s: DrawSprite = { frame: FEUILLETS[0]!, x: q.x + PAGE.dx, y: q.y + 6, z: PAGE.z + 6, alpha: 0 }; effleure = true; prises(); p.facing = Math.abs(p.pos.x - q.x) > Math.abs(p.pos.y - q.y) ? (p.pos.x > q.x ? 'w' : 'e') : p.pos.y > q.y ? 'n' : 's';
    yield .16; w.extraSprites.push(s); w.audio.sfx('page_tourne', { x: q.x, y: q.y, gain: .45, rate: 1.12 });
    yield* pendant(EFFLEURE, k => { const h = Math.sin(Math.PI * Math.min(1, k * 1.05) ** .62) * (1 + .16 * Math.sin(k * 26) * (1 - k)), n = Math.round(h * PAGE.images) - 1; s.alpha = n < 0 ? 0 : 1; s.frame = FEUILLETS[Math.max(0, Math.min(PAGE.images - 1, n))]!; });
    w.extraSprites = w.extraSprites.filter(e => e !== s); effleure = false; prises();
  }

  // ───── la cloche sur ses rails ─────
  /** On pousse, on ne tire pas : pris par l'est elle va vers les crochets, pris par l'ouest elle revient. */
  const SENS: Record<string, 1 | -1> = { cloche_e: 1, cloche_o: -1 }, rang = () => w.flags.porte_cloche ?? C.depart;
  function rouler(x: number) { cloche.pos.x = x; const n = caisse(x); cadre.forEach((q, i) => { q.x = n[i]!.x; }); roues.forEach((r, i) => { r.x = x + (i ? 15 : -15); r.frame = ROUES[((Math.floor(-x / TOUR) % 4) + 4) % 4]!; }); }
  /** Un peu de poussière sous les roues, quand elle s'ébranle. */
  const poudre = (n: number) => { for (const d of [-15, 15]) w.burst('dust', { x: cloche.pos.x + d, y: C.y + 14, z: 2 }, n); };
  function* pousser(d: 1 | -1): Script {
    const p = w.player; pousse = encore = p.frozen = true; elan = t; p.vel = { x: 0, y: 0 }; prises();
    while (encore) {
      encore = false; const x0 = C.crans[rang()]!, x1 = C.crans[rang() + d]; if (x1 === undefined) break; const s = Math.sign(x1 - x0), bx = x0 - s * (C.demi.x + 8), dy = p.pos.y - C.y;
      if (Math.abs(dy) > C.demi.y && (bx - p.pos.x) * s < -2) yield* mener({ x: bx, y: C.y + Math.sign(dy) * (C.demi.y + 8) }); yield* mener({ x: bx, y: borne(p.pos.y, C.y - 5, C.y + 5) }); p.facing = s < 0 ? 'w' : 'e'; p.anim = 'push_rotate';
      const l = w.lantern, devant = !l.carried && Math.abs(l.pos.y - C.y) < C.demi.y + 6 && (l.pos.x - x0) * s > 0 && Math.abs(l.pos.x - x0) < Math.abs(x1 - x0) + C.demi.x + 6, roule = (a: number) => { rouler(x0 + a); p.pos.x = bx + a; };
      if (devant) { son('beam', cloche.pos, .35, 1.1); yield* pendant(.5, k => { roule(2 * s * Math.sin(k * Math.PI)); }); break; }
      son('wheel', cloche.pos, .9, .8); poudre(4); yield* pendant(1.15, k => { roule((x1 - x0) * k * k * (3 - 2 * k)); }); w.flags.porte_cloche = rang() + d; touche = t; son('beam', cloche.pos, .45, .9); w.camera.shake(1, .2); yield .12;
    }
    p.anim = null; pousse = encore = p.frozen = false; prises();
  }
  /**
   * On a cogné, et la grande cloche a roulé toute seule sur ses rails : quelques pas ici, bien plus là-haut. Une aile dépasse de son ombre, puis elle revient, et la mange.
   * Seulement tant qu'on n'y a pas touché : c'est ainsi qu'on voit que c'est elle, et qu'elle roule.
   */
  function* tressaillir(): Script {
    const x0 = cloche.pos.x, r = cerf && w.shadowRect(cerf, LAMPE, 'mur'), va = (d: number) => { if (!pousse) rouler(x0 + d); }; if (pousse || !r) return;
    // du côté où elle en découvre le plus, sauf si quelqu'un, ou une lanterne, est devant ses roues
    const cache = (d: number) => { cloche.pos.x = x0 + d; const b = w.shadowRect(cloche, LAMPE, 'mur'); cloche.pos.x = x0; return b ? commun(r, b) : 0; }, pris = (d: number) => [w.player.pos, w.lantern.pos].some(q => Math.abs(q.y - C.y) < C.demi.y + 10 && (q.x - x0) * d > 0 && Math.abs(q.x - x0) < SECOUSSE + C.demi.x + 14);
    const d = [-SECOUSSE, SECOUSSE].filter(q => !pris(q)).sort((a, b) => cache(a) - cache(b))[0]; if (d === undefined) return;
    son('wheel', cloche.pos, .6, 1.05); poudre(7); yield* pendant(.7, k => { va(d * k * (2 - k)); }); yield .55; if (!pousse) son('wheel', cloche.pos, .5, .85); yield* pendant(1.15, k => { va(d * (1 - k * k * (3 - 2 * k))); }); if (!pousse) son('beam', cloche.pos, .3, 1.1);
  }
  /** Quelques pas menés, pour faire le tour. */
  function* mener(b: Vec2): Script { const p = w.player, a = { ...p.pos }, l = ecart(a, b); if (l < 1) return; if (l > 6) { p.anim = 'walk'; p.facing = Math.abs(b.x - a.x) > Math.abs(b.y - a.y) ? (b.x > a.x ? 'e' : 'w') : b.y > a.y ? 's' : 'n'; } yield* pendant(Math.max(.1, l / 90), k => { p.pos.x = a.x + (b.x - a.x) * k; p.pos.y = a.y + (b.y - a.y) * k; }); }

  // ───── sa lampe ─────
  const depart = P.chemin[0]!;
  /** De la page à la porte de la ville, et encore. `attend` : il est penché sur sa page, et il y reste */
  function marcher(o: { attend?: boolean; de?: number } = {}) {
    lui = w.ronde({ ...ALLURE, id: 'lui', radius: PORTEE, path: [{ x: depart.x + 3, y: depart.y }, ...P.chemin], pauses: [{ at: 1, seconds: o.attend ? Infinity : PENCHE, bend: true }], from: o.de, rest: 2.4, bell: !o.attend, onRestart: oublier }); oublier();
  }
  /** Combien de chemin jusqu'à cette abscisse, px. */
  function jusque(x: number) { let s = 3; for (let i = 1; i < P.chemin.length; i++) { const a = P.chemin[i - 1]!, b = P.chemin[i]!, l = ecart(a, b); if (x < b.x) return s + l * Math.max(0, (x - a.x) / (b.x - a.x)); s += l; } return s; }
  /** Il a déjà regardé deux fois pour rien, et l'on y travaille : il n'ira pas au bout cette fois. */
  function revenir() { const l = lui; if (!l || !cerf || revient || pousse || l.halted || rates < RETOUR.des || t - touche > RETOUR.essai || l.at.x < cerf.pos.x + PASSE.apres) return; w.run(rebrousser(jusque(cerf.pos.x - RETOUR.avant), REVIENT.doute)); }
  /** Pas à pas, par où il est venu, jusqu'à `px` du départ ; et de là il recommence. Sa lampe ne s'éteint jamais d'un côté pour se rallumer de l'autre. */
  function* rebrousser(px: number, vite: number): Script {
    const de = jusque(lui!.at.x), l: Vec2[] = []; let s = 3, a: Vec2 = depart; for (const b of P.chemin) { const n = s + ecart(a, b); if (n > Math.max(3, px) && n < de) l.unshift({ ...b }); if (px > 3 && px <= n && px > s) { const k = (px - s) / (n - s); l.push({ x: mel(a.x, b.x, k), y: mel(a.y, b.y, k) }); } s = n; a = b; } if (px <= 3) l.push({ x: depart.x + 3, y: depart.y });
    revient = true; yield* aller(l, vite); revient = false; if (!occupe && !fini) marcher({ de: px });
  }
  /** Il ne fait plus sa ronde : il va là, à ce pas, et il y reste. */
  function* aller(path: readonly Vec2[], speed: number): Script {
    let la = false; const l = lui = w.ronde({ ...ALLURE, id: 'lui', radius: PORTEE, speed, path: [{ ...lui!.at }, ...path], from: 0, stay: true, loop: false, bell: false, onEnd: () => { la = true; } }); yield () => la || lui !== l;
  }
  /** Au repos, le mur et le sol à moitié ; quand l'ombre monte, la vue lui fait de la place, sans perdre le héros. */
  function cadrer(dt: number) {
    const p = w.player, c = w.camera; if (gros >= 0) { c.bounds = { x: 0, y: 0, w: P.w, h: P.h }; c.focus = { x: 240, y: 135 }; pas.poser(w, gros, { x: 0, y: 0 }); return; }
    const r = cerf && lui && lui.power > .5 && !occupe ? w.shadowRect(cerf, LAMPE, 'mur') : null; haut += ((r && r.y + r.h > 130 ? 1 : 0) - haut) * Math.min(1, dt * 1.6);
    c.focus = regard; c.bounds = { x: 0, y: 0, w: P.w, h: Math.max(Math.min(P.h, 398 + borne(p.pos.y - 384, 0, 34)) - 44 * haut, regard ? 0 : Math.min(P.h, p.pos.y + 6)) };
  }
  const oublier = () => { vues = []; lire = 0; juge = false; couvert = 0; };
  /** Où est l'ombre, et y croit-on ? null : ce n'est qu'une tache. */
  function voir(r: Rect) { const m = w.findShape('cerf_volant', 'mur', { x: Math.round(r.x) - 12, y: Math.max(0, Math.round(r.y) - 8), w: Math.round(r.w) + 24, h: Math.round(r.h) + 16 }, { strict: w.threshold(1, 'confiance') }); return m && { x: m.x, z: m.z, h: m.heightPx }; }
  /** Notre lanterne pâlit ce que la sienne dessine. */
  function pale(r: Rect) { const m = milieu(r), a = w.allLights(), force = (id: (s: string) => boolean) => a.reduce((s, l) => s + (id(l.id) ? frontLight(l, m.x, MUR, m.z) : 0), 0); return force(s => !s.startsWith('ronde')) > SEUIL.pale * force(s => s === LAMPE); }
  function juger(dt: number) {
    const l = lui; if (!l || !cerf || hisse || juge || revient || pousse || l.power < 1 || l.halted) return; const dx = l.at.x - cerf.pos.x; if (dx < -PASSE.avant) return;
    const r = w.shadowRect(cerf, LAMPE, 'mur'); if (r) couvrir(r, dt); if (occupe) return;
    if ((lire -= dt) <= 0) { lire += PASSE.tous; vues.push(r && !pale(r) ? voir(r) : null); }
    const s = flight(vues); if (dx >= PASSE.sur && s >= SEUIL.vol) { w.run(envol()); return; }
    if (dx >= PASSE.apres) { juge = true; if (vues.length > 4) rates++; if (s >= SEUIL.presque) w.run(hesiter()); }
  }
  /** Il a cru voir quelque chose. Il s'arrête, il cherche, il repart. */
  function* hesiter(): Script { const l = lui!; l.halted = true; yield 1.5; if (lui === l) l.halted = false; }
  /** La même lampe porte aussi l'ombre de la grande cloche ; elle peut avaler l'autre. */
  function couvrir(r: Rect, dt: number) {
    const b = w.shadowRect(cloche, LAMPE, 'mur'); couvert = b && commun(r, b) >= PEUR.part * r.w * r.h ? couvert + dt : 0; if (couvert < PEUR.temps) return;
    const voulu = w.flags.porte_cloche !== undefined, n = voulu ? w.flags.porte_recul ?? 0 : 0; if (n >= PEUR.fois) { w.run(effroi()); return; } if (voulu) w.flags.porte_recul = n + 1; juge = true; w.run(reculer(n));
  }
  /** Un géant avale l'enfant et son cerf-volant. Il s'arrête net, et il retourne près de sa page. Derrière la porte, on a entendu. */
  function* reculer(n: number): Script {
    const l = lui!; l.halted = true; son('gasp', l.at, .4 + .2 * n, .9); yield .7; if (w.flags.porte_cloche === undefined) { frapper(.9); w.camera.shake(1.6, .22); yield .06; yield* tressaillir(); yield .3; } else for (let k = 0; k <= n; k++) { frapper(.6); yield .3; } if (lui !== l || occupe) return; l.halted = false; yield* rebrousser(0, REVIENT.peur);
  }

  // ───── l'ombre s'en va ─────
  function prendre() { occupe = true; const p = w.player; p.frozen = true; p.vel = { x: 0, y: 0 }; p.facing = 'n'; prises(); }
  /** À la même image : l'objet n'a plus d'ombre, et elle est là, au pixel près. */
  function decoller(l: Vec3 = lui!.pos): Puppet {
    const q = patron(cerf!, l, MUR)!; cerf!.castsShadow = false;
    return w.puppet('vol', { kind: 'cerfvolant', screenId: 'mur', anim: 'vole', ...q, lookAt: { x: P.bobine.x - 6, z: 5 } });
  }
  function* voler(o: Puppet, de: { x: number; z: number; scale: number }, u = 0): Script {
    let tire = u > TEMPS.haut; for (;;) { u += 1 / 60; Object.assign(o, route(u, de)); if (u > TEMPS.haut && !tire) { tire = true; setAnim(o, 'tire', { fondu: 1.2 }); } regard = vue(o); yield 0; if (w.flags.porte_casse) return; }
  }
  /** il revient par où il est venu */
  const page = [P.chemin[2]!, P.chemin[1]!, { x: depart.x + 6, y: depart.y }, depart], retour = () => page.slice(lui!.at.x > P.chemin[2]!.x ? 0 : lui!.at.x > P.chemin[1]!.x ? 1 : 2);
  /** Très longtemps, il ne bouge plus. Puis il revient à sa page, sans la quitter des yeux. */
  function* envol(): Script {
    prendre(); lui!.halted = true; w.flags.porte_fin = 1; w.checkpoint('vol'); const o = decoller(); w.audio.music('silence', 2); w.audio.hush?.({ depth: 1, fade: 1.6, keep: ['rope'] });
    w.run(voler(o, { x: o.x, z: o.z, scale: o.scale })); w.run(pendant(7, k => { clarte = k; })); yield 8.4; yield* aller(retour(), 44); yield .8; w.weigh(.3); yield* denouer(o);
  }
  /** Il l'a cachée d'une cloche : elle tombe, et lui court arracher sa page. */
  function* effroi(): Script {
    prendre(); lui!.halted = true; w.flags.porte_fin = -1; w.checkpoint('vol'); const o = decoller(), z0 = o.z, x0 = o.x, x1 = lui!.at.x - 34; w.audio.music('silence', .2); w.audio.hush?.({ depth: 1, fade: .3, keep: ['crumple', 'gasp'] }); regard = { x: (x0 + x1) / 2, y: MUR - 70 };
    yield .9; setAnim(o, 'tombe', { fondu: .3 }); son('gasp', { x: o.x, y: MUR }, .7, .9); yield* pendant(2.1, k => { o.z = z0 + (16 - z0) * k * k; o.x = x0 + (x1 - x0) * k + Math.sin(k * 9) * 5; });
    // elle est retombée là où il voit clair : un bruit de papier, et elle s'en va
    son('crumple', { x: o.x, y: MUR }, .7, 1.3); yield* pendant(.9, k => { o.alpha = 1 - k; }); w.removePuppet('vol');
    w.weigh(-.3); yield* aller(retour(), 118); yield .3; yield* denouer(null);
  }
  /** La page, puis tout ce qui était fermé s'ouvre. `o` : l'ombre est encore au bout de son fil. */
  function* denouer(o: Puppet | null): Script {
    livre.peur = !o; w.audio.musicPart?.(0); w.audio.musicReady?.('porte'); yield* livre.joue('yeux', 'dechire', 'livres', 'ferme'); yield o ? 1 : .5;
    let touchee = !o; const ou = [{ x: 158, y: MUR + 58 }, { x: 106, y: MUR + 12 }, { x: P.plaine.x, y: MUR - 14 }];
    if (o) { // le fil lâche ; le vrai tombe, puisque plus rien ne le tient. L'ombre et lui arrivent à la porte ensemble : c'est elle qui l'ouvre
      w.flags.porte_casse = 1; const de = { x: o.x, z: o.z, scale: o.scale }, T = Math.max(TOUCHE.temps, .95 + ou.reduce((s, q, i) => s + ecart(q, ou[i - 1] ?? lui!.at), 0) / 112); setAnim(o, 'file'); w.audio.hush?.(null, .4); son('rope', P.bobine, 1, 1.9); w.run(tomber());
      w.run((function* () { yield* pendant(T, k => { Object.assign(o, fuite(k, de)); passer(o); }); touchee = true; })()); yield .7;
    } else w.audio.hush?.(null, .4);
    w.audio.music('porte', .3); w.run(cogner()); w.run(pendant(1.6, k => { regard = { x: 330 - 190 * k * k * (3 - 2 * k), y: 175 + 25 * k }; }));
    yield* aller(ou, 112); yield () => touchee; yield* ouvrir(true, o ?? undefined); w.checkpoint('ouverte'); yield 3.4; rendre();
  }
  /** Elle passe du mur au battant, puis sur les vantaux d'ombre : là, noir sur noir, le jour la borde. */
  function passer(o: Puppet) { const l = visibles(o); vantaux.frame = Math.min(...l.map(q => q.x)) < P.plaine.x + P.plaine.demi + 2 ? pan(1, { p: l, g: o.scale }) : pan(1); }
  function* tomber(): Script {
    if (!cerf) return; const c = cerf, z0 = c.pos.z, { x, y } = c.pos, toile = voxelFrame(MODELS.grand_cerfvolant, 0, 0), d: DrawSprite = { frame: penchee(toile, 0), x, y, z: z0 + VOL.z }; tendre(false); c.visible = false; w.extraSprites.push(d); let bas = false;
    yield* pendant(CHUTE, k => { const q = feuille(k * CHUTE); d.frame = penchee(toile, q.penche); d.x = x + q.dx; d.z = mel(z0 + VOL.z, 18, q.tombe); if (q.tombe > .96 && !bas) { bas = true; son('item_drop', c.pos, .6); w.burst('dust', { x, y, z: 2 }, 5); } });
    w.extraSprites = w.extraSprites.filter(q => q !== d); c.pos.z = 0; c.flip = 2; c.visible = true;
  }
  /** Derrière l'autre porte, ils ont compris. De plus en plus vite. */
  function* cogner(): Script { for (let n = 0; w.flags.porte_fin && !fini; n++) { frapper(.7 + .06 * Math.min(n, 6)); if (n % 3 === 0) w.camera.shake(1, .12); yield Math.max(.16, .52 - n * .06); } }
  function frapper(gain: number) { son('knock_loud', { x: P.ville.x, y: MUR }, gain, .74); w.burst('dust', { x: P.ville.x + (t % 1 - .5) * 70, y: MUR + 6, z: P.ville.z - 6 }, 3); }

  /** La porte de la ville : une poutre en travers, et de l'autre côté, du monde. On force, elle ne bouge pas ; ils se taisent, puis un seul coup répond. */
  function forcer(x: number) {
    const at = { x, y: MUR };
    return bloque.forcer('epaule', 'n', () => { son('beam', at, .55, .72); w.burst('dust', { x, y: MUR + 6, z: 56 }, 4); w.camera.shake(.6, .1); if (t - reponse > 2.6) { reponse = t; coup = 4.6; serie = 0; w.run(repondre()); } }, { x, y: MUR + 13 }, () => !occupe);
  }
  /** Eux, de l'autre côté : on se fait un signe de tête, un troisième passe ; et dès qu'il y a quelqu'un devant la porte, ou un grand silence, on se penche pour écouter. */
  function guetter(dt: number) {
    const l = [1, 2].map(i => w.puppets.get('guet' + i)), c = w.puppets.get('guet0'), pas = PUPPET_ANIMS.eteigneur.grand_pas!; if (!c) return;
    if (Math.abs(c.x - P.ville.x) < RONDE || (dort -= dt) <= 0) { c.allure = .62; c.x += c.facing * pas.vitesse! * c.scale * c.allure * dt; if ((c.x - P.ville.x) * c.facing >= RONDE) { c.facing = -c.facing as 1 | -1; dort = 6 + 7 * Math.random(); } } else c.allure = 0;
    const e = (!!lui && lui.at.x > P.ville.x - 60 && lui.power > .3 && !lui.halted) || bloque.actif || t - reponse < 2.2 || (!!w.flags.porte_fin && !w.flags.porte_casse); if (e !== ecoute) { ecoute = e; signe = e ? .35 : 3; setAnim(l[0]!, e ? 'penche_ecoute' : 'debout', { fondu: 1 }); }
    if ((signe -= dt) <= 0) { signe = 4 + 4 * Math.random(); if (e) setAnim(l[1]!, 'penche_ecoute', { fondu: 1 }); else setAnim(l[tour = 1 - tour]!, 'incline_tete', { fondu: .8, relance: true }); }
    for (const p of l) if (p && !e && p.anim !== 'debout' && (p.anim === 'penche_ecoute' ? signe < 2.6 : p.animTime > PUPPET_ANIMS.eteigneur[p.anim]!.duree - .4)) setAnim(p, 'debout', { fondu: 1 });
  }
  function* repondre(): Script { yield* pendant(.5, k => { lueur.intensity = .8 - .5 * k; }); yield .45; if (occupe || fini) return; frapper(1); w.camera.shake(1, .14); yield* pendant(.6, k => { if (!fini) lueur.intensity = .3 + .5 * k; }); }

  // ───── ce qui était fermé ─────
  /** L'ombre d'une porte tombe, et il fait jour. `joue` : on le voit ; sinon c'est déjà fait. `o` : c'est elle qui passe la première. */
  function* ouvrir(joue: boolean, o?: Puppet): Script {
    fini = true; const jour = (k: number) => { const c = PORTE.ambience, u = k * k * (3 - 2 * k); w.ambience.sunColor = SOLEIL_PLEIN.map(v => v * u) as RGB; w.ambience.ambient = c.ambient.map((v, i) => v * (1 + .5 * u) + [.06, .02, 0][i]! * u) as RGB; w.ambience.ambientGround = c.ambientGround.map((v, i) => v * (1 + .5 * u) + [.05, .02, 0][i]! * u) as RGB; };
    const i = w.room.solids.indexOf(PASSAGE); if (i >= 0) w.room.solids.splice(i, 1); lueur.intensity = 0; const elle = o && { p: visibles(o).map(q => ({ x: q.x - o.x, z: q.z - o.z })), x: o.x, z: o.z, g: o.scale }; for (const id of [...w.puppets.keys()]) w.removePuppet(id);
    if (!joue) { vantaux.alpha = 0; jour(1); lui?.remove(); lui = null; return; }
    // d'un seul coup : le bois, la lumière, et plus un son ; toutes les lampes de ce soir-là s'éteignent avec lui
    son('gate', { x: P.plaine.x, y: MUR }, 1.1, 1.25); w.camera.shake(3, .25); if (elle) w.run(partirAuLoin(elle)); yield* pendant(.2, k => { jour(.5 + .05 * k); const v = Math.round((1 - k * k) * 8) / 8 || .02; if (v < 1) vantaux.frame = pan(v); }); vantaux.alpha = 0; w.post.flash = .7; lui?.remove(); lui = null; w.audio.music('silence', 0); w.audio.hush?.({ depth: 1, fade: 0 });
    w.burst('dust', { x: P.plaine.x, y: MUR + 6, z: 10 }, 26); yield* pendant(.7, k => { jour(.55 + .45 * k); });
  }
  /** Et là-haut, un instant encore : la même, sans une image de trou, déjà de l'autre côté, de plus en plus petite. */
  function* partirAuLoin(o: { p: Points; x: number; z: number; g: number }): Script {
    const s: DrawSprite = { frame: silhouette(o.p, o.g), x: o.x, y: MUR - 40, z: o.z - 40 }; w.extraSprites.push(s);
    yield* pendant(5.6, k => {
      const q = auLoin(k), a = q.tour * Math.PI / 180, c = Math.cos(a), n = Math.sin(a); s.x = q.x + (o.x - TOUCHE.x) * (1 - k); s.z = q.z - 40 + (o.z - TOUCHE.z) * (1 - k); s.alpha = 1 - lisse(.93, 1, k);
      s.frame = silhouette(o.p.map((e, i) => { const m = i > 3 ? Math.sin(k * 60 - i * .9) * 2.2 * (i - 3) / 5 * lisse(0, .08, k) : 0; return { x: (e.x * c - (e.z + m) * n) * q.g, z: (e.x * n + (e.z + m) * c) * q.g }; }), q.g * o.g);
    }); w.extraSprites = w.extraSprites.filter(q => q !== s);
  }
  /** Plus rien ne sonne ici, sauf ses pas à lui. */
  function rendre() { w.audio.hush?.({ depth: 1, fade: 0, keep: ['corps'] }); regard = null; occupe = false; w.player.frozen = false; prises(); w.unload(true); }

  // ───── au début, à la fin ─────
  /** Il fait la page, comme pour les autres. */
  function* dessiner(): Script {
    prendre(); regard = { x: 250, y: MUR + 60 }; yield .5; yield* livre.joue('ouvre', 'trace', 'quitte'); yield .2; regard = null; occupe = false; w.player.frozen = false; marcher({ de: 3 }); w.checkpoint('page');
  }
  /** Le pas où l'on va mettre le pied : celui sur lequel on marche, ou, si l'on arrive sous l'arche sans en avoir croisé, le plus proche. De plus loin, rien ne part : c'est à nous d'aller jusqu'à la porte. */
  function devant(): Vec2 | undefined {
    const p = w.player.pos, { pas: l, pres, y } = SEUIL_SABLE, sur = l.find(q => ecart(q, p) < pres); if (sur || p.y > y || Math.abs(p.x - P.plaine.x) > P.plaine.demi || w.input.move.y >= 0) return sur;
    return l.reduce((a, b) => (ecart(b, p) < ecart(a, p) ? b : a));
  }
  /** Le pied dans le pas de l'autre. */
  function* marcherDedans(at: Vec2): Script {
    prendre(); const p = w.player, de = { ...p.pos }, l = ecart(de, at); if (l > 12) { p.anim = 'walk'; if (Math.abs(at.x - de.x) > Math.abs(at.y - de.y)) p.facing = at.x < de.x ? 'w' : 'e'; }
    yield* pendant(Math.max(.6, l / 70), k => { p.pos.x = de.x + (at.x - de.x) * k; p.pos.y = de.y + (at.y - de.y) * k; }); p.anim = null; p.facing = 'n'; yield .5;
    w.post.fadeColor = [1, .8, .5]; yield* w.fade(1, 1.1); const c = w.camera; pas.ouvrir(w); gros = 0; c.snap(); yield .1; yield* w.fade(0, 1.6); yield 1.8;
    const pied = (gain: number, rate: number) => w.audio.sfx('step_dirt', { x: p.pos.x, y: p.pos.y, dry: true, gain, rate }); let u = 0; yield* pendant(3.4, k => { if (u < CONTACT.pointe && k >= CONTACT.pointe) pied(.3, 1.15); if (u < CONTACT.talon && k >= CONTACT.talon) pied(.8, .8); u = gros = k; }); yield 3.2;
    yield* w.fade(1, 1.4); pas.fermer(w); gros = -1; regard = { x: 200, y: MUR + 20 }; c.snap(); yield .1; yield* w.fade(0, 1.4); w.post.fadeColor = [0, 0, 0]; yield .6;
    // il vient de la salle, le fil rouge au bec, il passe la porte avant nous ; la vue lève les yeux derrière lui, jusqu'à la route
    w.crow({ x: 492, y: MUR + 92 }, { perched: true, seconds: .05, held: cordon(BRIN, 12, 1.7) }); yield 1.5; w.run(pendant(4.6, k => { if (regard) regard = { x: 200, y: MUR + 20 - 84 * k * k * (3 - 2 * k) }; })); yield 1.8;
    // il est passé : la suite est à nous. On ne quitte ce lieu qu'à pied
    w.flags.porte_pas = 1; occupe = p.frozen = false; prises(); w.checkpoint('ouverte');
  }
  /** Le dernier pas, celui qui passe la porte. */
  function* sortir(): Script {
    prendre(); const p = w.player; yield* mener({ x: borne(p.pos.x, P.plaine.x - 26, P.plaine.x + 26), y: MUR - 21 }); p.anim = null; p.facing = 'n';
    w.sketch('pas_sable'); w.endEpisode({ level: 'route', checkpoint: 'start' }); // à la même image que le carton : la page neuve ne s'annonce qu'à l'épisode d'après, où l'on pourra l'ouvrir
  }
  /** Le mur s'éclaire avec elle. Cette lampe-là est sous l'image : on ne voit que ce qu'elle fait. */
  const eclairer = (dt: number) => { const o = w.puppets.get('vol'); reve.intensity = Math.max(0, reve.intensity + ((o && !fini && w.flags.porte_fin === 1 ? clarte : 0) - reve.intensity) * Math.min(1, dt * 2.4)); if (o) reve.pos.x = o.x + 14; if (fini) Object.assign(reve, { pos: { x: -18, y: MUR + 74, z: 70 }, radius: 430, intensity: .6 }); };

  return {
    id: 'porte', room: { ...PORTE, solids: [...PORTE.solids], lights: PORTE.lights.map(l => ({ ...l })) }, echoes: [],
    init(monde, point) {
      w = monde; bloque = new Bloque(w); const f = w.flags, p = w.player, b = p.bag, donne = point === 'vol' || point === 'ouverte'; p.facing = 'n'; livre = w.registre({ peur: f.porte_fin === -1 });
      w.unload(true, ['grand_cerfvolant', 'bobine']); // un sac plein d'autre chose ne laisserait pas de place à ce qu'on doit accrocher
      if (point === 'start' || point === 'page') for (const k of Object.keys(f)) if (k.startsWith('porte_')) delete f[k];
      if (point !== 'start') f.porte_page = 1;
      if (donne) { f.porte_clou ||= P.crocs.fil + 1; f.porte_cran ??= 2; f.porte_fin ||= 1; delete f.porte_casse; }
      cloche = w.addObject('chariot', { x: C.crans[C.depart]!, y: C.y, z: 0 }, 0, 0, { pickable: false }); w.extraSprites.push(...(roues = [0, 1].map(() => ({ frame: ROUES[0]!, x: 0, y: C.y + 12, z: 0 })))); rouler(C.crans[rang()]!); w.room.solids.push(cadre);
      w.extraSprites.push(vantaux = { frame: pan(1), x: P.plaine.x, y: MUR + 5, z: 0 }); w.room.solids.push(PASSAGE);
      w.lights.push(lueur = { id: 'ville', pos: { x: P.ville.x, y: MUR + 8, z: P.ville.jour.z0 + 8 }, radius: 70, color: [1, .58, .3], intensity: .8, flicker: .35, castsShadow: false }, reve = { id: 'reve', pos: { x: 330, y: MUR + 150, z: 40 }, radius: 430, color: [1, .76, .5], intensity: 0, flicker: .1, castsShadow: false });
      // ils sont là, derrière : leurs têtes et leurs cloches passent dans le jour grillagé, et un autre va et vient dans leur dos
      [-RONDE, -33, 34].forEach((x, i) => w.puppet('guet' + i, { kind: 'eteigneur', x: P.ville.x + x, z: [80, 82, 78][i]!, scale: i ? 1 : .88, screenId: 'jour', facing: i > 1 ? -1 : 1, anim: i ? 'debout' : 'grand_pas', animTime: i * 2.6 }));
      P.crocs.x.forEach((x, i) => w.hotspots.push({ id: 'clou' + i, x, y: P.crocs.y + 8, r: 24, enabled: false, hint: true })); POUTRE.forEach((dx, i) => w.hotspots.push({ id: 'ville' + i, x: P.ville.x + dx, y: MUR - 22, r: 76, enabled: false })); w.hotspots.push({ id: 'croc', x: 0, y: 0, r: 400, enabled: false }, { id: 'pupitre', x: P.pupitre.x, y: P.pupitre.y + 2, r: 30, enabled: false }, { id: 'bobine', x: P.bobine.x + 4, y: P.bobine.y + 8, r: 24, enabled: false, hint: true }); for (const id in SENS) w.hotspots.push({ id, x: 0, y: C.y, r: 36, enabled: false, hint: true });
      if (f.porte_clou) { accrocher(clou(), true); if (donne) cerf!.castsShadow = false; } else for (const id of ['grand_cerfvolant', 'bobine'] as const) if (!b.includes(id) && !w.objects.some(o => o.model === id)) { const k = b.indexOf(null); if (k >= 0) b[k] = id; }
      marcher({ attend: point === 'start', de: 0 }); w.checkpoint(point); w.audio.musicReady?.('porte');
      if (point === 'vol') {
        w.run(w.fade(0, 1.4)); prendre(); lui!.seek(jusque(cerf!.pos.x + 14)); lui!.halted = true; const bon = f.porte_fin === 1; if (bon) { clarte = 1; const o = decoller({ x: cerf!.pos.x + 14, y: MUR + 88, z: ALLURE.height }), de = { x: o.x, z: o.z, scale: o.scale }; o.anim = 'tire'; Object.assign(o, route(9, de)); w.run(voler(o, de, 9)); w.audio.hush?.({ depth: 1, fade: 0, keep: ['rope'] }); w.run((function* () { yield 3; w.weigh(.3); yield* denouer(o); })()); } // le point s'écrit avant que la réponse pèse : à la reprise, elle pèse ici
        else w.run((function* () { yield 1; w.weigh(-.3); yield* denouer(null); })());
      } else if (point === 'ouverte') { cerf!.pos.z = 0; cerf!.flip = 2; tendre(false); ouvrir(false).next(); rendre(); }
      else { w.audio.musicPart?.(1); w.audio.music('porte', 3); } // le même air, patient : on le reconnaîtra quand il s'emportera
      cadrer(9);
    },
    update(_, dt) {
      t += dt; const p = w.player; if (pousse && t > elan + .1 && w.input.pressed('use')) encore = true; bloque.update(dt); if (!occupe && !fini) { juger(dt); revenir(); } if (!fini) prises(); eclairer(dt); if (!fini) guetter(dt); if (w.flags.porte_fin) pas.preparer();
      if (hisse) hisser(dt);
      if (cerf && (!hisse || hisse.pose) && !occupe && !fini && balance > 0) { balance = Math.max(0, balance - dt * .9); cerf.pos.x = P.crocs.x[clou()]! + 3 * balance * balance * Math.sin(t * 9); }
      if (cerf && (!hisse || hisse.pose) && !occupe && !fini) { const but = pied(), z = cerf.pos.z; if (z !== but) { cerf.pos.z = Math.abs(but - z) < .4 ? but : z + (but - z) * Math.min(1, dt * 7); tendre(); } }
      cadrer(dt);
      if (cerf && ecart(p.pos, P.bobine) < 30 && !occupe && !pousse && !fini) { const d = (w.input.pressed('rotR') ? 1 : 0) - (w.input.pressed('rotL') ? 1 : 0); if (d) lever(hausse(d, w.input.device), false); }
      if (!occupe && !fini) {
        if (!w.flags.porte_page && (p.pos.y < MUR + 116 || ecart(p.pos, P.pupitre) < 92)) { w.flags.porte_page = 1; w.run(dessiner()); }
        else if (!w.flags.porte_page && (plume -= dt) <= 0) { plume = 1.1 + Math.random() * 1.6; w.audio.sfx('plume_trait', { gain: .55 * borne(1 - (ecart(p.pos, P.pupitre) - 60) / 240, 0, 1), takes: [5, 6, 7, 8, 9] }); }
        // derrière l'autre porte, ils frappent, sans se presser ; quand sa lampe arrive, ils écoutent
        if ((coup -= dt) <= 0) { const pres = lui && lui.at.x > P.ville.x - 60 && lui.power > .3; serie = pres ? 0 : (serie + 1) % 3; coup = pres ? 1 : serie ? .9 : 5.4; if (!pres) frapper(.42); }
      }
      if (fini && !occupe) {
        if (regard && (p.pos.y > MUR + 76 || p.pos.x > 330)) regard = null; // il s'en retourne : la vue le suit
        const at = w.flags.porte_pas ? undefined : devant(); if (at) w.run(marcherDedans(at)); else if (w.flags.porte_pas && p.pos.y < SEUIL_SABLE.sort && w.input.move.y < -.2 && !w.retient()) w.run(sortir());
      }
    },
    onUse(_, id) { const d = SENS[id]; if (id === 'pupitre') { if (!effleure) w.run(feuilleter()); } else if (d) { if (!pousse) w.run(pousser(d)); } else if (id === 'bobine') lever(1, true); else if (id.startsWith('ville')) { if (!bloque.actif) w.run(forcer(P.ville.x + POUTRE[+id.slice(5)]!)); } else if (id === 'croc') { if (!cerf) w.run(venir(vise)); } else if (cerf) reprendre(); else accrocher(+id.slice(4)); },
    onPuppetEvent(_, id, e) { if (id === 'vol' && e === 'tire') { son('rope', P.bobine, .35, 1.5); if (bobine) bobine.yaw = (bobine.yaw + 1) % 16; } },
  };
}
