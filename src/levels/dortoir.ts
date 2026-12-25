/**
 * LE DORTOIR. On nous prend, on nous borde. Puis il faut traverser une nef pleine de dormeurs en ne marchant que pendant que l'heure sonne.
 * Vérité et solutions du lieu : docs/SPOILERS_HISTOIRE.md, épisode 3, lieu 1. Cotes : dortoir.room.ts. Ce qu'entendent les dormeurs : dortoir.dormeurs.ts.
 */
import type { DrawSprite, MusicId, RGB, SfxId, Vec2 } from '../core/types';
import type { Level, Script, Watcher, World } from './api';
import { chargerPieces, type Pieces } from './dortoir.dessins';
import { Dormeurs } from './dortoir.dormeurs';
import { voeu } from './dortoir.echos';
import { DORTOIR, DORTOIR_SPRITES as SPRITES, LITS, PIEGES, PLAN, PORTE_CLOSE, RAMPE_GEO, VEST } from './dortoir.room';
import { pendant } from './seuil.echos';

const S = DORTOIR.spawn, P = PLAN, PAS = 1 / 60;
/**
 * L'heure : un coup toutes les `rythme` s, qui couvre `couvre` s. `marge` : ce qu'on pardonne au dernier pas. `geste` : le sonneur tire avant qu'elle parle.
 * `tot` : dans le vestiaire, notre cloche ne passe pour elle qu'après ce silence.
 */
const HEURE = { rythme: 5.4, couvre: 1.7, marge: .25, geste: .5, tot: 4.1 };
/** Lit où l'on se réveille quand on a été repris, selon jusqu'où l'on était arrivé : on ne perd jamais plus que le dernier bond. */
const PALIERS = [{ id: 'seuil', y: 1452, lit: null }, { id: 'jour', y: 1310, lit: 'o15' }, { id: 'poele', y: 975, lit: 'o9' }, { id: 'gamelles', y: 655, lit: 'o4' }, { id: 'parvis', y: 455, lit: 'o2' }] as const;
const COUVERTURE = SPRITES.couverture.at, PIED: Vec2 = { x: 134, y: 1494 }, SEUIL_PORTE = SPRITES.porte.at;
/** Du chevet à sa place, en trois coups de trois pas : on le regarde faire depuis l'oreiller. */
const RETOUR: Vec2[] = [{ x: 198, y: 1512 }, { x: 266, y: 1514 }, { x: P.placeE, y: 1514 }];
/** Jusqu'où il étend la main quand il se penche (`penche_ecoute`), px. */
const BRAS = 42;
const borne = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v)), loin = (a: Vec2, b: Vec2) => Math.hypot(a.x - b.x, a.y - b.y);
/** Le mur de la chambre arrête les bruits. */
const chambre = (q: Vec2) => q.y > P.cloison.y - 8 && q.x < 488;
/** Écart d'un point à une chaîne tombée. */
const ecart = (q: Vec2, l: readonly Vec2[]) => Math.min(...l.slice(1).map((b, i) => { const a = l[i]!, dx = b.x - a.x, dy = b.y - a.y, k = borne(((q.x - a.x) * dx + (q.y - a.y) * dy) / (dx * dx + dy * dy), 0, 1); return loin(q, { x: a.x + dx * k, y: a.y + dy * k }); }));

export default function dortoir(): Level {
  const salle = { ...DORTOIR, solids: [...DORTOIR.solids, PORTE_CLOSE] };
  let w!: World, geants!: Dormeurs, images: Pieces | null = null, ou: 'rampe' | 'nef' | 'vestiaire' = 'nef', musique = '', occupe = false, t = 0;
  /** couché : le meuble est un obstacle, et le coeur l'en repousserait */
  let allonge: Vec2 | null = null;
  /** un geste fait pendant qu'on ne pouvait pas encore bouger compte dès qu'on le peut */
  let envie = false;
  /** `reste` avant le prochain coup, `depuis` le dernier, `couvert` : ce qu'il cache encore */
  const heure = { marche: false, reste: 3, depuis: 99, couvert: 0, elan: 0 };
  let garde!: Watcher, sonneur: Watcher | null = null, barrage: Watcher | null = null, retour: (() => void) | null = null;
  let palier = -1, prises = 0, attente = 0, agite = 0, dernier = 0, gronde = 0, corbeau = false, gestes = 0;
  /** dans chaque salle, notre premier coup à contretemps ne fait que les remuer */
  let prevenu = false;
  /** la porte : crans gagnés, image montrée, frisson */
  const porte = { crans: 0, k: 0, s: null as DrawSprite | null }; let bourdon: DrawSprite | null = null, cloche = 0;
  /** la couverture : sur nous, ou là où nous l'avons laissée */
  let laine: { id: 'couverture' | 'grande_couverture'; i: number; at: Vec2 } | null = null, tissu: DrawSprite | null = null;
  const bols = PIEGES.filter(g => g.at).map(g => ({ at: { ...g.at! }, r: g.r, tombe: false, s: null as DrawSprite | null }));

  const jouer = (id: MusicId, fondu: number) => { if (musique !== id) { musique = id; w.audio.music(id, fondu); } };
  const son = (id: SfxId, at: Vec2, gain = 1, rate = 1) => { w.audio.sfx(id, { x: at.x, y: at.y, gain, rate }); };
  function draper(q: typeof laine) { w.extraSprites = w.extraSprites.filter(o => o !== tissu); laine = q; tissu = q && images ? { frame: images[q.id][q.i]!, ...q.at } : null; if (tissu) w.extraSprites.push(tissu); }
  const defaire = () => { draper({ id: 'couverture', i: 1, at: COUVERTURE }); };
  const placer = (at: Vec2, z = 0) => { const p = w.player; p.pos.x = at.x; p.pos.y = at.y; p.vel.x = p.vel.y = 0; p.z = z; };
  const coucher = (at: Vec2, z = 0) => { allonge = { ...at }; envie = false; placer(at, z); };
  const veut = () => Math.hypot(w.input.move.x, w.input.move.y) > .3 || w.input.pressed('use');

  // ───── l'heure ─────
  function sonner(force = 1) {
    const p = w.player, dedans = ou === 'nef', B = P.bourdon; heure.depuis = 0; heure.elan = dedans ? 1 : 0;
    if (ou === 'rampe') { w.audio.sfx('hour', { gain: .12 + .3 * borne((p.pos.x - 560) / 400, 0, 1) }); if (barrage?.state === 'dort') barrage.anim = 'salue'; return; }
    couvrir(); w.audio.sfx('hour', { gain: force * (dedans ? borne(1.15 - (p.pos.y - B.y) / 2200, .55, 1) : 1), rate: dedans ? 1 : .96 });
    if (!dedans) { w.ping({ x: VEST.axe, y: VEST.sud - 12, z: 60 }, .8, { reach: 760, speed: 900 }); return; }
    // elle part de sous la voûte : de là-haut, le poêle et les dormeurs ne cachent presque rien de l'allée
    w.ping({ x: B.x, y: B.y + 18, z: 420 }, 1, { reach: 2200, speed: 2300 }); w.ripple(P.flaque, .8);
    // les arcs s'en souviennent : un filet de poussière tombe de chaque clé en vue
    for (const y of P.arcs) if (Math.abs(y - p.pos.y) < 190) w.burst('dust', { x: P.axe + ((t * 37 + y) % 60) - 30, y: y - 6, z: 128 }, 3);
  }
  function couvrir() { heure.depuis = 0; heure.couvert = HEURE.couvre + HEURE.marge; w.cover(heure.couvert); geants.saluer(HEURE.couvre); }
  function compter(dt: number) {
    heure.depuis += dt; heure.couvert = Math.max(0, heure.couvert - dt); heure.elan = Math.max(0, heure.elan - dt / 4.5); if (!heure.marche || w.inEcho) return;
    heure.reste -= dt; if (sonneur) { if (heure.reste < HEURE.geste) { if (sonneur.anim !== 'sonneur_sonne') { sonneur.anim = 'sonneur_sonne'; sonneur.animTime = 0; } } else if (heure.depuis > 1.6 && sonneur.anim === 'sonneur_sonne') { sonneur.anim = porte.crans > 1 ? 'sonneur_s_endort' : 'sonneur_attend'; sonneur.animTime = 0; } }
    if (heure.reste <= 0) { heure.reste += HEURE.rythme; sonner(); }
  }

  // ───── être pris ─────
  /** Une main immense. Rien de brutal : il se penche, il écoute, il ne trouve rien, il emporte. */
  function* saisir(v: Watcher): Script {
    const p = w.player, vite = prises > 1, cote = p.pos.x < v.pos.x ? 1 : -1; occupe = true; prises++; p.frozen = true; p.vel.x = p.vel.y = 0; p.helmet = false; retour?.(); retour = null;
    v.state = 'script'; const de = { ...v.pos }, but = { x: p.pos.x + cote * BRAS, y: p.pos.y + 2 }, d = loin(de, but); v.cap = cote === 1 ? Math.PI : 0; v.anim = 'walk'; p.facing = cote === 1 ? 'e' : 'w';
    if (d > 4) { son('watcher_step', but, .8); yield* pendant(Math.max(.25, d / 80), k => { v.pos.x = de.x + (but.x - de.x) * k; v.pos.y = de.y + (but.y - de.y) * k; }); }
    v.anim = 'penche_ecoute'; v.animTime = vite ? .9 : 0; son('breath_giant', v.pos); yield vite ? .7 : 1.55;
    p.anim = 'snuffed'; p.animSpeed = .5; son('cape', p.pos, 1); const x = p.pos.x; w.run(pendant(1.3, k => { const u = k * k * (3 - 2 * k); p.z = 30 * u; p.pos.x = x + cote * 20 * u; })); yield .5; w.run(w.fade(1, .7)); yield .95; w.camera.focus = null;
    for (let i = 0; i < (vite ? 2 : 3); i++) { w.audio.sfx('watcher_step', { gain: .55 - i * .12, rate: .9 }); yield .52; }
  }
  function* capture(v: Watcher): Script {
    yield* saisir(v); const lit = palier > 0 ? LITS.find(l => l.id === PALIERS[palier]!.lit)! : null;
    if (ou !== 'nef') entrerNef(); geants.recoucher(); heure.marche = true; heure.reste = 2.6; if (lit) yield* grandLit(lit.y1); else yield* petitLit();
  }
  function border(petit: boolean, y = 0) {
    const p = w.player; ou = 'nef'; p.hasLantern = false; w.lantern.carried = true; p.facing = 's'; p.animSpeed = petit ? 1 : 0; p.anim = petit ? 'lit_dort' : 'wake'; coucher(petit ? COUVERTURE : { x: 60, y: y - 11 }, petit ? 0 : P.lit.h);
    draper(petit ? null : { id: 'grande_couverture', i: 0, at: { x: SPRITES.grande_couverture.at.x, y } }); w.camera.snap(); w.audio.sfx('sheet_on', { gain: .5, rate: .8 });
  }
  /** On sort du lit quand on veut. La couverture, elle, n'est pas d'accord. */
  function* petitLit(): Script {
    // parti sans sa cloche : cette fois il la trouve dans son lit
    const sans = !w.player.hasHelmet; if (sans) prendreCloche(); border(true); yield .5; w.run(w.fade(0, 1.2)); yield 1; yield* debout(2); if (sans) w.checkpoint('casque');
  }
  function* debout(allure: number): Script {
    const p = w.player; attente = 0; yield () => { attente += PAS; if (attente > 3 && attente - PAS <= 3) w.hint('move'); return envie || attente > 14; };
    p.anim = 'lit_reveil'; p.animSpeed = allure; yield 2 / allure; son('sheet_off', p.pos, .3, .8); yield 2.8 / allure; son('sheet_off', p.pos, .55); yield 1.8 / allure; for (const q of [.3, .24]) { son('step_stone', S.leve!, q); yield .4 / allure; } yield .3 / allure;
    allonge = null; placer(S.leve!); p.anim = null; p.animSpeed = 1; p.facing = 's'; p.frozen = occupe = false; defaire(); w.sketch('borde');
  }
  function* grandLit(y: number): Script {
    const p = w.player; border(false, y); yield .4; w.run(w.fade(0, 1.1)); yield .9; attente = 0; yield () => { attente += PAS; return envie || attente > 14; };
    defaire(); son('sheet_off', p.pos, .5); p.anim = 'rise'; p.animSpeed = 1; allonge = null; const x = p.pos.x; yield* pendant(.8, k => { p.pos.x = x + 44 * k; }); p.anim = null; p.facing = 'e';
    // un lit de géant : il faut sauter
    const x1 = p.pos.x, saut = P.placeO + 4 - x1; yield* pendant(.42, k => { p.pos.x = x1 + saut * k; p.z = Math.max(0, P.lit.h * (1 - k * k) + 18 * k * (1 - k)); }); p.z = 0; son('land', p.pos, .35); yield .15; p.frozen = occupe = false;
  }

  // ───── la rampe ─────
  function* emmener(v: Watcher): Script { yield* saisir(v); yield* reveil(); }
  /** Pour eux, c'est du feu qu'on agite : il vient voir. */
  function* approcher(v: Watcher): Script {
    const p = w.player; v.state = 'script'; v.cap = p.pos.x < v.pos.x ? Math.PI : 0; v.anim = 'listen'; son('watcher_alert', v.pos, .4, .8); yield 1; v.anim = 'walk'; let pas = 0;
    while (loin(v.pos, p.pos) > BRAS + 4 && !occupe) { const d = loin(v.pos, p.pos), k = 62 * PAS / d; v.cap = Math.atan2(p.pos.y - v.pos.y, p.pos.x - v.pos.x); v.pos.x += (p.pos.x - v.pos.x) * k; v.pos.y += (p.pos.y - v.pos.y) * k; if ((pas += PAS) > .42) { pas = 0; son('watcher_step', v.pos, .8); } yield 0; }
    if (!occupe) yield* emmener(v);
  }
  function rampe(dt: number) {
    const p = w.player, v = barrage!; attente += dt; if (occupe) return;
    if (v.state === 'dort') { if (v.anim === 'salue' && heure.depuis > 4) v.anim = 'penche_ecoute'; /* le long du mur d'en face, on passe entre 18 et 21 */ if (loin(p.pos, v.pos) < 17 || attente > 75) w.run(approcher(v)); }
    // il y en avait un autre, dans le noir
    if (p.pos.x > 948 && v.id === 'barrage') { barrage = geant('bouche', { x: RAMPE_GEO.portail.axe, y: 172 }, Math.PI / 2); w.run(approcher(barrage)); }
  }
  const geant = (id: string, at: Vec2, cap: number): Watcher => { const v: Watcher = { id, pos: { ...at }, facing: Math.cos(cap) < 0 ? -1 : 1, state: 'dort', path: [{ ...at }], speed: 30, hearing: 1, heat: 0, target: null, anim: 'penche_ecoute', animTime: 0, standing: true, cap }; w.watchers.push(v); return v; };

  // ───── la chambre ─────
  /** Il finit de nous border, puis rentre à sa place : trois pas par coup, et entre deux coups plus un geste. Toute la règle est là. */
  function* reveil(): Script {
    const p = w.player; w.watchers.length = 0; barrage = null; w.audio.loop('vent', 'wind', null); entrerNef(); occupe = true; border(true); p.frozen = true; w.post.fade = 1; w.checkpoint('reveil');
    garde.state = 'script'; garde.pos = { x: 130, y: 1509 }; garde.cap = Math.PI; garde.anim = 'penche_ecoute'; heure.marche = true; heure.reste = 3.6;
    yield .9; w.run(w.fade(0, 2)); yield 1.1; son('sheet_on', p.pos, .35); retour = w.run(rentrer()); yield 4.4; yield* debout(1);
  }
  function* rentrer(): Script {
    for (const q of RETOUR) {
      garde.anim = q === RETOUR[0] ? 'penche_ecoute' : 'idle'; yield () => heure.depuis < .1; garde.anim = 'walk'; garde.cap = 0; const de = { ...garde.pos }; let pas = -1;
      yield* pendant(HEURE.couvre - .15, k => { garde.pos.x = de.x + (q.x - de.x) * k; garde.pos.y = de.y + (q.y - de.y) * k; if (Math.floor(k * 2.99) > pas) { pas++; son('watcher_step', garde.pos, .6); } });
    }
    garde.anim = 'idle'; garde.cap = Math.PI; yield 1.4; garde.state = 'dort'; garde.anim = 'dort_debout'; retour = null;
  }
  function prendreCloche() { const p = w.player; w.removeObject(cloche); const h = w.hotspots.find(q => q.id === 'casque'); if (h) h.enabled = false; p.hasHelmet = true; w.flags.dortoir_cloche = 1; }
  /** On la prend ; c'est au joueur de la mettre : le coeur lui montre la touche. */
  function* ramasser(): Script {
    const p = w.player; occupe = p.frozen = true; p.facing = Math.abs(PIED.x - p.pos.x) > 8 ? (PIED.x > p.pos.x ? 'e' : 'w') : PIED.y > p.pos.y ? 's' : 'n'; p.anim = 'pick'; yield .35; son('item_take', PIED); prendreCloche(); yield .35; p.anim = null; p.frozen = occupe = false; w.checkpoint('casque');
  }

  // ───── la nef ─────
  function meubler() {
    if (w.hotspots.length) return; w.hotspots.push({ id: 'porte', x: SEUIL_PORTE.x, y: P.nord + 6, r: 34, enabled: !w.flags.dortoir_porte, hint: true });
    if (!w.player.hasHelmet) { cloche = w.addObject('cloche_petite', { ...PIED, z: 0 }, 0, 0, { pickable: false }).uid; w.hotspots.push({ id: 'casque', ...PIED, r: 26, enabled: true, hint: true }); }
  }
  function entrerNef() {
    ou = 'nef'; meubler(); geants.vider(); geants.leger = 1; geants.ajouter(...LITS.filter(l => l.dort || l.id === 'garde').map(l => ({ id: l.id, ...l.place, cap: l.cote < 0 ? 0 : Math.PI }))); garde = geants.tous.find(v => v.id === 'garde')!;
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
  /** Elle ne cède que sous l'heure : à découvert elle gronde, et retombe. Un appui fait pendant la poussée en vaut une autre, jugée à l'instant où il a été fait. */
  function* pousser(): Script {
    const p = w.player, x0 = p.pos.x, y0 = p.pos.y; let sous: boolean | null = heure.couvert > .1; occupe = p.frozen = true; p.facing = 'n'; yield* pendant(.12, k => { p.pos.x = x0 + (SEUIL_PORTE.x - x0) * k; p.pos.y = y0 + (S.porte!.y - y0) * k; });
    while (sous !== null) {
      const de = porte.crans * 4, cede = sous, encore = (s: number, f: (k: number) => void) => pendant(s, k => { f(k); if (w.input.pressed('use')) sous = heure.couvert > .1; }); sous = null; p.anim = null; yield 0; p.anim = 'push_rotate'; w.ping({ ...SEUIL_PORTE, z: 40 }, .6);
      if (cede) {
        porte.crans++; w.cover(1.1); w.audio.sfx('bronze_push', { ...SEUIL_PORTE, takes: porte.crans < 3 ? [1, 2] : [3] }); w.camera.shake(1, .3); yield* encore(.85, k => { porte.k = de + 4 * k * (2 - k); }); w.burst('dust', { x: SEUIL_PORTE.x, y: P.nord + 4, z: 40 }, 8);
        if (porte.crans >= 3) { ouvrir(); break; }
      } else { w.audio.sfx('gate', { ...SEUIL_PORTE, rate: .62 }); if (geants.debout.length < 3) geants.choc(SEUIL_PORTE, 340, 3); yield* encore(.7, k => { porte.k = de + 1.4 * Math.sin(k * Math.PI); }); }
    }
    p.anim = null; p.frozen = occupe = false;
  }
  function ouvrir() { porte.crans = 3; porte.k = 12; w.flags.dortoir_porte = 1; const i = salle.solids.indexOf(PORTE_CLOSE); if (i >= 0) salle.solids.splice(i, 1); const h = w.hotspots.find(q => q.id === 'porte'); if (h) h.enabled = false; }
  function nef(dt: number) {
    const p = w.player, y = p.pos.y; if (p.hasHelmet) pieges(dt); if (occupe) return;
    // sans sa cloche, on ne sort pas du lit : il nous y remet, et nous la met
    if (!p.hasHelmet) { if (y < 1486 && p.pos.x > 250) w.run(capture(garde)); return; }
    // une étape n'est gagnée que si tout dort derrière nous : on ne traverse pas la nef de main en main
    const rang = PALIERS.filter(q => y < q.y).length - 1; if (rang > palier && geants.calme) { palier = rang; w.checkpoint(PALIERS[palier]!.id); }
    if (!corbeau && y < 1010 && y > 850) { corbeau = true; w.crow(DORTOIR.guet!, { perched: true, z: DORTOIR.guet!.z, seconds: 60 }); }
    if (w.flags.dortoir_porte && y < 168) w.run(passer());
  }

  // ───── le vestiaire ─────
  function* passer(): Script { const p = w.player; occupe = p.frozen = true; p.facing = 'n'; p.anim = 'walk'; const y = p.pos.y; w.run(w.fade(1, .5)); yield* pendant(.6, k => { p.pos.y = y - 12 * k; }); p.anim = null; entrerVestiaire(); placer(S.vestiaire!); w.camera.snap(); w.checkpoint('vestiaire'); w.prepare('fonderie'); yield .5; w.run(w.fade(0, .9)); yield .3; p.frozen = occupe = false; }
  /** De l'autre côté on l'entend encore une fois, mal. Puis plus du tout. */
  function entrerVestiaire() { ou = 'vestiaire'; geants.vider(); geants.leger = 2.2; if (sonneur) w.watchers.splice(w.watchers.indexOf(sonneur), 1); sonneur = null; geants.ajouter(...VEST.places.map(q => ({ id: q.id, x: q.x, y: q.y, cap: q.cote < 0 ? 0 : Math.PI }))); heure.marche = false; heure.depuis = 3; dernier = 2.4; gestes = 0; agite = 0; prevenu = false; jouer('silence', 4); }
  function vestiaire(dt: number) {
    const p = w.player; if (dernier > 0 && (dernier -= dt) <= 0) sonner(.4); if (occupe) return;
    // il ne sonne plus. L'un remue, puis un autre, de plus en plus vite ; à la fin l'un d'eux va voir
    if (dernier <= 0 && heure.depuis > 7.4 && (agite -= dt) <= 0) { agite = Math.max(.6, 1.9 - (heure.depuis - 7.4) * .11); geants.agiter(p.pos); if (heure.depuis > 17 && !geants.debout.length) { const v = geants.tous[gestes++ * 5 % geants.tous.length]!; geants.eveiller(v, { x: VEST.axe, y: VEST.sud - 20 }); } }
    if (p.pos.y < VEST.nord - 2) w.run(sortir());
  }
  function* sortir(): Script { const p = w.player; occupe = p.frozen = true; p.facing = 'n'; p.anim = 'walk'; const y = p.pos.y; w.run(pendant(.9, k => { p.pos.y = y - 16 * k; })); w.goto('fonderie', 'start'); }

  return {
    id: 'dortoir', room: salle, echoes: [voeu(() => w.flags.dortoir_ouie || !w.player.helmet ? 72 : 0, jouer)],
    init(monde, point) {
      w = monde; const p = w.player, f = w.flags; geants = new Dormeurs(w, (a, b) => chambre(a) === chambre(b)); w.unload(true);
      const poser = (l: Pieces) => {
        if (w.level !== this) return; images = l; w.extraSprites.push(porte.s = { frame: l.porte[Math.round(porte.k)]!, ...SPRITES.porte.at }, bourdon = { frame: l.bourdon[4]!, ...SPRITES.bourdon.at }); for (const b of bols) w.extraSprites.push(b.s = { frame: l.gamelle[b.tombe ? 3 : 0]!, x: b.at.x, y: b.at.y }); draper(laine);
      }; void chargerPieces()?.then(poser);
      if (!(point in S) || point === 'start' || point === 'rampe') {
        ou = 'rampe'; p.facing = 'e'; barrage = geant('barrage', S.barrage!, Math.PI); w.audio.loop('vent', 'wind', { x: 760, y: 120, gain: .4 }); heure.marche = true; heure.reste = 4; jouer('silence', .5); return;
      }
      p.hasLantern = false; const i = PALIERS.findIndex(q => q.id === point), dedans = point === 'vestiaire' || point === 'arche'; if (i >= 0 || dedans || ['passage', 'porte', 'chaines', 'rangs', 'sonneur'].includes(point)) f.dortoir_cloche = 1; if (dedans || point === 'passage') f.dortoir_porte = 1;
      if (f.dortoir_porte) ouvrir(); p.hasHelmet = !!f.dortoir_cloche; palier = dedans ? PALIERS.length - 1 : PALIERS.filter(q => S[point]!.y < q.y).length - 1;
      if (dedans) { entrerVestiaire(); return; }
      if (point === 'reveil' || point === 'lit') { p.frozen = true; w.run(reveil()); return; }
      entrerNef(); defaire(); heure.marche = true; p.facing = 'n';
    },
    update(_, dt) {
      t += dt; if (allonge) placer(allonge, w.player.z); envie ||= w.post.fade < .5 && veut(); compter(dt); if (ou === 'rampe') { rampe(dt); return; }
      const v = geants.update(dt, heure.couvert > 0); if (v && !occupe) w.run(capture(v));
      if (ou === 'nef') nef(dt); else vestiaire(dt);
      if (!images) return; const lache = heure.couvert > 0 && ou === 'nef' && porte.crans < 3 ? Math.max(0, Math.sin(t * 46)) * .9 : 0;
      porte.s!.frame = images.porte[borne(Math.round(porte.k + lache), 0, 12)]!; bourdon!.frame = images.bourdon[4 + Math.round(4 * heure.elan * Math.sin(heure.depuis * 3.9))]!;
      // le trait rouge sous le bronze s'élargit quand le coup le fait trembler
      const l = w.lights.find(q => q.id === 'sous_porte'); if (l) l.intensity = .62 + .5 * borne(heure.couvert, 0, 1);
    },
    onUse(_, id) { if (occupe || w.inEcho) return; if (id === 'casque') w.run(ramasser()); if (id === 'porte') w.run(pousser()); },
    /** Notre cloche. Là où l'heure s'est tue, elle la remplace, si elle tombe quand on l'attend. Ailleurs ce n'est qu'un bruit. */
    onBell(_, at) {
      if (w.player.helmet) w.flags.dortoir_ouie = 1; if (ou === 'rampe' || occupe) return; if (ou === 'vestiaire' && dernier <= 0 && heure.depuis >= HEURE.tot) { couvrir(); return; }
      if (heure.couvert > 0) return; if (chambre(at)) { if (garde.state === 'dort') geants.remuer(garde); return; }
      geants.choc(at, 260, prevenu ? 2 : 0); prevenu = true;
    },
    onSignal(_, at) { if (ou === 'rampe' && !occupe && barrage?.state === 'dort' && loin(at, barrage.pos) < 380) w.run(approcher(barrage)); },
    onCaught(_, v) { if (occupe || w.player.frozen) return true; w.run(ou === 'rampe' ? emmener(v) : capture(v)); w.player.frozen = true; return true; },
  };
}
