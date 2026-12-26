/**
 * LES MURS : on rentre, le soleil à la main, par l'autre côté de tout ce qu'on a longé.
 * Points : `start` ; `fosse` (devant le fossé) ; `arche` (les deux mains se tiennent) ; `rue` ; `cour` ; `gradins` ; `ouvert` (la ville a répondu).
 * On ne peut rien y perdre. Les gens croisés plus tôt y sont, ou pas, selon ce que la partie a gardé d'eux ; sans aucune partie, on est quelqu'un que la rue ne connaît pas.
 */
import { setAnim } from '../puppets/index';
import type { DrawSprite, Puppet, SfxId, SfxOpts, Vec2 } from '../core/types';
import type { Level, Script, World } from './api';
import { CADRE, CROISEES, DESSINS, MURS, PLAN as P, hautCamera, nord, type Croisee } from './murs.room';
import { GRILLE, POSE_LOIN, auLoin, fenetre } from './murs.dessins';
import { GROUPES, ImageVille, chargerVille } from './murs.image';
import { Gens } from './murs.gens';
import { Mains } from './murs.mains';
import { pendant } from './seuil.echos';

const G = P.gradins, F = P.fosse, borne = (v: number, a = 0, b = 1) => Math.max(a, Math.min(b, v)), loin = (a: Vec2, b: Vec2) => Math.hypot(a.x - b.x, a.y - b.y);
/** Au-delà, sans la lampe, c'est le noir : il ne s'y risque pas. */
const NOIR = 966;
/** La cheminée de la plus haute maison, un cran devant l'image de la ville. */
const FAITE = { x: 2860, y: 270, z: 270 - 82 };
/** Où le corbeau nous attend, de mur en mur : abscisse, hauteur, trois pas devant le mur (un appui de fenêtre dépasse). Pour la première fois il ne se cache pas. */
const PERCHOIRS = [[176, 106], [475, 151], [644, 139], [1018, 163], [1164, 172], [1420, 163], [1574, 122], [1816, 152], [2100, 183], [2300, 171], [2436, 174], [2560, 130]] as const;
/** De cette abscisse à la suivante, on est à ce point de reprise. */
const ETAPES = [[1190, 'rue'], [1836, 'cour'], [2494, 'gradins']] as const;

export default (): Level => {
  const room = { ...MURS, solids: [...MURS.solids], voids: MURS.voids, spawn: { ...MURS.spawn, ouvert: { x: G.empreintes.x, y: G.empreintes.y } } };
  let w!: World, t = 0, mains: Mains, gens: Gens, ville: ImageVille, grille: DrawSprite, occupe = false, parti = false, ouvert = false, coeur = 0, perche = -1, rails = 6, nonNoir = 0, debout = 0, ferme = false, haute = false, avant = 0, place = 0, vuFosse = false, mere: Puppet | null = null, presse = false, chien: Puppet | null = null;
  interface Volet { c: Croisee; s: DrawSprite | null; etat: 'ouvert' | 'claque' | 'clos' | 'filet' | 'veille' | 'eteint'; dans: number }
  /** La lampe qu'on n'a pas su éteindre, à l'épisode 3 : elle ne se cache pas, elle attend. Notre passage suffit. Si elle dort déjà, il n'y a pas de fenêtre. */
  const SOUFFRANTE = 'e3';
  let volets: Volet[] = [];
  const son = (id: SfxId, at: Vec2, gain = 1, rate = 1, o: SfxOpts = {}) => { w.audio.sfx(id, { x: at.x, y: at.y, gain, rate, ...o }); };
  const oter = (s: DrawSprite | null) => { if (s) w.extraSprites = w.extraSprites.filter(q => q !== s); };
  const dernier = () => ouvert || w.player.pos.x > G.x0 + 60;

  /** Il y va de lui-même, sans se presser. */
  function* aller(x: number, y: number, vite = 46): Script {
    const p = w.player, a = { ...p.pos }, d = loin(a, { x, y }); if (d < 1) return; const sens = Math.abs(x - a.x) > Math.abs(y - a.y) * 1.2 ? (x > a.x ? 'e' : 'w') : y > a.y ? 's' : 'n'; p.facing = sens; p.anim = `walk_${sens}`; yield* pendant(d / vite, k => { p.pos.x = a.x + (x - a.x) * k; p.pos.y = a.y + (y - a.y) * k; }); p.anim = null;
  }

  // ── les fenêtres du chemin : pour la rue, c'est le géant de suie qui revient ──
  function poserVolets() {
    const sf = w.flags.souffrant ?? 0; volets = CROISEES.filter(c => c.x0 > w.player.pos.x + 60 && !(c.id === SOUFFRANTE && sf > 0)).map(c => { const veille = c.id === SOUFFRANTE && sf < 0, s = { frame: veille ? fenetre(c, 1, false) : fenetreDe(c, 1), x: (c.x0 + c.x1) / 2 - .5, y: c.n + 1, z: c.z0 }; w.extraSprites.push(s); return { c, s, etat: veille ? 'veille' : 'ouvert', dans: 0 }; });
  }
  function voletsBouger(dt: number) {
    const x = w.player.pos.x; for (const v of volets) {
      const m = (v.c.x0 + v.c.x1) / 2;
      if (v.etat === 'ouvert' && w.lantern.carried && m - x < 132) { v.etat = 'claque'; v.dans = .06 + .05 * (v.c.x0 % 5); }
      else if (v.etat === 'claque' && (v.dans -= dt) <= 0) { if (v.s!.frame === fenetreDe(v.c, 1)) { v.s!.frame = fenetreDe(v.c, .5); v.dans = .07; } else { oter(v.s); v.s = null; v.etat = 'clos'; son('shutter', { x: m, y: v.c.n }, .75, .92 + .03 * (v.c.x0 % 7)); w.burst('dust', { x: m, y: v.c.n + 3, z: v.c.z0 }, 4); } }
      else if (v.etat === 'veille' && Math.abs(m - x) < 12) { v.etat = 'eteint'; v.s!.frame = fenetre(v.c, 1, false, true); son('blow_out', { x: m, y: v.c.n }, .5, .8); w.burst('pale', { x: m, y: v.c.n + 3, z: v.c.z0 + 12 }, 5); }
      // passé le danger, ceux qui nous avaient ouvert une fois rouvrent d'un doigt
      else if (v.etat === 'clos' && (w.flags.rue ?? 0) > 0 && x - m > 96) { v.etat = 'filet'; v.s = { frame: fenetreDe(v.c, .2), x: m - .5, y: v.c.n + 1, z: v.c.z0 }; w.extraSprites.push(v.s); son('shutter_open', { x: m, y: v.c.n }, .22, 1.1); }
    }
  }
  const images = new Map<string, ReturnType<typeof fenetre>>(), fenetreDe = (c: Croisee, o: number) => { const k = c.id + o; let f = images.get(k); if (!f) images.set(k, f = fenetre(c, o, o === 1)); return f; };

  // ── les dessins : se tenir où quelqu'un s'est tenu ──
  function* seTenir(i: number): Script {
    const q = DESSINS[i]!, p = w.player; occupe = p.frozen = true; try {
      yield* aller(q.x + 1, q.n + 17); p.facing = 'n'; yield .35; son('step_dirt', p.pos, .5, .8); yield 1.1 + i * .12; coeur = Math.min(1.35, coeur + .5); p.anim = 'kneel'; w.audio.sfx('craie'); w.burst('pale', { x: q.x + 12, y: q.n + 7, z: 1 }, 5); yield 1.2; son('rise', p.pos, .5); p.anim = null; yield .2;
    } finally { p.anim = null; p.frozen = occupe = false; }
  }

  // ── la ville ──
  function poserGrille(k: number) { grille.frame = GRILLE[Math.round(k * 4)]!; ville.etat.grille = k; }
  function* fermer(): Script {
    // de proche en proche, du bas de la ville jusqu'en haut
    ferme = true; const e = ville.etat; son('shutters', { x: G.grille.x, y: G.n - 60 }, .9); w.run(pendant(.5, k => poserGrille(k * k))); yield .5; son('grille_claque', { x: G.grille.x, y: G.n }); w.camera.shake(1.2, .16);
    for (let r = 0; r < e.veille.length; r++) { e.veille[r] = 0; if (r % 3 === 1) son('shutter', { x: G.x0 + 60 + r * 40, y: G.n - 20 * r }, .5 - r * .04, 1 + r * .04); yield .11 + r * .015; }
  }
  /** « On est là. » Une fenêtre, dix, mille. Une seule reste noire. */
  function* repondre(): Script {
    const p = w.player, V = ville, part = (w.flags.rue ?? 0) < 0 ? .72 : 1; occupe = p.frozen = true; w.audio.hush?.({ depth: 1, fade: .5, keep: ['corps', 'shutter_open', 'shutter', 'gate', 'crow', 'step_stone', 'breaths_out', 'mille_volets', 'ombres_plongent', 'crow_wings'] }); w.audio.loop('coeur', 'heart', null);
    // le geste finit de retomber, puis rien du tout, assez longtemps pour croire que personne n'est là
    yield () => w.raise < .06; p.facing = 'n'; yield part < 1 ? 4.2 : 3.2; V.heure[0] = V.t; son('shutter_open', { x: 2897, y: G.n - 62 }, .4, 1.05); yield 3.4;
    for (let i = 1; i < 11; i++) { V.heure[i] = V.t; son('shutter_open', { x: G.x0 + 60 + (i * 137) % 380, y: G.n - 60 - (i * 31) % 90 }, .3, .94 + (i * 29 % 16) / 100); yield i < 4 ? .55 - i * .1 : .16; } yield .9;
    // toutes : la vague part doucement, puis plus rien ne la retient
    const n = GROUPES - 11, debut = V.t, dure = part < 1 ? 7.5 : 5.6; for (let i = 0; i < n; i++) if ((i * 61 % 100) / 100 < part) V.heure[11 + i] = debut + dure * (i / n) ** .62;
    w.audio.sfx('mille_volets', { takes: [part < 1 ? 2 : 1] });
    yield* pendant(dure, k => { V.etat.air = k * k * (3 - 2 * k) * (part < 1 ? .72 : 1); }); son('breaths_out', { x: G.grille.x, y: G.n - 60 }, .5); yield 1.6;
    son('gate', { x: G.grille.x, y: G.n }, .9, .8); yield .3; yield* pendant(1.5, k => poserGrille(1 - k * (2 - k))); if (chien) { setAnim(chien, 'dresse_oreilles'); son('dog_bark', { x: chien.x, y: G.n }, .5); }
    // on regarde. Tout en haut, il en manque une ; l'oiseau y va le premier
    yield 2.4; yield* rejoindre(); yield .5; son('crow', { x: FAITE.x, y: 120 }, .16, 1.1); yield 1; ouvrir(); w.checkpoint('ouvert'); w.audio.hush?.(null, 2.5); p.frozen = occupe = false;
  }
  /** Il entre d'où il nous attendait, tout près, et rapetisse au-dessus des toits jusqu'à la cheminée de la maison noire. */
  function* rejoindre(): Script {
    const s: DrawSprite = { frame: auLoin(24, 0), x: 0, y: FAITE.y, z: 0 }, de = { x: G.x0 - 14, z: 128 }; w.crow(null); w.extraSprites.push(s); let coups = 0;
    yield* pendant(3, k => {
      const t = 3 * k, u = 1 - (1 - k) ** 1.7, bat = 1 - Math.max(0, k - .86) / .14, ph = t * (15 - 4 * k); s.frame = auLoin(24 - 18.5 * u, k > .86 ? 1 : Math.sin(ph) * bat); s.x = de.x + (FAITE.x - de.x) * u; s.z = de.z + (FAITE.z + 4 - de.z) * u + 20 * Math.sin(Math.PI * u) + (1 - u) * 2 * Math.cos(ph);
      if (ph > coups * Math.PI * 2 + 1.6) { coups++; if (coups < 6) son('crow_wings', { x: s.x, y: G.n }, .32 * (1 - u)); }
    }); percher(s);
  }
  /** Là-haut, de temps en temps, il tourne la tête. */
  function percher(s: DrawSprite) { Object.assign(s, { ...FAITE, frame: POSE_LOIN[0]! }); if (!w.extraSprites.includes(s)) w.extraSprites.push(s); w.run((function* (): Script { for (let n = 0; ; n++) { yield 1.6 + (n * 7 % 5) * .7; s.frame = POSE_LOIN[n % 2 ? 0 : 1]!; } })()); }
  function ouvrir() { ouvert = true; poserGrille(0); }
  function* partir(): Script { const p = w.player; parti = occupe = p.frozen = true; w.run(w.fade(1, 1.8)); p.facing = 'n'; p.anim = 'walk'; const y = p.pos.y, x = p.pos.x; yield* pendant(1.9, k => { p.pos.x = x + (G.grille.x - x) * Math.min(1, k * 2); p.pos.y = y - 26 * k; }); w.goto('foyer', 'start'); }

  return {
    id: 'murs', room, echoes: [],
    init(monde, point) {
      w = monde; const f = w.flags, p = w.player; void chargerVille(); p.hasLantern = p.hasBell = true; p.hasHelmet = false; Object.assign(w.lantern, { lit: true, carried: true }); w.unload(true); w.ownShadow = 1; w.carriedSun = { radius: 900, color: [1, .8, .5], intensity: 1.2, heights: [10, 18, 46] };
      w.audio.music('silence', 3); coeur = 0; perche = -1; const passe = point !== 'start' && point !== 'fosse', peur = w.grace < -.2 || (f.rue ?? 0) < 0;
      mains = new Mains(w, peur, passe || !!f.murs_pont); gens = new Gens(w, peur); if (passe) f.murs_pont = 1;
      ville = new ImageVille(w); ville.etat.veille.fill(1); vuFosse = point === 'fosse'; place = passe ? 1 + ['arche', 'rue', 'cour', 'gradins', 'ouvert'].indexOf(point) : 0; grille = { frame: GRILLE[0]!, x: G.grille.x, y: G.n + 2, z: 0 }; w.extraSprites.push(grille); poserGrille(0); poserVolets();
      w.hotspots.push(...DESSINS.map((q, i) => ({ id: `pied${i}`, x: q.x + 1, y: q.n + 16, r: 26, enabled: true, hint: i === 0 })));
      if ((f.seuil ?? 0) > 0) mere = w.puppet('mere', { kind: 'mere', x: p.pos.x - 110, screenId: 'place', anim: 'marche', facing: 1, eyes: .5, alpha: 0 });
      if ((f.puits_chien ?? 0) > 0) chien = w.puppet('chien', { kind: 'chien', x: p.pos.x + 40, screenId: 'place', anim: 'trotte', facing: 1, eyes: .8, alpha: 0 });
      if (point === 'gradins' || point === 'ouvert') ferme = true;
      if (point === 'ouvert') { ville.heure.fill(-9, 0, GROUPES); if ((f.rue ?? 0) < 0) for (let i = 0; i < GROUPES - 11; i++) if ((i * 61 % 100) / 100 >= .72) ville.heure[11 + i] = Infinity; ville.etat.air = (f.rue ?? 0) < 0 ? .72 : 1; ville.etat.veille.fill(0); ouvrir(); percher({ frame: POSE_LOIN[0]!, ...FAITE }); }
      else if (point === 'gradins') { ville.etat.veille.fill(0); poserGrille(1); }
      w.camera.bounds = cadre(); w.camera.snap();
    },
    update(_, dt) {
      t += dt; const p = w.player, x = p.pos.x, l = w.lantern, lampe = l.carried ? { x: x + (p.facing === 'w' ? -5 : 5), y: p.pos.y } : { x: l.pos.x, y: l.pos.y };
      if (!parti) w.camera.bounds = cadre();
      // ── le fossé ──
      const ev = mains.update(dt, p.pos); gens.update(dt, lampe, p.pos, mains.spectacle); if (ev === 'prises') { son('belief_lock', { x: mains.mi, y: 230 }, .8); w.input.rumble(.12, .25, 120); } else if (ev === 'lachees') son('belief_break', { x: mains.mi, y: 230 }, .5);
      if (!mains.serrees && mains.tient && !l.carried && x > (F.x0 + F.x1) / 2 + 26) { mains.serrer(); w.flags.murs_pont = 1; son('mains_prises', { x: mains.mi, y: 230 }); w.input.rumble(.3, .4, 260); }
      // les mains sont moins larges que le chemin : qui arrive un peu trop bas est ramené dessus, sans avoir à viser
      const bas0 = nord(700) + P.pont.y1 - 7; if (mains.tient && w.input.move.x && x > F.x0 - 22 && x < F.x1 + 22 && p.pos.y > bas0) p.pos.y = Math.max(bas0, p.pos.y - 74 * dt);
      if (mains.serrees && l.carried && x > F.x1 + 16 && place === 0) { place = 1; w.checkpoint('arche'); }
      // sans la lampe, passé la porte, il n'y a plus de monde : il s'arrête, et se retourne vers elle
      if (!l.carried && !occupe && x > NOIR && lampe.x < NOIR) { p.pos.x = NOIR; p.vel.x = Math.min(0, p.vel.x); if ((nonNoir -= dt) <= 0) { nonNoir = 9; w.run((function* () { p.frozen = occupe = true; p.facing = 'w'; w.camera.focus = { x: (x + lampe.x) / 2, y: hautCamera(x) + 135 }; yield 1.5; w.camera.focus = null; p.frozen = occupe = false; })()); } } else nonNoir = Math.max(0, nonNoir - dt * .5);
      if (!place && !vuFosse && !w.flags.murs_pont && x > 610 && x < F.x0) { vuFosse = true; w.checkpoint('fosse'); }
      for (let i = 0; i < ETAPES.length; i++) if (x > ETAPES[i]![0] && place < i + 2 && l.carried) { place = i + 2; w.checkpoint(ETAPES[i]![1]); }
      voletsBouger(dt);
      // ── ceux qui rentrent avec nous ──
      const bas = (m: Puppet, d: number, vite: number, marche: string, arret: string) => { const s = MURS.screens.find(q => m.x < q.x1 + 8) ?? MURS.screens.at(-1)!; m.screenId = s.id; const e = x + d - m.x, va = Math.abs(e) > (m.anim === marche ? 6 : 26); if (va) { m.x += borne(e, -1, 1) * Math.min(Math.abs(e), vite * dt); m.facing = e > 0 ? 1 : -1; if (m.anim !== marche) setAnim(m, marche); } else if (m.anim !== arret) setAnim(m, arret); m.alpha = borne(m.alpha + (m.x > F.x0 - 14 && m.x < F.x1 + 14 && !mains.serrees ? -dt * 3 : dt * .8)); };
      // elle nous suit depuis la plaine, dix pas derrière, la tête détournée. Au pied de la tour elle ne ralentit plus : elle passe devant, et monte
      if (mere) { presse ||= x > 2330 && mere.x > 2190; if (!presse) bas(mere, -96, 70, 'marche', 'detourne_visage'); else { bas(mere, 400, 118, 'marche', 'marche'); if (mere.x > 2596) { w.removePuppet('mere'); mere = null; } } }
      if (chien && !ouvert) { bas(chien, 44, 92, 'trotte', 'attend_assis'); if (chien.x > 2580) chien.x = 2580; }
      // ── l'oiseau, d'un mur à l'autre ──
      while (!dernier() && perche + 1 < PERCHOIRS.length && x > PERCHOIRS[perche + 1]![0] - 190) { perche++; const [a, z] = PERCHOIRS[perche]!; if (perche + 1 === PERCHOIRS.length || x <= PERCHOIRS[perche + 1]![0] - 190) w.crow({ x: a, y: nord(a) + 3 }, { z, seconds: 1e4 }); }
      // très loin derrière, on pousse quelque chose sur des rails ; et le coeur, de plus en plus près
      if ((rails -= dt) <= 0) { rails = 9 + (t * 7 % 6); if (!occupe && !ouvert && l.carried) son('rails_loin', { x: x - 620, y: p.pos.y }); }
      coeur += ((dernier() ? 1 : borne(x / 2600) * .62) - coeur) * Math.min(1, dt * .5); if (!occupe && !ouvert) w.audio.loop('coeur', 'heart', { gain: .05 + .26 * coeur, rate: .62 + .36 * coeur });
      // ── la ville ──
      const vue = x > G.x0 - 260, force = l.lit && !p.veiled ? borne(1.25 - Math.max(0, G.empreintes.x - lampe.x) / 520, .12, 1) : .1; if (vue) ville.update(dt, lampe.x, l.carried ? w.raise : 0, force * (ville.etat.air > 0 ? 1 - .5 * ville.etat.air : 1));
      // la lampe monte, toutes les ombres de la ville descendent ; elle redescend, elles se relèvent
      const monte = l.carried && l.lit && !p.veiled ? w.raise : 0; if (x > G.x0 + 60 && !haute && monte > .16 && monte > avant) { haute = true; w.audio.sfx('ombres_plongent', { takes: [1] }); } else if (haute && monte < .86 && monte < avant) { haute = false; if (x > G.x0 + 60) w.audio.sfx('ombres_plongent', { takes: [2] }); } avant = monte;
      if (!ferme && x > G.x0 + 104) w.run(fermer());
      if (ferme && !ouvert && !occupe && loin(p.pos, G.empreintes) < 14 && !w.input.move.x && !w.input.move.y) { if ((debout += dt) > .35 && loin(p.pos, G.empreintes) > .8) w.run((function* () { occupe = p.frozen = true; yield* aller(G.empreintes.x, G.empreintes.y, 40); p.facing = 'n'; son('step_stone', p.pos, .5, .7); coeur = 1.25; p.frozen = occupe = false; })()); } else debout = 0;
      if (ouvert && !occupe && !parti && Math.abs(x - G.grille.x) < 24 && p.pos.y < G.n + 17 && w.input.move.y < -.3) w.run(partir());
    },
    onUse(_, id) { if (!occupe && id.startsWith('pied')) w.run(seTenir(+id.slice(4))); },
    onSignal(_, at) { if (ferme && !ouvert && !occupe && loin(at, G.empreintes) < 20) w.run(repondre()); },
  };

  function cadre() { const x = w.player.pos.x; return x > G.x0 + 60 ? CADRE : { x: 0, y: hautCamera(x), w: P.w, h: 270 }; }
};
