/**
 * LE MUR DU BAS : après (docs/SPOILERS_HISTOIRE.md §7 E, 5 et 6). Le réveil se joue sans nous : c'est la vraie première marche de la partie.
 * Puis nos dos : une flaque de lumière par « derrière toi », avec l'objet qu'on tenait et l'hésitation qu'on a eue. Ce qui manque est remplacé par une scène de secours.
 */
import { voxelFrame } from '../art/voxsprite';
import { MODELS } from '../art/models/index';
import type { DrawSprite, Flip, ItemId, RGB } from '../core/types';
import { lookAt, setAnim } from '../puppets/index';
import { OBJETS } from '../world/traces';
import type { Script } from './api';
import { decor } from './fond.image';
import { FOND, PLACE } from './fond.room';
import { PLAN } from './frise.room';
import { PUITS } from './puits.room';
import { HOMME, PAS, pendant, type Frise } from './frise.scene';

const R = PLAN.retour, N = PLAN.nuit;

// ───── la première marche ─────
/** Un bout de chemin : jusqu'où, puis combien de temps il hésite. */
export interface Bout { x: number; pause: number }
const CORPS = 191, DEVANT = CORPS + 21, MARCHE = { vite: 44, total: 8 };
/** Sans trace, un homme qui se réveille : il cherche la sortie, puis il voit. */
const SECOURS: Bout[] = [{ x: 402, pause: .6 }, { x: 352, pause: .3 }, { x: 372, pause: .7 }, { x: DEVANT, pause: 0 }];
/**
 * Des relevés de l'éveil (ms, puis x, y, état) aux allers et retours qu'il a faits, assez courts pour qu'on les regarde : on garde ses demi-tours et ses arrêts,
 * et quand il a trop erré, on oublie les plus petits d'abord ; le plus grand reste toujours. Il finit toujours devant celui qui est couché.
 */
export function chemin(trace: readonly number[] | undefined, x0: number): Bout[] {
  if (!trace || trace.length < 10) return SECOURS; const ms = trace[0]!, xs: number[] = []; for (let i = 1; i + 2 < trace.length; i += 3) xs.push(trace[i]!);
  let l: Bout[] = [], ici = x0, sens = 0, arret = 0;
  for (const x of xs) {
    const d = x - ici; if (Math.abs(d) < 3) { arret += ms / 1000; continue; } const s = Math.sign(d);
    if ((s !== sens || arret > .7) && sens) l.push({ x: ici, pause: Math.min(.8, arret * .5) }); sens = s; arret = 0; ici = x;
  }
  l = l.map(b => ({ ...b, x: Math.max(130, Math.min(500, b.x)) })); const dure = () => { let q = x0, t = 0; for (const b of [...l, { x: DEVANT, pause: 0 }]) { t += Math.abs(b.x - q) / MARCHE.vite + b.pause; q = b.x; } return t; };
  /** ce que coûte un détour : le chemin qu'on gagne en l'oubliant */
  const gain = (i: number) => { const a = l[i - 1]?.x ?? x0, b = l[i]!, c = l[i + 1]?.x ?? DEVANT; return (Math.abs(b.x - a) + Math.abs(c - b.x) - Math.abs(c - a)) / MARCHE.vite + b.pause; };
  const oublie = (seuil: number) => { let k = -1, m = seuil; l.forEach((_, i) => { const g = gain(i); if (g < m) { m = g; k = i; } }); if (k < 0) return false; l.splice(k, 1); return true; };
  while (oublie(.3)); while (l.length > 1 && dure() > MARCHE.total && oublie(1e9)); return [...l, { x: DEVANT, pause: 0 }];
}

export function* reveil(f: Frise): Script {
  const { w, nous: n } = f, dx = R.dx, J = PUITS.ambience, tas = { x: PLACE.tas.x + dx, y: PLACE.tas.y + R.dy }; w.post.fade = 1; f.mur.lache(); f.saute(PLACE.pere + dx, { vers: 0, bords: [R.x0 + dx, R.x1 + dx] }); f.vent('fond'); f.eauVers(R);
  n.alpha = 0; n.scale = 1; n.forme = 0; f.air = { mur: J.ambient, sol: J.ambientGround, brume: J.fogAmount }; w.ambience.sunDir = J.sunDir; f.eclaire(0); f.souvenir(0); f.tombe(1, .1);
  const manteau = w.addObject('manteau', { x: FOND.spawn.corps!.x - 1 + dx, y: FOND.spawn.corps!.y + R.dy, z: 0 }, 0, 0, { pickable: false }), jour = J.shafts.map(s => ({ ...s, x0: s.x0 + dx, x1: s.x1 + dx, top: s.top + R.dy, bottom: s.bottom + R.dy })); manteau.castsShadow = false; let clair = 0; f.pas = () => { w.ambience.shafts = jour.map(s => ({ ...s, strength: s.strength * clair })); w.ambience.sunColor = J.sunColor.map(v => v * clair) as RGB; };
  yield .8; w.audio.hush?.(null, 2);
  // des années : le jour baisse, revient, et chaque fois il y a une chose de plus
  for (const id of ['drap', 'branche'] as const) { clair = 1; w.crow(tas, { carrying: id, drop: .2, seconds: 1.5 }); yield .7; w.run(w.fade(0, .7)); yield 2.9; yield* w.fade(1, .6); w.crow(null); for (const o of [...w.objects]) if (o !== manteau) w.removeObject(o.uid); }
  w.addObject('tas_puits', { ...tas, z: 0 }).castsShadow = false; f.eclaire(.7); n.alpha = 1; setAnim(n, 'tas', { fondu: 0 }); yield .4; f.son('bell', tas.x, { gain: .45, rate: 1.7 }); yield* w.fade(0, .9); yield 1.1;
  // l'ombre du tas se lève. Et là, sans nous : ses pas, les vrais
  setAnim(n, 'debout', { fondu: 1.4 }); f.son('cape', n.x, { gain: .4 }); yield 1.3; f.cadre(-22);
  for (const b of chemin(w.traces.data.eveil, PLACE.pere)) { yield* marcheVers(f, b.x + dx); if (b.pause) { setAnim(n, 'debout', { fondu: .25 }); yield b.pause; } }
  // celui qui dort. Il se penche
  n.allure = 1; n.facing = -1; setAnim(n, 'se_penche'); yield 2.6;
  if (w.flags.puits_petit) { setAnim(n, 'prend_manteau', { fondu: .5 }); n.allure = 1.25; yield 1.2; w.removeObject(manteau.uid); f.son('crumple', n.x - 14, { gain: .35 }); yield 3.9; n.allure = 1; } else { yield 1.6; setAnim(n, 'debout', { fondu: .9 }); yield .7; }
  f.cadre(20); w.run((function* (): Script { yield .9; f.tombe(0, 1.6); yield* pendant(1.6, k => { clair = 1 - k; }); })()); yield* marcheVers(f, n.x + 104);
  f.pas = null; w.ambience.shafts = []; w.ambience.sunColor = [0, 0, 0]; w.post.fade = 1; for (const o of [...w.objects]) w.removeObject(o.uid);
}
function* marcheVers(f: Frise, x: number): Script {
  const n = f.nous, s = Math.sign(x - n.x) || 1, fin = MARCHE.vite; let v = 0; n.facing = s as 1 | -1; setAnim(n, 'court', { fondu: .3 });
  while ((x - n.x) * s > .5) { v += (Math.min(fin, 10 + Math.abs(x - n.x) * 3.4) - v) * .13; n.x += s * v * PAS; n.allure = Math.max(.5, v / 33); yield 0; }
}

// ───── nos dos ─────
interface Tableau {
  id: string; coups: number; /** sans trace, ce qu'il tenait */ secours: ItemId; air: string;
  /** Jamais deux fois la même image : il frappe ; il frappe à peine ; il attend assis ; il s'en va. */
  petit: 'frappe' | 'espere' | 'attend' | 'part';
  /** combien de pas avant la lampe, px ; ce qu'il attend avant de frapper, s ; combien l'image tient après, s. De moins en moins : on a compris */
  pas: number; avant: number; apres: number;
}
/** Dans l'ordre où l'enfant est venu. Un épisode de plus : une ligne ici, et `World.behind(id, …)` là-bas. */
export const TABLEAUX: Tableau[] = [
  { id: 'cour', coups: 3, secours: 'chapeau', air: 'cour', petit: 'frappe', pas: 52, avant: .75, apres: 2 }, { id: 'lampes', coups: 3, secours: 'cage', air: 'lampes', petit: 'espere', pas: 38, avant: .5, apres: 1.3 },
  { id: 'salle', coups: 2, secours: 'chandelier', air: 'salle', petit: 'attend', pas: 26, avant: .45, apres: .8 }, { id: 'camp', coups: 1, secours: 'cerfvolant', air: 'grenier', petit: 'part', pas: 14, avant: .3, apres: 1.1 },
];
/** Une pose de l'objet, et combien de temps on l'a gardée, s. */
export interface Pose { objet: ItemId; flip: Flip; yaw: number; t: number }
/** Ce qu'il avait en main pendant ces dix secondes. Trop de tours : seulement les derniers. Rien en main : rien. */
export function gestes(trace: readonly number[] | undefined, secours: ItemId): Pose[] {
  if (!trace || trace.length < 11) return [{ objet: secours, flip: 0, yaw: 0, t: 1.4 }, { objet: secours, flip: 0, yaw: 1, t: 1 }];
  const l: Pose[] = []; for (let i = 10; i < trace.length; i += 4) { const m = trace[i]!, objet = OBJETS[Math.floor(m / 48) - 1], d = l.at(-1); if (!objet) continue; const flip = (Math.floor(m / 16) % 3) as Flip, yaw = m % 16; if (d && d.objet === objet && d.flip === flip && d.yaw === yaw) d.t += .25; else l.push({ objet, flip, yaw, t: .25 }); }
  return l.slice(-6);
}
const TEMPO = (n: number) => (n > 2 ? .38 : .5), GESTE = { frappe: 'frappe_bas', espere: 'frappe_las', attend: 'frappe_assis', part: 'frappe_las' };

export function* dos(f: Frise): Script {
  const { w, nous: n, mur: m } = f; w.post.fade = 1; f.tombe(0, .01); f.air = { mur: [.05, .045, .1], sol: [.04, .035, .08], brume: 0 }; f.souvenir(0); f.eclaire(0); n.scale = HOMME; n.alpha = 1; n.forme = 0; f.halo.radius = 150; yield .5; w.audio.hush?.(null, 1);
  for (const [i, q] of TABLEAUX.entries()) { yield* tableau(f, q, N.x[i]!); if (i === 1) w.prepare('fond', 'retour'); }
  w.post.fade = 1; f.halo.radius = 230; m.lache();
}
function* tableau(f: Frise, q: Tableau, X: number): Script {
  const { w, nous: n, mur: m } = f, vu = w.flags['dos_' + q.id] === 1; f.saute(X - q.pas, { vers: q.pas - 12 }); f.vent(q.air); setAnim(n, 'debout', { fondu: 0 }); f.pose(X + 27, 'posee'); f.brule(1, true); f.feu.radius = 172; f.tombe(1, .9); w.run(w.fade(0, .5)); f.cadre(-4);
  // on arrive ; si l'on ne pousse plus, les pas viennent tout seuls : il fait noir, il n'y a rien d'autre à voir
  m.reprend('debout'); m.x1 = X; let calme = 0; while (n.x < X - .5) { if (m.libre) { calme = m.pousse ? 0 : calme + PAS; if (calme > 1.6) { m.lache(); yield* f.va(n, X, 34, 'marche', 15); } } yield 0; }
  m.reprend('debout'); m.refuse('partout');
  // la lampe devant, l'objet devant la lampe ; et derrière, dans la lumière cette fois, celui qu'on n'a pas vu
  const poses = gestes(w.traces.data['dos_' + q.id], q.secours), tempo = TEMPO(q.coups), dure = q.avant + q.coups * tempo, objet: DrawSprite | null = poses.length ? f.dessin({ frame: voxelFrame(MODELS[poses[0]!.objet]!, poses[0]!.yaw, poses[0]!.flip), x: X + 17, y: PLAN.bas + 1, z: 17, alpha: 0, tint: [0, 0, 0] }) : null, total = poses.reduce((s, p) => s + p.t, 0);
  if (objet) f.apparait(objet, 1, .3); f.clarte = X - 58; f.eclaire(.8); const deja = q.petit === 'attend' || q.petit === 'part', e = f.quelquun('petit', 'enfant', X - 49, { facing: 1, anim: q.petit === 'attend' ? 'attend_assis' : 'debout', alpha: 0 }); f.apparait(e, 1, deja ? .2 : .6); if (!deja) lookAt(e, { x: X, z: 44 });
  w.run((function* (): Script { for (const [k, p] of poses.entries()) { if (k) { objet!.frame = voxelFrame(MODELS[p.objet]!, p.yaw, p.flip); f.son('item_rotate', X + 17, { of: p.objet, gain: .5 }); } yield Math.max(.16, p.t * Math.min(1, dure / Math.max(.1, total))); } })());
  yield q.avant; lookAt(e, null); for (let k = 0; k < q.coups; k++) { setAnim(e, GESTE[q.petit], { relance: true, fondu: k ? .06 : .16 }); yield .165; f.son('knock', e.x, { gain: q.petit === 'frappe' ? .85 : .6, rate: 1.18 + .05 * Math.sin((k + 1) * 4) }); yield tempo - .165; }
  if (vu) {
    // cette fois-là, on s'était retourné : on se voit le faire
    m.lache(); m.refuse(null); yield .3; if (objet) f.apparait(objet, 0, .3); setAnim(n, 'se_retourne'); yield 2.2; lookAt(e, { x: X, z: 40 }); setAnim(e, 'assis', { fondu: .8 }); yield 1.9;
  } else {
    // on tourne l'objet encore d'un cran. Lui, le poing reste en l'air ; ou la tête tombe ; ou il la pose sur ses genoux ; ou il n'est plus là
    if (q.petit === 'espere') setAnim(e, 'baisse_tete', { fondu: .3 }); else if (q.petit === 'attend') setAnim(e, 'assis', { fondu: .5 }); else if (q.petit === 'part') w.run((function* (): Script { w.run((function* (): Script { yield .9; f.apparait(e, 0, .6); })()); yield* f.va(e, X - 96, 27); })());
    yield q.apres * .3; const p = poses.at(-1); if (objet && p) { objet.frame = voxelFrame(MODELS[p.objet]!, (p.yaw + 1) % 16, p.flip); f.son('item_rotate', X + 17, { of: p.objet, gain: .55 }); } yield q.apres * .7;
  }
  f.tombe(0, .55); yield* w.fade(1, .6); m.lache(); m.refuse(null); w.extraSprites = w.extraSprites.filter(s => s !== objet); f.retire('petit', 'lampe'); f.lampe = null; f.feu.radius = 240; f.clarte = null; f.eclaire(0);
}

/** Le mur du fond, encore. Tout y est comme on l'a laissé. */
export function* retour(f: Frise): Script {
  const { w, nous: n, mur: m } = f, dx = R.dx; w.post.fade = 1; f.pressee = false; f.saute(216 + dx, { vers: 22, bords: [PLAN.vue.retour[0] + dx, PLAN.vue.retour[1] + dx + 480] }); f.vent('fond'); f.eauVers(R); f.air = { mur: FOND.ambience.ambient, sol: FOND.ambience.ambientGround, brume: FOND.ambience.fogAmount }; f.eclaire(0); f.tombe(1, .01); f.souvenir(0);
  setAnim(n, 'debout', { fondu: 0 }); n.forme = 0; n.scale = HOMME; decor(w, { dx: R.dx, dy: R.dy, ombres: false }); yield .4; m.reprend('debout'); m.x1 = 300 + dx; w.run(w.fade(0, 1.7));
  let calme = 0; while (n.x < 262 + dx || w.post.fade > 0) { if (m.libre) { calme = m.pousse ? 0 : calme + PAS; if (calme > 5) { m.lache(); yield* f.va(n, 263 + dx, 22, 'marche', 15); m.reprend('debout'); } } yield 0; }
  w.goto('fond', 'retour', { net: true });
}
