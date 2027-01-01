/**
 * LES COULISSES. Deux croix de craie, une grande vide, une petite où un pantin de bois attend toujours. On apprend qui l'a posé là, et on lui ouvre la scène.
 * Solution et vérité du lieu : docs/SPOILERS_HISTOIRE.md, épisode 4, lieu 1. Cotes : coulisses.room.ts.
 */
import type { DrawSprite, ItemId, Light, PlacedObject, RGB, Rect, Vec2 } from '../core/types';
import type { Lamp, Level, Script, World } from './api';
import { Bloque } from './bloque';
import { Craies } from './coulisses.craie';
import { ENCRE, crochet, laRoue, lOmbrePleine, leCrochet, leSac, pleine, poids, roue, sac, sacCreve, toile } from './coulisses.dessins';
import { Machiniste, TREUILLE, enTours } from './coulisses.gens';
import { echos } from './coulisses.echos';
import { lireRonds, ombreRonde, type Ombre, type Rond } from './coulisses.ronds';
import { AMBIANCE, CADRE, COULISSES, COULISSES_GEO as G, FERME, LUMIERES, PLACES } from './coulisses.room';
import { pendant } from './seuil.echos';
import { remonter } from '../world/remonte';
import { PUPPET_ANIMS } from '../puppets/index';

const N = G.nord, C = G.crochets, T = G.toile, LAMPE = 'lampe:rampe', /** la porte barrée */ RUE: Vec2 = { x: 71, y: N + 8 };
/** Les deux marques pâles, et ce qui les entoure : c'est là qu'on compte. */
const MARQUES: readonly Vec2[] = [{ x: C.x - C.ecart, y: C.z }, { x: C.x + C.ecart, y: C.z }], ZONE: Rect = { x: C.x - 66, y: 8, w: 132, h: 118 };
/** Le temps qu'il faut au machiniste pour y croire, une fois les deux ronds couverts, s ; celui d'une ombre qui glisse jusqu'au sien, et celui de l'en décrocher. */
const CROIT = .7, GLISSE = .35, LACHE = .5;
/** Le temps qu'il faut aux deux ombres pour prendre, une fois justes, s. */
const PRISES = .9;
/** Un poids, un seul, pendu où il faut : le crochet cède, la roue prend un cran, la toile quitte le plancher. On voit à quoi servent les ronds ; il en manque un. px, px, tours, s. */
const UN = { toile: 9, crochet: 3, roue: .14, temps: .7 };
/** Le cran où l'on trouve la lampe : le plus haut. Le treuil la veut au plus bas : c'est ici, où rien ne presse, qu'on apprend à la régler. */
const TROUVEE: Lamp['notch'] = 2;
/** le jour qui tombe du toit sur le petit */
const JOUR_PETIT = LUMIERES.find(q => q.id === 'fente')!, FENTE = JOUR_PETIT.intensity;
/** la nouvelle salle : une partie d'avant, arrêtée au milieu, reprend le lieu à son début */
const VERSION = 2;
/** ce que la nuit du souvenir laisse au mur et au plancher, quand la scène s'est éteinte */
const NUIT = [[AMBIANCE.ambient, .8], [AMBIANCE.ambientGround, .8]] as const, /** l'air clair d'un souvenir, à retirer avec le reste (src/render/shaders/light.ts) */ CLAIR = [.112, .104, .086], /** le tour de l'image */ BORDS = { ordinaire: .35, noir: 1 };
/** Rendu à sa place : à tant de px de sa craie, de face ou de dos. */
const RENDU = 11;
const lisse = (k: number) => k * k * (3 - 2 * k), borne = (v: number, a = 0, b = 1) => Math.max(a, Math.min(b, v));

export default function coulisses(): Level {
  const salle = { ...COULISSES, solids: [...COULISSES.solids] };
  let w!: World, mach!: Machiniste, craies!: Craies, lampe!: Lamp, nuit!: DrawSprite, volant!: DrawSprite, lests: DrawSprite[] = [], /** les ombres pleines, qui glissent */ claires: DrawSprite[] = [], crochets: DrawSprite[] = [], /** les deux charges d'alors, pleines ; ce qu'il en reste */ pleins: DrawSprite[] = [], creves: DrawSprite[] = [], signe!: Light, fente: Light | undefined;
  let haut = 0, fuite = 0, present = 1, /** 1 → 0 : la roue qu'on force avance d'un cran et revient */ secousse = 0, grince = -9, t = 0, bloque!: Bloque, ouvert = false, foi = 0, parti = false, calme = 0, /** la toile et le jour qu'un souvenir demande, 0..1 */ jadis = 0, /** 0..1 : la nuit où il finit, et d'où l'on revient */ noir = 0, etait = 0, /** s : l'éclat du signe, quand le grelot tinte */ eclat = 0, tinte = 0, /** s avant que le machiniste ne se tourne encore vers le petit */ songe = 0, frole = false, /** les poids pendent juste, et il ne tourne pas : une fois, la vue va voir pourquoi */ rappele = 0, /** ce qu'un seul poids soulève, 0..1 */ gagne = 0, balance = 0, foule = 0, voile = 0, peur = 0;

  const son = (id: Parameters<World['audio']['sfx']>[0], at: Vec2, gain = 1, rate = 1) => { w.audio.sfx(id, { x: at.x, y: at.y, gain, rate }); };
  const drapeau = (id: string, v: number) => { w.flags['cl_' + id] = v; }, lu = (id: string) => w.flags['cl_' + id] ?? 0;

  // ───── ce qui se prend ─────
  const place = (id: ItemId | string) => PLACES.find(p => p.id === id);
  /** Remet une chose à sa place. `assis` : le petit attend, comme on l'a trouvé ; on le relève en le prenant. */
  function rendre(id: ItemId, assis = false) { const p = place(id)!; w.addObject(assis ? 'mannequin_assis' : id, { x: p.x, y: p.y, z: 0 }, 0, 0, { pickable: true }); drapeau(id, 0); if (id === 'mannequin') drapeau('leve', assis ? 0 : 1); }
  const aSaPlace = (o: PlacedObject) => { const p = place(o.model); return !!p && Math.hypot(o.pos.x - p.x, o.pos.y - p.y) <= RENDU && o.pos.z < 2 && o.flip === 0 && Math.min(o.yaw % 8, 8 - o.yaw % 8) <= 1; };
  /** Le petit posé sur la grande croix, à peu près : au milieu, pour que son ombre aille droit au grand chapeau. */
  const surLaGrande = (o: PlacedObject) => Math.hypot(o.pos.x - G.croix.grande.x, o.pos.y - G.croix.grande.y) <= RENDU && o.pos.z < 2;
  function noter(o: PlacedObject) { drapeau(o.model, 2); drapeau(o.model + '_x', Math.round(o.pos.x)); drapeau(o.model + '_y', Math.round(o.pos.y)); drapeau(o.model + '_z', o.pos.z); drapeau(o.model + '_r', o.yaw + 16 * o.flip); }

  // ───── le petit de bois ─────
  const PETIT = G.croix.petite, /** sait-on pourquoi il attend ? */ vu = () => !!w.flags.echo_coulisses_attente, pantin = () => w.objects.find(o => o.model === 'mannequin' || o.model === 'mannequin_assis') ?? null;
  /** où il est, pour ceux qui le regardent : sur sa croix, ou contre nous */
  const ouIlEst = (): Vec2 => pantin()?.pos ?? w.player.pos;
  /** Son grelot, et le signe au-dessus de lui y répond : c'est ici qu'il faut sonner. */
  function tinter(gain = .7) { if (tinte > 0) return; tinte = 1.2; const p = ouIlEst(); w.audio.sfx('grelot', { x: p.x, y: p.y, gain, ...(gain < .5 ? { takes: [7] } : {}) }); if (!vu()) eclat = 1; }
  /** Il lui a été confié : tant qu'on n'a rien vu, le machiniste regarde le petit, puis la scène, et ne tourne pas. */
  function veiller(dt: number) {
    songe += dt; const n = songe % 7.5; mach.veut('treuil', dt, n < 5.2 ? { x: ouIlEst().x, z: 40 } : { x: T.x, z: 70 });
  }
  /** Les deux poids pendent juste, et la roue ne tourne pas : ses yeux vont au petit, son grelot tinte là-bas, et la vue va voir. */
  function* rappel(): Script {
    const p = w.player; rappele = 14; p.frozen = true; mach.fait('casquette_basse', { x: PETIT.x, z: 40 }); yield .9; w.camera.focus = { x: Math.max(240, ouIlEst().x), y: p.pos.y - 30 }; yield 1.1; tinte = 0; tinter(.9); yield 1.9; w.camera.focus = null; yield .7; p.frozen = false; mach.fait('treuil');
  }

  // ───── le treuil ─────
  /** Ce que le machiniste voit pendre au mur : l'ombre du même rond, une fois par lampe, posée ou en main. */
  function pendus(): Ombre[] {
    const o = w.held?.model === 'cerceau' ? w.held : w.objects.find(q => q.model === 'cerceau' && q.castsShadow && q.pos.y < N + 90); if (!o) return [];
    return w.allLights().filter(l => (l.id === 'lanterne' || l.id === LAMPE) && l.intensity > .3).map(l => ombreRonde(o, l)).filter((q): q is Ombre => !!q && q.x > ZONE.x && q.x < ZONE.x + ZONE.w && q.z > 24 && q.z < 118);
  }
  /** Où en est chaque rond ; 0..1 : ce dont son ombre est pleine, et ce qu'elle a glissé vers lui ; et la dernière ombre qu'on lui a vue. */
  let ronds: [Rond, Rond] = [{ o: null, pres: 0, juste: false, tort: null }, { o: null, pres: 0, juste: false, tort: null }], ouvertOmbre: (Ombre | null)[] = [null, null], cru = 0, souffle = 0;
  const plein = [0, 0], glisse = [0, 0], RIEN: Rect = { x: C.x, y: C.z, w: 0, h: 0 };
  /** Le clair monte dans l'ombre à mesure qu'elle approche ; une fois bonne, elle s'en détache, glisse jusqu'à son rond et s'y emboîte. */
  function marquer(i: number) {
    const m = MARQUES[i]!, o = ouvertOmbre[i], g = glisse[i]!, k = lisse(g), s = claires[i]!; if (o && g > 0) { s.x = Math.round(o.x + (m.x - o.x) * k); s.z = Math.round(o.z + (m.y - o.z) * k - C.r + 1); s.frame = pleine(0); } s.alpha = borne(g * 4);
    if (!o || plein[i]! < .03 || g > .25) { w.setBelief('poids' + i, 0, RIEN); return; } const r = o.r + 1.5; w.setBelief('poids' + i, plein[i]!, { x: o.x - r, y: o.z - r, w: r * 2, h: r * 2 }, false, { jauge: true });
  }
  /** Ses yeux vont au rond qui manque, ses mains disent ce qui cloche. */
  function compter(dt: number) {
    const l = pendus(); ronds = lireRonds(l, MARQUES, glisse.map(q => q > 0), id => id === LAMPE && lampe.notch > 0); const [a, b] = ronds, /** on ne fait pas que passer : une ombre ne s'accroche qu'à qui s'arrête */ arret = Math.hypot(w.player.vel.x, w.player.vel.y) < 14; let ok = a.juste && b.juste;
    ronds.forEach((q, i) => {
      if (q.o) ouvertOmbre[i] = { ...q.o }; const pris = q.juste && (arret || glisse[i]! > 0); if (!pris) ok = false; if (pris && glisse[i] === 0) son('item_drop', { x: MARQUES[i]!.x, y: N }, .35, i ? 1.1 : 1);
      glisse[i] = borne(glisse[i]! + (pris ? dt / GLISSE : -dt / LACHE)); const v = pris ? 1 : .72 * q.pres ** 1.6; plein[i] = plein[i]! + borne(v - plein[i]!, -dt * 1.8, dt * 2.6); marquer(i);
    });
    // la note qui monte, une marche à la fois, plus haute à mesure que l'on brûle ; elle se tait quand on s'éloigne
    const n = Math.max(...ronds.map(q => (q.juste ? 0 : q.pres))) + (a.juste !== b.juste ? .02 : 0); if (n > cru + .16 && n > .4 && souffle <= 0) { cru = n; souffle = .5; const q = ronds.find(r => !r.juste && r.pres === Math.max(...ronds.map(s => (s.juste ? 0 : s.pres))))!; son('belief_rise', { x: q.o!.x, y: N }, .16 + .34 * n, .8 + .4 * n); } else if (n < cru - .2) cru = n; souffle = Math.max(0, souffle - dt);
    if (!l.length) { if (vu()) mach.veut('treuil', dt); else veiller(dt); } else {
      // le rond qui manque : de deux, celui qui est le plus près d'être fait
      const i = a.juste ? 1 : b.juste ? 0 : b.pres > a.pres ? 1 : 0, q = ronds[i]!, m = MARQUES[i]!, vers = { x: m.x, z: m.y }; if (ok) mach.veut('leve_deux', dt, { x: C.x, z: C.z }); else if (l.length < 2 && (a.juste || b.juste || q.tort === 'cote' || q.pres < .2)) mach.veut('compte', dt, l[0]!); else if (q.tort === 'bas') mach.veut('regle', dt, q.o!); else mach.veut(q.pres >= .2 && q.tort === 'grand' ? 'trop_grand' : q.pres >= .2 && q.tort === 'petit' ? 'trop_petit' : 'montre', dt, vers);
    }
    foi = borne(foi + (ok ? dt / CROIT : -dt * 1.2));
    if (foi >= 1 && !vu()) { foi = 1; mach.veut('treuil', dt, { x: PETIT.x, z: 40 }); if (rappele <= 0 && !w.player.frozen) w.run(rappel()); return; }
    if (foi >= 1) w.run(lever());
  }
  /** -1..0 : les deux ombres sont dans leurs ronds, l'encre y monte et elles pèsent ; 0..1 : le poids se détache du mur et s'accroche */
  let aplomb = 1;
  /** L'encre les a remplies et elles ont durci : elles ne tiennent plus au cerceau, qui n'en fait plus que par terre. Le mur les lui rend quand la toile est en haut, ou dès qu'on le bouge, lui ou une lampe. */
  let sans: { o: PlacedObject; etait: string } | null = null; const rendreOmbre = (s: number) => { if (sans) w.run(remonter([sans.o], s, 1, C.z + 60)); sans = null; };
  const ou = (o: PlacedObject) => [o.pos, ...w.allLights().filter(l => l.id === 'lanterne' || l.id === LAMPE).map(l => l.pos)].map(q => Math.round(q.x / 6) + ',' + Math.round(q.y / 6)).join();
  function detacher() { const o = w.objects.find(q => q.model === 'cerceau' && q.castsShadow); if (o) { o.auSol = true; sans = { o, etait: ou(o) }; } }
  function pendre(k: number) { const a = Math.max(0, aplomb); lests.forEach((s, i) => { const m = MARQUES[i]!, c = claires[i]!; s.x = m.x; s.z = Math.round(m.y - C.r - 1 - 46 * k + (s.y - N) * (1 - a)); /* accroché devant le mur, il se voit plus bas que son ombre */ s.alpha = aplomb < 0 ? 0 : 1; if (aplomb < 0) c.frame = pleine((1 + aplomb) * ENCRE); else c.alpha = 0; }); }
  /** 0..1 : ce que pèse déjà l'ombre qui approche. Sa corde se tend, frémit, et ne balance plus. */
  const tendu = (i: number) => (glisse[i]! > 0 ? 1 : borne((plein[i]! - .08) / .64));
  /** Les crochets vides : un souffle les balance, et la roue qu'on force les secoue. Un poids pendu les cache. */
  function balancer(dt: number) { balance = Math.max(.5, balance - dt * 1.1); const charge = Math.max(0, ...lests.map(s => s.alpha ?? 0)); if (!ouvert && w.inEcho) for (const c of claires) c.alpha = 0; crochets.forEach((s, i) => { s.frame = crochet(balance * (1 - .9 * tendu(i)) * Math.sin(t * 1.9 + i * 1.3) + (tendu(i) > .35 && tendu(i) < 1 ? .9 * tendu(i) * Math.sin(t * 21 + i) : 0)); s.alpha = (1 - charge) * (jadis > 0 || w.inEcho ? present : 1); }); }
  /** Les ombres pèsent. Il crache dans ses mains : trois tours, chacun plus lourd, et la nuit s'envole dans les cintres. */
  function* lever(): Script {
    ouvert = true; w.hotspots.find(h => h.id === 'roue')!.enabled = false; son('belief_lock', { x: C.x, y: N }, .8); mach.fait('treuille'); aplomb = -1; MARQUES.forEach((m, i) => { const c = claires[i]!; w.setBelief('poids' + i, 0, RIEN); plein[i] = 0; Object.assign(c, { x: m.x, z: Math.round(m.y - C.r + 1), alpha: 1 }); }); yield .35; son('shadow_solid', { x: C.x, y: N }); w.camera.shake(1, .12);
    const T0 = TREUILLE.tours; let cran = -1, s = .35; calme = T0[3]! + 1;
    yield* pendant(TREUILLE.fin - .35, k => {
      s = .35 + k * (TREUILLE.fin - .35); const n = T0.filter(q => s >= q).length - 1; if (n > cran) { cran = n; if (n < 3) { son('chain', G.tambour, .5, .98 - n * .07); son('rope', { x: C.x, y: N }, .3 + .1 * n); } else { son('wheel', G.tambour, .8, 1.15); son('beam', { x: T.x, y: T.y }, .7); w.camera.shake(1.4, .16); } }
      if (s >= PRISES && aplomb < 0) detacher(); aplomb = s < PRISES ? -borne((PRISES - s) / (PRISES - .35)) : lisse(borne((s - PRISES) / .8));
      // chaque tour ne gagne qu'une main ; le dernier lâche tout
      const lache = borne((s - T0[3]!) / 1.5); poser(.15 * enTours(s) / 3 * (1 + enTours(s) / 3) + .7 * lisse(lache), enTours(s) + 2.4 * lache * (2 - lache));
      // la vue suit la toile, sans jamais perdre le héros de vue
      w.camera.bounds.y = Math.max(CADRE.y - 56 * Math.sin(Math.PI * borne((s - 6.6) / 2.8)), Math.min(CADRE.y, w.player.pos.y + 12 - CADRE.h));
    });
    w.camera.bounds.y = CADRE.y; mach.fait('tient'); rendreOmbre(1.2); yield .3; garder(); w.checkpoint('ouvert');
    // il soulève sa casquette devant le petit, puis lui montre la scène : c'est à lui
    yield .4; if (parti) return; mach.fait('casquette_leve', { x: ouIlEst().x, z: 40 }); tinter(.4); yield 2.6; if (!parti) mach.fait('tient', { x: T.x, z: 70 });
  }
  /** `k` : 0 la toile touche le plancher, 1 elle est dans les cintres ; `tours` de la roue. */
  function poser(k: number, tours = 0) {
    haut = k; nuit.z = Math.round(Math.max(T.monte * k, UN.toile * lisse(gagne))); volant.frame = roue(.12 - Math.max(tours, UN.roue * lisse(gagne))); pendre(k); const i = salle.solids.indexOf(FERME); if (k > .34 && i >= 0) salle.solids.splice(i, 1);
  }

  // ───── ce qui ne cède pas ─────
  /** La roue porte toute la nuit : un homme seul n'en gagne qu'un doigt, et le machiniste redit ce qu'il lui faut. La porte de la rue, elle, est barrée. */
  function* forcer(id: 'roue' | 'rue'): Script {
    const at = id === 'roue' ? G.tambour : RUE, roule = id === 'roue';
    yield* bloque.forcer('push_rotate', 'n', () => { w.burst('dust', { x: at.x, y: at.y + 4, z: 20 }, 3); w.camera.shake(.5, .08); if (roule) { secousse = 1; balance = 3; if (vu()) mach.repond(); else tinter(.4); } if (t - grince > 2) { grince = t; if (roule) { son('chain', at, .45, .85); son('beam', { x: T.x, y: T.y }, .3, 1.2); } else w.audio.sfx('door_push', { ...at, gain: .7, takes: [2, 3] }); } }, roule ? { x: at.x, y: at.y + 9 } : { x: at.x + 2, y: N + 13 });
  }
  function tirer(dt: number) {
    if (secousse <= 0) return; secousse = Math.max(0, secousse - dt / .5); const k = 1 - secousse, cran = k < .3 ? k / .3 : (1 - k) / .7; volant.frame = roue(.12 - .045 * cran - UN.roue * lisse(gagne)); nuit.z = Math.round(2 * cran + UN.toile * lisse(gagne));
  }
  /** Un rond d'ombre pend juste, l'autre crochet est vide : elle se lève d'une main, la lumière passe dessous, et ça ne va pas plus loin. Il s'en va, elle retombe. */
  function soulever(dt: number) {
    const a = gagne, vise = glisse.some((q, i) => q > .5 && ronds[i]!.juste) ? 1 : 0; gagne = borne(gagne + (vise - gagne > 0 ? dt : vise - gagne < 0 ? -dt * 1.6 : 0) / UN.temps); crochets.forEach((s, i) => { s.z = C.z + Math.round(C.r) - 5 - Math.round(UN.crochet * (.55 * tendu(i) + .45 * lisse(glisse[i]!))); });
    if (a === 0 && gagne > 0) { son('rope', { x: C.x, y: N }, .4); son('chain', G.tambour, .4, 1.08); } if (a === 1 && gagne < 1) son('chain', G.tambour, .3, .86); if (a > 0 && gagne === 0) { son('beam', { x: T.x, y: T.y }, .22, 1.3); w.burst('dust', { x: T.x, y: T.y + 3, z: 2 }, 4); }
    if (a !== gagne && secousse <= 0 && jadis <= 0) { nuit.z = Math.round(UN.toile * lisse(gagne)); volant.frame = roue(.12 - UN.roue * lisse(gagne)); } // et rien d'autre : les poids noirs, eux, attendent d'être deux
  }
  /** ce qu'on voit de la toile : la vraie, ou celle du souvenir */
  function montrer() {
    if (!ouvert) nuit.z = Math.round(T.monte * jadis); if (!ouvert || jadis > 0) volant.frame = roue(.12 - 2.4 * jadis);
    // ce soir-là, deux sacs ronds faisaient contrepoids : ils descendent, elle monte
    const d = Math.round(46 * Math.min(1, jadis)); for (const s of pleins) { s.frame = sac(d); s.z = C.z - Math.round(C.r) - d; }
  }
  /** Les charges d'alors et d'aujourd'hui se remplacent : jamais les deux à la fois. */
  function charger() { for (const s of pleins) s.alpha = 1 - present; for (const s of creves) s.alpha = present; }

  // ───── la lumière, et ceux qui attendent derrière la toile ─────
  function lumiere() {
    // au mur du treuil on recule pour comparer deux ombres : les flammes portent plus loin. Devant l'Acteur, elles ne doivent pas le délaver
    const loin = (x: number) => lisse(borne((x - 400) / 150)); salle.reach = 150 + 65 * loin(w.lantern.carried ? w.player.pos.x : w.lantern.pos.x); lampe.radius = 150 + 65 * loin(lampe.pos.x); lampe.intensity = (.9 + .15 * loin(lampe.pos.x)) * (lampe.carried ? .4 + .6 * present : lisse(borne(present * 1.6 - .6))); /* elle n'est pas de ce soir-là : posée, elle s'en va, elle ne revient qu'après, et se rallume */ if (!lampe.carried) eclipser();
    const a = w.ambience, c = AMBIANCE.sunColor!, H = Math.max(haut, jadis), bas = H < .16, k = bas ? 1 - H / .16 : lisse((H - .16) / .84); a.sunChannel = bas ? 'r' : 'g'; a.sunColor = c.map(v => v * k * (bas ? 1 + 1.6 * Math.max(fuite, .9 * lisse(gagne)) : 1.1)) as RGB;
    const l = w.lights.find(q => q.id === 'toile'); if (l) { const d = LUMIERES.find(q => q.id === 'toile')!; l.intensity = d.intensity * (1 + 1.3 * Math.max(H, fuite)); l.radius = d.radius + 70 * H; l.pos.z = d.pos.z + 26 * H; }
    eclat = Math.max(0, eclat - 1 / 150); signe.intensity = .8 * Math.sin(Math.PI * Math.min(1, eclat * 1.15)) ** 2; allumer(signe, eclat > 0); allumer(fente, present > .5 || noir > .3);
  }
  /** La lampe à pied, le temps d'un souvenir : elle pâlit, puis elle n'est plus là. */
  function eclipser() {
    const la = w.lamps.includes(lampe), oui = present > .04; if (la !== oui) w.lamps = oui ? [lampe, ...w.lamps] : w.lamps.filter(l => l !== lampe); const o = w.objects.find(q => q.model.startsWith('lampe_rampe')); if (o) o.trame = present < 1 ? 1 - present : undefined;
    // il ne reste que la fente du toit, sur lui ; notre lanterne se fait toute petite
    if (noir > 0 || etait > 0) { w.room.reach = COULISSES.reach! * (1 - .78 * noir); w.post.vignette = BORDS.ordinaire + (BORDS.noir - BORDS.ordinaire) * noir; if (fente) { const d = JOUR_PETIT, m = (a: number, b: number) => a + (b - a) * noir; fente.intensity = m(d.intensity, 1.5); fente.radius = m(d.radius, 80); fente.pos = { x: m(d.pos.x, PETIT.x + 4), y: m(d.pos.y, PETIT.y + 12), z: m(d.pos.z, 34) }; } } etait = noir;
    const a = w.ambience; NUIT.forEach(([de, k], i) => { const v = i ? a.ambientGround : a.ambient; for (let j = 0; j < 3; j++) v[j] = de[j]! * (1 - k * noir) - CLAIR[j]! * noir * (a.echo ?? 0); });
  }
  /** Le rendu ne montre que six flammes : un souvenir en apporte trois, la fente du toit et le signe laissent leur place. */
  function allumer(l: Light | undefined, oui: boolean) { if (!l || w.lights.includes(l) === oui) return; if (oui) w.lights.push(l); else w.lights = w.lights.filter(q => q !== l); }
  /** Personne n'est parti. On les entend respirer ; un coup de cloche les fait taire, et rien ne vient. */
  function salleComble(dt: number) {
    calme = Math.max(0, calme - dt); const pleine = (w.flags.salle ?? 0) <= 0, vise = !pleine || calme > 0 || w.inEcho ? 0 : .1 + .1 * haut; foule += borne(vise - foule, -dt * .3, dt * .06); /* sonnés une fois pour toutes dans la salle, ils ne parlent plus : il ne reste que leur souffle */ const tus = (w.flags.sl_etape ?? 0) > 0; w.audio.loop('salle', tus ? 'audience' : 'crowd', { x: T.x, y: N - 40, gain: foule * (tus ? 4 : 1) });
    peur = Math.max(0, peur - dt); voile = w.player.veiled ? voile + dt : 0; if (voile > .7 && peur <= 0 && pleine && foule > .04) { peur = 25; son('gasp', { x: T.x, y: N - 40 }, .4); }
  }

  // ───── entrer, sortir ─────
  /** La vue descend des cintres. En bas, un petit de bois, tout seul, éclairé. */
  function* entree(): Script {
    const p = w.player; p.frozen = true; p.pos.x = 8; p.pos.y = COULISSES.spawn.start!.y; p.facing = 'e'; w.lantern.carried = w.lantern.lit = true; w.camera.bounds = { ...CADRE, y: 0 }; w.camera.snap(); yield* w.fade(1, 0); yield .5; w.run(w.fade(0, 2.2)); yield 1.5;
    yield* pendant(3, k => { w.camera.bounds.y = Math.round(CADRE.y * lisse(k)); }); w.camera.bounds.y = CADRE.y;
    p.anim = 'walk_l'; const x = p.pos.x; yield* pendant(.95, k => { p.pos.x = x + (COULISSES.spawn.start!.x - x) * k; }); p.anim = null; p.frozen = false; w.checkpoint('start');
  }
  /** On s'en va, et lui reste. Un grelot, là-bas : on se retourne, la vue y va, il s'est tourné vers nous. Une seule fois ; rien n'empêche de partir quand même. */
  function* regarde(o: PlacedObject): Script {
    const p = w.player; p.frozen = true; drapeau('regarde', 1); tinte = 0; tinter(.9); yield .4; p.facing = o.pos.x < p.pos.x ? 'w' : 'e'; if (o.flip === 0) o.yaw = o.pos.x < p.pos.x ? 15 : 1; yield .3;
    w.camera.focus = { x: Math.max(240, o.pos.x), y: p.pos.y - 30 }; const f = fente, l = f && { ...f.pos }, jour = (k: number) => { if (f) f.intensity = FENTE * (1 + 2.6 * lisse(k)); }; if (f) f.pos = { x: o.pos.x + 12, y: o.pos.y + 26, z: 70 };
    yield* pendant(1.3, jour); tinte = 0; tinter(.6); yield 1.2; w.camera.focus = null; yield* pendant(.7, k => { jour(1 - k); }); if (f && l) f.pos = l; p.frozen = false; p.pos.y = Math.max(p.pos.y, N - 11);
  }
  function* sortir(): Script {
    const p = w.player; parti = true; p.frozen = true; p.facing = 'n'; const bord = { x: G.passage.x1 + 14, y: N + 24, z: 0 };
    // la lampe d'ici et le rond ne servent plus de l'autre côté : il les laisse au bord du passage
    if (lampe.carried) { lampe.carried = false; lampe.pos = { ...bord, x: G.passage.x0 - 12 }; } const i = p.bag.indexOf('cerceau'); if (i >= 0) { p.bag[i] = null; noter(w.addObject('cerceau', bord)); }
    garder(); const deja = lu('vu'); drapeau('vu', 1); w.goto('salle', deja ? 'retour' : 'start'); const y = p.pos.y; p.anim = 'walk'; yield* pendant(.7, k => { p.pos.y = y - 10 * k; });
  }
  /** Où est la lampe : le reste se note au moment où l'on pose ou prend. */
  function garder() { drapeau('lx', Math.round(lampe.pos.x)); drapeau('ly', Math.round(lampe.pos.y)); drapeau('ln', lampe.notch); drapeau('le', lampe.lit ? 1 : 0); }

  return {
    id: 'coulisses', room: salle,
    echoes: echos({
      presents(k) { present = k; charger(); }, jour(k) { fuite = k; }, toile(k) { jadis = k; montrer(); },
      nuit(k) { noir = k; },
      pantin(la) {
        const o = pantin(); if (!o) return; if (!la) { o.visible = o.castsShadow = false; return; } /* coupé dans la dernière seconde, déjà assis : son ombre n'est pas encore remontée, et ce qui la remontait vient de s'arrêter */ if (o.visible && o.auSol !== true) return; o.visible = o.castsShadow = true;
        // chez lui, il se retrouve assis comme on vient de le voir s'asseoir : la même découpe, à la même place
        if (o.model === 'mannequin' && !o.auSol && aSaPlace(o)) { w.removeObject(o.uid); rendre('mannequin', true); } const q = pantin()!; q.auSol = true; w.run((function* (): Script { while (w.inEcho) yield 0; yield 1.1; yield* remonter([q], .9, 1, 110); })());
      },
      rendre() {
        const f = fuite, q = present, j = jadis, n = noir; w.run((function* (): Script {
          // la nuit d'alors est encore là : c'est lui, sur la même croix ; puis la lampe d'aujourd'hui se rallume
          if (n > .5) yield* pendant(.9, () => {}); yield* pendant(1.2, k => { present = q + (1 - q) * k; charger(); fuite = f * (1 - k); jadis = j * (1 - k); noir = n * (1 - k); montrer(); });
        })());
      },
    }),
    init(monde, point) {
      w = monde; const p = w.player, debut = (point !== 'ouvert' && point !== 'retour') || w.flags.sl_v !== VERSION, sac = debut ? [] : p.bag.filter(b => !!b); w.unload(true); if (debut) for (const k of Object.keys(w.flags)) if (k.startsWith('cl_') || k === 'acteur' || k === 'salle') delete w.flags[k]; w.flags.sl_v = VERSION;
      sac.forEach((b, i) => { p.bag[i] = b!; }); p.facing = point === 'retour' ? 's' : 'e';
      for (const { id } of PLACES) {
        if (sac.includes(id)) { drapeau(id, 1); continue; } const ou = lu(id);
        // parti, et pas dans le sac : il est resté sur la scène ; si l'on n'y est jamais allé, il n'a pas pu partir
        if (ou === 0 || ou === 1 && !lu('vu')) rendre(id, id === 'mannequin' && !lu('leve')); else if (ou === 2) { const r = lu(id + '_r'); w.addObject(id, { x: lu(id + '_x'), y: lu(id + '_y'), z: lu(id + '_z') }, r % 16, r >> 4 as 0 | 1 | 2); }
      }
      lampe = debut || !lu('lx') ? { id: 'rampe', pos: { ...G.lampe, z: 0 }, carried: false, lit: true, notch: TROUVEE } : { id: 'rampe', pos: { x: lu('lx'), y: lu('ly'), z: 0 }, carried: false, lit: lu('le') > 0, notch: borne(lu('ln'), 0, 2) as Lamp['notch'] }; w.lamps.push(lampe);
      nuit = toile(); volant = laRoue(); lests = [poids(C.r), poids(C.r)]; claires = [lOmbrePleine(), lOmbrePleine()]; crochets = [leCrochet(-1), leCrochet(1)]; pleins = [leSac(-1), leSac(1)]; creves = [sacCreve(-1), sacCreve(1)]; w.extraSprites.push(nuit, volant, ...creves, ...pleins, ...claires, ...crochets, ...lests); mach = new Machiniste(w); craies = new Craies(w, LAMPE, (i, v) => { if (v !== undefined) drapeau('craie' + i, v); return lu('craie' + i); }, tinter);
      signe = { id: 'signe', pos: { x: G.signe.x, y: N + 14, z: G.signe.z - 22 }, radius: 92, color: [.35, 1, .95], intensity: 0, flicker: 0, castsShadow: false, lointaine: true }; fente = w.lights.find(l => l.id === 'fente'); w.camera.bounds = { ...CADRE }; w.audio.music('coulisses', 3);
      bloque = new Bloque(w); w.hotspots.push({ id: 'roue', x: G.tambour.x, y: N + 24, r: 24, enabled: debut }, { id: 'rue', x: RUE.x, y: RUE.y, r: 22, enabled: true });
      if (debut) { salle.solids.push(FERME); w.run(entree()); } else { ouvert = true; poser(1); mach.fait('tient', { x: T.x, z: 70 }); w.checkpoint(point); } lumiere();
    },
    update(_, dt) {
      const p = w.player; t += dt; craies.update(dt, present); lumiere(); salleComble(dt); bloque.update(dt); if (!ouvert) tirer(dt); if (sans && ou(sans.o) !== sans.etait) rendreOmbre(.5);
      tinte = Math.max(0, tinte - dt); rappele = Math.max(0, rappele - dt); balancer(dt); mach.p.alpha = present; if (ouvert && aplomb >= 0 && lests[0]!.alpha! > .4) for (const q of lests) q.alpha = Math.max(.5, present); if (!ouvert && !w.inEcho) { compter(dt); if (!ouvert) soulever(dt); }
      // on l'effleure en passant : son grelot tinte, une fois
      if (!frole && !w.inEcho && !p.frozen) { const o = pantin(); if (o && Math.hypot(p.pos.x - o.pos.x, (p.pos.y - o.pos.y) * 1.3) < 34) { frole = true; tinter(); } }
      if (ouvert && !parti && haut >= 1 && !p.frozen && p.pos.y < N - 12 && !w.retient()) { const o = pantin(); if (o && !lu('regarde') && !lu('vu')) w.run(regarde(o)); else w.run(sortir()); }
    },
    onPick(_, o) { if (!place(o.model)) return; drapeau(o.model, 1); if (o.model === 'mannequin') { frole = true; drapeau('leve', 1); tinter(); } },
    onPlace(_, o) {
      if (!place(o.model)) return; if (!aSaPlace(o)) { if (o.model === 'mannequin' && surLaGrande(o)) Object.assign(o.pos, G.croix.grande); noter(o); return; } w.removeObject(o.uid); rendre(o.model as ItemId); if (o.model === 'mannequin') tinter(.4);
    },
    onBell() { if (w.inEcho) return; calme = 6; w.run((function* (): Script { yield 4.6; if (calme > 0 && (w.flags.salle ?? 0) <= 0) son('elder_cough', { x: T.x - 30, y: N - 40 }, .22, 1.1); })()); },
    // le mât qu'il fait coulisser s'entend, les deux premières fois
    // celui qui tient la lampe du souvenir, on ne le voit pas : ses pas s'entendent, et le plancher poudroie sous lui
    onPuppetEvent(_, id, e) { if (id === 'echo_lampe' && e.startsWith('pas')) { const x = w.puppets.get(id)!.x; w.burst('dust', { x, y: PETIT.y + 2, z: 1 }, 3); w.audio.sfx('step_wood', { x, y: PETIT.y, gain: e === 'pas' ? .8 : .55, rate: .84 }); return; } const p = mach.p, d = PUPPET_ANIMS.machiniste.regle!.duree; if (id === 'machiniste' && e === 'mat' && p.animTime < 2 * d) w.audio.sfx('item_rotate', { x: p.x + 20, y: N, of: 'lampe_rampe', gain: .4, rate: p.animTime % d < d / 2 ? 1.02 : .9 }); },
    onUse(_, id) { if (id === 'rue' || id === 'roue' && !ouvert) w.run(forcer(id)); },
    onSignal(_, at) { if (at.x > 540) { if (!ouvert && vu()) mach.repond(); } else tinter(); },
  };
}
