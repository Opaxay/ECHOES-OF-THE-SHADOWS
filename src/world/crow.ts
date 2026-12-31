import { ALLURES, INSTANTS as I, RETOUR as R, SUSPENDU, bond, duree, encore, parti, type Allure } from '../art/envol';
import type { CharFrame } from '../art/chars';
import type { CrowOpts, Held } from '../levels/api';
import { VIEW_W, type DrawSprite, type ItemId, type PlacedObject, type Vec2, type Vec3 } from '../core/types';
import { Balance, CHARGES, pendu } from './bec';
import { clamp, lerp, smooth } from './geom';
import type { GameWorld } from './index';

/** Durées des clips peints (tools/chars/corbeau.ts), en secondes ; et les coups d'aile qu'on y entend. */
const D: Record<string, number> = { land: 17 / 15, takeoff: 10 / 15, plane: 8 / 15, turn: 8 / 15, look: 12 / 14, stare: 3, pince: 20 / 14, drop: 14 / 11, croak: 9 / 13, fly: 8 / 14, land_manteau: 30 / 15, takeoff_manteau: 29 / 15, emporte_manteau: 29 / 15, prend_manteau: 36 / 15, tombe_manteau: 18 / 15, fly_manteau: 16 / 15, fly_lanterne: R.bat / R.fps, vient_lanterne: R.n / R.fps, garde_lanterne: R.garde / R.fps, tend_lanterne: R.tend / R.fps, offre_lanterne: R.offre / R.fps, prend_lanterne: R.prend / R.fps, emporte_lanterne: R.emporte / R.fps };
const AILES: Record<string, readonly number[]> = { fly: [1 / 14], fly_lanterne: [5 / 15], vient_lanterne: [18 / 15, 34 / 15, 39 / 15], emporte_lanterne: [(R.pousse + 2) / 15, (R.pousse + 8) / 15], land: [4 / 15, 8 / 15], takeoff: [6 / 15], fly_manteau: [1 / 15, 9 / 15], land_manteau: [2 / 15, 8 / 15, 12 / 15], depose_manteau: [2 / 15, 8 / 15, 14 / 15], takeoff_manteau: [13 / 15, 21 / 15], emporte_manteau: [13 / 15, 21 / 15], prend_manteau: [13 / 15, 17 / 15, 20 / 15] };
/** Le bec quand aucune image n'est chargée ; le bec au sol, devant ses pattes, quand il prend une petite chose. */
const BEC: Vec3 = { x: 6, y: 1, z: 8 }, DEVANT = 6;
/** Temps que met le manteau sculpté à se fondre dans le manteau peint, et retour. */
const FONDU = .24;
/** Au-dessus de cette hauteur il arrive par dessous et repart en se laissant tomber. */
const PERCHOIR = 26;
/** Il part d'aussi loin hors de l'image, px, quand il porte la lanterne : ce qu'elle éclaire ne doit pas naître d'un coup. */
const LUEUR = 160;
/** Un trajet, de la poussée (t = 0) au contact (t = T). Sans départ, il vient de hors-champ ; sans arrivée, il y retourne. */
interface Vol { a: Allure; t: number; T: number; sens: 1 | -1; de: Vec3 | null; a_: Vec3 | null; /** la poussée, dans le clip de départ */ pousse: number; depart: string; arrivee: string; /** ce qu'on saute du clip d'arrivée, s */ saut?: number; plane: number; /** un trou noir : il ne freine pas */ plonge?: boolean }
interface Geste { clip: string; dur: number; /** instants où il se passe quelque chose */ faits: [number, () => void][]; fin?: () => void }

/** Le corbeau : arrive de hors-champ, se pose, regarde, repart. Rare, et presque toujours chargé. Le vol est écrit dans src/art/envol.ts ; ce qu'il porte tient à la pointe du bec de l'image montrée. */
export class Crow {
  alive = false; state: 'in' | 'sit' | 'out' = 'in'; t = 0; phase = 0; x = 0; y = 0; z = 0; facing: 1 | -1 = 1; carrying: ItemId | null = null; clip = 'fly';
  /** px dont son corps a reculé dans l'image du geste en cours */ private recul = 0;
  /** ce que le lieu lui a mis au bec, à dessiner juste après lui */ tenu: DrawSprite[] = [];
  /** le manteau sculpté qui cède la place au manteau peint, ou la reprend : un instant l'un sur l'autre, on ne voit pas l'échange */ fondu: { o: PlacedObject; peint: boolean; k: number } | null = null;
  /** uid du manteau qu'il tire : l'image du corbeau le montre, l'objet ne fait plus que l'ombre */ tire: number | undefined = undefined;
  /** le manteau qu'il a lâché, le temps qu'il tienne debout */ chute: { o: PlacedObject; x: number; y: number; z: number; facing: 1 | -1; t: number } | null = null;
  private o: CrowOpts = {}; private vol: Vol | null = null; private geste: Geste | null = null; private suite: { at: Vec2; o: CrowOpts } | null = null; private stay = 4; private look = 0; private cede = false; private held: Held | null = null; private balance = new Balance();
  /** la lanterne du héros est à son bec ; on lui a dit de la tendre */ private lampe = false; private donne = false;
  constructor(private w: GameWorld) {}
  clear() { this.fondu = null; this.tire = undefined; this.recul = 0; if (this.chute) this.chute.o.visible = true; this.alive = false; this.vol = this.geste = this.suite = this.held = null; this.lampe = this.donne = false; this.tenu = []; this.chute = null; }

  summon(at: Vec2, o: CrowOpts) {
    const w = this.w, z = o.z ?? 0, la = this.alive && this.state === 'sit', ici = this.alive && (la ? this : this.vol?.a_);
    // déjà là, ou en chemin pour y être : il n'arrive pas une seconde fois, il change seulement d'avis
    if (ici && !o.take && Math.hypot(at.x - ici.x, at.y - ici.y) < 1.5 && Math.abs(z - ici.z) < 1) { this.t = 0; this.stay = o.seconds ?? 4; this.o = { ...this.o, stare: o.stare }; if (o.carrying) this.carrying = o.carrying; return; }
    if (this.alive && !o.perched) { if (la && !this.geste) this.partirVers(at, o); else this.suite = { at, o }; return; }
    this.clear(); this.alive = true; this.prendre(o); const c = w.cameraPos, sens = o.facing ?? (at.x - c.x > VIEW_W / 2 ? -1 : 1);
    if (o.perched) { Object.assign(this, { x: at.x, y: at.y, z, facing: o.stare ? (o.stare.x < at.x ? -1 : 1) : sens, state: 'sit', t: 0 }); this.montre(this.repos, 0); this.porte(0); return; }
    const but = this.but(at, z, sens), a = this.allure, bord = sens > 0 ? but.x - c.x : c.x + VIEW_W - but.x, T = duree(a, Math.max(bord + (this.retour ? LUEUR : 64), 190)) - a.lance; // sa lueur entre dans l'image avant lui
    this.vol = { a, t: 0, T, sens, de: null, a_: but, pousse: 0, depart: '', arrivee: this.arrivee, plane: this.charge || this.retour ? 0 : D.plane!, plonge: o.vanish }; this.facing = sens; this.state = 'in'; this.voler(0); this.porte(0); w.sfx('crow_wings', this);
  }
  private get charge() { return this.carrying === 'manteau'; } // le seul fardeau qu'il ait du mal à porter
  /** Il la rapporte à un perchoir : tout le vol est d'un seul film (envol.ts, RETOUR). */
  private get retour() { return this.lampe && !this.o.drop; }
  /** Il tient la lanterne au bout du bec, penché, à portée d'une main. */
  get offre() { return this.alive && this.clip === 'offre_lanterne'; }
  /** Posé avec la lanterne, qu'il se penche et la tende ; en vol, il le fera sitôt posé. */
  tendre() { this.donne = true; }
  private get bat() { return this.charge ? 'fly_manteau' : this.lampe ? 'fly_lanterne' : 'fly'; }
  /** du début du clip d'arrivée au contact, s */
  private get touche() { return this.charge ? I.toucheCharge : this.retour ? R.touche / R.fps : I.touche; }
  private get allure() { return ALLURES[this.charge ? 'charge' : this.lampe ? 'lanterne' : 'leger']; }
  private get repos() { return this.charge ? 'idle_manteau' : this.retour ? 'garde_lanterne' : 'idle'; }
  private get arrivee() { return this.charge ? (this.o.drop ? 'depose_manteau' : 'land_manteau') : this.retour ? 'vient_lanterne' : 'land'; }
  private prendre(o: CrowOpts) { this.o = o; this.stay = o.seconds ?? 4; this.look = 0; this.cede = !!o.drop; if (o.take) { this.carrying = null; this.held = null; this.lampe = false; } else { this.lampe = !!o.lanterne || (this.lampe && !!this.held); if (o.carrying) this.carrying = o.carrying; if (o.held) this.held = o.held; } }
  /** Où vont ses pattes pour que son bec, ou les bottines du manteau, tombent au bon endroit. */
  private but(at: Vec2, z: number, sens: 1 | -1): Vec3 {
    if (this.o.take) return this.o.lanterne ? { x: at.x - (this.o.sort ?? sens) * DEVANT, y: at.y - 1, z } : this.o.carrying === 'manteau' ? { x: at.x - sens * (this.manteau(at)?.flip ? I.couche : I.devant), y: at.y, z } : { x: at.x - sens * DEVANT, y: at.y - 1, z };
    return this.charge && this.o.drop ? { x: at.x - sens * I.devantLache, y: at.y - 2, z: z + SUSPENDU } : { ...at, z };
  }
  private manteau(at: Vec2) { return this.w.objects.find(q => q.model === 'manteau' && Math.hypot(q.pos.x - at.x, q.pos.y - at.y) < 6); }
  /** Il quitte sa place pour une autre, et se tourne d'abord s'il le faut. */
  private partirVers(at: Vec2, o: CrowOpts) {
    this.prendre(o); const sens = o.facing ?? (Math.abs(at.x - this.x) < 4 ? this.facing : at.x < this.x ? -1 : 1); this.tourner(sens, () => this.sauter(this.but(at, o.z ?? 0, sens)));
  }
  /** L'élan ramassé avant la poussée ; déjà en l'air, il n'en a pas besoin. */
  private elan(enVol: boolean) { const lent = this.charge; if (this.clip === 'prend_lanterne') return { t: -R.pousse / R.fps, pousse: R.pousse / R.fps, depart: 'emporte_lanterne' }; return { t: enVol ? 0 : lent ? -I.pousseCharge : -I.pousse, pousse: enVol ? I.pousse + 1 / 15 : lent ? I.pousseCharge : I.pousse, depart: lent ? (this.z > PERCHOIR ? 'takeoff_manteau' : 'emporte_manteau') : 'takeoff' }; }
  private sauter(but: Vec3, enVol = false) {
    const a = this.allure, lent = this.charge, e = this.elan(enVol), d = Math.abs(but.x - this.x), L = D[this.bat]!, plane = lent ? 0 : D.plane!, court = D[e.depart]! - e.pousse + (lent ? I.toucheCharge : I.touche), moyen = court + plane;
    if (this.retour) { // avec elle, il prend son temps : l'essor, des battements entiers s'il en faut, et la fin du film
      const dep = D[e.depart]! - e.pousse, veut = duree(a, d) * 1.06; let T = Infinity, saut = 0; for (const i of R.entrees) { const c = dep + (R.touche - i) / R.fps, q = c + Math.max(0, Math.ceil((veut - c) / L)) * L; if (q < T) { T = q; saut = i / R.fps; } }
      this.vol = { a: { ...a, vite: Math.max(1, d / (T - a.lance - a.frein / 3)) }, T, sens: this.facing, de: { x: this.x, y: this.y, z: this.z }, a_: but, ...e, arrivee: this.arrivee, saut, plane: 0 }; this.state = 'in'; this.geste = null; this.voler(0); return;
    }
    // un petit trajet ne se fait pas à pleine vitesse : le temps des gestes d'abord, l'allure ensuite
    let T = duree(a, d); if (T < moyen) T = lent || Math.hypot(d, but.z - this.z) > 60 ? moyen : court; const vite = T > duree(a, d) ? { ...a, vite: Math.max(1, d / Math.max(.3, T - a.lance - a.frein / 3)) } : a, reste = T - court;
    this.vol = { a: vite, T, plonge: this.o.vanish, sens: this.facing, de: { x: this.x, y: this.y, z: this.z }, a_: but, ...e, arrivee: this.arrivee, plane: reste < plane - 1e-6 ? 0 : reste - Math.floor((reste - plane) / L + 1e-6) * L }; this.state = 'in'; this.geste = null; this.voler(0); // l'image change dans le même instant que sa place et son sens
  }
  private partir(enVol = false) { this.vol = { a: this.allure, T: Infinity, sens: this.facing, de: { x: this.x, y: this.y, z: this.z }, a_: null, ...this.elan(enVol), arrivee: '', plane: 0 }; this.state = 'out'; this.geste = null; this.t = 0; this.voler(0); }
  private tourner(sens: 1 | -1, fin: () => void) { if (sens === this.facing || this.charge) fin(); else this.joue('turn', () => { this.facing = sens; fin(); }); }
  private joue(clip: string, fin?: () => void, faits: Geste['faits'] = [], de = 0) { this.geste = { clip, dur: D[clip]!, faits: faits.filter(f => f[0] >= de), fin }; this.montre(clip, de); }
  private montre(clip: string, phase: number) { this.clip = clip; this.phase = Math.max(0, phase); }

  update(dt: number) {
    if (this.chute) { const c = this.chute, la = this.w.object(c.o.uid), reste = D.tombe_manteau! - (c.t += dt); if (la && !this.fondu && reste < FONDU) this.fondu = { o: c.o, peint: false, k: 0 }; if (reste <= 0 || !la) { c.o.visible = true; this.chute = null; } }
    if (this.fondu && (this.fondu.k += dt / FONDU) >= 1) this.fondu = null;
    if (!this.alive) return; const avant = this.clip, p0 = this.phase; this.t += dt;
    if (this.vol) this.voler(dt); else if (this.geste) this.gestes(dt); else this.pose(dt);
    if (!this.alive) return; const L = D[this.clip] ?? 1, boucle = this.clip.startsWith('fly'); for (const a of AILES[this.clip] ?? []) { const p = boucle ? this.phase % L : this.phase, q = this.clip === avant ? (boucle ? p0 % L : p0) : -1; if (q < a && p >= a || (boucle && p < q && p >= a)) this.w.sfx('crow_wings', this, { gain: .35 }); }
    this.porte(dt);
  }

  // ───── en l'air ─────
  private voler(dt: number) {
    const v = this.vol!, w = this.w, t0 = v.t; v.t += dt; const t = v.t, u = Math.max(0, t), { a, de, a_: but, sens, T } = v, reste = Math.max(0, T - t);
    if (de && t0 < 0 && t >= 0) { w.sfx('crow_wings', this); if (!this.charge) w.burst('feather', { x: this.x, y: this.y, z: this.z + 6 }, 1); }
    const part = de && { x: de.x + sens * parti(a, u), z: de.z + (de.z > PERCHOIR ? a.plonge : a.monte)(u) }, vient = but && { x: but.x - sens * (v.plonge ? a.vite * reste : encore(a, reste)), z: but.z + (v.plonge ? (de ? (de.z - but.z) * reste / T : 60 * reste + 34 * reste * reste) : this.descente(a, but.z, reste)) };
    if (part && vient) { const k = smooth(clamp((u / T - .2) / .6, 0, 1)), q = clamp(Math.hypot(but.x - de.x, but.z - de.z) / 150, .3, 1); this.x = lerp(part.x, vient.x, k); this.z = lerp(de.z + (part.z - de.z) * q, but.z + (vient.z - but.z) * q, k); this.y = lerp(de.y, but.y, smooth(u / T)); }
    else if (part) { this.x = part.x; this.z = part.z; if (this.lampe) this.y = de.y + 70 * u * u / (u + .6); } // chargé d'elle, il s'en va vers nous, par le bas de l'image
    else if (vient) { this.x = vient.x; this.z = vient.z; this.y = but.y + 14 * smooth(clamp(reste / 1.6, 0, 1)); }
    // le clip : l'essor, des battements entiers, le plané, le freinage ; chacun commence là où finit l'autre
    const fin = v.depart ? D[v.depart]! - v.pousse : -Infinity, saut = v.saut ?? 0, arr = this.touche - saut, pose = but && !v.plonge ? T - arr : Infinity, plane = pose - v.plane, bat = this.bat, L = D[bat]!;
    if (de && t < Math.min(fin, pose)) this.montre(v.depart, t + v.pousse); else if (t >= pose) this.montre(v.arrivee, t - pose + saut); else if (t >= plane && v.plane) this.montre('plane', t - plane); else { const f = de ? t - fin + (v.depart === 'emporte_lanterne' ? L * .8 : 0) : (t - (Number.isFinite(plane) ? plane : T)) % L; this.montre(bat, f < 0 ? f + L : f); }
    if (but && t >= T) { this.arriver(but, pose); return; }
    if (!but && u > .5) { const c = w.cameraPos, m = 64; if (this.x < c.x - m || this.x > c.x + VIEW_W + m || this.y - this.z < c.y - 70 || u > 12) this.hors(); }
  }
  /** Sa hauteur au-dessus de l'arrivée. D'un perchoir bas il ne peut pas plonger si profond : ce qui pend au bec toucherait le sol. */
  private descente(a: Allure, z: number, reste: number) { if (z <= PERCHOIR) return a.sol(reste); const h = a.perchoir(reste); return h < 0 && this.lampe ? h * clamp((z - 18) / 35, 0, 1) : h; }
  private hors() { const s = this.suite; this.clear(); if (s) this.summon(s.at, s.o); }
  private arriver(but: Vec3, pose: number) {
    const v = this.vol!, o = this.o, w = this.w; this.vol = null; Object.assign(this, { x: but.x, y: but.y, z: but.z }); if (v.plonge) { this.hors(); return; }
    if (this.retour) { w.sfx('step_wood', this, { gain: .45, rate: 1.7 }); w.sfx('grip', this, { gain: .5, rate: 1.25, delay: .07 }); w.sfx('lantern_swing', this, { gain: .8, delay: .12 }); w.burst('dust', { x: this.x, y: this.y + 1, z: this.z }, 3); }
    this.state = 'sit'; this.t = 0; const phase = v.t - pose + (v.saut ?? 0);
    // le manteau se dépose en vol : les bottines touchent, le bec s'ouvre, et lui, soudain léger, remonte
    if (v.arrivee === 'depose_manteau') { this.geste = { clip: v.arrivee, dur: I.lacheCharge, faits: [], fin: () => this.lacheManteau() }; this.montre(v.arrivee, phase); return; }
    this.geste = { clip: v.arrivee, dur: D[v.arrivee]!, faits: [], fin: () => { if (o.take) { if (o.presse) this.saisir(); else this.joue('look', () => this.saisir()); } } }; this.montre(v.arrivee, phase);
  }

  // ───── posé ─────
  private gestes(dt: number) { const g = this.geste!, p = this.phase; this.phase += dt; if (g.clip === 'prend_manteau') { const q = bond(this.phase); this.x -= this.facing * (q - this.recul); this.recul = q; } for (const [a, f] of g.faits) if (p < a && this.phase >= a) f(); if (this.phase >= g.dur && this.geste === g) { const reste = this.phase - g.dur; this.geste = null; g.fin?.(); if (!this.geste && !this.vol && this.clip === g.clip) this.montre(this.repos, reste); } }
  private pose(dt: number) {
    const w = this.w, o = this.o, stare = o.stare; this.phase += dt; const image = Math.floor(this.phase * (this.charge ? 15 : 9)) % (this.charge ? 40 : 28), calme = this.charge ? image < 13 || image >= 28 : this.clip !== 'idle' || image < 5 || image >= 22;
    if (this.suite) { const s = this.suite; this.suite = null; this.summon(s.at, s.o); if (this.vol || this.geste) return; }
    if (this.cede && !this.charge && (this.carrying || this.held) && this.t > (typeof o.drop === 'number' ? o.drop : .55)) { this.cede = false; if (this.lampe) { this.joue('prend_lanterne', () => this.partir(), [[R.prise / R.fps, () => this.lacher()]]); return; } /* il la rend comme il l'a prise : haussé jusqu'à l'anneau, il ouvre le bec, et s'en va */ const net = !!this.held; this.joue(net ? 'croak' : 'drop', undefined, [[net ? I.ouvre : I.lache, () => this.lacher()]]); return; }
    // elle n'est pas à lui : il ne s'enfuit pas, il attend qu'on vienne, et il la tend
    if (this.retour) { const i = this.phase * R.fps % R.garde; if (this.clip === 'offre_lanterne') return; if (this.clip !== 'garde_lanterne') this.montre('garde_lanterne', 0); if (this.donne && (i < 10 || i > 21)) { w.sfx('lantern_swing', this, { gain: .7, rate: 1.1, delay: .3 }); this.joue('tend_lanterne', () => this.montre('offre_lanterne', 0)); } return; }
    // il ne se laisse pas approcher : il part à l'opposé, et s'il faut se retourner il s'y prend plus tôt
    const p = w.player, dx = this.x - p.pos.x, d = Math.hypot(p.pos.y - this.y, dx), loin: 1 | -1 = dx < 0 ? -1 : 1, pres = !p.frozen && this.z < 60 && !this.charge && d < (loin === this.facing ? 34 : 48);
    if (pres) { this.tourner(loin, () => this.partir()); return; }
    if (this.t > this.stay && calme) { this.partir(); return; }
    if (this.charge) { if (this.clip !== this.repos) this.montre(this.repos, 0); return; }
    if (stare) { const s: 1 | -1 = stare.x < this.x ? -1 : 1; if (s !== this.facing) this.tourner(s, () => {}); else if (this.clip !== 'idle') this.montre('idle', 0); return; }
    // de temps en temps il tourne la tête et nous regarde, sans bouger, un peu trop longtemps ; pas avec une chose au bec, elle lui passerait au travers du corps
    if (this.clip === 'stare') { if (this.phase >= D.stare!) { this.look = 0; this.montre('idle', 0); } return; }
    if (this.clip !== 'idle') this.montre('idle', 0); if (!this.held && (this.look += dt) > 1.6 && calme && w.rand.chance(dt * .6)) this.joue('look', () => this.montre('stare', 0));
  }
  /** Le bec descend, se ferme dessus : à cet instant, et pas avant, la chose quitte le sol. */
  private saisir() {
    if (this.o.lanterne && this.o.sort && this.facing !== this.o.sort) { this.tourner(this.o.sort, () => this.saisir()); return; } // il la prend en regardant déjà par où il repart
    const o = this.o, w = this.w, prise = () => { o.take!('prise'); this.carrying = o.carrying ?? null; this.held = o.held ?? null; this.lampe = !!o.lanterne; }; if (o.lanterne) { this.joue('prend_lanterne', () => { const s = this.suite; this.suite = null; if (s) this.partirVers(s.at, s.o); else this.partir(); }, [[R.prise / R.fps, prise]]); return; }
    if (o.carrying !== 'manteau') { this.joue('pince', undefined, [[I.pince, prise], ...(o.presse ? [[I.pince + .22, () => { const s = this.suite; if (s) { this.suite = null; this.geste = null; this.partirVers(s.at, s.o); } }] as [number, () => void]] : [])]); return; }
    const f = this.facing, m = this.manteau({ x: this.x + f * I.devant, y: this.y }) ?? this.manteau({ x: this.x + f * I.couche, y: this.y }); if (!m) { this.stay = 0; return; } // on l'a pris avant lui
    const tirer = () => {
      const couche = m.flip !== 0, x = this.x; m.yaw = 0; m.visible = false; this.tire = m.uid; this.fondu = { o: { ...m }, peint: true, k: 0 }; this.recul = couche ? I.recul : 0; // son ombre reste, l'image peinte prend sa place
      o.take!('mord'); this.joue('prend_manteau', () => { this.recul = 0; const s = this.suite; this.suite = null; if (s) this.partirVers(s.at, s.o); else this.partir(); }, // on lui a dit par où sortir : il y va, chargé
         [[I.mord, () => w.sfx('cape', this, { gain: .3, rate: 1.2 })], [I.cede - .27, () => { w.sfx('cape', this, { gain: .5, rate: .9 }); o.take!('cede'); }], [I.tombe, () => { if (!couche) { m.pos = { ...m.pos, x: x + f * (I.couche - I.recul) }; m.flip = 2; m.yaw = 4; } w.sfx('item_drop', m.pos, { of: 'manteau', on: w.floorAt(m.pos.x, m.pos.y) }); w.burst('dust', { ...m.pos, z: m.pos.z + 1 }, 6); }], [I.prise, () => { this.tire = undefined; w.removeObject(m.uid); prise(); w.sfx('cape', this, { gain: .6, rate: .85 }); }]], couche ? I.tombe + .01 : 0);
    };
    // de biais, il ne trouve pas la manche : il attrape l'ourlet et le fait pivoter sur ses bottines
    const de = m.yaw & 15, tour = de > 8 ? 16 - de : -de; if (!de || m.flip) { tirer(); return; } const faits: Geste['faits'] = []; for (let i = 1, n = Math.abs(tour); i <= n; i++) faits.push([I.pince + .5 * i / n, () => { m.yaw = (de + Math.sign(tour) * i) & 15; }]); this.joue('pince', tirer, faits);
  }
  private lacher() {
    const o = this.o, id = this.carrying, w = this.w, h = this.charge ? null : this.tenu[0]; if (id && h) { const z = Math.max(0, this.z), haut = (h.z ?? 0) - z; const pose = w.addObject(id, { x: Math.round(h.x), y: Math.round(h.y), z }, CHARGES[id]?.yaw ?? 0, CHARGES[id]?.flip ?? 0); if (haut > 0) w.drop(pose, haut); }
    this.carrying = null; this.held = null; this.lampe = false; o.onDrop?.(this.bec);
  }
  private lacheManteau() {
    const w = this.w, o = this.o, f = this.facing, at = { x: this.x + f * I.devantLache, y: this.y + 2, z: this.z - SUSPENDU }, m = w.addObject('manteau', at); m.visible = false; this.chute = { o: m, x: at.x, y: this.y, z: at.z, facing: f, t: 0 }; this.carrying = null; this.cede = false; o.onDrop?.({ ...at });
    w.sfx('item_put', at, { of: 'manteau', on: w.floorAt(at.x, at.y) }); w.burst('dust', { ...at, z: at.z + 1 }, 4); this.o = { ...o, drop: false }; if (o.then) this.sauter(o.then, true); else this.partir(true);
  }

  // ───── au bec ─────
  /** L'image montrée en ce moment : la même pour le dessin et pour ce qui y pend. */
  get image(): CharFrame | null { const c = this.w.chars?.corbeau[`${this.clip}_${this.facing === 1 ? 'e' : 'w'}`], n = c?.frames.length; if (!c || !n) return null; const i = Math.floor(this.phase * c.fps + 1e-4); return c.frames[c.loop ? i % n : Math.min(n - 1, i)]!; }
  /** Où se pose l'image : sous ses pattes, sauf pendant le petit saut en arrière, qu'elle montre elle-même. */
  get ancre() { return this.x + this.facing * this.recul; }
  /** 1, on le voit ; il passe le bord d'un trou noir, et le noir le prend. */
  get voile() { const v = this.vol; return v?.plonge && v.a_ ? clamp((v.T - v.t) / .14, 0, 1) : 1; }
  /** La pointe du bec, au pixel où elle est peinte ; `y` un cran devant lui, pour passer par-dessus. */
  get bec(): Vec3 { const h = this.image?.hand ?? { ...BEC, x: BEC.x * this.facing }; return { x: Math.round(this.ancre) + Math.round(h.x), y: Math.round(this.y) + 1, z: Math.round(this.z) + Math.round(h.z - h.y) + 1 }; }
  /** Son ombre au sol, sous lui : elle se resserre quand il descend, et disparaît quand il se pose ailleurs que par terre. */
  get ombre(): { x: number; y: number; k: number } | null {
    const v = this.vol, haut = v ? Math.max(v.a_ ? clamp((v.a_.z - 3) / 6, 0, 1) * (1 - clamp((v.T - v.t) / .4, 0, 1)) : 0, v.de ? clamp((v.de.z - 3) / 6, 0, 1) * (1 - clamp(v.t / .4, 0, 1)) : 0) : clamp((this.z - 3) / 6, 0, 1), k = (1 - Math.max(0, this.z) / 60) * (1 - haut); return k > .06 ? { x: Math.round(this.x), y: Math.round(this.y), k } : null;
  }
  private porte(dt: number) {
    const b = this.bec; if (this.held) { const l = this.held(b, dt); this.tenu = l ? (Array.isArray(l) ? l : [l]) : []; return; }
    const id = this.carrying; if (!id || this.charge) { this.tenu = []; this.balance = new Balance(); return; }
    const f = pendu(this.w.models[id], this.facing, this.balance.step(this.x, dt)); this.tenu = f ? [{ frame: f.frame, x: b.x - f.x, y: b.y, z: Math.max(0, b.z - f.z) }] : []; // plus haute que lui, elle touche terre la première et il se pose derrière
  }
}
