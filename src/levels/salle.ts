/**
 * LA SALLE. Un théâtre d'ombres plein à craquer, où l'on attend depuis mille ans que quelqu'un finisse le conte.
 * Vérité et solutions du lieu : docs/SPOILERS_HISTOIRE.md, épisode 4 ; docs/SOLUTIONS.md. Cotes : salle.room.ts.
 * Le public : salle.gens.ts. Les ombres que la salle garde : salle.conte.ts ; de combien on en est loin : salle.presque.ts. Les souvenirs : salle.echos.ts. Le dernier balcon : salle.loin.ts.
 */
import type { DrawSprite, ItemId, Light, MusicId, Puppet, SfxId, Silence, Vec2 } from '../core/types';
import { attache, setAnim } from '../puppets/index';
import type { EchoScene, Level, Script, World } from './api';
import { aPortee, Bloque } from './bloque';
import { Conte } from './salle.conte';
import { CLOISON, CORDE, ETOILE, FLAMMES, RIDEAU, ROUE, roueScene, SOULEVE, TOMBE, TRAPPE_OUVERTE } from './salle.dessins';
import { GRAVURE, dernierSoir, signe, type Regie } from './salle.echos';
import { Salle } from './salle.gens';
import { Loin, preparer } from './salle.loin';
import { Presque, type Reste, type Tableau } from './salle.presque';
import { BALCON, ETOILES, FERME, JEU, PASSAGE, SALLE, SALLE_GEO as G, TOUT, TRAPPE } from './salle.room';
import { joue, pendant } from './seuil.echos';

const N = G.nord, A = G.axe, PORTE: Vec2 = { x: G.porte.x, y: N + 8 }, TROU: Vec2 = { x: (G.trappe.x0 + G.trappe.x1) / 2, y: (G.trappe.y0 + G.trappe.y1) / 2 };
/** Où l'on en est du conte. Le nom est celui du point de reprise. */
const ETAPES = ['start', 'epaules', 'perdu', 'fenetre', 'soir', 'revient', 'deux', 'signe', 'souffle', 'fin'] as const;
const E = Object.fromEntries(ETAPES.map((n, i) => [n, i])) as Record<(typeof ETAPES)[number], number>;
/** Ce que ses mains montrent à chaque étape, et ce que dure une fois, s. */
const MIMES = [['sonne', 6], ['mime_epaules', 11], ['mime_perdu', 11.4], ['mime_fenetre', 10.4], ['sonne', 6], ['mime_revient', 10.6], ['mime_deux', 8], ['sonne', 6], ['mime_souffle', 9], ['retient', 1e9]] as const;
/** Quand il ne reste qu'une chose à faire, elle ne montre plus que celle-là. */
const AIDES: Record<Reste, readonly [string, number]> = { hausse: ['mime_hausse', 8], baisse: ['mime_baisse', 8], grandit: ['mime_grandit', 7.6], allume: ['mime_allume', 7.4] };
/** L'instant de l'image à composer, s dans le geste : elle s'y arrête `TIENT` s. Une fois qu'on a tout vu, elle y va plus vite. */
const IMAGE: Partial<Record<string, number>> = { mime_epaules: 8.6, mime_perdu: 7, mime_fenetre: 6, mime_revient: 8.4, mime_hausse: 6.6, mime_baisse: 6.6, mime_grandit: 6.2, mime_allume: 4.9 }, TIENT = 4.5, VITE = 1.55;
/** Les tableaux à deux lampes. */
const TABLEAUX: Partial<Record<number, Tableau>> = { [E.epaules]: 'sur_les_epaules', [E.perdu]: 'grand_et_petit', [E.fenetre]: 'fenetre_allumee' };
const COUPLET = [0, 0, 0, 1, 1, 2, 2, 2, 3, 3];
const NOS: readonly ItemId[] = ['mannequin', 'cape_theatre', 'perche'];
/** px : l'arche, du sol à son faîte. */
const ARCHE = 44;
/** Le plus à l'ouest qu'il aille quand le rideau est tombé : devant lui, jamais dessous. */
const BORD = 27;
/** s à tenir une image pour que la salle y croie ; s où l'on peut encore reprendre la lampe posée devant elle */
const CROIRE = 1.3, DONNER = 1.7;
/** Son plongeon : sa durée, s, et à quel moment elle est tout au fond. */
const PLONGE = { s: .74, fond: .4 };
const borne = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v)), loin = (a: Vec2, b: Vec2) => Math.hypot(a.x - b.x, a.y - b.y);
interface Coeur { hero: { teleport(at: Vec2): void }; lamp: { power: number } }

export default function salle(): Level {
  const room = { ...SALLE, solids: [...SALLE.solids] }, echoes: EchoScene[] = [];
  let w!: World, gens!: Salle, conte!: Conte, elle: Puppet | null = null, balcon: Loin | null = null, reflet!: Light, chandelle!: Light, jour!: Light, /** ce que les gens éclairent eux-mêmes */ leur!: Light, partage = 0, t = 0, musique = '';
  let etape = 0, /** une scène se joue ; rien ne se juge */ occupe = false, /** et le héros ne bouge pas */ fige = false, tenu = 0, chaud = 0, manque = 0, donne = 0, present = 1;
  let mime = { nom: '' as string, t: 0, /** tour où l'image a été tenue, et ce qu'il en reste, s */ tenue: 0, garde: 0 }, /** ce qu'elle a déjà joué en entier */ connus = new Set<string>(), /** ce qui manque, depuis quand, et ce qu'elle en montre */ reste: Reste | null = null, manqueT = 0, aide: Reste | null = null, envers = 0, tourne = -9, /** 0 : à sa place ; sinon où en est son plongeon, 0..1 */ plonge = 0, /** 0..1, voir traverser */ vitre = 0, /** il est au bord de son trou */ pres = false, reaction = 0, petite!: DrawSprite, presque!: Presque, /** la moitié du tableau est faite, et on l'a vu */ demi = false, tientDemi = 0, dit = -9, /** ce que la salle croyait la dernière fois qu'on l'a entendue, et quand */ cru = 0, soupir = -9;
  let bloque!: Bloque, volant!: DrawSprite, corde!: DrawSprite, joints!: DrawSprite, /** 1 → 0 : le treuil et la trappe tirent l'un sur l'autre */ secousse = 0, grince = -9, tour = .12, pousse = 0, refuse = -9;
  let voile = false, derriere = false;
  let gauche = false, droite = false, coups: { at: number; n: number } | null = null, attente = 0, debut = 0, frappe = false;
  let ferme = false, arme = false, etait = false, cloche = -9, /** 0..1, de combien la corde a tiré les battants pendant le souvenir */ hisse = 0, rideau: DrawSprite | null = null, trappe: DrawSprite | null = null, pans: DrawSprite[] = [], ciel: DrawSprite[] = [], nuit = 0, /** revenue des coulisses, notre flamme tient un instant */ veille = 0;

  const son = (id: SfxId, at: Vec2, gain = 1, rate = 1, delay = 0) => { w.audio.sfx(id, { x: at.x, y: at.y, gain, rate, ...(delay ? { delay } : {}) }); };
  const jouer = (id: MusicId, fondu: number) => { if (musique !== id) { musique = id; w.audio.music(id, fondu); } };
  const tenir = () => { const p = w.player; occupe = fige = p.frozen = true; p.vel.x = p.vel.y = 0; }, rendre = () => { const p = w.player; p.anim = null; p.animSpeed = 1; occupe = fige = p.frozen = false; };
  const point = (id: string) => w.hotspots.find(h => h.id === id)!;
  function* aller(to: Vec2, vite = 52): Script { const p = w.player, d = loin(p.pos, to), de = { ...p.pos }; if (d < 2) return; p.facing = Math.abs(to.x - de.x) > Math.abs(to.y - de.y) ? (to.x > de.x ? 'e' : 'w') : to.y > de.y ? 's' : 'n'; p.anim = 'walk'; yield* pendant(d / vite, k => { p.pos.x = de.x + (to.x - de.x) * k; p.pos.y = de.y + (to.y - de.y) * k; }); p.anim = null; }

  // ───── ce qu'on a apporté ─────
  const ici = (id: ItemId) => w.player.bag.includes(id) || w.objects.some(o => o.model === id);
  /** Où chaque chose est restée, pour une partie reprise ou un aller-retour dans les coulisses. */
  function ranger() {
    for (const id of NOS) { const o = w.objects.find(q => q.model === id); if (o) w.flags['sl_' + id] = Math.round(o.pos.x) + 1000 * Math.round(o.pos.y) + 1e6 * o.yaw + 1e8 * o.flip + 1e9 * (o.castsShadow ? 1 : 2); else delete w.flags['sl_' + id]; }
    const l = w.lamps[0]!; w.flags.sl_rampe = l.carried ? 0 : Math.round(l.pos.x) + 1000 * Math.round(l.pos.y) + 1e6 * l.notch; w.flags.sl_etape = etape;
  }
  function remettre() {
    for (const id of NOS) { const v = w.flags['sl_' + id]; if (!v || w.player.bag.includes(id)) continue; const o = w.addObject(id, { x: v % 1000, y: Math.floor(v / 1000) % 1000, z: 0 }, Math.floor(v / 1e6) % 100, (Math.floor(v / 1e8) % 10) as 0); o.castsShadow = v < 2e9; }
    const v = w.flags.sl_rampe, s = SALLE.spawn.rampe!; w.lamps.push({ id: 'rampe', pos: v ? { x: v % 1000, y: Math.floor(v / 1000) % 1000, z: 0 } : { ...s, z: 0 }, carried: false, color: [1, .66, .4], intensity: .62, radius: 190, lit: etape < E.fin || w.flags.salle !== 1, notch: v ? (Math.floor(v / 1e6) % 10) as 0 | 1 | 2 : 0 });
  }
  function avancer(n: number) { etape = n; arme = etait = demi = false; tenu = chaud = tientDemi = cru = envers = 0; aide = reste = null; mime.nom = ''; presque.oublier(); if (n < E.fin) gens.agitation = .4; w.audio.musicPart?.(COUPLET[n]!); souvenirs(); ranger(); w.checkpoint(ETAPES[n]!); if (echoes[0] && t - cloche < 5) { cloche = -9; w.playEcho(echoes[0]); } }

  // ───── les côtés ─────
  /** Le rideau de l'ouest ne tombe que lorsque tout ce qu'il faut est de ce côté-ci. Quand il n'y a plus personne, il se relève : on peut aller rendre ce qu'on a pris. */
  function ouest(dt: number) {
    const plein = etape >= E.epaules && etape < E.fin && NOS.every(ici); if (plein !== ferme) { ferme = plein; const i = room.solids.indexOf(FERME); if (plein && i < 0) { w.room.solids.push(FERME); room.solids = w.room.solids; } else if (!plein) w.room.solids.splice(w.room.solids.indexOf(FERME), 1); if (t > 1) son(plein ? 'curtain_fall' : 'curtain_rise', { x: 8, y: N + 70 }); }
    const k = rideau!.z! / 150; rideau!.z = borne(rideau!.z! + (ferme ? -190 : 120) * dt, 0, 150); rideau!.alpha = k > .98 ? 0 : 1; rideau!.x = t - refuse < .6 ? Math.round(1.6 * Math.abs(Math.sin((t - refuse) * 11))) : 0; jour.intensity = .95 * k * (1 - .8 * nuit);
    const p = w.player, face = p.pos.y > PASSAGE.y0 && p.pos.y < PASSAGE.y1, ouestVoulu = !occupe && !w.inEcho && face && p.facing === 'w' && w.input.move.x < -.3;
    // tombé, il ne cache jamais celui qui est dessous
    if (ferme && p.pos.x < BORD) p.pos.x = Math.min(BORD, p.pos.x + 90 * dt);
    // il ne part ni sans sa lanterne, ni au milieu du conte : le velours cède d'un doigt, et il se retourne vers ce qui le retient
    pousse = ouestVoulu && (ferme ? p.pos.x < BORD + 2 : p.pos.x < PASSAGE.x + 4 && !w.lantern.carried) ? pousse + dt : 0; if (pousse > .22 && t - refuse > 1.2) { pousse = 0; w.run(rester()); return; }
    if (ouestVoulu && !ferme && w.lantern.carried && p.pos.x < PASSAGE.x) { occupe = true; ranger(); w.goto('coulisses', 'retour'); }
    if (p.pos.x < PASSAGE.x + 2 && !(face && !ferme && w.lantern.carried)) p.pos.x = PASSAGE.x + 2;
  }
  function* rester(): Script {
    const p = w.player, l = w.lantern, vers = l.carried ? { x: A, y: N } : { x: l.pos.x, y: l.pos.y }; tenir(); refuse = t; if (ferme) son('cape', { x: 8, y: p.pos.y }, .7, .8); p.anim = 'refuse'; yield .5; p.anim = null; yield 0; yield* aller({ x: BORD + 12, y: p.pos.y }, 46);
    p.facing = Math.abs(vers.x - p.pos.x) > Math.abs(vers.y - p.pos.y) ? 'e' : vers.y > p.pos.y ? 's' : 'n'; w.camera.focus = { x: vers.x, y: Math.max(N + 20, vers.y - 20) }; yield 1; w.camera.focus = null; refuse = t; rendre();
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
  /** Le petit s'en va par la gauche, là où la lampe qu'on déplace l'enverra : elle le montre de l'autre main. Elle ne pivote pas sous nos yeux : elle plonge, et reparaît de l'autre côté. Vrai tant qu'elle n'est pas reparue. */
  function retourner(p: Puppet, dt: number): boolean {
    const cote = etape === E.perdu ? -1 : 1; if (etape >= E.souffle && !plonge || !plonge && p.facing === cote) return false; plonge += dt / PLONGE.s; const k = plonge < PLONGE.fond ? plonge / PLONGE.fond : borne((1 - plonge) / (1 - PLONGE.fond - .1), 0, 1);
    if (plonge >= PLONGE.fond && p.facing !== cote) { p.facing = cote; p.allure = 1; mime = neuf(MIMES[etape]![0]); setAnim(p, mime.nom, { depuis: 0, relance: true }); } p.z = -Math.round(G.trou.h * k * k * (3 - 2 * k)); if (plonge >= 1) p.z = plonge = 0; return plonge > 0;
  }
  /** Elle montre, elle attend, elle montre encore. Qu'on s'approche ou qu'on sonne, elle recommence. Quand il se passe quelque chose, elle lâche tout pour regarder. */
  function montrer(dt: number) {
    const p = elle; if (!p) return; const l = w.lantern.carried ? w.player.pos : w.lantern.pos; p.lookAt = { x: l.x, z: borne(G.trou.y1 - l.y, 8, 60) };
    p.forme = demi && !aide ? 1 : 0; const f = attache(p, 'flamme'); petite.alpha = borne((petite.alpha ?? 0) + (f && !plonge ? dt : -dt) / .14, 0, p.alpha); if (f) { petite.frame = FLAMMES[p.anim === 'mime_revient' ? 'petite' : 'grande'][Math.floor(t * 7) % 3]!; petite.x = Math.round(f.x); petite.z = Math.round(f.z); }
    if (retourner(p, dt)) return;
    const h = w.player.pos, la = Math.abs(h.x - A) < G.trou.x1 - A + 30 && h.y > G.trou.y0 - 42, vient = la && !pres; pres = la;
    // ce qui manque doit durer un peu avant qu'elle change d'avis : une lampe qu'on déplace passe par tous les défauts
    const voulu = TABLEAUX[etape] && etape !== E.perdu && tenu === 0 && !occupe ? presque.reste : null; if (voulu !== reste) { reste = voulu; manqueT = 0; } manqueT += dt; if (manqueT > (reste ? 1.4 : .6)) aide = reste;
    if (reaction > 0) { reaction -= dt; if (reaction > 0) return; mime.nom = ''; } if (occupe || w.inEcho) { if (p.anim !== 'retient' && p.anim !== 'souffle' && p.anim !== 'soulagee') geste(p, 'retient'); return; }
    const [veut, dure] = aide ? AIDES[aide] : MIMES[etape]!; if (mime.nom !== veut) { mime = neuf(veut); geste(p, veut); return; }
    // de près, ou tant qu'une moitié attend l'autre, elle ne s'arrête plus ; et jamais au milieu d'une phrase
    mime.t += dt; if (p.anim === 'retient') { if (veut !== 'retient' && (vient || demi || mime.t > (pres ? 1.2 : 3))) remontrer(); return; }
    const cle = IMAGE[veut], T = cle === undefined ? mime.t : p.animTime, tour = Math.floor(T / dure), k = T % dure; if (cle !== undefined && mime.tenue <= tour && k >= cle) { mime.tenue = tour + 1; mime.garde = TIENT; }
    mime.garde -= dt; p.allure = mime.garde > 0 ? 0 : connus.has(veut) ? VITE : 1; if (k > dure - .3) { connus.add(veut); if (veut === 'sonne' || tour >= 1 && !pres && !demi) { geste(p, 'retient'); mime.t = 0; } }
  }
  /** Depuis le début. */
  function remontrer() { const veut = mime.nom || MIMES[etape]![0]; if (!elle || occupe || reaction > 0 || elle.anim === veut && mime.t < 1.2) return; elle.allure = 1; setAnim(elle, veut, { depuis: 0, relance: true }); mime = neuf(veut); }
  function reagit(anim: 'oui' | 'non') { if (!elle || reaction > 0) return; geste(elle, anim); reaction = 1.9; }

  // ───── les tableaux ─────
  function* croire(): Script { son('belief_lock', { x: A, y: N }, .8); w.audio.sfx('gasp', { x: A, y: G.sud + 40, gain: .7, rate: 1.05 }); gens.tous('penche', p => p.q * .25); reagit('oui'); yield 1.6; }
  function* perdre(m: NonNullable<ReturnType<Conte['lire']>>): Script {
    occupe = true; const vers = m.b.x > m.a.x ? 1 : -1; conte.garderDeux(m); yield* croire(); son('child_two', { x: m.b.x, y: N }, .5, 1); yield .5; yield* conte.perdre(vers); gens.tous('droit', p => p.q * 1.6); son('child_two', { x: m.b.x + vers * 80, y: N }, .16, .94); yield 1.4;
    const pere = conte.pere!; yield* conte.aller(pere, conte.borne(pere.x < A ? Math.min(pere.x, G.toile.x0 + 34) : Math.max(pere.x, G.toile.x1 - 34))); w.flags.sl_pere = Math.round(pere.x); occupe = false; avancer(E.fenetre);
  }
  function* eclairer(m: NonNullable<ReturnType<Conte['lire']>>): Script {
    occupe = true; conte.garderFenetre(m); w.flags.sl_fen = Math.round(m.a.x); yield* croire(); yield .6; gens.tous('droit', p => p.q); const pere = conte.pere; if (pere) { const to = conte.attend('pere'); yield* conte.aller(pere, to); yield* conte.bondir(pere, 1); w.flags.sl_pere = Math.round(to); }
    yield .5; occupe = false; avancer(E.soir);
  }
  function* rentrer(m: { x: number; z: number; h: number }): Script {
    occupe = true; conte.garderEnfant(m); const f = conte.fenetre!, e = conte.enfant!, p = conte.pere; yield* croire(); w.audio.sfx('child_two', { x: e.x, y: N, gain: .7, rate: 1, takes: [1, 2] }); yield* conte.descendre(e); yield .3; yield* conte.aller(e, conte.attend('enfant'), 30); w.flags.sl_enf = Math.round(e.x);
    if (p) yield* conte.bondir(p); yield* conte.bondir(e); yield .8; // une moitié de la salle y croit, puis l'autre ; jamais les deux
    for (const o of [p, f, e]) if (o) o.sure = false; gens.tous(q => (q.s.cote < 0 ? 'gauche' : 'droite'), q => q.q); son('belief_break', { x: A, y: N }, .35, .8); yield 1; occupe = false; avancer(E.deux);
  }
  /** De combien on en est loin : la salle se penche d'autant, et retombe. Une moitié bien faite est vue pour elle-même : des nuques qui se tournent vers elle, et la même figure se fige dans le trou. Sans un bruit : ce n'est qu'une moitié. */
  function approchant(dt: number, id: Tableau, juste: boolean) {
    presque.lire(dt, id); const q = presque.moitie; tientDemi = borne(tientDemi + (q ? dt : -dt), 0, .7);
    if (!demi && tientDemi >= .6) { demi = true; if (!juste && t - dit > 2.5) { dit = t; w.run((function* (): Script { gens.tous(p => (p.s.rang < 4 && p.q < .3 ? (p.s.x < A ? 'droite' : 'gauche') : null), p => p.q * 1.6); yield 1.9; gens.tous(p => (p.vers === 'gauche' || p.vers === 'droite' ? 'droit' : null), p => p.q * 2); })()); } } else if (demi && tientDemi <= 0) demi = false;
    if (tenu > 0) return; const n = presque.note, k = n < .1 ? 0 : ((n - .1) / .9) ** 1.15; gens.pencher(k); gens.agitation = .4 - .3 * k;
    // un souffle retenu, passé la moitié du chemin, d'autant plus net qu'on approche ; en deçà, rien : une fausse piste ne s'encourage pas. Et quand cela se défait de haut, quelqu'un tousse
    if (k > cru + .14) { if (n < .5) cru = k; else if (t - soupir > 5) { w.audio.sfx('gasp', { x: A, y: G.sud + 40, gain: .06 + .8 * (n - .5), rate: .92 }); soupir = t; cru = k; } }
    else if (k < cru - .2 && t - soupir > 2.5) { if (cru > .5) { gens.tousse(gens.gens[7 + Math.floor(t * 7) % 40]!, .3); soupir = t; } cru = k; }
  }
  /** L'arche posée près de la toile cache le jour qu'elle y ouvre, et l'on juge mal ce qu'on fabrique : elle se laisse voir au travers, sauf quand il s'en approche. */
  function traverser(dt: number) {
    const a = w.objects.find(o => o.model === 'cape_theatre'), j = etape === E.fenetre && !occupe ? presque.jour : null; if (!a) return; const d = a.pos.y - N, p = w.player.pos;
    const cache = j && Math.abs(a.pos.x - j.x - j.w / 2) < 30 ? (Math.min(j.y + j.h, ARCHE - d) - Math.max(j.y, -d)) / j.h : 0, veut = cache > .3 && Math.hypot(p.x - a.pos.x, p.y - a.pos.y) > 30 ? 1 : 0; vitre = borne(vitre + (veut ? dt : -dt) * 2.4, 0, 1);
    for (const o of w.objects) if (o === a || o.model === 'perche') o.trame = vitre && Math.hypot(o.pos.x - a.pos.x, o.pos.y - a.pos.y) < 26 ? vitre : undefined;
  }
  const enMain = () => w.lantern.carried || w.lamps.some(l => l.carried);
  function juger(dt: number) {
    const tableau = TABLEAUX[etape]; if (tableau) {
      // une image se pose : tant qu'une flamme est dans la main, la salle se penche et attend. Et le petit s'en va du côté qu'elle a montré
      const vu = conte.lire(tableau), droite = etape === E.perdu && !!vu && vu.b.x > vu.a.x, m = vu && !droite && !enMain() ? vu : null, av = tenu; approchant(dt, tableau, !!vu && !droite); tenu = borne(tenu + (m ? dt : -dt * 1.6), 0, CROIRE);
      envers = droite && !enMain() ? envers + dt : 0; if (envers > 1 && envers - dt <= 1) reagit('non');
      if (m) w.setBelief('conte', .25 + .75 * tenu / CROIRE, { x: Math.min(m.a.x - m.a.w / 2, m.b.x - m.b.w / 2) - 4, y: 0, w: Math.max(m.a.w, m.b.w) + Math.abs(m.a.x - m.b.x) + 8, h: Math.max(m.a.z + m.a.h, m.b.z + m.b.h) + 4 }); else if (av > 0) w.setBelief('conte', tenu / CROIRE * .4, { x: A - 40, y: 0, w: 80, h: 90 });
      if (m && av === 0) { son('belief_rise', { x: m.a.x, y: N }, .5); gens.tous('penche', p => p.q * .6); } if (tenu < CROIRE) return;
      tenu = 0; w.setBelief('conte', 0, { x: A - 40, y: 0, w: 80, h: 90 }); prendre(etape === E.fenetre ? [m!.a] : [m!.a, m!.b]); if (etape === E.epaules) { w.run((function* (): Script { occupe = true; yield* croire(); yield .4; occupe = false; avancer(E.perdu); })()); } else w.run(etape === E.perdu ? perdre(m!) : eclairer(m!));
    } else if (etape === E.revient) approcher(dt);
    else if (etape === E.souffle) donner(dt);
  }
  /** Ce qu'il a composé devient vrai : l'encre entre dans chaque ombre, l'une après l'autre. */
  function prendre(l: { x: number; z: number; w: number; h: number }[]) { l.forEach((q, i) => w.setBelief('pris' + i, 1, { x: q.x - q.w / 2 - 4, y: Math.max(0, q.z - 3), w: q.w + 8, h: q.h + 7 }, false, { reelle: 1 })); }
  /** Il grandit en approchant ; on ne le perd pas ; il finit au bord de la lumière. */
  function approcher(dt: number) {
    const m = conte.portee(dt), f = conte.fenetre!; if (m === undefined) return; const av = conte.marche.vu, vu = conte.marche.update(m, .1); if (m) w.setBelief('conte', .2 + .8 * vu, { x: m.x - m.h * .4, y: 0, w: m.h * .8, h: m.z + m.h + 3 }); else w.setBelief('conte', 0, { x: A, y: 0, w: 1, h: 1 });
    if (vu > .12 && av <= .12) { gens.tous('penche', p => p.q * .7); son('belief_rise', { x: m?.x ?? A, y: N }, .4); } if (vu > .4 && !derriere) { derriere = true; w.behind('salle', { knocks: 2, at: { x: G.porte.x - 6, y: N + 26 } }); }
    if (conte.marche.perdu && av > .12) { gens.tous(p => (p.s.cote < 0 ? 'gauche' : 'droite'), p => p.q * .4); w.audio.sfx('gasp', { x: A, y: G.sud + 40, gain: .5, rate: .86 }); if (av > .5) reagit('non'); w.run((function* (): Script { yield 1.6; if (etape === E.revient && !occupe) gens.tous('droit', p => p.q); })()); }
    if (vu < 1 || !m) return; if (Math.abs(m.x - f.x) < f.demi + 34) { w.setBelief('conte', 0, { x: A, y: 0, w: 1, h: 1 }); prendre([{ x: m.x, z: m.z, w: m.h * .7, h: m.h }]); w.run(rentrer(m)); }
    else { const c = f.x > m.x ? 'droite' : 'gauche'; if (gens.gens[3]!.vers !== c) gens.tous(p => (p.q < .6 ? c : 'penche'), p => p.q * .8); }
  }

  // ───── les deux moitiés ─────
  function repondre(cote: -1 | 1) {
    if (etape !== E.deux) { if (!occupe && etape > 0 && etape < E.fin) w.run((function* (): Script { gens.moitie(cote, cote < 0 ? 'leve' : 'droite', p => p.q * .5 + (p.q > .5 ? 99 : 0)); yield 1.7; if (etape !== E.deux) gens.moitie(cote, 'droit'); })()); return; }
    if (cote < 0 ? gauche : droite) return; if (cote < 0) gauche = true; else droite = true; gens.moitie(cote, 'leve');
    w.run((function* (): Script { for (let i = 0; i < 10; i++) { yield .09 + .09 * Math.abs(Math.sin(i * 7)); const x = A + cote * (30 + 190 * Math.abs(Math.sin(i * 3.7))), y = G.sud + 30 + (i % 7) * 20; if (cote < 0) son('lantern_light', { x, y }, .16, 1.1 + .3 * Math.sin(i)); else son('knock', { x, y }, .3, .8 + .25 * Math.abs(Math.sin(i * 2))); } })());
    for (const o of [conte.pere, conte.enfant]) if (o && (cote < 0) === (o === conte.pere)) o.sure = true; if (gauche && droite) w.run(tomber());
  }
  /** Un coup à la porte : la moitié droite se retourne vers elle, puis revient. Ce n'est pas l'heure, et celle du trou le dit ; sauf quand c'est d'eux qu'on a besoin. */
  function entendre() {
    if (occupe || w.inEcho || etape >= E.fin || t - tourne < 2) return; tourne = t; gens.tous(p => (p.s.cote > 0 && p.q < .75 && p.vers !== 'leve' ? 'droite' : null), p => .1 + p.q * .4 + p.s.rang * .03); if (etape !== E.deux) reagit('non');
    w.run((function* (): Script { yield 1.7; gens.tous(p => (p.s.cote > 0 && p.vers === 'droite' ? 'droit' : null), p => p.q * .8); })());
  }
  /** Les planches s'abattent, de la scène au fond. Puis plus rien ; puis ils se voient. */
  function* tomber(): Script {
    tenir(); if (conte.fenetre) conte.fenetre.sure = true; yield 1.5; w.audio.hush?.({ depth: .8, fade: .8, keep: ['corps', 'beam', 'plank_fall', 'gasp'] }); w.camera.bounds = TOUT; w.camera.focus = { x: A, y: 449 }; gens.agitation = 0; yield 2.3; son('beam', { x: A, y: G.cloison.y0 }, .6, .8); yield .7;
    for (const [i, s] of [...pans].entries()) { w.run((function* (): Script { const z0 = 0; yield* pendant(.42, k => { s.z = z0 - 34 * k * k; s.alpha = 1 - k * k * .9; }); w.extraSprites = w.extraSprites.filter(q => q !== s); son('plank_fall', { x: A, y: s.y }, .6, .9 + .05 * (i % 3)); w.camera.shake(1.2, .12); for (const c of [-1, 1]) w.burst('dust', { x: A + c * 6, y: s.y - 8, z: 6 }, 7); })()); yield .2; } pans = [];
    w.flags.sl_cloison = 1; gens.biais = false; w.run(pendant(3, k => { partage = k * k * (3 - 2 * k); })); /* les deux dernières planches touchent encore le sol */ w.audio.hush?.({ depth: 1, fade: .5, keep: ['corps', 'plank_fall'] }); yield 2.2;
    // une nuque pivote. Puis deux cents.
    const p0 = gens.gens.find(p => p.s.rang === 3 && p.s.cote < 0)!; gens.montre(p0, 'droite'); yield 1.5; gens.tous(p => (p.s.cote < 0 ? 'droite' : 'gauche'), p => .1 + loin(p.s, p0.s) * .006 + p.q * .8); yield 5.2;
    w.weigh(.05); w.camera.focus = { x: A, y: N + 20 }; yield 2.6; w.camera.focus = null; w.camera.bounds = JEU; w.audio.hush?.(null, 4); gens.regarder(); gens.agitation = .4; w.sketch('deux_moities'); rendre(); avancer(E.signe);
  }
  function cloison() { if (w.flags.sl_cloison) return; const c = G.cloison; for (let y = c.y0 + CLOISON.long, i = 0; y <= c.y1 + 6; y += CLOISON.long, i++) pans.push({ frame: CLOISON.pans[(i * 2) % 3]!, x: A, y, z: 0, alpha: 1 }); w.extraSprites.push(...pans); }

  // ───── frapper à la porte ─────
  function* toc(): Script {
    const p = w.player; frappe = true; p.frozen = true; p.facing = 'n'; let premier = true; const x0 = p.pos.x, y0 = p.pos.y, dx = borne(borne(x0, PORTE.x - 9, PORTE.x + 9) - x0, -13, 13), dy = borne(N + 14 - y0, -14, 0);
    for (;;) {
      if (!premier) attente--; p.anim = null; yield 0; yield* aPortee(w, premier ? x0 + dx : p.pos.x, premier ? y0 + dy : p.pos.y, 'knock', .13); premier = false; son('knock', PORTE, 1, .84); w.camera.shake(.5, .08); w.call('knock');
      coups = coups && t - coups.at < 1.6 ? { at: t, n: coups.n + 1 } : { at: t, n: 1 }; if (coups.n === 1) entendre(); else if (coups.n === 2) repondre(1); yield .13; const fin = t + .1; yield () => attente > 0 || t >= fin; if (attente <= 0 && !w.input.pressed('use')) break;
    }
    p.anim = null; frappe = false; if (!fige) p.frozen = false;
  }

  // ───── la fin ─────
  function donner(dt: number) {
    const l = w.lantern, p = l.pos; if (l.carried) arme = true; const dx = Math.max(0, Math.abs(p.x - A) - (G.trou.x1 - A)), pres = arme && !l.carried && l.lit && dx < 22 && p.y > G.trou.y0 - 20; donne = pres ? donne + dt : 0; if (donne > 0 && donne - dt <= 0) { gens.applaudit = 0; gens.tous('penche', q => q.q * .8); reagit('oui'); } else if (!pres && etait) gens.tous('droit', q => q.q); etait = pres;
    // tant que la lampe est à nous, le chemin de la trappe est couvert d'applaudissements
    const d = loin(w.player.pos, TROU); gens.applaudit += ((l.carried ? borne((150 - d) / 90, 0, 1) : 0) - gens.applaudit) * Math.min(1, dt * 1.6); if (gens.applaudit < .02) gens.applaudit = 0; if (donne > DONNER) w.run(souffler());
  }
  /** Elle souffle. */
  function* souffler(): Script {
    tenir(); const p = w.player, s = elle!; gens.applaudit = 0; gens.agitation = 0; const tu: Silence = { depth: 1, fade: 1.6, keep: ['corps', 'blow_out', 'prompter_breath', 'seat_up'] }; w.audio.hush?.({ ...tu, brule: 5 }); jouer('silence', 2.4); s.facing = w.lantern.pos.x > A ? 1 : -1; geste(s, 'souffle'); reaction = 99; w.camera.focus = { x: A, y: N + 38 }; if (loin(p.pos, w.lantern.pos) < 16) yield* aller({ x: p.pos.x + (p.pos.x < A ? -14 : 14), y: p.pos.y - 8 }, 30); p.facing = p.pos.x < A ? 'e' : 'w';
    yield 4.1; w.audio.sfx('prompter_breath', { x: A, y: G.trou.y1 }); yield 1; w.audio.hush?.({ ...tu, fade: 0 }); eteindre();
    // le souffle passe sur la salle : les petites lampes, un rang après l'autre
    for (let r = 0; r < G.rangs.n; r++) { gens.tous(q => (q.s.rang === r ? 'droit' : null), q => q.q * .16); yield .17; } yield* pendant(1.2, k => { nuit = k; }); w.removePuppet('souffleuse'); elle = null; w.weigh(.35); yield* sieges();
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
  function nuitVide() { gens.vider(); nuit = 1; conte.effacer(); if (elle) { w.removePuppet('souffleuse'); elle = null; } ciel = ETOILES.map((e, i) => ({ frame: ETOILE[e.r > 1 ? 2 : i % 4 === 0 ? 1 : 0]!, x: A + e.x, y: N + .5, z: e.z - 4 })); w.extraSprites.push(...ciel); }
  /** On s'en va. Ils applaudissent encore. */
  function* descendre(): Script {
    const p = w.player; tenir(); w.setBelief('conte', 0, { x: A, y: 0, w: 1, h: 1 });
    // il ne part ni sans sa lanterne, ni sans le pantin : il se retourne vers ce qu'il oublie
    const oubli = !w.lantern.carried ? w.lantern.pos : !p.bag.includes('mannequin') ? w.objects.find(o => o.model === 'mannequin')?.pos : null; if (oubli) { p.facing = oubli.x > p.pos.x ? 'e' : 'w'; w.camera.focus = { x: oubli.x, y: oubli.y - 20 }; yield .5; p.anim = 'refuse'; yield 1.1; p.anim = null; w.camera.focus = null; rendre(); return; }
    if (w.flags.salle !== 1) { w.flags.salle = -1; w.weigh(-.3); gens.applaudit = 1; } const bord = G.trappe.y0 - 7; if (p.pos.y > bord) { if (p.pos.x > G.trappe.x0 - 7 && p.pos.x < G.trappe.x1 + 11) yield* aller({ x: p.pos.x < TROU.x ? G.trappe.x0 - 7 : G.trappe.x1 + 11, y: p.pos.y }); yield* aller({ x: p.pos.x, y: bord }); } p.facing = 'e';
    // trop grands pour la trappe : ils restent au bord
    for (const [i, id] of (['cape_theatre', 'perche'] as const).entries()) { const k = p.bag.indexOf(id); if (k < 0) continue; p.anim = 'place'; yield .2; p.bag[k] = null; w.addObject(id, { x: G.trappe.x1 + 30 + i * 6, y: G.trappe.y0 - 8 + i * 22, z: 0 }, 4, 0, { pickable: false }); son('item_put', TROU, .6); yield .35; p.anim = null; }
    // l'échelle est contre le bord du fond : il s'y tourne, cherche le barreau du pied, et descend droit, sur l'image du trou
    ranger(); yield* aller({ x: G.trappe.echelle, y: bord }); p.facing = 'n'; w.room.solids.splice(w.room.solids.indexOf(TRAPPE), 1); yield .12; p.anim = 'descend'; const y = p.pos.y, y1 = G.trappe.y0 + 2; yield* pendant(.25, k => { p.pos.y = y + (y1 - y) * k; }); p.anim = 'climb'; w.run(w.fade(1, 1.2)); yield* pendant(1.2, k => { p.pos.y = y1 + 31 * k; }); p.visible = false; yield .2; w.goto('dessous', 'start');
  }

  // ───── entrer ─────
  /** Du dernier balcon : la salle attend dans le noir. Une petite lumière entre par la gauche. */
  function* arriver(): Script {
    tenir(); w.post.fade = 1; w.camera.bounds = BALCON; w.camera.focus = { x: BALCON.x + BALCON.w / 2, y: BALCON.h / 2 }; w.camera.snap(); balcon = new Loin(w, true); const b = balcon, h = b.heros, x0 = h.x; yield* w.fade(0, 1.6); yield 1.2;
    b.marche = true; h.alpha = 1; yield* pendant(3.4, k => { h.x = x0 + 26 * k; b.clarte = k * k * (3 - 2 * k); if (k > .3 && b.groupes[0]!.dans === 0 && !b.vus) { b.vus = true; b.regarder(0, g => .2 + g.rang * .05 + g.q * .7); } }); b.marche = false; w.audio.loop('foule', 'crowd', { x: A, y: G.sud + 60, gain: .16 }); yield 3.2;
    yield* w.fade(1, .5); b.vider(); balcon = null; w.flags.sl_vu = 1; w.camera.bounds = JEU; w.camera.focus = null; w.camera.snap(); murmurer(); w.run(w.fade(0, .7)); w.player.facing = 'e'; rendre();
  }
  function murmurer() { gens.agitation = .8; w.audio.loop('foule', 'crowd', { x: A, y: G.sud + 60, gain: .5 }); }
  /** La clochette : tout le monde se tait. */
  function* silence(): Script { occupe = true; w.audio.loop('foule', 'crowd', null); gens.regarder(); gens.agitation = .35; yield 1.7; gens.tousse(gens.gens.find(p => p.s.cote > 0 && p.s.rang === 2 && !p.petite)!, .5); yield 1.2; occupe = false; avancer(E.epaules); }
  const regie: Regie = { gens: () => gens, roue: k => { tour = .12 - k; hisse = k / 3; }, present: k => { present = k; }, trappe: () => ouvrirTrappe(), fini: (id, entier) => { hisse = 0; if (id === 'dernier_soir') { conte.rendre(); w.run((function* (): Script { yield .3; avancer(E.revient); })()); } else if (entier) { w.run((function* (): Script { yield .3; avancer(E.souffle); })()); } } };
  function souvenirs() { echoes.length = 0; if (etape === E.soir) echoes.push(dernierSoir(regie)); if (etape === E.signe) echoes.push(signe(regie)); }

  return {
    id: 'salle', room, echoes, gravures: [GRAVURE],
    init(m, cp) {
      w = m; room.solids = w.room.solids; reflet = w.lights.find(l => l.id === 'reflet')!; chandelle = w.lights.find(l => l.id === 'chandelle')!; jour = { ...PASSAGE.lumiere, pos: { ...PASSAGE.lumiere.pos } }; leur = { id: 'leur', pos: { x: 116, y: G.sud + 112, z: 46 }, radius: 190, color: [1, .7, .38], intensity: 0, flicker: .1, castsShadow: false }; w.lights.push(jour, leur); w.camera.bounds = JEU;
      const f = w.flags, n = ETAPES.indexOf(cp as (typeof ETAPES)[number]); etape = n > 0 ? n : f.sl_etape ?? 0; musique = ''; jouer(etape === E.fin && f.salle === 1 ? 'silence' : 'salle', 3); w.audio.musicPart?.(COUPLET[etape]!);
      // pour essayer un tableau tout seul, avec ce qu'il demande
      if (n > 0 && f.sl_etape === undefined) { for (const id of NOS) if (!ici(id)) w.player.bag[w.player.bag.indexOf(null)] = id; if (etape > E.fenetre) { f.sl_fen = 262; f.sl_pere = 194; } else if (etape === E.fenetre) f.sl_pere = 128; if (etape > E.revient) f.sl_enf = 332; if (etape > E.deux) f.sl_cloison = 1; if (etape === E.fin) f.salle ??= 1; }
      remettre(); presque = new Presque(w); bloque = new Bloque(w); conte = new Conte(w); gens = new Salle(w, f.salle === 1); if (f.sl_cloison) gens.biais = false; if (etape > E.fenetre) { conte.sans.add('cape_theatre'); conte.sans.add('perche'); } if (etape === E.fenetre || etape === E.soir || etape > E.revient) conte.sans.add('mannequin');
      if (f.salle !== 1) { conte.refaire({ ...(etape > E.perdu ? { pere: f.sl_pere ?? 128 } : {}), ...(etape > E.fenetre ? { fenetre: f.sl_fen ?? 262 } : {}), ...(etape > E.revient ? { enfant: f.sl_enf ?? 332 } : {}) }); elle = w.puppet('souffleuse', { kind: 'souffleuse', x: A, screenId: 'trou', anim: 'retient', facing: etape === E.perdu ? -1 : 1, scale: G.trou.h / 40 }); }
      if (etape === E.deux) for (const o of [conte.pere, conte.fenetre, conte.enfant]) if (o) o.sure = false;
      w.hotspots.push({ id: 'porte', x: PORTE.x, y: PORTE.y, r: 30, enabled: true }, { id: 'trappe', x: TROU.x, y: TROU.y, r: 48, enabled: false, hint: true }, { id: 'treuil', x: G.treuil.x, y: N + 10, r: 24, enabled: true }, { id: 'battants', x: TROU.x, y: TROU.y, r: 30, enabled: true });
      volant = { frame: roueScene(tour), x: G.treuil.x, y: N + 7, z: G.treuil.z - ROUE, mur: true }; corde = { frame: CORDE[0]!, x: G.treuil.x - 1, y: N + 6, z: 0, alpha: 0, mur: true }; joints = { frame: SOULEVE[0]!, x: G.trappe.x0, y: G.trappe.y0 - .5, z: 0, alpha: 0, mur: true }; petite = { frame: FLAMMES.grande[0]!, x: A, y: G.trou.y1 + .4, z: 0, alpha: 0 }; w.extraSprites.push(volant, corde, joints, petite);
      rideau = { frame: RIDEAU, x: 0, y: N + 112, z: 150, alpha: 0 }; w.extraSprites.push(rideau); cloison(); if (etape > E.signe) ouvrirTrappe(true); if (f.salle === 1) { nuitVide(); chandelle.intensity = 0; if (cp === 'retour') veille = 1.2; else w.lantern.lit = false; } souvenirs();
      if (f.salle !== 1) preparer(); if (etape === 0) murmurer(); else gens.agitation = .4; if (etape === 0 && !f.sl_vu) w.run(arriver());
    },
    update(_, dt) {
      t += dt; ouest(dt); bloque.update(dt); tirer(dt); gens.update(dt); conte.update(dt); balcon?.update(dt); montrer(dt);
      // ce que la toile renvoie suit les lampes qui l'éclairent
      let k = 0; for (const l of w.allLights()) if (l.castsShadow && l.pos.x < G.w) k += (l.intensity > .05 ? 1 : 0) * borne(1.25 - Math.max(0, l.pos.y - N) / 240, 0, 1); const jourNuit = nuit * (balcon ? 0 : 1); reflet.color = jourNuit > .5 ? [.5, .62, 1] : [1, .7, .44]; const veut = jourNuit > .5 ? (ciel.length ? .5 : 0) : .14 + .3 * Math.min(1.6, k); reflet.intensity += (veut - reflet.intensity) * Math.min(1, dt * 5);
      const a = w.ambience; a.ambient = [.13 - .08 * nuit, .11 - .06 * nuit, .24 - .1 * nuit]; a.ambientGround = [.1 - .06 * nuit, .085 - .045 * nuit, .19 - .08 * nuit]; const s = ciel.length ? 1 : 0; a.sunColor = [.5 * s, .56 * s, .8 * s]; if (ciel.length && t > veille) { if (w.lantern.lit && veille) son('blow_out', w.player.pos, .6, 1.1); w.lantern.lit = false; }
      // leurs petites lampes à gauche ; puis, la cloison tombée, la même clarté pour les deux
      const lv = etape === E.deux && gauche ? .5 + .4 * partage : 0; leur.intensity += (lv - leur.intensity) * Math.min(1, dt * 2); if (leur.intensity < .01 && !lv) leur.intensity = 0; leur.pos.x = 116 + (A - 116) * partage; leur.radius = 190 + 110 * partage; leur.pos.z = 46 + 40 * partage;
      for (const o of [conte.pere, conte.fenetre, conte.enfant]) if (o && present < 1) o.sprite.alpha = (o.sprite.alpha ?? 1) * present; if (conte.fenetre && present < 1) { conte.fenetre.flamme.alpha = (conte.fenetre.flamme.alpha ?? 1) * present; conte.fenetre.lampe.intensity *= present; }
      if (frappe && w.input.pressed('use') && attente < 4 && t - debut > .03) attente++;
      // voiler, c'est la fin : la salle s'affole
      if (w.player.veiled !== voile) { voile = w.player.veiled; if (voile && !occupe && !w.inEcho && etape < E.fin && t - manque > 5) { manque = t; w.audio.sfx('gasp', { x: A, y: G.sud + 40, gain: .55, rate: .9 }); gens.tous(p => (['gauche', 'droite', 'penche'] as const)[Math.floor(p.q * 3)]!, p => p.q * .4); w.run((function* (): Script { yield 1.8; if (!occupe) gens.tous('droit', p => p.q); })()); } }
      if (!occupe && !w.inEcho) juger(dt); traverser(dt);
    },
    onUse(_, id) { if (id === 'porte') { attente = 0; debut = t; w.run(toc()); } else if (id === 'trappe' && !occupe) w.run(descendre()); else if ((id === 'treuil' || id === 'battants') && !occupe) w.run(forcer(id)); },
    onBell() { cloche = t; if (etape === 0 && !occupe) w.run(silence()); else remontrer(); },
    onSignal() { repondre(-1); },
    // le mât de sa petite lampe s'entend, les deux premières fois
    onPuppetEvent(_, id, e) { const p = elle; if (p && id === 'souffleuse' && e === 'cran' && p.animTime < 2 * AIDES.hausse[1]) w.audio.sfx('item_rotate', { x: A + 20, y: G.trou.y1, of: 'lampe_rampe', gain: .35, rate: p.animTime % 8 < 3 ? .9 : 1.02 }); },
  };
}
