/**
 * LA COUR AUX FENÊTRES. Une lampe allumée pour quelqu'un, et qui empêche de le voir.
 * Solutions et vérité du lieu : docs/SPOILERS_HISTOIRE.md, épisode 2, lieu 2. Cotes : cour.room.ts. Souvenirs : cour.echos.ts.
 */
import type { DrawSprite, Light, MusicId, Occluder, PlacedObject, Puppet, Rect, RGB, SfxId, Vec2 } from '../core/types';
import { hang } from '../art/drap';
import { flamme, setAnim } from '../puppets/index';
import { ERASE, frontLight } from '../world/soleil';
import type { Level, Script, Watcher, World } from './api';
import { BARRICADE_A_TERRE, BRIN, DRAP_A_TERRE, MANIVELLE, PIECE_VIDE, VOLET, cable, monte, potence, volet } from './cour.dessins';
import { echos } from './cour.echos';
import { BARRICADE, COUR, FENETRES, PLAN as P, SOLEIL } from './cour.room';
import { Foule } from './foule';
import { sortirAvecElle } from './oubli';
import { joue, pendant, va } from './seuil.echos';

const S = COUR.spawn, D = P.drap, L = P.lampe, B = P.barque, H = P.valet, C = P.corde, V = P.vieille, POULIE = { x: C.ax, y: C.ay }, LONG = Math.hypot(C.bx - C.ax, C.by - C.ay);
/** Le manteau sur sa corde : place au repos, chemin par pixel de marche, portée du bras de corde. */
const CORDE = { repos: .1, pas: .0049, bout: 190 };
/** Ombre du chargement sur le drap quand la barque est en place : décalage dû au soleil, et le rectangle où il faut le voir. */
const OMBRE = { dx: (D.y - P.rail.y) * SOLEIL.x / SOLEIL.y, z: B.z + B.pont + (D.y - P.rail.y) * SOLEIL.z / SOLEIL.y }, CORPS: Rect = { x: 454, y: 18, w: 28, h: 46 };
/** Le mur nu que la fenêtre voit de face, et la taille de quelqu'un, vu de si loin. */
const MUR: Rect = { x: P.est.x0 + 2, y: 0, w: 132, h: 116 };
/** Ce que l'ombre de la coque couvre du canal, une fois le soleil entré. */
const PONT: Rect = { x: 441, y: 178, w: 48, h: 54 };
/** Corde qui tient la barricade, du taquet à la tête du mât, dans l'image. */
const HAUBAN = [P.mat.x + 5 - P.taquet.x, P.taquet.y - 9 - (P.mat.y - D.z1)] as const;
const FLAIR = 130, CADRE = { x: 500, y: 165 }, SOUVIENT = 2.8;
/** L'enseigne au vent, et la distance de son milieu au mur qui la porte. */
const E = P.enseigne, AU_MUR = E.x - P.ouest.x1;
/** Une ombre de plus en plus humaine, en part de ce qu'il faudrait pour qu'elle y croie : à partir d'où elle lève la tête, puis vient à la vitre. */
const RESSEMBLE = { tete: .6, vitre: .82 }, TOILE: Rect = { x: D.x0, y: 0, w: D.x1 - D.x0, h: D.z1 };
/** Un simple appui sur la manivelle vaut un cran : s de poussée, vitesse de départ. */
const CRAN = { s: .45, v: 9 };
/** Le temps de reposer sa lampe, s. */
const POSE = .8;
/** Le vent prend l'enseigne et la tient penchée le temps de lire ce qu'il y a dans son ombre, un buste entier ; puis elle retombe et se calme. px, s. */
const VENT = { dx: 13.4, pousse: .6, tient: 3.1 };
const penche = (s: number) => { if (s < VENT.pousse) { const k = s / VENT.pousse; return VENT.dx * k * k * (3 - 2 * k); } if (s < VENT.tient) return VENT.dx + .7 * Math.sin((s - VENT.pousse) * 7); const r = s - VENT.tient, v = VENT.dx * Math.exp(-r / .9) * Math.cos(r * 2.75); return v < 0 ? v * .25 : v; };
/** Quatre draps cousus bout à bout : graine, teinte. */
const LES = [[7, [1, 1, 1]], [23, [.95, .97, 1]], [41, [1, .98, .94]], [58, [.96, .95, .97]]] as const;
const borne = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v)), ecart = (a: Vec2, b: Vec2) => Math.hypot(a.x - b.x, a.y - b.y);

export default function cour(): Level {
  let w!: World, rue!: Foule, t = 0, musique = '', occupe = false, dedans = false, regard: Vec2 | null = null;
  /** la cale : barque, ce qui la barre, le treuil */
  let barque!: PlacedObject, tas!: PlacedObject, bx: number = B.depart, vb = 0, dresse = 1, tourne = false, angle = 0, tic = 0, elan = 0, roule = false, force = 0, buteA = -9, /** arrivée une fois à sa place, on ne peut plus que l'en hisser ; la pente l'y ramène dès qu'on lâche */ hisse = false, tard = false; let manivelle!: DrawSprite, retenue: DrawSprite | null = null, tremble = 0;
  /** la fenêtre : elle, sa lampe (l'objet, la lumière, son éclat aujourd'hui et dans le souvenir), son geste en cours */
  let elle!: Puppet, piece!: DrawSprite, lampe!: PlacedObject, feu!: Light, lueur!: Light, eclat = 1, jadis = 1, gesteT = 0, coutume = 5, /** s où l'image se tourne vers elle */ versElle = 0, voixA = -9;
  /** ce qu'elle croit voir dehors : ressemblance lissée, palier atteint, où elle en est de son doute, et ce qu'elle s'est approchée de la vitre */
  let note = 0, palier = 0, doute = 0, pres = 0, leveeA = -9;
  /** lui, sur le drap ; ce qu'on en voit, 0..1, et depuis quand on ne le voit plus */
  let lui: Puppet | null = null, vu = 0, vuA = -99, fauxA = -99, tendu = true; let les: DrawSprite[] = [];
  /** la corde à linge */
  let manteau: PlacedObject | null = null, q = CORDE.repos, tenue = false, neuf = false, d0 = 0, tenueT = 0, grince = 0; const brins: DrawSprite[] = [];
  /** le vent */
  let rafale = 9, souffle = 99, dx = 0; let pendu!: DrawSprite, poisson!: PlacedObject;
  /** secondes avant que les volets se rouvrent ; secondes où le géant, au sortir d'un souvenir, ne nous cherche pas encore */
  let peur = 0, sourd = 0;
  /** 0 aujourd'hui, 1 dans un souvenir : personne n'avait encore barré la cale */
  let passe = 0;
  /** présence des gens d'aujourd'hui, et celle que veut un souvenir : ils s'effacent et reviennent en un souffle, jamais d'un coup */
  let la = 1, laVers = 1;
  /** où se tient sa lampe, ce qui la sépare encore de là, et depuis quand : reposée, elle redescend avec le bras */
  const tenueL = { x: L.x as number, z: L.pied as number, dx: 0, dz: 0, s: 9 };
  /** la nuit voulue par un souvenir, et celle qu'il fait déjà */
  let noir = 0, nuit = 0;
  const vols = FENETRES.map(f => ({ f, k: 0, but: 0, dans: 0, s: { frame: volet(f.x1 - f.x0, f.z1 - f.z0, 1), x: f.x0, y: 0, z: f.z0, alpha: 0 } as DrawSprite }));

  const jouer = (id: MusicId, fondu: number) => { if (musique !== id) { musique = id; w.audio.music(id, fondu); } };
  const son = (id: SfxId, at: Vec2, gain = 1, rate = 1) => { w.audio.sfx(id, { x: at.x, y: at.y, gain, rate }); };
  const dessine = (s: DrawSprite) => { w.extraSprites.push(s); return s; };
  /** Ce qui répond, là, maintenant : ce qui n'a pas d'usage ne brille pas. Dans un souvenir, rien d'ici n'est à nous. */
  function prises() {
    const la = tendu && !occupe && !w.inEcho, b = w.player.bag, on: Record<string, boolean> = { taquet: !w.flags.cour_barricade, treuil: true, corde: !tenue, manteau: !!manteau && !tenue && Math.abs(q - CORDE.repos) < .03, lampe: eclat > 0, valet: (b.includes('grand_manteau') && !sur('grand_manteau')) || (b.includes('chapeau') && !sur('chapeau')) }; for (const h of w.hotspots) h.enabled = la && on[h.id]!;
  }
  const geant = (): Watcher | undefined => w.watchers[0];
  /** Ce que porte déjà le portemanteau. */
  const sur = (m: 'grand_manteau' | 'chapeau') => w.objects.some(o => o.model === m && ecart(o.pos, H) < 4 && (m === 'chapeau' ? o.pos.z > 30 : o.pos.z < 4));

  // ───── les fenêtres ─────
  function fermer(oui: boolean, pas: number | null, de: number = P.loge.x1) {
    const l = [...vols].sort((a, b) => Math.abs(a.f.x0 - de) - Math.abs(b.f.x0 - de)); l.forEach((v, i) => { v.but = oui ? 1 : 0; v.dans = pas === null ? 0 : i * pas; if (pas === null) v.k = v.but; });
  }
  function volets(dt: number) {
    for (const v of vols) {
      if (v.k !== v.but) { if ((v.dans -= dt) <= 0) { const etait = v.k; v.k = borne(v.k + Math.sign(v.but - v.k) * dt / (v.but ? .13 : .5), 0, 1); if (w.inEcho && etait === 0) son('shutter', { x: v.f.x0, y: P.nord }, .22, .9 + (v.f.x0 % 7) * .03); } }
      const n = Math.round(v.k * VOLET); v.s.alpha = n ? 1 : 0; if (n) v.s.frame = volet(v.f.x1 - v.f.x0, v.f.z1 - v.f.z0, n);
    }
  }

  // ───── le vent et la lampe ─────
  /** L'enseigne passe devant la flamme : le grand poisson noir court sur le drap. Le vent n'est pour rien dans le geste de l'homme ; seule l'image les réunit. */
  function venter(dt: number) {
    souffle += dt; if (!w.inEcho && !occupe && (rafale -= dt) <= 0) { rafale = 10.5 + 3.5 * Math.abs(Math.sin(t)); souffle = 0; if (lui && bx === B.place) setAnim(lui, 'leve_bras_deux', { relance: true }); }
    dx = .5 * Math.sin(t * 1.3) + penche(souffle); pendu.frame = potence(Math.round(dx), AU_MUR); poisson.pos.x = E.x + Math.round(dx); poisson.pos.z = E.z + Math.round(monte(dx));
  }
  function eclairer(dt: number) {
    const qui = w.puppets.get('echo_vieille') ?? elle, porte = qui.anim === 'leve_lampe_deux' || qui.anim === 'souffle', f = porte ? flamme(qui) : null, k = Math.min(1, dt * 10);
    // la main monte, l'ombre de tout ce qui est devant descend : à peine, sinon c'est sa propre réponse qui lui couperait la tête, à lui
    const z = L.z + (f ? (f.z - 52.75) * .12 : 0); feu.pos.z += (z - feu.pos.z) * k;
    // la vraie lampe est dans sa main, avec sa lueur à elle
    const u = f ? borne((f.z - 52.75) / 12, 0, 1) : 0, x = f ? f.x + 3 * u : L.x, zl = L.pied + (f ? (f.z - 52.75) * .6 : 0), h = tenueL;
    if (Math.hypot(x - h.x, zl - h.z) > 3) { h.dx = lampe.pos.x - x; h.dz = lampe.pos.z - zl; h.s = 0; } h.x = x; h.z = zl; h.s += dt; const e = borne(h.s / POSE, 0, 1), reste = 1 - e * e * (3 - 2 * e);
    lampe.pos.x = x + h.dx * reste; lampe.pos.z = zl + h.dz * reste; Object.assign(lueur.pos, { x: lampe.pos.x, z: lampe.pos.z + 21 });
    // de l'autre bout de la cour, on doit voir sa lampe monter : la rue s'éclaire avec elle, deux fois, et retombe entre les deux
    const haut = f ? borne((f.z - 71) / 11, 0, 1) : 0; feu.intensity = (w.inEcho ? jadis : eclat * (elle.anim === 'souffle' && f ? f.v : 1)) * (1 + .3 * haut); lueur.intensity = f ? feu.intensity * (.4 + .5 * haut) : 0; lueur.radius = 44 + 62 * haut;
  }
  /** Ce qui arrête la lumière, là, maintenant. */
  function obstacles() {
    const l: Occluder[] = [...COUR.occluders];
    const h = dresse * (1 - passe); if (h > .03) for (const b of BARRICADE) l.push({ kind: 'box', x0: b.x0 + tremble, x1: b.x1 + tremble, y0: P.panneaux.y - 1, y1: P.panneaux.y + 1, z0: b.z0 * h, z1: b.z1 * h, noSupport: true });
    w.room.occluders = l;
  }

  // ───── elle ─────
  function geste(anim: string, duree: number, depuis = 0) { setAnim(elle, anim, { relance: true, depuis }); gesteT = duree; }
  /** Des années de cette place : elle attend, elle lève sa lampe deux fois, elle attend. Jamais pendant qu'on dresse quelqu'un dans la cour : cela passerait pour une réponse. */
  function veiller(dt: number) {
    versElle -= dt; if (occupe || w.inEcho || eclat <= 0) return; if (gesteT > 0 && (gesteT -= dt) <= 0) setAnim(elle, 'attend', { fondu: POSE });
    if (vu >= .55 && gesteT < .5) geste('main_en_visiere', 2.2, elle.anim === 'main_en_visiere' ? elle.animTime : 0);
    if (dedans && !tenue && !debout() && gesteT <= 0 && (coutume -= dt) <= 0) { coutume = 28 + 10 * Math.abs(Math.sin(t * 3)); geste('leve_lampe_deux', 7.6); }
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
    lui.eyes = .7 * (vu >= .55 || souffle > VENT.tient + 1 ? 1 : borne((souffle - 1.1) * 2.5, 0, 1)); if (lui.anim === 'fige' || (lui.anim === 'leve_bras_deux' && lui.animTime > 6.4)) setAnim(lui, 'respire', { fondu: 1 });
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
  function suspendre() { const c = place(q = CORDE.repos); manteau = w.addObject('manteau_linge', c, 1, 0, { pickable: false }); }
  function lacher() { if (!tenue) return; tenue = false; tenueT = 0; for (const b of brins) b.alpha = 0; son('rope', POULIE, .5, .8); }
  function tirer(dt: number) {
    const p = w.player, d = ecart(p.pos, POULIE);
    if (tenue) {
      tenueT += dt; const libre = !neuf && (['use', 'cancel', 'bell', 'lantern'] as const).some(a => w.input.pressed(a)); neuf = false;
      if (libre || p.frozen || w.inEcho || d > CORDE.bout) lacher();
      // le lin mouillé pèse : on ne court pas avec
      const v = Math.hypot(p.vel.x, p.vel.y); if (v > 46) { p.vel.x *= 46 / v; p.vel.y *= 46 / v; }
      if (tenueT > 7 && vu > .15) w.behind('cour', { knocks: 3 });
    }
    if (!occupe) { const but = tenue ? borne(CORDE.repos + (d - d0) * CORDE.pas, CORDE.repos, .94) : tendu ? CORDE.repos : .93, dq = (but - q) * Math.min(1, dt * (tenue ? 6 : 2.4)); q += dq; if ((grince -= Math.abs(dq) * LONG) <= 0) { grince = 26; son('rope', place(q), .22, 1.2); } }
    if (manteau) Object.assign(manteau.pos, place(q));
    // de la poulie à la main
    const n = tenue ? Math.min(40, Math.ceil(d / 5)) : 0, main = { x: p.pos.x + (p.pos.x < POULIE.x ? 4 : -4), y: p.pos.y + 1, z: 14 };
    for (let i = 0; i < Math.max(n, brins.length); i++) { const b = brins[i] ?? (brins[i] = dessine({ frame: BRIN[i % 2]!, x: 0, y: 0 })), u = (i + .5) / Math.max(1, n); b.alpha = i < n ? 1 : 0; b.x = Math.round(POULIE.x + (main.x - POULIE.x) * u); b.y = POULIE.y + 1 + (main.y - POULIE.y) * u; b.z = Math.round(24 + (main.z - 24) * u - Math.sin(Math.PI * u) * Math.max(1, 9 - d / 22)); }
  }

  // ───── la cale ─────
  function mouliner(dt: number) {
    const p = w.player, la = tourne && !occupe && !p.frozen && !w.inEcho && ecart(p.pos, S.treuil!) < 30, tient = la && (w.input.held('use') || elan > 0), libre = dresse === 0, arret = libre ? B.place : B.butee, bout = hisse ? B.pente - 2 : B.depart; elan -= dt;
    if (tourne && !tient) { tourne = false; p.anim = null; }
    // la cale descend vers sa place : personne à la manivelle, elle y roule
    const pente = libre && bx > B.place && bx < B.pente, vise = tient ? (hisse ? -20 : 21) : pente ? 38 : 0;
    vb += (vise - vb) * Math.min(1, dt * (tient ? 1.7 : pente ? 1.5 : 10)); if (tient) { const k = Math.min(1, dt * 9); p.pos.x += (S.treuil!.x - p.pos.x) * k; p.pos.y += (S.treuil!.y - p.pos.y) * k; p.vel.x = p.vel.y = 0; p.facing = 'n'; p.anim = 'push_rotate'; }
    const n = borne(bx - vb * dt, arret, bout); if (Math.abs(vb) > .3 && n !== bx) {
      angle += (bx - n) * .16; bx = n; if (tient && (tic -= dt) <= 0) { tic = .5; w.noise(P.treuil, 230); } if (n === B.place) { vb = 0; taper(); w.run(arriver()); }
    } else if (bx === arret || bx === bout) { vb = 0; if (tient) { if (!libre) buter(dt); else resister(dt); } }
    if (roule !== Math.abs(vb) > .3) { roule = !roule; w.audio.loop('treuil', 'wheel', roule ? { ...P.treuil, gain: .55 } : null); }
    barque.pos.x = tas.pos.x = bx; manivelle.frame = MANIVELLE[((Math.floor((angle + tremble * .5) * 8 / 6.283) % 8) + 8) % 8]!;
  }
  /** La manivelle tressaute dans les mains et revient. */
  const secouer = (f: number) => { w.run(pendant(.5, k => { tremble = Math.sin(k * 22) * f * (1 - k); })); };
  /** La coque tape sa cale : ça s'entend, ça se voit, et la manivelle rend le coup. Il est dans la lumière de la lampe à présent : le vent ne tarde pas à la couper. */
  function taper() { if (w.time - buteA > 2) { buteA = w.time; son('beam', { x: bx, y: P.rail.y }, .8, .7); } w.camera.shake(1.4, .2); secouer(2.4); rafale = Math.min(rafale, 2.4); }
  /** Au bout de sa corde, elle ne va pas plus loin : on force, elle tressaute. */
  function resister(dt: number) { if ((force -= dt) > 0) return; force = .9; if (w.time - buteA > 2) { buteA = w.time; son('chain', P.treuil, .6, .8); } w.camera.shake(.5, .1); secouer(1.8); }
  /** La barque touche ce qu'on a dressé en travers : tout l'échafaudage tremble, la manivelle revient. À chaque essai, pas seulement au premier. */
  function buter(dt: number) {
    if ((force -= dt) > 0) return; force = 1.3; if (w.time - buteA > 2) { buteA = w.time; son('beam', { x: 604, y: P.rail.y }, .8, 1.1); }
    w.camera.shake(1, .16); w.run(pendant(.5, k => { tremble = Math.sin(k * 22) * 1.6 * (1 - k); if (retenue) retenue.frame = cable(...HAUBAN, Math.round(tremble * 2)); }));
  }
  /** Ce que la rue avait dressé en travers. Un nœud suffit, et tout le monde l'entend. */
  function* renverser(): Script {
    const p = w.player; w.flags.cour_barricade = 1; p.frozen = true; p.facing = 'n'; p.anim = 'pick'; son('grip', P.taquet, .7); yield .35; son('rope', P.taquet, .9, 1.1);
    if (retenue) { const r = retenue; retenue = null; w.run(pendant(.3, k => { r.frame = cable(...HAUBAN, Math.round(5 * Math.sin(k * 9))); r.z = 9 + 40 * k * k; r.alpha = k < .8 ? 1 : 0; })); } yield .3; p.anim = null; p.frozen = false;
    yield* pendant(.62, k => { dresse = 1 - k * k; }); dresse = 0; dessine({ frame: BARRICADE_A_TERRE, x: 528, y: 171, z: 0 }); const at = { x: 566, y: 160 };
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
    const p = w.player; occupe = true; p.frozen = true; p.vel.x = p.vel.y = 0; tourne = false; const v = geant(); if (v && v.pos.x > 300) v.state = 'retour';
    w.audio.hush?.({ depth: 1, fade: .6, keep: garde }); regard = vers; yield 1.6;
  }
  function rendre() { w.unload(); regard = null; w.player.frozen = false; w.player.anim = null; occupe = false; w.checkpoint('quai'); }
  /** Elle répond, comme tous les soirs. Puis on peut dormir. */
  function* repondre(): Script {
    geste('se_redresse', 99); yield 2.6; geste('leve_lampe_deux', 99); yield 1.6; son('lantern_raise', L, .5, .9); yield 1.4; son('lantern_raise', L, .5, .96); yield 3.6;
    geste('souffle', 99); yield 1.9; son('blow_out', L, 1); yield .32; eclat = 0; w.burst('ash', { x: L.x, y: L.y, z: L.z }, 3);
  }
  /** Quatre draps, du mât à la maison. Derrière, il n'y avait que le soir. */
  function* decrocher(): Script {
    const e = { ...D };
    for (let i = LES.length - 1; i >= 0; i--) {
      const s = les[i]!, a = s.x, b = i < LES.length - 1 ? les[i + 1]!.x + 3 : D.x1; son('sheet_off', { x: (a + b) / 2, y: D.y }, .75, .92 + i * .05);
      w.run(pendant(.5, k => { if (k >= 1) { s.alpha = 0; return; } const f = hang({ ...e, x0: a, x1: b }, LES[i]![0], 1 - k * k); s.frame = f.frame; s.z = D.z0; })); yield .34;
      if (i) w.setScreen('grand_drap', { x1: a }); if (lui && lui.x > a) { w.removePuppet('lui'); lui = null; }
      if (i === 2) { w.ambience.sunChannel = 'g'; w.post.flash = .3; tas.castsShadow = true; w.audio.hush?.(null, 3.5); }
    }
    yield .3; ouvrir(); w.burst('dust', { x: 480, y: D.y + 8, z: 4 }, 22);
  }
  /** Le drap à terre, le soleil dedans : l'ombre de la coque touche les deux quais. */
  function ouvrir() {
    tendu = false; w.setScreen('grand_drap', null); w.extraSprites = w.extraSprites.filter(s => !les.includes(s)); les = []; if (lui) { w.removePuppet('lui'); lui = null; }
    w.ambience.sunChannel = 'g'; tas.castsShadow = true; dessine({ frame: DRAP_A_TERRE, x: D.x0 - 4, y: 193, z: 0 }); w.setSolidShadow('coque', true, PONT, true);
  }
  function* reunir(): Script {
    const l = lui!; yield* prendre({ x: 440, y: 160 }, ['blow_out', 'lantern_raise', 'old_joy', 'man_call', 'belief_lock']); joue(l, 'leve_bras_deux', 2.4); yield* repondre(); w.weigh(.3); w.flags.cour = 1;
    // la lampe est éteinte : tout ce qu'elle cachait est là, d'un bord à l'autre
    rue.regarde({ x: 470, y: D.y, z: 40 }); yield 3.4; joue(l, 'ote_chapeau'); yield 1.9; son('old_joy', { x: V.x, y: P.loge.y }, .9); geste('tend_les_bras', 99); yield 3.6;
    l.facing = -1; joue(l, 'marche'); const x0 = l.x, z0 = l.z; while (l.x > D.x0 - 12) { l.x -= 21 / 60; l.z = Math.max(4, z0 - (x0 - l.x) * .24); yield 0; } w.removePuppet('lui'); lui = null; yield 1.6;
    const f = w.puppet('rentre', { kind: 'voisin', forme: 3, x: 323, z: P.loge.baie.z0, screenId: 'loge', facing: -1, scale: 1.05, anim: 'revient', alpha: 0 }); yield* pendant(.3, k => { f.alpha = k; }); yield 1.9; f.lookAt = { x: V.x + 6, z: 70 }; geste('rit', 99); rue.regarde({ x: 312, y: P.loge.y, z: 70 }); yield 4.4;
    fermer(false, .1); rue.rassure(); [3, 6, 9].forEach((i, n) => { w.run((function* (): Script { yield 1.2 + n * .7; rue.geste(i, 'leve_lampe'); yield 4.6; rue.geste(i, null); })()); });
    yield 2.4; regard = { ...CADRE }; yield* decrocher(); yield 2; rendre();
  }
  /** Un manteau, un chapeau. Elle y croit ; c'est même pour ça que ça marche. */
  function* mentir(): Script {
    yield* prendre({ x: 540, y: 165 }, ['blow_out', 'lantern_raise', 'old_joy']); yield 1; regard = { x: 380, y: 165 }; yield 1.2; yield* repondre(); w.flags.cour_lampe = -1; w.weigh(-.3); yield 1.6;
    son('old_joy', { x: V.x, y: P.loge.y }, .8, 1.05); geste('rit', 99); yield 4.4; geste('s_en_va', 99); yield 6.7; w.removePuppet('vieille'); yield .8; son('shutter', L, .4, .8); yield* pendant(1.2, k => { piece.alpha = k; }); yield .8;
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
    if (la === 1 && laVers === 1) return; la = laVers > la ? Math.min(laVers, la + dt / .4) : Math.max(laVers, la - dt / .4);
    elle.alpha = la; for (const g of rue.gens) g.p.alpha = g.parti ? Math.min(g.p.alpha, la) : la;
  }
  function regarder() {
    const x = w.player.pos.x, p = w.player.pos; dedans = dedans ? x > 298 : x > 338;
    if (dedans && !w.flags.cour_vue) { w.flags.cour_vue = 1; w.checkpoint('cour'); }
    w.camera.focus = regard ?? (versElle > 0 && !w.inEcho ? { x: 400, y: CADRE.y } : dedans ? { x: CADRE.x + 100 * borne((x - 676) / 80, 0, 1), y: CADRE.y } : null);
    if (occupe || w.inEcho) return; rue.regarde(vb > 2 ? { x: bx, y: P.rail.y, z: 40 } : x > 30 ? { x: p.x, y: p.y, z: 20 } : null);
  }
  const souvenirs = echos({
    presente: a => { laVers = a; }, lampe: k => { jadis = k; }, nuit: k => { noir = k; }, volets: (f, pas) => { fermer(f || peur > 0, pas); }, cadre: c => { regard = c; },
    geant: on => { const v = geant(); if (!v) return; if (on) { v.state = 'script'; v.anim = 'listen'; return; } v.state = 'retour'; sourd = 4; },
    musique: (id, f) => { musique = ''; w.audio.music(id, f); }, silence: (s, retour) => { w.audio.hush?.(s, retour); },
  });

  return {
    id: 'cour', room: COUR, echoes: souvenirs,
    init(monde, point) {
      w = monde; const f = w.flags, p = w.player, fini = point === 'quai' || point === 'sortie'; if (point === 'start') for (const k of ['cour', 'cour_vue', 'cour_barricade', 'cour_barque', 'cour_lampe']) delete f[k]; if (point === 'barque') f.cour_barricade = f.cour_barque = 1; if (fini) f.cour ??= 1; p.facing = fini ? 'n' : 'e';
      dresse = f.cour_barricade || fini ? 0 : 1; bx = f.cour_barque || fini ? B.place : B.depart; eclat = f.cour_lampe || fini ? 0 : 1;
      barque = w.addObject('barque', { x: bx, y: P.rail.y, z: B.z }, 8); tas = w.addObject('tas_barque', { x: bx, y: P.rail.y, z: B.z + B.pont }); tas.castsShadow = false;
      lampe = w.addObject('lampe_fenetre', { x: L.x, y: L.y - 2, z: L.pied }); lampe.castsShadow = false; feu = { id: 'vieille', pos: { x: L.x, y: L.y, z: L.z }, radius: L.portee, color: [1, .74, .4] as RGB, intensity: eclat, flicker: .12, castsShadow: true }; lueur = { id: 'lueur', pos: { ...feu.pos }, radius: 44, color: [...feu.color], intensity: 0, flicker: .12, castsShadow: false }; w.lights.push(feu, lueur);
      elle = w.puppet('vieille', { kind: 'vieille', x: V.x, z: P.loge.baie.z0, screenId: 'loge', scale: V.scale, anim: 'attend', facing: 1 });
      rue = new Foule(w, FENETRES.map((a, i) => ({ x: (a.x0 + a.x1) / 2, z: a.z0 + 1, screen: a.mur, forme: [4, 0, 9, 1, 8, 5, 2, 7, 6, 7, 4][i]!, facing: (i % 2 ? -1 : 1) as 1 | -1, scale: a.x1 - a.x0 < 18 ? .8 : .92 })));
      for (const v of vols) { v.s.y = w.room.screens.find(s => s.id === v.f.mur)!.y + 1; dessine(v.s); }
      manivelle = dessine({ frame: MANIVELLE[0]!, x: P.treuil.x + 14, y: P.treuil.y + 5, z: 5 }); pendu = dessine({ frame: potence(0, AU_MUR), ...E }); poisson = w.addObject('poisson_tole', { ...E }, 0, 0, { pickable: false });
      if (dresse) retenue = dessine({ frame: cable(...HAUBAN, 0), x: P.taquet.x, y: P.taquet.y, z: 9 }); else dessine({ frame: BARRICADE_A_TERRE, x: 528, y: 171, z: 0 });
      w.addObject('valet', { x: H.x, y: H.y, z: 0 }, 0, 0, { pickable: false, top: H.z }); if (!w.player.bag.includes('grand_manteau')) suspendre(); if (!w.player.bag.includes('chapeau')) w.addObject('chapeau', { ...H });
      w.hotspots.push({ id: 'taquet', ...P.taquet, r: 26, enabled: false }, { id: 'treuil', x: P.treuil.x, y: P.treuil.y + 6, r: 28, enabled: false, hint: true }, { id: 'corde', x: C.ax + 10, y: C.ay + 5, r: 26, enabled: false }, { id: 'manteau', x: place(CORDE.repos).x - 4, y: C.ay + 2, r: 24, enabled: false }, { id: 'lampe', x: L.x, y: L.y - 20, r: 42, enabled: false }, { id: 'valet', x: H.x, y: H.y, r: 34, enabled: false });
      piece = dessine({ frame: PIECE_VIDE, x: P.loge.baie.x0, y: P.loge.y + 1, z: P.loge.baie.z0, alpha: 0 }); if (f.cour_lampe || f.cour === -1) { w.removePuppet('vieille'); piece.alpha = 1; }
      if (fini) { ouvrir(); w.unload(true); if (f.cour === 1) { geste('rit', 99, 4); w.puppet('rentre', { kind: 'voisin', forme: 3, x: 323, z: P.loge.baie.z0, screenId: 'loge', facing: -1, scale: 1.05, anim: 'accoude' }); } }
      else {
        const e = D.x0 + (D.x1 - D.x0) / LES.length; w.setScreen('grand_drap', { ...D }); les = LES.map(([g, c], i) => { const x0 = Math.round(D.x0 + i * (e - D.x0)), x1 = Math.round(D.x0 + (i + 1) * (e - D.x0)); return dessine({ ...hang({ ...D, x0, x1: Math.min(D.x1, x1 + 3) }, g), tint: [...c] as RGB }); });
        lui = w.puppet('lui', { kind: 'fils', x: bx + OMBRE.dx, z: OMBRE.z, screenId: 'grand_drap', anim: 'fige', facing: 1, eyes: 0 });
      }
      const r0 = S.ronde0!, r1 = S.ronde1!; w.watchers.push({ id: 'ruelle', pos: { ...(point === 'start' ? r1 : r0) }, facing: -1, state: 'ronde', path: [{ ...r0 }, { ...r1 }], speed: 26, hearing: 100, heat: FLAIR, target: null, anim: 'idle', animTime: 0 });
      jouer('cour', 5); obstacles(); prises(); regarder(); w.checkpoint(point); if (!fini && f.cour_lampe && f.cour_barque) w.run(tropTard());
    },
    update(_, dt) {
      t += dt; const p = w.player, v = geant(), f = w.flags; volets(dt); assombrir(dt); venter(dt); veiller(dt); eclairer(dt); mouliner(dt); tirer(dt); suivre(); passe = borne(passe + (w.inEcho ? dt : -dt) * 1.1, 0, 1); if (retenue && dresse === 1) retenue.alpha = 1 - passe; obstacles(); rue.update(dt); presents(dt);
      if (!w.inEcho && musique !== 'cour') jouer('cour', 4);
      if (Math.floor(t * 20) !== Math.floor((t - dt) * 20)) { const assez = w.threshold(.8, 'confiance'); vu = occupe ? 0 : lire(); if (vu >= assez && (Math.abs(dx) < 1.5 || sansVent() >= assez)) vuA = w.time; }
      chercher(); guetter(dt); prises(); regarder(); if (peur > 0 && !w.inEcho && (peur -= dt) <= 0) { son('shutter_open', { x: 640, y: P.nord }, .35); fermer(false, .5); rue.rassure(); }
      souvenirs[0].r = tendu ? 118 : 0; souvenirs[1].r = f.cour_E1 ? 78 : 0;
      // près de sa lampe, la nôtre ne se remarque pas ; en plein soleil, aucune flamme ne chauffe
      if (sourd > 0 && !w.inEcho && (sourd -= dt) <= 0 && v && ecart(v.pos, p.pos) > 150) w.noise(p.pos, 520);
      if (v) { v.heat = occupe || sourd > 0 || (!tendu && p.pos.x > 350) ? 0 : eclat > .5 && ecart(p.pos, L) < 100 ? 62 : FLAIR; v.hearing = occupe || sourd > 0 ? 0 : 100; }
      if (!tendu && !occupe && p.pos.y < P.nord + 13 && Math.abs(p.pos.x - S.sortie!.x) < 20) { occupe = true; w.run(sortirAvecElle(w, () => w.goto('arche', 'start'), f => { regard = f; })); }
    },
    onUse(_, id) {
      const p = w.player; if (occupe || w.inEcho || !tendu) return; // la main partie juste avant un souvenir arrive pendant : elle ne prend rien
      if (id === 'treuil') { tourne = true; tic = force = 0; hisse = !!w.flags.cour_barque; elan = CRAN.s; vb = hisse ? Math.min(vb, -CRAN.v) : Math.max(vb, CRAN.v); }
      else if (id === 'lampe') garder();
      else if (id === 'valet') habiller();
      else if (id === 'taquet') w.run(renverser());
      else if (id === 'manteau' && manteau) { const m = manteau; manteau = null; son('sheet_off', m.pos, .35, 1.3); w.addObject('grand_manteau', { x: m.pos.x - 3, y: C.ay + 3, z: m.pos.z }, 0, 0, { pickable: true }); w.removeObject(m.uid); }
      else if (id === 'corde') {
        const i = p.bag.indexOf('grand_manteau'); if (!manteau && i >= 0) { p.bag[i] = null; suspendre(); son('sheet_on', POULIE, .4, 1.2); return; }
        tenue = neuf = true; tenueT = 0; d0 = ecart(p.pos, POULIE); son('grip', POULIE, .6);
      }
    },
    /** Posé sur le portemanteau, le chapeau se centre et le manteau descend sur les épaules. */
    onPlace(_, o) { if (o.pos.z < 30 || ecart(o.pos, H) > 12) return; if (o.model === 'grand_manteau') { Object.assign(o.pos, { x: H.x, y: H.y, z: 0 }); o.yaw = o.flip = 0; } else if (o.model === 'chapeau') Object.assign(o.pos, H); },
    onSignal(_, at) {
      if (occupe || eclat <= 0) return; if (w.time - vuA < SOUVIENT && lui) { w.run(reunir()); return; } if (w.time - fauxA < SOUVIENT) { w.run(mentir()); return; }
      if (at.x > 180 && elle.anim !== 'leve_lampe_deux') geste('main_en_visiere', 4.4);
    },
    onSnuffed() { regard = null; lacher(); tourne = false; },
    /** Sa vieille habitude s'entend aussi : on tourne la tête à temps pour la voir lever la lampe une deuxième fois. */
    onPuppetEvent(_, id, ev) { if (id === 'vieille' && ev === 'leve' && !occupe && !w.inEcho && w.time - leveeA > 3) { leveeA = w.time; son('lantern_raise', L, .45, .92); } },
  };
}
