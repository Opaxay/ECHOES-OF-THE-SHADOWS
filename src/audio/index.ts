/**
 * MOTEUR SONORE. Point d'entrée : createAudio(). Règle d'or : rien ici ne peut faire tomber le jeu.
 * Le contexte naît au lancement, avant la première image : dans le programme il sonne aussitôt ; dans un navigateur il attend, tout prêt, le premier geste du joueur (`unlock`).
 * On retient ce qui est demandé d'ici là, et on charge d'abord ce que l'accueil fait entendre.
 * Musiques : tracks.ts. Dosage des effets : bank.ts. Lieux, sources et réverbérations : places.ts. Fichiers : tools/audio/.
 */
import type { AudioEngine, MusicId, SfxId, Silence, SfxOpts } from '../core/types';
import { Air, localFiles } from './ambience';
import { BANK } from './bank';
import { Danger } from './danger';
import { clamp, glide, Graph } from './graph';
import { Loader, sfxPath } from './loader';
import { Loops } from './loops';
import { TAKES } from './manifest';
import { Music } from './music';
import { Held } from './note';
import { PLACE_OF, PLACES, THEME, whereIs, type BedId, type PlaceId } from './places';
import { Voices } from './voices';
import { TRACKS } from './tracks';

const RATE = 44100;
/** les sons de l'accueil, avant tout le reste */
const ACCUEIL = /^(ui_|bell$|title_hit|lantern_light)/;
/** ordre d'arrivée : ce que la main déclenche d'abord, le reste ensuite, les fonds avec leur lieu */
const FIRST = ['ui_', 'title_hit', 'step_stone', 'cape', 'lantern_', 'bell', 'item_', 'drip', 'step_', 'belief_', 'shadow_', 'echo_', 'choice', 'bag', 'journal_', 'crow', 'watcher_', 'capture_', 'fire', 'dog_', 'splash', 'battant'];
const LATER = /^(danger_|crowd|water|hum|great_bell)/, LOCAL = new Set(Object.keys(PLACES).flatMap(p => localFiles(p as PlaceId)));

export interface Studio extends AudioEngine { /** octets de musique décodée */ readonly weight: number; readonly graph: Graph | null; readonly voices: Voices | null; readonly loader: Loader; readonly chasing: boolean; readonly air: Air | null }

/** `ctx` : contexte imposé (labo, rendu hors ligne des essais). Le jeu n'en donne pas. */
export function createAudio(ctx?: BaseAudioContext): Studio {
  const loader = new Loader(ctx?.sampleRate ?? RATE); let g: Graph | null = null, voices: Voices | null = null, loops: Loops | null = null, music: Music | null = null, danger: Danger | null = null, air: Air | null = null, held: Held | null = null;
  // ce que le jeu a demandé, à appliquer dès que le son s'ouvre
  const want = { music: 'silence' as MusicId, place: 'puits' as PlaceId, bare: false, told: false, paused: false, helm: 0, peur: 0, part: 0, tension: 0, echo: 0, vol: { master: 1, music: 1, sfx: 1 }, hush: null as Silence | null, note: null as SfxOpts | null, loops: new Map<string, [SfxId | BedId, SfxOpts]>() };
  let ear = { x: 0, y: 0 };

  const order = (n: string) => { const i = FIRST.findIndex(p => n.startsWith(p)); return i < 0 ? 99 : i; };
  const courts = Object.keys(TAKES).filter(n => !LATER.test(n) && !LOCAL.has(sfxPath(n, 1))).sort((a, b) => order(a) - order(b)), charger = (l: string[]) => { for (const n of l) for (let i = 1; i <= TAKES[n]!; i++) void loader.load(sfxPath(n, i)); };
  /** les autres attendent que le jeu demande sa première musique : d'ici là, tout va au lancement */
  let reste = () => { reste = () => {}; charger(courts); }; charger(courts.filter(n => ACCUEIL.test(n)));

  /** Un incident sonore se signale une fois et n'interrompt rien. */
  let grumbled = false; const safe = (f: () => void) => { try { f(); } catch (e) { if (!grumbled) { grumbled = true; console.warn('son :', e); } } };
  const volumes = () => { if (!g) return; const t = g.now, { master, music: m, sfx } = want.vol; glide(g.master.gain, clamp(master, 0, 1) ** 1.7, .12, t); glide(g.musicVol.gain, clamp(m, 0, 1) ** 1.7, .12, t); glide(g.sfxVol.gain, clamp(sfx, 0, 1) ** 1.7, .12, t); };
  const settle = (p: PlaceId, bare = false, slide = false, theme: MusicId = THEME[p]) => { want.place = p; want.bare = bare; if (voices) voices.giant = null; if (!g) { for (const f of localFiles(p)) void loader.load(f); return; } void g.setSpace(p, slide ? 4 : 1.2); loops!.setPlace(p); air!.setPlace(p, bare, slide); if (!slide) music!.expect(want.music === 'menu' ? 'menu' : theme); };

  const hush = (s: Silence | null, back: number) => {
    want.hush = s; if (!g) return; if (!s) { g.reopen(back, voices!.hush(null, back)); loops!.hush(Math.min(back, .6)); return; }
    const q = { ...s, depth: clamp(s.depth, 0, 1), fade: Math.max(0, s.fade) }; voices!.hush(q); g.shut(q.depth, q.fade, !!q.keep?.some(k => k !== 'corps' && BANK[k].quake)); loops!.hush(q.fade);
  };

  const open = (c: BaseAudioContext) => {
    g = new Graph(c); voices = new Voices(g, loader); loops = new Loops(g, loader, voices); air = new Air(g, loader, voices, loops); music = new Music(g); danger = new Danger(g, loader, music, voices); held = new Held(g); held.ask(want.note); Object.assign(voices.ear, ear); ear = voices.ear;
    volumes(); g.setHelm(want.helm); g.setPeur(want.peur, 0); settle(want.place, want.bare, false, want.music === 'silence' && !want.told && !ctx ? 'menu' : undefined); music.part(want.part); music.pause(want.paused); music.play(want.music, 1.2); air.alone = want.music === 'generique'; for (const [k, [id, o]] of want.loops) loops.set(k, id, o); if (want.hush) hush({ ...want.hush, fade: 0 }, 0);
    if (typeof document === 'undefined' || !(c instanceof AudioContext)) return; const awake = () => { if (!document.hidden && c.state !== 'running' && c.state !== 'closed') void c.resume().catch(() => {}); };
    // un système qui reprend la sortie (casque débranché, appel) suspend le son sans prévenir : il repart dès que possible, au plus tard au geste suivant
    document.addEventListener('visibilitychange', () => { if (document.hidden) void c.suspend().catch(() => {}); else awake(); }); c.addEventListener('statechange', awake); for (const e of ['pointerdown', 'keydown']) window.addEventListener(e, awake);
  };
  const naitre = () => { if (g || typeof AudioContext === 'undefined') return; let c: AudioContext; /* 30 ms d'avance : trop peu pour se voir, assez pour qu'une image lourde ne troue pas le son */ try { c = new AudioContext({ latencyHint: .03, sampleRate: RATE }); } catch { c = new AudioContext(); } open(c); };
  safe(() => { if (ctx) open(ctx); else naitre(); });
  /** le son sort vraiment ; endormi, son horloge est arrêtée : tout ce qu'on lancerait partirait ensemble au réveil */
  const sonne = () => !!g && (!(g.ctx instanceof AudioContext) || g.ctx.state === 'running');

  return {
    get graph() { return g; }, get voices() { return voices; }, loader, get air() { return air; }, get chasing() { return music?.chasing ?? false; }, get weight() { return music?.weight ?? 0; },
    async unlock() {
      try {
        naitre(); const c = g?.ctx; if (!(c instanceof AudioContext)) return;
        if (document.hidden) await new Promise(ok => { document.addEventListener('visibilitychange', ok, { once: true }); });
        if (c.state !== 'running') await c.resume(); // refusé, il attend sans rien dire le geste qui le permettra
      } catch (e) { console.warn('son indisponible :', e); }
    },
    get sonne() { return sonne(); },
    music(id, fade) { want.music = id; reste(); if (id === 'menu') { want.told = false; if (want.hush) safe(() => hush(null, .5)); } const p = PLACE_OF[id]; if (p && !want.told) safe(() => settle(p)); safe(() => { music?.play(id, fade); if (air) air.alone = id === 'generique'; }); },
    async musicReady(id) { try { await music?.expect(id); } catch { /* sans elle, le jeu continue */ } }, musicTime() { return music?.time ?? null; }, musicPart(n) { want.part = n; safe(() => music?.part(n)); },
    pause(v) { want.paused = v; safe(() => { music?.pause(v); if (loops) loops.paused = v; }); },
    place(level) { reste(); const p = whereIs(level); if (p) { want.told = true; /* un lieu qui emprunte son air attend tout de même son propre morceau */ safe(() => settle(p.place, p.bare, p.slide, Object.hasOwn(TRACKS, level) ? level as MusicId : undefined)); } if (want.hush && !p?.slide) safe(() => hush(null, .5)); },
    helm(k) { want.helm = clamp(k, 0, 1); safe(() => g?.setHelm(want.helm)); },
    peur(k) { want.peur = clamp(k, 0, 1); safe(() => g?.setPeur(want.peur)); },
    tension(v, from) { want.tension = clamp(v, 0, 1); if (danger) danger.from = from ?? null; },
    hush(s, back = 1.5) { safe(() => hush(s, Math.max(0, back))); },
    echo(v) { want.echo = clamp(v, 0, 1); if (voices) voices.echo = want.echo; safe(() => g?.setEcho(want.echo)); },
    sfx(id: SfxId, o?: SfxOpts) { if (g && sonne()) safe(() => { if (id === 'capture_ecrase' || (id === 'lantern_snuff' && voices!.taken(o))) { danger!.still(); air!.gasp(); if (want.hush) hush(null, 0); } voices!.play(id, o); air!.answer(id, o); }); },
    loop(key, id, o) {
      // la note tenue sonne d'elle-même partout : cet appel la baisse, la pose ou la coupe, null la rend
      if (id === 'note') { want.note = o; held?.ask(o); return; }
      if (o) want.loops.set(key, [id, o]); else want.loops.delete(key); safe(() => loops?.set(key, id, o));
    },
    listener(x, y) { ear.x = x; ear.y = y; },
    volumes(v) { want.vol = { ...v }; safe(volumes); },
    update(dt) { if (g && sonne()) safe(() => { music!.hold(voices!.sealed()); loops!.update(air!.update(dt, want.tension)); danger!.update(want.tension, dt); music!.update(dt, want.tension, want.echo); held!.update(music!.sounding && !want.hush, ear, want.music === 'generique'); }); },
  };
}
