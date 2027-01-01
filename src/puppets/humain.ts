/** Socle commun des marionnettes humaines : pose, regard, ressorts. Chaque personnage n'apporte que sa coupe et son jeu. */
import { retourner } from './appuis';
import type { PuppetPose } from '../core/types';
import type { Instant, Personnage, Volte } from './personnage';
import type { Mue } from './mue';
import type { Anim } from './pose';
import { borne, lisse, mel, plus, TAU } from './pose';
import type { Plume } from './plume';
import { corps, dans, RAD, type Corps, type Gabarit, type Lien, type P } from './squelette';

export interface Attache { o: P; parent?: number; a?: number; courbe?: number; vent?: number }
export interface DefHumain {
  hauteur: number; gabarit: Gabarit; base: PuppetPose; anims: Record<string, Anim>; liens: Record<string, Lien>;
  attaches(c: Corps, i: Instant): Record<string, Attache>;
  dessiner(pl: Plume, c: Corps, i: Instant): void;
  meuble?: Personnage<Corps>['meuble'];
  oeil(c: Corps, i: Instant): P[];
  flamme?: Personnage<Corps>['flamme'];
  encre?: number;
  /** carrure du moment, quand elle change */
  carrure?(i: Instant): Gabarit;
  /** pour qui porte des cornes ou des ailes */
  muer?(): Mue;
  /** dernière retouche de la pose avant le calcul des os (outil tenu à deux mains...) */
  preparer?(q: PuppetPose, i: Instant): void;
  /** corrige la pose selon la cible avant le calcul des os (main tendue, etc.) */
  viser?(q: PuppetPose, cible: P, k: number): void;
  points?: Personnage<Corps>['points'];
  /** ce qui, en plus du corps, change de côté dans un demi-tour ; `tete` : ce qui pend de la tête, et tourne avec elle (`surTete`) */
  volte?: { cotes?: readonly string[]; tete?: readonly string[]; /** rayon du crâne vu de face : une tête qui se retourne ne devient pas une lame */ crane?: number; /** sans tête, pas de crâne non plus */ sans?(i: Instant): boolean; /** s ; défaut selon la taille */ duree?: number } | Volte;
}
/** Tout ce qui, dans un corps, est d'un côté ou de l'autre. */
const COTES = ['x', 'bx', 'bust', 'dos', 'cou', 'tf', 'tb', 'm1x', 'm2x', 't1x', 't2x', 'a1', 'a2', 'k1', 'k2', 'f1x', 'f2x', 'g1', 'g2', 's1', 's2', 'frontx'];

/**
 * Quand la main frôle l'épaule, le coude n'a plus de direction et ferait le tour en une image.
 * On borne sa vitesse : le bras se tord un instant, ce que l'oeil ne voit pas ; un coude téléporté, si.
 */
const COUDE = 330;
function coudes(c: Corps, av: Corps | undefined, dt: number) {
  if (av && dt > 0) for (const [e, k] of [['ep1', 'co1'], ['ep2', 'co2']] as const) {
    const du = av[k].u - av[e].u, dv = av[k].v - av[e].v, x = c[k].u - c[e].u - du, y = c[k].v - c[e].v - dv, l = Math.hypot(x, y), m = COUDE * dt;
    if (l > m) c[k] = { u: c[e].u + du + x / l * m, v: c[e].v + dv + y / l * m };
  }
}

export function humain(d: DefHumain): Personnage<Corps> {
  const avant = new WeakMap<object, Corps>(), mues = new WeakMap<object, Mue>(); // clé : les ressorts de la marionnette, propres à chacune
  const v = d.volte, crane = (v && 'crane' in v && v.crane) || 0, sans = v && 'sans' in v ? v.sans : undefined, sur: readonly string[] = (v && 'tete' in v && v.tete) || [];
  const volte: Volte = v && 'angles' in v ? v : {
    duree: v?.duree ?? (d.hauteur < 45 ? 0.5 : 0.62), // un enfant pivote, un grand a son poids à emmener
    angles: [], cotes: [...COTES, ...(v?.cotes ?? [])], chaines: Object.keys(d.liens).filter(k => !sur.includes(k)),
    // ce qui pend de la tête est réglé comme si elle regardait devant : on le porte avec elle, sans le retourner
    bord(c, s) { for (const k of sur) c[k]!.porter(-2 * (s as Corps).crane.u); avant.delete(c); retourner(c); },
  };
  return {
    base: d.base, anims: d.anims, liens: d.liens, hauteur: d.hauteur,
    tremble: { bust: 1.5, dos: 1.2, tete: 3, m1x: 0.9, m1y: 0.7, m2x: 0.9, m2y: 0.7, ep: 0.4 },
    regarder(q, cible, tete, k, dos) {
      const h = -Math.atan2(cible.v - tete.v, Math.max(4, Math.abs(cible.u - tete.u))) / RAD, vers = borne(h, -42, 48);
      q.tete = mel(q.tete!, vers, k * 0.9); q.tf = mel(q.tf!, dos, k); q.cou = q.cou! + k * borne(vers * 0.25, -8, 10) * dos;
      d.viser?.(q, cible, k);
    },
    poser(i) {
      if (d.muer) { i.mue = mues.get(i.c); if (!i.mue) mues.set(i.c, i.mue = d.muer()); }
      if (d.preparer) { i.brut ??= i.q; i.q = { ...i.brut }; d.preparer(i.q, i); }
      const c = corps(i.q, d.carrure?.(i) ?? d.gabarit, i.air), a = d.attaches(c, i); coudes(c, avant.get(i.c), i.dt); avant.set(i.c, c);
      for (const k in a) { const x = a[k]!; i.c[k]!.suivre(x.o, x.parent ?? 0, i.dt, i.du, i.dv, x); }
      i.mue?.avancer(i.mueVoulue ?? 0, c, i.dt, i.du, i.dv);
      return c;
    },
    tete: c => c.crane, points: d.points, volte, oeil: d.oeil, flamme: d.flamme, meuble: d.meuble,
    dessiner: crane ? (pl, c, i) => { if (Math.abs(c.tf) < 0.97 && !sans?.(i)) pl.rond(c.crane, crane); d.dessiner(pl, c, i); } : d.dessiner,
    encre: d.encre, matiere: (_, i) => { const main = (c: number) => [0.35 * (1 - borne(c)), 0] as const; return [[0.45, 0], [0.6, 0], [0.75, 0], [0.9, d.gabarit.crane * 1.6], [0.9, 0], [1, 0], main(i.q.charge ?? i.q.c1!), [1, 0], main(i.q.charge ?? i.q.c2!), [0.7, 0], [0, 0], [0.7, 0], [0, 0]]; },
    articulations: c => [c.bassin, c.taille, c.nuque, c.crane, dans(c.crane, c.aTete, 4 * c.tf, 0), c.co1, c.po1, c.co2, c.po2, c.ge1, c.ch1, c.ge2, c.ch2],
  };
}

/** Buste en profil : largeurs avant/arrière à la hanche, à la taille, à la poitrine, à l'épaule. */
export interface CoupeBuste { hanche: number; taille: number; poitrine: number; dos: number; epaule: number }
export function buste(pl: Plume, c: Corps, k: CoupeBuste, lisere = 0) {
  const am = (c.aBassin + c.aBuste) / 2, r = c.air * 0.7, f = (c.tb + 1) / 2, poitrine = mel(k.dos, k.poitrine, f) + r * mel(0.4, 1, f), dos = mel(k.poitrine, k.dos, f) + r * mel(1, 0.4, f), m = (t: number) => ({ u: c.taille.u + (c.nuque.u - c.taille.u) * t, v: c.taille.v + (c.nuque.v - c.taille.v) * t });
  pl.doux([
    dans(c.bassin, c.aBassin, k.hanche, 0), dans(c.taille, am, k.taille, 0.3), dans(m(0.5), c.aBuste, poitrine, 0), dans(m(0.82), c.aBuste, k.epaule + r * 0.6, 0),
    dans(c.nuque, c.aBuste, 1.5, 0.1), dans(c.nuque, c.aBuste, -1.6, 0.4), dans(m(0.84), c.aBuste, -k.epaule, 0), dans(m(0.5), c.aBuste, -dos, 0), dans(c.taille, am, -k.taille, 0.3), dans(c.bassin, c.aBassin, -k.hanche, 0),
  ], lisere);
}

/** Un pas de marche dans la pose : l'appui recule à vitesse constante, la jambe libre passe, le bassin tombe à l'attaque et remonte au passage.
 *  `f` phase 0..1, `demi` demi-longueur de foulée, `appui` part du cycle au sol. Vitesse au sol = 2 * demi / (appui * durée du cycle). */
export function pas(f: number, q: PuppetPose, demi: number, leve: number, o: { bob?: number; appui?: number; centre?: number } = {}) {
  const { bob = 1, appui = 0.6, centre = 0 } = o;
  for (const [i, d] of [[1, 0], [2, 0.5]] as const) {
    const u = (f + d) % 1; let x: number, y = 0, a = 0;
    if (u < appui) { const k = u / appui; x = demi * (1 - 2 * k); a = k < 0.12 ? 14 * (1 - k / 0.12) : k > 0.7 ? -38 * lisse(0.7, 1, k) : 0; }
    else { const k = (u - appui) / (1 - appui); x = demi * (-1 + 2 * lisse(0, 1, k)); y = Math.sin(k * Math.PI) * leve * (1 - 0.3 * k); a = -38 * (1 - lisse(0, 0.55, k)) + 14 * lisse(0.6, 1, k); }
    q['f' + i + 'x'] = x + centre; q['f' + i + 'y'] = y; q['f' + i + 'a'] = a;
  }
  const c = Math.cos(f * TAU * 2 - 0.5); plus(q, 'by', -0.9 * bob * (0.5 + 0.5 * c)); plus(q, 'bust', 1.2 * bob * c);
}
export const vitesse = (demi: number, appui: number, cycle: number) => 2 * demi / (appui * cycle);

/** Tabouret à trois pieds : sans lui, une silhouette assise flotte. */
export function tabouret(pl: Plume, u: number, h: number, l = 5.4) {
  pl.plein([{ u: u - l, v: h }, { u: u + l, v: h }, { u: u + l - 0.6, v: h - 1.8 }, { u: u - l + 0.6, v: h - 1.8 }]);
  for (const s of [-1, 1]) pl.membre({ u: u + s * (l - 1.6), v: h - 1 }, 0.75, { u: u + s * (l - 0.2), v: 0.6 }, 0.7);
  pl.trait({ u: u - l + 1, v: h * 0.42 }, { u: u + l - 1, v: h * 0.42 });
}
