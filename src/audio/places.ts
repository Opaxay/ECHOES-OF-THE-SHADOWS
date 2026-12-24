/** LIEUX : l'écho de chaque espace (réponses impulsionnelles calculées, aucun fichier) et ce qu'on y entend quand rien ne se passe. */
import type { MusicId } from '../core/types';

export type PlaceId = 'puits' | 'lavoir' | 'maison' | 'dehors';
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
  puits: { rt: [2.9, 3.3, 2.9, 2.3, 1.5, .8], pre: .008, build: .02, edge: .75, wet: 1,
    early: [...Array.from({ length: 12 }, (_, i): Space['early'][number] => [.094 * (i + 1) + (i % 3) * .0011, .8 ** (i + 1), i % 2 ? .35 : -.35, 6500 / (i + 1) ** .75]), ...Array.from({ length: 8 }, (_, i): Space['early'][number] => [.0083 * (i + 1), .5 * .72 ** i, i % 2 ? .7 : -.7, 9000])] },
  // voûte, bassins : dense, brillant, mouillé
  lavoir: { rt: [2.2, 2.6, 2.8, 2.6, 2., 1.15], pre: .012, build: .035, edge: .6, wet: .9, early: flock(16, .009, .085, .72, 9500, 4711) },
  // bois, laine et suie : une boîte, presque rien
  maison: { rt: [.6, .52, .42, .32, .23, .14], pre: .002, build: .004, edge: 1.1, wet: .7, early: flock(9, .004, .028, .6, 4200, 1337) },
  // rien ne renvoie le son, sauf la ville en gradins, très loin
  dehors: { rt: [.9, 1.3, 1.2, .8, .4, .2], pre: .26, build: .12, edge: 1., wet: .34, early: [[.29, .55, -.6, 2100], [.43, .42, .7, 1700], [.71, .30, -.2, 1200], [1.02, .18, .5, 900]] },
  // un souvenir n'a pas de murs
  souvenir: { rt: [4.6, 5.4, 5.2, 4.1, 2.5, 1.1], pre: .03, build: .13, edge: .25, wet: 1, early: flock(7, .03, .16, .7, 5000, 99) },
};

export interface Sown { id: 'fond_goutte' | 'fond_craque' | 'fond_gravats'; every: [number, number] }
export interface Place { /** ce que « wind » veut dire ici */ wind: string; /** fonds posés d'office, en dB ; un niveau qui lance lui-même ce fond, sans position, prend la main */ beds: Partial<Record<BedId, number>>; sown: Sown[] }
export const PLACES: Record<PlaceId, Place> = {
  puits: { wind: 'fond_puits', beds: { wind: -13, hum: -24 }, sown: [{ id: 'fond_goutte', every: [2.5, 9] }, { id: 'fond_gravats', every: [22, 60] }] },
  lavoir: { wind: 'fond_lavoir', beds: { wind: -13, hum: -26 }, sown: [{ id: 'fond_goutte', every: [1.5, 6] }] },
  maison: { wind: 'fond_maison', beds: { wind: -12, hum: -20 }, sown: [{ id: 'fond_craque', every: [7, 24] }] },
  dehors: { wind: 'fond_dehors', beds: { wind: -9, hum: -20 }, sown: [] },
};
/** Le lieu se devine à la musique demandée, à moins que le jeu ne l'annonce par `place()`. */
export const PLACE_OF: Partial<Record<MusicId, PlaceId>> = { menu: 'puits', puits: 'puits', lavoir: 'lavoir', maison: 'maison', ciel: 'dehors' };
/** morceau attendu dans chaque lieu, à préparer dès l'entrée */
export const THEME: Record<PlaceId, MusicId> = { puits: 'puits', lavoir: 'lavoir', maison: 'maison', dehors: 'ciel' };
export const placeOf = (level: string): PlaceId | null => ({ puits: 'puits', lavoir: 'lavoir', seuil: 'maison', maison: 'maison', dehors: 'dehors' } as Record<string, PlaceId>)[level] ?? null;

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
