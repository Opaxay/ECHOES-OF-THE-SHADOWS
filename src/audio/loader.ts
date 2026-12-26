/** Chargement paresseux. Un fichier absent ou illisible vaut `null`, une fois pour toutes : le son est muet, le jeu continue. */
export interface Clip { buffer: AudioBuffer; /** silence de tête ajouté par le mp3, à sauter pour que le geste et le son tombent ensemble */ lead: number }

/** Instant où le son frappe vraiment (s) : plus forte montée d'énergie. Un pas géant peut commencer par une chaîne qui traîne. */
const hits = new WeakMap<AudioBuffer, number>();
export function impact(b: AudioBuffer): number {
  const had = hits.get(b); if (had !== undefined) return had; const d = b.getChannelData(0), w = Math.round(b.sampleRate * .012); let was = 0, best = 0, at = 0;
  for (let i = 0; i + w < d.length; i += w) { let e = 0; for (let j = i; j < i + w; j++) e += d[j]! * d[j]!; if (e - was * 1.5 > best) { best = e - was * 1.5; at = i / b.sampleRate; } was = e; } hits.set(b, at); return at;
}
export const url = (path: string) => new URL(path, document.baseURI).href;
export const sfxPath = (name: string, n: number) => `audio/sfx/${name}_${n}.mp3`;
/** Version en ligne (`npm run web`) : les sons courts arrivent regroupés, quelques gros fichiers au lieu de cinq cents petits. */
export const PACKED = !!import.meta.env?.VITE_PAQUETS;
type Index = Record<string, [pack: string, from: number, size: number]>;
let index: Promise<Index> | null = null; const packs = new Map<string, Promise<ArrayBuffer>>();
const grab = async (path: string) => { const r = await fetch(url(path)); if (!r.ok) throw new Error(`${r.status} ${path}`); return r; };
/** Octets d'un son. Un paquet raté (réseau coupé) est redemandé au son suivant. */
async function bytes(path: string): Promise<ArrayBuffer> {
  if (!PACKED) return (await grab(path)).arrayBuffer();
  index ??= grab('audio/sfx/index.json').then(r => r.json() as Promise<Index>).catch(e => { index = null; throw e; });
  const at = (await index)[path.replace(/^.*\/|\.mp3$/g, '')]; if (!at) throw new Error(path); const [name, from, size] = at;
  let p = packs.get(name); if (!p) { packs.set(name, p = grab(`audio/sfx/${name}.mp3`).then(r => r.arrayBuffer())); p.catch(() => packs.delete(name)); }
  return (await p).slice(from, from + size);
}
const PARALLEL = 5;
/** un décodeur par fréquence, pour tous les sons : en créer un par son, sept cents fois, pesait sur les premières images du menu */
const decodeurs = new Map<number, OfflineAudioContext>(), decodeur = (hz: number) => { let c = decodeurs.get(hz); if (!c) decodeurs.set(hz, c = new OfflineAudioContext(1, 1, hz)); return c; };
/** Longs et sourds, plus rien au-dessus de 9 kHz (mesuré) : décodés à demi-fréquence, ils pèsent moitié moins en mémoire. */
const SOFT = /\/(fond_(puits|lavoir|maison|dehors|toits|cour|arche|dortoir|fonderie|lampes|theatre|murs|rond)|audience|coquille|coals|four|moule_vide|mur_lampes|soupirail|bronze_slide|great_bell|bells_down|hum|crowd|danger_\w+|margelle|eau_noire|clapot|grille|gue|bassin|escalier|galerie|courant|conduit|fenetre|breche|drap_vent|faitage|canal_sec|sous_arche|ruelle|masse_\w+|foule_pas|door_push)_\d+\.mp3$/;

export class Loader {
  private done = new Map<string, Clip | null>(); private jobs = new Map<string, Promise<Clip | null>>(); private queue: { path: string; go: () => void }[] = []; private busy = 0;
  constructor(readonly rate: number) {}

  /** undefined = pas encore là */
  get(path: string): Clip | null | undefined { return this.done.get(path); }
  /** `now` : passe devant la file */
  load(path: string, now = false): Promise<Clip | null> {
    const had = this.done.get(path); if (had !== undefined) return Promise.resolve(had);
    const job = this.jobs.get(path);
    if (job) { const i = now ? this.queue.findIndex(q => q.path === path) : -1; if (i > 0) this.queue.unshift(...this.queue.splice(i, 1)); this.next(now); return job; }
    const p = new Promise<Clip | null>(ok => { const go = () => { this.busy++; void this.fetch(path).then(c => { this.done.set(path, c); this.jobs.delete(path); this.busy--; this.next(); ok(c); }); }; if (now) this.queue.unshift({ path, go }); else this.queue.push({ path, go }); });
    this.jobs.set(path, p); this.next(now); return p;
  }
  drop(path: string) { this.done.delete(path); }
  private next(extra = false) { while (this.queue.length && this.busy < PARALLEL + (extra ? 2 : 0)) this.queue.shift()!.go(); }
  private async fetch(path: string): Promise<Clip | null> {
    try {
      const raw = await bytes(path);
      // décodage hors ligne : possible avant tout geste du joueur, et déjà à la bonne fréquence
      const buffer = await decodeur(SOFT.test(path) ? this.rate / 2 : this.rate).decodeAudioData(raw);
      const hz = buffer.sampleRate, d = buffer.getChannelData(0), n = Math.min(d.length, Math.round(hz * .25)); let i = 0; while (i < n && Math.abs(d[i]!) < .0025) i++;
      return { buffer, lead: i < n ? Math.max(0, i / hz - .001) : 0 };
    } catch { return null; }
  }
}
