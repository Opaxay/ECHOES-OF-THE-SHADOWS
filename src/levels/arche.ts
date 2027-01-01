/**
 * L'ARCHE. Une rue accoudée qui nous regarde, une porte qui ne tient que parce qu'on y croit, et un mur.
 * Solutions et vérité du lieu : docs/SPOILERS_HISTOIRE.md, épisode 2, lieu 3. Cotes : arche.room.ts.
 */
import type { DrawSprite, ItemId, MusicId, PlacedObject, PropId, Rect, RGB } from '../core/types';
import { PUPPET_ANIMS } from '../puppets';
import type { EchoScene, Level, Script, World } from './api';
import { fremir, maison, oiseauLoin, porteOmbre, vitreNoire, voletsClairs } from './arche.dessins';
import { ARCHE, CADRE, MAISONS, PLACE, PLAN, RUE, bordCamera } from './arche.room';
import { Foule } from './foule';
import { joue, pendant, va } from './seuil.echos';
import { jusqua } from './puits.echos';
import { aPortee } from './bloque';

const S = ARCHE.spawn, PAS = 1 / 60, P = PLAN, V = P.passage, PIED = P.arche.n, AXE = (V.x0 + V.x1) / 2;
/** L'ordre où il est passé, et combien de fois il a frappé. */
const CHEMIN = [['m2', 3], ['m4', 3], ['m1', 2], ['m5', 1]] as const;
/** Deux personnes par fenêtre, une fenêtre par famille, dans l'ordre de CHEMIN. */
const GENS = { m2: [1, 7], m4: [5, 4], m1: [0, 2], m5: [6, 8] } as const;
/** Ces deux-là sont trop petits pour qu'on voie leur bras derrière la vitre : c'est l'autre qui montre. */
const ENFANTS = 5;
/** Coups : silence qui clôt une série ; deux coups d'une même paire ; ce que la pause entre deux paires a de plus long. */
const COUPS = { fin: 1.25, paire: .62, pause: 1.25 };
/** Ce qu'il reste de la porte selon le nombre de familles qui ne regardent plus. */
const EPAISSEUR = [1, .74, .5, .28, 0];
/** Devant la porte entrouverte : où l'enfant doit se tenir (sur le bois, pas dans le noir de l'embrasure), et où on le cherche. */
const SEUIL = { x0: 1119, x1: 1160 }, /** tranche du battant */ BATTANT = 1116, CADRE_ENFANT: Rect = { x: 1068, y: 0, w: 110, h: 72 };
const BOUCHON = [{ x: V.x0 - 2, y: 0 }, { x: V.x1 + 2, y: 0 }, { x: V.x1 + 2, y: PIED + 4 }, { x: V.x0 - 2, y: PIED + 4 }];
/** La dernière place : jamais de temps mort. s avant que la scène parte d'elle-même, et l'endroit qui la fait partir ; le temps qu'on a pour répondre, quand on redit le signe et quand on montre la touche ; jusqu'où l'on s'écarte alors, px. */
const FIN = { attend: 4, seuil: 352, repond: 11, redit: 5.5, touche: 2, laisse: 30 } as const;
const borne = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v)), lisse = (a: number, b: number, v: number) => { const k = borne((v - a) / (b - a), 0, 1); return k * k * (3 - 2 * k); };

export default function arche(): Level {
  const salle = { ...ARCHE, solids: [...ARCHE.solids, BOUCHON] };
  let w!: World, rue!: Foule, musique = '', occupe = false, t = 0;
  /** familles qui se cachent les yeux ; ce qu'on voit de la porte */
  const cachees = new Set<string>(); let porte: DrawSprite | null = null, epais = 1, sursaut = 0, bruit = 0, phase = 0, emoi = 0, partie = false;
  /** coups en cours : porte, instants ; coups demandés pendant qu'il frappe déjà */
  let serie: { id: string; at: number[] } | null = null, attente = 0;
  let enfant = 0, passe = false, corbeau = 0, salue = -9;
  /** la place */
  let devant = false, vu = 0, fini = false, signal = false, /** c'est à nous de répondre */ aNous = false, jour = 1, nuit = 0; const oiseau = { x: 758, y: 21, vx: 0, vy: 0, la: false, s: null as DrawSprite | null };
  const vitres = new Map<string, DrawSprite>(), clairs = new Map<string, DrawSprite>();

  const jouer = (id: MusicId, fondu: number) => { if (musique !== id) { musique = id; w.audio.music(id, fondu); } };
  const seuilDe = (id: string) => { const m = maison(id); return { x: (m.porte.x0 + m.porte.x1) / 2, y: m.n }; };
  const famille = (id: string) => { const i = CHEMIN.findIndex(c => c[0] === id); return i < 0 ? [] : [i * 2, i * 2 + 1]; };
  const son = (id: Parameters<World['audio']['sfx']>[0], at: { x: number; y: number }, gain = 1, rate = 1) => { w.audio.sfx(id, { x: at.x, y: at.y, gain, rate }); };

  // ───── ceux qui regardent ─────
  function cacher(id: string, retard = 0) {
    if (cachees.has(id)) return; cachees.add(id); emoi = 1; famille(id).forEach((i, n) => w.run((function* (): Script { yield retard + n * .16; if (cachees.has(id)) rue.geste(i, 'cache_yeux'); })()));
  }
  function rouvrir(id: string) { if (cachees.delete(id)) { emoi = 1; famille(id).forEach((i, n) => w.run((function* (): Script { yield .25 + n * .5; if (!cachees.has(id)) rue.geste(i, null); })())); } }
  /** Un coup sourd de l'autre côté de la grande porte. Les plus proches se cachent, et ce qu'ils ne regardent plus s'amincit. */
  function* secousse(): Script {
    bruit = 55; son('knock_loud', { x: P.arche.axe, y: PIED }, 1.1, .62); son('beam', { x: P.arche.axe, y: PIED }, .35, .8); w.camera.shake(1.6, .22); w.burst('dust', { x: P.arche.axe, y: PIED + 8, z: 44 }, 14);
    const proches = ['m5', 'm4'].filter(id => !cachees.has(id)); proches.forEach((id, n) => { famille(id).forEach(i => w.run((function* (): Script { yield .1 + n * .25; rue.geste(i, 'cache_yeux'); })())); });
    yield .3; sursaut = proches.length; emoi = 1; yield 2.7; sursaut = 0; for (const id of proches) if (!cachees.has(id)) famille(id).forEach(i => { rue.geste(i, null); });
  }

  // ───── frapper ─────
  function* frapper(id: string): Script {
    const p = w.player, d = seuilDe(id); occupe = true; p.frozen = true; p.facing = 'n'; let premier = true;
    // il s'approche du bois : on ne frappe pas dans le vide
    const x0 = p.pos.x, y0 = p.pos.y, dx = borne(borne(x0, d.x - 9, d.x + 9) - x0, -13, 13), dy = borne(d.y + 13 - y0, -13, 0);
    for (;;) {
      if (!premier) attente--; p.anim = null; yield 0; yield* aPortee(w, premier ? x0 + dx : p.pos.x, premier ? y0 + dy : p.pos.y, 'knock', .13); premier = false;
      son('knock', d, 1, id === 'm3' ? .74 : .88 + .03 * Math.sin(w.time * 7)); w.camera.shake(.6, .08); w.noise(d, 160); yield .13;
      // un appui dans les dernières images du geste compte encore, même pendant celle où il finit
      const fin = t + .1; yield () => attente > 0 || t >= fin; if (attente <= 0 && !w.input.pressed('use')) break;
    }
    p.anim = null; p.frozen = false; occupe = false;
  }
  /** Deux coups, un temps, deux coups : pas les siens. Ceux de quelqu'un d'autre. */
  function deuxDeux(at: readonly number[]) { if (at.length !== 4) return false; const [a, b, c] = [at[1]! - at[0]!, at[2]! - at[1]!, at[3]! - at[2]!]; return a < COUPS.paire && c < COUPS.paire && b > COUPS.pause * Math.max(a, c); }
  function juger(id: string, at: readonly number[]) {
    if (w.flags.arche_porte) return;
    if (deuxDeux(at)) { w.flags.arche_deux = 1; w.run(tous()); return; }
    const rang = CHEMIN.findIndex(c => c[0] === id); if (rang < 0 || cachees.has(id)) return;
    const suivant = CHEMIN.findIndex(c => !cachees.has(c[0])), nombre = CHEMIN[rang]![1] === at.length;
    if (rang === suivant && nombre) { cacher(id, .35); son('gasp', { x: maison(id).baie!.x0 + 20, y: PIED }, .5, 1.1); if (cachees.size === CHEMIN.length) w.run(ouvrir(1.6)); return; }
    // le bon nombre au mauvais moment : ils ont failli ; sinon ils nous montrent du doigt. Dans les deux cas, la dernière maison regarde à nouveau
    const [a, b] = famille(id); if (nombre) { w.run((function* (): Script { yield .35; for (const i of [a!, b!]) rue.geste(i, 'cache_yeux'); yield 1.1; if (!cachees.has(id)) for (const i of [a!, b!]) rue.geste(i, null); })()); } else w.run((function* (): Script { const grand = GENS[CHEMIN[rang]![0]][0] === ENFANTS ? b! : a!; yield .4; rue.geste(grand, 'montre_du_doigt'); yield 2.6; if (!cachees.has(id)) rue.geste(grand, null); })());
    const der = CHEMIN[suivant - 1]; if (der) rouvrir(der[0]);
  }
  function* tous(): Script { son('gasp', w.player.pos, 1, .9); w.audio.sfx('shutters', { x: w.player.pos.x, y: PIED, gain: .5 }); for (const [id] of CHEMIN) cacher(id, .05); yield* ouvrir(1.2); }

  // ───── la porte ─────
  function degager() { const i = salle.solids.indexOf(BOUCHON); if (i >= 0) salle.solids.splice(i, 1); w.ambience.sunChannel = 'g'; epais = 0; w.hotspots.find(h => h.id === 'm6')!.enabled = false; if (porte) porte.alpha = 0; w.audio.loop('passage', 'wind', { x: AXE, y: PIED, gain: .55 }); }
  /** Plus personne ne regarde. Elle ne s'ouvre pas : elle n'est plus là. */
  function* ouvrir(delai: number): Script {
    if (w.flags.arche_porte) return; w.flags.arche_porte = 1; yield delai; w.audio.hush?.({ depth: 1, fade: .5, keep: ['corps'] }); yield .9; partie = true; yield () => epais <= 0;
    w.audio.hush?.(null, 1.4); degager(); w.burst('dust', { x: AXE, y: PIED + 6, z: 24 }, 18); son('sheet_off', { x: AXE, y: PIED }, .5, .6); w.checkpoint('placette');
  }

  // ───── la dernière maison ─────
  const caisse = P.offrande.marche;
  const manteau = { x: caisse.x - 4, y: caisse.y + 2 }, POT = { x: caisse.x + 11, y: caisse.y + 4, z: 0 };
  const sansPot = () => !w.objects.some(o => o.model === 'pot') && !w.player.bag.includes('pot');
  /** Le pot était dans le manteau : il en tombe par-derrière quand les bottines touchent, rebondit d'une hanche sur l'autre, et se redresse. */
  function* verser(): Script {
    if (!sansPot()) return; yield .16; const o = w.addObject('pot_penche', { x: manteau.x + 1, y: manteau.y - 4, z: 5 }, 8), de = { ...o.pos }, vers = (q: number, z: number) => { o.pos = { x: de.x + (POT.x - de.x) * q, y: de.y + (POT.y - de.y) * q * q, z }; };
    yield* pendant(.26, k => { vers(.66 * k, 5 + 14 * k - 19 * k * k); }); son('item_put', o.pos, .5, 1.3); yield .1;
    pose(o, 'pot', 4); yield* pendant(.15, k => { vers(.66 + .34 * k, 9 * k * (1 - k)); }); pose(o, 'pot_penche', 0); son('item_put', o.pos, .25, 1.45); yield .12; pose(o, 'pot', 4); yield .1; pose(o, 'pot_penche', 8); yield .06; w.removeObject(o.uid); w.addObject('pot', { ...POT }, 4);
  }
  const pose = (o: PlacedObject, model: ItemId | PropId, yaw = o.yaw, flip: PlacedObject['flip'] = 0) => { o.model = model; o.yaw = yaw; o.flip = flip; };
  /** Il n'y a plus personne dedans : les épaules lâchent, le bas s'étale, le col bascule. */
  function* affaisser(o: PlacedObject): Script {
    const z = o.pos.z; if (o.flip) pose(o, 'manteau_3'); w.run(pendant(.42, k => { o.pos = { ...o.pos, z: z * (1 - k * k) }; }));
    for (const [n, d] of [[1, .12], [2, .09], [3, .08], [4, .08], [5, .1], [6, 0]] as const) { if (n === 3) { son('sheet_off', o.pos, .5, .78); w.burst('dust', { ...o.pos, y: o.pos.y + 3, z: 1 }, 6); } pose(o, `manteau_${n}`); yield d; }
  }
  /** La cruche n'est plus sur rien : elle tombe, se couche, et roule jusqu'au bord du noir. Un huitième de tour tous les 4,4 px. */
  function* rouler(o: PlacedObject, sol: number): Script {
    const { x, y, z } = o.pos, bout = borne(x - 24, 1106, 1120), chute = Math.max(.1, Math.sqrt(z / 210)), x1 = x - 3; pose(o, 'pot_penche', 8);
    yield* pendant(chute, k => { o.pos = { x: x + (x1 - x) * k, y: y + (sol - y) * k, z: z * (1 - k * k) }; }); pose(o, 'pot', 4, 2); son('item_drop', o.pos, .75, 1.12); w.camera.shake(.5, .07);
    // elle va jusqu'au bout, dépasse un peu, revient
    let huit = 0; const d = Math.abs(bout - x1), sens = Math.sign(bout - x1); yield* pendant(1.75, k => {
      const fait = d * (1 - (1 - Math.min(1, k / .8)) ** 2.1) + (k > .8 ? -1.8 * Math.sin((k - .8) / .2 * Math.PI * .5) : 0) + 1.8 * Math.min(1, k / .8), n = ((Math.round(-sens * fait / 4.4) % 8) + 8) % 8;
      o.pos = { x: x1 + sens * fait, y: sol, z: k < .16 ? 2.2 * Math.sin(k / .16 * Math.PI) : 0 }; if (n !== huit) { huit = n; pose(o, n ? `pot_${n as 1}` : 'pot', 4, 2); }
    });
  }
  /** Il rend ce qu'il avait pris, puis se perche au crochet de la porte et attend qu'on ait vu. */
  function* offrir(): Script { corbeau = 1; yield 1.1; if (w.flags.rue || devant) return; let rendu = false; w.crow(manteau, { carrying: 'manteau', drop: true, seconds: 3.2, onDrop: () => { rendu = true; w.run(verser()); }, then: { x: P.offrande.crochet.x + 1, y: maison('m6').n + 2, z: P.offrande.crochet.z + 3 } }); yield () => rendu; yield 2.2; if (w.crowAlive) son('crow', manteau, .5); }
  /** Il n'a jamais frappé à celle-ci : elle bâillait. */
  function* entrer(m: NonNullable<ReturnType<World['findShape']>>): Script {
    const p = w.player, m6 = maison('m6'), h = m.heightPx, cadre = (x: number): Rect => ({ x: x - 13, y: 0, w: 26, h: h + 3 }); occupe = true; p.frozen = true; w.flags.rue = 1; w.camera.focus = { x: 1010, y: 175 };
    w.audio.hush?.({ depth: .8, fade: 1.2, keep: ['corps', 'choice_low', 'sheet_off', 'item_drop', 'step_stone', 'shutter_open'] }); w.setBelief('lui', 1, cadre(m.x), false, { reelle: true }); w.weigh(.3); yield 1.3;
    // son ombre, telle qu'on l'a composée : c'est d'elle qu'il sort. Près du bord du battant, il naît déjà à portée de main
    const coin = { x: Math.round(m.x) - 40, z: 0 }, tenu = w.held, releve = w.mask({ light: m.light, target: { kind: 'wall', y: m6.n, rect: { x: coin.x, y: 0, w: 80, h: 76 } }, cell: 1, lisse: true });
    // ce qu'il avait encore en main, il le pose à ses pieds : son ombre, elle, est déjà prise
    if (tenu) { const o = w.addObject(tenu.model, tenu.pos, tenu.yaw, tenu.flip), z = tenu.pos.z; w.run(pendant(.3, k => { o.pos = { ...o.pos, z: z * (1 - k * k) }; if (k >= 1 && z) son('item_put', o.pos, .5, 1.1); })); } w.unload(true);
    const scale = borne(h / 33, .8, 1.4), bord = BATTANT + 8 * scale, pres = Math.abs(m.x - bord) < 8, ombre = { ...coin, w: releve.w, h: releve.h, bits: releve.bits, tete: 0, pieds: 0 };
    const e = w.puppet('petit', { kind: 'enfant', x: pres ? bord : m.x, z: pres ? 3 : 0, screenId: 'm6_seuil', anim: 'sort_manteau', facing: -1, alpha: 0, scale, fin: true, quitte: ombre }); yield* pendant(.7, k => { e.alpha = k; e.animTime = 0; w.setBelief('lui', 1 - k, cadre(m.x)); });
    const restes = w.objects.filter(o => (o.model === 'manteau' || o.model === 'pot') && o.pos.x > 1062), pot = restes.find(o => o.model === 'pot'), laine = restes.filter(o => o.model === 'manteau'); for (const o of restes) o.castsShadow = false;
    w.run(pendant(4, k => { const s = k * 4, souffle = .13 * Math.sin(Math.min(1, s / 1.5) * Math.PI * 2 - Math.PI / 2) + .13; ombre.pieds = s < 1.5 ? souffle : lisse(1.7, 3.5, s); ombre.tete = s < 1.5 ? souffle : lisse(2, 3.9, s); }));
    yield 3.5; for (const o of laine) w.run(affaisser(o)); yield .22; if (pot) { w.run(rouler(pot, Math.max(pot.pos.y, ...laine.map(o => o.pos.y)) + 9)); }
    // il suit des yeux ce qui roule, puis il cherche qui tenait la lampe
    yield 1.25; if (pot) for (let s = 0; s < 1.5; s += PAS) { e.lookAt = { x: pot.pos.x, z: 20 }; yield 0; } e.lookAt = undefined; yield .55; const cote = p.pos.x < e.x - 6 ? -1 : 1; e.lookAt = { x: e.x + cote * Math.max(20, Math.abs(p.pos.x - e.x)), z: 34 }; yield 2; e.lookAt = undefined; e.quitte = undefined; yield .5;
    if (!pres) { const z0 = e.z, x0 = e.x; w.run((function* (): Script { while (e.x > bord) { e.z = z0 + (3 - z0) * borne((x0 - e.x) / 8, 0, 1); yield 0; } })()); yield* va(e, bord); }
    joue(e, 'entre'); yield* jusqua(e); w.removePuppet('petit');
    // ce qu'il a laissé part avec lui
    for (const o of restes) { w.burst('ash', { ...o.pos, z: o.pos.z + 5 }, 7); } yield* pendant(1.3, k => { for (const o of restes) o.trame = 1.6 * k; }); for (const o of restes) w.removeObject(o.uid); yield 1.4;
    // une lampe, derrière un volet. Puis une autre. Mille ans trop tard.
    allumer(m6.id); yield 2.1; w.audio.hush?.(null, 5); allumer('m5'); yield 1.2; for (const id of ['m4', 'm2', 'm1']) { allumer(id); yield .5; }
    for (const [id] of [...CHEMIN].reverse()) { rouvrir(id); w.run((function* (): Script { yield 1.4; rue.geste(famille(id)[0]!, 'leve_lampe'); yield 4.4; rue.geste(famille(id)[0]!, null); })()); yield .3; }
    yield 1.6; w.camera.focus = null; p.frozen = false; occupe = false; w.checkpoint('placette');
  }
  function allumer(id: string, vite = false) {
    const m = maison(id), v = m.volets!, s = clairs.get(id)!, l = { id: 'clair_' + id, pos: { x: (v.x0 + v.x1) / 2, y: m.n + 12, z: v.z0 + 10 }, radius: 74, color: [1.1, .66, .3] as RGB, intensity: 0, flicker: .25, castsShadow: false }; if (id === 'm6' || id === 'm5') w.lights.push(l);
    if (vite) { s.alpha = 1; l.intensity = .5; return; } son('shutter_open', { x: l.pos.x, y: m.n }, .4, 1.15); w.run(pendant(.7, k => { s.alpha = k; l.intensity = .5 * k; }));
  }
  /** L'ombre qu'on compose devant la porte entrouverte. */
  function chercher(dt: number) {
    if (occupe || w.inEcho || w.flags.rue || !w.flags.arche_porte || ![...w.objects, ...(w.held ? [w.held] : [])].some(o => o.model === 'manteau')) { enfant = 0; return; }
    const m = w.findShape('enfant', 'm6', CADRE_ENFANT, { strict: w.threshold(1, 'confiance'), minH: 24, maxH: 62 }), la = !!m && m.x > SEUIL.x0 && m.x < SEUIL.x1; enfant = borne(enfant + (la ? dt : -dt * 2), 0, 1.2);
    w.setBelief('lui', m ? (la ? .3 + .5 * enfant : .2) : 0, m ? { x: m.x - 13, y: 0, w: 26, h: m.heightPx + 3 } : CADRE_ENFANT); if (enfant >= 1.2) w.run(entrer(m!));
  }

  // ───── le passage, puis la place ─────
  function* passer(): Script {
    const p = w.player; passe = occupe = true; p.frozen = true; if (!w.flags.rue) { w.flags.rue = -1; w.grace = Math.max(-1, w.grace - .1); } p.facing = 'n'; p.anim = 'walk'; p.animSpeed = .8; const y0 = p.pos.y, x0 = p.pos.x;
    jouer('silence', 2.4); w.run(w.fade(1, .9)); yield* pendant(1, k => { p.pos.x = x0 + (AXE - x0) * k; p.pos.y = y0 - 15 * k; }); p.anim = null; p.animSpeed = 1; w.removePuppet('petit'); yield .9;
    arriver(); w.camera.snap(); yield .3; w.checkpoint('place'); w.run(w.fade(0, 2.2)); yield .8; p.frozen = false; occupe = false;
  }
  function arriver() {
    const p = w.player; devant = true; rue.retire(); w.unload(true); w.audio.loop('passage', 'wind', null); p.pos.x = S.place!.x; p.pos.y = S.place!.y; p.vel.x = p.vel.y = 0; p.facing = 'n';
    w.lantern.carried = p.hasLantern = true; w.lantern.lit = true; for (const h of w.hotspots) h.enabled = false; jouer('silence', .5); oiseau.la = true; oiseau.s = { frame: oiseauLoin(0), x: 0, y: P.place.n + 2, z: 0 }; w.extraSprites.push(oiseau.s);
  }
  /** Toute la lumière du monde baisse, deux fois. */
  function* baisser(): Script {
    for (let n = 0; n < 2; n++) { w.input.rumble(.1, .04, 220); yield* pendant(.42, k => { jour = 1 - .68 * k * (2 - k); }); yield .3; yield* pendant(.5, k => { jour = .32 + .68 * k * k; }); jour = 1; yield n ? 0 : .62; }
  }
  /**
   * À peine entré, il monte de lui-même jusqu'au pied du mur et lève la tête ; la lumière baisse deux fois. Alors on reprend la main : c'est un bonjour, on sait y répondre.
   * Sans réponse elle le redit une fois, puis la nuit passe. On n'attend jamais sans rien voir venir.
   */
  function* regarder(): Script {
    const p = w.player, b = S.fin!, x0 = p.pos.x, y0 = p.pos.y, d = Math.hypot(b.x - x0, b.y - y0); fini = occupe = true; p.frozen = true; p.vel.x = p.vel.y = 0; p.facing = 'n';
    for (let q = 0, v = 20, pas = 6; q < d;) { v = Math.min(q > d - 30 ? 24 : 34, v + 40 * PAS); q = Math.min(d, q + v * PAS); p.pos.x = x0 + (b.x - x0) * q / d; p.pos.y = y0 + (b.y - y0) * q / d; if (q > pas) { pas += 12; w.audio.sfx('step_stone', { ...p.pos, gain: .5 }); } yield 0; }
    w.audio.sfx('crow', { x: CADRE.x + 446, y: 30, gain: .16, rate: 1.06 }); p.anim = 'look_up'; w.audio.hush?.({ depth: 1, fade: 1.6, brule: 8 }); yield 2.4; yield* baisser(); w.sketch('geant_suie'); yield 1;
    // à nous. Notre flamme se redresse : elle aussi, elle sait faire ça
    p.anim = null; w.audio.hush?.(null, 2); signal = false; aNous = true; occupe = p.frozen = false; w.burst('ember', { x: p.pos.x + 6, y: p.pos.y + 2, z: 20 }, 5); w.audio.sfx('lantern_light', { ...p.pos, gain: .4, rate: 1.25 });
    let s = 0, redit = false; while (!signal && s < FIN.repond) { s += PAS; if (s > FIN.touche && !w.player.raised) w.hint('raise'); if (!redit && s > FIN.redit) { redit = true; w.run(baisser()); } yield 0; }
    aNous = false; const dit = signal; yield dit ? .9 : .2; occupe = p.frozen = true; p.vel.x = p.vel.y = 0; p.facing = 'n'; if (dit) { p.anim = 'look_up'; w.audio.hush?.({ depth: 1, fade: .8, brule: 8 }); yield .5; yield* baisser(); yield 1.8; }
    w.audio.hush?.(null, 3); oiseau.vx = 3; oiseau.vy = -2; w.audio.sfx('crow_wings', { x: CADRE.x + 446, y: 30, gain: .16, rate: 1.1 }); yield 5; w.endEpisode({ level: 'dortoir', checkpoint: 'start' });
  }
  function place(dt: number) {
    const p = w.player, y = p.pos.y, k = borne(1 - (y - 266) / 116, 0, 1); w.camera.bounds = PLACE; w.camera.focus = { x: p.pos.x + (CADRE.x + 240 - p.pos.x) * k, y: borne((y - 266) * 1.12, 0, PLACE.h - 270) + 135 };
    // on n'approche pas ce mur en courant
    const v = Math.hypot(p.vel.x, p.vel.y), va = 34 - 12 * k; if (v > va) { p.vel.x *= va / v; p.vel.y *= va / v; }
    if (!fini && !p.frozen && ((vu += dt) > FIN.attend || y < FIN.seuil)) w.run(regarder());
    // il reste au pied du mur : c'est la main qui parle, pas les jambes
    if (aNous) { const b = S.fin!, dx = p.pos.x - b.x, dy = p.pos.y - b.y, e = Math.hypot(dx, dy); if (e > FIN.laisse) { p.vel.x = p.vel.y = 0; p.pos.x = b.x + dx / e * FIN.laisse; p.pos.y = b.y + dy / e * FIN.laisse; } }
    // l'oiseau est posé sur une couche lointaine : il glisse avec elle, pas avec nous
    const s = oiseau.s!; if (oiseau.vx) { oiseau.vx = Math.min(26, oiseau.vx + 9 * dt); oiseau.vy = Math.min(-3, oiseau.vy + 1.2 * dt - Math.sin(t * 9) * .3); oiseau.x += oiseau.vx * dt; oiseau.y += oiseau.vy * dt; s.frame = oiseauLoin(Math.floor(t * 5) % 2 ? 1 : 2); s.flipX = true; }
    const c = w.camera as unknown as { pos: { x: number; y: number } }; s.x = Math.round(c.pos.x + oiseau.x - c.pos.x * .25); s.z = s.y - oiseau.y - Math.round(c.pos.y);
  }

  // ───── un souvenir ─────
  /** Le même mur, un soir. Il n'a plus la force que d'un seul coup. */
  const souvenir: EchoScene = {
    id: 'arche_dernier', at: { x: 838, y: PIED + 44 }, r: 120, gravure: { x: 776, y: MAISONS.find(m => m.id === 'm5')!.n, z: 52, m: 'faible' },
    *play() {
      const m = maison('m5'), but = (m.porte.x0 + m.porte.x1) / 2 - 11; let vide = false;
      try {
        w.run(pendant(.8, k => { nuit = k; for (const id of ['m1', 'm2', 'm4']) vitres.get(id)!.alpha = k; })); const e = w.puppet('echo_petit', { kind: 'enfant', x: 780, screenId: 'm5', anim: 'longe_mur', facing: 1, alpha: 0, echo: true, scale: 1, fin: true }), v = PUPPET_ANIMS.enfant.longe_mur!.vitesse!; e.allure = 1.25; w.run(pendant(1.2, k => { e.alpha = k; }));
        while (e.x < but) { e.x += v * e.allure! * PAS; yield 0; } delete e.allure; joue(e, 'arrive_porte'); yield* jusqua(e); joue(e, 'frappe_porte', 14.7); yield 1.7;
        // là-haut, on souffle la lampe
        son('blow_out', { x: m.baie!.x0 + 20, y: m.n }, .8); vide = true; yield* pendant(.26, k => { vitres.get('m5')!.alpha = k < .15 ? .36 : k < .35 ? .7 : k < .6 ? .34 : k < .9 ? .7 : 1; }); yield 2.34; joue(e, 'assis', 1); yield 3.2; son('child_cough', { x: e.x, y: m.n }, .5); yield 3.4; yield* pendant(1.4, k => { e.alpha = 1 - k; });
      } finally { if (!vide) son('echo_out', w.player.pos, .1); w.removePuppet('echo_petit'); const n0 = nuit; w.run(pendant(.7, k => { nuit = n0 * (1 - k); for (const s of vitres.values()) s.alpha = Math.min(s.alpha ?? 0, 1 - k); })); }
    },
  };

  return {
    id: 'arche', room: salle, echoes: [souvenir],
    init(monde, point) {
      w = monde; const p = w.player, f = w.flags, la = point === 'place' || point === 'fin'; if (point === 'placette' || la) f.arche_porte = 1; w.unload(true); p.facing = la ? 'n' : 'e';
      rue = new Foule(w, CHEMIN.flatMap(([id]) => { const m = maison(id), b = m.baie!; return GENS[id].map((forme, i) => ({ x: i ? b.x1 - (id === 'm4' ? 14 : 11) : b.x0 + 11, z: b.z0, cadre: b, screen: id, forme, facing: (i ? -1 : 1) as 1 | -1 })); }));
      for (const m of MAISONS) { if (m.baie) { const s = vitreNoire(m); vitres.set(m.id, s); w.extraSprites.push(s); } if (m.volets) { const s = voletsClairs(m); clairs.set(m.id, s); w.extraSprites.push(s); } w.hotspots.push({ id: m.id, x: seuilDe(m.id).x, y: m.n + 8, r: 30, enabled: true, hint: m.id === 'm1' }); }
      porte = porteOmbre(); w.extraSprites.push(porte); jouer(la ? 'silence' : 'arche', la ? .5 : 5);
      if (la) { degager(); f.rue ??= -1; arriver(); return; }
      if (f.arche_porte) { for (const [id] of CHEMIN) { if (f.rue !== 1) { cachees.add(id); for (const i of famille(id)) rue.geste(i, 'cache_yeux'); } } degager(); corbeau = 1; if (f.rue === 1) for (const m of MAISONS) { if (m.volets) allumer(m.id, true); } else { w.addObject('manteau', { ...manteau, z: 0 }); if (sansPot()) w.addObject('pot', { ...POT }, 4); } }
      w.checkpoint(point);
    },
    update(_, dt) {
      const p = w.player, x = p.pos.x, a = w.ambience, r = ARCHE.ambience, lueur = w.lights.find(l => l.id === 'lueur')!; t += dt;
      const clair = jour * (1 - .5 * nuit), fond = (.42 + .58 * jour) * (1 - .5 * nuit); a.sunColor = r.sunColor.map(c => c * clair) as RGB; a.ambient = r.ambient.map(c => c * fond) as RGB; a.ambientGround = r.ambientGround.map(c => c * fond) as RGB; lueur.intensity = ARCHE.lights[0]!.intensity * jour;
      if (devant) { place(dt); return; }
      w.camera.bounds = { ...RUE, h: bordCamera(x) }; rue.update(dt); if (!w.inEcho) rue.regarde(p.pos);
      // la porte vaut ce que valent les regards ; elle se défait et se refait sous nos yeux
      const vise = partie ? 0 : EPAISSEUR[Math.min(3, cachees.size + sursaut)]!; if (!w.flags.arche_porte || salle.solids.includes(BOUCHON)) epais += borne(vise - epais, -dt * (partie ? .42 : .9), dt * .7);
      emoi = Math.max(0, emoi - dt); phase += dt * (1.8 + 14 * emoi * emoi); if (porte) { porte.alpha = salle.solids.includes(BOUCHON) ? epais : 0; porte.tint = [1 + nuit * .4, 1 + nuit * .3, 1 - nuit * .5]; fremir(porte, phase); }
      bruit = Math.max(0, bruit - dt); if (!w.flags.arche_porte && !occupe && !w.inEcho && bruit <= 0 && x > 890) w.run(secousse());
      if (occupe && serie && !p.frozen) occupe = false; if (occupe && serie && w.input.pressed('use') && attente < 6 && t - serie.at[serie.at.length - 1]! > .09) { serie.at.push(t); attente++; }
      if (serie && t - serie.at[serie.at.length - 1]! > COUPS.fin && !occupe) { const q = serie; serie = null; juger(q.id, q.at); }
      if (w.flags.arche_porte && !salle.solids.includes(BOUCHON) && !corbeau && x > 800) w.run(offrir());
      chercher(dt); if (!passe && !occupe && !w.inEcho && !salle.solids.includes(BOUCHON) && p.pos.y < PIED + 5 && Math.abs(x - AXE) < 16 && w.input.move.y < -.3 && !w.retient()) w.run(passer());
    },
    onUse(_, id) {
      if (occupe || w.inEcho || devant) return; if (serie && serie.id !== id) { const q = serie; serie = null; juger(q.id, q.at); }
      if (serie) serie.at.push(t); else serie = { id, at: [t] }; attente = 0; w.run(frapper(id));
    },
    /** On dit bonjour : ceux qui regardent encore répondent. */
    onSignal() {
      if (devant) { signal = true; return; } if (t - salue < 9) return; salue = t; const vus = CHEMIN.map(c => c[0]).filter(id => !cachees.has(id)).sort((a, b) => Math.abs(seuilDe(a).x - w.player.pos.x) - Math.abs(seuilDe(b).x - w.player.pos.x)).slice(0, w.flags.rue === 1 ? 4 : 1);
      vus.forEach((id, n) => { const i = famille(id)[0]!; w.run((function* (): Script { yield 1.1 + n * .5; if (cachees.has(id)) return; rue.geste(i, 'leve_lampe'); yield 4.5; if (!cachees.has(id)) rue.geste(i, null); })()); });
    },
    onPuppetEvent(_, id, ev) { const q = w.puppets.get(id); if (q && ev === 'coup') { son('knock', { x: q.x, y: PIED + 20 }, .8, 1.16); w.camera.shake(.5, .07); } else if (q && ev === 'toux') son('child_cough', { x: q.x, y: PIED }, .5); },
  };
}
