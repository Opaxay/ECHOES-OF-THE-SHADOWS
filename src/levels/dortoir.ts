/**
 * LE DORTOIR. On nous prend, on nous borde. Puis il faut traverser une nef pleine de dormeurs en ne marchant que pendant que l'heure sonne.
 * Vérité et solutions du lieu : docs/SPOILERS_HISTOIRE.md, épisode 3, lieu 1. Cotes : dortoir.room.ts. Ce qu'entendent les dormeurs : dortoir.dormeurs.ts.
 */
import type { DrawSprite, Light, MusicId, SfxId, Vec2 } from '../core/types';
import type { Level, Script, Watcher, World } from './api';
import { Bloque } from './bloque';
import { Cape, CAPE } from './cape';
import { CHAINE, chaine, chargerPieces, gravure, type Pieces } from './dortoir.dessins';
import { Dormeurs, HEURE } from './dortoir.dormeurs';
import { voeu } from './dortoir.echos';
import { Portier } from './dortoir.portier';
import { Ronds } from './dortoir.ronds';
import { ARCHE_GARDEE, CHAINES, DORTOIR, DORTOIR_SPRITES as SPRITES, LITS, MUET, PIEGES, PLAN, PORTE_CLOSE, RAMPE_GEO, TACHES, VEST } from './dortoir.room';
import { Vestiaire } from './dortoir.vestiaire';
import { atteint, avaler, marcher } from './geants';
import { Nuit } from './nuit';
import { PetiteCloche } from './petite_cloche';
import { pendant } from './seuil.echos';
import { chemin, CORPS, suivre } from './voie';

/** Ce que le coeur sait faire de plus que le contrat : le poser ailleurs d'un coup, sans que l'image ni les bottes ne croient qu'il y a marché. */
interface Coeur { hero: { teleport(at: Vec2): void } }

const S = DORTOIR.spawn, P = PLAN, PAS = 1 / 60;
/** Jusqu'où l'on est arrivé, pour qui quitte et revient. Pris, on recommence la salle à son lit : voir src/world/reprise.ts. */
const PALIERS = [{ id: 'seuil', y: 1452 }, { id: 'jour', y: 1310 }, { id: 'poele', y: 975 }, { id: 'gamelles', y: 655 }, { id: 'parvis', y: 455 }] as const;
const COUVERTURE = SPRITES.couverture.at, PIED: Vec2 = { x: 134, y: 1494 }, SEUIL_PORTE = SPRITES.porte.at, AVANCE = 8;
/** Du chevet à sa place, en trois coups de trois pas : on le regarde faire depuis l'oreiller. */
const RETOUR: Vec2[] = [{ x: 198, y: 1512 }, { x: 266, y: 1514 }, { x: P.placeE, y: 1514 }];
const BRAS = CAPE.bras;
const borne = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v)), loin = (a: Vec2, b: Vec2) => Math.hypot(a.x - b.x, a.y - b.y);
/** Dans une tache de jour, on se voit bien assez. */
const jour = (q: Vec2) => (TACHES.some(o => Math.abs(q.x - o.x) < o.w / 2 && Math.abs(q.y - o.y) < o.h / 2) ? 1 : 0);
/** Le mur de la chambre arrête les bruits. */
const chambre = (q: Vec2) => q.y > P.cloison.y - 8 && q.x < 488;
/** Écart d'un point à une chaîne tombée. */
const ecart = (q: Vec2, l: readonly Vec2[]) => Math.min(...l.slice(1).map((b, i) => { const a = l[i]!, dx = b.x - a.x, dy = b.y - a.y, k = borne(((q.x - a.x) * dx + (q.y - a.y) * dy) / (dx * dx + dy * dy), 0, 1); return loin(q, { x: a.x + dx * k, y: a.y + dy * k }); }));

export default function dortoir(): Level {
  /** les battants reculent devant nous, d'AVANCE px à chaque cran : on avance avec eux, sans que le dernier cran nous fasse passer le seuil (`passer`) */ const battants = PORTE_CLOSE.map(q => ({ ...q })), salle = { ...DORTOIR, solids: [...DORTOIR.solids, battants, ARCHE_GARDEE] }, nuit = new Nuit();
  let w!: World, geants!: Dormeurs, images: Pieces | null = null, ou: 'rampe' | 'nef' | 'vestiaire' = 'nef', musique = '', occupe = false, t = 0;
  /** couché : le meuble est un obstacle, et le coeur l'en repousserait */
  let allonge: Vec2 | null = null;
  /** un geste fait pendant qu'on ne pouvait pas encore bouger compte dès qu'on le peut */
  let envie = false;
  /** `reste` avant le prochain coup, `depuis` le dernier, `couvert` : ce qu'il cache encore */
  const heure = { marche: false, reste: 3, depuis: 99, couvert: 0, elan: 0 };
  let garde!: Watcher, sonneur: Watcher | null = null, barrage: Watcher | null = null, retour: (() => void) | null = null;
  let palier = -1, attente = 0, gronde = 0, coiffe = 0, corbeau = false, vest: Vestiaire | null = null, ronds!: Ronds;
  /** dans chaque salle, notre premier coup à contretemps ne fait que les remuer */
  let prevenu = false;
  /** la porte : crans gagnés, image montrée, poussées pour rien depuis le dernier coup */
  const porte = { crans: 0, k: 0, vain: 0, /** de combien on pèse dessus en marchant contre elle */ poids: 0, plainte: 0, s: null as DrawSprite | null }; let bourdon: DrawSprite | null = null, cloche: PetiteCloche | null = null;
  /** la couverture : sur nous, ou là où nous l'avons laissée */
  let laine: { id: 'couverture'; i: number; at: Vec2 } | null = null, tissu: DrawSprite | null = null;
  /** ce qui répond sans servir : la vieille cloche fendue qui chauffe la salle, et les bouts de chaîne qui pendent */
  let cape!: Cape, portier: Portier | null = null, bloque!: Bloque, braise = 0, /** ce qu'on en voit : le feu monte, il ne saute pas */ lueur = 0, poele: Light | undefined; const trait: DrawSprite = { frame: gravure[0]!, x: P.poele.x, y: P.poele.y + 11 };
  const pend = CHAINES.map(at => ({ at, elan: 0, t: 0, tire: 0, s: { frame: chaine[CHAINE.repos]!, ...at } as DrawSprite }));
  const bols = PIEGES.filter(g => g.at).map(g => ({ at: { ...g.at! }, r: g.r, tombe: false, s: null as DrawSprite | null }));

  const jouer = (id: MusicId, fondu: number) => { if (musique !== id) { musique = id; w.audio.music(id, fondu); } };
  const son = (id: SfxId, at: Vec2, gain = 1, rate = 1) => { w.audio.sfx(id, { x: at.x, y: at.y, gain, rate }); };
  function draper(q: typeof laine) { w.extraSprites = w.extraSprites.filter(o => o !== tissu); laine = q; tissu = q && images ? { frame: images[q.id][q.i]!, ...q.at } : null; if (tissu) w.extraSprites.push(tissu); }
  const defaire = () => { draper({ id: 'couverture', i: 1, at: COUVERTURE }); };
  const placer = (at: Vec2, z = 0) => { const p = w.player; p.pos.x = at.x; p.pos.y = at.y; p.vel.x = p.vel.y = 0; p.z = z; };
  const coucher = (at: Vec2, z = 0) => { allonge = { ...at }; envie = false; placer(at, z); };
  const veut = () => Math.hypot(w.input.move.x, w.input.move.y) > .3 || w.input.pressed('use');

  // ───── l'heure ─────
  function sonner() {
    const p = w.player, B = P.bourdon; heure.depuis = 0; heure.elan = ou === 'nef' ? 1 : 0;
    if (ou === 'rampe') { w.audio.sfx('hour', { gain: .12 + .3 * borne((p.pos.x - 560) / 400, 0, 1) }); if (barrage?.state === 'dort') barrage.anim = 'salue'; return; }
    heure.couvert = HEURE.couvre + HEURE.marge; porte.vain = 0; w.cover(heure.couvert); geants.saluer(HEURE.couvre); braise = Math.max(braise, .5); w.audio.sfx('hour', { gain: borne(1.15 - (p.pos.y - B.y) / 2200, .55, 1) });
    // elle part de sous la voûte : de là-haut, le poêle et les dormeurs ne cachent presque rien de l'allée
    w.ping({ x: B.x, y: B.y + 18, z: 420 }, 1, { reach: 2200, speed: 2300 }); w.ripple(P.flaque, .8);
    // les arcs s'en souviennent : un filet de poussière tombe de chaque clé en vue
    for (const y of P.arcs) if (Math.abs(y - p.pos.y) < 190) w.burst('dust', { x: P.axe + ((t * 37 + y) % 60) - 30, y: y - 6, z: 128 }, 3);
  }
  function compter(dt: number) {
    heure.depuis += dt; heure.couvert = Math.max(0, heure.couvert - dt); heure.elan = Math.max(0, heure.elan - dt / 4.5); if (!heure.marche || w.inEcho) return;
    heure.reste -= dt; if (sonneur) { if (heure.reste < HEURE.geste) { if (sonneur.anim !== 'sonneur_sonne') { sonneur.anim = 'sonneur_sonne'; sonneur.animTime = 0; } } else if (heure.depuis > 1.6 && sonneur.anim === 'sonneur_sonne') { sonneur.anim = porte.crans > 1 ? 'sonneur_s_endort' : 'sonneur_attend'; sonneur.animTime = 0; } }
    if (heure.reste <= 0) { heure.reste += HEURE.rythme; sonner(); }
  }

  // ───── être pris ─────
  /** En entier une fois ; ensuite on sait ce que c'est (`vite`). */
  function* saisir(v: Watcher, vite = false): Script { occupe = w.player.frozen = true; retour?.(); retour = null; yield* avaler(w, v, vite); }
  /** Pris, tout recommence à l'entrée de la salle : la chambre et la nef à son lit, le vestiaire à sa porte. */
  function* capture(v: Watcher): Script { yield* saisir(v, w.revenu); w.recommencer(); }
  function border() { const p = w.player; ou = 'nef'; p.hasLantern = false; w.lantern.carried = true; p.facing = 's'; p.animSpeed = 1; p.anim = 'lit_dort'; coucher(COUVERTURE); draper(null); w.camera.snap(); w.audio.sfx('sheet_on', { gain: .5, rate: .8 }); }
  /** La première fois, on se lève quand on veut, et on le voit faire. Ensuite c'est l'affaire de deux secondes, et de personne. */
  function* debout(): Script {
    const p = w.player, vite = w.revenu, allure = vite ? 4.5 : 1; attente = 0; yield () => { attente += PAS; if (attente > 3 && attente - PAS <= 3) w.hint('move'); return vite || envie || attente > 14; };
    p.anim = 'lit_reveil'; p.animSpeed = allure; yield 2 / allure; son('sheet_off', p.pos, .3, .8); yield 2.8 / allure; son('sheet_off', p.pos, .55); yield 1.8 / allure; for (const q of [.3, .24]) { son('step_stone', S.leve!, q); yield .4 / allure; } yield .3 / allure;
    // l'image d'abord, la place au pas d'après : son lit et ses bottes n'ont pas la même ancre, et la même image sur l'autre ancre tressaute
    p.anim = 'idle'; p.animSpeed = 1; p.facing = 's'; yield 0; allonge = null; (w as unknown as Coeur).hero.teleport(S.leve!); p.anim = null; p.frozen = occupe = false; defaire(); w.sketch('borde');
  }

  // ───── la rampe ─────
  function* emmener(v: Watcher): Script { yield* saisir(v); yield* reveil(); }
  /** Pour eux, c'est du feu qu'on agite : il vient voir. */
  function* approcher(v: Watcher, /** il passe d'abord par là */ par: Vec2 | null = null): Script {
    const p = w.player; v.state = 'script'; son('watcher_alert', v.pos, .4, .8);
    if (par) yield* marcher(w, v, par, 62); else { v.cap = p.pos.x < v.pos.x ? Math.PI : 0; v.anim = 'listen'; yield 1; }
    // il vient droit sur nous ; un mur entre nous, il le contourne
    let pas = .4; while ((loin(v.pos, p.pos) > BRAS + 4 || !atteint(w, v)) && !occupe) {
      const q = chemin(w, v.pos, p.pos, CORPS.heros - 1)?.[0]; if (!q) { v.anim = 'listen'; yield 0; continue; } const d = loin(v.pos, q), k = Math.min(1, 62 * PAS / Math.max(d, .01));
      v.anim = 'walk'; v.cap = Math.atan2(q.y - v.pos.y, q.x - v.pos.x); v.pos.x += (q.x - v.pos.x) * k; v.pos.y += (q.y - v.pos.y) * k; if ((pas += PAS) > .42) { pas = 0; son('watcher_step', v.pos, .8); } yield 0;
    }
    if (!occupe) yield* emmener(v);
  }
  function rampe(dt: number) {
    const p = w.player, v = barrage!; attente += dt; if (occupe) return;
    if (v.state === 'dort') { if (v.anim === 'salue' && heure.depuis > 4) v.anim = 'penche_ecoute'; /* le long du mur d'en face, on passe entre 18 et 21 */ if (loin(p.pos, v.pos) < 17 || attente > 75) w.run(approcher(v)); }
    // il y en avait un autre, dans le noir : le mur le cache encore, il sort de derrière le montant
    if (p.pos.x > 948 && v.id === 'barrage') { const q = RAMPE_GEO.portail; barrage = geant('bouche', { x: q.axe + q.r + 28, y: 172 }, Math.PI); barrage.anim = 'idle'; w.run(approcher(barrage, { x: q.axe, y: 172 })); }
  }
  const geant = (id: string, at: Vec2, cap: number): Watcher => { const v: Watcher = { id, pos: { ...at }, facing: Math.cos(cap) < 0 ? -1 : 1, state: 'dort', path: [{ ...at }], speed: 30, hearing: 1, heat: 0, target: null, anim: 'penche_ecoute', animTime: 0, standing: true, cap }; w.watchers.push(v); return v; };

  // ───── la chambre ─────
  /** Il finit de nous border, puis rentre à sa place : trois pas par coup, et entre deux coups plus un geste. Toute la règle est là. Repris dans la nef, on se réveille au même endroit, mais seul, et c'est l'affaire de deux secondes. */
  function* reveil(): Script {
    const p = w.player; w.watchers.length = 0; barrage = null; w.audio.loop('vent', 'wind', null); entrerNef(true); occupe = true; border(); p.frozen = true; w.post.fade = 1; heure.marche = true; if (w.revenu) { heure.reste = 2.6; yield .4; w.run(w.fade(0, .5)); yield .3; yield* debout(); return; }
    w.checkpoint('reveil', true); garde.state = 'script'; garde.pos = { x: 130, y: 1509 }; garde.cap = Math.PI; garde.anim = 'penche_ecoute'; heure.reste = 3.6;
    yield .9; w.run(w.fade(0, 2)); yield 1.1; son('sheet_on', p.pos, .35); retour = w.run(rentrer()); yield 4.4; yield* debout();
  }
  function* rentrer(): Script {
    for (const q of RETOUR) {
      // penché sur nous, il se redresse avant le coup : il part d'un homme debout
      if (q === RETOUR[0]) yield () => heure.reste < 1; garde.anim = 'idle'; yield () => heure.depuis < .1; garde.anim = 'walk'; garde.cap = 0; const de = { ...garde.pos }; let pas = -1;
      yield* pendant(HEURE.couvre - .15, k => { garde.pos.x = de.x + (q.x - de.x) * k; garde.pos.y = de.y + (q.y - de.y) * k; if (Math.floor(k * 2.99) > pas) { pas++; son('watcher_step', garde.pos, .6); } });
    }
    garde.anim = 'idle'; garde.cap = Math.PI; yield 1.4; garde.state = 'dort'; garde.anim = 'dort_debout'; retour = null;
  }

  // ───── la nef ─────
  function meubler(/** on se réveille au petit lit */ couche: boolean) {
    if (w.hotspots.length) return; w.hotspots.push({ id: 'porte', x: SEUIL_PORTE.x, y: P.nord + 6, r: 34, enabled: !w.flags.dortoir_porte, hint: true }, { id: 'poele', x: P.poele.x, y: P.poele.y + 10, r: 36, enabled: true }, ...CHAINES.map((q, i) => ({ id: `chaine${i}`, x: q.x, y: q.y + 2, r: 28, enabled: true })));
    cloche = petite('nef'); cloche.commencer(!w.flags.dortoir_cloche, couche || !w.flags.dortoir_cloche ? PIED : undefined);
  }
  /** Sans elle on ne sort ni de la chambre ni du vestiaire : le héros se retourne de lui-même (`oubliee`). */
  const petite = (salle: string) => new PetiteCloche(w, salle, { libre: () => !occupe && !w.player.frozen, tient: oui => { occupe = w.player.frozen = oui; }, prise: () => { w.flags.dortoir_cloche = 1; if (ou === 'nef') w.checkpoint('casque'); } });
  function entrerNef(couche = false) {
    ou = 'nef'; portier?.partir(); portier = null; meubler(couche); geants.vider(); geants.ajouter(...LITS.filter(l => l.dort || l.id === 'garde').map(l => ({ id: l.id, ...l.place, cap: l.cote < 0 ? 0 : Math.PI }))); garde = geants.tous.find(v => v.id === 'garde')!;
    jouer('dortoir', 4); if (sonneur) w.watchers.splice(w.watchers.indexOf(sonneur), 1); sonneur = geant('sonneur', { x: P.axe, y: 203 }, Math.PI / 2); sonneur.anim = 'sonneur_attend';
  }
  function* renverser(b: (typeof bols)[number]): Script {
    const p = w.player, a = Math.atan2(p.vel.y, p.vel.x), de = { ...b.at }; b.tombe = true; const cache = heure.couvert > 0; w.audio.sfx('item_drop', { ...b.at, of: 'cage', on: 'stone', gain: .9 }); if (!cache) geants.choc(b.at, 230, 2);
    yield* pendant(.45, k => { b.at.x = de.x + Math.cos(a) * 11 * k * (2 - k); b.at.y = de.y + Math.sin(a) * 8 * k * (2 - k); if (b.s && images) { b.s.frame = images.gamelle[1 + Math.min(2, Math.floor(k * 3))]!; b.s.x = Math.round(b.at.x); b.s.y = Math.round(b.at.y); } });
    w.audio.sfx('item_drop', { ...b.at, of: 'cage', on: 'stone', gain: .4, rate: 1.2 }); if (cache && heure.couvert <= 0) geants.choc(b.at, 160, 1);
  }
  function pieges(dt: number) {
    const p = w.player; gronde = Math.max(0, gronde - dt); if (p.frozen || Math.hypot(p.vel.x, p.vel.y) < 12) return;
    for (const b of bols) if (!b.tombe && loin(p.pos, b.at) < b.r) w.run(renverser(b));
    if (gronde <= 0 && PIEGES.some(g => g.trace && ecart(p.pos, g.trace) < g.r)) { gronde = .5; son('chain', p.pos, .7); if (heure.couvert <= 0) geants.choc(p.pos, 230, 1); }
  }
  /**
   * Elle ne cède que sous l'heure. Un appui à découvert la fait gronder, et l'on reste arc-bouté contre elle : au coup suivant, elle cède sous nos yeux. S'écarter la lâche.
   * Un appui fait pendant la poussée en vaut une autre, jugée à l'instant où il a été fait ; tenir la touche, c'est ne plus la lâcher du tout. S'acharner entre deux coups finit par éveiller quelqu'un.
   */
  function* pousser(): Script {
    const p = w.player, x0 = p.pos.x, y0 = p.pos.y, tient = () => w.input.held('use'); let sous: boolean | null = heure.couvert > .1, pris: Watcher | undefined; occupe = p.frozen = true; p.facing = 'n'; yield* pendant(.12, k => { p.pos.x = x0 + (SEUIL_PORTE.x - x0) * k; p.pos.y = y0 + (S.porte!.y - AVANCE * porte.crans - y0) * k; });
    while (sous !== null) {
      const de = porte.k, base = porte.crans * 4, y = p.pos.y, cede = sous, encore = (s: number, f: (k: number) => void) => pendant(s, k => { f(k); if (w.input.pressed('use')) sous = heure.couvert > .1; }); sous = null; p.anim = null; p.animSpeed = 1; yield 0; p.anim = 'push_rotate'; w.ping({ ...SEUIL_PORTE, z: 40 }, .6);
      if (cede) {
        porte.crans++; battants.forEach((q, i) => { q.y = PORTE_CLOSE[i]!.y - AVANCE * porte.crans; }); w.cover(1.1); w.audio.sfx('bronze_push', { ...SEUIL_PORTE, takes: porte.crans < 3 ? [1, 2] : [3] }); w.camera.shake(1, .3); yield* encore(.85, k => { porte.k = de + (base + 4 - de) * k * (2 - k); p.pos.y = y - AVANCE * k * (2 - k); }); w.burst('dust', { x: SEUIL_PORTE.x, y: P.nord + 4, z: 40 }, 8);
        if (porte.crans >= 3) { ouvrir(); break; }
      } else { w.audio.sfx('gate', { ...SEUIL_PORTE, rate: .62 }); if (geants.debout.length < 3) geants.choc(SEUIL_PORTE, 340, ++porte.vain > 3 ? 1 : 0); yield* encore(.7, k => { porte.k = base + (de - base) * (1 - k) + 1.4 * Math.sin(k * Math.PI); }); }
      if (sous !== null || (cede && !tient())) continue;
      p.anim = null; yield 0; p.anim = 'push_rotate'; let u = 0; const tenue = porte.k, repos = porte.crans * 4, lache = () => { const m = w.input.move; return Math.hypot(m.x, m.y) > .4 && m.y > -.3; };
      while (heure.couvert <= .1 && !pris && !lache()) { if (w.input.pressed('use')) { sous = false; break; } u += PAS; if (u > .25) p.animSpeed = .18 * Math.cos((u - .25) * 2.42); /* il souffle, sans lâcher */ porte.k = tenue + (repos + 1 - tenue) * Math.min(1, u * 3); if (u % 2.6 < PAS) { son('gate', SEUIL_PORTE, .16, .5); w.burst('dust', { x: SEUIL_PORTE.x, y: P.nord + 4, z: 30 }, 2); } pris = geants.debout.find(v => loin(v.pos, p.pos) < 26); yield 0; }
      p.animSpeed = 1; if (pris) break; if (sous === null && heure.couvert > .1) sous = true;
    }
    p.anim = null; p.animSpeed = 1; p.frozen = occupe = false; porte.poids = borne((porte.k - porte.crans * 4) / 1.3, 0, .99); if (pris) w.run(capture(pris));
  }
  /** Marcher contre elle ne l'ouvre pas, mais elle le sent : elle rentre d'un rien, elle geint, elle fait de la poussière. Trop bas pour réveiller qui que ce soit. */
  function peser(dt: number) {
    const p = w.player, contre = !w.flags.dortoir_porte && w.input.move.y < -.35 && p.pos.y < P.nord + 14 && Math.abs(p.pos.x - SEUIL_PORTE.x) < 34; porte.plainte -= dt;
    if (contre && p.anim === null) { p.anim = 'push_rotate'; p.animSpeed = 1; if (porte.plainte <= 0) { porte.plainte = 2.6; son('gate', SEUIL_PORTE, .24, .5); w.burst('dust', { x: SEUIL_PORTE.x, y: P.nord + 4, z: 34 }, 4); } }
    if (!contre && porte.poids > 0 && p.anim === 'push_rotate') { p.anim = null; p.animSpeed = 1; }
    porte.poids = contre ? Math.min(1, porte.poids + dt * 4) : Math.max(0, porte.poids - dt * 6); if (contre && porte.poids >= 1) p.animSpeed = 0; porte.k = porte.crans * 4 + 1.3 * porte.poids;
  }
  function ouvrir() { porte.crans = 3; porte.k = 12; w.flags.dortoir_porte = 1; const i = salle.solids.indexOf(battants); if (i >= 0) salle.solids.splice(i, 1); const h = w.hotspots.find(q => q.id === 'porte'); if (h) h.enabled = false; }

  // ───── ce qui répond sans servir ─────
  /** Le vieux bronze fendu n'a plus sa voix : une note fausse, et les braises qui remontent. Alors on voit au travers ce qu'un petit y a gravé. */
  function repondre(gain: number) { braise = 1; son('bell_cracked', P.poele, gain, .8); w.burst('ember', { x: P.poele.x, y: P.poele.y + 12, z: 14 }, 9); }
  function* toucher(id: string): Script {
    const p = w.player, corde = id === 'corde', q = corde || id === 'poele' ? null : pend[+id.slice(-1)]!, at = q?.at ?? (corde ? MUET.sonneur : P.poele), dx = at.x - p.pos.x; occupe = true;
    yield* bloque.forcer('push_rotate', q || Math.abs(dx) < 16 ? (p.pos.y > at.y ? 'n' : 's') : dx > 0 ? 'e' : 'w', () => {
      // la grande cloche muette : on tire, elle bouge, elle se tait. Ce n'est pas d'elle que viendra l'heure
      if (corde) { vest?.frolee(); son('chain', at, .5, .7); } else if (q) { q.tire = .16; son('chain', at, .8, 1.1); w.burst('dust', { ...at, z: CHAINE.h }, 5); } else repondre(.55);
      // rien d'assez fort pour les éveiller : les plus proches remuent, et l'on sait ce que coûte un bruit
      if (heure.couvert <= 0) geants.choc(at, 150, 0);
    }, null, () => occupe); occupe = false;
  }
  function vivre(dt: number) {
    braise = Math.max(0, braise - dt / 3.4); lueur = Math.min(braise, lueur + dt * 4); const k = lueur * lueur * (3 - 2 * lueur); trait.frame = gravure[Math.round(5 * k)]!; if (poele) poele.intensity = .8 + .9 * k;
    for (const q of pend) { q.t += dt; if (q.tire > 0) { if ((q.tire -= dt) <= 0) { q.elan = 1; q.t = 0; } } else q.elan = Math.max(0, q.elan - dt / 3.5); q.s.frame = chaine[q.tire > 0 ? CHAINE.tiree : CHAINE.repos + Math.round(4 * q.elan * q.elan * Math.sin(q.t * 5.4))]!; }
  }

  function nef(dt: number) {
    const p = w.player, y = p.pos.y; if (p.hasHelmet) pieges(dt); if (occupe) return; peser(dt); cape.update(geants.tous);
    if (!p.hasHelmet) { cloche?.oubliee(y < 1478 && loin(p.pos, cloche.at ?? p.pos) > 60); return; }
    // la première fois qu'on passe près d'un dormeur à découvert, et qu'on y voit, il se penche sur nous : la cape, l'immobilité, et il ne trouve rien
    if (!w.flags.vu_cape && !p.helmet && y < 1500 && p.pos.x > 236 && heure.couvert <= 0 && geants.calme) { const v = geants.tous.filter(q => q.state === 'dort' && loin(q.pos, p.pos) < 124 && chambre(q.pos) === chambre(p.pos)).sort((a, b) => loin(a.pos, p.pos) - loin(b.pos, p.pos))[0]; if (v) { w.run(effleurer(v)); return; } }
    // une étape n'est gagnée que si tout dort derrière nous : on ne traverse pas la nef de main en main
    const rang = PALIERS.filter(q => y < q.y).length - 1; if (rang > palier && geants.calme) { palier = rang; w.checkpoint(PALIERS[palier]!.id); }
    if (!corbeau && y < 1010 && y > 850) { corbeau = true; w.crow(DORTOIR.guet!, { perched: true, z: DORTOIR.guet!.z, seconds: 60 }); }
    if (w.flags.dortoir_porte && y < 168) w.run(passer());
  }

  /** Pressées pendant qu'une scène le tient. Sa clochette tinte dans sa main, étouffée : personne ne l'entend. Sa cloche, demandée juste avant qu'il soit libre, il la met dès qu'il l'est. */
  function touches(dt: number) {
    const p = w.player; coiffe -= dt; if (w.inEcho || w.post.fade > .5) { coiffe = 0; return; } if (!p.frozen) { if (coiffe > 0) p.helmet = !p.helmet; coiffe = 0; return; }
    if (p.hasBell && w.input.pressed('bell')) son('bell', p.pos, .1, 1.9); if (p.hasHelmet && w.input.pressed('lantern')) coiffe = .6;
  }

  function* effleurer(v: Watcher): Script { const p = w.player; w.flags.vu_cape = 1; occupe = p.frozen = true; p.vel.x = p.vel.y = 0; yield* cape.montrer(v); yield* glisser(); p.frozen = occupe = false; w.hint('veil'); }
  /** Encore sous la cape, il s'éloigne de quatre pas : les ronds sous ses bottes sont tout petits, et rien ne remue. */
  function* glisser(): Script {
    const p = w.player, de = { ...p.pos }, but = de.y > P.cloison.y - 24 ? { x: borne(de.x, P.cloison.x0 + 16, P.cloison.x1 - 16), y: P.cloison.y - 34 } : { x: de.x, y: de.y - 36 }; if (de.y < 1330) return; // plus loin, des choses traînent dans l'allée
    // il contourne ce qui le gêne ; pas de chemin, il reste où il est
    const route = chemin(w, de, but, CORPS.heros, 200); if (!route) return; const va = suivre(p, route, 36 / 4 / .42, c => { const x = Math.cos(c), y = Math.sin(c); p.facing = Math.abs(x) > Math.abs(y) ? (x > 0 ? 'e' : 'w') : y > 0 ? 's' : 'n'; }); p.anim = 'veilwalk'; p.animSpeed = 1;
    for (let i = 0; i < 4; i++) { son('step_stone', p.pos, .3); if (heure.couvert <= 0) ronds.pas(p.pos, 25); w.ping({ ...p.pos, z: 2 }, .1); for (let t = 0; t < .42; t += PAS) { if (va.next().done) { p.anim = null; return; } yield 0; } } p.anim = null;
  }

  // ───── le vestiaire ─────
  function* passer(): Script { const p = w.player; occupe = p.frozen = true; p.facing = 'n'; p.anim = 'walk'; const y = p.pos.y; w.run(w.fade(1, .5)); yield* pendant(.6, k => { p.pos.y = y - 12 * k; }); p.anim = null; entrerVestiaire(); placer(S.vestiaire!); w.camera.snap(); w.checkpoint('vestiaire', true); w.prepare('fonderie'); yield .5; w.run(w.fade(0, .9)); yield .3; p.frozen = occupe = false; }
  /** De l'autre côté aussi, quelqu'un la sonne : une dernière fois, devant nous. Puis plus du tout. */
  function entrerVestiaire() { ou = 'vestiaire'; geants.vider(); if (sonneur) w.watchers.splice(w.watchers.indexOf(sonneur), 1); sonneur = null; heure.marche = false; heure.elan = 0; jouer('silence', 4); w.hotspots.push({ id: 'corde', ...MUET.corde, r: 30, enabled: true });
    vest?.partir(); vest = new Vestiaire(w, geants, heure, cape, { libre: () => !occupe, pris: v => { if (!occupe) { w.player.frozen = true; w.run(capture(v)); } } });
    portier?.partir(); portier = new Portier(w, !!w.flags.dortoir_tete, { calme: () => !!vest?.calme, glas: () => { vest?.coucher(); }, ouvre: accueilli }); if (portier.ouvert) accueilli();
  }
  /** Il s'est effacé : la forge est ouverte. */
  function accueilli() { w.flags.dortoir_tete = 1; const i = salle.solids.indexOf(ARCHE_GARDEE); if (i >= 0) salle.solids.splice(i, 1); }
  function vestiaire(dt: number) { vest!.update(dt, images, !!portier?.tient); if (!occupe && !cloche?.oubliee(w.player.pos.y < VEST.nord + 8) && w.player.pos.y < VEST.nord - 2) w.run(sortir()); }
  function* sortir(): Script { const p = w.player; occupe = p.frozen = true; p.facing = 'n'; p.anim = 'walk'; const y = p.pos.y; w.run(pendant(.9, k => { p.pos.y = y - 16 * k; })); w.goto('fonderie', 'start'); }

  return {
    id: 'dortoir', room: salle, echoes: [voeu(() => w.flags.dortoir_ouie || !w.player.helmet ? 72 : 0, jouer)],
    /** On s'y cache dès qu'on est debout, d'autant plus fort qu'on les réveille. Rien tant qu'on nous borde, et plus rien quand on nous a ouvert. */
    peur: { fond: .5, danger: () => (ou === 'rampe' || allonge || w.flags.dortoir_tete ? null : w.player.anim === 'fall' ? 1 : borne(geants.tapage / 1.7 + .3 * geants.debout.length, 0, 1)) },
    init(monde, point) {
      w = monde; const p = w.player, f = w.flags; geants = new Dormeurs(w, (a, b) => chambre(a) === chambre(b)); w.unload(true); poele = w.lights.find(l => l.id === 'poele'); bloque = new Bloque(w); w.extraSprites.push(trait, ...pend.map(q => q.s));
      cape = new Cape(w, { pris: v => { if (!occupe) { w.player.frozen = true; w.run(capture(v)); } }, rentre: v => { geants.rentrer(v); } }); ronds = new Ronds(w);
      const poser = (l: Pieces) => {
        if (w.level !== this) return; images = l; w.extraSprites.push(porte.s = { frame: l.porte[Math.round(porte.k)]!, ...SPRITES.porte.at }, bourdon = { frame: l.bourdon[4]!, ...SPRITES.bourdon.at }); for (const b of bols) w.extraSprites.push(b.s = { frame: l.gamelle[b.tombe ? 3 : 0]!, x: b.at.x, y: b.at.y }); draper(laine);
      }; void chargerPieces()?.then(poser);
      if (!(point in S) || point === 'start' || point === 'rampe') {
        ou = 'rampe'; p.facing = 'e'; barrage = geant('barrage', S.barrage!, Math.PI); w.audio.loop('vent', 'wind', { x: 760, y: 120, gain: .4 }); heure.marche = true; heure.reste = 4; jouer('silence', .5); return;
      }
      p.hasLantern = false; if (point === 'arche') f.dortoir_tete = 1; const i = PALIERS.findIndex(q => q.id === point), dedans = point === 'vestiaire' || point === 'arche'; if (i >= 0 || dedans || ['passage', 'porte', 'chaines', 'rangs', 'sonneur'].includes(point)) f.dortoir_cloche = 1; if (dedans || point === 'passage') f.dortoir_porte = 1;
      if (f.dortoir_porte) ouvrir(); palier = dedans ? PALIERS.length - 1 : PALIERS.filter(q => S[point]!.y < q.y).length - 1;
      if (dedans) { entrerVestiaire(); cloche = petite('vestiaire'); cloche.commencer(); return; }
      if (point === 'reveil' || point === 'lit') { p.frozen = true; w.run(reveil()); return; }
      entrerNef(); defaire(); heure.marche = true; p.facing = 'n';
    },
    update(_, dt) {
      t += dt; if (allonge) placer(allonge, w.player.z); envie ||= w.post.fade < .5 && veut(); compter(dt); if (ou === 'rampe') { rampe(dt); return; } touches(dt); ronds.update(dt); cloche?.update(dt);
      bloque.update(dt); vivre(dt); nuit.update(w, dt, ou === 'nef' ? jour : undefined, cape.fondu);
      const v = geants.update(dt, heure.couvert > 0 || !!portier?.tient || (ou === 'nef' && !!cloche?.at) /* tant qu'il cherche sa cloche, la salle le laisse faire */); if (v && !occupe) w.run(capture(v));
      if (ou === 'nef') nef(dt); else vestiaire(dt);
      if (!images) return; const lache = heure.couvert > 0 && ou === 'nef' && porte.crans < 3 ? Math.max(0, Math.sin(t * 46)) * .9 : 0;
      porte.s!.frame = images.porte[borne(Math.round(porte.k + lache), 0, 12)]!; bourdon!.frame = images.bourdon[4 + Math.round(4 * heure.elan * Math.sin(heure.depuis * 3.9))]!;
      // le trait rouge sous le bronze s'élargit quand le coup le fait trembler
      const l = w.lights.find(q => q.id === 'sous_porte'); if (l) l.intensity = (.62 + .5 * borne(heure.couvert, 0, 1)) * (1 - .8 * porte.k / 12); // ouverte, il n'y a plus de trait
    },
    onUse(_, id) { if (occupe || w.inEcho) return; if (cloche?.utiliser(id)) return; if (id === 'porte') w.run(pousser()); else w.run(toucher(id)); },
    /** Notre cloche. Là où l'heure s'est tue, elle la remplace, si elle tombe quand on l'attend. Ailleurs ce n'est qu'un bruit. */
    onBell(_, at) {
      if (w.player.helmet) w.flags.dortoir_ouie = 1; if (ou === 'rampe' || occupe) return; if (ou === 'nef' && loin(at, P.poele) < 130) w.run((function* (): Script { yield .5; repondre(.7); })()); if (vest) { vest.sonner(); return; }
      if (heure.couvert > 0) return; if (chambre(at)) { if (garde.state === 'dort') geants.remuer(garde); return; }
      geants.choc(at, 260, prevenu ? 2 : 0); prevenu = true;
    },
    /** Un pas qu'on entend fait un rond ; sous l'heure, il n'en fait pas. */
    onStep(_, at, portee) { if (ou !== 'rampe' && heure.couvert <= 0 && !w.player.helmet) ronds.pas(at, portee); },
    onSignal(_, at) { if (ou === 'rampe' && !occupe && barrage?.state === 'dort' && loin(at, barrage.pos) < 380) w.run(approcher(barrage)); },
    onCaught(_, v) { if (occupe || w.player.frozen || cape.tient || !atteint(w, v)) return true; w.run(ou === 'rampe' ? emmener(v) : capture(v)); w.player.frozen = true; return true; },
  };
}
