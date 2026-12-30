/**
 * LA FENÊTRE. Vérité et solution du lieu : docs/SPOILERS_HISTOIRE.md, épisode 6, lieu 3. Cotes : fenetre.room.ts ; pays : plaine.ts ; souvenir : fenetre.echo.ts.
 * Points : `start`, `plaine` ; puis `fenetre`, `page`, `echo`. Aucune musique, d'un bout à l'autre.
 */
import type { DrawSprite, Frame, Light, Puppet, RGB, SfxId, Silence, Vec2, Vec3 } from '../core/types';
import { coulerImage, setAnim } from '../puppets/index';
import type { Hotspot, Level, Script, World } from './api';
import { chiffon as etoffe, FEUILLE, NUE, ombre as ombreDe, PLIEE, PORTEE } from './fenetre.dessins';
import { type Appui, ICI, souvenir } from './fenetre.echo';
import { Vivant, VIVANTS } from './fenetre.gens';
import { AXE, BANDE, BORDS, CADRE, FENETRE, FLAMME, FOULE, LAMPE_FOULE, SOIR } from './fenetre.room';
import { corps, decouper } from './plaine.corps';
import { air, equipage, soleil } from './plaine';
import { pendant } from './seuil.echos';

const S = FENETRE.spawn, CRETE = SOIR.crete, BLANC: RGB = [.93, .87, .76], NOIR: RGB = [0, 0, 0];
/** s de plein soleil avant de se défaire ; ce que met la cloche à tout cacher */
const SOLEIL = 3.4, TOMBE = .62;
/** Elle n'est jamais loin : au-delà, c'est elle qui suit. `pres` : on l'a sous la main. */
const LAISSE = { x: 150, y: 88, pres: 38 };
/** Sous la cloche on peut marcher sans fin dans n'importe quel sens : c'est là, loin de toute image, où il n'y a ni mur ni arête à découvrir par hasard. */
const DESERT = -8000;
/** s : dans `hesite`, l'instant où elle commence à détourner la tête : il la regarde, elle finit devant lui ; puis celui où la main se referme */
const REGARD = 2.5, MAIN = 5.5;
/** s : la feuille prise, puis contre lui (`pick_haut`) ; et l'inverse (`place_haut`) */
const PRISE = .64, PRISE_FIN = .78, POSE = .79, POSE_FIN = .7;
/** À genoux, tourné vers l'ouest, elle est sur ses cuisses : ses mains, depuis ses pieds. */
const GENOU: Vec3 = { x: -4.8, y: .6, z: 9.4 };
/** px : la feuille à cette distance de sa place n'a plus d'ombre */
const LOIN = 14;
/** s : une bouffée de vent. Plus brève, la flamme cachée se lirait comme un raté de l'image */
const BOUFFEE = 1.8;
const borne = (v: number, a = 0, b = 1) => Math.max(a, Math.min(b, v)), doux = (v: number) => v * v * (3 - 2 * v);
const SOIREE = { ambient: [.30, .27, .50] as RGB, ambientGround: [.20, .19, .40] as RGB, sunColor: [0, 0, 0] as RGB, fog: [.30, .24, .44] as RGB, fogAmount: .05 };

export default function fenetre(): Level {
  const salle = { ...FENETRE, art: { ...FENETRE.art, layers: FENETRE.art.layers!.map(l => ({ ...l })) }, solids: [...FENETRE.solids], lights: [] }, fonds = salle.art.layers;
  let w!: World, ou: 'plaine' | 'noir' | 'soir' | 'foule' = 'plaine', t = 0, blanc = false, sous = 0, marche = 0, tours = 0, bat = 0, mains = 0, corpsVu = false, depart: Vec2 = { x: 0, y: 0 };
  /** la flamme, quand il ne reste qu'elle */
  const elle: Vec2 = { x: 0, y: 0 };
  let feu!: Light, lampe: DrawSprite | null = null, feuille!: DrawSprite, nue!: DrawSprite, ombre!: DrawSprite, chiffon!: DrawSprite, lanterne: DrawSprite | null = null, vent = 0, souffle = 9;
  /** la feuille dans ses mains : où, depuis ses pieds */
  let tenue: Vec3 | null = null, retire = 0;
  let livre!: ReturnType<World['feuille']>, lue = false, vu = false, occupe = false, dans = false, oiseau = 0, appui!: Hotspot, mere: { p: Puppet; s: DrawSprite; vues: Map<string, Frame>; /** 0..1 : un souvenir l'emporte, elle en revient */ la: number } | null = null;
  /** ce qui est posé sur l'appui, 0..1 : le souvenir en dispose */
  const a: Appui = { flamme: 1, feuille: 1, chiffon: 1, lanterne: 1, lampe: null, page: null, noeud: null }, memoire = souvenir(a, () => { vent = .001; son('chiffon', FLAMME, .8); });
  const son = (id: SfxId, at: Vec2, gain = 1, rate = 1) => { w.audio.sfx(id, { x: at.x, y: at.y, gain, rate }); }, retirer = (s: DrawSprite) => { w.extraSprites = w.extraSprites.filter(q => q !== s); };

  // ───── la plaine ─────
  function bords(la: boolean) { const l = salle.solids; for (const b of BORDS) { const i = l.indexOf(b); if (la && i < 0) l.push(b); else if (!la && i >= 0) l.splice(i, 1); } }
  function entrerPlaine() { ou = 'plaine'; bords(true); fonds[0]!.x = 0; fonds[1]!.x = 600; w.sunHurts = SOLEIL; w.warm = null; w.audio.loop('soleil', 'note', null); w.camera.bounds = { x: 10, y: -400, w: 980, h: 1510 }; }
  const suivre = () => { const p = w.player; w.camera.focus = { x: p.pos.x + p.vel.x * .62, y: p.pos.y - 70 + p.vel.y * .62 }; };
  function plaine() {
    const p = w.player; marche = Math.max(marche, tours * BANDE.by + 650 - p.pos.y); const k = .74 + .26 * doux(borne(marche / 1300)), l = air(k);
    // un chiffon passe devant lui, et toute la plaine cligne
    Object.assign(w.ambience, l, { sunColor: l.sunColor.map(v => v * (1 - .56 * cache())) }); w.ambience.disc = soleil(k); w.ambience.crest = CRETE; w.ambience.sunDir = { x: -.93 * (p.pos.x - AXE) / 520, y: -.93, z: .36 }; w.endless = BANDE; suivre();
  }
  /** Posée, elle ne lui sert plus à rien ici : la même touche prend maintenant la cloche. Il peut toujours la reprendre à la main. */
  function poser() { const l = w.lantern, f = w.heroFrame('lantern_lit'); if (f) w.extraSprites.push(lanterne = { frame: f, x: l.pos.x, y: l.pos.y, z: l.pos.z }); w.hotspots.push({ id: 'lanterne', x: l.pos.x, y: l.pos.y, r: 26, enabled: true }); l.carried = true; }
  function oublier() { if (lanterne) retirer(lanterne); lanterne = null; w.hotspots = w.hotspots.filter(h => h.id !== 'lanterne'); }

  // ───── sous la cloche ─────
  const ecarter = (dx: number) => { if (lanterne) lanterne.x += dx; for (const h of w.hotspots) if (h.id === 'lanterne') h.x += dx; };
  /** Tout est noir : plus de bords, plus de soleil. Elle est là, à quelques pas, du côté où l'on ne regardait pas. */
  function noircir() { const p = w.player, cote = p.facing === 'w' ? 1 : -1; ou = 'noir'; bords(false); w.endless = null; depart = { ...p.pos }; p.pos = { x: p.pos.x + DESERT, y: p.pos.y }; ecarter(DESERT); w.camera.snap(); elle.x = p.pos.x + cote * 128; elle.y = p.pos.y + 30; w.camera.bounds = { x: -1e5, y: -1e5, w: 2e5, h: 2e5 }; }
  function noir(dt: number) {
    const p = w.player.pos, dx = elle.x - p.x, dy = elle.y - p.y, r = Math.hypot(dx / LAISSE.x, dy / LAISSE.y); if (r > 1) { elle.x = p.x + dx / r; elle.y = p.y + dy / r; }
    const d = Math.hypot(elle.x - p.x, elle.y - p.y), beat = 2.4 * borne((d - 12) / 138); if (d < 11 && d > .1) { p.x = elle.x + (p.x - elle.x) / d * 11; p.y = elle.y + (p.y - elle.y) / d * 11; }
    w.audio.loop('soleil', 'note', { x: elle.x, y: elle.y, gain: 1, beat }); suivre();
    // pour qui n'entend pas : une braise qui bat au même pas que la note, et qui ne tremble plus quand on la touche. Sous .28 l'image n'en garde rien : au plus loin elle bat autour de ce seuil
    bat += dt * beat; const pres = borne(1 - (d - 14) / 90), onde = .5 + .5 * Math.cos(bat * Math.PI * 2), k = (.38 + .4 * pres ** 1.6) * (1 - .5 * borne(beat / 1.2) * onde) * (1 - .8 * cache()); w.warm = { pos: { x: elle.x, y: elle.y, z: 20 }, r: 5 + 7 * pres, k };
  }
  function relever() {
    const p = w.player, d = Math.hypot(elle.x - p.pos.x, elle.y - p.pos.y); w.warm = null; w.audio.loop('soleil', 'note', null); p.vel = { x: 0, y: 0 };
    // trop loin d'elle, rien n'a changé : le même soleil, au même endroit
    if (d > LAISSE.pres) { p.pos = { ...depart }; ecarter(-DESERT); entrerPlaine(); plaine(); w.camera.snap(); return; }
    p.pos = { ...S.fenetre! }; p.facing = 'n'; entrerSoir(); w.run(decouvrir());
  }

  // ───── ce que c'était ─────
  function entrerSoir() {
    const p = w.player; ou = 'soir'; bords(false); w.room.motes = 0; /* une poussière dans ce ciel serait une étoile */ fonds[0]!.x = 600; fonds[1]!.x = 0; w.endless = null; w.sunHurts = 0; w.warm = null; Object.assign(w.ambience, SOIREE); delete w.ambience.disc; delete w.ambience.crest;
    w.camera.bounds = { x: SOIR.x, y: 0, w: SOIR.w, h: SOIR.h }; w.camera.focus = { x: CADRE.x, y: 135 }; w.camera.snap(); p.hasLantern = false; w.lantern.carried = true; oublier(); vent = 0; souffle = 3.4;
    const f = w.heroFrame('lantern_lit'); if (f) w.extraSprites.push(lampe = { frame: f, x: CADRE.x, y: CADRE.y + 2, z: CADRE.appui }); w.lights.push(feu); w.extraSprites.push(ombre, nue, feuille, chiffon); w.hotspots.push(appui);
    // elle n'est là que si elle a ouvert d'elle-même, le premier soir
    if (w.flags.seuil === 1) { const x = CADRE.x - 74, y = CADRE.y + 48, q = w.puppet('mere', { kind: 'mere', x, screenId: '', anim: 'bras_leve', scale: 1.3, facing: 1, eyes: .3, floor: { y, dx: -150, dy: 92 }, coule: 'sol' }); mere = { p: q, s: { frame: image(q), x, y }, vues: new Map(), la: 1 }; w.extraSprites.push(mere.s); }
  }
  /** Son corps, découpé dans son ombre : l'une et l'autre font le même geste. */
  const image = (q: Puppet) => corps(decouper({ ...q, floor: undefined, alpha: 1, scale: .72 }));
  function* decouvrir(): Script { const p = w.player; p.frozen = true; yield 2.6; p.hasHelmet = false; p.frozen = false; w.checkpoint('fenetre'); }
  /** Le chiffon : 0 pendu, 1 couché dans le vent. Il cache la flamme au milieu de sa course, donc deux fois. */
  const passe = () => (vent <= 0 ? 0 : Math.sin(Math.min(1, vent / BOUFFEE) * Math.PI) ** 1.3), cache = () => Math.exp(-(((passe() - .52) / .27) ** 2));
  function souffler(dt: number) { if (vent > 0) { vent += dt; if (vent > BOUFFEE) { vent = 0; souffle = 17 + 9 * Math.random(); } } else if (!w.inEcho && (souffle -= dt) <= 0) { vent = dt; son('chiffon', ou === 'noir' ? elle : ou === 'soir' ? FLAMME : { x: w.player.pos.x, y: w.player.pos.y - 90 }, ou === 'plaine' ? .35 : .8); } }
  function soir(dt: number) {
    w.audio.loop('soleil', 'note', { x: FLAMME.x, y: CADRE.y, gain: .8, beat: 0 }); // c'était elle, et elle ne se tait pas
    // le souvenir quitté en chemin, ce qu'il avait pris revient à sa place comme le reste, en fondu
    if (!w.inEcho) for (const q of ['flamme', 'lanterne', 'feuille', 'chiffon'] as const) a[q] = Math.min(1, a[q] + dt / .6);
    // et quand il commence, l'onde de la cloche emporte chaque chose en la touchant
    const front = w.inEcho ? w.post.echoWave * 590 : 0, touche = (x: number, y: number) => front > Math.hypot(x - (w.post.echoAt ?? w.player.pos).x, y - (w.post.echoAt ? w.post.echoAt.y - w.post.echoAt.z : w.player.pos.y));
    if (front > 0) { for (const [q, at] of [['lanterne', ICI.lampe], ['feuille', ICI.page], ['chiffon', ICI.noeud]] as const) if (touche(at.x, at.y)) a[q] = Math.max(0, a[q] - dt / .16); a.flamme = Math.min(a.flamme, a.lanterne); }
    const L = a.lampe ?? ICI.lampe, N = a.noeud ?? ICI.noeud, c = a.noeud ? 0 : a.chiffon * cache(), vif = .86 + .08 * Math.sin(t * 7.3) + .06 * Math.sin(t * 11.9 + 1), f = a.flamme;
    Object.assign(feu.pos, { x: L.x, y: L.y + 1, z: L.z + 7 }); feu.intensity = 1.2 * f * (1 - .56 * c); if (lampe) Object.assign(lampe, L, { alpha: a.lanterne }); Object.assign(nue, { x: L.x, y: L.y + 1, z: L.z + 4, frame: NUE[Math.floor(t * 9) % 3]!, alpha: Math.min(1, f * 1.5) * a.lanterne });
    Object.assign(chiffon, { x: N.x, y: N.y, z: N.z, frame: a.noeud ? etoffe(a.noeud.vent, a.noeud.long) : etoffe(passe() + .05 * (1 + Math.sin(t * 1.7))), flipX: a.noeud?.d === -1, alpha: a.chiffon }); page(dt, vif * f * (1 - .65 * c));
    if (mere) {
      const { p, s, vues } = mere, cle = p.anim + Math.round(p.animTime * 10), pris = w.inEcho && (front === 0 || touche(s.x, s.y)); let u = vues.get(cle); if (!u) vues.set(cle, u = image(p));
      // son corps et son ombre sont la même encre : l'onde les verse dans l'herbe, et ils en sourdent ensemble quand le souvenir s'éteint
      mere.la = borne(mere.la + dt / (pris ? -.35 : .9)); p.alpha = doux(mere.la); s.alpha = mere.la > 0 ? 1 : 0; s.frame = coulerImage(u, p.alpha, true);
    }
    if (dans && !w.inEcho) { dans = false; vu = true; if (lue) w.checkpoint('echo'); /* sonné avant d'avoir lu : la reprise ne doit pas compter la feuille pour lue */ } if (w.inEcho) dans = true;
    appui.enabled = !occupe && !w.inEcho && !w.player.frozen; if (!occupe && !w.inEcho && oiseau >= 0 && (oiseau += dt) > 9) { oiseau = -1; w.crow({ x: CADRE.x + 24, y: CADRE.y }, { z: CADRE.h, seconds: 1e4 }); }
  }
  /** La feuille : sur l'appui devant la flamme, dans ses mains, ou entre les mains de personne. Son ombre est celle qu'elle fait là. */
  function page(dt: number, jour: number) {
    const p = w.player, Q = a.page, S = ICI.page; let P: Vec3 = Q ?? S, k = 0, f: Frame | null = Q && Q.pli < PLIEE.length ? PLIEE[Q.pli]! : null; feuille.flipX = false;
    if (tenue) {
      const h = w.paume ?? GENOU, u = w.paume ? 1 : 1 - Math.exp(-14 * dt); tenue = { x: tenue.x + (h.x - tenue.x) * u, y: tenue.y + (h.y - tenue.y) * u, z: tenue.z + (h.z - tenue.z) * u }; const haut = tenue.z > 19; // elle se penche en descendant : on ne la voit plus que de biais, cachée par lui
      P = { x: Math.round(p.pos.x) + Math.round(tenue.x), y: p.pos.y + tenue.y, z: Math.round(tenue.z) - (haut ? 10 : 5) }; if (!haut) { f = p.facing === 'n' || p.facing === 's' ? PORTEE.face : PORTEE.cote; feuille.flipX = p.facing === 'e'; }
    }
    k = f ? 1 : borne(Math.hypot(P.x - S.x, P.y - S.y, P.z - S.z) / LOIN); retire += (k - retire) * (a.feuille > .1 && !(Q && Q.pli === 0) ? 1 - Math.exp(-13 * dt) : 1); feuille.frame = f ?? FEUILLE[Math.round(borne(jour * (1 - .8 * k)) * 7)]!; Object.assign(feuille, { x: P.x, y: P.y, z: P.z, alpha: a.feuille }); ombre.frame = ombreDe(retire); ombre.alpha = a.feuille * Math.min(1, a.flamme * 1.6);
  }
  function* aller(to: Vec2, vite = 40): Script { const p = w.player, de = { ...p.pos }, d = Math.hypot(to.x - de.x, to.y - de.y); if (d > 2) { p.facing = Math.abs(to.x - de.x) > Math.abs(to.y - de.y) ? (to.x > de.x ? 'e' : 'w') : to.y > de.y ? 's' : 'n'; p.anim = 'walk'; yield* pendant(d / vite, k => { p.pos.x = de.x + (to.x - de.x) * k; p.pos.y = de.y + (to.y - de.y) * k; }); } p.anim = null; p.facing = 'n'; }

  // ───── la feuille, puis la lampe ─────
  function* lire(): Script {
    const p = w.player, devant = { x: CADRE.x - 2, y: CADRE.y + 8 }; occupe = p.frozen = true; yield* aller(devant); yield .3; p.anim = 'pick_haut'; yield PRISE; son('page_tourne', FLAMME, .5, 1.1); tenue = w.paume ?? { ...GENOU }; yield PRISE_FIN; p.charge = true; p.anim = null;
    // un instant, l'herbe verte est à nu
    yield .3; yield* aller({ x: CADRE.x + 20, y: CADRE.y + 34 }); p.facing = 'w'; yield .8; p.anim = 'kneel'; yield .92; yield* livre.joue(); yield .4; p.anim = 'rise'; yield 1; p.anim = null; yield .2;
    yield* aller(devant); yield .2; p.anim = 'place_haut'; yield POSE; tenue = null; son('page_tourne', FLAMME, .3, 1.25); yield POSE_FIN; p.charge = false; p.anim = null; yield .4; yield* aller(S.fenetre!); lue = true; occupe = p.frozen = false; w.checkpoint(vu ? 'echo' : 'page');
  }
  function* prendre(): Script {
    const p = w.player; occupe = p.frozen = true; const tu: Silence = { depth: 1, fade: 1.2, keep: ['heart', 'lantern_take', 'foule_ombres'] }; w.audio.hush?.({ ...tu, brule: 7 }); yield* aller({ x: CADRE.x - 2, y: CADRE.y + 8 }, 30); yield .5; p.anim = 'hesite'; yield REGARD;
    // elle a vu la lampe ; elle voit qui la porte
    if (mere) setAnim(mere.p, 'detourne_tete', { fondu: .2, depuis: 0 }); yield MAIN - REGARD; son('lantern_take', FLAMME, .5, .9); yield .9;
    w.audio.hush?.({ ...tu, fade: 0 }); w.audio.sfx('heart', { gain: 1 }); w.input.rumble(.35, .1, 130); /* le temps du noir sert à les faire naître, un par un : tous d'un coup, l'image s'arrêterait */ const gens: Vivant[] = []; for (const v of VIVANTS) { gens.push(new Vivant(v)); yield .028; } yield* foule(gens);
  }
  /** Toutes les ombres du monde, d'un seul coup. */
  function* foule(gens: Vivant[]): Script {
    const p = w.player, k0 = .3, grand: Light = { id: 'grand', pos: { ...LAMPE_FOULE }, radius: 900, color: [1.25, .86, .5], intensity: 1.5, flicker: 0, castsShadow: true, relief: true }; ou = 'foule'; p.visible = false; w.lights = [grand]; w.extraSprites = gens.map(g => g.sprite); w.hotspots = []; if (mere) w.removePuppet('mere'); mere = null; fonds[0]!.x = 0; fonds[1]!.x = 600;
    Object.assign(w.ambience, air(k0)); /* le peintre n'a pas mis de soleil sur ce sol-là : seule la lampe y fait des ombres */ const d = w.ambience.disc = { ...soleil(k0), y: 84 }; w.camera.bounds = { x: FOULE.x, y: FOULE.y, w: FOULE.w, h: FOULE.h }; w.camera.focus = { x: FOULE.x + 280, y: FOULE.y + 135 }; w.camera.snap(); w.audio.loop('soleil', 'note', null); w.audio.sfx('foule_ombres');
    yield* pendant(4.9, k => { const s = k * 4.9, q = doux(borne((s - .9) / 1.1)), x = q * (-150 * Math.sin((s - .9) * 1.15)) + 210 * doux(borne((s - 2.6) / 2)); grand.pos = { x: LAMPE_FOULE.x + x, y: LAMPE_FOULE.y, z: LAMPE_FOULE.z + 46 * q }; d.x = 240 + x * .62; d.y = 84 - 16 * q; for (const g of gens) g.update(1 / 60, s - .9, FOULE.x + 40 + d.x); });
    w.post.fadeColor = NOIR; w.post.fade = 1; yield 1.9; w.audio.hush?.(null, 2); w.endEpisode({ level: 'murs', checkpoint: 'start' });
  }

  return {
    id: 'fenetre', room: salle, echoes: [memoire], get sansAide() { return ou === 'soir' || ou === 'foule'; },
    init(world, point) {
      w = world; const p = w.player; p.hasLantern = p.hasBell = p.hasHelmet = true; p.helmet = false; w.unload(true); w.ownShadow = 1; w.crew = equipage(w); p.facing = 'n'; livre = w.feuille(); corpsVu = point !== 'start'; lue = point === 'page' || point === 'echo'; vu = point === 'echo';
      feu = { id: 'fenetre', pos: { ...FLAMME }, radius: 430, color: [1, .72, .38], intensity: 1.2, flicker: .22, castsShadow: true, relief: true }; appui = { id: 'appui', x: CADRE.x, y: CADRE.y + 12, r: 48, enabled: false };
      ombre = { frame: ombreDe(0), x: CADRE.x, y: CADRE.y + 5 }; nue = { frame: NUE[0]!, ...ICI.lampe }; feuille = { frame: FEUILLE[7]!, ...ICI.page }; chiffon = { frame: etoffe(0), ...ICI.noeud };
      w.audio.music('silence', 2); w.audio.loop('vent', 'wind', { gain: .2 });
      if (point === 'start' || point === 'plaine') { entrerPlaine(); if (point === 'start') { w.post.fadeColor = BLANC; blanc = true; } plaine(); w.camera.snap(); } else { p.hasHelmet = false; entrerSoir(); if (point !== 'fenetre') { oiseau = -1; w.crow({ x: CADRE.x + 24, y: CADRE.y }, { z: CADRE.h, seconds: 1e4, perched: true }); } }
    },
    update(_, dt) {
      t += dt; const p = w.player; if (blanc && w.post.fade <= 0) { blanc = false; w.post.fadeColor = NOIR; } if (ou !== 'foule') souffler(dt);
      if (ou === 'soir') { soir(dt); if (appui.enabled && vu && lue && w.input.pressed('lantern') && Math.hypot(p.pos.x - appui.x, p.pos.y - appui.y) < appui.r) w.run(prendre()); }
      if (ou === 'plaine') { if (p.helmet) { w.sunHurts = 0; if ((sous += dt) > TOMBE) noircir(); } else { sous = 0; w.sunHurts = SOLEIL; } plaine(); if (p.pos.y < 700 && !corpsVu) { corpsVu = true; w.checkpoint('plaine'); } }
      if (ou === 'noir') { if (p.helmet) noir(dt); else { sous = 0; relever(); } }
      if (ou === 'plaine') { if (p.hasLantern || w.lantern.carried) mains = 0; else if ((mains += dt) > .45) poser(); }
    },
    onLap(_, n) { const dy = (n - tours) * BANDE.by; tours = n; elle.y += dy; depart.y += dy; if (lanterne) lanterne.y += dy; for (const h of w.hotspots) if (h.id === 'lanterne') h.y += dy; },
    onUse(_, id) {
      if (id === 'lanterne') { oublier(); w.player.hasLantern = true; son('lantern_take', w.player.pos); return; } if (id !== 'appui' || occupe || w.inEcho) return;
      if (!lue) w.run(lire()); else if (!vu) w.playEcho(memoire); else w.run(prendre());
    },
  };
}
