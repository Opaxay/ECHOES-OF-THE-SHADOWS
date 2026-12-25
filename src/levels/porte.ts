/**
 * LA PORTE DE LA PLAINE. Ce qui s'y joue et ses deux réponses : docs/SPOILERS_HISTOIRE.md §6, épisode 5, lieu 3.
 * Points : `start` ; `page` (il l'a finie, il part) ; `pendu` (accroché quelque part) ; `vol` (la réponse est donnée) ; `ouverte`.
 * Tout tient à trois distances : la lampe, la chose pendue, le mur (PLAN dans porte.room.ts). La lampe ne nous obéit jamais ; on ne fait que disposer.
 */
import type { DrawSprite, Light, PlacedObject, Puppet, Rect, RGB, SfxId, Vec2, Vec3 } from '../core/types';
import { setAnim } from '../puppets/index';
import type { Registre } from '../ui/registre';
import { flight } from '../world/shadowscene';
import { frontLight } from '../world/soleil';
import type { Hotspot, Level, Ronde, Script, World } from './api';
import { Bloque } from './bloque';
import { ALLURE, PENCHE } from './grenier.allure';
import { BRIN, LOIN, fil, pan } from './porte.dessins';
import { Empreinte } from './porte.pas';
import { ECLAT, PASSAGE, PLAN as P, PORTE, caisse } from './porte.room';
import { TEMPS, fuite, patron, route, vue } from './porte.vol';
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
/** Montrer le crochet ou sa corde suffit : à `large` px près, depuis `haut` px au-dessus, si l'on est à `pas` px ; `garde` : s pendant lesquelles un clic de trop ne décroche pas. */
const CROC = { large: 26, haut: 28, pas: 110, garde: 1.1 };
/** La poutre de la porte barrée : où l'on peut y mettre les mains, de part et d'autre du milieu, px. */
const POUTRE = [-44, -22, 0, 22, 44];
/** La grande cloche, quand on cogne trop fort : de combien elle roule d'elle-même, px. Il faut ça pour qu'une aile dépasse de son ombre. */
const SECOUSSE = 22;
const borne = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v)), ecart = (a: Vec2, b: Vec2) => Math.hypot(a.x - b.x, a.y - b.y), milieu = (r: Rect) => ({ x: r.x + r.w / 2, z: r.y + r.h / 2 });
const commun = (a: Rect, b: Rect) => Math.max(0, Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x)) * Math.max(0, Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y));

export default function porte(): Level {
  let w!: World, lui: Ronde | null = null, livre!: Registre, cerf: PlacedObject | null = null, bobine: PlacedObject | null = null, cloche!: PlacedObject, t = 0, occupe = false, regard: Vec2 | null = null, haut = 0, clarte = 0, fini = false, serie = 0, gros = -1;
  const pas = new Empreinte(), brins: DrawSprite[] = [], cadre = caisse(C.crans[C.depart]!);
  /** la cloche roule ; un appui donné pendant ce temps compte pour le cran d'après */
  let pousse = false, encore = false, elan = 0;
  /** ce passage-ci : lectures de l'ombre, prochaine lecture, déjà jugé ; secondes sous l'ombre de la cloche */
  let vues: ({ x: number; z: number; h: number } | null)[] = [], lire = 0, juge = false, couvert = 0;
  /** passages pour rien (pendre la chose derrière lui n'en est pas un) ; quand on a touché à quelque chose, quand on a accroché, et quand ils ont répondu, s ; il est rappelé avant le bout ; le crochet montré ; ce que la chose pendue balance encore */
  let rates = 0, touche = -99, pose = -99, reponse = -99, rappel = false, vise = 0, balance = 0, bloque!: Bloque;
  let vantaux!: DrawSprite, lien: DrawSprite | null = null, lueur!: Light, reve!: Light, coup = 3, plume = 1.4, jeu = 0;
  const son = (id: SfxId, at: Vec2, gain = 1, rate = 1) => { w.audio.sfx(id, { x: at.x, y: at.y, gain, rate }); };
  const clou = () => (w.flags.porte_clou ?? 0) - 1, pied = () => P.crans[w.flags.porte_cran ?? 0]!;

  // ───── ce qu'on accroche ─────
  function tendre(tendu = true) {
    if (lien) w.extraSprites = w.extraSprites.filter(s => s !== lien); lien = null; if (!cerf || !tendu) return;
    w.extraSprites.push(lien = { frame: fil(clou(), Math.round(cerf.pos.z), jeu), x: P.crocs.x[clou()]!, y: P.crocs.y + 6, z: 0 });
  }
  function accrocher(i: number, muet = false) {
    w.flags.porte_clou = i + 1; if (!muet) w.flags.porte_cran = 1; const b = w.player.bag; for (const id of ['grand_cerfvolant', 'bobine'] as const) { const k = b.indexOf(id); if (k >= 0) b[k] = null; }
    cerf = w.addObject('grand_cerfvolant', { x: P.crocs.x[i]!, y: P.crocs.y + 2, z: muet ? pied() : 0 }, 0, 0, { pickable: false }); bobine = w.addObject('bobine', { ...P.bobine }, 2, 0, { pickable: false }); bobine.castsShadow = false; tendre(); prises();
    if (!muet) { touche = pose = t; balance = 1; son('rope', cerf.pos, .7, 1.1); w.sketch('clou_fil'); w.checkpoint('pendu'); }
  }
  function decrocher() {
    if (!cerf || !bobine) return; son('rope', cerf.pos, .5, 1.3); son('item_take', cerf.pos, .8); w.removeObject(cerf.uid); w.removeObject(bobine.uid); cerf = bobine = null; w.flags.porte_clou = 0; tendre();
    for (const id of ['grand_cerfvolant', 'bobine'] as const) { const k = w.player.bag.indexOf(null); if (k >= 0) w.player.bag[k] = id; } prises();
  }
  /** Sur ce qui pend : il se décroche. Mais pas au clic de trop qui suit celui qui l'a pendu : il se balance, c'est tout. */
  function reprendre() { if (t - pose > CROC.garde) { decrocher(); return; } balance = Math.max(balance, .8); son('rope', cerf!.pos, .2, 1.5); }
  /** Le crochet que la souris montre, là-haut sur le mur : `h` va sous elle, et l'on ira. Faux s'il n'y en a pas, si c'est trop loin, ou si la grande cloche barre le chemin. */
  function viser(h: Hotspot) {
    const a = w.input.device === 'pad' ? null : w.input.aim, p = w.player.pos; if (!a) return false; const c = (w as unknown as { cameraPos: Vec2 }).cameraPos, x = a.x + c.x, y = a.y + c.y, i = P.crocs.x.findIndex(q => Math.abs(q - x) <= CROC.large), q = P.crocs.x[i];
    if (q === undefined || y > MUR || y < P.crocs.y - P.crocs.z - CROC.haut || ecart(p, { x: q, y: P.crocs.y + 8 }) > CROC.pas) return false; if (p.y > C.y - C.demi.y && Math.min(p.x, q) < cloche.pos.x + C.demi.x + 8 && Math.max(p.x, q) > cloche.pos.x - C.demi.x - 8) return false;
    vise = i; h.x = x; h.y = y + 34; return true;
  }
  function* venir(i: number): Script { const p = w.player; p.frozen = true; p.vel = { x: 0, y: 0 }; p.facing = P.crocs.x[i]! < p.pos.x ? 'w' : 'e'; yield* mener({ x: P.crocs.x[i]!, y: P.crocs.y + 4 }); p.anim = null; if (occupe) return; p.facing = 'n'; p.frozen = false; if (!cerf) accrocher(i); }
  /** Un cran de plus ou de moins ; au bout, la bobine résiste. `tour` : après le dernier, tout redescend. */
  function lever(d: number, tour: boolean) {
    const f = w.flags, n = (f.porte_cran ?? 0) + d, max = P.crans.length - 1; if (!bobine) return; touche = t;
    if (n < 0 || (n > max && !tour)) { son('item_refuse', bobine.pos, .5); return; } f.porte_cran = n > max ? 0 : n; son('rope', bobine.pos, n > max ? .8 : .45, n > max ? .8 : 1.05 + n * .05); bobine.yaw = (bobine.yaw + 16 + d * 3) % 16;
  }
  function prises() {
    const libre = !occupe && !cerf && w.player.bag.includes('grand_cerfvolant') && w.player.bag.includes('bobine');
    for (const h of w.hotspots) { const d = SENS[h.id]; if (d) h.x = C.crans[rang()]! + d * 15; h.enabled = !occupe && !pousse && !fini && (d ? C.crans[rang() + d] !== undefined : h.id === 'bobine' ? !!cerf : h.id.startsWith('ville') ? !bloque.actif : h.id === 'croc' ? libre && viser(h) : libre || (!!cerf && h.id === 'clou' + clou())); }
  }

  // ───── la cloche sur ses rails ─────
  /** On pousse, on ne tire pas : pris par l'est elle va vers les crochets, pris par l'ouest elle revient. */
  const SENS: Record<string, 1 | -1> = { cloche_e: 1, cloche_o: -1 }, rang = () => w.flags.porte_cloche ?? C.depart;
  function rouler(x: number) { cloche.pos.x = x; const n = caisse(x); cadre.forEach((q, i) => { q.x = n[i]!.x; }); }
  function* pousser(d: 1 | -1): Script {
    const p = w.player; pousse = encore = p.frozen = true; elan = t; p.vel = { x: 0, y: 0 }; prises();
    while (encore) {
      encore = false; const x0 = C.crans[rang()]!, x1 = C.crans[rang() + d]; if (x1 === undefined) break; const s = Math.sign(x1 - x0), bx = x0 - s * (C.demi.x + 8), dy = p.pos.y - C.y;
      if (Math.abs(dy) > C.demi.y && (bx - p.pos.x) * s < -2) yield* mener({ x: bx, y: C.y + Math.sign(dy) * (C.demi.y + 8) }); yield* mener({ x: bx, y: borne(p.pos.y, C.y - 5, C.y + 5) }); p.facing = s < 0 ? 'w' : 'e'; p.anim = 'push_rotate';
      const l = w.lantern, devant = !l.carried && Math.abs(l.pos.y - C.y) < C.demi.y + 6 && (l.pos.x - x0) * s > 0 && Math.abs(l.pos.x - x0) < Math.abs(x1 - x0) + C.demi.x + 6, roule = (a: number) => { rouler(x0 + a); p.pos.x = bx + a; };
      if (devant) { son('beam', cloche.pos, .35, 1.1); yield* pendant(.5, k => { roule(2 * s * Math.sin(k * Math.PI)); }); break; }
      son('wheel', cloche.pos, .9, .8); yield* pendant(1.15, k => { roule((x1 - x0) * k * k * (3 - 2 * k)); }); w.flags.porte_cloche = rang() + d; touche = t; son('beam', cloche.pos, .45, .9); w.camera.shake(1, .2); yield .12;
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
    son('wheel', cloche.pos, .6, 1.05); yield* pendant(.7, k => { va(d * k * (2 - k)); }); yield .55; if (!pousse) son('wheel', cloche.pos, .5, .85); yield* pendant(1.15, k => { va(d * (1 - k * k * (3 - 2 * k))); }); if (!pousse) son('beam', cloche.pos, .3, 1.1);
  }
  /** Quelques pas menés, pour faire le tour. */
  function* mener(b: Vec2): Script { const p = w.player, a = { ...p.pos }, l = ecart(a, b); if (l < 1) return; if (l > 6) p.anim = 'walk'; yield* pendant(Math.max(.1, l / 90), k => { p.pos.x = a.x + (b.x - a.x) * k; p.pos.y = a.y + (b.y - a.y) * k; }); }

  // ───── sa lampe ─────
  const depart = P.chemin[0]!;
  /** De la page à la porte de la ville, et encore. `attend` : il est penché sur sa page, et il y reste */
  function marcher(o: { attend?: boolean; de?: number } = {}) {
    lui = w.ronde({ ...ALLURE, id: 'lui', radius: PORTEE, path: [{ x: depart.x + 3, y: depart.y }, ...P.chemin], pauses: [{ at: 1, seconds: o.attend ? Infinity : PENCHE, bend: true }], from: o.de, rest: 2.4, bell: !o.attend, onRestart: () => { oublier(); if (rappel && cerf) lui!.seek(jusque(cerf.pos.x - RETOUR.avant)); rappel = false; } }); oublier(); rappel = false;
  }
  /** Combien de chemin jusqu'à cette abscisse, px. */
  function jusque(x: number) { let s = 3; for (let i = 1; i < P.chemin.length; i++) { const a = P.chemin[i - 1]!, b = P.chemin[i]!, l = ecart(a, b); if (x < b.x) return s + l * Math.max(0, (x - a.x) / (b.x - a.x)); s += l; } return s; }
  /** Il a déjà regardé deux fois pour rien, et l'on y travaille : il n'ira pas au bout cette fois. */
  function revenir() { const l = lui; if (!l || !cerf || rappel || pousse || l.halted || rates < RETOUR.des || t - touche > RETOUR.essai || l.at.x < cerf.pos.x + PASSE.apres) return; rappel = true; l.restart(); }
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
    const l = lui; if (!l || !cerf || juge || pousse || l.power < 1 || l.halted) return; const dx = l.at.x - cerf.pos.x; if (dx < -PASSE.avant) return;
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
    const l = lui!; l.halted = true; son('gasp', l.at, .4 + .2 * n, .9); yield .7; if (w.flags.porte_cloche === undefined) { frapper(.9); yield* tressaillir(); yield .3; } else for (let k = 0; k <= n; k++) { frapper(.6); yield .3; } if (lui !== l || occupe) return; l.halted = false; l.restart();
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
    w.run(voler(o, { x: o.x, z: o.z, scale: o.scale })); w.run(pendant(7, k => { clarte = k; })); yield 11; yield* aller(retour(), 30); yield 1.2; w.weigh(.3); yield* denouer(o);
  }
  /** Il l'a cachée d'une cloche : elle tombe, et lui court arracher sa page. */
  function* effroi(): Script {
    prendre(); lui!.halted = true; w.flags.porte_fin = -1; w.checkpoint('vol'); const o = decoller(), z0 = o.z, x0 = o.x, x1 = lui!.at.x - 34; w.audio.music('silence', .2); w.audio.hush?.({ depth: 1, fade: .3, keep: ['crumple', 'gasp'] }); regard = { x: (x0 + x1) / 2, y: MUR - 70 };
    yield .9; setAnim(o, 'tombe', { fondu: .3 }); son('gasp', { x: o.x, y: MUR }, .7, .9); yield* pendant(2.1, k => { o.z = z0 + (16 - z0) * k * k; o.x = x0 + (x1 - x0) * k + Math.sin(k * 9) * 5; }); // elle retombe là où il voit clair son('crumple', { x: o.x, y: MUR }, .7, 1.3); yield* pendant(.9, k => { o.alpha = 1 - k; }); w.removePuppet('vol');
    w.weigh(-.3); yield* aller(retour(), 118); yield .3; yield* denouer(null);
  }
  /** La page, puis tout ce qui était fermé s'ouvre. `o` : l'ombre est encore au bout de son fil. */
  function* denouer(o: Puppet | null): Script {
    livre.peur = !o; w.audio.musicPart?.(0); w.audio.musicReady?.('porte'); yield* livre.joue('yeux', 'dechire', 'livres', 'ferme'); yield o ? 1.4 : .5;
    if (o) { // le fil lâche ; le vrai tombe, puisque plus rien ne le tient
      w.flags.porte_casse = 1; const de = { x: o.x, z: o.z, scale: o.scale }; setAnim(o, 'file'); w.audio.hush?.(null, .4); son('rope', P.bobine, 1, 1.9); w.run(tomber());
      w.run((function* () { yield* pendant(3.4, k => { Object.assign(o, fuite(k * 3.4, de)); }); w.removePuppet('vol'); })()); yield .7;
    } else w.audio.hush?.(null, .4);
    w.audio.music('porte', .3); w.run(cogner()); w.run(pendant(1.6, k => { regard = { x: 330 - 190 * k * k * (3 - 2 * k), y: 175 + 25 * k }; }));
    yield* aller([{ x: 158, y: MUR + 58 }, { x: 106, y: MUR + 12 }, { x: P.plaine.x, y: MUR - 14 }], 112); yield* ouvrir(true); w.checkpoint('ouverte'); yield 3.4; rendre();
  }
  function* tomber(): Script {
    if (!cerf) return; const c = cerf, z0 = c.pos.z; tendre(false); yield* pendant(.75, k => { c.pos.z = z0 * (1 - k * k); }); son('item_drop', c.pos, .6); c.flip = 2; w.burst('dust', { ...c.pos, z: 2 }, 5);
  }
  /** Derrière l'autre porte, ils ont compris. De plus en plus vite. */
  function* cogner(): Script { for (let n = 0; w.flags.porte_fin && !fini; n++) { frapper(.7 + .06 * Math.min(n, 6)); if (n % 3 === 0) w.camera.shake(1, .12); yield Math.max(.16, .52 - n * .06); } }
  function frapper(gain: number) { son('knock_loud', { x: P.ville.x, y: MUR }, gain, .74); w.burst('dust', { x: P.ville.x + (t % 1 - .5) * 70, y: MUR + 6, z: P.ville.z - 6 }, 3); }

  /** La porte de la ville : une poutre en travers, et de l'autre côté, du monde. On force, elle ne bouge pas ; ils se taisent, puis un seul coup répond. */
  function forcer(x: number) {
    const at = { x, y: MUR };
    return bloque.forcer('push_rotate', 'n', () => { son('beam', at, .55, .72); w.burst('dust', { x, y: MUR + 6, z: 56 }, 4); w.camera.shake(.6, .1); if (t - reponse > 2.6) { reponse = t; coup = 4.6; serie = 0; w.run(repondre()); } }, { x, y: MUR + 13 }, () => !occupe);
  }
  function* repondre(): Script { yield* pendant(.5, k => { lueur.intensity = .8 - .5 * k; }); yield .45; if (occupe || fini) return; frapper(1); w.camera.shake(1, .14); yield* pendant(.6, k => { if (!fini) lueur.intensity = .3 + .5 * k; }); }

  // ───── ce qui était fermé ─────
  /** L'ombre d'une porte tombe, et il fait jour. `joue` : on le voit ; sinon c'est déjà fait. */
  function* ouvrir(joue: boolean): Script {
    fini = true; const jour = (k: number) => { const c = PORTE.ambience, u = k * k * (3 - 2 * k); w.ambience.sunColor = SOLEIL_PLEIN.map(v => v * u) as RGB; w.ambience.ambient = c.ambient.map((v, i) => v * (1 + .5 * u) + [.06, .02, 0][i]! * u) as RGB; w.ambience.ambientGround = c.ambientGround.map((v, i) => v * (1 + .5 * u) + [.05, .02, 0][i]! * u) as RGB; };
    const i = w.room.solids.indexOf(PASSAGE); if (i >= 0) w.room.solids.splice(i, 1); lueur.intensity = 0; for (const id of [...w.puppets.keys()]) w.removePuppet(id);
    if (!joue) { vantaux.alpha = 0; jour(1); lui?.remove(); lui = null; return; }
    // d'un seul coup : le bois, la lumière, et plus un son ; toutes les lampes de ce soir-là s'éteignent avec lui
    son('gate', { x: P.plaine.x, y: MUR }, 1.1, 1.25); w.camera.shake(3, .25); yield* pendant(.2, k => { vantaux.frame = pan(Math.round((1 - k * k) * 8) / 8 || .02); }); vantaux.alpha = 0; w.post.flash = .7; lui?.remove(); lui = null; w.audio.music('silence', 0); w.audio.hush?.({ depth: 1, fade: 0 });
    w.burst('dust', { x: P.plaine.x, y: MUR + 6, z: 10 }, 26); yield* pendant(.7, k => { jour(.55 + .45 * k); });
    if (w.flags.porte_fin === 1) w.run(partirAuLoin());
  }
  /** Et là-haut, un instant encore. */
  function* partirAuLoin(): Script {
    const s: DrawSprite = { frame: LOIN[0]!, x: 0, y: MUR - 40, z: 0 }; w.extraSprites.push(s); yield* pendant(4.6, k => { s.frame = LOIN[Math.min(3, Math.floor(k * 4))]!; s.x = Math.round(P.plaine.x + 34 - 50 * k + Math.sin(k * 14) * 3 * (1 - k)); s.z = Math.round(18 + 58 * Math.sqrt(k) + Math.sin(k * 11) * 3 * (1 - k)); }); w.extraSprites = w.extraSprites.filter(q => q !== s);
  }
  /** Plus rien ne sonne ici, sauf ses pas à lui. */
  function rendre() { w.audio.hush?.({ depth: 1, fade: 0, keep: ['corps'] }); regard = null; occupe = false; w.player.frozen = false; prises(); w.unload(true); }

  // ───── au début, à la fin ─────
  /** Il fait la page, comme pour les autres. */
  function* dessiner(): Script {
    prendre(); regard = { x: 250, y: MUR + 60 }; yield .9; yield* livre.joue('ouvre', 'trace', 'quitte'); yield .4; regard = null; occupe = false; w.player.frozen = false; marcher({ de: 3 }); w.checkpoint('page');
  }
  /** Le pas où l'on va mettre le pied : celui sur lequel on est, ou, si l'on s'avance vers la lumière d'où que ce soit, le plus proche en chemin. */
  function devant(): Vec2 | undefined {
    const p = w.player.pos, m = w.input.move, dx = P.plaine.x - p.x, dy = MUR - 40 - p.y, sur = P.pas.slice(0, 4).find(q => ecart(q, p) < 11); if (sur || Math.hypot(dx, dy) > 112 || m.x * dx + m.y * dy <= 0) return sur;
    const detour = (q: Vec2) => ecart(q, p) + .6 * Math.hypot(P.plaine.x - q.x, MUR - 40 - q.y); return P.pas.slice(0, 5).reduce((a, b) => (detour(b) < detour(a) ? b : a));
  }
  /** Le pied dans le pas de l'autre. */
  function* marcherDedans(at: Vec2): Script {
    prendre(); const p = w.player, de = { ...p.pos }, l = ecart(de, at); if (l > 12) { p.anim = 'walk'; if (Math.abs(at.x - de.x) > Math.abs(at.y - de.y)) p.facing = at.x < de.x ? 'w' : 'e'; }
    yield* pendant(Math.max(.6, l / 70), k => { p.pos.x = de.x + (at.x - de.x) * k; p.pos.y = de.y + (at.y - de.y) * k; }); p.anim = null; p.facing = 'n'; yield .5;
    w.post.fadeColor = [1, .8, .5]; yield* w.fade(1, 1.1); const c = w.camera; pas.ouvrir(w); gros = 0; c.snap(); yield .1; yield* w.fade(0, 1.6); yield 2.4;
    yield* pendant(3.4, k => { gros = k * k * (3 - 2 * k); }); w.audio.sfx('step_dirt', { x: p.pos.x, y: p.pos.y, dry: true, gain: .8, rate: .8 }); yield 4.4;
    yield* w.fade(1, 1.4); pas.fermer(w); gros = -1; regard = { x: 200, y: MUR + 20 }; c.snap(); yield .1; yield* w.fade(0, 1.4); w.post.fadeColor = [0, 0, 0]; yield .6;
    // il vient de la salle, il passe la porte avant nous ; la vue lève les yeux derrière lui, jusqu'à la route
    w.crow({ x: 492, y: MUR + 92 }, { perched: true, seconds: .05 }); yield 1.5; yield* pendant(4.6, k => { regard = { x: 200, y: MUR + 20 - 84 * k * k * (3 - 2 * k) }; }); yield 1.4;
    w.sketch('pas_sable'); w.endEpisode({ level: 'route', checkpoint: 'start' }); // à la même image que le carton : la page neuve ne s'annonce qu'à l'épisode d'après, où l'on pourra l'ouvrir
  }
  /** le fil rouge, à son bec */
  function trainer() {
    const c = fini ? w.crowAt : null; while (c && brins.length < 9) { const b: DrawSprite = { frame: BRIN, x: 0, y: 0, z: 0 }; brins.push(b); w.extraSprites.push(b); }
    brins.forEach((b, i) => { b.alpha = c ? 1 : 0; if (c) { b.x = Math.round(c.x + c.facing * (7 - i * .9) + Math.sin(t * 9 - i * .8) * i * .22); b.y = c.y + 1; b.z = Math.round(c.z + 1 - i * 1.7); } });
  }
  /** Le mur s'éclaire avec elle. Cette lampe-là est sous l'image : on ne voit que ce qu'elle fait. */
  const eclairer = (dt: number) => { const o = w.puppets.get('vol'); reve.intensity = Math.max(0, reve.intensity + ((o && !fini && w.flags.porte_fin === 1 ? clarte : 0) - reve.intensity) * Math.min(1, dt * 2.4)); if (o) reve.pos.x = o.x + 14; if (fini) Object.assign(reve, { pos: { x: -18, y: MUR + 74, z: 70 }, radius: 430, intensity: .6 }); };

  return {
    id: 'porte', room: { ...PORTE, solids: [...PORTE.solids], lights: PORTE.lights.map(l => ({ ...l })) }, echoes: [],
    init(monde, point) {
      w = monde; bloque = new Bloque(w); const f = w.flags, p = w.player, b = p.bag, donne = point === 'vol' || point === 'ouverte'; p.facing = 'n'; livre = w.registre({ peur: f.porte_fin === -1 });
      if (point === 'start' || point === 'page') for (const k of Object.keys(f)) if (k.startsWith('porte_')) delete f[k];
      if (point !== 'start') f.porte_page = 1;
      if (donne) { f.porte_clou ||= P.crocs.fil + 1; f.porte_cran ??= 2; f.porte_fin ||= 1; delete f.porte_casse; }
      cloche = w.addObject('chariot', { x: C.crans[C.depart]!, y: C.y, z: 0 }, 0, 0, { pickable: false }); rouler(C.crans[rang()]!); w.room.solids.push(cadre);
      w.extraSprites.push(vantaux = { frame: pan(1), x: P.plaine.x, y: MUR + 5, z: 0 }); w.room.solids.push(PASSAGE);
      w.lights.push(lueur = { id: 'ville', pos: { x: P.ville.x, y: MUR + 8, z: P.ville.jour.z0 + 8 }, radius: 70, color: [1, .58, .3], intensity: .8, flicker: .35, castsShadow: false }, reve = { id: 'reve', pos: { x: 330, y: MUR + 150, z: 40 }, radius: 430, color: [1, .76, .5], intensity: 0, flicker: .1, castsShadow: false });
      // ils sont là, derrière : leurs cloches passent dans le jour grillagé
      [-27, 4, 31].forEach((x, i) => w.puppet('guet' + i, { kind: 'eteigneur', x: P.ville.x + x, z: 74 + i * 3 % 5, screenId: 'jour', facing: i % 2 ? -1 : 1, anim: 'penche_ecoute' }));
      P.crocs.x.forEach((x, i) => w.hotspots.push({ id: 'clou' + i, x, y: P.crocs.y + 8, r: 24, enabled: false, hint: true })); POUTRE.forEach((dx, i) => w.hotspots.push({ id: 'ville' + i, x: P.ville.x + dx, y: MUR - 22, r: 76, enabled: false })); w.hotspots.push({ id: 'croc', x: 0, y: 0, r: 400, enabled: false }, { id: 'bobine', x: P.bobine.x + 4, y: P.bobine.y + 8, r: 24, enabled: false, hint: true }); for (const id in SENS) w.hotspots.push({ id, x: 0, y: C.y, r: 36, enabled: false, hint: true });
      if (f.porte_clou) { accrocher(clou(), true); if (donne) cerf!.castsShadow = false; } else for (const id of ['grand_cerfvolant', 'bobine'] as const) if (!b.includes(id) && !w.objects.some(o => o.model === id)) { const k = b.indexOf(null); if (k >= 0) b[k] = id; }
      marcher({ attend: point === 'start', de: 0 }); w.checkpoint(point); w.audio.musicReady?.('porte');
      if (point === 'vol') {
        w.run(w.fade(0, 1.4)); prendre(); lui!.seek(jusque(cerf!.pos.x + 14)); lui!.halted = true; const bon = f.porte_fin === 1; if (bon) { clarte = 1; const o = decoller({ x: cerf!.pos.x + 14, y: MUR + 88, z: ALLURE.height }), de = { x: o.x, z: o.z, scale: o.scale }; o.anim = 'tire'; Object.assign(o, route(9, de)); w.run(voler(o, de, 9)); w.audio.hush?.({ depth: 1, fade: 0, keep: ['rope'] }); w.run((function* () { yield 3; yield* denouer(o); })()); }
        else w.run((function* () { yield 1; yield* denouer(null); })());
      } else if (point === 'ouverte') { cerf!.pos.z = 0; cerf!.flip = 2; tendre(false); ouvrir(false).next(); rendre(); }
      else { w.audio.musicPart?.(1); w.audio.music('porte', 3); } // le même air, patient : on le reconnaîtra quand il s'emportera
      cadrer(9);
    },
    update(_, dt) {
      t += dt; const p = w.player; if (pousse && t > elan + .1 && w.input.pressed('use')) encore = true; bloque.update(dt); if (!occupe && !fini) { juger(dt); revenir(); } if (!fini) prises(); eclairer(dt); trainer(); if (fini) pas.preparer();
      if (cerf && !occupe && !fini && balance > 0) { balance = Math.max(0, balance - dt * .9); cerf.pos.x = P.crocs.x[clou()]! + 3 * balance * balance * Math.sin(t * 9); }
      if (cerf && !occupe && !fini) { const but = pied(), z = cerf.pos.z; if (z !== but) { cerf.pos.z = Math.abs(but - z) < .4 ? but : z + (but - z) * Math.min(1, dt * 7); tendre(); } }
      cadrer(dt);
      if (cerf && ecart(p.pos, P.bobine) < 30 && !occupe && !pousse && !fini) { const d = (w.input.pressed('rotR') ? 1 : 0) - (w.input.pressed('rotL') ? 1 : 0); if (d) lever(d, false); }
      if (!occupe && !fini) {
        if (!w.flags.porte_page && (p.pos.y < MUR + 116 || ecart(p.pos, P.pupitre) < 92)) { w.flags.porte_page = 1; w.run(dessiner()); }
        else if (!w.flags.porte_page && (plume -= dt) <= 0) { plume = 1.1 + Math.random() * 1.6; w.audio.sfx('plume_trait', { gain: .55 * borne(1 - (ecart(p.pos, P.pupitre) - 60) / 240, 0, 1), takes: [5, 6, 7, 8, 9] }); }
        // derrière l'autre porte, ils frappent, sans se presser ; quand sa lampe arrive, ils écoutent
        if ((coup -= dt) <= 0) { const pres = lui && lui.at.x > P.ville.x - 60 && lui.power > .3; serie = pres ? 0 : (serie + 1) % 3; coup = pres ? 1 : serie ? .9 : 5.4; if (!pres) frapper(.42); }
      }
      if (fini && !occupe) { const at = devant(); if (at) w.run(marcherDedans(at)); }
    },
    onUse(_, id) { const d = SENS[id]; if (d) { if (!pousse) w.run(pousser(d)); } else if (id === 'bobine') lever(1, true); else if (id.startsWith('ville')) { if (!bloque.actif) w.run(forcer(P.ville.x + POUTRE[+id.slice(5)]!)); } else if (id === 'croc') { if (!cerf) w.run(venir(vise)); } else if (cerf) reprendre(); else accrocher(+id.slice(4)); },
    onPuppetEvent(_, id, e) { if (id === 'vol' && e === 'tire') { son('rope', P.bobine, .35, 1.5); if (bobine) bobine.yaw = (bobine.yaw + 1) % 16; } },
  };
}
