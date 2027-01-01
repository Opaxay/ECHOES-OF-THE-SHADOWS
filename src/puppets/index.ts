/**
 * LE THÉÂTRE D'OMBRES. Les habitants sont des marionnettes plates articulées, posées sur un mur, un drap ou le sol.
 *
 *   p.facing = -p.facing; setAnim(p, 'volte')   l'éteigneur se retourne de tout son corps (volte.ts) ; aussi 'volte_voile' et, sans changer de côté, 'fait_face'
 *   updatePuppet(p, dt)   fait vivre la marionnette ; rend les évènements franchis ('coup', 'lache'...) pour caler les sons
 *   setAnim(p, nom, {fondu, depuis})
 *   lookAt(p, {x, z} | null)   regard et gestes dirigés (aussi : champ facultatif `p.lookAt`)
 *   paintShade(ctx, scene)     R = noirceur, G = lueur des yeux, B = contour d'écho
 *   auLoin(p, cadence)         même jeu, presque gratuit : pour les foules
 *   flamme(p)                  ce qu'elle a d'allumé en main, pour y poser une vraie lumière
 *   duo(homme, enfant, 'marche_main'), seul(enfant)   deux personnages qui se touchent, au pixel (voir duo.ts) ; `attache(p, 'main')` : où est cette main sur le mur
 *   l'évènement 'tourne' (`se_retourne`, `releve_tete`) a déjà retourné `p.facing` quand il est rendu
 *   PUPPET_ANIMS[kind][nom]    durée, boucle, vitesse de marche, évènements
 *   drawPuppetIcon(ctx, kind, x, y, h, {anim, t, facing, encre})   croquis à l'encre du carnet, pieds en (x, y) ; à garder en cache
 *
 * Changer `p.anim` à la main marche aussi : le raccord se fait tout seul.
 */
import { VIEW_H, VIEW_W, type Puppet, type PuppetKind, type PuppetPose, type Scene, type Screen } from '../core/types';
import { borne, bruit, Inertie, lisse, mel, temps, type Anim } from './pose';
import type { Instant, Personnage, Volte } from './personnage';
import { couler, Encre, type Noeud } from './encre';
import { Plume } from './plume';
import { Calque, hacher, perle, poser, type Decoupe } from './raster';
import { Chaine, type P } from './squelette';
import { DUOS, DUOS_ACTEUR, type Accord, type Duo, type Lien2, type Points } from './duo';
import { acteur } from './acteur';
import { ancien } from './ancien';
import { balle } from './balle';
import { barricade } from './barricade';
import { cerfvolant } from './cerfvolant';
import { chien } from './chien';
import { enfant } from './enfant';
import { eteigneur } from './eteigneur';
import { fils } from './fils';
import { garcon } from './garcon';
import { geant } from './geant';
import { gisant } from './gisant';
import { alite } from './alite';
import { lampe } from './lampe';
import { laveuse } from './laveuse';
import { machiniste } from './machiniste';
import { mere } from './mere';
import { marcheur } from './marcheur';
import { passeur } from './passeur';
import { derniere } from './derniere';
import { porteur } from './porteur';
import { souffleuse } from './souffleuse';
import { souffrant } from './souffrant';
import { vieille } from './vieille';
import { voisin } from './voisin';

export { CONTACT } from './contacts';
export { Coulee, coulerImage } from './encre';
export { petit, CLOCHE_PENDUE, CLOCHE_POSEE, CORDE } from './garcon';
export { FLAMME, grave, SOL } from './garcon.jeu';
export { GRILLE, pointe, SUR_GENOUX } from './geant';
export { instantDuTour } from './marcheur';
export { mainsPorteur } from './porteur';
export type { Duo } from './duo';
export type { Anim, Evenement } from './pose';

const TROUPE: Record<PuppetKind, Personnage<any>> = { chien, enfant, mere, gisant, eteigneur, laveuse, balle, barricade, vieille, fils, voisin, lampe, passeur, souffrant, acteur, machiniste, souffleuse, derniere, porteur, garcon, ancien, cerfvolant, marcheur, geant, alite };
export const PUPPET_ANIMS: Record<PuppetKind, Record<string, Anim>> = { chien: chien.anims, enfant: enfant.anims, mere: mere.anims, gisant: gisant.anims, eteigneur: eteigneur.anims, laveuse: laveuse.anims, balle: balle.anims, barricade: barricade.anims, vieille: vieille.anims, fils: fils.anims, voisin: voisin.anims, lampe: lampe.anims, passeur: passeur.anims, souffrant: souffrant.anims, acteur: acteur.anims, machiniste: machiniste.anims, souffleuse: souffleuse.anims, derniere: derniere.anims, porteur: porteur.anims, garcon: garcon.anims, ancien: ancien.anims, cerfvolant: cerfvolant.anims, marcheur: marcheur.anims, geant: geant.anims, alite: alite.anims };
/** hauteur debout de chacun, à l'échelle 1 */
export const PUPPET_HEIGHT: Record<PuppetKind, number> = { chien: chien.hauteur, enfant: enfant.hauteur, mere: mere.hauteur, gisant: gisant.hauteur, eteigneur: eteigneur.hauteur, laveuse: laveuse.hauteur, balle: balle.hauteur, barricade: barricade.hauteur, vieille: vieille.hauteur, fils: fils.hauteur, voisin: voisin.hauteur, lampe: lampe.hauteur, passeur: passeur.hauteur, souffrant: souffrant.hauteur, acteur: acteur.hauteur, machiniste: machiniste.hauteur, souffleuse: souffleuse.hauteur, derniere: derniere.hauteur, porteur: porteur.hauteur, garcon: garcon.hauteur, ancien: ancien.hauteur, cerfvolant: cerfvolant.hauteur, marcheur: marcheur.hauteur, geant: geant.hauteur, alite: alite.hauteur };

interface Etat {
  kind: PuppetKind; anim: string; t: number;
  q: PuppetPose; vit: PuppetPose; cru: PuppetPose;
  inertie: Inertie; fondu?: number;
  souffle: number; horloge: number; graine: number;
  /** `Puppet.forme`, celle d'avant, et depuis quand elle a changé */
  forme: number; avant: number; depuis: number;
  /** le côté montré, -1 ou 1. Ce qui n'a pas d'épaisseur passe de l'un à l'autre par la tranche */
  cap: number; tour: Tour | null;
  regard: number; dos: number; vise: P | null;
  x: number; z: number;
  c: Record<string, Chaine>; i: Instant; s: unknown;
  /** au loin : on ne redécoupe que `cadence` fois par seconde (0 = à chaque image), `d` à l'horloge `quand` */
  cadence: number; quand: number; ou: number; d: Decoupe | null; /** la ligne où elle était posée, dans le mur */ pied: number;
  encre: Encre; vie: Vie;
}
/** Un habitant de souvenir naît de l'encre et y retourne. `a` : son `alpha` d'avant, `plein` : celui qu'il tient, `fixe` : depuis quand ; `k` : ce qu'il y a de lui, 0..1 ; `voit` : son opacité. */
interface Vie { a: number; plein: number; fixe: number; k: number; part: boolean; voit: number }
/** s qu'il lui faut pour se resserrer, et pour s'en aller */
const NAITRE = 0.6, PARTIR = 0.7;
function vivre(p: Puppet, v: Vie, dt: number, coule: boolean) {
  const a = p.alpha, avant = v.a; v.a = a; if (!(p.echo || p.coule) || !coule) { v.k = 1; v.part = false; v.voit = v.plein = a; return; }
  if (a <= 0.004) { v.k = v.plein = v.fixe = v.voit = 0; v.part = false; return; }
  if (a - avant > 0.5) { v.k = 1; v.fixe = 0; v.part = false; v.voit = v.plein = a; return; } // posé là d'un coup : il y était déjà, hors de vue ou dans une main
  if (Math.abs(a - avant) < 1e-4) { v.fixe += dt; if (v.fixe > 0.05) { v.plein = a; v.part = false; } } else { v.fixe = 0; v.part = a < avant; if (!v.part) v.plein = Math.max(v.plein, a); }
  let but = v.fixe > 0.05 ? a : Math.max(a, Math.min(0.62, a * 9)); // 0.62 : l'opacité de ceux qui restent au loin
  if (v.part && v.fixe === 0) { const s = dt / (avant - a); v.k = Math.min(v.k, a * s / Math.min(PARTIR, v.plein * s)); but = v.plein - 0.6 * (v.plein - a) * lisse(0.9, 2, v.plein * s); } // un long effacement pâlit d'abord, et ne coule qu'à la fin
  else if (v.part) but = v.voit; else if (v.k < 1) v.k = Math.max(v.k, Math.min(v.k + dt / NAITRE, v.fixe > 0.05 ? 1 : a * 1.25));
  v.voit = Math.max(but, v.voit - dt * 4);
}
/** Demi-tour en cours. Chaque pied garde sa place au sol jusqu'à `part`, puis fait son pas en `pose` secondes. */
interface Tour { t: number; T: number; pose: number; pieds: { k: string; x: number; y: number; part: number }[] }
const etats = new WeakMap<Puppet, Etat>();
/** le côté vers lequel il est découpé */
const cote = (p: Puppet) => TROUPE[p.kind].envers ? -p.facing : p.facing;
const geste = (p: Puppet, avant: number) => TROUPE[p.kind].variante?.(p.anim, p.forme ?? 0, avant, p.facing) ?? p.anim;
/** Qui joue avec une balle garde son trait : son bras ne laisse pas de plumes derrière lui, et il ne fond pas d'un geste à l'autre avec elle dans la main. */
const net = (p: Puppet) => (p.charge ? 0.45 : 1);
/** Combien il coule. */
const fluide = (p: Puppet) => { const d = TROUPE[p.kind]; return d.objet?.(p.forme ?? 0) ? 0 : (d.encre ?? 0) * net(p); };
let naissances = 0;
/** De combien deux poses diffèrent, 0..1 : une main qui bouge ne fait pas fondre tout le corps. */
const ecart = (a: PuppetPose, b: PuppetPose) => { let s = 0; for (const k in b) if (k in a) s += Math.min(12, Math.abs(a[k]! - b[k]!) * (/^(m\d|f\d|t\d|b)[xy]$/.test(k) ? 1 : /^(bust|dos|cou|tete|a\d)$/.test(k) ? 0.16 : 0)); return lisse(8, 52, s); };

function cru(def: Personnage, anim: Anim | undefined, t: number): PuppetPose {
  const q: PuppetPose = { ...def.base }; if (anim) anim.jeu(temps(anim, t), q); return q;
}
function naitre(p: Puppet): Etat {
  const def = TROUPE[p.kind], c: Record<string, Chaine> = {}; for (const k in def.liens) c[k] = new Chaine(def.liens[k]!);
  const forme = p.forme ?? 0, nom = geste(p, forme), q = cru(def, def.anims[nom], p.animTime), graine = ++naissances;
  const e: Etat = {
    kind: p.kind, anim: nom, t: p.animTime, forme, avant: forme, depuis: 99, q, vit: {}, cru: q, inertie: new Inertie(), souffle: hacher(graine, 1, 1), horloge: graine * 3.7, graine,
    cap: cote(p) * (q.cap! < 0 ? -1 : 1), tour: null, regard: 0, dos: 1, vise: null, x: p.x, z: p.z, c, i: { q, air: 0, t: 0, dt: 0, du: 0, dv: 0, cible: null, c }, s: null, cadence: 0, quand: 0, ou: 0, d: null, pied: 0, encre: new Encre(), vie: { a: p.alpha, plein: p.alpha, fixe: 0, k: p.alpha < 0.5 ? 0 : 1, part: false, voit: p.alpha },
  };
  etats.set(p, e); return e;
}

export function setAnim(p: Puppet, nom: string, o: { fondu?: number; depuis?: number; relance?: boolean } = {}) {
  if (p.anim === nom && !o.relance && o.depuis === undefined) return;
  const e = etats.get(p) ?? naitre(p); e.fondu = o.fondu; e.t = Infinity; // force le raccord au prochain pas, même vers la même animation
  p.anim = nom; p.animTime = o.depuis ?? 0;
}
/** Regarde (ou vise, selon l'animation) un point du mur. null : le regard retourne au jeu. */
export function lookAt(p: Puppet, cible: { x: number; z: number } | null) { p.lookAt = cible ?? undefined; }

// ───── gestes à deux ─────
const liens = new WeakMap<Puppet, Lien2>();
const reste = (l: Lien2) => l.reste * (1 - lisse(0, l.accord.glisse ?? 0.35, l.t));
const place = (b: Puppet, l: Lien2) => l.autre.x + l.accord.ecart(l.autre.scale, b.scale) * l.autre.facing + reste(l);
/** il fait le tour de l'homme, sur ses jambes */
const TROT = 'court', passe = (l: Lien2) => !!l.accord.passe && Math.abs(reste(l)) > 4;
/** Deux corps qui se touchent ne font qu'une tache : un fil de jour les sépare, comme deux papiers posés l'un sur l'autre. */
const FIL = 84;
const jour = (p: Puppet) => { const l = liens.get(p)!; return passe(l) ? 190 : mel(l.fil, l.accord.fil ?? FIL, lisse(0, 0.3, l.t)); };
/** Met `b` à sa place auprès de `a` et lance leurs deux gestes ensemble. Ensuite, ne bouger que `a`. */
export function duo(a: Puppet, b: Puppet, nom: Duo, o: { fondu?: number } = {}) {
  const accord: Accord = (a.kind === 'acteur' && DUOS_ACTEUR[nom]) || DUOS[nom], fil = liens.has(b) ? jour(b) : accord.fil ?? FIL, l: Lien2 = { autre: a, accord, mene: false, reste: 0, t: 0, fil, face: a.facing }; l.reste = b.x - place(b, l);
  liens.set(b, l); liens.set(a, { autre: b, accord, mene: true, reste: 0, t: 0, fil, face: a.facing });
  if (a.anim !== accord.a) setAnim(a, accord.a, o); if (b.anim !== accord.b && !passe(l)) setAnim(b, accord.b, { ...o, depuis: accord.depuis });
}
/** Chacun redevient libre, là où il est. */
export function seul(p: Puppet) { const l = liens.get(p); if (l && liens.get(l.autre)?.autre === p) liens.delete(l.autre); liens.delete(p); }
/** l'enfant suit : même mur, même hauteur, même demi-tour, et ses pas à la mesure de ceux de l'homme */
function suivre(b: Puppet, l: Lien2, dt = 0) {
  const a = l.autre; if (l.face !== a.facing) { l.face = a.facing; l.fil = l.accord.fil ?? FIL; l.t = 0; l.reste = b.x - place(b, { ...l, reste: 0 }); } const avant = b.x; b.x = place(b, l); // l'homme s'est retourné : l'enfant fait le tour
  b.z = a.z; b.screenId = a.screenId; b.facing = (a.facing * l.accord.sens) as 1 | -1;
  if (l.accord.passe) {
    const va = passe(l); if (va !== (b.anim === TROT)) { setAnim(b, va ? TROT : l.accord.b, { fondu: va ? 0.2 : 0.35 }); if (!va) b.allure = 1; }
    if (va) { if (dt > 0) b.allure = borne(Math.abs(b.x - avant) / dt / (TROUPE[b.kind].anims[TROT]!.vitesse! * b.scale), 0.35, 1.2); return; }
  }
  if (l.accord.pas) b.allure = (a.allure ?? 1) * (TROUPE[a.kind].anims[a.anim]?.vitesse ?? 0) * a.scale / ((TROUPE[b.kind].anims[b.anim]?.vitesse ?? 1) * b.scale);
}
/** Celui qui le mène, s'il suit quelqu'un : sa place et ses pas ne sont pas à lui. */
export const suit = (p: Puppet): Puppet | null => { const l = liens.get(p); return l && !l.mene ? l.autre : null; };
/** les points de `de`, dans le repère de `vers` */
function points(de: Puppet, vers: Puppet): Points | undefined {
  const e = etats.get(de), pts = e?.s ? TROUPE[de.kind].points?.(e.s, e.i) : undefined; if (!pts) return;
  const ea = de.scale * (e!.i.q.ech ?? 1), eb = vers.scale, out: Points = {};
  for (const k in pts) { const o = pts[k]!; out[k] = { u: (de.x + ((e!.i.q.x ?? 0) + o.u) * de.facing * ea - vers.x) * vers.facing / eb, v: (de.z + ((e!.i.q.dz ?? 0) + o.v) * ea - vers.z) / eb }; }
  out.taille = { u: ea / eb, v: 0 }; out.origine = { u: (de.x - vers.x) * vers.facing / eb, v: (de.z - vers.z) / eb }; return out; // `taille` : la grandeur de l'un contre celle de l'autre ; `origine` : où il se tient
}
/** Au moment de peindre, les deux se retouchent l'un l'autre : quel que soit l'ordre où ils ont été mis à jour, les mains se rejoignent. */
function accorder(p: Puppet) {
  const l = liens.get(p); if (!l) return; const a = l.mene ? p : l.autre, b = l.mene ? l.autre : p, lb = liens.get(b), ea = etats.get(a), eb = etats.get(b); if (!lb || !ea?.s || !eb?.s) return;
  suivre(b, lb); eb.cap = ea.cap * lb.accord.sens; eb.x = b.x; eb.z = b.z;
  for (const [q, e, autre] of [[b, eb, a], [a, ea, b], [b, eb, a]] as const) { e.i.autre = points(autre, q); e.i.dt = 0; e.s = TROUPE[q.kind].poser(e.i); }
}
/** De combien son buste se détourne de nous : 180 de dos, 90 de profil, 0 face à nous. Une chose plate dans son dos se voit large de |cos|, et devant lui tant que l'angle dépasse 90. */
export function tournure(p: Puppet): number { return voir(p).i.q.ab ?? 0; }
/** Où se trouve, sur le mur, ce point d'une marionnette : 'main', 'tete', 'epaule'... Pour y poser un objet, une lumière, un bruit. */
export function attache(p: Puppet, nom: string): { x: number; z: number } | null {
  const e = voir(p); accorder(p); const o = TROUPE[p.kind].points?.(e.s, e.i)[nom], ec = p.scale * (e.i.q.ech ?? 1);
  return o ? { x: p.x + ((e.i.q.x ?? 0) + o.u) * Math.sign(e.cap) * ec, z: p.z + ((e.i.q.dz ?? 0) + o.v) * ec } : null;
}

/** Il a changé de côté, mais c'est encore la même image : on la redit depuis l'autre bord, et c'est le geste, ou `pivoter`, qui fera le tour. */
function debord(e: Etat, v: Volte) {
  if (e.s) v.bord?.(e.c, e.s);
  e.cap = -Math.sign(e.cap); e.q = { ...e.q }; if (v.cotes.includes('tf')) { e.dos = -e.dos; if (e.vise) e.vise = { u: -e.vise.u, v: e.vise.v }; } // le regard aussi change de bord
  for (const [a, b] of v.echange ?? []) { [e.q[a], e.q[b]] = [e.q[b]!, e.q[a]!]; [e.vit[a], e.vit[b]] = [e.vit[b] ?? 0, e.vit[a] ?? 0]; }
  for (const k of v.angles) { e.q[k] = 180 - e.q[k]!; e.vit[k] = -(e.vit[k] ?? 0); } for (const k of v.cotes) if (k in e.q) { e.q[k] = -e.q[k]!; e.vit[k] = -(e.vit[k] ?? 0); } for (const k of v.chaines) e.c[k]!.miroir();
}
/** Personne ne s'est chargé du demi-tour : il le fait en vrai. La tête d'abord, le corps suit en passant de face, et les pieds l'un après l'autre. `n` : la pose jouée, vue du nouveau côté. */
/** durée ordinaire d'un demi-tour, en secondes */
const VITE = 0.46;
const TETE: Readonly<Record<string, number>> = { tf: 0.75, tete: 0.75, cou: 0.75 };
function pivoter(p: Puppet, e: Etat, v: Volte, anim: Anim | undefined, n: PuppetPose) {
  const avant = e.cap, ec = p.scale * (n.ech ?? 1); debord(e, v); e.tour = null;
  if (p.alpha < 0.12 || Math.abs(p.x - e.x) > 20 * p.scale) { e.vit = {}; e.inertie = new Inertie(); return; } // on ne l'a pas vu : il est déjà tourné
  const T = anim?.tour ?? v.duree ?? VITE, pieds = v.pieds ?? ['f1', 'f2'], jambe = (k: string) => k[0] === 'g' && !v.pieds, pose = T * (pieds.length > 2 ? 0.45 : 0.52), n2 = cru(TROUPE[p.kind], anim, p.animTime + 1 / 120), nv: PuppetPose = {}, de: PuppetPose = {}, pris = new Set(pieds.flatMap(k => [k + 'x', k + 'y']));
  for (const k in n) nv[k] = (n2[k]! - n[k]!) * 120; for (const k in e.q) if (!pris.has(k) && !jambe(k)) de[k] = e.q[k]!;
  e.inertie.lancer(de, e.vit, n, nv, k => T * ((v.parts ?? TETE)[k] ?? 1));
  // le pied déjà en l'air part le premier
  const l = pieds.map(k => ({ k, x: e.x + ((e.q.x ?? 0) + (e.q[k + 'x'] ?? 0)) * -avant * ec, y: e.q[k + 'y'] ?? 0, part: 0 })); if (l.length === 2 && l[1]!.y > l[0]!.y + 0.3) l.reverse();
  l.forEach((f, i) => { f.part = i * (T - pose) / Math.max(1, l.length - 1); }); e.tour = { t: 0, T, pose, pieds: l };
}
function pieter(p: Puppet, e: Etat, q: PuppetPose, dt: number, plus: Volte['plus']) {
  const r = e.tour!, ec = p.scale * (q.ech ?? 1) * e.cap; r.t += dt;
  for (const f of r.pieds) {
    const u = borne((r.t - f.part) / r.pose), k = lisse(0, 1, u), n = f.k[1]!; if (u >= 1) continue;
    q[f.k + 'x'] = mel((f.x - p.x) / ec - (q.x ?? 0), q[f.k + 'x'] ?? 0, k); q[f.k + 'y'] = mel(f.y * (1 - lisse(0, 0.1, r.t)), q[f.k + 'y'] ?? 0, k) + 4 * k * (1 - k) * 1.3;
    if (f.k[0] === 'f') { q['s' + n] = 2 * k - 1; q['g' + n] = (q['g' + n] ?? 1) * (2 * k - 1); } // le genou tourne avec le soulier
  }
  plus?.(borne(r.t / r.T), q); if (r.t >= r.T) e.tour = null;
}

export function updatePuppet(p: Puppet, dt: number): string[] {
  if (p.dans) { const a = attache(p.dans.qui, p.dans.point); if (a) { p.x = a.x + p.dans.dx; p.z = Math.max(0, a.z + p.dans.dz); } }
  let e = etats.get(p); if (!e || e.kind !== p.kind) e = naitre(p);
  const def = TROUPE[p.kind], evts: string[] = [], l = liens.get(p); if (l) { l.t += dt; if (!l.mene) suivre(p, l, dt); }
  vivre(p, e.vie, dt, fluide(p) > 0); e.depuis += dt; if ((p.forme ?? 0) !== e.forme) { e.avant = e.forme; e.forme = p.forme ?? 0; e.depuis = 0; }
  const nom = geste(p, e.avant), anim = def.anims[nom]; if (nom !== e.anim && geste(p, e.forme) !== p.anim && p.animTime > 0 && e.depuis === 0) p.animTime = 0; // un autre morceau part pendant qu'il cherche le premier : il recommence
  if (!anim && import.meta.env?.DEV) console.warn(`marionnette ${p.kind} : animation inconnue « ${p.anim} »`);

  const autre = () => def.volte?.angles.length ? e.q[def.volte.angles[0]!]! : 0;
  // bascule d'animation ou retour en arrière du temps : on raccorde depuis la pose affichée
  if (e.anim !== nom || p.animTime < e.t - (p.allure === 0 ? 0.5 : 1e-6)) { // à l'arrêt, on peut le parcourir à la main dans les deux sens
    if (def.volte && e.cap * cote(p) < 0 && (anim?.volte || autre() > 90)) { debord(e, def.volte); e.tour = null; }
    const dos = anim?.volte ? 0 : autre(); // interrompu alors qu'il nous montrait l'autre profil : il en revient sans hâte
    const n = cru(def, anim, p.animTime), n2 = cru(def, anim, p.animTime + 1 / 120), nv: PuppetPose = {}; for (const k in n) nv[k] = (n2[k]! - n[k]!) * 120;
    e.inertie.lancer(e.q, e.vit, n, nv, Math.max(e.fondu ?? anim?.fondu ?? 0.4, e.tour ? e.tour.T - e.tour.t : 0, dos > 90 ? (def.volte!.duree ?? VITE) * dos / 180 : 0)); const T = e.fondu ?? anim?.fondu ?? 0.4; if (def.encre && !l) { const k = ecart(e.q, n); e.encre.fondre(def.encre * net(p) * (anim?.vitesse || def.anims[e.anim]?.vitesse ? lisse(0.85, 1, k) : k), borne(T * 1.25, 0.3, 0.8)); } e.fondu = undefined; e.anim = nom;
  }
  const av = p.animTime; p.animTime += dt * (p.allure ?? 1); e.t = p.animTime;
  if (anim && (anim.avance || anim.hausse)) {
    const a = temps(anim, av), b = temps(anim, p.animTime), fait = (f?: (t: number) => number) => f ? (f(b) - f(a) + (b < a && anim.boucle ? f(anim.duree) : 0)) * p.scale : 0;
    p.x += p.facing * fait(anim.avance); p.z += fait(anim.hausse);
  }
  if (anim?.evts && dt > 0) for (const v of anim.evts) {
    const a = temps(anim, av), b = temps(anim, p.animTime); // b < a : on vient de boucler, et la boucle ne repart pas toujours du début
    if (b < a ? v.t >= a || (v.t >= (anim.reprise ?? 0) && v.t < b) : v.t >= a && v.t < b) evts.push(v.nom);
  }

  if (evts.includes('chute') && p.forme !== 15) { p.forme = 15; e.avant = e.forme; e.forme = 15; e.depuis = 0; } // l'Acteur, à son dernier salut : il n'y a plus que le chapeau
  if (evts.includes('tourne')) p.facing = -p.facing as 1 | -1; // le geste fait lui-même son demi-tour

  // la pose jouée, avant les ajouts du vivant (c'est elle que les raccords prolongent)
  const q = cru(def, anim, p.animTime), bord = cote(p) * (q.cap! < 0 ? -1 : 1), tourne = e.cap * bord < 0;
  if (tourne && def.volte) { pivoter(p, e, def.volte, anim, q); if (def.encre && !l && e.tour && !def.volte.angles?.length) e.encre.fondre(def.encre, e.tour.T * 1.15); }
  e.inertie.avancer(dt); e.inertie.ajouter(q); if (e.tour) pieter(p, e, q, dt, def.volte?.plus);
  if (dt > 0) for (const k in q) e.vit[k] = (q[k]! - (e.q[k] ?? q[k]!)) / dt;
  e.q = { ...q };

  // souffle, dérive lente, tremblement
  const h = e.horloge += dt, peur = p.dread, g = e.graine;
  const s0 = e.souffle % 1; e.souffle += dt * (q.rf ?? 0.26) * (1 + peur * 1.6); const u = e.souffle % 1; if (def.expire && s0 < 0.4 && u >= 0.4) evts.push('souffle');
  const air = u < 0.4 ? lisse(0, 0.4, u) : 1 - lisse(0.4, 0.96, u);
  const tr = (q.trem ?? 0) + peur * 0.9; let n = 0;
  for (const k in def.tremble) { n++; const a = def.tremble[k]!; q[k]! += a * (0.16 * (q.vif ?? 1) * bruit(h * 0.45, g + n) + (tr ? tr * (0.7 * bruit(h * 13, g + n * 3) + 0.4 * bruit(h * 5, g + n * 5)) : 0)); }

  // ce qui n'a pas d'épaisseur pivote sur la tranche
  e.cap += Math.max(-dt / 0.13, Math.min(dt / 0.13, bord - e.cap));

  const sens = e.cap < 0 ? -1 : 1, ec = p.scale * (q.ech ?? 1);
  let du = (p.x - e.x) / ec * sens, dv = (p.z - e.z) / ec; if (Math.abs(du) > 12 || Math.abs(dv) > 12) { du = dv = 0; for (const k in e.c) e.c[k]!.lacher(); }
  e.x = p.x; e.z = p.z;
  // regard : le poids monte et retombe en douceur ; la cible elle-même est suivie avec un léger retard
  const L = p.lookAt, kk = 1 - Math.exp(-dt * 7);
  if (L) { const c = { u: (L.x - p.x) / ec * sens, v: (L.z - p.z) / ec }; e.vise = e.vise && e.regard > 0.02 ? { u: mel(e.vise.u, c.u, kk), v: mel(e.vise.v, c.v, kk) } : c; }
  e.regard += ((L ? 1 : 0) - e.regard) * kk;
  if (p.tour !== undefined) q.tour = p.tour; if (p.ecrase !== undefined) q.ecrase = p.ecrase; if (p.etire) { q.etire = p.etire; q.vers = p.vers ?? 0; } if (p.charge) { q.charge = 1; q.balle = 0; }
  const inst: Instant = { q, air, t: h, dt, du, dv, cible: e.regard > 0.02 ? e.vise : null, c: e.c, chapeau: p.chapeau, forme: p.forme, avant: e.avant, depuis: e.depuis, echelle: p.scale, bas: Math.max(0, -p.z / ec), mueVoulue: p.mue, patron: p.patron, tenu: p.tenu, laisse: e.i.laisse, autre: l && points(l.autre, p), bord: Math.sign(e.cap) * cote(p) };
  if (inst.cible) {
    const tete = def.tete(e.s ?? def.poser({ ...inst, dt: 0 }));
    const arr = inst.cible.u < tete.u - 5 ? -1 : inst.cible.u > tete.u - 1 ? 1 : Math.sign(e.dos); e.dos += Math.max(-dt * 9, Math.min(dt * 9, arr - e.dos));
    def.regarder(q, inst.cible, tete, e.regard, e.dos);
  }
  e.i = inst; e.s = def.poser(inst); if (tourne && l?.mene) updatePuppet(l.autre, 0); return evts; // celui qu'il mène tourne avec lui, dans la même image
}

const calque = new Calque(), plume = new Plume(calque);
const voir = (p: Puppet) => { const e = etats.get(p); if (e?.s && e.kind === p.kind) return e; updatePuppet(p, 0); return etats.get(p)!; };
const largeur = (c: number) => { const s = Math.sin(c * Math.PI / 2); return Math.abs(s) < 0.12 ? (c < 0 ? -0.12 : 0.12) : s; };

/** Pour qui est loin ou nombreux : son découpage n'est refait que `cadence` fois par seconde. Le geste reste entier, l'image saute un peu, comme un dessin animé. */
export function auLoin(p: Puppet, cadence = 9) { const e = etats.get(p) ?? naitre(p); e.cadence = cadence; e.quand = e.horloge + hacher(e.graine, 5, 2) / cadence; }

/** Celle que la vue suit a déjà son pixel ; qui lui donne la main garde ses distances avec ce pixel-là. */
const colonne = (p: Puppet) => { const a = liens.get(p)?.autre; return p.px ?? (a?.px !== undefined ? a.px + Math.round(p.x - a.x) : Math.round(p.x)); };

/** Une ombre devient une autre : ce qu'on voyait de `de` coule dans la forme de `vers`, qui prend sa place dès cette image (`de` n'est plus à montrer). Faux s'il n'y avait rien à verser. */
export function verser(de: Puppet, vers: Puppet, T = 0.55) { const a = etats.get(de); if (!a?.d || de.alpha < 0.12) return false; const b = voir(vers); return b.encre.heriter(a.d, colonne(de), a.pied, b.horloge, colonne(vers), 0.7, T); }

/** Avant de la peindre : ce qui, dans son corps, est en retard sur le geste. */
function plier(e: Etat, def: Personnage<any>, force: number, ec: number, ox: number, X: number, Y: number) {
  const s = e.encre.souple, m = def.matiere?.(e.s, e.i), dt = e.encre.depuis(e.horloge, ox); plume.souple = null;
  const l = def.articulations(e.s, e.i).map((o, k): Noeud => { const [g, bloc] = m?.[k] ?? [o.v < 3 ? 0 : 0.6, 0]; return { x: plume.X(o), y: plume.Y(o), g, bloc: bloc * ec }; });
  s.avancer(l, -X, -Y, dt, force); if (s.actif) plume.souple = s;
}
/** px² d'encre qui peuvent couler ensemble (celle qui fond compte pour `FOND` fois sa taille) : deux adultes qui fondent, ou cinq qui marchent, une milliseconde en tout, plier compris (`PLI` par ombre de plus). Au-delà, les plus petites plient sans couler. */
const NAPPE = 26000, FOND = 2.6, PLI = 2000;
function partager(l: readonly Puppet[]) {
  const o = l.filter(p => fluide(p) && p.alpha > 0.12 && etats.has(p)), H = (p: Puppet) => TROUPE[p.kind].hauteur * p.scale; let reste = NAPPE - PLI * (o.length - 1); if (o.length > 1) o.sort((a, b) => H(b) - H(a));
  for (const p of o) { const e = etats.get(p)!.encre, a = H(p) ** 2 * (e.coule ? FOND : 1); if (a > reste && !e.fond) e.renoncer(); else { e.mince = false; reste -= a; } }
}
/** Peint les marionnettes dans un tampon RGBA 480x270 (utilisable hors navigateur). */
export function peindre(scene: Pick<Scene, 'cam' | 'puppets' | 'screens' | 'time'>, out: Uint8ClampedArray) {
  new Uint32Array(out.buffer, out.byteOffset, out.length >> 2).fill(0xff000000); // noir opaque
  const cx = Math.round(scene.cam.x), cy = Math.round(scene.cam.y);
  for (const p of scene.puppets) if (liens.has(p)) { voir(p); accorder(p); }
  partager(scene.puppets);
  // qui monte sur des épaules passe derrière la tête qui le porte
  const suite = scene.puppets.flatMap(p => { const l = liens.get(p); return !l?.accord.derriere || (l.mene ? l.autre : p).animTime < (l.accord.devant ?? 0) || !scene.puppets.includes(l.autre) ? p : l.mene ? [l.autre, p] : []; });
  for (const p of suite) {
    if (p.alpha <= 0.004) continue;
    const ecran = scene.screens.find(s => s.id === p.screenId); if (!ecran && !p.floor) continue;
    const e = voir(p), def = TROUPE[p.kind], q = e.i.q, ec = p.scale * (q.ech ?? 1), cap = largeur(e.cap) * ec;
    const sol = p.floor, X = colonne(p) - cx + 0.5 + (q.x ?? 0) * Math.sign(e.cap) * ec, dz = (q.dz ?? 0) * ec, H = def.hauteur * p.scale;
    const Y = Math.round(sol ? sol.y : ecran!.y - p.z) - cy, monte = sol ? { x: sol.dx / H, y: sol.dy / H } : { x: (p.penche ?? 0) / H, y: -1 };
    if (X < -140 || X > VIEW_W + 140 || Y < -140 || Y > VIEW_H + 180) continue;
    const fx = p.fin ? p.x - Math.round(p.x) : 0, fy = p.fin && ecran ? ecran.y - p.z - cy - Y : 0;
    const O = colonne(p) - cx; // la découpe est relative à ce point entier : elle suit la caméra sans être refaite
    const ou = O * 1000 + Y, bord = X < 50 || X > VIEW_W - 50 || Y < 70 || Y > VIEW_H; // coupée par le bord de l'image, elle doit suivre la caméra pour de vrai
    const nait = e.vie.k;
    const rond = def.perle?.(e.s, e.i);
    if (rond) { const R = (k: number) => k * ec, x = X + fx - O + R(rond.o.u), y = fy - R(rond.o.v); e.d = perle(x, y, R(rond.rx), R(rond.ry), { x: x + R(rond.couture.u), y: y - R(rond.couture.v), v: rond.jour }, p.echo ? def.contour ?? 1 : p.lisere ?? 0, p.fil ?? 0, rond.vers); e.pied = Y + cy; }
    else if (!e.d || !e.cadence || nait < 1 || e.horloge >= e.quand || (bord && ou !== e.ou)) {
      plume.viser({ x: X + fx + monte.x * dz, y: Y + fy + monte.y * dz, ux: cap, uy: 0, vx: monte.x * ec, vy: monte.y * ec, peur: p.dread, t: e.horloge, h: def.hauteur });
      const vif = e.cadence || p.alpha < 0.12 ? 0 : fluide(p); plume.durs = vif && !e.encre.versee ? [] : null; if (vif) plier(e, def, vif, ec, O + cx, O, Y); else e.encre.oublier();
      def.dessiner(plume, e.s, e.i);
      for (const o of def.oeil(e.s, e.i)) plume.oeil(o, p.eyes);
      plume.souple = null; if (vif && !e.encre.mince) e.encre.passer(calque, e.horloge, cx, cy, O + cx, Y + monte.y * dz, vif, !sol); else if (vif) e.encre.passerSans(e.horloge, O + cx); plume.poserDurs();
      calque.herisser(p.dread, Math.floor(e.horloge * 11), Math.floor(X), Y, -Math.sign(cap)); def.meuble?.(plume, e.s, e.i);
      const o = p.quitte; if (o && ecran && o.tete + o.pieds < 2) calque.resserrer(o, o.x - cx, Math.round(ecran.y) - cy - o.z - 1, r => mel(o.pieds, o.tete, lisse(0.1, 0.9, (o.z + r - p.z) / H)));
      if (nait < 1) couler(calque, nait, p.coule === 'sol' ? !(sol && sol.dy > 0) : e.vie.part, cx, cy, e.horloge, e.graine);
      e.d = calque.detacher(O, Y, p.echo ? def.contour ?? 1 : p.lisere ?? 0, liens.has(p) ? jour(p) : Math.max(p.fil ?? 0, FIL * (q.touche ?? 0)), p.echo ? 1 : p.lisere); e.quand = e.horloge + 1 / (e.cadence || 1); e.ou = ou; e.pied = Y + cy;
    }
    // un écran plus proche de nous (drap tendu devant le mur) masque la marionnette du fond
    const devant = sol ? [] : scene.screens.filter(s => s.y > ecran!.y), E = ecran, c = p.cadre;
    poser(out, e.d, O, Y, p.echo || p.coule ? e.vie.voit : p.alpha, (x, y) => {
      const wx = x + cx, wy = y + cy;
      if (sol) return sol.nord !== undefined && wy < sol.nord; // sinon l'ombre couchée remonterait sur le mur
      if (wx < E!.x0 || wx >= E!.x1 || wy < E!.y - E!.z1 || wy >= E!.y - E!.z0) return true;
      if (c && (wx < c.x0 || wx >= c.x1 || wy < E!.y - c.z1 || wy >= E!.y - c.z0)) return true;
      for (const s of devant) if (wx >= s.x0 && wx < s.x1 && wy >= s.y - s.z1 && wy < s.y - s.z0) return true;
      return false;
    });
  }
}

let image: ImageData | null = null;
export function paintShade(ctx: OffscreenCanvasRenderingContext2D | CanvasRenderingContext2D, scene: Scene) {
  image ??= ctx.createImageData(VIEW_W, VIEW_H); peindre(scene, image.data); ctx.putImageData(image, 0, 0);
}

/** Ce que cette marionnette a d'allumé en main ou devant elle : où, sur le mur, et avec quelle force. Pour y poser une vraie lumière. */
export function flamme(p: Puppet): { x: number; z: number; v: number } | null {
  const e = voir(p), f = TROUPE[p.kind].flamme?.(e.s, e.i), ec = p.scale * (e.i.q.ech ?? 1); return f ? { x: p.x + ((e.i.q.x ?? 0) + f.o.u) * Math.sign(e.cap) * ec, z: p.z + ((e.i.q.dz ?? 0) + f.o.v) * ec, v: f.v * p.alpha } : null;
}

/** Où ses articulations se voient sur le mur, chemin et demi-tour compris. */
export function visibles(p: Puppet): { x: number; z: number }[] { const e = voir(p), ec = p.scale * (e.i.q.ech ?? 1), cap = largeur(e.cap) * ec; return TROUPE[p.kind].articulations(e.s, e.i).map(o => ({ x: p.x + (e.i.q.x ?? 0) * Math.sign(e.cap) * ec + o.u * cap, z: p.z + ((e.i.q.dz ?? 0) + o.v) * ec })); }
/** Largeur montrée, 0..1 : sous 1, c'est un carton qu'on voit par la tranche. */
export const tranche = (p: Puppet) => { const e = voir(p); return Math.abs(largeur(e.cap)); };
/** Positions des articulations, pour mesurer la continuité du mouvement. `fixe` : dans le sens du mur, et non dans son repère, qui se retourne avec lui. */
export function articulations(p: Puppet, fixe = false): P[] { const e = voir(p); accorder(p); const l = TROUPE[p.kind].articulations(e.s, e.i); return fixe && e.cap < 0 ? l.map(o => ({ u: -o.u, v: o.v })) : l; }

/** Croquis du carnet : le contour repassé à la plume sèche, l'ombre rendue par des hachures, les jours laissés blancs. */
export function drawPuppetIcon(ctx: OffscreenCanvasRenderingContext2D | CanvasRenderingContext2D, kind: PuppetKind, x: number, y: number, h: number, o: { anim?: string; t?: number; facing?: 1 | -1; encre?: string } = {}) {
  const { anim = 'debout', t = 0, facing = 1, encre = '#2a2140' } = o, def = TROUPE[kind], X = VIEW_W >> 1, Y = 200;
  const p: Puppet = { kind, x: X, z: 0, screenId: '', scale: h / def.hauteur, facing, anim, animTime: Math.max(0, t - 0.8), alpha: 1, eyes: 0, dread: 0 };
  do updatePuppet(p, 1 / 60); while (p.animTime < t); // laisse le temps aux tissus de se poser
  const e = etats.get(p)!, ec = p.scale * (e.i.q.ech ?? 1);
  plume.viser({ x: X + 0.5 + (e.i.q.x ?? 0) * ec * facing, y: Y - (e.i.q.dz ?? 0) * ec, ux: ec * facing, uy: 0, vx: 0, vy: -ec, peur: 0, t: 0, h: def.hauteur });
  def.dessiner(plume, e.s, e.i); def.meuble?.(plume, e.s, e.i); const s = calque.silhouette(); ctx.fillStyle = encre;
  for (let j = s.y; j < s.y + s.h; j++) for (let i = s.x; i < s.x + s.w; i++) {
    if (!s.plein(i, j)) continue;
    const bord = !s.plein(i - 1, j) || !s.plein(i + 1, j) || !s.plein(i, j - 1) || !s.plein(i, j + 1), sec = hacher(i, j, 5);
    if (bord ? sec < 0.07 : s.perce(i, j) || (i + j) % 3 !== 0 || sec < 0.12) continue;
    ctx.fillRect(Math.round(x) + i - X, Math.round(y) + j - Y, 1, 1);
  }
  calque.vider();
}
