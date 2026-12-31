/**
 * LA COUR AUX FENÊTRES. Une lampe allumée pour quelqu'un, et qui empêche de le voir.
 * Solutions et vérité du lieu : docs/SPOILERS_HISTOIRE.md, épisode 2, lieu 2. Cotes : cour.room.ts. Souvenirs : cour.echos.ts.
 */
import type { DrawSprite, Frame, Light, MusicId, Occluder, PlacedObject, Puppet, Rect, RGB, SfxId, Vec2, Vec3 } from '../core/types';
import { hang } from '../art/drap';
import { MODELS } from '../art/models/index';
import { voxelFrame } from '../art/voxsprite';
import { FRACAS } from '../puppets/barricade';
import { flamme, setAnim } from '../puppets/index';
import { ERASE, frontLight } from '../world/soleil';
import type { Level, Script, Watcher, World } from './api';
import { BARRICADE_A_TERRE, CHUTE, LACHE, ONDES, PIECE_SOIR, PIECE_VIDE, TAS, VOLET, balance, brin, cable, cableLache, choit, monte, ondule, potence, roue, tasDrap, volet } from './cour.dessins';
import { echos } from './cour.echos';
import { PRISE } from '../art/models/lanterne.fenetre';
import { monter, vivre } from './cour.lampe';
import { BARRICADE, COUR, FENETRES, PLAN as P, SOLEIL } from './cour.room';
import { Foule } from './foule';
import { Coiffeur } from './chapeau.voisins';
import { sortirAvecElle } from './oubli';
import { Rapporteur } from './oubli.corbeau';
import { joue, pendant, va } from './seuil.echos';

const S = COUR.spawn, D = P.drap, L = P.lampe, B = P.barque, H = P.valet, C = P.corde, V = P.vieille, POULIE = { x: C.ax, y: C.ay }, LONG = Math.hypot(C.bx - C.ax, C.by - C.ay);
/** s que met le bras à lever la lanterne, la corde sur l'épaule : six images à vingt par seconde (tools/chars, `hale_monte`) */
const BRAS = .3;
/** Le manteau sur sa corde : place au repos, chemin par pixel de marche, portée du bras de corde ; l'allure du héros qui hale, px/s, et ce que lui prend chaque effort. */
const CORDE = { repos: .1, pas: .0049, bout: 190, allure: 32, peine: 8, /** le linge s'efface de tant derrière qui passe entre l'eau et lui : il lui cachait la tête */ recul: 12 };
/** Par direction, où la corde sort du dos du héros qui hale (tools/chars, `hale`), ce qu'il avance en une boucle du geste, et où il regarde. */
const HALE = { e: { x: -1.9, y: -2.2, z: 23.5, pas: 15, dx: 1, dy: 0 }, w: { x: 4.3, y: .9, z: 23.6, pas: 15, dx: -1, dy: 0 }, n: { x: -4, y: 1.2, z: 23.6, pas: 10.2, dx: 0, dy: -1 }, s: { x: 4.1, y: -1.2, z: 23.6, pas: 10.2, dx: 0, dy: 1 } } as const;
/** Ombre du chargement sur le drap quand la barque est en place : décalage dû au soleil, et le rectangle où il faut le voir. */
const OMBRE = { dx: (D.y - P.rail.y) * SOLEIL.x / SOLEIL.y, z: B.z + B.pont + (D.y - P.rail.y) * SOLEIL.z / SOLEIL.y }, CORPS: Rect = { x: 454, y: 18, w: 28, h: 46 };
/** Le mur nu que la fenêtre voit de face, et la taille de quelqu'un, vu de si loin. */
const MUR: Rect = { x: P.est.x0 + 2, y: 0, w: 132, h: 116 };
/** Ce que l'ombre de la coque couvre du canal, une fois le soleil entré. */
const PONT: Rect = { x: 441, y: 178, w: 48, h: 54 };
/** L'ombre de la barricade sur le drap : son décalage, et la hauteur sous laquelle elle passe dessous. */
const OMBRE_B = { dx: (D.y - P.panneaux.y) * SOLEIL.x / SOLEIL.y, z: (D.y - P.panneaux.y) * SOLEIL.z / SOLEIL.y }, SOUS = D.z0 - OMBRE_B.z;
/** Corde qui tient la barricade, du taquet à la tête du mât, dans l'image. */
const HAUBAN = [P.mat.x + 5 - P.taquet.x, P.taquet.y - 9 - (P.mat.y - D.z1)] as const;
/** La toile est amarrée au mât par deux bouts : leurs hauteurs, leur longueur, px. Elle tombée, ils pendent le long du bois. */
const AMARRES = { z: [112, 26], long: P.mat.x - 3 - D.x1 } as const;
const FLAIR = 130, COURT = 72, /** tant qu'on n'a pas quitté l'entrée, sa ronde s'arrête avant de sentir la flamme de celui qui ne fait que regarder */ SEUIL = { x: 72, ronde: 186 }, CADRE = { x: 500, y: 165 }, SOUVIENT = 2.8;
/** L'enseigne au vent, et la distance de son milieu au mur qui la porte. */
const E = P.enseigne, AU_MUR = E.x - P.ouest.x1;
/** Une ombre de plus en plus humaine, en part de ce qu'il faudrait pour qu'elle y croie : à partir d'où elle lève la tête, puis vient à la vitre. */
const RESSEMBLE = { tete: .6, vitre: .82 }, TOILE: Rect = { x: D.x0, y: 0, w: D.x1 - D.x0, h: D.z1 };
/** Un simple appui sur la roue du treuil vaut un cran : s de poussée, vitesse de départ. */
const CRAN = { s: .45, v: 9 };
/** Les gestes du héros à la roue, s (tools/chars : `roue_prend`, `roue_lache`) ; `garde` : le temps qu'il laisse les mains dessus, prêt à repousser ; `pas` : son allure pour y venir, px/s. */
const MAINS = { prend: .42, garde: .5, lache: .66, pas: 62 };
/** Tour de la roue, rad par px de barque ; et l'angle d'une poignée quand sa main droite se ferme dessus (il y en a six). */
const TOUR = { px: .13, main: .56, poignee: Math.PI / 3 };
/** Le temps de reposer sa lampe, s ; et quand sa main l'a quittée. */
const POSE = .8, LACHEE = 1.5;
/** Le vent prend l'enseigne et la tient penchée le temps de lire ce qu'il y a dans son ombre, un buste entier ; puis elle retombe et se calme. px, s. */
const VENT = { dx: 13.4, pousse: .6, tient: 3.1 };
const penche = (s: number) => { if (s < VENT.pousse) { const k = s / VENT.pousse; return VENT.dx * k * k * (3 - 2 * k); } if (s < VENT.tient) return VENT.dx + .7 * Math.sin((s - VENT.pousse) * 7); const r = s - VENT.tient, v = VENT.dx * Math.exp(-r / .9) * Math.cos(r * 2.75); return v < 0 ? v * .25 : v; };
/** Quatre draps cousus bout à bout : graine, teinte. */
const LES = [[7, [1, 1, 1]], [23, [.95, .97, 1]], [41, [1, .98, .94]], [58, [.96, .95, .97]]] as const;
const borne = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v)), ecart = (a: Vec2, b: Vec2) => Math.hypot(a.x - b.x, a.y - b.y);

/** Celui qui est rentré : dans son dos à elle, un jour entre les deux. */
const RENTRE = { kind: 'voisin', forme: 3, x: 291, z: P.loge.baie.z0, screenId: 'loge', facing: 1, scale: 1.05, cadre: P.loge.baie } as const;

export default function cour(): Level {
  let w!: World, rue!: Foule, t = 0, musique = '', occupe = false, dedans = false, regard: Vec2 | null = null;
  /** sorti sans sa lanterne, le corbeau la lui rapporte (oubli.corbeau.ts) ; l'ombre du chapeau coiffe les voisins (chapeau.voisins.ts) */
  let bec: Rapporteur | null = null, coiffeur: Coiffeur | null = null;
  /** la cale : barque, ce qui la barre, le treuil */
  let barque!: PlacedObject, tas!: PlacedObject, bx: number = B.depart, vb = 0, dresse = 1, /** ce qui tombe, 0..1 : son ombre est alors une marionnette */ chute = 0, angle = 0, tic = 0, elan = 0, roule = false, force = 0, buteA = -9, /** arrivée une fois à sa place, on ne peut plus que l'en hisser ; la pente l'y ramène dès qu'on lâche */ hisse = false, tard = false; let laRoue!: DrawSprite, retenue: DrawSprite | null = null, tremble = 0;
  /** nos mains et la roue : il y va, la prend, pousse, la lâche ; `reste` : depuis quand il ne pousse plus ; `cale` : l'angle de la roue quand il l'a prise */
  let mains: 'va' | 'prend' | 'pousse' | 'lache' | null = null, mainsT = 0, reste = 0, cale = 0, vire = 0, relache = false, priseA = -9;
  /** la fenêtre : elle, sa lampe (l'objet, la lumière, son éclat aujourd'hui et dans le souvenir), son geste en cours */
  let elle!: Puppet, piece!: DrawSprite, soir!: DrawSprite, lampe!: PlacedObject, feu!: Light, lueur!: Light, eclat = 1, jadis = 1, /** la pièce derrière elle : vide 0..1 */ vide = 0, gesteT = 0, /** ce qu'elle fera, sa lampe reposée */ ensuite: { anim: string; depuis: number } | null = null, coutume = 5, /** s où l'image se tourne vers elle */ versElle = 0, voixA = -9;
  /** ce qu'elle croit voir dehors : ressemblance lissée, palier atteint, où elle en est de son doute, et ce qu'elle s'est approchée de la vitre */
  let note = 0, palier = 0, doute = 0, pres = 0, leveeA = -9;
  /** lui, sur le drap ; ce qu'on en voit, 0..1, et depuis quand on ne le voit plus */
  let lui: Puppet | null = null, vu = 0, vuA = -99, fauxA = -99, tendu = true; let les: DrawSprite[] = [], toiles: Frame[] = [], /** les pans décrochés, à partir du dernier */ aTerre: number = LES.length, onde = 0; const amarres: DrawSprite[] = [];
  /** la corde à linge */
  let manteau: PlacedObject | null = null, q = CORDE.repos, tenue = false, neuf = false, d0 = 0, tenueT = 0, grince = 0, /** la lanterne levée, corde à l'épaule ; ce qu'il reste au bras à faire, s */ haut = false, bras = 0, /** la corde : 1 dans sa main, 0 rentrée ; son mou, px */ bout = 0, mou = 0, /** le linge, écarté de l'aplomb, px, et sa vitesse */ pan = 0, panV = 0; const brins: DrawSprite[] = [], prise: Vec3 = { x: 0, y: 1, z: 14 }, main: Vec3 = { x: 0, y: 0, z: 0 }; let linge: DrawSprite | null = null;
  /** le vent */
  let rafale = 9, souffle = 99, dx = 0; let pendu!: DrawSprite, poisson!: PlacedObject;
  /** secondes avant que les volets se rouvrent ; secondes où le géant, au sortir d'un souvenir, ne nous cherche pas encore */
  let peur = 0, sourd = 0;
  /** 0 aujourd'hui, 1 dans un souvenir : personne n'avait encore barré la cale */
  let passe = 0;
  /** présence des gens d'aujourd'hui, elle d'abord, puis de fenêtre en fenêtre ; celle que veut un souvenir, et depuis quand : ils s'effacent et reviennent l'un après l'autre, jamais d'un coup */
  let laVers = 1, laT = 9; const la: number[] = [];
  /** où se tient sa lampe, ce qui la sépare encore de là, et depuis quand : reposée, elle redescend avec le bras */
  const tenueL = { x: L.x as number, z: L.pied as number, dx: 0, dz: 0, s: 9 };
  /** la nuit voulue par un souvenir, et celle qu'il fait déjà */
  let noir = 0, nuit = 0;
  const vols = FENETRES.map(f => ({ f, k: 0, v: 0, but: 0, dans: 0, s: { frame: volet(f.x1 - f.x0, f.z1 - f.z0, 0), x: f.x0, y: 0, z: f.z0 } as DrawSprite }));

  const jouer = (id: MusicId, fondu: number) => { if (musique !== id) { musique = id; w.audio.music(id, fondu); } };
  const son = (id: SfxId, at: Vec2, gain = 1, rate = 1) => { w.audio.sfx(id, { x: at.x, y: at.y, gain, rate }); };
  const dessine = (s: DrawSprite) => { w.extraSprites.push(s); return s; }, efface = (s: DrawSprite) => { w.extraSprites = w.extraSprites.filter(q => q !== s); };
  /** Ce qui répond, là, maintenant : ce qui n'a pas d'usage ne brille pas. Dans un souvenir, rien d'ici n'est à nous. */
  function prises() {
    const la = tendu && !occupe && !w.inEcho, b = w.player.bag, on: Record<string, boolean> = { taquet: !w.flags.cour_barricade, treuil: true, corde: !tenue, manteau: !!manteau && !tenue && Math.abs(q - CORDE.repos) < .03, lampe: eclat > 0, valet: (b.includes('grand_manteau') && !sur('grand_manteau')) || (b.includes('chapeau') && !sur('chapeau')) }; for (const h of w.hotspots) { h.enabled = la && on[h.id]!; if (h.id === 'treuil') h.hint = !mains; }
  }
  const geant = (): Watcher | undefined => w.watchers[0];
  /** Ce que porte déjà le portemanteau. */
  const sur = (m: 'grand_manteau' | 'chapeau') => w.objects.some(o => o.model === m && ecart(o.pos, H) < 4 && (m === 'chapeau' ? o.pos.z > 30 : o.pos.z < 4));

  // ───── les fenêtres ─────
  function fermer(oui: boolean, pas: number | null, de: number = P.loge.x1) {
    const l = [...vols].sort((a, b) => Math.abs(a.f.x0 - de) - Math.abs(b.f.x0 - de)); l.forEach((v, i) => { v.but = oui ? 1 : 0; v.dans = pas === null ? 0 : i * pas; if (pas === null) { v.k = v.but; v.v = 0; } });
  }
  function volets(dt: number) {
    for (const v of vols) {
      if ((v.k !== v.but || v.v) && (v.dans -= dt) <= 0) {
        if (w.inEcho && v.but && !v.k) son('shutter', { x: v.f.x0, y: P.nord }, .22, .9 + (v.f.x0 % 7) * .03);
        // tiré, il prend de l'élan, claque et rebondit ; rouvert, on le pousse à la main
        if (v.but) { v.v += 34 * dt; v.k += v.v * dt; if (v.k >= 1) { v.k = 1; v.v = v.v > 3 ? -.3 * v.v : 0; } } else { v.v = 0; v.k = Math.max(0, v.k - dt * (.9 + 5 * v.k * (1 - v.k))); }
      }
      v.s.frame = volet(v.f.x1 - v.f.x0, v.f.z1 - v.f.z0, Math.round(v.k * VOLET));
    }
  }

  // ───── le vent et la lampe ─────
  /** L'enseigne passe devant la flamme : le grand poisson noir court sur le drap. Le vent n'est pour rien dans le geste de l'homme ; seule l'image les réunit. */
  function venter(dt: number) {
    souffle += dt; if (!w.inEcho && !occupe && (rafale -= dt) <= 0) { rafale = 10.5 + 3.5 * Math.abs(Math.sin(t)); souffle = 0; if (lui && bx === B.place) setAnim(lui, 'leve_bras_deux', { relance: true }); }
    dx = .5 * Math.sin(t * 1.3) + penche(souffle); pendu.frame = potence(Math.round(dx), AU_MUR); poisson.pos.x = E.x + Math.round(dx); poisson.pos.z = E.z + Math.round(monte(dx));
    // la même rafale passe dans la toile, d'un pan à l'autre
    const force = Math.round(2 * borne(Math.abs(penche(souffle)) / VENT.dx, 0, 1)); onde = (onde + dt * ONDES / 1.15) % ONDES; les.forEach((s, i) => { if (i < aTerre) s.frame = force ? ondule(toiles[i]!, s.x, Math.floor(onde), force) : toiles[i]!; });
  }
  function eclairer(dt: number) {
    const qui = w.puppets.get('echo_vieille') ?? elle, porte = /^(leve_lampe_deux|repose_lampe|souffle)$/.test(qui.anim), f = porte ? flamme(qui) : null, k = Math.min(1, dt * 10);
    // la main monte, l'ombre de tout ce qui est devant descend : à peine, sinon c'est sa propre réponse qui lui couperait la tête, à lui
    const z = L.z + (f ? (f.z - 52.75) * .12 : 0); feu.pos.z += (z - feu.pos.z) * k;
    // la vraie lampe est dans sa main, avec sa lueur à elle
    const x = f ? f.x : L.x, zl = L.pied + (f ? f.z - 52.75 : 0), h = tenueL;
    if (Math.hypot(x - h.x, zl - h.z) > 3) { h.dx = lampe.pos.x - x; h.dz = lampe.pos.z - zl; h.s = 0; } h.x = x; h.z = zl; h.s += dt; const e = borne(h.s / POSE, 0, 1), reste = 1 - e * e * (3 - 2 * e);
    lampe.pos.x = x + h.dx * reste; lampe.pos.z = zl + h.dz * reste; Object.assign(lueur.pos, { x: lampe.pos.x, z: lampe.pos.z + PRISE.flamme }); 
    // de l'autre bout de la cour, on doit voir sa lampe monter : la rue s'éclaire avec elle, deux fois, et retombe entre les deux
    const haut = f ? borne((f.z - 71) / 11, 0, 1) : 0; feu.intensity = (w.inEcho ? jadis : eclat * (elle.anim === 'souffle' && f ? f.v : 1)) * (1 + .3 * haut); lueur.intensity = f ? feu.intensity * (.4 + .5 * haut) : 0; lueur.radius = 44 + 62 * haut; vivre(dt, qui, lampe, f?.v ?? 1, feu.intensity > .05, w.inEcho);
    // la flamme morte, la pièce derrière elle s'éteint aussi
    piece.alpha = vide * (1 - passe); soir.alpha = borne(soir.alpha! + ((w.inEcho ? jadis : eclat) > .5 ? -dt : dt) * 3, 0, 1);
  }
  /** Ce qui arrête la lumière, là, maintenant. */
  function obstacles() {
    const l: Occluder[] = [...COUR.occluders];
    // en tombant, elle ne garde ici que ce qui passe sous le drap ; le reste est l'ombre qui bascule
    const h = dresse * (1 - passe), haut = (z: number) => chute ? Math.min(z, SOUS) * (1 - chute) : z * h; if (h > .03) for (const b of BARRICADE) if (!chute || b.z0 < SOUS) l.push({ kind: 'box', x0: b.x0 + tremble, x1: b.x1 + tremble, y0: P.panneaux.y - 1, y1: P.panneaux.y + 1, z0: haut(b.z0), z1: haut(b.z1), noSupport: true });
    w.room.occluders = l;
  }

  // ───── elle ─────
  /** Sa lampe est dans sa main : elle la repose avant de faire autre chose, elle ne la lâche pas en l'air. */
  function geste(anim: string, duree: number, depuis = 0) {
    gesteT = duree; ensuite = null; const a = elle.anim, u = elle.animTime;
    if (((a === 'leve_lampe_deux' && u > 1) || (a === 'repose_lampe' && u < LACHEE)) && !/^(leve|repose)/.test(anim)) { if (a !== 'repose_lampe') setAnim(elle, 'repose_lampe'); gesteT += LACHEE; ensuite = { anim, depuis }; return; }
    setAnim(elle, anim, { relance: true, depuis });
  }
  function enchainer() { if (!ensuite || (elle.anim === 'repose_lampe' && elle.animTime < LACHEE)) return; const { anim, depuis } = ensuite; ensuite = null; setAnim(elle, anim, { relance: true, depuis, fondu: .5 }); }
  /** Des années de cette place : elle attend, elle lève sa lampe deux fois, elle attend. Jamais pendant qu'on dresse quelqu'un dans la cour : cela passerait pour une réponse. */
  function veiller(dt: number) {
    versElle -= dt; if (occupe || w.inEcho || eclat <= 0) return; if (gesteT > 0 && (gesteT -= dt) <= 0) { if (elle.anim === 'leve_lampe_deux') geste('repose_lampe', 3.1); else setAnim(elle, 'attend', { fondu: POSE }); }
    if (vu >= .55 && gesteT < .5) geste('main_en_visiere', 2.2, elle.anim === 'main_en_visiere' ? elle.animTime : 0);
    if (dedans && !tenue && !debout() && gesteT <= 0 && (coutume -= dt) <= 0) { coutume = 28 + 10 * Math.abs(Math.sin(t * 3)); geste('leve_lampe_deux', 7.9); }
  }
  /** Le manteau, debout quelque part dans la cour ; et s'il porte le chapeau. */
  const debout = () => w.objects.find(o => o.model === 'grand_manteau'), coiffe = (m: PlacedObject) => w.objects.some(o => o.model === 'chapeau' && o.pos.z > 30 && ecart(o.pos, m.pos) < 5);
  /** Ce que vaut la meilleure ombre dressée dehors, 1 : elle y croirait. Sur le drap, trop près, la tête sort par le haut : un manteau coiffé reste quelqu'un. */
  function ressemble(): number {
    const m = debout(); if (!m) return 0; const voir = (ecran: string, r: Rect) => (w.findShape('homme', ecran, r, { loose: true, minH: 34, maxH: 114 })?.score ?? 0) / w.threshold(.925, 'peur'), drap = voir('grand_drap', TOILE);
    return Math.max(voir('aile_est', MUR), drap > .4 && coiffe(m) ? Math.max(drap, .9) : drap);
  }
  /** Quelque chose, dehors, ressemble de plus en plus à quelqu'un. Elle lève la tête ; puis elle vient à la vitre ; puis elle n'est plus sûre. Rien de tout cela ne vaut une réponse. */
  function guetter(dt: number) {
    const libre = !occupe && !w.inEcho && eclat > 0 && tendu, sure = w.time - fauxA < .5; let but = 0;
    note += ((libre ? ressemble() : 0) - note) * Math.min(1, dt * 4); const n = note >= RESSEMBLE.vitre ? 2 : note >= RESSEMBLE.tete ? 1 : 0;
    if (n > palier || (n < palier && note < (palier === 2 ? RESSEMBLE.vitre : RESSEMBLE.tete) - .08)) { palier = n; doute = 0; }
    if (libre && palier === 1) { if (doute === 0 && gesteT <= 0) { geste('se_redresse', 3.6); doute = 1; } but = .3; }
    if (libre && palier === 2 && !sure) {
      const avant = doute, vient = (s: number) => avant < s && doute >= s; doute += dt; if (avant === 0 || vient(4.6)) geste('main_en_visiere', 2.6, elle.anim === 'main_en_visiere' ? elle.animTime : 0); if (vient(2.7)) geste('attend', 1.9, 7.3); if (doute > 15) doute = 0;
      but = doute < 2.7 ? 1 : doute < 4.6 ? .3 : doute < 7.2 ? 1 : 0;
    }
    if (sure) but = 1; pres += (but - pres) * Math.min(1, dt * 2.2); elle.x = V.x + 5 * pres;
  }

  /** On touche à sa lampe. Elle la prend dans ses bras, puis montre des yeux pour qui elle brûle. Le vent passe juste après. */
  function garder() {
    versElle = 4.2; if (elle.anim === 'leve_lampe_deux' && gesteT > 0) return; // elle l'a déjà en main
    if (elle.anim !== 'garde_lampe' || elle.animTime > 1.4) geste('garde_lampe', 5.2, elle.anim === 'garde_lampe' ? .3 : 0);
    if (w.time - voixA > 4) { voixA = w.time; w.audio.sfx('old_voice', { x: V.x, y: P.loge.y, gain: .6, takes: [4] }); } rafale = borne(rafale, 3.2, 5);
  }
  /** Ce qui manque au portemanteau, pris dans le sac : d'abord ce qu'on tient. */
  function habiller() {
    const p = w.player, l = (['grand_manteau', 'chapeau'] as const).filter(m => p.bag.includes(m) && !sur(m)), m = l.find(m => p.bag[p.slot] === m) ?? l[0]; if (!m) return;
    p.bag[p.bag.indexOf(m)] = null; const o = w.addObject(m, { x: H.x, y: H.y, z: m === 'chapeau' ? H.z : 0 }, 0, 0, { pickable: true }); if (m === 'chapeau') son('item_put', o.pos, .8); else son('sheet_on', o.pos, .4, 1.2); w.burst('dust', { ...o.pos, z: 26 }, 3);
  }

  // ───── lui ─────
  function suivre() {
    if (!lui || occupe) return; lui.x = bx + OMBRE.dx; lui.z = OMBRE.z;
    if (bx > B.place + 3) { if (lui.anim !== 'fige') joue(lui, 'fige'); lui.eyes = 0; return; }
    // d'abord un homme dans l'ombre de l'enseigne ; puis il ouvre les yeux
    lui.eyes = .7 * (vu >= .55 || souffle > VENT.tient + 1 ? 1 : borne((souffle - 1.1) * 2.5, 0, 1)); if (lui.anim === 'fige' || (lui.anim === 'leve_bras_deux' && lui.animTime > 6.8)) setAnim(lui, 'respire', { fondu: 1 });
    if (vu >= .55 && lui.anim === 'respire' && lui.animTime > 2.2) setAnim(lui, 'leve_bras_deux', { relance: true }); // on lui rend son ombre : il s'en sert aussitôt
  }
  /** Part de son corps qu'aucune lampe n'efface : même règle que l'image (world/soleil.ts). */
  function lire(): number {
    if (!tendu || bx > B.place) return 0; const pas = 3, feux = w.allLights().filter(l => l.castsShadow && l.pos.y > D.y).map(l => ({ l, m: w.mask({ light: l, target: { kind: 'wall', y: D.y, rect: CORPS }, cell: pas }) })); let n = 0, ok = 0;
    for (let z = pas / 2; z < CORPS.h; z += pas) for (let x = pas / 2; x < CORPS.w; x += pas) { n++; if (feux.every(({ l, m }) => frontLight(l, CORPS.x + x, D.y, CORPS.y + z) <= ERASE || m.bits[Math.floor(z / pas) * m.w + Math.floor(x / pas)])) ok++; } return ok / n;
  }
  /** La même, l'enseigne à sa place : la rafale le laisse entrevoir, elle ne le montre à personne. */
  function sansVent(): number { const q = poisson.pos, { x, z } = q; q.x = E.x; q.z = E.z; const v = lire(); q.x = x; q.z = z; return v; }

  // ───── la corde à linge ─────
  const place = (u: number) => ({ x: C.ax + (C.bx - C.ax) * u, y: C.ay + (C.by - C.ay) * u, z: C.z - 43 - Math.sin(Math.PI * u) * 4 });
  /** Son corps à l'image est une toile qui balance ; l'objet, lui, ne fait plus que l'ombre. */
  function suspendre() { const c = place(q = CORDE.repos); pan = panV = 0; manteau = w.addObject('manteau_linge', c, 1, 0, { pickable: false }); manteau.visible = false; linge = dessine({ frame: voxelFrame(MODELS.manteau_linge, 1, 0), ...c, corps: manteau.uid, devant: -CORDE.recul }); }
  function lacher() { if (!tenue) return; tenue = false; tenueT = 0; haut = false; bras = 0; const p = w.player; if (p.anim?.startsWith('hale')) p.anim = null; p.animSpeed = 1; son('rope', POULIE, .5, .8); }
  function tirer(dt: number) {
    const p = w.player, d = ecart(p.pos, POULIE); let vx = 0;
    if (tenue) {
      tenueT += dt; const libre = !neuf && (['use', 'cancel', 'bell', 'lantern'] as const).some(a => w.input.pressed(a)); neuf = false;
      if (libre || (p.frozen && !(occupe && bras > 0)) || w.inEcho || d > CORDE.bout) lacher(); else haler(d, dt);
      if (tenueT > 7 && vu > .15) w.behind('cour', { knocks: 3 });
    }
    // les draps à terre, plus personne ne tire : il reste où il est
    if (!occupe && (tenue || tendu)) { const but = tenue ? borne(CORDE.repos + (d - d0) * CORDE.pas, CORDE.repos, .94) : CORDE.repos, dq = (but - q) * Math.min(1, dt * (tenue ? 6 : 2.4)); q += dq; vx = dq / dt * (C.bx - C.ax); if ((grince -= Math.abs(dq) * LONG) <= 0) { grince = 26; son('rope', place(q), .22, 1.2); } }
    // l'ourlet traîne derrière la corde, la dépasse à l'arrêt, et prend le vent
    const vent = borne(penche(souffle) / VENT.dx, -1, 1), vers = -.2 * vx + vent * (4.6 + 1.3 * Math.sin(t * 8.3)); panV += (34 * (vers - pan) - 2.6 * panV) * dt; pan += panV * dt;
    if (manteau) { Object.assign(manteau.pos, place(q)); if (linge) { Object.assign(linge, manteau.pos); linge.frame = balance(voxelFrame(MODELS.manteau_linge, manteau.yaw, manteau.flip), Math.round(borne(pan, -9, 9)), 40); } }
    cordage(dt);
  }
  /** Le lin mouillé pèse : on ne court pas avec. Le dos à la poulie, la corde sur l'épaule, il tire de tout son poids, par à-coups. */
  function haler(d: number, dt: number) {
    const p = w.player, g = HALE[p.facing], v = Math.hypot(p.vel.x, p.vel.y), va = CORDE.allure - CORDE.peine * Math.max(0, Math.sin((d - d0) * .3)), dos = ((p.pos.x - POULIE.x) * g.dx + (p.pos.y - POULIE.y) * g.dy) / (d || 1) > .3, vite = Math.min(v, va);
    if (v > va) { p.vel.x *= va / v; p.vel.y *= va / v; }
    // la lanterne levée monte à l'image aussi, à chaque fois, la corde sur l'épaule : le bras met `BRAS` s à monter, autant à retomber
    if (p.raised !== haut) { haut = p.raised; bras = BRAS; } else bras = Math.max(0, bras - dt);
    if (dos) { const va = vite > 4; p.anim = haut ? va && !bras ? 'hale_va_haut' : bras ? 'hale_monte' : 'hale_haut' : bras && p.anim?.startsWith('hale') ? 'hale_baisse' : va ? 'hale' : p.anim?.startsWith('hale') ? 'hale_tient' : null; p.animSpeed = /^hale(_va_haut)?$/.test(p.anim ?? '') ? vite / g.pas : 1; } else if (p.anim?.startsWith('hale')) { p.anim = null; p.animSpeed = 1; }
    const o = p.anim ? g : { x: g.dx * 6 + (g.dx ? 0 : p.pos.x < POULIE.x ? 4 : -4), y: 1, z: 14 }, k = tenueT < .05 ? 1 : .22; prise.x += (o.x - prise.x) * k; prise.y += (o.y - prise.y) * k; prise.z += (o.z - prise.z) * k;
    Object.assign(main, { x: p.pos.x + prise.x, y: p.pos.y + prise.y, z: prise.z });
  }
  /** De la poulie à lui : prise, elle vient à sa main ; tendue, elle est droite ; lâchée, elle retombe et file rentrer. */
  function cordage(dt: number) {
    if (tenue) { bout = Math.min(1, bout + dt / .22); mou += (1.2 - mou) * Math.min(1, dt * 9); } else { bout = Math.max(0, bout - dt / .42); mou += (15 - mou) * Math.min(1, dt * 12); }
    const u1 = bout * bout * (3 - 2 * bout), a = { x: main.x + (POULIE.x - main.x) * (1 - u1), y: main.y + (POULIE.y + 1 - main.y) * (1 - u1), z: main.z * u1 + 24 * (1 - u1) }, L = Math.hypot(a.x - POULIE.x, a.y - POULIE.y), n = bout ? Math.max(1, Math.ceil(L / 12)) : 0;
    // chaque brin garde sa place depuis la poulie, seul le dernier s'allonge : sinon toute la corde frémit quand il en vient un de plus
    const en = (i: number) => { const u = i < n ? i * 12 / L : 1, y = POULIE.y + 1 + (a.y - POULIE.y - 1) * u, z = Math.max(1, 24 + (a.z - 24) * u - Math.sin(Math.PI * u) * mou); return { x: Math.round(POULIE.x + (a.x - POULIE.x) * u), y: Math.round(y), e: Math.round(y - z) }; };
    for (let i = 0; i < Math.max(n, brins.length); i++) { const b = brins[i] ?? (brins[i] = dessine({ frame: brin(0, 0), x: 0, y: 0 })); b.alpha = i < n ? 1 : 0; if (i >= n) continue; const o = en(i), e = en(i + 1); b.frame = brin(e.x - o.x, e.e - o.e); b.x = o.x; b.y = o.y; b.z = o.y - Math.max(o.e, e.e) - 1; }
  }

  // ───── la cale ─────
  /** Il vient à la roue, referme les mains sur deux poignées ; elles la suivent tant qu'il pousse, y restent un instant, et s'ouvrent. */
  function manier(dt: number) {
    if (!mains) return; const p = w.player, au = S.treuil!, m = w.input.move, tenu = w.input.held('use'), veut = Math.hypot(m.x, m.y) > .3; mainsT += dt; if (!veut) relache = true;
    if (mains !== 'lache' && (occupe || w.inEcho)) lacherRoue(); else if (p.frozen && !occupe) { quitter(); return; }
    // le manche poussé ailleurs l'emmène, sauf s'il l'était déjà au moment d'appuyer : ce coup-là aura son cran
    if (veut && !tenu && !p.frozen && (mains === 'lache' || (relache && mains !== 'pousse') || (mains === 'pousse' && elan <= 0))) { quitter(); return; }
    if (mains === 'lache') { if (mainsT >= MAINS.lache) quitter(); return; }
    p.vel.x = p.vel.y = 0;
    if (mains === 'va') {
      const dx = au.x - p.pos.x, dy = au.y - p.pos.y, d = Math.hypot(dx, dy), pas = MAINS.pas * dt;
      if (d > pas) { p.pos.x += dx / d * pas; p.pos.y += dy / d * pas; p.facing = Math.abs(dx) > Math.abs(dy) * 1.4 ? (dx > 0 ? 'e' : 'w') : dy > 0 ? 's' : 'n'; p.anim = 'walk'; return; }
      p.pos.x = au.x; p.pos.y = au.y; mains = 'prend'; mainsT = 0; cale = angle; vire = Math.round((angle - TOUR.main) / TOUR.poignee) * TOUR.poignee + TOUR.main - angle;
    }
    p.facing = 'n';
    if (mains === 'prend') {
      p.anim = 'roue_prend'; p.animSpeed = 1; if (mainsT > .16 && w.time - priseA > 2) { priseA = w.time; son('grip', P.treuil, .6, .9); }
      // la roue a du jeu : elle vient sous ses doigts
      const k = borne(mainsT / MAINS.prend, 0, 1); angle = cale + vire * k * k * (3 - 2 * k); if (k < 1) return; mains = 'pousse'; mainsT = reste = 0; cale = angle; lancer();
    }
    p.anim = 'roue_tourne'; reste = tenu || elan > 0 ? 0 : reste + dt; if (reste > MAINS.garde) lacherRoue();
  }
  /** Un cran : c'est ce que vaut le moindre appui. */
  function lancer() { elan = CRAN.s; vb = hisse ? Math.min(vb, -CRAN.v) : Math.max(vb, CRAN.v); }
  function lacherRoue() { const p = w.player; if (mains !== 'pousse') { quitter(); return; } mains = 'lache'; mainsT = 0; p.anim = 'roue_lache'; p.animSpeed = 1; }
  function quitter() { const p = w.player; mains = null; p.animSpeed = 1; if (p.anim && /^(roue_|walk)/.test(p.anim)) p.anim = null; }
  function mouliner(dt: number) {
    manier(dt); const p = w.player, tient = mains === 'pousse' && (w.input.held('use') || elan > 0), libre = dresse === 0, arret = libre ? B.place : B.butee, bout = hisse ? B.pente - 2 : B.depart, avant = angle; elan -= dt;
    // la cale descend vers sa place : personne à la roue, elle y roule seule ; sinon chaque demi-tour a son effort et sa reprise
    const pente = libre && bx > B.place && bx < B.pente, peine = 1 + .34 * Math.cos(2 * (angle - cale) - 1.9), vise = tient ? (hisse ? -20 : 21) * peine : pente ? 38 : 0;
    vb += (vise - vb) * Math.min(1, dt * (tient ? (Math.abs(vb) < 14 ? 1.7 : 6) : pente ? 1.5 : 10));
    const n = borne(bx - vb * dt, arret, bout); if (Math.abs(vb) > .3 && n !== bx) {
      angle += (bx - n) * TOUR.px; bx = n; if (tient && (tic -= dt) <= 0) { tic = .5; w.noise(P.treuil, 230); } if (n === B.place) { vb = 0; taper(); w.run(arriver()); }
    } else if (bx === arret || bx === bout) { vb = 0; if (tient) { if (!libre) buter(dt); else resister(dt); } }
    if (mains === 'pousse') p.animSpeed = (angle - avant) / dt / Math.PI;
    if (roule !== Math.abs(vb) > .3) { roule = !roule; w.audio.loop('treuil', 'wheel', roule ? { ...P.treuil, gain: .55 } : null); }
    barque.pos.x = tas.pos.x = bx; laRoue.frame = roue(angle + tremble * .11);
  }
  /** La roue tressaute dans les mains et revient. */
  const secouer = (f: number) => { w.run(pendant(.5, k => { tremble = Math.sin(k * 22) * f * (1 - k); })); };
  /** La coque tape sa cale : ça s'entend, ça se voit, et la roue rend le coup. Il est dans la lumière de la lampe à présent : le vent ne tarde pas à la couper. */
  function taper() { if (w.time - buteA > 2) { buteA = w.time; son('beam', { x: bx, y: P.rail.y }, .8, .7); } w.camera.shake(1.4, .2); secouer(2.4); rafale = Math.min(rafale, 2.4); }
  /** Au bout de sa corde, elle ne va pas plus loin : on force, elle tressaute. */
  function resister(dt: number) { if ((force -= dt) > 0) return; force = .9; if (w.time - buteA > 2) { buteA = w.time; son('chain', P.treuil, .6, .8); } w.camera.shake(.5, .1); secouer(1.8); }
  /** La barque touche ce qu'on a dressé en travers : tout l'échafaudage tremble, la roue revient. À chaque essai, pas seulement au premier. */
  function buter(dt: number) {
    if ((force -= dt) > 0) return; force = 1.3; if (w.time - buteA > 2) { buteA = w.time; son('beam', { x: 604, y: P.rail.y }, .8, 1.1); }
    w.camera.shake(1, .16); w.run(pendant(.5, k => { tremble = Math.sin(k * 22) * 1.6 * (1 - k); if (retenue) retenue.frame = cable(...HAUBAN, Math.round(tremble * 2)); }));
  }
  /** Ce que la rue avait dressé en travers. Un nœud suffit, et tout le monde l'entend. */
  function* renverser(): Script {
    const p = w.player; w.flags.cour_barricade = 1; p.frozen = true; p.facing = 'n'; p.anim = 'pick'; son('grip', P.taquet, .7); yield .35; son('rope', P.taquet, .9, 1.1);
    if (retenue) { const r = retenue; retenue = null; w.run((function* (): Script { yield* pendant(LACHE.s, k => { r.frame = cableLache(...HAUBAN, Math.round(k * LACHE.n)); }); efface(r); })()); } yield .3; p.anim = null; p.frozen = false;
    // la corde ne tient plus rien : la perche part la première, chacune pousse sa voisine
    const b = w.puppet('barricade', { kind: 'barricade', x: P.panneaux.x0 + OMBRE_B.dx, z: OMBRE_B.z, screenId: 'grand_drap', anim: 'tombe' }); w.run((function* (): Script { yield* pendant(1.7, () => { b.alpha = 1 - passe; }); w.removePuppet('barricade'); })());
    yield* pendant(FRACAS, k => { chute = Math.max(.001, k); }); dresse = chute = 0; dessine({ frame: BARRICADE_A_TERRE, x: 528, y: 171, z: 0 }); const at = { x: 566, y: 160 };
    son('beam', at, 1.1, .8); son('knock_loud', at, .9, .6); w.camera.shake(3, .3); w.input.rumble(.5, .4, 200); w.burst('dust', { ...at, z: 10 }, 26); w.noise(at, 640); yield .16;
    // un bruit dans la rue : personne n'a rien vu, personne n'est là. Une seule fenêtre reste ouverte
    son('shutters', at, .9); rue.effraie(at); fermer(true, .045, at.x); if (eclat > 0) geste('se_redresse', 4); yield .7;
    w.audio.hush?.({ depth: .85, fade: .5, keep: ['corps', 'watcher_step', 'watcher_toll', 'watcher_alert', 'watcher_slam', 'lantern_veil'] }); yield 4.5; peur = 11; if (occupe) return; w.audio.hush?.(null, 5); w.checkpoint('cour');
  }
  function* arriver(): Script {
    if (!w.flags.cour_barque) { w.flags.cour_barque = 1; w.checkpoint('barque'); } yield 1.2;
    if (eclat > 0) return; while (occupe) yield .2; if (!tard && tendu && bx === B.place) { tard = true; w.run(tropTard()); }
  }

  // ───── les deux réponses ─────
  function* prendre(vers: Vec2, garde: readonly (SfxId | 'corps')[]): Script {
    const p = w.player; occupe = true; const v = geant(); if (v && v.pos.x > 300) v.state = 'retour';
    // le second lever va jusqu'en haut, puis le bras retombe : la réponse attend que le geste soit fini
    const t0 = t; yield () => t - t0 > 1.3 || (!p.raised && w.raise < .12); p.frozen = true; p.vel.x = p.vel.y = 0;
    w.audio.hush?.({ depth: 1, fade: .6, keep: garde }); regard = vers; yield 1.6;
  }
  function rendre() { w.unload(); regard = null; w.player.frozen = false; w.player.anim = null; occupe = false; w.checkpoint('quai'); }
  /** Elle répond, comme tous les soirs. Puis on peut dormir. */
  function* repondre(): Script {
    geste('se_redresse', 99); yield 2.6; geste('leve_lampe_deux', 99); yield 1.95; son('lantern_raise', L, .5, .9); yield 1.66; son('lantern_raise', L, .5, .96); yield 2.84;
    geste('souffle', 99, .8); yield LACHEE + 1.1; son('blow_out', L, 1); yield .32; eclat = 0; w.burst('ash', { x: L.x, y: L.y, z: L.z }, 3);
  }
  /** Les amarres à l'angle `a`, rad : 0 tendues, un quart de tour, pendantes. */
  const amarrer = (a: number) => amarres.forEach((s, i) => { const dx = Math.round(-AMARRES.long * Math.cos(a)), dy = Math.max(1, Math.round(AMARRES.long * Math.sin(a))); s.frame = brin(dx, dy); s.z = AMARRES.z[i]! - dy - 1; });
  /** Ce qui est par terre du pan `i`, et du pan d'avant. */
  const amas = (i: number, k: number) => dessine({ frame: tasDrap(i, k, k), x: D.x0 - 4 + TAS.x[i]!, y: 193, z: 0 });
  /** Quatre draps, du mât à la maison. Derrière, il n'y avait que le soir. */
  function* decrocher(): Script {
    const piles: number[] = [], amasses: DrawSprite[] = [], entasser = () => { amasses.forEach((m, i) => { m.frame = tasDrap(i, piles[i]!, piles[i - 1] ?? 0); }); };
    w.run(pendant(1.2, k => { amarrer(Math.PI / 2 * (1 - (1 - k) * Math.exp(-4 * k) * Math.cos(11 * k))); }));
    for (let i = LES.length - 1; i >= 0; i--) {
      const s = les[i]!, a = s.x, b = a + s.frame.surface.albedo.w; aTerre = i; piles[i] = 0; amasses[i] = amas(i, 0); son('sheet_off', { x: (a + b) / 2, y: D.y }, .75, .92 + i * .05);
      // ce que le pan perd en haut, le tas le prend en bas ; l'air pris dessous le gonfle, puis s'en va
      w.run((function* (): Script { yield* pendant(.62, k => { s.frame = choit(toiles[i]!, Math.floor(k * CHUTE)); piles[i] = Math.round(TAS.gonfle * k * k); entasser(); }); efface(s); yield* pendant(.5, k => { piles[i] = Math.round(TAS.gonfle + (TAS.pose - TAS.gonfle) * k * (2 - k)); entasser(); }); })()); yield .4;
      if (i) w.setScreen('grand_drap', { x1: a }); if (lui && lui.x > a) { w.removePuppet('lui'); lui = null; }
      if (i === 2) { w.ambience.sunChannel = 'g'; w.post.flash = .3; tas.castsShadow = true; w.audio.hush?.(null, 3.5); }
    }
    w.burst('dust', { x: 480, y: D.y + 8, z: 4 }, 22); yield .8; ouvrir();
  }
  /** Le drap à terre, le soleil dedans : l'ombre de la coque touche les deux quais. */
  function ouvrir() {
    tendu = false; w.setScreen('grand_drap', null); w.extraSprites = w.extraSprites.filter(s => !les.includes(s)); les = []; if (lui) { w.removePuppet('lui'); lui = null; }
    w.ambience.sunChannel = 'g'; tas.castsShadow = true; w.setSolidShadow('coque', true, PONT, true);
  }
  function* reunir(): Script {
    const l = lui!; yield* prendre({ x: 440, y: 160 }, ['blow_out', 'lantern_raise', 'old_joy', 'man_call', 'belief_lock']); setAnim(l, 'leve_bras_deux', { relance: l.anim !== 'leve_bras_deux' }); yield* repondre(); w.weigh(.3); w.flags.cour = 1;
    // la lampe est éteinte : tout ce qu'elle cachait est là, d'un bord à l'autre
    rue.regarde({ x: 470, y: D.y, z: 40 }); yield 3.4; joue(l, 'ote_chapeau'); yield 1.9; son('old_joy', { x: V.x, y: P.loge.y }, .9); geste('tend_les_bras', 99); yield 3.6;
    // il se recoiffe, prend appui sur sa rame, passe le bord, un pied puis l'autre ; et alors seulement il s'en va, jusqu'à ce que la rame aussi soit sortie
    setAnim(l, 'se_recoiffe'); yield 2.3; l.facing = -1; setAnim(l, 'quitte_le_bord'); yield 5; geste('se_redresse', 99); yield* va(l, D.x0 - 40); w.removePuppet('lui'); lui = null; yield .7;
    // elle se retourne avant de le voir : une porte, derrière elle, loin de la lampe
    elle.facing = -1; yield .7; const f = w.puppet('rentre', { ...RENTRE, anim: 'revient', alpha: 0 }); yield* pendant(.6, k => { f.alpha = k; }); yield 2.3; f.lookAt = { x: V.x, z: 70 }; geste('rit', 99); rue.regarde({ x: 300, y: P.loge.y, z: 70 }); yield 4.4;
    fermer(false, .1); rue.rassure(); [3, 6, 9].forEach((i, n) => { w.run((function* (): Script { yield 1.2 + n * .7; rue.geste(i, 'leve_lampe'); yield 4.6; rue.geste(i, null); })()); });
    yield 2.4; regard = { ...CADRE }; yield* decrocher(); yield 2; rendre();
  }
  /** Un manteau, un chapeau. Elle y croit ; c'est même pour ça que ça marche. */
  function* mentir(): Script {
    yield* prendre({ x: 540, y: 165 }, ['blow_out', 'lantern_raise', 'old_joy']); yield 1; regard = { x: 380, y: 165 }; yield 1.2; yield* repondre(); w.flags.cour_lampe = -1; w.weigh(-.3); yield 1.6;
    son('old_joy', { x: V.x, y: P.loge.y }, .8, 1.05); geste('rit', 99); yield 4.4; geste('s_en_va', 99); yield 4.1; yield* pendant(2.6, k => { elle.alpha = 1 - k * k; }); w.removePuppet('vieille'); yield .8; son('shutter', L, .4, .8); yield* pendant(1.2, k => { vide = k; }); yield .8;
    if (bx === B.place) { yield* seul(); return; } w.audio.hush?.(null, 4); regard = null; w.player.frozen = false; occupe = false; w.checkpoint('cour');
  }
  function* tropTard(): Script { yield* prendre({ x: 440, y: 160 }, []); yield* seul(); }
  /** Plus rien ne l'efface. Il est là, le bras levé, devant une fenêtre noire. */
  function* seul(): Script {
    const l = lui!; regard = { x: 440, y: 160 }; joue(l, 'respire', 2); l.eyes = .7; yield 2.6; joue(l, 'leve_bras_deux'); rue.regarde({ x: 470, y: D.y, z: 40 }); yield 5.6; [2, 5, 7].forEach((i, n) => { w.run((function* (): Script { yield n * .8; rue.geste(i, 'cache_yeux'); })()); }); yield 1.2;
    setAnim(l, 'respire', { fondu: 1.4 }); yield 2.8; setAnim(l, 'leve_bras_deux'); yield 5.4; setAnim(l, 'respire', { fondu: 1.8 }); yield 3; w.flags.cour = -1; regard = { ...CADRE }; yield* decrocher(); yield 2; rendre();
  }
  /** Sur le grand mur, de l'autre côté de la cour : quelqu'un ? */
  function chercher() {
    if (occupe || w.inEcho || eclat <= 0 || w.player.pos.x < 640 || manteau) { w.setBelief('faux', 0, MUR); return; }
    const m = w.findShape('homme', 'aile_est', MUR, { strict: w.threshold(1, 'peur'), minH: 42, maxH: 112 }); if (m) { fauxA = w.time; if (gesteT < .4) geste('main_en_visiere', 2.2, elle.anim === 'main_en_visiere' ? elle.animTime : 0); } w.setBelief('faux', m ? .55 : 0, m ? { x: m.x - 18, y: 0, w: 36, h: m.heightPx + 4 } : MUR);
  }

  function assombrir(dt: number) {
    if (nuit === noir) return; nuit = noir > nuit ? Math.min(noir, nuit + dt * 1.4) : Math.max(noir, nuit - dt * .8); const a = w.ambience, r = COUR.ambience, x = (c: RGB, k: number) => c.map(v => v * k) as RGB;
    a.sunColor = x(r.sunColor, 1 - .86 * nuit); a.ambient = x(r.ambient, 1 - .4 * nuit); a.ambientGround = x(r.ambientGround, 1 - .4 * nuit);
  }
  /** Un souvenir éloigne les gens d'aujourd'hui, puis nous les rend. */
  function presents(dt: number) {
    if (laT > 1.6) return; laT += dt; const vers = (i: number) => { const a = la[i] ?? 1, d = dt / .6; return la[i] = laT < i * .07 ? a : laVers > a ? Math.min(laVers, a + d) : Math.max(laVers, a - d); };
    elle.alpha = vers(0); rue.gens.forEach((g, i) => { const a = vers(rue.gens.length - i); g.p.alpha = g.parti ? Math.min(g.p.alpha, a) : a; });
  }
  function regarder() {
    const x = w.player.pos.x, p = w.player.pos; dedans = dedans ? x > 298 : x > 338;
    if (dedans && !w.flags.cour_vue) { w.flags.cour_vue = 1; w.checkpoint('cour'); }
    w.camera.focus = regard ?? (versElle > 0 && !w.inEcho ? { x: 400, y: CADRE.y } : dedans ? { x: CADRE.x + 100 * borne((x - 676) / 80, 0, 1), y: CADRE.y } : null);
    if (occupe || w.inEcho) return; rue.regarde(vb > 2 ? { x: bx, y: P.rail.y, z: 40 } : x > 30 ? { x: p.x, y: p.y, z: 20 } : null);
  }
  function sortir() {
    occupe = true; w.run((function* (): Script { if (!w.lantern.carried) yield* bec!.attendre('s'); yield* sortirAvecElle(w, () => w.goto('arche', 'start'), f => { regard = f; }, S.sortie!.x); })());
  }
  const souvenirs = echos({
    presente: a => { laVers = a; laT = 0; }, lampe: k => { jadis = k; }, nuit: k => { noir = k; }, volets: (f, pas) => { fermer(f || peur > 0, pas); }, cadre: c => { regard = c; },
    geant: on => { const v = geant(); if (!v) return; if (on) { v.state = 'script'; v.anim = 'listen'; return; } v.state = 'retour'; sourd = 4; },
    musique: (id, f) => { musique = ''; w.audio.music(id, f); }, silence: (s, retour) => { w.audio.hush?.(s, retour); },
  });

  return {
    id: 'cour', room: COUR, echoes: souvenirs,
    init(monde, point) {
      w = monde; bec = new Rapporteur(w, () => ({ x: S.sortie!.x - 13, y: P.nord + 17, z: 0 }));
      const f = w.flags, p = w.player, fini = point === 'quai' || point === 'sortie'; if (point === 'start') for (const k of ['cour', 'cour_vue', 'cour_barricade', 'cour_barque', 'cour_lampe']) delete f[k]; if (point === 'barque') f.cour_barricade = f.cour_barque = 1; if (fini) f.cour ??= 1; p.facing = fini ? 'n' : 'e';
      dresse = f.cour_barricade || fini ? 0 : 1; bx = f.cour_barque || fini ? B.place : B.depart; eclat = f.cour_lampe || fini ? 0 : 1;
      barque = w.addObject('barque', { x: bx, y: P.rail.y, z: B.z }, 8); tas = w.addObject('tas_barque', { x: bx, y: P.rail.y, z: B.z + B.pont }); tas.castsShadow = false;
      lampe = w.addObject('lampe_fenetre', { x: L.x, y: L.y - 2, z: L.pied }); lampe.castsShadow = false; feu = { id: 'vieille', pos: { x: L.x, y: L.y, z: L.z }, radius: L.portee, color: [1, .74, .4] as RGB, intensity: eclat, flicker: .12, castsShadow: true }; lueur = { id: 'lueur', pos: { ...feu.pos }, radius: 44, color: [...feu.color], intensity: 0, flicker: .12, castsShadow: false, lointaine: true }; w.lights.push(feu, lueur); monter(w, lampe);
      elle = w.puppet('vieille', { kind: 'vieille', x: V.x, z: P.loge.baie.z0, screenId: 'loge', scale: V.scale, anim: 'attend', facing: 1 });
      rue = new Foule(w, FENETRES.map((a, i) => ({ x: (a.x0 + a.x1) / 2, z: a.z0, cadre: a, screen: a.mur, forme: [4, 0, 9, 1, 8, 5, 2, 7, 6, 7, 4][i]!, facing: (i % 2 ? -1 : 1) as 1 | -1, scale: a.x1 - a.x0 < 18 ? .8 : .92 })));
      coiffeur = new Coiffeur(w, rue, [8, 9, 10]);
      for (const v of vols) { v.s.y = w.room.screens.find(s => s.id === v.f.mur)!.y + 1; dessine(v.s); }
      laRoue = dessine({ frame: roue(angle), x: P.treuil.x, y: P.treuil.y + 5, z: 0 }); pendu = dessine({ frame: potence(0, AU_MUR), ...E }); poisson = w.addObject('poisson_tole', { ...E }, 0, 0, { pickable: false });
      if (dresse) retenue = dessine({ frame: cable(...HAUBAN, 0), x: P.taquet.x, y: P.taquet.y, z: 9 }); else dessine({ frame: BARRICADE_A_TERRE, x: 528, y: 171, z: 0 });
      w.addObject('valet', { x: H.x, y: H.y, z: 0 }, 0, 0, { pickable: false, top: H.z }); if (!w.player.bag.includes('grand_manteau')) suspendre(); if (!w.player.bag.includes('chapeau')) w.addObject('chapeau', { ...H });
      w.hotspots.push({ id: 'taquet', ...P.taquet, r: 26, enabled: false }, { id: 'treuil', x: P.treuil.x, y: P.treuil.y + 6, r: 28, enabled: false, hint: true }, { id: 'corde', x: C.ax + 10, y: C.ay + 5, r: 26, enabled: false }, { id: 'manteau', x: place(CORDE.repos).x - 4, y: C.ay + 2, r: 24, enabled: false }, { id: 'lampe', x: L.x, y: L.y - 20, r: 42, enabled: false }, { id: 'valet', x: H.x, y: H.y, r: 34, enabled: false });
      soir = dessine({ frame: PIECE_SOIR, x: P.loge.baie.x0, y: P.loge.y + 1, z: P.loge.baie.z0, mur: true, alpha: 1 - eclat }); piece = dessine({ ...soir, frame: PIECE_VIDE, mur: false, alpha: 0 }); if (f.cour_lampe || f.cour === -1) { w.removePuppet('vieille'); vide = 1; }
      for (const z of AMARRES.z) amarres.push(dessine({ frame: brin(0, 0), x: P.mat.x - 3, y: P.mat.y, z, tint: [.6, .52, .56] })); amarrer(fini ? Math.PI / 2 : 0);
      if (fini) { ouvrir(); LES.forEach((_, i) => amas(i, TAS.pose)); w.unload(true); if (f.cour === 1) { elle.facing = -1; geste('rit', 99, 4); w.puppet('rentre', { ...RENTRE, anim: 'accoude' }); } }
      else {
        const e = D.x0 + (D.x1 - D.x0) / LES.length; w.setScreen('grand_drap', { ...D }); les = LES.map(([g, c], i) => { const x0 = Math.round(D.x0 + i * (e - D.x0)), x1 = Math.round(D.x0 + (i + 1) * (e - D.x0)); return dessine({ ...hang({ ...D, x0, x1: Math.min(D.x1, x1 + 3) }, g), tint: [...c] as RGB }); }); toiles = les.map(s => s.frame);
        lui = w.puppet('lui', { kind: 'fils', x: bx + OMBRE.dx, z: OMBRE.z, screenId: 'grand_drap', anim: 'fige', facing: 1, eyes: 0 });
      }
      const r0 = S.ronde0!, r1 = S.ronde1!; w.watchers.push({ id: 'ruelle', pos: { ...(point === 'start' ? r1 : r0) }, facing: -1, state: 'ronde', path: [{ ...r0, ...(point === 'start' ? { x: SEUIL.ronde } : {}) }, { ...r1 }], speed: 26, hearing: 100, heat: FLAIR, target: null, anim: 'idle', animTime: 0 });
      jouer('cour', 5); obstacles(); prises(); regarder(); w.checkpoint(point); if (!fini && f.cour_lampe && f.cour_barque) w.run(tropTard());
    },
    update(_, dt) {
      t += dt; const p = w.player, v = geant(), f = w.flags; volets(dt); assombrir(dt); venter(dt); veiller(dt); enchainer(); eclairer(dt); mouliner(dt); tirer(dt); suivre(); passe = borne(passe + (w.inEcho ? dt : -dt) * 1.1, 0, 1); if (retenue && dresse === 1) retenue.alpha = 1 - passe; obstacles(); rue.update(dt); presents(dt);
      if (!w.inEcho && musique !== 'cour') jouer('cour', 4);
      if (Math.floor(t * 20) !== Math.floor((t - dt) * 20)) { const assez = w.threshold(.8, 'confiance'); vu = occupe ? 0 : lire(); if (vu >= assez && (Math.abs(dx) < 1.5 || sansVent() >= assez)) vuA = w.time; }
      chercher(); guetter(dt); prises(); regarder(); if (peur > 0 && !w.inEcho && (peur -= dt) <= 0) { son('shutter_open', { x: 640, y: P.nord }, .35); fermer(false, .5); rue.rassure(); }
      souvenirs[0].r = tendu ? 118 : 0; souvenirs[1].r = f.cour_E1 ? 78 : 0;
      // près de sa lampe, la nôtre ne se remarque pas ; en plein soleil, aucune flamme ne chauffe
      if (sourd > 0 && !w.inEcho && (sourd -= dt) <= 0 && v && ecart(v.pos, p.pos) > 150) w.noise({ x: p.pos.x + Math.sign(v.pos.x - p.pos.x) * COURT, y: p.pos.y }, 520); // il s'arrête un peu avant : sous la cape, sans bouger, on n'est pas trouvé
      if (v && p.pos.x > SEUIL.x) v.path[0]!.x = S.ronde0!.x;
      if (v) { v.heat = occupe || sourd > 0 || (!tendu && p.pos.x > 350) ? 0 : eclat > .5 && ecart(p.pos, L) < 100 ? 62 : FLAIR; v.hearing = occupe || sourd > 0 ? 0 : 100; }
      if (!tendu && !occupe && p.pos.y < P.nord + 13 && Math.abs(p.pos.x - S.sortie!.x) < 20) sortir();
      if (bec?.libre && !tendu && !occupe && p.pos.y < 172 && p.pos.x > 560) bec.chercher(); // il le voit partir sans elle
      bec?.update(dt); coiffeur?.update(dt, !occupe && !w.inEcho);
    },
    onUse(_, id) {
      const p = w.player; if (occupe || w.inEcho || !tendu) return; // la main partie juste avant un souvenir arrive pendant : elle ne prend rien
      if (id === 'treuil') { tic = force = 0; hisse = !!w.flags.cour_barque; if (mains === 'pousse') lancer(); else if (!mains || mains === 'lache') { mains = 'va'; mainsT = 0; relache = false; } }
      else if (id === 'lampe') garder();
      else if (id === 'valet') habiller();
      else if (id === 'taquet') w.run(renverser());
      else if (id === 'manteau' && manteau) { const m = manteau; manteau = null; if (linge) efface(linge); linge = null; son('sheet_off', m.pos, .35, 1.3); w.addObject('grand_manteau', { x: m.pos.x - 3, y: C.ay + 3, z: m.pos.z }, 0, 0, { pickable: true }); w.removeObject(m.uid); }
      else if (id === 'corde') {
        const i = p.bag.indexOf('grand_manteau'); if (!manteau && i >= 0) { p.bag[i] = null; suspendre(); son('sheet_on', POULIE, .4, 1.2); return; }
        tenue = neuf = true; tenueT = 0; d0 = ecart(p.pos, POULIE); son('grip', POULIE, .6);
      }
    },
    onPick(_, o) { if (o.model === 'chapeau') coiffeur?.pris(); },
    /** Posé sur le portemanteau, le chapeau se centre et le manteau descend sur les épaules. */
    onPlace(_, o) { if (o.pos.z < 30 || ecart(o.pos, H) > 12) return; if (o.model === 'grand_manteau') { Object.assign(o.pos, { x: H.x, y: H.y, z: 0 }); o.yaw = o.flip = 0; } else if (o.model === 'chapeau') Object.assign(o.pos, H); },
    onSignal(_, at) {
      if (occupe || eclat <= 0) return; if (w.time - vuA < SOUVIENT && lui) { w.run(reunir()); return; } if (w.time - fauxA < SOUVIENT) { w.run(mentir()); return; }
      if (at.x > 180 && elle.anim !== 'leve_lampe_deux') geste('main_en_visiere', 4.4);
    },
    /** Sa vieille habitude s'entend aussi : on tourne la tête à temps pour la voir lever la lampe une deuxième fois. */
    onPuppetEvent(_, id, ev) { if (id === 'vieille' && ev === 'leve' && !occupe && !w.inEcho && w.time - leveeA > 3) { leveeA = w.time; son('lantern_raise', L, .45, .92); } },
  };
}
