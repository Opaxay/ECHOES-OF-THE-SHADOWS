/**
 * LE PUITS. Réveil, premier témoin, remonter. Aucun mot : la règle du jeu s'apprend en regardant un chien.
 * La vérité du lieu est dans docs/SPOILERS.md §3 ; rien ici ne doit la souligner.
 */
import type { DrawSprite, Frame, Light, PlacedObject, Puppet, Rect, Vec2 } from '../core/types';
import type { EchoScene, Level, Script, World } from './api';
import { Adieu } from './puits.adieu';
import { Chien, type Disque } from './puits.chien';
import { Clochette } from './puits.cloche';
import { ECHELLE, TACHE, echelle } from './puits.dessins';
import { ECHO_BALLE, ECHO_ECHELLE, pendant } from './puits.echos';
import { PUITS, PUITS_GEO as G } from './puits.room';
import { Silences } from './puits.silences';

const S = PUITS.spawn, MUR = G.wallY, PAS = 1 / 60;
const BARREAUX: Rect = { x: G.ladder.x - G.ladder.half, y: 0, w: G.ladder.half * 2, h: G.ladder.z0 };
/** Là où l'on cherche l'échelle d'ombre : un peu plus large que l'échelle, pour voir ce qui la salit. */
const CADRE: Rect = { x: BARREAUX.x - 44, y: 0, w: BARREAUX.w + 88, h: G.ladder.z0 + 8 };
/** Écart admis au raccord, px au mur : la projection agrandit presque trois fois ce que fait la main. */
const RACCORD = 21;
/** la vraie échelle, hissée : debout au fond de la galerie, un pas derrière lui */
const FOND = 189;
/** peu profonde : plus au fond, sa tête passerait derrière la clef de l'arche */
const GALERIE: Rect = { x: G.gallery.x - G.gallery.half, y: 190, w: G.gallery.half * 2, h: MUR - 190 };
/** ce qui la tire vers le bas, px/s² */
const CHUTE = 380;
/** Rien d'autre ne se ramasse ici : chacun sert, dans ce lieu ou plus loin, et le sac les contient tous. */
const OBJETS = ['balle', 'chaise', 'manteau', 'cerfvolant'] as const;
const GARDES: readonly string[] = ['manteau', 'cerfvolant'];
const POSE: Partial<Record<(typeof OBJETS)[number], [yaw: number, flip: 0 | 1 | 2]>> = { chaise: [9, 0], manteau: [0, 2], cerfvolant: [0, 2] };
/** dans le passage : à l'image il ne monte pas plus haut que `NOIR`, la tête 4 px sous la clef de l'arche ; il marche à `LENT` px/s, et le noir met `PERDU` s à le prendre */
const NOIR = 183, LENT = 16, PERDU = 2;
/** ce que le monde sait du héros : de quoi le repeindre nous-mêmes */
interface Coeur { lamp: { power: number }; hero: { clip: string; frame: number; legs: { heading: number; cycle: number; at: Vec2; flip: boolean }[] }; chars?: { hero: Record<string, { frames: Frame[] }> } | null }
const serre = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));

/** la pierre humide, entre le manteau et le cerf-volant */
const HUMIDE = 203;
/** réserve de la musique du théâtre : elle met vingt secondes à lâcher */
const TIENT = 8;

export default function puits(): Level {
  let chien!: Chien, silences!: Silences, w!: World, musique = '', compose = 0, solide = false, intro = false, partir = false, vu = 0, voit = false;
  /** secondes pendant lesquelles un geste se laisse encore souffler : après la première morsure, au pied de l'échelle */
  let cloche = 0, lever = 7;
  /** quelle ombre de balle il suit, et pour combien de temps encore il en est sûr */
  let vue = '', sur = 0, rond: Rect = CADRE;
  /** là où l'ombre tire la chaise ; dernier réglage déjà calé ; approche déjà saluée d'un souffle */
  let tire: Vec2 | null = null, essai = 0, cale = '', enPlace = '', finie = '', reprises = 0, pose = 0, approche = 0;
  /** objets posés par le joueur : autour d'eux, la musique devient celle du théâtre */
  const poses = new Set<number>(), vraie: DrawSprite = echelle(G.gallery.z, FOND);
  /** une tache au mur, là où il dormait ; secondes depuis qu'elle s'en va */
  const tache: DrawSprite = { frame: TACHE, x: HUMIDE, y: MUR + 1, z: 0, alpha: 0 }; let part = -1;
  const jouer = (id: 'puits' | 'theatre' | 'echo' | 'silence', fondu: number) => { if (musique !== id) { musique = id; w.audio.music(id, fondu); } };

  /** Ces objets peuvent désormais se prendre. */
  function rendre(ids: readonly string[]) { for (const o of w.objects.filter(q => ids.includes(q.model))) { w.removeObject(o.uid); w.addObject(o.model, o.pos, o.yaw, o.flip); } }

  // ───── ce que voit le témoin ─────
  /** Voit-on vraiment un rond à cet endroit du mur ? Plein dedans, vide sur une bonne moitié du tour ; coupé par le sol ou touché par une autre ombre, il compte encore, comme à l'oeil. */
  function rondLa(l: Light, x: number, z: number, r: number): boolean {
    const x0 = x - r - 6, m = w.mask({ light: l, target: { kind: 'wall', y: MUR, rect: { x: x0, y: 0, w: r * 2 + 12, h: z + r + 6 } }, cell: 2 }, true); let dans = 0, plein = 0, bord = 0, sale = 0;
    for (let j = 0; j < m.h; j++) for (let i = 0; i < m.w; i++) { const d = Math.hypot(x0 + i * 2 + 1 - x, j * 2 + 1 - z), v = m.bits[j * m.w + i]!; if (d < r - 1.5) { dans++; plein += v; } else if (d > r + 1.5 && d < r + 5) { bord++; sale += v; } }
    return dans > 5 && plein / dans > .86 && sale / Math.max(1, bord) < .5 / w.threshold(1, 'confiance');
  }
  /** Ombre de la balle au mur, posée ou promenée. On calcule où elle tombe, et on vérifie qu'on l'y voit ; cachée un instant, il la suit encore des yeux. */
  function disque(dt: number): Disque | null {
    sur = Math.max(0, sur - dt); const balles: PlacedObject[] = w.objects.filter(o => o.model === 'balle'), main = w.held ?? w.aimed; if (main?.model === 'balle') balles.push(main);
    let mieux: Disque | null = null, prix = Infinity, su = '';
    const tombe = (l: Light, p: { x: number; y: number; z: number }) => { const k = (l.pos.y - MUR) / (l.pos.y - p.y); return { r: 5 * k, x: l.pos.x + (p.x - l.pos.x) * k, z: l.pos.z + (p.z + 5 - l.pos.z) * k }; };
    for (const b of balles) for (const l of w.allLights()) {
      const at = b === main ? w.aimedShown ?? b.pos : b.pos; if (!l.castsShadow || l.intensity < .3 || Math.max(at.y, b.pos.y) > l.pos.y - 5 || l.pos.y < MUR + 8) continue;
      const { x, z, r } = tombe(l, at); if (r > 42 || z < -r * .4 || z - r > 140 || x < G.butL.x1 + 4 || x > G.butR.x0 - 4 || Math.hypot(x - l.pos.x, l.pos.y - MUR, z - l.pos.z) > l.radius) continue;
      const vrai = tombe(l, b.pos), qui = b.uid + l.id;
      if (vrai.r < 44 && rondLa(l, vrai.x, vrai.z, vrai.r)) { if (qui === vue || !sur) { vue = qui; sur = .4; } } else if (qui !== vue || !sur) continue;
      const cout = Math.abs(x - chien.p.x) - (qui === vue ? 60 : 0); if (cout < prix) { prix = cout; su = qui; mieux = { vrai: b !== main || !w.lantern.carried, x, z: Math.max(z, 0), r }; }
    }
    if (su) vue = su; return mieux;
  }
  /** Note de 1 et plus : l'ombre prolonge vraiment l'échelle cassée. `aimed` compte aussi l'objet qu'on s'apprête à poser. */
  function echelleOmbre(aimed: boolean) {
    const m = w.flags.puits_echelle ? null : w.findShape('echelle', 'mur', CADRE, { loose: true, aimed, fit: { x0: BARREAUX.x, x1: BARREAUX.x + BARREAUX.w, top: G.ladder.z0, tol: RACCORD } }); return { m, note: m ? m.score / w.threshold(.6, 'confiance') : 0 };
  }
  /**
   * Presque juste suffit : l'ombre tire alors la chaise à elle, de quelques pixels, jusqu'à ce que les montants se touchent.
   * On calcule d'un coup la place exacte (l'ombre est une homothétie depuis la flamme), puis la chaise y glisse.
   */
  function emboiter(dt: number, r: ReturnType<typeof echelleOmbre>) {
    const c = w.objects.find(o => o.model === 'chaise'), l = r.m?.light; if (!c || !r.m || !l || r.note < 1) { tire = null; return; }
    const place = () => [c.uid, c.pos.x, c.pos.y, c.yaw, l.pos.x, l.pos.y, l.pos.z].map(v => v.toFixed(1)).join();
    if (!tire) {
      // la lecture des ombres a un peu de retard sur le geste : on attend que plus rien ne bouge
      const cle = place(); if (cle !== finie) reprises = 0; else if (reprises > 1) return; pose = cle === enPlace ? pose + dt : 0; enPlace = cle; if (pose < .2 || cle === cale) return; cale = cle;
      const k = (l.pos.y - MUR) / (l.pos.y - c.pos.y), k2 = k * serre((BARREAUX.w + 2) / r.m.widthPx, .8, 1.25), axe = c.pos.x - (l.pos.x + (r.m.x - l.pos.x) / k);
      const x = l.pos.x + (G.ladder.x - l.pos.x) / k2 + axe, y = l.pos.y - (l.pos.y - MUR) / k2, d = Math.hypot(x - c.pos.x, y - c.pos.y); if (d < .7 || d > 14) return;
      tire = { x, y }; if (!reprises) w.audio.sfx('item_rotate', { ...c.pos, of: 'chaise', gain: .8, rate: .8 });
    }
    const k = 1 - Math.exp(-11 * dt); c.pos.x += (tire.x - c.pos.x) * k; c.pos.y += (tire.y - c.pos.y) * k;
    if (Math.hypot(tire.x - c.pos.x, tire.y - c.pos.y) < .25) { c.pos.x = tire.x; c.pos.y = tire.y; tire = null; if (!reprises) w.audio.sfx('item_put', { ...c.pos, of: 'chaise', gain: .6 });
      // une retouche au plus : l'ombre se lit au pixel près, et la chaise ferait la navette entre deux places aussi bonnes. Ensuite elle ne bouge plus tant que le joueur ne touche à rien
      reprises++; finie = place(); }
  }
  /** Le tas, sous sa seule lumière juste : personne n'en dit rien. Un cri, au loin, une fois. */
  function guetter() {
    const f = w.allLights().find(l => l.id === 'lanterne'), t = S.tas_puits!;
    if (w.flags.puits_vu || !f || Math.hypot(f.pos.x - t.x - 24, f.pos.y - t.y - 36) > 12 || !w.findShape('passeur', 'mur', { x: 336, y: 0, w: 64, h: 48 })) { vu = 0; return; }
    if ((vu += PAS) < 1.4) return; w.flags.puits_vu = 1; w.audio.sfx('crow', { x: 420, y: -200, gain: .35, rate: .92 });
  }

  // ───── réveil ─────
  /** durée de `gisant` : deux souffles */
  const SOUFFLE = 4.8;
  function* jusque(f: () => boolean, s: number): Script { for (let t = 0; t < s && !f(); t += PAS) yield 0; }
  function* reveil(): Script {
    const p = w.player, t = S.tas_puits!;
    const t0 = w.time;
    jouer('silence', .1); p.frozen = true; p.anim = 'gisant'; p.animSpeed = 1; w.camera.focus = { x: 368, y: 60 }; w.camera.snap();
    yield 1.1; w.audio.sfx('drip', { x: 330, y: 250, gain: .9 }); yield 1.5; w.audio.sfx('drip', { x: 420, y: 270, gain: .7, rate: .85 }); yield 1.1; w.audio.sfx('drip', { ...S.hero!, gain: 1, rate: 1.1 }); yield .5;
    // du jour lointain jusqu'au fond
    w.run(w.fade(0, 4.5)); yield 2.2; yield* pendant(5.5, k => { w.camera.focus = { x: 368, y: 60 + 146 * k * k * (3 - 2 * k) }; }); yield .8;
    // il se pose sur la houlette de la vieille lanterne, le bec au-dessus du seau renversé
    const cloche = new Clochette({ x: t.x + 4, y: t.y + 12, z: 15 }); let ouvert = false; w.crow({ x: t.x + 10, y: t.y + 11 }, { z: 25, facing: -1, seconds: 5.6, held: (bec, dt) => cloche.tenue(bec, dt), drop: 1.5, onDrop: () => { ouvert = true; cloche.lacher(); w.extraSprites.push(cloche.dessin); } });
    yield* jusque(() => ouvert, 9);
    while (ouvert && !cloche.posee) { if (cloche.step(PAS)) { w.audio.sfx('bell', { ...t, gain: .8, rate: 1.7 }); w.audio.sfx('bell', { ...t, gain: .2, rate: 1.7, delay: .46 }); } yield 0; }
    tasser(); yield* pendant(.4, k => { cloche.dessin.alpha = 1 - k; }); w.extraSprites = w.extraSprites.filter(q => q !== cloche.dessin);
    // il regarde ce qu'il a fait. Il s'en va. Plus rien.
    yield* jusque(() => !w.crowAlive, 9); yield 1.2;
    // le geste part de la fin d'un souffle ; debout, il lève la tête vers le jour, d'un seul tenant, et finit là où l'attente commence
    yield* jusque(() => (w.time - t0) % SOUFFLE < PAS * 1.5, SOUFFLE); p.anim = 'wake'; yield 6.6; p.anim = 'wake_haut'; yield 3.8; p.anim = null; yield .4;
  }
  /** La clochette est sur le tas : elle n'en bougera plus. */
  function tasser() { const o = w.objects.find(q => q.model === 'tas_puits_avant'); if (o) { w.removeObject(o.uid); w.addObject('tas_puits', o.pos); } }
  function debout() {
    const p = w.player; tasser(); intro = false; p.frozen = false; p.anim = null; p.animSpeed = 1; p.facing = 's'; w.camera.focus = null; w.extraSprites = [tache, vraie]; jouer('puits', 7); w.checkpoint('reveil');
  }

  /**
   * L'ombre est à sa place, et personne ne la regarde : elle porte une seconde, puis il ne reste qu'une image.
   * Chaque fois, on voit pourquoi : lui, resté loin, accourt, s'arrête avant elle et gémit. L'image s'écarte juste assez pour les tenir tous les deux, sans quitter le héros ; plus court quand on l'a déjà vu.
   */
  function* ceder(): Script {
    const p = w.player, at = { x: G.ladder.x, y: MUR }, x0 = p.pos.x; p.frozen = true; p.vel = { x: 0, y: 0 }; p.facing = 'n'; p.anim = 'climb'; w.audio.sfx('grip', p.pos); w.audio.sfx('step_shadow', { ...at, gain: .6 });
    yield* pendant(.42, k => { p.z = 9 * Math.sin(k * Math.PI / 2); p.pos.x = x0 + (G.ladder.x - x0) * k; }); yield .12;
    w.audio.sfx('belief_break', at); w.burst('ash', { ...at, y: MUR + 3, z: 22 }, 12); p.anim = 'fall'; yield* pendant(.15, k => { p.z = 9 * (1 - k * k); }); p.z = 0; p.anim = 'land'; w.audio.sfx('land', { ...p.pos, gain: .5 }); w.burst('dust', { ...p.pos, z: 1 }, 5); yield .6; p.anim = null;
    const neuf = !w.flags.puits_seul, cx = serre((p.pos.x + chien.p.x) / 2, p.pos.x - 190, p.pos.x + 190); w.flags.puits_seul = 1; if (neuf) yield .25;
    p.facing = chien.p.x < p.pos.x ? 'w' : 'e'; if (Math.abs(chien.p.x - p.pos.x) > 90) w.camera.focus = { x: cx, y: 184 }; if (neuf) yield .75; chien.gemir(neuf ? 4 : 3); yield neuf ? 3.3 : 2.4; w.camera.focus = null;
    p.frozen = false;
  }

  // ───── la vraie échelle ─────
  const poserEchelle = (z: number, y?: number, penche?: number) => { Object.assign(vraie, echelle(z, y, penche)); };
  /** Il s'écarte, il décroche ; elle glisse jusqu'au bord, passe devant le rebord et ce qui reste au mur, et tombe de tout son poids. */
  /** Ce souvenir-là date d'avant elle : une fois descendue, elle s'y efface, sinon elle couvrirait celui qui descend. */
  let autrefois = false; const avantElle: EchoScene = { ...ECHO_ECHELLE, play: q => (function* () { autrefois = vraie.z === 0; try { yield* ECHO_ECHELLE.play(q); } finally { autrefois = false; } })() };
  function* liberer(): Script {
    const p = w.player, h = S.crochet!, haut = G.gallery.z, at = { x: G.ladder.x, y: ECHELLE.y }, bois = { ...at, of: 'chaise' } as const; w.flags.puits_echelle = 1;
    const va = function* (x: number, y: number): Script { const a = { ...p.pos }, d = Math.hypot(x - a.x, y - a.y); p.facing = x > a.x ? 'e' : 'w'; p.anim = 'walk'; if (d > 1) yield* pendant(d / 46, k => { p.pos = { x: a.x + (x - a.x) * k, y: a.y + (y - a.y) * serre(k * 1.6, 0, 1) }; }); p.anim = null; };
    // la corniche déborde du mur : c'est de là qu'on atteint le crochet, et qu'on laisse passer l'échelle
    p.frozen = true; p.vel = { x: 0, y: 0 }; w.setPlatform('galerie', true, { ...GALERIE, w: h.x + 8 - GALERIE.x, h: ECHELLE.y - GALERIE.y }, haut); yield* va(h.x - 2, ECHELLE.y - 2);
    p.facing = 'n'; p.anim = 'saisit'; p.animSpeed = 1.6; yield .65; w.audio.sfx('chain', { x: h.x, y: MUR }); w.run((function* () { yield .1; p.animSpeed = -2; yield .5; p.anim = null; p.animSpeed = 1; yield .05; p.facing = 'w'; })()); // le bras redescend par où il est monté
    // le bruit de la chaîne finit sur un choc, 1,5 s plus tard : l'échelle touche le sol à cet instant
    yield .14; yield* pendant(.1, k => { poserEchelle(haut, FOND + 2 * k); }); w.audio.sfx('item_rotate', { ...bois, rate: .7 }); yield .16; yield* pendant(.38, k => { poserEchelle(haut, FOND + 2 + (ECHELLE.y - FOND - 2) * k * k); });
    chien.tombe(haut); for (let z: number = haut, v = 16, cran = 0; z > 0; yield 0) { v += CHUTE * PAS; z = Math.max(0, z - v * PAS); if ((cran += v * PAS) > ECHELLE.pas * 2) { cran = 0; w.audio.sfx('step_wood', { ...at, gain: .5 + .5 * (1 - z / haut), rate: .8 }); } poserEchelle(z); chien.tombe(z); }
    w.audio.sfx('plank_fall', { ...at, gain: 1.2, rate: .85 }); w.camera.shake(5, .5); w.input.rumble(.6, .3, 220); for (const s of [-1, 1]) w.burst('dust', { x: at.x + s * 13, y: at.y + 1, z: 1 }, 9);
    // un pied rebondit plus haut que l'autre ; il retombe, elle boite encore une fois, et ne bouge plus
    yield* pendant(.24, k => { const saut = Math.round(8 * k * (1 - k)); poserEchelle(saut, undefined, saut); }); w.audio.sfx('step_wood', { ...at, gain: 1.2, rate: .7 }); w.burst('dust', { x: at.x - 13, y: at.y + 1, z: 1 }, 3); yield* pendant(.12, k => { poserEchelle(0, undefined, k < 1 ? -1 : 0); });
    w.setLadder('vraie', true, BARREAUX, 'mur'); yield .5; yield* va(G.ladder.x + 8, MUR - .5); p.frozen = false; w.checkpoint('remonte'); yield .5; w.crow(S.corbeau!, { z: G.butR.z1, seconds: 1e4 });
  }

  // ───── partir ─────
  /** Le héros, peint par nous, plus ou moins mangé par le noir : le monde, lui, le devinerait en trame à travers la pierre. */
  function silhouette(l: DrawSprite[], jour: number, alpha: number, dy = 0) {
    const p = w.player, { hero: h, chars } = w as unknown as Coeur, c = chars?.hero, tint: [number, number, number] = [jour, jour, jour]; w.extraSprites = w.extraSprites.filter(q => !l.includes(q)); l.length = 0; if (c) p.visible = false; if (!c || !alpha) return;
    for (const j of h.legs) { const f = c[`leg_${j.heading}`]?.frames, n = f?.length ?? 1; if (f) l.push({ frame: f[(Math.round(j.cycle * n) % n + n) % n]!, x: j.at.x, y: j.at.y + dy, z: p.z, flipX: j.flip, tint, alpha }); }
    const f = c[h.clip]?.frames[Math.max(0, h.frame)]; if (f) l.push({ frame: f, x: Math.round(p.pos.x), y: Math.round(p.pos.y + dy), z: p.z, tint, alpha }); w.extraSprites.push(...l);
  }
  /** Ce qu'on laisse derrière soi, vu d'en haut. */
  function* adieu(): Script {
    const ainsi = (q: Puppet, v: number) => new Adieu(q, v, G.ladder.x), p = w.player, prise = p.bag.includes('balle'), bougie = w.braziers[0]!.lit, y0 = p.pos.y, x0 = p.pos.x;
    // il s'enfonce : de plus en plus loin, il avance de moins en moins à l'image, et sa lueur baisse avec lui
    p.frozen = true; p.vel = { x: 0, y: 0 }; p.facing = 'n'; p.anim = 'walk'; if (prise || !bougie || !chien.joue) chien.partir(ainsi); w.setPlatform('galerie', true, { ...GALERIE, y: y0 - LENT * PERDU - 1, h: MUR - y0 + LENT * PERDU + 1 }, G.gallery.z);
    const peint: DrawSprite[] = [], haut = (y0 - NOIR) / .98, main = { x: 0, y: 0 }; let lueur: Light | null = null, force = 0, pas = 0;
    for (let t = PAS; t < PERDU; t += PAS, yield 0) { // déjà en route : il arrive en marchant
      const k = t / PERDU, loin = LENT * t, dy = loin - haut * (1 - Math.exp(-loin / haut)); p.pos = { x: x0 + (G.ladder.x - x0) * k, y: y0 - loin };
      silhouette(peint, 1 - .82 * serre(k / .66, 0, 1), serre((.76 - k) * 6, 0, 1), dy);
      if (t > .2 + pas * .4) { w.audio.sfx('step_stone', { x: p.pos.x, y: MUR, gain: .75 * .68 ** pas, rate: pas % 2 ? .94 : 1 }); pas++; }
      if (!lueur) { const l = w.allLights().find(q => q.id === 'lanterne'); if (l) { lueur = { ...structuredClone(l), id: 'lueur', castsShadow: false }; force = l.intensity; Object.assign(main, { x: l.pos.x - p.pos.x, y: l.pos.y - p.pos.y }); w.lights.push(lueur); } w.lantern.lit = false; (w as unknown as Coeur).lamp.power = 0; } // l'une prend la place de l'autre d'un coup : à elles deux, la pierre ne cille pas
      if (lueur) { lueur.intensity = force * (1 - k ** 1.6) * serre((.84 - k) * 6, 0, 1); lueur.pos = { ...lueur.pos, x: p.pos.x + main.x, y: p.pos.y + main.y + dy }; } // elle s'éteint juste après lui : avant, un liseré le cernerait ; plus tard, elle flotterait toute seule
    }
    p.anim = null; w.lights = w.lights.filter(l => l !== lueur); silhouette(peint, 0, 0); yield .4;
    // la flamme partie, il ne reste que ce qu'on lui a laissé
    const joue = !prise && bougie && chien.joue;
    // un seul mouvement, et l'image attend qu'il soit fini, jamais l'inverse
    if (joue) chien.jouerEncore(); const lui = joue ? null : chien.partir(ainsi); jouer('silence', 1.5); w.run((function* () { yield 1.1; lui?.plaindre(); })());
    // la flamme partie, l'oeil s'habitue au noir : la pierre s'éclaircit un peu, et lui s'y découpe
    const nuit = structuredClone(w.ambience), oeil = (v: readonly number[], k: number) => v.map(c => c * (1 + .9 * k * k * (3 - 2 * k))) as [number, number, number];
    yield* pendant(2.2, k => { w.camera.focus = { x: chien.p.x + (joue ? 20 : 0), y: 178 }; w.ambience.ambient = oeil(nuit.ambient, k); w.ambience.ambientGround = oeil(nuit.ambientGround ?? nuit.ambient, k); }); w.flags.puits_chien = joue ? 1 : prise ? -1 : 0; w.weigh(joue ? .35 : prise ? (bougie ? -.2 : -.3) : bougie ? .1 : -.1);
    if (joue) yield 3.6; else yield* jusque(() => { w.camera.focus = { x: chien.p.x, y: 178 }; return !!lui?.fini; }, 12);
    w.goto('lavoir', 'start');
  }
  function sortie(dt: number) {
    const p = w.player; if (partir || p.z < G.gallery.z - 1 || p.frozen) return;
    // on n'y entre pas en finissant de grimper : il s'avance d'abord vers le noir, du pas dont il y entrera sans s'arrêter, et lâcher la direction le retient au bord
    const pas = LENT * dt, va = w.input.move.y < -.4, y = va ? p.pos.y - pas : GALERIE.y; w.setPlatform('galerie', true, { ...GALERIE, y, h: MUR - y }, G.gallery.z);
    if (!va || p.pos.y > GALERIE.y + pas) return;
    if (w.retient()) return; if (p.hasLantern && w.lantern.lit) { partir = true; w.run(adieu()); return; }
    // sans flamme, ce noir-là ne se traverse pas
    w.run((function* (): Script {
      p.frozen = true; p.vel = { x: 0, y: 0 }; yield .3; p.anim = 'refuse'; yield .66; w.audio.sfx('cape', p.pos);
      // il s'en écarte à reculons, sans le quitter des yeux : la corniche n'a que ces quelques pas
      const y = p.pos.y; p.anim = 'walk'; w.audio.sfx('step_stone', { ...p.pos, gain: .6, delay: .14 }); yield* pendant(.4, k => { p.pos.y = y + (MUR - .5 - y) * k * (2 - k); }); p.anim = null; p.frozen = false;
    })());
  }

  function humidite(dt: number) {
    if (part >= 0) part += dt; const u = serre((part - 1) / 2.4, 0, 1), la = part < 0 ? (Math.abs(chien.p.x - HUMIDE) > 34 ? 1 : 0) : 1 - u ** 3;
    tache.alpha = w.inEcho || intro ? 0 : part < 0 ? serre(tache.alpha! + serre(la - tache.alpha!, -dt * 3, dt * .7), 0, 1) : la; tache.x = HUMIDE - Math.round(44 * u * u);
  }

  function ambiance(dt: number) {
    // le mur est la scène : tant qu'on est devant, l'image le garde entier ; elle ne descend qu'avec nous vers le sud
    w.camera.bounds = { x: 0, y: 0, w: PUITS.art.w, h: serre(367 + (w.player.pos.y - 330) * 1.1, 367, PUITS.art.h) };
    const l = w.lantern, autour = (o: PlacedObject) => poses.has(o.uid) && Math.hypot(o.pos.x - l.pos.x, o.pos.y - l.pos.y) < 120;
    if (!intro && !partir && !w.player.frozen) {
      compose = serre(compose + (!l.carried && l.lit && (w.held !== null || w.objects.some(autour)) ? dt : -dt * .4), 0, TIENT);
      // une fois lancée, la musique du théâtre tient : elle ne revient pas en arrière au moindre pas de côté
      if (compose > 1.6 && musique !== 'theatre') compose = TIENT;
      if (w.inEcho) jouer('echo', 1.8); else { w.camera.focus = null; if (compose > (musique === 'theatre' ? .1 : 1.6)) jouer('theatre', 5); else jouer('puits', musique === 'silence' ? 9 : 6); }
    }
  }

  return {
    id: 'puits', room: PUITS, echoes: [ECHO_BALLE, avantElle],
    init(monde, point) {
      w = monde; const p = w.player, f = w.flags; if (point === 'remonte') f.puits_echelle = f.puits_ami = 1; if (point === 'ami') f.puits_ami = 1;
      const ami = !!f.puits_ami, debut = point !== 'ami' && point !== 'remonte';
      for (const id of OBJETS) if (!p.bag.includes(id)) w.addObject(id, { ...S[id]!, z: 0 }, ...(POSE[id] ?? [0, 0]), { pickable: ami });
      w.addObject(point === 'start' ? 'tas_puits_avant' : 'tas_puits', { ...S.tas_puits!, z: 0 }); w.braziers.push({ id: 'bougie', model: 'bougie', pos: { ...S.bougie! }, lit: false, radius: 112 });
      silences = new Silences(w); if (!ami) silences.garder();
      chien = new Chien(w, {
        foyer: S.chien!.x, echelle: G.ladder.x, x: S.chien!.x, ami,
        onChasse: () => { cloche = 9; },
        // il ne garde plus rien contre nous : on peut toucher à ce qu'il gardait
        onAmi: () => { f.puits_ami = 1; silences.ouvrir(); rendre(GARDES); w.sketch('temoin'); w.checkpoint('ami'); },
      });
      w.hotspots.push({ id: 'crochet', x: S.crochet!.x, y: MUR, r: 40, enabled: false, hint: true });
      w.setLadder('reste', true, { x: BARREAUX.x, y: G.ladder.z0, w: BARREAUX.w, h: G.gallery.z - G.ladder.z0 }, 'mur'); w.setPlatform('galerie', true, GALERIE, G.gallery.z);
      w.extraSprites.push(tache, vraie); if (!w.objects.some(o => o.model === 'manteau') || f.puits_petit) part = 9; if (f.puits_echelle) { poserEchelle(0); w.setLadder('vraie', true, BARREAUX, 'mur'); w.crow(S.corbeau!, { z: G.butR.z1, perched: true, seconds: 1e4 }); }
      voit = !debut; if (debut) { p.hasLantern = false; Object.assign(w.lantern, { lit: false, carried: false, pos: { ...S.lantern!, z: 0 } }); }
      if (point === 'start') { intro = true; w.run((function* (): Script { yield* reveil(); debout(); })()); } else jouer('puits', 3);
    },
    update(_, dt) {
      const p = w.player, d = disque(dt), ici = echelleOmbre(false), enMain = w.held !== null && w.held.model !== 'balle',
        // tant qu'on tient la chaise, l'ombre peut être belle : elle ne porte personne
        note = enMain ? 0 : ici.note / (solide ? .8 : 1), presque = Math.max(note, enMain ? Math.min(.95, ici.note) : 0, w.aimed && !w.held ? Math.min(.95, echelleOmbre(true).note) : 0), libre = !!w.flags.puits_echelle, perdue = libre && p.bag.includes('balle'), pied = Math.hypot(p.pos.x - G.ladder.x, p.pos.y - MUR);
      vraie.alpha = serre((vraie.alpha ?? 1) + (autrefois ? -dt : dt) / .5, 0, 1);
      chien.update(dt, { disque: d, echelle: presque, depart: perdue && (p.z > 8 || pied < 60), perdue });
      if (d) rond = { x: d.x - d.r - 1, y: Math.max(0, d.z - d.r - 1), w: d.r * 2 + 2, h: d.r + 1 + Math.min(d.r + 1, d.z) }; w.setBelief('balle', !d ? 0 : chien.joue ? .75 : chien.etat === 'eveil' ? .4 : 0, rond, false, { trouble: 0 });
      // la lanterne d'abord : rien d'autre ne s'offre à la main tant qu'on est dans le noir
      if (p.hasLantern && !voit) { voit = true; rendre(OBJETS.filter(id => !GARDES.includes(id))); }
      if (!enMain && !libre) emboiter(dt, ici); else tire = null;
      // la lisière s'éveille de loin, s'affermit à mesure qu'on approche ; elle ne tient que par le regard du chien
      solide = note >= 1 && chien.croit >= (solide ? .35 : 1); w.setSolidShadow('echelle', solide, BARREAUX, false, 'mur');
      if (note >= 1 && !solide && !libre && chien.croit < .05 && !p.frozen && !w.inEcho && !p.z && pied < 14 && w.input.move.y < -.5) { if ((essai += dt) > .14) { essai = -1; w.run(ceder()); } } else essai = 0;
      const pres = serre((presque - .12) / .83, 0, 1); w.setBelief('presque', solide || libre ? 0 : chien.croit > 0 ? .5 + .4 * chien.croit : pres > 0 ? .1 + pres ** 1.4 * (.42 + .1 * Math.sin(w.time * (3 + 4 * pres))) : 0, BARREAUX);
      approche = Math.max(0, approche - dt); if (pres > .8 && !solide && !libre) { if (!approche) w.audio.sfx('belief_rise', { x: G.ladder.x, y: MUR, gain: .45 }); approche = 3; }
      w.hotspots[0]!.enabled = !libre && p.z >= G.gallery.z - 1;
      if (!p.frozen && !w.inEcho) { if (cloche > 0) { cloche -= dt; if (!w.flags.echo_balle) w.hint('bell'); } else if (lever > 0 && !libre && p.hasLantern && pied < 50) { lever -= dt; w.hint('raise'); } }
      sortie(dt); guetter(); humidite(dt); silences.update(dt); ambiance(dt);
    },
    onUse(_, id) { if (id === 'crochet') w.run(liberer()); },
    onPick(_, o) {
      poses.delete(o.uid); if (!GARDES.includes(o.model)) return; if (o.model === 'manteau' && part < 0) { part = 0; w.flags.puits_petit = 1; }
      // la toile glisse longtemps sur ce qu'elle couvrait
      w.audio.sfx('cape', { ...S.corps!, gain: 1.3, rate: .6, delay: .2 }); chien.tressaillir();
    },
    onPlace(_, o) { poses.add(o.uid); },
    onSignal() { chien.ordre(); },
    onPuppetEvent(_, id, ev) {
      if (id === 'chien') { chien.bruit(ev); return; } const at: Vec2 = { x: w.puppets.get(id)?.x ?? 0, y: MUR };
      if (ev === 'toux') w.audio.sfx('child_cough', { ...at, gain: .7 }); else if (ev === 'aboie') w.audio.sfx('dog_happy', { ...at, gain: .6 });
    },
  };
}
