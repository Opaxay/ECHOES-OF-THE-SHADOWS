/**
 * LES TOITS. Une rue entière aux fenêtres, une échelle contre le soleil, un drap.
 * Solution et vérité du lieu : docs/SPOILERS_HISTOIRE.md, épisode 2, lieu 1. Cotes : toits.room.ts.
 */
import type { DrawSprite, Puppet, RGB, Rect, Screen, Vec2 } from '../core/types';
import { hang } from '../art/drap';
import { ERASE, frontLight } from '../world/soleil';
import type { Level, Script, World } from './api';
import { Foule } from './foule';
import { sortirAvecElle } from './oubli';
import { pendant } from './seuil.echos';
import { BASCULE, CAGE, COQS, GIROUETTE, OMBRES, etendue, fentes, fil } from './toits.dessins';
import { echo } from './toits.echos';
import { BAIES, CORDES, PLAN, TOITS, basCamera, bord, type Baie, type Corde } from './toits.room';

const P = PLAN, HAUT = P.coursive.z;
/** Où le drap se tend : la corde du passage, puis les trois du toit. */
const TENDU: readonly { y: number; x0: number; x1: number; z0: number; z1: number }[] = [P.corde0, ...CORDES.map(c => c.drap)];
/** Qui se tient à chaque fenêtre, dans l'ordre de BAIES. */
const GENS = [0, 3, 5, 6, 2, 8, 7, 1, 4];
/** Part de la rue qui peut encore nous voir sans que cela compte : trois personnes sur neuf, trop loin sur le côté. */
const PRESQUE = .34;
/** Rythme d'une rue qui se laisse convaincre, s : elle nous perd, elle y croit ; et le temps d'un pas de côté qu'elle nous pardonne. Caché, on doit la voir venir tout de suite : une attente muette passe pour un refus. */
const RUE = { cherche: .35, croit: .8, pardon: .45 };
/** Une échelle ne tient que posée en bas ET appuyée en haut. Sous la première corde rien ne la porte : elle tombe. Sous la dernière elle s'arrête bien avant le bout scié : elle bascule. Chute en px/s², balancement puis bascule en s, puis s avant que la rue s'y laisse reprendre. */
const CHUTE = { g: 260, hesite: .75, bascule: .5, repos: 3.6 };
/** Part de l'échelle que notre lanterne peut manger sur le drap avant que personne n'y croie plus. */
const RONGE = .12;
/** Le tas de bûches, sous le bout de la coursive : là où la main le touche. */
const BUCHES = { x: 676, y: 385 } as const;
const borne = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
const corps = (s: { y: number; x0: number; x1: number }): Vec2[] => [{ x: s.x0, y: s.y - 3 }, { x: s.x1, y: s.y - 3 }, { x: s.x1, y: s.y + 2 }, { x: s.x0, y: s.y + 2 }];

/** Ce qu'on demande au coeur sans passer par l'API des lieux. */
interface Coeur { hero: { grabLadder(m: Vec2): boolean } }

export default function toits(): Level {
  const salle = { ...TOITS, solids: [...TOITS.solids] };
  let w!: World, rue!: Foule, t = 0, nuit = 0, bas = 270;
  /** corde où pend le drap, -1 : dans le sac ou par terre */
  let ou = -1, toile: DrawSprite | null = null, mur: Vec2[] | null = null;
  /** croyance de la rue */
  let perdu = 0, vuDepuis = 0, foi = 0, lache = 0, cru = false, rentres = 0, murmure = 0, salue = -9;
  /** la main sur l'ombre : ce qu'il en reste de frisson, depuis quand il s'y appuie, et l'heure du dernier son de chaque sorte */
  let frisson = 0, pousse = 0, tire = 0; const dit: Record<string, number> = {};
  let decouvert = false, haut = false, occupe = false, parti = false, corbeau = 0;
  let cage: { pos: { x: number }; } | null = null, cordon: DrawSprite, coq: DrawSprite, cap = 1, tourne = 6;
  const lampes = P.volets.map((_, i) => fentes(i)), allumee = [1, 1], retour = [0, 0], ombres = OMBRES.map(o => ({ ...o }));

  const son = (id: Parameters<World['audio']['sfx']>[0], at: Vec2, gain = 1, rate = 1) => { w.audio.sfx(id, { x: at.x, y: at.y, gain, rate }); };
  /** Jamais deux fois le même bruit à moins de deux secondes, si vite qu'on appuie. */
  const rare = (id: Parameters<World['audio']['sfx']>[0], at: Vec2, gain = 1, rate = 1) => { if (t - (dit[id] ?? -9) < 2.2) return; dit[id] = t; son(id, at, gain, rate); };
  const milieu = (i: number): Vec2 => ({ x: (TENDU[i]!.x0 + TENDU[i]!.x1) / 2, y: TENDU[i]!.y });
  const lieu = (id: string) => w.hotspots.find(h => h.id === id)!;

  // ───── le drap ─────
  function poserEcran(i: number) { ou = i; const s = TENDU[i]!; w.setScreen('drap', s as Partial<Screen>); salle.solids.push(mur = corps(s)); w.flags.toits_drap = i + 1; }
  function tendre(i: number, vite = false) {
    if (ou >= 0) return; poserEcran(i); toile = hang(TENDU[i]!, 5, vite ? 1 : .1); w.extraSprites.push(toile); if (vite) return;
    son('sheet_on', milieu(i)); son('rope', { x: TENDU[i]!.x0, y: TENDU[i]!.y }, .5); const s = toile; w.run(pendant(.42, k => { Object.assign(s, hang(TENDU[i]!, 5, k)); }));
  }
  function decrocher() {
    const i = ou, m = milieu(i); douter(); ou = -1; haut = false; w.flags.toits_drap = 0; w.setScreen('drap', null); salle.solids.splice(salle.solids.indexOf(mur!), 1); w.extraSprites = w.extraSprites.filter(d => d !== toile); toile = null;
    const b = w.player.bag, poche = b[w.player.slot] === null ? w.player.slot : b.indexOf(null); if (poche >= 0) { b[poche] = 'drap'; w.player.slot = poche; } else w.addObject('drap', { x: m.x, y: m.y + 14, z: 0 });
    son('sheet_off', m); for (const x of [-24, 0, 24]) w.burst('dust', { x: m.x + x, y: m.y, z: 40 }, 3); if (!decouvert) { decouvert = true; w.run(decouvrir()); }
  }

  // ───── la rue ─────
  /** Du milieu d'une fenêtre à nos yeux, y a-t-il un mur ou le drap ? */
  function voit(b: Baie, x: number, y: number, z: number): boolean {
    const de = { x: (b.x0 + b.x1) / 2, y: b.mur === 'tour' ? P.tour.y : P.enFace.vrai, z: (b.z0 + b.z1) / 2 }, coupe = (Y: number) => (Y - de.y) / (y - de.y);
    if (x < P.ruelle.x1) return false; const s = TENDU[ou]; if (!s || y <= s.y) return true;
    const k = coupe(s.y), X = de.x + (x - de.x) * k, Z = de.z + (z - de.z) * k; return k < 0 || X < s.x0 || X > s.x1 || Z > s.z1;
  }
  const regards = () => { const p = w.player; let n = 0; for (const b of BAIES) if (voit(b, p.pos.x, p.pos.y, p.z + 20)) n++; return n / BAIES.length; };
  /** Notre lanterne allumée derrière le tissu : sa tache d'or, vue d'en face, et la part de l'échelle qu'elle mange. Même règle que l'image (world/soleil.ts) : ce qui gêne se voit. */
  function lueur(r: Rect): { x: number; y: number; z: number; k: number } | null {
    const q = w.allLights().find(l => l.id === 'lanterne'), y = TENDU[ou]!.y; if (!q) return null; const l = { ...q, intensity: q.intensity * (w.ambience.sunWash ?? 1) }; let n = 0;
    for (let i = 0; i < 24; i++) if (frontLight(l, r.x + r.w * (i % 3) / 2, y, r.y + r.h * ((i / 3 | 0) + .5) / 8) > ERASE) n++; return n ? { x: l.pos.x, y, z: l.pos.z, k: n / 24 } : null;
  }
  /** L'ombre d'une échelle se lit-elle sur le drap tendu à cette corde ? */
  const dessinee = ({ drap: d }: Corde) => !!w.findShape('echelle', 'drap', { x: d.x0, y: d.z0, w: d.x1 - d.x0, h: d.z1 - d.z0 }, { sun: true, strict: w.threshold(1, 'confiance') });
  const montants = (i: number): Rect => { const { z0, z1 } = etendue(i); return { x: CORDES[i]!.axe - 9, y: z0, w: 18, h: z1 - z0 }; };
  function croire() { cru = true; foi = 1; w.setSolidShadow('echelle', true, montants(ou - 1), false, 'drap'); }
  function douter() { if (cru) w.setSolidShadow('echelle', false, montants(ou - 1), false, 'drap'); cru = false; foi = perdu = vuDepuis = lache = 0; }
  /** Au pied de l'ombre, contre le tissu. */
  const contre = (c: Corde) => { const p = w.player; return p.z < 4 && Math.abs(p.pos.x - c.axe) < 15 && p.pos.y > c.y && p.pos.y < c.y + 16; };
  /** La main dessus. Elle répond toujours : elle prend corps un instant, puis redevient ce qu'elle est. Devenue bois, il l'empoigne. */
  function toucher() {
    const c = CORDES[ou - 1]; if (!c || lache > 0) return; if (cru) { w.run(empoigner(c)); return; }
    frisson = 1; rare(foi > 0 ? 'belief_rise' : 'belief_break', { x: c.axe, y: c.y }, foi > 0 ? .4 : .3, 1.3);
  }
  function* empoigner(c: Corde): Script {
    const p = w.player, de = { ...p.pos }; occupe = p.frozen = true; p.vel.x = p.vel.y = 0; p.facing = 'n'; yield* pendant(.18, k => { p.pos.x = de.x + (c.axe - de.x) * k; p.pos.y = de.y + (c.y + 9 - de.y) * k; });
    occupe = p.frozen = false; if (cru) (w as unknown as Coeur).hero.grabLadder({ x: 0, y: -1 });
  }
  /** D'en haut, on tire sur le drap : il tient à sa corde, et c'est lui qui porte l'échelle. */
  function tirer() { tire = 1; frisson = 1; rare('crumple', milieu(ou), .5); rare('rope', milieu(ou), .35, 1.2); }
  /** Au premier bruit, chacun rentre ; il faut du temps pour qu'une rue se rassure. */
  function effrayer(de: Vec2) { son('shutters', { x: 470, y: P.nord }, .8); rue.effraie(de); rentres = 9; if (cru && !haut) douter(); }
  /** Durée d'une chute : tout droit si rien ne la porte, sur le côté si rien ne la retient. */
  const duree = (i: number) => (i === 0 ? Math.sqrt(2 * CORDES[0]!.pied / CHUTE.g) : CHUTE.hesite + CHUTE.bascule);
  /** Place de l'ombre `s` secondes après qu'elle a pris du poids ; faux quand elle n'est plus qu'une ombre. */
  function tombe(o: DrawSprite, i: number, s: number): boolean {
    const d = duree(i); if (s > d + .6) { o.alpha = 0; return false; } o.alpha = borne((d + .6 - s) / .4, 0, 1); if (i === 0) { o.z = Math.max(0, OMBRES[0]!.z! - Math.round(CHUTE.g * s * s / 2)); return true; }
    const k = (s - CHUTE.hesite) / CHUTE.bascule; if (k <= 0) { o.x += Math.round((s > .3 ? 1.5 : 1) * Math.sin(s * 17)); return true; } o.frame = BASCULE[Math.min(BASCULE.length - 1, Math.floor(k * k * BASCULE.length))]!; return true;
  }
  /** Ce qu'on en entend, au passage de `s0` à `s1` secondes : le bois du dessus qui n'a rien reçu, puis le choc. */
  function lacher(s0: number, s1: number) {
    const i = ou - 1, c = CORDES[i]!, at = { x: c.axe, y: c.y }, d = duree(i), a = (v: number) => s0 <= v && s1 > v; if (i === 2 && a(.12)) { son('belief_rise', at, .4, 1.1); w.burst('dust', { x: c.axe, y: c.y, z: P.scie - 2 }, 5); }
    if (a(d)) { son('beam', at, .7, i ? 1.5 : 1.3); son('belief_break', at, .5); w.camera.shake(.6, .1); for (const x of i ? [-36, -24, -12] : [-9, 0, 9]) w.burst('dust', { x: c.axe + x, y: c.y + 3, z: 2 }, 5); }
  }
  /** La question est posée à chaque image, même quand la réponse ne servira pas : c'est elle qui fait trembler, ou pâlir du côté de notre lanterne, une ombre presque lisible. */
  function temoins(dt: number) {
    const p = w.player, c = ou > 0 ? CORDES[ou - 1]! : null, rects = c && montants(ou - 1), grimpe = p.z > 4, vu = regards() > PRESQUE, lisible = !!c && !cru && dessinee(c), l = rects && !cru ? lueur(rects) : null, ronge = !!l && (l.k > RONGE || !lisible); let point: { x: number; y: number; z: number } | null = null, ombre = false;
    if (rentres > 0) { if ((rentres -= dt) <= 0) rue.rassure(); perdu = 0; }
    else if (!decouvert) { /* personne n'a encore de raison de regarder par ici */ }
    else if (haut || (vu && !(cru && grimpe))) { perdu = 0; point = { ...p.pos, z: p.z + 20 }; if (cru && !haut && (vuDepuis += dt) > RUE.pardon) douter(); }
    else {
      vuDepuis = 0; if (ronge) { perdu = 0; point = l; }
      else {
        perdu += dt; ombre = !!c && (cru || lisible);
        if (ombre) { point = { x: c!.axe, y: c!.y, z: rects!.y + rects!.h / 2 }; if (!cru && lache <= 0 && perdu > RUE.cherche && rue.voit(point) >= .5) foi += 2 * dt / RUE.croit; }
      }
    }
    if (rentres <= 0 && decouvert) rue.regarde(point); if (!cru) { foi = borne(foi - dt / RUE.croit, 0, 1); if (ombre && foi >= .98) { if (ou === 2) croire(); else { lache = CHUTE.repos; foi = 0; } } }
    // il la touche : du bout du pied, ou en insistant
    if (c && !cru && !occupe && !w.inEcho && contre(c)) { const n = w.input.move.y < -.3; if (pousse === 0 || (n && pousse > .9)) { toucher(); pousse = .01; } pousse += n ? dt : pousse < .5 ? dt : 0; } else pousse = 0;
    if (rects) w.setBelief('rue', cru || lache > 0 ? 0 : ombre ? .2 + .5 * foi : ronge && !vu ? .34 : 0, rects, false, { trouble: 1 - foi, ...(ronge ? { pale: { u: borne((l!.x - rects.x) / rects.w, 0, 1), k: Math.max(.5, l!.k) } } : {}) });
    const s = CHUTE.repos - lache + dt; if (lache > 0) lacher(s - dt, s); frisson = Math.max(0, frisson - dt * 1.7); tire = Math.max(0, tire - dt * 2.4); if (toile) toile.x = TENDU[ou]!.x0 + Math.round(1.6 * tire * Math.sin(t * 46));
    ombres.forEach((o, i) => {
      const a = OMBRES[i]!; o.frame = a.frame; o.x = a.x; o.z = a.z!; if (i === ou - 1 && lache > 0 && tombe(o, i, s)) return;
      const vise = i === ou - 1 ? (cru ? 1 : foi * .7) : 0; o.alpha! += borne(vise - o.alpha!, -dt * 4, dt * 2.5); if (i !== ou - 1 || frisson <= 0) return; o.x += Math.round(1.4 * frisson * Math.sin(t * 40)); o.alpha = Math.max(o.alpha!, .6 * frisson);
    });
    lache = Math.max(0, lache - dt);
    // on entend qu'ils nous regardent, et surtout qu'ils ne nous regardent plus
    const vise = w.inEcho || rentres > 0 || !decouvert ? 0 : point && !ombre ? .2 : .04; if (Math.abs(vise - murmure) > .004) { murmure += borne(vise - murmure, -dt * .16, dt * .1); w.audio.loop('rue', 'crowd', { x: 480, y: P.nord, gain: murmure }); }
  }
  /** Le drap tombe, le soleil entre, et toute une rue tourne la tête. */
  function* decouvrir(): Script {
    w.flags.toits_vu = 1; w.camera.focus = { x: 446, y: 206 }; yield .55; son('gasp', { x: 460, y: P.nord }, .9); yield 3; if (!w.inEcho) w.camera.focus = null;
    corbeau = 1; w.crow({ x: P.echelle.x, y: P.echelle.y }, { z: P.echelle.z + P.echelle.h - 4, perched: true, seconds: 1e4 });
  }

  // ───── les portes ─────
  function* frapper(i: number): Script {
    const p = w.player, d = P.portes[i]!, x = (d.x0 + d.x1) / 2, y = P.ruelle.y, x0 = p.pos.x, y0 = p.pos.y, dx = borne(x0, x - 8, x + 8) - x0, dy = Math.min(0, y + 14 - y0); occupe = true; p.frozen = true; p.facing = 'n'; p.anim = 'knock';
    yield* pendant(.2, k => { p.pos.x = x0 + dx * k; p.pos.y = y0 + dy * k; }); son('knock', { x, y }, 1, i ? .92 : .86); yield .26; p.anim = null; yield 0; p.anim = 'knock'; yield .2; son('knock', { x, y }, .9, i ? .9 : .84); yield .34; p.anim = null; p.frozen = false; occupe = false;
    if (allumee[i]) { yield .5; retour[i] = 26; son('blow_out', { x: P.volets[i]!.x0 + 12, y }, .7); yield .1; yield* pendant(.3, k => { allumee[i] = 1 - k; }); } if (decouvert) effrayer({ x, y });
  }

  // ───── le haut ─────
  /** Le plancher où il se tient : la coursive suit le soleil, et ses paliers s'avancent. On le retaille sous ses pas.
   * Hors de la coursive il ne peut être que sur un palier, ou encore sur l'échelle, 2 px devant lui : le palier doit l'attendre là aussi. */
  function plancher() {
    const p = w.player, b = bord(p.pos.y), palier = p.z < HAUT - 1 ? (ou > 0 ? CORDES[ou - 1] : undefined) : P.paliers.map(i => CORDES[i]!).find(c => p.pos.y > c.y - P.palier - .5 && p.pos.y < c.y + (p.pos.x < b - 2 ? 4 : .5)), dessus = !!palier && (p.z < HAUT - 1 || p.pos.x < b + p.radius), x0 = palier ? palier.axe - P.palier : b;
    w.setPlatform('coursive', true, dessus ? { x: x0, y: palier.y - P.palier, w: b + P.coursive.large - x0, h: P.palier } : { x: x0, y: P.coursive.y0 + 4, w: b + P.coursive.large - x0, h: P.coursive.y1 - P.coursive.y0 - 8 }, HAUT);
    // on ne redescend que par où l'on est monté
    const c = CORDES[1]!; w.setLadder('bout', cru && ou === 2 && Math.abs(p.pos.y - c.y) < 24, { x: c.axe - 9, y: P.scie, w: 18, h: HAUT - P.scie }, 'bout1');
  }
  function sortir() { parti = occupe = true; w.unload(true); w.run(sortirAvecElle(w, () => w.goto('cour', 'start'))); }

  // ───── ce que le vent remue ─────
  function vent(dt: number) {
    const dx = Math.round(3.4 * Math.sin(t * 1.55) + 1.6 * Math.sin(t * .63 + 1)); if (cage) cage.pos.x = CAGE.x + dx; cordon.frame = fil(dx);
    if ((tourne -= dt) <= 0) { const pas = Math.random() < .5 ? 1 : -1, n = 1 + Math.floor(Math.random() * 3); tourne = 9 + Math.random() * 17; if (w.player.pos.x > P.ruelle.x1 - 60) son('vane', GIROUETTE, .55, .9 + Math.random() * .2); w.run((function* (): Script { for (let i = 0; i < n; i++) { cap = (cap + pas + 12) % 12; coq.frame = COQS[cap]!; yield .11 + i * .07; } yield .16; cap = (cap - pas + 12) % 12; coq.frame = COQS[cap]!; })()); }
  }
  function lumiere() {
    const a = w.ambience, r = TOITS.ambience, k = 1 - .72 * nuit, f = 1 - .5 * nuit; a.sunColor = r.sunColor.map(c => c * k) as RGB; a.ambient = r.ambient.map(c => c * f) as RGB; a.ambientGround = r.ambientGround.map(c => c * f) as RGB;
    lampes.forEach((s, i) => { const k2 = allumee[i]! * (.72 + .28 * nuit); s.alpha = k2; w.lights.find(l => l.id === 'volet' + i)!.intensity = k2 * (.42 + .5 * nuit); });
  }

  return {
    id: 'toits', room: salle,
    echoes: [echo({
      nuit(k) { nuit = Math.max(nuit, k); }, lampe(i, k) { allumee[i] = k; },
      rendre() { const n0 = nuit, l0 = [...allumee]; w.run(pendant(1.2, k => { nuit = n0 * (1 - k); })); w.run((function* (): Script { yield 3; yield* pendant(1.4, k => { l0.forEach((v, i) => { if (!retour[i]) allumee[i] = Math.max(v, k); }); }); })()); },
    })],
    init(monde, point) {
      w = monde; const p = w.player, f = w.flags, debut = point !== 'toit' && point !== 'coursive', garde = !debut && p.bag.includes('drap'); if (garde) p.bag[p.bag.indexOf('drap')] = null; w.unload(true); p.facing = debut ? 'e' : 'n'; decouvert = !debut;
      w.addObject('echelle_toit', { x: P.echelle.x, y: P.echelle.y, z: P.echelle.z }, 0, 0, { pickable: false }); cage = w.addObject('cage', { x: CAGE.x, y: CAGE.y, z: CAGE.z }, 0, 0, { pickable: false });
      cordon = { frame: fil(0), x: CAGE.x, y: CAGE.y + 1, z: CAGE.z + CAGE.haut }; coq = { frame: COQS[cap]!, ...GIROUETTE }; w.extraSprites.push(cordon, coq, ...lampes, ...ombres);
      for (const [i, v] of P.volets.entries()) w.lights.push({ id: 'volet' + i, pos: { x: (v.x0 + v.x1) / 2, y: P.ruelle.y + 12, z: v.z0 + 8 }, radius: 78, color: [1.1, .64, .28], intensity: 0, flicker: .25, castsShadow: false });
      rue = new Foule(w, BAIES.map((b, i) => ({ x: Math.round((b.x0 + b.x1) / 2) + [0, 1, 0, -1, 0, 0, 1, -1, 0][i]!, z: b.z0 + 1, screen: b.mur, forme: GENS[i]!, facing: (b.x0 > 500 ? -1 : 1) as 1 | -1 })));
      P.portes.forEach((d, i) => { w.hotspots.push({ id: 'porte' + i, x: (d.x0 + d.x1) / 2, y: P.ruelle.y + 8, r: 28, enabled: true }); });
      TENDU.forEach((_, i) => { w.hotspots.push({ id: 'corde' + i, ...milieu(i), r: 46, enabled: false }); }); w.hotspots.push({ id: 'drap', x: 0, y: 0, r: 44, enabled: false, hint: true }, { id: 'echelle', x: 0, y: 0, r: 26, enabled: false }, { id: 'buches', ...BUCHES, r: 34, enabled: false });
      // la première lecture d'une échelle prend un dixième de seconde : elle se fait ici, dans le noir du chargement
      w.setScreen('drap', CORDES[1]!.drap); dessinee(CORDES[1]!); w.setScreen('drap', null);
      if (debut) { f.toits_vu = f.toits_haut = 0; tendre(0, true); } else if (point === 'coursive') { tendre(2, true); croire(); haut = true; p.z = HAUT; f.toits_haut = 1; } else if (f.toits_drap && !garde) tendre(f.toits_drap - 1, true); else { p.bag[0] = 'drap'; f.toits_drap = 0; }
      if (!debut) { corbeau = haut ? 2 : 1; if (!haut) w.crow({ x: P.echelle.x, y: P.echelle.y }, { z: P.echelle.z + P.echelle.h - 4, perched: true, seconds: 1e4 }); }
      bas = basCamera(p.pos.y); w.camera.bounds = { x: 0, y: 0, w: P.w, h: haut ? P.h : bas }; w.audio.music('toits', 3); plancher(); lumiere(); w.checkpoint(point);
    },
    update(_, dt) {
      const p = w.player, x = p.pos.x, y = p.pos.y; t += dt; vent(dt); lumiere(); rue.update(dt); temoins(dt); plancher();
      retour.forEach((s, i) => { if (s > 0 && (retour[i] = s - dt) <= 0) { retour[i] = 0; w.run(pendant(1.6, k => { if (!retour[i]) allumee[i] = Math.max(allumee[i]!, k); })); } });
      // sur le toit on regarde vers le nord ; le bas de l'image glisse, il ne saute jamais
      const vise = p.z > 4 ? P.h : basCamera(y); bas += (vise - bas) * Math.min(1, dt * 2.6); w.camera.bounds = { x: 0, y: 0, w: P.w, h: bas };
      const libre = !occupe && !w.inEcho && p.z < 4, sac = libre && p.bag.includes('drap') && ou < 0; P.portes.forEach((_q, i) => { lieu('porte' + i).enabled = !w.inEcho; }); TENDU.forEach((_q, i) => { lieu('corde' + i).enabled = sac; }); 
      // le drap se prend par son bord libre : au pied de l'échelle, c'est elle qu'on touche. D'en haut, il tient bon
      const h = lieu('drap'), e = lieu('echelle'), c = CORDES[ou - 1], dessus = !!c && !occupe && !w.inEcho && p.z >= HAUT - .5 && Math.abs(x - c.axe) < 26 && Math.abs(y - c.y) < 26; h.enabled = (libre && ou >= 0) || dessus; if (dessus) Object.assign(h, { x: c.axe - 14, y: c.y }); else if (ou >= 0) Object.assign(h, { x: ou ? TENDU[ou]!.x0 + 18 : milieu(0).x, y: TENDU[ou]!.y });
      e.enabled = libre && !!c; if (c) Object.assign(e, { x: c.axe, y: c.y + 1 }); lieu('buches').enabled = libre;
      if (corbeau === 1 && x > 604 && y > 180) { corbeau = 2; w.crow({ x: P.echelle.x, y: P.echelle.y }, { z: P.echelle.z + P.echelle.h - 4, perched: true, seconds: .05 }); son('crow', P.echelle, .7); }
      if (decouvert && x > 430 && w.flags.toits_vu === 1) { w.flags.toits_vu = 2; w.checkpoint('toit'); }
      if (!haut && p.z >= HAUT - .5) { haut = true; w.flags.toits_haut = 1; w.checkpoint('coursive'); }
      if (haut && !parti && p.z >= HAUT - .5 && y < P.coursive.y0 + 9 && w.input.move.y < -.3) sortir();
    },
    onUse(_, id) {
      if (occupe || w.inEcho) return; if (id === 'drap') { if (ou >= 0) { if (w.player.z > 4) tirer(); else decrocher(); } return; } if (id === 'echelle') { toucher(); return; }
      // des échelles, sciées pour le feu
      if (id === 'buches') { w.burst('dust', { x: BUCHES.x - 6, y: BUCHES.y, z: 14 }, 6); rare('beam', BUCHES, .3, 1.8); return; }
      if (id.startsWith('porte')) { w.run(frapper(+id[5]!)); return; } const i = w.player.bag.indexOf('drap'); if (i < 0 || ou >= 0) return; w.player.bag[i] = null; tendre(+id[5]!);
    },
    /** Posé au pied d'une corde, il s'y tend. */
    onPlace(_, o) { if (o.model !== 'drap') return; const i = TENDU.findIndex(s => Math.abs(o.pos.y - s.y) < 30 && o.pos.x > s.x0 - 14 && o.pos.x < s.x1 + 14 && o.pos.z < 4); if (i < 0) return; w.removeObject(o.uid); tendre(i); },
    /** On dit bonjour : le plus proche de ceux qui nous voient répond. */
    onSignal() {
      if (!decouvert || rentres > 0 || t - salue < 9 || regards() <= PRESQUE) return; salue = t; const x = w.player.pos.x, i = BAIES.map((b, n) => ({ n, d: Math.abs(b.x0 - x) })).filter(q => ![2, 5].includes(GENS[q.n]!)).sort((a, b) => a.d - b.d)[0]!.n;
      w.run((function* (): Script { yield 1.1; rue.geste(i, 'leve_lampe'); yield 4.5; rue.geste(i, null); })());
    },
    onPuppetEvent(_, id, ev) { const q: Puppet | undefined = w.puppets.get(id); if (!q) return; if (ev === 'coup') { son('knock', { x: q.x, y: P.ruelle.y }, .85, 1.16); w.camera.shake(.4, .06); } else if (ev === 'toux') son('child_cough', { x: q.x, y: P.ruelle.y }, .6); },
  };
}
