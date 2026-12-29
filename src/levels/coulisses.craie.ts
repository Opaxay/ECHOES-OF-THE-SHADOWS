/**
 * LES DEUX CHAPEAUX DE CRAIE. Au mur, le grand et le petit ; au sol, une croix pour chacun, et le rond de la lampe entre les deux.
 * Une flamme basse sur le rond : sur la petite croix, l'ombre du petit se coiffe du petit chapeau ; sur la grande, plus près de la flamme, elle a grandi, et c'est le grand qui lui va.
 * Assis, comme on le trouve, il est trop bas pour le petit chapeau : il faut l'avoir pris et remis debout.
 * Rien ici n'est obligatoire : on y apprend, en jouant, que plus près veut dire plus grand.
 */
import type { DrawSprite, Frame, PlacedObject, Puppet } from '../core/types';
import type { Script, World } from './api';
import { COULISSES_GEO as G } from './coulisses.room';
import { joue, pendant } from './seuil.echos';
import { remonter } from '../world/remonte';

const N = G.nord, borne = (v: number, a = 0, b = 1) => Math.max(a, Math.min(b, v));

/** Le trait de craie, à l'échelle 1, depuis le milieu du bord : 0 rien, 1 le feutre, 2 le ruban, 3 la plume. Le peintre et la lueur lisent le même. */
export function trait(x: number, z: number): 0 | 1 | 2 | 3 {
  const bord = -1.6 + .011 * x * x; if (x > -14 && x < 12.5 && Math.abs(z - bord) < 1.7 - Math.abs(x) * .055) return 1;
  if (z > .9 && z < 9.6 - .05 * (x + 1.5) ** 2 && x > -7.4 + z * .16 && x < 4.6 - z * .12) return z < 2.6 ? 2 : 1;
  for (let i = 0; i <= 24; i++) { const t = i / 24, a = 2.5 - 3.5 * t, r = .7 + 2.5 * Math.sin(Math.PI * Math.min(1, .1 + .86 * t)); if (Math.hypot(x - 9.5 - 8.4 * Math.cos(a), z - 8 - 8.4 * Math.sin(a)) < r) return 3; } return 0;
}
/** Le même chapeau, qui luit : son contour seul, pour qu'il se lise par-dessus l'ombre qui le remplit. */
function lueur(c: { x: number; z: number; e: number }): DrawSprite {
  const e = c.e, w = Math.ceil(34 * e) + 4, h = Math.ceil(24 * e) + 4, ax = Math.ceil(15 * e) + 1, bas = Math.ceil(3 * e) + 1, px = () => ({ w, h, data: new Uint8ClampedArray(w * h * 4) }), s: Frame['surface'] = { albedo: px(), geo: px(), mat: px() }, la = (x: number, z: number) => trait((x - ax) / e, (z - bas) / e);
  for (let z = 0; z < h; z++) for (let x = 0; x < w; x++) {
    const f = la(x, z); if (!f) continue; const v = [la(x + 1, z), la(x - 1, z), la(x, z + 1), la(x, z - 1)], bord = v.some(q => !q) || f === 3 && v.some(q => q === 1 || q === 2); if (!bord && f !== 2) continue;
    const i = ((h - 1 - z) * w + x) * 4; s.albedo.data.set([255, 226, 164, 255], i); s.geo.data.set([128, 128, c.z - bas + z, 255], i); s.mat.data.set([210, 0, 0, 255], i);
  }
  return { frame: { surface: s, ax, ay: h - 1 }, x: c.x, y: N + 1, z: c.z - bas, alpha: 0 };
}

/** Le pantin : son chapeau, à tant de px du sol. */
const COIFFE = 51;
/** `k` : ce que l'ombre a grandi quand le chapeau lui va. Ce qu'on pardonne : px, px, part de la taille. */
const PLACES = [{ ...G.chapeaux.petit, dx: 9, dz: 9, dk: .17 }, { ...G.chapeaux.grand, dx: 13, dz: 12, dk: .19 }] as const;
/** s sans bouger pour qu'il soit coiffé ; s avant que la même chose ne réponde encore ; ce qui reste de lueur à celui qui a servi ; et notre ombre d'enfant, à la taille du grand chapeau */
const TIENT = .55, REPOS = 1.5, ACQUIS = .3, GRAND = 3.1;

export class Craies {
  private lueurs = PLACES.map(lueur); private tenu = [0, 0]; /** déjà coiffé : il faut en repartir pour que ça réponde encore */ private mis = [false, false]; private repos = 0; private eclat = [0, 0]; private ombre: Puppet | null = null;
  /** `fait` : combien de fois chacun a servi, gardé avec la partie */
  constructor(private w: World, private lampe: string, private fait: (i: number, v?: number) => number, private tinter: (gain: number) => void) { w.extraSprites.push(...this.lueurs); }
  /** Où tombe le chapeau de son ombre, et de combien il a grandi. */
  private coiffes(o: PlacedObject) {
    if (o.flip !== 0 || Math.min(o.yaw % 8, 8 - o.yaw % 8) > 2 || o.pos.z > 2) return [];
    return this.w.allLights().filter(l => (l.id === 'lanterne' || l.id === this.lampe) && l.intensity > .3 && l.pos.y > o.pos.y + 8 && this.w.shadowRect(o, l.id, 'lattes')).map(l => { const k = (l.pos.y - N) / (l.pos.y - o.pos.y); return { k, x: l.pos.x + (o.pos.x - l.pos.x) * k, z: l.pos.z + (COIFFE - l.pos.z) * k }; });
  }
  update(dt: number, present: number) {
    const w = this.w, pose = w.objects.find(q => q.model === 'mannequin' && q.castsShadow) ?? null, o = w.held?.model === 'mannequin' ? w.held : pose, l = o && !w.inEcho ? this.coiffes(o) : []; this.repos = Math.max(0, this.repos - dt);
    PLACES.forEach((c, i) => {
      const loin = Math.min(9, ...l.map(q => Math.max(Math.abs(q.x - c.x) / c.dx, Math.abs(q.z - c.z) / c.dz, Math.abs(q.k / c.k - 1) / c.dk))), va = loin <= 1;
      // presque : la craie s'éclaire à mesure qu'il s'en approche
      const vise = Math.max(this.ombre ? 0 : .75 * borne((3 - loin) / 2), this.fait(i) ? ACQUIS : 0, this.eclat[i]!), s = this.lueurs[i]!; this.eclat[i] = Math.max(0, this.eclat[i]! - dt / 2.4); s.alpha = borne((s.alpha ?? 0) + borne(vise * present - (s.alpha ?? 0), -dt * 1.4, dt * 3));
      this.tenu[i] = va && o === pose ? this.tenu[i]! + dt : 0; if (loin > 1.5 && !w.inEcho && present >= 1) this.mis[i] = false; // un souvenir passe, il n'a pas bougé pour autant
      if (this.tenu[i]! > TIENT && !this.mis[i] && !this.repos && !this.ombre) { this.mis[i] = true; this.repos = REPOS; this.coiffer(i, o!); }
    });
  }
  private coiffer(i: number, o: PlacedObject) {
    const w = this.w, c = PLACES[i]!, n = this.fait(i); this.fait(i, n + 1); this.eclat[i] = 1; w.audio.sfx('belief_lock', { x: c.x, y: N, gain: .5, rate: i ? .92 : 1.24 }); this.tinter(i ? .8 : .6); w.burst('dust', { x: c.x, y: N + 3, z: c.z }, 5); if (i) w.run(this.grand(o, n > 0));
  }
  /** Le grand chapeau lui va. L'ombre du petit s'étire jusqu'au sol, ouvre grand les bras, comme quelqu'un qu'on connaît, et rit d'être si haute ; puis ce n'est plus que l'ombre d'un bout de bois. */
  private *grand(o: PlacedObject, court: boolean): Script {
    const w = this.w, la = () => !w.inEcho && w.objects.includes(o), e = this.ombre = w.puppet('grandi', { kind: 'enfant', forme: 1, x: PLACES[1].x, screenId: 'lattes', facing: -1, scale: GRAND, anim: 'debout', alpha: 0, coule: true });
    const temps = function* (s: number): Script { for (let t = 0; t < s && la(); t += 1 / 60) yield 0; };
    try {
      o.auSol = true; yield* pendant(.3, k => { e.alpha = k; }); yield* temps(.35); if (la()) joue(e, 'bras_ouverts'); yield* temps(.7); if (la()) w.audio.sfx('child_laugh', { x: e.x, y: N, gain: .55 }); yield* temps(court ? 1 : 2.6); const a = e.alpha; yield* pendant(la() ? .5 : .2, k => { e.alpha = a * (1 - k); });
    } finally { w.removePuppet('grandi'); this.ombre = null; if (la()) w.run(remonter([o], .6, 1, 140)); else o.auSol = false; this.repos = REPOS; }
  }
}
