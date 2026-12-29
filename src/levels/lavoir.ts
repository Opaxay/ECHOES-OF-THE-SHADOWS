/**
 * LE LAVOIR : la mise en scène. Le décor et ses coordonnées sont dans lavoir.room.ts.
 *
 *   silence, draps  ->  le géant agenouillé, de loin  ->  il se lève, tue un feu, s'incline (la leçon)
 *   deux souvenirs : ce que les gisants désirent, ce qu'ils redoutent
 *   le pont : chaise + lanterne basse ; des gisants éveillés par la coupe y croient ; B1 occupe le veilleur
 *   la roue : la vraie passerelle, à grand bruit
 *   la herse : des mains retiennent la chaîne ; elles lâchent pour boire, ou de terreur
 *
 * Le coeur n'enregistre que le sac et les drapeaux : tout ce que le joueur a posé est donc noté dans les drapeaux à chaque point de passage.
 */
import type { DrawSprite, Flip, Frame, ItemId, Light, MusicId, PlacedObject, Puppet, Rect, RoomDef, SfxId, Vec2 } from '../core/types';
import { MONTEE } from '../art/stride';
import { CONTACT, PUPPET_ANIMS, setAnim } from '../puppets/index';
import type { EchoScene, Level, Script, Watcher, World } from './api';
import { LAVOIR, LAVOIR_GEO as G, LAVOIR_SPRITES as SPRITES } from './lavoir.room';
import { Offres } from './lavoir.presque';
import { Silences } from './lavoir.silences';
import { pushOut, smooth } from '../world/geom';
import type { CharSet } from '../art/chars';

const S = LAVOIR.spawn as Record<string, Vec2>, STEP = 1 / 60;
const spot = (id: string): Vec2 => ({ ...S[id]! });
/** couloir à franchir, d'une berge à l'autre ; et ce qui porte, qui mord un peu sur les deux berges */
const BRIDGE: Rect = { x: G.canal.x0, y: 282, w: G.canal.x1 - G.canal.x0, h: 32 }, LANE: Rect = { ...BRIDGE, x: BRIDGE.x - 10, w: BRIDGE.w + 20 };
const LINEN: Rect = { x: 347, y: 16, w: 112, h: 69 }, CHAIN_WALL: Rect = { x: 738, y: 10, w: 166, h: 116 };
const CHAIN: Vec2 = { x: G.chain.x, y: G.wallY + 4 };
/** Coupe que des mains peuvent prendre : ni un dé, ni une cuve ; juste contre eux, sans les recouvrir (bord droit). Cloche qui fait lâcher : son sommet passe leurs têtes.
 * On juge ce sommet et non sa hauteur visible : l'ombre de la pierre lui mange le pied, plus ou moins selon la lampe. */
const CUP = { min: 28, max: 66, edge0: 832, edge1: 880, foot: 46, hold: 1.6 }, BELL = { top: 50, hold: .9 };
/** Il s'arrête longuement à chaque point : peu de points, aux endroits d'où il « écoute » le lieu. */
/** à combien de nous il passe quand il ne nous voit pas, px */
const LARGE = 18;
const HEAT = 150, ROUND = ['ronde0', 'ronde2', 'ronde3', 'ronde8', 'ronde23', 'ronde14', 'ronde17', 'ronde19', 'ronde22', 'ronde24', 'ronde25'].map(spot);
/**
 * Ce qu'on tient commence à répondre : il finit d'abord ce qu'il fait, et ne sent les flammes qu'ensuite. `dure`, s ; `recharge` : ce qu'il en regagne par seconde quand rien ne répond ; `pres` : à cette distance, px, il a déjà senti.
 * Seulement pendant sa ronde : une fois en route, rien ne le retient.
 */
const REPIT = { dure: 14, recharge: .4, pres: 120 } as const;
/** Les traces rondes usées dans les deux pierres à battre (tools/rooms/lavoir.ts, `beatingStone`) : leur axe ; à combien de px le seau y retombe. */
const TRACE = { x: [402, 832], r: 7 } as const;
/** Son travail au chevet du lit vide (images : tools/chars/veilleur_veille.ts), s : ce qu'il fait entendre, quand la flamme meurt, l'instant après lequel il ne se laisse plus déranger avant la fin ; `presse` : de combien il se hâte si on l'appelle. */
const CHEVET = { ...G.chevet, dure: 8.8, eteint: 4.85, laisse: 5.25, quitte: 2.2, presse: .25, pas: 28, sons: [[1.36, 'step_cloth', .6, .75], [2.4, 'step_cloth', .4, .62], [4.85, 'lantern_snuff', .6, .8], [6.95, 'bell_cracked', .85, .56]] as const };
/**
 * L'ombre va d'une rive à l'autre et personne n'y croit : ce que font alors ceux du drap, s (geste `cherche`). La main se tend vers l'eau, puis vers la place vide entre eux deux, et retombe ; l'ombre vit et meurt avec elle.
 * `vide` : ils regardent cette place ; `lache` : la main s'abat ; `repos` : avant qu'ils essaient encore, et de combien ils se lassent.
 */
const QUETE = { monte: 1.3, vide: 2.3, lache: 3.75, fin: 5.8, repos: 3, lasse: 2, retard: .3 } as const;
/** L'image qui tient ensemble le drap et l'eau, sans perdre le héros ; `voile` : ce que le reste s'assombrit. */
const ENSEMBLE = { x: 466, y: 238, voile: .42, bord: .35 } as const;
/** Ils ont la coupe : ils la regardent, puis ils se tournent vers l'eau, s. */
const BU = { coupe: 1.7, eau: 5.2 } as const;
/** Un souvenir se joue, puis le temps d'en revenir, s : il s'arrête à `loin` px de nous, écoute, et rentre chez lui. */
const RECUEILLI = { apres: 7, pris: 3, loin: 96 } as const;
/** Reprises : ce qui est déjà acquis quand on se réveille là. */
const ORDER = ['start', 'draps', 'berge_est', 'passerelle', 'herse'];

// ───────────── images animées du décor ─────────────
type Piece = keyof typeof SPRITES;
/** Hors navigateur (tests), le lieu se joue sans ces images. */
async function strip(id: Piece): Promise<Frame[]> {
  const q = SPRITES[id];
  const [albedo, geo, mat] = await Promise.all((['albedo', 'geo', 'mat'] as const).map(async part => {
    const r = await fetch(`${import.meta.env.BASE_URL}${q.file}.${part}.png`); if (!r.ok) throw new Error(`Image introuvable : ${q.file}`);
    const b = await createImageBitmap(await r.blob(), { premultiplyAlpha: 'none', colorSpaceConversion: 'none' }), c = new OffscreenCanvas(b.width, b.height).getContext('2d', { willReadFrequently: true })!; c.drawImage(b, 0, 0); b.close(); return c;
  }));
  const cut = (c: OffscreenCanvasRenderingContext2D, i: number) => ({ w: q.w, h: q.h, data: c.getImageData(i * q.w, 0, q.w, q.h).data });
  return Array.from({ length: q.frames }, (_, i) => ({ surface: { albedo: cut(albedo!, i), geo: cut(geo!, i), mat: cut(mat!, i) }, ax: q.ax, ay: q.ay }));
}

// ───────────── objets posés, gardés d'une reprise à l'autre ─────────────
const KEEP: ItemId[] = ['chaise', 'seau', 'chandelier', 'balle', 'manteau', 'cerfvolant', 'branche', 'cage', 'pot', 'bois_cerf'];
const slot = (m: ItemId) => 'lavoir_pose_' + m;
const pack = (o: PlacedObject) => 1 + Math.round(o.pos.x) + Math.round(o.pos.y) * 2048 + Math.round(o.pos.z) * 2 ** 21 + o.yaw * 2 ** 28 + o.flip * 2 ** 32;
const unpack = (v: number) => { const n = v - 1; return { x: n % 2048, y: Math.floor(n / 2048) % 1024, z: Math.floor(n / 2 ** 21) % 128, yaw: Math.floor(n / 2 ** 28) % 16, flip: Math.floor(n / 2 ** 32) as Flip }; };
function note(w: World) { for (const m of KEEP) { const o = w.objects.find(q => q.model === m); if (o) w.flags[slot(m)] = pack(o); else delete w.flags[slot(m)]; } }

// ───────────── gestes communs ─────────────
const act = (p: Puppet, anim: string, from = 0) => { if (p.anim !== anim) { p.anim = anim; p.animTime = from; } };
const rampe = (a: number, b: number, t: number) => smooth((t - a) / (b - a));
const ease = (v: number, to: number, perSecond: number, dt: number) => (v < to ? Math.min(to, v + perSecond * dt) : Math.max(to, v - perSecond * dt));
function* each(seconds: number, f: (k: number) => void): Script { for (let t = 0; t < seconds; t += STEP) { f(t / seconds); yield 0; } f(1); }
/** Marche au pas de l'animation : les pieds ne glissent pas. Il part du bon pied pour arriver sur un talon, les deux pieds au sol : l'arrêt ne traîne rien. */
function* stroll(p: Puppet, anim: string, to: number): Script {
  const m = PUPPET_ANIMS[p.kind][anim]!, v = (m.vitesse ?? 20) * (p.allure ?? 1); if (p.anim !== anim || p.alpha < .02) { p.anim = anim; p.animTime = m.duree - (Math.abs(to - p.x) / (m.vitesse ?? 20)) % m.duree; } p.facing = to < p.x ? -1 : 1;
  while (Math.abs(to - p.x) > v * STEP) { p.x += p.facing * v * STEP; yield 0; } p.x = to;
}
/** Il arrive de derrière le bord de son écran, il s'en va derrière : on ne le voit ni naître ni s'effacer. */
function* enter(p: Puppet, anim: string, to: number): Script { const walk = stroll(p, anim, to); walk.next(); p.alpha = 1; yield 0; yield* walk; }
function* leave(p: Puppet, anim: string, to: number): Script { yield* stroll(p, anim, to); p.alpha = 0; }
/** Le héros marche vers le fond ou vers nous, mené par une scène : ses pas s'entendent comme les autres. */
function* pace(w: World, v: number, to: number): Script {
  const p = w.player; for (let gone = 12; (to - p.pos.y) * v > 0; gone += Math.abs(v) * STEP) { if (gone > 13) { gone = 0; w.audio.sfx('step_stone', { ...p.pos, gain: .6 }); } p.pos.y += v * STEP; yield 0; }
}
const show = (p: Puppet, to: number, seconds: number): Script => { const from = p.alpha; return each(seconds, k => { p.alpha = from + (to - from) * k; }); };
/** Le regard accompagne le souvenir, et revient au héros même si on l'arrache à la scène. */
function* framed(w: World, at: Vec2, scene: () => Script): Script { w.camera.focus = at; try { yield* scene(); } finally { w.camera.focus = null; } }

// ───────────── souvenirs ─────────────
/** Ce qu'ils désirent. Il n'y a qu'une coupe, et deux bouches. */
const THIRST: EchoScene = {
  id: 'lavoir_soif', at: { x: 236, y: 330 }, r: 134, revoir: 44, gravure: { x: 178, y: 364 + G.pillarR, z: 56 }, sketches: ['laveuses'],
  *play(w) {
    const on = 'drap_sud', z = 18, y = 364;
    yield* framed(w, { x: 253, y: 306 }, function* () {
      const near = w.puppet('soif_a', { kind: 'gisant', x: 233, z, screenId: on, facing: 1, anim: 'respire', alpha: 0 }), far = w.puppet('soif_b', { kind: 'gisant', x: 283, z, screenId: on, facing: -1, anim: 'respire', alpha: 0, animTime: 4 });
      const nurse = w.puppet('soif_l', { kind: 'laveuse', x: 186, z, screenId: on, facing: 1, anim: 'porte_eau', alpha: 0 }); // hors du drap : elle y entre en marchant
      w.run(show(near, 1, .8)); w.run(show(far, 1, .8)); w.audio.sfx('dying_murmur', { x: far.x, y }); yield .4;
      const walk = stroll(nurse, 'porte_eau', near.x + CONTACT.malade); let asked = false;
      // le second a entendu l'eau, lui aussi
      for (;;) { const n = walk.next(); nurse.alpha = 1; if (n.done) break; if (nurse.x > 202) { act(near, 'tend_main'); near.lookAt = { x: nurse.x, z: z + 40 }; } if (!asked && nurse.x > 230) { asked = true; act(far, 'tend_main'); w.audio.sfx('dying_murmur', { x: far.x, y, rate: 1.1 }); } yield n.value; }
      act(nurse, 'pose_seau'); w.audio.sfx('item_put', { x: nurse.x, y, of: 'seau', gain: .4, delay: .5 }); w.audio.sfx('drip', { x: nurse.x, y, gain: .7, delay: .9 }); yield 1.5;
      nurse.facing = -1; act(nurse, 'donne_boire'); yield 1;
      near.lookAt = undefined; act(near, 'boit_aide'); w.audio.sfx('drip', { x: near.x, y, gain: .8, delay: .9 }); w.audio.sfx('dying_relief', { x: near.x, y, delay: 1.6 }); far.lookAt = { x: nurse.x, z: z + 24 }; yield 5;
      // la coupe s'en va : il se recouche, il n'a plus rien aux lèvres
      act(nurse, 'se_releve'); yield .3; setAnim(near, 'respire', { fondu: 1.3 }); yield .8;
      nurse.facing = 1; act(nurse, 'offre'); yield .5;
      // elle se retourne : la main tendue retombe avant la coupe
      far.lookAt = undefined; act(far, 'se_detend'); w.audio.sfx('dying_relief', { x: far.x, y, gain: .6, rate: .8 }); yield 2.5;
      act(nurse, 'recule'); yield 2.4;
      for (const p of [near, far, nurse]) w.run(show(p, 0, .8)); yield .8;
    });
  },
};
/** Au bord d'un lit, entre l'enfant et le doigt : `seat` où quelqu'un se tient, `lamp` où il la pose, `bed` celui qu'on fait manger. La fin du jeu rejoue cet instant (frise.ts). */
const BEDSIDE = { seat: 407, lamp: 415, bed: 441 };
/** La cuillère, trois coups par bouchée (instants, s) ; à la toux elle s'arrête deux temps, puis reprend. */
const SPOON = [3, 3.5, 4, 5.5, 6, 6.5, 7.5, 8, 8.5, 9.5], COUGH = 4.5, CALL = 5;
/** Une lampe que personne ne tient. Le corps passe : elle monte au visage, redescend. Puis on fait manger quelqu'un, et rien ne l'en détourne. */
function* vigil(w: World, y: number, z: number, man: Puppet, sick: Puppet, v: Puppet): Script {
  act(v, 'au_visage', 1.2); v.allure = 1.9; let t = 0, n = 0, coughed = false, called = false;
  for (; ; t += STEP) {
    if (t < 1.9) v.lookAt = { x: man.x + 13, z: z + 38 }; else if (v.anim === 'au_visage' && v.animTime > 5.5) { v.lookAt = undefined; act(v, 'se_pose'); v.allure = 1.6; act(sick, 'boit_aide'); }
    if (v.anim === 'se_pose' && v.animTime > 2.2) { act(v, 'posee'); v.allure = 1; }
    if (n < SPOON.length && t >= SPOON[n]!) { n++; w.audio.sfx('spoon', { x: BEDSIDE.lamp, y, gain: .4 }); }
    if (!coughed && t >= COUGH) { coughed = true; w.audio.sfx('child_cough', { x: 370, y, gain: .4 }); }
    if (!called && t >= CALL) { called = true; w.audio.sfx('child_two', { x: 380, y, gain: .3, takes: [5, 6] }); }
    yield 0;
  }
}
/** Ce qu'ils redoutent. Il ne tue personne : il éteint la bougie de ceux qui vont mourir. Et on accuse l'enfant. */
const DREAD: EchoScene = {
  id: 'lavoir_eteigneur', at: { x: 402, y: 190 }, r: 118, revoir: 44, gravure: { x: 436, y: G.wallY, z: 66 }, sketches: ['eteigneur_bougie', 'enfant_doigt'],
  *play(w) {
    const on = 'mur_cerfvolant', z = 12, y = G.wallY;
    yield* framed(w, { x: 403, y: 172 }, function* () {
      const bed = w.puppet('peur_a', { kind: 'gisant', forme: 2, x: 372, z, screenId: on, facing: -1, anim: 'respire', alpha: 0 }), taper = w.puppet('peur_f', { kind: 'lampe', forme: 1, x: 398, z, screenId: on, facing: 1, anim: 'posee', alpha: 0 });
      const man = w.puppet('peur_e', { kind: 'eteigneur', forme: 1, x: 473, z, screenId: on, facing: -1, anim: 'marche', alpha: 0 }); man.allure = 1.2;
      w.run(show(bed, 1, .8)); w.run(show(taper, 1, .8)); w.audio.sfx('watcher_toll', { x: 460, y, gain: .25, rate: 1.3 });
      // personne ne naît ni ne s'efface sur ce mur : on y entre et on en sort par ses bords
      yield* enter(man, 'marche', taper.x + 8 + CONTACT.flamme); man.allure = 1; act(man, 'voile'); yield 1.6; act(bed, 'tourne_tete'); bed.lookAt = { x: man.x - 30, z: z + 40 }; yield 2.62;
      // la flamme disparaît sous l'éteignoir : le corps entier se fige
      act(taper, 'etouffe'); bed.lookAt = undefined; act(bed, 'terreur'); bed.dread = .8; w.audio.sfx('dying_terror', { x: bed.x, y, gain: .7 }); w.post.vignette = .75; yield 2.5;
      w.run(each(1.4, k => { w.post.vignette = .75 - .4 * k; })); act(bed, 'se_detend'); bed.dread = 0; act(man, 'incline_tete'); yield 2.4;
      // il la prend dans ses bras et repart par où il est venu. Le cierge reste derrière sa robe : on ne le reverra pas
      act(man, 'souleve'); yield 1.9; taper.alpha = 0; yield .5; act(bed, 'on_l_emporte'); w.audio.sfx('step_cloth', { x: bed.x, y, gain: .5, rate: .7, delay: 2.4 });
      const sick = w.puppet('peur_b', { kind: 'gisant', forme: 1, x: BEDSIDE.bed, z, screenId: on, facing: 1, anim: 'respire', alpha: 0, animTime: 6 }), v = w.puppet('peur_v', { kind: 'lampe', x: BEDSIDE.seat, z, screenId: on, facing: 1, anim: 'tenue', alpha: 0 });
      yield 1; w.run(show(sick, 1, 1.6)); w.run(show(v, 1, 1.6)); yield 2.7;
      man.facing = 1; act(man, 'repart'); yield 2; man.allure = 1.7; w.run(leave(man, 'emporte', 480)); yield .5; const lamp = w.run(vigil(w, y, z, man, sick, v));
      const kid = w.puppet('peur_k', { kind: 'enfant', x: 330, z, screenId: on, facing: 1, anim: 'marche', alpha: 0 }), dog = w.puppet('peur_c', { kind: 'chien', x: 322, z, screenId: on, facing: 1, anim: 'marche', alpha: 0 });
      dog.lookAt = { x: BEDSIDE.lamp, z: z + 12 }; yield 1.6; w.run(function* () { yield* enter(dog, 'marche', 364); if (dog.anim === 'marche') act(dog, 's_arrete'); }()); yield* enter(kid, 'marche', 384);
      act(kid, 'tousse', .4); yield .5;
      const nurse = w.puppet('peur_l', { kind: 'laveuse', x: 474, z, screenId: on, facing: -1, anim: 'marche', alpha: 0 }); yield* enter(nurse, 'marche', 443);
      act(nurse, 'montre_du_doigt'); yield .45; w.audio.sfx('washer_scream', { x: nurse.x, y, gain: .45 }); yield .55; act(kid, 'se_cache'); dog.lookAt = undefined; act(dog, 'gemit'); w.audio.sfx('dog_whine', { x: dog.x, y, gain: .6 }); yield 1.7;
      dog.facing = kid.facing = -1; yield .24; w.run(leave(dog, 'court', 318)); yield* leave(kid, 'court', 328); // ils se retournent, puis ils courent
      act(nurse, 'bras_retombe'); yield 2.6; lamp(); for (const p of [v, sick, bed]) w.run(show(p, 0, .8)); yield* show(nurse, 0, .8);
    });
  },
};

export default function lavoir(): Level {
  // copie : la herse fermée est un mur que ce niveau ajoute puis retire
  const room: RoomDef = { ...LAVOIR, solids: [...LAVOIR.solids] };
  // derrière l'arche il n'y a pas de fond, il y a des marches
  room.solids[0] = room.solids[0]!.map(q => q.x >= G.stairs.x0 && q.x <= G.stairs.x1 && q.y < G.wallY ? { x: q.x, y: 0 } : q);
  const gate: Vec2[] = [{ x: G.stairs.x0, y: 0 }, { x: G.stairs.x1, y: 0 }, { x: G.stairs.x1, y: G.wallY + 1 }, { x: G.stairs.x0, y: G.wallY + 1 }];
  const pieces: { [k in Piece]?: { frames: Frame[]; draw: DrawSprite } } = {};
  /** 0 : passerelle levée, herse baissée ; 1 : ouvertes. La roue, elle, a fait un tour entier */
  const open: Record<Piece, number> = { passerelle: 0, herse: 0, roue: 0 };
  /** il travaille encore ; on l'a dérangé */ let auChevet = false, derange = false, travaille = false; let lit: { frames: Frame[]; draw: DrawSprite } | null = null, bougie: Light | null = null;
  let giant: Watcher, silences: Silences, offres: Offres, asleep = true, seen = false, leaving = false, choosing = false, reached = 'start';
  /** éveil des gisants du canal, leur peur, et tenue du pont (positif : il porte) */
  let thirst = 0, fright = 0, firm = 0, cupHeld = 0, bellHeld = 0, murmur = 5, score: MusicId = 'silence', scoreWait = 0, sound = false, grazed = 0, /** d'où il vient, de quel côté il nous passe, sa direction en arrivant ; `passe` : -99 tant qu'il n'est pas à notre hauteur, puis le temps avant de pouvoir changer encore de route */ vu: Vec2 | null = null, bord = 0, venu: Vec2 = { x: 0, y: 0 }, passe = 0, ecarte = false, staged = false, reaching = false, shown = '', stir = 0;
  /** le héros éprouve une ombre que personne ne regarde ; où en est leur geste vers elle (-1 : ils ne cherchent pas), son allure, le temps avant le prochain, combien de fois ; depuis quand ils ont la coupe */
  let essai = 0, quete = -1, hate = 1, attente = .9, lassitude = 0, bu = 0, /** 0 : à la coupe, 1 : vers l'eau, 2 : et elle se traverse */ tournes = 0;
  /** ce qu'il reste à l'image qui tient le drap et l'eau, s ; elle est à nous ; ce qu'elle a voilé du reste */
  let regard = 0, tenue = false, voile = 0;
  /** ce qu'il reste au géant de recueillement, s ; il s'est arrêté pour écouter */
  let recueilli = 0, ecoute = false;
  /** part du canal que l'ombre couvre ; ce qu'il reste au géant de distraction, s ; c'est nous qui la lui donnons */
  let portee = 0, reste: number = REPIT.dure, distrait = false, /** la dernière ombre trop courte qu'il ait éprouvée */ courte = '';

  const save = (w: World, id: string) => { reached = id; note(w); w.checkpoint(id); };
  const GISANTS = ['noye_o', 'noye_e', 'nord', 'sud', 'est'], dead = (w: World) => GISANTS.map(id => w.puppets.get(id)!);
  const hands = (w: World) => [w.puppets.get('mains_a')!, w.puppets.get('mains_b')!];
  const heroNear = (w: World, at: Vec2) => Math.hypot(w.player.pos.x - at.x, w.player.pos.y - at.y);

  /** L'arrivée : le noir, l'eau, puis les draps. */
  function* arrive(w: World): Script {
    const p = w.player; p.frozen = true; p.facing = 's'; p.pos = { x: S['start']!.x, y: 140 }; w.camera.focus = { x: 262, y: 190 }; w.camera.snap();
    yield .9; w.run(w.fade(0, 3.4)); yield 1.5;
    p.anim = 'walk'; p.animSpeed = .8; yield* pace(w, 26, S['start']!.y); p.anim = null; p.animSpeed = 1; yield .8; p.frozen = false; w.camera.focus = null;
  }
  /**
   * SON TRAVAIL. Un lit vide au bord de l'eau : il remonte le drap, couvre la petite flamme, s'incline, et retourne à genoux dans sa niche. On le voit de loin, sans danger, une fois par partie.
   * Qu'on l'appelle ou qu'on l'éclaire : il couvre la flamme, relève la tête, et cette fois c'est vers nous. Le geste n'est jamais coupé, seulement un peu pressé.
   */
  function* travail(w: World): Script {
    const v = giant, son = (id: SfxId, gain: number, rate: number) => { w.audio.sfx(id, { x: v.pos.x - 28, y: v.pos.y + 12, gain, rate }); }, C = CHEVET; travaille = true;
    v.anim = 'chevet'; v.animTime = 0;
    for (let t = 0; t < (derange && t <= C.laisse ? C.laisse : C.dure);) {
      yield 0; if (w.inEcho) { v.animTime = t; continue; } /* un souvenir passe : son geste attend, on le verra */ if (derange) v.animTime += C.presse * STEP; const de = t; t = v.animTime; montrer(t);
      for (const [a, id, gain, rate] of C.sons) if (a > de && a <= t) son(id, gain, rate); if (t >= C.eteint && bougie) { w.flags['vu_chevet'] = 1; save(w, reached); /* une fois par partie, même pour qui s'arrête là */ w.lights.splice(w.lights.indexOf(bougie), 1); bougie = null; }
      if (derange && t > C.laisse && de <= C.laisse) { v.anim = 'quitte'; v.animTime = 0; yield .7; w.audio.sfx('watcher_toll', { ...v.pos, gain: 1 }); w.audio.sfx('bell_cracked', { ...v.pos, gain: .6 }); w.camera.shake(1.5, .8); yield C.quitte - .7; montrer(C.dure); auChevet = false; return; }
    }
    // il se tourne, revient à sa place, et s'y remet à genoux
    v.anim = 'idle'; v.cap = Math.PI; for (let t = 0; t < .5 && !derange; t += STEP) yield 0;
    const la = spot('veilleur'); let pas = 0; while (!derange) { const x = la.x - v.pos.x, y = la.y - v.pos.y, l = Math.hypot(x, y), q = Math.min(1, C.pas * STEP / l); if (l < .01) break; v.anim = 'walk'; v.cap = Math.atan2(y, x); v.pos = { x: v.pos.x + x * q, y: v.pos.y + y * q }; if ((pas += STEP) > .6) { pas = 0; w.audio.sfx('watcher_step', { ...v.pos, gain: .5 }); } yield 0; }
    if (!derange) { v.anim = 'idle'; v.cap = Math.PI; for (let t = 0; t < .3 && !derange; t += STEP) yield 0; }
    if (!derange) { v.cap = undefined; v.facing = -1; v.anim = 'agenouille'; v.animTime = 0; yield .9; w.audio.sfx('kneel', { ...v.pos, gain: .4, rate: .6 }); yield 1.75; v.anim = 'sleep'; v.animTime = 0; if (asleep) v.state = 'dort'; v.occupe = false; }
    else { v.anim = 'listen'; v.animTime = 0; w.audio.sfx('watcher_toll', { ...v.pos, gain: 1 }); yield .8; }
    v.cap = undefined; auChevet = travaille = false;
  }
  /** Le lit et ce qu'il en a fait, à cet instant de son travail. */
  const montrer = (t: number) => { if (lit) lit.draw.frame = lit.frames[Math.max(0, Math.min(lit.frames.length - 1, Math.floor(t * 12 + 1e-6)))]!; };
  /** On le voit avant de le craindre : le regard glisse sur l'autre rive, où un feu éclaire ce qui dort à genoux. */
  function* reveal(w: World): Script {
    if (auChevet) {
      // la caméra suffit : le héros reste dans l'image, et rien ne le retient
      w.camera.focus = { x: Math.max(556, w.player.pos.x + 150), y: Math.max(186, Math.min(214, w.player.pos.y - 96)) }; yield .8; if (!travaille) w.run(travail(w));
      yield () => !auChevet || !asleep || giant.anim === 'agenouille' || w.player.pos.x < 300 || w.player.pos.y > 346; if (asleep) { yield giant.anim === 'agenouille' ? 1.7 : 0; if (asleep) { w.camera.focus = null; w.sketch('veilleur'); } } return;
    }
    if (w.revenu) { w.sketch('veilleur'); return; }
    w.camera.focus = { x: Math.max(556, w.player.pos.x + 150), y: 214 }; yield 1.4; w.audio.sfx('watcher_toll', { x: giant.pos.x, y: giant.pos.y, gain: .3, rate: .7 }); w.audio.sfx('bell_cracked', { ...giant.pos, gain: .25 });
    let t = 0; yield () => (t += STEP) > 3.2 || !asleep || w.player.pos.x < 300; if (asleep) { w.camera.focus = null; w.sketch('veilleur'); }
  }
  /** Il répond à la cloche. Puis on le laisse à ses sens : c'est sa vraie conduite qui fait la leçon. */
  function* wake(w: World): Script {
    asleep = giant.occupe = false; const debout = auChevet; if (!debout) { giant.state = 'script'; giant.anim = 'sleep'; } yield .6; yield () => !w.inEcho; if (!debout) yield .9;
    const p = w.player, far = !w.revenu && (p.pos.x < 372 || p.pos.y > 372); if (far) { p.frozen = true; p.vel = { x: 0, y: 0 }; }
    if (!w.revenu || debout) w.camera.focus = { x: 612, y: 220 };
    if (debout) { derange = true; if (!travaille) { yield .8; w.run(travail(w)); } yield () => !auChevet; }
    else { yield 1.1; giant.facing = -1; giant.anim = 'wake'; giant.animTime = 0; w.audio.sfx('watcher_toll', { ...giant.pos, gain: 1 }); w.audio.sfx('bell_cracked', { ...giant.pos, gain: .6 }); w.camera.shake(1.5, .8); yield 3.3; }
    giant.state = 'ronde'; let t = 0; yield () => (t += STEP) > 14 || (giant.state === 'retour' && !fire(w, 'B0')) || (!far && giant.pos.x < 560);
    w.camera.focus = null; if (far) p.frozen = false; w.sketch('veilleur'); if (reached === 'start') save(w, 'draps');
  }
  /**
   * Il monte pour de bon. Une botte se pose au milieu de chaque marche (6 px de fond, 7 de haut, dessinées ainsi) : le corps suit cette pente, et ne bouge qu'en changeant d'image.
   * Le noir ne vient qu'une fois sa tête passée derrière l'arche.
   */
  function* gravir(w: World): Script {
    const p = w.player, x = p.pos.x, au = Math.min(G.stairs.x1 - 12, Math.max(G.stairs.x0 + 12, x)), DEPART = .85, y0 = G.wallY + 1.5 + MONTEE.y; p.frozen = true; p.vel = { x: 0, y: 0 }; p.facing = 'n'; p.anim = 'monte'; w.camera.focus = null;
    for (let t = 0, pas = 1, sorti = false; ; t += STEP) {
      const u = DEPART + Math.floor(t * MONTEE.fps + 1e-6) / MONTEE.n; p.pos = { x: x + (au - x) * Math.min(1, t), y: y0 - MONTEE.y * u }; p.z = Math.max(0, 1.75 - MONTEE.z + MONTEE.z * u);
      if (u >= pas) { pas += .5; w.audio.sfx('step_stone', { ...p.pos, gain: .7 }); }
      if (!sorti && p.z > 32) { sorti = true; w.goto('seuil', 'start'); }
      yield 0;
    }
  }
  const fire = (w: World, id: string) => w.braziers.some(b => b.id === id && b.lit);

  /** La roue hurle. Il vient à la roue, et s'arrête à un mètre de qui n'a pas bougé. */
  function* wheel(w: World): Script {
    // il vient se camper devant : ses mains tombent juste sur le bois (tools/chars, `roue_tourne`)
    const h = w.player, au = { x: G.wheel.x, y: G.wheel.y + 15 }, de = { ...h.pos }, loin = Math.hypot(au.x - de.x, au.y - de.y); h.frozen = true; h.vel = { x: 0, y: 0 };
    if (loin > 1) { const dx = au.x - de.x, dy = au.y - de.y; h.facing = Math.abs(dx) > Math.abs(dy) * 1.4 ? (dx > 0 ? 'e' : 'w') : dy > 0 ? 's' : 'n'; h.anim = 'walk'; yield* each(loin / 62, k => { h.pos.x = de.x + dx * k; h.pos.y = de.y + dy * k; }); }
    h.facing = 'n'; h.anim = 'roue_prend'; yield .14;
    w.audio.sfx('grip', { ...G.wheel, rate: .85 }); yield .3; // ses mains se ferment sur le bois avant que tout hurle
    const p = w.player.pos, v = giant.pos, south = v.x < 560 || v.y > 300, dx = south ? -.45 : v.x - p.x, dy = south ? 1 : v.y - p.y, d = Math.hypot(dx, dy) || 1;
    // il s'arrête au bruit : le placer juste devant le héros, du côté d'où il vient, lui évite de marcher sur nous sans raison
    const at = { x: p.x + (dx / d) * 21, y: p.y + (dy / d) * 21 }, roar = () => { w.noise(at, 1100); };
    // la roue résonne encore dans le bronze : tant qu'il cherche, il ne sent plus aucune flamme
    giant.heat = 0; distrait = false; let t = 0;
    w.audio.sfx('wheel', G.wheel); w.camera.shake(2.5, 2.4); roar();
    // elle ne bouge pas d'abord, puis le poids du pont l'emporte : un tour, ses mains le suivent (une boucle du geste = un demi-tour)
    h.anim = 'roue_tourne'; const objet = w.objects.find(o => o.model === 'roue'), image = pieces.roue; if (image && objet) { objet.visible = false; image.draw.corps = objet.uid; w.extraSprites.push(image.draw); }
    yield* each(2.6, k => { open.passerelle = k * k * (.4 + .6 * k); open.roue = k * (.35 + .65 * k); h.animSpeed = 2 / 2.6 * (.35 + 1.3 * k); });
    if (image && objet) { objet.visible = true; w.extraSprites.splice(w.extraSprites.indexOf(image.draw), 1); } h.animSpeed = 1; h.anim = 'roue_lache'; w.run(function* () { yield .67; h.anim = null; h.frozen = false; }());
    open.passerelle = 1; w.audio.sfx('gate', { x: G.canal.x0, y: 298, rate: .8 }); w.camera.shake(6, .5); w.burst('dust', { x: G.canal.x0 - 2, y: 298, z: 1 }, 14); roar();
    w.setWalkway('passerelle', true, LANE); save(w, 'passerelle'); yield .4;
    yield () => (t += STEP) > 40 || giant.state === 'retour' || giant.state === 'ronde'; yield 1.5; giant.heat = HEAT;
  }
  /** Le silence, un regard, puis les mains s'ouvrent. */
  function* release(w: World, kind: boolean): Script {
    const [a, b] = hands(w) as [Puppet, Puppet], y = G.wallY; choosing = true; w.flags['lavoir_herse'] = kind ? 1 : 2; w.weigh(kind ? .3 : -.3);
    if (kind) {
      for (const g of [a, b]) g.lookAt = { x: w.player.pos.x, z: 24 }; yield 1.3;
      a.lookAt = b.lookAt = undefined; act(a, 'lache'); w.audio.sfx('grip', { x: a.x, y, gain: .7, rate: .7 }); w.audio.sfx('chain', { ...CHAIN, gain: .35 }); yield .5; act(b, 'lache'); w.audio.sfx('grip', { x: b.x, y, gain: .6, rate: .65 }); w.audio.sfx('gate', { x: 950, y, gain: .35, rate: .8 }); w.noise(CHAIN, 60);
      yield* each(3.6, k => { open.herse = k * k * (3 - 2 * k); }); unbar();
      w.setBelief('chaine', 0, CHAIN_WALL); act(a, 'boit'); b.allure = .88; w.audio.sfx('dying_relief', { x: a.x, y }); save(w, 'herse'); yield .7;
      act(b, 'boit'); yield 5.7; // chacun le sien : deux corps, deux soifs, deux fins
      act(a, 'se_detend'); yield .9; act(b, 'se_detend'); w.audio.sfx('dying_relief', { x: b.x, y, gain: .7, rate: .85 }); yield 2.5; w.run(show(a, 0, 4)); yield .9; yield* show(b, 0, 4);
    } else {
      for (const g of [a, b]) { g.lookAt = undefined; g.dread = 1; } b.allure = .86; act(a, 'terreur'); act(b, 'terreur', .3); w.audio.sfx('dying_terror', { x: a.x, y }); w.noise(CHAIN, 1100); w.camera.shake(3, .5); yield 1.2;
      // la grille cède : le jour du dehors tombe sur ce mur que la grande ombre tenait noir. On voit ce qu'on a fait
      const jour: Light = { id: 'jour', pos: { x: 950, y: G.wallY + 40, z: 70 }, radius: 230, color: [1, .56, .26], intensity: 0, flicker: .04, castsShadow: false }; w.lights.push(jour); w.run(each(1.1, k => { jour.intensity = 1.6 * k; }));
      act(a, 'lache', .9); act(b, 'lache', .7); w.audio.sfx('chain', CHAIN); w.audio.sfx('dying_terror', { x: b.x, y, rate: .85, gain: .8 }); w.noise(CHAIN, 1100); yield .5; w.audio.sfx('gate', { x: 950, y }); w.setBelief('chaine', 0, CHAIN_WALL);
      yield* each(.9, k => { open.herse = k * k; }); w.camera.shake(7, .5); w.burst('dust', { x: 950, y: G.wallY + 2, z: 90 }, 16); unbar(); save(w, 'herse');
      yield 2.4; act(a, 'terreur'); yield .35; act(b, 'terreur'); // chacun tremble pour soi
    }
  }
  /**
   * Immobile dans le noir, on est invisible : la règle ne souffre pas d'exception. Son chemin ne passe donc jamais SUR un héros figé : il le contourne de quelques pas, avant d'y être, et le frôle.
   * On ne touche qu'à la direction de son pas, jamais à sa longueur : ce sont ses jambes qui le portent à côté.
   * Le bruit garde ses droits : s'il vient chercher là où l'on a sonné, il trouve.
   */
  function graze(w: World, dt: number) {
    const p = w.player, v = giant, de = vu ?? v.pos, m = Math.hypot(v.pos.x - de.x, v.pos.y - de.y), rx = p.pos.x - de.x, ry = p.pos.y - de.y, d = Math.hypot(rx, ry); vu = v.pos;
    const hidden = Math.hypot(p.vel.x, p.vel.y) < 6 && !(p.hasLantern && w.lantern.lit && !p.veiled), calm = v.state === 'ronde' || v.state === 'retour' || (v.state === 'cherche' && v.heat === 0);
    if (d > 60 || !hidden || !calm) { if (bord || ecarte) { v.path.forEach((q, i) => Object.assign(q, ROUND[i])); bord = grazed = 0; ecarte = false; } return; }
    // une étape de sa ronde tombe sur nous : elle se décale, il s'arrêtera à côté
    if (!ecarte) { ecarte = true; for (const q of v.path) { const l = Math.hypot(q.x - p.pos.x, q.y - p.pos.y); if (l > LARGE + 6) continue; const a = l > 1 ? Math.atan2(q.y - p.pos.y, q.x - p.pos.x) : Math.atan2(-ry, -rx), autre = [0, 1, -1, 2, -2, 3].map(k => ({ x: p.pos.x + Math.cos(a + k) * (LARGE + 8), y: p.pos.y + Math.sin(a + k) * (LARGE + 8) })).find(libre); if (autre) Object.assign(q, autre); } }
    if (m < .01 || m > 4 || d < 1) return;
    const ux = (v.pos.x - de.x) / m, uy = (v.pos.y - de.y) / m, cote = ux * ry - uy * rx;
    // passé à notre hauteur, il reprend sa route d'où il est : l'ancienne le ramènerait sur nous
    passe -= dt; if (bord && passe < 0 && venu.x * rx + venu.y * ry <= 0 && (passe < -90 || venu.x * ux + venu.y * uy < 0) && v.state !== 'cherche') { passe = .3; v.state = v.state === 'ronde' ? 'retour' : 'ronde'; return; }
    if (rx * ux + ry * uy <= 0 || Math.abs(cote) >= LARGE) return;
    if (v.target && Math.hypot(v.target.x - p.pos.x, v.target.y - p.pos.y) >= LARGE - 1 && Math.hypot(v.target.x - de.x, v.target.y - de.y) <= d) return; // il s'arrêtera avant nous
    if (!bord) { venu = { x: ux, y: uy }; passe = -99; } if ((grazed += dt) > 4) return; const neuf = !bord; bord ||= cote > 0 ? -1 : 1;
    for (const large of [LARGE, 13, 10]) for (const s of neuf ? [bord, -bord] : [bord]) {
      const a = Math.atan2(ry, rx) + s * (Math.asin(Math.min(1, large / d)) + Math.max(0, large - d) * .06), q = { x: de.x + Math.cos(a) * m, y: de.y + Math.sin(a) * m };
      if (libre(q) && eau(q.x) === eau(v.pos.x)) { bord = s; vu = v.pos = q; return; }
    }
  }
  const libre = (q: Vec2) => { const o = pushOut(q, 11, room.solids); return Math.hypot(o.x - q.x, o.y - q.y) < .2; };
  const eau = (x: number) => x > G.canal.x0 && x < G.canal.x1;
  const unbar = () => { open.herse = 1; const i = room.solids.indexOf(gate); if (i >= 0) room.solids.splice(i, 1); };

  // ── présence des gisants ──
  /**
   * Jusqu'où l'ombre couchée sur l'eau tient depuis notre rive : `x` où elle manque, `cle` ce qui la fait. null : rien n'y touche notre rive.
   */
  function manque(w: World): { x: number; cle: string } | null {
    let best: { x: number; cle: string } | null = null, plein = 0;
    for (const l of w.allLights()) {
      if (!l.castsShadow || Math.hypot(l.pos.x - BRIDGE.x, l.pos.y - 298) > l.radius) continue; const m = w.mask({ light: l, target: { kind: 'floor', rect: BRIDGE }, cell: 4 }), n: number[] = [];
      for (let i = 0; i < m.w; i++) { let k = 0; for (let j = 0; j < m.h; j++) k += m.bits[j * m.w + i]!; n.push(k); } const total = n.reduce((a, b) => a + b, 0); if (total <= plein || !n[0] && !n[1] && !n[2]) continue;
      plein = total; let i = n[0] ? 0 : n[1] ? 1 : 2; while (i < n.length && n[i]!) i++; best = { x: BRIDGE.x + 4 * i, cle: `${l.id}${total}` };
    } return best;
  }
  /** Ce que la main fait sur l'ombre court le long d'elle, rond après rond, jusqu'où elle va. */
  function* courir(w: World, y: number, x: number): Script { for (let q = G.canal.x0 + 16; q < x - 3; q += 9) { w.ripple({ x: q, y }, .9); w.burst('splash', { x: q, y, z: 0 }, 2); yield .07; } }
  /** On peut regarder ailleurs : il est loin, et ne vient pas. */
  const tranquille = (w: World, d = 150) => (asleep || giant.state === 'ronde' || giant.state === 'retour' || giant.state === 'script') && heroNear(w, giant.pos) > d;
  /** L'image prend ensemble ceux du drap et l'eau, `s` secondes ; faux si une autre scène la tient, si le héros est loin ou si le grand approche. */
  const ensemble = (w: World, s: number) => { if (!tranquille(w) || heroNear(w, { x: 440, y: 280 }) > 190 || (w.camera.focus && !tenue)) return false; regard = Math.max(regard, s); return true; };
  /**
   * L'ombre va d'une rive à l'autre et personne n'y croit : il y pose la main, le rond court jusqu'en face, puis elle s'enfonce dans l'eau.
   * Chaque fois, on voit de qui elle avait besoin : il se retourne, l'image s'écarte pour les tenir tous, et sous le drap ils la cherchent à leur tour. Entier la première fois, plus court ensuite.
   * `court` : elle ne va pas jusqu'en face ; le rond s'arrête où elle manque, et l'eau s'y ouvre.
   */
  function* sonder(w: World, court?: number): Script {
    const p = w.player, at = { x: p.pos.x + 13, y: p.pos.y };
    p.frozen = true; p.vel = { x: 0, y: 0 }; p.facing = 'e'; p.anim = 'sonde'; yield .68; w.audio.sfx('step_shadow', { ...at, gain: .6 }); w.run(courir(w, at.y, court ?? G.canal.x1)); yield .4;
    if (court !== undefined) { const la = { x: Math.max(at.x, court), y: at.y }; yield Math.max(0, (court - G.canal.x0 - 16) / 9 * .07 - .3); w.audio.sfx('belief_break', { ...la, gain: .5, rate: 1.15 }); w.audio.sfx('splash', { ...la, gain: .35, rate: 1.3 }); w.ripple(la, 2.2); w.ripple(la, 1.1); w.burst('splash', { ...la, z: 1 }, 16); yield .75; p.anim = 'sonde_sort'; yield 1.45; p.anim = null; p.frozen = false; return; }
    const neuf = !w.flags['lavoir_seul'], voit = tranquille(w); w.audio.sfx('belief_break', { ...at, gain: .8 }); w.audio.sfx('step_water', { ...at, gain: .7 }); w.ripple(at, 1.4); w.burst('splash', { ...at, z: 1 }, 5); if (quete < 0 || quete > QUETE.vide - .5) chercher(w, 1); if (!neuf) hate = 1.25;
    const tombe = (QUETE.lache - quete) / hate; if (voit && ensemble(w, tombe + (neuf ? 1.5 : 1))) w.flags['lavoir_seul'] = 1; yield .3; w.ripple(at, 1); yield .47;
    // si le grand approche, on rend la main tout de suite
    if (voit) { p.anim = 'sonde_tient'; for (let t = 0; t < tombe - (neuf ? 1.2 : 1.5) && tranquille(w); t += .1) yield .1; }
    p.anim = 'sonde_sort'; yield .2; w.audio.sfx('drip', { ...at, gain: .7 }); w.ripple(at, .7); yield 1.25; p.anim = null; p.frozen = false;
  }
  /** Ils ont senti l'ombre sur l'eau : ils se dressent, et la cherchent à tâtons. */
  function chercher(w: World, allure: number) { quete = 0; hate = allure; for (const p of dead(w).slice(0, 2)) if (p.anim === 'cherche') act(p, 'respire'); w.audio.sfx('step_cloth', { x: 403, y: 231, gain: .5, rate: .8 }); w.audio.sfx('dying_murmur', { x: 435, y: 231, gain: .75, rate: 1.08 }); w.audio.sfx('dying_murmur', { x: 372, y: 231, gain: .5, rate: .96, delay: .5 }); }
  /** Jusqu'où leur main la soulève, 0..1 : l'ombre s'éclaire, puis retombe d'un coup avec elle. */
  const portent = () => (quete < 0 ? 0 : quete < QUETE.lache ? rampe(.5, QUETE.monte + .5, quete) * (1 - .45 * rampe(QUETE.vide, QUETE.lache, quete)) : .55 * (1 - rampe(QUETE.lache, QUETE.lache + .35, quete)));
  /** Où vont leurs yeux et leur main : l'eau, puis la place entre eux deux, où il n'y a rien. */
  const versEau = (p: Puppet) => ({ x: G.canal.x0 + 20, z: 18 + (G.canal.x0 + 20 - p.x) * .3 });
  function cherche(w: World, dt: number, seul: boolean) {
    if (!seul) { if (quete >= 0 && quete < QUETE.lache && thirst <= .05 && fright <= .05) quete = QUETE.lache; if (quete < 0) attente = Math.max(attente, .9); }
    else if (quete < 0 && !silences.on && !w.inEcho && (attente -= dt) <= 0) { const neuf = !w.flags['lavoir_seul'] && Math.hypot(w.player.vel.x, w.player.vel.y) < 12 && !w.held; chercher(w, 1); if (neuf && ensemble(w, QUETE.lache + 1.4)) w.flags['lavoir_seul'] = 1; }
    if (quete < 0) return; const avant = quete; quete += dt * hate;
    if (avant < QUETE.lache && quete >= QUETE.lache && seul) { w.audio.sfx('dying_relief', { x: 435, y: 231, gain: .6, rate: .78 }); w.audio.sfx('belief_break', { x: 526, y: 298, gain: .3, rate: .8 }); for (let x = G.canal.x0 + 8; x < G.canal.x1; x += 12) { w.ripple({ x, y: 298 }, .6); w.burst('ash', { x, y: 298, z: 2 }, 2); } }
    if (quete > QUETE.fin || thirst > .05 || fright > .05) { quete = -1; lassitude = Math.min(4, lassitude + 1); attente = QUETE.repos + QUETE.lasse * lassitude; }
  }
  /** L'image tient le drap et l'eau tant qu'on le lui demande, et le reste s'assombrit. */
  function cadrer(w: World, dt: number) {
    const la = regard > 0 && !w.inEcho && tranquille(w, 110); if (la) { regard -= dt; tenue = true; w.camera.focus = { x: ENSEMBLE.x, y: ENSEMBLE.y }; } else { regard = 0; if (tenue) { tenue = false; w.camera.focus = null; } }
    const de = voile; voile = ease(voile, la ? 1 : 0, 1.3, dt); if (voile !== de && !w.inEcho) w.post.vignette = ENSEMBLE.bord + ENSEMBLE.voile * voile;
  }
  function* moan(w: World): Script { const near = dead(w).filter(p => heroNear(w, { x: p.x, y: screenY(p) }) < 210); const p = near[Math.floor(w.time * 7) % Math.max(1, near.length)]; if (p) w.audio.sfx('dying_murmur', { x: p.x, y: screenY(p), gain: silences.on ? .13 : .32, rate: .9 + (w.time % 1) * .2 }); }
  const screenY = (p: Puppet) => room.screens.find(s => s.id === p.screenId)!.y;
  /** Sans rien à désirer, ils tournent la tête vers la flamme la plus proche. */
  function idle(w: World, p: Puppet) {
    if (silences.on) { act(p, 'tourne_tete'); p.lookAt = { x: w.player.pos.x, z: 34 }; return; } // toutes les têtes, d'un seul mouvement
    const y = screenY(p), l = w.mainLight({ x: p.x, y: y + 2, z: p.z + 6 }), d = l ? Math.hypot(l.pos.x - p.x, l.pos.y - y) : 999;
    if (l && d < l.radius * .72) { act(p, 'tourne_tete'); p.lookAt = { x: l.pos.x, z: l.pos.z + 8 }; } else { act(p, 'respire'); p.lookAt = undefined; }
  }

  /** Tout ce qu'on leur tend a sa réponse (lavoir.presque.ts), sauf dans le grand silence, où ils n'ont d'yeux que pour nous. */
  const offrir = (w: World, id: string, p: Puppet, dt: number, attendu: number) => !silences.on && !w.inEcho && offres.repondre(id, p, dt, attendu, anim => act(p, anim));
  const montre = (id: string, quoi: string) => !!offres.offre(id)?.cle.startsWith(quoi);
  const presqueCoupe = (w: World, id: string, p: Puppet) => (montre(id, 'seau0') && w.almost?.shape === 'coupe' && w.almost.screen === p.screenId ? w.almost.k : 0);
  /** Ceux des autres draps : la coupe leur ferait envie aussi, la cloche leur ferait peur aussi. Rien ne s'ouvre pour autant. */
  function autre(w: World, id: string, p: Puppet, dt: number) {
    const s = room.screens.find(q => q.id === p.screenId)!, r: Rect = { x: s.x0, y: s.z0, w: s.x1 - s.x0, h: s.z1 - s.z0 };
    const coupe = montre(id, 'seau0') && w.findShape('coupe', s.id, r, { minH: 22, strict: w.threshold(1, 'confiance') }), cloche = montre(id, 'seau1') && w.findShape('cloche', s.id, r, { minH: 22, strict: w.threshold(1, 'peur') });
    if (cloche && !silences.on) { if (p.anim !== 'terreur') w.audio.sfx('dying_terror', { x: p.x, y: s.y, gain: .5 }); act(p, 'terreur'); p.lookAt = undefined; } else if (!offrir(w, id, p, dt, coupe ? 1 : presqueCoupe(w, id, p))) idle(w, p);
    p.eyes = ease(p.eyes, silences.on ? .7 : offres.eveil(id), 1.6, dt); p.dread = ease(p.dread, cloche ? .8 : Math.hypot(giant.pos.x - p.x, giant.pos.y - s.y) < 90 && !asleep ? .5 : 0, cloche ? 2 : 1, dt);
  }

  function linen(w: World, dt: number) {
    const [o, e] = dead(w) as [Puppet, Puppet], cup = w.findShape('coupe', 'drap_canal', LINEN, { minH: 22, strict: w.threshold(1, 'confiance') }), bell = w.findShape('cloche', 'drap_canal', LINEN, { minH: 22, strict: w.threshold(1, 'peur') });
    const was = fright; fright = ease(fright, bell && !cup ? 1 : 0, bell ? 2 : .5, dt); thirst = ease(thirst, cup && fright < .2 ? 1 : 0, cup ? 1.1 : 1.8, dt);
    if (was < .5 && fright >= .5) { w.audio.sfx('dying_terror', { x: o.x, y: 231, gain: .7 }); w.noise({ x: 403, y: 240 }, 190); }
    // une main sort du drap vers la coupe
    if (!reaching && thirst > .15) { reaching = true; w.audio.sfx('step_cloth', { x: 403, y: 231, gain: .4, rate: .8 }); w.audio.sfx('dying_murmur', { x: o.x, y: 231, gain: .5, rate: 1.1 }); } else if (thirst < .02) reaching = false;
    const spans = w.flags['lavoir_roue'] ? 0 : w.bridgeCoverage(BRIDGE, 'x'), eager = thirst > .85, passe = spans > .4; portee = spans;
    cherche(w, dt, spans >= .98 && thirst < .05 && fright < .05); const deja = tournes; bu = eager ? bu + dt : 0; tournes = !eager ? 0 : spans >= .98 ? 2 : passe || bu % (BU.coupe + BU.eau) > BU.coupe ? 1 : 0; if (tournes > deja) seTournent(w, tournes > 1);
    for (const [id, p] of [['noye_o', o], ['noye_e', e]] as const) {
      p.dread = fright; if (quete < 0) p.allure = 1; p.eyes = ease(p.eyes, silences.on ? .7 : Math.max(offres.eveil(id), thirst * (tournes ? 1 : .7), quete >= 0 ? .85 * portent() + .1 : 0), 1.6, dt);
      if (fright > .15) { act(p, 'terreur'); p.lookAt = undefined; } else if (quete >= 0) { if (quete > (id === 'noye_o' ? QUETE.retard : 0)) act(p, 'cherche'); p.allure = hate; p.lookAt = quete < QUETE.vide ? versEau(p) : quete < QUETE.lache ? { x: 403, z: 30 } : undefined; } else if (tournes) { act(p, 'se_tend'); p.lookAt = versEau(p); } else if (thirst > .15) { act(p, 'tend_main'); /* la main suit le regard : assez haut pour qu'on la voie au-dessus du corps */ p.lookAt = cup ? { x: cup.x, z: 74 } : p.lookAt; } else if (!offrir(w, id, p, dt, presqueCoupe(w, id, p))) idle(w, p);
    }
    if (cup) w.setBelief('coupe', thirst * .8, { x: cup.x - cup.widthPx / 2 - 2, y: cup.z, w: cup.widthPx + 4, h: cup.heightPx + 3 }, false, { trouble: 1 - thirst }); else w.setBelief('coupe', 0, LINEN);
    if (w.flags['lavoir_roue']) return;
    // un instant d'avance pour naître, un instant de sursis pour mourir : on a le temps de le sentir céder
    firm = eager && spans >= .98 ? Math.min(.5, Math.max(0, firm) + dt) : Math.max(0, firm - dt); const solid = w.player.pos.x > BRIDGE.x && w.player.pos.x < BRIDGE.x + BRIDGE.w ? firm > 0 : firm > .3;
    w.setSolidShadow('pont', solid, LANE, true);
    const q = w.player;
    if (spans >= .98 && !solid && thirst < .05 && fright < .05 && !q.frozen && !q.veiled && !w.inEcho && w.input.move.x > .5 && q.pos.x > BRIDGE.x - 18 && q.pos.x < BRIDGE.x && q.pos.y > BRIDGE.y - 2 && q.pos.y < BRIDGE.y + BRIDGE.h + 2) { if ((essai += dt) > .16) { essai = -1.5; w.run(sonder(w)); } }
    // elle touche notre rive et n'arrive pas en face : la même main, une fois par essai, montre où elle manque
    else if (spans < .98 && !solid && !q.frozen && !q.veiled && !w.inEcho && w.input.move.x > .5 && q.pos.x > BRIDGE.x - 18 && q.pos.x < BRIDGE.x && q.pos.y > BRIDGE.y - 2 && q.pos.y < BRIDGE.y + BRIDGE.h + 2 && (asleep || giant.state === 'ronde') && heroNear(w, giant.pos) > 150) { if ((essai += dt) > .22) { essai = -1.5; const m = manque(w); if (m && m.cle !== courte) { courte = m.cle; w.run(sonder(w, m.x < G.canal.x1 - 4 ? m.x : BRIDGE.x + BRIDGE.w * Math.max(.2, spans))); } } }
    else essai = Math.min(0, essai + dt);
    // sans témoin, l'ombre complète frissonne à peine, et ne s'éclaire que le temps que des mains la cherchent : il lui manque quelqu'un. Son bord se brise et tremble : franc, on la croyait déjà vraie
    w.setBelief('pont', solid || spans < .35 ? 0 : spans * (eager ? .7 : quete >= 0 ? .12 + .5 * portent() : .2 + .3 * thirst), LANE, true, { trouble: eager || solid ? 0 : 1 });
  }

  /** La coupe leur a rouvert les yeux ; ce n'est pas elle qu'ils regardent maintenant : c'est l'eau, et ce qui la traverse s'il y a de quoi. */
  function seTournent(w: World, passe: boolean) {
    if (w.flags['lavoir_roue']) return; w.audio.sfx('step_cloth', { x: 435, y: 231, gain: .5, rate: .75 }); w.audio.sfx('dying_murmur', { x: 435, y: 231, gain: .6, rate: 1.15 });
    const f = passe ? 'lavoir_ensemble' : 'lavoir_vers_eau'; if (!w.flags[f] && ensemble(w, passe ? 3 : BU.eau - .6)) w.flags[f] = 1;
  }

  function chain(w: World, dt: number) {
    if (choosing || w.flags['lavoir_herse']) return;
    const gs = hands(w); if (w.player.pos.x < 600) { for (const g of gs) g.lookAt = undefined; return; }
    const cup = w.findShape('coupe', 'mur_chaine', CHAIN_WALL, { strict: w.threshold(1, 'confiance') }), bell = w.findShape('cloche', 'mur_chaine', CHAIN_WALL, { strict: w.threshold(1, 'peur') });
    const fits = !!cup && cup.heightPx >= CUP.min && cup.heightPx <= CUP.max && cup.x + cup.widthPx / 2 >= CUP.edge0 && cup.x + cup.widthPx / 2 <= CUP.edge1 && cup.z <= CUP.foot, height = bell ? (bell.z + bell.heightPx) / BELL.top : 0, huge = height >= 1, m = cup ?? bell;
    cupHeld = ease(cupHeld, fits ? 1 : 0, fits ? 1 / CUP.hold : 1, dt); bellHeld = ease(bellHeld, huge ? 1 : 0, huge ? 1 / BELL.hold : 1.5, dt);
    for (const g of gs) { g.lookAt = m ? { x: m.x, z: m.z + m.heightPx * .7 } : undefined; g.eyes = ease(g.eyes, cup ? .35 + .65 * cupHeld : 0, 1.4, dt); g.dread = ease(g.dread, bell ? Math.min(.9, height * .6 + bellHeld * .3) : 0, 1.6, dt); }
    // on leur montre quelque chose : ils remuent, et la chaîne avec eux
    stir -= dt; const what = cup ? 'coupe' : bell ? 'cloche' : ''; if (what && what !== shown && stir <= 0) { stir = 3; const at = { x: gs[0]!.x, y: G.wallY }; w.audio.sfx('dying_murmur', { ...at, gain: .55, rate: cup ? 1.12 : .8 }); w.audio.sfx('chain', { ...CHAIN, gain: cup ? .16 : .4, rate: 1.2 }); } shown = what;
    if (m) w.setBelief('chaine', cup ? .2 + .8 * cupHeld : .15 + .5 * bellHeld, { x: m.x - m.widthPx / 2 - 2, y: m.z, w: m.widthPx + 4, h: m.heightPx + 3 }, false, { trouble: 1 - Math.max(cupHeld, bellHeld) }); else w.setBelief('chaine', 0, CHAIN_WALL);
    if (m && (cupHeld >= 1 || bellHeld >= 1)) { w.setBelief('chaine', 1, { x: m.x - m.widthPx / 2 - 2, y: m.z, w: m.widthPx + 4, h: m.heightPx + 3 }, false, { reelle: true }); w.run(release(w, cupHeld >= 1)); }
  }

  /** Un souvenir étouffe le présent, pour lui aussi : il s'arrête à quelques pas, il l'écoute avec nous. Après, il a oublié ce qu'il venait chercher, et l'on a le temps de couvrir sa flamme. */
  function recueillir(w: World, dt: number) {
    recueilli = w.inEcho ? RECUEILLI.apres : Math.max(0, recueilli - dt); if (asleep || travaille) return; const v = giant, d = heroNear(w, v.pos), tient = recueilli > RECUEILLI.apres - RECUEILLI.pris;
    if (!ecoute && tient && d < RECUEILLI.loin && ['ronde', 'retour', 'ecoute', 'cherche', 'charge'].includes(v.state)) { ecoute = true; v.state = 'script'; v.anim = 'listen'; v.animTime = 0; v.facing = w.player.pos.x < v.pos.x ? -1 : 1; }
    else if (ecoute && !tient) { ecoute = false; if (v.state === 'script') v.state = 'retour'; } else if (!ecoute && !w.inEcho && tient && ['cherche', 'charge'].includes(v.state)) v.state = 'retour';
  }
  function repit(w: World, dt: number) {
    const voie = offres.pres > .55 || portee > .35 || thirst > .1 || cupHeld > .05 || bellHeld > .05, sourd = recueilli > 0 && heroNear(w, giant.pos) < 260, libre = sourd || (giant.state === 'ronde' && heroNear(w, giant.pos) > REPIT.pres && voie && reste > 0);
    if (sourd) { /* il écoute encore */ } else if (libre) reste -= dt; else if (!voie) reste = Math.min(REPIT.dure, reste + REPIT.recharge * dt);
    if (libre !== distrait && (libre ? giant.heat === HEAT : giant.heat === 0)) { distrait = libre; giant.heat = libre ? 0 : HEAT; }
  }
  /** Au pied du mur de la chaîne, le regard monte : l'ombre, les mains et la herse tiennent dans la même image. */
  function frame(w: World) {
    const p = w.player.pos, m = staged ? 14 : 0, on = p.x > 742 - m && p.y < 292 + m && !leaving;
    if (on) w.camera.focus = { x: p.x + 24, y: Math.min(p.y - 34, 146 + Math.max(0, p.y - 250) * .5) }; else if (staged) w.camera.focus = null; staged = on;
  }

  /** La musique suit ce que le joueur vit ; elle ne change jamais pour un frôlement. */
  function music(w: World, dt: number) {
    if (!sound && (w.player.pos.x > 110 || w.time > 40 || reached !== 'start')) sound = true;
    const want: MusicId = w.inEcho ? 'echo' : !sound ? 'silence' : asleep && seen && w.camera.focus ? 'silence' : thirst > .6 || cupHeld > .3 || bellHeld > .3 ? 'theatre' : 'lavoir';
    scoreWait = want === score ? 0 : scoreWait + dt; if (want === score || scoreWait < (want === 'echo' ? 0 : score === 'theatre' ? 12 : 1.2)) return; // la musique du théâtre tient : elle ne revient pas en arrière au moindre doute
    w.audio.music(want, want === 'echo' ? 1.8 : 5); score = want; scoreWait = 0;
  }

  return {
    id: 'lavoir', room, echoes: [THIRST, DREAD],
    init(w, checkpoint) {
      const f = w.flags, at = Math.max(0, ORDER.indexOf(checkpoint)), p = w.player; reached = ORDER[at]!;
      // un point de passage suppose ce qui le précède, même si on y est jeté directement
      if (at >= 3) f['lavoir_roue'] = 1; if (at >= 4) f['lavoir_herse'] ??= 1; asleep = at === 0; seen = !asleep;

      const home: Partial<Record<ItemId, { x: number; y: number; z?: number; yaw?: number }>> = {
        seau: at < 2 ? S['seau']! : { x: 402, y: 267, z: G.blocks[0]!.h },
        // oubliée au fond du puits : une autre chaise d'enfant attend ici, au chevet d'une dalle
        chaise: at < 2 ? { ...S['chaise']!, yaw: 5 } : { ...S['chaise_ideale']!, yaw: 4 },
      };
      for (const m of KEEP) {
        if (p.bag.includes(m)) continue; const kept = at > 0 ? f[slot(m)] : undefined, q = kept ? unpack(kept) : home[m];
        if (q) w.addObject(m, { x: q.x, y: q.y, z: q.z ?? 0 }, q.yaw ?? 0, kept ? unpack(kept).flip : 0);
      }
      w.addObject('roue', { ...G.wheel, z: 0 });
      const B = G.braziers; w.braziers.push(
        { id: 'B0', pos: spot('feu_rive'), lit: asleep, radius: 170 }, { id: 'B1', pos: { ...B.B1 }, lit: false, radius: 210 }, { id: 'B2', pos: { ...B.B2 }, lit: false, radius: 170 }, { id: 'B3', pos: { ...B.B3 }, lit: false, radius: 190 },
      );
      // un feu ne fait pas d'ombre avec son propre pied : sans cela, un trou noir l'entoure et sa silhouette salit les écrans
      for (const b of w.braziers) w.addObject('brasero', { ...b.pos, z: 0 }).castsShadow = false;
      const start = asleep ? spot('veilleur') : { ...(at === 1 ? ROUND[1]! : at === 4 ? ROUND[6]! : ROUND[7]!) };
      giant = { id: 'veilleur', pos: start, facing: -1, state: asleep ? 'dort' : 'ronde', path: ROUND.map(q => ({ ...q })), speed: 30, hearing: 100, heat: HEAT, target: null, anim: asleep ? 'sleep' : 'idle', animTime: 0, veille: true }; w.watchers.push(giant);
      const vu = !!f['vu_chevet'] || !asleep || w.revenu, images = (w as unknown as { chars?: { veilleur: CharSet } | null }).chars?.veilleur, reste = images?.chevet_reste;
      auChevet = !vu && (!images || !!reste); if (reste) { lit = { frames: reste.frames, draw: { frame: reste.frames[0]!, x: CHEVET.x, y: CHEVET.y, flipX: true } }; w.extraSprites.push(lit.draw); montrer(auChevet ? 0 : CHEVET.dure); }
      if (auChevet) { Object.assign(giant, { pos: { x: CHEVET.x, y: CHEVET.y }, state: 'script', occupe: true, anim: 'idle', cap: Math.PI }); w.lights.push(bougie = { id: 'chevet', pos: { x: CHEVET.meche.x, y: CHEVET.meche.y + 3, z: CHEVET.meche.z + 4 }, radius: 74, color: [1, .7, .38], intensity: .95, flicker: .22, castsShadow: false }); } silences = new Silences(w, giant); offres = new Offres(w, KEEP, id => room.screens.find(q => q.id === id)!);

      const lie = (id: string, screenId: string, x: number, facing: 1 | -1, animTime: number, z = 18) => w.puppet(id, { kind: 'gisant', screenId, x, z, facing, anim: 'respire', animTime });
      lie('noye_o', 'drap_canal', 372, 1, 0); lie('noye_e', 'drap_canal', 435, -1, 5); lie('nord', 'drap_nord', 262, -1, 2.4); lie('sud', 'drap_sud', 262, 1, 7.7); lie('est', 'drap_est', 790, 1, 4);
      if (!f['lavoir_herse']) for (const [id, dx, z, t] of [['mains_a', CONTACT.chaine, 12, 0], ['mains_b', CONTACT.chaine + 21, 12, 2.7]] as const) w.puppet(id, { kind: 'gisant', screenId: 'mur_chaine', x: G.chain.x - dx, z, facing: 1, anim: 'retient_chaine', animTime: t });

      if (f['lavoir_roue']) { open.passerelle = 1; w.setWalkway('passerelle', true, LANE); } else w.hotspots.push({ id: 'roue', x: G.wheel.x, y: G.wheel.y + 6, r: 28, enabled: true, hint: true });
      if (f['lavoir_herse']) open.herse = 1; else room.solids.push(gate);
      if (typeof createImageBitmap === 'function') for (const k of ['passerelle', 'herse', 'roue'] as const) void strip(k).then(frames => { if (w.level !== this) return; const draw: DrawSprite = { frame: frames[0]!, ...SPRITES[k].at }; pieces[k] = { frames, draw }; if (k !== 'roue') w.extraSprites.push(draw); }); // l'image de la roue ne sert que pendant qu'il la tourne

      w.audio.music('silence', 1.5);
      if (at === 0) { save(w, 'start'); if (!w.revenu) w.run(arrive(w)); else w.player.pos.y = 212; /* devant la corde à linge : elle cacherait celui qui est couché */ }
    },
    update(w, dt) {
      const p = w.player.pos;
      for (const k of ['passerelle', 'herse'] as const) { const s = pieces[k]; if (s) s.draw.frame = s.frames[Math.round(open[k] * (s.frames.length - 1))]!; }
      if (pieces.roue) { const { draw, frames } = pieces.roue; draw.frame = frames[Math.floor(open.roue * frames.length + 1e-6) % frames.length]!; }
      // l'eau noire longe toute la salle : on l'entend toujours à sa hauteur
      w.audio.loop('canal', 'water', leaving ? null : { x: (G.canal.x0 + G.canal.x1) / 2, y: Math.max(200, p.y), gain: .3 });
      music(w, dt); silences.update(dt, score === 'lavoir');

      if (asleep) {
        if (!seen && p.x > 366 && !w.inEcho) { seen = true; w.run(reveal(w)); }
        const l = w.lantern, glare = l.lit && !w.player.veiled && Math.hypot(w.player.pos.x - giant.pos.x, w.player.pos.y - giant.pos.y) < 165;
        if (glare || fire(w, 'B1') || fire(w, 'B2') || p.x > G.canal.x1) w.run(wake(w));
      }
      if (!asleep) graze(w, dt);
      offres.update(dt, new Map(GISANTS.map(id => [id, w.puppets.get(id)!]))); linen(w, dt); chain(w, dt); frame(w); cadrer(w, dt); recueillir(w, dt); repit(w, dt);
      for (const id of ['nord', 'sud', 'est']) autre(w, id, w.puppets.get(id)!, dt);
      if (silences.on) murmur = Math.min(murmur, 3); if ((murmur -= dt) < 0) { murmur = 13 + (w.time % 7); w.run(moan(w)); }

      if (p.x > G.canal.x1 + 8 && !w.flags['lavoir_roue'] && reached !== 'berge_est') save(w, 'berge_est');
      if (!leaving && p.x > G.stairs.x0 && p.x < G.stairs.x1 && p.y < G.wallY + 2) { leaving = true; giant.state = 'script'; giant.anim = 'idle'; for (const m of KEEP) delete w.flags[slot(m)]; w.run(gravir(w)); }
    },
    onUse(w, id) {
      if (id !== 'roue' || w.flags['lavoir_roue']) return;
      w.flags['lavoir_roue'] = 1; w.hotspots.find(h => h.id === 'roue')!.enabled = false; w.setSolidShadow('pont', false, LANE, true); w.setBelief('pont', 0, LANE, true); w.run(wheel(w));
    },
    // le seau retrouve la trace ronde que d'autres seaux ont creusée dans la pierre : il s'y cale, et cela s'entend
    onPlace(w, o) {
      const i = o.model === 'seau' ? G.blocks.findIndex((b, k) => o.pos.z === b.h && Math.hypot(o.pos.x - TRACE.x[k]!, o.pos.y - (b.y0 + b.y1) / 2) < TRACE.r) : -1; if (i < 0) return;
      const b = G.blocks[i]!, la = { x: TRACE.x[i]!, y: (b.y0 + b.y1) / 2 }, de = { ...o.pos };
      w.run(function* () { yield* each(.12, k => { if (w.objects.includes(o)) { o.pos.x = de.x + (la.x - de.x) * k * k; o.pos.y = de.y + (la.y - de.y) * k * k; } }); w.audio.sfx('item_put', { ...la, of: 'seau', gain: .9, rate: 1.4 }); w.audio.sfx('grip', { ...la, gain: .5, rate: 1.3 }); w.burst('dust', { ...la, y: la.y + 4, z: b.h + 1 }, 4); }());
    },
    onBell(w) { if (asleep) w.run(wake(w)); },
    // la chaise se pose au bord de l'eau, en plein sur le chemin qu'ouvre son ombre : là, on la frôle
    frole: o => o.pos.z < 1 && o.pos.x > BRIDGE.x - 34 && o.pos.x < BRIDGE.x + 4 && o.pos.y > BRIDGE.y - 12 && o.pos.y < BRIDGE.y + BRIDGE.h + 12,
    // la bougie du souvenir meurt sous l'éteignoir
    onPuppetEvent(w, id, event) { if (event === 'eteint') w.audio.sfx('brazier_out', { x: w.puppets.get(id)?.x ?? 402, y: G.wallY, gain: .45, rate: 1.5 }); },
  };
}
