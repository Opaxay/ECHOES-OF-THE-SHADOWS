/**
 * LE PUBLIC. Cent vingt nuques. Chacune a sa place, sa patience et son retard : rien de ce qu'elles font ne se fait d'un seul coup.
 * Elles ne coûtent qu'un changement d'image ; aucune n'est une marionnette. Les images : src/art/public.ts.
 */
import type { DrawSprite, Frame } from '../core/types';
import { chargerPublic, type PosePublic } from '../art/public';
import type { World } from './api';
import { toileEntre } from './salle.dessins';
import { SALLE_GEO as G, SIEGES, type Siege } from './salle.room';

export type Pose = PosePublic;
export interface Personne { s: Siege; rang: number; /** 0..1, sa nature : toujours la même */ q: number; petite: boolean; sprite: DrawSprite | null; pose: Pose | 'petite_retournee' | 'petite_signe_1' | 'petite_signe_2'; /** pose qui vient, et dans combien de temps */ vers: Pose; dans: number; /** prochaine petite envie */ envie: number; /** px, combien il se hausse pour mieux voir */ haut: number; la: boolean }
/** s d'une battue à la suivante */
const BATTUE = 3.4;
const borne = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
export const bruit = (n: number) => { const v = Math.sin(n * 91.7 + 3.1) * 43758.5453; return v - Math.floor(v); };
/** Un spectateur sur cinq est un enfant. */
export const qui = (cote: -1 | 1, q: number) => (cote < 0 ? 0 : 6) + (q < .8 ? Math.floor(q / .2) : q < .9 ? 4 : 5);
/** Celle du premier rang, au bord de la trappe. */
export const PETITE = SIEGES.findIndex(s => s.rang === 0 && s.cote < 0 && s.x < 130);

/** px : le haut d'un chapeau, au-dessus du pied du siège */
const COIFFE = 33;
/** Entre ces deux-là, l'araignée a eu le temps : [rang, côté, le combientième]. Personne n'a bougé depuis ce soir-là. */
const TISSEES = [[0, 1, 1], [0, 1, 3], [0, -1, 2], [1, -1, 2], [1, 1, 4], [2, 1, 1], [2, -1, 4], [3, -1, 1]] as const;
/** Ils ont payé leur place, ils sont venus voir ça. */
export class Salle {
  readonly gens: Personne[]; private images: Record<string, Frame[]> | null = null; private t = 0; private clap = 0;
  /** les mains qu'on entend : force entendue, plus haut et plus bas de la salve, 1 la salle entière est partie, 2 elle vient de finir */
  private bravo = 0; private haut = 0; private bas = 0; private salve: 0 | 1 | 2 = 0; private dit = -1; private assis = -1; private toux = 38;
  /** 0 : ils n'osent pas bouger .. 1 : ils s'ennuient */ agitation = .6;
  /** assis de biais, pour ne pas voir l'autre moitié */ biais = true;
  /** 0..1 : combien applaudissent */ applaudit = 0; /** ils s'arrêtent par petits groupes de voisins, et non un par un ; la petite du premier rang, la dernière */ plaques = false;
  /** la moitié qu'on a gagnée : debout, la lampe ou la canne en l'air, elle ne se rassoit plus, quoi qu'il arrive */ private gagnes = new Set<-1 | 1>(); private battue = 0; private battues = 0;
  /** d'un chapeau à l'autre, jusqu'à ce que l'un des deux se lève */ private tissees: { s: DrawSprite; a: Personne; b: Personne; t: number }[] = []; /** ceux qui se sont secoués de leur poussière */ private propres = new Set<Personne>();
  /** `neuve` : personne ne s'est encore levé ; ils ont la poussière de tout ce temps. */
  constructor(private w: World, vide = false, neuve = false) {
    this.gens = SIEGES.map(s => ({ s, rang: qui(s.cote, bruit(s.i)), q: bruit(s.i + 7), petite: s.i === PETITE, sprite: null, pose: 'droit', vers: 'droit', dans: 0, envie: bruit(s.i + 90) * 9, haut: 0, la: !vide }));
    if (!vide) void chargerPublic().then(l => { this.images = l; for (const p of this.gens) if (p.la) { p.sprite = { frame: this.image(p), x: p.s.x, y: p.s.y - .4 }; w.extraSprites.push(p.sprite); } if (neuve) this.tisser(); else for (const p of this.gens) this.propres.add(p); });
  }
  private tisser() {
    for (const [rang, cote, n] of TISSEES) { const l = this.gens.filter(p => p.s.rang === rang && p.s.cote === cote && !p.petite).sort((a, b) => a.s.x - b.s.x), a = l[n], b = l[n + 1]; if (!a || !b || b.s.x - a.s.x > 40) continue; const s: DrawSprite = { frame: toileEntre(b.s.x - a.s.x - 6, 2 - (n & 1) * 4), x: a.s.x + 3, y: a.s.y + .3, z: COIFFE, alpha: .85 }; this.tissees.push({ s, a, b, t: 0 }); this.w.extraSprites.push(s); }
  }
  /** Qui se lève se secoue : la poussière tombe des épaules, et la toile cède. */
  private secouer(dt: number) {
    for (const p of this.gens) if (p.la && (p.pose === 'leve' || p.pose.startsWith('mains')) && !this.propres.has(p)) { this.propres.add(p); if (p.q < .7) this.w.burst('dust', { x: p.s.x, y: p.s.y, z: 26 }, 2); }
    for (const q of this.tissees) { if (!q.t && !this.propres.has(q.a) && !this.propres.has(q.b)) continue; q.t += dt; q.s.z = COIFFE - 30 * (q.t / .7) ** 2; q.s.alpha = Math.max(0, .85 * (1.3 - q.t / .7)); if (q.t >= .7) this.w.extraSprites = this.w.extraSprites.filter(o => o !== q.s); } this.tissees = this.tissees.filter(q => q.t < .7);
  }
  get petite() { return this.gens[PETITE]!; }
  private image(p: Personne): Frame { const l = this.images!; return p.petite ? l[p.pose.startsWith('petite') ? p.pose : 'petite_droit']![0]! : l[p.pose]![p.rang]!; }
  montre(p: Personne, pose: Personne['pose']) { p.pose = pose; if (p.sprite) p.sprite.frame = this.image(p); }
  /** au repos, une bonne moitié tourne le dos à la cloison */
  private repos(p: Personne): Pose { return this.biais && p.q < .55 ? (p.s.cote < 0 ? 'gauche' : 'droite') : 'droit'; }
  /** Une pose gagne la salle : `retard` s'ajoute à chacun. */
  tous(pose: Pose | ((p: Personne) => Pose | null), retard: (p: Personne) => number = p => p.q * .5) { for (const p of this.gens) { const v = typeof pose === 'function' ? pose(p) : pose; if (v && !this.gagne(p)) { p.vers = v; p.dans = retard(p); } } }
  /** Un courant d'air : tous vers la toile, le premier rang d'abord. */
  regarder() { this.tous('droit', p => p.s.rang * .07 + p.q * .4); }
  /** Une part de la salle se penche, `k` 0..1, toujours les mêmes d'abord ; quand elle y croit moins, elle retombe. */
  pencher(k: number) { for (const p of this.gens) { const v = bruit(p.s.i + 41) < k ? 'penche' : 'droit'; if (p.vers !== v && p.dans <= 0 && (p.vers === 'droit' || p.vers === 'penche')) { p.vers = v; p.dans = .08 + p.q * (v === 'penche' ? .7 : 1.2); } } }
  moitie(cote: -1 | 1, pose: Pose, retard: (p: Personne) => number = p => p.s.rang * .11 + p.q * .7) { this.tous(p => (p.s.cote === cote ? pose : null), retard); }
  private gagne(p: Personne) { return this.gagnes.has(p.s.cote); }
  /** Cette moitié-là a répondu, et elle le reste. */
  gagner(cote: -1 | 1, retard: (p: Personne) => number) { this.moitie(cote, 'leve', retard); this.gagnes.add(cote); this.battue = 2.2; this.battues = 0; }
  lacher() { this.gagnes.clear(); }
  /** On leur redemande : ils répondent encore, tout de suite. */
  encore() { this.battue = 0; this.battues = 0; }
  /** Ils attendent les autres, et ils le font savoir : à droite les cannes frappent trois coups, tous ensemble ; à gauche les lampes se balancent. Haut, px. */
  private debout(p: Personne) { if (p.s.cote < 0) return 6 + Math.round(1.6 * Math.sin(this.t * 2.2 + p.s.x * .03)); const u = BATTUE - this.battue; return u < 1.2 && u % .4 < .13 ? 2 : 7; }
  private battre(dt: number) {
    if (!this.gagnes.size || this.applaudit) return; const av = BATTUE - this.battue; if ((this.battue -= dt) <= 0) { this.battue = BATTUE; this.battues++; return; } const u = BATTUE - this.battue;
    // les premières fois on les entend bien ; ensuite, de loin en loin, tout bas
    if (this.gagnes.has(1)) for (const c of [.02, .42, .82]) if (av < c && u >= c) for (const x of [90, 170]) this.w.audio.sfx('knock', { x: G.axe + x, y: G.sud + 40, gain: this.battues < 3 ? .26 : .1, rate: .6 + x * .0006 });
  }
  /** à partir de quand celui-ci applaudit */
  private seuil(p: Personne) { return p.petite ? .01 : this.plaques ? .05 + .75 * bruit(Math.floor(p.s.x / 74) * 5 + Math.floor(p.s.rang / 2) * 31 + 3) + .2 * p.q : p.q; }
  update(dt: number) {
    this.t += dt; const a = this.applaudit;
    for (const p of this.gens) {
      if (!p.la || p.pose.startsWith('petite_')) continue;
      // qui se penche pour de bon se hausse sur son siège : c'est ce qu'on voit depuis la scène
      const tient = !a && p.pose === 'leve' && this.gagne(p), vise = tient ? this.debout(p) : p.vers === 'penche' && p.pose === 'penche' && !a ? 3 + (p.s.i & 1) : 0; if (p.haut !== vise) { p.haut += borne(vise - p.haut, -dt * (tient ? 70 : 11), dt * (tient ? 30 : 16)); if (p.sprite) p.sprite.z = Math.round(p.haut); }
      if (this.seuil(p) < a) { const m = Math.sin(this.t * (24 + p.q * 11) + p.q * 40) > 0 ? 'mains' : 'mains_2'; if (p.pose !== m) this.montre(p, m); continue; }
      if (p.pose === 'mains' || p.pose === 'mains_2') this.montre(p, p.vers);
      if (p.dans > 0) { if ((p.dans -= dt) <= 0) { this.montre(p, p.vers); p.envie = 1.5 + p.q * 8; } continue; }
      // chacun a ses fourmis : un cou qui penche, un voisin qu'on regarde
      if (this.agitation > 0 && (p.vers === 'droit' || p.vers === 'penche') && (p.envie -= dt * this.agitation) <= 0) { if (p.pose === p.vers) { const r = this.repos(p); this.montre(p, r !== 'droit' && p.vers === 'droit' ? r : (['penche', 'gauche', 'droite', 'droit'] as const)[Math.floor(bruit(this.t * 3 + p.s.i) * 4)]!); p.envie = .6 + bruit(this.t + p.s.i) * 2.6; } else { this.montre(p, p.vers); p.envie = 2 + bruit(this.t * 7 + p.s.i) * 8; } }
    }
    if (this.propres.size < this.gens.length) this.secouer(dt); this.battre(dt); this.mains(dt, a); this.vivre(dt, a);
  }
  /** Les applaudissements. D'abord une paire de mains, puis deux ; puis la salle. Quand ils retombent, c'est une salle qui finit d'applaudir, pas un volume qu'on baisse. */
  private mains(dt: number, a: number) {
    const { audio } = this.w, at = { x: G.axe, y: G.sud + 40 };
    if (this.salve === 1) { this.haut = Math.max(this.haut, a); if (a < this.haut * .6) { this.salve = 2; this.bas = a; audio.sfx('applause_end', { ...at, gain: this.bravo ** 1.2 }); } }
    else { this.bas = this.salve ? Math.min(this.bas, a) : 0; if (a > this.bas + .14) { this.salve = 1; this.haut = a; } else if (a <= 0) this.salve = 0; }
    this.bravo += ((this.salve === 1 ? a : 0) - this.bravo) * Math.min(1, dt * (this.salve === 1 ? 2.4 : 6)); const dit = this.bravo < .015 ? 0 : this.bravo ** 1.2;
    if (Math.abs(dit - this.dit) > .015 || (!dit && this.dit > 0)) { this.dit = dit; audio.loop('bravo', 'applause', dit ? { ...at, gain: dit } : null); }
    if (a > .02 && this.salve !== 2 && (this.clap -= dt) <= 0) { const p = this.gens[Math.floor(bruit(this.t * 13) * this.gens.length)]!; /* la salle partie, on ne distingue plus que le voisin, de temps en temps */ this.clap = .1 + .2 * (1 - a) + .08 * p.q + (this.bravo > .5 ? .5 + .9 * p.q : 0); audio.sfx('clap', { x: p.s.x, y: p.s.y, gain: .35 + .5 * bruit(this.t) }); }
  }
  /** Le reste du temps, ils sont là : une masse qui respire, et très rarement quelqu'un qui n'en peut plus de retenir sa toux. Jamais pendant qu'il se passe quelque chose. */
  private vivre(dt: number, a: number) {
    const la = this.gens.some(p => p.la), vise = la ? (this.agitation > .7 ? .3 : .45 + .55 * this.agitation) * (1 - .7 * a) : 0; /* tant qu'ils bavardent, leur souffle se perd dans le murmure */ if (Math.abs(vise - this.assis) > .03) { this.assis = vise; this.w.audio.loop('assis', 'audience', vise ? { x: G.axe, y: G.sud + 40, gain: vise } : null); }
    if (!la || (this.toux -= dt) > 0) return; if (this.w.inEcho || a > 0 || this.agitation < .2 || this.gens.some(p => p.dans > 0)) { this.toux = 4; return; }
    const p = this.gens[Math.floor(bruit(this.t * 5) * this.gens.length)]!; if (!p.la || p.petite) { this.toux = .5; return; } this.tousse(p); this.toux = 45 + 55 * p.q;
  }
  /** Il se penche dans sa manche. */
  tousse(p: Personne, gain = .4 + .4 * p.q) { if (p.vers === 'droit') { this.montre(p, 'penche'); p.envie = .9; } this.toux = Math.max(this.toux, 45); this.w.audio.sfx('audience_cough', { x: p.s.x, y: p.s.y, gain }); }
  /** Quelqu'un s'en va. Le strapontin se relève. */
  partir(p: Personne) { if (!p.la) return; p.la = false; const s = p.sprite; this.w.extraSprites = this.w.extraSprites.filter(q => q !== s); p.sprite = null; }
  vider() { for (const p of this.gens) this.partir(p); }
}
