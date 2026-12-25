/**
 * LE SEUIL. Une maison, une porte, quelqu'un contre la porte. Aucun mot, aucun commentaire : ce sont les souvenirs qui retournent la scène.
 * Solutions et vérité du lieu : docs/SPOILERS.md §3. La mère elle-même est dans seuil.mere.ts, les souvenirs dans seuil.echos.ts.
 */
import type { DrawSprite, ItemId, MusicId, PlacedObject, Rect, RGB, Silence } from '../core/types';
import type { Level, Script, World } from './api';
import { PORTE_X, chargerPieces, empreinte } from './seuil.dessins';
import { MERE_X, echos, joue, pendant } from './seuil.echos';
import { Mere, type Vu } from './seuil.mere';
import { HAUTEURS, LUMIERES_VOLETS, PLAN, SEUIL, SOLEIL_PORTE } from './seuil.room';
import { OBJETS } from '../world/traces';

const S = SEUIL.spawn, MUR = PLAN.mur, PAS = 1 / 60, HAUT = PLAN.murHaut;
/** Hauteur debout des objets, à plat dans la lumière ; suffit pour savoir où tombe leur ombre. */
const TAILLE: Partial<Record<ItemId, number>> = { balle: 10, chaise: 26, cerfvolant: 31, manteau: 20, seau: 18, pot: 13, bois_cerf: 26, cage: 28, chandelier: 27, branche: 31, drap: 12, grand_manteau: 40, chapeau: 9 };
/** Pan de mur que la mère a sous les yeux. */
const CHAMP = { x0: 604, x1: 806 };
/** Taille de l'enfant au mur, en px. */
const ENFANT = { min: 27.5, max: 39 };
/** Seuil de ressemblance du gabarit « enfant ». */
const RESSEMBLE = .86;
/** Vers la porte, le jour descend de biais : qui marche droit au soleil suit cette pente. */
const PENTE = .325;
const borne = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));

interface Projete { o: PlacedObject; id: ItemId; x: number; z: number; h: number }

/** réserve de la musique du théâtre : elle met vingt secondes à lâcher */
const TIENT = 8;

export default function seuil(): Level {
  let w!: World, mere!: Mere, musique = '', taire = 0, compose = 0;
  /** volets : 0 ouverts, 1 fermés */
  let volets = 0, veutVolets = 0, voletsPoses: DrawSprite | null = null;
  /** porte ouverte, 0..1 ; foyer du souvenir ; braises que sa fuite a réveillées ; jour sous la porte */
  let ouverte = 0, /** la porte du souvenir, qui n'est pas celle d'aujourd'hui : 1 ouverte */ battant = 0, feu = 0, braises = 0, jour = 1, eclat = 0, seul = 0, prochain = 0, occupe = false, frappe = -1, encore = false, veille = 0, sorti = false, plainte = 6, aSauver = false, /** l'oiseau n'a pas encore ce qu'il vient chercher */ emballe = false;
  /** l'ombre regardée s'est-elle posée ? */
  let calme = 0, agite = 0, trace = { x: 0, h: 0, n: 0 }, dernier: Vu = { quoi: 'rien' }, passe = 0, porteOuverte: DrawSprite | null = null;
  const apportes = new Set<ItemId>();

  const silence = (q: Silence | null) => { w.audio.hush?.(q, 0); };
  const jouer = (id: MusicId, fondu: number) => { if (musique !== id) { musique = id; w.audio.music(id, fondu); } };
  const point = (id: string) => w.hotspots.find(h => h.id === id)!;
  const PORTES = ['porte', 'porte_e'];

  // ───── ce que la mère a sous les yeux ─────
  function projeter(l: { x: number; y: number; z: number }, rayon: number): Projete[] {
    const out: Projete[] = [], held = w.held;
    for (const o of held ? [...w.objects, held] : w.objects) {
      const t = TAILLE[o.model as ItemId]; if (!t || !o.castsShadow || o.pos.y > l.y - 5) continue;
      const k = (l.y - MUR) / (l.y - o.pos.y), x = l.x + (o.pos.x - l.x) * k, z0 = Math.max(0, l.z + (o.pos.z - l.z) * k), z1 = Math.min(HAUT, l.z + (o.pos.z + t - l.z) * k), h = z1 - z0;
      if (h < 8 || x < CHAMP.x0 || x > CHAMP.x1 || Math.hypot(x - l.x, MUR - l.y, z0 + h / 2 - l.z) > rayon * .88) continue;
      out.push({ o, id: o.model as ItemId, x, z: z0, h });
    }
    return out;
  }
  /** Cadre de recherche autour d'une ombre. Arrondi : un cadre qui glisse à chaque pas serait une question nouvelle, donc chère. */
  const cadre = (x: number, demi: number): Rect => ({ x: Math.round(x / 16) * 16 - demi, y: 0, w: demi * 2, h: HAUT });

  function regarder(dt: number): Vu {
    const l = w.allLights().find(q => q.castsShadow && q.intensity > .3); if (!l || l.pos.y < MUR + 8) return { quoi: 'rien' };
    const vus = projeter(l.pos, l.radius).sort((a, b) => Math.abs(a.x - PORTE_X) - a.h - Math.abs(b.x - PORTE_X) + b.h), un = vus[0], de = (id: ItemId) => vus.find(v => v.id === id);
    if (!un) return personne(l.pos, dt); seul = 0;
    if (volets < .6) return { quoi: 'noye', x: un.x, h: un.h };
    // comparer des formes coûte cher, et une ombre qui file n'est encore personne : on attend qu'elle se pose
    const manteau = de('manteau'), bois = de('bois_cerf'), suivi = manteau ?? un, bouge = Math.abs(suivi.x - trace.x) > 3 || Math.abs(suivi.h - trace.h) > 3 || vus.length !== trace.n; if (bouge) trace = { x: suivi.x, h: suivi.h, n: vus.length };
    calme = bouge ? 0 : calme + dt; agite = calme < .2 ? agite + dt : 0; if (calme < .2) return agite < .6 && dernier.quoi !== 'rien' ? dernier : { quoi: 'objet', id: un.id, x: un.x, z: un.z, h: un.h };
    const coiffe = (v: Projete) => !!manteau && v.o.pos.z > 12 && Math.abs(v.x - manteau.x) < 14, cloche = vus.find(v => (v.id === 'seau' || v.id === 'pot') && v.o.flip === 1 && !coiffe(v));
    if (cloche) { const m = w.findShape('cloche', 'mur', cadre(cloche.x, 72), { strict: w.threshold(1, 'peur') }); if (m) return { quoi: 'cloche', x: m.x, h: m.z + m.heightPx }; }
    if (manteau && bois) { const m = w.findShape('demon', 'mur', cadre((manteau.x + bois.x) / 2, 72), { strict: w.threshold(1, 'peur') }); if (m) return { quoi: 'demon', x: m.x, h: m.z + m.heightPx }; }
    if (manteau) {
      const m = w.findShape('enfant', 'mur', cadre(manteau.x, 40), { loose: true });
      // son cerf-volant près de lui : elle doute moins. Une fois reconnu, il faut plus qu'un frisson de la flamme pour le perdre.
      const seuil = RESSEMBLE * w.threshold(1, 'confiance') * (de('cerfvolant') ? .93 : 1) * (mere.croit > .5 ? .95 : 1), tete = vus.some(v => v !== manteau && v.id !== 'cerfvolant' && Math.abs(v.x - manteau.x) < 14);
      // une balle sur un seau ressemble à un enfant : sans son manteau dessous, elle ne s'y trompe pas
      if (m && m.score >= seuil && Math.abs(m.x - manteau.x) < 12) {
        const jeu = mere.croit > .5 ? 1.5 : 0, taille = m.heightPx < ENFANT.min - jeu ? 'petit' : m.heightPx > ENFANT.max + jeu ? 'grand' : 'juste';
        return { quoi: 'enfant', x: m.x, h: m.heightPx, taille, la: m.x > PLAN.porte.x0 + 4 && m.x < PLAN.porte.x1 + 3 };
      }
      if (tete) { if (m && m.score > seuil * .7) return { quoi: 'trouble', x: m.x, h: m.heightPx }; } else if (manteau.o.flip === 0) return { quoi: 'sans_tete', x: manteau.x, h: manteau.h };
    }
    return { quoi: 'objet', id: un.id, x: un.x, z: un.z, h: un.h };
  }
  /** Le héros entre la flamme et le mur : là où tout le monde a une ombre, il n'y a rien. */
  function personne(l: { x: number; y: number }, dt: number): Vu {
    const p = w.player.pos, x = l.y - p.y > 8 ? l.x + (p.x - l.x) * (l.y - MUR) / (l.y - p.y) : -1, la = !w.lantern.carried && volets > .6 && p.y < MUR + 70 && x > 672 && x < 762;
    seul = la ? seul + dt : 0; if (seul < 2.2 || w.time < prochain) return { quoi: 'rien' }; if (seul > 9) prochain = w.time + 80; return { quoi: 'personne', x };
  }

  // ───── lumière du lieu ─────
  function eclairer(dt: number) {
    volets += borne(veutVolets - volets, -dt / .35, dt / .35);
    // dans le souvenir, la fenêtre est ouverte et la porte est close, quoi qu'on en ait fait ; au retour, les couleurs reviennent d'abord
    passe = borne(passe + (w.inEcho ? dt / .4 : -dt / 1.1), 0, 1); const clos = volets * (1 - passe), jourV = 1 - clos, jourP = ouverte * (1 - passe), a = w.ambience, r = SEUIL.ambience;
    if (voletsPoses) voletsPoses.alpha = clos > .5 ? 1 : 0; if (porteOuverte) porteOuverte.alpha = passe > .5 ? battant : ouverte > 0 ? 1 : 0;
    for (const id of LUMIERES_VOLETS) { const l = w.lights.find(q => q.id === id)!; l.intensity = SEUIL.lights.find(q => q.id === id)!.intensity * jourV; }
    a.shafts.forEach((s, i) => { s.strength = r.shafts[i]!.strength * jourV; });
    braises += borne((mere.tapie && !w.flags.seuil ? .45 : 0) - braises, -dt * .3, dt * .3);
    const penombre = 1 - .3 * clos + .5 * jourP; a.ambient = r.ambient.map(c => c * penombre) as RGB; a.ambientGround = r.ambientGround.map(c => c * penombre) as RGB;
    if (ouverte > 0) { a.sunChannel = 'g'; a.sunDir = SOLEIL_PORTE; a.sunColor = [2.1 * jourP, 1.2 * jourP, .56 * jourP]; } else a.sunColor = r.sunColor.map(c => c * jourV) as RGB;
    const sous = w.lights.find(q => q.id === 'sous_porte')!; sous.intensity = SEUIL.lights.find(q => q.id === 'sous_porte')!.intensity * jour * (1 - jourP);
    for (const [id, k] of [['foyer', Math.max(feu, braises)], ['jour', jourP], ['eclat', eclat]] as const) w.lights.find(q => q.id === id)!.intensity = k * ({ foyer: 1.15, jour: .9, eclat: 1.7 })[id];
  }
  function poserPorte() { ouverte = Math.max(ouverte, .001); void chargerPieces()?.then(q => { porteOuverte = q.porte_ouverte; if (!w.extraSprites.includes(porteOuverte)) w.extraSprites.push(porteOuverte); }); }
  /** La porte cède : le jour entre d'un coup, il attendait. */
  function* ouvrir(): Script {
    silence(null); w.audio.sfx('door_open', { x: PORTE_X, y: MUR }); poserPorte(); w.post.flash = .22; w.input.rumble(.3, .1, 260); w.burst('dust', { x: PORTE_X, y: MUR + 8, z: 20 }, 16); w.audio.loop('vent', 'wind', { x: PORTE_X, y: MUR, gain: .5 });
    yield* pendant(1.1, k => { ouverte = Math.max(.001, k * (2 - k)); });
  }

  // ───── gestes du héros ─────
  function* frapper(): Script {
    const p = w.player; occupe = true; p.frozen = true; p.facing = 'n'; let ouvre = false;
    // deux appuis rapides font deux coups : celui qu'on demande pendant le geste n'est pas perdu
    do { const suite = encore; encore = false; frappe = w.time; p.anim = null; if (suite) yield 0; p.anim = 'knock'; yield suite ? .13 : .2; w.audio.sfx('knock', { x: PORTE_X + 8, y: MUR, gain: .95, rate: 1.12 }); w.camera.shake(.7, .08); ouvre = mere.frappe(); yield .27; } while (encore && !ouvre);
    p.anim = null; p.frozen = false; occupe = encore = false; frappe = -1; if (ouvre) yield* elleOuvre();
  }
  function* tomber(): Script {
    const o = w.objects.find(q => q.model === 'bois_cerf'); if (!o) return; point('trophee').enabled = false; w.flags.seuil_bois = 1; const de = { ...o.pos }, a = { x: 500, y: 190 }; let v = 0; w.audio.sfx('item_take', { ...a, rate: .8 }); yield .25;
    for (let z = de.z; z > 0; yield 0) { v += 320 * PAS; z = Math.max(0, z - v * PAS); const k = 1 - z / de.z; o.pos = { x: de.x + (a.x - de.x) * k, y: de.y + (a.y - de.y) * k, z }; }
    w.removeObject(o.uid); const q = w.addObject('bois_cerf', { ...a, z: 0 }, 1); w.audio.sfx('item_put', { ...a, gain: 1.3, rate: .75 }); w.audio.sfx('knock', { ...a, gain: .4, rate: .7 }); w.burst('dust', { ...q.pos, z: 1 }, 10); w.camera.shake(1.6, .15); mere.tressaille(S.bois_cerf!.x, 20);
  }
  /** Le petit tas de la niche, sous sa seule lumière juste. Un cri, au loin, une fois ; personne n'en dit rien. */
  function guetter(dt: number) {
    const l = w.allLights().find(q => q.id === 'lanterne'), t = S.tas_niche!;
    if (w.flags.seuil_tas || !l || Math.hypot(l.pos.x - t.x - 24, l.pos.y - t.y - 36) > 12 || !w.findShape('pere_enfant', 'niche', { x: 382, y: 58, w: 32, h: 40 })) { veille = 0; return; }
    if ((veille += dt) < 1.4) return; w.flags.seuil_tas = 1; w.audio.sfx('crow', { x: S.volets!.x, y: -160, gain: .35, rate: .92 });
  }
  /** Le manteau, et ce qui lui faisait une tête, partent en un seul paquet au bec de l'oiseau. S'il n'y a pas de manteau par terre, il prend ce qui dépasse du sac. */
  function* paquet(): Script {
    const p = w.player, par_terre = w.objects.find(q => q.model === 'manteau'), id: ItemId | null = par_terre || p.bag.includes('manteau') ? 'manteau' : p.bag.find(b => b) ?? null; if (!id) return;
    const o = par_terre ?? w.addObject(id, { x: p.pos.x, y: p.pos.y + 1, z: 12 }), at = par_terre ? { ...o.pos } : { x: p.pos.x + 26, y: p.pos.y + 8, z: 0 };
    if (!par_terre) { w.audio.sfx('bag_open', { ...p.pos, gain: .8 }); const de = { ...o.pos }; w.run((function* (): Script { yield* pendant(.45, k => { o.pos = { x: de.x + (at.x - de.x) * k, y: de.y + (at.y - de.y) * k, z: 12 * (1 - k) + 26 * k * (1 - k) }; }); w.audio.sfx('item_drop', { ...at, of: id, on: 'wood' }); w.burst('dust', { ...at, z: 1 }, 4); })()); }
    // ce qui lui faisait une tête glisse dans le col quand la manche tire
    const autres = () => w.objects.filter(q => q !== o && TAILLE[q.model as ItemId] && Math.hypot(q.pos.x - at.x, q.pos.y - at.y) < 14); emballe = true;
    w.crow(at, { z: at.z, carrying: id, seconds: .3, take: quand => {
      if (quand === 'mord') for (const q of autres()) { q.pos = { ...q.pos, y: at.y - 1 }; const z = q.pos.z; w.run(pendant(.5, k => { q.pos = { ...q.pos, z: z - (z - at.z - 2) * k * k }; q.trame = .8 * k * k * k; })); }
      if (quand === 'cede') for (const q of autres()) w.removeObject(q.uid);
      if (quand === 'prise') { for (const q of autres()) w.removeObject(q.uid); if (id === 'manteau') w.flags.seuil_paquet = 1; else { w.removeObject(o.uid); w.audio.sfx('item_take', { ...at, gain: .5 }); } emballe = false; }
    } });
    yield 1; yield () => !w.crowAlive; emballe = false;
  }
  /** Ce qui reste par terre ici y sera encore la prochaine fois qu'il poussera cette porte (src/levels/foyer.dedans.ts). */
  const laisser = () => { for (const o of w.objects) { const i = OBJETS.indexOf(o.model as ItemId); if (i >= 0) w.trace('reste_seuil', [i, o.pos.x, o.pos.y, o.pos.z, o.yaw, o.flip]); } };
  /** Le vieux coffre : le manteau de l'hiver suivant. Il n'a jamais servi. */
  function coffre() {
    const c = S.coffre!; w.flags.seuil_coffre = 1; w.audio.sfx('gate', { ...c, gain: .35, rate: 1.5 }); w.burst('dust', { ...c, z: PLAN.coffre.z + 2 }, 12); apportes.add('manteau');
    w.run((function* (): Script { yield .5; w.addObject('manteau', { x: c.x, y: c.y, z: PLAN.coffre.z }, 0, 2); w.audio.sfx('item_put', { ...c, gain: .5 }); })());
  }

  // ───── elle ouvre ─────
  /** Le héros s'efface : ce qui va passer par cette porte n'est pas pour lui. */
  function* ecart(): Script {
    const p = w.player, de = { ...p.pos }, a = de.x < PORTE_X ? { x: 640, y: 188 } : { x: 754, y: 200 }; yield 1.1; p.anim = 'walk'; p.animSpeed = .7; yield* pendant(1.3, k => { p.pos.x = de.x + (a.x - de.x) * k; p.pos.y = de.y + (a.y - de.y) * k; }); p.anim = null; p.animSpeed = 1; p.facing = a.x < PORTE_X ? 'e' : 'w';
  }
  function* elleOuvre(): Script {
    const p = w.player, m = mere.p, vu = dernier, ex = vu.quoi === 'enfant' ? vu.x : PORTE_X + 8, eh = vu.quoi === 'enfant' ? vu.h : 33;
    occupe = true; p.frozen = true; mere.mener(); silence({ depth: .5, fade: 1.6, keep: ['corps', 'knock', 'choice_low', 'mother_breath', 'chain'] }); jouer('silence', 7); w.camera.focus = { x: 700, y: 176 }; for (const id of PORTES) point(id).enabled = false; point('volets').enabled = false;
    // le troisième coup : elle ne respire plus
    joue(m, 'se_fige'); m.eyes = 1; m.lookAt = { x: PORTE_X + 11, z: 17 }; yield 2.4;
    w.weigh(.4); w.flags.seuil = 1; m.lookAt = { x: ex, z: eh - 8 }; yield 2.2; w.setBelief('lui', 1, lisiere(ex, eh)); yield 2.4; w.audio.sfx('mother_breath', { x: m.x, y: MUR, gain: 1, rate: .8 }); yield .9;
    // ses mains vont au loquet sans qu'elle les regarde
    m.lookAt = undefined; const x0 = m.x; joue(m, 'ouvre_porte'); w.run(pendant(3.6, k => { m.x = x0 + (MERE_X - 25 - x0) * k * k; })); w.run(ecart()); yield () => m.anim !== 'ouvre_porte' || m.animTime > 3.75;
    w.setBelief('lui', 0, lisiere(ex, eh)); w.run(ouvrir());
    // personne. Un seuil vide, et au sol, une ombre d'enfant debout dans le jour.
    const objets = w.objects.filter(o => o.castsShadow && Math.abs(o.pos.x - PORTE_X) < 40 && o.pos.y < 226), base = { x: ex + 2, y: MUR + 12 }, e = w.puppet('enfant', { kind: 'enfant', x: base.x, screenId: 'mur', anim: 'debout', facing: -1, alpha: 0, floor: { y: base.y, dx: -38, dy: 118, nord: MUR } });
    w.run(pendant(1.6, k => { e.alpha = k; })); yield 1.2; joue(m, 'se_fige', .6); m.lookAt = undefined; yield 1; for (const o of objets) o.castsShadow = false; yield 2.6;
    e.lookAt = { x: base.x - 16, z: 46 }; yield 1.6; w.audio.sfx('mother_sob', { x: m.x, y: MUR, gain: .8 });
    // elle quitte le mur
    const g = w.puppet('mere_sol', { kind: 'mere', x: base.x - 27, screenId: 'mur', anim: 'marche', facing: 1, alpha: 0, floor: { y: base.y, dx: -67, dy: 206, nord: MUR } });
    mere.presence = 0; w.run(pendant(1.6, k => { g.alpha = k; })); jouer('ciel', 7); yield* pendant(1.3, k => { g.x = base.x - 27 + 14 * k; }); joue(g, 'debout'); g.lookAt = { x: e.x, z: 28 }; yield 1.7;
    e.lookAt = undefined; g.lookAt = undefined; e.facing = 1; joue(g, 'prend_main'); joue(e, 'donne_main'); e.x = g.x + 13; w.audio.sfx('child_laugh', { x: e.x, y: MUR, gain: .3, rate: .92 }); yield 3.6;
    // ils sortent. Leurs ombres les suivent, et la lumière reste vide derrière eux.
    joue(g, 'marche_main'); joue(e, 'marche_main'); w.camera.focus = { x: 706, y: 170 }; let v = 0, venu = false; while (g.floor!.y > MUR - 215) { if (!venu && g.floor!.y < MUR - 150) { venu = true; w.run(paquet()); } v = Math.min(46, v + 26 * PAS); for (const q of [g, e]) { q.floor!.y -= v * PAS; q.x += v * PAS * PENTE; } yield 0; }
    w.removePuppet('mere_sol'); w.removePuppet('enfant'); w.removePuppet('mere'); yield 1.4; yield () => !emballe; yield .5;
    finir();
  }
  /** Le seuil est libre ; le reste appartient au joueur. */
  function finir() { const p = w.player; w.camera.focus = null; p.anim = null; p.frozen = false; occupe = false; sorti = false; point('trophee').enabled = false; w.unload(true); w.checkpoint('ouverte'); }
  const lisiere = (x: number, h: number): Rect => ({ x: x - 13, y: 0, w: 26, h: h + 3 });

  // ───── elle s'enfuit ─────
  function* elleFuit(): Script {
    const p = w.player; occupe = true; p.frozen = true; mere.mener(); w.audio.tension(1); jouer('silence', .1); w.camera.focus = { x: 640, y: 170 }; w.flags.seuil_fuite = 1; w.weigh(-.4); w.input.rumble(.8, .5, 300); w.camera.shake(5, .5);
    const vu = dernier, bord = vu.quoi === 'cloche' || vu.quoi === 'demon' ? vu.x - vu.h * .5 : PLAN.porte.x0; yield* mere.fuir(bord); w.run(paquet()); w.audio.tension(0); w.camera.focus = { x: 560, y: 176 }; yield 2.2; w.audio.sfx('mother_sob', { ...S.mere_atre!, gain: .5 }); yield 1.4;
    w.camera.focus = null; p.frozen = false; occupe = false; point('trophee').enabled = false; w.unload(true); w.checkpoint('fuite');
  }
  /** Personne ne tient plus la porte. */
  function* onOuvre(): Script {
    const p = w.player, m = mere.p; occupe = true; p.frozen = true; p.facing = 'n'; for (const id of PORTES) point(id).enabled = false; point('volets').enabled = false; w.flags.seuil = -1; w.camera.focus = { x: 630, y: 176 };
    p.anim = 'push_rotate'; w.audio.sfx('chain', { x: PORTE_X, y: MUR, gain: .5 }); yield .9; p.anim = null; joue(m, 'caresse', 1.2); m.dread = .3; m.eyes = 1; m.lookAt = { x: 560, z: 28 }; yield 1.1;
    w.run(ouvrir()); w.run(pendant(1.5, k => { eclat = k * k; })); yield .5;
    // elle a cru que c'était lui. Elle a tendu la main.
    yield 2.1; const reste = empreinte(m); joue(m, 'hurle', .5); m.dread = 1; w.audio.sfx('mother_scream', { ...S.mere_atre!, gain: .75, rate: .86 }); w.camera.shake(3, .4); yield .5;
    const at = { x: m.x, y: PLAN.atre.avant - 2, z: 16 }; w.burst('ash', at, 26); w.burst('ember', at, 18); w.audio.sfx('brazier_out', { ...S.mere_atre!, gain: 1.2, rate: .7 }); yield* pendant(.45, k => { m.alpha = 1 - k; }); w.removePuppet('mere'); mere.presence = 0; if (reste) w.extraSprites.push(reste); w.burst('ash', at, 12);
    yield* pendant(1.6, k => { eclat = 1 - .6 * k; }); yield 2.6; finir();
  }

  // ───── ce qui vit autour ─────
  function ambiance(dt: number) {
    const p = w.player, l = w.lantern; taire = Math.max(0, taire - dt);
    // les murs parlent : le regard reste aussi haut que possible tant que le héros tient dans l'image
    w.camera.bounds = { x: 0, y: 0, w: PLAN.w, h: 270 + borne(p.pos.y - 236, 0, PLAN.h - 270) };
    if (w.flags.seuil || w.flags.seuil_fuite) {
      if (w.flags.seuil_fuite && !w.flags.seuil && !occupe) { const m = mere.p, d = Math.hypot(p.pos.x - m.x, p.pos.y - 160); m.dread += ((d < 70 ? 1 : .55) - m.dread) * Math.min(1, dt * 3); m.eyes = .5; m.lookAt = d < 130 ? { x: p.pos.x, z: 14 } : undefined; if ((plainte -= dt) < 0) { plainte = d < 70 ? 4 : 9; w.audio.sfx(d < 70 ? 'mother_breath' : 'mother_sob', { ...S.mere_atre!, gain: .4 }); } }
      return;
    }
    if (occupe || w.inEcho) return;
    const pose = !l.carried && l.lit && volets > .6 && l.pos.x > 560 && (w.held !== null || w.objects.some(o => TAILLE[o.model as ItemId] && Math.hypot(o.pos.x - l.pos.x, o.pos.y - l.pos.y) < 110 && o.pos.x > 600));
    compose = borne(compose + (pose ? dt : -dt * .4), 0, TIENT); if (taire > 0) return; if (compose > 1.6 && musique !== 'theatre') compose = TIENT;
    // elle le reconnaît : rien ne s'arrête, le monde s'éloigne et la musique avec lui, étouffée, jusqu'aux coups
    if (mere.croit > .7) return; if (compose > (musique === 'theatre' ? .1 : 1.6)) jouer('theatre', 5); else jouer('maison', musique === 'silence' ? 7 : 6);
  }
  /** Première fois qu'elle entre dans le champ : on la laisse nous apparaître. */
  function* voir(): Script { w.flags.seuil_vue = 1; w.camera.focus = { x: 640, y: Math.min(190, w.player.pos.y - 34) }; w.sketch('mere_porte'); yield 1.4; w.audio.sfx('mother_voice', { x: MERE_X, y: MUR, gain: .5 }); yield 3.6; if (!w.inEcho && !occupe) w.camera.focus = null; }
  /** Ce qu'on a apporté ne doit pas se perdre avec une partie reprise : on n'enregistre que sac refait. */
  function sauver() { if (!aSauver || occupe || w.inEcho || w.flags.seuil || w.flags.seuil_fuite) return; const b = w.player.bag; if ([...apportes].every(i => b.includes(i))) { aSauver = false; w.checkpoint('start'); } }

  return {
    id: 'seuil', room: SEUIL,
    echoes: echos({
      presente: a => { if (!mere.menee) mere.presence = a; }, feu: k => { feu = k; }, jour: k => { jour = k; },
      musique: (id, f) => { jouer(id, f); taire = 9; }, silence, porte: k => { battant = k; },
      // il est sorti avant la fin : le foyer et le jour retombent, la maison reprend sa voix
      coupe: () => { const f0 = feu, j0 = jour; taire = 0; battant = 0; w.run(pendant(.5, k => { feu = f0 * (1 - k); jour = j0 + (1 - j0) * k; })); },
    }),
    init(monde, depart) {
      w = monde; const p = w.player, f = w.flags, a = (id: ItemId) => p.bag.includes(id); if (depart === 'ouverte') f.seuil ??= 1; if (depart === 'fuite') f.seuil_fuite = 1;
      for (const b of p.bag) if (b) apportes.add(b);
      if (!a('pot')) w.addObject('pot', { ...S.pot!, z: HAUTEURS.pot }, 5);
      if (!a('bois_cerf')) { if (f.seuil_bois) w.addObject('bois_cerf', { x: 500, y: 190, z: 0 }, 1); else w.addObject('bois_cerf', { ...S.bois_cerf!, z: HAUTEURS.bois_cerf }, 0, 0, { pickable: false }); }
      w.addObject('patere', { ...S.patere!, z: 0 }); w.addObject('panier', { ...S.panier!, z: 0 }); w.addObject('tas_niche', { ...S.tas_niche!, z: PLAN.niche.z0 }, 0, 0, { pickable: false });
      w.lights.push({ id: 'foyer', pos: { x: 516, y: 160, z: 12 }, radius: 150, color: [1.15, .6, .24], intensity: 0, flicker: .6, castsShadow: false }, { id: 'jour', pos: { x: PORTE_X, y: MUR + 22, z: 26 }, radius: 190, color: [1.2, .72, .36], intensity: 0, flicker: .03, castsShadow: false }, { id: 'eclat', pos: { x: 556, y: 184, z: 26 }, radius: 100, color: [1.3, .8, .42], intensity: 0, flicker: .1, castsShadow: false });
      mere = new Mere(w);
      w.hotspots.push({ id: 'porte', x: PORTE_X - 8, y: MUR + 7, r: 34, enabled: true, hint: true }, { id: 'porte_e', x: PORTE_X + 16, y: MUR + 7, r: 34, enabled: true, hint: true }, { id: 'volets', x: S.volets!.x, y: S.volets!.y - 4, r: 34, enabled: true, hint: true }, { id: 'trophee', x: 516, y: 174, r: 36, enabled: !f.seuil_bois && !a('bois_cerf') && !f.seuil && !f.seuil_fuite }, { id: 'coffre', x: S.coffre!.x, y: PLAN.coffre.y1 + 2, r: 34, enabled: false });
      veutVolets = volets = f.seuil_volets || f.seuil ? 1 : 0;
      void chargerPieces()?.then(q => { voletsPoses = q.volets_fermes; voletsPoses.alpha = volets > .5 ? 1 : 0; w.extraSprites.push(voletsPoses); porteOuverte = q.porte_ouverte; porteOuverte.alpha = ouverte > 0 ? 1 : 0; if (!w.extraSprites.includes(porteOuverte)) w.extraSprites.push(porteOuverte); });
      w.audio.loop('vent', 'wind', { x: PORTE_X, y: MUR, gain: .2 }); prochain = 0;
      if (f.seuil) { mere.mener(); mere.presence = 0; w.removePuppet('mere'); ouverte = 1; poserPorte(); for (const id of [...PORTES, 'volets']) point(id).enabled = false; if (f.seuil < 0) { mere.terrer(); const r = empreinte(mere.p); if (r) w.extraSprites.push(r); } jouer(f.seuil > 0 ? 'ciel' : 'silence', 3); }
      else if (f.seuil_fuite) { mere.mener(); mere.terrer(); jouer('silence', 1); }
      else { jouer('silence', .5); taire = 4; w.checkpoint(depart); if (!volets) w.crow(S.corbeau!, { z: HAUTEURS.corbeau, perched: true, seconds: 1e4 }); }
      if (f.seuil || f.seuil_fuite) w.unload(true); // plus rien ici n'attend un objet
      p.facing = depart === 'ouverte' || depart === 'fuite' ? 'n' : 'e'; eclairer(0);
    },
    update(_, dt) {
      const p = w.player.pos, f = w.flags; eclairer(dt); ambiance(dt); sauver();
      const vu: Vu = mere.menee || w.inEcho ? { quoi: 'rien' } : regarder(dt); if (!mere.menee) dernier = vu;
      if (!w.inEcho) mere.update(dt, vu, volets > .6); else mere.p.alpha += (mere.presence - mere.p.alpha) * Math.min(1, dt * 2.6);
      if (!mere.menee) {
        const c = mere.croit; w.setBelief('lui', vu.quoi === 'enfant' && vu.la ? (vu.taille === 'juste' ? .35 + .5 * c : .24) : vu.quoi === 'trouble' ? .2 + .08 * Math.sin(w.time * 6) : 0, vu.quoi === 'enfant' || vu.quoi === 'trouble' ? lisiere(vu.x, vu.h) : lisiere(PORTE_X, 30));
        w.audio.tension(mere.peur * .5); if (mere.peur >= 1 && !occupe) w.run(elleFuit());
      }
      if (frappe >= 0 && w.time - frappe > .06 && w.input.pressed('use')) encore = true;
      guetter(dt); if (!f.seuil_vue && p.x > 448 && !w.inEcho && !occupe) w.run(voir());
      point('coffre').enabled = !f.seuil && !f.seuil_fuite && !f.seuil_coffre && !w.player.bag.includes('manteau') && !w.objects.some(o => o.model === 'manteau');
      point('volets').enabled = !f.seuil;
      if (f.seuil && !occupe && !sorti && p.y < MUR + 16 && Math.abs(p.x - PORTE_X) < 24 && w.input.move.y < -.3) { sorti = true; w.audio.loop('vent', 'wind', { x: PORTE_X, y: MUR, gain: 1.4 }); w.audio.sfx('step_stone', { x: PORTE_X, y: MUR, gain: 1.2 }); laisser(); w.goto('dehors', 'porte'); }
    },
    onUse(_, id) {
      if (occupe || w.inEcho) return;
      if (PORTES.includes(id)) w.run(w.flags.seuil_fuite ? onOuvre() : frapper());
      else if (id === 'volets') { veutVolets = veutVolets ? 0 : 1; w.flags.seuil_volets = veutVolets; w.audio.sfx('shutter', S.volets!); w.camera.shake(1, .12); w.burst('dust', { x: S.volets!.x, y: MUR + 3, z: 60 }, 6); mere.tressaille(S.volets!.x, 66); aSauver = true; }
      else if (id === 'trophee') w.run(tomber()); else if (id === 'coffre') coffre();
    },
    onBell() { mere.cloche(); aSauver = true; },
    onSignal(_, at) { if (!occupe) mere.salue(at.x); },
    onPuppetEvent(_, id, ev) {
      const q = w.puppets.get(id), at = { x: q?.x ?? PORTE_X, y: MUR }, son = (s: Parameters<World['audio']['sfx']>[0], gain: number, rate = 1) => { w.audio.sfx(s, { ...at, gain, rate }); };
      if (ev === 'coup') { son('knock', .85, 1.18 + .05 * Math.sin(w.time * 9)); if (q?.echo) w.camera.shake(.5, .07); } else if (ev === 'toux') son('child_cough', .75); else if (ev === 'pas') son('step_wood', .6, 1.2);
      else if (ev === 'pousse') { son('step_wood', 1, .7); son('mother_breath', .8, 1.2); } else if (ev === 'loquet') son('chain', .6, 1.2); else if (ev === 'cri') son('mother_scream', 1.2);
    },
  };
}
