/**
 * LA SALLE. Un théâtre d'ombres plein à craquer. Sur la toile, un homme attend, les bras ouverts, depuis un certain soir.
 * Vérité et solutions du lieu : docs/SPOILERS_HISTOIRE.md, épisode 4 ; docs/SOLUTIONS.md. Cotes : salle.room.ts.
 * Lui et le petit : salle.homme.ts. Le public : salle.gens.ts. La fenêtre que la salle garde : salle.conte.ts ; de combien on est loin de l'image : salle.presque.ts. Le souvenir : salle.echos.ts. Ses habits, qui font ce que fait son ombre : salle.habits.ts. Le dernier balcon : salle.loin.ts.
 */
import type { DrawSprite, Frame, ItemId, Light, MusicId, PlacedObject, Puppet, SfxId, Silence, Vec2 } from '../core/types';
import { MODELS } from '../art/models/index';
import { PAIRE } from '../art/models/portant';
import { voxelFrame } from '../art/voxsprite';
import { attache, setAnim } from '../puppets/index';
import { remonter } from '../world/remonte';
import type { Faute } from '../world/shadowscene';
import type { EchoScene, GravureAt, Level, Script, World } from './api';
import { aPortee, Bloque } from './bloque';
import { Conte } from './salle.conte';
import { CHAPEAU, CINTRES, CLOISON, CORDE, CROIX, ETOILE, FLAMMES, gonfler, RIDEAU, ROND, ROUE, roueScene, SOULEVE, SOULIERS, TOMBE, TRAPPE_OUVERTE } from './salle.dessins';
import { GRAVURE, dernierSoir } from './salle.echos';
import { Salle } from './salle.gens';
import { couche, Habits } from './salle.habits';
import { Homme, type Pas } from './salle.homme';
import { Loin, preparer, preparerFete } from './salle.loin';
import { Grandir, Presque, type Ecart, type Vue } from './salle.presque';
import { BALCON, ETOILES, FERME, HOMME, JEU, PASSAGE, SALLE, SALLE_GEO as G, TOUT, TRAPPE } from './salle.room';
import { joue, pendant, va } from './seuil.echos';

const N = G.nord, A = G.axe, PORTE: Vec2 = { x: G.porte.x, y: N + 8 }, TROU: Vec2 = { x: (G.trappe.x0 + G.trappe.x1) / 2, y: (G.trappe.y0 + G.trappe.y1) / 2 };
/** Où l'on en est du conte. Le nom est celui du point de reprise. */
const ETAPES = ['start', 'epaules', 'soir', 'fenetre', 'revient', 'deux', 'salut', 'souffle', 'fin'] as const;
const E = Object.fromEntries(ETAPES.map((n, i) => [n, i])) as Record<(typeof ETAPES)[number], number>;
/** Les sauvegardes d'avant n'ont pas ce nombre : le lieu n'était pas le même, elles y rentrent par la porte. */
const VERSION = 2;
/** Ce que ses mains montrent à chaque étape, et ce que dure une fois, s. */
const MIMES = [['retient', 1e9], ['mime_epaules', 11], ['sonne', 6], ['mime_grandit', 7.6], ['mime_revient', 10.6], ['mime_deux', 11], ['retient', 1e9], ['mime_souffle', 9], ['retient', 1e9]] as const;
/** La moitié qu'il reste à lancer, quand l'autre est debout : elle ne montre plus qu'elle. */
const RESTE = { gauche: ['mime_leve', 5.8], droite: ['mime_frappe', 5.8] } as const;
/** Le petit n'est pas là : le même que sur la petite croix, et puis sa place, vide. */
const OU = ['mime_petit', 8.6] as const;
/** La fenêtre est sur la toile, froide : c'est une autre image qu'il faut montrer. */
const FROIDE = ['mime_allume', 7.4] as const;
/** Ce qui cloche, dit avec les mêmes découpes : elle s'arrête sur l'instant qui compte. [de, à, s] dans le geste. `rapetisse` : la grande fenêtre, qu'elle repousse, un cran, deux crans. `hausse` : la lampe derrière, trop basse ; elle monte, un cran, un autre, et tout s'allume. */
const AIDES = {
  rapetisse: ['mime_grandit', [[7.2, 6.4, .6], [6.3, 6.3, 1.2], [4.3, 3.5, .7], [3.5, 3.5, .5], [3.1, 2.7, .6], [2.7, 2.7, 3], [1, .4, .5]]],
  hausse: ['mime_allume', [[2.25, 2.45, 1.3], [2.5, 2.75, .45], [2.9, 2.9, .6], [3.1, 3.35, .45], [3.4, 4.2, .9], [4.9, 4.9, 3], [5.6, 6, .5]]],
} as const; type Aide = keyof typeof AIDES;
/** L'instant de l'image à composer, s dans le geste : elle s'y arrête `TIENT` s. Une fois qu'on a tout vu, elle y va plus vite ; sauf pour la fenêtre, qu'on lit du fond de la scène. */
const IMAGE: Partial<Record<string, number>> = { mime_epaules: 8.6, mime_grandit: 4.9, mime_allume: 4.9, mime_revient: 8.4 }, TIENT = 4.5, VITE = 1.55;
const COUPLET = [0, 0, 1, 1, 2, 2, 3, 3, 3];
/** Ce qui se pose et se retrouve où on l'a laissé. */
const NOS: readonly ItemId[] = ['mannequin', 'cape_theatre', 'chapeau_plume'];
/** Ce qu'il redit tant qu'on ne lui a pas répondu. `RECLAME` : un petit, haut comme ça ? Vers la gauche, où il y a de la place : de l'autre côté, sa main tombait sur ses propres affaires. */
const RECLAME: readonly Pas[] = [['demande', 9.6, -1], ['attend', 4, 1]], DECOR: readonly Pas[] = [['cadre_fenetre', 6.2, 1], ['montre', 3.4, 1], ['montre', 3.2, 1], ['visiere', 3.6, -1]], GUETTE: readonly Pas[] = [['visiere', 4, 1], ['haut_comme_ca', 5, 1], ['attend', 4, 1]];
/** s : ce que dure sa question, une fois ; et ce qu'elle attend avant de la reprendre avec ses découpes. */
const QUESTION = 7, REPREND = 2.4;
/** Il a salué, et rien. Il tend l'oreille d'un côté, de l'autre. */
const ECOUTE = (g: boolean, d: boolean): readonly Pas[] => [['chapeau_leve', 3.4, 1], ...(g ? [] : [['oreille_gauche', 3.4] as Pas]), ...(d ? [] : [['oreille_droite', 3.4] as Pas])];
/** px : le châssis, du sol à son faîte ; et là où l'homme se tient pour dessiner sur la marque, au bout de sa canne. */
const ARCHE = 42, DESSINE = 240;
/** Le plus à l'ouest qu'il aille quand le rideau est tombé : devant lui, jamais dessous. */
const BORD = 27;
/** s à tenir une image pour que la salle y croie, dans la main ou posée ; le petit, lui, s'assoit plus vite ; s sans bouger, et l'on dit ce qui cloche ; s où l'on peut encore reprendre la lampe posée devant elle */
const CROIRE = 1, PERCHER = .8, DIRE = .9, DONNER = 1.7;
/** s : une lampe qu'on lève, un coup qu'on frappe : la moitié d'en face hésite pendant ce temps-là, et le suivant la décide, même s'il tarde. */
const HESITE = 9;
/** Où elle voudrait la lanterne : au bord du trou, au milieu ; et jusqu'où on la prend quand même, px autour de l'ouverture. */
const ICI = { x: A, y: G.trou.y0 - 12, cote: 40, nord: 30 } as const;
/** Le petit revient : à tant de px de sa croix, on le croit sur sa croix, et une partie reprise l'y laisse ; la note que son ombre fait en se remplissant, un degré après l'autre (rapports de hauteur) ; s où l'on cherche ailleurs avant qu'on nous montre sa place, et avant qu'on la remontre. */
const CHEZ_LUI = 50, GAMME = [.84, .94, 1.06, 1.26, 1.41] as const, OU_EST = .9, REDIT = 6;
/** s : tout est dit, elle attend la lanterne ; et l'on frappe à la porte. */
const FRAPPE = 5;
/** Jusqu'où il promène le petit sur ses épaules. */
const LOIN_DE_LUI = 216;
/** Où ils saluent, à la fin : juste derrière ses affaires, tournés vers la gauche, où rien ne cache rien. Son ombre à lui est enfin celle de ses habits. */
const SALUT = G.portant.x - 20;
/** s : la fenêtre posée trop tôt y est toujours, on le lui redit. */
const REDIRE = 10;
/** px autour de ses affaires où l'on peut rapporter ce qui a roulé */
const RENDRE = 34;
/** px/s : son pas de tous les jours, quand il va loin tout seul */
const PAS = 78;
/** s : ce que les deux chapeaux mettent à toucher terre, quand il n'y a plus personne dessous ; et le silence, ensuite. */
const CHOIR = 1.45, SILENCE = 2.4;
/** s entre deux rougeoiements de sa mèche éteinte. */
const COUVE = 2.8;
/** px : on passe si près du portant qu'on le bouscule. */
const FROLE = 25;
/** px : le petit, à côté de son pantin, le temps d'un signe. */
const COTE = 27;
/** Dans son geste, l'instant où il n'y a plus que des habits. */
const TOMBER = 5.4;
const borne = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v)), loin = (a: Vec2, b: Vec2) => Math.hypot(a.x - b.x, a.y - b.y), lisse = (k: number) => k * k * (3 - 2 * k);

export default function salle(): Level {
  const room = { ...SALLE, solids: [...SALLE.solids] }, echoes: EchoScene[] = [], /** elle n'est au mur qu'à l'heure de son souvenir : muette, elle mentait */ gravures: GravureAt[] = [];
  let w!: World, gens!: Salle, conte!: Conte, homme: Homme | null = null, elle: Puppet | null = null, mach: Puppet | null = null, balcon: Loin | null = null, reflet!: Light, chandelle!: Light, jour!: Light, /** ce que les gens éclairent eux-mêmes */ leur!: Light, /** 0..1 : la cloison tombée, jusqu'où leur lumière a passé vers la droite */ passe = 0, t = 0, musique = '';
  let etape = 0, /** une scène se joue ; rien ne se juge */ occupe = false, /** et le héros ne bouge pas */ fige = false, tenu = 0, manque = 0, donne = 0, present = 1;
  let affaires!: PlacedObject, habits!: Habits, /** ce qui roule */ roule: DrawSprite | null = null;
  let mime = { nom: '' as string, t: 0, /** tour où l'image a été tenue, et ce qu'il en reste, s */ tenue: 0, garde: 0 }, /** ce qu'elle a déjà joué en entier */ connus = new Set<string>(), /** ce qui cloche, quand ce n'est pas l'image qu'elle montre d'habitude */ aide: Aide | null = null, tourne = -9, /** 0..1, voir traverser */ vitre = 0, /** il est au bord de son trou */ pres = false, reaction = 0, petite!: DrawSprite, presque!: Presque, /** ce qui cloche dans ce qu'on compose, depuis quand on n'y touche plus, et si on l'a dit */ faute: Faute | 'basse' | null = null, fauteT = 0, dite = false, /** 1 → 0 : la marque appelle */ appel = 0, /** l'homme marche vers la marque */ vient = false, /** une lampe à pied est dans la main */ prise = false, /** ce que la salle croyait la dernière fois qu'on l'a entendue, et quand */ cru = 0, soupir = -9;
  let bloque!: Bloque, volant!: DrawSprite, corde!: DrawSprite, joints!: DrawSprite, /** 1 → 0 : le treuil et la trappe tirent l'un sur l'autre */ secousse = 0, grince = -9, tour = .12, pousse = 0, refuse = -9;
  let /** toute la salle est peinte pour les bravos */ prets = false, voile = false, /** depuis quand elle attend la lanterne, s */ calme = 0, /** ils suivent notre lampe qui s'en va */ suivent = false;
  let /** quand chaque moitié a hésité, s */ essais = { gauche: -99, droite: -99 }, leve = false, vue = 0, /** ce qu'on a composé avant l'heure, et si on l'a dit */ avance = 0, attends = -99, dits = 0, rond!: DrawSprite, lueur!: Light, rue!: Light, /** sa petite croix, quand on la montre : 1 → 0 */ braise!: Light, craie!: Light, trait!: DrawSprite, place = 0, /** ce que l'ombre du petit remplit, son dernier degré, ce qui cloche et depuis quand */ grandir = new Grandir(), degre = 0, haut = 0, ecart: Ecart | null = null, egare = 0, /** 0..1 : le rond tracé ; 1 → 0 : il appelle */ trace = 0, appelle = 0, ailleurs = 0, /** ce que ceux qui hésitent éclairent autour d'eux : où, combien */ osent = { x: 0, k: 0 };
  let /** quand il l'a posée */ demande = -99, /** le petit est sorti du sac : il l'a vu ; et depuis combien de temps ce n'est plus vrai, s */ vu = false, perdu = 0, tinte = 0, /** il a perdu l'équilibre avec ses affaires, une fois */ frole = false;
  let gauche = false, droite = false, coups: { at: number; n: number } | null = null, attente = 0, debut = 0, frappe = false;
  let ferme = false, arme = false, etait = false, cloche = -9, /** 0..1, de combien la corde a tiré les battants */ hisse = 0, rideau: DrawSprite | null = null, trappe: DrawSprite | null = null, pans: DrawSprite[] = [], ciel: DrawSprite[] = [], nuit = 0, /** revenue des coulisses, notre flamme tient un instant */ veille = 0;

  const son = (id: SfxId, at: Vec2, gain = 1, rate = 1, delay = 0) => { w.audio.sfx(id, { x: at.x, y: at.y, gain, rate, ...(delay ? { delay } : {}) }); };
  const jouer = (id: MusicId, fondu: number) => { if (musique !== id) { musique = id; w.audio.music(id, fondu); } };
  /** La vue monte à la toile ; elle garde toute la scène, et le héros reste libre. */ const regarder = (oui: boolean) => { w.camera.focus = oui ? { x: A, y: N + 20 } : null; };
  const tenir = () => { const p = w.player; occupe = fige = p.frozen = true; p.vel.x = p.vel.y = 0; }, rendre = () => { const p = w.player; p.anim = null; p.animSpeed = 1; occupe = fige = p.frozen = false; };
  const point = (id: string) => w.hotspots.find(h => h.id === id)!;
  function* aller(to: Vec2, vite = 52): Script { const p = w.player, d = loin(p.pos, to), de = { ...p.pos }; if (d < 2) return; p.facing = Math.abs(to.x - de.x) > Math.abs(to.y - de.y) ? (to.x > de.x ? 'e' : 'w') : to.y > de.y ? 's' : 'n'; p.anim = 'walk'; yield* pendant(d / vite, k => { p.pos.x = de.x + (to.x - de.x) * k; p.pos.y = de.y + (to.y - de.y) * k; }); p.anim = null; }

  // ───── ce qu'il y a sur scène ─────
  const objet = (id: string) => w.objects.find(o => o.model === id), ici = (id: ItemId) => w.player.bag.includes(id) || !!objet(id);
  /** Où chaque chose est restée, pour une partie reprise ou un aller-retour dans les coulisses. */
  function ranger() {
    for (const id of NOS) { const o = objet(id); if (o) w.flags['sl_' + id] = Math.round(o.pos.x) + 1000 * Math.round(o.pos.y) + 1e6 * o.yaw + 1e8 * o.flip; else delete w.flags['sl_' + id]; }
    const l = w.lamps[0]!; w.flags.sl_rampe = l.carried ? 0 : Math.round(l.pos.x) + 1000 * Math.round(l.pos.y) + 1e6 * l.notch; w.flags.sl_etape = etape; w.flags.sl_v = VERSION;
  }
  function remettre() {
    const f = w.flags, chez: Partial<Record<ItemId, Vec2>> = { cape_theatre: G.arche }, bois = etape >= E.deux;
    // le petit a retrouvé le sien : on ne les sépare plus
    if (bois) w.player.bag.forEach((b, i) => { if (b === 'mannequin') w.player.bag[i] = null; });
    for (const id of NOS) {
      if (w.player.bag.includes(id) || id === 'cape_theatre' && (etape > E.fenetre || f.sl_fen !== undefined)) continue; const v = f['sl_' + id]; if (id === 'mannequin' && bois) { const p = v ? { x: v % 1000, y: Math.floor(v / 1000) % 1000 } : G.croix; w.addObject(id, { ...(loin(p, G.croix) <= CHEZ_LUI ? p : G.croix), z: 0 }, 0, 0, { pickable: false }); continue; }
      if (id === 'chapeau_plume') { if (etape < E.souffle) continue; if (f.acteur === 1) { coiffer(); continue; } }
      const p = v ? { x: v % 1000, y: Math.floor(v / 1000) % 1000 } : id === 'chapeau_plume' ? G.chapeau : chez[id]; if (p) w.addObject(id, { x: p.x, y: p.y, z: 0 }, v ? Math.floor(v / 1e6) % 100 : 0, v ? (Math.floor(v / 1e8) % 10) as 0 : 0);
    }
    const v = f.sl_rampe, s = G.sienne; w.lamps.push({ id: 'rampe', pos: v ? { x: v % 1000, y: Math.floor(v / 1000) % 1000, z: 0 } : { ...s, z: 0 }, carried: false, color: [1, .66, .4], intensity: .62, radius: 190, lit: etape > E.start && f.salle !== 1, notch: v ? (Math.floor(v / 1e6) % 10) as 0 | 1 | 2 : 0 });
    if (etape < E.souffle) { affaires = w.addObject('porte_habit', { ...G.portant, z: 0 }); couche(); } else tomberHabits(); /* son ombre reste par terre : sur la toile, c'est lui qu'on voit */ affaires.auSol = true;
  }
  /** Ses affaires, par terre, une manche autour du petit de bois ; ses souliers, bien droits, là où il se tenait. */
  function tomberHabits() { const p = objet('mannequin')?.pos ?? { ...G.croix, z: 0 }; affaires = w.addObject('habits_tombes', { x: p.x, y: p.y - 1, z: 0 }); souliers(); }
  function souliers() { if (!objet('souliers')) Object.assign(w.addObject('souliers', { x: G.portant.x - PAIRE, y: G.portant.y, z: 0 }), { auSol: true, image: SOULIERS }); }
  /** Le chapeau, revenu sur la veste. */
  const veste = (): Vec2 => { const p = objet('mannequin')?.pos ?? G.croix; return { x: p.x - 21, y: p.y + 3 }; };
  function coiffer() { w.addObject('chapeau_plume', { ...veste(), z: 0 }, 0, 0, { pickable: false }); }
  function avancer(n: number) { etape = n; arme = etait = dite = false; tenu = cru = fauteT = 0; aide = faute = null; mime.nom = ''; presque.oublier(); if (n < E.fin) gens.agitation = .4; w.audio.musicPart?.(COUPLET[n]!); souvenirs(); ranger(); w.checkpoint(ETAPES[n]!); attendre(); if (echoes[0] && t - cloche < 5) { cloche = -9; w.playEcho(echoes[0]); } }
  /** Ce que fait l'homme tant qu'on n'a rien fait. */
  function attendre() {
    const h = homme; if (!h) return; h.p.lookAt = undefined;
    if (etape === E.start) h.geste('bras_ouverts', -1, 9); else if (etape === E.epaules) { if (vu) h.geste('genou', 1); else { demande = t; h.attend(RECLAME); } }
    else if (etape === E.soir) { if (h.p.anim !== 'bras_ouverts') h.geste('bras_ouverts', -1, 9); } else if (etape === E.fenetre) { if (conte.fenetre) h.attend(froide()); else if (Math.abs(h.p.x - DESSINE) > 4) w.run(venir()); else h.attend(DECOR); } else if (etape === E.revient) h.attend(GUETTE); else if (etape === E.deux) { /* il finit d'abord de le reposer */ const pose = h.p.anim === 'repose_saut'; h.deux(); h.attend([...(pose ? [['repose_saut', .9, h.p.facing] as Pas] : []), ...ECOUTE(gauche, droite)], pose ? 1 : 0); }
  }
  /** Il se relève et va devant la marque pâle : c'est là qu'il dessine, et nulle part ailleurs. */
  function* venir(): Script { const h = homme!, oui = () => homme === h && etape === E.fenetre && !occupe && !conte.fenetre; vient = true; yield .8; if (oui()) { h.geste('se_releve', -1); yield 2.7; } if (oui()) yield* h.va(DESSINE); else h.p.x = Math.round(h.p.x); vient = false; if (oui()) h.attend(DECOR); }
  /** Elle est là, et personne n'y a mis de lumière. Il regarde dedans, il fait non, il montre sa lampe. */
  const cote = (x: number): 1 | -1 => (x > homme!.p.x ? 1 : -1), froide = (): readonly Pas[] => [['visiere', 2.4, 1], ['attend', 1.7, 1], ['montre', 3.6, cote(w.lamps[0]!.pos.x)], ['attend', 2.2, 1]];
  /** Ce qu'il montre d'abord : la marque. Puis, tant que personne n'y a touché, le décor qui attend dans le noir, au bord droit. */
  let montres = 0, doigt = 9, /** ce qu'il regarde malgré tout le reste */ regard: { x: number; z: number } | null = null, /** 1 → 0 : la mèche de sa lampe rougeoie plus fort */ ravive = 0;
  /** Ce qu'il a sous les yeux : le petit qu'on approche, sa lampe, la petite croix vide. */
  function yeux() {
    const h = homme; if (!h || occupe) return; if (regard) { h.p.lookAt = regard; return; } const q = presque.petit, l = w.lamps[0]!, a = h.p.anim, F = G.marque, vitres = { x: F.x, z: F.z + F.h / 2 }, froid = !!conte.fenetre, c = objet('cape_theatre'); if (a === 'montre') { if (h.p.animTime < doigt) montres++; doigt = h.p.animTime; } else { doigt = 9; montres = 0; }
    h.p.lookAt = etape === E.epaules && q ? { x: q.x, z: q.z + q.h * .6 } : etape !== E.fenetre ? (etape === E.revient ? { x: G.croix.x, z: a === 'visiere' ? 24 : 2 } : undefined) : a === 'montre' ? (froid && faute !== 'basse' ? { x: l.pos.x, z: borne(60 - l.pos.y + N, 2, 40) } : !froid && montres === 2 && c && c.pos.x > G.toile.x1 ? { x: c.pos.x, z: 4 } : vitres) : a === 'visiere' && froid ? vitres : /* non, de la tête */ a === 'attend' && froid && h.p.animTime < 1.7 ? { x: h.p.x + (Math.sin(h.p.animTime * 11) > 0 ? 60 : -60), z: 60 } : undefined;
  }

  // ───── les côtés ─────
  /** Le rideau de l'ouest ne tombe que lorsque le petit est de ce côté-ci : tant qu'on l'a oublié, on peut retourner le chercher. Quand il n'y a plus personne, il se relève. */
  function ouest(dt: number) {
    const plein = etape >= E.epaules && etape < E.fin && ici('mannequin'); if (plein !== ferme) { ferme = plein; const i = room.solids.indexOf(FERME); if (plein && i < 0) { w.room.solids.push(FERME); room.solids = w.room.solids; } else if (!plein) w.room.solids.splice(w.room.solids.indexOf(FERME), 1); if (t > 1) son(plein ? 'curtain_fall' : 'curtain_rise', { x: 8, y: N + 70 }); }
    const k = rideau!.z! / 150; rideau!.z = borne(rideau!.z! + (ferme ? -190 : 120) * dt, 0, 150); rideau!.alpha = k > .98 ? 0 : 1; rideau!.x = t - refuse < .6 ? Math.round(1.6 * Math.abs(Math.sin((t - refuse) * 11))) : 0; jour.intensity = .95 * k * (1 - .8 * nuit);
    const p = w.player, face = p.pos.y > PASSAGE.y0 && p.pos.y < PASSAGE.y1, ouestVoulu = !occupe && !w.inEcho && face && p.facing === 'w' && w.input.move.x < -.3;
    // tombé, il ne cache jamais celui qui est dessous
    if (ferme && p.pos.x < BORD) p.pos.x = Math.min(BORD, p.pos.x + 90 * dt);
    // il ne part ni sans sa lanterne, ni au milieu du conte : le velours cède d'un doigt, et il se retourne vers ce qui le retient
    pousse = ouestVoulu && (ferme ? p.pos.x < BORD + 2 : p.pos.x < PASSAGE.x + 4 && !w.lantern.carried) ? pousse + dt : 0; if (pousse > .22 && t - refuse > 1.2) { pousse = 0; w.run(rester()); return; }
    if (ouestVoulu && !ferme && w.lantern.carried && p.pos.x < PASSAGE.x) { occupe = true; const c = p.bag.indexOf('chapeau_plume'); if (c >= 0) { p.bag[c] = null; w.addObject('chapeau_plume', { x: BORD + 14, y: p.pos.y, z: 0 }); } /* il ne quitte pas la scène */ ranger(); w.goto('coulisses', 'retour'); }
    if (p.pos.x < PASSAGE.x + 2 && !(face && !ferme && w.lantern.carried)) p.pos.x = PASSAGE.x + 2;
  }
  /** La mèche qu'on vient de souffler : le point rouge respire, et il en monte un peu de fumée claire. Il ne manque qu'une flamme. */
  function couver(dt: number) { const l = w.lamps[0]!, n = Math.floor(t / COUVE); ravive = Math.max(0, ravive - dt / 3); if (l.lit || l.carried || etape !== E.start) { braise.intensity = 0; return; } const k = t / COUVE - n; braise.pos.x = l.pos.x; braise.pos.y = l.pos.y + 6; braise.radius = 34 + 40 * Math.min(1, ravive * 2); braise.intensity = Math.max(.8 * Math.sin(Math.PI * Math.min(1, k * 2.4)) ** 2, ravive ? 1.7 * Math.min(1, ravive * 2) * (.75 + .25 * Math.sin(t * 7)) : 0); if (n !== Math.floor((t - dt) / COUVE) || ravive && Math.floor(t * 3) !== Math.floor((t - dt) * 3)) w.burst('pale', { x: l.pos.x, y: l.pos.y, z: 21 }, 3); }
  function* rester(): Script {
    const p = w.player, l = w.lantern, oubli = !l.carried; tenir(); refuse = t; if (ferme) son('cape', { x: 8, y: p.pos.y }, .7, .8);
    if (oubli) { yield* rappeler(); yield* aller({ x: BORD + 12, y: p.pos.y }, 46); refuse = t; rendre(); return; }
    p.anim = 'refuse'; yield .5; p.anim = null; yield 0; yield* aller({ x: BORD + 12, y: p.pos.y }, 46); p.facing = 'e'; w.camera.focus = { x: A, y: N + 20 }; yield 1; w.camera.focus = null; refuse = t; rendre();
  }
  /** Il ne part pas sans elle. Il s'arrête, il tourne la tête, et là-bas sa lanterne l'appelle : deux battements de lumière, l'anse qui grince. */
  function* rappeler(): Script {
    const p = w.player, l = w.lantern, d = { x: l.pos.x - p.pos.x, y: l.pos.y - p.pos.y }; p.anim = null; yield 0; p.facing = Math.abs(d.x) > Math.abs(d.y) * .8 ? (d.x > 0 ? 'e' : 'w') : d.y > 0 ? 's' : 'n'; yield .35; w.camera.focus = { x: l.pos.x, y: Math.max(N + 20, l.pos.y - 20) };
    const q: Light = { id: 'appel', pos: { x: l.pos.x, y: l.pos.y + 4, z: 14 }, radius: 74, color: l.lit ? [1, .8, .46] : /* éteinte : ce n'est que son verre, dans la nuit */ [.6, .72, 1], intensity: 0, flicker: 0, castsShadow: false }; w.lights.push(q); for (const g of [1, .8]) { son('lantern_swing', l.pos, .9 * g, 1.1); if (l.lit) son('lantern_light', l.pos, .4 * g, 1.2, .05); yield* pendant(.7, k => { q.intensity = 1.25 * g * Math.sin(Math.PI * k) ** 1.5; }); }
    w.lights = w.lights.filter(o => o !== q); p.anim = 'refuse'; yield .6; p.anim = null; w.camera.focus = null;
  }
  /** Les battants lâchent et pendent dessous. Ce qui était posé dessus glisse à côté, et lui se recule. `vite` : la partie reprend, c'est déjà fait. */
  function ouvrirTrappe(vite = false) {
    if (trappe) return; point('treuil').enabled = point('battants').enabled = false; trappe = { frame: vite ? TRAPPE_OUVERTE : TOMBE[0]!, x: G.trappe.x0, y: G.trappe.y0 - .5, z: 0, mur: true }; w.extraSprites.push(trappe);
    const sur = (q: Vec2, m: number) => q.x > G.trappe.x0 - m && q.x < G.trappe.x1 + m && q.y > G.trappe.y0 - m, p = w.player.pos;
    const l = [...w.objects.filter(q => (NOS as readonly string[]).includes(q.model)), ...w.lamps.filter(q => !q.carried), ...(w.lantern.carried ? [] : [w.lantern])].filter(o => sur(o.pos, 5)).map((o, n) => ({ o, de: { ...o.pos }, a: { x: G.trappe.x1 + 20 + 18 * (n % 4), y: N + 96 + 14 * (n >> 2) } }));
    const glisse = (k: number) => { for (const { o, de, a } of l) { o.pos.x = de.x + (a.x - de.x) * k; o.pos.y = de.y + (a.y - de.y) * k; } }, creuse = () => { w.room.solids.push(TRAPPE); point('trappe').enabled = true; }; if (vite) { glisse(1); creuse(); return; }
    w.run((function* (): Script { yield* pendant(.42, k => { glisse(1 - (1 - k) ** 2); trappe!.frame = TOMBE[Math.floor(k * TOMBE.length)] ?? TRAPPE_OUVERTE; }); creuse(); })());
    if (sur(p, 7)) w.run((function* (): Script { const avant = w.player.frozen; w.player.frozen = true; yield* aller({ x: G.trappe.x1 + 14, y: p.y }, 120); w.player.frozen = avant; })());
  }

  // ───── avant l'heure ─────
  /** Le treuil et la trappe se tiennent par la corde : on force sur l'un, l'autre tressaille. Un cran, et tout revient ; elle, dans son trou, fait non. */
  function* forcer(id: 'treuil' | 'battants'): Script {
    const roue = id === 'treuil', p = w.player.pos, dx = TROU.x - p.x, dy = TROU.y - p.y;
    yield* bloque.forcer(roue ? 'push_rotate' : 'pick', roue ? 'n' : Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'e' : 'w') : dy > 0 ? 's' : 'n', () => {
      secousse = 1; w.burst('dust', { ...TROU, z: 2 }, 4); reagit('non'); if (t - grince > 2) { grince = t; son('chain', { x: G.treuil.x, y: N + 12 }, .45, 1.2); w.audio.sfx('door_push', { ...TROU, gain: .5, takes: [2, 3] }); }
    }, roue ? { x: G.treuil.x, y: N + 14 } : null, () => !fige);
  }
  /** La corde se tend, les battants se soulèvent et tremblent, tenus ; puis tout retombe, et la corde vibre encore. */
  function tirer(dt: number) {
    const av = 1 - secousse; secousse = Math.max(0, secousse - dt / 1.5); const k = 1 - secousse, cran = !secousse ? 0 : k < .1 ? k / .1 : k < .56 ? .86 + .14 * Math.sin(t * 46) : k < .64 ? (.64 - k) / .08 : 0; volant.frame = roueScene(tour - .11 * cran);
    corde.alpha = !trappe && (secousse > .04 || hisse) ? 1 : 0; corde.frame = CORDE[hisse || k < .6 ? 3 : Math.floor(t * 22) % 3]!; const n = Math.round(Math.max(cran, hisse) * 3); joints.alpha = !trappe && n > 0 ? 1 : 0; if (n) joints.frame = SOULEVE[n - 1]!;
    if (!trappe && secousse && av < .62 && k >= .62) { son('knock', TROU, .34, .62); for (const x of [G.trappe.x0 + 6, TROU.x, G.trappe.x1 - 6]) w.burst('dust', { x, y: G.trappe.y1 - 2, z: 2 }, 3); }
  }

  // ───── celle du trou ─────
  const geste = (p: Puppet, nom: string) => { p.allure = 1; joue(p, nom); }, neuf = (nom: string) => ({ nom, t: 0, tenue: 0, garde: 0 });
  /** Elle montre, elle attend, elle montre encore. Qu'on s'approche ou qu'on sonne, elle recommence. Quand il se passe quelque chose, elle lâche tout pour regarder. */
  function montrer(dt: number) {
    const p = elle; if (!p) return; const l = /* rien ne commence sans sa lampe : c'est elle qu'elle regarde */ etape === E.start ? w.lamps[0]!.pos : w.lantern.carried ? w.player.pos : w.lantern.pos; p.lookAt = { x: l.x, z: borne(G.trou.y1 - l.y, 8, 60) };
    const f = attache(p, 'flamme'); petite.alpha = borne((petite.alpha ?? 0) + (f ? dt : -dt) / .14, 0, p.alpha); if (f) { petite.frame = FLAMMES[p.anim === 'mime_revient' ? 'petite' : 'grande'][Math.floor(t * 7) % 3]!; petite.x = Math.round(f.x); petite.z = Math.round(f.z); }
    const h = w.player.pos, la = Math.abs(h.x - A) < G.trou.x1 - A + 30 && h.y > G.trou.y0 - 42, approche = la && !pres; pres = la;
    if (reaction > 0) { reaction -= dt; if (reaction > 0) return; mime.nom = ''; } if (occupe || w.inEcho || /* chacun son tour : d'abord lui */ !vu && t - demande < REPREND) { if (p.anim !== 'retient' && p.anim !== 'souffle' && p.anim !== 'soulagee') geste(p, 'retient'); return; }
    if (aide) { film(p, aide, dt); return; } const [veut, dure] = deplace() ? MIMES[E.start]! : etape === E.epaules && !vu ? OU : etape === E.fenetre && conte.fenetre ? FROIDE : etape === E.deux && gauche ? RESTE.droite : etape === E.deux && droite ? RESTE.gauche : MIMES[etape]!; if (mime.nom !== veut) { mime = neuf(veut); geste(p, veut); return; }
    // de près, elle ne s'arrête plus ; et jamais au milieu d'une phrase
    mime.t += dt; if (p.anim === 'retient' || p.anim === 'souffle_texte') { if (veut !== 'retient' && (approche || mime.t > (pres ? 1.2 : p.anim === 'retient' ? 3 : 4.1))) remontrer(); return; }
    const cle = IMAGE[veut], T = cle === undefined ? mime.t : p.animTime, tour = Math.floor(T / dure), k = T % dure; if (cle !== undefined && mime.tenue <= tour && k >= cle) { mime.tenue = tour + 1; mime.garde = TIENT; }
    mime.garde -= dt; p.allure = mime.garde > 0 ? 0 : connus.has(veut) && etape !== E.fenetre ? VITE : 1; if (k > dure - .3) { connus.add(veut); if (veut === 'sonne' || tour >= 1 && !pres) { geste(p, homme && etape < E.deux ? 'souffle_texte' : 'retient'); mime.t = 0; } }
  }
  /** Un geste qu'elle parcourt à la main : elle s'arrête où il faut, elle revient en arrière. */
  function film(p: Puppet, a: Aide, dt: number) {
    const [anim, pas] = AIDES[a]; if (mime.nom !== a) { mime = neuf(a); geste(p, anim); } const T = pas.reduce((q, l) => q + l[2], 0), av = p.animTime; mime.t += dt; let u = mime.t % T; p.allure = 0;
    for (const [de, vers, s] of pas) { if (u <= s) { const v = p.animTime = de + (vers - de) * lisse(u / s); /* le mât s'entend, les deux premières fois */ if (a === 'hausse' && mime.t < 2 * T && [2.6, 3.2].some(c => av < c && v >= c)) w.audio.sfx('item_rotate', { x: A + 20, y: G.trou.y1, of: 'lampe_rampe', gain: .35, rate: v < 3 ? .9 : 1.02 }); return; } u -= s; }
  }
  /** Depuis le début. */
  function remontrer() { if (aide) { mime.nom = ''; return; } const veut = mime.nom || MIMES[etape]![0]; if (!elle || occupe || reaction > 0 || elle.anim === veut && mime.t < 1.2) return; elle.allure = 1; setAnim(elle, veut, { depuis: 0, relance: true }); mime = neuf(veut); }
  function reagit(anim: 'oui' | 'non' | 'ici') { if (!elle || reaction > 0) return; geste(elle, anim); reaction = anim === 'ici' ? 3 : 1.9; }

  // ───── les tableaux ─────
  /** Une fois, en passant : on bouscule le portant, il se balance ; et sur la toile, l'homme perd l'équilibre avec lui et rattrape son chapeau. */
  function froler() {
    const p = w.player, h = homme; if (frole || !h || occupe || etape < E.epaules || etape > E.revient || loin(p.pos, G.portant) > FROLE || Math.hypot(p.vel.x, p.vel.y) < 12 || Math.abs(h.p.x - HOMME.x) > 6 || !['demande', 'attend', 'visiere', 'haut_comme_ca'].includes(h.p.anim)) return;
    frole = true; h.geste('vacille'); w.run(habits.balancer(h.p.facing)); son('cape', G.portant, .6, 1.1); w.run((function* (): Script { yield 2; if (homme === h && !occupe && h.p.anim === 'vacille') attendre(); })());
  }
  /** Sa lampe se rallume. Ses bras retombent, tout raides ; on l'appelle ; il n'y croit pas ; il soulève son chapeau à une salle qui ne dit rien. Et puis il demande. */
  function* reveil(): Script {
    const h = homme!; w.audio.loop('foule', 'crowd', null); gens.regarder(); avancer(E.epaules); vu = false; occupe = true; regarder(true); h.geste('se_releve', -1); yield 2.8; h.geste('chapeau_leve', 1); gens.agitation = 0; yield 2.2; gens.tousse(gens.gens.find(p => p.s.cote > 0 && p.s.rang === 2 && !p.petite)!, .5); yield .5;
    gens.agitation = .4; regarder(false); occupe = false; attendre();
  }
  /** Tant que le petit est au fond du sac, il ne le voit pas, et il le demande : on n'entend qu'un grelot. Dès qu'on le tient, ou qu'on le pose, tout son corps se redresse, et il met un genou à terre. */
  function chercher(dt: number) {
    const p = w.player, sorti = !!(w as World & { objectInHand?: unknown }).objectInHand && p.bag[p.slot] === 'mannequin', la = !!objet('mannequin') || sorti; if (la) perdu = 0; else perdu += dt; if (vu ? la || perdu < 2.5 : !la || t - demande < QUESTION && !objet('mannequin')) return; vu = la; mime.nom = '';
    if (!la) { attendre(); return; } son('grelot', w.player.pos, .8); gens.tous('penche', p => p.q * .4); homme!.attend([['s_etonne', 1.2, 1], ['genou', 0, 1]], 1);
  }
  function* croire(): Script { son('belief_lock', { x: A, y: N }, .8); w.audio.sfx('gasp', { x: A, y: G.sud + 40, gain: .7, rate: 1.05 }); gens.tous('penche', p => p.q * .25); reagit('oui'); yield 1.2; }
  /** Il est sur ses épaules. L'homme se lève, le petit vit, la salle rit. Et puis il saute à terre, et il court, et on ne le voit plus. */
  function* vivre(q: { x: number; z: number; h: number }): Script {
    occupe = true; regarder(true); const h = homme!; conte.prendre('mannequin'); h.naitre(q.x, q.z, q.h / 35, 'sur_epaules', 1); h.ensemble('epaules', 1); h.petit!.animTime = 2.4; h.p.lookAt = undefined; const S = h.petit!.scale; w.run(pendant(.8, k => { if (h.petit) h.petit.scale = S + (HOMME.petit - S) * k; }));
    son('grelot', { x: q.x, y: N }); w.audio.sfx('air_conte', { x: A, y: N, gain: .8 }); yield* croire(); son('child_laugh', { x: h.p.x, y: N }, .6, 1.05); yield .2; gens.tous('droit', p => p.q * 1.4);
    // de là-haut, déjà : merci, vous
    h.ensemble('merci_epaules', 1); w.run(eclat(1.5)); son('grelot', { x: h.p.x, y: N }, .7); yield 1.6;
    // toute la largeur de la toile, pour le plaisir : c'est de là-bas que le petit repartira
    h.ensemble('epaules_marche', 1); w.run((function* (): Script { yield 1.5; son('child_laugh', { x: h.p.x, y: N }, .5, 1.12); son('grelot', { x: h.p.x, y: N }, .8); })()); yield* h.va(LOIN_DE_LUI, 'epaules_marche');
    h.ensemble('pose_a_terre', -1); yield 1.7; son('grelot', { x: h.p.x, y: N }, .9); yield .3;
    // de moins en moins fort, de plus en plus loin, du côté des coulisses
    const x1 = G.toile.x0 + 7; let la = false; w.run((function* (): Script { yield .8; h.geste('visiere', -1); yield 1; /* il le cherche, il va après lui ; à sa place, il n'y a plus personne */ yield* h.va(HOMME.x); la = true; })()); yield* h.fuir(x1, (u, x) => { w.audio.sfx('grelot', { x, y: N, gain: .9 * (1 - u) ** 1.3 + .05, takes: [5, 6] }); }); w.audio.sfx('grelot', { x: x1 - 60, y: N, gain: .2, takes: [7] });
    // il cherche encore ; et puis il ouvre les bras
    yield () => la; h.geste('visiere', -1); yield 1.1; h.geste('bras_ouverts', -1); gens.tous('droit', p => p.q); yield 1.6; regarder(false); occupe = false; avancer(E.soir);
  }
  /** Son ombre est à sa place : l'encre prend, et la fenêtre reste. Elle se finit toute seule, volets ouverts ; mais il n'y a personne dedans, et il y fait noir. */
  function* encrer(v: Vue): Script {
    occupe = true; aide = null; regarder(true); const h = homme!; h.p.lookAt = undefined; conte.garderFenetre(v, v.lampe); presque.noter(); w.flags.sl_fen = G.marque.x; if (!vient) h.geste('attend', 1); w.run(pendant(.5, k => { conte.marque = Math.min(conte.marque, 1 - k); })); yield* croire(); w.run(monter()); yield* conte.finir(() => { son('door_open', { x: G.marque.x, y: N }, .3, 1.5); }); gens.tous('droit', p => p.q); yield () => !vient; yield .3;
    regarder(false); occupe = false; tenu = cru = 0; faute = null; mime.nom = ''; ranger(); w.checkpoint('fenetre'); attendre();
  }
  /** Le châssis a servi. Deux cordes descendent, la roue tourne, et il remonte aux cintres : la place est libre devant la fenêtre. */
  function* monter(): Script {
    const o = objet('cape_theatre'); if (!o) return; const c: DrawSprite = { frame: CINTRES, x: o.pos.x, y: o.pos.y + .2, z: 200, alpha: 1 }, haut = o.flip === 0 ? ARCHE - 4 : 26; w.extraSprites.push(c); son('chain', { x: G.treuil.x, y: N + 12 }, .35, 1.2); yield* pendant(.45, k => { c.z = 200 - (200 - haut) * k * (2 - k); }); son('item_take', o.pos, .5, .9); yield .12;
    const s: DrawSprite = { frame: voxelFrame(MODELS.cape_theatre, o.yaw, o.flip), x: Math.round(o.pos.x), y: o.pos.y, z: 0, alpha: 1 }; w.removeObject(o.uid); w.extraSprites.push(s); w.burst('dust', { ...o.pos, z: 1 }, 6); son('wheel', { x: G.treuil.x, y: N + 4 }, .5, 1.15);
    yield* pendant(1.7, k => { s.z = Math.round(230 * k * k * (1.6 - .6 * k)); c.z = haut + s.z!; tour = .12 - 2 * k; }); tour = .12; w.extraSprites = w.extraSprites.filter(q => q !== s && q !== c);
  }
  /** Une flamme dans les carreaux : ils se réchauffent, la petite lampe prend. Il la salue, bien droit, et il regarde du côté d'où l'on viendra. */
  function* eclairer(): Script {
    occupe = true; aide = null; regarder(true); const h = homme!; h.p.lookAt = undefined; h.geste('attend', 1); const c = conte.chaud; w.run(pendant(.5, k => { conte.chaud = c + (1 - c) * k; })); son('lantern_light', { x: G.marque.x, y: N }, .7, .9); yield* croire(); gens.tous('droit', p => p.q);
    h.geste('chapeau_leve', 1); yield 2.6; h.geste('visiere', -1); yield 1.8; regarder(false); occupe = false; avancer(E.revient); w.run(revenir());
  }
  /** Il se relève et revient devant ses affaires. À côté, la petite croix est vide. */
  function* revenir(): Script { const h = homme!; const o = objet('mannequin'); conte.rendre('mannequin'); if (o) { o.auSol = true; w.run(remonter([o], .9, 1, 110)); } yield 1; if (occupe) return; yield* h.va(HOMME.x); if (etape === E.revient && !occupe) h.attend(GUETTE); }
  /** On le lui ramène. */
  function* rentrer(m: { x: number; z: number; h: number }): Script {
    occupe = true; regarder(true); const h = homme!, p = h.p; h.p.lookAt = undefined; conte.prendre('mannequin'); lacher(); fixer(); const cap: 1 | -1 = m.x >= p.x ? 1 : -1, e = h.naitre(m.x, m.z, m.h / 35, 'debout', -cap as 1 | -1); son('belief_lock', { x: e.x, y: N }, .8); son('grelot', { x: e.x, y: N }); gens.tous('penche', q => q.q * .3); h.geste('bras_ouverts', cap); yield .7;
    yield* h.sauter(); son('grelot', { x: e.x, y: N }, .9); yield .35; if (Math.abs(p.x - HOMME.x) > 2) { yield* h.va(HOMME.x); h.geste('bras_ouverts', cap); }
    // il court, et l'homme vient à lui, vers la lampe : leurs ombres grandissent ensemble. Tout le reste s'efface : la fenêtre s'éteint
    w.run(seuls(1.3)); w.run(veilleuse()); const cible = p.x + cap * 48, T = Math.max(1, Math.abs(e.x - cible) / 62), x0 = e.x, court = Math.abs(e.x - cible) > 8; if (court) { w.audio.sfx('grelot', { x: e.x, y: N, takes: [5] }); joue(e, 'court', 0, -cap as 1 | -1); /* cette prise-là s'éloigne, et lui, il arrive : un tintement de plus près, à mi-chemin */ w.run((function* (): Script { yield T / 2; son('grelot', { x: e.x, y: N }, .9); })()); }
    yield* pendant(T, k => { h.approche(lisse(k), cap); if (court) e.x = x0 + (p.x + cap * 48 - x0) * k; });
    // les bras se referment ; il n'y a plus un bruit. Et cela dure
    h.ensemble('saute_au_cou', cap); yield .3; son('cape', { x: p.x, y: N }, .9, .9); w.audio.hush?.({ depth: 1, fade: .06, keep: ['corps', 'cape'] }); gens.agitation = 0; yield 2; p.allure = e.allure = .12; yield .9;
    /* le silence s'ouvre d'abord : derrière lui, la note était perdue */ w.audio.hush?.(null, 3.5); w.audio.sfx('note_finale', {}); gens.tous('droit', q => q.q * 2.4); yield 1.7;
    // il se relève avec lui, et ils reculent ensemble. Et là, le petit dans les bras : merci, vous
    p.allure = e.allure = 1; yield* pendant(2.3, k => { h.approche(1 - lisse(k), cap); }); yield* remercier(cap); h.ensemble('repose_saut', cap); /* le petit chapeau est tombé derrière lui : rien devant, tant qu'il ne l'a pas remis */ yield 1.7; w.run(seuls(.7, false)); yield .8; regarder(false); occupe = false; avancer(E.deux);
  }
  /** « C'est lui, là ! » Le petit nous montre, tout le bras tendu, puis il fait signe. L'homme ôte son chapeau et baisse la tête ; et toute la salle se retourne pour voir qui l'a ramené. */
  function* remercier(cap: 1 | -1): Script {
    const h = homme!, x = w.player.pos.x; h.ensemble('merci_bras', cap); son('child_laugh', { x: h.p.x, y: N }, .4, 1.15); w.run(eclat(3.3)); yield .5;
    gens.tous(p => (p.s.x < x - 24 ? 'droite' : p.s.x > x + 24 ? 'gauche' : 'droit'), p => p.q * .5); yield .5; son('grelot', { x: h.p.x, y: N }, .7); yield 1.9; gens.tous('droit', p => p.q * .8); yield .4;
  }
  /** Quand c'est à nous qu'ils parlent, notre flamme monte : c'est bien nous. */
  function* eclat(s: number): Script {
    const l = w.lantern, ou = () => (l.carried ? w.player.pos : { x: w.player.pos.x, y: w.player.pos.y }), q: Light = { id: 'nous', pos: { ...ou(), z: 26 }, radius: 78, color: [1, .82, .5], intensity: 0, flicker: .06, castsShadow: false }; w.lights.push(q);
    yield* pendant(s, k => { const p = ou(); q.pos.x = p.x; q.pos.y = p.y + 8; q.intensity = 1.15 * Math.min(1, k * 5, (1 - k) * 4); }); w.lights = w.lights.filter(o => o !== q);
  }
  /** On ne regarde plus qu'eux : la petite boîte baisse sa chandelle. Ses affaires restent ce qu'elles sont : pâlies, on croyait qu'elles s'en allaient. */
  function* seuls(s: number, oui = true): Script { yield* pendant(s, k => { chandelle.intensity = 1 - .72 * (oui ? lisse(k) : 1 - lisse(k)); }); }
  /** Il est rentré : la petite lampe de la fenêtre s'éteint, et la fenêtre avec elle. */
  function* veilleuse(): Script { if (!conte.fenetre) return; yield* pendant(1.2, k => { conte.feu = 1 - k; }); conte.effacer(); conte.feu = 1; }
  /** Celui qui frappe par terre, près de la porte : l'instant n'est plus à lui, son ombre s'efface. */
  function* laisser(): Script { const d = w.puppets.get('dos'), a = d?.alpha ?? 0; if (!d) return; yield* pendant(.6, k => { d.alpha = a * (1 - k); }); w.removePuppet('dos'); }
  /** Son ombre a sauté de notre main : le bois, on le pose, debout, là où on le tenait. */
  function lacher() { const p = w.player, i = p.bag.indexOf('mannequin'), o = presque.enMain(); if (i < 0 || !o || objet('mannequin')) return; p.bag[i] = null; w.addObject('mannequin', { ...o, z: 0 }); son('item_put', o, .6); }
  /** Il est chez lui : on ne le reprend plus. */
  function fixer() { const o = objet('mannequin'); if (!o) return; w.removeObject(o.uid); w.addObject('mannequin', o.pos, o.yaw, o.flip, { pickable: false }).castsShadow = false; }
  /** De combien on en est loin, `n` 0..1 : la salle se penche d'autant, et retombe. */
  function approchant(n: number) {
    if (tenu > 0) return; const k = n < .1 ? 0 : ((n - .1) / .9) ** 1.15; gens.pencher(k); gens.agitation = .4 - .3 * k;
    // un souffle retenu, passé la moitié du chemin, d'autant plus net qu'on approche ; en deçà, rien : une fausse piste ne s'encourage pas. Et quand cela se défait de haut, quelqu'un tousse
    if (k > cru + .14) { if (n < .5) cru = k; else if (t - soupir > 5) { w.audio.sfx('gasp', { x: A, y: G.sud + 40, gain: .06 + .8 * (n - .5), rate: .92 }); soupir = t; cru = k; } }
    else if (k < cru - .2 && t - soupir > 2.5) { if (cru > .5) { gens.tousse(gens.gens[7 + Math.floor(t * 7) % 40]!, .3); soupir = t; } cru = k; }
  }
  /** Le châssis posé près de la toile cache le jour qu'il y ouvre, et l'on juge mal ce qu'on fabrique : il se laisse voir au travers, sauf quand on s'en approche. */
  function traverser(dt: number, j: { x: number; z: number; w: number; h: number } | null) {
    const a = objet('cape_theatre'); if (!a) return; const d = a.pos.y - N, p = w.player.pos;
    const cache = j && Math.abs(a.pos.x - j.x) < 16 + j.w / 2 ? (Math.min(j.z + j.h, ARCHE - d) - Math.max(j.z, -d)) / j.h : 0, veut = cache > .25 && Math.hypot(p.x - a.pos.x, p.y - a.pos.y) > 24 ? 1 : 0; vitre = borne(vitre + (veut ? dt : -dt) * 2.4, 0, 1); a.trame = vitre || undefined;
  }
  /** Une lampe à pied dans la main : le clic la pose, la molette règle son mât, même devant le châssis. Le reste du temps, on prend ce que l'on vise. */
  function tiens() {
    const l = !!w.lamps[0]?.carried; if (l === prise) return; prise = l; const o = objet('cape_theatre'); if (!o) return; w.removeObject(o.uid); Object.assign(w.addObject('cape_theatre', o.pos, o.yaw, o.flip, { pickable: !l }), { castsShadow: o.castsShadow, trame: o.trame });
  }
  const RIEN = { x: A - 40, y: 0, w: 80, h: 90 };
  /** Tant qu'on le tient au-dessus de lui, l'homme penche la tête de ce côté-là, et la salle se penche avec. */
  function percher(dt: number) {
    chercher(dt); if (!ici('mannequin')) return; presque.lire(dt); approchant(presque.note); const q = presque.petit, m = q?.juste ? q : null, av = tenu; tenu = borne(tenu + (m ? dt : -dt * 1.6), 0, PERCHER);
    if (m) { w.setBelief('conte', .25 + .75 * tenu / PERCHER, { x: m.x - m.w / 2 - 3, y: Math.max(0, m.z - 2), w: m.w + 6, h: m.h + 5 }); if (!av) { son('belief_rise', { x: m.x, y: N }, .5); gens.tous('penche', p => p.q * .6); } } else if (av > 0) w.setBelief('conte', tenu / PERCHER * .4, RIEN);
    if (tenu < PERCHER || !m) return; tenu = 0; w.setBelief('conte', 0, RIEN); prendre([m]); w.run(vivre({ ...m }));
  }
  /** La taille n'y est pour rien : c'est lui qui le montre, et elle, elle se tait. */
  const deplace = () => dite && (faute === 'cote' || faute === 'travers');
  /** Une chose à la fois, et seulement quand il a fini de bouger : une lampe qu'on déplace passe par tous les défauts. */
  function clocher(dt: number, f: typeof faute) {
    if (f !== faute) { if (dite && deplace() && !vient) homme?.attend(DECOR); faute = f; fauteT = 0; dite = false; if (aide) { aide = null; mime.nom = ''; } } if (!f || dite) return;
    fauteT = Math.hypot(w.player.vel.x, w.player.vel.y) < 8 ? fauteT + dt : 0; if (fauteT >= DIRE) { dite = true; dire(f); }
  }
  /** La salle répond. Trop petite : tous le cou tendu, et une fenêtre qui grandit dans le trou. Trop grande : ils se reculent, et la fenêtre rapetisse. À côté : toutes les têtes vers la marque, elle bat, il la montre du doigt. De travers : il la redessine, bien droite. La flamme trop basse : dans le trou, la lampe monte. */
  function dire(f: NonNullable<typeof faute>) {
    const souffle = (gain: number, rate: number) => { soupir = t; w.audio.sfx('gasp', { x: A, y: G.sud + 40, gain, rate }); }, F = G.marque.x, h = homme!;
    if (f === 'petite') { souffle(.3, 1.3); gens.tous('penche', p => p.q * .5); mime.nom = ''; }
    else if (f === 'grande') { souffle(.34, .72); gens.tous('droit', p => p.q * .3); aide = 'rapetisse'; }
    else if (f === 'basse') { souffle(.26, 1.1); aide = 'hausse'; h.attend([['montre', 3.6, 1], ...froide()], 1); }
    else {
      reagit('non'); souffle(.24, .95); appel = 1; if (!vient) h.attend(f === 'cote' ? [['montre', 3.4, 1], ['attend', 1.6, 1]] : [['cadre_fenetre', 6.2, 1], ['attend', 1, 1]]); gens.tous(p => (p.s.x < F - 44 ? 'droite' : p.s.x > F + 44 ? 'gauche' : 'penche'), p => p.q * .4);
      w.run((function* (): Script { yield 2.4; if (etape === E.fenetre && !occupe) gens.tous(p => (p.vers === 'leve' ? null : 'droit'), p => p.q); })());
    }
  }
  /** Deux temps. L'ombre du châssis autour de la marque ; puis une flamme dans la fenêtre qu'elle y a laissée. */
  function composer(dt: number) { appel = Math.max(0, appel - dt / 2.4); if (conte.fenetre) allumer(dt); else encadrer(dt); }
  function encadrer(dt: number) {
    const v = presque.fenetre(), m = v && !v.faute ? v : null, av = tenu; if (!m) approchant(v ? v.pres * .85 : 0); traverser(dt, v); clocher(dt, v?.faute ?? null);
    // plus on approche, plus elle ressort ; et elle bat quand on est à côté
    const veut = Math.min(1, .55 + .45 * (v?.pres ?? 0)) * (appel ? .5 + .5 * Math.cos((1 - appel) * Math.PI * 6) : 1); conte.marque += (veut - conte.marque) * Math.min(1, dt * (appel ? 14 : 3)); tenu = borne(tenu + (m ? dt : -dt * 1.6), 0, CROIRE);
    if (m) w.setBelief('conte', .25 + .75 * tenu / CROIRE, { x: m.x - m.w / 2 - 14, y: 0, w: m.w + 28, h: m.z + m.h + 12 }); else if (av > 0) w.setBelief('conte', tenu / CROIRE * .4, RIEN);
    if (m && av === 0) { son('belief_rise', { x: m.x, y: N }, .5); gens.tous('penche', p => p.q * .6); } if (tenu < CROIRE || !m) return; tenu = 0; w.setBelief('conte', 0, RIEN); prendre([{ x: m.x, z: m.z, w: m.w, h: m.h }]); w.run(encrer(m));
  }
  function allumer(dt: number) {
    const q = presque.lueur(), oui = !!q?.dedans, av = tenu; if (!oui) approchant(q ? q.chaud * .8 : 0); clocher(dt, q?.bas ? 'basse' : null); tenu = borne(tenu + (oui ? dt : -dt * 1.6), 0, CROIRE);
    // les carreaux la sentent venir ; dedans, ils prennent
    const veut = oui ? .35 + .55 * tenu / CROIRE : q ? .3 * q.chaud : 0; conte.chaud += (veut - conte.chaud) * Math.min(1, dt * 7); if (oui && av === 0) { son('belief_rise', { x: G.marque.x, y: N }, .5); gens.tous('penche', p => p.q * .6); } if (tenu >= CROIRE) { tenu = 0; w.run(eclairer()); }
  }
  /**
   * Oui, mais pas encore : cela se joue sur la fenêtre et sur l'homme, là où l'on regarde. L'encre y monte jusqu'à la croisée, elle ne tient pas, elle redescend.
   * Lui, il la regarde, il fait non de la tête, puis il se tourne vers ce qui manque : sa lampe, dont la mèche se ravive ; un petit, haut comme ça ; la clochette, là-haut. `dit` : la salle et celle du trou ne le redisent pas à chaque fois.
   */
  function* patience(dit: boolean): Script {
    attends = t; const n = etape, libre = () => !occupe && etape === n && n < E.fenetre, F = G.marque, vitres = { x: F.x, z: F.z + F.h / 2 }, h = homme, seul = n === E.start || n === E.epaules && vu; gens.agitation = 0; w.audio.loop('foule', 'crowd', null); son('belief_rise', { x: F.x, y: N }, dit ? .5 : .3); gens.tous('penche', p => p.q * .35); if (dit) w.audio.sfx('gasp', { x: A, y: G.sud + 40, gain: .6, rate: 1.05 });
    w.run(prendrePas()); if (h) { regard = vitres; if (!seul) h.attend([['visiere', 1.7, 1], ['attend', 1.9, 1]], -1); } yield 1.7; if (!libre()) { regard = null; return; }
    son('belief_rise', { x: F.x, y: N }, .4, .7); if (dit) { reaction = 0; reagit('non'); w.audio.sfx('gasp', { x: A, y: G.sud + 40, gain: .34, rate: .72 }); } gens.tous('droit', p => p.q);
    // non, de la tête ; et puis ce qui manque
    for (let i = 0; i < 4 && h; i++) { regard = { x: h.p.x + (i & 1 ? -60 : 60), z: 60 }; yield .32; } if (!libre()) { regard = null; return; }
    if (h && n === E.start) { const l = w.lamps[0]!.pos; regard = { x: l.x, z: 4 }; ravive = 1; son('lantern_swing', l, .5, .9); yield 2.8; } else if (h && n === E.soir) { regard = null; h.attend([['montre', 3.2, 1], ['bras_ouverts', 0, -1]], -1); graver(); yield 2; }
    regard = null; if (h) h.p.lookAt = undefined; if (!libre()) return; if (n === E.epaules && !vu) attendre(); gens.agitation = .4; if (n === E.start) murmurer();
  }
  /** L'encre monte dans l'ombre de la fenêtre, tremble, et s'en retire : elle suit l'ombre tant qu'elle est là. */
  function* prendrePas(): Script {
    const la = () => { const v = etape < E.fenetre && !occupe ? presque.fenetre() : null; return v && !v.faute ? v : null; };
    yield* pendant(3.3, k => { const v = la(), s = k * 3.3, plein = s < 1.1 ? .62 * lisse(s / 1.1) : s < 1.7 ? .62 - .05 * Math.abs(Math.sin(s * 16)) : .62 * (1 - lisse(Math.min(1, (s - 1.7) / 1.4))); if (v) w.setBelief('tot', plein, { x: v.x - v.w / 2 - 22, y: Math.max(0, v.z - 16), w: v.w + 44, h: v.h + 28 }, false, { jauge: true }); else w.setBelief('tot', 0, RIEN); if (etape < E.fenetre) conte.marque = .9 * Math.sin(Math.PI * Math.min(1, k * 1.05)) ** .6; });
    w.setBelief('tot', 0, RIEN);
  }
  /** La fenêtre posée avant que le conte en ait besoin : une seconde à la tenir, et on le lui dit ; et on le redit, tant qu'elle y reste. */
  function tot(dt: number) { const v = presque.fenetre(), oui = !!v && !v.faute; if (!oui) { avance = Math.max(0, Math.min(avance, CROIRE) - dt * 1.6); return; } const av = avance; avance += dt; if (av < CROIRE && avance >= CROIRE && t - attends > 6.5) { dits++; w.run(patience(true)); } else if (avance > CROIRE && t - attends > REDIRE) { dits++; w.run(patience(dits < 3)); } }
  function juger(dt: number) { if (etape < E.fenetre && objet('cape_theatre')) tot(dt); if (etape === E.epaules) percher(dt); else if (etape === E.fenetre) composer(dt); else if (etape === E.revient) approcher(dt); else if (etape === E.souffle) donner(dt); }
  /** Ce qu'il a composé devient vrai : l'encre entre dans chaque ombre, l'une après l'autre. */
  function prendre(l: { x: number; z: number; w: number; h: number }[]) { l.forEach((q, i) => w.setBelief('pris' + i, 1, { x: q.x - q.w / 2 - 4, y: Math.max(0, q.z - 3), w: q.w + 8, h: q.h + 7 }, false, { reelle: 1 })); }
  /** Il grandit, sur place : son ombre se remplit, des pieds à la plume, et chaque degré sonne un peu plus haut. Pleine, il est là. Rien ne se perd d'un coup. */
  function approcher(dt: number) {
    const g = grandir, q = presque.retour(r => g.voir(r, dt)), h = homme, av = g.vu, vu = g.update(q, dt, q?.part ?? 0), f = q?.ecart ?? null, la = !!q && !f; place = Math.max(0, place - dt / 2.7); trait.alpha = Math.min(1, place * 5) * (.5 - .5 * Math.cos((1 - place) * Math.PI * 6)); craie.intensity = 1.3 * trait.alpha;
    if (q && (la || vu > .02)) w.setBelief('conte', .12 + .88 * vu, { x: q.x - q.h * .46, y: Math.max(0, q.z - 3), w: q.h * .92, h: q.h + 5 }, false, { jauge: true }); else w.setBelief('conte', 0, RIEN); gens.pencher(vu);
    const n = Math.floor(vu * (GAMME.length - .01)); if (n > degre || la && av === 0 && vu > 0) son('belief_rise', { x: q?.x ?? A, y: N }, .34 + .1 * n, GAMME[n]); degre = n < degre && vu > n / GAMME.length - .06 ? degre : n;
    if (vu > .1 && av <= .1) { gens.tous('penche', p => p.q * .7); h?.geste('visiere', 1); } haut = Math.max(haut, vu); if (haut > .4 && vu < .06) { haut = 0; gens.tousse(gens.gens[7 + Math.floor(t * 7) % 40]!, .3); gens.tous('droit', p => p.q); h?.attend(GUETTE); }
    // la même chose trop longtemps à côté, ou trop grande : quelqu'un le dit. Sans une ombre à lire, on ne le redit que de loin en loin
    if (f !== ecart) { ecart = f; egare = Math.min(egare, 0); } egare += la ? -egare : dt * (!q ? .1 : Math.hypot(w.player.vel.x, w.player.vel.y) < 8 ? 1 : .3); if (egare > OU_EST) { egare = -REDIT; if (f === 'grande') tropGrand(); else sienne(); }
    if (vu < 1 || !q || !la) return; w.setBelief('conte', 0, RIEN); place = craie.intensity = trait.alpha = 0; prendre([{ x: q.x, z: q.z, w: q.h * .7, h: q.h }]); w.run(rentrer(q));
  }
  /** Pas là : ici. L'homme se tourne vers la petite croix et la montre, elle s'éclaire, un grelot y tinte, et toutes les têtes y vont. */
  function sienne() {
    place = 1; son('grelot', G.croix, .5, .94); homme?.attend([['montre', 3.4, cote(G.croix.x)], ...GUETTE], 1); gens.tous(p => (p.s.x < G.croix.x - 40 ? 'droite' : p.s.x > G.croix.x + 40 ? 'gauche' : 'penche'), p => p.q * .4);
    w.run((function* (): Script { yield 2.6; if (etape === E.revient && !occupe) gens.tous('droit', p => p.q); })());
  }
  /** Trop grande d'emblée : ils se reculent, et elle reprend du début, quand il est tout petit. */
  function tropGrand() { w.audio.sfx('gasp', { x: A, y: G.sud + 40, gain: .34, rate: .72 }); gens.tous('droit', p => p.q * .3); mime.nom = ''; }

  // ───── les deux moitiés ─────
  const eux = (cote: -1 | 1) => (cote < 0 ? 'gauche' as const : 'droite' as const), acquise = (cote: -1 | 1) => (cote < 0 ? gauche : droite);
  /** Une lampe levée, un coup frappé, et ce n'est plus rien : la première fois quelques-uns osent, puis hésitent ; la suivante, la moitié y va. Et ceux qui sont déjà debout répondent encore. */
  function lancer(cote: -1 | 1) {
    if (occupe || w.inEcho) return; const n = eux(cote); if (acquise(cote)) { gens.encore(); for (let i = 0; i < 4; i++) if (cote < 0) son('lantern_light', { x: 60 + 40 * i, y: G.sud + 30 }, .22, 1.1 + .08 * i, .06 * i); return; }
    if (t - essais[n] < HESITE) { repondre(cote); return; } essais[n] = t; w.run(hesiter(cote));
  }
  /** Deux ou trois se décident, tout près de nous, et la petite du premier rang se retourne : encore ! Les autres les regardent, un murmure monte. Puis personne ne suit, et cela retombe. */
  function* hesiter(cote: -1 | 1): Script {
    const x = w.player.pos.x, l = gens.gens.filter(p => p.s.cote === cote && !p.petite && p.s.rang < 3).sort((a, b) => Math.abs(a.s.x - x) + a.s.rang * 18 - Math.abs(b.s.x - x) - b.s.rang * 18).slice(0, 4), m = l.reduce((q, p) => q + p.s.x, 0) / l.length, fini = () => acquise(cote) || etape !== E.deux || occupe, p = gens.petite; w.run(baisser(2.9, 312)); osent = { x: m, k: 1 };
    gens.tous(q => (q.s.cote !== cote ? null : l.includes(q) ? 'leve' : q.s.x < m ? 'droite' : 'gauche'), q => (l.includes(q) ? .08 + .24 * l.indexOf(q) : .3 + q.q * .5)); w.audio.sfx('gasp', { x: A + cote * 110, y: G.sud + 40, gain: .4, rate: 1.16 }); w.audio.loop('foule', 'crowd', { x: A + cote * 120, y: G.sud + 60, gain: .4 });
    for (const q of l) { if (cote < 0) son('lantern_light', q.s, .3, 1.1 + .2 * q.q, .1 + .24 * l.indexOf(q)); else son('knock', q.s, .3, .66 + .1 * q.q, .16 + .24 * l.indexOf(q)); }
    if (cote < 0 && p.la) { gens.montre(p, 'petite_retournee'); yield .5; for (let i = 0; i < 6; i++) { if (fini()) break; gens.montre(p, i & 1 ? 'petite_signe_1' : 'petite_signe_2'); yield .3; } gens.montre(p, 'droit'); p.vers = 'droit'; } else yield 2.3;
    w.audio.loop('foule', 'crowd', null); osent.k = 0; if (fini()) return; w.audio.sfx('gasp', { x: A + cote * 110, y: G.sud + 40, gain: .22, rate: .8 }); gens.tous(q => (q.s.cote === cote ? 'droit' : null), q => (l.includes(q) ? .3 * (3 - l.indexOf(q)) : q.q * .5));
  }
  /** La vue descend un instant sur ceux qui répondent, et elle remonte : on garde ses mains, et ses pieds. */
  function* baisser(s: number, y: number): Script { const n = ++vue, a = () => n === vue && !occupe; w.camera.bounds = TOUT; w.camera.focus = { x: A, y }; yield s; if (!a()) return; w.camera.focus = { x: A, y: JEU.y + JEU.h - 135 }; yield .9; if (a()) { w.camera.focus = null; w.camera.bounds = JEU; } }
  /** On lance les bravos. À gauche une lampe qui se lève, la petite d'abord ; à droite les sièges qui tambourinent. Ils sont debout, et ils y restent. */
  function repondre(cote: -1 | 1) {
    if (etape !== E.deux) { if (!occupe && etape > 0 && etape < E.fin) { reagit('non'); w.run((function* (): Script { gens.moitie(cote, cote < 0 ? 'leve' : 'droite', p => p.q * .5 + (p.q > .5 ? 99 : 0)); yield 1.7; if (etape !== E.deux) gens.moitie(cote, 'droit'); })()); } return; }
    if (occupe || acquise(cote)) return; if (cote < 0) gauche = true; else droite = true; gens.gagner(cote, p => (p.petite ? 0 : .45 + p.s.rang * .11 + p.q * .7)); const h = homme!; if (!(gauche && droite)) { h.attend(ECOUTE(gauche, droite)); if (h.petit) joue(h.petit, 'bras_ouverts', 0, cote); reagit('oui'); w.run(baisser(3.2, 345)); }
    w.run((function* (): Script { for (let i = 0; i < 7; i++) { yield .13 + .12 * Math.abs(Math.sin(i * 7)); const x = A + cote * (30 + 190 * Math.abs(Math.sin(i * 3.7))), y = G.sud + 30 + (i % 7) * 20; if (cote < 0) son('lantern_light', { x, y }, .16, 1.1 + .3 * Math.sin(i)); else son('knock', { x, y }, .3, .8 + .25 * Math.abs(Math.sin(i * 2))); } })());
    if (gauche && droite) w.run(tomber());
  }
  /** Un coup à la porte : la moitié droite se retourne vers elle, puis revient. Ce n'est pas l'heure, et celle du trou le dit ; sauf quand c'est d'eux qu'on a besoin. */
  function entendre() {
    if (occupe || w.inEcho || etape >= E.fin || t - tourne < 2) return; tourne = t; gens.tous(p => (p.s.cote > 0 && p.q < .75 && p.vers !== 'leve' ? 'droite' : null), p => .1 + p.q * .4 + p.s.rang * .03); if (etape !== E.deux) reagit('non');
    w.run((function* (): Script { yield 1.7; gens.tous(p => (p.s.cote > 0 && p.vers === 'droite' ? 'droit' : null), p => p.q * .8); })());
  }
  /** Les planches s'abattent. La lumière des uns passe chez les autres, de tête en tête, jusqu'au bout de la salle. Ils se voient. Et ils applaudissent. */
  function* tomber(): Script {
    tenir(); vue++; yield .4; w.audio.hush?.({ depth: .8, fade: .4, keep: ['corps', 'beam', 'plank_fall', 'gasp'] }); w.camera.bounds = TOUT; w.camera.focus = { x: A, y: 449 }; gens.agitation = 0; yield 1; son('beam', { x: A, y: G.cloison.y0 }, .6, .8); yield .25;
    for (const [i, s] of [...pans].entries()) { w.run((function* (): Script { yield* pendant(.36, k => { s.z = -34 * k * k; s.alpha = 1 - k * k * .9; }); w.extraSprites = w.extraSprites.filter(q => q !== s); son('plank_fall', { x: A, y: s.y }, .6, .9 + .05 * (i % 3)); w.camera.shake(1.2, .12); for (const c of [-1, 1]) w.burst('dust', { x: A + c * 6, y: s.y - 8, z: 6 }, 7); })()); yield .1; } pans = [];
    w.flags.sl_cloison = 1; gens.biais = false; gens.lacher(); yield .5; gens.moitie(1, 'droit', p => p.q * .2); const vus = new Set<unknown>(); w.audio.hush?.(null, 2.5);
    // chacun reçoit la clarté de son voisin, et se tourne pour voir d'où elle vient ; ceux d'en face ne posent leur lampe qu'après
    yield* pendant(2.3, k => { passe = k; const x = A + 12 + 236 * lisse(k); for (const p of gens.gens) if (p.s.cote > 0 && !vus.has(p) && p.s.x + 14 * p.q < x) { vus.add(p); gens.montre(p, 'gauche'); p.vers = 'gauche'; if (vus.size % 7 === 0) son('lantern_light', p.s, .14, 1 + .3 * p.q); } });
    gens.moitie(-1, 'droite', p => p.q * .7); yield .9;
    w.run(pendant(1.2, k => { gens.applaudit = Math.max(gens.applaudit, .75 * k); })); w.weigh(.05); yield .9; gens.regarder(); avancer(E.salut); w.run(saluer());
  }
  /** Du dernier balcon : toute la salle, lampes et mains en l'air ; et là-bas, sur la toile, minuscules, eux deux qui saluent. */
  function* bravos(): Script {
    tenir(); yield* w.fade(1, .2); const h = homme!, b = balcon = new Loin(w, true, false); w.camera.bounds = BALCON; w.camera.focus = { x: BALCON.x + BALCON.w / 2, y: BALCON.h / 2 }; w.camera.snap(); const x = h.p.x = SALUT; h.p.facing = -1; h.deux(1); h.ensemble('salut_deux', 1); b.feter(x, 1, w.player.pos.x); w.run(pendant(1, k => { gens.applaudit = Math.max(gens.applaudit, .75 + .25 * k); }));
    yield* w.fade(0, .3); yield 3.8; yield* w.fade(1, .2); b.vider(); balcon = null; w.camera.bounds = JEU; w.camera.focus = null; w.camera.snap(); w.run(w.fade(0, .3)); rendre(); occupe = true;
  }
  function cloison() { if (w.flags.sl_cloison) return; const c = G.cloison; for (let y = c.y0 + CLOISON.long, i = 0; y <= c.y1 + 6; y += CLOISON.long, i++) pans.push({ frame: CLOISON.pans[(i * 2) % 3]!, x: A, y, z: 0, alpha: 1 }); w.extraSprites.push(...pans); }

  // ───── frapper à la porte ─────
  function* toc(): Script {
    const p = w.player; frappe = true; p.frozen = true; p.facing = 'n'; let premier = true; const x0 = p.pos.x, y0 = p.pos.y, dx = borne(borne(x0, PORTE.x - 9, PORTE.x + 9) - x0, -13, 13), dy = borne(N + 14 - y0, -14, 0);
    for (;;) {
      if (!premier) attente--; p.anim = null; yield 0; yield* aPortee(w, premier ? x0 + dx : p.pos.x, premier ? y0 + dy : p.pos.y, 'knock', .13); premier = false; son('knock', PORTE, 1, .84); w.camera.shake(.5, .08); w.call('knock');
      coups = coups && t - coups.at < 1.6 ? { at: t, n: coups.n + 1 } : { at: t, n: 1 }; if (etape === E.deux) lancer(1); else if (coups.n === 1) entendre(); else if (coups.n === 2) repondre(1); yield .13; const fin = t + .1; yield () => attente > 0 || t >= fin; if (attente <= 0 && !w.input.pressed('use')) break;
    }
    p.anim = null; frappe = false; if (!fige) p.frozen = false;
  }

  // ───── le dernier salut ─────
  /** Ils saluent d'un côté, de l'autre, vers nous. Il salue une dernière fois, plus bas que jamais. Il n'attend plus rien. */
  function* saluer(): Script {
    const h = homme!, p = h.p; occupe = true; yield* bravos(); regarder(true);
    // le petit rentre dans son pantin, d'abord : il est chez lui, il y reste. Un signe, un grelot ; l'homme l'a regardé faire
    const e = h.deux(1), x = objet('mannequin')?.pos.x ?? G.croix.x; h.geste('pose', -1);
    p.lookAt = { x: x + COTE, z: 30 }; e.x = x + COTE; e.facing = -1; setAnim(e, 'fait_signe', { depuis: 1.2, relance: true }); yield .95; w.audio.sfx('grelot', { x, y: N, takes: [7] }); joue(e, 'marche', 0, -1); yield* pendant(.5, k => { e.x = x + COTE * (1 - k); e.alpha = 1 - Math.max(0, k - .4) / .6; }); h.oterPetit();
    // puis nous. Le chapeau, haut ; le chapeau sur le coeur. Et là, sur le portant, le vrai fait le même chemin, à la même image : c'était le sien
    const l = w.lantern.carried ? w.player.pos : w.lantern.pos; p.lookAt = undefined; habits.lier(p); souliers(); affaires.castsShadow = false; h.geste('merci', -1, .3); p.lookAt = { x: l.x, z: 10 }; yield 2.4; p.lookAt = undefined; h.geste('dernier_salut', -1, 1.3); yield TOMBER - 1.3;
    // l'un et l'autre, d'un coup : il n'y a plus personne dedans. Les deux chapeaux restent en l'air, un instant ; ils touchent terre ensemble
    p.forme = 15; w.run(coucher()); yield CHOIR; const s = habits.lacher(); w.run(rouler(s ?? undefined)); gens.plaques = true; yield* pendant(2, k => { gens.applaudit = 1 - k; }); gens.applaudit = 0; for (const s of [.2, .3, .36]) { yield s; w.audio.sfx('clap', { ...gens.petite.s, gain: .55 }); } gens.plaques = false;
    // plus rien ne bouge, et personne ne dit rien
    w.audio.hush?.({ depth: 1, fade: .3, keep: ['corps', 'chain', 'wheel', 'gate'] }); yield () => !roule; yield SILENCE;
    { conte.rendre('mannequin'); const o = objet('mannequin'); if (o) { o.auSol = true; w.run(remonter([o], .8, 1, 110)); } } w.run(treuiller());
    // par terre, l'ombre du chapeau salue encore ; puis il n'y a plus rien sur la toile
    h.geste('salue', 1); yield 2.6; yield* pendant(1.6, k => { h.la = 1 - k; }); h.partir(); homme = null; yield 1.4; w.audio.hush?.(null, 3); yield () => !!trappe; /* le carnet attend la fin : rien ne s'affiche pendant qu'ils saluent */ w.sketch('deux_moities'); regarder(false); occupe = false; avancer(E.souffle);
  }
  /** Le portant n'a plus personne à tenir. Il penche du côté du petit, il se couche ; l'étoffe s'affaisse, une manche autour de lui. Les souliers n'ont pas bougé. */
  function* coucher(): Script {
    const o = affaires, a = G.portant, b = objet('mannequin')?.pos ?? G.croix, pas = couche(), de = Math.max(0, pas.indexOf(o.image as (typeof pas)[number])); son('souffle_manches', a); let n = -1;
    yield* pendant(.62, k => { const m = Math.min(pas.length - 1, de + Math.floor(k ** 1.7 * (pas.length - de))); if (m !== n) { n = m; o.image = pas[m]!; } o.pos.x = a.x + (b.x - G.croix.x) * k * k; o.pos.y = a.y + Math.max(0, b.y - 3 - a.y) * k * k; });
    w.removeObject(o.uid); tomberHabits(); affaires.auSol = true; const tas = voxelFrame(MODELS.habits_tombes, 0, 0), l = affaires; son('item_put', { x: a.x + 14, y: a.y }, .7, 1.2); for (const x of [-34, -14, 12]) w.burst('dust', { x: b.x + x, y: b.y + 2, z: 2 }, 6);
    n = -1; yield* pendant(.6, k => { const m = Math.floor((1 - k) ** 2 * 6); if (m !== n) { n = m; l.image = m ? gonfler(tas, 1 + m * .09) : undefined; } }); l.image = undefined; yield .1;
  }
  /** Le chapeau a touché terre. Il rebondit sur son bord, il roule, en perdant son élan, jusqu'au bord de la trappe ; il hésite, et se couche. */
  function* rouler(de?: DrawSprite): Script {
    const a = { x: (de?.x ?? G.portant.x) + 5, y: G.portant.y + 5 }, b = G.chapeau, R = 11, s: DrawSprite = { frame: CHAPEAU.roule[0]!, x: a.x - 5, y: a.y + 5, z: 0 }; roule = s; w.extraSprites.push(s); son('chapeau_roule', a); w.burst('dust', { ...a, z: 1 }, 4); let av = { x: s.x, y: s.y }, ang = 0;
    // un grand arc, vers nous puis vers la gauche
    yield* pendant(2.7, k => { const u = 1 - (1 - k) ** 2.1, x = a.x - 5 + (b.x - a.x + 5) * u, y = a.y + 5 + (b.y - a.y - 5) * Math.sin(u * Math.PI / 2) ** .9; ang += Math.hypot(x - av.x, y - av.y) / R; av = { x, y }; s.x = Math.round(x); s.y = Math.round(y); s.z = k < .16 ? 9 * Math.abs(Math.sin(k / .16 * Math.PI)) * (1 - k * 4) : 0; s.frame = CHAPEAU.roule[Math.floor(ang / (Math.PI * 2) * CHAPEAU.roule.length) % CHAPEAU.roule.length]!; });
    for (const q of [1, -1, 1]) { s.x = b.x + q; yield .1; } w.extraSprites = w.extraSprites.filter(q => q !== s); w.addObject('chapeau_plume', { ...b, z: 0 }); w.burst('dust', { ...b, z: 1 }, 3); roule = null;
  }
  /** Le vieux copain. Il ôte sa casquette, et il ouvre la trappe, là où le chapeau s'est arrêté. */
  function* treuiller(): Script {
    const m = mach = w.puppet('machiniste', { kind: 'machiniste', x: G.treuil.x0 - 12, screenId: 'treuil', anim: 'marche', facing: 1, forme: 1 }); yield* va(m, G.treuil.x - 15); joue(m, 'casquette_basse', 0, 1); yield 2.2; joue(m, 'treuille'); yield .6;
    for (const i of [0, 1, 2]) { w.run(pendant(1.1, k => { tour = .12 - i - (1 - (1 - k) ** 2); hisse = Math.min(1, (i + k) / 3); })); son('wheel', { x: G.treuil.x, y: N + 4 }, .5, 1); son('chain', { x: G.treuil.x, y: N + 40 }, .3, 1.1); yield 1.2; }
    hisse = 0; ouvrirTrappe(); son('gate', TROU, .8, 1.1); w.camera.shake(1, .2); w.burst('dust', { ...TROU, z: 2 }, 16); yield 1.4; if (mach === m) joue(m, 'attend');
  }
  /** On rapporte ce qui avait roulé. Personne ne l'avait demandé. */
  function rapporter(o: PlacedObject) {
    if (etape < E.salut || affaires.model !== 'habits_tombes' || w.flags.acteur === 1 || o.model !== 'chapeau_plume' || loin(o.pos, { x: affaires.pos.x - 12, y: affaires.pos.y }) > RENDRE) return; w.removeObject(o.uid); rendu();
  }
  function rendu() {
    w.flags.acteur = 1; coiffer(); w.weigh(.3); w.audio.sfx('grelot', { ...affaires.pos, takes: [7] }); ranger();
    const p = gens.petite; if (p.la) w.run((function* (): Script { yield .7; gens.montre(p, 'petite_retournee'); yield 1.9; gens.montre(p, 'droit'); p.vers = 'droit'; })());
  }

  /** Au bord de la trappe, son chapeau à la main : il ne descend pas avec. Il se retourne, il va le lui rendre, il le pose à deux mains, et il revient. D'un seul mouvement. */
  function* rendreLeSien(): Script {
    const p = w.player, k = p.bag.indexOf('chapeau_plume'), h = (w as World & { hand?: { out: boolean } }).hand; if (k < 0 || w.flags.acteur === 1 || affaires.model !== 'habits_tombes') return; const q = veste(), ou = { x: q.x - 17, y: q.y + 6 };
    // sous sa cape on ne le verrait pas : il le porte contre lui, de sa main libre ; et ses affaires prennent un peu de ciel, le temps qu'il y soit
    const s: DrawSprite = { frame: voxelFrame(MODELS.chapeau_plume, 0, 0), x: p.pos.x, y: p.pos.y, z: 8 }, c: Light = { id: 'ciel', pos: { x: q.x + 4, y: q.y + 10, z: 40 }, radius: 84, color: [.62, .74, 1], intensity: 0, flicker: 0, castsShadow: false, lointaine: true }; let tient = true, haut = 0;
    p.bag[k] = null; if (h) h.out = false; p.facing = 'e'; w.extraSprites.push(s); w.lights.push(c); son('item_take', p.pos, .5, .9);
    w.run((function* (): Script { while (tient) { haut = Math.min(1, haut + .08); const n = p.facing === 'n'; s.x = Math.round(p.pos.x + (n ? 7 : 10)); s.y = p.pos.y + (n ? -1 : 2); s.z = Math.round(6 + 6 * haut); yield 0; } })()); w.run(pendant(1.2, u => { c.intensity = 1.1 * u; }));
    yield .4; yield* aller(ou, PAS); p.facing = 'e'; yield .15; tient = false; const a = { x: s.x, y: s.y, z: s.z! }; p.anim = 'place'; yield* pendant(.45, u => { const v = lisse(u); s.x = Math.round(a.x + (q.x - a.x) * v); s.y = a.y + (q.y - a.y) * v; s.z = Math.round(a.z * (1 - v) + 5 * Math.sin(Math.PI * v)); });
    w.extraSprites = w.extraSprites.filter(o => o !== s); son('item_put', q, .5, .9); son('cape', q, .3, 1.2); rendu(); yield .3; p.anim = null; yield .5; w.run((function* (): Script { yield* pendant(2.4, u => { c.intensity = 1.1 * (1 - u); }); w.lights = w.lights.filter(o => o !== c); })());
  }

  // ───── la fin ─────
  function donner(dt: number) {
    // il n'y a plus rien à trouver : alors seulement, on frappe à la porte. Tant qu'on cherchait, on y voyait une réponse
    const av = calme; calme += dt; if (av < FRAPPE && calme >= FRAPPE) w.behind('salle', { knocks: 2, at: { x: G.porte.x - 6, y: N + 26 } });
    const l = w.lantern, p = l.pos; if (l.carried) { arme = true; ailleurs = 0; } const dx = Math.max(0, Math.abs(p.x - A) - (G.trou.x1 - A)), pres = arme && !l.carried && l.lit && dx < ICI.cote && p.y > G.trou.y0 - ICI.nord; donne = pres ? donne + dt : 0; if (donne > 0 && donne - dt <= 0) { gens.tous('penche', q => q.q * .8); reaction = 0; reagit('oui'); } else if (!pres && etait) gens.tous('droit', q => q.q); etait = pres;
    // posée plus loin, ou voilée : non, là. Elle montre le bord, et le rond s'éclaire
    if (arme && !l.carried && !pres && reaction <= 0) { const av = ailleurs; ailleurs += dt; if (av < .5 && ailleurs >= .5 || ailleurs > 9) { ailleurs = ailleurs > 9 ? .5 : ailleurs; reagit('ici'); gens.tous(q => (q.s.rang < 3 ? 'penche' : null), q => q.q * .6); w.run((function* (): Script { yield 2.6; if (etape === E.souffle && !suivent) gens.tous('droit', q => q.q); })()); } }
    // quand la lumière s'en va vers la trappe, toutes les têtes quittent la toile et la suivent. Personne ne dit rien
    const part = l.carried && loin(w.player.pos, TROU) < 96; if (part !== suivent) { suivent = part; gens.tous(part ? (q => (q.s.x > TROU.x + 40 ? 'gauche' : 'droit')) : 'droit', q => q.q * 1.1 + q.s.rang * .06); } if (donne > DONNER) w.run(souffler());
  }
  /** Le rond de craie, au bord de son trou : elle l'a tracé, il luit, et plus fort quand elle le montre. Sous une lampe posée là, il s'efface. */
  function tracer(dt: number) {
    const oui = etape === E.souffle && !!elle && reaction < 90; trace = borne(trace + (oui ? dt / 1.6 : -dt * 3), 0, 1); appelle = Math.max(0, appelle - dt / 1.1); rond.alpha = trace > .02 ? 1 : 0; if (trace) rond.frame = ROND[Math.min(ROND.length - 1, Math.floor(trace * ROND.length))]!;
    const veut = !oui ? 0 : (.3 + .1 * Math.sin(t * 2.2) + .7 * appelle) * trace * (donne > 0 ? .3 : 1); lueur.intensity += (veut - lueur.intensity) * Math.min(1, dt * 9); if (lueur.intensity < .01 && !veut) lueur.intensity = 0;
  }
  /** Elle souffle. */
  function* souffler(): Script {
    tenir(); w.run(laisser()); const p = w.player, s = elle!; gens.applaudit = 0; gens.agitation = 0; const tu: Silence = { depth: 1, fade: 1.6, keep: ['corps', 'blow_out', 'prompter_breath', 'seat_up'] }; w.audio.hush?.({ ...tu, brule: 5 }); jouer('silence', 2.4); s.facing = w.lantern.pos.x > A ? 1 : -1; geste(s, 'souffle'); reaction = 99; w.camera.focus = { x: A, y: N + 38 }; if (loin(p.pos, w.lantern.pos) < 16) yield* aller({ x: p.pos.x + (p.pos.x < A ? -14 : 14), y: p.pos.y - 8 }, 30); p.facing = p.pos.x < A ? 'e' : 'w';
    yield 4.1; w.audio.sfx('prompter_breath', { x: A, y: G.trou.y1 }); yield 1; w.audio.hush?.({ ...tu, fade: 0 }); eteindre();
    // le souffle passe sur la salle : les petites lampes, un rang après l'autre
    for (let r = 0; r < G.rangs.n; r++) { gens.tous(q => (q.s.rang === r ? 'droit' : null), q => q.q * .16); yield .17; } yield* pendant(1.2, k => { nuit = k; }); w.removePuppet('souffleuse'); elle = null; if (mach) { w.removePuppet('machiniste'); mach = null; } w.weigh(.35); yield* sieges();
  }
  /** Toutes les flammes, d'un seul coup d'air. */
  function eteindre() { const l = w.lantern; son('blow_out', l.pos, 1, .9); l.lit = false; for (const q of w.lamps) q.lit = false; conte.feu = 0; chandelle.intensity = 0; w.burst('ash', { ...l.pos, z: 12 }, 5); w.camera.shake(.6, .3); }
  /** Le noir. Puis un siège. Puis un autre. */
  function* sieges(): Script {
    yield 3.4; conte.effacer(); w.post.fade = 1; w.camera.bounds = BALCON; w.camera.focus = { x: BALCON.x + BALCON.w / 2, y: BALCON.h / 2 }; w.camera.snap(); balcon = new Loin(w, true, false); balcon.nocturne(); yield* w.fade(0, 1.4); yield 1.6;
    yield* balcon.partir((x, y, n) => { w.audio.sfx('seat_up', { x: w.player.pos.x + (x - BALCON.x - 240) * .7, y: w.player.pos.y + y * .3, gain: n < 4 ? .9 : .32 + .2 * Math.abs(Math.sin(n * 5)) }); }); yield 4.2;
    yield* w.fade(1, 1.6); balcon.vider(); balcon = null; w.sketch('etoiles'); nuitVide(); w.flags.salle = 1; const p = w.player, l = w.lantern; l.carried = p.hasLantern = true; l.lit = false; w.camera.bounds = JEU; w.camera.focus = null; w.camera.snap(); yield .6; yield* w.fade(0, 2.4); yield .6; rendre(); avancer(E.fin); w.audio.hush?.(null, 6);
  }
  /** La salle d'après : personne, et le ciel dans la toile. Aussi pour une partie reprise. */
  function nuitVide() { const r = w.lamps[0]!; /* sa lampe est morte avec lui : on ne prend plus que la nôtre */ if (r.carried) { r.carried = false; r.pos = { x: borne(w.player.pos.x + 16, 20, 460), y: w.player.pos.y, z: 0 }; } r.lit = false; r.fixe = true; gens.vider(); nuit = 1; conte.effacer(); if (elle) { w.removePuppet('souffleuse'); elle = null; } if (homme) { homme.partir(); homme = null; } ciel = ETOILES.map((e, i) => ({ frame: ETOILE[e.r > 1 ? 2 : i % 4 === 0 ? 1 : 0]!, x: A + e.x, y: N + .5, z: e.z - 4 })); w.extraSprites.push(...ciel); }
  /** On s'en va, avec la lumière. Ils la suivent des yeux ; et ils attendent encore. */
  function* descendre(): Script {
    const p = w.player; tenir(); w.setBelief('conte', 0, { x: A, y: 0, w: 1, h: 1 });
    // il ne part pas sans sa lanterne : il se retourne vers elle
    if (!w.lantern.carried) { yield* rappeler(); rendre(); return; }
    const bord = G.trappe.y0 - 7; if (p.pos.y > bord) { if (p.pos.x > G.trappe.x0 - 7 && p.pos.x < G.trappe.x1 + 11) yield* aller({ x: p.pos.x < TROU.x ? G.trappe.x0 - 7 : G.trappe.x1 + 11, y: p.pos.y }); yield* aller({ x: p.pos.x, y: bord }); } yield* rendreLeSien(); if (w.flags.salle !== 1) { w.flags.salle = -1; w.weigh(-.3); gens.tous(q => (q.s.x > TROU.x + 20 ? 'gauche' : 'droit'), q => q.q * .5); } if (loin(p.pos, TROU) < 90) p.facing = 'e';
    // trop grands pour la trappe : ils restent au bord
    for (const [i, id] of (['cape_theatre', 'chapeau_plume'] as const).entries()) { const k = p.bag.indexOf(id); if (k < 0) continue; p.anim = 'place'; yield .2; p.bag[k] = null; w.addObject(id, { x: G.trappe.x1 + 30 + i * 6, y: G.trappe.y0 - 8 + i * 22, z: 0 }, id === 'chapeau_plume' ? 0 : 4, 0, { pickable: false }); son('item_put', TROU, .6); yield .35; p.anim = null; }
    // l'échelle est contre le bord du fond : il s'y tourne, cherche le barreau du pied, et descend droit, sur l'image du trou
    ranger(); yield* aller({ x: G.trappe.echelle, y: bord }, loin(p.pos, TROU) < 90 ? 52 : PAS); p.facing = 'n'; w.room.solids.splice(w.room.solids.indexOf(TRAPPE), 1); yield .12; p.anim = 'descend'; const y = p.pos.y, y1 = G.trappe.y0 + 2; yield* pendant(.25, k => { p.pos.y = y + (y1 - y) * k; }); p.anim = 'climb'; w.run(w.fade(1, 1.2)); yield* pendant(1.2, k => { p.pos.y = y1 + 31 * k; }); p.visible = false; yield .2; w.goto('dessous', 'start');
  }

  // ───── entrer ─────
  /** Du dernier balcon : la salle attend dans le noir. Une petite lumière entre par la gauche. */
  function* arriver(): Script {
    tenir(); w.post.fade = 1; w.camera.bounds = BALCON; w.camera.focus = { x: BALCON.x + BALCON.w / 2, y: BALCON.h / 2 }; w.camera.snap(); balcon = new Loin(w, true); const b = balcon, h = b.heros, x0 = h.x; yield* w.fade(0, 1.6); yield 1.2;
    b.marche = true; h.alpha = 1; yield* pendant(3.4, k => { h.x = x0 + 26 * k; b.clarte = k * k * (3 - 2 * k); if (k > .3 && b.groupes[0]!.dans === 0 && !b.vus) { b.vus = true; b.regarder(0, g => .2 + g.rang * .05 + g.q * .7); } }); b.marche = false; w.audio.loop('foule', 'crowd', { x: A, y: G.sud + 60, gain: .16 }); yield 3.2;
    yield* w.fade(1, .5); b.vider(); balcon = null; w.flags.sl_vu = 1; w.camera.bounds = JEU; w.camera.focus = null; w.camera.snap(); murmurer(); w.run(w.fade(0, .7)); w.player.facing = 'e'; rendre();
  }
  function murmurer() { gens.agitation = .8; w.audio.loop('foule', 'crowd', { x: A, y: G.sud + 60, gain: .5 }); }
  /** La clochette, avant l'heure : tout le monde se tait, regarde ; rien ne vient ; et cela recommence à murmurer. */
  function* silence(): Script { w.audio.loop('foule', 'crowd', null); gens.regarder(); gens.agitation = .2; yield 2.6; if (etape === E.start) { gens.tousse(gens.gens.find(p => p.s.cote > 0 && p.s.rang === 2 && !p.petite)!, .5); yield 1; if (etape === E.start) murmurer(); } }
  const regie = { gens: () => gens, roue: (k: number) => { tour = .12 - k; }, present: (k: number) => { present = k; }, trappe: () => {}, fini: () => { hisse = 0; if (etape === E.soir) w.run((function* (): Script { /* le même homme, les mêmes bras : qu'on ait le temps de le voir */ yield 1.4; if (etape === E.soir) avancer(E.fenetre); })()); } };
  function souvenirs() { echoes.length = 0; if (etape >= E.soir && !gravures.length) { gravures.push(GRAVURE); if (t > 1) graver(); } if (etape === E.soir) echoes.push(dernierSoir(regie)); }
  /** L'heure est venue : au-dessus de la porte le plâtre s'écaille, et le trait se creuse. */
  function graver() { son('pebbles', { x: GRAVURE.x, y: N }, .35, 1.15); for (const [x, z] of [[-7, 6], [0, -4], [6, 3]] as const) w.burst('dust', { x: GRAVURE.x + x, y: N + 3, z: GRAVURE.z + z }, 5); }
  /** Une partie d'avant, arrêtée au milieu : le conte n'était pas le même. Elle rentre par la porte, le petit en main, et rien d'autre. */
  function anciennes() {
    const f = w.flags, b = w.player.bag, vieux = f.sl_v !== VERSION && f.sl_etape !== undefined; if (f.sl_v === VERSION) return false; const milieu = vieux && f.salle !== 1, petit = milieu || b.includes('mannequin');
    if (vieux) { for (const k of Object.keys(f)) if (k.startsWith('sl_')) delete f[k]; if (!milieu) f.sl_etape = E.fin; } b.fill(null); if (petit) b[0] = 'mannequin'; f.sl_v = VERSION; return milieu;
  }

  return {
    id: 'salle', room, echoes, gravures, droits: ['cape_theatre'], get sansFlamme() { return ciel.length > 0 && t > veille; },
    init(m, point) {
      w = m; room.solids = w.room.solids; reflet = w.lights.find(l => l.id === 'reflet')!; chandelle = w.lights.find(l => l.id === 'chandelle')!; jour = { ...PASSAGE.lumiere, pos: { ...PASSAGE.lumiere.pos } }; leur = { id: 'leur', pos: { x: 116, y: G.sud + 112, z: 46 }, radius: 190, color: [1, .7, .38], intensity: 0, flicker: .1, castsShadow: false }; lueur = { id: 'ici', pos: { x: ICI.x, y: ICI.y + 4, z: 16 }, radius: 46, color: [1, .82, .5], intensity: 0, flicker: .1, castsShadow: false }; rue = { id: 'rue', pos: { x: PORTE.x, y: N + 30, z: 22 }, radius: 84, color: [1, .74, .46], intensity: 0, flicker: .05, castsShadow: false }; craie = { id: 'craie', pos: { x: G.croix.x, y: G.croix.y + 5, z: 12 }, radius: 46, color: [1, .9, .66], intensity: 0, flicker: 0, castsShadow: false, lointaine: true }; trait = { frame: CROIX, x: G.croix.x, y: G.croix.y, z: 0, alpha: 0, mur: true }; w.extraSprites.push(trait); braise = { id: 'braise', pos: { x: 0, y: 0, z: 18 }, radius: 34, color: [1, .5, .24], intensity: 0, flicker: 0, castsShadow: false, lointaine: true }; w.lights.push(jour, leur, lueur, rue, craie, braise); w.camera.bounds = JEU;
      // pour essayer un tableau tout seul : ni sauvegarde, ni passé
      const f = w.flags, essai = point !== 'start' && point !== 'retour' && f.sl_etape === undefined, neuve = !essai && anciennes(), cp = neuve ? 'start' : point; if (neuve) { w.player.pos.x = SALLE.spawn.start!.x; w.player.pos.y = SALLE.spawn.start!.y; }
      const n = ETAPES.indexOf(cp as (typeof ETAPES)[number]); etape = n > 0 ? n : f.sl_etape ?? 0; f.sl_v = VERSION; musique = ''; jouer(etape === E.fin && f.salle === 1 ? 'silence' : 'salle', 3); w.audio.musicPart?.(COUPLET[etape]!);
      if (essai) { if (!ici('mannequin') && etape < E.deux) w.player.bag[w.player.bag.indexOf(null)] = 'mannequin'; if (etape > E.fenetre) f.sl_fen = G.marque.x; if (etape > E.deux) f.sl_cloison = 1; if (etape === E.fin) f.salle ??= 1; }
      { /* une partie d'avant l'a peut-être encore : la barre n'est plus de la pièce, et le châssis remonte dès qu'il a servi */ const b = w.player.bag, jouee = etape > E.fenetre || f.sl_fen !== undefined; b.forEach((id, i) => { if (id === 'perche' || jouee && id === 'cape_theatre') b[i] = null; }); delete f.sl_perche; if (jouee) delete f.sl_cape_theatre; } presque = new Presque(w); bloque = new Bloque(w); conte = new Conte(w); habits = new Habits(w, () => affaires); remettre(); gens = new Salle(w, f.salle === 1, etape < E.salut && !f.sl_cloison); if (f.sl_cloison) gens.biais = false;
       if (etape === E.soir || etape === E.fenetre || etape === E.deux || etape === E.salut) conte.prendre('mannequin');
      if (f.salle !== 1) { if (etape === E.revient) conte.refaire(); else if (etape === E.fenetre && f.sl_fen !== undefined) conte.refaire(0); elle = w.puppet('souffleuse', { kind: 'souffleuse', x: A, screenId: 'trou', anim: 'retient', facing: 1, scale: G.trou.h / 40 }); if (etape < E.souffle) { homme = new Homme(w, 'bras_ouverts', -1, 9); if (etape === E.fenetre) homme.p.x = DESSINE; if (etape === E.salut) { homme.p.x = SALUT; homme.p.facing = -1; homme.p.anim = 'pose'; homme.deux(1); } else { vu = !!objet('mannequin'); attendre(); } } else mach = w.puppet('machiniste', { kind: 'machiniste', x: G.treuil.x - 15, screenId: 'treuil', anim: 'attend', facing: 1, forme: 1 }); }
      w.hotspots.push({ id: 'porte', x: PORTE.x, y: PORTE.y, r: 30, enabled: true }, { id: 'trappe', x: TROU.x, y: TROU.y, r: 48, enabled: false, hint: true, sol: G.trappe }, { id: 'treuil', x: G.treuil.x, y: N + 10, r: 24, enabled: true }, { id: 'battants', x: TROU.x, y: TROU.y, r: 30, enabled: true });
      volant = { frame: roueScene(tour), x: G.treuil.x, y: N + 7, z: G.treuil.z - ROUE, mur: true }; corde = { frame: CORDE[0]!, x: G.treuil.x - 1, y: N + 6, z: 0, alpha: 0, mur: true }; joints = { frame: SOULEVE[0]!, x: G.trappe.x0, y: G.trappe.y0 - .5, z: 0, alpha: 0, mur: true }; petite = { frame: FLAMMES.grande[0]!, x: A, y: G.trou.y1 + .4, z: 0, alpha: 0 }; rond = { frame: ROND[0]!, x: ICI.x, y: ICI.y, z: 0, alpha: 0, mur: true }; w.extraSprites.push(volant, corde, joints, petite, rond);
      rideau = { frame: RIDEAU, x: 0, y: N + 112, z: 150, alpha: 0 }; w.extraSprites.push(rideau); cloison(); if (etape > E.salut) ouvrirTrappe(true); if (f.salle === 1) { nuitVide(); chandelle.intensity = 0; if (cp === 'retour') veille = 1.2; else w.lantern.lit = false; } souvenirs();
      if (f.salle !== 1) preparer(); if (etape === E.salut) preparerFete(Infinity); /* reprise juste avant : tout de suite */ if (etape === 0) murmurer(); else gens.agitation = .4; if (neuve) w.checkpoint('start'); if (etape === 0 && !f.sl_vu) w.run(arriver()); if (etape === E.salut) { occupe = true; w.run((function* (): Script { yield .6; yield* saluer(); })()); }
    },
    update(_, dt) {
      t += dt; ouest(dt); couver(dt); bloque.update(dt); tirer(dt); gens.update(dt); conte.update(dt); balcon?.update(dt); montrer(dt); if (homme) { homme.presence = present; if (etape === E.start) homme.la += ((w.lantern.lit && !w.player.veiled ? 1 : .2) - homme.la) * Math.min(1, dt * 2.4); homme.update(dt); } if (mach) mach.alpha = present; yeux(); froler(); if (homme) habits.suivre(homme.p);
      if ((etape === E.revient || etape === E.deux) && !prets) prets = preparerFete();
      if (etape === E.start && w.lamps[0]!.lit && !occupe) w.run(reveil());
      // ce que la toile renvoie suit les lampes qui l'éclairent
      let k = 0; for (const l of w.allLights()) if (l.castsShadow && l.pos.x < G.w) k += (l.intensity > .05 ? 1 : 0) * borne(1.25 - Math.max(0, l.pos.y - N) / 240, 0, 1); const jourNuit = nuit * (balcon ? 0 : 1); reflet.color = jourNuit > .5 ? [.5, .62, 1] : [1, .7, .44]; const veut = jourNuit > .5 ? (ciel.length ? .8 : 0) : .14 + .3 * Math.min(1.6, k); reflet.intensity += (veut - reflet.intensity) * Math.min(1, dt * 5);
      const a = w.ambience; a.ambient = [.13 - .08 * nuit, .11 - .06 * nuit, .24 - .1 * nuit]; a.ambientGround = [.1 - .06 * nuit, .085 - .045 * nuit, .19 - .08 * nuit]; const s = ciel.length ? 1 : 0; a.sunColor = [.5 * s, .56 * s, .8 * s]; if (ciel.length && t > veille) { if (w.lantern.lit && veille) son('blow_out', w.player.pos, .6, 1.1); w.lantern.lit = false; }
      // leurs petites lampes à gauche ; puis, la cloison tombée, la même clarté passe de tête en tête, et reste pour tous
      const lv = etape === E.deux && osent.k ? .6 : etape === E.deux && gauche || etape === E.salut ? .5 + .4 * passe : etape === E.deux && droite ? .62 : 0; leur.intensity += (lv - leur.intensity) * Math.min(1, dt * 2); if (leur.intensity < .01 && !lv) leur.intensity = 0; const q = lisse(borne(passe * 1.25, 0, 1)); const ose = etape === E.deux && osent.k > 0; leur.pos.x = ose ? osent.x : droite && !gauche ? 2 * A - 116 : 116 + (A - 116) * q; leur.pos.y = G.sud + (ose ? 44 : 112); leur.radius = ose ? 100 : 190 + 150 * passe; leur.pos.z = 46 + 40 * passe; if (etape === E.salut) passe = 1;
      const fe = conte.fenetre; if (fe && present < 1) { fe.sprite.alpha = (fe.sprite.alpha ?? 1) * present; fe.flamme.alpha = (fe.flamme.alpha ?? 1) * present; fe.lampe.intensity *= present; }
      if (frappe && w.input.pressed('use') && attente < 4 && t - debut > .03) attente++;
      // voiler, c'est la fin : la salle s'affole
      if (w.player.veiled !== voile) { voile = w.player.veiled; if (voile && !occupe && !w.inEcho && etape < E.fin && t - manque > 5) { manque = t; w.audio.sfx('gasp', { x: A, y: G.sud + 40, gain: .55, rate: .9 }); gens.tous(p => (['gauche', 'droite', 'penche'] as const)[Math.floor(p.q * 3)]!, p => p.q * .4); w.run((function* (): Script { yield 1.8; if (!occupe) gens.tous('droit', p => p.q); })()); } }
      tracer(dt); { const h = w.player.raised; if (h && !leve && etape === E.deux) lancer(-1); leve = h; }
      { /* celui qui frappe, sous la porte : couché vers nous il avait la tête en bas, et personne n'y voyait un enfant */ const d = w.puppets.get('dos'), f = d?.floor; if (f && f.dy > 0) { f.y = N + 62; f.dy = -40; f.dx = 0; } /* et une clarté sous la porte, le temps qu'il est là : son ombre se découpe */ rue.intensity += ((d ? .75 * Math.min(1, d.alpha * 1.4) : 0) - rue.intensity) * Math.min(1, dt * 5); if (rue.intensity < .01 && !d) rue.intensity = 0; }
      tiens(); if (!occupe && !w.inEcho) juger(dt); if (occupe || etape !== E.fenetre) traverser(dt, null);
    },
    onUse(_, id) { if (id === 'porte') { attente = 0; debut = t; w.run(toc()); } else if (id === 'trappe' && !occupe) w.run(descendre()); else if ((id === 'treuil' || id === 'battants') && !occupe) w.run(forcer(id)); },
    onBell() { cloche = t; if (etape === E.start && !occupe) w.run(silence()); else remontrer(); },
    // à la fenêtre et pour le petit, on lève sa lampe pour chercher : personne n'y répond, et surtout pas elle, du doigt
    onSignal() { if (etape < E.fenetre || etape > E.deux) repondre(-1); },
    onPlace(_, o) { rapporter(o); },
    onPuppetEvent(_, id, e) {
      const p = elle; if (id === 'homme') { const h = homme?.p; if (!h) return; if (e === 'tapote' && h.anim === 'demande' && !vu && tinte < 4 && w.player.bag.includes('mannequin')) { tinte++; son('grelot', w.player.pos, .55); } if (e === 'cape') son('cape', { x: h.x, y: N }, .4, 1.05); else if (e === 'tapote' || e === 'canne') son('item_put', { x: h.x, y: N }, .22, 1.7); /* surtout pas un coup de porte : on en attend deux */ return; }
      if (p && id === 'souffleuse') {
        const at = { x: A, y: G.trou.y1 }; if (e === 'page') son('page_tourne', at, .5, 1.05); else if (e === 'ici') { appelle = 1; son('knock', at, .22, 1.7); } else if (e === 'tend') appelle = Math.max(appelle, .45);
        // son poing sur le bois, sa lampe au bout du bras : le rythme s'entend, les premières fois
        else if (p.animTime < 22) { if (e === 'toc') son('knock', { x: A + 20, y: at.y }, .24, 1.4); else if (e === 'leve') son('lantern_raise', { x: A - 20, y: at.y }, .4, 1.25); }
      }
      // le mât de sa petite lampe s'entend, les deux premières fois
      if (p && id === 'souffleuse' && e === 'cran' && p.animTime < 2 * FROIDE[1]) w.audio.sfx('item_rotate', { x: A + 20, y: G.trou.y1, of: 'lampe_rampe', gain: .35, rate: p.animTime % 8 < 3 ? .9 : 1.02 });
    },
  };
}
