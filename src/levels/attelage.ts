/**
 * LE GRAND ÉTEIGNOIR. Solution et vérité du lieu : docs/SPOILERS_HISTOIRE.md, épisode 6, lieu 2. Cotes : attelage.room.ts ; pays : plaine.ts ; la foule : attelage.file.ts ; ceux qui se réveillent : attelage.gardes.ts.
 * Tout découle de trois règles, sans étape ni verrou : un coup fait avancer jusqu'au prochain arrêt la masse, la file et leurs ombres ; il réveille quelqu'un ; au soleil on ne tient pas plus de SOLEIL secondes.
 * Les pas vont croissant (1, 2, 1, 3 tirées), et aucun ne ressemble au précédent : `reveil` choisit qui se détache.
 */
import type { DrawSprite, Frame, RGB, Vec2 } from '../core/types';
import type { Attelage, Level, Script, World } from './api';
import { corde, ECRASES, GESTE, jour, LAMES, LEVIER, levierA } from './attelage.dessins';
import { corpsDe, DEBOUT, File, SALUT } from './attelage.file';
import { Gardes } from './attelage.gardes';
import { imageMasse, imageRoue, ROUES } from './attelage.masse';
import { AIGUILLE, arret, ARRETS, ATTELAGE, BANDE, BUTE, CHEVET, CLOCHE, CORPS, COULOIR, CRANS, crete, FILE, FOYER, grosseur, LONGE, masse, MAT, ombreFile, PAS, PASSAGE, petit, POSTE, queue, suivant, TRANCHES, TRAVERSE, VIEUX } from './attelage.room';
import { Sortie } from './attelage.sortie';
import { air, equipage, parDessus, soleil, versSoleil } from './plaine';
import { Clochette } from './plaine.cloche';
import { pendant } from './seuil.echos';
import { aPortee } from './bloque';

const BLANC: RGB = [.93, .87, .76], NOIR: RGB = [0, 0, 0];
/** Bien moins que sur la route : il a grossi. À la course on fait 135 px, la moitié de ce qui sépare la masse de la file : on voit tout de suite que ce n'est pas une affaire de vitesse. */
const SOLEIL = 1.5;
/** Une tirée : les chaînes se tendent (0,35), puis la masse glisse. */
const PAS_S = 1.7;
/** Un pas du monde, s. */
const PAS_T = 1 / 60;
/** Le bas de l'image, une fois en haut. */
const SOL = BANDE.vue + 280;
/** Ce qu'il reste à faire à son chevet. */
type Veille = 'non' | 'sonne' | 'frappe' | 'leve' | 'finie';
const borne = (v: number, a = 0, b = 1) => Math.max(a, Math.min(b, v)), lisse = (k: number) => k * k * (3 - 2 * k), lerp = (a: number, b: number, k: number) => a + (b - a) * k, loin = (a: Vec2, b: Vec2) => Math.hypot(a.x - b.x, a.y - b.y);

export default function attelage(): Level {
  const bande = { ...ATTELAGE.frames![0]!, bounds: { ...ATTELAGE.frames![0]!.bounds! } }, room = { ...ATTELAGE, art: { ...ATTELAGE.art, layers: ATTELAGE.art.layers!.map(l => ({ ...l })) }, solids: [...ATTELAGE.solids], spawn: { ...ATTELAGE.spawn }, frames: [bande, ...ATTELAGE.frames!.slice(1)] }, rang = room.art.layers[2]!;
  let w!: World, m!: Attelage, file!: File, gardes!: Gardes, sortie!: Sortie, cloche!: Clochette, sprite!: DrawSprite, roues: DrawSprite[] = [], levier!: DrawSprite, lames!: DrawSprite, lueur!: DrawSprite, place!: DrawSprite, vides: DrawSprite[] = [], choses: DrawSprite[] = [], corps!: DrawSprite, sienne!: DrawSprite, vieux: Record<'gisant' | 'part' | 'roule' | 'debout', readonly Frame[]>;
  let t = 0, n = FILE.sures as number, sursaut = 0, eclat = 9, occupe = false, sorti = false, cote = 0, longe = -9, salut = 0, veille: Veille = 'non', coups = 0, leves = 0, leva = false, voile = 0, attente = 0, pousse = false, debut = 0, frappe = false, haute = false, zone = 'start', souffle = 6, blanc = false, sonne: Vec2 | null = null, dresses = -9, bas = SOL, tournes = -9, pres = false, vu = false;

  const auRang = (): Vec2 => ({ x: borne(w.player.pos.x, queue(m.index), m.at.x + 1100), y: 206 }); // là où la file passe au plus près de lui
  const son = (id: Parameters<World['audio']['sfx']>[0], at: Vec2, gain = 1, rate = 1) => { w.audio.sfx(id, { x: at.x, y: at.y, gain, rate }); };
  const dx = () => m.at.x - masse(0).x, bute = () => m.index === BUTE && !w.flags.at_aig, bout = () => m.index >= CRANS;

  // ───── les reprises : toujours à l'ombre de la masse ou de la file, où qu'elles en soient ─────
  function replacer() {
    // en plein pas, l'abri est celui d'après : on se relève là où l'ombre arrive, pas là d'où elle part
    const la = m ? m.index : w.flags.at_cran ?? 0, va = m?.moving && !m.held ? suivant(la) : la, c = m ? m.at : masse(la), pente = (c.x - FOYER.x) / (c.y - FOYER.y); room.spawn.masse = { x: c.x + 58 * pente + (va > la ? 30 : 0), y: 266 }; room.spawn.start = va ? room.spawn.masse : ATTELAGE.spawn.start!;
    const q = queue(va); room.spawn.file = { x: q + borne(w.flags.at_ou ?? 60, 40, 600 - PAS * (va - la)), y: 276 }; room.spawn.tete = { x: Math.min(VIEUX.x - 66, q + 600), y: 284 };
  }
  function reprise(id: string) { const p = w.player.pos; zone = id; w.flags.at_ou = Math.round(p.x - queue(m.index)); replacer(); w.checkpoint(id); }
  /** Là où l'on se tient, à l'ombre : ce que la partie gardera. */
  const ici = () => { const p = w.player.pos, q = queue(m.index); return p.y > 340 && !m.index ? 'start' : p.x > q - 20 && p.y < 340 ? 'file' : 'masse'; };

  // ───── un pas : une tirée, ou plusieurs d'affilée ─────
  /** une tirée qui prolonge la précédente : tout est déjà lancé */
  const suite = () => !ARRETS.includes(m.index);
  function tendre() {
    file.tous(m.held || bout() ? 'force' : 'tire'); sursaut = 0; son('chaines_tendues', { x: borne(w.player.pos.x, m.at.x + 90, m.at.x + 900), y: 206 }, suite() ? .5 : 1);
  }
  function glisser() { son('masse_glisse', m.at, suite() ? .9 : 1); son('foule_pas', auRang()); w.camera.shake(1.6, PAS_S); w.input.rumble(.35, 0, 900); }
  function arreter(i: number) {
    for (let k = -4; k <= 4; k++) w.burst('dust', { x: m.at.x + k * 22, y: m.at.y + 2, z: 2 }, 2); ecraser(); if (!ARRETS.includes(i)) return m.pull();
    w.flags.at_cran = i; son('masse_arrete', m.at); if (loin(m.at, w.player.pos) < 380) w.camera.shake(3, .3); if (w.shade(w.player.pos) > .9) reprise(ici()); else replacer();
  }
  /** Rien ne bouge. Si c'est l'aiguille, la tringle en tremble jusqu'au levier. */
  function* buter(): Script {
    son('masse_retenue', { x: m.at.x + 92, y: 206 }); w.camera.shake(2, .9); if (!bute()) return;
    // la première fois, la vue suit le choc : du bronze à la tringle, et de la tringle au levier
    const loin = !w.flags.at_bute && Math.abs(w.player.pos.x - AIGUILLE.levier.x) > 150; w.flags.at_bute = 1; if (loin) { w.camera.focus = { x: AIGUILLE.x + 150, y: BANDE.vue + 135 }; yield .5; }
    yield* pendant(.9, k => { const x = AIGUILLE.x + 26 + (AIGUILLE.levier.x - AIGUILLE.x - 26) * k; if (Math.random() < .55) w.burst('spark', { x, y: AIGUILLE.tringle, z: 4 }, 1); }); son('gate', AIGUILLE.levier, .6, 1.5); yield* pendant(.5, k => { levier.x = AIGUILLE.levier.x + Math.sin(k * 40) * 1.6 * (1 - k); }); levier.x = AIGUILLE.levier.x; if (loin) { yield 1; w.camera.focus = null; }
  }
  /** Du coup à ce qu'il réveille. Plusieurs coups avant qu'elle ne se repose n'en font qu'un : le dernier entendu. */
  function* sonner(ou: Vec2, neuf: boolean): Script {
    if (sonne) { sonne = ou; return; } sonne = ou; const avant = m.index, vers = m.held || bout() ? avant : suivant(avant);
    // de l'ombre de la masse, pour un pas court : l'un d'eux lâche au lieu de tirer, et la première fois on le voit
    const lache = veille === 'non' && w.player.pos.x < queue(avant) - 20 && vers - avant === 1; if (lache) reveil(ou, avant, false);
    // sinon, c'est pendant la dernière tirée qu'on ôte sa sangle : rien à attendre une fois l'ombre posée. Le plus grand pas, lui, se regarde
    let parti = lache; if (!parti && veille === 'non' && vers !== avant && vers !== CRANS) { yield () => m.index >= vers - 1; if (veille === 'non') { reveil(sonne, avant, false, vers); parti = true; } }
    if (!w.flags.at_vu) { w.flags.at_vu = 1; const p = w.player.pos; if (p.x < m.at.x + 240 && p.y < BANDE.y1) { w.camera.focus = { x: p.x + 172, y: BANDE.vue + 135 }; yield 2.4; w.camera.focus = null; } }
    yield () => !m.moving; const grand = bout() && avant < CRANS; if (grand) { yield 1.1; if (veille === 'non') lever(); }
    const la = sonne; sonne = null; if (veille === 'non' && !parti) reveil(la, avant, neuf); if (grand && !occupe) yield* suivreFoule();
  }
  /** Le dernier pas est fait, le plus grand. Tous se redressent d'un coup, jusqu'à l'horizon, puis se remettent à la sangle ; un seul ne s'y remet pas. */
  function lever() { dresses = t; souffle = 14; file.tous('dresse', .1); son('foule_souffle', auRang()); }
  /** La vue se porte un peu en avant, sans prendre la main : le joueur reste dans l'image. */
  function* suivreFoule(): Script { const p = w.player.pos; if (p.x < queue(CRANS) || p.x > POSTE.x) return; const f = w.camera.focus = { x: p.x, y: BANDE.vue + 135 }; yield* pendant(DEBOUT.baisse + .5, k => { f.x = p.x + 130 * lisse(borne(k * 4)); }); if (w.camera.focus === f) w.camera.focus = null; }
  /** Qui se détache. De l'ombre de la masse : quelqu'un qu'on peut suivre, toujours. Dans la file, chaque arrêt a le sien. Si rien n'a bougé, personne ; sauf la première fois à l'aiguille (`neuf`) : le bruit du levier en attire un. */
  function reveil(ou: Vec2, avant: number, neuf: boolean, c = m.index) {
    const x = w.player.pos.x; if (x < queue(c) - 20) return gardes.reveiller(ou, 'suivi'); if (c === avant) { if (neuf && bute()) return gardes.reveiller(ou, Math.abs(x - AIGUILLE.levier.x) > 150 ? 'levier' : 'seul'); son('breath_giant', auRang(), .6); return gardes.reveiller(ou, 'regard'); }
    gardes.reveiller(ou, c === BUTE + 1 ? 'deux' : c === CRANS && x < POSTE.x - 120 ? 'poste' : 'seul');
  }
  /** La première fois qu'on arrive à ses pieds : la vue recule jusqu'à la voir entière. Le joueur garde la main ; s'il s'éloigne ou s'il sonne, on revient à lui. */
  function* grandeur(): Script {
    yield () => w.player.pos.y < 276 || m.moving; if (m.moving) return; const de = { ...w.player.pos }; bande.bounds.y = -26; w.camera.focus = { x: m.at.x + 26, y: 109 }; const fin = t + 5.2; haute = true; yield () => t > fin || m.moving || (t > fin - 2.6 && loin(w.player.pos, de) > 34); haute = false; w.camera.focus = null;
  }
  const ecraser = () => { ECRASES.forEach((e, i) => { const s = choses[i]!, plat = m.index >= e.cran; if (plat && s.frame !== e.plat) { s.frame = e.plat; if (t > .5) { son('crumple', { x: e.x, y: 206 }, .9, .8); w.burst('dust', { x: e.x, y: 208, z: 3 }, 8); } } }); };

  // ───── l'aiguille ─────
  /** Un geste du héros, pris à l'image `i` et tenu là ; `ips` : l'allure où l'atlas le joue. */
  function* depuis(geste: string, i: number, ips: number): Script { const p = w.player; p.anim = geste; p.animSpeed = (i + .1) / (ips * PAS_T); yield 0; p.animSpeed = 0; }
  function* basculer(): Script {
    const p = w.player, a = AIGUILLE.levier; occupe = p.frozen = true; p.facing = 'n'; yield* aPortee(w, a.x, a.y + 13, 'roue_prend', .24);
    // ses mains sur le bois ; rien ne vient d'abord, puis il pèse dessus jusqu'à la verticale, et le contrepoids l'emporte
    son('grip', a, .5, .9); son('iron_bend', a, .8, 1.1); yield* depuis('roue_tourne', GESTE.prise, 16); yield .1; let i = GESTE.prise;
    const aller = (n: number) => { p.animSpeed = Math.max(0, n - i) / (16 * PAS_T); i = Math.max(i, n); const k = levierA(i); levier.frame = LEVIER[Math.round(k * (LEVIER.length - 1))]!; lames.frame = LAMES[Math.round(borne((k - .45) / .55) * (LAMES.length - 1))]!; };
    yield* pendant(.56, k => aller(GESTE.prise + (GESTE.fin - GESTE.prise) * (.35 * k + .65 * k * k))); p.animSpeed = 0;
    w.flags.at_aig = 1; son('gate', a, .9, 1.2); w.noise(a, 190); poserAiguille(); w.burst('dust', { x: AIGUILLE.x + 20, y: 207, z: 2 }, 6); yield .1;
    if (w.lantern.carried) { yield* depuis('roue_lache', 3, 15); p.animSpeed = 1; yield .24; } else { yield* depuis('roue_prend', 3, 18); p.animSpeed = -1; yield .14; } p.anim = null; p.animSpeed = 1; p.frozen = occupe = false; if (w.shade(p.pos) > .9) reprise(ici());
  }
  const poserAiguille = () => { const f = w.flags.at_aig ? 1 : 0; levier.frame = LEVIER[f * (LEVIER.length - 1)]!; lames.frame = LAMES[f * (LAMES.length - 1)]!; w.hotspots.find(h => h.id === 'levier')!.enabled = !f; m.held = bute(); };

  // ───── lui ─────
  /** On la pousse jusqu'à sa main, en trois fois ; un appui donné pendant qu'elle roule compte pour la fois d'après. Au dernier coup elle se redresse. */
  function* rouler(): Script {
    const p = w.player, h = w.hotspots.find(q => q.id === 'cloche')!, { de, a } = CLOCHE, dl = (a.x - de.x) / 3, dy = (a.y - de.y) / 3, est = p.pos.x > sienne.x - 4; occupe = p.frozen = true; h.enabled = false;
    do {
      const i = (w.flags.at_roule ?? 0) + 1, vx = sienne.x + (est ? 21 : -21), vy = sienne.y + 1; pousse = false; p.facing = est ? 'w' : 'e'; yield* aPortee(w, vx, vy, 'push_rotate', .12); son('bronze_push', sienne, .55, 1.6 - .12 * i);
      yield* pendant(.8, k => { const u = 1 - (1 - k) ** 2; poserCloche((i - 1 + u) / 3); p.pos.x = vx + dl * u; p.pos.y = vy + dy * u; }); w.flags.at_roule = i; p.anim = null;
    } while (pousse && (w.flags.at_roule ?? 0) < 3);
    if (w.flags.at_roule === 3) { son('watcher_toll', sienne, .7, 1.25); w.burst('dust', { x: sienne.x, y: sienne.y + 1, z: 2 }, 5); if (w.shade(p.pos) > .9) reprise('tete'); else { replacer(); w.checkpoint('tete'); } } else h.enabled = true; p.frozen = occupe = false;
  }
  function poserCloche(u: number) {
    const { de, a, tour } = CLOCHE, x = de.x + (a.x - de.x) * u, h = w.hotspots.find(q => q.id === 'cloche')!, n = vieux.roule.length; sienne.x = x; sienne.y = de.y + (a.y - de.y) * u; h.x = x; h.y = sienne.y + 2; sienne.frame = u >= 1 ? vieux.debout[0]! : vieux.roule[((Math.floor((x - de.x) / tour * n) % n) + n) % n]!;
  }
  /** On ne bute pas contre lui : qui pousse droit dessus est mené de côté, vers le bout le plus proche. */
  function contourner(dt: number) {
    const q = w.player.pos, v = w.input.move, { x0, x1, y, h } = CORPS, g = 8; if (w.player.frozen || q.x < x0 - g || q.x > x1 + g || Math.abs(q.y - y) > h + g || Math.hypot(v.x, v.y) < .3) return; const dy = Math.sign(q.y - y) || -1;
    if (q.x < x0 || q.x > x1) { if (Math.abs(v.x) >= Math.abs(v.y) && v.x * (q.x < x0 ? 1 : -1) > 0) q.y += dy * 45 * dt; } else if (Math.abs(v.y) > Math.abs(v.x) && v.y * dy < 0) q.x += (q.x * 2 < x0 + x1 ? -1 : 1) * 45 * dt;
  }
  const auChevet = () => loin(w.player.pos, CHEVET) < CHEVET.r && bout();
  /** Un coup sur la traverse, tant qu'on frappe. */
  function* toc(): Script {
    const p = w.player; frappe = p.frozen = true; let premier = true; const vx = borne(p.pos.x, TRAVERSE.x - 14, TRAVERSE.x + 14), vy = TRAVERSE.y + 13; p.facing = 'n';
    for (;;) {
      if (!premier) attente--; p.anim = null; yield 0; yield* aPortee(w, premier ? vx : p.pos.x, premier ? vy : p.pos.y, 'knock', .13); premier = false; son('knock', TRAVERSE, 1, .8); w.camera.shake(.5, .08); w.call('knock'); if (veille === 'sonne' && ++coups >= 3) { veille = 'frappe'; leves = 0; leva = w.raise > .3; file.saluer(SALUT.coeur); }
      yield .13; const fin = t + .1; yield () => attente > 0 || t >= fin; if (attente <= 0 && !w.input.pressed('use')) break;
    }
    p.anim = null; frappe = false; if (!occupe) p.frozen = false;
  }
  /** Quelqu'un sonne l'adieu. Tous l'entendent : ils lâchent la sangle, se tournent vers lui, et restent là tant qu'on est à son chevet. */
  function adieu() {
    veille = 'sonne'; coups = leves = voile = 0; gardes.rappeler(); w.audio.music('silence', 1.5); w.audio.hush?.({ depth: .8, fade: 1.6, keep: ['corps', 'knock', 'bells_down', 'foule_pas', 'lantern_raise', 'lantern_veil', 'bell'] });
    if (!file.tournee) { if (t - tournes > 2) son('foule_pas', { x: VIEUX.x - 90, y: 206 }, 1, .8); tournes = t; } file.tourner(VIEUX.x);
  }
  function renoncer() { if (veille === 'non' || veille === 'finie') return; veille = 'non'; file.retourner(); w.audio.hush?.(null, 2); w.audio.music('attelage', 4); }
  function veiller(dt: number) {
    if (veille === 'non' || veille === 'finie') return; if (loin(w.player.pos, CHEVET) > 130) return renoncer(); const p = w.player; gardes.rappeler();
    if (veille === 'frappe') { const haut = leva ? w.raise > .35 : w.raise > .75; if (haut && !leva && w.lantern.lit) leves++; leva = haut; if (leves >= 2) { veille = 'leve'; voile = 0; file.saluer(SALUT.penche); son('bells_down', { x: VIEUX.x - 160, y: 206 }, .5, .85); } }
    else if (veille === 'leve') { voile = p.veiled ? voile + dt : 0; if (voile > .7 && auChevet()) { veille = 'finie'; w.run(partir()); } }
  }
  /** Les mille. */
  function* partir(): Script {
    const p = w.player; occupe = p.frozen = true; w.flags.vieil_eteigneur = 1; w.weigh(.35); yield 1.2; const v = vieux.part; let cendre = 0; yield* pendant(3.5, k => { corps.frame = v[Math.min(v.length - 1, Math.floor(k * (v.length - 1)))]!; const f = (k * 3.5 - .5) / 2.7; if (f > 0 && f < 1 && k > cendre) { cendre = k + .04; w.burst('ash', { x: VIEUX.x - 60 + 122 * f + 8 * Math.random(), y: VIEUX.y, z: 6 }, 2); } }); // des pieds à la main tendue, là où il s'en va
    corps.frame = v[v.length - 1]!; yield .8;
    w.camera.focus = { x: 1550, y: BANDE.vue + 135 }; yield 1; file.saluer(SALUT.bas); son('bells_down', { x: VIEUX.x - 160, y: 206 }, 1, .7); yield .7; salut = 1; yield 4.2; w.sketch('mille_inclines');
    // personne ne se relève ; la vue passe devant eux, jusqu'à la tranchée
    w.camera.focus = { x: PASSAGE.x - 60, y: BANDE.vue + 135 }; sortie.insister(); yield 3; w.camera.focus = null; p.frozen = occupe = false; reprise('tete');
  }

  // ───── partir ─────
  function* sortir(): Script {
    const p = w.player; sorti = p.frozen = true; if (!w.flags.vieil_eteigneur) { w.flags.vieil_eteigneur = -1; w.weigh(-.25); yield 1.4; } w.post.fadeColor = BLANC; w.audio.hush?.(null, 2); w.run(w.fade(1, 1.6)); lueur.y -= 60; lueur.z = -60; /* il marche dedans, pas derrière */ yield* parDessus(w, 1.65, PASSAGE.x, 13); w.goto('fenetre', 'start');
  }

  /** Plus rien n'avance : l'oeil doit trouver par où l'on s'en va. */
  function montrer(dt: number) {
    const p = w.player, d = loin(p.pos, CHEVET); if (!bout()) return; if (!sortie.force && !m.moving) sortie.force = 1; if (veille === 'finie') sortie.insister();
    // il s'est penché sur lui, puis il l'a laissé
    if (d < 74 && !p.frozen) pres = true; else if (pres && d > 120 && veille === 'non') sortie.insister(); sortie.update(dt);
    if (!vu && !p.frozen && p.pos.x > POSTE.x + 80 && veille === 'non' && !gardes.dehors.some(g => g.v && loin(g.v.pos, p.pos) < 150)) { vu = true; w.run(porter()); }
  }
  /** La vue se porte vers la tranchée, sans prendre la main et sans le perdre. */
  function* porter(): Script { const p = w.player.pos, f = w.camera.focus = { x: p.x, y: BANDE.vue + 135 }, fin = t + 4.4; yield () => { f.x += (Math.min(p.x + 190, PASSAGE.x - 40) - f.x) * .05; return t > fin || p.x < POSTE.x || occupe || veille !== 'non' || w.camera.focus !== f; }; if (w.camera.focus === f) w.camera.focus = null; }

  function regarder(dt: number) {
    const p = w.player.pos, x = p.x, k = grosseur(x); Object.assign(w.ambience, air(k)); w.ambience.disc = soleil(k); for (const l of room.art.layers) l.sun = w.ambience.sunColor[0]; /* pris, tout s'éteint : le ciel aussi */ w.ambience.sunDir = versSoleil(FOYER, p); w.warm = w.player.helmet ? { pos: { x, y: crete(x) - 2, z: 30 }, r: 22 + 12 * k, k: .8 } : null;
    // d'en bas, on lève les yeux jusqu'au sommet ; en approchant, il sort de l'image
    const haut = Math.round(BANDE.vue * lisse(borne((372 - p.y) / 86))) * (x < COULOIR.w ? 1 : 0) + (x < COULOIR.w ? 0 : BANDE.vue); if (haute) { bande.bounds.y = -26; bande.bounds.h = BANDE.vue + 306; } else { bande.bounds.y = haut; bande.bounds.h = bas - haut; }
    // qui redescend dans le couloir reste dans l'image : elle le suit vite, et remonte sans hâte
    const but = lerp(SOL, p.y + 101, x < COULOIR.w ? lisse(borne((p.y - 306) / 22)) : 0); bas += (but - bas) * (1 - Math.exp(-dt * (but > bas ? 3.5 : 1.4)));
    // le rang d'après la crête : une bande par pose, et le même pas que les nôtres
    const e = m.effort, debout = t - dresses, pose = salut > .5 ? 5 : veille !== 'non' && t - tournes > 1.6 ? 7 : debout > .4 && debout < DEBOUT.baisse + .3 ? 6 : e > .62 ? 4 : e > .12 ? 3 : [0, 1, 2, 1][Math.floor(t / 1.3) % 4]!; rang.y = -270 * pose; rang.x = Math.round(-360 + dx() * .69); if (sursaut > .1 && !m.moving) rang.y = -270 * 3;
  }

  return {
    id: 'attelage', room, echoes: [], touchePrise: () => true, // ici la touche la lève sans la mettre (Clochette)
    init(world, point) {
      w = world; const p = w.player, f = w.flags, set = corpsDe(w); p.hasLantern = p.hasBell = p.hasHelmet = true; w.unload(true); w.sunHurts = SOLEIL; w.ownShadow = 1; w.crew = equipage(w); if (point === 'start') { w.post.fadeColor = BLANC; blanc = true; } zone = point;
      n = (f.fonderie ?? 0) > 0 ? FILE.n : FILE.sures; const au = arret(f.at_cran ?? 0, !!f.at_aig); if (f.at_cran) f.at_cran = au; replacer(); if (point !== 'start') p.pos = { ...(room.spawn[point] ?? room.spawn.masse!) }; p.facing = 'n';
      m = w.attelage({ id: 'masse', from: au, stops: Array.from({ length: CRANS + 1 }, (_, i) => masse(i)), blocks: TRANCHES, solid: false, seconds: PAS_S, bell: false, onStrain: tendre, onMove: glisser, onStop: i => { arreter(i); m.held = bute(); }, onHeld: () => { w.run(buter()); } });
      sprite = { frame: imageMasse(), ...masse(au) }; roues = ROUES.u.map(() => ({ frame: imageRoue(0), x: 0, y: 0 })); choses = ECRASES.map(e => ({ frame: au >= e.cran ? e.plat : e.debout, x: e.x, y: 208 }));
      levier = { frame: LEVIER[0]!, x: AIGUILLE.levier.x, y: AIGUILLE.levier.y }; lames = { frame: LAMES[0]!, x: AIGUILLE.x - 4, y: 207 }; lueur = { frame: jour(u => crete(PASSAGE.x + u), 27, crete(PASSAGE.x)), x: PASSAGE.x, y: crete(PASSAGE.x), z: 0 }; w.extraSprites.push(lueur, lames, sprite, ...roues, ...choses, levier); file = new File(w, set, dx()); gardes = new Gardes(w, file); sortie = new Sortie(w); cloche = new Clochette(w, () => file.hommes.filter(h => !h.parti && !(h.i & 1)).map(h => file.place(h.i)), () => occupe || frappe || veille !== 'non');
      const rien = LAMES[0]!, pris = (c: string) => set?.[c]?.frames ?? [rien]; place = { frame: pris('bricole_petite')[0]!, ...petit(au) }; vides = file.hommes.map(() => ({ frame: pris('bricole_vide')[0]!, x: 0, y: petit(0).y, alpha: 0 })); w.extraSprites.push(place, ...vides); for (const h of file.hommes) if (h.i >= n) h.parti = true;
      w.hotspots.push({ id: 'levier', x: AIGUILLE.levier.x, y: AIGUILLE.levier.y + 4, r: 20, enabled: true }, { id: 'cloche', ...CLOCHE.de, r: 20, enabled: (f.at_roule ?? 0) < 3 }, { id: 'bois', x: TRAVERSE.x, y: TRAVERSE.y + 6, r: 22, enabled: true });
      vieux = { gisant: pris('vieux_gisant'), part: pris('vieux_part'), roule: pris('vieux_cloche_roule'), debout: pris('vieux_cloche_debout') }; corps = { frame: f.vieil_eteigneur === 1 ? vieux.part[vieux.part.length - 1]! : vieux.gisant[0]!, ...VIEUX }; sienne = { frame: rien, ...CLOCHE.de }; w.extraSprites.push(...corde(LONGE), corps, sienne); poserCloche((f.at_roule ?? 0) / 3);
      if (f.vieil_eteigneur === 1) { veille = 'finie'; salut = 1; file.tourner(VIEUX.x, true); file.saluer(SALUT.bas, true); } poserAiguille(); cote = Math.sign(p.pos.x - LONGE[2]!.x); w.audio.music(veille === 'finie' ? 'silence' : 'attelage', 4); w.audio.loop('vent', 'wind', { gain: .3 }); w.crow({ x: MAT.x, y: MAT.y }, { z: MAT.h, perched: true, seconds: 90 });
      this.update(w, 0);
    },
    update(_, dt) {
      t += dt; const p = w.player, q = p.pos; if (blanc && w.post.fade <= 0) { blanc = false; w.post.fadeColor = NOIR; } if (frappe && w.input.pressed('use') && attente < 4 && t - debut > .03) attente++; if (occupe && w.input.pressed('use') && t - debut > .03) pousse = true;
      m.held = bute(); sprite.x = m.at.x + (m.effort > .3 && (m.held || bout()) ? Math.round(Math.sin(t * 60) * .6) : 0); sprite.y = m.at.y; roues.forEach((q, i) => { q.frame = imageRoue(dx() / ROUES.r); q.x = sprite.x + ROUES.u[i]!; q.y = sprite.y + .02; }); sursaut = Math.max(0, sursaut - dt); file.update(dt, Math.max(m.effort, sursaut * .6), dx()); w.setBlock('file', ombreFile(dx(), n)); gardes.update(dt); place.x = petit(0).x + dx(); place.y = petit(0).y;
      vides.forEach((s, i) => { const h = file.hommes[i]!, a = file.attache(i); s.x = a.x - 14; s.alpha = file.libre(h) ? 1 : 0; }); regarder(dt); veiller(dt); montrer(dt); contourner(dt); cloche.update(dt);
      // en haut pour la première fois : personne ne tire. Une écaille tombe du sommet, le bronze tinte à peine, et mille chaînes se tendent
      if (!w.flags.at_vu && q.y < 340 && !p.frozen && (eclat -= dt) <= 0) { eclat = 15; w.run((function* (): Script { const x = m.at.x + 34; yield* pendant(.75, k => { w.burst('ash', { x: x + 34 * k, y: 208, z: 190 - 172 * k * k }, 1); }); son('touch', { x, y: 206 }, .9, 1.5); son('watcher_toll', { x, y: 206 }, .5, 1.7); w.ping({ x, y: 208, z: 18 }, .5); if (m.moving) return; yield .15; file.tous('force', .3); son('chaines_tendues', { x: x + 90, y: 206 }, .5, .94); yield* pendant(1.1, k => { sursaut = Math.sin(Math.PI * k) * .9; }); })()); }
      if (zone === 'start' && q.y < 300 && !p.frozen) { reprise('masse'); if (!w.flags.at_vu) w.run(grandeur()); } if (zone === 'masse' && q.x > queue(m.index) + 26 && w.shade(q) > .95 && !p.frozen) reprise('file');
      // sa longe est en travers : on marche dessus, il le sent
      const c = Math.sign(q.x - LONGE.reduce((a, b) => (Math.abs(b.y - q.y) < Math.abs(a.y - q.y) ? b : a)).x); if (c && cote && c !== cote && t - longe > 2.4) { longe = t; son('rope', { x: q.x, y: q.y }, .8, .9); if (w.flags.vieil_eteigneur !== 1) w.run((function* (): Script { yield* pendant(.5, k => { corps.x = VIEUX.x - Math.round(1.4 * Math.sin(Math.PI * k)); }); corps.x = VIEUX.x; })()); } if (c) cote = c;
      if ((souffle -= dt) <= 0) { souffle = 11 + 7 * Math.random(); if (q.x > queue(m.index) && veille === 'non' && !p.frozen) son('breath_giant', { x: q.x + (Math.random() - .5) * 200, y: 206 }, .5, .9); }
      if (!sorti && !p.frozen && Math.abs(q.x - PASSAGE.x) < PASSAGE.l + 4 && q.y < crete(PASSAGE.x) + 20) w.run(sortir());
    },
    // les mains prises, il attend : jamais deux gestes à la fois
    onCaught() { return occupe || frappe; },
    onCall(_, how, at) { if (how !== 'bell' || veille === 'finie') return; if (auChevet() && (w.flags.at_roule ?? 0) >= 3) return adieu(); renoncer(); const neuf = !w.flags.at_bute; m.pull(); w.run(sonner(at, neuf)); },
    onUse(_, id) { if (occupe) return; if (id === 'levier') w.run(basculer()); else if (id === 'cloche') { debut = t; w.run(rouler()); } else if (id === 'bois') { attente = 0; debut = t; w.run(toc()); } },
    onSnuffed() { if (w.shade(w.player.pos) < .95) { replacer(); w.player.pos = { ...room.spawn[zone]! }; } },
  };
}
