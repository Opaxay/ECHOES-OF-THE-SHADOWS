/**
 * LA FENÊTRE. Vérité et solution du lieu : docs/SPOILERS_HISTOIRE.md, épisode 6, lieu 3. Cotes : fenetre.room.ts ; pays : plaine.ts.
 * Points : `start`, `plaine` ; puis `fenetre`, `page`, `echo`.
 */
import type { DrawSprite, Light, RGB, SfxId, Vec2 } from '../core/types';
import type { Level, Script, World } from './api';
import { CHIFFON, FEUILLE, OMBRE } from './fenetre.dessins';
import { AXE, BANDE, BORDS, CADRE, FENETRE, FLAMME, SOIR } from './fenetre.room';
import { air, equipage, soleil } from './plaine';
import { pendant } from './seuil.echos';

const S = FENETRE.spawn, CRETE = SOIR.crete, BLANC: RGB = [.93, .87, .76], NOIR: RGB = [0, 0, 0];
/** s de plein soleil avant de se défaire ; ce que met la cloche à tout cacher */
const SOLEIL = 3.4, TOMBE = .62;
/** Elle n'est jamais loin : au-delà, c'est elle qui suit. `pres` : on l'a sous la main. */
const LAISSE = { x: 150, y: 88, pres: 30 };
const borne = (v: number, a = 0, b = 1) => Math.max(a, Math.min(b, v)), doux = (v: number) => v * v * (3 - 2 * v);
const SOIREE = { ambient: [.30, .27, .50] as RGB, ambientGround: [.20, .19, .40] as RGB, sunColor: [0, 0, 0] as RGB, fog: [.30, .24, .44] as RGB, fogAmount: .05 };

export default function fenetre(): Level {
  const salle = { ...FENETRE, art: { ...FENETRE.art, layers: FENETRE.art.layers!.map(l => ({ ...l })) }, solids: [...FENETRE.solids], lights: [] }, fonds = salle.art.layers;
  let w!: World, ou: 'plaine' | 'noir' | 'soir' = 'plaine', t = 0, blanc = false, sous = 0, marche = 0, tours = 0, bat = 0, mains = 0;
  /** la flamme, quand il ne reste qu'elle */
  const elle: Vec2 = { x: 0, y: 0 };
  let feu!: Light, feuille!: DrawSprite, ombre!: DrawSprite, chiffon!: DrawSprite, lanterne: DrawSprite | null = null, vent = 0, souffle = 9;
  const son = (id: SfxId, at: Vec2, gain = 1, rate = 1) => { w.audio.sfx(id, { x: at.x, y: at.y, gain, rate }); };

  // ───── la plaine ─────
  function bords(la: boolean) { const l = salle.solids; for (const b of BORDS) { const i = l.indexOf(b); if (la && i < 0) l.push(b); else if (!la && i >= 0) l.splice(i, 1); } }
  function entrerPlaine() { ou = 'plaine'; bords(true); fonds[0]!.x = 0; fonds[1]!.x = 600; w.sunHurts = SOLEIL; w.warm = null; w.audio.loop('soleil', 'note', null); w.camera.bounds = { x: 10, y: -400, w: 980, h: 1510 }; }
  function plaine() {
    const p = w.player, k = .74 + .26 * doux(borne(marche / 1300)); marche = Math.max(marche, tours * BANDE.by + 650 - p.pos.y);
    // le chiffon passe devant lui, et toute la plaine cligne
    const c = cache(), a = air(k); Object.assign(w.ambience, a, { sunColor: a.sunColor.map(v => v * (1 - .62 * c)) }); w.ambience.disc = { ...soleil(k), x: 240 }; w.ambience.crest = CRETE;
    w.ambience.sunDir = { x: -.93 * (p.pos.x - AXE) / 520, y: -.93, z: .36 }; w.endless = BANDE;
    w.camera.focus = { x: p.pos.x + p.vel.x * .62, y: p.pos.y - 70 + p.vel.y * .62 };
  }

  /** Posée, elle ne lui sert plus à rien ici : la même touche prend maintenant la cloche. Il peut toujours la reprendre à la main. */
  function poser() { const l = w.lantern, f = w.heroFrame('lantern_lit'); if (f) w.extraSprites.push(lanterne = { frame: f, x: l.pos.x, y: l.pos.y, z: l.pos.z }); w.hotspots.push({ id: 'lanterne', x: l.pos.x, y: l.pos.y, r: 26, enabled: true }); l.carried = true; }
  function reprendre() { oublier(); const p = w.player; p.hasLantern = true; son('lantern_take', p.pos); }
  function oublier() { if (lanterne) retirer(lanterne); lanterne = null; w.hotspots = w.hotspots.filter(h => h.id !== 'lanterne'); }

  // ───── sous la cloche ─────
  /** Tout est noir : plus de bords, plus de soleil. Elle est là, à quelques pas, du côté où l'on ne regardait pas. */
  function noircir() { const p = w.player; ou = 'noir'; bords(false); w.endless = null; const cote = p.facing === 'w' ? 1 : -1; elle.x = p.pos.x + cote * 128; elle.y = p.pos.y + 30; }
  function noir(dt: number) {
    const p = w.player.pos, dx = elle.x - p.x, dy = elle.y - p.y, r = Math.hypot(dx / LAISSE.x, dy / LAISSE.y); if (r > 1) { elle.x = p.x + dx / r; elle.y = p.y + dy / r; }
    const d = Math.hypot(elle.x - p.x, elle.y - p.y), beat = 2.4 * borne((d - 12) / 138); if (d < 11 && d > .1) { p.x = elle.x + (p.x - elle.x) / d * 11; p.y = elle.y + (p.y - elle.y) / d * 11; }
    w.audio.loop('soleil', 'note', { x: elle.x, y: elle.y, gain: 1, beat });
    // pour qui n'entend pas : une braise qui bat au même pas que la note, et qui ne tremble plus quand on la touche
    bat += dt * beat; const pres = borne(1 - (d - 14) / 90), onde = .5 + .5 * Math.cos(bat * Math.PI * 2), k = (.15 + .5 * pres ** 1.6) * (1 - .5 * borne(beat / 1.2) * onde) * (1 - .8 * cache());
    w.warm = { pos: { x: elle.x, y: elle.y, z: 20 }, r: 5 + 7 * pres, k };
  }
  function relever() {
    const p = w.player, d = Math.hypot(elle.x - p.pos.x, elle.y - p.pos.y), dx = p.pos.x - elle.x; w.warm = null; w.audio.loop('soleil', 'note', null);
    if (d > LAISSE.pres) { p.pos = { ...S.plaine! }; entrerPlaine(); plaine(); w.camera.snap(); return; }
    p.pos = { x: CADRE.x + (dx < 0 ? -1 : 1) * borne(Math.abs(dx), 17, 30), y: CADRE.y + 36 }; p.facing = 'n'; entrerSoir(); w.run(decouvrir());
  }

  // ───── ce que c'était ─────
  function entrerSoir() {
    const p = w.player; ou = 'soir'; bords(false); fonds[0]!.x = 600; fonds[1]!.x = 0; w.endless = null; w.sunHurts = 0; w.warm = null; Object.assign(w.ambience, SOIREE); delete w.ambience.disc; delete w.ambience.crest; w.crew = [];
    w.camera.bounds = { x: SOIR.x, y: 0, w: SOIR.w, h: SOIR.h }; w.camera.focus = { x: CADRE.x, y: 135 }; w.camera.snap(); p.hasLantern = false; w.lantern.carried = true; oublier();
    w.lights.push(feu); w.extraSprites.push(ombre, feuille, chiffon);
  }
  const retirer = (s: DrawSprite) => { w.extraSprites = w.extraSprites.filter(q => q !== s); };
  function* decouvrir(): Script { const p = w.player; p.frozen = true; yield 2.6; p.hasHelmet = false; p.frozen = false; w.checkpoint('fenetre'); }
  /** Le chiffon : 0 pendu, 1 couché dans le vent. Il cache la flamme au milieu de sa course, donc deux fois. */
  const passe = () => (vent <= 0 ? 0 : Math.sin(Math.min(1, vent / 1.5) * Math.PI) ** 1.3), cache = () => { const a = passe(); return Math.exp(-(((a - .52) / .16) ** 2)); };
  function souffler(dt: number) {
    if (vent > 0) { vent += dt; if (vent > 1.5) { vent = 0; souffle = 17 + 9 * Math.random(); } } else if ((souffle -= dt) <= 0) { vent = dt; son('chiffon', ou === 'noir' ? elle : ou === 'soir' ? FLAMME : { x: w.player.pos.x, y: w.player.pos.y - 90 }, ou === 'plaine' ? .35 : .8); }
    if (ou !== 'soir') return; const a = passe(), c = cache(), vif = .86 + .08 * Math.sin(t * 7.3) + .06 * Math.sin(t * 11.9 + 1); feu.intensity = 1.2 * (1 - .66 * c); chiffon.frame = CHIFFON[Math.round(borne(a + .05 * (1 + Math.sin(t * 1.7))) * 15)]!; feuille.frame = FEUILLE[Math.round(borne(vif * (1 - .75 * c)) * 7)]!;
  }

  return {
    id: 'fenetre', room: salle, echoes: [],
    init(world, point) {
      w = world; const p = w.player; p.hasLantern = p.hasBell = p.hasHelmet = true; w.unload(true); w.ownShadow = 1; w.crew = equipage(w); p.facing = 'n';
      feu = { id: 'fenetre', pos: { ...FLAMME }, radius: 430, color: [1, .72, .38], intensity: 1.2, flicker: .22, castsShadow: true, relief: true };
      ombre = { frame: OMBRE, x: CADRE.x, y: CADRE.y + 5 }; feuille = { frame: FEUILLE[7]!, x: CADRE.x, y: CADRE.y + 3, z: CADRE.appui - 1 }; chiffon = { frame: CHIFFON[0]!, x: CADRE.x - 14, y: CADRE.y + 5, z: CADRE.haut + 1 };
      w.audio.music('silence', 2); w.audio.loop('vent', 'wind', { gain: .2 });
      if (point === 'start' || point === 'plaine') { entrerPlaine(); if (point === 'start') { w.post.fadeColor = BLANC; blanc = true; } plaine(); w.camera.snap(); } else entrerSoir();
    },
    update(_, dt) {
      t += dt; const p = w.player; if (blanc && w.post.fade <= 0) { blanc = false; w.post.fadeColor = NOIR; } souffler(dt);
      if (ou === 'soir') return;
      if (ou === 'plaine') { if (p.helmet) { w.sunHurts = 0; if ((sous += dt) > TOMBE) noircir(); } else { sous = 0; w.sunHurts = SOLEIL; } plaine(); }
      if (ou === 'noir') { if (p.helmet) noir(dt); else { sous = 0; relever(); } }
      if (p.hasLantern || w.lantern.carried) mains = 0; else if ((mains += dt) > .45) poser();
    },
    onLap(_, n) { const dy = (n - tours) * BANDE.by; tours = n; elle.y += dy; if (lanterne) lanterne.y += dy; for (const h of w.hotspots) if (h.id === 'lanterne') h.y += dy; },
    onUse(_, id) { if (id === 'lanterne') reprendre(); },
  };
}
