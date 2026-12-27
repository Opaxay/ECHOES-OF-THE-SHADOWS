/**
 * LE DESSOUS. Deux images à refaire avec une seule lampe : quelqu'un qui n'a plus ses ailes, puis quelqu'un qui manque.
 * Solution et vérité du lieu : docs/SPOILERS_HISTOIRE.md, épisode 4, lieu 3. Cotes : dessous.room.ts.
 */
import { AILES, EPAULES, MAISON } from '../art/models/dessous';
import type { DrawSprite, Frame, Light, PlacedObject, RGB, Rect, Vec2, Vec3 } from '../core/types';
import type { Level, Script, World } from './api';
import { suspendre } from '../world/bec';
import { castMask } from '../world/shadowmask';
import { BATTANTS, BOIS, FIGURINE, FLAMME, YEUX, decalque, laPorte, oeil, ombreAilee, ombreDebout, porteOuverte, POSES, verse } from './dessous.dessins';
import { Famille, image, vraie, type Image } from './dessous.gens';
import { DESSOUS, DESSOUS_GEO as G, PONT, RUELLE } from './dessous.room';
import { pendant } from './seuil.echos';
import { aPortee } from './bloque';

const N = G.nord, P = G.porte;
/** Le milieu du géant au mur, une fois éveillé : son aile tombe juste sur la fosse. */
const GEANT = 285;
/** Ce qu'on pardonne à deux ombres qui se rejoignent, px au mur ; et le temps d'y croire, s : lampe posée, ou tenue immobile. */
const JOINT = { dx: 17, dz: 22, pose: .9, main: 1.3 };
/** L'ombre du bois coule jusqu'à celle du géant : s après l'accord, une fois pleine ; s qu'il lui faut ; en combien d'images. */
const COULE = { apres: .62, s: .46, n: 14 };
/** Notre place : l'ombre sur la porte, à taille d'homme ; s'y tenir, s. */
const PLACE = { dx: 32, bas: 56, haut: 132, tenir: 1, passer: 2.6 };
/** poser la lanterne avec le vrai geste : la main qui la lâche est vide après */
interface Coeur { lamp: { put(): void } }
const lisse = (k: number) => k * k * (3 - 2 * k), borne = (v: number, a = 0, b = 1) => Math.max(a, Math.min(b, v)), loin = (a: Vec2, b: Vec2) => Math.hypot(a.x - b.x, a.y - b.y);

export default function dessous(): Level {
  const salle = { ...DESSOUS, solids: [...DESSOUS.solids], lights: DESSOUS.lights.map(l => ({ ...l })) };
  let w!: World, gens!: Famille, geant: DrawSprite | null = null, aile: DrawSprite | null = null, yeux: DrawSprite[] = [], porte: DrawSprite | null = null, /** l'ombre des figurines, le temps d'un échange */ bois: DrawSprite | null = null, reflet!: DrawSprite, moi!: DrawSprite, maison!: PlacedObject;
  let pont = false, foi = 0, tenu = 0, la = 0, leurre = 0, ouverte = false, final = false, occupe = false, coups = { n: 0, at: -9 }, frappe = false, attente = 0, t = 0, foule = 0, cligne = 4, arrivee = false, vue = false;

  const son = (id: Parameters<World['audio']['sfx']>[0], at: Vec2, gain = 1, rate = 1) => { w.audio.sfx(id, { x: at.x, y: at.y, gain, rate }); };
  const ote = (s: DrawSprite | null) => { w.extraSprites = w.extraSprites.filter(q => q !== s); };
  const flamme = (): Light | null => w.allLights().find(l => l.id === 'lanterne' && l.intensity > .4) ?? null;
  const objet = (id: PlacedObject['model']) => w.objects.find(o => o.model === id);
  /** Où une chose à `d` px du mur, à (x, z), tombe sur lui. null : la flamme est de son côté. */
  function tombe(l: Vec3, x: number, y: number, z: number) { const d = l.y - N, e = y - N; if (d < e + 7) return null; const k = d / (d - e); return { x: l.x + (x - l.x) * k, z: l.z + (z - l.z) * k, k }; }

  // ───── le géant et ses ailes ─────
  function joindre(dt: number) {
    const f = flamme(), c = f && tombe(f.pos, G.geant.x, G.geant.y, EPAULES), a = f && tombe(f.pos, G.ailes.x, G.ailes.y, G.ailes.z + AILES.boulon), av = foi;
    const ok = !!c && !!a && ((a.x - c.x) / JOINT.dx) ** 2 + ((a.z - c.z) / JOINT.dz) ** 2 < 1;
    foi = borne(foi + (ok ? dt / (w.lantern.carried ? JOINT.main : JOINT.pose) : -dt * 1.8)); const r: Rect = { x: Math.round((c?.x ?? GEANT) - 66), y: 0, w: 132, h: 148 };
    if (foi > 0 || av > 0) w.setBelief('ailes', foi > 0 ? .2 + .7 * foi : 0, r); if (ok && av === 0) son('belief_rise', { x: r.x + 66, y: N }, .5); if (foi >= 1 && c) { w.setBelief('ailes', 1, r, false, { reelle: 1 }); w.run(eveiller(c.x)); }
  }
  function dresser(x: number, n: number) { if (!geant || !aile) return; const o = ombreAilee(n); geant.frame = o.mur; aile.frame = o.sol; geant.x = aile.x = Math.round(x); fixer(x + YEUX.penche * n / (POSES - 1)); }
  /** Les deux yeux d'un seul tenant : arrondis chacun de son côté, ils se rapprochaient et s'écartaient d'un pixel. */
  function fixer(x: number) { const m = Math.round(x), e = Math.round(YEUX.x); yeux.forEach((y, i) => { y.x = m + (i ? e : -e); y.z = Math.round(YEUX.z); }); }
  const BOIS_IDS = ['geant_bois', 'ailes_bois'] as const;
  /** L'ombre du bois devient la sienne : elle ne dépend plus d'aucune lampe. Il ne reste au bois que ce qu'il en fait par terre. */
  function detacher() { for (const id of BOIS_IDS) { const o = objet(id); if (o) o.auSol = true; } }
  function lever(x: number, n: number) {
    const o = ombreAilee(n); geant = { frame: o.mur, x, y: N + .6, z: 0 }; aile = { frame: o.sol, x, y: N + .7, z: 0 }; yeux = [0, 1].map(() => ({ frame: oeil(0), x, y: N + .8, z: 0, alpha: 0 })); w.extraSprites.push(geant, aile, ...yeux); dresser(x, n);
  }
  function* eveiller(x: number): Script {
    pont = occupe = true; const p = w.player; p.frozen = true; son('belief_lock', { x, y: N }, .8); w.audio.hush?.({ depth: .7, fade: .8, keep: ['corps', 'cape', 'shadow_solid', 'sheet_on'] }); w.camera.focus = { x: 262, y: 135 }; 
    // pendant que l'encre remplit l'ombre du bois, on peint ce qui l'attend, une image par pas : elle coule d'un trait jusqu'à la sienne
    const X = Math.round(x), f = flamme(), l: Frame[] = []; let i = 0; if (f) { const g = verse(castMask({ light: f, objects: w.objects.filter(o => (BOIS_IDS as readonly string[]).includes(o.model)), occluders: [], target: { kind: 'wall', y: N, rect: { x: X + BOIS.x0, y: 0, w: BOIS.w, h: BOIS.h } }, cell: 1 }), COULE.n); for (let r = g.next(); ; r = g.next()) { if (r.done) { l.push(...r.value); break; } i++; yield 0; } }
    yield COULE.apres - i / 60; lever(x, 0); if (l.length) { geant!.frame = l[0]!; yield* pendant(.1, k => { geant!.alpha = k; }); detacher(); yield* pendant(COULE.s, k => { geant!.frame = l[Math.round(k * COULE.n)]!; }); } aile!.alpha = geant!.alpha = 1; detacher(); dresser(x, 0); yield .06;
    for (const [k, a] of [[0, 1], [.5, 1], [1, 1]] as const) { for (const y of yeux) { y.frame = oeil(k); y.alpha = a; } yield .14; } yield .7; son('cape', { x, y: N }, .8, .7);
    let n = -1; yield* pendant(2.7, k => { const m = Math.round(k * (POSES - 1)); dresser(x + (GEANT - x) * lisse(Math.min(1, k / .35)), m); if (m !== n) { n = m; if (m === 7) son('sheet_on', { x: GEANT + 50, y: N }, .7, .8); } });
    w.camera.shake(.8, .14); w.burst('dust', { x: PONT.x + PONT.w / 2, y: PONT.y + PONT.h, z: 2 }, 6); poser(); w.sketch('affiche_ailee'); yield .5; w.audio.hush?.(null, 2.4); w.camera.focus = null; p.frozen = occupe = false; w.checkpoint('pont');
  }
  function poser() { w.setSolidShadow('aile', true, PONT, true); }
  /** Il respire à peine, et il nous suit des yeux. */
  function regarder(dt: number) { if (!yeux.length || occupe) return; cligne -= dt; const k = cligne > .16 ? 1 : cligne > .08 ? .5 : 0; if (cligne < 0) cligne = 3 + 4 * Math.abs(Math.sin(t * 3.1)); const d = borne((w.player.pos.x - GEANT) / 60, -1, 1); for (const y of yeux) { y.frame = oeil(k); y.alpha = 1; } fixer(GEANT + YEUX.penche + d * 1.4); }

  // ───── la petite maison ─────
  /** L'ombre des figurines, ou celle des murs seuls quand leurs vrais gens sont là. */
  function meubler(habitee: boolean) { const id = habitee ? 'maison_ombre' : 'maison_murs', o = objet(habitee ? 'maison_murs' : 'maison_ombre'); if (o) w.removeObject(o.uid); if (!objet(id)) w.addObject(id, { ...G.maison }).visible = false; }
  /** L'ombre des figurines seules, à part de celle des murs : posée sur le vrai mur, elle prend ou rend la place en fondu. */
  function figurines(f: Light, i: Image): DrawSprite {
    const l = Math.ceil((MAISON.l + 1) * i.k), rect: Rect = { x: Math.round(i.x) - l, y: 0, w: 2 * l, h: Math.min(144, Math.ceil(i.z + MAISON.mur * i.k)) }, prend = (model: PlacedObject['model']) => castMask({ light: f, objects: [{ uid: -1, model, pos: { ...G.maison }, yaw: 0, flip: 0, castsShadow: true, visible: true }], occluders: [], target: { kind: 'wall', y: N, rect }, cell: 1 });
    const s: DrawSprite = { frame: decalque(prend('maison_ombre'), prend('maison_murs')), x: rect.x, y: N + .4, z: 0, alpha: 0 }; w.extraSprites.push(s); return s;
  }
  /** Les vrais gens prennent la place des figurines : l'ombre du bois s'efface sous eux. */
  function remplacer(f: Light, i: Image) { ote(bois); bois = figurines(f, i); bois.alpha = 1; meubler(false); }
  /** Notre ombre au mur. */
  function mienne(f: Light | null) { const p = w.player; if (!f || w.lantern.carried || !p.visible) return null; const q = tombe(f.pos, p.pos.x, p.pos.y, 33); return q && p.pos.y > N + 4 ? q : null; }
  function habiter(dt: number) {
    const f = flamme(), posee = !!f && !w.lantern.carried, i: Image | null = posee ? image(f.pos) : null, bon = vraie(i); tenu = bon ? tenu + dt : 0;
    if (bon && !gens.la && tenu > .8 && gens.vif <= 0) { gens.naitre(i); gens.vif = .02; remplacer(f!, i); son('belief_rise', { x: i.x, y: N }, .5); if (!vue) { vue = true; w.checkpoint('loge'); } }
    const vivant = gens.vif > 0, m = mienne(f), pres = !!m && Math.abs(m.x - P.x) < 84 && m.z > PLACE.bas - 10, sur = pres && Math.abs(m.x - P.x) < PLACE.dx && m.z > PLACE.bas && m.z < PLACE.haut;
    gens.update(dt, bon ? i : null, vivant && pres ? m.x : null);
    // la lampe bouge : l'ombre du bois revient sous eux avant qu'ils ne s'effacent, et non après ; elle s'arrête : ils la reprennent
    if (vivant && !bon && !objet('maison_ombre')) { ote(bois); bois = null; meubler(true); } else if (gens.vif > 0 && bon && objet('maison_ombre')) remplacer(f!, i); if (bois) { bois.alpha = 1 - gens.vif; if (gens.vif >= 1) { ote(bois); bois = null; } }
    const v = w.player.vel, bouge = Math.hypot(v.x, v.y) > 14; la = borne(la + (gens.la && sur ? dt / (bouge ? PLACE.passer : PLACE.tenir) : -dt * 1.4));
    if (m && !occupe) { const bas = Math.round(f!.pos.z * (1 - m.k)); moi.frame = ombreDebout(m.k, Math.max(0, -bas)); moi.x = Math.round(m.x); moi.z = Math.max(0, bas); } moi.alpha = lisse(la);
    // un pantin debout à cette place : de loin, on s'y trompe
    const o = objet('mannequin'), q = o && f && posee ? tombe(f.pos, o.pos.x, o.pos.y, 33 + o.pos.z) : null, croit = !!q && gens.la && !sur && Math.abs(q.x - P.x + 8) < 40 && q.z > 26 && q.z < 74 && o!.flip === 0 && Math.min(o!.yaw % 8, 8 - o!.yaw % 8) <= 2; leurre = croit ? leurre + dt : 0;
    if (la >= 1) w.run(rentrer(1, m!.x, m!.k * 6.8)); else if (leurre > 1.2) w.run(rentrer(-1, q!.x));
  }
  /** La porte s'ouvre du dedans. `issue` : 1 il s'est montré ; -1 il a frappé, ou il a envoyé un autre. */
  function* rentrer(issue: 1 | -1, x: number | null, demi = 0): Script {
    occupe = true; const p = w.player; p.frozen = true; p.facing = 'n'; leurre = 0; w.audio.hush?.({ depth: .75, fade: .7, keep: ['corps', 'dog_happy', 'dog_whine', 'dog_growl', 'child_laugh', 'mother_breath', 'door_open', 'knock'] });
    if (issue > 0) { son('belief_lock', { x: P.x, y: N }, .7); yield* gens.joie(x!, demi); } else if (x === null) yield* gens.peur(); else yield* gens.leurre(x);
    w.flags.dessous = issue; w.weigh(issue > 0 ? .3 : -.2); const a = moi.alpha ?? 0; const f = flamme(), i = f && image(f.pos); ote(bois); bois = f && i ? figurines(f, i) : null; w.run(gens.effacer(.9)); yield* pendant(.9, k => { moi.alpha = a * (1 - k); if (bois) bois.alpha = k; }); la = 0; meubler(true); ote(bois); bois = null; son('door_open', { x: P.x, y: N }, .8, .9); yield* pendant(1.7, ouvrir); w.audio.hush?.(null, 3); w.unload(); ouverte = true; p.frozen = occupe = false; w.checkpoint('porte');
  }
  function ouvrir(k: number) { if (!porte) { porte = laPorte(1); w.extraSprites.push(porte); } porte.frame = porteOuverte(Math.max(1, Math.round(k * BATTANTS))); w.ambience.sunColor = RUELLE.map(c => c * lisse(k)) as RGB; const l = w.lights.find(q => q.id === 'ruelle')!; l.intensity = .85 * lisse(k); }

  // ───── frapper ─────
  /** Chaque appui est un coup, même tombé pendant le précédent. */
  function* toc(): Script {
    const p = w.player; frappe = true; p.frozen = true; p.facing = 'n'; const x0 = p.pos.x, y0 = p.pos.y; let premier = true;
    for (;;) {
      if (!premier) attente--; p.anim = null; yield 0; yield* aPortee(w, premier ? x0 + borne(P.x - x0, -14, 14) : p.pos.x, premier ? y0 + borne(N + 13 - y0, -14, 6) : p.pos.y, 'knock', .13); premier = false; son('knock', { x: P.x, y: N }, 1, .84); w.camera.shake(.5, .08); w.call('knock');
      coups = t - coups.at < 1.6 ? { at: t, n: coups.n + 1 } : { at: t, n: 1 }; yield .13; const fin = t + .12; yield () => attente > 0 || t >= fin; if (attente <= 0) break;
    }
    p.anim = null; frappe = false; if (coups.n >= 2 && gens.la && !occupe) { coups.n = 0; w.run(rentrer(-1, null)); } else if (!occupe) p.frozen = false;
  }

  // ───── arriver, partir ─────
  function* arriver(noir: boolean): Script {
    const p = w.player, l = w.lantern, S = DESSOUS.spawn.start!; arrivee = p.frozen = true; p.facing = 'n'; p.pos = { x: G.echelle.x, y: N + 9 }; p.anim = 'climb'; p.z = 104; l.carried = true; l.lit = !noir; foule = noir ? 0 : .3; yield* w.fade(1, 0); yield .5; w.run(w.fade(0, noir ? 2.6 : 1.4));
    let g = 0; yield* pendant(2.1, k => { p.z = 104 * (1 - k); if (k > g) { g += .2; son('grip', p.pos, .5, .95 + .1 * Math.sin(g * 9)); } }); p.z = 0; son('land', p.pos, .5); p.anim = null; const y = p.pos.y; p.facing = 's'; yield* pendant(.3, k => { p.pos.y = y + (S.y - y) * k; });
    // elle est froide : il la pose. La reprendre la rallume
    if (noir) { yield .4; (w as unknown as Coeur).lamp.put(); yield .6; } p.frozen = arrivee = false; w.checkpoint('start');
  }
  /** Dernier plan. On est sur le seuil, il est sur l'établi. */
  function* partir(): Script {
    final = occupe = true; const p = w.player, C = { x: G.maison.x - 4, y: G.maison.y + 4 }; p.frozen = true; w.sketch('petite_maison'); w.camera.focus = { x: 640, y: 135 }; w.audio.hush?.({ depth: .8, fade: 1.2, keep: ['corps', 'crow_wings', 'crow', 'item_take'] }); 
    // le soir qui entre va jusqu'à l'établi : on doit voir qui s'y pose
    const soir: Light = { id: 'soir', pos: { x: G.maison.x + 26, y: G.maison.y + 22, z: 34 }, radius: 105, color: [1, .74, .44], intensity: 0, flicker: 0, castsShadow: false }; w.lights.push(soir); w.run(pendant(1.6, k => { soir.intensity = .95 * lisse(k); }));
    // il n'en prend qu'une
    let prise = false; const S = G.soupirail, trou = { x: (S.x0 + S.x1) / 2, y: N + 12 }; yield .7; w.crow({ x: C.x + 6, y: C.y + 1 }, { z: G.maison.z, facing: 1, seconds: 9, held: suspendre(FIGURINE, 2, 0, 3), take: () => {
      prise = true; son('item_take', C, .35, 1.5); w.removeObject(maison.uid); maison = w.addObject('maison_sans_enfant', { ...G.maison }); maison.castsShadow = false; const m = objet('maison_ombre'); if (m) w.removeObject(m.uid); meubler(false);
    } });
    yield .4; p.facing = 's'; yield () => prise; yield 1.5; w.crow(trou, { z: (S.z0 + S.z1) / 2 - 8, vanish: true }); yield 1; yield () => !w.crowAlive; w.burst('feather', { ...trou, z: 98 }, 2); yield 2.6; p.facing = 'n'; yield .7; w.audio.hush?.(null, 2); p.anim = 'walk'; const y = p.pos.y; w.run(w.fade(1, 1.5)); yield* pendant(.5, k => { p.pos.y = y - 6 * k; }); p.anim = 'idle_n'; yield 1.6; w.endEpisode({ level: 'grenier', checkpoint: 'start' });
  }

  return {
    id: 'dessous', room: salle, echoes: [],
    init(monde, point) {
      w = monde; const p = w.player, f = w.flags, debut = point !== 'pont' && point !== 'loge' && point !== 'porte', fini = point === 'porte', l = w.lantern;
      // du théâtre, il n'a gardé que le pantin, s'il l'a gardé ; le reste ne passe pas la trappe
      if (debut) { delete f.dessous; f.ds_pantin = p.bag.includes('mannequin') ? 1 : 0; } w.unload(true); if (f.ds_pantin && !fini) p.bag[0] = 'mannequin';
      p.hasLantern = l.carried = l.lit = true; p.facing = 'e'; w.ownShadow = .5; w.camera.bounds = { x: 0, y: 0, w: G.w, h: G.h }; w.audio.music('dessous', 3);
      w.addObject('geant_bois', { ...G.geant, z: 0 }); w.addObject('ailes_bois', { ...G.ailes }); maison = w.addObject('maison_poupee', { ...G.maison }); maison.castsShadow = false; meubler(true);
      gens = new Famille(w); reflet = { frame: FLAMME, x: 0, y: N + 7.5, z: 0, alpha: 0 }; moi = { frame: ombreDebout(2.9), x: P.x, y: N + 1.5, z: 0, alpha: 0 }; w.extraSprites.push(reflet, moi); w.lights.push({ id: 'ruelle', pos: { x: P.x, y: N + 14, z: 40 }, radius: 250, color: [1, .72, .4], intensity: 0, flicker: 0, castsShadow: false });
      w.hotspots.push({ id: 'porte', x: P.x, y: N + 12, r: 22, enabled: !fini });
      for (let n = 0; n < POSES; n++) ombreAilee(n); if (!debut) { pont = true; detacher(); lever(GEANT, POSES - 1); poser(); } if (fini) { f.dessous ||= -1; ouverte = true; ouvrir(1); } vue = point === 'loge' || fini; if (debut) w.run(arriver((f.salle ?? 0) > 0)); else w.checkpoint(point);
    },
    update(_, dt) {
      t += dt; const p = w.player, l = w.lantern; if (foule > 0) { foule = Math.max(0, foule - dt * .035); w.audio.loop('dessus', 'applause_below', foule ? { x: 200, y: -60, gain: foule / .3 } : null); }
      if (!pont && !arrivee) joindre(dt); regarder(dt); if (pont && !ouverte && !occupe) habiter(dt); else if (occupe && !ouverte) gens.update(dt, image(flamme()?.pos ?? { x: 0, y: 0, z: 0 }), null);
      // dans le miroir, il n'y a que la lampe
      const o = flamme(), M = G.miroir, d = o ? o.pos.y - N - 14 : 0, vu = !!o && o.pos.x > M.x0 + 9 && o.pos.x < M.x1 - 9 && d > 0 && d < 110; reflet.alpha = vu ? borne(1 - d / 130) * borne(Math.min(o.pos.x - M.x0 - 9, M.x1 - 9 - o.pos.x) / 8) * borne(Math.min(d, 110 - d) / 8) : 0; if (o && vu) { reflet.x = Math.round(o.pos.x); reflet.z = Math.round(20 + d * .3 + o.pos.z * .6); }
      const porteI = w.hotspots.find(h => h.id === 'porte')!; porteI.enabled = !ouverte && !occupe;
      if (ouverte && !final && !p.frozen && Math.abs(p.pos.x - P.x) < P.l / 2 - 2 && p.pos.y < N + 17 && p.facing === 'n') { if (l.carried && l.lit) w.run(partir()); else if (w.input.move.y < -.3) { p.facing = 's'; w.hint('lantern', { ...l.pos, z: 18 }); } }
      if (frappe && w.input.pressed('use') && t > coups.at) attente = Math.min(3, attente + 1);
    },
    onUse(_, id) { if (id === 'porte' && !frappe && !occupe) { attente = 0; w.run(toc()); } },
    onBell() { if (!occupe && gens.la) son('dog_whine', { x: 676, y: N }, .25, 1.15); },
  };
}
