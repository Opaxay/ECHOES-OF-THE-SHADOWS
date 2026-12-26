/**
 * L'ARCHE. Une rue accoudée qui nous regarde, une porte qui ne tient que parce qu'on y croit, et un mur.
 * Solutions et vérité du lieu : docs/SPOILERS_HISTOIRE.md, épisode 2, lieu 3. Cotes : arche.room.ts.
 */
import type { DrawSprite, MusicId, Rect, RGB } from '../core/types';
import { PUPPET_ANIMS } from '../puppets';
import type { EchoScene, Level, Script, World } from './api';
import { fremir, maison, oiseauLoin, porteOmbre, vitreNoire, voletsClairs } from './arche.dessins';
import { ARCHE, CADRE, MAISONS, PLACE, PLAN, RUE, bordCamera } from './arche.room';
import { Foule } from './foule';
import { joue, pendant } from './seuil.echos';
import { aPortee } from './bloque';

const S = ARCHE.spawn, PAS = 1 / 60, P = PLAN, V = P.passage, PIED = P.arche.n, AXE = (V.x0 + V.x1) / 2;
/** L'ordre où il est passé, et combien de fois il a frappé. */
const CHEMIN = [['m2', 3], ['m4', 3], ['m1', 2], ['m5', 1]] as const;
/** Deux personnes par fenêtre, une fenêtre par famille, dans l'ordre de CHEMIN. */
const GENS = { m2: [1, 7], m4: [5, 4], m1: [0, 2], m5: [6, 8] } as const;
/** Coups : silence qui clôt une série ; deux coups d'une même paire ; ce que la pause entre deux paires a de plus long. */
const COUPS = { fin: 1.25, paire: .62, pause: 1.25 };
/** Ce qu'il reste de la porte selon le nombre de familles qui ne regardent plus. */
const EPAISSEUR = [1, .74, .5, .28, 0];
/** Devant la porte entrouverte : où l'enfant doit se tenir (sur le bois, pas dans le noir de l'embrasure), et où on le cherche. */
const SEUIL = { x0: 1119, x1: 1160 }, CADRE_ENFANT: Rect = { x: 1068, y: 0, w: 110, h: 72 };
const BOUCHON = [{ x: V.x0 - 2, y: 0 }, { x: V.x1 + 2, y: 0 }, { x: V.x1 + 2, y: PIED + 4 }, { x: V.x0 - 2, y: PIED + 4 }];
const borne = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));

export default function arche(): Level {
  const salle = { ...ARCHE, solids: [...ARCHE.solids, BOUCHON] };
  let w!: World, rue!: Foule, musique = '', occupe = false, t = 0;
  /** familles qui se cachent les yeux ; ce qu'on voit de la porte */
  const cachees = new Set<string>(); let porte: DrawSprite | null = null, epais = 1, sursaut = 0, bruit = 0;
  /** coups en cours : porte, instants ; coups demandés pendant qu'il frappe déjà */
  let serie: { id: string; at: number[] } | null = null, attente = 0;
  let enfant = 0, passe = false, corbeau = 0, salue = -9;
  /** la place */
  let devant = false, vu = 0, fini = false, signal = false, jour = 1, nuit = 0; const oiseau = { x: 758, y: 21, vx: 0, vy: 0, la: false, s: null as DrawSprite | null };
  const vitres = new Map<string, DrawSprite>(), clairs = new Map<string, DrawSprite>();

  const jouer = (id: MusicId, fondu: number) => { if (musique !== id) { musique = id; w.audio.music(id, fondu); } };
  const seuilDe = (id: string) => { const m = maison(id); return { x: (m.porte.x0 + m.porte.x1) / 2, y: m.n }; };
  const famille = (id: string) => { const i = CHEMIN.findIndex(c => c[0] === id); return i < 0 ? [] : [i * 2, i * 2 + 1]; };
  const son = (id: Parameters<World['audio']['sfx']>[0], at: { x: number; y: number }, gain = 1, rate = 1) => { w.audio.sfx(id, { x: at.x, y: at.y, gain, rate }); };

  // ───── ceux qui regardent ─────
  function cacher(id: string, retard = 0) {
    if (cachees.has(id)) return; cachees.add(id); famille(id).forEach((i, n) => w.run((function* (): Script { yield retard + n * .16; if (cachees.has(id)) rue.geste(i, 'cache_yeux'); })()));
  }
  function rouvrir(id: string) { if (cachees.delete(id)) famille(id).forEach((i, n) => w.run((function* (): Script { yield .25 + n * .5; if (!cachees.has(id)) rue.geste(i, null); })())); }
  /** Un coup sourd de l'autre côté de la grande porte. Les plus proches se cachent, et ce qu'ils ne regardent plus s'amincit. */
  function* secousse(): Script {
    bruit = 55; son('knock_loud', { x: P.arche.axe, y: PIED }, 1.1, .62); son('beam', { x: P.arche.axe, y: PIED }, .35, .8); w.camera.shake(1.6, .22); w.burst('dust', { x: P.arche.axe, y: PIED + 8, z: 44 }, 14);
    const proches = ['m5', 'm4'].filter(id => !cachees.has(id)); proches.forEach((id, n) => { famille(id).forEach(i => w.run((function* (): Script { yield .1 + n * .25; rue.geste(i, 'cache_yeux'); })())); });
    yield .3; sursaut = proches.length; yield 2.7; sursaut = 0; for (const id of proches) if (!cachees.has(id)) famille(id).forEach(i => { rue.geste(i, null); });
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
    const [a, b] = famille(id); if (nombre) { w.run((function* (): Script { yield .35; for (const i of [a!, b!]) rue.geste(i, 'cache_yeux'); yield 1.1; if (!cachees.has(id)) for (const i of [a!, b!]) rue.geste(i, null); })()); } else w.run((function* (): Script { yield .4; rue.geste(a!, 'montre_du_doigt'); yield 2.6; if (!cachees.has(id)) rue.geste(a!, null); })());
    const der = CHEMIN[suivant - 1]; if (der) rouvrir(der[0]);
  }
  function* tous(): Script { son('gasp', w.player.pos, 1, .9); w.audio.sfx('shutters', { x: w.player.pos.x, y: PIED, gain: .5 }); for (const [id] of CHEMIN) cacher(id, .05); yield* ouvrir(1.2); }

  // ───── la porte ─────
  function degager() { const i = salle.solids.indexOf(BOUCHON); if (i >= 0) salle.solids.splice(i, 1); w.ambience.sunChannel = 'g'; epais = 0; w.hotspots.find(h => h.id === 'm6')!.enabled = false; if (porte) porte.alpha = 0; w.audio.loop('passage', 'wind', { x: AXE, y: PIED, gain: .55 }); }
  /** Plus personne ne regarde. Elle ne s'ouvre pas : elle n'est plus là. */
  function* ouvrir(delai: number): Script {
    if (w.flags.arche_porte) return; w.flags.arche_porte = 1; yield delai; w.audio.hush?.({ depth: 1, fade: .5, keep: ['corps'] }); yield 1.5;
    w.audio.hush?.(null, 1.4); degager(); w.burst('dust', { x: AXE, y: PIED + 6, z: 24 }, 18); son('sheet_off', { x: AXE, y: PIED }, .5, .6); w.checkpoint('placette');
  }

  // ───── la dernière maison ─────
  const caisse = P.offrande.marche;
  const manteau = { x: caisse.x - 4, y: caisse.y + 2 }, POT = { x: caisse.x + 11, y: caisse.y + 4, z: 0 };
  const sansPot = () => !w.objects.some(o => o.model === 'pot') && !w.player.bag.includes('pot');
  /** Le pot était dans le manteau : il en tombe par-derrière quand les bottines touchent, et roule jusqu'à nous. */
  function* verser(): Script {
    if (!sansPot()) return; yield .16; const o = w.addObject('pot', { x: manteau.x + 1, y: manteau.y - 4, z: 5 }, 4), de = { ...o.pos };
    for (const [d, haut, k0, k1] of [[.24, 5, 0, .62], [.14, 2, .62, .86], [.2, 0, .86, 1]] as const) { yield* pendant(d, k => { const q = k0 + (k1 - k0) * k; o.pos = { x: de.x + (POT.x - de.x) * q, y: de.y + (POT.y - de.y) * q * q, z: (k0 ? 0 : 5 * (1 - k)) + 4 * haut * k * (1 - k) * .6 }; }); if (haut) son('item_put', o.pos, k0 ? .25 : .5, k0 ? 1.45 : 1.3); } o.pos = { ...POT };
  }
  /** Il rend ce qu'il avait pris, puis se perche au crochet de la porte et attend qu'on ait vu. */
  function* offrir(): Script { corbeau = 1; yield 1.1; if (w.flags.rue || devant) return; let rendu = false; w.crow(manteau, { carrying: 'manteau', drop: true, seconds: 3.2, onDrop: () => { rendu = true; w.run(verser()); }, then: { x: P.offrande.crochet.x + 1, y: maison('m6').n + 2, z: P.offrande.crochet.z + 3 } }); yield () => rendu; yield 2.2; if (w.crowAlive) son('crow', manteau, .5); }
  /** Il n'a jamais frappé à celle-ci : elle bâillait. */
  function* entrer(x: number, h: number): Script {
    const p = w.player, m6 = maison('m6'); occupe = true; p.frozen = true; w.flags.rue = 1; w.camera.focus = { x: 1010, y: 175 }; w.audio.hush?.({ depth: .75, fade: 1.2, keep: ['corps', 'choice_low', 'step_stone', 'shutter_open'] }); w.setBelief('lui', 1, { x: x - 13, y: 0, w: 26, h: h + 3 }); w.weigh(.3); yield 1.5;
    const e = w.puppet('petit', { kind: 'enfant', x, screenId: 'm6', anim: 'debout', facing: x > 1110 ? -1 : 1, alpha: 0, scale: borne(h / 33, .8, 1.4) }); w.setBelief('lui', 0, { x: x - 13, y: 0, w: 26, h: h + 3 });
    // le petit manteau s'en va avec lui
    yield* pendant(.35, k => { e.alpha = k; }); for (const o of [...w.objects]) if ((o.model === 'manteau' || o.model === 'pot') && o.pos.x > 1062) { w.burst('ash', { ...o.pos, z: o.pos.z + 6 }, 6); w.removeObject(o.uid); }
    w.unload(true); yield 1.1; e.lookAt = { x: p.pos.x, z: 34 }; yield 1.9; e.lookAt = undefined; yield .5;
    e.facing = e.x > 1110 ? -1 : 1; joue(e, 'marche'); while (Math.abs(e.x - 1110) > 1.5) { e.x += Math.sign(1110 - e.x) * 13 * PAS; yield 0; }
    joue(e, 'debout'); yield 1.2; yield* pendant(.9, k => { e.alpha = 1 - k; }); w.removePuppet('petit'); yield 2.4;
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
    w.setBelief('lui', m ? (la ? .3 + .5 * enfant : .2) : 0, m ? { x: m.x - 13, y: 0, w: 26, h: m.heightPx + 3 } : CADRE_ENFANT); if (enfant >= 1.2) w.run(entrer(m!.x, m!.heightPx));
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
  function* regarder(): Script {
    const p = w.player; fini = occupe = true; yield signal ? 1.6 : 0; p.frozen = true; p.facing = 'n'; p.anim = 'look_up'; w.audio.hush?.({ depth: 1, fade: 2.4 }); yield 3.2; yield* baisser(); w.sketch('geant_suie'); yield 5.4; // dans le silence : le crayon ne s'entend pas
    w.audio.hush?.(null, 3); oiseau.vx = 3; oiseau.vy = -2; w.audio.sfx('crow_wings', { x: CADRE.x + 446, y: 30, gain: .16, rate: 1.1 }); yield 7.5; w.endEpisode({ level: 'dortoir', checkpoint: 'start' });
  }
  function place(dt: number) {
    const p = w.player, y = p.pos.y, k = borne(1 - (y - 266) / 116, 0, 1); w.camera.bounds = PLACE; w.camera.focus = { x: p.pos.x + (CADRE.x + 240 - p.pos.x) * k, y: borne((y - 266) * 1.12, 0, PLACE.h - 270) + 135 };
    // on n'approche pas ce mur en courant
    const v = Math.hypot(p.vel.x, p.vel.y), va = 34 - 12 * k; if (v > va) { p.vel.x *= va / v; p.vel.y *= va / v; }
    if (k > .97) { vu += dt; if (vu - dt < 10 && vu >= 10) w.audio.sfx('crow', { x: CADRE.x + 446, y: 30, gain: .16, rate: 1.06 }); } if (!fini && (vu > 27 || (signal && vu > 3))) w.run(regarder());
    // l'oiseau est posé sur une couche lointaine : il glisse avec elle, pas avec nous
    const s = oiseau.s!; if (oiseau.vx) { oiseau.vx = Math.min(26, oiseau.vx + 9 * dt); oiseau.vy = Math.min(-3, oiseau.vy + 1.2 * dt - Math.sin(t * 9) * .3); oiseau.x += oiseau.vx * dt; oiseau.y += oiseau.vy * dt; s.frame = oiseauLoin(Math.floor(t * 5) % 2 ? 1 : 2); s.flipX = true; }
    const c = w.camera as unknown as { pos: { x: number; y: number } }; s.x = Math.round(c.pos.x + oiseau.x - c.pos.x * .25); s.z = s.y - oiseau.y - Math.round(c.pos.y);
  }

  // ───── un souvenir ─────
  /** Le même mur, un soir. Il n'a plus la force que d'un seul coup. */
  const souvenir: EchoScene = {
    id: 'arche_dernier', at: { x: 838, y: PIED + 44 }, r: 120,
    *play() {
      const m = maison('m5'), but = (m.porte.x0 + m.porte.x1) / 2 - 11; let vide = false;
      try {
        w.run(pendant(.8, k => { nuit = k; for (const id of ['m1', 'm2', 'm4']) vitres.get(id)!.alpha = k; })); const e = w.puppet('echo_petit', { kind: 'enfant', x: 780, screenId: 'm5', anim: 'marche_lent_main_au_mur', facing: 1, alpha: 0, echo: true, scale: 1 }), v = PUPPET_ANIMS.enfant.marche_lent_main_au_mur!.vitesse!; e.allure = 1.25; w.run(pendant(1.2, k => { e.alpha = k; }));
        while (e.x < but) { e.x += v * e.allure! * PAS; yield 0; } delete e.allure; joue(e, 'debout', .5); yield 1.6; joue(e, 'frappe_porte', .4); e.animTime = 14.7; yield 1.7;
        // là-haut, on souffle la lampe
        son('blow_out', { x: m.baie!.x0 + 20, y: m.n }, .8); vitres.get('m5')!.alpha = 1; vide = true; yield 2.6; joue(e, 'assis', 1); yield 3.2; son('child_cough', { x: e.x, y: m.n }, .5); yield 3.4; yield* pendant(1.4, k => { e.alpha = 1 - k; });
      } finally { if (!vide) son('echo_out', w.player.pos, .1); w.removePuppet('echo_petit'); const n0 = nuit; w.run(pendant(.7, k => { nuit = n0 * (1 - k); for (const s of vitres.values()) s.alpha = Math.min(s.alpha ?? 0, 1 - k); })); }
    },
  };

  return {
    id: 'arche', room: salle, echoes: [souvenir],
    init(monde, point) {
      w = monde; const p = w.player, f = w.flags, la = point === 'place' || point === 'fin'; if (point === 'placette' || la) f.arche_porte = 1; w.unload(true); p.facing = la ? 'n' : 'e';
      rue = new Foule(w, CHEMIN.flatMap(([id]) => { const m = maison(id), b = m.baie!; return GENS[id].map((forme, i) => ({ x: i ? b.x1 - 11 : b.x0 + 11, z: b.z0 + 1, screen: id, forme, facing: (i ? -1 : 1) as 1 | -1 })); }));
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
      const vise = EPAISSEUR[Math.min(3, cachees.size + sursaut)]!; if (!w.flags.arche_porte || salle.solids.includes(BOUCHON)) epais += borne(vise - epais, -dt * .9, dt * .7); if (porte) { porte.alpha = salle.solids.includes(BOUCHON) ? epais : 0; porte.tint = [1 + nuit * .4, 1 + nuit * .3, 1 - nuit * .5]; fremir(porte, t); }
      bruit = Math.max(0, bruit - dt); if (!w.flags.arche_porte && !occupe && !w.inEcho && bruit <= 0 && x > 890) w.run(secousse());
      if (occupe && serie && !p.frozen) occupe = false; if (occupe && serie && w.input.pressed('use') && attente < 6 && t - serie.at[serie.at.length - 1]! > .09) { serie.at.push(t); attente++; }
      if (serie && t - serie.at[serie.at.length - 1]! > COUPS.fin && !occupe) { const q = serie; serie = null; juger(q.id, q.at); }
      if (w.flags.arche_porte && !salle.solids.includes(BOUCHON) && !corbeau && x > 800) w.run(offrir());
      chercher(dt); if (!passe && !occupe && !w.inEcho && !salle.solids.includes(BOUCHON) && p.pos.y < PIED + 5 && Math.abs(x - AXE) < 16 && w.input.move.y < -.3) w.run(passer());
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
