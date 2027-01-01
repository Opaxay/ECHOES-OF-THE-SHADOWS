/** LE SOUVENIR DES COULISSES : le dernier soir, de ce côté-ci du mur (docs/SPOILERS_HISTOIRE.md, épisode 4). L'homme s'en va vers la scène, la lampe vers la rue, et le petit est toujours là. Celui qui tient la lampe ne s'y voit jamais. */
import type { DrawSprite, Light, Puppet } from '../core/types';
import type { EchoScene, Script, World } from './api';
import { porteRue, RUE } from './coulisses.dessins';
import { POSTE } from './coulisses.gens';
import { CADRE, COULISSES_GEO as G } from './coulisses.room';
import { duo, PUPPET_ANIMS, seul } from '../puppets/index';
import { TINTE } from '../puppets/grand_a_la_porte';
import { joue, pendant, va } from './seuil.echos';

/** Ce que le souvenir emprunte au lieu. */
export interface Regie {
  /** ceux d'aujourd'hui, 0..1 : ils s'effacent le temps d'un souvenir */
  presents(k: number): void;
  /** le petit de bois et son ombre : celui d'alors prend sa place sur sa croix */
  pantin(la: boolean): void;
  /** la toile de nuit, 0 baissée .. 1 dans les cintres */
  toile(k: number): void;
  /** la lumière de la scène passe plus fort sous la toile, 0..1 */
  jour(k: number): void;
  /** la nuit gagne le mur et le plancher, 0..1 ; en rendant le lieu, elle s'attarde un instant : le présent commence dans la même */
  nuit(k: number): void;
  rendre(): void;
}
const N = G.nord, L = G.lattes, /** où se tient le petit : sur sa croix de craie, là même où attend le petit de bois. Ce soir-là on n'est pas au mur, on est debout sur le plancher */ PETIT = G.croix.petite.x, SOL = G.croix.petite.y, GRAND = 1.5, HAUT = 1.42, /** milieu du cadre : la porte de la rue à gauche, la scène à droite */ ICI = 240, /** le treuil et le passage vers la scène, dans une même image */ LA_BAS = 672, /** la toile monte un peu plus haut que d'habitude : on doit voir son chapeau */ LEVEE = 1.12;
const duree = (kind: 'acteur' | 'enfant', nom: string, max: number) => Math.min(max, PUPPET_ANIMS[kind][nom]?.duree ?? max);

export function echos(r: Regie): EchoScene[] {
  return [{
    id: 'coulisses_attente', at: { x: G.signe.x + 6, y: 330 }, r: 128, sketches: ['coulisses_toile', 'coulisses_attente'], gravure: { x: G.signe.x, y: N, z: G.signe.z, m: 'croix' },
    *play(w) {
      const o = outils(w), noms = ['echo_papa', 'echo_petit', 'echo_lampe', 'echo_ami', 'echo_papa2', 'echo_sol']; w.camera.focus = { x: ICI, y: w.player.pos.y - 30 }; w.run(pendant(1, k => { if (w.inEcho) r.presents(1 - k); }));
      try { yield* soir(w, r, o); } finally { w.camera.focus = null; delete w.room.frames; w.setScreen('passage', null); w.setScreen('ici', null); if (o.tenu) w.player.frozen = false; for (const n of noms) w.removePuppet(n); w.extraSprites = w.extraSprites.filter(s => !o.dessins.includes(s)); w.lights = w.lights.filter(l => !o.lampes.includes(l)); r.pantin(true); r.rendre(); }
    },
  }];
}

/** la main qui tient la lampe est celle d'un grand : la flamme passe au-dessus du petit chapeau. Et de combien elle descend quand on s'accroupit devant lui, px */
const LANTERNE = 1.9, TENUE = 19, BAS = 13;
const doux = (k: number) => k * k * (3 - 2 * k);
/**
 * Quatre images, une idée chacune. ICI, attends. IL Y VA, dans la lumière. QUELQU'UN VIENT, très grand, qu'on ne voit pas, et qu'on appelle ailleurs. IL ATTEND.
 * Un seul acteur à la fois : quand le chapeau bouge la lampe ne bouge plus, quand la lampe s'en va le petit ne bouge plus.
 */
function* soir(w: World, r: Regie, o: ReturnType<typeof outils>): Script {
  w.setScreen('ici', { y: SOL, x0: L.x0 - 34, x1: L.x1 + 16, z0: 0, z1: 170, cloth: false, sunny: false }); w.puppet('echo_sol', { kind: 'enfant', x: PETIT, screenId: 'ici', alpha: 0, floor: { y: SOL, dx: 0, dy: 1 } }); // invisible : tant qu'il est là, une ombre se peint aussi sur le plancher
  const ici = { screenId: 'ici', echo: true, alpha: 0 }, pas1 = PUPPET_ANIMS.acteur.epaules_marche!.vitesse! * GRAND, papa = w.puppet('echo_papa', { kind: 'acteur', x: PETIT + 34 + pas1 * .9, facing: -1, scale: GRAND, anim: 'epaules_marche', ...ici }), petit = w.puppet('echo_petit', { kind: 'enfant', forme: 1, x: papa.x, facing: -1, scale: HAUT, anim: 'sur_epaules', ...ici });
  // la scène est là-bas, à droite : toute sa lumière vient de ce côté, et elle ne s'éteindra qu'à la fin
  const scene = o.lumiere([1.15, .78, .42], 190); scene.pos = { x: L.x1 + 34, y: N + 40, z: 60 }; const eclaire = (k: number) => { scene.intensity = .85 * k; r.jour(k); };
  // ── 1. il rentre, le petit sur ses épaules, et le pose devant sa petite croix. Il y va : c'est la sienne
  duo(papa, petit, 'epaules_marche'); /* les bras en l'air : on lui voit un corps à lui */ petit.animTime = 2.95; r.pantin(false); w.run(pendant(.35, k => { if (w.inEcho) { papa.alpha = petit.alpha = k; eclaire(k); } })); o.son('grelot', papa.x, .7); yield* va(papa, PETIT + 34, 'epaules_marche');
  duo(papa, petit, 'pose_a_terre'); yield duree('acteur', 'pose_a_terre', 1.85); o.son('grelot', PETIT, .8); seul(petit); /* il repart de là où ses souliers ont touché, sans un pas en arrière */ papa.lookAt = { x: PETIT, z: 34 }; yield* va(petit, PETIT); petit.facing = 1; joue(petit, 'debout'); petit.lookAt = { x: papa.x, z: 76 }; /* il se relève en entier, sans se presser, et le petit le suit des yeux */ yield () => papa.anim !== 'pose_a_terre' || papa.animTime > 2.95;
  // la main à plat, puis le doigt levé : toi, attends là
  joue(papa, 'attends_ici'); yield 3.35;
  // ── 2. on l'appelle, il y va
  papa.lookAt = undefined; o.son('chain', L.x1 + 60, .4); w.run((function* (): Script { yield .4; if (w.inEcho) petit.lookAt = { x: L.x1, z: 60 }; })()); yield* pas(w, papa, .6); yield* laBas(w, r, o, papa);
  // ── 3. une lampe vient de là-bas, tenue haut, au pas de quelqu'un. Il saute de joie, et son chapeau lui tombe sur les yeux
  const l = w.puppet('echo_lampe', { kind: 'lampe', x: L.x1 + 12, z: TENUE, facing: -1, scale: LANTERNE, anim: 'portee', ...ici }), feu = o.lumiere(); let bas = 0;
  const suit = () => { l.z = TENUE - BAS * bas + /* la porte est au mur du fond : pour l'atteindre on s'éloigne de nous */ 30 * doux(Math.max(0, Math.min(1, (PETIT - 50 - l.x) / 80))); l.penche = -8 * bas; feu.pos = { x: l.x + 15 * l.facing, y: N + 24, z: l.z + 43 }; feu.intensity = (.55 + .2 * bas) * l.alpha; };
  const marche = function* (x: number, presse: number, suivi = true): Script { const v = PUPPET_ANIMS.lampe.portee!.vitesse! * l.scale * presse / 60, d = x > l.x ? 1 : -1; l.facing = d; if (l.anim !== 'portee') joue(l, 'portee'); l.allure = presse; while ((x - l.x) * d > v) { l.x += d * v; l.alpha = Math.min(1, l.alpha + .06); suit(); /* il ne la quitte pas des yeux : plus haut qu'elle, là où il y a un visage */ if (suivi) { petit.lookAt = { x: l.x, z: 104 }; if (Math.abs(l.x - PETIT) > 10) petit.facing = l.x > PETIT ? 1 : -1; } yield 0; } l.allure = 1; joue(l, 'tenue'); };
  w.run((function* (): Script { yield .45; if (!w.inEcho) return; joue(petit, 'chapeau_tombe'); yield .5; if (w.inEcho) o.son('grelot', PETIT, .8); })()); yield* marche(PETIT + 50, 1.4, false); yield .1;
  // on s'accroupit devant lui, et le chapeau se redresse : une tape, une autre. Lui n'a pas levé la main
  yield* pendant(.45, k => { bas = doux(k); suit(); }); petit.lookAt = undefined; joue(petit, 'recoiffe'); for (const t of [.3, .4]) { yield t; o.son('step_cloth', PETIT, .7, 1.3); } yield 1;
  // on frappe à la rue. Elle se relève, elle passe devant lui ; la porte s'ouvre sur un grand, trop grand pour elle, qui se baisse
  o.son('knock_loud', 72, .9); yield .3; o.son('knock_loud', 72, .85); joue(petit, 'debout'); petit.lookAt = { x: l.x, z: 104 }; yield* pendant(.3, k => { bas = 1 - doux(k); suit(); });
  const porte = o.pose({ frame: porteRue(0, 0), x: RUE.x0, y: N + 3, z: 0 }), froid = o.lumiere([.45, .7, 1.3], 104); froid.pos = { x: 71, y: N + 40, z: 30 }; let salue = 0, ouvre = 0, lueur = 0; const battre = () => { porte.frame = porteRue(ouvre, salue, lueur); froid.intensity = .8 * ouvre; };
  w.run((function* (): Script {
    yield .25; if (!w.inEcho) return; o.son('door_open', 72, .7); yield* pendant(.35, k => { ouvre = k; battre(); }); let tinte = false;
    yield* pendant(1.1, k => { salue = k; battre(); if (!tinte && k > TINTE && w.inEcho) { tinte = true; o.son('bell_cracked', 72, .3, 1.5); w.burst('dust', { x: 71, y: N + 5, z: RUE.h - 2 }, 3); } });
  })());
  // elle s'arrête, elle revient d'un pas ; et elle s'en va, sans lui
  yield* marche(PETIT - 40, 1.7); yield .3; yield* marche(PETIT - 22, .9); yield .7; w.run((function* (): Script { while (w.inEcho && lueur < 1) { lueur = Math.max(0, Math.min(1, (185 - l.x) / 90)); battre(); yield .05; } })()); yield* marche(RUE.x1 + 12, 1.9); lueur = 1;
  // la porte se referme sur le bleu, la toile est retombée : il n'y a plus de lumière nulle part
  w.run(pendant(.2, k => { l.alpha = 1 - k; suit(); })); w.run(pendant(.9, k => { if (w.inEcho) { eclaire(1 - k); r.nuit(doux(k)); } })); yield* pendant(.35, k => { lueur = .99 * (1 - k); salue = 1 - k; ouvre = 1 - doux(k); battre(); }); o.son('door_open', 72, .4, .8); /* là-bas, deux charges tombent : on verra lesquelles */ o.son('land', G.crochets.x - 60, .8, .7);
  // ── 4. il regarde la scène, là où on lui a dit qu'on reviendrait. Il s'assoit sur sa croix, les bras autour des genoux. Plus rien ne bouge
  yield .25; petit.facing = 1; petit.lookAt = { x: L.x1, z: 60 }; o.son('land', G.crochets.x - 40, .7, .62); yield .35; petit.lookAt = undefined; joue(petit, 's_assoit_seul'); yield .95; o.son('step_cloth', PETIT, .6); yield 1.15; o.son('grelot', PETIT, .25, .94); yield 2.6;
  // et c'est un petit de bois, assis au même endroit
  r.pantin(true); yield* pendant(.6, k => { petit.alpha = 1 - k; });
}
/** Il marche pendant `s` secondes, au pas de son geste, et la suite n'attend pas qu'il soit arrivé. */
function* pas(w: World, p: Puppet, s: number): Script { w.run((function* (): Script { for (const _ of va(p, L.x1 + 18)) { if (!w.inEcho) return; yield 0; } p.alpha = 0; })()); yield s; }
/**
 * LA TOILE MONTE. On quitte le petit un instant : au mur du treuil, deux sacs ronds pendent aux crochets, l'ami tourne sa roue, les sacs descendent et la nuit s'envole.
 * Derrière elle, l'homme est déjà là, tout noir sur la lumière, et il y va.
 */
function* laBas(w: World, r: Regie, o: ReturnType<typeof outils>, papa: Puppet): Script {
  // le héros sort de l'image : il ne bouge pas pendant ce temps-là. Le lieu passe d'un cadre à l'autre, d'un glissement réglé à la seconde
  const cadre = (x: number, seconds: number) => { w.camera.focus = null; w.room.frames = [{ id: `souvenir${x}`, rect: { x: 0, y: 0, w: G.w, h: G.h }, bounds: { x: x - 240, y: CADRE.y, w: 480, h: CADRE.h }, seconds }]; };
  o.tenu = !w.player.frozen; w.player.frozen = true; w.setScreen('passage', { y: G.passage.fond, x0: G.passage.x0, x1: G.passage.x1, z0: 0, z1: 72, cloth: false, sunny: false });
  const ami = w.puppet('echo_ami', { kind: 'machiniste', x: POSTE, screenId: 'treuil', facing: -1, scale: 1.2, anim: 'tourne', alpha: 0, echo: true }); ami.alpha = 1; const lui = w.puppet('echo_papa2', { kind: 'acteur', x: G.toile.x - 4, screenId: 'passage', facing: -1, scale: SCENE, anim: 'pose', alpha: 0, echo: true });
  // la lanterne de l'ami : sans elle, on ne verrait pas ce qui pend au mur
  const feu = o.lumiere([1.15, .8, .46], 150); feu.pos = { x: POSTE - 30, y: N + 44, z: 72 }; const brille = (k: number) => { feu.intensity = .8 * k; }; w.run(pendant(.5, k => { if (w.inEcho) brille(k); }));
  cadre(LA_BAS, 1.2); yield .6; lui.alpha = 1; o.son('wheel', G.tambour.x, .7, 1.1); o.son('curtain_rise', G.toile.x, .5);
  yield* pendant(1.5, k => { r.toile(LEVEE * doux(k)); }); joue(ami, 'casquette_leve'); w.run((function* (): Script { for (const _ of va(lui, G.passage.x1 + 20)) { if (!w.inEcho) return; yield 0; } lui.alpha = 0; })()); yield 1; cadre(ICI, 1); papa.alpha = 0; w.run(pendant(.8, k => { if (w.inEcho) brille(1 - k); })); yield .25;
}
/** sa taille, là-bas, sous la toile */
const SCENE = .93;
function outils(w: World) {
  const dessins: DrawSprite[] = [], lampes: Light[] = [];
  return {
    dessins, lampes, /** le héros est tenu, le temps que l'image s'en aille */ tenu: false,
    son: (id: Parameters<World['audio']['sfx']>[0], x: number, gain = 1, rate = 1) => { w.audio.sfx(id, { x, y: N, gain, rate }); },
    pose: (s: DrawSprite) => { dessins.push(s); w.extraSprites.push(s); return s; },
    lumiere: (color: Light['color'] = [1.2, .7, .3], radius = 84) => { const l: Light = { id: 'echo_lampe' + lampes.length, pos: { x: 0, y: N + 14, z: 34 }, radius, color, intensity: 0, flicker: .2, castsShadow: false }; lampes.push(l); w.lights.push(l); return l; },
  };
}
