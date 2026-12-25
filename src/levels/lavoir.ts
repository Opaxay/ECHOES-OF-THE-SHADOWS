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
import type { DrawSprite, Flip, Frame, ItemId, MusicId, PlacedObject, Puppet, Rect, RoomDef, Vec2 } from '../core/types';
import { CONTACT, PUPPET_ANIMS } from '../puppets/index';
import type { EchoScene, Level, Script, Watcher, World } from './api';
import { LAVOIR, LAVOIR_GEO as G, LAVOIR_SPRITES as SPRITES } from './lavoir.room';
import { Silences } from './lavoir.silences';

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
const HEAT = 150, ROUND = ['ronde0', 'ronde2', 'ronde3', 'ronde8', 'ronde23', 'ronde14', 'ronde17', 'ronde19', 'ronde22', 'ronde24', 'ronde25'].map(spot);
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
const ease = (v: number, to: number, perSecond: number, dt: number) => (v < to ? Math.min(to, v + perSecond * dt) : Math.max(to, v - perSecond * dt));
function* each(seconds: number, f: (k: number) => void): Script { for (let t = 0; t < seconds; t += STEP) { f(t / seconds); yield 0; } f(1); }
/** Marche au pas de l'animation : les pieds ne glissent pas. */
function* stroll(p: Puppet, anim: string, to: number): Script {
  const v = PUPPET_ANIMS[p.kind][anim]!.vitesse ?? 20; act(p, anim); p.facing = to < p.x ? -1 : 1;
  while (Math.abs(to - p.x) > v * STEP) { p.x += p.facing * v * STEP; yield 0; } p.x = to;
}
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
  id: 'lavoir_soif', at: { x: 236, y: 330 }, r: 134, sketches: ['laveuses'],
  *play(w) {
    const on = 'drap_sud', z = 18, y = 364;
    yield* framed(w, { x: 253, y: 306 }, function* () {
      const near = w.puppet('soif_a', { kind: 'gisant', x: 233, z, screenId: on, facing: 1, anim: 'respire', alpha: 0 }), far = w.puppet('soif_b', { kind: 'gisant', x: 283, z, screenId: on, facing: -1, anim: 'respire', alpha: 0, animTime: 4 });
      const nurse = w.puppet('soif_l', { kind: 'laveuse', x: 206, z, screenId: on, facing: 1, anim: 'porte_eau', alpha: 0 });
      w.run(show(near, 1, .8)); w.run(show(far, 1, .8)); w.audio.sfx('dying_murmur', { x: far.x, y }); yield 1;
      w.run(show(nurse, 1, .6)); act(near, 'tend_main'); near.lookAt = { x: nurse.x, z: z + 40 };
      const walk = stroll(nurse, 'porte_eau', near.x + CONTACT.malade); let asked = false;
      // le second a entendu l'eau, lui aussi
      for (;;) { const n = walk.next(); if (n.done) break; near.lookAt = { x: nurse.x, z: z + 40 }; if (!asked && nurse.x > 230) { asked = true; act(far, 'tend_main'); w.audio.sfx('dying_murmur', { x: far.x, y, rate: 1.1 }); } yield n.value; }
      nurse.facing = -1; act(nurse, 'donne_boire'); yield 1;
      near.lookAt = undefined; act(near, 'boit_aide'); w.audio.sfx('drip', { x: near.x, y, gain: .8, delay: .9 }); w.audio.sfx('dying_relief', { x: near.x, y, delay: 1.6 }); far.lookAt = { x: nurse.x, z: z + 24 }; yield 5;
      nurse.facing = 1; act(nurse, 'debout'); yield .7;
      // elle se retourne : la main tendue retombe avant la coupe
      far.lookAt = undefined; act(far, 'se_detend'); w.audio.sfx('dying_relief', { x: far.x, y, gain: .6, rate: .8 }); yield 2.9;
      act(nurse, 'recule'); yield 2.2;
      for (const p of [near, far, nurse]) w.run(show(p, 0, .8)); yield .8;
    });
  },
};
/** Au bord d'un lit, entre l'enfant et le doigt : `seat` où quelqu'un se tient, `lamp` où il la pose, `bed` celui qu'on fait manger. La fin du jeu rejoue cet instant (frise.ts). */
const BEDSIDE = { seat: 407, lamp: 415, bed: 441 };
/** La cuillère, trois coups par bouchée (instants, s) ; à la toux elle s'arrête deux temps, puis reprend. */
const SPOON = [3, 3.5, 4, 5.5, 6, 6.5, 7.5, 8, 8.5, 9.5], COUGH = 4.5, CALL = 5;
/** Une lampe que personne ne tient. Le corps passe : elle monte au visage, redescend. Puis on fait manger quelqu'un, et rien ne l'en détourne. */
function* vigil(w: World, screenId: string, z: number, y: number, man: Puppet): Script {
  const sick = w.puppet('peur_b', { kind: 'gisant', x: BEDSIDE.bed, z, screenId, facing: 1, anim: 'respire', alpha: 0, animTime: 6 }), v = w.puppet('peur_v', { kind: 'lampe', x: BEDSIDE.seat, z, screenId, facing: 1, anim: 'au_visage', alpha: 0, animTime: 1.2 });
  w.run(show(sick, 1, .5)); w.run(show(v, 1, .5)); v.allure = 1.9; let t = 0, n = 0, coughed = false, called = false;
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
  id: 'lavoir_eteigneur', at: { x: 402, y: 190 }, r: 118, sketches: ['eteigneur_bougie', 'enfant_doigt'],
  *play(w) {
    const on = 'mur_cerfvolant', z = 12, y = G.wallY;
    yield* framed(w, { x: 403, y: 172 }, function* () {
      const bed = w.puppet('peur_a', { kind: 'gisant', x: 372, z, screenId: on, facing: -1, anim: 'respire', alpha: 0 }), man = w.puppet('peur_e', { kind: 'eteigneur', x: 460, z, screenId: on, facing: -1, anim: 'marche', alpha: 0 });
      w.run(show(bed, 1, .8)); w.run(show(man, 1, 1.2)); w.audio.sfx('watcher_toll', { x: 460, y, gain: .25, rate: 1.3 });
      yield* stroll(man, 'marche', 444); act(man, 'couvre_flamme'); yield 1.6; act(bed, 'tourne_tete'); bed.lookAt = { x: man.x - 30, z: z + 40 }; yield 2.62;
      // la flamme disparaît sous l'éteignoir : le corps entier se fige
      bed.lookAt = undefined; act(bed, 'terreur'); bed.dread = .8; w.audio.sfx('dying_terror', { x: bed.x, y, gain: .7 }); w.post.vignette = .75; yield 2.7;
      w.run(each(1.4, k => { w.post.vignette = .75 - .4 * k; })); act(bed, 'se_detend'); bed.dread = 0; act(man, 'incline_tete'); yield 2.6;
      // il emporte le corps : un battement de noir cache le fardeau qu'il charge
      w.run(show(bed, 0, .5)); yield* show(man, 0, .5); man.x = 398; act(man, 'emporte'); w.run(show(man, 1, .5)); const gone = w.run(stroll(man, 'emporte', 470)), lamp = w.run(vigil(w, on, z, y, man));
      const kid = w.puppet('peur_k', { kind: 'enfant', x: 342, z, screenId: on, facing: 1, anim: 'marche', alpha: 0 }), dog = w.puppet('peur_c', { kind: 'chien', x: 342, z, screenId: on, facing: 1, anim: 'marche', alpha: 0 });
      dog.lookAt = { x: BEDSIDE.lamp, z: z + 12 }; yield 2.2; w.run(show(kid, 1, .5)); const heel = w.run(stroll(dog, 'marche', 364)); w.run(show(dog, 1, .9)); w.run(show(man, 0, 1.6)); yield* stroll(kid, 'marche', 384); gone();
      act(kid, 'tousse', .4); const nurse = w.puppet('peur_l', { kind: 'laveuse', x: 442, z, screenId: on, facing: -1, anim: 'debout', alpha: 0 }); yield* show(nurse, 1, .6); heel(); act(dog, 'debout');
      act(nurse, 'montre_du_doigt'); yield .45; w.audio.sfx('washer_scream', { x: nurse.x, y, gain: .45 }); yield .55; act(kid, 'se_cache'); dog.lookAt = undefined; act(dog, 'gemit'); w.audio.sfx('dog_whine', { x: dog.x, y, gain: .6 }); yield 1.7;
      w.run(stroll(dog, 'court', 326)); w.run(show(dog, 0, .45)); w.run(show(kid, 0, .7)); yield* stroll(kid, 'court', 330);
      yield 1.2; lamp(); for (const id of ['peur_v', 'peur_b']) { const p = w.puppets.get(id); if (p) w.run(show(p, 0, .8)); } yield* show(nurse, 0, .8);
    });
  },
};

export default function lavoir(): Level {
  // copie : la herse fermée est un mur que ce niveau ajoute puis retire
  const room: RoomDef = { ...LAVOIR, solids: [...LAVOIR.solids] };
  const gate: Vec2[] = [{ x: G.stairs.x0, y: 0 }, { x: G.stairs.x1, y: 0 }, { x: G.stairs.x1, y: G.wallY + 1 }, { x: G.stairs.x0, y: G.wallY + 1 }];
  const pieces: { [k in Piece]?: { frames: Frame[]; draw: DrawSprite } } = {};
  /** 0 : passerelle levée, herse baissée ; 1 : ouvertes */
  const open: Record<Piece, number> = { passerelle: 0, herse: 0 };
  let giant: Watcher, silences: Silences, asleep = true, seen = false, leaving = false, choosing = false, reached = 'start', snuffs = 0;
  /** éveil des gisants du canal, leur peur, et tenue du pont (positif : il porte) */
  let thirst = 0, fright = 0, firm = 0, cupHeld = 0, bellHeld = 0, murmur = 5, score: MusicId = 'silence', scoreWait = 0, sound = false, grazed = 0, staged = false, reaching = false, shown = '', stir = 0;
  /** le héros éprouve une ombre que personne ne regarde ; la soif qu'on voit alors aux gisants */
  let essai = 0, appel = 0;

  const save = (w: World, id: string) => { reached = id; note(w); w.checkpoint(id); };
  const dead = (w: World) => ['noye_o', 'noye_e', 'nord', 'sud', 'est'].map(id => w.puppets.get(id)!);
  const hands = (w: World) => [w.puppets.get('mains_a')!, w.puppets.get('mains_b')!];
  const heroNear = (w: World, at: Vec2) => Math.hypot(w.player.pos.x - at.x, w.player.pos.y - at.y);

  /** L'arrivée : le noir, l'eau, puis les draps. */
  function* arrive(w: World): Script {
    const p = w.player; p.frozen = true; p.facing = 's'; p.pos = { x: S['start']!.x, y: 140 }; w.camera.focus = { x: 262, y: 190 }; w.camera.snap();
    yield .9; w.run(w.fade(0, 3.4)); yield 1.5;
    p.anim = 'walk'; p.animSpeed = .8; yield* pace(w, 26, S['start']!.y); p.anim = null; p.animSpeed = 1; yield .8; p.frozen = false; w.camera.focus = null;
  }
  /** On le voit avant de le craindre : le regard glisse sur l'autre rive, où un feu éclaire ce qui dort à genoux. */
  function* reveal(w: World): Script {
    w.camera.focus = { x: Math.max(556, w.player.pos.x + 150), y: 214 }; yield 1.4; w.audio.sfx('watcher_toll', { x: giant.pos.x, y: giant.pos.y, gain: .3, rate: .7 }); w.audio.sfx('bell_cracked', { ...giant.pos, gain: .25 });
    let t = 0; yield () => (t += STEP) > 3.2 || !asleep || w.player.pos.x < 300; if (asleep) { w.camera.focus = null; w.sketch('veilleur'); }
  }
  /** Il répond à la cloche. Puis on le laisse à ses sens : c'est sa vraie conduite qui fait la leçon. */
  function* wake(w: World): Script {
    asleep = false; giant.state = 'script'; giant.anim = 'sleep'; yield .6; yield () => !w.inEcho; yield .9; const calm = snuffs;
    const p = w.player, far = p.pos.x < 372 || p.pos.y > 372; if (far) { p.frozen = true; p.vel = { x: 0, y: 0 }; }
    w.camera.focus = { x: 612, y: 220 }; yield 1.1; giant.facing = -1; giant.anim = 'wake'; giant.animTime = 0; w.audio.sfx('watcher_toll', { ...giant.pos, gain: 1 }); w.audio.sfx('bell_cracked', { ...giant.pos, gain: .6 }); w.camera.shake(1.5, .8); yield 3.3;
    giant.state = 'ronde'; let t = 0; yield () => (t += STEP) > 14 || snuffs !== calm || (giant.state === 'retour' && !fire(w, 'B0')) || (!far && giant.pos.x < 560);
    w.camera.focus = null; if (far) p.frozen = false; w.sketch('veilleur'); if (reached === 'start') save(w, 'draps');
  }
  const fire = (w: World, id: string) => w.braziers.some(b => b.id === id && b.lit);

  /** La roue hurle. Il vient à la roue, et s'arrête à un mètre de qui n'a pas bougé. */
  function* wheel(w: World): Script {
    w.audio.sfx('grip', { ...G.wheel, rate: .85 }); yield .3; // ses mains se ferment sur le bois avant que tout hurle
    const p = w.player.pos, v = giant.pos, south = v.x < 560 || v.y > 300, dx = south ? -.45 : v.x - p.x, dy = south ? 1 : v.y - p.y, d = Math.hypot(dx, dy) || 1;
    // il s'arrête au bruit : le placer juste devant le héros, du côté d'où il vient, lui évite de marcher sur nous sans raison
    const at = { x: p.x + (dx / d) * 21, y: p.y + (dy / d) * 21 }, roar = () => { w.noise(at, 1100); };
    // la roue résonne encore dans le bronze : tant qu'il cherche, il ne sent plus aucune flamme
    giant.heat = 0; let t = 0;
    w.audio.sfx('wheel', G.wheel); w.camera.shake(2.5, 2.4); roar();
    yield* each(2.6, k => { open.passerelle = k * k * (.4 + .6 * k); });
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
      w.setBelief('chaine', 0, CHAIN_WALL); act(a, 'boit'); act(b, 'boit', .4); w.audio.sfx('dying_relief', { x: a.x, y }); save(w, 'herse'); yield 6.4;
      act(a, 'se_detend'); act(b, 'se_detend'); w.audio.sfx('dying_relief', { x: b.x, y, gain: .7, rate: .85 }); yield 3.4; w.run(show(b, 0, 4)); yield* show(a, 0, 4);
    } else {
      for (const g of [a, b]) { g.lookAt = undefined; act(g, 'terreur'); g.dread = 1; } w.audio.sfx('dying_terror', { x: a.x, y }); w.noise(CHAIN, 1100); w.camera.shake(3, .5); yield 1.2;
      act(a, 'lache', .9); act(b, 'lache', .7); w.audio.sfx('chain', CHAIN); w.audio.sfx('dying_terror', { x: b.x, y, rate: .85, gain: .8 }); w.noise(CHAIN, 1100); yield .5; w.audio.sfx('gate', { x: 950, y }); w.setBelief('chaine', 0, CHAIN_WALL);
      yield* each(.9, k => { open.herse = k * k; }); w.camera.shake(7, .5); w.burst('dust', { x: 950, y: G.wallY + 2, z: 90 }, 16); unbar(); save(w, 'herse');
      yield 2.4; act(a, 'terreur'); act(b, 'terreur');
    }
  }
  /**
   * Immobile dans le noir, on est invisible : la règle ne souffre pas d'exception. Son chemin ne passe donc jamais SUR un héros figé, il le frôle.
   * Le bruit garde ses droits : s'il vient chercher là où l'on a sonné, il trouve.
   */
  function graze(w: World, dt: number) {
    const p = w.player, v = giant, dx = v.pos.x - p.pos.x, dy = v.pos.y - p.pos.y, d = Math.hypot(dx, dy); if (d > 40) { grazed = 0; return; }
    const hidden = Math.hypot(p.vel.x, p.vel.y) < 6 && !(p.hasLantern && w.lantern.lit && !p.veiled), calm = v.state === 'ronde' || v.state === 'retour' || (v.state === 'cherche' && v.heat === 0);
    if (d >= 17 || d < 1 || !hidden || !calm || (grazed += dt) > 4) return;
    const k = 17 / d; v.pos = { x: p.pos.x + dx * k, y: p.pos.y + dy * k };
  }
  const unbar = () => { open.herse = 1; const i = room.solids.indexOf(gate); if (i >= 0) room.solids.splice(i, 1); };

  // ── présence des gisants ──
  /**
   * L'ombre va d'une rive à l'autre et personne ne la regarde : il y pose la main, elle s'enfonce dans l'eau.
   * La première fois, si rien ne le menace, son regard remonte vers ceux qui ont les yeux fermés.
   */
  function* sonder(w: World): Script {
    const p = w.player, at = { x: BRIDGE.x + 9, y: Math.min(BRIDGE.y + BRIDGE.h - 5, Math.max(BRIDGE.y + 5, p.pos.y)) }, seul = !w.flags['lavoir_seul'] && (asleep || giant.state === 'ronde') && heroNear(w, giant.pos) > 190;
    p.frozen = true; p.vel = { x: 0, y: 0 }; p.facing = 'e'; p.anim = 'kneel'; yield .72; w.audio.sfx('step_shadow', { ...at, gain: .6 }); yield .3;
    w.audio.sfx('belief_break', { ...at, gain: .8 }); w.audio.sfx('step_water', { ...at, gain: .7 }); w.ripple(at, 1.4); w.burst('splash', { ...at, z: 1 }, 5); yield .3; w.ripple({ x: at.x + 14, y: at.y }, 1); yield .45;
    if (seul) { w.flags['lavoir_seul'] = 1; appel = 3; w.camera.focus = { x: 424, y: 244 }; yield .5; w.audio.sfx('dying_murmur', { x: 392, y: 231, gain: .8 }); 
      // si le grand approche, on rend la main tout de suite
      for (let t = 0; t < 2.1 && (asleep || giant.state === 'ronde') && heroNear(w, giant.pos) > 150; t += .1) yield .1;
      w.camera.focus = null; }
    p.anim = 'rise'; yield .5; p.anim = null; p.frozen = false;
  }
  function* moan(w: World): Script { const near = dead(w).filter(p => heroNear(w, { x: p.x, y: screenY(p) }) < 210); const p = near[Math.floor(w.time * 7) % Math.max(1, near.length)]; if (p) w.audio.sfx('dying_murmur', { x: p.x, y: screenY(p), gain: silences.on ? .13 : .32, rate: .9 + (w.time % 1) * .2 }); }
  const screenY = (p: Puppet) => room.screens.find(s => s.id === p.screenId)!.y;
  /** Sans rien à désirer, ils tournent la tête vers la flamme la plus proche. */
  function idle(w: World, p: Puppet) {
    if (silences.on) { act(p, 'tourne_tete'); p.lookAt = { x: w.player.pos.x, z: 34 }; return; } // toutes les têtes, d'un seul mouvement
    const y = screenY(p), l = w.mainLight({ x: p.x, y: y + 2, z: p.z + 6 }), d = l ? Math.hypot(l.pos.x - p.x, l.pos.y - y) : 999;
    if (l && d < l.radius * .72) { act(p, 'tourne_tete'); p.lookAt = { x: l.pos.x, z: l.pos.z + 8 }; } else { act(p, 'respire'); p.lookAt = undefined; }
  }

  function linen(w: World, dt: number) {
    const [o, e] = dead(w) as [Puppet, Puppet], cup = w.findShape('coupe', 'drap_canal', LINEN, { minH: 22, strict: w.threshold(1, 'confiance') }), bell = w.findShape('cloche', 'drap_canal', LINEN, { minH: 22, strict: w.threshold(1, 'peur') });
    const was = fright; fright = ease(fright, bell && !cup ? 1 : 0, bell ? 2 : .5, dt); thirst = ease(thirst, cup && fright < .2 ? 1 : 0, cup ? 1.1 : 1.8, dt);
    if (was < .5 && fright >= .5) { w.audio.sfx('dying_terror', { x: o.x, y: 231, gain: .7 }); w.noise({ x: 403, y: 240 }, 190); }
    // une main sort du drap vers la coupe
    if (!reaching && thirst > .15) { reaching = true; w.audio.sfx('step_cloth', { x: 403, y: 231, gain: .4, rate: .8 }); w.audio.sfx('dying_murmur', { x: o.x, y: 231, gain: .5, rate: 1.1 }); } else if (thirst < .02) reaching = false;
    const spans = w.flags['lavoir_roue'] ? 0 : w.bridgeCoverage(BRIDGE, 'x'), eager = thirst > .85;
    for (const p of [o, e]) {
      p.dread = fright; p.eyes = ease(p.eyes, silences.on ? .7 : thirst * (eager && spans > .4 ? 1 : .7), 1.6, dt);
      if (fright > .15) { act(p, 'terreur'); p.lookAt = undefined; } else if (appel > 0 && thirst <= .15) { act(p, 'tend_main'); p.lookAt = { x: p.x + 10, z: 62 }; } else if (thirst > .15) { act(p, 'tend_main'); /* la main suit le regard : assez haut pour qu'on la voie au-dessus du corps */ p.lookAt = eager && spans > .4 ? { x: G.canal.x0 + 20, z: 18 + (G.canal.x0 + 20 - p.x) * .6 } : cup ? { x: cup.x, z: 74 } : p.lookAt; } else idle(w, p);
    }
    if (cup) w.setBelief('coupe', thirst * .8, { x: cup.x - cup.widthPx / 2 - 2, y: cup.z, w: cup.widthPx + 4, h: cup.heightPx + 3 }); else w.setBelief('coupe', 0, LINEN);
    if (w.flags['lavoir_roue']) return;
    // un instant d'avance pour naître, un instant de sursis pour mourir : on a le temps de le sentir céder
    firm = eager && spans >= .98 ? Math.min(.5, Math.max(0, firm) + dt) : Math.max(0, firm - dt); const solid = w.player.pos.x > BRIDGE.x && w.player.pos.x < BRIDGE.x + BRIDGE.w ? firm > 0 : firm > .3;
    w.setSolidShadow('pont', solid, LANE, true);
    const q = w.player; appel -= dt;
    if (spans >= .98 && !solid && thirst < .05 && fright < .05 && !q.frozen && !q.veiled && !w.inEcho && w.input.move.x > .5 && q.pos.x > BRIDGE.x - 18 && q.pos.x < BRIDGE.x && q.pos.y > BRIDGE.y - 2 && q.pos.y < BRIDGE.y + BRIDGE.h + 2) { if ((essai += dt) > .16) { essai = -1.5; w.run(sonder(w)); } } else essai = 0;
    // sans témoin, l'ombre complète frissonne à peine : il lui manque quelqu'un
    w.setBelief('pont', solid || spans < .35 ? 0 : spans * (eager ? .7 : .26 + .24 * thirst), LANE, true);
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
    if (m) w.setBelief('chaine', cup ? .2 + .8 * cupHeld : .15 + .5 * bellHeld, { x: m.x - m.widthPx / 2 - 2, y: m.z, w: m.widthPx + 4, h: m.heightPx + 3 }); else w.setBelief('chaine', 0, CHAIN_WALL);
    if (cupHeld >= 1) w.run(release(w, true)); else if (bellHeld >= 1) w.run(release(w, false));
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
      giant = { id: 'veilleur', pos: start, facing: -1, state: asleep ? 'dort' : 'ronde', path: ROUND.map(q => ({ ...q })), speed: 30, hearing: 100, heat: HEAT, target: null, anim: asleep ? 'sleep' : 'idle', animTime: 0 }; w.watchers.push(giant); silences = new Silences(w, giant);

      const lie = (id: string, screenId: string, x: number, facing: 1 | -1, animTime: number, z = 18) => w.puppet(id, { kind: 'gisant', screenId, x, z, facing, anim: 'respire', animTime });
      lie('noye_o', 'drap_canal', 372, 1, 0); lie('noye_e', 'drap_canal', 435, -1, 5); lie('nord', 'drap_nord', 262, -1, 2.4); lie('sud', 'drap_sud', 262, 1, 7.7); lie('est', 'drap_est', 790, 1, 4);
      if (!f['lavoir_herse']) for (const [id, dx, z, t] of [['mains_a', CONTACT.chaine, 12, 0], ['mains_b', CONTACT.chaine + 21, 12, 2.7]] as const) w.puppet(id, { kind: 'gisant', screenId: 'mur_chaine', x: G.chain.x - dx, z, facing: 1, anim: 'retient_chaine', animTime: t });

      if (f['lavoir_roue']) { open.passerelle = 1; w.setWalkway('passerelle', true, LANE); } else w.hotspots.push({ id: 'roue', x: G.wheel.x, y: G.wheel.y + 6, r: 28, enabled: true, hint: true });
      if (f['lavoir_herse']) open.herse = 1; else room.solids.push(gate);
      if (typeof createImageBitmap === 'function') for (const k of ['passerelle', 'herse'] as const) void strip(k).then(frames => { if (w.level !== this) return; const draw: DrawSprite = { frame: frames[0]!, ...SPRITES[k].at }; pieces[k] = { frames, draw }; w.extraSprites.push(draw); });

      w.audio.music('silence', 1.5);
      if (at === 0) { save(w, 'start'); w.run(arrive(w)); }
    },
    update(w, dt) {
      const p = w.player.pos;
      for (const k of ['passerelle', 'herse'] as const) { const s = pieces[k]; if (s) s.draw.frame = s.frames[Math.round(open[k] * (s.frames.length - 1))]!; }
      // l'eau noire longe toute la salle : on l'entend toujours à sa hauteur
      w.audio.loop('canal', 'water', leaving ? null : { x: (G.canal.x0 + G.canal.x1) / 2, y: Math.max(200, p.y), gain: .3 });
      music(w, dt); silences.update(dt, score === 'lavoir');

      if (asleep) {
        if (!seen && p.x > 366 && !w.inEcho) { seen = true; w.run(reveal(w)); }
        const l = w.lantern, glare = l.lit && !w.player.veiled && Math.hypot(w.player.pos.x - giant.pos.x, w.player.pos.y - giant.pos.y) < 165;
        if (glare || fire(w, 'B1') || fire(w, 'B2') || p.x > G.canal.x1) w.run(wake(w));
      }
      if (!asleep) graze(w, dt);
      linen(w, dt); chain(w, dt); frame(w);
      const [, , north, south, east] = dead(w); for (const q of [north!, south!, east!]) { idle(w, q); q.eyes = ease(q.eyes, silences.on ? .7 : 0, 1.6, dt); q.dread = ease(q.dread, Math.hypot(giant.pos.x - q.x, giant.pos.y - screenY(q)) < 90 && !asleep ? .5 : 0, 1, dt); }
      if (silences.on) murmur = Math.min(murmur, 3); if ((murmur -= dt) < 0) { murmur = 13 + (w.time % 7); w.run(moan(w)); }

      if (p.x > G.canal.x1 + 8 && !w.flags['lavoir_roue'] && reached !== 'berge_est') save(w, 'berge_est');
      if (!leaving && p.x > G.stairs.x0 && p.x < G.stairs.x1 && p.y < G.wallY - 7) {
        leaving = true; giant.state = 'script'; giant.anim = 'idle'; for (const m of KEEP) delete w.flags[slot(m)]; w.goto('seuil', 'start');
        w.player.anim = 'walk'; w.player.facing = 'n'; w.run(pace(w, -18, 0));
      }
    },
    onUse(w, id) {
      if (id !== 'roue' || w.flags['lavoir_roue']) return;
      w.flags['lavoir_roue'] = 1; w.hotspots.find(h => h.id === 'roue')!.enabled = false; w.setSolidShadow('pont', false, LANE, true); w.setBelief('pont', 0, LANE, true); w.run(wheel(w));
    },
    onBell(w) { if (asleep) w.run(wake(w)); },
    // la bougie du souvenir meurt sous l'éteignoir
    onPuppetEvent(w, id, event) { if (event === 'eteint') w.audio.sfx('brazier_out', { x: w.puppets.get(id)?.x ?? 402, y: G.wallY, gain: .45, rate: 1.5 }); },
    onSnuffed(w) { snuffs++; giant.heat = HEAT; w.camera.focus = null; },
  };
}
