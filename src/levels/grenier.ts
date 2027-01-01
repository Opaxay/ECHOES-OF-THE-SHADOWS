/**
 * LE GRENIER. Des gens rangés en travées, chacun sa petite lampe éteinte ; la sienne passe, et ils se lèvent.
 * Vérité et solutions du lieu : docs/SPOILERS_HISTOIRE.md, épisode 5, lieu 1. Cotes : grenier.room.ts. Ceux qui se lèvent : grenier.rangs.ts.
 */
import type { DrawSprite, PlacedObject, Puppet, SfxId, Vec2 } from '../core/types';
import { attache } from '../puppets';
import type { Level, Ronde, RondeDef, Script, World } from './api';
import { ALLURE, FLAMME as TOUCHEE, PENCHE, pencher } from './grenier.allure';
import { FLAMME, PAGE_LUEUR, traine } from './grenier.dessins';
import { Petit } from './grenier.petit';
import { Vague, type Eveil } from './grenier.rangs';
import { EGARES, GRENIER, LIGNE, place, PLAN as P } from './grenier.room';
import { pendant } from './seuil.echos';

const S = GRENIER.spawn, A = P.a, N = P.rang.n, LUI = P.porteur.x, HAUT = P.mezza.z, SEUIL = P.mezza.porte;
/** Une lampe est à sa place à `juste` px près ; plus loin, mais plus près d'elle que des autres (`x`, `y`), quelqu'un remue, d'autant plus qu'elle en approche. */
const JEU = { juste: 9, x: 22, y: 34 };
/** Les lampes qu'on peut prendre, dans l'ordre des gens ; trois ne sont pas où il faut : poussée contre la banquette, roulée dans l'allée, tombée sur la bande. */
const LAMPES: readonly { n: number; ou?: Vec2; couchee?: boolean }[] = [
  ...[0, 1, 2, 3, 5, 6, 8, 9, 13, 14].map(n => ({ n })), { n: 4, ou: { x: place(4).x, y: A + 53 } }, { n: 7, ou: { x: 366, y: A + 106 }, couchee: true }, { n: N, ou: { x: 606, y: A + 16 }, couchee: true },
];
/** Son chemin : d'un bout à l'autre avec un arrêt devant le plus petit, un autre devant lui, puis le retour. */
const CHEMIN: Vec2[] = [{ x: 18, y: LIGNE }, { x: P.lutrin.x, y: LIGNE }, place(N), { x: 18, y: LIGNE }], AU_BOUT = 2;
/** Rentré jusque-là, plus personne ne peut le rejoindre depuis l'autre bord : si on y est resté, il s'arrête `arret` s et revient sur ses pas. Tout le tour, c'était 45 s à ne rien faire. */
const DEMI = { x: 500, arret: .9 }, aller = (x: number) => x - CHEMIN[0]!.x;
/** Au bord du vide, à l'ouest : là où on l'attend. Passée `x`, elle est perdue pour cette fois ; qui l'attend depuis `s` la voit reprendre du début. */
const ATTENTE = { x1: 126, y1: A + 30, x: 250, s: 1 };
/** Toucher la lampe de quelqu'un : s pendant lesquelles on peut encore la lui prendre. */
const OFFERTE_S = 3;
/** L'escalier n'est plus là ; il le monte quand même. */
const MONTEE: Vec2[] = [place(N), { x: P.mezza.marche - 3, y: A + 9 }, { x: P.est - 6, y: A + 9 }, { x: P.est - 14, y: A - 42 }, { x: SEUIL.x, y: P.mezza.y0 + 4 }];
/** s : combien de temps il lui tend les mains ; ce que dure la montée */
const PATIENCE = 7, SOULEVE = 1.8;
const borne = (v: number, a = 0, b = 1) => Math.max(a, Math.min(b, v)), doux = (v: number) => v * v * (3 - 2 * v);
type Etat = 'couche' | 'remue' | 'leve' | 'regarde' | 'tend' | 'souleve' | 'recouche';

export default function grenier(): Level {
  let w!: World, vague!: Vague, ronde: Ronde | null = null, t = 0, attente = 0;
  let page = 0, lueur: DrawSprite | null = null, vue = false, passee = false;
  let petit: Petit | null = null, suivie: RondeDef, penche = false, bord = 0, leve = false;
  /** la lampe de quelqu'un, qu'on vient de toucher ; celle qu'on vient de poser */
  let offerte: { n: number; s: number } | null = null, posee: { uid: number; s: number } | null = null; const prise = new Map<number, boolean>();
  let lui!: Puppet, etat: Etat = 'couche', depuis = 0, trace: DrawSprite[] = [], porte = false;
  const son = (id: SfxId, at: Vec2, gain = 1, rate = 1) => { w.audio.sfx(id, { x: at.x, y: at.y, gain, rate }); };
  const flag = (id: string) => (w.flags['grenier_' + id] ?? 0) > 0;

  // ───── les lampes ─────
  const veilleuses = () => w.objects.filter(o => o.model === 'veilleuse'), ecart = (o: { x: number; y: number }, n: number) => { const q = place(n); return { x: Math.abs(o.x - q.x), y: Math.abs(o.y - q.y) }; };
  const juste = (o: { x: number; y: number }, n: number) => { if (n < 0) return false; const e = ecart(o, n); return Math.max(e.x, e.y) <= JEU.juste; };
  const PLACES = Array.from({ length: N + 1 }, (_, n) => n).filter(n => n < 10 || n > 12), centre = (o: PlacedObject, n: number) => { const e = ecart(o.pos, n); return e.x + e.y + o.uid * 1e-4; };
  /** La place dont c'est la lampe, ou -1. Une par personne : la deuxième posée au même endroit est en trop, elle reste à prendre. */
  const chez = (o: PlacedObject) => { const n = PLACES.find(q => juste(o.pos, q)) ?? -1; return veilleuses().some(q => juste(q.pos, n) && centre(q, n) < centre(o, n)) ? -1 : n; };
  /** Posée à côté : ce qu'il s'en réveille ; 0, trop loin. */
  const presque = (o: { x: number; y: number }, n: number) => { const e = ecart(o, n), q = .44 - .24 * Math.max(e.x / JEU.x, e.y / JEU.y); return q >= .2 ? q : 0; };
  function eveil(n: number): Eveil {
    if (n >= 10 && n <= 12) return { k: 1, meche: null }; let k = 0, meche: Vec2 | null = null;
    for (const o of veilleuses()) { if (juste(o.pos, n)) return { k: 1, meche: null }; const q = o.visible ? presque(o.pos, n) : 0; if (q > k) { k = q; meche = { x: o.pos.x, y: o.pos.y }; } }
    const l = w.lantern; return !l.carried && l.lit && juste(l.pos, n) ? { k: .4, meche: null } : { k, meche };
  }
  /** La lampe de quelqu'un n'est pas à prendre : rien ne la montre, et il faut le vouloir deux fois. Celles qui traînent, si. */
  function garderLeurs(dt: number) {
    if (offerte && (offerte.s -= dt) <= 0) offerte = null; if (posee && (posee.s -= dt) <= 0) posee = null; if (w.player.z > 0) return;
    for (const o of veilleuses()) { const n = chez(o), libre = n < 0 || offerte?.n === n || posee?.uid === o.uid; if (!o.visible || (prise.get(o.uid) ?? true) === libre) continue; prise.delete(o.uid); w.removeObject(o.uid); prise.set(w.addObject('veilleuse', o.pos, o.yaw, o.flip, { pickable: libre }).uid, libre); }
  }
  /** Un appui dans le vide, devant la lampe de quelqu'un : il lève la tête et nous regarde. À lui de savoir si l'on insiste. */
  function effleurer() {
    const { hand: h, cameraPos: c } = w as unknown as { hand: { item: string | null; target: object | null; lead: Vec2 | null }; cameraPos: Vec2 }, p = w.player; if (!w.input.pressed('use') || h.item || h.target || h.lead || p.frozen || p.z > 0 || p.anim) return;
    const a = w.input.aim, loin = (o: PlacedObject) => Math.hypot(o.pos.x - p.pos.x, o.pos.y - p.pos.y), l = veilleuses().filter(o => chez(o) >= 0 && loin(o) < 60).sort((u, v) => loin(u) - loin(v));
    const o = l.find(q => a && Math.abs(a.x + c.x - q.pos.x) < 10 && Math.abs(a.y + c.y - q.pos.y + 6) < 12) ?? l.find(q => loin(q) < 34); if (!o) return;
    const n = chez(o); offerte = { n, s: OFFERTE_S }; p.facing = Math.abs(o.pos.x - p.pos.x) > Math.abs(o.pos.y - p.pos.y) ? (o.pos.x > p.pos.x ? 'e' : 'w') : o.pos.y > p.pos.y ? 's' : 'n'; remuer(n, .44); w.run((function* (): Script { p.anim = 'use'; yield .3; if (p.anim === 'use') p.anim = null; })());
  }
  /** Il a senti qu'on touchait à sa lampe. */
  function remuer(n: number, k: number) { son('sheet_off', { x: place(n).x - P.place.x, y: A }, .32, .8); if (n < N) vague.sursauter(n, k, 1.5); else if (etat === 'couche') devenir('remue', 'se_leve'); }
  /** On vient d'en poser une. À sa place, la mèche prend et quelqu'un se dresse : c'est ce son-là qu'on attend, et on ne l'entend que là. */
  function poser(o: PlacedObject) {
    const n = chez(o); posee = { uid: o.uid, s: 1.2 }; if (n < 0) { const m = PLACES.reduce((a, b) => presque(o.pos, b) > presque(o.pos, a) ? b : a); if (presque(o.pos, m) && eveil(m).k < 1) remuer(m, presque(o.pos, m)); return; }
    if (n === N) { if (!ronde || ronde.at.x < P.bande.x1) remuer(n, 1); return; } vague.sursauter(n, 1, 2.8); w.run((function* (): Script { yield .5; son('shadow_solid', { x: place(n).x - P.place.x, y: A }, .8); })());
  }
  /** Où est chaque lampe : le sac se sauve tout seul, le reste tient en un nombre par lampe. */
  function noter() { const l = veilleuses(); LAMPES.forEach((_, i) => { const o = l[i]; w.flags['grenier_l' + i] = o ? o.pos.x * 1000 + o.pos.y + (o.flip ? .5 : 0) : -1; }); }
  function disposer(corrige: boolean) {
    const su = w.flags.grenier_l0 !== undefined;
    LAMPES.forEach((l, i) => {
      let at = l.ou && !(corrige && EGARES.includes(l.n)) ? l.ou : place(l.n), flip = at === l.ou && l.couchee ? 1 : 0; const v = w.flags['grenier_l' + i];
      if (su) { if (v === undefined || v < 0) return; at = { x: Math.floor(v / 1000), y: Math.floor(v % 1000) }; flip = v % 1 > .2 ? 1 : 0; }
      w.addObject('veilleuse', { ...at, z: 0 }, flip ? 5 : 0, flip as 0 | 1, { pickable: true });
    });
  }
  /** Celle du porteur : le petit la lui apportait. Elle quitte sa main droite, et se couche en l'air. */
  function* lacher(o: PlacedObject, de: Vec2, z: number): Script {
    const a = { ...o.pos }, { yaw, flip } = o; o.visible = true; yield* pendant(.34, k => { o.pos = { x: de.x + (a.x - de.x) * k, y: de.y + (a.y - de.y) * k, z: Math.max(0, z * (1 - k) + 34 * k * (1 - k)) }; o.yaw = Math.round(yaw * k); o.flip = k < .3 ? 0 : flip; }); o.pos = a; w.audio.sfx('item_drop', { x: a.x, y: a.y, gain: .5, of: 'veilleuse' });
  }
  const garder = (id: string) => { noter(); w.checkpoint(id); };

  // ───── sa ronde ─────
  function partir() {
    ronde = w.ronde(suivie = { id: 'veille', path: CHEMIN, ...ALLURE, radius: 250, relief: true, rest: 1.2, pauses: [{ at: 1, seconds: PENCHE, bend: true }, { at: AU_BOUT, seconds: PENCHE, bend: true }], onReach: i => { if (i === AU_BOUT && !passee) { passee = true; w.sketch('les_rangs'); } } });
  }
  /** s avant qu'il se retourne ; 0 : il va son chemin */
  let volte = 0;
  function revenir(dt: number) {
    const r = ronde, p = w.player; if (!r || p.z > 0) return;
    if (volte > 0) { if ((volte -= dt) <= 0) { volte = 0; r.halted = false; r.seek(aller(r.at.x)); } }
    else if (p.pos.x > P.bande.x1 && r.travelled > r.length - aller(DEMI.x) && r.travelled < r.length) { volte = DEMI.arret; r.halted = true; }
  }
  /** De ce côté-ci, l'attendre au bord la fait reprendre du début : tout le tour, c'était 45 s à ne rien faire. */
  function rappeler(dt: number) {
    const r = ronde, p = w.player; if (!r || p.z > 0 || p.pos.x > P.bande.x1) return;
    const perdue = r.dir.x > 0 ? r.at.x > ATTENTE.x : r.at.x > 60; bord = p.pos.x < ATTENTE.x1 && p.pos.y < ATTENTE.y1 && perdue && r.power > .9 ? bord + dt : 0; if (bord > ATTENTE.s) { bord = 0; r.restart(); }
  }
  /** La main dans la flamme : tous ceux qui sont debout se tournent. */
  function* toucher(): Script { const r = ronde!; penche = true; vague.tourner(TOUCHEE); yield* pencher(w, r, suivie, () => ronde === r && etat !== 'tend'); penche = false; }
  /** Les ombres de ceux qui sont debout font le sol. Il n'est pas emporté : ce sont eux qui se relaient sous lui. */
  function porter() {
    const p = w.player, files = vague.files(); for (let i = 0; i <= N; i++) {
      const f = files.find(q => q.id === i), at = { ...p.pos }; if (!f && !pose.has(i)) continue;
      const r = f ? { x: f.x0, y: P.bande.y0 - 2, w: f.x1 - f.x0, h: P.bande.y1 - P.bande.y0 + 3 } : pose.get(i)!;
      // elle se tend et se détend sans un bruit : à chaque passage, ce serait sans arrêt. Une fois tendue, c'est de l'ombre, et le pied l'entend
      if (f && pose.has(i)) w.setSolidShadow('rangs' + i, true, r, true); else w.setWalkway('rangs' + i, !!f, r); p.pos.x = at.x; p.pos.y = at.y; if (f) pose.set(i, r); else pose.delete(i);
    }
  }
  const pose = new Map<number, { x: number; y: number; w: number; h: number }>();

  // ───── le registre ─────
  /** N'importe quelle flamme derrière la page la traverse : la sienne, ou la nôtre. */
  function lire(dt: number) {
    const L = P.lutrin, p = w.player, derriere = (x: number, y: number, k: number) => y < L.y - 4 && y > L.y - 44 ? k * borne((34 - Math.abs(x - L.x)) / 18) : 0, l = w.lantern, m = l.carried ? p.pos : l.pos;
    const but = Math.max(ronde ? derriere(ronde.at.x, ronde.at.y, ronde.power) : 0, l.lit && p.hasLantern !== !l.carried && !p.veiled ? derriere(m.x, m.y, .8) : 0); page += (but - page) * Math.min(1, dt * 5);
    w.extraSprites = w.extraSprites.filter(s => s !== lueur); lueur = page > .02 ? { frame: PAGE_LUEUR[Math.min(7, Math.floor(page * 8))]!, x: L.x, y: L.y + 2, z: L.page, alpha: borne(page / .6) } : null; if (lueur) w.extraSprites.push(lueur);
    if (page > .7 && Math.abs(p.pos.x - L.x) < 230) vue = true; if (vue && page < .1) { vue = false; w.sketch('lutrin'); }
  }

  // ───── lui ─────
  function devenir(e: Etat, anim: string, at = 0) { etat = e; depuis = 0; lui.anim = anim; lui.animTime = at; }
  function veiller(dt: number) {
    depuis += dt; const r = ronde, q = place(N), d = r ? Math.hypot(r.at.x - q.x, r.at.y - q.y) : 999, clair = r ? r.power : 0, { k: sa, meche } = eveil(N), feu = sa === 1 ? q : meche, la = clair > .4 && d < 92;
    const vu = vague.tous !== null ? 1 : clair * borne((190 - d) / 80); const vise = etat === 'couche' ? vu : 1; lui.alpha += borne(vise - lui.alpha, -1.6 * dt, 6 * dt); if (r) lui.lookAt = { x: r.at.x, z: r.pos.z };
    if (etat === 'couche') { if (la && sa === 1) { devenir('leve', 'se_leve'); son('sheet_off', S.haut!, .4, .7); } else if (la && sa > 0 && d < 60 && depuis > 3) devenir('remue', 'se_leve'); }
    else if (etat === 'remue') { if (depuis > .44 && lui.anim === 'se_leve') { lui.anim = 'se_recouche'; lui.animTime = 1.15; } if (depuis > 1.4) devenir('couche', 'couche'); }
    else if (etat === 'leve') { if (depuis > 1.2) devenir('regarde', 'regarde'); }
    else if (etat === 'regarde') {
      if (vague.tous !== null) { if (clair < .1 && !r?.waiting) coucher(); } else if (!la || sa < 1) coucher(); else if (r!.waiting && depuis > .5 && d < 4 && !lasse) { devenir('tend', 'courte_echelle'); son('grip', S.haut!, .6, .8); r!.halted = true; }
    } else if (etat === 'tend') { if (depuis > PATIENCE || sa < 1 || clair < .4) { lasse = true; if (r) r.halted = false; if (sa < 1 || clair < .4) coucher(); else devenir('regarde', 'regarde'); } }
    else if (etat === 'recouche' && depuis > 1.8) devenir('couche', 'couche');
    if (d > 120) lasse = false;
    const mains = w.hotspots.find(h => h.id === 'mains')!; mains.enabled = etat === 'tend' && depuis > .62;
    const p = w.player; if (mains.enabled && !p.frozen && Math.abs(p.pos.x - LUI) < 13 && p.pos.y < A + 18 && w.input.move.y < -.3) monter();
    // du tas à la cloison, comme pour les autres
    w.extraSprites = w.extraSprites.filter(s => !trace.includes(s)); const k = etat === 'couche' ? 0 : etat === 'recouche' ? 1 - depuis / 1.8 : etat === 'remue' ? .2 : etat === 'leve' ? depuis / 1.2 : 1; trace = [];
    if (k > .05) { trace.push({ frame: traine(k), x: LUI, y: A + 1 }); if (feu) trace.push({ frame: k < .4 ? FLAMME[3]! : FLAMME[Math.floor(t * 9) % 3]!, x: feu.x, y: feu.y + .5, z: 9 }); w.extraSprites.push(...trace); }
  }
  /** il a déjà tendu les mains à ce passage */
  let lasse = false;
  const coucher = () => { devenir('recouche', 'se_recouche'); };
  function monter() { if (etat !== 'tend' || w.player.frozen || w.retient()) return; /* de là-haut on ne redescend pas */ w.player.frozen = true; depuis = 0; w.run(courteEchelle()); }
  function* courteEchelle(): Script {
    const p = w.player, de = { ...p.pos }; p.anim = 'climb'; p.facing = 'n'; p.vel.x = p.vel.y = 0; son('step_shadow', de);
    for (let k = 0; k < 1; k += 1 / 18) { const q = doux(k); p.pos.x = de.x + (LUI - de.x) * q; p.pos.y = de.y + (A + 5 - de.y) * q; p.z = 14 * q; yield 0; }
    devenir('souleve', 'souleve'); son('cape', p.pos, .8, .8); p.anim = 'look_up'; w.input.rumble(.2, .4, 200);
    // dans ses mains, le mur ne le repousse pas
    while (depuis < SOULEVE) { p.pos.y = A + 5; p.z = attache(lui, 'mains')?.z ?? 14 + (HAUT - 14) * doux(depuis / SOULEVE); yield 0; }
    // le dernier pas, on le fait seul. Le plancher déborde le temps qu'on y soit : sinon le mur nous retient, et la lanterne avec, jusqu'à ce qu'elle saute
    w.setPlatform('mezza', true, { ...SOL_HAUT, h: SOL_HAUT.h + 8 }, HAUT); p.anim = 'climb'; for (let k = 0; k < 1; k += 1 / 16) { p.pos.y = A + 5 - 17 * doux(k); p.z = HAUT + Math.sin(k * Math.PI) * .9; yield 0; }
    w.setPlatform('mezza', true, SOL_HAUT, HAUT); p.z = HAUT; p.anim = null; son('land', p.pos, .5); w.burst('dust', { ...p.pos, z: HAUT + 1 }, 4); p.frozen = false;
    // ce qu'on a pris à quelqu'un, il ne l'aura plus jamais
    const volees = LAMPES.filter(l => l.n < N && eveil(l.n).k < 1).length; w.weigh(volees ? -.1 * Math.min(2, volees) : .1); w.unload(); garder('haut'); yield .6; yield* partirDeHaut();
  }
  const SOL_HAUT = { x: P.mezza.x0 + 2, y: P.mezza.y0 + 2, w: P.est - P.mezza.x0 - 4, h: A - P.mezza.y0 - 3 };
  /** Il se remet en marche, monte par où l'on montait, et sa lampe passe au-dessus des cloisons : une fois, une seule, elle porte jusqu'au pignon. */
  function* partirDeHaut(): Script {
    const def: RondeDef = { id: 'veille', path: MONTEE, ...ALLURE, radius: 250, relief: true, from: 0, bell: false, loop: false, prints: false, pauses: [{ at: 3, seconds: 6.5 }], onEnd: () => { porte = true; } };
    // tant que l'image est ailleurs, il ne bouge pas : on ne perd personne hors du cadre
    const p = w.player, r = ronde = w.ronde(def); devenir('regarde', 'regarde'); let vu = false;
    while (!porte) {
      const k = borne((r.at.x - MONTEE[1]!.x) / (MONTEE[2]!.x - MONTEE[1]!.x)), haut = r.travelled > 40 ? r.at.y < A ? 1 : k : 0; def.height = ALLURE.height + HAUT * haut; def.radius = 250 + 340 * doux(haut);
      if (!vu && haut > .55) { vu = true; vague.tous = 0; p.frozen = true; p.vel.x = p.vel.y = 0; p.facing = 'w'; p.anim = 'look_up'; w.camera.focus = { x: 560, y: 356 }; w.audio.sfx('gasp', { gain: .5, rate: .82 }); }
      // d'abord ceux d'à côté, puis on lève les yeux jusqu'au pignon
      if (vague.tous !== null && vague.tous > 3.2) w.camera.focus = { x: 380, y: Math.max(136, 356 - (vague.tous - 3.2) * 70) }; yield 0;
    }
    son('door_open', { x: SEUIL.x, y: P.mezza.y0 }, .35, .7); yield 1.7;
    // on revient à lui comme on était parti, d'un seul mouvement lent : lâchée d'un coup, l'image traversait la salle en une demi-seconde
    const de = w.camera.focus ?? p.pos, a = { x: P.w - 240, y: p.pos.y - HAUT * .8 - 34 }; yield* pendant(1.3, k => { const q = doux(k); w.camera.focus = { x: de.x + (a.x - de.x) * q, y: de.y + (a.y - de.y) * q }; }); yield .5; w.camera.focus = null; yield .1; p.anim = null; p.frozen = false;
  }

  return {
    id: 'grenier', room: GRENIER, echoes: [],
    init(monde: World, point: string) {
      w = monde; if (point !== 'haut') w.unload(true, ['veilleuse']); // les objets d'ailleurs prendraient la place de ceux d'ici
      const loin = ['rangs', 'est', 'haut'].includes(point); disposer(loin); passee = loin; w.hotspots.push({ id: 'mains', x: LUI, y: A + 10, r: 20, enabled: false, hint: true });
      w.hotspots.push({ id: 'flamme', x: 0, y: 0, r: 20, enabled: false }); vague = new Vague(w, eveil, x => { if (Math.abs(w.player.pos.x - x) < 300) son('belief_break', { x, y: A }, .5); });
      if (point === 'start' && !w.revenu) { const o = w.objects.find(q => Math.abs(q.pos.x - 606) < 1)!; o.visible = false; petit = new Petit(w, x => x < P.bande.x0 || x > P.bande.x1 || vague.files().some(f => x >= f.x0 && x < f.x1), (de, z) => { w.run(lacher(o, de, z)); }); } lui = w.puppet('porteur', { kind: 'porteur', x: LUI, screenId: 'mezza', anim: 'couche', eyes: .8, alpha: 0, coule: 'sol' }); w.audio.music('grenier', 3); w.player.facing = 'e';
      if (point === 'haut') { w.setPlatform('mezza', true, SOL_HAUT, HAUT); w.player.z = HAUT; w.unload(true); w.run(partirDeHaut()); } else if (point !== 'start' || w.revenu) { partir(); if (point === 'est') ronde!.seek(aller(DEMI.x)); }
    },
    update(_w: World, dt: number) {
      t += dt; const p = w.player; if (!ronde && (p.pos.x > 74 || (attente += dt) > 7)) partir();
      revenir(dt); rappeler(dt); vague.update(dt, ronde); porter(); if (petit && !petit.update(dt, ronde)) petit = null; lire(dt); veiller(dt); garderLeurs(dt); effleurer();
      const f = w.hotspots.find(h => h.id === 'flamme')!; f.enabled = !!ronde && ronde.power > .7 && !penche && vague.tous === null && !p.z && ronde.at.x < P.bande.x1; if (ronde) { f.x = ronde.at.x; f.y = ronde.at.y; }
      // une étoffe qui se déplie, au tout premier qui se lève. Ensuite ils sont trop nombreux : on les voit
      if (!leve && vague.gens[0]!.k > .2) { leve = true; son('rise', { x: vague.gens[0]!.x, y: A }, .3, .7); }
      if (!flag('vague') && passee) { w.flags.grenier_vague = 1; garder(flag('rangs') ? 'rangs' : 'vague'); }
      if (!flag('rangs') && EGARES.every(n => eveil(n).k === 1)) { w.flags.grenier_rangs = 1; garder('rangs'); }
      if (!flag('est') && p.pos.x > P.bande.x1 + 3 && !p.z && !p.frozen) { w.flags.grenier_est = 1; garder('est'); }
      if (porte && p.z > 0 && Math.abs(p.pos.x - SEUIL.x) < SEUIL.demi && p.pos.y < P.mezza.y0 + 6 && w.input.move.y < -.2 && !(w.lantern.pos.z > HAUT / 2 && w.retient())) { porte = false; w.goto('atelier', 'start'); }
    },
    onUse(_w: World, id: string) { if (id === 'mains') monter(); else if (id === 'flamme' && !penche && ronde) w.run(toucher()); },
    onPick() { offerte = null; },
    onPlace(_w: World, o: PlacedObject) { if (o.model === 'veilleuse') poser(o); if (flag('vague')) garder(flag('est') ? 'est' : flag('rangs') ? 'rangs' : 'vague'); },
  };
}
