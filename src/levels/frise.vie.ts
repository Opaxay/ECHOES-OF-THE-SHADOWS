/**
 * LE MUR DU HAUT : ce qu'il a vécu, dans l'ordre (docs/SPOILERS_HISTOIRE.md §7 E, 1 à 4). Le joueur marche, lève, frappe, rampe ;
 * là où l'image refuse, c'est qu'il pousse et que rien ne répond. Aucune attente ne dépend d'un geste qu'il pourrait ne pas trouver.
 */
import type { Puppet } from '../core/types';
import { CONTACT, duo, lookAt, seul, setAnim } from '../puppets/index';
import type { Script } from './api';
import { gueule, porteOuverte, rais, vitres } from './frise.dessins';
import { PLAN } from './frise.room';
import { doux, HOMME, PAS, pendant, type Frise } from './frise.scene';

const S = PLAN.soir, L = PLAN.lavoir.dx, P = PLAN.maison;
/** Où il s'arrête au pied des marches ; ce qu'on lui laisse pour lever le bras de lui-même, s ; ce qu'il attend, le second soir. */
const PIED = 24, SEUL = 3.4, ATTEND = 3.6;
/** Au chevet : les places de l'épisode 1 (`BEDSIDE`, src/levels/lavoir.ts), sur ce mur-ci. */
const LIT = { place: 407 + L - CONTACT.lampe, malade: 441 + L, laveuse: 446 + L, petit: 383 + L };
/** Deux temps : le plus court, et le plus long si le joueur ne pousse pas ; puis l'image qui tient. */
export const TOUX = { court: 3.4, long: 6.4, tient: 6.8 };
/** Notre porte, de dehors : le joint des planches où se rejoignent leurs mains. */
const BOIS = 1831;
/** px entre les nez de marche : hauteur des pieds de qui descend, vus du mur. */
const marche = (u: number) => (u <= S.marches.x ? 0 : Math.min(S.palier, S.marches.h + (u - S.marches.x) * S.marches.h / S.marches.giron) + S.recul / 2 + (u > 150 ? 6 : 0));

/** Le bras levé, deux fois. S'il n'y pense pas, le bras s'en souvient. */
function* deuxFois(f: Frise): Script {
  const m = f.mur, n = f.nous; let fait = false; m.surSignal = () => { fait = true; }; m.bras = true; m.x1 = n.x; m.x0 = n.x - 24; m.reprend('debout');
  for (let t = 0, long = 0; t < SEUL && !fait && long < 4 * SEUL; long += PAS) { if (!m.leve && !m.v) t += PAS; yield 0; }
  m.surSignal = null; if (!fait) { m.lache(); setAnim(n, 'leve_deux', { relance: true }); yield 3.4; }
}

export function* soirs(f: Frise): Script { yield* attendu(f); yield* trop(f); }

/** Un soir. Tout en haut, une lampe répond. */
function* attendu(f: Frise): Script {
  const { w, nous: n, mur: m } = f, X = S.x[0], PORTE = X + 203, haut = f.dessin(vitres(0)), porte = f.dessin(porteOuverte(0)); let grandit = true;
  // il prend sa vraie taille en marchant, pendant que la pierre change
  w.run((function* (): Script { while (grandit && n.scale < HOMME) { n.scale = Math.min(HOMME, Math.max(n.scale, 1 + .5 * doux(300, 560, n.x))); yield 0; } n.scale = HOMME; })());
  f.eclaire(.5); f.pose(X + PIED, 'tenue'); f.brule(1, true); m.x0 = Math.max(m.x0, n.x - 14); yield* f.jusqua(X + 14); grandit = false; f.cadre(74); yield* f.prend();
  yield* deuxFois(f); m.lache(); setAnim(n, 'debout', { fondu: .6 }); lookAt(n, { x: X + 95, z: 150 }); yield .7;
  // là-haut
  const p = f.quelquun('la_haut', 'lampe', X + 88, { z: 126, scale: .8, anim: 'deux_fois', alpha: 0 }), l = { id: 'la_haut', pos: { x: X + 95, y: PLAN.haut + 22, z: 172 }, radius: 130, color: [1, .72, .4] as [number, number, number], intensity: 0, flicker: .2, castsShadow: false }; w.lights.push(l); p.allure = 0;
  f.son('lantern_light', X + 95, { gain: .4 }); yield* pendant(.45, k => { haut.alpha = k; p.alpha = Math.min(1, k * 1.6); l.intensity = .75 * k; }); yield .35; p.allure = 1; yield 3;
  w.run(pendant(.7, k => { haut.alpha = p.alpha = 1 - k; })); yield .25; l.pos = { x: PORTE, y: PLAN.haut + 24, z: 130 }; f.son('door_open', PORTE, { gain: .8 }); porte.alpha = 1; l.radius = 170; l.intensity = 1.05; lookAt(n, { x: PORTE, z: 110 }); yield .3;
  // il dévale
  const e = f.quelquun('petit', 'enfant', PORTE + 4, { z: marche(203), facing: -1, anim: 'court' }), c = f.quelquun('chien', 'chien', PORTE + 8, { z: marche(203), facing: -1, anim: 'court', alpha: 0 }); let court = true;
  f.son('child_two', e.x, { takes: [1, 2] }); w.run((function* (): Script { yield .4; c.alpha = 1; c.allure = .95; while (c.x > n.x + 52) { c.x -= (c.x > X + S.marches.x ? 100 : 120) * PAS; c.z = marche(c.x - X) + 1.6 * Math.abs(Math.sin(c.x * .16)); yield 0; } c.z = 0; c.allure = 1; setAnim(c, 'joue', { fondu: .2 }); while (court) yield 0; })());
  w.run((function* (): Script { yield .75; const q = f.quelquun('elle', 'mere', PORTE + 5, { z: marche(203), facing: -1, anim: 'debout', alpha: 0 }); lookAt(q, { x: n.x, z: 50 }); f.apparait(q, 1, .5); })());
  e.allure = 1.25; while (e.x > n.x + 27) { e.x -= 96 * PAS; e.z = marche(e.x - X) + 1.4 * Math.abs(Math.sin(e.x * .2)); lookAt(n, { x: e.x, z: e.z + 26 }); yield 0; } e.z = 0; e.allure = 1; lookAt(n, null);
  // il saute ; la lampe est déjà par terre, il lui faut ses deux bras
  duo(n, e, 'saute_au_cou'); f.son('child_laugh', e.x, { delay: .5 }); yield .3; f.pose(n.x - 13 * HOMME - 14, 'posee'); f.son('item_put', n.x - 20, { gain: .35, of: 'cage' }); yield 2.5;
  duo(n, e, 'epaules'); yield 1.6; f.son('cape', n.x, { gain: .4 }); f.son('dog_happy', c.x, { gain: .5 }); yield .9;
  // elle souffle la sienne : tout le monde est rentré
  const elle = w.puppets.get('elle')!; f.son('blow_out', PORTE, { gain: .55 }); yield* pendant(.3, k => { l.intensity = 1.05 * (1 - k); elle.alpha = 1 - k; }); porte.alpha = 0; f.retire('elle', 'la_haut'); w.lights.splice(w.lights.indexOf(l), 1);
  // trois pas, lui là-haut ; puis le même mur, un autre soir
  m.marche = 'epaules_marche'; m.reprend('epaules', .3); m.x0 = n.x; f.cadre(60); f.eclaire(.62); court = false;
  let geste = ''; f.pas = () => { const a = n.anim === 'epaules_marche' ? 'epaules_marche' : 'epaules'; if (a !== geste) duo(n, e, (geste = a)); if (a === 'epaules' && n.animTime < 2.4) n.animTime = 2.4; };
  w.run((function* (): Script { yield () => n.x > X + 70; f.son('child_laugh', n.x, { gain: .7 }); setAnim(c, 'trotte'); yield* f.va(c, X + 230, 34, 'trotte', 40); })());
  m.x1 = PLAN.w; yield () => n.x > X + 128; f.apparait(c, 0, 1.2); f.brule(0); yield () => n.x > S.x[1] - 40;
  f.pas = null; seul(e); f.retire('petit', 'chien', 'lampe'); f.lampe = null; m.marche = 'marche'; m.repos = 'debout'; if (n.anim.startsWith('epaules')) setAnim(n, n.anim === 'epaules' ? 'debout' : 'marche', { fondu: .5 });
}

/** Un autre soir : même mur, mêmes marches. */
function* trop(f: Frise): Script {
  const { w, nous: n, mur: m } = f, X = S.x[1]; f.pose(X + PIED, 'tenue'); f.brule(0, true); f.brule(1); f.cadre(74); f.eclaire(.4); m.x0 = X - 30; yield* f.jusqua(X + 14); yield* f.prend();
  yield* deuxFois(f); m.lache(); setAnim(n, 'debout', { fondu: .6 }); lookAt(n, { x: X + 95, z: 150 }); yield 1.7; f.son('child_cough', X + 95, { gain: .2 }); yield ATTEND - 1.7; lookAt(n, null);
  // rien ne vient. C'est au joueur de s'en aller, sa lampe à la main ; elle brûle jusqu'au bout de la nuit
  m.reprend('debout', .5); f.eclaire(.55); f.cadre(40); w.run((function* (): Script { yield () => n.x > X + 150; f.brule(.35); yield () => n.x > 1200; n.forme = 0; f.portee = false; })()); yield* f.jusqua(1212);
}

export function* lavoir(f: Frise): Script {
  const { w, nous: n, mur: m } = f; f.souvenir(.7); const lit = f.quelquun('malade', 'gisant', LIT.malade, { anim: 'respire', animTime: 6 }), lampe = f.pose(LIT.place, 'posee'); f.brule(1, true); f.eclaire(.4); f.cadre(20); m.bras = false; m.x0 = n.x - 14; m.x1 = LIT.place;
  yield () => n.x > 1330; yield* f.jusqua(LIT.place);
  // la place est vide : il s'assoit
  m.lache(); n.facing = 1; f.cadre(16); f.eclaire(.22); setAnim(n, 's_assoit_lit'); yield 2.5; setAnim(n, 'cuillere'); setAnim(lit, 'boit_aide', { fondu: .8 }); yield 1.2;
  // un petit corps passe, dans les bras d'un autre
  const g = f.quelquun('porteur', 'eteigneur', LIT.place + 158, { facing: -1, anim: 'emporte', alpha: 0 }); let va = 17; f.apparait(g, 1, 1.4);
  w.run((function* (): Script { let pas = .5; while (g.x > LIT.place - 66) { const v = g.x > LIT.place + 48 || va > 17 ? Math.min(va, 17) : 0; g.x -= v * PAS; g.allure = Math.max(.2, v / 9); if (v && (pas -= PAS) < 0) { pas = .62; f.son('step_cloth', g.x, { gain: .4, rate: .8 }); } if (g.x < LIT.place - 24) g.alpha = doux(LIT.place - 66, LIT.place - 24, g.x); yield 0; } f.retire('porteur'); })());
  yield* f.attendre(9, () => g.x < LIT.place + 84);
  // il se lève, il approche la lampe
  lookAt(lit, null); setAnim(lit, 'respire', { fondu: 1 }); const vise = () => ({ x: g.x - 13, z: 42 }); n.forme = 3; setAnim(n, 'se_leve_penche_lampe'); setAnim(lampe, 'se_prend', { depuis: .12 }); f.son('lantern_take', lampe.x, { gain: .4 }); let t = 0;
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
  m.lache(); m.refuse(null); m.surRefus = null; m.sursaut = 'tressaille_debout'; setAnim(n, 'cuillere', { fondu: .5, relance: true }); setAnim(lit, 'boit_aide', { fondu: .8, relance: true }); yield 2.6;
  const q = f.quelquun('laveuse', 'laveuse', LIT.laveuse, { facing: -1, anim: 'debout', alpha: 0 }); f.apparait(q, 1, .5); yield .5; setAnim(q, 'montre_du_doigt', { fondu: .3 }); yield .45; f.son('washer_scream', q.x, { gain: .32 }); yield .55; lookAt(e, null); setAnim(e, 'se_cache', { fondu: .15 }); setAnim(c, 'gemit'); yield 1.3;
  w.run((function* (): Script { yield .1; c.facing = -1; f.apparait(c, 0, .7); yield* f.va(c, c.x - 60, 100, 'court', 111); })()); f.apparait(e, 0, .9); yield* f.va(e, e.x - 62, 74, 'court', 76); f.retire('petit', 'chien'); f.apparait(q, 0, 1.6);
  // et l'image tient
  f.cadre(-14); f.eclaire(.06); yield TOUX.tient; f.retire('laveuse'); f.eclaire(.4); f.souvenir(0); f.cadre(40); m.x0 = n.x; m.x1 = PLAN.w; m.reprend('debout', 1); f.apparait(lit, 0, 2.4);
}

/** Notre porte, de dehors. Deux, et deux. */
export function* porte(f: Frise): Script {
  const { w, nous: n, mur: m } = f, X = BOIS - CONTACT.porteHomme, sous = f.dessin(rais()), l = { id: 'dedans', pos: { x: BOIS, y: PLAN.haut + 20, z: 8 }, radius: 74, color: [1, .7, .36] as [number, number, number], intensity: 0, flicker: .12, castsShadow: false }; w.lights.push(l);
  m.bras = false; m.x0 = Math.max(m.x0, n.x - 14); yield () => n.x > 1530; const vieille = f.lampe; f.brule(0); if (vieille) f.apparait(vieille, 0, 1.6); yield () => n.x > 1600; if (f.lampe === vieille) { f.pose(P.porte - 26 - CONTACT.lampe - 8, 'posee'); f.brule(1); } f.eclaire(.5); f.cadre(40); w.run(pendant(1.6, k => { sous.alpha = k; l.intensity = .6 * k; }));
  yield* f.jusqua(X); f.cadre(18); f.eclaire(.32); m.x0 = X - 10; m.reprend('debout');
  const elle = f.quelquun('elle', 'mere', BOIS + CONTACT.porteMere, { facing: -1, anim: 'tient_porte', alpha: 0 });
  // il n'y a qu'une chose à faire devant une porte : frapper, ou pousser. S'il ne fait rien, la main se lève quand même
  const veut = function* (s: number): Script { let t = 0, pousse = 0; while (t < s && pousse < .5) { t += PAS; pousse = m.pousse > 0 && n.x > X - 1 ? pousse + PAS : 0; if (w.input.pressed('use') || w.input.pressed('raise') || w.input.pressed('lantern')) break; yield 0; } m.lache(); n.x = Math.max(n.x, X - 2); n.facing = 1; };
  for (let k = 0; k < 2; k++) {
    yield* veut(k ? 3.4 : 4.6); setAnim(n, 'frappe_deux', { relance: true, fondu: .2 }); yield .55; if (!k) { f.apparait(elle, .82, .6); f.son('mother_breath', elle.x, { gain: .6, delay: .5 }); } yield .95;
    setAnim(elle, k ? 'sanglote' : 'pousse_fort', { fondu: .5 }); if (!k) { yield .5; f.son('grip', BOIS, { gain: .5, rate: .7 }); m.reprend('debout', .4); m.x1 = X; }
  }
  f.son('mother_sob', elle.x, { gain: .75 }); setAnim(n, 'front_porte', { fondu: .8 }); setAnim(elle, 'tient_porte', { fondu: 1.2 }); yield 4.6;
  // il s'en va. Le bois n'en finit pas, puis il n'y a plus rien
  m.x0 = n.x; m.x1 = PLAN.w; m.reprend('debout', .8); f.eclaire(.42); f.cadre(30); yield () => n.x > X + 26; f.apparait(elle, 0, 2); w.run(pendant(2.4, k => { sous.alpha = 1 - k; l.intensity = .6 * (1 - k); })); f.brule(.4); yield () => n.x > 1925; f.brule(0); f.eclaire(0); m.x1 = 1992; yield* f.jusqua(1990);
  f.retire('elle', 'lampe', 'malade'); f.lampe = null; w.lights.splice(w.lights.indexOf(l), 1); w.extraSprites = [];
}

/** L'échelle. En bas, dans le noir, quelqu'un aboie. */
export function* chute(f: Frise): Script {
  const { w, nous: n, mur: m } = f, G = PLAN.galerie, BARREAU = 62; w.post.fade = 1; f.tombe(0, .01); yield .5; const X = G.x + 7;
  f.saute(X, { facing: -1, vers: -40, bords: [0, 760] }); f.vent('fond'); f.eauVers(PLAN.chute); m.lache(); n.scale = HOMME; n.z = G.z - 4; f.air = { mur: [.1, .1, .22], sol: [.08, .08, .18], brume: .24 }; f.pose(X + 6, 'posee', G.z); w.extraSprites = [gueule()]; f.brule(1, true); f.eclaire(0);
  setAnim(n, 'grimpe', { fondu: 0 }); n.animTime = 13.6 * 4; n.allure = 0; f.tombe(1, 1.6); w.run(w.fade(0, 1.4)); w.audio.loop('coeur', 'heart', { gain: .3, rate: 1.05 }); yield 1;
  // il descend ; personne ne l'a encore jamais remonté
  let calme = 0, son = 0; while (n.z > BARREAU) { calme += PAS; const v = Math.hypot(w.input.move.x, w.input.move.y) > .25 || calme > 1.4 ? 19 : 0; n.allure = -v / (12 * HOMME); n.z -= v * PAS; if ((son += v * PAS) > 11) { son = 0; f.son('step_wood', X, { gain: .5, rate: .9 }); } yield 0; }
  n.z = BARREAU; n.allure = 1; setAnim(n, 'tombe', { relance: true }); yield .3; f.son('knock', X, { gain: .8, rate: .6 }); yield .2; yield* pendant(.51, k => { n.z = BARREAU * (1 - k * k); });
  n.z = 0; f.son('land', X, { gain: 1, rate: .8 }); f.son('crumple', X, { gain: .5 }); w.camera.shake(3, .3); w.input.rumble(.5, .3, 200); w.burst('dust', { x: X, y: PLAN.bas + 6, z: 2 }, 12);
  // là-bas, contre le mur
  f.quelquun('petit', 'enfant', 191, { facing: 1, anim: 'dort', animTime: 3 }); const c = f.quelquun('chien', 'chien', 222, { facing: 1, anim: 'dresse_oreilles' }), aboie = function* (n: number): Script { for (let i = 0; i < n; i++) { f.son('dog_bark', c.x, { gain: .6 }); setAnim(c, 'dresse_oreilles', { relance: true, fondu: .1 }); yield .8; } };
  yield 1.9; w.run(aboie(2)); yield 1.2; f.cadre(-70); setAnim(n, 'se_tourne_ventre'); yield 2.1;
  // on pousse, et il avance. De moins en moins
  yield* rampe(f, 540, 17, 13, 9); f.tombe(0, .8); yield* rampe(f, 505, 13, 11, 1.1);
  f.saute(436, { facing: -1, vers: -74, bords: [0, 760] }); f.retire('lampe'); f.lampe = null; w.extraSprites = []; const l = f.halo; l.radius = 280; f.eclaire(.66); f.tombe(1, 2); w.run(aboie(1)); let bat = 1;
  const coeur = w.run((function* (): Script { while (true) { w.audio.loop('coeur', 'heart', { gain: .12 + .24 * bat, rate: .52 + .5 * bat }); yield .25; } })());
  yield* rampe(f, 384, 12, 3.2, 14, k => { bat = 1 - .75 * k; });
  setAnim(n, 'ne_bouge_plus'); n.allure = 1; w.run(pendant(3.2, k => { bat = .25 * (1 - k); })); yield 3.3; coeur(); w.audio.loop('coeur', 'heart', null);
  // plus un bruit. Douze pas
  w.audio.hush?.({ depth: 1, fade: .4 }); setAnim(c, 'couche', { fondu: .8 }); yield 1.9; f.tombe(0, 1.8); yield 2; l.radius = 230; f.retire('petit', 'chien');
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
