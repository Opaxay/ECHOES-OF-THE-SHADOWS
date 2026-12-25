/** Ceux de la route qu'on peut appeler : leur corps (une image), leur ombre (une marionnette couchée au sol), et l'abri qu'elle fait. Rien ici ne sait à quoi ils servent : voir route.ts. */
import type { DrawSprite, Frame, Puppet, PuppetKind, Vec2 } from '../core/types';
import { setAnim } from '../puppets/index';
import type { Appel, Marcheur, World } from './api';
import { ALLONGE, couche, type Foyer, ombre } from './plaine';
import { BATTANT } from './route.room';
import { type Chose, corps, type Decoupe, decouper, enMarche, naitre, profil, vierge } from './plaine.corps';

const borne = (v: number, a = 0, b = 1) => Math.max(a, Math.min(b, v)), lisse = (k: number) => k * k * (3 - 2 * k);
/** Images par seconde d'un corps qui bouge ; et la boucle de celui qui attend, s. */
const CADENCE = 10, REPOS = 4.8;

export interface VivantDef {
  id: string; at: Vec2; foyer: Foyer; call: Appel; f?: number; kind?: PuppetKind; taille?: number; chose?: Chose; u?: number; v?: number;
  /** ce qu'il fait une fois retourné : le geste de chez lui (nom, durée), puis il regarde */ geste?: readonly [string, number]; /** ... ou bien il s'assied */ assis?: boolean;
  hold?: number; reach?: number; tourne?: number; onTurn?(): void; onMiss?(): void;
}
export class Vivant {
  readonly m: Marcheur; readonly sprite: DrawSprite; readonly puppet: Puppet; readonly h: number; at: Vec2;
  private dos: Decoupe; private profil: ReturnType<typeof profil>; private vues = new Map<string, Frame>(); private depuis = 0; private assis = 0; private refus = 0; private de: Vec2[]; private modele: Puppet; /** où il regarde, une fois retourné */ cap: 1 | -1 = 1;
  constructor(private w: World, readonly def: VivantDef, private abris: Vec2[][]) {
    const kind = def.kind ?? 'voisin', s = (def.taille ?? 1) * 1.25; this.at = { ...def.at }; this.modele = naitre(kind, def.f ?? 0, s, kind === 'voisin' ? 'ecoute' : 'debout');
    const d = decouper(this.modele); this.dos = kind === 'voisin' ? enMarche(d, { talon: (def.f ?? 0) % 2 ? 1 : -1 }) : d; this.h = d.h; this.profil = profil(d); this.de = []; abris.push(this.de);
    this.sprite = { frame: this.vue(0), x: this.at.x, y: this.at.y }; w.extraSprites.push(this.sprite);
    this.puppet = w.puppet(def.id, { kind, x: this.at.x, screenId: '', scale: s, facing: 1, anim: this.modele.anim, eyes: 0, alpha: .82, forme: def.f ?? 0, floor: { y: this.at.y, dx: 0, dy: 1 } });
    this.m = w.marcheur({ id: def.id, at: this.at, call: def.call, reach: def.reach ?? 130, turn: def.tourne ?? 1.2, hold: def.hold ?? 12, onTurn: () => { this.refus = 0; def.onTurn?.(); }, onMiss: () => { if (this.refus <= 0) { this.refus = 1; def.onMiss?.(); } } });
    this.update(0);
  }
  /** quelqu'un croit à cette ombre : son bord s'allume */ cru = false;
  get face() { return this.m.facing; }
  /** 0 debout .. 1 assis */ get bas() { return this.assis; }
  /** jusqu'où va son ombre, px au sud de ses pieds */ get portee() { return this.h * ALLONGE * this.long; }
  private get long() { return (1 - .62 * lisse(this.assis)) * (1 - .3 * Math.sin(Math.PI * borne(this.refus)) ** .6); }

  /** L'image de ce corps à cet instant : de dos avec sa chose, de tranche, puis de face avec ses yeux. */
  private vue(k: number): Frame {
    const c = this.def, d = c.kind === undefined, serre = Math.max(.24, Math.round(Math.abs(Math.cos(Math.PI * k)) * 6) / 6), bas = Math.round(lisse(this.assis) * this.h * .52), t = this.modele.anim === 'ecoute' ? this.modele.animTime % REPOS : this.modele.animTime, n = k < .5 ? 0 : Math.floor(t * CADENCE), baisse = this.refus > 0 ? Math.round(5 * Math.sin(Math.PI * borne(this.refus)) ** .6) : 0;
    const cle = `${k < .5}|${serre}|${bas}|${k < .5 ? '' : this.modele.anim + this.cap}|${n}|${baisse}`; let f = this.vues.get(cle); if (f) return f;
    if (!d) { const q = decouper({ ...this.modele, facing: k < .5 ? 1 : this.cap, eyes: borne((k - .5) * 3) }, serre), porte = this.modele.anim === 'debout' || this.modele.anim === 'marche'; f = corps(q, porte ? { chose: c.chose!, u: (c.u ?? 0) * serre * (k < .5 ? 1 : this.cap), v: c.v! } : {}); }
    else if (k < .5) f = corps(serre < 1 ? etroit(this.dos, serre) : this.dos, { ...(c.chose && { chose: c.chose }), u: (c.u ?? 0) * serre, v: (c.v ?? 0) - baisse, bas: baisse });
    else f = corps(decouper({ ...this.modele, eyes: borne((k - .5) * 3) }, serre), bas > 4 ? { chose: 'assise', u: 0, v: Math.min(5, bas / 4), bas } : {});
    if (this.vues.size > 160) this.vues.clear(); this.vues.set(cle, f); return f;
  }
  update(dt: number) {
    const k = this.m.turned, p = this.puppet, d = this.def; if (this.refus > 0) this.refus -= dt / 2.4;
    if (k >= .5) { if (this.depuis === 0 && d.geste) this.joue(d.geste[0]); this.depuis += dt; this.modele.animTime += dt; if (d.geste && this.modele.anim === d.geste[0] && this.depuis > d.geste[1]) this.joue(d.kind ? 'debout' : 'ecoute'); }
    else if (this.depuis) { this.depuis = 0; this.joue(d.kind ? 'debout' : 'ecoute'); }
    if (d.assis) this.assis = borne(this.assis + (k > .7 ? dt : -dt) / .9);
    this.m.at = this.at; this.sprite.x = this.at.x; this.sprite.y = this.at.y; this.sprite.frame = this.vue(k);
    p.x = this.at.x; p.facing = k < .5 ? 1 : this.cap; p.echo = this.cru; const o = couche(d.foyer, this.at.x, this.at.y, this.h * this.long); p.floor = { y: this.at.y + 1, dx: o.x, dy: o.y };
    this.de.splice(0, this.de.length, ...ombre(d.foyer, this.at.x, this.at.y, this.h * this.long, this.profil));
  }
  /** Son corps et son ombre font le même geste. */
  joue(anim: string) { setAnim(this.modele, anim, { fondu: 0 }); setAnim(this.puppet, anim); }
}
/** Une découpe vue de tranche. */
function etroit(d: Decoupe, k: number): Decoupe {
  const g = Math.max(1, Math.ceil(d.ax * k)), w = g + Math.max(1, Math.ceil((d.w - d.ax) * k)), o = vierge(w, d.h, g); for (let y = 0; y < d.h; y++) for (let x = 0; x < w; x++) { const X = Math.floor(d.ax + (x + .5 - g) / k); if (X >= 0 && X < d.w && d.noir[y * d.w + X]) o.noir[y * w + x] = 1; } return o;
}

// ───────────────────────── LES PORTES ─────────────────────────
const PEINTURES = [[[34, 52, 74], [58, 88, 108], [92, 128, 138]], [[86, 30, 34], [138, 50, 44], [178, 82, 58]], [[60, 56, 30], [102, 98, 50], [146, 140, 80]]] as const;
/** Un battant de chez lui, porté sur le dos : `w` large vu sous cet angle, un heurtoir de laiton. */
export function battant(i: number, w: number): Frame {
  const { w: W, h: H } = BATTANT[i]!, L = Math.max(3, w), px = () => ({ w: L, h: H, data: new Uint8ClampedArray(L * H * 4) }), s = { albedo: px(), geo: px(), mat: px() }, c = PEINTURES[i]!, laiton = [232, 176, 84] as const, fer = [40, 34, 50] as const;
  const cintre = i === 1 ? (u: number) => 9 * (1 - Math.sqrt(Math.max(0, 1 - ((u - W / 2) / (W / 2)) ** 2))) : () => 0;
  for (let x = 0; x < L; x++) {
    const u = (x + .5) / L * W, haut = Math.round(cintre(u)); for (let y = haut; y < H; y++) {
      const o = (y * L + x) * 4, bord = u < 2 || u > W - 2 || y < haut + 2 || y > H - 3, joint = Math.abs(u % 7 - .5) < .6, use = Math.sin(u * 2.1 + i * 3) * Math.sin(y * .37 + u * .6 + i * 2) > .5 || y > H - 8 - 4 * Math.sin(u * .8 + i);
      // la bleue a deux traverses de fer ; la rouge, cintrée, un judas grillé ; la verte, une chatière et ses panneaux
      const barre = i === 0 && (Math.abs(y - H * .18) < 2 || Math.abs(y - H * .84) < 2) && u < W * .8, judas = i === 1 && Math.abs(u - W / 2) < 5 && Math.abs(y - 13) < 4, chat = i === 2 && Math.hypot((u - W / 2) / 5, Math.min(0, y - H + 7) / 6) < 1 && y > H - 13, moulure = i === 2 && y < H * .72 && (Math.abs(Math.abs(u - W / 2) - 9) < .7 && Math.abs(y - H * .36) < 13 || Math.abs(u - W / 2) < 9.5 && Math.abs(Math.abs(y - H * .36) - 13) < .7);
      const d = Math.hypot(u - W / 2, y - H * .52), anneau = d < 4.6 && d > 2.8, tete = Math.hypot(u - W / 2, y - H * .52 + 4.5) < 1.9, serrure = Math.abs(u - W + 5) < 1.2 && Math.abs(y - H * .6) < 2.6;
      let q: readonly number[] = bord ? c[0] : joint && i < 2 ? c[0].map(v => v * .7) : use ? c[1].map((v, k) => v * .72 + [44, 26, 16][k]!) : (y + i * 5) % 19 < 2 ? c[2] : c[1]; if (moulure) q = c[2]; if (barre) q = fer; if (judas) q = Math.floor(u) % 3 ? [14, 8, 18] : fer; if (chat || serrure) q = [14, 8, 18]; if (anneau || tete) q = laiton;
      s.albedo.data.set([q[0]!, q[1]!, q[2]!, 255], o); s.geo.data.set([128, anneau || tete ? 200 : 134, H - y, 255], o); s.mat.data.set([anneau || tete ? 90 : 14, 0, 0, 255], o);
      if (y === haut) { s.albedo.data.set([255, 190, 96, 255], o); s.mat.data[o] = 150; } // à contre-jour, le bord du haut prend feu
    }
  }
  return { surface: s, ax: L >> 1, ay: H };
}
/** Quelqu'un de l'étage : il porte sa porte. Quand il se retourne, elle tourne sur son gond, et il reste derrière elle, à nous regarder passer. */
export class Porteur {
  readonly v: Vivant; readonly sprite: DrawSprite; private vues = new Map<number, Frame>(); private x: number; k = 0; private get b() { return BATTANT[this.i]!; }
  constructor(private w: World, readonly i: number, at: Vec2, f: number, foyer: Foyer, abris: Vec2[][], onTurn: () => void) {
    this.x = at.x; this.v = new Vivant(w, { id: 'porteur' + i, at, foyer, call: 'knock', f, taille: 1.06, hold: 0, reach: 19, tourne: 1.5, onTurn }, abris); this.sprite = { frame: this.vue(this.b.w), x: at.x, y: at.y + 1, z: this.b.z }; w.extraSprites.push(this.sprite); this.pose();
  }
  get ouvert() { return this.k > .9; }
  private vue(w: number) { let f = this.vues.get(w); if (!f) this.vues.set(w, f = battant(this.i, w)); return f; }
  private pose() {
    const l = Math.max(4, Math.round(this.b.w * Math.cos(this.k * Math.PI / 2))), g = this.x - this.b.w / 2, y = this.v.at.y; this.sprite.frame = this.vue(l); this.sprite.x = g + (l >> 1);
    this.w.setBlock('porte' + this.i, { kind: 'box', x0: g - .5, x1: g + l + .5, y0: y - 3, y1: y + 1, z0: 0, z1: this.b.z + this.b.h }, this.k < .8);
  }
  update(dt: number) { this.k = lisse(borne(this.v.m.turned)); this.v.at.x = this.x - 13 * this.k; this.v.update(dt); this.pose(); }
}
/** Un petit papillon de nuit, deux images. */
export const PHALENE: readonly Frame[] = [['bb.....bb', 'bBb...bBb', '.bBb.bBb.', '..bnnnb..', '.bB.n.Bb.', '.b..n..b.'], ['.........', '....n....', '..bbnbb..', '..bBnBb..', '...bnb...', '....n....']].map(l => {
  const w = 9, h = 6, px = () => ({ w, h, data: new Uint8ClampedArray(w * h * 4) }), s = { albedo: px(), geo: px(), mat: px() }, T: Record<string, readonly number[]> = { b: [78, 60, 92], B: [140, 112, 140], n: [30, 20, 40] };
  l.forEach((r, y) => { for (let x = 0; x < w; x++) { const c = T[r[x]!]; if (!c) continue; const o = (y * w + x) * 4; s.albedo.data.set([...c, 255], o); s.geo.data.set([128, 220, h - y, 255], o); s.mat.data.set([20, 0, 0, 255], o); } }); return { surface: s, ax: 4, ay: h };
});

/** Le bord d'une ombre peinte, quand on y croit : deux fils turquoise qui frémissent. Trois images qui tournent. */
export const lisiere = (w: number, h: number): Frame[] => [0, 1, 2].map(g => {
  const px = () => ({ w, h, data: new Uint8ClampedArray(w * h * 4) }), s = { albedo: px(), geo: px(), mat: px() }; for (let y = 0; y < h; y++) for (const c of [0, 1]) {
    const n = Math.sin(y * .7 + g * 2.1 + c * 1.7) + Math.sin(y * .23 - g * 1.3 + c), x = c ? w - 1 - (n > 1.1 ? 1 : 0) : n < -1.1 ? 1 : 0; if (n > 1.55) continue; const o = (y * w + x) * 4; s.albedo.data.set(n > .4 ? [150, 236, 242, 255] : [64, 160, 196, 255], o); s.geo.data.set([128, 250, 1, 255], o); s.mat.data.set([210, 0, 0, 255], o);
  } return { surface: s, ax: w >> 1, ay: 0 };
});
