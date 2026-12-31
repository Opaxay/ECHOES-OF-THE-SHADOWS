/**
 * LES TOITS. Une rue entière aux fenêtres, une échelle contre le soleil, un drap.
 * Solution et vérité du lieu : docs/SPOILERS_HISTOIRE.md, épisode 2, lieu 1. Cotes : toits.room.ts.
 */
import type { DrawSprite, Light, Particle, Puppet, RGB, Rect, Screen, Vec2 } from '../core/types';
import { hang } from '../art/drap';
import { PRISE, TEND, TOMBE, Toiles } from '../art/etoffe';
import { ERASE, frontLight } from '../world/soleil';
import type { Level, Script, World } from './api';
import { Foule } from './foule';
import { sortirAvecElle } from './oubli';
import { Rapporteur } from './oubli.corbeau';
import { pendant } from './seuil.echos';
import { CAGE, COQS, COUCHE, GIROUETTE, OMBRES, etendue, fentes, fil, jusqu, penchee } from './toits.dessins';
import { echo } from './toits.echos';
import { BAIES, CORDES, PLAN, TOITS, VOLETS, basCamera, bord, type Baie, type Corde } from './toits.room';
import { Volets } from './toits.volets';
import { aPortee } from './bloque';

const P = PLAN, HAUT = P.coursive.z;
/** Où le drap se tend : la corde du passage, puis les trois du toit. */
const TENDU: readonly { y: number; x0: number; x1: number; z0: number; z1: number }[] = [P.corde0, ...CORDES.map(c => c.drap)];
/** Qui se tient à chaque fenêtre, dans l'ordre de BAIES. */
const GENS = [0, 3, 5, 6, 2, 8, 7, 1, 4];
/** Part de la rue qui peut encore nous voir sans que cela compte : trois personnes sur neuf, trop loin sur le côté. */
const PRESQUE = .34;
/**
 * UN REGARD, UN BOUT D'ÉCHELLE. Chacun de ceux qui la voient en tient un morceau, du pied vers le haut : ce que six regards portent, quatre ne le portent qu'aux deux tiers.
 * Le drap tombé, la rue a eu peur : les quatre fenêtres à battants se sont closes. Lever sa lanterne, à découvert, les rouvre une à une : on nous répond.
 */
const REGARD = { besoin: 6, /** ceux d'en face ; celui de la tour regarde ailleurs */ enFace: 8, /** le temps que met un regard à traverser la rue, s */ vole: .72, /** entre deux regards qui se posent, s */ ecart: .55, /** quand il en manque, une fente s'entrouvre toutes les tant de s */ manque: 4.5, /** personne ne nous a rien dit : une voisine lève sa lampe vers les volets clos */ montre: 9 } as const;
/** Rythme d'une rue qui se laisse convaincre, s : elle nous perd ; et le temps d'un pas de côté qu'elle nous pardonne. Caché, on doit la voir venir tout de suite : une attente muette passe pour un refus. */
const RUE = { cherche: .35, pardon: .45 };
/** Une échelle ne tient que posée en bas ET appuyée en haut. Sous la première corde rien ne la porte : elle tombe. Sous la dernière elle s'arrête bien avant le bout scié : elle bascule. Chute en px/s², balancement puis bascule en s, puis s avant que la rue s'y laisse reprendre. */
const CHUTE = { g: 260, hesite: .75, bascule: .58, repos: 3.6 };
/** Part de l'échelle que notre lanterne peut manger sur le drap avant que personne n'y croie plus. */
const RONGE = .12;
/** D'où le corbeau suit tout, la cheminée de la maison d'en face, contre le soleil. */
const VEILLE = { x: 572, y: 169, z: 108 } as const;
/** Le tas de bûches, sous le bout de la coursive : là où la main le touche. */
const BUCHES = { x: 676, y: 385 } as const;
const borne = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
const corps = (s: { y: number; x0: number; x1: number }): Vec2[] => [{ x: s.x0, y: s.y - 3 }, { x: s.x1, y: s.y - 3 }, { x: s.x1, y: s.y + 2 }, { x: s.x0, y: s.y + 2 }];

/** Le drap : sa trame, et les mains qui peuvent le prendre, par un bord ou l'autre, devant ou derrière. */
const TRAME = 5, TOILE = { w: TENDU[0]!.x1 - TENDU[0]!.x0, h: TENDU[0]!.z1 - TENDU[0]!.z0, z0: TENDU[0]!.z0, seed: TRAME }, MAINS = ([1, -1] as const).flatMap(cote => [PRISE, TOILE.w - PRISE].map(x => ({ x, cote })));

/** Ce qu'on demande au coeur sans passer par l'API des lieux. */
interface Coeur { hero: { mode: string; grabLadder(m: Vec2): boolean; play(geste: string, s?: number): void } }

export default function toits(): Level {
  const salle = { ...TOITS, solids: [...TOITS.solids] };
  let w!: World, rue!: Foule, volets!: Volets, t = 0, nuit = 0, bas = 270;
  /** corde où pend le drap, -1 : dans le sac ou par terre */
  let ou = -1, toile: DrawSprite | null = null, mur: Vec2[] | null = null; const etoffe = new Toiles(TOILE, MAINS);
  /** croyance de la rue */
  /** les fenêtres closes ; ceux qui y croient, dans l'ordre où leur regard est arrivé, et ce qui en est déjà posé sur l'échelle ; ce qu'on en voit, en px */
  const clos = new Set<number>(), tiennent: number[] = []; let poses = 0, monte = 0, manque = 0, montre = 0, leva = false, volee = 0, suivant = 0;
  let perdu = 0, vuDepuis = 0, foi = 0, lache = 0, cru = false, rentres = 0, murmure = 0, salue = -9;
  /** la main sur l'ombre : ce qu'il en reste de frisson, depuis quand il s'y appuie, et l'heure du dernier son de chaque sorte */
  let frisson = 0, pousse = 0, tire = 0; const dit: Record<string, number> = {};
  let decouvert = false, haut = false, occupe = false, parti = false, corbeau = 0;
  let cage: { pos: { x: number }; yaw: number } | null = null, cordon: DrawSprite, coq: DrawSprite, cap = 1, tourne = 6;
  /** monté sans sa lanterne, le corbeau la lui rapporte (oubli.corbeau.ts) */
  let bec: Rapporteur | null = null;
  const lampes = P.volets.map((_, i) => fentes(i)), allumee = [1, 1], retour = [0, 0], ombres = OMBRES.map(o => ({ ...o }));

  const son = (id: Parameters<World['audio']['sfx']>[0], at: Vec2, gain = 1, rate = 1) => { w.audio.sfx(id, { x: at.x, y: at.y, gain, rate }); };
  /** Jamais deux fois le même bruit à moins de deux secondes, si vite qu'on appuie. */
  const rare = (id: Parameters<World['audio']['sfx']>[0], at: Vec2, gain = 1, rate = 1) => { if (t - (dit[id] ?? -9) < 2.2) return; dit[id] = t; son(id, at, gain, rate); };
  const milieu = (i: number): Vec2 => ({ x: (TENDU[i]!.x0 + TENDU[i]!.x1) / 2, y: TENDU[i]!.y });
  const lieu = (id: string) => w.hotspots.find(h => h.id === id)!;

  // ───── le drap ─────
  function poserEcran(i: number) { ou = i; const s = TENDU[i]!; w.setScreen('drap', s as Partial<Screen>); salle.solids.push(mur = corps(s)); w.flags.toits_drap = i + 1; }
  function tendre(i: number, vite = false) {
    if (ou >= 0) return; poserEcran(i); const T = TENDU[i]!, pendu = hang(T, TRAME); toile = pendu; w.extraSprites.push(pendu); if (vite) return;
    // il le lance par-dessus la corde, le tissu se déroule, l'ourlet rebondit
    const p = w.player, s: DrawSprite = { ...pendu, z: 0 }; w.extraSprites.pop(); w.extraSprites.push(toile = s); p.facing = p.pos.y > T.y ? 'n' : 's'; (w as unknown as Coeur).hero.play(p.facing === 'n' ? 'knock' : 'raise', .4);
    son('sheet_on', milieu(i)); son('rope', { x: T.x0, y: T.y }, .5); const vues = etoffe.jete(); s.alpha = 0; w.run(pendant(TEND, k => { if (toile === s) Object.assign(s, k < 1 ? { frame: Toiles.vue(vues, k * TEND) } : pendu, { alpha: borne(k * TEND / .1, 0, 1) }); }));
  }
  /** Il prend l'ourlet et tire : les pinces cèdent l'une après l'autre, le drap tombe, il le ramène dans ses bras. */
  function* decrocher(): Script {
    const i = ou, T = TENDU[i]!, m = milieu(i), p = w.player, cote = p.pos.y > T.y ? 1 : -1, main = MAINS.filter(q => q.cote === cote).sort((a, b) => Math.abs(T.x0 + a.x - p.pos.x) - Math.abs(T.x0 + b.x - p.pos.x))[0]!, vues = etoffe.decroche(main);
    occupe = p.frozen = true; p.vel.x = p.vel.y = 0; p.facing = cote > 0 ? 'n' : 's'; p.animSpeed = 1.6; yield* aPortee(w, T.x0 + main.x, T.y + cote * 11, 'pick', .21); p.animSpeed = 1;
    const s: DrawSprite = { frame: vues[0]!, x: T.x0, y: T.y, z: 0, cloth: true }; w.extraSprites = w.extraSprites.filter(d => d !== toile); w.extraSprites.push(s); toile = null;
    if (i > 0) { w.setBelief('rue', 0, montants(i - 1)); w.setBelief('rue_vraie', 0, montants(i - 1)); w.setBelief('rue_vide', 0, montants(i - 1), false, { vide: true }); } douter(); ou = -1; haut = false; w.flags.toits_drap = 0; salle.solids.splice(salle.solids.indexOf(mur!), 1); son('sheet_off', m);
    w.run((function* (): Script { yield .32; w.setScreen('drap', null); for (const x of [-24, 0, 24]) w.burst('dust', { x: m.x + x, y: m.y, z: 40 }, 3); if (!decouvert) { decouvert = true; w.run(decouvrir()); } yield .1; p.anim = 'push_rotate'; son('crumple', { x: T.x0 + main.x, y: T.y }, .4); })());
    yield* pendant(TOMBE, k => { s.frame = Toiles.vue(vues, k * TOMBE); });
    const b = p.bag, poche = b[p.slot] === null ? p.slot : b.indexOf(null); if (poche >= 0) { b[poche] = 'drap'; p.slot = poche; } else w.addObject('drap', { x: m.x, y: m.y + 14, z: 0 });
    yield* pendant(.12, k => { s.alpha = 1 - k; s.z = -2 * k; }); w.extraSprites = w.extraSprites.filter(d => d !== s); p.anim = null; occupe = p.frozen = false;
  }

  // ───── la rue ─────
  /** Du milieu d'une fenêtre à nos yeux, y a-t-il un mur ou le drap ? */
  function voit(b: Baie, x: number, y: number, z: number): boolean {
    const de = { x: (b.x0 + b.x1) / 2, y: b.mur === 'tour' ? P.tour.y : P.enFace.vrai, z: (b.z0 + b.z1) / 2 }, coupe = (Y: number) => (Y - de.y) / (y - de.y);
    if (x < P.ruelle.x1) return false; const s = TENDU[ou]; if (!s || y <= s.y) return true;
    const k = coupe(s.y), X = de.x + (x - de.x) * k, Z = de.z + (z - de.z) * k; return k < 0 || X < s.x0 || X > s.x1 || Z > s.z1;
  }
  const regards = () => { const p = w.player; let n = 0, tous = 0; for (const [i, b] of BAIES.entries()) if (!clos.has(i)) { tous++; if (voit(b, p.pos.x, p.pos.y, p.z + 20)) n++; } return n / tous; };
  /** Notre lanterne allumée derrière le tissu : sa tache d'or, vue d'en face, et la part de l'échelle qu'elle mange. Même règle que l'image (world/soleil.ts) : ce qui gêne se voit. */
  function lueur(r: Rect): { x: number; y: number; z: number; k: number } | null {
    const q = w.allLights().find(l => l.id === 'lanterne'), y = TENDU[ou]!.y; if (!q) return null; const l = { ...q, intensity: q.intensity * (w.ambience.sunWash ?? 1) }; let n = 0;
    for (let i = 0; i < 24; i++) if (frontLight(l, r.x + r.w * (i % 3) / 2, y, r.y + r.h * ((i / 3 | 0) + .5) / 8) > ERASE) n++; return n ? { x: l.pos.x, y, z: l.pos.z, k: n / 24 } : null;
  }
  /** L'ombre d'une échelle se lit-elle sur le drap tendu à cette corde ? */
  const dessinee = ({ drap: d }: Corde) => !!w.findShape('echelle', 'drap', { x: d.x0, y: d.z0, w: d.x1 - d.x0, h: d.z1 - d.z0 }, { sun: true, strict: w.threshold(1, 'confiance') });
  const montants = (i: number): Rect => { const { z0, z1 } = etendue(i); return { x: CORDES[i]!.axe - 9, y: z0, w: 18, h: z1 - z0 }; };
  function croire() { cru = true; foi = 1; monte = 99; w.setSolidShadow('echelle', true, montants(ou - 1), false, 'drap'); }
  function douter() {
    if (cru) w.setSolidShadow('echelle', false, montants(ou - 1), false, 'drap'); else if (poses > 0 && ou > 0) { const c = CORDES[ou - 1]!; rare('belief_break', { x: c.axe, y: c.y }, .45, 1.1); }
    cru = false; foi = perdu = vuDepuis = lache = poses = manque = 0; tiennent.length = 0; volee++; suivant = .8;
  }
  /** Ceux d'en face qui sont à leur fenêtre. */
  const presents = () => BAIES.reduce((n, _, i) => n + (i < REGARD.enFace && !clos.has(i) ? 1 : 0), 0), besoin = () => (ou === 2 ? REGARD.besoin : Math.min(REGARD.besoin, presents()));
  /** Un regard s'est posé sur l'échelle : on le voit traverser la rue, et le bout qu'il porte devient vrai. */
  function* porter(i: number, rang: number): Script {
    const moi = volee, c = CORDES[ou - 1]!, r = montants(ou - 1), de = rue.yeuxDe(i), y = c.y + 4, z = r.y + r.h * (Math.min(rang, besoin() - 1) + .5) / besoin(), au = { x: c.axe, y: y - z };
    const traine: Particle[] = Array.from({ length: 34 }, (_, n) => ({ x: de.x, y, z: y - de.y, size: n < 4 ? 3 : n < 16 ? 2 : 1, color: (n < 4 ? [1, 1, .94] : [.55, .92, 1]) as RGB, alpha: 0, glow: 1 })); w.particles.push(...traine);
    // sa fenêtre s'éclaire quand il part, le bois s'éclaire quand il arrive : on relie les deux d'un coup d'oeil
    const eclat = (x: number, z: number, radius: number, fort: number, s: number) => w.run((function* (): Script { const l: Light = { id: 'regard' + i, pos: { x, y: y + 6, z }, radius, color: [.6, .95, 1], intensity: 0, flicker: 0, castsShadow: false }; w.lights.push(l); yield* pendant(s, k => { l.intensity = fort * (1 - k) * Math.min(1, k * 9); }); w.lights = w.lights.filter(q => q !== l); })());
    const place = (q: Particle, k: number) => { const e = borne(k, 0, 1), m = e * e * (3 - 2 * e); q.x = de.x + (au.x - de.x) * m; q.z = y - (de.y + (au.y - de.y) * m) + 9 * Math.sin(Math.PI * m); };
    eclat(de.x, y - de.y, 30, .9, .5); w.burst('spark', { x: de.x, y, z: y - de.y }, 3); yield* pendant(REGARD.vole + .3, k => { const s = k * (REGARD.vole + .3); traine.forEach((q, n) => { const a = (s - n * .011) / REGARD.vole; place(q, a); q.alpha = a <= 0 || a >= 1 ? 0 : 1 - .027 * n; }); });
    for (const q of traine) { const j = w.particles.indexOf(q); if (j >= 0) w.particles.splice(j, 1); } if (moi !== volee || cru) return;
    poses++; w.burst('spark', { x: c.axe, y, z }, 9); eclat(c.axe, z, 46, 1.5, .7); son('belief_rise', { x: c.axe, y: c.y }, .5, .9 + .09 * rang);
  }
  /** Elle est restée derrière ses volets : on lui a fait signe, elle ouvre, et elle répond. */
  function accueillir(i: number) {
    clos.delete(i); montre = -99; volets.ouvrir(() => .15, x => son('shutter_open', { x, y: P.nord }, .5, 1.1), k => k === i);
    w.run((function* (): Script { yield .7; rue.geste(i, 'revient'); yield 2.8; if (rentres > 0) return; rue.geste(i, 'leve_lampe'); son('lantern_raise', { x: BAIES[i]!.x0, y: P.nord }, .3, 1.15); yield 4.4; if (rentres <= 0) rue.geste(i, null); })());
  }
  /** Les volets clos les plus proches de là. */
  const proche = (x: number) => [...clos].sort((a, b) => Math.abs(BAIES[a]!.x0 - x) - Math.abs(BAIES[b]!.x0 - x))[0] ?? -1;
  /** La main levée une fois ne fait qu'entrouvrir ; personne n'a encore levé la sienne : une voisine le fait, vers les volets clos, et ils bougent. */
  function guetter(dt: number) {
    const p = w.player, haute = p.raised && !!w.lantern.carried, libre = decouvert && rentres <= 0 && !w.inEcho && !haut; if (haute && !leva && libre && regards() > PRESQUE) { const i = proche(p.pos.x); if (i >= 0) { volets.entrouvrir(i, .22); son('shutter_open', { x: BAIES[i]!.x0, y: P.nord }, .18, 1.5); } } leva = haute;
    if (!libre || !clos.size || p.pos.x < 430 || cru) return; if (montre < 0) return; montre += dt; if (montre < REGARD.montre) return; montre = 0; const i = [3, 1, 5, 7].find(k => !tiennent.includes(k)) ?? 3; if (tiennent.length) return;
    w.run((function* (): Script { rue.geste(i, 'leve_lampe'); son('lantern_raise', { x: BAIES[i]!.x0, y: P.nord }, .3, 1.1); yield 1.5; const v = proche(BAIES[i]!.x0); if (v >= 0) volets.entrouvrir(v, .22); yield 2.9; if (rentres <= 0) rue.geste(i, null); })());
  }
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
  function effrayer(de: Vec2) {
    // on recule d'abord, on ferme ensuite, une fenêtre après l'autre ; ce qu'on entend commence au premier choc
    const peur = rue.effraie(de), choc = Math.min(...volets.fermer((i, n) => Math.max(...VOLETS.slice(0, n + 1).map(j => peur[j]!)) + .42 + .36 * n)); w.run((function* (): Script { yield choc; son('shutters', { x: 470, y: P.nord }, .8); })());
    rentres = 9; if (cru && !haut) douter();
  }
  function rassurer() { const retour = rue.rassure(i => !clos.has(i)); volets.ouvrir(i => Math.max(0, retour[i]! - .5), x => son('shutter_open', { x, y: P.nord }, .3, 1.1), i => !clos.has(i)); }
  /** Durée d'une chute : tout droit si rien ne la porte, sur le côté si rien ne la retient. */
  const duree = (i: number) => (i === 0 ? Math.sqrt(2 * CORDES[0]!.pied / CHUTE.g) : CHUTE.hesite + CHUTE.bascule);
  /** Place de l'ombre `s` secondes après qu'elle a pris du poids ; faux quand elle n'est plus qu'une ombre. */
  function tombe(o: DrawSprite, i: number, s: number): boolean {
    const d = duree(i), u = s - d, saute = u < 0 ? 0 : u < .24 ? arc(u / .24) : u < .38 ? .3 * arc((u - .24) / .14) : 0; if (u > .8) { o.alpha = 0; return false; } o.alpha = borne((.8 - u) / .4, 0, 1);
    if (i === 0) { o.z = u < 0 ? OMBRES[0]!.z! - Math.round(CHUTE.g * s * s / 2) : Math.floor(5 * saute); return true; }
    // elle frémit, se soulève sur un montant, retombe d'aplomb, puis part pour de bon ; couchée, elle rebondit
    const h = CHUTE.hesite, k = (s - h) / CHUTE.bascule; if (s < .3) { o.x += Math.round(Math.sin(s * 21)); return true; }
    const cran = Math.round(COUCHE * (k < 0 ? .06 * arc((s - .3) / (h - .3)) : k < 1 ? k ** 2.4 : 1 - .11 * saute)); if (cran > 0) o.frame = penchee(cran); return true;
  }
  /** Un petit saut, de 0 à 0. */
  const arc = (k: number) => 4 * k * (1 - k);
  /** Ce qu'on en entend, au passage de `s0` à `s1` secondes : le bois du dessus qui n'a rien reçu, puis le choc. */
  function lacher(s0: number, s1: number) {
    const i = ou - 1, c = CORDES[i]!, at = { x: c.axe, y: c.y }, d = duree(i), a = (v: number) => s0 <= v && s1 > v; if (i === 2 && a(.12)) { son('belief_rise', at, .4, 1.1); w.burst('dust', { x: c.axe, y: c.y, z: P.scie - 2 }, 5); }
    if (a(d)) { son('beam', at, .7, i ? 1.5 : 1.3); son('belief_break', at, .5); w.camera.shake(.6, .1); for (const x of i ? [-36, -24, -12] : [-9, 0, 9]) w.burst('dust', { x: c.axe + x, y: c.y + 3, z: 2 }, 5); }
  }
  /** La question est posée à chaque image, même quand la réponse ne servira pas : c'est elle qui fait trembler, ou pâlir du côté de notre lanterne, une ombre presque lisible. */
  function temoins(dt: number) {
    const p = w.player, c = ou > 0 ? CORDES[ou - 1]! : null, rects = c && montants(ou - 1), grimpe = p.z > 4, vu = regards() > PRESQUE, lisible = !!c && !cru && dessinee(c), l = rects && !cru ? lueur(rects) : null, ronge = !!l && (l.k > RONGE || !lisible); let point: { x: number; y: number; z: number } | null = null, ombre = false;
    if (rentres > 0) { if ((rentres -= dt) <= 0) rassurer(); perdu = 0; }
    else if (!decouvert) { /* personne n'a encore de raison de regarder par ici */ }
    else if (haut || (vu && !(cru && grimpe))) { perdu = 0; point = { ...p.pos, z: p.z + 20 }; if (!haut && (cru || tiennent.length) && (vuDepuis += dt) > RUE.pardon) douter(); }
    else {
      vuDepuis = 0; if (ronge) { perdu = 0; point = l; }
      else {
        perdu += dt; ombre = !!c && (cru || lisible);
        if (ombre) {
          point = { x: c!.axe, y: c!.y, z: rects!.y + rects!.h / 2 };
          // l'un après l'autre : on doit pouvoir les compter
          if (!cru && lache <= 0 && perdu > RUE.cherche && (suivant -= dt) <= 0 && tiennent.length < besoin()) { const i = rue.qui(point).find(i => i < REGARD.enFace && !tiennent.includes(i)); if (i !== undefined) { suivant = REGARD.ecart; w.run(porter(i, tiennent.length)); tiennent.push(i); } }
        }
      }
    }
    if (rentres <= 0 && decouvert) rue.regarde(point); if (!cru) {
      if (!ombre && !vu && tiennent.length) douter(); foi = ou > 0 ? poses / besoin() : 0; if (ombre && foi >= .98) { if (ou === 2) croire(); else { lache = CHUTE.repos; foi = poses = 0; tiennent.length = 0; } }
      // tous ceux qui sont là la portent, et il en manque : derrière les volets clos, quelqu'un voudrait voir
      if (ombre && ou === 2 && poses > 0 && poses >= Math.min(presents(), besoin())) { if ((manque += dt) > REGARD.manque) { manque = 0; const v = [...clos][Math.floor(t * 3) % Math.max(1, clos.size)]; if (v !== undefined) { volets.entrouvrir(v); son('shutter_open', { x: BAIES[v]!.x0, y: P.nord }, .16, 1.5); } } } else manque = Math.min(manque, REGARD.manque - 1.2);
    }
    // il la touche : du bout du pied, ou en insistant
    if (c && !cru && !occupe && !w.inEcho && contre(c)) { const n = w.input.move.y < -.3; if (pousse === 0 || (n && pousse > .9)) { toucher(); pousse = .01; } pousse += n ? dt : pousse < .5 ? dt : 0; } else pousse = 0;
    const haute = ou === 2 && c ? etendue(1).z1 - etendue(1).z0 : 0; monte = cru ? 99 : poses ? monte + borne(haute * foi - monte, 0, dt * 60) : 0; const vrai = ou === 2 && !cru ? Math.min(monte, haute) : 0;
    if (rects) {
      // jusque-là elle est vraie, et son bord est franc ; au-dessus il se brise et tremble encore
      w.setBelief('rue_vraie', !cru && lache <= 0 && vrai > 1 ? .8 : 0, { ...rects, h: Math.max(1, vrai) }, false, { trouble: 0 });
      w.setBelief('rue', cru || lache > 0 ? 0 : ombre ? .3 + (ou === 2 ? 0 : .4 * foi) : ronge && !vu ? .34 : 0, { ...rects, y: rects.y + vrai, h: Math.max(1, rects.h - vrai) }, false, { trouble: ou === 2 ? 1 : 1 - foi, ...(ronge ? { pale: { u: borne((l!.x - rects.x) / rects.w, 0, 1), k: Math.max(.5, l!.k) } } : {}) });
    }
    const s = CHUTE.repos - lache + dt; if (rects) w.setBelief('rue_vide', lache > 0 && s < duree(ou - 1) + .5 ? 1 : 0, { x: rects.x - 3, y: rects.y, w: rects.w + 6, h: rects.h + 3 }, false, { vide: true }); if (lache > 0) lacher(s - dt, s); frisson = Math.max(0, frisson - dt * 1.7); tire = Math.max(0, tire - dt * 2.4); if (toile) toile.x = TENDU[ou]!.x0 + Math.round(1.6 * tire * Math.sin(t * 46));
    ombres.forEach((o, i) => {
      const a = OMBRES[i]!; o.frame = a.frame; o.x = a.x; o.z = a.z!; if (i === ou - 1 && lache > 0 && tombe(o, i, s)) return;
      const touche = i === ou - 1 ? frisson : 0, vise = i === ou - 1 ? Math.max(cru ? 1 : i === 1 ? (vrai > 1 ? 1 : 0) : foi * .7, .75 * touche) : 0; if (i === 1) o.frame = touche > .1 || cru || vrai <= 1 ? a.frame : jusqu(vrai); o.alpha! += borne(vise - o.alpha!, -dt * 4, dt * (touche > 0 ? 9 : 2.5)); o.x += Math.round(1.4 * touche * Math.sin(t * 40));
    });
    lache = Math.max(0, lache - dt);
    // on entend qu'ils nous regardent, et surtout qu'ils ne nous regardent plus
    const vise = w.inEcho || rentres > 0 || !decouvert ? 0 : point && !ombre ? .2 : .04; if (Math.abs(vise - murmure) > .004) { murmure += borne(vise - murmure, -dt * .16, dt * .1); w.audio.loop('rue', 'crowd', { x: 480, y: P.nord, gain: murmure }); }
  }
  /** Le drap tombe, le soleil entre, et toute une rue tourne la tête. */
  function* decouvrir(): Script {
    w.flags.toits_vu = 1; w.camera.focus = { x: 446, y: 206 }; yield .55; son('gasp', { x: 460, y: P.nord }, .9); yield 1.5;
    // ceux qui ont des volets les tirent : on ne sait pas qui on est
    for (const i of VOLETS) { clos.add(i); rue.geste(i, 'se_retire'); } const choc = volets.fermer((_, n) => .5 + .34 * n); for (const [n, i] of VOLETS.entries()) w.run((function* (): Script { yield choc[n]!; son('shutters', { x: BAIES[i]!.x0, y: P.nord }, .45, .95 + .05 * n); })());
    yield 2.6; if (!w.inEcho) w.camera.focus = null;
    corbeau = 1; w.crow({ x: P.echelle.x, y: P.echelle.y }, { z: P.echelle.z + P.echelle.h - 4, perched: true, seconds: 1e4 });
  }

  // ───── les portes ─────
  function* frapper(i: number): Script {
    const p = w.player, d = P.portes[i]!, x = (d.x0 + d.x1) / 2, y = P.ruelle.y, x0 = p.pos.x, y0 = p.pos.y, dx = borne(x0, x - 8, x + 8) - x0, dy = Math.min(0, y + 14 - y0); occupe = true; p.frozen = true; p.facing = 'n';
    const coup = (g: number, r: number) => { son('knock', { x, y }, g, r); w.burst('dust', { x: p.pos.x - 9, y: y + 2, z: 25 }, 3); }; // la poussière du bois saute sous le poing
    yield* aPortee(w, x0 + dx, y0 + dy, 'knock', .13); coup(1, i ? .92 : .86); yield .26; p.anim = null; yield 0; p.anim = 'knock'; yield .13; coup(.9, i ? .9 : .84); yield .41; p.anim = null; p.frozen = false; occupe = false;
    if (allumee[i]) { yield .5; retour[i] = 26; son('blow_out', { x: P.volets[i]!.x0 + 12, y }, .7); yield .1; yield* pendant(.3, k => { allumee[i] = 1 - k; }); } if (decouvert) effrayer({ x, y });
  }

  // ───── le haut ─────
  /** Le plancher où il se tient : la coursive suit le soleil, et ses paliers s'avancent. On le retaille sous ses pas.
   * Hors de la coursive il ne peut être que sur un palier, ou encore sur l'échelle, 2 px devant lui : le palier doit l'attendre là aussi. */
  function plancher() {
    // en sortant il passe la porte : le mur du fond ne le repousse plus
    const p = w.player, haut0 = P.coursive.y0 + (parti ? -20 : 4), b = bord(p.pos.y), palier = p.z < HAUT - 1 ? (ou > 0 ? CORDES[ou - 1] : undefined) : P.paliers.map(i => CORDES[i]!).find(c => p.pos.y > c.y - P.palier - .5 && p.pos.y < c.y + (p.pos.x < b - 2 ? 4 : .5)), dessus = !!palier && (p.z < HAUT - 1 || p.pos.x < b + p.radius), x0 = palier ? palier.axe - P.palier : b;
    w.setPlatform('coursive', true, dessus ? { x: x0, y: palier.y - P.palier, w: b + P.coursive.large - x0, h: P.palier } : { x: x0, y: haut0, w: b + P.coursive.large - x0, h: P.coursive.y1 - 4 - haut0 }, HAUT);
    // on ne redescend que par où l'on est monté
    const c = CORDES[1]!; w.setLadder('bout', cru && ou === 2 && Math.abs(p.pos.y - c.y) < 24, { x: c.axe - 9, y: P.scie, w: 18, h: HAUT - P.scie }, 'bout1');
  }
  function sortir() {
    if (!w.lantern.carried) { parti = occupe = true; w.unload(true); w.run((function* (): Script { yield* bec!.attendre('s'); yield* sortirAvecElle(w, () => w.goto('cour', 'start'), undefined, (P.tour.porte.x0 + P.tour.porte.x1) / 2); })()); return; }
    parti = occupe = true; w.unload(true); w.run(sortirAvecElle(w, () => w.goto('cour', 'start'), undefined, (P.tour.porte.x0 + P.tour.porte.x1) / 2));
  }
  /** Le corbeau et sa lanterne. */
  function accompagner(dt: number) {
    const p = w.player, l = w.lantern; bec?.update(dt);
    if (bec && !l.carried && !w.inEcho) { if (p.z > 7 && l.pos.z < 4 && cru) bec.chercher(); if (bec.la && !occupe && p.z >= HAUT - .5 && Math.abs(l.pos.z - p.z) < 6 && Math.hypot(l.pos.x - p.pos.x, l.pos.y - p.pos.y) < 20) { occupe = true; w.run((function* (): Script { yield* bec.prendre(); occupe = false; })()); } }
  }

  // ───── ce que le vent remue ─────
  function vent(dt: number) {
    // au bout d'un seul fil, elle se balance peu et vrille beaucoup : c'est le fil qui se tord et se détord
    const dx = Math.round(1.7 * Math.sin(t * 2.1) + .9 * Math.sin(t * .83 + 1)); if (cage) { cage.pos.x = CAGE.x + dx; cage.yaw = Math.round(4 * (1.9 * Math.sin(t * .74) + .5 * Math.sin(t * 1.9 + 2))) / 4; } cordon.frame = fil(dx);
    if ((tourne -= dt) <= 0) { const pas = Math.random() < .5 ? 1 : -1, n = 1 + Math.floor(Math.random() * 3); tourne = 9 + Math.random() * 17; if (w.player.pos.x > P.ruelle.x1 - 60) son('vane', GIROUETTE, .55, .9 + Math.random() * .2); w.run((function* (): Script { for (let i = 0; i < n; i++) { cap = (cap + pas + 12) % 12; coq.frame = COQS[cap]!; yield .11 + i * .07; } yield .16; cap = (cap - pas + 12) % 12; coq.frame = COQS[cap]!; })()); }
  }
  function lumiere() {
    const a = w.ambience, r = TOITS.ambience, k = 1 - .72 * nuit, f = 1 - .5 * nuit; a.sunColor = r.sunColor.map(c => c * k) as RGB; a.ambient = r.ambient.map(c => c * f) as RGB; a.ambientGround = r.ambientGround.map(c => c * f) as RGB;
    lampes.forEach((s, i) => { const k2 = allumee[i]! * (.72 + .28 * nuit); s.alpha = k2; w.lights.find(l => l.id === 'volet' + i)!.intensity = k2 * (.42 + .5 * nuit); });
  }

  return {
    id: 'toits', room: salle,
    echoes: [echo({
      nuit(k) { nuit = Math.max(nuit, k); }, lampe(i, k, monte) { allumee[i] = monte ? Math.max(allumee[i]!, k) : k; },
      rendre() { const n0 = nuit, l0 = [...allumee]; w.run(pendant(1.2, k => { nuit = n0 * (1 - k); })); w.run((function* (): Script { yield 3; yield* pendant(1.4, k => { l0.forEach((v, i) => { if (!retour[i]) allumee[i] = Math.max(v, k); }); }); })()); },
    })],
    init(monde, point) {
      w = monde; const p = w.player, f = w.flags, debut = point !== 'toit' && point !== 'coursive', garde = !debut && p.bag.includes('drap'); if (garde) p.bag[p.bag.indexOf('drap')] = null; w.unload(true); p.facing = debut ? 'e' : 'n'; decouvert = !debut;
      w.addObject('echelle_toit', { x: P.echelle.x, y: P.echelle.y, z: P.echelle.z }, 0, 0, { pickable: false }); cage = w.addObject('cage', { x: CAGE.x, y: CAGE.y, z: CAGE.z }, 0, 0, { pickable: false });
      cordon = { frame: fil(0), x: CAGE.x, y: CAGE.y + 1, z: CAGE.z + CAGE.haut }; coq = { frame: COQS[cap]!, ...GIROUETTE }; w.extraSprites.push(cordon, coq, ...lampes, ...ombres);
      for (const [i, v] of P.volets.entries()) w.lights.push({ id: 'volet' + i, pos: { x: (v.x0 + v.x1) / 2, y: P.ruelle.y + 12, z: v.z0 + 8 }, radius: 78, color: [1.1, .64, .28], intensity: 0, flicker: .25, castsShadow: false });
      rue = new Foule(w, BAIES.map((b, i) => ({ x: Math.round((b.x0 + b.x1) / 2) + [0, 1, 0, -1, 0, 0, 1, -1, 0][i]!, z: b.z0, screen: b.mur, cadre: b, forme: GENS[i]!, facing: (b.x0 > 500 ? -1 : 1) as 1 | -1 }))); volets = new Volets(w); clos.clear(); tiennent.length = 0; if (point === 'toit') { volets.clore(); for (const i of VOLETS) { clos.add(i); rue.geste(i, 'se_retire'); } }
      P.portes.forEach((d, i) => { w.hotspots.push({ id: 'porte' + i, x: (d.x0 + d.x1) / 2, y: P.ruelle.y + 8, r: 28, enabled: true }); });
      TENDU.forEach((_, i) => { w.hotspots.push({ id: 'corde' + i, ...milieu(i), r: 46, enabled: false, /* on montre la corde elle-même, tout en haut, autant que le sol dessous */ vise: { l: 40, h: 78 } }); }); w.hotspots.push({ id: 'drap', x: 0, y: 0, r: 44, enabled: false, hint: true }, { id: 'echelle', x: 0, y: 0, r: 26, enabled: false }, { id: 'buches', ...BUCHES, r: 34, enabled: false });
      // la première lecture d'une échelle prend un dixième de seconde : elle se fait ici, dans le noir du chargement
      w.setScreen('drap', CORDES[1]!.drap); dessinee(CORDES[1]!); w.setScreen('drap', null);
      bec = new Rapporteur(w, () => ({ x: Math.round(bord(163) + 9), y: 163, z: HAUT })); // près de la porte : il n'a pas un pas à refaire
      if (debut) { f.toits_vu = f.toits_haut = 0; tendre(0, true); } else if (point === 'coursive') { tendre(2, true); croire(); haut = true; p.z = HAUT; f.toits_haut = 1; } else if (f.toits_drap && !garde) tendre(f.toits_drap - 1, true); else { p.bag[0] = 'drap'; f.toits_drap = 0; }
      if (!debut) { corbeau = haut ? 2 : 1; if (!haut) w.crow({ x: P.echelle.x, y: P.echelle.y }, { z: P.echelle.z + P.echelle.h - 4, perched: true, seconds: 1e4 }); }
      bas = basCamera(p.pos.y); w.camera.bounds = { x: 0, y: 0, w: P.w, h: haut ? P.h : bas }; w.audio.music('toits', 3); plancher(); lumiere(); w.checkpoint(point);
    },
    update(_, dt) {
      const p = w.player, x = p.pos.x, y = p.pos.y; t += dt; vent(dt); lumiere(); rue.update(dt); volets.update(dt); etoffe.prepare(); temoins(dt); guetter(dt); plancher();
      retour.forEach((s, i) => { if (s > 0 && (retour[i] = s - dt) <= 0) { retour[i] = 0; w.run(pendant(1.6, k => { if (!retour[i]) allumee[i] = Math.max(allumee[i]!, k); })); } });
      // sur le toit on regarde vers le nord ; le bas de l'image glisse, il ne saute jamais
      const vise = p.z > 4 ? P.h : basCamera(y); bas += (vise - bas) * Math.min(1, dt * 2.6); w.camera.bounds = { x: 0, y: 0, w: P.w, h: bas };
      const libre = !occupe && !w.inEcho && p.z < 4, sac = libre && p.bag.includes('drap') && ou < 0; P.portes.forEach((_q, i) => { lieu('porte' + i).enabled = !w.inEcho; }); TENDU.forEach((_q, i) => { lieu('corde' + i).enabled = sac; }); 
      // le drap se prend par son bord libre : au pied de l'échelle, c'est elle qu'on touche. D'en haut, il tient bon
      const h = lieu('drap'), e = lieu('echelle'), c = CORDES[ou - 1], dessus = !!c && !occupe && !w.inEcho && p.z >= HAUT - .5 && Math.abs(x - c.axe) < 26 && Math.abs(y - c.y) < 26; h.enabled = (libre && ou >= 0) || dessus; if (dessus) Object.assign(h, { x: c.axe - 14, y: c.y }); else if (ou >= 0) Object.assign(h, { x: ou ? TENDU[ou]!.x0 + 18 : milieu(0).x, y: TENDU[ou]!.y });
      e.enabled = libre && !!c; if (c) Object.assign(e, { x: c.axe, y: c.y + 1 }); lieu('buches').enabled = libre;
      accompagner(dt); if (corbeau === 1 && x > 604 && y > 180) { corbeau = 2; w.crow(VEILLE, { z: VEILLE.z, seconds: 1e4 }); son('crow', P.echelle, .7); }
      if (decouvert && x > 430 && w.flags.toits_vu === 1) { w.flags.toits_vu = 2; w.checkpoint('toit'); }
      if (!haut && p.z >= HAUT - .5) { haut = true; w.flags.toits_haut = 1; w.checkpoint('coursive'); }
      if (haut && !parti && p.z >= HAUT - .5 && y < P.coursive.y0 + 9 && w.input.move.y < -.3) sortir();
    },
    onUse(_, id) {
      if (occupe || w.inEcho) return; if (id === 'drap') { if (ou >= 0) { if (w.player.z > 4) tirer(); else w.run(decrocher()); } return; } if (id === 'echelle') { toucher(); return; }
      // des échelles, sciées pour le feu
      if (id === 'buches') { w.burst('dust', { x: BUCHES.x - 6, y: BUCHES.y, z: 14 }, 6); rare('beam', BUCHES, .3, 1.8); return; }
      if (id.startsWith('porte')) { w.run(frapper(+id[5]!)); return; } const i = w.player.bag.indexOf('drap'); if (i < 0 || ou >= 0) return; w.player.bag[i] = null; tendre(+id[5]!);
    },
    /** Posé au pied d'une corde, il s'y tend. */
    onPlace(_, o) { if (o.model !== 'drap') return; const i = TENDU.findIndex(s => Math.abs(o.pos.y - s.y) < 30 && o.pos.x > s.x0 - 14 && o.pos.x < s.x1 + 14 && o.pos.z < 4); if (i < 0) return; w.removeObject(o.uid); tendre(i); },
    /** On dit bonjour : des volets s'ouvrent ; ils le sont tous, le plus proche de ceux qui nous voient répond. */
    onSignal() {
      if (!decouvert || rentres > 0 || regards() <= PRESQUE) return; const v = proche(w.player.pos.x); if (v >= 0) { accueillir(v); return; } if (t - salue < 9) return; salue = t; const x = w.player.pos.x, i = BAIES.map((b, n) => ({ n, d: Math.abs(b.x0 - x) })).filter(q => ![2, 5].includes(GENS[q.n]!)).sort((a, b) => a.d - b.d)[0]!.n;
      w.run((function* (): Script { yield 1.1; rue.geste(i, 'leve_lampe'); yield 4.5; rue.geste(i, null); })());
    },
    onPuppetEvent(_, id, ev) { const q: Puppet | undefined = w.puppets.get(id); if (!q) return; if (ev === 'coup') { son('knock', { x: q.x, y: P.ruelle.y }, .85, 1.16); w.camera.shake(.4, .06); } else if (ev === 'toux') son('child_cough', { x: q.x, y: P.ruelle.y }, .6); },
  };
}
