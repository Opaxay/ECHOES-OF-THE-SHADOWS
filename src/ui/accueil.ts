/**
 * L'ACCUEIL, joué par le vrai moteur : quelqu'un de tout petit, une lanterne, un mur immense. Chaque ligne du menu a son ombre.
 * Rien n'est écrit ici : le titre et le menu se posent par-dessus (enseigne.ts, index.ts).
 */
import type { Light, Particle, Puppet, RGB, Scene, Vec2 } from '../core/types';
import type { CharFrame, CharId, CharSet } from '../art/chars';
import { HERO, heroReach } from '../art/stride';
import { ACCUEIL, ACCUEIL_DOS, ACCUEIL_GEO as G, crete, DOS } from '../levels/accueil.room';
import { lookAt, setAnim, updatePuppet, verser } from '../puppets/index';
import { legOf, march, type Foot } from '../world/feet';
import { clamp, easeOut, hash, mix, noise, smooth } from './gfx';

type Depart = 'new' | 'continue' | 'quit' | 'nuit';
export type Acte = 'continue' | 'new' | 'chapters' | 'options' | 'credits' | 'quit';
interface Figure { acte: Acte | 'passant'; troupe: Puppet[]; k: number; sort: boolean; t: number }

const ombre = (o: Pick<Puppet, 'kind' | 'x' | 'scale' | 'facing' | 'anim'> & Partial<Puppet>): Puppet => ({ z: 0, screenId: 'mur', animTime: 0, alpha: 0, eyes: 0, dread: 0, ...o });
const TROUPES: Record<Acte, (chapitres: number) => Puppet[]> = {
  new: () => [ombre({ kind: 'enfant', x: G.axe + 26, scale: 2.35, facing: -1, anim: 'cerf_volant' })],
  continue: () => [ombre({ kind: 'chien', x: G.axe - 14, scale: 4.6, facing: 1, anim: 'attend_assis', eyes: .5 })],
  // autant que de chapitres, chacun un peu plus grand que le précédent
  chapters: n => { const pas = Math.min(48, 116 / n); return Array.from({ length: n }, (_, i) => ombre({ kind: 'enfant', x: G.axe + (i - (n - 1) / 2) * pas, scale: 2 + 1.5 * (i + 1) / n, facing: 1, anim: 'debout', animTime: i * 1.3 })); },
  options: () => [ombre({ kind: 'enfant', x: G.axe - 12, scale: 3.4, facing: 1, anim: 'mains' })],
  credits: () => [ombre({ kind: 'enfant', x: G.axe - 34, scale: 3.2, facing: 1, anim: 'rit' }), ombre({ kind: 'enfant', x: G.axe + 48, scale: 2.7, facing: -1, anim: 'rit', animTime: .9 })],
  quit: () => [ombre({ kind: 'eteigneur', x: G.axe + 48, scale: 2.25, facing: -1, anim: 'incline_tete', eyes: .6 })],
};
const vers = (l: readonly Puppet[], x: number) => l.reduce<Puppet | null>((a, p) => a && Math.abs(a.x - x) <= Math.abs(p.x - x) ? a : p, null);
/** La première ombre met ce temps à naître du mur ; ensuite l'une coule dans l'autre. Celles qui n'ont personne en qui couler s'en vont plus vite. */
const LEVE = .55, EFFACE = .3, POUSSIERES = 34;
/** Il sonne (geste du jeu, pris une image avant le contact), puis sort la lanterne de sous sa cape. Images, et images par seconde. */
const SONNE = { de: 4, coup: 5, fin: 12, fps: 15 }, DECOUVRE = { feu: 3, fin: 7, fps: 20 };
/** les mêmes instants, en secondes depuis l'appui */
const COUP = (SONNE.coup - SONNE.de) / SONNE.fps, SORT = (SONNE.fin - SONNE.de) / SONNE.fps, FEU = SORT + DECOUVRE.feu / DECOUVRE.fps, FINI = SORT + DECOUVRE.fin / DECOUVRE.fps;
/** Sa cloche, dans sa main levée : où elle est par rapport à ses pieds, px. L'onde part d'elle, à la même vitesse que dans le jeu (src/world/son.ts), et meurt à `portee`. */
const ONDE = { vitesse: 480, dx: -9, z: 26, portee: 430 };
/** la lumière du mur le prend de face : sans ce rappel de bleu, son manteau vire au gris */
const teinte = (k: number): RGB => [1 - .18 * k, 1 - .05 * k, 1 + .45 * k];

/** avant la flamme, l'œil s'est fait à l'ombre : on y voit un peu mieux */
const soir = (c: RGB, k: number): RGB => { const g = 1.75 - .75 * k; return [c[0] * g, c[1] * g, c[2] * g]; };

export class Accueil {
  time = 0;
  /** 0..1 : la vue descend du ciel jusqu'au pied du mur */
  intro = 0; /** on revient du jeu */ retour = false;
  /** la flamme : 0 éteinte, 1 pleine ; `choc` retombe de 1 à 0 après l'allumage */
  power = 0; choc = 0;
  reduceFlash = false;
  chapitres = 1;
  /** l'autre décor (DOS) */
  dos = false;
  /** chapitre désigné : les ombres des autres pâlissent */
  choix: number | null = null;
  /** 0..1 : l'invitation à sonner, qui vient quand la vue s'est posée et s'en va avec l'appui */
  appel = 0;
  /** secondes depuis l'appui, puis depuis le coup de cloche ; -1 : rien encore (de retour du jeu, il sort sa lanterne sans sonner) */
  private geste = -1; private frappe = -1; private allumee = false; private figures: Figure[] = []; private acte: Acte | null = null;
  private vue: Vec2 = { x: 0, y: 0 }; private oeil: Vec2 | null = null; private calme = 0;
  private depart: { vers: Depart; t: number } | null = null; private corbeau = { x: 0, y: 0, t: -1 };
  private hero = { x: 0, y: 0, dir: 'n' as 'n' | 'e', pas: 0 }; private pieds: [Foot, Foot] | null = null;
  constructor(private readonly chars: Record<CharId, CharSet> | null) { this.reset(false); }

  /** `retour` : on revient du jeu, la vue est déjà presque en bas. */
  reset(retour: boolean) {
    this.time = 0; this.retour = retour; this.geste = this.frappe = -1; this.appel = 0; this.intro = retour ? .55 : 0; this.power = this.choc = 0; this.allumee = false; this.figures = []; this.acte = null; this.depart = null; this.vue = { x: 0, y: 0 }; this.oeil = null; this.calme = 0; this.choix = null;
    this.hero = { ...G.hero, dir: 'n', pas: 0 }; this.pieds = null; this.corbeau = { x: G.perchoir.x, y: G.wallY - crete(G.perchoir.x), t: -1 };
  }
  /** la vue est posée, ou presque */
  get arrive() { return this.retour ? this.time > .7 : this.intro > .97; }
  /** L'arrivée est finie, le mur est éteint : rien ne bougera avant qu'il sonne. De retour du jeu, il n'attend pas. */
  get attend() { return !this.dos && !this.retour && this.arrive && this.geste < 0 && !this.allumee; }
  sonner() { if (this.attend) this.geste = 0; }
  /** vrai au pas où le battant touche le bronze */
  coup = false;
  /** la flamme est sortie : le menu est là */
  get eclaire() { return this.allumee; }
  /** Tout ce que l'accueil montrera, une ombre par ligne, fondu au noir : à dessiner une fois au lancement. */
  repetition(): Scene[] {
    const a = new Accueil(this.chars); Object.assign(a, { dos: this.dos, chapitres: this.chapitres, intro: 1, time: 4, power: 1, allumee: true, geste: SORT, frappe: .1 }); a.corbeau.t = .3; const noire = () => { const s = a.scene(); s.post.fade = 1; return s; };
    return a.dos ? [noire()] : (Object.keys(TROUPES) as Acte[]).map(q => { a.montrer(q); for (let i = 0; i < 6; i++) a.update(.1, null, false); return noire(); });
  }
  allumer() { if (this.allumee) return; this.allumee = true; this.choc = 1; this.envole(); }
  /** le corbeau n'attend pas la suite */
  private envole() { if (this.corbeau.t < 0) this.corbeau.t = 0; }
  montrer(a: Acte) {
    if (this.acte === a || this.dos) return; this.acte = a; const de = this.figures.filter(f => f.acte !== 'passant' && !f.sort).flatMap(f => f.troupe), troupe = TROUPES[a](this.chapitres), k = Math.max(0, ...this.figures.map(f => f.acte === 'passant' || f.sort ? 0 : f.k));
    // celle qu'on voyait coule dans la nouvelle, et se partage en deux au plus ; les autres naissent du mur, ou s'y boivent
    const verse = new Set<Puppet>(); for (const p of [...troupe].sort((p, q) => Math.abs(p.x - G.axe) - Math.abs(q.x - G.axe)).slice(0, 2)) { const d = vers(de, p.x); if (d && verser(d, p)) { p.alpha = d.alpha; verse.add(d); } }
    for (const f of this.figures) if (f.acte !== 'passant') { f.sort = true; f.troupe = f.troupe.filter(p => !verse.has(p)); }
    this.figures.push({ acte: a, troupe, k: verse.size ? k : 0, sort: false, t: 0 });
  }
  /** 'nuit' : la flamme baisse, et c'est tout */
  partir(vers: Depart) { this.depart = { vers, t: 0 }; }

  /** `pointeur` : la souris en pixels internes quand elle bouge ; `geste` : le joueur a fait quelque chose. */
  update(dt: number, pointeur: Vec2 | null, geste: boolean) {
    this.time += dt; this.intro = Math.min(1, this.intro + dt / 3.4); this.choc = Math.max(0, this.choc - dt / 1.3);
    this.appel = clamp(this.appel + (this.attend ? dt / .8 : -dt / .18)); this.coup = false; if (this.frappe >= 0) this.frappe += dt;
    if (this.geste < 0 && this.retour && !this.dos && this.arrive) this.geste = SORT;
    else if (this.geste >= 0) { const g = this.geste; this.geste += dt; this.coup = g < COUP && this.geste >= COUP; if (this.coup) { this.frappe = this.geste - COUP; this.envole(); } if (this.geste >= FEU) this.allumer(); }
    const d = this.depart, but = this.allumee ? 1 : 0; this.power += (but - this.power) * Math.min(1, dt * 5);
    // la vue suit un peu la souris, et les ombres la suivent des yeux
    if (pointeur) { this.oeil = { ...pointeur }; this.calme = 0; } else this.calme += dt; if (this.calme > 3.5) this.oeil = null;
    const vx = this.oeil ? (this.oeil.x - 240) / 240 * 9 : Math.sin(this.time * .16) * 5, vy = this.oeil ? (this.oeil.y - 135) / 135 * 4 : 0, k = Math.min(1, dt * 1.8); this.vue.x += (vx - this.vue.x) * k; this.vue.y += (vy - this.vue.y) * k;

    const cam = this.cam, regard = this.oeil ? { x: this.oeil.x + cam.x, z: G.wallY - this.oeil.y - cam.y } : { x: G.hero.x + 4, z: 6 };
    for (const f of this.figures) {
      f.t += dt; f.k = clamp(f.k + (f.sort ? -dt / EFFACE : this.power > .35 ? dt / LEVE : 0));
      for (const [i, p] of f.troupe.entries()) {
        const but = easeOut(f.k) * .96; p.coule = f.sort || f.t < LEVE + .3; updatePuppet(p, dt); p.alpha = f.acte === 'chapters' && this.choix !== null && this.choix !== i ? Math.max(but * .3, p.alpha - dt * 2.4) : Math.min(but, p.alpha + dt * 6);
        if (f.acte === 'passant') { p.x += p.facing * 9.24 * p.scale * dt; if (Math.abs(p.x - G.axe) > 330) f.sort = true; continue; }
        lookAt(p, !this.oeil && (f.acte === 'credits' || f.acte === 'new' || f.acte === 'options' || f.acte === 'chapters') ? null : regard);
        if (f.acte === 'options' && p.animTime > 6.4) setAnim(p, 'mains', { relance: true });
        if (f.acte === 'quit' && p.animTime > 4) setAnim(p, 'debout');
      }
    }
    this.figures = this.figures.filter(f => f.k > 0 || !f.sort);
    // personne ne touche à rien : quelqu'un d'autre passe
    if (geste) for (const f of this.figures) { if (f.acte === 'passant') f.sort = true; } else if (!d && !this.dos && this.allumee && this.calme > 24 && !this.figures.some(f => f.acte === 'passant')) { this.calme = -30; this.figures.push({ acte: 'passant', troupe: [ombre({ kind: 'eteigneur', x: G.axe - 320, scale: 1.7, facing: 1, anim: 'marche' })], k: 0, sort: false, t: 0 }); }

    const c = this.corbeau; if (c.t >= 0 && !this.dos) { c.t += dt; if (c.t > .75) { c.x -= dt * 96; c.y -= dt * (30 + 26 * smooth(.75, 2, c.t)); } }
    if (!d) return; d.t += dt; const h = this.hero;
    if (d.vers === 'new') { this.marcher(-Math.PI / 2, 26, dt); for (const f of this.figures) for (const p of f.troupe) { p.scale *= 1 + dt * 1.5 * d.t; p.dread = Math.min(1, d.t * .7); } }
    if (d.vers === 'continue') { h.dir = 'e'; this.marcher(0, 44, dt); for (const f of this.figures) for (const p of f.troupe) if (p.kind === 'chien') { if (d.t > .15) setAnim(p, 'trotte'); lookAt(p, null); p.x += dt * 40 * p.scale * smooth(.2, .7, d.t); } }
  }

  /** Même marche que dans le jeu : les pieds se posent et restent où ils sont. */
  private marcher(cap: number, v: number, dt: number) {
    const h = this.hero, foulee = this.chars?.hero[`walk_l_${h.dir}`]?.stride ?? 24, reach = heroReach(cap), pied = (): Foot => ({ at: { x: h.x, y: h.y }, cap, k: 0 });
    h.x += Math.cos(cap) * v * dt; h.y = Math.max(G.wallY + 7, h.y + Math.sin(cap) * v * dt); h.pas += v * dt / foulee; this.pieds ??= [pied(), pied()];
    march(this.pieds, h.pas, h, cap, { stride: foulee, stance: 2 * reach / foulee, reach, ...HERO });
  }

  /** coin haut gauche de la vue, en px monde */
  get cam(): Vec2 { return { x: Math.round(G.cam.x + this.vue.x), y: Math.round(mix(G.camHaut, G.cam.y + this.vue.y, smooth(0, 1, this.intro))) }; }
  /** l'onde de la cloche, à l'écran : le chemin parcouru (null : aucune), et de quoi la poser sur la pierre */
  get onde() { const r = this.frappe * ONDE.vitesse; if (!(r > 0 && r < ONDE.portee)) return null; const c = this.cam, mur = G.wallY - c.y, x = Math.round(this.hero.x - c.x), y = Math.round(this.hero.y - c.y); return { r, portee: ONDE.portee, lieu: { x: x + ONDE.dx, y: y - ONDE.z, haut: (q: number) => mur - crete(q + c.x), lui: { x: x - 8, y: y - 34, w: 17, h: 35 } } }; }
  /** la flamme à l'écran, et sa force : c'est elle qui éclaire aussi le titre */
  get flamme() { if (this.dos) return { x: 300, y: -60, k: 1 }; const f = this.image().flame ?? { x: 9, y: 0, z: 13 }, c = this.cam; return { x: this.hero.x + f.x - c.x, y: this.hero.y + f.y - f.z - c.y, k: this.force }; }
  private get force() { const v = this.reduceFlash ? 0 : (noise(this.time * 7, 3, 2) - .5) * .14, d = this.depart; return clamp(this.power * (1 + v) * (d ? d.vers === 'quit' ? 1 : d.vers === 'nuit' ? 1 - smooth(0, 1.3, d.t) : 1 - .8 * smooth(.5, 1.6, d.t) : 1), 0, 1.2); }
  private image(): CharFrame {
    const s = this.chars?.hero, h = this.hero, g = this.geste, on = g >= SORT ? '_l' : '';
    if (g >= 0 && g < FINI && !(h.pas > 0)) { const q = g < SORT ? s?.bell_n?.frames[SONNE.de + Math.floor(g * SONNE.fps)] : s?.decouvre_l_n?.frames[Math.floor((g - SORT) * DECOUVRE.fps)]; if (q) return q; }
    const nom = `${h.pas > 0 ? 'walk' : 'idle'}${on}_${h.dir}`, c = s?.[nom]; if (!c?.frames.length) return { surface: null!, ax: 0, ay: 0 };
    const n = c.frames.length; if (g >= FINI && !(h.pas > 0)) return c.frames[Math.floor((g - FINI) * c.fps) % n]!; // le geste finit sur la première image du repos
    return c.frames[h.pas > 0 ? Math.floor(h.pas * n) % n : Math.floor(this.time * c.fps) % n]!;
  }

  scene(): Scene {
    if (this.dos) return this.matin();
    const cam = this.cam, t = this.time, h = this.hero, f = this.image(), fl = f.flame ?? { x: 9, y: 0, z: 13 }, k = this.force, d = this.depart, sprites: Scene['sprites'] = [], lights: Light[] = [], particles: Particle[] = [], flicker = this.reduceFlash ? .06 : .3;
    if (this.chars) {
      if (f.surface) {
        // les bottes sont peintes à part pendant la marche
        for (const [i, q] of (this.pieds ?? []).entries()) { const l = legOf(q, i as 0 | 1, h, { ...HERO, reach: heroReach(q.cap) }), n = this.chars.hero[`leg_${l.heading}`]?.frames; if (n) sprites.push({ frame: n[((Math.round(l.cycle * n.length) % n.length) + n.length) % n.length]!, ...l.at, z: l.z, flipX: l.flip, tint: teinte(this.power) }); }
        sprites.push({ frame: f, x: h.x, y: h.y, tint: teinte(this.power) });
      }
      const c = this.corbeau, b = this.chars.corbeau[c.t < 0 ? 'idle_e' : c.t < .75 ? 'takeoff_w' : 'fly_w']; if (b && c.y > -30) sprites.push({ frame: b.frames[c.t < 0 ? Math.floor(t * b.fps) % b.frames.length : c.t < .75 ? Math.min(b.frames.length - 1, Math.floor(c.t / .75 * b.frames.length)) : Math.floor(c.t * b.fps) % b.frames.length]!, x: c.x, y: G.wallY + 1, z: G.wallY + 1 - c.y });
    }
    if (k > .01) {
      const pos = { x: h.x + fl.x, y: h.y + fl.y, z: fl.z }, bond = 1 + .18 * this.choc;
      lights.push({ id: 'lanterne', pos, radius: 175 * (.4 + .6 * this.power) * bond, color: [1, .7, .36], intensity: k * 1.05, flicker, castsShadow: true });
      // la même flamme, telle que le mur la reçoit de loin : sans elle le haut des grandes ombres se perdrait
      lights.push({ id: 'mur', pos: { x: h.x + fl.x * .5, y: h.y + 96, z: 74 }, radius: 268 * (.55 + .45 * this.power) * bond, color: [1, .62, .32], intensity: k * .82, flicker: flicker * .8, castsShadow: false });
    }
    const c0 = this.frappe; if (c0 >= 0 && c0 < .9) {
      // le bronze, dans sa main levée : quelques étincelles, et une lueur qui part avec l'onde
      for (let i = 0; i < 14; i++) { const a = i / 14 * Math.PI * 2, u = hash(i, 5), vie = .16 + .26 * hash(i, 6), q = c0 / vie; if (q < 1) particles.push({ x: h.x + ONDE.dx + Math.cos(a) * (2 + 46 * u * c0), y: h.y + Math.sin(a) * (1 + 26 * u * c0), z: Math.max(0, ONDE.z + (14 + 46 * hash(i, 7)) * c0 - 80 * c0 * c0), size: 1, color: [1, .92 - .2 * q, .6 - .2 * q], alpha: 1 - q, glow: 1 }); }
      lights.push({ id: 'onde', pos: { x: h.x + ONDE.dx, y: h.y, z: ONDE.z }, radius: 60 + Math.min(240, ONDE.vitesse * c0), color: [1, .74, .44], intensity: .5 * smooth(0, .07, c0) * Math.exp(-c0 * 4) * (this.reduceFlash ? .4 : 1), flicker: 0, castsShadow: false });
    }
    for (let i = 0; i < POUSSIERES; i++) {
      const u = hash(i, 1), v = hash(i, 2), w = hash(i, 3), T = t * (.03 + .04 * w) + u, x = G.axe - 170 + (((v * 340 + Math.sin(t * .2 + i) * 9 + t * 3 * (w - .4)) % 340) + 340) % 340, z = 6 + 150 * (T % 1), a = Math.sin(Math.PI * (T % 1)) * clamp(1.15 - Math.hypot(x - h.x, z - 30) / 170) * k;
      if (a > .03) particles.push({ x, y: G.wallY + 10 + 50 * w, z, size: 1, color: [1, .74, .42], alpha: a * .75, glow: .5 });
    }
    for (let i = 0; i < 5; i++) { const T = (t * .55 + i * .2) % 1, a = (1 - T) * k; particles.push({ x: h.x + fl.x + Math.sin(t * 3 + i * 2.1) * 3 * T + (hash(i, Math.floor(t * .55 + i * .2)) - .5) * 9, y: h.y + fl.y, z: fl.z + 3 + T * 30, size: 1, color: [1, .55, .2], alpha: a, glow: 1 }); }
    const noir = Math.max(1 - smooth(0, .22, this.time / 3.4), d ? d.vers === 'quit' ? 0 : smooth(.7, 1.62, d.t) : 0);
    // éteindre, ici, c'est ce que c'est dans le jeu
    const snuff = d?.vers === 'quit' ? d.t < .5 ? Math.max(.001, .34 * (d.t / .5) ** 1.2) : Math.min(1, .341 + .659 * (d.t - .5) / 1.15) : 0;
    return {
      roomId: ACCUEIL.id, cam, time: t, ambience: { ...ACCUEIL.ambience, ambient: soir(ACCUEIL.ambience.ambient, this.power), ambientGround: soir(ACCUEIL.ambience.ambientGround, this.power) }, lights: snuff > .34 ? [] : lights, objects: [], occluders: [], screens: ACCUEIL.screens, sprites, puppets: this.figures.flatMap(q => q.troupe), particles: snuff > .34 ? [] : particles, belief: [],
      heroShadow: { pos: { x: h.x, y: h.y }, strength: 0, nature: 0 },
      post: { fade: snuff >= 1 ? 1 : noir, fadeColor: [.02, .016, .045], shake: snuff > .34 && !this.reduceFlash ? 7 * Math.max(0, 1 - (snuff - .34) * 5) : 0, flash: 0, vignette: .62, snuff, echoWave: 0, desat: 0 },
    };
  }
  /** L'autre côté : une scène à part, sans ombres ni flamme. */
  private matin(): Scene {
    const cam = this.cam, t = this.time, a = DOS.ambience, sprites: Scene['sprites'] = [], particles: Particle[] = [], d = this.depart, L = ACCUEIL_DOS.lanterne, passe = this.reduceFlash ? 1 : .88 + .24 * smooth(.3, .62, noise(t * .045, 4, 8));
    if (this.chars) {
      const l = this.chars.hero.lantern_out?.frames[0]; if (l) sprites.push({ frame: l, x: L.x, y: L.y });
      const b = this.chars.corbeau.idle_w ?? this.chars.corbeau.idle_e, x = ACCUEIL_DOS.perchoir.x; if (b) sprites.push({ frame: b.frames[Math.floor(t * b.fps) % b.frames.length]!, x, y: G.wallY + 1, z: crete(G.perchoir.x) + 1 });
    }
    for (let i = 0; i < 26; i++) { const u = hash(i, 1), v = hash(i, 2), w = hash(i, 3), T = (t * (.014 + .02 * w) + u) % 1, x = 290 + (v * 230 + t * 5 * (w + .3)) % 230, z = 4 + 120 * T; particles.push({ x: x - z * .1, y: G.wallY + 12 + 52 * w, z, size: 1, color: [1, .96, .84], alpha: Math.sin(Math.PI * T) * .55, glow: .3 }); }
    // trois oiseaux, un trait qui plie : toujours au-dessus de la crête
    for (let i = 0; i < 3; i++) { const T = (t + 9 + i * 1.7 + (i === 2 ? 3 : 0)) % 46, x = cam.x - 20 + T * 19, y = 82 - i * 5 - T * .35 + Math.sin(t * .8 + i) * 2, bat = Math.sin(t * 9 + i * 2) > -.2 && Math.sin(t * .9 + i) > -.3 ? 0 : 1; for (const [u, h] of [[-2, bat], [-1, 0], [0, 1], [1, 0], [2, bat]] as const) particles.push({ x: x + u, y: G.wallY - 2, z: G.wallY - 2 - y - h, size: 1, color: [.24, .2, .36], alpha: .9, glow: 1 }); }
    return {
      roomId: DOS.id, cam, time: t, ambience: { ...a, sunColor: [a.sunColor[0] * passe, a.sunColor[1] * passe, a.sunColor[2] * passe] }, lights: [], objects: [], occluders: [], screens: [], sprites, puppets: [], particles, belief: [], heroShadow: { pos: { ...L }, strength: 0, nature: 0 },
      post: { fade: Math.max(1 - smooth(0, .4, this.time / 3.4), d ? smooth(.3, 1.5, d.t) : 0), fadeColor: [.02, .016, .045], shake: 0, flash: 0, vignette: .2, snuff: 0, echoWave: 0, desat: 0 },
    };
  }
}
