/**
 * LES COULISSES. Quelqu'un salue au mur, et il est fait de ce qu'il nous faut.
 * Solution et vérité du lieu : docs/SPOILERS_HISTOIRE.md, épisode 4, lieu 1. Cotes : coulisses.room.ts.
 */
import type { DrawSprite, ItemId, PlacedObject, RGB, Rect, Vec2 } from '../core/types';
import type { Lamp, Level, Script, World } from './api';
import { Bloque } from './bloque';
import { laRoue, poids, roue, toile } from './coulisses.dessins';
import { Acteur, Machiniste, TREUILLE, enTours } from './coulisses.gens';
import { echos } from './coulisses.echos';
import { AMBIANCE, CADRE, COULISSES, COULISSES_GEO as G, FERME, LUMIERES, PLACES } from './coulisses.room';
import { pendant } from './seuil.echos';
import { remonter } from '../world/remonte';
import { PUPPET_ANIMS } from '../puppets/index';

const N = G.nord, C = G.crochets, T = G.toile, LAMPE = 'lampe:rampe', /** la porte barrée */ RUE: Vec2 = { x: 71, y: N + 8 };
/** Les deux marques pâles, et ce qui les entoure : c'est là qu'on compte. */
const MARQUES: readonly Vec2[] = [{ x: C.x - C.ecart, y: C.z }, { x: C.x + C.ecart, y: C.z }], ZONE: Rect = { x: C.x - 66, y: 8, w: 132, h: 118 };
/** Ce qu'on pardonne à un poids mal pendu, px ; et le temps qu'il faut au machiniste pour y croire, s. */
const JUSTE = { dx: 10, dz: 12, croit: 1.1 };
/** Le temps qu'il faut aux deux ombres pour prendre, une fois justes, s. */
const PRISES = .9;
/** Deux ronds de même taille, à tant de px de haut l'un de l'autre : ce n'est plus la place d'une lampe, c'est sa hauteur. `taille` : px de rayon ; `vu` : ce que mesure, bords compris, l'ombre d'un poids juste. */
const NIVEAU = { taille: 2.6, haut: 7, vu: 19.7 }, /** ce que fonce une marque dont le poids pend bien, seul */ SEUL = .42;
/** Le cran où l'on trouve la lampe : le plus haut. Le treuil la veut au plus bas : c'est ici, où rien ne presse, qu'on apprend à la régler. */
const TROUVEE: Lamp['notch'] = 2;
/** Rendu à sa place : à tant de px de sa craie, de face ou de dos. */
const RENDU = 11;
const lisse = (k: number) => k * k * (3 - 2 * k), borne = (v: number, a = 0, b = 1) => Math.max(a, Math.min(b, v));

export default function coulisses(): Level {
  const salle = { ...COULISSES, solids: [...COULISSES.solids] };
  let w!: World, acteur!: Acteur, mach!: Machiniste, lampe!: Lamp, nuit!: DrawSprite, volant!: DrawSprite, lests: DrawSprite[] = [];
  let haut = 0, fuite = 0, present = 1, /** 1 → 0 : la roue qu'on force avance d'un cran et revient */ secousse = 0, grince = -9, t = 0, bloque!: Bloque, ouvert = false, foi = 0, parti = false, fin = false, du = false, calme = 0, foule = 0, voile = 0, peur = 0;

  const son = (id: Parameters<World['audio']['sfx']>[0], at: Vec2, gain = 1, rate = 1) => { w.audio.sfx(id, { x: at.x, y: at.y, gain, rate }); };
  const drapeau = (id: string, v: number) => { w.flags['cl_' + id] = v; }, lu = (id: string) => w.flags['cl_' + id] ?? 0;

  // ───── le tas ─────
  const place = (id: ItemId | string) => PLACES.find(p => p.id === id);
  /** Remet une chose à sa craie : elle n'a plus d'ombre à elle, son ombre est quelqu'un. */
  function rendre(id: ItemId, garde = true) { const p = place(id)!; w.addObject(id, { x: p.x, y: p.y, z: 0 }, 0, 0, { pickable: garde }).castsShadow = false; drapeau(id, 0); }
  /** Ce qui lui manque : la somme des morceaux partis. */
  const manque = () => PLACES.reduce((s, p) => s + (lu(p.id) ? p.bit : 0), 0);
  const aSaPlace = (o: PlacedObject) => { const p = place(o.model); return !!p && Math.hypot(o.pos.x - p.x, o.pos.y - p.y) <= RENDU && o.pos.z < 2 && o.flip === 0 && Math.min(o.yaw % 8, 8 - o.yaw % 8) <= 1; };
  const lampeChezElle = () => !lampe.carried && lampe.lit && Math.hypot(lampe.pos.x - G.lampe.x, lampe.pos.y - G.lampe.y) < 13;
  function noter(o: PlacedObject) { drapeau(o.model, 2); drapeau(o.model + '_x', Math.round(o.pos.x)); drapeau(o.model + '_y', Math.round(o.pos.y)); drapeau(o.model + '_z', o.pos.z); drapeau(o.model + '_r', o.yaw + 16 * o.flip); }

  /** Parti avant la fin du salut, cela compte quand même. */
  function payer() { if (du) w.weigh(.3); du = false; }
  /** Tout est rendu, la représentation est finie : il entre, enfin. */
  function* entier(): Script {
    fin = du = true; w.flags.acteur = 1; for (const p of PLACES) { const o = w.objects.find(q => q.model === p.id); if (o) w.removeObject(o.uid); rendre(p.id, false); }
    yield 4.2; w.audio.hush?.({ depth: .9, fade: 1.2, keep: ['corps', 'cape'] }); yield 1.4; acteur.joue('salue_bas'); yield 4.2; payer(); w.audio.hush?.(null, 2.4); w.checkpoint('retour');
  }

  // ───── le treuil ─────
  /** Ce que le machiniste voit pendre au mur : l'ombre du même rond, une fois par lampe. */
  function pendus() {
    const o = w.held?.model === 'cerceau' ? w.held : w.objects.find(q => q.model === 'cerceau' && q.castsShadow && q.pos.y < N + 90); if (!o) return [];
    const l: { x: number; z: number; r: number; id: string }[] = []; for (const id of ['lanterne', LAMPE]) {
      if (!w.allLights().some(q => q.id === id && q.intensity > .3)) continue; const r = w.shadowRect(o, id, 'treuil'); if (!r || r.w < 12) continue;
      const d = { x: r.x + r.w / 2, z: r.y + r.h - r.w / 2, r: r.w / 2, id }; if (d.x > ZONE.x && d.x < ZONE.x + ZONE.w && d.z > 24 && d.z < 118) l.push(d);
    } return l;
  }
  /** Pareils, mais celui de la lampe à pied pend trop bas : elle éclaire de trop haut. */
  const deNiveau = (l: ReturnType<typeof pendus>) => { const a = l.find(q => q.id === LAMPE), b = l.find(q => q.id !== LAMPE); return !!a && !!b && lampe.notch > 0 && Math.abs(a.r - b.r) < NIVEAU.taille && b.z - a.z > NIVEAU.haut; };
  const pendu = [0, 0], marquer = (i: number, v: number, reelle?: number) => { const q = MARQUES[i]!; w.setBelief('poids' + i, v, { x: q.x - C.r, y: q.y - C.r, w: C.r * 2, h: C.r * 2 }, false, { reelle }); };
  /** Ses yeux vont aux poids, ses mains disent le compte. */
  function compter(dt: number) {
    const l = pendus(), m = l.length > 1 ? w.findScene('deux_pareils', 'treuil', ZONE, { strict: w.threshold(1, 'confiance') }) : null; let ok = false;
    if (!l.length) mach.veut('treuil', dt); else if (l.length < 2) mach.veut('compte', dt, l[0]!);
    else {
      const [g, d] = m ? [m.a, m.b].sort((a, b) => a.x - b.x) : [], pend = (q: typeof g, i: number) => !!q && Math.abs(q.x - MARQUES[i]!.x) <= JUSTE.dx && Math.abs(q.z + q.h / 2 - MARQUES[i]!.y) <= JUSTE.dz, [a, b] = l as [typeof l[0], typeof l[0]];
      ok = pend(g, 0) && pend(d, 1); if (!ok && deNiveau(l)) mach.veut('regle', dt, l.find(q => q.id === LAMPE)!); else if (m) mach.veut('leve_deux', dt, { x: MARQUES[pend(g, 0) ? 1 : 0]!.x, z: C.z }); else mach.veut('pese', dt, a.r === b.r ? (a.z < b.z ? a : b) : a.r > b.r ? a : b);
    }
    foi = borne(foi + (ok ? dt / JUSTE.croit : -dt * 1.6));
    // un poids bien pendu fonce sa marque, même seul : on voit lequel des deux reste à régler
    MARQUES.forEach((q, i) => { const seul = l.some(p => Math.abs(p.x - q.x) <= JUSTE.dx && Math.abs(p.z - q.y) <= JUSTE.dz && Math.abs(p.r - NIVEAU.vu) <= NIVEAU.taille); pendu[i] = borne(pendu[i]! + (seul ? dt : -dt) * 1.6, 0, SEUL); marquer(i, Math.max(pendu[i]!, foi > 0 ? .2 + .7 * foi : 0)); });
    if (foi >= 1) { MARQUES.forEach((_, i) => { pendu[i] = 0; marquer(i, 1, 1); }); w.run(lever()); }
  }
  /** d'où viennent les deux ombres ; où elles en sont : -1..0, le poids monte dans l'ombre ; 0..1, il va se pendre d'aplomb */
  let nees: Vec2[] = [], aplomb = 1;
  /** L'encre les a remplies et elles ont durci : elles ne tiennent plus au cerceau, qui n'en fait plus que par terre. Le mur les lui rend quand la toile est en haut, ou dès qu'on le bouge, lui ou une lampe. */
  let sans: { o: PlacedObject; etait: string } | null = null; const rendreOmbre = (s: number) => { if (sans) w.run(remonter([sans.o], s, 1, C.z + 60)); sans = null; };
  const ou = (o: PlacedObject) => [o.pos, ...w.allLights().filter(l => l.id === 'lanterne' || l.id === LAMPE).map(l => l.pos)].map(q => Math.round(q.x / 6) + ',' + Math.round(q.y / 6)).join();
  function detacher() { const o = w.objects.find(q => q.model === 'cerceau' && q.castsShadow); if (o) { o.auSol = true; sans = { o, etait: ou(o) }; } }
  function pendre(k: number) { lests.forEach((s, i) => { const m = MARQUES[i]!, d = nees[i] ?? m, a = Math.max(0, aplomb); s.x = Math.round(d.x + (m.x - d.x) * a); s.z = Math.round(d.y + (m.y - d.y) * a - C.r - 1 - 46 * k + (s.y - N) * (1 - a)); /* accroché devant le mur, il se voit plus bas que son ombre */ s.alpha = Math.min(1, 1 + aplomb); }); }
  /** Les ombres pèsent. Il crache dans ses mains : trois tours, chacun plus lourd, et la nuit s'envole dans les cintres. */
  function* lever(): Script {
    ouvert = true; w.hotspots.find(h => h.id === 'roue')!.enabled = false; son('belief_lock', { x: C.x, y: N }, .8); mach.fait('treuille'); nees = pendus().map(q => ({ x: q.x, y: q.z })).sort((a, b) => a.x - b.x); aplomb = -1; yield .35; son('shadow_solid', { x: C.x, y: N }); w.camera.shake(1, .12);
    const T0 = TREUILLE.tours; let cran = -1, s = .35; calme = T0[3]! + 1;
    yield* pendant(TREUILLE.fin - .35, k => {
      s = .35 + k * (TREUILLE.fin - .35); const n = T0.filter(q => s >= q).length - 1; if (n > cran) { cran = n; if (n < 3) { son('chain', G.tambour, .5, .98 - n * .07); son('rope', { x: C.x, y: N }, .3 + .1 * n); } else { son('wheel', G.tambour, .8, 1.15); son('beam', { x: T.x, y: T.y }, .7); w.camera.shake(1.4, .16); } }
      if (s >= PRISES && aplomb < 0) detacher(); aplomb = s < PRISES ? -borne((PRISES - s) / .2, 0, 1) : lisse(borne((s - PRISES) / .8));
      // chaque tour ne gagne qu'une main ; le dernier lâche tout
      const lache = borne((s - T0[3]!) / 1.5); poser(.15 * enTours(s) / 3 * (1 + enTours(s) / 3) + .7 * lisse(lache), enTours(s) + 2.4 * lache * (2 - lache));
      // la vue suit la toile, sans jamais perdre le héros de vue
      w.camera.bounds.y = Math.max(CADRE.y - 56 * Math.sin(Math.PI * borne((s - 6.6) / 2.8)), Math.min(CADRE.y, w.player.pos.y + 12 - CADRE.h));
    });
    w.camera.bounds.y = CADRE.y; mach.fait('tient'); rendreOmbre(1.2); yield .3; garder(); w.checkpoint('ouvert');
  }
  /** `k` : 0 la toile touche le plancher, 1 elle est dans les cintres ; `tours` de la roue. */
  function poser(k: number, tours = 0) {
    haut = k; nuit.z = Math.round(T.monte * k); volant.frame = roue(.12 - tours); pendre(k); const i = salle.solids.indexOf(FERME); if (k > .34 && i >= 0) salle.solids.splice(i, 1);
  }

  // ───── ce qui ne cède pas ─────
  /** La roue porte toute la nuit : un homme seul n'en gagne qu'un doigt, et le machiniste redit ce qu'il lui faut. La porte de la rue, elle, est barrée. */
  function* forcer(id: 'roue' | 'rue'): Script {
    const at = id === 'roue' ? G.tambour : RUE, roule = id === 'roue';
    yield* bloque.forcer('push_rotate', 'n', () => { w.burst('dust', { x: at.x, y: at.y + 4, z: 20 }, 3); w.camera.shake(.5, .08); if (roule) { secousse = 1; mach.repond(); } if (t - grince > 2) { grince = t; if (roule) { son('chain', at, .45, .85); son('beam', { x: T.x, y: T.y }, .3, 1.2); } else w.audio.sfx('door_push', { ...at, gain: .7, takes: [2, 3] }); } }, roule ? { x: at.x, y: at.y + 9 } : { x: at.x + 2, y: N + 13 });
  }
  function tirer(dt: number) {
    if (secousse <= 0) return; secousse = Math.max(0, secousse - dt / .5); const k = 1 - secousse, cran = k < .3 ? k / .3 : (1 - k) / .7; volant.frame = roue(.12 - .045 * cran); nuit.z = Math.round(2 * cran);
  }

  // ───── la lumière, et ceux qui attendent derrière la toile ─────
  function lumiere() {
    // au mur du treuil on recule pour comparer deux ombres : les flammes portent plus loin. Devant l'Acteur, elles ne doivent pas le délaver
    const loin = (x: number) => lisse(borne((x - 400) / 150)); salle.reach = 150 + 65 * loin(w.lantern.carried ? w.player.pos.x : w.lantern.pos.x); lampe.radius = 150 + 65 * loin(lampe.pos.x); lampe.intensity = (.9 + .15 * loin(lampe.pos.x)) * (.4 + .6 * present);
    const a = w.ambience, c = AMBIANCE.sunColor!, bas = haut < .16, k = bas ? 1 - haut / .16 : lisse((haut - .16) / .84); a.sunChannel = bas ? 'r' : 'g'; a.sunColor = c.map(v => v * k * (bas ? 1 + 1.6 * fuite : 1.1)) as RGB;
    const l = w.lights.find(q => q.id === 'toile'); if (l) { const d = LUMIERES[0]!; l.intensity = d.intensity * (1 + 1.3 * Math.max(haut, fuite)); l.radius = d.radius + 70 * haut; l.pos.z = d.pos.z + 26 * haut; }
  }
  /** Personne n'est parti. On les entend respirer ; un coup de cloche les fait taire, et rien ne vient. */
  function salleComble(dt: number) {
    calme = Math.max(0, calme - dt); const pleine = (w.flags.salle ?? 0) <= 0, vise = !pleine || calme > 0 || w.inEcho ? 0 : .1 + .1 * haut; foule += borne(vise - foule, -dt * .3, dt * .06); /* sonnés une fois pour toutes dans la salle, ils ne parlent plus : il ne reste que leur souffle */ const tus = (w.flags.sl_etape ?? 0) > 0; w.audio.loop('salle', tus ? 'audience' : 'crowd', { x: T.x, y: N - 40, gain: foule * (tus ? 4 : 1) });
    peur = Math.max(0, peur - dt); voile = w.player.veiled ? voile + dt : 0; if (voile > .7 && peur <= 0 && pleine && foule > .04) { peur = 25; son('gasp', { x: T.x, y: N - 40 }, .4); }
  }

  // ───── entrer, sortir ─────
  /** La vue descend des cintres. En bas, quelqu'un finissait son salut. */
  function* entree(): Script {
    const p = w.player; p.frozen = true; p.pos.x = 8; p.facing = 'e'; w.lantern.carried = w.lantern.lit = true; w.camera.bounds = { ...CADRE, y: 0 }; w.camera.snap(); acteur.joue('pose'); yield* w.fade(1, 0); yield .5; w.run(w.fade(0, 2.2)); yield 1.5;
    yield* pendant(3, k => { if (k > .25 && acteur.jeu === 'pose') acteur.joue('salue'); w.camera.bounds.y = Math.round(CADRE.y * lisse(k)); }); w.camera.bounds.y = CADRE.y;
    p.anim = 'walk_l'; const x = p.pos.x; yield* pendant(.95, k => { p.pos.x = x + (COULISSES.spawn.start!.x - x) * k; }); p.anim = null; p.frozen = false; w.checkpoint('start');
  }
  function* sortir(): Script {
    const p = w.player; parti = true; p.frozen = true; p.facing = 'n'; const bord = { x: G.passage.x1 + 14, y: N + 24, z: 0 };
    // la lampe d'ici et le rond ne servent plus de l'autre côté : il les laisse au bord du passage
    if (lampe.carried) { lampe.carried = false; lampe.pos = { ...bord, x: G.passage.x0 - 12 }; } const i = p.bag.indexOf('cerceau'); if (i >= 0) { p.bag[i] = null; noter(w.addObject('cerceau', bord)); }
    payer(); garder(); const deja = lu('vu'); drapeau('vu', 1); w.goto('salle', deja ? 'retour' : 'start'); const y = p.pos.y; p.anim = 'walk'; yield* pendant(.7, k => { p.pos.y = y - 10 * k; });
  }
  /** Où est la lampe : le reste se note au moment où l'on pose ou prend. */
  function garder() { drapeau('lx', Math.round(lampe.pos.x)); drapeau('ly', Math.round(lampe.pos.y)); drapeau('ln', lampe.notch); drapeau('le', lampe.lit ? 1 : 0); }

  return {
    id: 'coulisses', room: salle,
    echoes: echos({ presents(k) { present = k; }, jour(k) { fuite = k; }, rendre() { const f = fuite, q = present; w.run(pendant(1.2, k => { present = q + (1 - q) * k; fuite = f * (1 - k); })); } }),
    init(monde, point) {
      w = monde; const p = w.player, debut = point !== 'ouvert' && point !== 'retour', sac = debut ? [] : p.bag.filter(b => !!b && !!place(b)); w.unload(true); if (debut) for (const k of Object.keys(w.flags)) if (k.startsWith('cl_') || k === 'acteur' || k === 'salle') delete w.flags[k];
      sac.forEach((b, i) => { p.bag[i] = b!; }); p.facing = point === 'retour' ? 's' : 'e';
      for (const { id } of PLACES) {
        if (sac.includes(id)) { drapeau(id, 1); continue; } const ou = lu(id);
        // parti, et pas dans le sac : il est resté sur la scène ; si l'on n'y est jamais allé, il n'a pas pu partir
        if (ou === 0 || ou === 1 && !lu('vu')) rendre(id, !w.flags.acteur); else if (ou === 2) { const r = lu(id + '_r'); w.addObject(id, { x: lu(id + '_x'), y: lu(id + '_y'), z: lu(id + '_z') }, r % 16, r >> 4 as 0 | 1 | 2); }
      }
      lampe = debut || !lu('lx') ? { id: 'rampe', pos: { ...G.lampe, z: 0 }, carried: false, lit: true, notch: TROUVEE } : { id: 'rampe', pos: { x: lu('lx'), y: lu('ly'), z: 0 }, carried: false, lit: lu('le') > 0, notch: borne(lu('ln'), 0, 2) as Lamp['notch'] }; w.lamps.push(lampe);
      nuit = toile(); volant = laRoue(); lests = [poids(C.r), poids(C.r)]; w.extraSprites.push(nuit, volant, ...lests); acteur = new Acteur(w, manque()); mach = new Machiniste(w); w.camera.bounds = { ...CADRE }; w.audio.music('coulisses', 3); fin = !!w.flags.acteur;
      bloque = new Bloque(w); w.hotspots.push({ id: 'roue', x: G.tambour.x, y: N + 24, r: 24, enabled: debut }, { id: 'rue', x: RUE.x, y: RUE.y, r: 22, enabled: true });
      if (debut) { salle.solids.push(FERME); w.run(entree()); } else { ouvert = true; poser(1); mach.fait('tient'); acteur.habitue(); w.checkpoint(point); } lumiere();
    },
    update(_, dt) {
      const p = w.player; t += dt; lumiere(); salleComble(dt); bloque.update(dt); if (!ouvert) tirer(dt); if (sans && ou(sans.o) !== sans.etait) rendreOmbre(.5); const flamme = (id: string): Vec2 | null => { const l = w.allLights().find(q => q.id === id); return l && l.intensity > .3 ? l.pos : null; };
      acteur.update(dt, flamme(LAMPE), flamme('lanterne')); acteur.presence = present; mach.p.alpha = present; if (ouvert && aplomb >= 0 && lests[0]!.alpha! > .4) for (const q of lests) q.alpha = Math.max(.5, present); if (!ouvert && !w.inEcho) compter(dt);
      if (!fin && !p.frozen && (w.flags.salle ?? 0) !== 0 && !manque() && lampeChezElle()) w.run(entier());
      if (ouvert && !parti && haut >= 1 && !p.frozen && p.pos.y < N - 12) w.run(sortir());
    },
    onPick(_, o) { if (!place(o.model)) return; const chez = !lu(o.model); drapeau(o.model, 1); if (chez) { acteur.change(manque()); if (manque() === 15) w.run((function* (): Script { yield 1.45; son('crumple', { x: acteur.p.x, y: N }, .35, 1.3); /* il ne restait que le chapeau */ yield .5; w.audio.hush?.({ depth: .8, fade: .9, keep: ['corps'] }); yield 3.2; w.audio.hush?.(null, 1.6); })()); } },
    onPlace(_, o) {
      if (!place(o.model)) return; if (!aSaPlace(o)) { noter(o); return; } w.removeObject(o.uid); rendre(o.model as ItemId); acteur.change(manque());
    },
    onBell() { if (w.inEcho) return; calme = 6; acteur.joue('salue', 'montre'); w.run((function* (): Script { yield 4.6; if (calme > 0 && (w.flags.salle ?? 0) <= 0) son('elder_cough', { x: T.x - 30, y: N - 40 }, .22, 1.1); })()); },
    // le mât qu'il fait coulisser s'entend, les deux premières fois
    onPuppetEvent(_, id, e) { const p = mach.p, d = PUPPET_ANIMS.machiniste.regle!.duree; if (id === 'machiniste' && e === 'mat' && p.animTime < 2 * d) w.audio.sfx('item_rotate', { x: p.x + 20, y: N, of: 'lampe_rampe', gain: .4, rate: p.animTime % d < d / 2 ? 1.02 : .9 }); },
    onUse(_, id) { if (id === 'rue' || id === 'roue' && !ouvert) w.run(forcer(id)); },
    onSignal(_, at) { if (at.x > 540) { if (!ouvert) mach.repond(); } else acteur.recoit(); },
  };
}
