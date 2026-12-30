/**
 * CE QUI EST PRESQUE JUSTE, AU LAVOIR. Ceux des draps attendent une chose précise, mais ils répondent à tout ce qu'on leur tend :
 * la tête suit l'ombre, le souffle se presse à mesure qu'elle approche, la main sort et la touche. Si ce n'est pas ce qu'ils attendent, elle se referme sur rien et retombe.
 * On n'apprend donc jamais ce qu'ils veulent, seulement qu'on est au bon endroit, et que ce n'est pas encore cela.
 */
import type { PlacedObject, Puppet, Rect, Vec2 } from '../core/types';
import type { World } from './api';

/** px : d'où ils la sentent venir, et d'où la main la touche */
const SENT = 78, TOUCHE = 7;
/** Le geste vers une ombre vide, s : la main monte, tient, retombe ; puis il s'en détourne un peu avant de regarder encore. */
const GESTE = { monte: 3.3, lache: 4.2 } as const;
/** ce que l'ombre a de petit ou de démesuré ne compte pas : il faut qu'on puisse y voir quelque chose, px */
const TAILLE = { min: 9, max: 150 };

/** L'ombre qu'un gisant a sous les yeux. `k` : 0 au loin, 1 sous sa main. */
export interface Offre { k: number; x: number; z: number; rect: Rect; cle: string; posee: boolean }
interface Etat { t: number; phase: 'rien' | 'tend' | 'lache'; /** celles qu'il a déjà touchées pour rien */ vains: Set<string>; vu: string; calme: number; souffle: number; k: number }
const lointain = (a: Vec2, r: Rect) => Math.hypot(Math.max(r.x - a.x, 0, a.x - r.x - r.w), Math.max(r.y - a.y, 0, a.y - r.y - r.h));

export class Offres {
  /** 0..1 : la plus proche de toutes, pour ceux qui n'ont qu'à savoir qu'il se passe quelque chose */ pres = 0;
  private etats = new Map<string, Etat>(); private vues = new Map<string, Offre | null>(); private lu = 0;
  constructor(private w: World, private choses: readonly string[], private ecran: (id: string) => { y: number; x0: number; x1: number; z1: number }) {}

  /** Où l'ombre de chaque objet tombe sur leur drap, dix fois par seconde : la plus proche de leur main. */
  private lire(p: Puppet, vains?: ReadonlySet<string>): Offre | null {
    const w = this.w, s = this.ecran(p.screenId), a = { x: p.x + p.facing * 3, y: p.z + 14 }, main = w.held ?? w.aimed; let best: Offre | null = null, prix = .02;
    const choses: PlacedObject[] = w.objects.filter(o => o.castsShadow && this.choses.includes(o.model)); if (main) choses.push(w.aimedShown ? { ...main, pos: { ...main.pos, ...w.aimedShown } } : main);
    for (const l of w.allLights()) {
      if (!l.castsShadow || l.intensity < .3 || l.pos.y < s.y + 6 || Math.hypot(l.pos.y - s.y, Math.max(0, s.x0 - l.pos.x, l.pos.x - s.x1)) > l.radius) continue;
      for (const o of choses) {
        const q = w.shadowRect(o, l.id, p.screenId); if (!q) continue; const x0 = Math.max(q.x, s.x0), x1 = Math.min(q.x + q.w, s.x1), z1 = Math.min(q.y + q.h, s.z1); if (x1 - x0 < TAILLE.min || z1 - q.y < TAILLE.min || q.h > TAILLE.max || z1 < p.z + 6) continue;
        const rect = { x: x0, y: q.y, w: x1 - x0, h: z1 - q.y }, d = lointain(a, rect), k = d <= TOUCHE ? 1 : Math.max(0, 1 - (d - TOUCHE) / SENT);
        // la même chose, sous la même lampe : une lampe qu'on tient bouge sans cesse, elle ne compte pour nouvelle qu'à quelques pas de là
        const pas = l.id === 'lanterne' && w.lantern.carried ? 60 : 8, cle = `${o.model}${o.flip}${o.yaw}|${Math.round(o.pos.x / 5)},${Math.round(o.pos.y / 5)}|${l.id}${Math.round(l.pos.x / pas)},${Math.round(l.pos.y / pas)}`, note = k - (vains?.has(cle) ? .6 : 0);
        if (note > prix) { prix = note; best = { k, x: x0 + (x1 - x0) / 2, z: rect.y + rect.h * .6, rect, cle, posee: o !== main && o.uid !== main?.uid }; }
      }
    }
    return best;
  }
  offre(id: string) { return this.vues.get(id) ?? null; }

  /**
   * Un gisant et ce qu'on lui montre ; rend vrai si c'est lui qui mène son corps cet instant. `attendu` : l'ombre est de celles qu'il cherche, mal faite encore ; il tend la main et ne la rend pas.
   * Rien ne se répète : la même ombre, à la même place, ne le trompe qu'une fois.
   */
  repondre(id: string, p: Puppet, dt: number, attendu: number, poser: (anim: string) => void): boolean {
    const w = this.w, y = this.ecran(p.screenId).y, e = this.etats.get(id) ?? { t: 0, phase: 'rien', vains: new Set(), vu: '', calme: 0, souffle: 0, k: 0 } as Etat; this.etats.set(id, e);
    const o = this.offre(id), su = !!o && e.vains.has(o.cle) && e.phase === 'rien', k = o && !su ? o.k : 0; e.k += (k - e.k) * Math.min(1, 5 * dt); e.souffle -= dt; e.calme = o && o.posee && k >= 1 && o.cle === e.vu ? e.calme + dt : 0; e.vu = o?.cle ?? '';
    const second = p.facing < 0, voix = second ? .91 : 1; // deux corps, deux soifs : jamais le même geste au même instant
    const dire = (quoi: 'dying_murmur' | 'dying_relief', gain: number, rate: number) => w.audio.sfx(quoi, { x: p.x, y, gain, rate: rate * voix });
    if (e.phase === 'tend') {
      e.t += dt; if (o) p.lookAt = { x: o.x, z: Math.max(66, Math.min(74, o.z)) }; // la main suit le regard : assez haut pour passer au-dessus du corps
      if (attendu > .25) { poser('tend_main'); if (e.souffle <= 0) { e.souffle = 2.6; dire('dying_murmur', .3 + .3 * attendu, 1 + .2 * attendu); } if (k > .5) return true; }
      if (e.t < GESTE.monte && k > .4) { poser('tend_main'); return true; }
      e.phase = 'lache'; e.t = 0; p.lookAt = undefined; poser('se_detend'); dire('dying_relief', .42, .78); return true;
    }
    if (e.phase === 'lache') { e.t += dt; if (e.t >= GESTE.lache) e.phase = 'rien'; return true; }
    if (!o || su || e.k < .12) return false; // il a déjà touché celle-là : elle est vide, il n'y revient pas
    // la main ne sort que pour ce qui s'est posé là ; ce qu'on promène encore, il le suit des yeux
    if (e.calme > (second ? 1.05 : .55) || (attendu > .25 && k > .5)) { if (e.vains.size > 20) e.vains.clear(); e.vains.add(o.cle); e.phase = 'tend'; e.t = 0; e.souffle = 2.4; w.audio.sfx('step_cloth', { x: p.x, y, gain: .45, rate: .8 }); dire('dying_murmur', .5, 1.12); return true; }
    if (e.souffle <= 0 && k > .3) { e.souffle = 4.4 - 2.6 * k; dire('dying_murmur', .12 + .34 * k, .9 + .24 * k); }
    poser('tourne_tete'); p.lookAt = { x: o.x, z: Math.min(74, o.z) }; return true;
  }
  /** Ce qu'il a dans les yeux : ils s'ouvrent à mesure que l'ombre vient. */
  eveil(id: string) { const e = this.etats.get(id); return e ? (e.phase === 'tend' ? .7 : e.phase === 'lache' ? .15 : .55 * e.k * e.k) : 0; }
  update(dt: number, gens: ReadonlyMap<string, Puppet>) {
    if ((this.lu -= dt) > 0) return; this.lu = .1; this.pres = 0; for (const [id, p] of gens) { const o = this.lire(p, this.etats.get(id)?.vains); this.vues.set(id, o); if (o && o.posee) this.pres = Math.max(this.pres, o.k); }
  }
  oublier() { this.etats.clear(); this.vues.clear(); this.pres = 0; }
}
