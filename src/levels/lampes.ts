/**
 * LA CHAMBRE DES LAMPES. On reprend ce qui est à nous. Puis quelqu'un, derrière une grille, a besoin qu'on décide.
 * Vérité et solutions du lieu : docs/SPOILERS_HISTOIRE.md, épisode 3, lieu 3 ; docs/SOLUTIONS.md. Cotes : lampes.room.ts.
 * Celui de la loge : lampes.souffrant.ts. Ceux de la grille : lampes.gardiens.ts.
 */
import type { CharFrame } from '../art/chars';
import type { DrawSprite, Light, MusicId, Rect, RoomDef, SfxId, Vec2 } from '../core/types';
import { ceinture } from '../world/ceinture';
import { matchLadder } from '../world/shadowmatch';
import type { Level, Script, World } from './api';
import { auDessus, chargerPieces, ETEIGNOIR, reflet, reflets, type Pieces } from './lampes.dessins';
import { Gardiens } from './lampes.gardiens';
import { BOUCHEE, COIN, GRAND_MUR, GRILLE, GRILLE_TORDUE, LAMPES, LAMPES_GEO as G, LAMPES_SPRITES as SPRITES, NEF } from './lampes.room';
import { Souffrant } from './lampes.souffrant';
import { pendant } from './seuil.echos';

const S = LAMPES.spawn, PAS = 1 / 60, N = G.nord;
/** La nôtre, sur la banquette. Toute la largeur de l'allée est à portée : on ne peut pas passer devant sans pouvoir la prendre. */
const NOTRE = { x: S.lanterne!.x, y: S.lanterne!.y, z: G.banquette.h }, PRISE = { x: NOTRE.x, y: S.devant!.y + 6, rx: 52 };
/** Le bras levé, sa main droite se referme juste au-dessus d'elle (clip `saisit`). De là elle descend à sa hanche, image par image : `monte` et `descend` disent à quelle allure. */
const PRES: Vec2 = { x: NOTRE.x - 1.7, y: N + 13 }, BRAS = { fps: 15, prise: 19, hanche: 2, porte: 6, monte: 1.6, descend: 1.35 };
/** Quand la flamme remonte : durée, puis ce qu'on lui laisse avant de rendre la main ; et le silence d'après, s ou px. */
const AUBE = { monte: 5, tient: 1.8, silence: 9, pas: 60 };
/** Mille lampes répondent, on n'en entend que cinq, de plus en plus loin : [quand, dans la montée, 0..1 ; écart en px, d'un bord puis de l'autre ; force, que la distance diminue encore]. */
const VAGUE: readonly (readonly [number, number, number])[] = [[.08, -38, .55], [.24, 76, .5], [.43, -124, .45], [.65, 188, .4], [.9, -262, .35]];
/** L'échelle d'ombre : où on la cherche, ce qu'on demande, combien de temps il doit la regarder ; prise, et hauteur où l'on est dehors. */
const CIBLE: Rect = { x: G.trappe.x - 60, y: 0, w: 120, h: 130 }, ECHELLE: Rect = { x: G.trappe.x - 21, y: 0, w: 42, h: G.trappe.z1 }, JUSTE = .6, CROIRE = 1.2, DEHORS = G.trappe.z0 + 4;
/** Enfermé dans le noir : le temps que ça dure, et le moins que ça dure si l'on va vers la grille. */
const NOIR = { long: 9.5, court: 4.5 };
const TROU: Vec2 = { x: G.passage.x1, y: G.passage.y1 - 2 }, LATTE: Vec2 = { x: S.coin!.x + 6, y: S.coin!.y + 30 };
const borne = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v)), loin = (a: Vec2, b: Vec2) => Math.hypot(a.x - b.x, a.y - b.y);

interface Coeur { hero: { teleport(at: Vec2): void; image: { clip: string; frame: number } }; lamp: { power: number; take(): void }; chars?: { hero: Record<string, { frames: CharFrame[] }> } | null; did(id: 'lantern'): void }

export default function lampes(): Level {
  const salle: RoomDef = { ...LAMPES, solids: [...LAMPES.solids] };
  let w!: World, rang: Gardiens | null = null, lui: Souffrant | null = null, veilleuse!: Light, images: Pieces | null = null, musique = '', t = 0;
  /** une scène tient le héros ; on est dans le coin ; la grille est ouverte */
  let occupe = false, coin = false, ouverte = false, final = false;
  let banc: { lampe: DrawSprite | null; cone: DrawSprite; tiede: Light } | null = null, tic = 1.2, vague = false, aube = 1, apres: { x: number; t: number } | null = null;
  let vue = { x: 0, y: 0, z: 0, score: 0, t: 0 }, cru = 0, noir = -1, barreaux: DrawSprite | null = null, latte: DrawSprite | null = null, ecart = 0;

  /** ce que le contrat ne dit pas, et dont une cinématique a besoin */
  const coeur = () => w as unknown as Coeur;
  const jouer = (id: MusicId, fondu: number) => { if (musique !== id) { musique = id; w.audio.music(id, fondu); } };
  const son = (id: SfxId, at: Vec2, gain = 1, rate = 1) => { w.audio.sfx(id, { x: at.x, y: at.y, gain, rate }); };
  /** d'une échelle ou d'ailleurs, il se retrouve debout là */
  const placer = (at: Vec2) => { coeur().hero.teleport(at); };
  const oter = (s: DrawSprite | null) => { w.extraSprites = w.extraSprites.filter(q => q !== s); };
  const tenir = () => { const p = w.player; occupe = p.frozen = true; p.vel.x = p.vel.y = 0; };
  const rendre = () => { const p = w.player; p.anim = null; p.animSpeed = 1; occupe = p.frozen = false; };
  const dansLoge = (q: Vec2) => q.y < N - 2 && q.x > G.loge.x0 && q.x < G.loge.x1;
  function* aller(to: Vec2, vite = 52, face?: 'n'): Script {
    const p = w.player, d = loin(p.pos, to), de = { ...p.pos }; if (d < 2) return; p.facing = face ?? (Math.abs(to.x - de.x) > Math.abs(to.y - de.y) ? (to.x > de.x ? 'e' : 'w') : to.y > de.y ? 's' : 'n');
    p.anim = 'walk'; yield* pendant(d / vite, k => { p.pos.x = de.x + (to.x - de.x) * k; p.pos.y = de.y + (to.y - de.y) * k; }); p.anim = null;
  }

  // ───── la nôtre ─────
  /** Une petite lampe qui refroidit : un claquement, et le bout de mur qui l'entoure se dessine. */
  function claquer(x: number, gain: number) { son('lamp_tick', { x, y: N }, gain, .9 + ((x * 7) % 10) / 40); }
  /** La cloche passe sur elles : la même vague, plus vite. Là où il n'y a plus de mur, c'est l'autre bord qui répond. Une seule à la fois. */
  function* repondre(x0: number): Script {
    vague = true; tic = Math.max(tic, 4); let r = 0;
    for (const [, d, force] of VAGUE) { yield (Math.abs(d) - r) / 160; r = Math.abs(d); const x = [x0 + d, x0 - d].find(q => q > G.mur.x0 && q < G.mur.x1); if (x && !coin) claquer(x, force); }
    vague = false;
  }
  function poserNotre() {
    const f = coeur().chars?.hero.lantern_out?.frames[0];
    banc = { lampe: f ? { frame: f, ...NOTRE } : null, cone: { frame: ETEIGNOIR, x: NOTRE.x, y: NOTRE.y + .2, z: NOTRE.z + 5 }, tiede: { id: 'tiede', pos: { x: NOTRE.x, y: NOTRE.y + 6, z: NOTRE.z + 6 }, radius: 27, color: [1, .5, .2], intensity: .42, flicker: .1, castsShadow: false } };
    if (banc.lampe) w.extraSprites.push(banc.lampe); w.extraSprites.push(banc.cone); w.lights.push(banc.tiede); w.hotspots.push({ id: 'lanterne', x: PRISE.x, y: PRISE.y - 10, r: 46, enabled: true, hint: true });
  }
  const devant = () => !!banc && !occupe && w.player.pos.y > N && Math.abs(w.player.pos.x - PRISE.x) < PRISE.rx;
  /** L'image qu'il montre, et ce qu'il tient de la main droite : la chose la suit au pixel. `sous` : de combien elle pend sous ses doigts. */
  const image = () => { const { clip, frame } = coeur().hero.image; return { clip, f: coeur().chars?.hero[clip]?.frames[frame] }; };
  function suit(s: DrawSprite | null, sous: number) { const m = image().f?.hand, p = w.player.pos; if (!s || !m) return; s.x = p.x + m.x; s.z = m.z - sous; s.y = Math.max(p.y + m.y, s.z < NOTRE.z ? G.banquette.y1 + .5 : 0); }
  /** Il lève le bras jusqu'à elle. */
  function* tendre(): Script { const p = w.player; p.anim = 'saisit'; p.animSpeed = BRAS.monte; yield BRAS.prise / BRAS.fps / BRAS.monte; p.animSpeed = 0; }
  /** Il ramène la main, et ce qu'elle tient. */
  function* ramener(jusque: number, f: (k: number) => void): Script { const p = w.player; p.animSpeed = -BRAS.descend; yield* pendant((BRAS.prise - jusque) / BRAS.fps / BRAS.descend, f); p.animSpeed = 0; }
  /** Rien ne presse. Elle est là, elle est tiède, et mille autres la regardent se rallumer. */
  function* reprendre(): Script {
    const p = w.player, b = banc!, { cone, lampe, tiede } = b; banc = null; tenir(); coeur().did('lantern'); p.hasHelmet = false; w.hotspots.find(h => h.id === 'lanterne')!.enabled = false; w.camera.focus = { ...GRAND_MUR };
    if (p.helmet) { p.helmet = false; yield .7; } yield* aller(PRES); p.facing = 'n'; w.audio.hush?.({ depth: 1, fade: 1.2, keep: ['corps', 'lantern_take', 'lantern_light', 'lamp_tick'] }); yield .6;
    // l'éteignoir d'abord : il le soulève, et le laisse à ses pieds
    yield* tendre(); son('item_put', NOTRE, .35, 1.7); yield .12;
    const feu = coeur().chars?.hero.lantern_lit?.frames, chaud = tiede.intensity; let air = 0;
    yield* ramener(BRAS.hanche, k => { suit(cone, 7 - 2 * Math.min(1, k * 3)); if (k > .3) braise(); });
    p.anim = 'place'; p.animSpeed = 1; yield* pendant(1 / 3, () => { suit(cone, 5 - 2 * Math.min(1, cone.z! < 8 ? 1 : 0)); braise(); }); Object.assign(cone, { x: PRES.x + 2.4, y: G.banquette.y1 + 1, z: 0 }); son('item_put', NOTRE, .25, 1.9); yield* pendant(.4, braise);
    // puis elle
    yield* tendre(); son('lantern_take', p.pos, .8); yield* pendant(.12, braise);
    yield* ramener(BRAS.porte, k => { suit(lampe, 12 - 1.5 * k); braise(); if (lampe) Object.assign(tiede.pos, { x: lampe.x, y: lampe.y + 2, z: lampe.z! + 6 }); });
    aube = 0; w.lantern.carried = p.hasLantern = w.lantern.lit = true; w.flags.lampes_notre = 1; p.anim = 'take_l'; p.animSpeed = 21; yield 0; /* le geste est déjà fait : on n'en prend que la fin, où il l'écarte de lui */ p.animSpeed = 1; oter(lampe); yield .5; yield* aller(S.devant!, 34, 'n'); p.anim = 'idle_l'; yield .3; son('lantern_light', p.pos, .5); p.anim = 'look_up_l';
    // la lumière gagne le mur de proche en proche ; ce qu'elle atteint répond
    let n = 0; const reste = tiede.intensity; yield* pendant(AUBE.monte, k => { aube = .02 + .98 * k * k * (3 - 2 * k); tiede.intensity = reste * Math.max(0, 1 - k * 2.5); const c = VAGUE[n]; if (c && k >= c[0]) { n++; claquer(NOTRE.x + c[1], c[2]); } }); aube = 1; w.lights = w.lights.filter(l => l !== tiede);
    yield AUBE.tient; rendre(); apres = { x: p.pos.x, t: 0 }; w.checkpoint('lueur');
    /** elle respire de nouveau : une petite flamme lui revient */
    function braise() { air += PAS; tiede.intensity = chaud + .16 * Math.min(1, air / .8); if (lampe && feu) lampe.frame = feu[Math.floor(air * 8) % feu.length]!; }
  }
  /** La main est rendue ; le silence reste tant qu'il ne s'en va pas. */
  function contempler(dt: number) { const a = apres!; a.t += dt; if (Math.abs(w.player.pos.x - a.x) < AUBE.pas && a.t < AUBE.silence) return; apres = null; w.camera.focus = null; w.audio.hush?.(null, 5); jouer('lampes', 6); }

  // ───── le mur de la loge ─────
  /** L'ombre d'échelle que fait NOTRE lanterne, à la trappe. La veilleuse la fait déjà ; mais ce n'est pas elle qui l'empêche de détourner les yeux. */
  function echelle(dt: number): number {
    const l = w.allLights().find(q => q.id === 'lanterne'); vue.t -= dt; if (!l || !dansLoge(l.pos)) return (vue.score = 0);
    if (vue.t > 0 || (vue.score && Math.hypot(l.pos.x - vue.x, l.pos.y - vue.y, l.pos.z - vue.z) < 1)) return vue.score;
    const m = matchLadder(w.mask({ light: l, target: { kind: 'wall', y: G.loge.n, rect: CIBLE }, cell: 2 }), 2, { fit: { x0: ECHELLE.x - CIBLE.x, x1: ECHELLE.x + ECHELLE.w - CIBLE.x, top: G.trappe.z0, tol: G.fit.tol } });
    vue = { ...l.pos, score: m?.score ?? 0, t: .1 }; return vue.score;
  }
  function loge(dt: number) {
    const p = w.player, q = lui!; let ou: { x: number; z: number } | null = null;
    if (q.humeur === 'regarde') { const juste = echelle(dt) >= JUSTE * w.threshold(1, 'confiance'); ou = juste ? { x: G.trappe.x, z: 62 } : null; if (!ou) { const f = w.findShape('echelle', 'chevet', { x: 764, y: 0, w: 220, h: 132 }, { loose: true }); if (f) ou = { x: f.x, z: f.z + f.heightPx / 2 }; } cru = borne(cru + (juste ? dt : -dt * 2), 0, CROIRE); } else cru = Math.max(0, cru - dt * 4);
    q.update(dt, ou); const tient = cru >= CROIRE || (cru > 0 && p.z > 0); w.setBelief('echelle', cru / CROIRE, ECHELLE); w.setSolidShadow('echelle', tient && q.humeur === 'regarde', ECHELLE, false, 'chevet');
    if (p.z >= DEHORS && !occupe) { w.run(monter()); return; }
    if (q.calme > 9 && !w.flags.dos_lampes) w.behind('lampes', { knocks: 3, at: p.facing === 'w' ? { x: 950, y: 232 } : { x: 748, y: 232 } });
    if (q.repos >= 1 && !occupe) w.run(endormir());
    const l = w.lantern.carried ? p.pos : w.lantern.pos; if (w.flags.lampes_notre && dansLoge(l) && dansLoge(p.pos) && loin(p.pos, { x: G.grille.manque, y: N }) > 90) barrer();
  }
  /** On passe par le haut : il se ramasse sur le rebord, puis se laisse glisser derrière, qui le cache à mesure. L'autre nous regarde faire ; il ne peut rien faire d'autre. */
  function* monter(): Script {
    const p = w.player, z = p.z, y = p.pos.y, bord = G.trappe.z0; tenir(); w.flags.souffrant = -1; p.facing = 'n'; p.anim = 'kneel'; yield* pendant(.95, k => { const u = Math.min(1, k * 1.6); p.z = z + (bord - z) * u; p.pos.y = y + (G.loge.n + 1 - y) * u; });
    w.weigh(-.3); son('cape', p.pos, .6); w.burst('dust', { x: p.pos.x, y: G.loge.n + 6, z: bord }, 5); const { clip, f } = image(), corps: DrawSprite[] = f ? [{ frame: f, x: p.pos.x, y: p.pos.y, mute: true }] : [], cloche = f && ceinture('n', clip, f, 0, p.pos.x, p.pos.y, 0); if (cloche) corps.push(cloche);
    p.visible = false; const la: DrawSprite[] = corps.map(s => ({ ...s })), haut = corps.map(s => s.z ?? 0); w.extraSprites.push(...la);
    yield* pendant(.6, k => { la.forEach((s, i) => { s.z = Math.round(bord + haut[i]! - 34 * k * k); s.frame = auDessus(corps[i]!.frame, bord - s.z); s.tint = [1 - .6 * k, 1 - .6 * k, 1 - .5 * k]; }); }); la.forEach(oter); yield 3;
    yield* w.fade(1, 1.6); w.sketch('chaise_vide'); yield .7; rendre(); occupe = p.frozen = true; yield* passer();
  }
  /** Personne n'est plus là pour croire à l'échelle. On n'a plus de lampe que la nôtre, si on l'a. */
  function* endormir(): Script {
    occupe = true; w.flags.souffrant = 1; w.audio.hush?.({ depth: 1, fade: 1.8, keep: ['corps', 'sufferer_relief'] }); w.setSolidShadow('echelle', false, ECHELLE, false, 'chevet'); w.setBelief('echelle', 0, ECHELLE); yield* lui!.partir(); yield 2.6;
    w.weigh(.3); w.sketch('chaise_vide'); w.audio.hush?.(null, 6); barrer(); noir = 0; occupe = false; w.checkpoint('nuit');
  }

  // ───── la grille ─────
  function plier(k: number) { ecart = k; if (barreaux && images) barreaux.frame = images.barreaux[Math.round(k * 6)]!; }
  function* ouvrir(): Script {
    ouverte = true; const r = rang!; w.audio.hush?.({ depth: .85, fade: 1.4, keep: ['corps', 'iron_bend', 'watcher_step', 'chain'] }); yield 1.2; r.incliner(); son('watcher_toll', { x: 880, y: N + 40 }, .28, .7); yield 4.8; yield* r.tordre(plier);
    const i = salle.solids.indexOf(GRILLE[1]!) - 1; salle.solids.splice(i, GRILLE.length, ...GRILLE_TORDUE); const o = w.objects.find(q => q.model === 'grille' && q.pos.x === G.grille.panneaux[1]); if (o) w.removeObject(o.uid); grille('grille_tordue', G.grille.panneaux[1]); w.audio.hush?.(null, 3); r.ecarter();
  }
  function barrer() { rang!.barrer(() => { const i = salle.solids.indexOf(GRILLE[0]!); if (i >= 0) salle.solids[i] = BOUCHEE; }); }
  function grille(model: 'grille' | 'grille_trou' | 'grille_tordue', x: number) { w.addObject(model, { x, y: N, z: 0 }, 0, 0, { pickable: false }).visible = false; }
  function* raccompagner(): Script { const p = w.player; tenir(); p.facing = 'w'; p.anim = 'walk'; p.helmet = false; const x = p.pos.x; w.run(pendant(1.2, k => { p.pos.x = x - 34 * k; })); jouer('silence', 3); yield* w.fade(1, 1.3); p.anim = null; yield .9; yield* passer(); }

  // ───── le coin ─────
  function* passer(): Script { entrer(); w.checkpoint('coin'); yield .5; if (w.flags.souffrant === -1) yield* sortirDessous(); else { w.run(w.fade(0, 2)); yield 1.4; rendre(); } }
  /** Le décor du coin, joueur debout et lanterne en main : aussi la reprise. */
  function entrer() {
    const p = w.player; coin = true; rang?.vider(); rang = null; lui = null; w.removePuppet('lui'); apres = null; banc = null; noir = -1; w.camera.focus = null; w.audio.hush?.(null, 1); w.setBelief('echelle', 0, ECHELLE); for (const o of [...w.objects]) w.removeObject(o.uid);
    p.visible = true; p.helmet = p.hasHelmet = false; w.lantern.carried = p.hasLantern = w.lantern.lit = true; placer(S.coin!); p.facing = 'e'; p.anim = null; w.camera.bounds = COIN; w.camera.snap(); jouer('silence', 2);
    // ceux qui l'ont raccompagné restent un moment
    if (w.flags.souffrant !== -1) rang = new Gardiens(w, [{ x: 1258, y: 206 }, { x: 1400, y: 214 }], Math.PI / 2, false);
    latte = images ? { frame: images.latte[0]!, ...LATTE } : null; if (latte) w.extraSprites.push(latte); w.hotspots.push({ id: 'flaque', x: G.flaque.x, y: G.flaque.y - 14, r: 34, enabled: true, hint: true });
  }
  /** On sort de sous le lit à genoux. La lanterne vient ensuite, froide ; quelqu'un l'a poussée. On peut la saisir au vol. */
  function* sortirDessous(): Script {
    const p = w.player, l = w.lantern, a = { x: TROU.x - 14, y: TROU.y - 8, z: 0 }, b = { x: TROU.x + 18, y: TROU.y + 5 }; placer({ x: TROU.x + 36, y: TROU.y + 12 }); p.facing = 'e'; p.anim = 'rise'; p.animSpeed = 0; p.hasLantern = l.lit = l.carried = false; l.pos = { ...a }; w.run(w.fade(0, 2)); yield 1.7;
    p.animSpeed = 1; yield 1.15; p.anim = null; yield .7; p.facing = 'w'; son('beam', TROU, .22, 1.5); rendre();
    // un appui venu trop tôt compte : elle arrive dans la main
    let voulu = false; const guette = (k: number) => { if (l.carried) return; voulu ||= w.input.pressed('lantern'); const u = k * (2 - k); l.pos = { x: a.x + (b.x - a.x) * u, y: a.y + (b.y - a.y) * u, z: 0 }; if (voulu && loin(l.pos, p.pos) < 32) coeur().lamp.take(); };
    yield* pendant(.5, () => { guette(0); }); if (!l.carried) son('lantern_put', b, .6); yield* pendant(.8, guette);
  }
  /** Le dernier plan. */
  function* miroir(): Script {
    const p = w.player, l = w.lantern; final = true; tenir(); w.hotspots.find(h => h.id === 'flaque')!.enabled = false; w.camera.focus = { x: COIN.x + COIN.w / 2, y: COIN.y + COIN.h / 2 };
    if (l.carried) { yield* aller({ x: S.miroir!.x - 14, y: S.miroir!.y + 3 }); p.facing = 's'; yield .3; p.anim = 'put_l'; yield .15; /* là où sa main la lâche */ l.carried = p.hasLantern = false; l.pos = { x: p.pos.x - 6.5, y: p.pos.y + 3.8, z: 0 }; son('lantern_put', p.pos, .8); yield .35; }
    yield* aller(S.miroir!, 34); p.facing = 's'; yield 1.1; w.audio.hush?.({ depth: 1, fade: 1.6, keep: ['corps', 'item_put', 'helm_on', 'crow_wings'] });
    p.anim = 'helm_on'; yield .18; son('helm_on', p.pos, .6); const r = reflet(G.flaque.x, S.miroir!.y + 25); w.extraSprites.push(r); w.run(pendant(1.4, k => { r.alpha = .92 * k; })); w.run((function* (): Script { while (coin) { r.frame = reflets[Math.floor(t * 4) % reflets.length]!; yield 0; } })()); w.ripple(G.flaque, .5);
    yield .18; p.anim = 'idle_c'; yield 2.4; rang?.incliner(); yield 2.4;
    // il a ce qu'il venait chercher
    const bout = latte?.frame; w.crow(LATTE, { seconds: 4, take: () => { son('item_take', LATTE, .3, 1.5); oter(latte); latte = null; }, held: bec => bout ? { frame: bout, x: bec.x, y: bec.y, z: bec.z - 5 } : null });
    yield () => !w.crowAt || Math.abs(w.crowAt.x - G.flaque.x) > 290 && !latte;
    w.sketch('petite_cloche'); yield 3.4; w.endEpisode({ level: 'coulisses', checkpoint: 'start' });
  }

  return {
    id: 'lampes', room: salle, echoes: [],
    init(monde, point) {
      w = monde; const p = w.player, f = w.flags, dehors = point === 'coin' || point === 'miroir', nuit = point === 'nuit', debut = point === 'start' || point === 'fonderie'; w.unload(true); w.cover(1); p.facing = 'e';
      if (dehors) f.souffrant ||= 1; else if (nuit) f.souffrant = 1; else delete f.souffrant; if (debut) delete f.lampes_notre; else f.lampes_notre = 1;
      void chargerPieces()?.then(q => { if (w.level !== this) return; images = q; if (coin) { if (!final && !latte) { latte = { frame: q.latte[0]!, ...LATTE }; w.extraSprites.push(latte); } return; } barreaux = { frame: q.barreaux[0]!, ...SPRITES.barreaux.at }; w.extraSprites.push(barreaux); plier(ecart); });
      if (dehors) { entrer(); if (point === 'miroir') placer(S.miroir!); return; }
      veilleuse = w.lights.find(l => l.id === 'veilleuse')!; w.camera.bounds = NEF; rang = new Gardiens(w); lui = new Souffrant(w, veilleuse);
      const c = S.chaise!, fixe = { pickable: false }, sec = (...a: Parameters<World['addObject']>) => { const o = w.addObject(...a); o.castsShadow = false; return o; };
      w.addObject('ratelier', { ...S.ratelier!, z: 0 }, 0, 0, fixe); w.addObject('chaise', { ...c, z: 0 }, G.chaise.yaw, 0, fixe); w.addObject('chale', { ...c, z: 0 }, G.chaise.yaw, 0, fixe); sec('tas_lampiste', { ...S.tas!, z: 0 }, 0, 0, fixe); sec('lampe_fenetre', { ...G.lampe, z: 0 }, 0, 0, fixe);
      grille('grille_trou', G.grille.panneaux[0]); grille('grille', G.grille.panneaux[1]); grille('grille', G.grille.panneaux[2]);
      if (debut) { p.hasLantern = false; w.lantern.carried = true; p.hasHelmet = true; poserNotre(); jouer('silence', 3); } else { p.hasLantern = w.lantern.carried = w.lantern.lit = true; p.helmet = p.hasHelmet = false; jouer('lampes', 4); if (point === 'lueur') p.facing = 'n'; }
      if (nuit) { lui.absent(); barrer(); noir = 3; }
      w.checkpoint(debut ? 'start' : nuit ? 'nuit' : point === 'loge' ? 'loge' : 'lueur');
    },
    update(_, dt) {
      const p = w.player, l = w.lantern; t += dt; w.cover(.1); if (aube < 1) coeur().lamp.power = aube;
      rang?.update(dt, l.lit && !(l.carried && (p.veiled || !p.hasLantern)) ? (l.carried ? p.pos : l.pos) : null, lui && !lui.parti ? lui.repos : 1);
      if (coin) { w.hotspots.find(h => h.id === 'flaque')!.enabled = !final && p.hasLantern && l.carried; return; }
      if (banc) {
        // elle garde un peu de la veille : c'est la seule
        const b = banc; b.tiede.intensity = .38 + .08 * Math.sin(t * 1.7); const la = devant(); p.hasHelmet = !la; if (la) w.hint('lantern', { x: NOTRE.x, y: NOTRE.y, z: NOTRE.z + 18 });
        if ((tic -= dt) < 0) { tic = 2.2 + 1.9 * Math.abs(Math.sin(t * 12.9)); const x = borne(p.pos.x + 150 * Math.sin(t * 5.3), G.mur.x0 + 20, G.mur.x1 - 20), z = 40 + 130 * Math.abs(Math.sin(t * 3.1)); claquer(x, .5); w.ping({ x, y: N + 14, z }, .3); }
        if (la && w.input.pressed('lantern')) { w.run(reprendre()); return; }
      }
      if (apres) contempler(dt); if (lui && !lui.parti) loge(dt); else if (!occupe && !ouverte && noir >= 0) { noir += dt; if (noir > NOIR.long || (noir > NOIR.court && p.pos.y > N - 34)) w.run(ouvrir()); }
      if (w.flags.souffrant === 1 && ouverte && w.flags.lampes_notre && !occupe && p.pos.y > N && p.pos.x < S.retour!.x + 18) w.run(raccompagner());
    },
    onUse(_, id) { if (occupe) return; if (id === 'lanterne' && banc) w.run(reprendre()); else if (id === 'flaque') w.run(miroir()); },
    /** Elles répondent, de proche en proche. */
    onBell(_, at) { if (!coin && !vague && at.y >= N) w.run(repondre(at.x)); },
    onSignal() { rang?.signal(); },
    onPuppetEvent(_, id, ev) { if (id === 'lui') lui?.evenement(ev); },
  };
}
