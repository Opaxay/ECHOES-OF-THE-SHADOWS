/**
 * LE FOND. Le même puits, la dernière fois. Ce qui s'y joue : docs/SPOILERS_HISTOIRE.md §7 (A à D, F à I, le milieu de J, L).
 * Points : `start` ; `pret` (tout est en place, il ne reste qu'à marcher) ; `retour` (on revient de la frise) ; `jeu` ; `eclipse` ; `matin`.
 * La main reste au joueur : aucun de ces moments n'avance sans lui, ou sans qu'il ait cessé d'agir.
 */
import type { Light } from '../core/types';
import { duo, lookAt, PUPPET_ANIMS, setAnim } from '../puppets/index';
import type { Level, World } from './api';
import { Echarpe, Jeu } from './fond.jeu';
import { cercle, decor, tetes, type Decor } from './fond.image';
import { Porter } from './fond.porter';
import { FOND, PLACE as P } from './fond.room';
import { Mur } from './mur';
import { PLAN } from './frise.room';
import { PUITS_GEO as G } from './puits.room';

const S = FOND.spawn, MUR = G.wallY, HAUTEUR = 135;
const doux = (a: number, b: number, v: number) => { const t = Math.max(0, Math.min(1, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
/** Gestes du vêtement qui tombe, s : il lâche, touche le sol, la clochette, il ne bouge plus. */
const CHUTE = { lache: .33, sol: .87, clochette: .93, pose: 1.9 };
/** Entre le premier appui et le premier pas, s : on voit d'abord que c'est elle qui a senti. */
const FRISSON = .45;
/** Le matin : la lueur, le soleil dans l'éclat, la lumière qui avance d'une main, puis il passe. */
export const MATIN = { lueur: 3, plein: 7, avance: 9, arrive: 14.5, passe: 18.5, noir: 21.5, fin: 24.5 };

/** au matin, de lui au petit : leurs deux bras tendus (`duo.ts`, `matin`) */
const MAIN = 15 + 9.4 * 33 / 32;

type Acte = 'porter' | 'pret' | 'bascule' | 'jeu' | 'eclipse' | 'matin';

export default function fond(): Level {
  let w!: World, acte: Acte = 'porter', t = 0, mur: Mur | null = null, jeu: Jeu | null = null, scene: Decor | null = null, porteur: Porter | null = null, soleil: Light | null = null, parti = false;
  let pas = 0, arme = false, fige = 0, tire = 0, laine: Echarpe | null = null, fini = false, ne = 0;
  const passer = (a: Acte) => { acte = a; t = 0; };
  const partir = (level: 'frise' | 'rond', point: string) => { if (parti) return; parti = true; w.goto(level, point, { net: true }); };
  const cadre = (x: number) => { w.camera.bounds = { x: 0, y: 0, w: G.w, h: 270 }; w.camera.focus = { x, y: HAUTEUR }; };

  // ───── (A) (B) (C) porter, poser, composer ─────
  function porter(dt: number) {
    const p = w.player; w.camera.bounds = { x: 0, y: 0, w: G.w, h: Math.max(270, Math.min(G.h, 367 + (p.pos.y - 330) * 1.1)) };
    if (!porteur!.update(dt)) return; const q = porteur!, manteau = w.objects.find(o => o.model === 'manteau')!, tete = w.objects.find(o => o !== manteau && o.pos.z > 12 && Math.hypot(o.pos.x - manteau.pos.x, o.pos.y - manteau.pos.y) < 9)!, k = w.objects.find(o => o.model === 'cerfvolant');
    Object.assign(w.flags, { fond_tete: Math.max(0, tetes.indexOf(tete.model as 'balle')) }); if (k) Object.assign(w.flags, { fond_kx: Math.round(k.pos.x), fond_ky: Math.round(k.pos.y) }, Math.hypot(k.pos.x - 400, k.pos.y - 214) < 90 ? { fond_cerf: 1 } : {});
    q.fini(); w.checkpoint('pret'); q.crier(.7, 1); w.crow({ x: 631, y: 224 }, { z: G.butR.z1, seconds: 1e4, hop: true }); w.audio.sfx('belief_lock', { x: 390, y: MUR, gain: .6 }); w.prepare('frise', 'start'); passer('pret');
  }

  // ───── (D) on appuie, et c'est l'autre qui marche ─────
  function attendre() {
    // la main se lève une seconde : la direction suivante sera pour l'ombre. Qui n'arrête pas de marcher y vient aussi
    const p = w.player, m = w.input.move, pousse = Math.hypot(m.x, m.y) > .3;
    if (!p.frozen) { if (t > .5 && (!pousse || t > 2.4)) { p.frozen = true; p.vel = { x: 0, y: 0 }; arme = !pousse; fige = t; cadre(P.pere + 13); } return; }
    if (!mur) naitre(); if (!pousse) arme = true; else if (!tire && t > 1.4 && (arme || t > fige + .6)) tire = t;
    if (tire && t > tire + FRISSON) basculer();
  }
  /** Dans la même image, l'ombre du tas s'en va et celle-ci est là, au pixel près. Puis elle respire ; n'importe quelle touche la fait tressaillir. C'est elle qui répond, plus lui. */
  function naitre() {
    for (const o of w.objects) if (o.model === 'tas_puits') o.auSol = true;
    const nous = w.puppet('nous', { kind: 'passeur', x: P.pere, screenId: 'mur', anim: 'tas_vit', facing: 1, mue: 0 });
    mur = new Mur(w, nous, { x0: P.pere, x1: P.pere, repos: 'tas_vit', vue: null }); mur.bras = false; mur.autres = true; mur.sursaut = 'tas_frisson';
  }
  function basculer() {
    const p = w.player, f = w.flags; f.fond_hx = Math.round(p.pos.x); f.fond_hy = Math.round(p.pos.y); f.fond_hf = ['s', 'n', 'e', 'w'].indexOf(p.facing); p.anim = 's_affaisse'; p.animSpeed = 1;
    Object.assign(mur!, { x0: P.pere - 12, x1: 560, repos: 'respire', sursaut: 'tressaille_debout' }); mur!.lache(); setAnim(mur!.p, 'sort_du_tas'); w.audio.music('silence', .4); w.audio.hush?.({ depth: .9, fade: .5 }); pas = 0; passer('bascule');
  }
  function tomber() {
    const p = w.player, f = w.flags, at = { x: f.fond_hx!, y: f.fond_hy! };
    if (pas < 1 && t >= CHUTE.lache) { pas = 1; w.audio.sfx('crumple', at); }
    if (pas < 2 && t >= CHUTE.clochette) { pas = 2; w.audio.hush?.(null, 0); w.audio.sfx('bell', { ...at, gain: .4, rate: 1.7 }); w.burst('dust', { ...at, z: 1 }, 4); }
    if (t >= CHUTE.pose && p.visible) { p.visible = false; const v = w.heroFrame(`s_affaisse_${p.facing}`); if (v) w.extraSprites.push({ frame: v, ...at }); w.audio.hush?.({ depth: 1, fade: 1.2 }); }
    if (t >= PUPPET_ANIMS.passeur.sort_du_tas!.duree && !mur!.libre) mur!.reprend('respire', .3);
    // le premier pas est à nous, vers la sortie ; ensuite c'est le mur qui défile
    if (t > CHUTE.pose + .6 && mur!.p.x > P.pere + 14) partir('frise', 'start');
  }

  // ───── (J) il lève les yeux ; (L) le matin ─────
  function eclipse() {
    const nous = w.puppets.get('nous')!, petit = w.puppets.get('petit'); w.audio.loop('coeur', 'heart', { gain: .35, rate: .82 }); w.audio.loop('sommeil', 'sleep_breath', { gain: .4 });
    laine?.poser(1); if (t > 1.8 && !pas) { pas = 1; if (petit && !w.flags.fond_cote) duo(nous, petit, 'regard'); else setAnim(nous, 'leve_les_yeux', { fondu: .8 }); }
    if (t > 7.4) partir('rond', 'eclipse');
  }
  /** Les gens du matin sont ceux du mur, posés sur l'ombre exacte des deux tas : c'est la lumière qui les mène, leur place et leur taille sont les siennes. */
  function matin() {
    const M = MATIN, l = soleil!, k = doux(M.avance, M.arrive, t), jour = doux(M.lueur, M.plein, t) * (1 - doux(M.passe, M.noir, t)), bas = doux(0, M.plein, t), a = w.ambience, F = FOND.ambience, seul = !!w.flags.fond_cote;
    l.pos = { x: P.eclat.x + (P.matin.x - P.eclat.x) * k, y: P.eclat.y + (P.matin.y - P.eclat.y) * k, z: P.eclat.z }; l.intensity = 1.15 * jour;
    a.ambient = F.ambient.map((v, i) => v + bas * [.1, .1, .1][i]!) as typeof a.ambient; a.ambientGround = F.ambientGround.map((v, i) => v + bas * [.12, .11, .08][i]!) as typeof a.ambientGround; a.sunColor = [.96 * jour, .74 * jour, .5 * jour];
    a.shafts = FOND_JOUR.map(s => ({ ...s, strength: s.strength * jour }));
    const g = (id: string) => w.puppets.get(id), nous = g('nous')!, petit = g('petit')!, mere = g('mere'), chien = g('chien'), ombre = (y: number) => (y - MUR) / (y - P.tas.y), r = ombre(l.pos.y);
    for (const q of w.puppets.values()) q.alpha = Math.min(1, jour * 2.5); // le reste vient de la lumière : une ombre n'est noire que sur un mur clair
    nous.x = l.pos.x - (l.pos.x - P.tas.x) * r; nous.scale = r / ombre(P.eclat.y); if (mere) mere.scale = .72 + .2 * k;
    if (t > M.lueur && pas < 1) { pas = 1; w.audio.music('matin', 5); }
    if (t > M.avance && pas < 2) { pas = 2; setAnim(nous, 'grandit'); if (!seul) lookAt(petit, { x: P.pere, z: 44 }); }
    if (!seul && pas === 2) {
      // il sort de derrière son manteau et va à lui, au pas des enfants qui n'osent pas courir
      const y1 = P.matin.y, la = P.matin.x - (P.matin.x - P.tas.x) * ombre(y1) + MAIN, v = PUPPET_ANIMS.enfant.approche!.vitesse! * ENFANT; if (t > M.arrive - .3 - (petit.x - la) / v) { if (petit.anim !== 'approche') setAnim(petit, 'approche', { fondu: .7 }); petit.x = Math.max(la, petit.x - v / 60); }
      if (t > M.arrive - .3) { pas = 3; duo(nous, petit, 'matin', { fondu: 1 }); }
    }
    if (seul && pas === 2 && t > M.arrive + .1) { pas = 3; setAnim(nous, 'tend_seul'); } // le geste est là, il manque quelqu'un pour le finir
    if (!seul && pas === 3 && t > M.arrive - .2) { pas = 4; if (mere) setAnim(mere, 'les_regarde'); if (chien) setAnim(chien, 'regarde_haut', { fondu: .7 }); }
    if (t > M.fin && !fini) { fini = true; w.credits(); }
  }

  return {
    id: 'fond', room: FOND, echoes: [], sansAide: true,
    init(monde, point) {
      w = monde; const f = w.flags, p = w.player, came = w.arrival, joue = point === 'retour' || point === 'jeu'; w.audio.music('silence', 1.5);
      if (point === 'start') {
        cercle(w); p.z = G.gallery.z; p.facing = 's'; for (const k of ['fond_cri', 'fond_cerf', 'fond_cote', 'fond_mains']) delete f[k];
        // rien de ce qu'il a ramassé ailleurs ne sert ici : seulement ce qui est au petit
        p.bag = [null, null, null, null]; porteur = new Porter(w, f.puits_chien === 1);
        w.crow(S.corbeau!, { z: G.butL.z1, perched: true, seconds: 1e4, stare: P.tas }); w.checkpoint('start'); passer('porter'); return;
      }
      // le sac se vide ici, pas à la bascule : il surgirait devant celui qui tombe
      p.bag = [null, null, null, null]; p.frozen = true; const ombres = point === 'pret'; scene = decor(w, { ombres }); w.camera.bounds = { x: 0, y: 0, w: G.w, h: 270 };
      if (point === 'pret') { p.visible = true; w.run(w.fade(0, 1)); if (scene.vetement) w.extraSprites = w.extraSprites.filter(q => q !== scene!.vetement); cadre(P.pere + 13); w.camera.snap(); passer('pret'); return; }
      p.visible = false; const chienLa = f.puits_chien === 1;
      if (joue) {
        // on vient de la frise : même mur, même place, au pixel près
        const la = came?.level === 'frise' ? came : null, avant = came && [...came.puppets.values()].find(q => q.kind === 'passeur'), dx = la ? PLAN.retour.dx : 0, dy = la ? PLAN.retour.dy : 0, x = point === 'jeu' ? 250 : avant ? avant.x - dx : 262;
        const nous = w.puppet('nous', { kind: 'passeur', x, screenId: 'mur', anim: 'debout', facing: 1, mue: point === 'jeu' ? 0 : Math.max(-1, Math.min(1, w.grace * 1.3)), ...(avant && point !== 'jeu' ? { scale: avant.scale, facing: avant.facing, anim: avant.anim === 'tas' ? 'debout' : avant.anim, animTime: avant.animTime, mue: avant.mue } : {}) });
        jeu = new Jeu(w, nous, { point, cerf: !!f.fond_cerf, chien: chienLa, fini: cote => { delete f.fond_livre; f.fond_cote = cote ? 1 : 0; f.fond_px = Math.round(nous.x); f.fond_sens = nous.facing; partir('rond', 'eclipse'); } });
        if (came) { w.camera.focus = { x: came.camera.x - dx + 240, y: came.camera.y - dy + 135 }; } else { w.post.fade = 1; w.run(w.fade(0, 1.6)); } w.camera.snap(); w.checkpoint(point); passer('jeu'); return;
      }
      if (point === 'eclipse') {
        const x = f.fond_px ?? 300, sens = f.fond_sens === -1 ? -1 : 1, seul = !!f.fond_cote, nous = w.puppet('nous', { kind: 'passeur', x, screenId: 'mur', anim: seul ? 'assis' : 'assis_enfant', animTime: seul ? 3 : 14, facing: sens });
        const petit = w.puppet('petit', { kind: 'enfant', x: seul ? P.pierre : x + 17 * sens, screenId: 'mur', scale: ENFANT, anim: seul ? 'visage_mur' : 'dort_genoux', animTime: 9, facing: seul ? -1 : -sens as 1 | -1 }); if (!seul) { duo(nous, petit, 'dort', { fondu: 0 }); laine = new Echarpe(w, petit); }
        if (chienLa && !seul) w.puppet('chien', { kind: 'chien', x: x - 34 * sens, screenId: 'mur', anim: 'dort', animTime: 3, facing: sens });
        cadre(seul ? (x + P.pierre) / 2 : x + 8 * sens); w.camera.snap(); w.lights.forEach(l => { l.intensity *= .5; }); w.ambience.ambient = [.1, .09, .23]; w.ambience.ambientGround = [.08, .07, .18]; if (!came) w.post.fade = 0; passer('eclipse'); return;
      }
      // le matin : plus de lampe. Le soleil, l'éclat, et deux tas de vieilles choses
      const seul = !!f.fond_cote; w.lantern.lit = false; w.audio.loop('soleil', 'note', { gain: 0 });
      w.puppet('nous', { kind: 'passeur', x: P.pere, screenId: 'mur', anim: 'tas', facing: 1, alpha: 0 });
      if (seul) w.puppet('petit', { kind: 'enfant', x: 470, screenId: 'mur', scale: ENFANT, anim: 'attend_assis', facing: 1, alpha: 0 }); // assis, le dos tourné : debout, le front contre rien, on ne lisait pas un enfant
      else { w.puppet('petit', { kind: 'enfant', x: 401, screenId: 'mur', scale: ENFANT, anim: 'debout', facing: -1, alpha: 0 }); if (chienLa) w.puppet('chien', { kind: 'chien', x: 452, screenId: 'mur', anim: 'attend_assis', facing: -1, alpha: 0 }); if (f.seuil === 1) w.puppet('mere', { kind: 'mere', x: 312, screenId: 'mur', scale: .72, anim: 'debout', facing: 1, alpha: 0 }); }
      soleil = { id: 'eclat', pos: { ...P.eclat }, radius: 300, color: [1, .84, .58], intensity: 0, flicker: 0, castsShadow: true }; w.lights.push(soleil); cadre(388); w.camera.snap(); if (came) w.run((function* () { yield* w.fade(0, 1.8); w.post.fadeColor = [0, 0, 0]; })()); else w.post.fade = 0; passer('matin');
    },
    update(_, dt) {
      t += dt; mur?.update(dt);
      // ce qu'on est devenu lui pousse après, sans hâte : au premier instant, c'est bien l'ombre du tas
      if (mur && ne < 3) { ne += dt; mur.p.mue = Math.max(-1, Math.min(1, w.grace * 1.3)) * doux(.5, 2.5, ne); }
      if (acte === 'porter') porter(dt); else if (acte === 'pret') attendre(); else if (acte === 'bascule') tomber(); else if (acte === 'jeu') jeu!.update(dt); else if (acte === 'eclipse') eclipse(); else matin();
    },
    onUse(_, id) { if (acte === 'porter') porteur!.utiliser(id); },
    onSignal() { if (acte === 'porter') porteur!.signal(); },
    onPuppetEvent(_, id, e) { if (jeu) jeu.bruit(id, e); else if (acte === 'porter') porteur!.entendre(id, e); else mur?.entendre(id, e); },
  };
}
/** le petit fait 33 px ici ; debout, sa marionnette en fait 32 */
export const ENFANT = 33 / 32;
const FOND_JOUR = [{ x0: 336, x1: 436, top: 0, bottom: 256, slant: -.1, strength: .3 }, { x0: 376, x1: 404, top: 0, bottom: 246, slant: -.1, strength: .22 }];
