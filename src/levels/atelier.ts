/**
 * L'ATELIER. Une petite pièce où quelqu'un veillait, et où l'on fait semblant de dormir.
 * Rien n'y presse, rien n'y juge : lâcher, partir, rester, se retourner sont des façons d'être là, et aucune n'est la bonne.
 * Points : `start` ; `main` (elle a rendu le fil) ; `sommeil` (elle dort).
 * `flags.derniere` : 1 elle a rendu le fil, 2 on est resté jusqu'à ce qu'elle dorme. Vérité : docs/SPOILERS_HISTOIRE.md, épisode 5, lieu 2. Cotes : atelier.room.ts.
 */
import type { DrawSprite, PlacedObject, SfxId, Vec2 } from '../core/types';
import { VOL } from '../art/models/grenier';
import { MODELS } from '../art/models/index';
import { voxelFrame } from '../art/voxsprite';
import { lisse } from '../puppets/pose';
import type { Level, Ronde, RondeDef, Script, World } from './api';
import { Fil, Main, Porte } from './atelier.dessins';
import { Petite } from './atelier.petite';
import { ATELIER, PLAN as P } from './atelier.room';
import { ALLURE, pencher } from './grenier.allure';
import { penchee } from './porte.dessins';
import { pendant } from './seuil.echos';

const S = ATELIER.spawn;
/** Sa lampe : le même pas que partout. La pièce est petite et blanche, elle y éclaire moins fort et porte jusqu'au fond. */
const LAMPE = { ...ALLURE, id: 'lui', radius: 320, intensity: .7 };
/** Sa tête, sur l'oreiller : c'est là que la lumière compte. */
const VISAGE = { x: P.couche.x + 18, y: P.mur, z: 26 };
/** Un soir, sans fin : il est assis, il se lève, il s'arrête au seuil, il sort. Il revient. */
const ALLER = P.chemin, TOUR = [...ALLER, ...ALLER.slice(0, -1).reverse()], ASSIS = TOUR.length - 1;
/** `assis` : ce qu'il reste au chevet, `seuil` : devant la porte, `dehors`, s. `cuillere` : quand elle tinte, une fois assis. */
const SOIR = { assis: 9, seuil: 1.9, dehors: 5, cuillere: [2.2, 3.7, 5.6] };
/** Main tenue depuis tant de secondes, le fil rendu : on frappe, une fois. `silence` : ce que dure le vrai sommeil sans un son ; `souffle` : quand il n'y en a plus, si l'on est toujours là. `bref` : un simple appui. */
/** Le cerf-volant qui bascule, dessiné d'un angle à l'autre ; et où est sa croix une fois couché (`flip` 2), depuis son ancre. */
const TOILE = (deg: number) => penchee(voxelFrame(MODELS.grand_cerfvolant, 0, 0), deg), COUCHE = { x: 13, z: 22 };
const K = { coup: 2.6, silence: 8, pas: 26, souffle: 170, bref: 1.3 };
/** Quand elle cède, le fil file par trois fois : où en est sa main, et ce que chaque fois dure. */
const CRANS = { a: [.17, .47, .8], dure: .13 };
const file = (k: number) => CRANS.a.reduce((n, a) => n + lisse(a, a + CRANS.dure, k), 0) / CRANS.a.length;
/** Une belle ombre de cerf-volant que notre lampe tient sur le mur : au bout de `tenue` s il se met de profil, y reste `profil` s, puis revient. */
/** Il tourne au bout d'un fil : il part de `de`, passe un peu outre, revient, et se tait. En crans. */
const TOUR_VENT = 1.5, balance = (k: number, de: number) => de * Math.exp(-4.2 * k) * (Math.cos(9.4 * k) + .45 * Math.sin(9.4 * k)) * (1 - lisse(.8, 1, k));
const PISTE = { tenue: 1.2, profil: 2.4, repos: 3 };
/** Le geste `chevet` du héros, s : le bras est tendu ; plus rien ne bouge que l'étoffe. */
const TENDU = .85, POSE = 26 / 12;
const loin = (a: Vec2, b: Vec2) => Math.hypot(a.x - b.x, a.y - b.y);

interface Coeur { hand: { item: string | null; stow(): boolean; passages: { prend(o: PlacedObject, attend: number): void } }; hero: { gesture: { at: number } | null; play(nom: string, dur: number, act: () => void): void } }

export default function atelier(): Level {
  /** il vient s'agenouiller ; s passées à genoux ; ce qu'il y reste encore après un simple appui */
  let vient = false, genou = 0, bref = 0;
  let w!: World, elle!: Petite, fil!: Fil, porte!: Porte, doigts!: Main, lui: Ronde | null = null, cerf: PlacedObject | null = null, bobine: PlacedObject | null = null, parti = false, suivie: RondeDef, penche = false, assis = 0, tinte = 0;
  /** ce qui se passe une fois qu'elle dort : silence, il se lève, elle appelle, il revient ; puis plus rien ne bouge */
  let nuit: 'non' | 'silence' | 'part' | 'appel' | 'reste' | 'vide' = 'non', t = 0, la: Vec2 = { x: 0, y: 0 };
  /** le cerf-volant au bout de son fil : écart et vitesse, px */
  const vol = { z: 0, vz: 0, x: 0, vx: 0, haut: P.cerf.haut as number };
  /** crans de fil qu'elle a laissés filer ; son souffle, 0 trop régulier .. 1 lent ; s qu'une belle ombre tient sur le mur, et s'il est en train de s'y dérober */
  let crans = 0, aise = 0, belle = 0, tourne = false;

  const son = (id: SfxId, at: Vec2, gain = 1, o: { rate?: number; takes?: number[] } = {}) => { w.audio.sfx(id, { x: at.x, y: at.y, gain, ...o }); };
  const point = (id: string) => w.hotspots.find(h => h.id === id)!;
  const bouge = () => Math.hypot(w.input.move.x, w.input.move.y) > .3;
  const lit: Vec2 = { x: P.couche.x, y: P.lit.y1 };

  /** Le même objet, qu'on peut prendre désormais, ou plus. */
  const refaire = (o: PlacedObject, pickable: boolean) => { w.removeObject(o.uid); return w.addObject(o.model, o.pos, o.yaw, o.flip, { pickable }); };

  // ───── sa lampe ─────
  const ronde = () => {
    lui = w.ronde(suivie = { ...LAMPE, path: TOUR, from: 0, pauses: [{ at: P.seuil, seconds: SOIR.seuil }, { at: P.chemin.length - 1, seconds: SOIR.dehors }, { at: TOUR.length - 1 - P.seuil, seconds: .5 }, { at: ASSIS, seconds: SOIR.assis, bend: true }],
      onReach: i => { if (i === ASSIS) asseoir(); }, onEnd: () => { assis = 0; lui!.seek(0); }, onRestart: () => { assis = 0; } }); lui.seek(lui.length - 1);
  };
  /** On a touché sa lampe pendant qu'il passe : la même réponse que dans les rangs. */
  function* toucher(): Script { const l = lui!; penche = true; yield* pencher(w, l, suivie, () => lui === l); penche = false; }
  const asseoir = () => { assis = .001; tinte = 0; };
  /** Il s'est rassis, et cette fois il ne se relèvera pas. */
  function rester(path: readonly Vec2[], depuis?: number) { assis = 0; lui = w.ronde({ ...LAMPE, path: [...path], bell: false, ...(depuis !== undefined ? { from: depuis } : {}), pauses: [{ at: path.length - 1, seconds: 1e6, bend: true }], onReach: i => { if (i === path.length - 1) asseoir(); } }); }
  function chevet(dt: number) {
    if (!assis) return; assis += dt; if (tinte < SOIR.cuillere.length && assis > SOIR.cuillere[tinte]!) { tinte++; son('spoon', { x: P.caisse.x0 + 6, y: P.caisse.y1 }, .3, { rate: 1 - .03 * tinte }); }
  }
  /** Ce qu'il y a de lampe sur son visage : la nôtre ou la sienne, elle ne fait pas la différence. */
  function clarte() {
    const l = w.allLights().find(q => q.id === 'lanterne'), d = (p: { x: number; y: number }) => Math.hypot(p.x - VISAGE.x, p.y - VISAGE.y - 40);
    return Math.max(l && !w.player.veiled ? 1 - d(l.pos) / 150 : 0, lui ? lui.power * (1 - d(lui.at) / 250) : 0);
  }

  // ───── le cerf-volant ─────
  function pendre(dt: number) {
    if (!cerf) return; const v = vol, raide = 90, mou = 3.2; v.vz += (-v.z * raide - v.vz * mou) * dt; v.z += v.vz * dt; v.vx += (-v.x * 26 - v.vx * 1.1) * dt; v.x += v.vx * dt;
    if (!elle.donne) {
      const k = elle.gagne, n = CRANS.a.filter(a => k > a).length; v.haut = P.cerf.haut - P.cerf.cede * file(k); if (bobine) bobine.pos.x = P.crochets[1]!.x + Math.round(Math.sin(file(k) * CRANS.a.length * 2 * Math.PI)); // un pixel, de droite et de gauche : le fil en sort
      // un cran de plus : il descend d'une secousse. Un cran repris : il remonte, et le fil grince plus haut
      if (n !== crans) { son('rope', P.cerf, n > crans ? .34 : .22, { rate: n > crans ? 1.2 - .12 * n : 1.7 }); v.vz += n > crans ? -30 : 26; v.vx += n > crans ? 5 : -4; crans = n; }
    } else if (v.haut > 0) { v.haut = Math.max(0, v.haut - (46 + (P.cerf.haut - P.cerf.cede - v.haut) * 16) * dt); if (!v.haut) w.run(coucher(cerf)); }
    if (elle.donne && !v.haut) return; cerf.pos.x = P.cerf.x + v.x; cerf.pos.z = Math.max(0, v.haut + (elle.donne ? 0 : v.z));
  }
  /** Plus rien ne le tient debout : la queue touche, il bascule autour d'elle et se couche contre la porte. */
  function* coucher(o: PlacedObject): Script {
    const de = o.pos.x, a = P.rendu, d: DrawSprite = { frame: TOILE(0), x: de, y: o.pos.y, z: VOL.z, corps: o.uid }; o.visible = false; w.extraSprites.push(d);
    yield* pendant(.46, k => { const u = k * k * (1.25 - .25 * k); d.frame = TOILE(90 * u); d.x = de + (a.x + COUCHE.x - de) * u; d.y = P.cerf.y + (a.y - P.cerf.y) * u; d.z = VOL.z + (COUCHE.z - VOL.z) * u; });
    w.extraSprites = w.extraSprites.filter(q => q !== d); o.pos = { ...a, z: 0 }; o.flip = 2; o.visible = true; son('item_put', a, .5, { rate: .8 }); w.burst('dust', { x: a.x + COUCHE.x, y: a.y, z: 1 }, 5);
  }
  /** On tire dessus : il plie, le fil se raidit, et à l'autre bout un petit poing se serre. */
  function tirer() { const p = w.player; vol.vz -= 46; vol.vx += p.pos.x < P.cerf.x ? 9 : -9; son('rope', P.cerf, .3, { rate: 1.5 }); w.input.rumble(0, .2, 90); w.run((function* (): Script { yield .22; elle.sursauter(); son('step_cloth', lit, .3, { rate: 1.3 }); })()); }
  /**
   * L'ombre du cerf-volant, nette et immobile sur ce mur, ne sert à rien : personne ici ne la regarde. Il tourne au bout de son fil et elle se referme ;
   * et si le fil a bougé, c'est que quelqu'un le tient.
   */
  function piste(dt: number) {
    if (!cerf || elle.donne || elle.tenue || tourne) { belle = 0; return; } const r = w.player.vel.x || w.player.vel.y ? null : w.shadowRect(cerf, 'lanterne', 'chevet');
    const m = r && w.findShape('cerf_volant', 'chevet', { x: r.x - 12, y: Math.max(0, r.y - 8), w: r.w + 24, h: r.h + 16 }, { quiet: true }); belle = m ? belle + dt : Math.max(0, belle - dt * 2); if (belle > PISTE.tenue) w.run(derober());
  }
  function* derober(): Script {
    tourne = true; belle = 0; const profil = (c: number) => { if (cerf) cerf.yaw = (Math.round(2 * c) / 2 + 16) % 16; }; // des demi-crans : il tourne, il ne saute pas elle.sursauter(); son('step_cloth', lit, .34, { rate: 1.3 }); yield .15; vol.vz += 34; vol.vx += 6; son('rope', P.cerf, .24, { rate: 1.4 });
    yield* pendant(TOUR_VENT, k => { profil(4 + balance(k, -4)); }); yield PISTE.profil + .8 - TOUR_VENT; yield* pendant(1.4, k => { profil(balance(k, 4)); }); yield PISTE.repos; tourne = false;
  }
  function* rouler(): Script {
    const b = bobine!, de = { ...b.pos }, a = P.roule; w.audio.sfx('item_drop', { ...lit, gain: .4, rate: 1.3, delay: .3, of: 'bobine' });
    yield* pendant(.34, k => { b.pos = { x: de.x - 12 * k, y: de.y + (P.lit.y1 + 6 - de.y) * k, z: de.z * (1 - k * k) }; b.yaw = 1 + Math.floor(k * 4); });
    // elle roule sur ses joues, puis pivote et se couche en travers
    const x = b.pos.x, y = b.pos.y; let n = 0; yield* pendant(1.5, k => { const u = k * (2 - k); b.pos = { x: x + (a.x - x) * u, y: y + (a.y - y) * u, z: Math.max(0, 4 * Math.sin(k * 9) * (1 - k * 3)) }; b.yaw = u < .9 ? 4 + Math.round(Math.sin(k * 16)) : Math.round(40 * (1 - u)); if (u * 5 > n) { n++; son('item_rotate', b.pos, .22, { rate: 1.3 - .05 * n }); } });
    if (bobine === b) bobine = refaire(b, true);
  }
  /** Le fil est rendu. Dans la même seconde, elle referme les doigts sur nous. */
  function rendre() {
    w.flags.derniere = 1; fil.lacher(); son('step_cloth', lit, .4, { rate: 1.4 }); w.run(rouler()); if (cerf) cerf = refaire(cerf, true); point('cerf').enabled = false; w.sketch('main_tenue'); w.checkpoint('main');
  }
  /** On ramasse l'un des deux bouts ; on tire sur le fil, l'autre vient jusqu'à nos pieds, et on se baisse pour lui aussi. */
  function* enrouler(o: PlacedObject): Script {
    const p = w.player, { hero: h, hand } = w as unknown as Coeur, de = { ...o.pos }, b = refaire(o, false), cote = de.x < p.pos.x ? -1 : 1; yield .25;
    const s = Math.max(.3, loin(de, p.pos) / 130); yield* pendant(s, k => { b.pos = { x: de.x + (p.pos.x + 10 * cote - de.x) * k, y: de.y + (p.pos.y + 3 - de.y) * k, z: 0 }; b.yaw = 4 + Math.round(4 * Math.sin(k * s * 17) * (1 - k)) / 4; });
    if (!p.vel.x && !p.vel.y) p.facing = cote < 0 ? 'w' : 'e'; h.play('pick', .28, () => { son('item_take', p.pos, .7); }); hand.passages.prend(b, h.gesture?.at ?? 0); w.removeObject(b.uid); const i = p.bag.indexOf(null); if (i >= 0) p.bag[i] = 'bobine';
  }

  /** Le fil enroulé, tout rentre au sac : les mains libres, on ouvre la porte au lieu de la boucher ; et rien de ce qu'on vient de prendre ne semble encore traîner par terre. */
  function* ranger(b: PlacedObject | null): Script { if (b) yield* enrouler(b); yield .5; const m = (w as unknown as Coeur).hand; if (m.item === 'grand_cerfvolant' || m.item === 'bobine') m.stow(); }

  // ───── le chevet ─────
  /** On vient au bord du lit, sur le tapis usé, à la place de quelqu'un ; puis à genoux. Changer d'avis en chemin suffit. */
  function* venir(): Script {
    const p = w.player, de = { ...p.pos }, g = P.genoux, d = loin(de, g); vient = true;
    if (d > 3) { p.anim = 'walk'; p.facing = Math.abs(g.x - de.x) > Math.abs(g.y - de.y) ? (g.x > de.x ? 'e' : 'w') : g.y > de.y ? 's' : 'n'; yield* pendant(d / 62, k => { if (!w.holding && bouge()) vient = false; if (vient) { p.pos.x = de.x + (g.x - de.x) * k; p.pos.y = de.y + (g.y - de.y) * k; } }); }
    p.anim = null; if (!vient) return; vient = false; p.facing = 'n'; genou = 0; if (!w.holding) bref = K.bref; elle.prendre(); son('step_cloth', lit, .35);
  }
  /** La main se retire d'abord, puis il se relève. Pressé de partir, il fait les deux plus vite ; s'il n'avait encore rien tendu, il se redresse, c'est tout. */
  function* relever(): Script {
    const p = w.player, a = genou > TENDU ? 'chevet_fin' : genou > .5 ? 'rise' : null; p.anim = a; if (!a) return; let tenu = false;
    for (let s = 0; s < .55 && p.anim === a; s += (tenu ? 2.4 : 1) / 60) { if (bouge() && !tenu && !p.frozen) { tenu = p.frozen = true; p.animSpeed = 2.4; } yield 0; } if (tenu) { p.animSpeed = 1; p.frozen = parti; } if (p.anim === a) p.anim = null;
  }
  function lacher() { bref = 0; elle.lacher(); w.run(relever()); }
  function tenir(dt: number) {
    const p = w.player; if (vient) return; if (w.holding) { bref = 0; genou += dt; p.facing = 'n'; if (genou > POSE) p.anim = 'chevet_tient'; } else if (bref > 0) { genou += dt; p.anim = 'chevet'; if ((bref -= dt) <= 0 || bouge()) lacher(); }
    // un coup, un seul, dans notre dos. Elle l'a entendu aussi
    if (elle.etat === 'tient' && elle.calme > K.coup && !w.flags.dos_camp) { w.behind('camp', { knocks: 1, at: P.dos }); w.run((function* (): Script { yield 1.1; elle.serrer(); })()); }
  }

  // ───── elle dort ─────
  /** Deux notes, dans son sommeil. Ce n'est pas nous qu'elle appelle. */
  function* appeler(): Script { w.run(elle.appeler()); yield .8; son('child_two', lit, .6, { takes: [5, 6] }); }
  function dormir() { w.flags.derniere = 2; nuit = 'silence'; t = 0; la = { ...w.player.pos }; w.audio.loop('souffle', 'sleep_breath', null); w.audio.hush?.({ depth: 1, fade: 2.6, brule: 7 }); w.checkpoint('sommeil'); }
  function veiller(dt: number) {
    t += dt; if (nuit === 'silence' && (t > K.silence || (t > 2 && loin(w.player.pos, la) > K.pas))) { nuit = 'part'; t = 0; w.audio.hush?.(null, 5); assis = 0;
      // elle dort : il peut rentrer
      lui = w.ronde({ ...LAMPE, path: [...ALLER], speed: 30, from: 0, loop: false, bell: false, sound: false, onReach: i => { if (i !== P.seuil) return; nuit = 'appel'; t = 0; lui!.halted = true; w.run(appeler()); } }); }
    else if (nuit === 'appel' && t > 6.2) { nuit = 'reste'; t = 0; rester(ALLER.slice(0, P.seuil + 1).reverse(), 0); }
    else if (nuit === 'reste' && t > K.souffle) { nuit = 'vide'; t = 0; point('main').enabled = false; w.audio.loop('souffle', 'sleep_breath', null); w.run(elle.partir()); w.run(quitter()); }
  }
  /** Il n'a plus personne à veiller : il s'en va par l'autre porte. Il fait le tour de nous, passe derrière ce qui traîne, et le battant s'écarte juste assez. */
  function* quitter(): Script {
    yield 16; const p = w.player.pos, q = P.porte, x = q.x - q.demi + 5, [a, b] = ALLER as [Vec2, Vec2], cote = p.x < a.x - 6 && p.x > q.x + 20 && Math.abs(p.y - 200) < 18 ? p.y + (p.y > 202 ? -20 : 20) : b.y;
    const l = lui = w.ronde({ ...LAMPE, path: [a, { x: a.x - 14, y: cote }, { x: q.x + 44, y: cote }, { x: q.x + 32, y: P.mur + 14 }, { x: x + 6, y: P.mur + 8 }, { x, y: P.mur + 3 }], from: 0, loop: false, bell: false, sound: false });
    yield () => l.at.x < q.x + 34 || parti; if (!parti) yield* pendant(.9, k => { if (!parti) porte.ouvrir(.38 * k * (2 - k)); }); yield () => l.at.x < x + 1 || parti; yield .5; if (!parti) yield* pendant(.8, k => { if (!parti) porte.ouvrir(.38 * (1 - k * k)); });
  }
  /** Son souffle. Trop régulier tant qu'elle fait semblant, retenu quand elle regarde, plus lent à mesure que sa main cède, lent et profond à la fin. */
  function souffler(dt: number) {
    if (nuit === 'silence' || nuit === 'vide') return; const p = w.player.pos, pres = Math.max(0, 1 - loin(p, lit) / 130), k = aise += (Math.max(elle.repos, elle.donne ? 0 : elle.gagne) - aise) * Math.min(1, dt * 2.5); w.audio.loop('souffle', 'sleep_breath', elle.regarde || pres <= 0 ? null : { gain: (.1 + .16 * k) * pres, rate: 1.3 - .5 * k });
  }

  // ───── partir ─────
  const degagee = () => !w.objects.some(o => o.model === 'grand_cerfvolant' && Math.abs(o.pos.x - P.porte.x) < 26 && o.pos.y < P.mur + 40);
  function* sortir(): Script {
    parti = true; const p = w.player, x = P.porte.x, d = { x: x - p.pos.x, y: P.mur + 14 - p.pos.y }, aller = function* (x1: number, y1: number, s: number): Script { const de = { ...p.pos }; p.anim = 'walk'; yield* pendant(s, k => { p.pos.x = de.x + (x1 - de.x) * k; p.pos.y = de.y + (y1 - de.y) * k; }); p.anim = null; };
    p.frozen = true; p.vel = { x: 0, y: 0 }; if (Math.hypot(d.x, d.y) > 3) { p.facing = Math.abs(d.x) > Math.abs(d.y) ? (d.x > 0 ? 'e' : 'w') : d.y > 0 ? 's' : 'n'; yield* aller(x, P.mur + 14, Math.max(.3, Math.hypot(d.x, d.y) / 80)); } p.facing = 'n'; p.anim = 'push_rotate'; son('door_open', { x, y: P.mur }, .7); yield .3; yield* pendant(.7, k => { porte.ouvrir(k * (2 - k)); }); p.anim = null; yield .5;
    // il fait noir avant qu'il ne passe le mur : au-delà, le couloir peint le couvrirait par la tête
    w.run(w.fade(1, .55)); yield* aller(x, P.mur + 2.5, .6); yield .8; w.audio.loop('souffle', 'sleep_breath', null); w.goto('porte', 'start');
  }

  return {
    id: 'atelier', room: ATELIER, echoes: [],
    init(world, cp) {
      w = world; const p = w.player, f = w.flags, dort = cp === 'sommeil', donne = dort || cp === 'main', a = (id: 'grand_cerfvolant' | 'bobine') => p.bag.includes(id); if (!donne) { w.unload(true); delete f.derniere; delete f.dos_camp; }
      p.pos = { ...(S[cp] ?? S.start!) }; p.facing = donne ? 'e' : 'n'; w.camera.bounds = { x: 0, y: 0, w: P.w, h: P.h }; vol.haut = donne ? 0 : P.cerf.haut;
      if (!a('grand_cerfvolant')) cerf = donne ? w.addObject('grand_cerfvolant', { ...P.rendu, z: 0 }, 0, 2) : w.addObject('grand_cerfvolant', { ...P.cerf, z: vol.haut }, 0, 0, { pickable: false }); if (!a('bobine')) bobine = w.addObject('bobine', donne ? { ...P.roule, z: 0 } : { x: P.crochets[1]!.x, y: P.lit.y1 - 4, z: P.lit.z + 1 }, 0, 2, { pickable: donne });
      if (!donne) for (let c = .5; c < 5; c += .5) voxelFrame(MODELS.grand_cerfvolant, c, 0); // préparés pendant le noir : le premier tour qu'il fait ne doit pas accrocher
      if (bobine && !donne) bobine.castsShadow = false; // posée là, son ombre tomberait pile sur la main qui la tient
      w.hotspots.push({ id: 'main', x: 260, y: 180, r: 56, enabled: true, hint: true, hold: 'chevet' }, { id: 'cerf', x: P.cerf.x, y: P.cerf.y + 4, r: 34, enabled: !donne }, { id: 'porte', x: P.porte.x, y: P.mur + 6, r: 34, enabled: false }, { id: 'flamme', x: 0, y: 0, r: 20, enabled: false });
      elle = new Petite(w, { donne, dort }, { donne: rendre, dort: dormir }); fil = new Fil(w, !donne, !!cerf && !!bobine); porte = new Porte(w); doigts = new Main(w); if (dort) { nuit = 'reste'; rester([ALLER[1]!, ALLER[0]!], 30); } else ronde();
      w.audio.music('atelier', 5);
    },
    update(_, dt) {
      if (parti) return; const p = w.player, l = lui; chevet(dt); tenir(dt); elle.update(dt, clarte(), !!l && assis > 0, { x: p.pos.x, z: Math.max(0, 40 - (p.pos.y - P.mur) * .4) }); pendre(dt); piste(dt); fil.mou += ((elle.donne ? .5 : (elle.regarde ? .3 : .6) * (1 - elle.gagne)) - vol.z * .06 - fil.mou) * Math.min(1, dt * 9);
      doigts.update(elle.bras, elle.ouverte); fil.update(dt, (cerf?.pos.z ?? 0) + VOL.z, elle.bout, { x: bobine?.pos.x ?? P.crochets[1]!.x, z: P.lit.z + 8 }); souffler(dt); if (nuit !== 'non' && nuit !== 'vide') veiller(dt);
      // il l'a vue lutter : tant qu'elle ne dort pas vraiment, il ne se relève plus
      if (l && assis > 0 && nuit === 'non') { l.halted = elle.etat === 'tient' && elle.repos > .45; }
      const f = point('flamme'); f.enabled = !!l && nuit === 'non' && !assis && !penche && l.power > .6 && loin(l.at, lit) > 60; if (l) { f.x = l.at.x; f.y = l.at.y; }
      const libre = elle.donne && degagee(), q = point('porte'); if (libre && !q.enabled && !w.flags.dos_camp && !elle.tenue) w.behind('camp', { knocks: 1 }); q.enabled = libre;
    },
    onUse(_, id) {
      if (id === 'main') { if (!vient) w.run(venir()); }
      else if (id === 'flamme') { if (!penche) w.run(toucher()); } else if (id === 'cerf') tirer(); else if (id === 'porte' && !parti && !w.retient()) w.run(sortir());
    },
    onRelease(_, id) { if (id !== 'main' || vient) return; if (genou < K.bref && !bouge()) bref = K.bref - genou; else lacher(); },
    onPick(_, o) {
      if (o === cerf) { cerf = null; w.sketch('cerfvolant_pas_fini'); fil.ramasser(); const b = bobine; bobine = null; w.run(ranger(b)); }
      else if (o === bobine) { bobine = null; fil.ramasser(); w.run(ranger(null)); }
    },
    onBell() { if (elle.dort && nuit === 'reste') w.run(appeler()); else elle.sursauter(); },
    onSignal() { elle.repondre(); },
    onPuppetEvent(_, id, e) {
      if (id !== 'petite') return;
      if (e === 'tire') { vol.vz += 34; vol.vx += 3; son('step_cloth', P.cerf, .16, { rate: 1.6 }); } else if (e === 'prise') w.input.rumble(0, .16, 90); else if (e === 'yeux') w.audio.loop('souffle', 'sleep_breath', null);
    },
  };
}
