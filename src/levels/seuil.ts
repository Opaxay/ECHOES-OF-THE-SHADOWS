/**
 * LE SEUIL. Une maison, une porte, quelqu'un contre la porte. Aucun mot, aucun commentaire : ce sont les souvenirs qui retournent la scène.
 * Solutions et vérité du lieu : docs/SPOILERS.md §3. La mère elle-même est dans seuil.mere.ts, les souvenirs dans seuil.echos.ts.
 */
import type { DrawSprite, ItemId, MusicId, PlacedObject, Rect, RGB, Silence, Vec3 } from '../core/types';
import type { Held, Level, Script, World } from './api';
import { MODELS } from '../art/models/index';
import { voxelFrame } from '../art/voxsprite';
import { CONTACT } from '../puppets/contacts';
import { PUPPET_ANIMS, setAnim } from '../puppets/index';
import { courbe } from '../puppets/pose';
import { aPortee } from './bloque';
import { COURSE_VERROU, PORTE_X, chargerPieces, empreinte, renversee, type Pieces } from './seuil.dessins';
import { MERE_X, echos, joue, pendant, va } from './seuil.echos';
import { Mere, fige, type Vu } from './seuil.mere';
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
/** Les gonds de la porte, et la longueur de son battant, px. */
const GOND = { x: PLAN.porte.x1, y: MUR }, BATTANT = PLAN.porte.x1 - PLAN.porte.x0;
/** De l'instant où le corbeau tient le manteau à celui où il pousse sur ses pattes et l'arrache du sol, s (tools/chars/corbeau.ts). */
const PRISE = .8;
/** Entre leurs deux ombres couchées, px : elles se tiennent à bout de bras, et le jour passe entre elles. */
const ECART = 17;

interface Projete { o: PlacedObject; id: ItemId; x: number; z: number; h: number }

/** réserve de la musique du théâtre : elle met vingt secondes à lâcher */
const TIENT = 8;

export default function seuil(): Level {
  let w!: World, mere!: Mere, musique = '', taire = 0, compose = 0;
  /** volets : 0 ouverts, 1 fermés ; puis leur barre, 1 dans ses crochets */
  let volets = 0, veutVolets = 0, barre = 0;
  /** la porte, en degrés, et de combien de px son verrou est tiré ; celle du souvenir, qui n'est pas celle d'aujourd'hui */
  let porte = 0, verrou = 0, battant = 0;
  /** foyer du souvenir ; braises que sa fuite a réveillées ; jour sous la porte */
  let feu = 0, braises = 0, jour = 1, eclat = 0, seul = 0, prochain = 0, occupe = false, frappe = -1, encore = false, veille = 0, sorti = false, plainte = 6, aSauver = false, /** l'oiseau n'a pas encore ce qu'il vient chercher */ emballe = false;
  /** l'ombre regardée s'est-elle posée ? */
  let calme = 0, agite = 0, trace = { x: 0, h: 0, n: 0 }, dernier: Vu = { quoi: 'rien' }, passe = 0;
  let pieces: Pieces | null = null, montrees: Record<'volets' | 'ciel' | 'montant' | 'battant', DrawSprite> | null = null;
  const apportes = new Set<ItemId>();
  /** ce que la porte a renversé en s'ouvrant (uid), et combien de choses ont roulé à côté du manteau */
  const tombes = new Set<number>(); let tetes = 0;

  const silence = (q: Silence | null, retour = 0) => { w.audio.hush?.(q, retour); };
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
    if (barre <= 0 || veutVolets) volets += borne(veutVolets - volets, -dt / .35, dt / .35); barre = borne(barre + (veutVolets && volets >= 1 ? dt / .12 : -dt / .1), 0, 1);
    // dans le souvenir, la fenêtre est ouverte et la porte est close, quoi qu'on en ait fait ; au retour, les couleurs reviennent d'abord
    passe = borne(passe + (w.inEcho ? dt / .4 : -dt / 1.1), 0, 1); const clos = volets * (1 - passe), jourV = 1 - clos, jourP = Math.sqrt(Math.sin(porte * Math.PI / 180)) * (1 - passe), a = w.ambience, r = SEUIL.ambience;
    montrer(passe > .5);
    for (const id of LUMIERES_VOLETS) { const l = w.lights.find(q => q.id === id)!; l.intensity = SEUIL.lights.find(q => q.id === id)!.intensity * jourV; }
    a.shafts.forEach((s, i) => { s.strength = r.shafts[i]!.strength * jourV; });
    braises += borne(((mere.tapie || mere.attise) && mere.presence > 0 ? .45 : 0) - braises, -dt * .3, dt * .8);
    const penombre = 1 - .3 * clos + .5 * jourP; a.ambient = r.ambient.map(c => c * penombre) as RGB; a.ambientGround = r.ambientGround.map(c => c * penombre) as RGB;
    if (porte > 0) { a.sunChannel = 'g'; a.sunDir = SOLEIL_PORTE; a.sunColor = [2.1 * jourP, 1.2 * jourP, .56 * jourP]; } else a.sunColor = r.sunColor.map(c => c * jourV) as RGB;
    const sous = w.lights.find(q => q.id === 'sous_porte')!; sous.intensity = SEUIL.lights.find(q => q.id === 'sous_porte')!.intensity * jour * (1 - jourP);
    for (const [id, k] of [['foyer', Math.max(feu, braises)], ['jour', jourP], ['eclat', eclat]] as const) w.lights.find(q => q.id === id)!.intensity = k * ({ foyer: 1.15, jour: .9, eclat: 1.7 })[id];
  }
  function poser() {
    void chargerPieces()?.then(q => {
      const la = (frame: DrawSprite['frame']): DrawSprite => ({ frame, x: PLAN.porte.x0, y: MUR, mur: true, alpha: 0 });
      pieces = q; montrees = { volets: { ...q.volets_fermes }, ciel: la(q.ciel(false)), montant: la(q.montant), battant: la(q.verrou(0)) }; w.extraSprites.push(...Object.values(montrees)); montrer(passe > .5);
    });
  }
  /** Le battant et les volets sont peints tels qu'ils sont à l'instant ; le souvenir a les siens. */
  function montrer(souvenir: boolean) {
    if (!pieces || !montrees) return; const m = montrees, v = souvenir ? 0 : volets + barre, a = Math.round(souvenir ? battant : porte), k = souvenir ? 0 : Math.round(verrou);
    m.volets.alpha = v > 0 ? 1 : 0; m.volets.frame = v < 2 ? pieces.volets(v) : pieces.volets_fermes.frame;
    m.ciel.alpha = m.montant.alpha = a > 0 ? 1 : 0; m.ciel.frame = pieces.ciel(souvenir); m.battant.alpha = a > 0 || k > 0 ? 1 : 0; m.battant.frame = a > 0 ? pieces.battant(a) : pieces.verrou(k);
  }
  /** Contre le battant grand ouvert, on bute. */
  const arret = () => { w.setBlock('battant', { kind: 'box', x0: GOND.x - 1, x1: GOND.x + 5, y0: MUR, y1: MUR + BATTANT, z0: 0, z1: 1, noSupport: true }, true); };
  /** Le battant heurte ce qui est debout derrière la porte : ça bascule, et finit par terre hors de son chemin et hors du jour. Le manteau d'abord ; ce qui lui faisait une tête roule devant lui. Son ombre était sur le bois : elle n'y est plus. */
  function* renverser(o: PlacedObject, la: { x: number; y: number }): Script {
    const de = { ...o.pos }, f0 = MODELS[o.model], rond = o.model === 'balle', haut = de.z, sol = !rond && f0 ? voxelFrame(f0, o.yaw, o.flip) : null, demi = rond ? 0 : 11, T = rond ? 1 : .62; o.castsShadow = false; let coups = 0, z = haut, vz = 0, t = 0;
    const d: DrawSprite | null = sol && { frame: sol, x: de.x, y: de.y, z: de.z }; if (d) { o.visible = false; w.extraSprites.push(d); } w.audio.sfx('item_flip', { ...de, of: o.model as ItemId, gain: .7 });
    while (t < T || z > 0) {
      t += PAS; const k = Math.min(1, t / T), e = 1 - (1 - k) ** 2, x = de.x + (la.x - demi - de.x) * e, y = de.y + (la.y - de.y) * e; vz -= 340 * PAS; z += vz * PAS;
      if (z <= 0) { z = 0; if (vz < -60 && coups < 3) { coups++; w.audio.sfx('item_drop', { x, y, of: o.model as ItemId, on: 'wood', gain: .8 / coups }); vz *= -.4; } else vz = 0; }
      if (d) { d.frame = renversee(sol!, Math.round(84 * k * k / 6) * 6); d.x = Math.round(x); d.y = Math.round(y); d.z = z; } else { o.pos = { x, y, z }; o.yaw = Math.floor(t * 14 * (1 - k * k * .6)) & 15; } yield 0;
    }
    if (d) { w.extraSprites.splice(w.extraSprites.indexOf(d), 1); o.visible = true; o.flip = 2; o.yaw = 0; w.audio.sfx('item_drop', { ...la, of: o.model as ItemId, on: 'wood' }); } o.pos = { ...la, z: 0 }; w.burst('dust', { ...la, z: 1 }, 5);
  }
  function balayer() {
    const pris = (q: { x: number; y: number }, demi: number) => { const d = Math.hypot(q.x - GOND.x, q.y - GOND.y), a = (porte * Math.PI / 180) + demi / Math.max(d, demi); if (d > BATTANT + demi / 2 || q.x > GOND.x + 6 || Math.atan2(q.y - GOND.y, GOND.x - q.x) > a) return false; q.x = GOND.x - d * Math.cos(a); q.y = GOND.y + d * Math.sin(a); return true; };
    for (const o of w.objects) if (TAILLE[o.model as ItemId] && !tombes.has(o.uid) && pris({ ...o.pos }, 6)) { const la = o.model === 'manteau' ? { x: 727, y: 211 } : { x: tetes ? 721 - 13 * tetes : 746, y: 222 + 3 * tetes++ }; tombes.add(o.uid); w.run(renverser(o, la)); }
    if (!w.lantern.carried) pris(w.lantern.pos, 5);
  }
  /** La porte cède. `tire` : ce que des mains lui font faire d'abord, s et degrés ; ensuite son poids l'emmène jusqu'au mur, et le jour entre avec elle. */
  function* ouvrir(tire: readonly (readonly [t: number, deg: number])[], fin: number): Script {
    const angle = courbe([...tire, [fin, 90]], fin); silence(null); w.audio.sfx('door_open', { x: PORTE_X, y: MUR }); w.input.rumble(.3, .1, 260); w.burst('dust', { x: PORTE_X, y: MUR + 8, z: 20 }, 16); w.audio.loop('vent', 'wind', { x: PORTE_X, y: MUR, gain: .5 });
    yield* pendant(fin, k => { porte = Math.max(porte, angle(k * fin)); balayer(); }); arret();
  }

  // ───── gestes du héros ─────
  function* frapper(): Script {
    const p = w.player; occupe = true; p.frozen = true; p.facing = 'n'; let ouvre = false;
    // deux appuis rapides font deux coups : celui qu'on demande pendant le geste n'est pas perdu
    do { const suite = encore; encore = false; frappe = w.time; p.anim = null; if (suite) yield 0; p.anim = 'knock'; yield .13; w.audio.sfx('knock', { x: PORTE_X + 8, y: MUR, gain: .95, rate: 1.12 }); w.camera.shake(.7, .08); ouvre = mere.frappe(); yield suite ? .27 : .34; } while (encore && !ouvre);
    p.anim = null; p.frozen = false; occupe = encore = false; frappe = -1; if (ouvre) yield* elleOuvre();
  }
  /** Tourné vers la fenêtre, les bras levés jusqu'aux vantaux : ils bougent quand ses mains y sont. */
  function* auxVolets(): Script {
    const p = w.player, v = S.volets!; occupe = p.frozen = true; p.facing = 'n'; if (!w.held) p.anim = 'roue_prend'; yield .3;
    veutVolets = veutVolets ? 0 : 1; w.flags.seuil_volets = veutVolets; w.audio.sfx('shutter', v); w.camera.shake(1, .12); w.burst('dust', { x: v.x, y: MUR + 3, z: 60 }, 6); mere.tressaille(v.x, 66); aSauver = true;
    yield .46; if (p.anim) { p.anim = 'roue_lache'; yield .36; } p.anim = null; occupe = p.frozen = false;
  }
  function* tomber(): Script {
    const o = w.objects.find(q => q.model === 'bois_cerf'); if (!o) return; point('trophee').enabled = false; w.flags.seuil_bois = 1; const de = { ...o.pos }, a = { x: 500, y: 190 }; w.audio.sfx('item_take', { ...a, rate: .8 });
    // un clou d'abord : il pend de travers, balance, et l'autre lâche
    yield* pendant(.62, k => { const u = Math.min(1, k * 4); o.yaw = k < .16 ? 0 : k < .5 ? 2 : k < .78 ? 1 : 2; o.pos = { x: de.x - 2 * u, y: de.y + 1, z: de.z - 5 * u * u }; });
    // puis tout son poids : il tourne en tombant, tape du bois, se couche au deuxième rebond
    const d = { ...o.pos }; let vz = 0, z = d.z, t = 0, coups = 0; const T = Math.sqrt(2 * z / 340) + .5;
    while (coups < 3) {
      t += PAS; vz -= 340 * PAS; z += vz * PAS; const k = Math.min(1, t / T);
      if (z <= 0) { z = 0; coups++; const f = coups === 1 ? 1 : .35 / coups; w.audio.sfx('item_put', { ...a, gain: 1.3 * f, rate: .7 + .1 * coups }); if (coups === 1) { w.audio.sfx('knock', { ...a, gain: .4, rate: .7 }); w.burst('dust', { ...o.pos, z: 1 }, 10); w.camera.shake(1.6, .15); mere.tressaille(S.bois_cerf!.x, 20); } vz *= coups === 1 ? -.32 : -.45; }
      o.yaw = coups > 1 ? 1 : coups ? 3 : 2 + Math.floor(3.4 * Math.min(1, 1 - z / d.z)); o.pos = { x: d.x + (a.x - d.x) * k, y: d.y + (a.y - d.y) * k, z }; yield 0;
    }
    w.removeObject(o.uid); w.addObject('bois_cerf', { ...a, z: 0 }, 1);
  }
  /** Le petit tas de la niche, sous sa seule lumière juste. Un cri, au loin, une fois ; personne n'en dit rien. */
  function guetter(dt: number) {
    const l = w.allLights().find(q => q.id === 'lanterne'), t = S.tas_niche!;
    if (w.flags.seuil_tas || !l || Math.hypot(l.pos.x - t.x - 24, l.pos.y - t.y - 36) > 12 || !w.findShape('pere_enfant', 'niche', { x: 382, y: 58, w: 32, h: 40 })) { veille = 0; return; }
    if ((veille += dt) < 1.4) return; w.flags.seuil_tas = 1; w.audio.sfx('crow', { x: S.volets!.x, y: -160, gain: .35, rate: .92 });
  }
  /** Où ira ce qui tombe du manteau : loin de l'oiseau et de son vol, hors du pas de la porte. Noté tout de suite, pour qu'une partie reprise l'y retrouve. */
  function ouTombe(o: PlacedObject, at: { x: number; y: number }, devant: number) {
    const l = w.lantern, la = w.clearSpot({ x: at.x + 24, y: at.y + devant }, 7, [{ ...w.player.pos, r: 10 }, { x: PORTE_X, y: MUR + 20, r: 20 }, ...(l.carried ? [] : [{ ...l.pos, r: 5 }])]);
    Object.assign(w.flags, { seuil_tete: OBJETS.indexOf(o.model as ItemId) + 1, seuil_tete_x: la.x, seuil_tete_y: la.y, seuil_tete_a: 0 }); return la;
  }
  /** De tout son poids, d'où elle est, lancée à `vz` px/s : elle retombe, rebondit une fois, roule un peu et se pose. Ensuite, plus personne n'y touche. */
  function* choir(o: PlacedObject, la: { x: number; y: number }, vz = 0): Script {
    const de = { ...o.pos }, rond = o.model === 'balle', haut = !rond && o.flip !== 2 && de.z > 6, a0 = haut ? 0 : o.yaw, G = 340, T1 = (vz + Math.sqrt(vz * vz + 2 * G * de.z)) / G, v = .4 * (G * T1 - vz), T2 = 2 * v / G, T3 = rond ? .8 : .5, T = T1 + T2 + T3, D = T1 + T2 + T3 / 2, d = Math.hypot(la.x - de.x, la.y - de.y);
    const son = (id: 'item_drop' | 'item_rotate' | 'item_put', gain: number, rate = 1) => { w.audio.sfx(id, { x: o.pos.x, y: o.pos.y, of: o.model as ItemId, on: 'wood', gain, rate }); }, f0 = MODELS[o.model], droit = haut && f0 ? voxelFrame(f0, o.yaw, o.flip) : null, chute: DrawSprite | null = droit && { frame: droit, ...de, corps: o.uid };
    let coups = 0; if (chute) { o.visible = false; w.extraSprites.push(chute); }
    for (let t = 0; t < T; t += PAS) {
      const r = Math.max(0, t - T1 - T2), k = (Math.min(t, T1 + T2) + r - r * r / (2 * T3)) / D, z = t < T1 ? de.z + vz * t - G * t * t / 2 : t < T1 + T2 ? v * (t - T1) - G * (t - T1) ** 2 / 2 : 0; o.pos = { x: de.x + (la.x - de.x) * k, y: de.y + (la.y - de.y) * k, z: Math.max(0, z) };
      if (coups === 0 && t >= T1) { coups = 1; if (chute) { w.extraSprites.splice(w.extraSprites.indexOf(chute), 1); o.visible = true; o.flip = 2; } son('item_drop', 1); w.burst('dust', { ...o.pos, z: 1 }, 6); } else if (coups === 1 && t >= T1 + T2) { coups = 2; son('item_drop', .4, 1.1); w.burst('dust', { ...o.pos, z: 1 }, 2); if (!rond) son('item_rotate', .3); }
      // en l'air elle tourne ; le choc renvoie ses bois dans l'autre sens, elle dépasse sa place et y revient
      if (chute && !coups) { const u = (t / T1) ** 2; chute.frame = renversee(droit!, Math.round(84 * u / 6) * 6); chute.x = Math.round(o.pos.x - 11 * u); chute.y = Math.round(o.pos.y); chute.z = z; }
      else o.yaw = (rond ? Math.floor(d * k / 3.2) : a0 + (t < T1 * .5 ? 0 : t < T1 ? -1 : t < T1 + T2 + T3 * .25 ? 0 : t < T1 + T2 + T3 * .75 ? 1 : 0)) & 15; yield 0;
    }
    o.pos = { ...la, z: 0 }; if (!rond) son('item_put', .3, 1.1); w.flags.seuil_tete_a = o.yaw; emballe = false;
  }
  /** Couché contre le manteau, il y tient par un bois : traîné quand l'oiseau le ramasse, arraché du sol quand il pousse pour s'envoler, puis lâché en l'air. */
  function* accroche(o: PlacedObject, at: Vec3, la: { x: number; y: number }): Script {
    const a = { ...o.pos }, b = { x: at.x + 9, y: at.y + 7 }, rond = o.model === 'balle', a0 = o.yaw; yield .12; w.audio.sfx('item_rotate', { ...a, of: o.model as ItemId, gain: .35, rate: .8 });
    yield* pendant(.5, k => { const e = k * k * (3 - 2 * k); o.pos = { x: a.x + (b.x - a.x) * e, y: a.y + (b.y - a.y) * e, z: at.z }; if (!rond) o.yaw = (a0 + (k < .5 ? 0 : 1)) & 15; }); yield PRISE - .62;
    yield* pendant(.32, k => { o.pos = { x: b.x, y: b.y, z: at.z + 11 * k * k }; if (!rond && k > .6) o.yaw = (a0 + 2) & 15; }); w.audio.sfx('cape', { ...b, gain: .45, rate: 1.2 }); yield* choir(o, la, 30);
  }
  /** L'oiseau part avec le manteau, et lui seul. Ce qui lui faisait une tête en tombe, et reste par terre. S'il n'y a pas de manteau, il prend ce qui dépasse du sac. */
  function* paquet(): Script {
    const p = w.player, par_terre = w.objects.find(q => q.model === 'manteau'), id: ItemId | null = par_terre || p.bag.includes('manteau') ? 'manteau' : p.bag.find(b => b) ?? null; if (!id) return;
    const o = par_terre ?? w.addObject(id, { x: p.pos.x, y: p.pos.y + 1, z: 12 }), at = par_terre ? { ...o.pos } : { x: p.pos.x + 26, y: p.pos.y + 8, z: 0 };
    if (!par_terre) { w.audio.sfx('bag_open', { ...p.pos, gain: .8 }); const de = { ...o.pos }; w.run((function* (): Script { yield* pendant(.45, k => { o.pos = { x: de.x + (at.x - de.x) * k, y: de.y + (at.y - de.y) * k, z: 12 * (1 - k) + 26 * k * (1 - k) }; }); w.audio.sfx('item_drop', { ...at, of: id, on: 'wood' }); w.burst('dust', { ...at, z: 1 }, 4); })()); }
    // ce qui lui faisait une tête : posé dessus, ou couché contre lui depuis que la porte l'a renversé. Une seule chose s'y prend ; le reste ne bouge pas
    const loin = (q: PlacedObject) => Math.hypot(q.pos.x - at.x, q.pos.y - at.y), couche = o.flip !== 0, tete = par_terre && w.objects.filter(q => q !== o && TAILLE[q.model as ItemId] && (couche ? loin(q) < 23 : loin(q) < 15 && q.pos.z - at.z > 6)).sort((a, b) => b.pos.z - a.pos.z || loin(a) - loin(b))[0];
    const la = tete ? ouTombe(tete, at, couche ? 7 : 22) : at; emballe = true; if (id === 'manteau') w.flags.seuil_paquet = 1;
    // il se tient à gauche, du côté libre, pas contre le battant
    w.crow(at, { z: at.z, carrying: id, ...(par_terre ? { facing: 1 } : {}), seconds: .3, take: quand => {
      // debout, le manteau bascule vers lui : ce qui était dessus tombe de l'autre côté
      if (quand === 'mord' && tete && !couche) w.run((function* (): Script { yield .8; yield* choir(tete, la); })());
      if (quand !== 'prise') return; if (tete && couche) w.run(accroche(tete, at, la)); if (!tete) emballe = false;
      if (id !== 'manteau') { w.removeObject(o.uid); w.audio.sfx('item_take', { ...at, gain: .5 }); } if (porte > 60) w.crow({ x: PORTE_X + 2, y: MUR + 1 }, { z: 26, carrying: id, vanish: true }); // la porte est ouverte : il sort par là
    } });
    yield 1; yield () => !w.crowAlive; emballe = false;
  }
  /** Ce qui reste par terre ici y sera encore la prochaine fois qu'il poussera cette porte (src/levels/foyer.dedans.ts). */
  const laisser = () => { for (const o of w.objects) { const i = OBJETS.indexOf(o.model as ItemId); if (i >= 0) w.trace('reste_seuil', [i, o.pos.x, o.pos.y, o.pos.z, o.yaw, o.flip]); } };
  /** Le vieux coffre : le manteau de l'hiver suivant. Il n'a jamais servi. */
  function* coffre(): Script {
    const p = w.player, c = S.coffre!, bord = PLAN.coffre.z; occupe = p.frozen = true; w.flags.seuil_coffre = 1; w.audio.sfx('gate', { ...c, gain: .35, rate: 1.5 }); w.burst('dust', { ...c, z: bord + 2 }, 12); apportes.add('manteau');
    // les bras au fond, puis il le tire à lui en se redressant : l'étoffe suit ses mains, passe le bord et y reste pendue
    const y1 = PLAN.coffre.y1 - 2; if (p.pos.y > PLAN.coffre.y1) { p.facing = 'n'; yield* aPortee(w, c.x + 1, PLAN.coffre.y1 + 4, 'pick', .22); } else { p.anim = 'pick'; yield .22; } const o = w.addObject('manteau', { x: c.x, y: y1 - 7, z: -9 }, 1, 2, { pickable: false }); w.audio.sfx('item_take', { ...c, of: 'manteau' });
    const h = courbe([[0, -9], [.14, -8], [.38, bord + 2], [.44, bord + 2], [.52, bord, 'choc']], .52); yield* pendant(.52, k => { o.pos = { x: c.x, y: y1 - 7 + 7 * k, z: h(k * .52) }; o.yaw = k < .6 ? 1 : 0; });
    w.removeObject(o.uid); w.addObject('manteau', { x: c.x, y: y1, z: bord }, 0, 2); w.audio.sfx('item_put', { ...c, gain: .5 }); yield .1; p.anim = null; occupe = p.frozen = false;
  }

  // ───── elle ouvre ─────
  /** Il va jusqu'à un point au pas de quelqu'un que personne ne presse, tourné vers là où il va. */
  function* aller(a: { x: number; y: number }, v = 50): Script {
    const p = w.player, de = { ...p.pos }, dx = a.x - de.x, dy = a.y - de.y, d = Math.hypot(dx, dy); if (d < 2) return;
    p.facing = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'e' : 'w') : dy > 0 ? 's' : 'n'; p.anim = 'walk'; yield* marcher(a, v); p.anim = null;
  }
  /** Le chemin seul : départ et arrêt en douceur, sans toucher à son regard. */
  function* marcher(a: { x: number; y: number }, v: number): Script { const p = w.player, de = { ...p.pos }, d = Math.hypot(a.x - de.x, a.y - de.y), T = d / v + .22; yield* pendant(T, k => { const t = k * T, e = .22, s = v * (t < e ? t * t / (2 * e) : t > T - e ? T - e - (T - t) ** 2 / (2 * e) : t - e / 2) / d; p.pos.x = de.x + (a.x - de.x) * s; p.pos.y = de.y + (a.y - de.y) * s; }); }
  /** Le héros s'efface : ce qui va passer par cette porte n'est pas pour lui. */
  function* ecart(): Script {
    const p = w.player, gauche = p.pos.x < PORTE_X; yield 1; p.facing = 's'; yield .16; yield* aller(gauche ? { x: 640, y: 188 } : { x: 760, y: 204 }); yield .2; p.facing = 'n'; yield .7; p.facing = gauche ? 'e' : 'w';
    // la porte cède : le jour lui prend les yeux ; puis il revient voir, d'un pas
    yield () => porte > 20; yield .25; p.facing = 's'; yield 1.7; p.facing = gauche ? 'e' : 'w'; yield 2.2; yield* aller({ x: p.pos.x + (gauche ? 9 : -9), y: p.pos.y + 3 }, 26);
  }
  /** Leurs ombres sont couchées devant lui : il baisse les yeux vers elles, les suit jusqu'à la porte, et regarde encore un peu dehors. */
  function* suivre(): Script {
    const p = w.player, vers = p.pos.x < PORTE_X ? 'e' : 'w'; yield .8; p.facing = 's'; yield 4.6; p.facing = vers; yield 3; p.facing = 'n'; yield .5; p.anim = 'look_up'; p.animSpeed = .6; yield 1.5; p.animSpeed = 0; yield () => !!w.crowAt || !occupe; if (!occupe) return; yield .7;
    p.animSpeed = -.8; yield 1.1; p.animSpeed = 1; p.anim = null; p.facing = vers;
  }
  function* elleOuvre(): Script {
    const p = w.player, m = mere.p, vu = dernier, ex = vu.quoi === 'enfant' ? vu.x : PORTE_X + 8, eh = vu.quoi === 'enfant' ? vu.h : 33;
    occupe = true; p.frozen = true; mere.mener(); silence({ depth: .5, fade: 1.6, keep: ['corps', 'knock', 'choice_low', 'mother_breath', 'chain'] }); jouer('silence', 7); w.camera.focus = { x: 700, y: 176 }; for (const id of PORTES) point(id).enabled = false; point('volets').enabled = false;
    // le troisième coup : elle ne respire plus
    fige(m); m.eyes = 1; m.lookAt = { x: PORTE_X + 11, z: 17 }; yield 2.4;
    w.weigh(.4); w.flags.seuil = 1; m.lookAt = { x: ex, z: eh - 8 }; yield 2.2; w.setBelief('lui', 1, lisiere(ex, eh), false, { reelle: true }); yield 2.4; w.audio.sfx('mother_breath', { x: m.x, y: MUR, gain: 1, rate: .8 }); yield .9;
    // ses mains vont au loquet sans qu'elle les regarde
    m.lookAt = undefined; mere.touche = false; const x0 = m.x; joue(m, 'ouvre_porte'); let fait = 0; w.run(pendant(1.2, k => { const d = (MERE_X - x0) * k * k * (3 - 2 * k); m.x += d - fait; fait = d; })); w.run(ecart());
    // le fer puis le bois vont où vont ses mains, pas l'inverse
    const T = CONTACT.ouvreMere, pousse = courbe([[0, 0], [T.pousse, .5], [T.verrou, COURSE_VERROU, 'choc'], [T.verrou + .1, COURSE_VERROU]], T.cede); w.run(pendant(T.cede, () => { verrou = pousse(Math.min(m.animTime, T.cede)); porte = Math.max(porte, 3 * borne((m.animTime - T.tire - .2) / (T.cede - T.tire - .2), 0, 1) ** 2); })); yield () => m.animTime >= T.cede;
    w.setBelief('lui', 0, lisiere(ex, eh)); w.run(ouvrir([[0, 3], [.25, 9], [1.15, 72]], 1.7));
    // personne. Un seuil vide, et au sol, une ombre d'enfant debout dans le jour.
    const objets = w.objects.filter(o => o.castsShadow && Math.abs(o.pos.x - PORTE_X) < 40 && o.pos.y < 226), base = { x: ex + 2, y: MUR + 12 }, e = w.puppet('enfant', { kind: 'enfant', x: base.x, screenId: 'mur', anim: 'debout', facing: -1, alpha: 0, floor: { y: base.y, dx: -38, dy: 118, nord: MUR } });
    w.run(pendant(1.6, k => { e.alpha = k; })); yield 2.2; for (const o of objets) o.castsShadow = false; yield 2.6;
    e.lookAt = { x: base.x - 16, z: 46 }; yield 1.6; w.audio.sfx('mother_sob', { x: m.x, y: MUR, gain: .8 });
    // elle fait un pas vers lui, et le jour couche son ombre : celle du mur se défait dans la lumière pendant que l'autre part de ses pieds et s'allonge
    yield* va(m, PLAN.porte.x0 - 13); joue(m, 'debout'); m.lookAt = { x: base.x, z: 4 }; yield .5;
    const g = w.puppet('mere_sol', { kind: 'mere', x: m.x, screenId: 'mur', anim: 'debout', facing: 1, alpha: 0, forme: 2, floor: { y: MUR + 2, dx: 0, dy: 2, nord: MUR } }); mere.presence = 0; m.alpha = 1; jouer('ciel', 7);
    yield* pendant(1.7, k => { const c = k * k * (3 - 2 * k), f = g.floor!; m.alpha = 1 - borne((k * 1.7 - .2) / .45, 0, 1); f.dx = -67 * c; f.dy = 2 + 204 * c; g.alpha = Math.min(1, 4 * k); }); w.removePuppet('mere');
    g.lookAt = { x: e.x, z: 28 }; yield .4; const y0 = g.floor!.y; w.run(pendant(1, k => { g.floor!.y = y0 + (base.y - y0) * k * k * (3 - 2 * k); })); yield* va(g, base.x - ECART); joue(g, 'debout'); yield 1.5;
    e.lookAt = undefined; g.lookAt = undefined; e.facing = 1; joue(g, 'prend_main'); joue(e, 'donne_main'); e.fil = 200; w.run(suivre()); w.audio.sfx('child_laugh', { x: e.x, y: MUR, gain: .3, rate: .92 }); yield 2.9;
    // ils sortent. Leurs ombres les suivent, et la lumière reste vide derrière eux.
    joue(g, 'marche_main'); joue(e, 'marche_main'); w.camera.focus = { x: 706, y: 170 }; const bout = MUR - 206; let v = 0, venu = false; while (g.floor!.y > bout) { if (!venu && g.floor!.y < MUR - 150) { venu = true; w.run(paquet()); } v = Math.min(27, v + 11 * PAS); const reste = borne((g.floor!.y - bout) / 20, 0, 1); for (const q of [g, e]) { q.allure = v / PUPPET_ANIMS[q.kind].marche_main!.vitesse!; q.floor!.y -= v * PAS; q.x += v * PAS * PENTE; q.alpha = reste; } yield 0; } // le dernier bout de leurs têtes s'éteint : il n'en traîne rien sur la pierre
    w.removePuppet('mere_sol'); w.removePuppet('enfant'); w.removePuppet('mere'); yield 1.7; yield () => !emballe; yield .5;
    finir();
  }
  /** Il passe la porte pour de bon : la nuit de l'image tombe sur quelqu'un qui marche encore. */
  function* franchir(): Script { const p = w.player, y = p.pos.y - MUR - 1; w.room.solids = []; p.facing = 'n'; p.anim = 'walk'; yield* pendant(1, k => { p.pos.y = MUR + 1 + y * (1 - 1.7 * k + .7 * k * k); p.pos.x += (PORTE_X - p.pos.x) * .03; }); }
  /** Le seuil est libre ; le reste appartient au joueur. */
  function finir() { const p = w.player; w.camera.focus = null; p.anim = null; p.animSpeed = 1; p.frozen = false; occupe = false; sorti = false; point('trophee').enabled = false; w.unload(true); w.checkpoint('ouverte'); }
  const lisiere = (x: number, h: number): Rect => ({ x: x - 13, y: 0, w: 26, h: h + 3 });

  // ───── elle s'enfuit ─────
  function* elleFuit(): Script {
    const p = w.player; occupe = true; p.frozen = true; mere.mener(); w.audio.tension(1); jouer('silence', .1); w.camera.focus = { x: 640, y: 170 }; w.flags.seuil_fuite = 1; w.weigh(-.4); w.input.rumble(.8, .5, 300); w.camera.shake(5, .5);
    yield* mere.fuir(); w.run(paquet()); w.audio.tension(0); w.camera.focus = { x: 560, y: 176 }; yield 2.2; w.audio.sfx('mother_sob', { ...S.mere_atre!, gain: .5 }); yield 1.4;
    w.camera.focus = null; p.frozen = false; occupe = false; point('trophee').enabled = false; w.unload(true); w.checkpoint('fuite');
  }
  /** Personne ne tient plus la porte. */
  function* onOuvre(): Script {
    const p = w.player, m = mere.p; occupe = true; p.frozen = true; for (const id of PORTES) point(id).enabled = false; point('volets').enabled = false; w.flags.seuil = -1; w.camera.focus = { x: 630, y: 176 };
    const x0 = w.lantern.carried ? 710 : 698; yield* aller({ x: x0, y: 158 }); p.facing = 'n'; yield .1;
    // il lève jusqu'à la poignée la main que la lanterne laisse libre, et c'est son poids qui tire la barre
    p.anim = 'roue_prend'; yield .38; w.audio.sfx('chain', { x: PORTE_X, y: MUR, gain: .5 }); yield* pendant(.4, k => { verrou = COURSE_VERROU * k * k; p.pos.x = x0 + 6 * k * k; }); yield .17; p.anim = 'roue_lache'; joue(m, 'tend_vers_lui'); m.dread = .2; m.eyes = 1; yield .6; p.anim = null; yield .5;
    // il recule avec la porte, puis il la laisse aller
    w.run(ouvrir([[0, 0], [.35, 3], [1.05, 34]], 2)); w.run((function* (): Script { yield .2; p.anim = 'walk'; yield* marcher({ x: 698, y: 204 }, 46); p.anim = null; })()); w.run(pendant(1.5, k => { eclat = k * k; })); yield .5;
    // elle a cru que c'était lui. Elle a tendu la main.
    yield 2.1; setAnim(m, 'se_consume', { fondu: .28 }); m.dread = 1; w.audio.sfx('mother_scream', { ...S.mere_atre!, gain: .75, rate: .86 }); w.camera.shake(3, .4); yield .5;
    const at = { x: m.x, y: PLAN.atre.avant - 2, z: 16 }, reste = empreinte(m); w.burst('ash', at, 26); w.burst('ember', at, 18); w.audio.sfx('brazier_out', { ...S.mere_atre!, gain: 1.2, rate: .7 }); if (reste) { reste.alpha = 0; w.extraSprites.push(reste); }
    yield* pendant(.6, k => { m.alpha = 1 - k; if (reste) reste.alpha = k; }); w.removePuppet('mere'); mere.presence = 0; w.burst('ash', at, 12);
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
      const chue = OBJETS[(f.seuil_tete ?? 0) - 1]; if (chue) w.addObject(chue, { x: f.seuil_tete_x!, y: f.seuil_tete_y!, z: 0 }, f.seuil_tete_a ?? 0, chue === 'balle' ? 0 : 2); // tombée du manteau, elle est restée là
      if (!a('pot') && chue !== 'pot') w.addObject('pot', { ...S.pot!, z: HAUTEURS.pot }, 5);
      if (!a('bois_cerf') && chue !== 'bois_cerf') { if (f.seuil_bois) w.addObject('bois_cerf', { x: 500, y: 190, z: 0 }, 1); else w.addObject('bois_cerf', { ...S.bois_cerf!, z: HAUTEURS.bois_cerf }, 0, 0, { pickable: false }); }
      w.addObject('patere', { ...S.patere!, z: 0 }); w.addObject('panier', { ...S.panier!, z: 0 }); w.addObject('tas_niche', { ...S.tas_niche!, z: PLAN.niche.z0 }, 0, 0, { pickable: false });
      w.lights.push({ id: 'foyer', pos: { x: 516, y: 160, z: 12 }, radius: 150, color: [1.15, .6, .24], intensity: 0, flicker: .6, castsShadow: false }, { id: 'jour', pos: { x: PORTE_X, y: MUR + 22, z: 26 }, radius: 190, color: [1.2, .72, .36], intensity: 0, flicker: .03, castsShadow: false }, { id: 'eclat', pos: { x: 556, y: 184, z: 26 }, radius: 100, color: [1.3, .8, .42], intensity: 0, flicker: .1, castsShadow: false });
      mere = new Mere(w);
      w.hotspots.push({ id: 'porte', x: PORTE_X - 8, y: MUR + 7, r: 34, enabled: true, hint: true }, { id: 'porte_e', x: PORTE_X + 16, y: MUR + 7, r: 34, enabled: true, hint: true }, { id: 'volets', x: S.volets!.x, y: S.volets!.y - 4, r: 34, enabled: true, hint: true }, { id: 'trophee', x: 516, y: 174, r: 36, enabled: !f.seuil_bois && !a('bois_cerf') && !f.seuil && !f.seuil_fuite }, { id: 'coffre', x: S.coffre!.x, y: PLAN.coffre.y1 + 2, r: 34, enabled: false });
      veutVolets = volets = barre = f.seuil_volets || f.seuil ? 1 : 0;
      poser();
      w.audio.loop('vent', 'wind', { x: PORTE_X, y: MUR, gain: .2 }); prochain = 0;
      if (f.seuil) { mere.mener(); mere.presence = 0; w.removePuppet('mere'); porte = 90; arret(); for (const id of [...PORTES, 'volets']) point(id).enabled = false; if (f.seuil < 0) { mere.terrer(); joue(mere.p, 'se_consume', .5); const r = empreinte(mere.p); if (r) w.extraSprites.push(r); } jouer(f.seuil > 0 ? 'ciel' : 'silence', 3); }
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
      if (f.seuil && !occupe && !sorti && p.y < MUR + 27 && Math.abs(p.x - PORTE_X) < 24 && w.input.move.y < -.3 && !w.retient()) { sorti = true; w.audio.loop('vent', 'wind', { x: PORTE_X, y: MUR, gain: 1.4 }); w.audio.sfx('step_stone', { x: PORTE_X, y: MUR, gain: 1.2 }); laisser(); w.goto('dehors', 'porte'); w.run(franchir()); }
    },
    onUse(_, id) {
      if (occupe || w.inEcho) return;
      if (PORTES.includes(id)) w.run(w.flags.seuil_fuite ? onOuvre() : frapper());
      else if (id === 'volets') w.run(auxVolets());
      else if (id === 'trophee') w.run(tomber()); else if (id === 'coffre') w.run(coffre());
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
