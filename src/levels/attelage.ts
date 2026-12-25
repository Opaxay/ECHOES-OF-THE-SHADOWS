/**
 * LE GRAND ÉTEIGNOIR. Solution et vérité du lieu : docs/SPOILERS_HISTOIRE.md, épisode 6, lieu 2. Cotes : attelage.room.ts ; pays : plaine.ts ; la foule : attelage.file.ts ; ceux qui se réveillent : attelage.gardes.ts.
 * Tout découle de trois règles, sans étape ni verrou : un coup fait avancer d'un pas la masse, la file et leurs ombres ; il réveille quelqu'un ; au soleil on ne tient pas plus de SOLEIL secondes.
 */
import type { DrawSprite, RGB, Vec2 } from '../core/types';
import type { Attelage, Level, Script, World } from './api';
import { bricole, ECRASES, gisant, LAMES, LEVIER } from './attelage.dessins';
import { corpsDe, File, SANGLE } from './attelage.file';
import { Gardes } from './attelage.gardes';
import { imageMasse } from './attelage.masse';
import { AIGUILLE, ATTELAGE, BANDE, BUTE, CHEVET, CLOCHE, COULOIR, CRANS, crete, FILE, FOYER, grosseur, homme, LONGE, masse, MAT, ombreFile, PASSAGE, petit, queue, TRANCHES, TRAVERSE, VIEUX } from './attelage.room';
import { air, equipage, soleil, versSoleil } from './plaine';
import { pendant } from './seuil.echos';

const BLANC: RGB = [.93, .87, .76], NOIR: RGB = [0, 0, 0];
/** Moins que sur la route : il a grossi. À la course, 207 px ; de la masse à la file il y en a 270. */
const SOLEIL = 2.3;
/** Un pas : les chaînes se tendent (0,35), puis la masse glisse. */
const PAS_S = 1.7;
/** Ce qu'il reste à faire à son chevet. */
type Veille = 'non' | 'sonne' | 'frappe' | 'leve' | 'finie';
const borne = (v: number, a = 0, b = 1) => Math.max(a, Math.min(b, v)), lisse = (k: number) => k * k * (3 - 2 * k), loin = (a: Vec2, b: Vec2) => Math.hypot(a.x - b.x, a.y - b.y);

export default function attelage(): Level {
  const bande = { ...ATTELAGE.frames![0]!, bounds: { ...ATTELAGE.frames![0]!.bounds! } }, room = { ...ATTELAGE, art: { ...ATTELAGE.art, layers: ATTELAGE.art.layers!.map(l => ({ ...l })) }, solids: [...ATTELAGE.solids], spawn: { ...ATTELAGE.spawn }, frames: [bande, ...ATTELAGE.frames!.slice(1)] }, rang = room.art.layers[2]!;
  let w!: World, m!: Attelage, file!: File, gardes!: Gardes, sprite!: DrawSprite, levier!: DrawSprite, lames!: DrawSprite, place!: DrawSprite, vides: DrawSprite[] = [], choses: DrawSprite[] = [], lui: { corps: DrawSprite; cloche: DrawSprite; vues: NonNullable<ReturnType<typeof gisant>> } | null = null;
  let t = 0, n = FILE.sures as number, sursaut = 0, eclat = 9, occupe = false, sorti = false, cote = 0, longe = -9, salut = 0, veille: Veille = 'non', coups = 0, leves = 0, leva = false, voile = 0, attente = 0, debut = 0, frappe = false, haute = false, zone = 'start', souffle = 6, blanc = false;

  const son = (id: Parameters<World['audio']['sfx']>[0], at: Vec2, gain = 1, rate = 1) => { w.audio.sfx(id, { x: at.x, y: at.y, gain, rate }); };
  const dx = () => m.at.x - masse(0).x, bute = () => m.index === BUTE && !w.flags.at_aig, bout = () => m.index >= CRANS;

  // ───── les reprises : toujours à l'ombre de la masse ou de la file, où qu'elles en soient ─────
  function replacer() {
    const c = masse(w.flags.at_cran ?? 0), pente = (c.x - FOYER.x) / (c.y - FOYER.y); room.spawn.masse = { x: c.x + 58 * pente, y: 266 };
    const q = queue(w.flags.at_cran ?? 0); room.spawn.file = { x: q + borne(w.flags.at_ou ?? 60, 40, 600), y: 276 }; room.spawn.tete = { x: homme(w.flags.at_cran ?? 0, FILE.sures - 1).x - 88, y: 290 };
  }
  function reprise(id: string) { const p = w.player.pos; zone = id; w.flags.at_ou = Math.round(p.x - queue(m.index)); replacer(); w.checkpoint(id); }
  /** Là où l'on se tient, à l'ombre : ce que la partie gardera. */
  const ici = () => { const p = w.player.pos, q = queue(m.index); return p.y > 340 && !m.index ? 'start' : p.x > q - 20 && p.y < 340 ? 'file' : 'masse'; };

  // ───── un pas ─────
  function tendre() {
    const libre = !m.held && !bout(), pos = w.player.pos; file.tous(libre ? 'tire' : 'force'); sursaut = 0; son('chain', { x: borne(pos.x, m.at.x + 90, m.at.x + 900), y: 206 }, 1, .72); son('rope', { x: borne(pos.x, queue(m.index), m.at.x + 900), y: 206 }, .7, .6);
  }
  function glisser() { son('bronze_slide', m.at, 1, .7); son('beam', m.at, .8, .55); w.camera.shake(1.6, PAS_S); w.input.rumble(.35, 0, 900); }
  function arreter(i: number) {
    w.flags.at_cran = i; son('gate', m.at, .8, .6); if (loin(m.at, w.player.pos) < 380) w.camera.shake(3, .3); for (let k = -4; k <= 4; k++) w.burst('dust', { x: m.at.x + k * 22, y: m.at.y + 2, z: 2 }, 2); ecraser(); if (w.shade(w.player.pos) > .9) reprise(ici()); else replacer();
  }
  /** Rien ne bouge. Si c'est l'aiguille, la tringle en tremble jusqu'au levier. */
  function* buter(): Script {
    son('iron_bend', { x: m.at.x + 92, y: 206 }, 1, .7); w.camera.shake(2, .9); if (!bute()) return;
    yield* pendant(.9, k => { const x = AIGUILLE.x + 26 + (AIGUILLE.levier.x - AIGUILLE.x - 26) * k; if (Math.random() < .55) w.burst('spark', { x, y: AIGUILLE.tringle, z: 4 }, 1); }); son('iron_bend', AIGUILLE.levier, .7, 1.4); yield* pendant(.5, k => { levier.x = AIGUILLE.levier.x + Math.sin(k * 40) * 1.6 * (1 - k); }); levier.x = AIGUILLE.levier.x;
  }
  function* sonner(ou: Vec2): Script {
    if (!w.flags.at_vu) { w.flags.at_vu = 1; const p = w.player.pos; if (p.x < m.at.x + 240) { w.camera.focus = { x: p.x + 172, y: BANDE.vue + 135 }; yield 3; w.camera.focus = null; } } else yield PAS_S + .4;
    yield () => !m.moving; if (veille === 'non') gardes.reveiller(ou);
  }
  /** La première fois qu'on arrive à ses pieds : la vue recule jusqu'à la voir entière. Le joueur garde la main ; s'il s'éloigne ou s'il sonne, on revient à lui. */
  function* grandeur(): Script {
    yield () => w.player.pos.y < 276 || m.moving; if (m.moving) return; const de = { ...w.player.pos }; bande.bounds.y = -26; w.camera.focus = { x: m.at.x + 26, y: 109 }; const fin = t + 5.2; haute = true; yield () => t > fin || m.moving || (t > fin - 2.6 && loin(w.player.pos, de) > 34); haute = false; w.camera.focus = null;
  }
  const ecraser = () => { ECRASES.forEach((e, i) => { const s = choses[i]!, plat = m.index >= e.cran; if (plat && s.frame !== e.plat) { s.frame = e.plat; if (t > .5) { son('crumple', { x: e.x, y: 206 }, .9, .8); w.burst('dust', { x: e.x, y: 208, z: 3 }, 8); } } }); };

  // ───── l'aiguille ─────
  function* basculer(): Script {
    const p = w.player, a = AIGUILLE.levier; occupe = p.frozen = true; p.facing = 'n'; const x0 = p.pos.x, y0 = p.pos.y; p.anim = 'push_rotate'; yield* pendant(.22, k => { p.pos.x = x0 + (borne(x0, a.x - 12, a.x + 12) - x0) * k; p.pos.y = y0 + (a.y + 13 - y0) * k; });
    son('iron_bend', a, .8, 1.1); yield* pendant(.5, k => { levier.frame = LEVIER[Math.min(4, Math.floor(lisse(k) * 5))]!; }); w.flags.at_aig = 1; son('gate', a, .9, 1.2); w.noise(a, 190); poserAiguille(); w.burst('dust', { x: AIGUILLE.x + 20, y: 207, z: 2 }, 6); yield .16; p.anim = null; p.frozen = occupe = false; if (w.shade(p.pos) > .9) reprise(ici());
  }
  const poserAiguille = () => { const f = w.flags.at_aig ? 1 : 0; levier.frame = LEVIER[f * 4]!; lames.frame = LAMES[f]!; w.hotspots.find(h => h.id === 'levier')!.enabled = !f; m.held = bute(); };

  // ───── lui ─────
  function* rouler(): Script {
    const p = w.player, c = lui!.cloche, i = (w.flags.at_roule ?? 0) + 1, { de, a } = CLOCHE, u0 = (i - 1) / 3, u1 = i / 3, h = w.hotspots.find(q => q.id === 'cloche')!; occupe = p.frozen = true; h.enabled = false; p.facing = p.pos.x < c.x ? 'e' : 'w'; p.anim = 'push_rotate'; yield .18; son('bronze_push', c, .55, 1.5);
    yield* pendant(.75, k => { const u = u0 + (u1 - u0) * (1 - (1 - k) ** 2); poserCloche(u); }); w.flags.at_roule = i; p.anim = null; if (i === 3) { son('watcher_toll', c, .7, 1.25); w.burst('dust', { x: c.x, y: c.y + 1, z: 2 }, 5); if (w.shade(p.pos) > .9) reprise('tete'); } else h.enabled = true; p.frozen = occupe = false;
  }
  function poserCloche(u: number) { const c = lui!.cloche, { de, a } = CLOCHE, v = lui!.vues; c.x = de.x + (a.x - de.x) * u; c.y = de.y + (a.y - de.y) * u; const h = w.hotspots.find(q => q.id === 'cloche')!; h.x = c.x; h.y = c.y + 2; c.frame = u >= 1 ? v.debout : v.roule[((-Math.floor(u * v.roule.length * .8) % v.roule.length) + v.roule.length + 2) % v.roule.length]!; }
  const auChevet = () => loin(w.player.pos, CHEVET) < CHEVET.r && bout();
  /** Un coup sur la traverse, tant qu'on frappe. */
  function* toc(): Script {
    const p = w.player; frappe = p.frozen = true; let premier = true; const x0 = p.pos.x, y0 = p.pos.y, vx = borne(x0, TRAVERSE.x - 14, TRAVERSE.x + 14), vy = TRAVERSE.y + 13; p.facing = 'n';
    for (;;) {
      if (!premier) attente--; p.anim = null; yield 0; p.anim = 'knock'; if (premier) yield* pendant(.2, k => { p.pos.x = x0 + (vx - x0) * k; p.pos.y = y0 + (vy - y0) * k; }); else yield .13; premier = false; son('knock', TRAVERSE, 1, .8); w.camera.shake(.5, .08); w.call('knock'); if (veille === 'sonne' && ++coups >= 3) { veille = 'frappe'; leves = 0; leva = w.raise > .3; }
      yield .13; const fin = t + .1; yield () => attente > 0 || t >= fin; if (attente <= 0 && !w.input.pressed('use')) break;
    }
    p.anim = null; frappe = false; if (!occupe) p.frozen = false;
  }
  /** Quelqu'un sonne l'adieu. Tous l'entendent, et plus personne ne tire. */
  function adieu() { veille = 'sonne'; coups = leves = voile = 0; gardes.rappeler(); w.audio.music('silence', 1.5); w.audio.hush?.({ depth: .8, fade: 1.6, keep: ['corps', 'knock', 'bells_down', 'lantern_raise', 'lantern_veil', 'bell'] }); w.run((function* (): Script { yield .9; if (loin(w.player.pos, CHEVET) < 130) son('bells_down', { x: VIEUX.x - 160, y: 206 }, .5, .8); })()); }
  function renoncer() { if (veille === 'non' || veille === 'finie') return; veille = 'non'; w.audio.hush?.(null, 2); w.audio.music('attelage', 4); }
  function veiller(dt: number) {
    if (veille === 'non' || veille === 'finie') return; if (loin(w.player.pos, CHEVET) > 130) return renoncer(); const p = w.player;
    if (veille === 'frappe') { const haut = leva ? w.raise > .35 : w.raise > .75; if (haut && !leva && w.lantern.lit) leves++; leva = haut; if (leves >= 2) { veille = 'leve'; voile = 0; } }
    else if (veille === 'leve') { voile = p.veiled ? voile + dt : 0; if (voile > .7 && auChevet()) { veille = 'finie'; w.run(partir()); } }
  }
  /** Les mille. */
  function* partir(): Script {
    const p = w.player, l = lui!; occupe = p.frozen = true; w.flags.vieil_eteigneur = 1; w.weigh(.35); yield 1.2; const v = l.vues.corps; if (v.length > 1) yield* pendant(3, k => { l.corps.frame = v[Math.min(v.length - 1, 1 + Math.floor(k * (v.length - 1)))]!; }); else yield 1; w.burst('ash', { x: VIEUX.x, y: VIEUX.y - 2, z: 8 }, 10); yield .8;
    w.camera.focus = { x: 1550, y: BANDE.vue + 135 }; yield 1; for (const h of file.hommes) if (!h.parti) file.joue(h, 'incline', .04 * (FILE.n - h.i)); son('bells_down', { x: VIEUX.x - 160, y: 206 }, 1, .7); yield .7; salut = 1; yield 5.4; w.sketch('mille_inclines'); w.camera.focus = null; p.frozen = occupe = false; reprise('tete');
  }

  // ───── partir ─────
  function* sortir(): Script {
    const p = w.player; sorti = p.frozen = true; if (!w.flags.vieil_eteigneur) { w.flags.vieil_eteigneur = -1; w.weigh(-.25); yield 1.4; } w.post.fadeColor = BLANC; w.audio.hush?.(null, 2); yield* w.fade(1, 1.6); w.goto('fenetre', 'start');
  }

  function regarder(dt: number) {
    const p = w.player.pos, x = p.x, k = grosseur(x); Object.assign(w.ambience, air(k)); w.ambience.disc = soleil(k); w.ambience.sunDir = versSoleil(FOYER, p); w.warm = w.player.helmet ? { pos: { x, y: crete(x) - 2, z: 30 }, r: 22 + 12 * k, k: .8 } : null;
    // d'en bas, on lève les yeux jusqu'au sommet ; en approchant, il sort de l'image
    const haut = Math.round(BANDE.vue * lisse(borne((372 - p.y) / 86))) * (x < COULOIR.w ? 1 : 0) + (x < COULOIR.w ? 0 : BANDE.vue); if (haute) { bande.bounds.y = -26; bande.bounds.h = BANDE.vue + 306; } else { bande.bounds.y = haut; bande.bounds.h = BANDE.vue + 280 - haut; }
    // le rang d'après la crête : une bande par pose, et le même pas que les nôtres
    const e = m.effort, pose = salut > .5 ? 5 : e > .62 ? 4 : e > .12 ? 3 : [0, 1, 2, 1][Math.floor(t / 1.3) % 4]!; rang.y = -270 * pose; rang.x = Math.round(-360 + dx() * .69); if (sursaut > .1 && !m.moving) rang.y = -270 * 3;
    void dt;
  }

  return {
    id: 'attelage', room, echoes: [],
    init(world, point) {
      w = world; const p = w.player, f = w.flags, set = corpsDe(w); p.hasLantern = p.hasBell = p.hasHelmet = true; w.unload(true); w.sunHurts = SOLEIL; w.ownShadow = 1; w.crew = equipage(w); if (point === 'start') { w.post.fadeColor = BLANC; blanc = true; } zone = point;
      n = (f.fonderie ?? 0) > 0 ? FILE.n : FILE.sures; const au = f.at_cran ?? 0; replacer(); if (point !== 'start') p.pos = { ...(room.spawn[point] ?? room.spawn.masse!) }; p.facing = 'n';
      m = w.attelage({ id: 'masse', from: au, stops: Array.from({ length: CRANS + 1 }, (_, i) => masse(i)), blocks: TRANCHES, solid: false, seconds: PAS_S, bell: false, onStrain: tendre, onMove: glisser, onStop: i => { arreter(i); m.held = bute(); }, onHeld: () => { w.run(buter()); } });
      sprite = { frame: imageMasse(), ...masse(au) }; choses = ECRASES.map(e => ({ frame: au >= e.cran ? e.plat : e.debout, x: e.x, y: 208 }));
      levier = { frame: LEVIER[0]!, x: AIGUILLE.levier.x, y: AIGUILLE.levier.y }; lames = { frame: LAMES[0]!, x: AIGUILLE.x - 4, y: 207 }; w.extraSprites.push(lames, sprite, ...choses, levier); file = new File(w, set, dx()); gardes = new Gardes(w, file);
      const b = set?.bricole_petite?.frames[0] ?? bricole(true), g = set?.bricole_vide?.frames[0] ?? bricole(false); place = { frame: b, ...petit(au) }; vides = file.hommes.map(h => ({ frame: g, ...file.place(h.i), alpha: 0 })); w.extraSprites.push(place, ...vides); for (const h of file.hommes) if (h.i >= n) h.parti = true;
      w.hotspots.push({ id: 'levier', x: AIGUILLE.levier.x, y: AIGUILLE.levier.y + 4, r: 20, enabled: true }, { id: 'cloche', ...CLOCHE.de, r: 20, enabled: (f.at_roule ?? 0) < 3 }, { id: 'bois', x: TRAVERSE.x, y: TRAVERSE.y + 6, r: 22, enabled: true });
      const vues = gisant(set) ?? { corps: [sprite.frame], roule: [sprite.frame], debout: sprite.frame }; lui = { vues, corps: { frame: f.vieil_eteigneur === 1 ? vues.corps[vues.corps.length - 1]! : vues.corps[0]!, x: VIEUX.x, y: VIEUX.y }, cloche: { frame: vues.debout, x: 0, y: 0 } }; if (set) w.extraSprites.push(lui.corps, lui.cloche); poserCloche((f.at_roule ?? 0) / 3);
      if (f.vieil_eteigneur === 1) { veille = 'finie'; salut = 1; for (const h of file.hommes) { h.pose = 'incline'; h.t = 9; } } poserAiguille(); cote = Math.sign(p.pos.x - LONGE[2]!.x); w.audio.music(veille === 'finie' ? 'silence' : 'attelage', 4); w.audio.loop('vent', 'wind', { gain: .3 }); if (!f.at_perche) w.crow({ x: MAT.x, y: MAT.y }, { z: MAT.h, perched: true, seconds: 90 });
      this.update(w, 0);
    },
    update(_, dt) {
      t += dt; const p = w.player, q = p.pos; if (blanc && w.post.fade <= 0) { blanc = false; w.post.fadeColor = NOIR; } if (frappe && w.input.pressed('use') && attente < 4 && t - debut > .03) attente++;
      m.held = bute(); sprite.x = m.at.x + (m.effort > .3 && (m.held || bout()) ? Math.round(Math.sin(t * 60) * .6) : 0); sprite.y = m.at.y; sursaut = Math.max(0, sursaut - dt); file.update(dt, Math.max(m.effort, sursaut * .6), dx()); w.setBlock('file', ombreFile(dx(), n)); gardes.update(dt); place.x = petit(0).x + dx(); place.y = petit(0).y;
      vides.forEach((s, i) => { const h = file.hommes[i]!, a = file.attache(i); s.x = a.x; s.y = a.y; s.alpha = h.parti || (h.pose === 'detele' && h.t > SANGLE.lache) || (h.pose === 'rattele' && h.t < SANGLE.prend) ? 1 : 0; }); regarder(dt); veiller(dt);
      // en haut pour la première fois : personne ne tire. Une écaille tombe du sommet, le bronze tinte à peine, et mille chaînes se tendent
      if (!w.flags.at_vu && q.y < 340 && !p.frozen && (eclat -= dt) <= 0) { eclat = 15; w.run((function* (): Script { const x = m.at.x + 34; yield* pendant(.75, k => { w.burst('ash', { x: x + 34 * k, y: 208, z: 190 - 172 * k * k }, 1); }); son('touch', { x, y: 206 }, .9, 1.5); son('watcher_toll', { x, y: 206 }, .5, 1.7); w.ping({ x, y: 208, z: 18 }, .5); if (m.moving) return; yield .15; file.tous('force', .3); son('chain', { x: x + 90, y: 206 }, .6, .8); yield* pendant(1.1, k => { sursaut = Math.sin(Math.PI * k) * .9; }); })()); }
      if (zone === 'start' && q.y < 300 && !p.frozen) { reprise('masse'); if (!w.flags.at_vu) w.run(grandeur()); } if (zone === 'masse' && q.x > queue(m.index) + 26 && w.shade(q) > .95 && !p.frozen) reprise('file');
      // sa longe est en travers : on marche dessus, il le sent
      const c = Math.sign(q.x - LONGE.reduce((a, b) => (Math.abs(b.y - q.y) < Math.abs(a.y - q.y) ? b : a)).x); if (c && cote && c !== cote && t - longe > 2.4) { longe = t; son('rope', VIEUX, .8, .9); if (lui && w.flags.vieil_eteigneur !== 1) { const l = lui.corps; w.run((function* (): Script { yield* pendant(.5, k => { l.x = VIEUX.x - 1.5 * Math.sin(Math.PI * k); }); l.x = VIEUX.x; })()); } } if (c) cote = c;
      if ((souffle -= dt) <= 0) { souffle = 11 + 7 * Math.random(); if (q.x > queue(m.index) && veille === 'non' && !p.frozen) son('breath_giant', { x: q.x + (Math.random() - .5) * 200, y: 206 }, .5, .9); }
      if (!sorti && !p.frozen && Math.abs(q.x - PASSAGE.x) < PASSAGE.l + 4 && q.y < crete(q.x) + 3) w.run(sortir());
    },
    onCall(_, how, at) { if (how !== 'bell' || veille === 'finie') return; if (auChevet() && (w.flags.at_roule ?? 0) >= 3) return adieu(); renoncer(); m.pull(); w.run(sonner(at)); },
    onUse(_, id) { if (occupe) return; if (id === 'levier') w.run(basculer()); else if (id === 'cloche') w.run(rouler()); else if (id === 'bois') { attente = 0; debut = t; w.run(toc()); } },
    onSnuffed() { if (w.shade(w.player.pos) < .95) { replacer(); w.player.pos = { ...room.spawn[zone]! }; } },
  };
}
