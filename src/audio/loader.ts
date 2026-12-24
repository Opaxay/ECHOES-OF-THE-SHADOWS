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
const PARALLEL = 5;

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
      const r = await fetch(url(path)); if (!r.ok) return null;
      // décodage hors ligne : possible avant tout geste du joueur, et déjà à la fréquence du moteur
      const buffer = await new OfflineAudioContext(1, 1, this.rate).decodeAudioData(await r.arrayBuffer());
      const d = buffer.getChannelData(0), n = Math.min(d.length, Math.round(this.rate * .25)); let i = 0; while (i < n && Math.abs(d[i]!) < .0025) i++;
      return { buffer, lead: i < n ? Math.max(0, i / this.rate - .001) : 0 };
    } catch { return null; }
  }
}
