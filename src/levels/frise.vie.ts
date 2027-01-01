/**
 * LE MUR DU HAUT : ce qu'il a vécu, dans l'ordre (docs/SPOILERS_HISTOIRE.md §7 E, 1 à 4). Le joueur marche, lève, frappe, rampe ;
 * là où l'image refuse, c'est qu'il pousse et que rien ne répond. Aucune attente ne dépend d'un geste qu'il pourrait ne pas trouver.
 */
import type { DrawSprite, Puppet } from '../core/types';
import { attache, CONTACT, duo, lookAt, seul, setAnim } from '../puppets/index';
import type { Script } from './api';
import { barreau, battant, bout, debris, gueule, moignon, porteOuverte, rais, vitres } from './frise.dessins';
import { PLAN } from './frise.room';
import { doux, HOMME, PAS, pendant, type Frise } from './frise.scene';

const S = PLAN.soir, L = PLAN.lavoir.dx, P = PLAN.maison;
/** Où il s'arrête au pied des marches ; combien de temps il garde le bras en l'air, le second soir, s. */
const PIED = 24, ATTEND = 4.6;
/** Au chevet : les places de l'épisode 1 (`BEDSIDE`, src/levels/lavoir.ts), sur ce mur-ci ; le petit un pas plus loin, pour que sa toux ne le plie pas dans notre dos. */
const LIT = { place: 407 + L - CONTACT.lampe, malade: 441 + L, laveuse: 454 + L, petit: 363 + L };
/** Où s'arrête celui qui porte : le visage est alors au bout de notre bras. */
const VISAGE = 56;
/** Deux temps : le plus court, et le plus long si le joueur ne pousse pas ; puis l'image qui tient. */
export const TOUX = { court: 3.4, long: 6.4, tient: 6.8 };
/** Notre porte, de dehors : le joint des planches où se rejoignent leurs mains. */
const BOIS = 1831;
/** px entre les nez de marche : hauteur des pieds de qui descend, vus du mur. */
const marche = (u: number) => (u <= S.marches.x ? 0 : Math.min(S.palier, S.marches.h + (u - S.marches.x) * S.marches.h / S.marches.giron) + S.recul / 2 + (u > 150 ? 6 : 0));
/** On saute d'une marche à l'autre, on n'y est pas posé d'un coup. */
const descend = (p: Puppet, z: number) => { p.z = Math.max(z, (p.z ?? 0) - 150 * PAS); };

/**
 * Il lève le bras : lui, le joueur. Rien ne presse et rien ne s'affiche ; s'il cherche, ou s'il tarde, le bras part et retombe, et c'est à lui de finir.
 * Il ne monte tout seul qu'à la toute fin (`seul`, s) ; rend vrai si c'est arrivé.
 */
interface Aide { amorces: number[]; seul: number }
const TROUVE: Aide = { amorces: [3.6, 8, 12.5, 17], seul: 21 }, ENCORE: Aide = { amorces: [5, 9.5], seul: 13.5 }, SAIT: Aide = { amorces: [3, 7, 11], seul: 14.5 }, INSISTE: Aide = { amorces: [3.4], seul: 6.4 };
const CHERCHE = ['use', 'lantern', 'helmet', 'veil', 'bell', 'flip'] as const;
function* leve(f: Frise, { amorces, seul }: Aide): Generator<number | (() => boolean), boolean, void> {
  const { w, nous: n, mur: m } = f; let t = 0, k = 0, depuis = 9, baisse = !m.leve;
  for (; t < seul; t += PAS) {
    if (!m.leve) baisse = true; else if (baisse) return false;
    depuis += PAS; const tarde = t > (amorces[k] ?? Infinity), veut = depuis > 2.8 && CHERCHE.some(q => w.input.pressed(q));
    if ((tarde || veut) && m.libre && !m.leve && !m.v) { if (tarde) k++; depuis = 0; setAnim(n, 'amorce', { relance: true }); }
    if (n.anim === 'amorce' && n.animTime > 2.4) setAnim(n, 'debout', { fondu: .6 });
    yield 0;
  }
  if (m.leve) { m.lache(); setAnim(n, 'debout', { fondu: .4 }); yield .8; }
  m.lache(); setAnim(n, 'leve', { relance: true }); yield .35; return true;
}
/** Le bras qui s'est levé tout seul redescend, et on rend la main. */
function* rend(f: Frise): Script { yield 1.2; f.mur.reprend('debout', .4); }

export function* soirs(f: Frise): Script { yield* attendu(f); yield* trop(f); }

/** Un soir. Tout en haut, une lampe répond. */
function* attendu(f: Frise): Script {
  const { w, nous: n, mur: m } = f, X = S.x[0], PORTE = X + 203, haut = f.dessin(vitres(0)), porte = f.dessin(porteOuverte(0)); let grandit = true;
  // il prend sa vraie taille en marchant, pendant que la pierre change
  w.run((function* (): Script { while (grandit && n.scale < HOMME) { n.scale = Math.min(HOMME, Math.max(n.scale, 1 + .5 * doux(300, 560, n.x))); yield 0; } n.scale = HOMME; })());
  f.eclaire(.5); f.pose(X + PIED, 'tenue'); f.brule(1, true); m.x0 = Math.max(m.x0, n.x - 14); yield* f.jusqua(X + 14); grandit = false; f.cadre(74); yield* f.prend();
  // il s'arrête sous la fenêtre, il regarde là-haut. La suite est à lui
  const la = { x: X + 95, z: 150 }; m.x1 = n.x; m.x0 = n.x - 24; m.bras = true; m.reprend('debout', .5); lookAt(n, la); const aide = yield* leve(f, TROUVE);
  // une fois : la fenêtre s'allume, et on lui répond. Elle reste là, à mi-hauteur
  const p = f.quelquun('la_haut', 'mere', X + 101, { z: 127 + S.recul - 1 - CONTACT.appuiMere, facing: -1, forme: 1, anim: 'repond_lampe', alpha: 0 }), l = { id: 'la_haut', pos: { x: X + 95, y: PLAN.haut + 22, z: 172 }, radius: 130, color: [1, .72, .4] as [number, number, number], intensity: 0, flicker: .2, castsShadow: false }; w.lights.push(l); let tard = 0;
  /** la rue le voit aussi : la lueur monte avec la lampe et retombe avec elle */
  const eclat = () => .42 + .5 * doux(.08, .42, p.animTime) * (1 - doux(1.05, 1.7, p.animTime)) * (p.animTime < 1.7 ? 1 : 0);
  const repond = () => { tard = 0; setAnim(p, 'repond_lampe', { relance: true }); f.son('lantern_light', X + 95, { gain: .45 }); };
  yield .2; repond(); lookAt(p, { x: n.x, z: 50 }); w.run(pendant(.5, k => { haut.alpha = k; p.alpha = Math.min(1, k * 1.6); })); if (aide) w.run(rend(f));
  // tant qu'on n'a pas répondu, elle recommence
  const rappelle = w.run((function* (): Script { while (true) { if ((tard += PAS) > 4.4) repond(); l.intensity = eclat(); yield 0; } })()); yield .5; yield* leve(f, ENCORE);
  // deux fois : la porte
  m.lache(); if (n.anim !== 'leve') setAnim(n, 'leve', { relance: true }); yield .2; repond(); yield 1.15; rappelle();
  w.run(pendant(.5, k => { haut.alpha = p.alpha = 1 - k; })); yield .2; l.pos = { x: PORTE, y: PLAN.haut + 24, z: 130 }; f.son('door_open', PORTE, { gain: .8 }); l.radius = 170; w.run(pendant(.44, k => { porte.alpha = 1; porte.frame = battant(k); l.intensity = 1.05 * k; })); lookAt(n, { x: PORTE, z: 110 }); yield .44; setAnim(n, 'debout', { fondu: .5 });
  // il dévale
  const e = f.quelquun('petit', 'enfant', PORTE + 4, { z: marche(203), facing: -1, anim: 'court', alpha: 0 }), c = f.quelquun('chien', 'chien', PORTE + 8, { z: marche(203), facing: -1, anim: 'court', alpha: 0 }); let court = true;
  f.apparait(e, 1, .15); f.son('child_two', e.x, { takes: [1, 2] }); w.run((function* (): Script { yield .4; f.apparait(c, 1, .15); c.allure = .95; while (c.x > n.x + 52) { c.x -= (c.x > X + S.marches.x ? 100 : 120) * PAS; descend(c, marche(c.x - X) + 1.6 * Math.abs(Math.sin(c.x * .16))); yield 0; } while (c.z! > 0) { c.x -= 40 * PAS; descend(c, 0); yield 0; } c.allure = 1; setAnim(c, 'joue', { fondu: .2 }); while (court) yield 0; })());
  w.run((function* (): Script { yield .75; const q = f.quelquun('elle', 'mere', PORTE + 5, { z: marche(203), facing: -1, anim: 'debout', alpha: 0 }); lookAt(q, { x: n.x, z: 50 }); f.apparait(q, 1, .5); })());
  e.allure = 1.25; while (e.x > n.x + 27) { e.x -= 96 * PAS; descend(e, marche(e.x - X - 9) + 1.4 * Math.abs(Math.sin(e.x * .2))); lookAt(n, { x: e.x, z: e.z + 26 }); yield 0; } e.z = 0; e.allure = 1; lookAt(n, null);
  // il saute ; la lampe est déjà par terre, il lui faut ses deux bras
  duo(n, e, 'saute_au_cou'); f.son('child_laugh', e.x, { delay: .5 }); yield .3; f.pose(n.x - 13 * HOMME - 14, 'posee'); f.son('item_put', n.x - 20, { gain: .35, of: 'cage' }); yield 2.5;
  // d'un bras à l'autre jusqu'au-dessus de sa tête : on le voit tout du long
  duo(n, e, 'hisse'); f.son('cape', n.x, { gain: .3, delay: .45 }); yield 1.6; f.son('cape', n.x, { gain: .4 }); f.son('dog_happy', c.x, { gain: .5 }); yield .9;
  // elle souffle la sienne : tout le monde est rentré
  const elle = w.puppets.get('elle')!; f.son('blow_out', PORTE, { gain: .55 }); yield* pendant(.3, k => { l.intensity = 1.05 * (1 - k); elle.alpha = 1 - k; }); f.son('door_push', PORTE, { gain: .25 }); yield* pendant(.3, k => { porte.frame = battant(1 - k); }); porte.alpha = 0; f.retire('elle', 'la_haut'); w.lights.splice(w.lights.indexOf(l), 1);
  // trois pas, lui là-haut ; puis le même mur, un autre soir
  m.marche = 'epaules_marche'; m.reprend('epaules', .3); n.animTime = 2.4; m.x0 = n.x; f.cadre(60); f.eclaire(.62); court = false;
  let geste = ''; f.pas = () => { const a = n.anim === 'epaules_marche' ? 'epaules_marche' : 'epaules'; if (a !== geste) duo(n, e, (geste = a)); if (a === 'epaules' && n.animTime < 2.4) n.animTime = 2.4; };
  w.run((function* (): Script { yield () => n.x > X + 70; f.son('child_laugh', n.x, { gain: .7 }); })());
  // le chien ouvre la route, au pas de celui qui porte : on ne lui passe jamais au travers
  let dehors = true; w.run((function* (): Script { let v = 0; while (dehors) { v += (Math.max(0, Math.min(84, 2.4 * (n.x + 70 - c.x))) - v) * .12; if (v > 8) { c.facing = 1; if (c.anim !== 'trotte') setAnim(c, 'trotte', { fondu: .25 }); c.allure = v / 40; } else if (c.anim === 'trotte') { setAnim(c, 'dresse_oreilles', { fondu: .3 }); c.allure = 1; } c.x += v * PAS; yield 0; } })());
  m.x1 = PLAN.w; yield () => n.x > X + 128; f.apparait(c, 0, 1.2); f.brule(0); yield () => n.x > S.x[1] - 40;
  dehors = false; f.pas = null; seul(e); f.retire('petit', 'chien', 'lampe'); f.lampe = null; m.marche = 'marche'; m.repos = 'debout'; if (n.anim.startsWith('epaules')) setAnim(n, n.anim === 'epaules' ? 'debout' : 'marche', { fondu: .5 });
}

/** Un autre soir : même mur, mêmes marches. */
function* trop(f: Frise): Script {
  const { w, nous: n, mur: m } = f, X = S.x[1]; f.pose(X + PIED, 'tenue'); f.brule(0, true); f.brule(1); f.cadre(74); f.eclaire(.4); m.x0 = Math.min(n.x, X - 30); yield* f.jusqua(X + 14); yield* f.prend();
  // la même place, le même geste. La fenêtre reste noire
  m.x1 = n.x; m.x0 = n.x - 24; m.bras = true; m.reprend('debout', .5); lookAt(n, { x: X + 95, z: 150 }); if (yield* leve(f, SAIT)) w.run(rend(f)); yield .6; yield* leve(f, INSISTE);
  // cette fois le bras reste en haut, qu'on le tienne ou non. Puis il redescend de lui-même : il n'y a pas à insister
  m.lache(); if (n.anim !== 'leve') setAnim(n, 'leve', { relance: true }); yield 2.2; f.son('child_cough', X + 95, { gain: .2 }); yield ATTEND - 2.2; setAnim(n, 'baisse_bras'); yield 3.1; lookAt(n, null); yield 1.1;
  // rien ne vient. C'est au joueur de s'en aller, sa lampe à la main ; elle brûle jusqu'au bout de la nuit
  m.reprend('debout', .5); f.eclaire(.55); f.cadre(40); w.run((function* (): Script { yield () => n.x > X + 150; f.brule(.35); yield () => n.x > 1200; n.forme = 0; f.portee = false; })()); yield* f.jusqua(1212);
}

export function* lavoir(f: Frise): Script {
  const { w, nous: n, mur: m } = f; f.souvenir(.7); const lit = f.quelquun('malade', 'gisant', LIT.malade, { anim: 'respire', animTime: 6, forme: 1 }), lampe = f.pose(LIT.place, 'posee'); f.brule(1, true); f.eclaire(.4); f.cadre(20); m.bras = false; m.x0 = n.x - 14; m.x1 = LIT.place;
  yield () => n.x > 1330; yield* f.jusqua(LIT.place);
  // la place est vide : il s'assoit
  m.lache(); n.facing = 1; f.cadre(16); f.eclaire(.22); setAnim(n, 's_assoit_lit'); yield 2.5; setAnim(n, 'cuillere'); setAnim(lit, 'boit_aide', { fondu: .8 }); yield 1.2;
  // quelqu'un passe, dans les bras d'un autre. Une grande fille aux cheveux longs : ce n'est pas lui, et nous, on le voit tout de suite
  const g = f.quelquun('porteur', 'eteigneur', LIT.place + 172, { facing: -1, anim: 'emporte', alpha: 0, forme: 1, fil: 235 }); let va = 17; f.apparait(g, 1, 1.4);
  w.run((function* (): Script { let pas = .5; while (g.x > LIT.place - 66) { const v = g.x > LIT.place + VISAGE || va > 17 ? Math.min(va, 17) : 0; g.x -= v * PAS; g.allure = Math.max(.2, v / 9); if (v && (pas -= PAS) < 0) { pas = .62; f.son('step_cloth', g.x, { gain: .4, rate: .8 }); } if (g.x < LIT.place - 24) g.alpha = doux(LIT.place - 66, LIT.place - 24, g.x); yield 0; } f.retire('porteur'); })());
  yield* f.attendre(9, () => g.x < LIT.place + VISAGE + 36);
  // il se lève, il approche la lampe
  lookAt(lit, null); setAnim(lit, 'respire', { fondu: 1 }); const vise = () => attache(g, 'porte')!; n.forme = 3; setAnim(n, 'se_leve_penche_lampe'); setAnim(lampe, 'se_prend', { depuis: .12 }); f.son('lantern_take', lampe.x, { gain: .4 }); let t = 0;
  for (let haut = false, dit = false; t < 6.9; t += PAS) { if (!haut && t > 1.2) { haut = true; setAnim(lampe, 'au_visage', { fondu: .25 }); } if (t > .9 && t < 5.8) { lookAt(n, vise()); lookAt(lampe, vise()); } if (t > 5.8 && !dit) { dit = true; va = 18; lookAt(n, null); lookAt(lampe, null); f.son('cape', n.x, { gain: .35 }); } yield 0; }
  // ce n'est pas lui
  setAnim(n, 's_assoit_lit', { fondu: .5, relance: true }); setAnim(lampe, 'se_pose', { fondu: .4 }); yield 1.2; f.son('lantern_put', lampe.x, { gain: .4 }); yield 1.1; setAnim(lampe, 'posee'); n.forme = 0; setAnim(n, 'cuillere'); setAnim(lit, 'boit_aide', { fondu: .8, relance: true }); yield 3.4;
  yield* derriere(f, lit);
}

/** Derrière lui, une toux. */
function* derriere(f: Frise, lit: Puppet): Script {
  const { w, nous: n, mur: m } = f, e = f.quelquun('petit', 'enfant', LIT.petit - 34, { anim: 'marche', alpha: 0 }), c = f.quelquun('chien', 'chien', LIT.petit - 60, { anim: 'marche', alpha: 0 }); f.cadre(2);
  f.apparait(e, 1, .9); w.run((function* (): Script { yield .5; f.apparait(c, 1, .8); yield* f.va(c, LIT.petit - 24, 16, 'marche', 14); setAnim(c, 'debout'); })()); yield* f.va(e, LIT.petit, 19.9); setAnim(e, 'debout'); yield .5;
  setAnim(e, 'tousse', { fondu: .2 }); yield .5; setAnim(n, 'cuillere_arret'); f.eclaire(.14);
  // on pousse de toutes ses forces. L'épaule, rien d'autre
  m.sursaut = 'tressaille'; m.reprend('cuillere_arret'); m.refuse('partout'); m.surRefus = () => { w.input.rumble(0, .13, 70); f.son('cape', n.x, { gain: .16, rate: 1.2 }); }; let t = 0, vu = 0, dit = false;
  while (t < TOUX.court || (t < TOUX.long && !m.refus) || (m.refus > 0 && vu < 1.1 && t < TOUX.long + 1.2)) { t += PAS; if (m.refus) vu += PAS; if (!dit && t > 1.6) { dit = true; setAnim(e, 'debout', { fondu: .4 }); lookAt(e, { x: n.x, z: 44 }); f.son('child_two', e.x, { takes: [5, 6], gain: .55 }); } yield 0; }
  // la cuillère reprend
  m.lache(); m.refuse(null); m.surRefus = null; m.sursaut = 'tressaille_debout'; setAnim(n, 'cuillere', { fondu: .5, relance: true }); setAnim(lit, 'boit_aide', { fondu: .8, relance: true });
  // une femme l'a vu, elle. Elle ne le chasse pas : le bras par-dessus nous, elle nous le montre, « derrière toi ». L'image et la lumière vont où va son doigt
  const q = f.quelquun('laveuse', 'laveuse', LIT.laveuse + 72, { facing: -1, alpha: 0, fil: 220 }); lookAt(e, null); f.apparait(q, 1, 1.4); yield* f.va(q, LIT.laveuse, 23, 'marche', 20.1); setAnim(q, 'previent', { fondu: .35 }); f.son('washer_scream', q.x, { gain: .2, delay: .3 }); yield 1.5; f.cadre(-22); f.clarte = LIT.petit; f.eclaire(.34); yield .5; lookAt(e, { x: q.x, z: 40 }); yield 1.7;
  // lui, il a compris qu'on l'avait vu. Elle tend encore la main ; nous, on n'a pas tourné la tête
  lookAt(e, null); setAnim(e, 'se_cache', { fondu: .2 }); setAnim(c, 'gemit'); yield 1.1;
  w.run((function* (): Script { yield .1; c.facing = -1; f.apparait(c, 0, .7); yield* f.va(c, c.x - 60, 100, 'court', 111); })()); f.apparait(e, 0, .9); yield* f.va(e, e.x - 62, 74, 'court', 76); f.retire('petit', 'chien'); yield 1.4; f.clarte = null; w.run((function* (): Script { f.apparait(q, 0, 2.6); yield* f.va(q, LIT.laveuse + 66, 20, 'marche', 20.1); })());
  // et l'image tient
  f.cadre(-14); f.eclaire(.06); yield TOUX.tient; f.retire('laveuse'); f.eclaire(.4); f.souvenir(0);
  // il pose le bol, il prend la lampe, il se lève ; et la lumière s'en va avec lui. L'autre ne se recouche que la place libre
  const lampe = f.lampe!; n.forme = 3; setAnim(n, 'se_releve_lit'); yield .72; f.son('item_put', n.x + 16, { gain: .3, of: 'pot' }); yield .28; setAnim(lampe, 'se_prend', { depuis: .12 }); f.son('lantern_take', lampe.x, { gain: .4 }); yield 1; setAnim(lit, 'respire', { fondu: 1.7 }); yield .7;
  f.retire('lampe'); f.lampe = null; f.portee = true; n.forme = 2; f.cadre(40); m.x0 = n.x; m.x1 = PLAN.w; m.reprend('debout', .4); f.apparait(lit, 0, 2.4);
}

/** Notre porte, de dehors. Deux, et deux. */
export function* porte(f: Frise): Script {
  const { w, nous: n, mur: m } = f, X = BOIS - CONTACT.porteHomme, sous = f.dessin(rais()), l = { id: 'dedans', pos: { x: BOIS, y: PLAN.haut + 20, z: 8 }, radius: 74, color: [1, .7, .36] as [number, number, number], intensity: 0, flicker: .12, castsShadow: false }; w.lights.push(l);
  m.bras = false; m.x0 = Math.max(m.x0, n.x - 14); yield () => n.x > 1530; const vieille = f.lampe; f.brule(0); if (vieille) f.apparait(vieille, 0, 1.6); yield () => n.x > 1582; if (f.lampe === vieille) { f.pose(P.porte - 26 - CONTACT.lampe - 8, 'posee'); f.brule(1); } f.eclaire(.5); f.cadre(40); w.run(pendant(1.6, k => { sous.alpha = k; l.intensity = .6 * k; }));
  yield* f.jusqua(X); f.cadre(18); f.eclaire(.32); m.x0 = X - 10; m.reprend('debout');
  // elle est dedans : le chambranle la coupe, et c'est de derrière lui qu'elle arrive
  const elle = f.quelquun('elle', 'mere', BOIS + CONTACT.porteMere, { facing: -1, anim: 'accourt_retient', alpha: 0, cadre: { x0: P.porte, x1: P.porte + 46, z0: 0, z1: 70 } }); elle.allure = 0;
  // il n'y a qu'une chose à faire devant une porte : frapper, ou pousser. S'il ne fait rien, la main se lève quand même
  const veut = function* (s: number): Script { let t = 0, pousse = 0; while (t < s && pousse < .5) { t += PAS; pousse = m.pousse > 0 && n.x > X - 1 ? pousse + PAS : 0; if (w.input.pressed('use') || w.input.pressed('raise') || w.input.pressed('lantern') || w.input.pressed('helmet')) break; yield 0; } m.lache(); n.x = Math.max(n.x, X - 2); n.facing = 1; };
  // deux coups. De l'autre côté, une femme debout ; elle écoute, elle fait un pas, ses deux paumes viennent sur le bois, et elle pleure
  yield* veut(4.6); setAnim(n, 'frappe_deux', { relance: true, fondu: .2 }); yield .4; elle.alpha = .88; f.son('mother_breath', elle.x, { gain: .6, delay: .4 }); yield .5; elle.allure = 1; yield .6; m.reprend('debout', .4); m.x1 = X; yield .75; f.son('grip', BOIS, { gain: .4, rate: .7 });
  // deux encore : le bois la repousse, elle y remet tout son poids
  yield* veut(3.8); setAnim(n, 'frappe_deux', { relance: true, fondu: .2 }); yield .3; setAnim(elle, 'resiste'); yield .95; f.son('grip', BOIS, { gain: .55, rate: .65 }); yield 2.2;
  f.son('mother_sob', elle.x, { gain: .75 }); setAnim(n, 'front_porte', { fondu: .8 }); setAnim(elle, 'tient_porte', { fondu: 1.2 }); yield 3.8;
  // dedans la lampe s'éteint, et le bois la reprend ; il n'y a plus que lui contre la porte. Alors seulement il s'en va. Le bois n'en finit pas, puis il n'y a plus rien
  yield* pendant(1.7, k => { sous.alpha = 1 - k; l.intensity = .6 * (1 - k); elle.alpha = .88 * (1 - doux(.2, 1, k)); }); yield .5;
  m.x0 = n.x; m.x1 = PLAN.w; m.reprend('debout', .8); f.eclaire(.42); f.cadre(30); yield () => n.x > X + 26; f.brule(.4); yield () => n.x > 1925; f.brule(0); f.eclaire(0); m.x1 = 1992; yield* f.jusqua(1990);
  f.retire('elle', 'lampe', 'malade'); f.lampe = null; w.lights.splice(w.lights.indexOf(l), 1); w.extraSprites = [];
}

/** L'échelle. En bas, dans le noir, quelqu'un aboie. */
export function* chute(f: Frise): Script {
  const { w, nous: n, mur: m } = f, G = PLAN.galerie, BARREAU = 63, entier = barreau(); w.post.fade = 1; f.tombe(0, .01); yield .5; const X = G.x + 7;
  f.saute(X, { facing: -1, vers: -40, bords: [0, 760] }); f.vent('fond'); f.eauVers(PLAN.chute); m.lache(); n.scale = HOMME; n.z = G.z - 4; f.air = { mur: [.1, .1, .22], sol: [.08, .08, .18], brume: .24 }; f.pose(X + 6, 'posee', G.z); w.extraSprites = [gueule(), entier]; f.brule(1, true); f.eclaire(0);
  setAnim(n, 'grimpe', { fondu: 0 }); n.animTime = 13.6 * 4; n.allure = 0; f.tombe(1, 1.6); w.run(w.fade(0, 1.4)); w.audio.loop('coeur', 'heart', { gain: .3, rate: 1.05 }); yield 1;
  // il descend ; personne ne l'a encore jamais remonté
  let calme = 0, son = 0; while (n.z > BARREAU) { calme += PAS; const v = Math.hypot(w.input.move.x, w.input.move.y) > .25 || calme > 1.4 ? 19 : 0; n.allure = -v / (12 * HOMME); n.z -= v * PAS; if ((son += v * PAS) > 11) { son = 0; f.son('step_wood', X, { gain: .5, rate: .9 }); } yield 0; }
  // tout son poids sur le dernier barreau : c'est lui qui lâche. Les mains tiennent encore, un instant
  n.z = BARREAU; n.allure = 1; setAnim(n, 'tombe', { relance: true }); yield .16; const reste = casse(f, entier); yield* pendant(.09, k => { n.z = BARREAU - PEND * k; }); yield .25; yield* pendant(.51, k => { n.z = (BARREAU - PEND) * (1 - k * k); });
  n.z = 0; f.son('land', X, { gain: 1, rate: .8 }); f.son('crumple', X, { gain: .5 }); w.camera.shake(3, .3); w.input.rumble(.5, .3, 200); w.burst('dust', { x: X, y: PLAN.bas + 6, z: 2 }, 12);
  // là-bas, contre le mur
  f.quelquun('petit', 'enfant', 191, { facing: 1, anim: 'dort', animTime: 3 }); const c = f.quelquun('chien', 'chien', 222, { facing: 1, anim: 'dresse_oreilles' }), aboie = function* (n: number): Script { for (let i = 0; i < n; i++) { f.son('dog_bark', c.x, { gain: .6 }); setAnim(c, 'dresse_oreilles', { relance: true, fondu: .1 }); yield .8; } };
  yield 1.9; w.run(aboie(2)); yield 1.2; f.cadre(-70); setAnim(n, 'se_tourne_ventre'); yield 2.1;
  // on pousse, et il avance. De moins en moins
  yield* rampe(f, 540, 17, 13, 9); f.tombe(0, .8); yield* rampe(f, 505, 13, 11, 1.1);
  f.saute(436, { facing: -1, vers: -74, bords: [0, 760] }); f.retire('lampe'); f.lampe = null; w.extraSprites = [reste]; const l = f.halo; l.radius = 280; f.eclaire(.66); f.tombe(1, 2); w.run(aboie(1)); let bat = 1;
  const coeur = w.run((function* (): Script { while (true) { w.audio.loop('coeur', 'heart', { gain: .12 + .24 * bat, rate: .52 + .5 * bat }); yield .25; } })());
  yield* rampe(f, 384, 12, 3.2, 14, k => { bat = 1 - .75 * k; });
  setAnim(n, 'ne_bouge_plus'); n.allure = 1; w.run(pendant(3.2, k => { bat = .25 * (1 - k); })); yield 3.3; coeur(); w.audio.loop('coeur', 'heart', null);
  // plus un bruit. Douze pas
  w.audio.hush?.({ depth: 1, fade: .4 }); setAnim(c, 'couche', { fondu: .8 }); yield 1.9; f.tombe(0, 1.8); yield 2; l.radius = 230; f.retire('petit', 'chien');
}
/** px dont il descend quand le pied n'a plus rien dessous, et que les mains tiennent ; où le bout de bois se couche, sur les dalles et non contre le mur */
const PEND = 5, SOL = 8;
/** Le bois casse sous lui : un bout reste au montant et bat, l'autre le précède en bas. Rend ce qui reste. */
function casse(f: Frise, entier: DrawSprite): DrawSprite {
  const w = f.w, [reste, tombe] = debris(), haut = tombe.z!, x = tombe.x; w.extraSprites = [...w.extraSprites.filter(s => s !== entier), reste, tombe];
  f.son('knock', x, { gain: .8, rate: .6 }); w.burst('dust', { x, y: PLAN.bas + 5, z: haut }, 5);
  w.run((function* (): Script { for (let n = 1; n < 5; n++) { yield .07; reste.frame = moignon(n); } })());
  w.run((function* (): Script {
    yield* pendant(.52, k => { tombe.z = haut - (haut + SOL) * k * k; tombe.x = x + 7 * k; tombe.frame = bout(Math.floor(k * 7)); }); f.son('item_drop', tombe.x, { gain: .35, rate: 1.3 });
    yield* pendant(.24, k => { tombe.z = 28 * k * (1 - k) - SOL; tombe.x = x + 7 + 5 * k; tombe.frame = bout(3 + Math.floor(k * 5)); }); tombe.frame = bout(0);
  })());
  return reste;
}
/** Ramper jusqu'à `x`. Le joueur pousse ; ses forces vont de `v0` à `v1` px/s en chemin ; s'il ne pousse plus, un coude avance encore. Jamais plus de `s` secondes. */
function* rampe(f: Frise, x: number, v0: number, v1: number, s: number, dit: (k: number) => void = () => {}): Script {
  const n = f.nous, d = n.x, loin = Math.max(1, d - x); let v = 0, frotte = 0; n.facing = -1;
  for (let t = 0; t < s && n.x > x; t += PAS) {
    const k = (d - n.x) / loin, plein = v0 + (v1 - v0) * k, veut = f.w.input.move.x < -.25 ? 1 : f.mur.calme > 1.5 ? .6 : 0; dit(k); v += (plein * veut - v) * .06; n.x -= v * PAS;
    const faible = plein < 7, anim = faible ? 'rampe_faible' : 'rampe'; if (n.anim !== anim) setAnim(n, anim, { fondu: .5 }); n.allure = Math.min(1.7, v / ((faible ? 2.3 : 6.6) * HOMME)); if ((frotte += v * PAS) > 9) { frotte = 0; f.son('step_cloth', n.x, { gain: .3 + .02 * plein, rate: .7 }); } yield 0;
  }
  dit(1);
}
