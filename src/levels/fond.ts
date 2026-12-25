/**
 * LE FOND. Le même puits, la dernière fois. Ce qui s'y joue : docs/SPOILERS_HISTOIRE.md §7 (A à D, F à I, le milieu de J, L).
 * Points : `start` ; `pret` (tout est en place, il ne reste qu'à marcher) ; `retour` (on revient de la frise) ; `jeu` ; `eclipse` ; `matin`.
 * La main reste au joueur : aucun de ces moments n'avance sans lui, ou sans qu'il ait cessé d'agir.
 */
import type { Light, PlacedObject, Puppet, Rect } from '../core/types';
import { duo, setAnim } from '../puppets/index';
import type { Level, World } from './api';
import { Echarpe, Jeu } from './fond.jeu';
import { cercle, decor, tetes, type Decor } from './fond.image';
import { FOND, PLACE as P } from './fond.room';
import { Mur } from './mur';
import { PLAN } from './frise.room';
import { PUITS_GEO as G } from './puits.room';
import { written } from './registry';

const S = FOND.spawn, MUR = G.wallY, HAUTEUR = 135;
const doux = (a: number, b: number, v: number) => { const t = Math.max(0, Math.min(1, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
/** Où l'on lit l'homme, où l'on lit le petit : de l'autre côté de la lampe qu'il tend. */
const PERE: Rect = { x: 336, y: 0, w: 64, h: 48 }, PETIT: Rect = { x: 387, y: 0, w: 46, h: 48 };
/** La place juste se laisse trouver : dans ce rayon, la lampe finit d'elle-même les derniers pixels. Pareil pour le petit manteau. */
const AIMANT = { lampe: 14, manteau: 13 };
/** Gestes du vêtement qui tombe, s : il lâche, touche le sol, la clochette, il ne bouge plus. */
const CHUTE = { lache: .33, sol: .87, clochette: .93, pose: 1.9 };
/** Le matin : la lueur, le soleil dans l'éclat, la lumière qui avance d'une main, puis il passe. */
export const MATIN = { lueur: 3, plein: 7, avance: 9, arrive: 14.5, passe: 18.5, noir: 21.5, fin: 24.5 };

type Acte = 'porter' | 'pret' | 'bascule' | 'jeu' | 'eclipse' | 'matin';

export default function fond(): Level {
  let w!: World, acte: Acte = 'porter', t = 0, mur: Mur | null = null, jeu: Jeu | null = null, scene: Decor | null = null, chien: Puppet | null = null, soleil: Light | null = null, parti = false;
  /** depuis quand on voit l'homme, le petit ; ils tiennent */
  let vuPere = 0, vuPetit = 0, pere = false, pas = 0, arme = false, fige = 0, laine: Echarpe | null = null, balle: PlacedObject | null = null, roule = 0;
  const passer = (a: Acte) => { acte = a; t = 0; };
  const partir = (level: 'frise' | 'rond', point: string) => { if (parti) return; parti = true; if (written(level)) w.goto(level, point, { net: true }); else if (level === 'frise') w.goto('fond', 'retour', { net: true }); };
  const cadre = (x: number) => { w.camera.bounds = { x: 0, y: 0, w: G.w, h: 270 }; w.camera.focus = { x, y: HAUTEUR }; };

  // ───── (A) (B) (C) porter, poser, composer ─────
  function porter(dt: number) {
    const p = w.player, l = w.lantern, posee = !l.carried && l.lit; w.camera.bounds = { x: 0, y: 0, w: G.w, h: Math.max(270, Math.min(G.h, 367 + (p.pos.y - 330) * 1.1)) };
    apporter(dt);
    // la lampe : à la bonne place, elle glisse les derniers pixels
    const d = posee ? Math.hypot(l.pos.x - P.lampe.x, l.pos.y - P.lampe.y) : 99;
    if (d < AIMANT.lampe && d > .01) { const k = 1 - Math.exp(-7 * dt); l.pos = d < .3 ? { ...P.lampe, z: 0 } : { x: l.pos.x + (P.lampe.x - l.pos.x) * k, y: l.pos.y + (P.lampe.y - l.pos.y) * k, z: 0 }; }
    const lui = d < .5 && (pere || !!w.findShape('passeur', 'mur', PERE)); vuPere = lui ? vuPere + dt : 0; w.setBelief('pere', lui ? .3 + .4 * doux(0, 1.4, vuPere) : 0, PERE);
    if (!lui) pere = false; if (lui && !pere && vuPere > 1) { pere = true; if (!w.flags.fond_cri) { w.flags.fond_cri = 1; crier(.5, .92); } }
    const m = pere && !w.held ? w.findShape('enfant', 'mur', PETIT, { strict: .8, minH: 25, maxH: 42 }) : null; vuPetit = m ? vuPetit + dt : 0; w.setBelief('petit', m ? .3 + .5 * doux(0, .8, vuPetit) : 0, PETIT);
    if (vuPetit > .35) caler(dt); if (vuPetit < 1.1) return;
    const manteau = w.objects.find(o => o.model === 'manteau')!, tete = coiffe(manteau), k = w.objects.find(o => o.model === 'cerfvolant'); if (!tete) return;
    Object.assign(w.flags, { fond_tete: Math.max(0, tetes.indexOf(tete.model as 'balle')) }); if (k) Object.assign(w.flags, { fond_kx: Math.round(k.pos.x), fond_ky: Math.round(k.pos.y) }, Math.hypot(k.pos.x - 400, k.pos.y - 214) < 90 ? { fond_cerf: 1 } : {});
    w.checkpoint('pret'); crier(.7, 1); w.crow({ x: 631, y: 224 }, { z: G.butR.z1, seconds: 1e4 }); w.setBelief('pere', 0, PERE); w.setBelief('petit', 0, PETIT); w.audio.sfx('belief_lock', { x: 390, y: MUR, gain: .6 }); if (written('frise')) w.prepare('frise', 'start'); passer('pret');
  }
  const crier = (gain: number, rate: number) => { const c = w.crowAt ?? { x: 420, y: 60 }; w.audio.sfx('crow', { x: c.x, y: c.y, gain, rate }); };
  const coiffe = (m: PlacedObject) => w.objects.find(o => o !== m && o.pos.z > 12 && Math.hypot(o.pos.x - m.pos.x, o.pos.y - m.pos.y) < 9);
  /** Le petit manteau rejoint sa place, et ce qu'il porte avec lui. */
  function caler(dt: number) {
    const m = w.objects.find(o => o.model === 'manteau'), k = 1 - Math.exp(-6 * dt); if (!m) return; const tete = coiffe(m), dx = P.enfant.x - m.pos.x, dy = P.enfant.y - m.pos.y, d = Math.hypot(dx, dy); if (d < .02 || d > AIMANT.manteau) return;
    const u = d < .3 ? 1 : k; m.pos.x += dx * u; m.pos.y += dy * u; if (tete) { tete.pos.x += (P.enfant.x - tete.pos.x) * u; tete.pos.y += (P.enfant.y - tete.pos.y) * u; }
  }
  /** S'il avait gardé sa balle, c'est lui qui l'apporte : il trotte le long du mur, elle roule devant lui jusqu'au tas. */
  function apporter(dt: number) {
    if (!chien || !balle || roule >= 1) return; const p = w.player; if (!roule && (p.z > 4 || Math.hypot(p.pos.x - 300, p.pos.y - 240) > 130)) return;
    if (!roule) { setAnim(chien, 'trotte'); chien.facing = 1; w.audio.sfx('dog_happy', { x: chien.x, y: MUR, gain: .6 }); }
    roule = Math.min(1, roule + dt / 2.6); const u = 1 - (1 - roule) ** 1.8, x = 246 + 78 * u; balle.yaw = Math.floor((x - 246) / 3) % 16; balle.pos.x = x; balle.pos.y = 214 + 12 * u; chien.x = 232 + 74 * roule;
    if (roule >= 1) { setAnim(chien, 'attend_assis'); w.removeObject(balle.uid); balle = w.addObject('balle', balle.pos, balle.yaw); }
  }

  // ───── (D) on appuie, et c'est l'autre qui marche ─────
  function attendre() {
    // la main se lève une seconde : la direction suivante sera pour l'ombre. Qui n'arrête pas de marcher y vient aussi
    const p = w.player, m = w.input.move, pousse = Math.hypot(m.x, m.y) > .3;
    if (!p.frozen) { if (t > .5 && (!pousse || t > 2.4)) { p.frozen = true; p.vel = { x: 0, y: 0 }; arme = !pousse; fige = t; cadre(P.pere + 13); } return; }
    if (!pousse) arme = true; else if (t > 1.4 && (arme || t > fige + .6)) basculer();
  }
  function basculer() {
    const p = w.player, f = w.flags; f.fond_hx = Math.round(p.pos.x); f.fond_hy = Math.round(p.pos.y); f.fond_hf = ['s', 'n', 'e', 'w'].indexOf(p.facing); p.anim = 's_affaisse'; p.animSpeed = 1;
    // dans la même image : l'ombre du tas s'en va, celle-ci est là, au pixel près
    for (const o of w.objects) if (o.model === 'tas_puits') o.castsShadow = false;
    const nous = w.puppet('nous', { kind: 'passeur', x: P.pere, screenId: 'mur', anim: 'tas', facing: 1, mue: Math.max(-1, Math.min(1, w.grace * 1.3)) });
    mur = new Mur(w, nous, { x0: P.pere - 12, x1: 560, vue: null }); mur.bras = false; w.audio.music('silence', .4); w.audio.hush?.({ depth: .9, fade: .5 }); pas = 0; passer('bascule');
  }
  function tomber() {
    const p = w.player, f = w.flags, at = { x: f.fond_hx!, y: f.fond_hy! };
    if (pas < 1 && t >= CHUTE.lache) { pas = 1; w.audio.sfx('crumple', at); }
    if (pas < 2 && t >= CHUTE.clochette) { pas = 2; w.audio.hush?.(null, 0); w.audio.sfx('bell', { ...at, gain: .4, rate: 1.7 }); w.burst('dust', { ...at, z: 1 }, 4); }
    if (t >= CHUTE.pose && p.visible) { p.visible = false; const v = w.heroFrame(`s_affaisse_${p.facing}`); if (v) w.extraSprites.push({ frame: v, ...at }); w.audio.hush?.({ depth: 1, fade: 1.2 }); }
    // le premier pas est à nous, vers la sortie ; ensuite c'est le mur qui défile
    if (t > CHUTE.pose + .6 && mur!.p.x > P.pere + 14) partir('frise', 'start');
  }

  // ───── (J) il lève les yeux ; (L) le matin ─────
  function eclipse() {
    const nous = w.puppets.get('nous')!, petit = w.puppets.get('petit'); w.audio.loop('coeur', 'heart', { gain: .35, rate: .82 }); w.audio.loop('sommeil', 'sleep_breath', { gain: .4 });
    laine?.poser(1); if (t > 1.8 && !pas) { pas = 1; if (petit && !w.flags.fond_cote) duo(nous, petit, 'regard'); else setAnim(nous, 'leve_les_yeux', { fondu: .8 }); }
    if (t > 7.4) partir('rond', 'eclipse');
  }
  function matin() {
    const M = MATIN, l = soleil!, k = doux(M.avance, M.arrive, t), jour = doux(M.lueur, M.plein, t) * (1 - doux(M.passe, M.noir, t)), bas = doux(0, M.plein, t), a = w.ambience, F = FOND.ambience;
    l.pos = { x: P.eclat.x + (P.matin.x - P.eclat.x) * k, y: P.eclat.y + (P.matin.y - P.eclat.y) * k, z: P.eclat.z }; l.intensity = 1.15 * jour;
    a.ambient = F.ambient.map((v, i) => v + bas * [.1, .1, .1][i]!) as typeof a.ambient; a.ambientGround = F.ambientGround.map((v, i) => v + bas * [.12, .11, .08][i]!) as typeof a.ambientGround; a.sunColor = [.96 * jour, .74 * jour, .5 * jour];
    a.shafts = FOND_JOUR.map(s => ({ ...s, strength: s.strength * jour }));
    for (const id of ['chien', 'mere', 'petit']) { const q = w.puppets.get(id); if (q) q.alpha = jour; }
    if (t > M.lueur && pas < 1) { pas = 1; w.audio.music('matin', 5); } if (t > M.fin && pas < 2) { pas = 2; w.credits(); }
  }

  return {
    id: 'fond', room: FOND, echoes: [], sansAide: true,
    init(monde, point) {
      w = monde; const f = w.flags, p = w.player, came = w.arrival, joue = point === 'retour' || point === 'jeu'; w.audio.music('silence', 1.5);
      if (point === 'start') {
        cercle(w); w.addObject('tas_puits', { ...P.tas, z: 0 }); w.setPlatform('galerie', true, { x: G.gallery.x - G.gallery.half, y: 180, w: G.gallery.half * 2, h: MUR - 180 }, G.gallery.z);
        w.setLadder('reste', true, { x: G.ladder.x - G.ladder.half, y: 0, w: G.ladder.half * 2, h: G.gallery.z }, 'mur'); p.z = G.gallery.z; p.facing = 's'; for (const k of ['fond_cri', 'fond_cerf', 'fond_cote', 'fond_mains']) delete f[k];
        // rien de ce qu'il a ramassé ailleurs ne sert ici : seulement ce qui est au petit
        p.bag = [null, null, null, null]; const garde = f.puits_chien === 1; w.addObject('manteau', { ...S.manteau!, z: 0 }, 0, 2); w.addObject('cerfvolant', { ...S.cerfvolant!, z: 0 }, 0, 2);
        if (garde) { chien = w.puppet('chien', { kind: 'chien', x: 232, screenId: 'mur', anim: 'attend_assis' }); balle = w.addObject('balle', { x: 246, y: 214, z: 0 }, 0, 0, { pickable: false }); } else w.addObject('balle', { ...S.tete!, z: 0 });
        w.crow(S.corbeau!, { z: G.butL.z1, perched: true, seconds: 1e4 }); w.checkpoint('start'); passer('porter'); return;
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
      const seul = !!f.fond_cote; w.lantern.lit = false; w.audio.loop('soleil', 'note', { gain: 0 }); scene.tas.castsShadow = true;
      if (seul) w.puppet('petit', { kind: 'enfant', x: 470, screenId: 'mur', scale: ENFANT, anim: 'visage_mur', facing: 1, alpha: 0 }); else { scene.manteau!.castsShadow = scene.tete!.castsShadow = true; if (chienLa) w.puppet('chien', { kind: 'chien', x: 452, screenId: 'mur', anim: 'attend_assis', facing: -1, alpha: 0 }); if (f.seuil === 1) w.puppet('mere', { kind: 'mere', x: 318, screenId: 'mur', scale: .72, anim: 'debout', facing: 1, alpha: 0 }); }
      soleil = { id: 'eclat', pos: { ...P.eclat }, radius: 300, color: [1, .84, .58], intensity: 0, flicker: 0, castsShadow: true }; w.lights.push(soleil); cadre(388); w.camera.snap(); w.post.fade = came ? w.post.fade : 0; passer('matin');
    },
    update(_, dt) {
      t += dt; mur?.update(dt);
      if (acte === 'porter') porter(dt); else if (acte === 'pret') attendre(); else if (acte === 'bascule') tomber(); else if (acte === 'jeu') jeu!.update(dt); else if (acte === 'eclipse') eclipse(); else matin();
    },
    onSignal() { if (chien && acte === 'porter' && roule >= 1) setAnim(chien, 'assis_ordre', { relance: true }); },
    onPuppetEvent(_, id, e) { if (jeu) jeu.bruit(id, e); else mur?.entendre(id, e); },
  };
}
/** le petit fait 33 px ici ; debout, sa marionnette en fait 32 */
export const ENFANT = 33 / 32;
const FOND_JOUR = [{ x0: 336, x1: 436, top: 0, bottom: 256, slant: -.1, strength: .3 }, { x0: 376, x1: 404, top: 0, bottom: 246, slant: -.1, strength: .22 }];
