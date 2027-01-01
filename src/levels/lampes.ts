/**
 * LA CHAMBRE DES LAMPES. On cherche la nôtre à l'oreille, entre des rondes. Puis quelqu'un, derrière une grille, a besoin qu'on décide.
 * Vérité et solutions du lieu : docs/SPOILERS_HISTOIRE.md, épisode 3, lieu 3 ; docs/SOLUTIONS.md. Cotes : lampes.room.ts.
 * Les réponses des lampes : lampes.vague.ts. Ceux qui marchent : lampes.rondes.ts. Ceux de la grille : lampes.gardiens.ts. Celui de la loge : lampes.souffrant.ts. Dehors : lampes.ruelle.ts.
 */
import type { CharFrame } from '../art/chars';
import { MODELS } from '../art/models/index';
import { voxelFrame } from '../art/voxsprite';
import type { DrawSprite, Light, MusicId, Rect, RoomDef, SfxId, Vec2 } from '../core/types';
import { auRebord, franchir } from '../world/passage';
import { matchLadder } from '../world/shadowmatch';
import type { Level, Script, Watcher, World } from './api';
import { Cape } from './cape';
import { enMains, tinte } from './dortoir.dessins';
import { atteint, avaler } from './geants';
import { Appel, Choses } from './lampes.choses';
import { chargerPieces, COUCHE, ETEIGNOIR, GLISSE, LAMBEAUX, MECHE, type Pieces, tiede as veillee } from './lampes.dessins';
import { Gardiens } from './lampes.gardiens';
import { refus } from './lampes.echos';
import { Rondes } from './lampes.rondes';
import { BAIE, GRAND_MUR, LAMPES, LAMPES_GEO as G, LAMPES_SPRITES as SPRITES, LOGE, LUNES, NEF } from './lampes.room';
import { Ruelle } from './lampes.ruelle';
import { Souffrant } from './lampes.souffrant';
import { Vague } from './lampes.vague';
import { Nuit } from './nuit';
import { PetiteCloche } from './petite_cloche';
import { pendant } from './seuil.echos';

const S = LAMPES.spawn, PAS = 1 / 60, N = G.nord;
/** Combien on doit être en face de la nôtre pour la prendre, et jusqu'où au sud du mur, px. */
const PRISE = { rx: 13, bas: 44 };
/** Le bras levé, sa main droite se referme juste au-dessus d'elle (clip `saisit`). De là elle descend à sa hanche, image par image : `monte` et `descend` disent à quelle allure. */
const BRAS = { dx: -1.7, y: N + 17, fps: 15, prise: 19, hanche: 2, porte: 6, monte: 1.6, descend: 1.35 };
/** Quand la flamme remonte : durée, puis ce qu'on lui laisse avant de rendre la main ; et le silence d'après, s ou px. */
const AUBE = { monte: 5, tient: 1.8, silence: 9, pas: 60 };
/** Mille lampes répondent, on n'en entend que cinq, de plus en plus loin : [quand, dans la montée, 0..1 ; écart en px ; force]. */
const REPONSES: readonly (readonly [number, number, number])[] = [[.08, -38, .55], [.24, 76, .5], [.43, -124, .45], [.65, 188, .4], [.9, -262, .35]];
/** L'échelle d'ombre : où on la cherche, ce qu'on demande, combien de temps il doit la regarder, s ; prise. */
const CIBLE: Rect = { x: G.trappe.x - 60, y: 0, w: 120, h: 130 }, ECHELLE: Rect = { x: G.trappe.x - 21, y: 0, w: 42, h: G.trappe.z1 }, JUSTE = .6, CROIRE = 2;
/** Elle se fait désirer. Tant que la lumière bouge (`marche`, px/s), elle s'offre, son bord s'allume, mais elle ne tient pas : `offre`, part de CROIRE. Dès qu'on s'arrête ou qu'on pose, elle prend. `bois` : à quels moments il craque ; `tait` : pas plus d'une fois toutes les tant de s. */
const DESIR = { marche: 9, offre: .62, bois: [.08, .55], tait: .9 };
/** Le fil de fumée de la nôtre, images par seconde. */
const FUMEE = 7;
/** La petite place : où l'on se tient, ce qu'on y pose, et à quelle hauteur la petite cloche l'attend. */
const NICHE = { x: G.rose.x, rx: 24, bas: 46, z: G.banquette.h + 2 };
/**
 * Notre lampe est à la petite place, et rien ne dit qu'il reste un geste. Donc, devant elle : tout de suite il lève sa petite cloche, elle tinte ; il recommence toutes les `encore` s ; et s'il reste là `seul` s sans qu'on fasse rien, il le fait de lui-même. L'histoire ne peut pas s'arrêter ici.
 * `quitte` : passé cette distance, la vue nous suit de nouveau, px.
 */
const OFFRE = { encore: 6.5, seul: 20, quitte: 74 };
/** Pousser contre l'ombre d'une échelle à laquelle personne ne croit : au bout de combien elle répond ; et pas plus d'une fois toutes les `repos` s. */
const VIDE = { pousse: .3, repos: 4 };
/**
 * La vue tient le grand mur, et lui est tout en bas de l'image : qu'il fasse un pas vers nous, ou vers un bord, et il en sort. Donc elle le suit dès qu'il s'en va.
 * `bas` : jusqu'où au sud on le voit entier, px ; `cote` : plus loin du milieu que cela, `pas` px suffisent.
 */
const BORD = { bas: N + 30, cote: 190, pas: 8 };
/** dans une tache de nuit, on voit clair */
const auClair = (q: Vec2) => (LUNES.some(l => Math.abs(q.x - l.x) < l.w * .5 && Math.abs(q.y - l.y) < l.h * .5) ? .6 : 0);
const borne = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v)), loin = (a: Vec2, b: Vec2) => Math.hypot(a.x - b.x, a.y - b.y);

interface Coeur { hero: { teleport(at: Vec2): void; image: { clip: string; frame: number } }; lamp: { power: number; take(): void }; cameraPos: Vec2; hand: { item: unknown; target: unknown }; chars?: { hero: Record<string, { frames: CharFrame[] }> } | null; did(id: 'lantern'): void }

export default function lampes(): Level {
  const salle: RoomDef = { ...LAMPES, solids: [...LAMPES.solids] };
  let w!: World, gens: Gardiens | null = null, rondes: Rondes | null = null, vague!: Vague, lui: Souffrant | null = null, cape!: Cape, cloche!: PetiteCloche, dehors: Ruelle | null = null, choses!: Choses, appel!: Appel, veilleuse!: Light, images: Pieces | null = null, musique = '', t = 0;
  const nuit = new Nuit(1.9, false);
  /** une scène tient le héros ; l'un d'eux le tient */ let occupe = false, attrape = false;
  /** où en est la petite place : rien, notre lampe, notre lampe couverte ; la baie est ouverte */ let place: 'vide' | 'lampe' | 'couverte' = 'vide', ouverte = false, parti = false;
  /** x de la nôtre, sur la banquette : tiré une fois par partie */ let notreX: number = G.caches[1]!;
  let banc: { lampe: DrawSprite | null; cone: DrawSprite; meche: DrawSprite; tiede: Light } | null = null, tic = 6, aube = 1, apres: { x: number; y: number; t: number } | null = null;
  let vue = { x: 0, y: 0, z: 0, score: 0, t: 0 }, cru = 0, /** où elle en est de se faire croire : ce qu'on en a déjà entendu */ dit = 0, tait = 0, lambeau: DrawSprite | null = null, /** l'éteignoir de la nôtre, là où il l'a laissé */ terre: DrawSprite | null = null, barreaux: DrawSprite | null = null, ecart = 0;
  /** devant la petite place, notre lampe posée : depuis quand, et depuis le dernier signe, s */ let offre = 0, signe = 0, /** la première fois qu'on repasse la grille quand tout dort, on nous montre où aller */ montree = false, pousse = 0, vide = 0;

  /** ce que le contrat ne dit pas, et dont une cinématique a besoin */
  const coeur = () => w as unknown as Coeur;
  const jouer = (id: MusicId, fondu: number) => { if (musique !== id) { musique = id; w.audio.music(id, fondu); } };
  const son = (id: SfxId, at: Vec2, gain = 1, rate = 1) => { w.audio.sfx(id, { x: at.x, y: at.y, gain, rate }); };
  const oter = (s: DrawSprite | null) => { w.extraSprites = w.extraSprites.filter(q => q !== s); };
  const tenir = () => { const p = w.player; occupe = p.frozen = true; p.vel.x = p.vel.y = 0; };
  const rendre = () => { const p = w.player; p.anim = null; p.animSpeed = 1; occupe = p.frozen = false; };
  const dansLoge = (q: Vec2) => q.y < N - 2 && q.x > G.loge.x0 && q.x < G.loge.x1;
  function* aller(to: Vec2, vite = 52, face?: 'n'): Script {
    const p = w.player, d = loin(p.pos, to), de = { ...p.pos }; if (d < 2) return; p.facing = face ?? (Math.abs(to.x - de.x) > Math.abs(to.y - de.y) ? (to.x > de.x ? 'e' : 'w') : to.y > de.y ? 's' : 'n');
    p.anim = 'walk'; yield* pendant(d / vite, k => { p.pos.x = de.x + (to.x - de.x) * k; p.pos.y = de.y + (to.y - de.y) * k; }); p.anim = null;
  }

  // ───── la première image ─────
  /** On voit d'abord où il faudra sortir, puis tout ce qu'il y a entre cela et nous ; puis un coup sonne, et la salle répond. Une seule fois. */
  function* ouvrirLesYeux(): Script {
    tenir(); rondes!.attendre(); const c = w.camera, de = { x: G.baie.cx - 40, y: N + 20 }, a = { x: 240, y: 400 }; c.focus = { ...de }; c.snap(); w.run(w.fade(0, 1.6)); yield 1.7;
    yield* pendant(4.4, k => { const u = k * k * (3 - 2 * k); c.focus = { x: de.x + (a.x - de.x) * u, y: de.y + (a.y - de.y) * u }; });
    yield* rondes!.sonner(); w.run(pendant(.9, k => { c.focus = { x: a.x + 82 * k, y: a.y - 24 * k }; })); yield* vague.loin(); yield .5; c.focus = null; w.flags.lampes_vu = 1; rendre(); yield .8; rondes?.repartir();
  }

  // ───── la nôtre ─────
  /** Une petite lampe qui refroidit : un claquement, et le bout de mur qui l'entoure se dessine. */
  function claquer(x: number, gain: number) { son('lamp_tick', { x, y: N }, gain, .9 + ((x * 7) % 10) / 40); }
  function poserNotre() {
    const f = coeur().chars?.hero.lantern_out?.frames[0], at = { x: notreX, y: N + 7, z: G.banquette.h };
    banc = { lampe: f ? { frame: veillee(f), ...at } : null, cone: { frame: GLISSE, x: at.x + 5, y: at.y + .2, z: at.z + 4 }, meche: { frame: MECHE[0]!, x: at.x, y: at.y + .1, z: at.z }, tiede: { id: 'tiede', pos: { x: at.x, y: at.y + 6, z: at.z + 6 }, radius: 24, color: [1, .5, .2], intensity: .3, flicker: .1, castsShadow: false } };
    if (banc.lampe) w.extraSprites.push(banc.lampe); w.extraSprites.push(banc.meche, banc.cone); w.lights.push(banc.tiede); w.hotspots.push({ id: 'lanterne', x: at.x, y: N + 32, r: 20, enabled: true, hint: true });
  }
  const devant = () => !!banc && !occupe && w.player.pos.y > N && w.player.pos.y < N + PRISE.bas && Math.abs(w.player.pos.x - notreX) < PRISE.rx;
  /** L'image qu'il montre, et ce qu'il tient de la main droite : la chose la suit au pixel. `sous` : de combien elle pend sous ses doigts. */
  const image = () => { const { clip, frame } = coeur().hero.image; return { clip, f: coeur().chars?.hero[clip]?.frames[frame] }; };
  function suit(s: DrawSprite | null, sous: number) { const m = image().f?.hand, p = w.player.pos; if (!s || !m) return; s.x = p.x + m.x; s.z = m.z - sous; s.y = Math.max(p.y + m.y, s.z < G.banquette.h ? G.banquette.y1 + .5 : 0); }
  /** Il lève le bras jusqu'à elle. */
  function* tendre(f: () => void = () => {}): Script { const p = w.player; p.anim = 'saisit'; p.animSpeed = BRAS.monte; yield* pendant(BRAS.prise / BRAS.fps / BRAS.monte, f); p.animSpeed = 0; }
  /** Il ramène la main, et ce qu'elle tient. */
  function* ramener(jusque: number, f: (k: number) => void): Script { const p = w.player; p.animSpeed = -BRAS.descend; yield* pendant((BRAS.prise - jusque) / BRAS.fps / BRAS.descend, f); p.animSpeed = 0; }
  /** Rien ne presse. Elle est là, elle est tiède, et mille autres la regardent se rallumer. */
  function* reprendre(): Script {
    const p = w.player, b = banc!, { cone, lampe, meche, tiede } = b, la = { x: notreX, y: N + 7 }, pres = { x: notreX + BRAS.dx, y: BRAS.y }; banc = null; w.warm = null; tenir(); rondes?.ecarter(notreX); coeur().did('lantern'); w.hotspots.find(h => h.id === 'lanterne')!.enabled = false; w.camera.focus = { ...GRAND_MUR };
    if (p.helmet) { p.helmet = false; yield .7; } yield* aller(pres); p.facing = 'n'; w.audio.hush?.({ depth: 1, fade: 1.2, keep: ['corps', 'lantern_take', 'lantern_light', 'lamp_tick'] }); yield .6;
    // l'éteignoir d'abord : il le soulève, et le laisse à ses pieds
    yield* tendre(); cone.frame = ETEIGNOIR; oter(meche); son('item_put', la, .35, 1.7); yield .12;
    const feu = coeur().chars?.hero.lantern_lit?.frames, chaud = tiede.intensity; let air = 0;
    yield* ramener(BRAS.hanche, k => { suit(cone, 7 - 2 * Math.min(1, k * 3)); if (k > .3) braise(); });
    p.anim = 'place'; p.animSpeed = 1; yield* pendant(1 / 3, () => { suit(cone, 5 - 2 * Math.min(1, cone.z! < 8 ? 1 : 0)); braise(); }); const la0 = { x: cone.x, y: cone.y, z: cone.z! }, bas = { x: pres.x + 13, y: N + 27, z: 4 }; cone.frame = COUCHE; terre = cone; /* il se couche et roule : debout, on le prenait pour une petite cloche, ou pour un signe */ son('item_put', la, .25, 1.9); son('spoon', la, .12, 1.6); yield* pendant(.4, k => { braise(); const u = k * (2 - k); cone.x = la0.x + (bas.x - la0.x) * u; cone.y = la0.y + (bas.y - la0.y) * u; cone.z = la0.z + (bas.z - la0.z) * u; });
    // puis elle
    yield* tendre(); son('lantern_take', p.pos, .8); yield* pendant(.12, braise);
    yield* ramener(BRAS.porte, k => { suit(lampe, 12 - 1.5 * k); braise(); if (lampe) Object.assign(tiede.pos, { x: lampe.x, y: lampe.y + 2, z: lampe.z! + 6 }); });
    aube = 0; w.lantern.carried = p.hasLantern = w.lantern.lit = true; w.flags.lampes_notre = 1; p.anim = 'take_l'; p.animSpeed = 21; yield 0; /* le geste est déjà fait : on n'en prend que la fin, où il l'écarte de lui */ p.animSpeed = 1; oter(lampe); yield .5; yield* aller({ x: notreX, y: N + 22 }, 34, 'n'); p.anim = 'idle_l'; yield .3; son('lantern_light', p.pos, .5); p.anim = 'look_up_l';
    // la lumière gagne le mur de proche en proche ; ce qu'elle atteint répond
    let n = 0; const reste = tiede.intensity; yield* pendant(AUBE.monte, k => { aube = .02 + .98 * k * k * (3 - 2 * k); tiede.intensity = reste * Math.max(0, 1 - k * 2.5); const c = REPONSES[n]; if (c && k >= c[0]) { n++; claquer(notreX + c[1], c[2]); } }); aube = 1; w.lights = w.lights.filter(l => l !== tiede);
    yield AUBE.tient; rendre(); apres = { ...p.pos, t: 0 }; if (!w.flags.souffrant) w.checkpoint('lueur', true);
    /** elle respire de nouveau : une petite flamme lui revient */
    function braise() { air += PAS; tiede.intensity = chaud + .28 * Math.min(1, air / .8); if (lampe && feu) lampe.frame = feu[Math.floor(air * 8) % feu.length]!; }
  }
  /** La main est rendue ; le silence reste tant qu'il ne s'en va pas, et les rondes attendent avec lui. */
  function contempler(dt: number) { const a = apres!; a.t += dt; const q = w.player.pos, d = loin(q, a); if (q.y > Math.max(a.y + 4, BORD.bas) || d > AUBE.pas || (Math.abs(q.x - GRAND_MUR.x) > BORD.cote && d > BORD.pas)) w.camera.focus = null; if (d < AUBE.pas && a.t < AUBE.silence) return; apres = null; rondes?.reprendre(); w.camera.focus = null; w.audio.hush?.(null, 5); jouer('lampes', 6); }

  // ───── le mur de la loge ─────
  /** L'ombre d'échelle que fait NOTRE lanterne, à la trappe. La veilleuse la fait déjà ; mais ce n'est pas elle qui l'empêche de détourner les yeux. */
  function echelle(dt: number): number {
    const l = w.allLights().find(q => q.id === 'lanterne'); vue.t -= dt; if (!l || !dansLoge(l.pos)) return (vue.score = 0);
    if (vue.t > 0 || (vue.score && Math.hypot(l.pos.x - vue.x, l.pos.y - vue.y, l.pos.z - vue.z) < 1)) return vue.score;
    const m = matchLadder(w.mask({ light: l, target: { kind: 'wall', y: G.loge.n, rect: CIBLE }, cell: 2 }), 2, { fit: { x0: ECHELLE.x - CIBLE.x, x1: ECHELLE.x + ECHELLE.w - CIBLE.x, top: G.trappe.z0, tol: G.fit.tol } });
    vue = { ...l.pos, score: m?.score ?? 0, t: .1 }; return vue.score;
  }
  /** On a le temps de voir ce qu'on fait : l'ombre approche, le bois craque, le bord s'allume ; elle ne tient qu'une fois la lumière au repos. */
  function desirer(dt: number, juste: boolean) {
    const p = w.player, bouge = w.lantern.carried && Math.hypot(p.vel.x, p.vel.y) > DESIR.marche, part = CROIRE * DESIR.offre, trop = bouge && cru < CROIRE && cru >= part; cru = !juste ? Math.max(0, cru - dt * 2) : trop ? Math.max(part, cru - dt) : Math.min(CROIRE, cru + dt); tait = Math.max(0, tait - dt);
    if (!cru) dit = 0; const b = DESIR.bois[dit]; if (juste && b !== undefined && cru >= b * CROIRE && !tait) { tait = DESIR.tait; son('step_wood', { x: G.trappe.x, y: G.loge.n }, .4 + .2 * dit, .62 + .14 * dit); dit++; }
  }
  function loge(dt: number) {
    const p = w.player, q = lui!; let ou: { x: number; z: number } | null = null;
    if (q.humeur === 'regarde') { const juste = echelle(dt) >= JUSTE * w.threshold(1, 'confiance'); ou = juste ? { x: G.trappe.x, z: 62 } : null; if (!ou) { const f = w.findShape('echelle', 'chevet', { x: 764, y: 0, w: 220, h: 132 }, { loose: true }); if (f) ou = { x: f.x, z: f.z + f.heightPx / 2 }; } desirer(dt, juste); } else desirer(dt * 2, false);
    // monter à une ombre que personne ne regarde : la main passe au travers, et on l'entend se cacher davantage
    vide = Math.max(0, vide - dt); pousse = !occupe && !p.frozen && p.pos.y < G.loge.n + 13 && Math.abs(p.pos.x - G.trappe.x) < 17 && w.input.move.y < -.5 && cru <= 0 ? pousse + dt : 0; if (pousse > VIDE.pousse && !vide) { vide = VIDE.repos; w.run(choses.traverse()); }
    q.update(dt, ou); const tient = cru >= CROIRE || (cru > 0 && p.z > 0); w.setBelief('echelle', cru / CROIRE, ECHELLE); w.setSolidShadow('echelle', tient && q.humeur === 'regarde', ECHELLE, false, 'chevet');
    if (auRebord(w, G.trappe.z0) && !occupe) { w.run(monter()); return; }
    if (q.calme > 6 && !w.flags.dos_lampes) w.behind('lampes', { knocks: 3, at: p.facing === 'w' ? { x: 950, y: 232 } : { x: 748, y: 232 } });
    if (q.repos >= 1 && !occupe) w.run(endormir());
  }
  /** On passe par le haut. L'autre nous regarde faire. Au rebord, la petite cloche accroche, et retombe derrière nous, là où était tombée l'autre ; la lampe aussi est restée en bas. */
  function* monter(): Script {
    const p = w.player; tenir(); w.flags.souffrant = -1; const ici = { x: G.trappe.x, y: G.loge.n + 2 };
    yield* franchir(w, { x: G.trappe.x, mur: G.loge.n, rebord: G.trappe.z0 }, e => {
      if (e === 'rebord') son('grip', ici, .5); else if (e === 'hisse') { son('cape', ici, .6); w.weigh(-.3); } else if (e === 'botte') { son('step_stone', ici, .5); w.burst('dust', { x: ici.x, y: G.loge.n + 6, z: G.trappe.z0 }, 5); if (p.hasHelmet) w.run(tomber()); }
    }); yield 2.2; yield* w.fade(1, 1.6); w.sketch('chaise_vide'); yield .7; yield* passer();
  }
  function* tomber(): Script {
    const p = w.player, x = G.trappe.x - 2, y = G.loge.n + 9, s: DrawSprite = { frame: voxelFrame(MODELS.cloche_petite, 0, 0), x, y, z: G.trappe.z0 - 10 }; p.hasHelmet = false; w.extraSprites.push(s); son('bell', { x, y }, .3, 1.7);
    for (const [haut, duree, dx, fort] of [[0, .5, -4, .55], [11, .34, -7, .3], [4, .2, -5, .14]] as const) { const z0 = s.z!, x0 = s.x; yield* pendant(duree, k => { s.z = haut ? 4 * haut * k * (1 - k) : z0 * (1 - k * k); s.x = x0 + dx * k; s.y = y + (x - s.x) * .5; }); son('item_drop', s, fort, 1.3); son('bell', s, fort * .5, 1.6); } s.z = 0;
  }
  /** Personne n'est plus là pour croire à l'échelle. */
  function* endormir(): Script {
    occupe = true; w.flags.souffrant = 1; w.audio.hush?.({ depth: 1, fade: 1.8, brule: 10, keep: ['corps', 'sufferer_relief'] }); /* le seul de l'épisode qui sature l'image : 10 s, jusqu'aux cloches qui se tournent */ w.setSolidShadow('echelle', false, ECHELLE, false, 'chevet'); w.setBelief('echelle', 0, ECHELLE); yield* lui!.partir(); yield 2.2;
    w.weigh(.3); gens?.tourner(); rondes?.finir(); w.sketch('chaise_vide'); w.audio.hush?.(null, 6); occupe = false; w.checkpoint('nuit', true); yield* montrerOu(true);
  }
  /** Où aller, maintenant que tout dort : la nôtre si elle attend encore, sinon la petite place ; null dès que c'est fait. */
  const ou = () => (!lui?.parti || dehors || place === 'couverte' || !rondes?.finie ? null : banc ? { x: notreX, z: G.banquette.h + 14 } : place === 'lampe' ? null : { x: NICHE.x, z: NICHE.z + 12 });
  /** La vue y va, une seconde, quelque chose y luit et y tinte, et elle revient. `tient` : il regarde aussi. */
  function* montrerOu(tient: boolean): Script {
    const la = ou(); if (!la || occupe || w.camera.focus) return; if (tient) { tenir(); w.player.facing = 'w'; } const f = w.camera.focus = { x: la.x, y: tient ? 200 : N - 40 }; appel.vite();
    yield 2.6; if (tient) rendre(); if (w.camera.focus === f) w.camera.focus = null;
  }

  // ───── la petite place ─────
  const aLaNiche = () => lui?.parti && !occupe && place !== 'couverte' && w.player.pos.y > N && w.player.pos.y < N + NICHE.bas && Math.abs(w.player.pos.x - NICHE.x) < NICHE.rx;
  const peut = () => !!aLaNiche() && (place === 'vide' ? w.lantern.carried && w.player.hasLantern : w.player.hasHelmet);
  function agir() { w.run(place === 'vide' ? donner() : couvrir()); }
  /** Il la met à la place du petit. */
  function* donner(): Script {
    const p = w.player, l = w.lantern; tenir(); w.camera.focus = { ...GRAND_MUR }; if (p.helmet) { p.helmet = false; yield .6; } yield* aller({ x: NICHE.x + BRAS.dx, y: BRAS.y }); p.facing = 'n'; yield .3; l.carried = p.hasLantern = false; p.anim = 'saisit'; p.animSpeed = BRAS.monte;
    const suivre = () => { const m = image().f?.hand; l.pos = m ? { x: p.pos.x + m.x, y: Math.max(p.pos.y + m.y - 6, N + 5), z: Math.max(0, m.z - 14) } : { x: NICHE.x, y: N + 6, z: NICHE.z }; }; suivre(); yield* pendant(BRAS.prise / BRAS.fps / BRAS.monte, suivre); p.animSpeed = 0;
    l.pos = { x: NICHE.x, y: N + 6, z: NICHE.z }; son('lantern_put', l.pos, .8); place = 'lampe'; yield .35; yield* ramener(0, () => {}); p.anim = null; p.animSpeed = 1; yield .5; offre = signe = 0; if (p.hasHelmet) yield* lever(); rendre();
  }
  /** Il se tourne vers nous et lève sa petite cloche, en grand : elle tinte, elle prend la lumière de la flamme. Puis il regarde sa lampe, et il attend. */
  function* lever(): Script {
    const p = w.player, s: DrawSprite = { frame: enMains[0]!, x: p.pos.x, y: p.pos.y + 5, z: 36 }, montre = (k: number) => { s.frame = enMains[Math.round(k * (enMains.length - 1))]!; s.z = 36 + 5 * k; };
    p.hasHelmet = false; try {
      p.facing = 's'; p.anim = 'helm_on'; p.animSpeed = 1; son('cape', p.pos, .5); yield .12; p.animSpeed = 0; w.extraSprites.push(s); yield* pendant(.35, k => { montre(k * (2 - k)); }); yield .15; son('bell', p.pos, .3, 1.6);
      yield* pendant(1.2, k => { s.frame = tinte[2 + Math.round(2 * (1 - k) * Math.sin(k * 26))]!; }); yield .2; yield* pendant(.25, k => { montre(1 - k); });
    } finally { oter(s); p.animSpeed = 1; p.hasHelmet = true; }
    p.anim = 'helm_off'; p.animSpeed = 14; yield 0; p.animSpeed = 1; yield .2; p.anim = null; p.facing = 'n';
  }
  /** Elle est posée, et l'on attend. Loin d'elle, la vue nous suit ; près d'elle, il recommence, l'autre répond, et à la fin il le fait seul. */
  function offrir(dt: number) {
    const p = w.player, d = loin(p.pos, { x: NICHE.x, y: N + 24 }); if (d > OFFRE.quitte) { if (offre) { w.camera.focus = null; offre = signe = 0; } return; } if (d > 40) { if (offre && p.pos.y > BORD.bas) w.camera.focus = null; return; }
    w.camera.focus = p.pos.y > BORD.bas ? null : w.camera.focus ?? { ...GRAND_MUR }; offre += dt; signe += dt; if (!p.hasHelmet) return; if (offre > OFFRE.seul) { w.run(couvrir()); return; }
    if (signe > OFFRE.encore && w.input.idle > 1.5) { signe = 0; rondes?.repondre(); w.run((function* (): Script { tenir(); yield* lever(); rendre(); })()); }
  }
  /** Puis il fait ce qu'il a vu faire : la petite cloche, à deux mains, lentement. Personne ne l'en empêche. */
  function* couvrir(): Script {
    const p = w.player, l = w.lantern; tenir(); w.camera.focus = { ...GRAND_MUR }; w.hotspots = w.hotspots.filter(h => h.id !== 'niche'); if (p.helmet) { p.helmet = false; yield .6; } yield* aller({ x: NICHE.x + BRAS.dx, y: BRAS.y }); p.facing = 'n'; w.audio.hush?.({ depth: 1, fade: 1.6, keep: ['corps', 'lantern_snuff', 'choice_low', 'watcher_step', 'breath_giant', 'watcher_toll', 'iron_bend', 'chain', 'bell'] }); yield .5;
    const s: DrawSprite = { frame: voxelFrame(MODELS.cloche_petite, 0, 0), x: p.pos.x, y: N + 12, z: 8 }; p.hasHelmet = false; w.extraSprites.push(s); yield* tendre(() => { const m = image().f?.hand; if (m) { s.x = p.pos.x + m.x; s.z = m.z - 6; s.y = p.pos.y - 2; } });
    const haut = { x: s.x, z: Math.max(s.z!, NICHE.z + 16) }; yield* pendant(.6, k => { s.x = haut.x + (NICHE.x - haut.x) * k; s.z = s.z! + (haut.z - s.z!) * k; s.y = N + 6.6; }); yield .9; const feu = coeur().lamp.power;
    yield* pendant(1.5, k => { s.z = haut.z + (NICHE.z - haut.z) * k * k * (3 - 2 * k); aube = Math.max(.02, 1 - .9 * k); }); aube = 1; coeur().lamp.power = feu; l.lit = false; place = 'couverte'; son('lantern_snuff', l.pos, .5); son('choice_low', l.pos, .8); s.z = NICHE.z; /* elle n'est plus à nous : aucune touche ne la reprend sous la cloche */ l.pos = { x: NICHE.x, y: -300, z: 0 };
    yield .8; yield* ramener(0, () => {}); p.anim = null; p.animSpeed = 1; yield 1.2; gens?.incliner(); rondes!.saluer(); son('watcher_toll', { x: 700, y: N + 40 }, .4, .7); yield 2.6; yield* aller({ x: NICHE.x - 44, y: N + 34 }, 34); p.facing = 'e'; yield* rondes!.toucher();
    w.camera.focus = null; w.audio.hush?.(null, 4); w.run(rondes!.ouvrir(plier, () => loin(w.player.pos, rondes!.ami.pos) < 230)); w.run((function* (): Script { yield () => ecart >= 1; const i = salle.solids.indexOf(BAIE); if (i >= 0) salle.solids.splice(i, 1); ouverte = true; })()); yield .8; rendre();
  }
  function plier(k: number) { ecart = k; if (barreaux && images) barreaux.frame = images.barreaux[Math.round(k * 6)]!; }
  function* sortir(): Script { const p = w.player; parti = true; tenir(); p.facing = 'n'; p.anim = 'walk'; const y = p.pos.y, x = p.pos.x; w.run(pendant(1.2, k => { p.pos.y = y - 30 * k; p.pos.x = x + (G.baie.cx - x) * k; })); jouer('silence', 3); yield* w.fade(1, 1.2); p.anim = null; yield .9; yield* passer(); }

  // ───── dehors ─────
  /** Tout ce qu'il y avait dedans s'en va. */
  function* passer(): Script { entrer(); w.checkpoint('coin'); w.run(w.fade(0, 2)); yield* dehors!.arriver(); }
  function entrer() {
    const p = w.player; gens?.vider(); gens = null; rondes = null; w.warm = null; w.watchers.length = 0; lui = null; w.removePuppet('lui'); apres = null; banc = null; w.camera.focus = null; w.audio.hush?.(null, 1); w.setBelief('echelle', 0, ECHELLE); w.setSolidShadow('echelle', false, ECHELLE, false, 'chevet'); for (const o of [...w.objects]) w.removeObject(o.uid);
    w.extraSprites.length = 0; w.hotspots.length = 0; w.lights = w.lights.filter(l => l.id === 'theatre'); w.room.clarte = 1; p.visible = true; p.helmet = false; p.animSpeed = 1; p.anim = null; aube = 1;
    dehors = new Ruelle(w, { tenir, rendre, aller, placer: at => { coeur().hero.teleport(at); }, son, prendre: () => { coeur().lamp.take(); }, jouer: id => { jouer(id, 2); }, images: () => images });
  }

  // ───── être pris ─────
  function* prendre(v: Watcher): Script { attrape = true; w.reprise.inscrit(); yield* avaler(w, v, w.revenu); w.recommencer(); }

  return {
    id: 'lampes', room: salle, echoes: [refus({ musique: (id, f) => { jouer(id === 'lampes' && !w.flags.lampes_notre ? 'silence' : id, f); }, silence: (q, back) => { w.audio.hush?.(q, back); }, couche: k => { if (lui && !lui.parti) lui.p.alpha = k; }, flamme: k => { lui?.souvenir(k); } })],
    // les couleurs s'en vont tant qu'on se cache ici ; elles reviennent avec notre flamme, chez celui qui veille, et quand plus personne ne cherche
    peur: { fond: .3, danger: () => (attrape ? 1 : dehors || occupe || apres || !rondes || rondes.finie || dansLoge(w.player.pos) ? null : rondes.danger) },
    // devant la nôtre, ou devant la petite place, la touche fait ce qu'il y a à y faire : celle de la lanterne la donne, celle de la cloche la couvre
    touchePrise: o => o === 'lantern' ? devant() || (place === 'vide' && peut()) : place === 'lampe' && peut(),
    init(monde, point) {
      w = monde; const p = w.player, f = w.flags; if (!['start', 'fonderie', 'lueur', 'loge', 'nuit', 'coin', 'miroir'].includes(point)) point = 'start';
      const loinDici = point === 'coin' || point === 'miroir', fini = point === 'nuit', debut = point === 'start' || point === 'fonderie'; w.unload(true); w.cover(1); p.facing = 'e';
      if (loinDici) f.souffrant ||= 1; else if (fini) f.souffrant = 1; else delete f.souffrant; if (debut) { delete f.lampes_notre; if (!w.revenu) delete f.lampes_vu; } else f.lampes_notre = 1;
      // où elle attend : tiré une fois, gardé avec la partie ; les deux autres places portent une lampe comme les autres
      if (debut && !w.revenu) f.lampes_ou = 1 + Math.floor(Math.random() * G.caches.length); notreX = G.caches[borne((f.lampes_ou ?? 2) - 1, 0, G.caches.length - 1)]!;
      void chargerPieces()?.then(q => { if (w.level !== this) return; images = q; if (dehors) return; barreaux = { frame: q.barreaux[0]!, ...SPRITES.barreaux.at }; w.extraSprites.push(barreaux); plier(ecart); G.caches.forEach((x, i) => { if (x !== notreX) w.extraSprites.push({ frame: q.petite[i]!, x, y: G.banquette.y1 - 2, z: G.banquette.h }); }); });
      if (loinDici) { entrer(); if (point === 'miroir') dehors!.dejaRendu(); else { w.run(w.fade(0, 2)); w.run(dehors!.arriver()); } return; }
      veilleuse = w.lights.find(l => l.id === 'veilleuse')!; w.camera.bounds = point === 'loge' || fini ? LOGE : NEF; gens = new Gardiens(w); lui = new Souffrant(w, veilleuse); rondes = new Rondes(w, S[point] ?? null); vague = new Vague(w, () => (banc ? notreX : null));
      cape = new Cape(w, { pris: v => { if (!occupe) { tenir(); w.run(prendre(v)); } }, rentre: v => { rondes?.rentrer(v); } }); cloche = new PetiteCloche(w, 'lampes_' + (debut ? 'a' : 'b'), { libre: () => !occupe && !p.frozen, tient: oui => { occupe = p.frozen = oui; } });
      choses = new Choses(w, { tenir, rendre, son, devant: k => { lui?.main_devant(k); }, gemir: () => { lui?.gemir(); }, frole: x => { gens?.frole(x); }, repond: x => { if (banc && x === notreX) son('lamp_tick', { x, y: N }, .3, .7); else vague.une(x); }, etoffe: k => { if (lambeau) lambeau.frame = LAMBEAUX[Math.round(k * (LAMBEAUX.length - 1))]!; }, terre: () => terre });
      appel = new Appel(w, x => { if (banc) { claquer(x, .9); son('bell', { x, y: N }, .2, 1.9); } else { son('bell', { x, y: N }, .22, 1.7); rondes?.repondre(); } });
      // un lambeau de sa robe est resté au barreau tordu, à hauteur d'enfant : c'est par là qu'il passait ; et la dernière lampe luit au travers
      w.extraSprites.push(lambeau = { frame: LAMBEAUX[0]!, x: G.grille.manque - 14, y: N + 3.6, z: 21 }); w.lights.push({ id: 'breche', pos: { x: G.grille.manque, y: N + 20, z: 46 }, radius: 80, color: [1, .64, .34], intensity: 1.05, flicker: .3, castsShadow: false, lointaine: true });
      const c = S.chaise!, fixe = { pickable: false }, sec = (...a: Parameters<World['addObject']>) => { const o = w.addObject(...a); o.castsShadow = false; return o; };
      w.addObject('ratelier', { ...S.ratelier!, z: 0 }, 0, 0, fixe); w.addObject('chaise', { ...c, z: 0 }, G.chaise.yaw, 0, fixe); w.addObject('chale', { ...c, z: 0 }, G.chaise.yaw, 0, fixe); sec('tas_lampiste', { ...S.tas!, z: 0 }, 0, 0, fixe); sec('lampe_fenetre', { ...G.lampe, z: 0 }, 0, 0, fixe);
      G.grille.panneaux.forEach((x, i) => { w.addObject(i ? 'grille' : 'grille_trou', { x, y: N, z: 0 }, 0, 0, fixe).visible = false; });
      w.hotspots.push({ id: 'niche', x: NICHE.x, y: N + 30, r: 26, enabled: false, hint: true }); cloche.commencer(); if (debut) { p.hasLantern = false; w.lantern.carried = true; poserNotre(); jouer('silence', 3); } else { p.hasLantern = w.lantern.carried = w.lantern.lit = true; p.helmet = false; jouer('lampes', 4); if (point === 'lueur') p.facing = 'n'; }
      if (fini) { lui.absent(); gens.tourner(true); rondes.finir(true); } w.checkpoint(debut ? 'start' : fini ? 'nuit' : point === 'loge' ? 'loge' : 'lueur', !debut);
      if (debut && !w.revenu && !f.lampes_vu) w.run(ouvrirLesYeux()); if (fini) w.run((function* (): Script { yield 1.2; yield* montrerOu(true); })());
    },
    update(_, dt) {
      const p = w.player, l = w.lantern; t += dt; if (dehors) { dehors.update(dt); return; } if (occupe) w.cover(.1); if (aube < 1) coeur().lamp.power = aube;
      const nue = l.lit && !(l.carried && (p.veiled || !p.hasLantern)); gens?.update(dt, nue ? (l.carried ? p.pos : l.pos) : null, lui && !lui.parti ? lui.repos : 1);
      rondes?.sourd(p.pos.y < N + 4); rondes?.update(); vague.update(dt); nuit.update(w, dt, auClair, cape.fondu); cloche.update(dt); if (!occupe && rondes && !rondes.finie) cape.update(rondes.tous);
      if (banc) {
        // elle garde un peu de la veille : c'est la seule. Sous la cloche on la sent de loin ; à l'oeil, il faut être devant
        const pres = borne(1.4 - loin(p.pos, { x: notreX, y: N + 14 }) / 34, 0, 1); banc.tiede.intensity = pres * (.28 + .06 * Math.sin(t * 1.7)); banc.meche.frame = MECHE[Math.floor(t * FUMEE) % MECHE.length]!; w.warm = { pos: { x: notreX, y: N + 8, z: G.banquette.h + 6 }, r: 8, k: .6 }; if (!occupe && (tic -= dt) < 0) { tic = 3 + 2.4 * Math.abs(Math.sin(t * 12.9)); const x = borne(p.pos.x + 150 * Math.sin(t * 5.3), G.mur.x0 + 20, G.mur.x1 - 20); if (Math.abs(x - notreX) > 40) { claquer(x, .4); w.ping({ x, y: N + 14, z: 40 + 130 * Math.abs(Math.sin(t * 3.1)) }, .25); } }
        if (devant()) { w.hint('lantern', { x: notreX, y: N + 7, z: G.banquette.h + 18 }); if (w.input.pressed('lantern')) { w.run(reprendre()); return; } }
      }
      if (apres) contempler(dt); if (lui && !lui.parti) loge(dt);
      if (place === 'lampe' && l.carried) { place = 'vide'; offre = 0; w.camera.focus = null; } // on a changé d'avis
      const h = w.hotspots.find(q => q.id === 'niche'); if (h) h.enabled = peut();
      appel.update(dt, ou()); if (lui?.parti && !montree && !occupe && p.pos.y > N + 8) { montree = true; const la = ou(); if (la && Math.abs(la.x - p.pos.x) > 150) w.run(montrerOu(false)); }
      if (place === 'lampe' && !occupe) offrir(dt);
      if (peut()) { const o = place === 'vide' ? 'lantern' : 'helmet'; w.hint(o, { x: NICHE.x, y: N + 4, z: NICHE.z + 26 }); if (w.input.pressed(o)) { agir(); return; } }
      choses.guetter(); // ce qui n'est pas une prise répond quand même
      if (!occupe) choses.montrer();
      // il allait passer la grille sans sa petite cloche : il en aura besoin
      if (!occupe && cloche.at) cloche.oubliee(p.pos.y < N + 12 && Math.abs(p.pos.x - G.grille.manque) < 26 && p.vel.y < 0);
      if (ouverte && !parti && !occupe && p.pos.y < N + 2 && p.pos.x > G.baie.x0 && p.pos.x < G.baie.x1) w.run(sortir());
    },
    onUse(_, id) { if (dehors) { dehors.utiliser(id); return; } if (occupe || cloche.utiliser(id)) return; if (id === 'lanterne' && banc) w.run(reprendre()); else if (id === 'niche' && peut()) agir(); },
    /** Elles répondent. */
    onBell(_, at) { if (!dehors && !occupe && at.y >= N) vague.repondre(at); },
    onSignal() { gens?.signal(); },
    onPuppetEvent(_, id, ev) { if (id === 'lui') lui?.evenement(ev); },
    onCaught(_, v) { if (occupe || w.player.frozen || !rondes || rondes.finie || cape.tient || !atteint(w, v)) return true; tenir(); w.run(prendre(v)); return true; },
  };
}
