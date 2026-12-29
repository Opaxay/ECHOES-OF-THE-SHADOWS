/**
 * LE DESSOUS. Deux images à refaire avec une seule lampe : quelqu'un qui n'a plus ses ailes, puis quelqu'un qui manque.
 * Solution et vérité du lieu : docs/SPOILERS_HISTOIRE.md, épisode 4, lieu 3. Cotes : dessous.room.ts.
 */
import { AILES, EPAULES, MAISON } from '../art/models/dessous';
import type { DrawSprite, Frame, Light, PlacedObject, RGB, Rect, ShadowMask, Vec2, Vec3 } from '../core/types';
import type { Level, Script, World } from './api';
import { suspendre } from '../world/bec';
import { castMask } from '../world/shadowmask';
import { BATTANTS, BOIS, FIGURINE, FLAMME, FLOTTE, YEUX, decalque, laPorte, oeil, ombreAilee, ombreDebout, OUVRE, porteOuverte, regard, POSES, SALUTS, verse } from './dessous.dessins';
import { Roue } from './dessous.roue';
import { Famille, MORCEAUX, aQui, image, vraie, type Image } from './dessous.gens';
import { Dessus } from './dessous.dessus';
import { appel } from './dessous.echos';
import { DESSOUS, DESSOUS_GEO as G, PONT, RUELLE } from './dessous.room';
import { pendant } from './seuil.echos';
import { aPortee, Bloque } from './bloque';

const N = G.nord, P = G.porte;
/** Le milieu du géant au mur, une fois éveillé : son aile tombe juste sur la fosse. */
const GEANT = 292;
/** Ce qu'on pardonne à deux ombres qui se rejoignent, px au mur ; et le temps d'y croire, s : lampe posée, ou tenue immobile. */
const JOINT = { dx: 17, dz: 22, pose: .9, main: 1.3 };
/** L'ombre du bois coule jusqu'à celle du géant : s après l'accord, une fois pleine ; s qu'il lui faut ; en combien d'images. */
const COULE = { apres: .62, s: .52, n: 18 };
/** Notre place : l'ombre sur la porte, à taille d'homme ; s'y tenir, s. */
const PLACE = { dx: 34, bas: 48, haut: 132, /** à partir de là, on la voit : au pied de la vraie porte elle est plus petite, et c'est la main qui parle */ pres: 45, tenir: 1, passer: 2.6 };
/** Elle passe devant ce qui est pendu au mur, px : au même pixel, mais plus près de nous. */
const DEVANT = 5;
/** poser la lanterne avec le vrai geste : la main qui la lâche est vide après */
interface Coeur { lamp: { put(): void } }
const lisse = (k: number) => k * k * (3 - 2 * k), borne = (v: number, a = 0, b = 1) => Math.max(a, Math.min(b, v)), loin = (a: Vec2, b: Vec2) => Math.hypot(a.x - b.x, a.y - b.y);

export default function dessous(): Level {
  const salle = { ...DESSOUS, solids: [...DESSOUS.solids], lights: DESSOUS.lights.map(l => ({ ...l })) };
  const souvenir = appel(), PORTEE = souvenir.r;
  let w!: World, gens!: Famille, dessus!: Dessus, roue!: Roue, geant: DrawSprite | null = null, aile: DrawSprite | null = null, yeux: DrawSprite[] = [], porte: DrawSprite | null = null, /** l'ombre des figurines, une par une (MORCEAUX), le temps d'un échange */ bois: DrawSprite[] = [], reflet!: DrawSprite, moi!: DrawSprite, maison!: PlacedObject, coffre!: Bloque, vitre = 0;
  let pont = false, foi = 0, tenu = 0, la = 0, ouverte = false, final = false, occupe = false, coups = { n: 0, at: -9 }, frappe = false, attente = 0, t = 0, cligne = 4, arrivee = false, vue = false, salue = false, passe = false;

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
  let droit = { x: 0, z: 0 }, or: Light | null = null;
  function dresser(x: number, n: number) { if (!geant || !aile) return; geant.frame = ombreAilee(n).mur; aile.frame = ombreAilee(Math.min(n, POSES - 1)).sol; geant.x = aile.x = Math.round(x); droit = regard(n); fixer(x + droit.x); }
  /** Les deux yeux d'un seul tenant : arrondis chacun de son côté, ils se rapprochaient et s'écartaient d'un pixel. */
  function fixer(x: number) { const m = Math.round(x), e = Math.round(YEUX.x); yeux.forEach((y, i) => { y.x = m + (i ? e : -e); y.z = Math.round(droit.z); }); }
  /** L'or de son cercle éclaire pour de bon : le mur derrière lui se réchauffe, et l'on voit ses deux ailes jusqu'au bout. */
  function dorer(k: number) { if (!or) { or = { id: 'aureole', pos: { x: GEANT, y: N + 26, z: 84 }, radius: 170, color: [1, .74, .4], intensity: 0, flicker: .04, castsShadow: false }; w.lights.push(or); } or.intensity = .62 * k; }
  const BOIS_IDS = ['geant_bois', 'ailes_bois'] as const;
  /** Le pantin de bois reprend ses ailes au moment où son ombre ouvre les siennes : elles glissent de leur fil jusqu'à ses épaules. C'est lui, l'ange, et on l'a vu le devenir. `k` 0 pendues à part .. 1 dans son dos. */
  function rendre(k: number) { const o = objet('ailes_bois'), A = G.ailes, B = G.geant; if (o) o.pos = { x: A.x + (B.x - A.x) * k, y: A.y + (B.y - 3 - A.y) * k, z: A.z + (EPAULES - AILES.boulon - A.z) * k + 7 * Math.sin(k * Math.PI) }; }
  /** L'ombre du bois devient la sienne : elle ne dépend plus d'aucune lampe. Il ne reste au bois que ce qu'il en fait par terre. */
  function detacher() { for (const id of BOIS_IDS) { const o = objet(id); if (o) o.auSol = true; } }
  function lever(x: number, n: number) {
    const o = ombreAilee(n); geant = { frame: o.mur, x, y: N + .6, z: 0 }; aile = { frame: o.sol, x, y: N + .7, z: 0 }; yeux = [0, 1].map(() => ({ frame: oeil(0), x, y: N + .8, z: 0, alpha: 0 })); w.extraSprites.push(geant, aile, ...yeux); dresser(x, n);
  }
  function* eveiller(x: number): Script {
    let souffle = false; pont = occupe = true; const p = w.player; p.frozen = true; son('belief_lock', { x, y: N }, .8); w.audio.hush?.({ depth: .7, fade: .8, keep: ['corps', 'cape', 'shadow_solid', 'sheet_on'] }); w.camera.focus = { x: 262, y: 135 }; 
    // pendant que l'encre remplit l'ombre du bois, on peint ce qui l'attend, une image par pas : elle coule d'un trait jusqu'à la sienne
    const X = Math.round(x), f = flamme(), l: Frame[] = []; let i = 0; if (f) { const g = verse(castMask({ light: f, objects: w.objects.filter(o => (BOIS_IDS as readonly string[]).includes(o.model)), occluders: [], target: { kind: 'wall', y: N, rect: { x: X + BOIS.x0, y: 0, w: BOIS.w, h: BOIS.h } }, cell: 1, lisse: true }), COULE.n); for (let r = g.next(); ; r = g.next()) { if (r.done) { l.push(...r.value); break; } i++; yield 0; } }
    yield COULE.apres - i / 60; lever(x, 0); if (l.length) { geant!.frame = l[0]!; yield* pendant(.1, k => { geant!.alpha = k; }); detacher(); yield* pendant(COULE.s, k => { geant!.frame = l[Math.round(k * COULE.n)]!; }); } aile!.alpha = geant!.alpha = 1; detacher(); dresser(x, 0); yield .06;
    // un ange, avant tout : ses deux ailes s'ouvrent en grand, son cercle d'or s'allume derrière lui. Ensuite seulement il ouvre les yeux, et l'on a le temps de le voir ; alors il nous tend la droite
    son('cape', { x, y: N }, .9, .6); let n = -1; const va = (m: number, vers: number) => { if (m !== n) { n = m; dresser(vers, m); } };
    yield* pendant(.85, k => { va(Math.round(lisse(k) * (OUVRE - 1)), x + (GEANT - x) * lisse(k)); rendre(lisse(borne(k * 1.25))); dorer(lisse(borne(k * 2 - 1))); if (k > .45 && !souffle) { souffle = true; son('sheet_on', { x: GEANT, y: N }, .8, .7); son('belief_rise', { x: GEANT, y: N }, .6); w.camera.shake(.7, .2); w.burst('dust', { x: GEANT - 60, y: N + 12, z: 118 }, 5); w.burst('dust', { x: GEANT + 60, y: N + 12, z: 118 }, 5); } });
    yield .3; for (const k of [0, .5, 1]) { for (const y of yeux) { y.frame = oeil(k); y.alpha = 1; } yield .12; } yield 1; son('cape', { x: GEANT, y: N }, .8, .7); yield* pendant(1.9, k => { const m = OUVRE - 1 + Math.round(k * (POSES - OUVRE)); if (m === OUVRE + 7 && n !== m) son('sheet_on', { x: GEANT + 50, y: N }, .6, .8); va(m, GEANT); });
    w.camera.shake(.8, .14); w.burst('dust', { x: PONT.x + PONT.w / 2, y: PONT.y + PONT.h, z: 2 }, 6); poser(); w.sketch('affiche_ailee'); yield .5; w.audio.hush?.(null, 2.4); w.camera.focus = null; p.frozen = occupe = false; w.checkpoint('pont'); w.run(saluer());
  }
  /** Il salue, comme on salue ici : tout le haut du corps, l'aile libre en l'air, les yeux fermés un instant. Une fois quand il s'éveille, une fois quand on lui passe sur l'aile. */
  function* saluer(): Script {
    if (salue || !yeux.length) return; salue = true; son('cape', { x: GEANT, y: N }, .5, .6); const va = (k: number) => { dresser(GEANT, POSES - 1 + Math.round(k * SALUTS)); for (const y of yeux) y.frame = oeil(k > .7 ? 0 : k > .35 ? .5 : 1); };
    yield* pendant(.55, k => { va(lisse(k)); }); yield .55; yield* pendant(.75, k => { va(1 - lisse(k)); }); cligne = 3; salue = false;
  }
  function poser() { w.setSolidShadow('aile', true, PONT, true); }
  /** Il respire à peine, et il nous suit des yeux. */
  function regarder(dt: number) {
    if (!yeux.length || occupe || salue) return; const q = w.player.pos; if (!passe && q.x > PONT.x + 20 && q.x < PONT.x + PONT.w) { passe = true; w.run(saluer()); return; }
    cligne -= dt; const k = cligne > .16 ? 1 : cligne > .08 ? .5 : 0; if (cligne < 0) cligne = 3 + 4 * Math.abs(Math.sin(t * 3.1)); const d = borne((w.player.pos.x - GEANT) / 60, -1, 1); for (const y of yeux) { y.frame = oeil(k); y.alpha = 1; } fixer(GEANT + droit.x + d * 1.4); }

  // ───── la petite maison ─────
  /** L'ombre des figurines, ou celle des murs seuls quand leurs vrais gens sont là. */
  function meubler(habitee: boolean) { const id = habitee ? 'maison_ombre' : 'maison_murs', o = objet(habitee ? 'maison_murs' : 'maison_ombre'); if (o) w.removeObject(o.uid); if (!objet(id)) w.addObject(id, { ...G.maison }).visible = false; }
  let decoupe: { cle: string; l: ShadowMask[]; frames?: Frame[] } = { cle: '', l: [] };
  /** L'ombre des figurines seules, à part de celle des murs : posée sur le vrai mur, elle prend ou rend la place en fondu. */
  function figurines(f: Light, i: Image): DrawSprite[] { let d: ReturnType<typeof decouper>; do d = decouper(f, i); while (!d); const { x } = d, s = d.frames.slice(0, GENS.length).map((frame): DrawSprite => ({ frame, x, y: N + .4, z: 0, alpha: 0 })); w.extraSprites.push(...s); return s; }
  const ranger = () => { bois.forEach(ote); bois = []; };
  /** les morceaux d'ombre qui changent de place avec quelqu'un ; la porte et la chaise vide, elles, sont tenues par la famille */
  const GENS = MORCEAUX.filter(m => m !== 'porte' && m !== 'chaise');
  /** Cette ombre-là, un tiers à chaque appel, gardée tant que la lampe ne bouge pas : d'un coup elle prend 25 ms, et l'on attend toujours un peu avant d'en avoir besoin. */
  function decouper(f: Light, i: Image): { frames: Frame[]; x: number } | null {
    const l = Math.ceil((MAISON.l + 1) * i.k), rect: Rect = { x: Math.round(i.x) - l, y: 0, w: 2 * l, h: Math.min(144, Math.ceil(i.z + MAISON.mur * i.k)) }, prend = (model: PlacedObject['model']) => castMask({ light: f, objects: [{ uid: -1, model, pos: { ...G.maison }, yaw: 0, flip: 0, castsShadow: true, visible: true }], occluders: [], target: { kind: 'wall', y: N, rect }, cell: 1, lisse: true });
    const cle = [f.pos.x, f.pos.y, f.pos.z, f.radius, rect.x, rect.w, rect.h].join(); if (decoupe.cle !== cle) decoupe = { cle, l: [] }; const q = decoupe;
    if (!q.frames) { if (q.l.length < 2) q.l.push(prend(q.l.length ? 'maison_murs' : 'maison_ombre')); else q.frames = decalque(q.l[0]!, q.l[1]!, MORCEAUX.length, (x, z) => MORCEAUX.indexOf(aQui((x + rect.x - i.x) / i.k, (z - i.z) / i.k))); } return q.frames ? { frames: q.frames, x: rect.x } : null;
  }
  /** Les vrais gens prennent la place des figurines : l'ombre du bois s'efface sous eux. */
  function remplacer(f: Light, i: Image) { ranger(); bois = figurines(f, i); for (const b of bois) b.alpha = 1; meubler(false); gens.huisser(0); }
  /** Notre ombre au mur. */
  function mienne(f: Light | null) { const p = w.player; if (!f || w.lantern.carried || !p.visible) return null; const q = tombe(f.pos, p.pos.x, p.pos.y, 33); return q && p.pos.y > N + 4 ? q : null; }
  function habiter(dt: number) {
    if (w.inEcho) { tenu = 0; return; }
    const f = flamme(), posee = !!f && !w.lantern.carried, i: Image | null = posee ? image(f.pos) : null, bon = vraie(i); tenu = bon ? tenu + dt : 0; if (bon) decouper(f!, i);
    if (bon && !gens.la && tenu > .8 && gens.vif <= 0) { gens.naitre(i); gens.vif = .02; remplacer(f!, i); son('belief_rise', { x: i.x, y: N }, .5); if (!vue) { vue = true; w.checkpoint('loge'); } }
    const vivant = gens.vif > 0, m = mienne(f), pres = !!m && Math.abs(m.x - P.x) < 84 && m.z > PLACE.pres, sur = pres && Math.abs(m.x - P.x) < PLACE.dx && m.z > PLACE.bas && m.z < PLACE.haut;
    // rien que passer entre la lampe et leur maison : la voilà chez eux, et ils le savent
    const chez = !!m && !!i && m.x + 6 * m.k > i.x - MAISON.l * i.k && m.x - 6 * m.k < i.x + MAISON.l * i.k && m.z > i.z + 5 * i.k;
    gens.update(dt, bon ? i : null, vivant && (pres || chez) ? m!.x : null, pres);
    // la lampe bouge : l'ombre du bois revient sous eux avant qu'ils ne s'effacent, et non après ; elle s'arrête : ils la reprennent
    if (vivant && !bon && !objet('maison_ombre')) { ranger(); meubler(true); } else if (gens.vif > 0 && bon && objet('maison_ombre')) remplacer(f!, i); bois.forEach((b, n) => { b.alpha = 1 - gens.ne(GENS[n]!); }); if (gens.ne('dame') >= 1) ranger();
    const v = w.player.vel, bouge = Math.hypot(v.x, v.y) > 14; la = borne(la + (gens.la && sur ? dt / (bouge ? PLACE.passer : PLACE.tenir) : -dt * 1.4));
    if (m && !occupe) { const bas = Math.round(f!.pos.z * (1 - m.k)); moi.frame = ombreDebout(m.k, Math.max(0, -bas), Math.floor(t * 8) % FLOTTE); moi.x = Math.round(m.x); moi.z = Math.max(0, bas) + DEVANT; } moi.alpha = lisse(la); w.ownShadow = .5 - .36 * lisse(la);
    if (la >= 1) w.run(rentrer(1, m!.x, m!.k, Math.max(0, -Math.round(f!.pos.z * (1 - m!.k)))));
  }
  /** La porte s'ouvre du dedans. `issue` : 1 il s'est montré ; -1 il a frappé. `x`, `k`, `sous` : où est son ombre, et comment elle est faite. */
  function* rentrer(issue: 1 | -1, x = 0, k = 1, sous = 0): Script {
    occupe = true; const p = w.player; p.frozen = true; p.facing = 'n'; w.audio.hush?.({ depth: .75, fade: .7, keep: ['corps', 'cape', 'dog_happy', 'dog_whine', 'dog_growl', 'child_laugh', 'mother_breath', 'door_open', 'knock'] });
    if (issue > 0) {
      // on l'a reconnue : le bord s'allume. Il va vers le mur, son ombre rapetisse, comme toujours : à leur taille, elle est au pas de leur porte, dehors
      son('belief_lock', { x: P.x, y: N }, .7); const b = gens.seuil!, K = 1.6 * b.taille, noire = w.ownShadow ?? .14, de = { ...p.pos }, but = { x: b.x + 6, y: N + 30 }; p.anim = 'walk'; w.run(gens.accueillir());
      yield* pendant(1.05, v => { const q = lisse(v); moi.frame = ombreDebout(k + (K - k) * q, Math.round(sous * (1 - q)), Math.floor(t * 8) % FLOTTE, Math.min(3, Math.round(v * 8))); moi.x = Math.round(x + (b.x + 13 - x) * q); moi.z = Math.round(b.z * q) + DEVANT; w.ownShadow = noire * (1 - q); p.pos.x = de.x + (but.x - de.x) * v; p.pos.y = de.y + (but.y - de.y) * v; });
      p.anim = 'idle_n'; w.run(pendant(.2, q => { moi.alpha = 1 - q; })); yield* gens.joie();
      // la vraie porte s'ouvre pendant qu'ils sont à table, et ils y restent : ils ne s'effacent qu'avec la lampe, quand on la reprend. Notre ombre est encore assise avec eux
      w.flags.dessous = issue; w.weigh(.3); la = 0; son('door_open', { x: P.x, y: N }, .8, .9); yield* pendant(1.7, ouvrir); w.audio.hush?.(null, 3); w.unload(); p.anim = null; ouverte = true; p.frozen = occupe = false; w.checkpoint('porte'); return;
    }
    yield* gens.peur(); w.flags.dessous = issue; w.weigh(-.2); const a = moi.alpha ?? 0; const f = flamme(), i = f && image(f.pos); ranger(); if (f && i) bois = figurines(f, i); w.run(gens.effacer(.9)); yield* pendant(.9, k => { moi.alpha = a * (1 - k); for (const b of bois) b.alpha = k; }); p.anim = null; la = 0; meubler(true); ranger(); son('door_open', { x: P.x, y: N }, .8, .9); yield* pendant(1.7, ouvrir); w.audio.hush?.(null, 3); w.unload(); ouverte = true; p.frozen = occupe = false; w.checkpoint('porte');
  }
  /** Ils sont à table et la voie est libre. La lampe bouge : tout le monde s'efface avec son image, et notre ombre nous revient. */
  function quitter(dt: number) { const f = flamme(), i = f && !w.lantern.carried ? image(f.pos) : null; if (!vraie(i) && !objet('maison_ombre')) meubler(true); gens.update(dt, vraie(i) ? i : null, null); w.ownShadow = .5 * (1 - gens.vif); }
  function ouvrir(k: number) { if (!porte) { porte = laPorte(1); w.extraSprites.push(porte); } porte.frame = porteOuverte(Math.max(1, Math.round(k * BATTANTS))); w.ambience.sunColor = RUELLE.map(c => c * lisse(k)) as RGB; const l = w.lights.find(q => q.id === 'ruelle')!; l.intensity = .85 * lisse(k); }

  // ───── frapper ─────
  /** Chaque appui est un coup, même tombé pendant le précédent. */
  function* toc(): Script {
    const p = w.player; frappe = true; p.frozen = true; p.facing = 'n'; const x0 = p.pos.x; let premier = true;
    for (;;) {
      if (!premier) attente--; p.anim = null; yield 0; yield* aPortee(w, premier ? P.x + borne(x0 - P.x, -8, 8) : p.pos.x, premier ? N + 13 : p.pos.y, 'knock', .13); premier = false; son('knock', { x: P.x, y: N }, 1, .84); w.camera.shake(.5, .08); w.call('knock');
      coups = t - coups.at < 1.6 || gens.ecoute ? { at: t, n: coups.n + 1 } : { at: t, n: 1 };
      // un seul coup, et chez eux tout s'arrête : le silence, c'est la réponse
      if (coups.n === 1 && gens.la && !occupe) { gens.toquer(); w.audio.hush?.({ depth: .8, fade: .25, keep: ['corps', 'knock', 'dog_growl', 'mother_breath'] }); w.run((function* (): Script { yield 2.8; if (!occupe) w.audio.hush?.(null, 1.4); })()); } yield .13; const fin = t + .12; yield () => attente > 0 || t >= fin; if (attente <= 0) break;
    }
    p.anim = null; frappe = false; if (coups.n >= 2 && gens.la && !occupe) { coups.n = 0; w.run(rentrer(-1)); } else if (!occupe) p.frozen = false;
  }

  /** Le coffre : il tire sur le couvercle, qui bâille d'un doigt et retombe. Rien pour nous là-dedans, mais on l'a entendu. */
  function ouvrirMalle(): Script { const M = G.malle, x = (M.x0 + M.x1) / 2; return coffre.forcer('push_rotate', 'n', () => { son('item_refuse', { x, y: N + 12 }, .5, .8); son('step_wood', { x, y: N + 12 }, .4, .7); w.camera.shake(.4, .07); w.burst('dust', { x: x - 14, y: M.y1, z: M.h }, 2); w.burst('dust', { x: x + 12, y: M.y1, z: M.h }, 2); }, { x: x + borne(w.player.pos.x - x, -12, 12), y: M.y1 + 6 }, () => !occupe); }
  /** Derrière la petite maison, on se perdait, et la lanterne avec : elle laisse voir au travers. */
  function voir(dt: number) { const M = G.maison, l = w.lantern, cache = (q: Vec2, bord: number) => q.y < M.y - 5 && q.y > M.y - 52 && Math.abs(q.x - M.x) < bord; const oui = !final && (cache(w.player.pos, 36) || !l.carried && cache(l.pos, 32)); vitre = borne(vitre + (oui ? dt : -dt) * 4); maison.trame = vitre > 0 ? .84 * lisse(vitre) : undefined; }

  // ───── arriver, partir ─────
  function* arriver(noir: boolean): Script {
    const p = w.player, l = w.lantern, S = DESSOUS.spawn.start!; arrivee = p.frozen = true; p.facing = 'n'; p.pos = { x: G.echelle.x, y: N + 9 }; p.anim = 'climb'; p.z = 104; l.carried = true; l.lit = !noir; yield* w.fade(1, 0); yield .5; w.run(w.fade(0, noir ? 2.6 : 1.4));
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
    yield .4; p.facing = 's'; yield () => prise; yield 1.5; w.crow(trou, { z: (S.z0 + S.z1) / 2 - 8, vanish: true }); yield 1; yield () => !w.crowAlive; w.burst('feather', { ...trou, z: 98 }, 2); yield 1.6;
    // il ne sort pas : là-haut, des ailes passent sur les planches, vers l'échelle. Il lève la tête, il laisse la porte et il les suit
    w.audio.hush?.(null, 2); w.run((function* (): Script { for (const [x, g] of [[770, .5], [690, .42], [600, .3]] as const) { son('crow_wings', { x, y: N - 40 }, g, .8); w.burst('dust', { x, y: N + 11, z: 133 }, 3); yield .55; } })()); yield .35; p.facing = 'w'; p.anim = 'look_up'; yield 1.1; p.anim = 'walk'; w.run(pendant(1.1, k => { soir.intensity = .95 * (1 - k); })); w.run(w.fade(1, 1.1)); const x = p.pos.x, y = p.pos.y; yield* pendant(1.15, k => { p.pos.x = x - 76 * k; p.pos.y = y + 14 * lisse(k); });
    // la même échelle, la même roue qu'en arrivant : le passage qui suit commence à son pied
    const E = G.echelle; w.lights = w.lights.filter(q => q !== soir && q.id !== 'ruelle'); w.ambience.sunColor = [0, 0, 0]; p.pos = { x: E.x + 66, y: N + 42 }; w.camera.focus = { x: 240, y: 135 }; w.camera.snap(); yield .2; w.run(w.fade(0, .5)); w.run(saluer()); yield* pendant(.95, k => { p.pos.x = E.x + 66 * (1 - k); p.pos.y = N + 42 - 33 * lisse(borne(k * 1.3 - .3)); }); p.facing = 'n'; p.anim = 'climb'; let g = 0; w.run((function* (): Script { yield 1.1; yield* w.fade(1, 1); })());
    yield* pendant(2.2, k => { p.z = 58 * lisse(k * .5) * 2; if (k > g) { g += .2; son('grip', p.pos, .5, .95 + .1 * Math.sin(g * 9)); } }); yield .1; w.endEpisode({ level: 'grenier', checkpoint: 'start' });
  }

  return {
    id: 'dessous', room: salle, echoes: [souvenir],
    init(monde, point) {
      w = monde; const p = w.player, f = w.flags, debut = point !== 'pont' && point !== 'loge' && point !== 'porte', fini = point === 'porte', l = w.lantern;
      // du théâtre, il n'emporte rien : tout y a sa place, le petit de bois le premier
      if (debut) { delete f.dessous; delete f.ds_pantin; } w.unload(true);
      p.hasLantern = l.carried = l.lit = true; p.facing = 'e'; w.ownShadow = .5; w.camera.bounds = { x: 0, y: 0, w: G.w, h: G.h }; w.audio.music('dessous', 3);
      w.addObject('geant_bois', { ...G.geant, z: 0 }); w.addObject('ailes_bois', { ...G.ailes }); maison = w.addObject('maison_poupee', { ...G.maison }); maison.castsShadow = false; meubler(true);
      gens = new Famille(w); dessus = new Dessus(w, (f.salle ?? 0) > 0, !debut); roue = new Roue(w); coffre = new Bloque(w); reflet = { frame: FLAMME, x: 0, y: N + 7.5, z: 0, alpha: 0 }; moi = { frame: ombreDebout(2.9), x: P.x, y: N + 1.5 + DEVANT, z: DEVANT, alpha: 0 }; w.extraSprites.push(reflet, moi); w.lights.push({ id: 'ruelle', pos: { x: P.x, y: N + 14, z: 40 }, radius: 250, color: [1, .72, .4], intensity: 0, flicker: 0, castsShadow: false });
      w.hotspots.push({ id: 'porte', x: P.x, y: N + 12, r: 38, enabled: !fini, vise: { l: P.l / 2 + 2, h: P.h + 14 } }, { id: 'malle', x: (G.malle.x0 + G.malle.x1) / 2, y: G.malle.y1 + 4, r: 46, enabled: true, vise: { l: 26, h: 34 } });
      for (let n = 0; n < POSES; n++) ombreAilee(n); if (!debut) { pont = true; detacher(); rendre(1); lever(GEANT, POSES - 1); dorer(1); poser(); } if (fini) { f.dessous ||= -1; ouverte = true; ouvrir(1); } vue = point === 'loge' || fini; if (debut) w.run(arriver((f.salle ?? 0) > 0)); else w.checkpoint(point);
    },
    update(_, dt) {
      // le mur ne se souvient que s'il est libre : ni géant à éveiller, ni gens de la petite maison, ni porte ouverte
      t += dt; const p = w.player, l = w.lantern; souvenir.r = pont && !occupe && !ouverte && gens.vif <= 0 ? PORTEE : 0; dessus.update(dt); roue.update(dt); coffre.update(dt); voir(dt);
      if (!pont && !arrivee) joindre(dt); regarder(dt); if (pont && !ouverte && !occupe) habiter(dt); else if (occupe && !ouverte) gens.update(dt, image(flamme()?.pos ?? { x: 0, y: 0, z: 0 }), null); else if (ouverte && gens.vif > 0) quitter(dt);
      // dans le miroir, il n'y a que la lampe
      const o = flamme(), M = G.miroir, d = o ? o.pos.y - N - 14 : 0, vu = !!o && o.pos.x > M.x0 + 9 && o.pos.x < M.x1 - 9 && d > 0 && d < 110; reflet.alpha = vu ? borne(1 - d / 130) * borne(Math.min(o.pos.x - M.x0 - 9, M.x1 - 9 - o.pos.x) / 8) * borne(Math.min(d, 110 - d) / 8) : 0; if (o && vu) { reflet.x = Math.round(o.pos.x); reflet.z = Math.round(20 + d * .3 + o.pos.z * .6); }
      const porteI = w.hotspots.find(h => h.id === 'porte')!; porteI.enabled = !ouverte && !occupe;
      if (ouverte && !final && !p.frozen && Math.abs(p.pos.x - P.x) < P.l / 2 - 2 && p.pos.y < N + 17 && p.facing === 'n') { if (l.carried && l.lit) w.run(partir()); else if (w.input.move.y < -.3) { p.facing = 's'; w.hint('lantern', { ...l.pos, z: 18 }); } }
      if (frappe && w.input.pressed('use') && t > coups.at) attente = Math.min(3, attente + 1);
    },
    onUse(_, id) { if (id === 'porte' && !frappe && !occupe) { attente = 0; w.run(toc()); } else if (id === 'tambour' && !w.player.frozen) w.run(roue.pousser(() => !occupe)); else if (id === 'malle' && !w.player.frozen) w.run(ouvrirMalle()); },
    onBell() { if (!occupe && gens.la) son(gens.attables ? 'dog_happy' : 'dog_whine', { x: 676, y: N }, .25, 1.15); },
  };
}
