/** LIEUX : l'écho de chaque espace (réponses impulsionnelles calculées, aucun fichier) et ce qu'on y entend quand rien ne se passe : un fond, des sources posées dans le décor, des évènements rares. */
import type { MusicId, SfxId } from '../core/types';
import { MAISONS, PLAN as ARCHE_PLAN } from '../levels/arche.room';
import { PLAN as COUR_PLAN } from '../levels/cour.room';
import { PLAN as DEHORS_PLAN, RESTES } from '../levels/dehors.room';
import { LAVOIR_GEO } from '../levels/lavoir.room';
import { PUITS_GEO } from '../levels/puits.room';
import { PLAN as SEUIL_PLAN } from '../levels/seuil.room';
import { CORDES, PLAN as TOITS_PLAN } from '../levels/toits.room';
import type { ExtraId } from './bank';

export type PlaceId = 'puits' | 'lavoir' | 'maison' | 'dehors' | 'toits' | 'cour' | 'arche';
export type SpaceId = PlaceId | 'souvenir';
export type BedId = 'fire' | 'water' | 'wind' | 'hum' | 'crowd';

interface Space {
  /** durée de réverbération (s) par bande : 90, 250, 600, 1400, 3200, 7500 Hz */
  rt: number[];
  /** retard avant la réverbération diffuse, et temps qu'elle met à s'établir (s) */
  pre: number; build: number;
  /** premières réflexions : [instant s, force, côté -1..1, coupure Hz] */
  early: [number, number, number, number][];
  /** force des réflexions face à la traîne, puis niveau général */
  edge: number; wet: number;
}
const flock = (n: number, from: number, to: number, g: number, cut: number, seed: number): Space['early'] => {
  // réflexions éparses mais toujours les mêmes : un lieu ne change pas d'une visite à l'autre
  let s = seed; const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
  return Array.from({ length: n }, (_, i) => { const u = (i + r()) / n; return [from + (to - from) * u ** 1.4, g ** (1 + u * 3) * (.6 + .4 * r()), r() * 1.8 - .9, cut * (1 - .6 * u)]; });
};
export const SPACES: Record<SpaceId, Space> = {
  // cent mètres de tube : le son monte, tape l'eau, tape le ciel, revient
  puits: { rt: [2.2, 2.6, 2.4, 1.9, 1.2, .7], pre: .008, build: .02, edge: .75, wet: .75,
    early: [...Array.from({ length: 12 }, (_, i): Space['early'][number] => [.094 * (i + 1) + (i % 3) * .0011, .8 ** (i + 1), i % 2 ? .35 : -.35, 6500 / (i + 1) ** .75]), ...Array.from({ length: 8 }, (_, i): Space['early'][number] => [.0083 * (i + 1), .5 * .72 ** i, i % 2 ? .7 : -.7, 9000])] },
  // voûte, bassins : dense, brillant, mouillé
  lavoir: { rt: [1.6, 1.9, 2., 1.8, 1.4, .9], pre: .012, build: .035, edge: .6, wet: .55, early: flock(16, .009, .085, .72, 9500, 4711) },
  // bois, laine et suie : une boîte, presque rien
  maison: { rt: [.6, .52, .42, .32, .23, .14], pre: .002, build: .004, edge: 1.1, wet: .7, early: flock(9, .004, .028, .6, 4200, 1337) },
  // rien ne renvoie le son, sauf la ville en gradins, très loin
  dehors: { rt: [.9, 1.3, 1.2, .8, .4, .2], pre: .26, build: .12, edge: 1., wet: .34, early: [[.29, .55, -.6, 2100], [.43, .42, .7, 1700], [.71, .30, -.2, 1200], [1.02, .18, .5, 900]] },
  // en l'air entre les cheminées : quelques pans de mur répondent, chacun à sa distance, puis plus rien
  toits: { rt: [.7, 1., .9, .6, .35, .2], pre: .11, build: .09, edge: .95, wet: .3, early: [[.061, .5, .5, 2600], [.13, .42, -.6, 2200], [.24, .32, .35, 1700], [.41, .24, -.4, 1200], [.78, .13, .2, 900]] },
  // quatre murs de pierre, un puits de ciel : le son rebondit de l'un à l'autre et s'échappe par le haut
  cour: { rt: [1.1, 1.3, 1.25, 1., .65, .35], pre: .02, build: .03, edge: .9, wet: .48,
    early: [...Array.from({ length: 6 }, (_, i): Space['early'][number] => [.0352 * (i + 1), .66 ** (i + 1), i % 2 ? .65 : -.65, 5200 / (i + 1) ** .6]), ...Array.from({ length: 5 }, (_, i): Space['early'][number] => [.0229 * (i + 1), .55 * .6 ** i, i % 2 ? .15 : -.15, 5600 / (i + 1) ** .5])] },
  // un couloir de façades qui monte : des claquements serrés d'un mur à l'autre, une traîne qui file dans la longueur
  arche: { rt: [1.1, 1.5, 1.5, 1.2, .75, .4], pre: .014, build: .06, edge: .8, wet: .44, early: [...Array.from({ length: 8 }, (_, i): Space['early'][number] => [.0187 * (i + 1), .72 ** (i + 1), i % 2 ? .3 : -.3, 4800 / (i + 1) ** .5]), [.23, .22, -.7, 1600], [.38, .15, .7, 1200]] },
  // un souvenir n'a pas de murs
  souvenir: { rt: [4.6, 5.4, 5.2, 4.1, 2.5, 1.1], pre: .03, build: .13, edge: .25, wet: 1, early: flock(7, .03, .16, .7, 5000, 99) },
};

/** Un élément du décor qui sonne sans arrêt. Positions en px de la salle ; `y` négatif : au-dessus de l'image. */
export interface Source { /** fichier, sans numéro de prise */ id: string; x: number; y: number; /** distance (px) où il a perdu la moitié de sa force */ reach: number; /** dB */ gain: number; rate?: number; /** suit les bourrasques du lieu */ wind?: boolean }
/** Ce qui arrive de temps en temps à un élément du décor. */
export interface Happening { id: ExtraId; /** lieux possibles, un au hasard */ at: readonly Spot[]; /** fréquence face aux autres */ weight: number; /** seulement quand le héros ne bouge plus */ still?: boolean; /** seulement dans une bourrasque */ wind?: boolean; /** au plus une fois par ce délai (s) */ rare?: number }
type Spot = { readonly x: number; readonly y: number };
export interface Place {
  /** ce que « wind » veut dire ici : sans position, le fond du lieu ; posé quelque part, l'air qui passe à cet endroit */
  wind: string; draft: string;
  /** fonds posés d'office, en dB ; un niveau qui lance lui-même ce fond, sans position, prend la main */
  beds: Partial<Record<BedId, number>>; sources: readonly Source[]; events: readonly Happening[]; /** secondes entre deux évènements. Assez longues pour qu'on ait oublié le précédent */ every: readonly [number, number];
  /** ce que le décor rend quand un certain son y retentit */ answer?: { to: SfxId; id: ExtraId; x: number; y: number; gain: number };
}
const s = (id: string, x: number, y: number, reach: number, gain: number, o: Partial<Source> = {}): Source => ({ id, x, y, reach, gain, ...o });
const e = (id: ExtraId, weight: number, at: readonly Spot[], o: Partial<Happening> = {}): Happening => ({ id, weight, at, ...o });
const P = PUITS_GEO, L = LAVOIR_GEO, M = SEUIL_PLAN, D = DEHORS_PLAN, T = TOITS_PLAN, C = COUR_PLAN, A = ARCHE_PLAN, mid = (b: { x0: number; x1: number }) => (b.x0 + b.x1) / 2;
/**
 * Les positions viennent des plans des salles : si un décor bouge, son bruit le suit.
 * Règle : rien ne sonne qui ne soit visible (ou juste derrière un mur), et rien n'insiste sur ce qui résout une énigme.
 * Peu de choses à la fois : l'oreille qui trie n'écoute plus. Les gouttes, elles, viennent de celles qu'on voit tomber (world/index.ts).
 */
export const PLACES: Record<PlaceId, Place> = {
  // un tube de pierre : tout vient d'en haut, sauf l'eau
  puits: {
    wind: 'fond_puits', draft: 'margelle', beds: { wind: -16 }, every: [16, 34],
    sources: [s('margelle', P.cx, -150, 330, -8, { wind: true }), s('eau_noire', P.hole.x, P.hole.y, 85, -4), s('clapot', P.pool.x, P.pool.y, 80, -8), s('suintement', 206, P.wallY, 60, -11), s('suintement', P.butR.x0 - 40, P.wallY, 60, -13, { rate: .88 })],
    events: [e('chainon', 2, [{ x: 318, y: P.wallY }, { x: 512, y: P.wallY }]), e('poulie', 1, [{ x: P.cx, y: -90 }]), e('cuve', 1.5, [P.tub]), e('vase', 1.5, [P.wheel, { x: 452, y: 372 }, { x: 226, y: 352 }]),
      e('fond_gravats', 1, [{ x: 170, y: 206 }, { x: 560, y: 200 }, { x: 704, y: 292 }]), e('balancier', .5, [{ x: 687, y: 262 }], { still: true, rare: 170 })],
  },
  // l'eau partout : le canal coupe la salle en deux et dit toujours de quel côté on est
  lavoir: {
    wind: 'fond_lavoir', draft: 'escalier', beds: { wind: -18 }, every: [16, 34],
    // le canal lui-même est tenu par le niveau, à la hauteur du héros
    sources: [...L.basins.map((b, i) => s('bassin', mid(b), (b.y0 + b.y1) / 2, 60, -9, { rate: [1, 1.12, .9][i] })), s('escalier', mid(L.stairs), L.wallY - 16, 110, -7, { wind: true }), s('galerie', mid(L.gallery), L.wallY - 16, 100, -8)],
    events: [e('linge_lourd', 2, L.cloths.map(c => ({ x: mid(c), y: c.y })), { wind: true }), e('roue_bois', 1.5, [{ x: 604, y: 236 }, { x: L.bridge.postX, y: L.bridge.postN }, { x: L.bridge.stubX, y: 297 }]), e('chainon', 1, [{ x: L.chain.x, y: L.wallY }]),
      e('bonde', 1, [{ x: 589, y: 206 }, { x: 331, y: 399 }, { x: 912, y: 399 }]), e('clapot_pierre', 2, [{ x: L.canal.x0, y: 230 }, { x: L.canal.x1, y: 352 }, { x: L.canal.x0, y: 410 }]), e('bronze_loin', 1, [{ x: mid(L.alcove), y: L.wallY - 14 }], { still: true, rare: 75 })],
    answer: { to: 'bell', id: 'bronze_loin', x: mid(L.alcove), y: L.wallY - 14, gain: 1.6 },
  },
  // tout est étouffé : on n'entend bien que ce qui est proche, et le bois
  maison: {
    wind: 'fond_maison', draft: 'courant', beds: { wind: -17 }, every: [14, 32],
    sources: [s('courant', mid(M.porte), M.mur, 75, -4, { wind: true }), s('conduit', mid(M.atre), M.atre.fond, 80, -3, { wind: true }), s('fenetre', mid(M.volets), M.mur, 85, -2, { wind: true }), s('cave', mid(M.trappe), (M.trappe.y0 + M.trappe.y1) / 2, 60, -3)],
    events: [e('poutre', 2, [{ x: mid(M.montantA), y: M.mur }, { x: mid(M.montantB), y: M.mur }, { x: 420, y: 120 }, { x: 760, y: 200 }]), e('fond_craque', 2, [{ x: 200, y: 230 }, { x: 420, y: 290 }, { x: 690, y: 280 }]), e('volet', 2, [{ x: mid(M.volets), y: M.mur }], { wind: true }), e('suie', 1, [{ x: mid(M.atre), y: M.atre.fond }]),
      e('vaisselle', 1, [{ x: mid(M.vaisselier), y: M.vaisselier.y0 }]), e('papier_mobile', 1, [{ x: mid(M.lit), y: M.mur }], { wind: true }), e('vrillette', 1.5, [{ x: mid(M.montantB), y: M.mur }, { x: mid(M.montantA), y: M.mur }], { still: true, rare: 40 })],
  },
  // le vent d'abord. Une petite flamme au pied de chaque tas : on ne l'entend qu'en s'arrêtant dessus
  dehors: {
    wind: 'fond_dehors', draft: 'breche', beds: { wind: -11 }, every: [12, 26],
    sources: [s('arbre', D.arbre.x, D.arbre.y - 60, 110, 0, { wind: true }), s('corde_linge', 500, D.nord, 90, -1, { wind: true }), ...D.breches.map((b, i) => s('breche', mid(b), D.nord - 14, 100, -2, { wind: true, rate: [1, .84][i] })), ...RESTES.map((r, i) => s('fire', r.x + 8, r.y, 22, -17, { rate: 1.5 + (i % 3) * .12 }))],
    events: [e('planches', 2, [{ x: mid(D.facade.porte), y: D.nord }], { wind: true }), e('lampions', 3, [{ x: D.arbre.x, y: D.arbre.y - 50 }], { wind: true }), e('ruban', 2, [{ x: D.arbre.x + 14, y: D.arbre.y - 40 }, { x: 470, y: D.nord }], { wind: true }), e('pierre_travaille', 1.5, [{ x: 560, y: 190 }, { x: 690, y: 190 }, { x: D.pilier.x1, y: 214 }]), e('au_loin', 1, [{ x: 260, y: -120 }, { x: 820, y: -120 }], { rare: 45 })],
  },
  // un drap respire dans le passage, le vent siffle au coin de la tour, et la ville parle en dessous
  toits: {
    wind: 'fond_toits', draft: 'faitage', beds: { wind: -11 }, every: [13, 28],
    sources: [s('drap_vent', mid(T.corde0), T.corde0.y, 120, -7, { wind: true }), s('faitage', T.tour.x0, T.nord, 150, -9, { wind: true }), s('ruelle', 10, T.ruelle.y + 30, 130, -9, { wind: true })],
    events: [e('drap_claque', 2, [{ x: mid(T.corde0), y: T.corde0.y }], { wind: true }), e('corde_tendue', 2, CORDES.map(c => ({ x: c.mat, y: c.y }))), e('volet', 1, T.volets.map(v => ({ x: mid(v), y: T.ruelle.y })), { wind: true }), e('tuile', 1.5, [{ x: 90, y: T.ruelle.faite.y - 40 }, { x: 420, y: T.nord - 30 }, { x: 560, y: T.nord - 30 }]),
      e('au_loin', 1, [{ x: 200, y: -120 }, { x: 700, y: -120 }], { rare: 90 })],
  },
  // tout le vent de la cour passe par le grand drap ; l'eau n'est plus là, son lit résonne encore
  cour: {
    wind: 'fond_cour', draft: 'ruelle', beds: { wind: -13 }, every: [15, 32],
    sources: [s('drap_vent', mid(C.drap), C.drap.y, 150, -8, { wind: true, rate: .84 }), s('canal_sec', mid(C.canal), mid({ x0: C.canal.y0, x1: C.canal.y1 }), 120, -10), s('ruelle', 30, C.ouest.y + 24, 130, -9, { wind: true })],
    events: [e('drap_claque', 2, [{ x: C.drap.x0 + 30, y: C.drap.y }, { x: C.drap.x1 - 20, y: C.drap.y }], { wind: true }), e('corde_tendue', 2, [C.mat, { x: C.corde.ax, y: C.corde.ay }]), e('coque', 1, [{ x: (C.barque.depart + C.barque.place) / 2, y: C.rail.y }], { still: true, rare: 60 }),
      e('volet', 1, [{ x: 240, y: C.ouest.y }, { x: 774, y: C.est.y }], { wind: true }), e('tuile', 1, [{ x: 200, y: 40 }, { x: 660, y: 10 }])],
  },
  // la rue tire son air par le passage, près de l'arche ; derrière, la place n'a plus que le ciel
  arche: {
    wind: 'fond_arche', draft: 'sous_arche', beds: { wind: -13 }, every: [15, 32],
    sources: [s('sous_arche', mid(A.passage), A.arche.n - 10, 150, -7, { wind: true }), ...MAISONS.slice(1, 5).map((m, i) => s('ruelle', m.x0 - 22, m.n + 10, 95, -11, { wind: true, rate: [1, .9, 1.08, .84][i] })), s('faitage', A.oculus.x, A.place.n - 60, 300, -9, { wind: true, rate: .8 })],
    // ici, des coups se comptent aux portes : rien, dans le décor, ne doit frapper
    events: [e('tuile', 2, MAISONS.map(m => ({ x: m.x1 - 20, y: m.n - 60 }))), e('pierre_travaille', 1.5, MAISONS.map(m => ({ x: m.x0 + 8, y: m.n }))), e('fond_gravats', 1, [{ x: 1350, y: 262 }, { x: 1600, y: 262 }], { rare: 50 }), e('au_loin', 1, [{ x: 300, y: -120 }, { x: 900, y: -120 }, { x: 1500, y: -120 }], { rare: 90 })],
  },
};
/** Le lieu se devine à la musique demandée, à moins que le jeu ne l'annonce par `place()`. */
export const PLACE_OF: Partial<Record<MusicId, PlaceId>> = { menu: 'puits', puits: 'puits', lavoir: 'lavoir', maison: 'maison', ciel: 'dehors', toits: 'toits', cour: 'cour', arche: 'arche' };
/** morceau attendu dans chaque lieu, à préparer dès l'entrée */
export const THEME: Record<PlaceId, MusicId> = { puits: 'puits', lavoir: 'lavoir', maison: 'maison', dehors: 'ciel', toits: 'toits', cour: 'cour', arche: 'arche' };
export const placeOf = (level: string): PlaceId | null => ({ puits: 'puits', lavoir: 'lavoir', seuil: 'maison', maison: 'maison', dehors: 'dehors', toits: 'toits', cour: 'cour', arche: 'arche' } as Record<string, PlaceId>)[level] ?? null;

const BANDS = [90, 250, 600, 1400, 3200, 7500];
/** Rendu hors ligne, sur le fil audio : le jeu ne saute pas une image. Énergie ramenée à 1. */
export async function impulse(id: SpaceId, rate: number): Promise<AudioBuffer> {
  const s = SPACES[id], len = Math.max(...s.rt) * .8 + s.pre + .15, ctx = new OfflineAudioContext(2, Math.ceil(len * rate), rate), n = ctx.length;
  const hiss = ctx.createBuffer(2, n, rate); for (let c = 0; c < 2; c++) { const d = hiss.getChannelData(c); for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1; }
  const tail = ctx.createGain(); tail.gain.setValueAtTime(0, 0); tail.gain.setValueAtTime(0, s.pre); tail.gain.linearRampToValueAtTime(1, s.pre + s.build); tail.connect(ctx.destination);
  s.rt.forEach((rt, i) => {
    const src = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain(), hz = BANDS[i]!; src.buffer = hiss;
    f.type = i === 0 ? 'lowpass' : i === 5 ? 'highpass' : 'bandpass'; f.frequency.value = i === 0 ? 140 : i === 5 ? 5200 : hz; f.Q.value = i === 0 || i === 5 ? .5 : .85;
    // le bruit blanc a trop d'aigu : -3 dB par octave, puis chaque bande s'éteint à sa vitesse
    g.gain.setValueAtTime(Math.sqrt(250 / hz) * (i === 5 ? .55 : 1), 0); g.gain.setValueAtTime(Math.sqrt(250 / hz) * (i === 5 ? .55 : 1), s.pre); g.gain.exponentialRampToValueAtTime(1e-4, s.pre + rt * 4 / 3); src.connect(f).connect(g).connect(tail); src.start();
  });
  // une réflexion = un très court éclat de bruit, plus étalé et plus sourd à mesure qu'elle a voyagé
  for (const [t, g, side, cut] of s.early) {
    const src = ctx.createBufferSource(), f = ctx.createBiquadFilter(), a = ctx.createGain(), p = ctx.createStereoPanner(), w = .0007 + t * .012; src.buffer = hiss; f.type = 'lowpass'; f.frequency.value = cut; f.Q.value = .4; p.pan.value = side;
    a.gain.setValueAtTime(0, 0); a.gain.setValueAtTime(g * s.edge * 3.2 / Math.sqrt(w * 1000), t); a.gain.exponentialRampToValueAtTime(g * s.edge * .003, t + w * 3); a.gain.setValueAtTime(0, t + w * 3); src.connect(f).connect(a).connect(p).connect(ctx.destination); src.start(0, (t * 7.3) % (len * .5));
  }
  const out = await ctx.startRendering(); let e = 0; for (let c = 0; c < 2; c++) { const d = out.getChannelData(c); for (let i = 0; i < n; i++) e += d[i]! * d[i]!; }
  const k = s.wet / Math.sqrt(e / 2 || 1), fade = Math.floor(rate * .08); for (let c = 0; c < 2; c++) { const d = out.getChannelData(c); for (let i = 0; i < n; i++) d[i] = d[i]! * k * Math.min(1, (n - i) / fade); }
  return out;
}
