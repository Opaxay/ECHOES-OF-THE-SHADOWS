/**
 * LE GRENIER. Des gens rangés en travées, chacun sa petite lampe éteinte ; la sienne passe, et ils se lèvent.
 * Vérité et solutions du lieu : docs/SPOILERS_HISTOIRE.md, épisode 5, lieu 1. Cotes : grenier.room.ts. Ceux qui se lèvent : grenier.rangs.ts.
 */
import type { DrawSprite, Puppet, SfxId, Vec2 } from '../core/types';
import { attache } from '../puppets';
import type { Level, Ronde, RondeDef, Script, World } from './api';
import { ALLURE, PENCHE } from './grenier.allure';
import { FLAMME, PAGE_LUEUR, TRAINE } from './grenier.dessins';
import { Vague } from './grenier.rangs';
import { GRENIER, LIGNE, place, PLAN as P } from './grenier.room';

const S = GRENIER.spawn, A = P.a, N = P.rang.n, LUI = P.porteur.x, HAUT = P.mezza.z, SEUIL = P.mezza.porte;
/** Une lampe est à sa place à `juste` px près ; à `presque`, quelqu'un remue. */
const JEU = { juste: 9, presque: 24 };
/** Les lampes qu'on peut prendre, dans l'ordre des gens ; trois ne sont pas où il faut : poussée contre la banquette, roulée dans l'allée, tombée de l'autre côté. */
const LAMPES: readonly { n: number; ou?: Vec2; couchee?: boolean }[] = [
  ...[0, 1, 2, 3, 5, 6, 8, 9, 13, 14].map(n => ({ n })), { n: 4, ou: { x: place(4).x, y: A + 53 } }, { n: 7, ou: { x: 366, y: A + 106 }, couchee: true }, { n: N, ou: { x: 606, y: A + 16 }, couchee: true },
];
const EGAREES = [4, 7];
/** Son chemin : d'un bout à l'autre avec un arrêt devant le plus petit, un autre devant lui, puis le retour. */
const CHEMIN: Vec2[] = [{ x: 18, y: LIGNE }, { x: P.lutrin.x, y: LIGNE }, place(N), { x: 18, y: LIGNE }], AU_BOUT = 2;
/** Rentré jusque-là, plus personne ne peut le rejoindre depuis l'autre bord : si on y est resté, il s'arrête `arret` s et revient sur ses pas. Tout le tour, c'était 45 s à ne rien faire. */
const DEMI = { x: 500, arret: .9 }, aller = (x: number) => x - CHEMIN[0]!.x;
/** L'escalier n'est plus là ; il le monte quand même. */
const MONTEE: Vec2[] = [place(N), { x: P.mezza.marche - 3, y: A + 9 }, { x: P.est - 6, y: A + 9 }, { x: P.est - 14, y: A - 42 }, { x: SEUIL.x, y: P.mezza.y0 + 4 }];
/** s : combien de temps il lui tend les mains ; ce que dure la montée */
const PATIENCE = 7, SOULEVE = 1.8;
const borne = (v: number, a = 0, b = 1) => Math.max(a, Math.min(b, v)), doux = (v: number) => v * v * (3 - 2 * v);
type Etat = 'couche' | 'remue' | 'leve' | 'regarde' | 'tend' | 'souleve' | 'recouche';

export default function grenier(): Level {
  let w!: World, vague!: Vague, ronde: Ronde | null = null, t = 0, attente = 0;
  let page = 0, lueur: DrawSprite | null = null, vue = false, froisse = 0, passee = false;
  let lui!: Puppet, etat: Etat = 'couche', depuis = 0, trace: DrawSprite[] = [], porte = false;
  const son = (id: SfxId, at: Vec2, gain = 1, rate = 1) => { w.audio.sfx(id, { x: at.x, y: at.y, gain, rate }); };
  const flag = (id: string) => (w.flags['grenier_' + id] ?? 0) > 0;

  // ───── les lampes ─────
  /** 1 : sa lampe est là ; entre les deux, elle est tout près, ou c'est la nôtre qui est à sa place */
  function eveil(n: number): number {
    if (n >= 10 && n <= 12) return 1; const q = place(n); let k = 0;
    for (const o of w.objects) if (o.model === 'veilleuse') { const d = Math.max(Math.abs(o.pos.x - q.x), Math.abs(o.pos.y - q.y)); if (d <= JEU.juste) return 1; if (d <= JEU.presque) k = .3; }
    const l = w.lantern; return !l.carried && l.lit && Math.max(Math.abs(l.pos.x - q.x), Math.abs(l.pos.y - q.y)) <= JEU.juste ? .4 : k;
  }
  /** Où est chaque lampe : le sac se sauve tout seul, le reste tient en un nombre par lampe. */
  function noter() { const l = w.objects.filter(o => o.model === 'veilleuse'); LAMPES.forEach((_, i) => { const o = l[i]; w.flags['grenier_l' + i] = o ? o.pos.x * 1000 + o.pos.y + (o.flip ? .5 : 0) : -1; }); }
  function disposer(corrige: boolean) {
    const su = w.flags.grenier_l0 !== undefined;
    LAMPES.forEach((l, i) => {
      let at = l.ou && !(corrige && EGAREES.includes(l.n)) ? l.ou : place(l.n), flip = at === l.ou && l.couchee ? 1 : 0; const v = w.flags['grenier_l' + i];
      if (su) { if (v === undefined || v < 0) return; at = { x: Math.floor(v / 1000), y: Math.floor(v % 1000) }; flip = v % 1 > .2 ? 1 : 0; }
      w.addObject('veilleuse', { ...at, z: 0 }, flip ? 5 : 0, flip as 0 | 1, { pickable: true });
    });
  }
  const garder = (id: string) => { noter(); w.checkpoint(id); };

  // ───── sa ronde ─────
  function partir() {
    ronde = w.ronde({ id: 'veille', path: CHEMIN, ...ALLURE, radius: 250, relief: true, rest: 3, pauses: [{ at: 1, seconds: PENCHE, bend: true }, { at: AU_BOUT, seconds: PENCHE, bend: true }], onReach: i => { if (i === AU_BOUT && !passee) { passee = true; w.sketch('les_rangs'); } } });
  }
  /** s avant qu'il se retourne ; 0 : il va son chemin */
  let volte = 0;
  function revenir(dt: number) {
    const r = ronde, p = w.player; if (!r || p.z > 0) return;
    if (volte > 0) { if ((volte -= dt) <= 0) { volte = 0; r.halted = false; r.seek(aller(r.at.x)); } }
    else if (p.pos.x > P.bande.x1 && r.travelled > r.length - aller(DEMI.x) && r.travelled < r.length) { volte = DEMI.arret; r.halted = true; }
  }
  /** Les ombres de ceux qui sont debout font le sol. Il n'est pas emporté : ce sont eux qui se relaient sous lui. */
  function porter() {
    const p = w.player, files = vague.files(); for (let i = 0; i <= N; i++) {
      const f = files.find(q => q.id === i), at = { ...p.pos }; if (!f && !pose.has(i)) continue;
      const r = f ? { x: f.x0, y: P.bande.y0 - 2, w: f.x1 - f.x0, h: P.bande.y1 - P.bande.y0 + 3 } : pose.get(i)!; w.setSolidShadow('rangs' + i, !!f, r, true); p.pos.x = at.x; p.pos.y = at.y; if (f) pose.set(i, r); else pose.delete(i);
    }
  }
  const pose = new Map<number, { x: number; y: number; w: number; h: number }>();

  // ───── le registre ─────
  /** N'importe quelle flamme derrière la page la traverse : la sienne, ou la nôtre. */
  function lire(dt: number) {
    const L = P.lutrin, p = w.player, derriere = (x: number, y: number, k: number) => y < L.y - 4 && y > L.y - 44 ? k * borne((34 - Math.abs(x - L.x)) / 18) : 0, l = w.lantern, m = l.carried ? p.pos : l.pos;
    const but = Math.max(ronde ? derriere(ronde.at.x, ronde.at.y, ronde.power) : 0, l.lit && p.hasLantern !== !l.carried && !p.veiled ? derriere(m.x, m.y, .8) : 0); page += (but - page) * Math.min(1, dt * 5);
    w.extraSprites = w.extraSprites.filter(s => s !== lueur); lueur = page > .08 ? { frame: PAGE_LUEUR[Math.min(3, Math.floor(page * 4))]!, x: L.x, y: L.y + 2, z: L.page } : null; if (lueur) w.extraSprites.push(lueur);
    if (page > .7 && Math.abs(p.pos.x - L.x) < 230) vue = true; if (vue && page < .1) { vue = false; w.sketch('lutrin'); }
  }

  // ───── lui ─────
  function devenir(e: Etat, anim: string, at = 0) { etat = e; depuis = 0; lui.anim = anim; lui.animTime = at; }
  function veiller(dt: number) {
    depuis += dt; const r = ronde, q = place(N), d = r ? Math.hypot(r.at.x - q.x, r.at.y - q.y) : 999, clair = r ? r.power : 0, sa = eveil(N), la = clair > .4 && d < 92;
    const vu = vague.tous !== null ? 1 : clair * borne((190 - d) / 80); lui.alpha = etat === 'couche' ? vu * .9 : 1; if (r) lui.lookAt = { x: r.at.x, z: r.pos.z };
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
    if (k > .05) { trace.push({ frame: TRAINE[Math.min(4, Math.floor(doux(borne(k * 1.6)) * 5))]!, x: LUI, y: A + 1 }, { frame: k < .4 ? FLAMME[3]! : FLAMME[Math.floor(t * 9) % 3]!, x: q.x, y: q.y + .5, z: 9 }); w.extraSprites.push(...trace); }
  }
  /** il a déjà tendu les mains à ce passage */
  let lasse = false;
  const coucher = () => { devenir('recouche', 'se_recouche'); };
  function monter() { if (etat !== 'tend' || w.player.frozen) return; w.player.frozen = true; depuis = 0; w.run(courteEchelle()); }
  function* courteEchelle(): Script {
    const p = w.player, de = { ...p.pos }; p.anim = 'climb'; p.facing = 'n'; p.vel.x = p.vel.y = 0; son('step_shadow', de);
    for (let k = 0; k < 1; k += 1 / 18) { const q = doux(k); p.pos.x = de.x + (LUI - de.x) * q; p.pos.y = de.y + (A + 5 - de.y) * q; p.z = 14 * q; yield 0; }
    devenir('souleve', 'souleve'); son('cape', p.pos, .8, .8); p.anim = 'look_up'; w.input.rumble(.2, .4, 200);
    while (depuis < SOULEVE) { p.z = attache(lui, 'mains')?.z ?? 14 + (HAUT - 14) * doux(depuis / SOULEVE); yield 0; }
    // le dernier pas, on le fait seul
    w.setPlatform('mezza', true, SOL_HAUT, HAUT); p.anim = 'climb'; for (let k = 0; k < 1; k += 1 / 16) { p.pos.y = A + 5 - 17 * doux(k); p.z = HAUT + Math.sin(k * Math.PI) * 3; yield 0; }
    p.z = HAUT; p.anim = null; son('land', p.pos, .5); w.burst('dust', { ...p.pos, z: HAUT + 1 }, 4); p.frozen = false;
    // ce qu'on a pris à quelqu'un, il ne l'aura plus jamais
    const volees = LAMPES.filter(l => l.n < N && eveil(l.n) < 1).length; w.weigh(volees ? -.1 * Math.min(2, volees) : .1); w.unload(); garder('haut'); yield .6; yield* partirDeHaut();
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
    son('door_open', { x: SEUIL.x, y: P.mezza.y0 }, .35, .7); yield 2.2; w.camera.focus = null; yield .7; p.anim = null; p.frozen = false;
  }

  return {
    id: 'grenier', room: GRENIER, echoes: [],
    init(monde: World, point: string) {
      w = monde; const loin = ['rangs', 'est', 'haut'].includes(point); disposer(loin); passee = loin; w.hotspots.push({ id: 'mains', x: LUI, y: A + 10, r: 20, enabled: false, hint: true });
      vague = new Vague(w, eveil); lui = w.puppet('porteur', { kind: 'porteur', x: LUI, screenId: 'mezza', anim: 'couche', eyes: .8, alpha: 0 }); w.audio.music('grenier', 3); w.player.facing = 'e';
      if (point === 'haut') { w.setPlatform('mezza', true, SOL_HAUT, HAUT); w.player.z = HAUT; w.unload(true); w.run(partirDeHaut()); } else if (point !== 'start') { partir(); if (point === 'est') ronde!.seek(aller(DEMI.x)); }
    },
    update(_w: World, dt: number) {
      t += dt; const p = w.player; if (!ronde && (p.pos.x > 74 || (attente += dt) > 7)) partir();
      revenir(dt); if (ronde) vague.update(dt, ronde); porter(); lire(dt); veiller(dt);
      // une étoffe qui se déplie, de temps en temps : ils sont trop nombreux pour qu'on les entende un par un
      const debout = vague.gens.find(g => g.rang === 0 && g.k > .2 && g.k < .5); if (debout && t - froisse > 2.3) { froisse = t; son('rise', { x: debout.x, y: A }, .24, .66 + (debout.n % 4) * .06); }
      if (!flag('vague') && passee) { w.flags.grenier_vague = 1; garder('vague'); }
      if (!flag('rangs') && EGAREES.every(n => eveil(n) === 1)) { w.flags.grenier_rangs = 1; garder('rangs'); }
      if (!flag('est') && p.pos.x > P.bande.x1 + 3 && !p.z && !p.frozen) { w.flags.grenier_est = 1; garder('est'); }
      if (porte && p.z > 0 && Math.abs(p.pos.x - SEUIL.x) < SEUIL.demi && p.pos.y < P.mezza.y0 + 6 && w.input.move.y < -.2) { porte = false; w.goto('atelier', 'start'); }
    },
    onUse(_w: World, id: string) { if (id === 'mains') monter(); },
    onPlace() { if (flag('vague')) garder(flag('est') ? 'est' : flag('rangs') ? 'rangs' : 'vague'); },
  };
}
