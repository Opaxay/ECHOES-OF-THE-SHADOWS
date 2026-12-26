/**
 * CEUX QU'UN COUP RÉVEILLE. Un homme de la file ôte sa sangle et devient un vrai veilleur ; bredouille, il revient à sa place et la reprend. Son ombre, longue et droite, marche avec lui : on tient dedans.
 * Une seule règle pour tous, partout : qui ne bouge pas et n'a pas de flamme n'est jamais pris. Il cherche à un bras de lui (`viser`), ou le contourne (`esquiver`).
 * Deux ne tâtent jamais le même vide : le second s'arrête derrière, debout, écoute, et ne repart qu'un souffle après l'autre (`attendre`) ; en marche, chacun garde sa place (`ecarter`).
 * Un coup qui ne fait rien avancer ne détache personne : l'un d'eux se redresse, écoute, et se remet (`regard`).
 * Jamais deux fois la même affaire (`Affaire`, choisie par attelage.ts) : un qu'on suit ; un qui vient de derrière ; un que le bruit du levier attire ; deux qui se referment, l'un le long du rail, l'autre au bord de l'ombre ; un qui barre le chemin.
 */
import type { DrawSprite, Vec2 } from '../core/types';
import type { Watcher, World } from './api';
import type { File, Homme } from './attelage.file';
import { AIGUILLE, FILE, PAS, POSTE } from './attelage.room';
import { aile, PHALENE } from './route.gens';

/**
 * px/s. `suivi` : un peu moins vite que nous à pas de loup (31) ; `retour` : celui qu'on ne suit pas ne traîne pas ; `vient` : bien moins vite que nous en marchant ; `accourt` : tant qu'il est loin.
 * px. `ouie` : 100 = un veilleur ordinaire ; `nuit` : ce qu'il sent d'une lanterne, en plein jour ; `loin` : jamais celui qu'on touche ; `flanc` : ceux qui viennent à deux ; `tend` : d'où il nous entend marcher pendant qu'il se détache.
 * `bras` : il s'arrête à cette distance de l'endroit où l'on a sonné ; `frole` : au plus près de quelqu'un d'immobile et sans flamme ; au-delà de `bouge` px/s, on bouge.
 * `main` : de lui à quelqu'un qu'il ne sent pas, quand il tâte : le bout de ses doigts frôle la cape, sans rien couvrir. `large`, `fond` : la place d'un gardien, en travers et en profondeur ; `cede` : ce dont il s'écarte, px/s.
 * `court` : ce qu'il lui faut pour que sa course (2,7 fois, watcher.ts) vaille juste la nôtre, 90 px/s, jamais plus.
 * `haut`, `bas` : les deux chemins, le long du rail et au bord de l'ombre ; entre l'un et l'autre mur, on passe à pas de loup. `h` : ce qui fait son ombre. `fouille` : s à tâter le vide.
 */
const K = { suivi: 28, retour: 58, vient: 36, accourt: 46, court: 33.3, ouie: 100, nuit: 58, loin: 104, flanc: 150, tend: 130, haut: 248, bas: 290, max: 2, ombre: 15, h: 78, detele: 2.2, fouille: 1.4, bras: 22, frole: 15, bouge: 14, main: 31, large: 54, fond: 26, cede: 34 };
const borne = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
export type Affaire = 'suivi' | 'seul' | 'levier' | 'deux' | 'poste' | 'regard';
export interface Garde {
  h: Homme; v: Watcher | null; t: number; /** ce qu'il a entendu */ ou: Vec2; /** il y va d'abord */ via: Vec2 | null; suivi: boolean; /** il barre le chemin */ poste: boolean; /** nos pas l'attirent pendant qu'il se détache */ tend: boolean;
  mites: DrawSprite[]; k: number; /** s passées à reprendre sa place, une fois devant */ rentre: number; /** images pendant lesquelles il n'entend pas ce qui s'adresse à un autre */ sourd: number; /** s passées tout contre quelqu'un qu'il ne sent pas */ colle: number;
  /** il laisse chercher l'autre, s ; -1 : non. Puis le souffle qu'il laisse passer avant de rentrer à son tour */ attend: number; part: number;
}

export class Gardes {
  readonly dehors: Garde[] = []; /** le dernier à s'être redressé pour rien */ private dernier = -1;
  constructor(private w: World, private file: File) {}
  /** Le coup a sonné en `ou` : qui l'a pris pour lui. */
  reveiller(ou: Vec2, quoi: Affaire = 'seul') {
    const p = this.w.player.pos, x = (h: Homme) => this.file.place(h.i).x, d = (h: Homme) => Math.hypot(x(h) - p.x, this.file.place(h.i).y - p.y), libres = this.file.hommes.filter(q => !q.parti && q.pose !== 'detele' && q.pose !== 'rattele' && q.i < FILE.sures - 2 && !(q.i & 1));
    /** le plus proche de `cx`, à plus de `min` du joueur, d'un côté (-1, 1) s'il y en a */
    const un = (cx: number, min: number, cote = 0) => { const l = libres.filter(h => d(h) > min).sort((a, b) => Math.abs(x(a) - cx) - Math.abs(x(b) - cx)); return l.find(h => cote && Math.sign(x(h) - p.x) === cote) ?? l[0]; };
    const part = (h: Homme | undefined, q: Partial<Garde> = {}) => { if (!h || this.dehors.length >= K.max) return; libres.splice(libres.indexOf(h), 1); if (h.pose === 'tire' && h.t > 1) h.pas += PAS; this.file.joue(h, 'detele'); this.dehors.push({ h, v: null, t: 0, ou: { x: ou.x, y: Math.min(ou.y, K.haut) }, via: null, suivi: false, poste: false, tend: true, mites: [], k: 0, rentre: 0, sourd: 0, colle: 0, attend: -1, part: 0, ...q }); };
    if (quoi === 'regard') { const h = libres.filter(q => q.i !== this.dernier && !/tourne|remet|dresse/.test(q.pose)).sort((a, b) => d(a) - d(b))[0]; if (h) { this.dernier = h.i; this.file.joue(h, 'dresse'); } return; }
    if (quoi === 'suivi') part(un(p.x, K.loin), { suivi: true, tend: false });
    else if (quoi === 'levier') part(un(AIGUILLE.levier.x, K.loin), { ou: { x: AIGUILLE.levier.x, y: K.haut }, tend: false });
    else if (quoi === 'poste') part(un(POSTE.x, K.loin), { poste: true, tend: false });
    else if (quoi === 'seul') part(un(p.x, K.loin, -1));
    else { part(un(p.x, K.flanc, -1)); const h = un(p.x, K.flanc, 1); if (h) part(h, { ou: { x: ou.x, y: K.bas }, via: { x: x(h) + Math.sign(p.x - x(h)) * 20, y: K.bas } }); }
  }
  /** Tous rentrent, sans plus rien chercher. */
  rappeler() { for (const g of this.dehors) { g.poste = false; if (g.v && g.v.state !== 'dort' && (g.v.state !== 'script' || g.attend >= 0)) g.v.state = 'retour'; g.attend = -1; } }
  /** Un bruit pour lui seul. Il s'arrête à un bras de là, de son côté : jamais dessus. */
  private appeler(g: Garde, la: Vec2) { const at = { x: la.x + (Math.abs(la.x - g.v!.pos.x) > K.bras ? Math.sign(g.v!.pos.x - la.x) * K.bras : 0), y: la.y }; for (const q of this.dehors) if (q !== g) q.sourd = 3; const { x, y } = g.v!.pos; this.w.noise(at, Math.hypot(at.x - x, at.y - y) + 60); }
  private lacher(g: Garde) {
    const w = this.w, a = this.file.place(g.h.i), path = g.poste ? [{ x: POSTE.x, y: POSTE.haut }, { x: POSTE.x, y: POSTE.bas }] : [{ ...a }]; g.h.parti = true;
    g.v = { id: 'haleur' + g.h.i, pos: { ...a }, facing: 1, state: 'ronde', path, speed: K.vient, hearing: K.ouie, heat: K.nuit, target: null, anim: 'idle', animTime: 0, standing: true, cap: 0 };
    w.watchers.push(g.v); if (!g.poste) this.appeler(g, g.via ?? g.ou);
  }
  private rentrer(g: Garde) {
    const w = this.w, i = w.watchers.indexOf(g.v!); if (i >= 0) w.watchers.splice(i, 1); w.setBlock('garde' + g.h.i, null); for (const m of g.mites) w.extraSprites.splice(w.extraSprites.indexOf(m), 1);
    g.h.parti = false; g.h.pas = this.file.dx; this.file.joue(g.h, 'rattele'); this.dehors.splice(this.dehors.indexOf(g), 1);
  }
  /** Devant sa place : deux pas, il se retourne vers les autres, et sa main cherche la sangle. */
  private reprendre(g: Garde, a: Vec2, dt: number) {
    const v = g.v!, x = a.x - v.pos.x, y = a.y - v.pos.y, l = Math.hypot(x, y); v.state = 'script';
    if (l > .8) { const q = Math.min(1, v.speed * dt / l); v.anim = 'walk'; v.cap = l > 5 ? Math.atan2(y, x) : v.cap; v.pos.x += x * q; v.pos.y += y * q; g.rentre = 0; return; }
    v.pos.x = a.x; v.pos.y = a.y; if (v.anim !== 'idle') { v.anim = 'idle'; v.animTime = 0; } v.cap = 0; g.rentre += dt; if (g.rentre > .55 && Math.abs(this.file.dx % PAS) < .01) this.rentrer(g);
  }
  /** Quelqu'un est là, immobile, sans flamme : rien ne le trahit. */
  private get eteint() { const { player: p, lantern: l } = this.w; return !((l.carried && l.lit && !p.veiled) || p.frozen || Math.hypot(p.vel.x, p.vel.y) > K.bouge); }
  /** Il allait droit sur lui : il s'arrête à un bras, du côté d'où il vient, et ce sont ses pas qui l'y mènent. (`target` est ce qu'il a en tête : le déplacer, c'est déplacer son but.) */
  private viser(g: Garde) {
    const { lantern: l, player: { pos: p } } = this.w, v = g.v!, b = v.target; if (!b || (v.state !== 'cherche' && v.state !== 'charge') || v.anim === 'search' || !this.eteint || (l.lit && !l.carried && Math.hypot(l.pos.x - b.x, l.pos.y - b.y) < 40)) return;
    const x = b.x - p.x, y = b.y - p.y; if (Math.hypot(x, y) > K.main - 1) return; const c = Math.sign(Math.abs(v.pos.x - p.x) > 8 ? v.pos.x - p.x : x) || 1; b.y = Math.max(217, p.y + borne(v.pos.y - p.y, -9, 9)); b.x = p.x + c * Math.sqrt(K.main ** 2 - (b.y - p.y) ** 2);
  }
  /** À combien il est d'un autre : sous 1, leurs corps se mêlent à l'image. */
  private pres(a: Vec2, b: Vec2) { return Math.hypot((a.x - b.x) / K.large, (a.y - b.y) / K.fond); }
  /** L'autre cherche déjà là : il reste derrière, la cloche penchée vers le même endroit. Vrai tant qu'il attend. */
  private attendre(g: Garde, dt: number): boolean {
    const v = g.v!, o = this.dehors.find(q => q !== g && q.v), q = o?.v, but = this.w.player.pos, calme = this.eteint || Math.hypot(but.x - v.pos.x, but.y - v.pos.y) > 140, cherche = !!q && o!.attend < 0 && (q.state === 'cherche' || q.state === 'charge' || q.state === 'eteint');
    if (g.attend < 0) {
      if (!cherche || (v.state !== 'cherche' && v.state !== 'charge') || !calme || this.pres(v.pos, q!.pos) > 1.12) return false; const la = q!.target ?? but, d = Math.hypot(v.pos.x - la.x, v.pos.y - la.y) - Math.hypot(q!.pos.x - la.x, q!.pos.y - la.y); if (d < 0 || (d === 0 && this.dehors.indexOf(g) < this.dehors.indexOf(o!))) return false;
      g.attend = g.part = 0; v.state = 'script'; v.anim = 'listen'; v.animTime = 0;
    }
    g.attend += dt; v.cap = Math.atan2(but.y - v.pos.y, but.x - v.pos.x); if (cherche && calme && this.pres(v.pos, q!.pos) < 1.6) return true;
    // l'autre renonce : il lui laisse le temps de se tourner. Quelque chose a bougé : il écoute à son tour
    const rentre = !q || q.state === 'retour' || q.state === 'script'; if (rentre && (g.part += dt) < .7) return true; g.attend = -1; v.state = rentre ? 'retour' : 'ecoute'; return false;
  }
  /** Ceux qui marchent côte à côte gardent leurs distances : chacun cède un peu, le plus souvent en profondeur. Celui qui ne marche pas ne glisse pas. */
  private ecarter(g: Garde, dt: number) {
    const v = g.v!, i = this.dehors.indexOf(g), q = this.dehors.find(o => o !== g && o.v)?.v; if (!q || !/^(walk|grope|charge)$/.test(v.anim)) return; const e = this.pres(v.pos, q.pos); if (e >= 1.1) return;
    const x = (v.pos.x - q.pos.x) / K.large ** 2, d = v.pos.y - q.pos.y, y = (Math.abs(d) < 7 ? 7 * (Math.sign(d) || (i ? 1 : -1)) : d) / K.fond ** 2, l = Math.hypot(x, y), k = K.cede * Math.min(1, (1.1 - e) * 3) * dt; v.pos.x += x / l * k; v.pos.y = Math.max(217, Math.min(K.bas + 14, v.pos.y + y / l * k));
  }
  /** Quelqu'un est là, immobile, sans flamme : il ne le sent pas. Il passe autour, tout près ; s'il cherchait juste là, il renonce. */
  private esquiver(g: Garde, dt: number) {
    const w = this.w, p = w.player, v = g.v!, dx = v.pos.x - p.pos.x, dy = v.pos.y - p.pos.y, d = Math.hypot(dx, dy); if (d > K.frole + 4) { g.colle = 0; return; } if (!this.eteint || v.state === 'dort') return;
    if ((v.state === 'cherche' || v.state === 'charge') && (g.colle += dt) > K.fouille) v.state = 'retour'; if (d >= K.frole) return; const but = v.state === 'cherche' && v.target ? v.target : g.poste ? v.path[Math.abs(v.pos.y - POSTE.haut) < Math.abs(v.pos.y - POSTE.bas) ? 1 : 0]! : v.path[0]!;
    let a = Math.atan2(dy, dx), e = Math.atan2(but.y - p.pos.y, but.x - p.pos.x) - a; e -= Math.PI * 2 * Math.round(e / (Math.PI * 2)); a += Math.sign(e || 1) * Math.min(Math.abs(e), v.speed * dt / K.frole); v.pos.x = p.pos.x + Math.cos(a) * K.frole; v.pos.y = Math.max(217, p.pos.y + Math.sin(a) * K.frole);
  }
  update(dt: number) {
    const w = this.w, p = w.player;
    for (const g of [...this.dehors]) {
      g.t += dt; if (!g.v) { const h = this.file.place(g.h.i); if (g.tend && !p.frozen && Math.hypot(p.vel.x, p.vel.y) > 40 && Math.hypot(p.pos.x - h.x, p.pos.y - h.y) < K.tend) g.ou.x = p.pos.x; if (g.t > K.detele) this.lacher(g); continue; }
      const v = g.v, a = this.file.attache(g.h.i); v.hearing = g.sourd-- > 0 ? 0 : K.ouie; v.heat = p.veiled ? 0 : K.nuit; // sous la cape, rien : même tout contre lui, il ne reste pas à tourner autour
      if (g.poste && p.pos.x > POSTE.x + 64 && (v.state === 'ronde' || v.state === 'retour')) { g.poste = false; v.state = 'retour'; } // on est passé : il n'a plus rien à garder
      if (this.attendre(g, dt)) { this.ombre(g); continue; }
      if (g.poste) v.speed = K.vient; else {
        for (const q of v.path) { q.x = a.x; q.y = a.y; }
        v.speed = v.state === 'retour' || v.state === 'script' ? (g.suivi ? K.suivi : K.retour) : g.suivi && Math.hypot(v.pos.x - g.ou.x, v.pos.y - g.ou.y) > 120 ? K.accourt : K.vient;
        if (g.via && v.state === 'cherche' && Math.hypot(v.pos.x - g.via.x, v.pos.y - g.via.y) < 40) { g.via = null; this.appeler(g, g.ou); }
        if (v.state === 'cherche' && v.anim === 'search' && v.animTime > K.fouille) v.state = 'retour';
        if (v.state === 'script' || ((v.state === 'retour' || v.state === 'dort') && Math.abs(v.pos.x - a.x) < 9 && Math.abs(v.pos.y - a.y) < 26)) this.reprendre(g, a, dt); else if (v.state === 'dort') v.state = 'retour';
      }
      if (!g.v || !this.dehors.includes(g)) continue; if (v.anim === 'charge') v.speed = Math.min(v.speed, K.court); if (v.state !== 'script') { this.viser(g); this.ecarter(g, dt); this.esquiver(g, dt); } this.ombre(g);
      if (g.suivi) this.voleter(g, dt);
    }
  }
  private ombre(g: Garde) { const { x, y } = g.v!.pos; this.w.setBlock('garde' + g.h.i, { kind: 'box', x0: x - K.ombre, x1: x + K.ombre, y0: y - 3, y1: y, z0: 0, z1: K.h }); }
  /** De petites phalènes ne quittent pas l'ombre ; quand il repart, elles repartent avec la sienne. */
  private voleter(g: Garde, dt: number) {
    const w = this.w, v = g.v!, dir = w.ambience.sunDir; if (!g.mites.length) { g.mites = [46, 72, 98].map(() => ({ frame: PHALENE[0]!, x: v.pos.x, y: v.pos.y + 40, z: 12, alpha: 0 })); w.extraSprites.push(...g.mites); }
    g.k += ((v.state === 'retour' || v.state === 'script' ? 1 : 0) - g.k) * Math.min(1, dt * 1.5);
    g.mites.forEach((m, i) => { const t = w.time * (1.3 + i * .17) + i * 2.1, d = 44 + i * 26 + 8 * Math.sin(t * .7), x = v.pos.x + dir.x / dir.y * d; m.frame = PHALENE[aile(w.time, i)]!; m.x = x + 7 * Math.sin(t * 1.9); m.y = v.pos.y + d; m.z = 13 + 5 * Math.sin(t * 2.7); m.alpha = g.k > .5 && w.shade({ x: m.x, y: m.y }) > .4 ? 1 : 0; });
  }
}
