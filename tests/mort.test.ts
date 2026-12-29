/**
 * La mort, lieu par lieu : on joue la vraie solution jusqu'à un point du chemin, on meurt, et la salle doit être celle d'un joueur qui n'y a encore rien fait.
 * Puis on la finit. Les morts elles-mêmes (extinction, vide, soleil) sont essayées dans world.mort.test.ts.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { MODELS } from '../src/art/models/index';
import type { SaveData, Silence } from '../src/core/types';
import { createInput } from '../src/input/input';
import { createWorld } from '../src/world/index';
import { quietAudio } from '../src/world/quiet';
import { Robot } from '../src/world/robot';
import { LIEUX, SOLUTION } from '../tools/singe';
import { bodies } from './world.kit';

const ACQUIS = { flags: { avant: 7 } as Record<string, number>, grace: .1, journal: ['temoin'], playSeconds: 60 }, STOP = new Error('assez joué'), RATE = new Error('pris');

function partie(lieu: string, point = 'start', keep: Partial<SaveData> = {}) {
  const ici = LIEUX[lieu]!, input = createInput(), boucles = new Set<string>(), son = { tu: null as Silence | null }, saves: SaveData[] = []; let fini = false, reste = Infinity, pas = 0, morts = 0, joue = false;
  const audio = { ...quietAudio(), hush: (s: Silence | null) => { son.tu = s; }, loop: (cle: string, _id: string, o: unknown) => { if (o) boucles.add(cle); else boucles.delete(cle); } };
  const w = createWorld({ audio, input, models: MODELS, chars: bodies(), neuf: () => ici.make(), onSave: d => { saves.push(structuredClone(d)); }, onGoto: () => { fini = true; }, onEnd: () => { fini = true; } });
  w.enter(ici.make(), point, structuredClone({ bag: [...ici.bag], ...ACQUIS, ...keep }) as never);
  const step = () => { if (fini || reste-- <= 0) throw STOP; pas++; input.update(); w.step(); const m = w.reprise.salle!.morts, pris = m > morts; morts = m; if (pris && joue) throw RATE; }, r = new Robot({ world: w, input, step });
  const libre = () => { for (let i = 0; i < 5400 && (w.player.frozen || w.inEcho || w.inSnuff); i++) step(); };
  const lache = () => { input.injectMove({ x: 0, y: 0 }); input.injectAim(null); for (const a of ['use', 'lantern', 'bell', 'veil', 'raise', 'sprint', 'cancel'] as const) input.inject(a, false); };
  /** joue la solution pendant `n` pas au plus ; rend ceux qu'elle a pris */
  const jouer = (n = Infinity) => { const de = pas; reste = n; try { for (let k = 0; k < 6; k++) { libre(); joue = true; try { SOLUTION[lieu]!(r, w, input, libre); } catch (e) { if (e !== RATE) throw e; /* le joueur s'est fait prendre pour de bon : il recommence, comme tout le monde */ } joue = false; lache(); } } catch (e) { if (e !== STOP) throw e; } reste = Infinity; joue = false; lache(); return pas - de; };
  const mourir = () => { w.recommencer(); const de = pas; do step(); while ((!w.hero.canAct || w.player.frozen) && pas - de < 600); const s = (pas - de) / 60; while (pas - de < 240) step(); return s; };
  return { w, son, boucles, saves, jouer, mourir, fini: () => fini };
}
type Partie = ReturnType<typeof partie>;
/** Tout ce qu'un reste de l'essai d'avant pourrait changer. */
const etat = ({ w, son, boucles }: Partie) => { const p = w.player, n = (v: number) => Math.round(v * 10) / 10 + 0, l = w.lantern; return {
  point: w.checkpointId, sac: p.bag, drapeaux: { ...w.flags, vu_course: 0 /* une touche déjà montrée reste sue */ }, nature: w.grace, carnet: w.journal, heros: [n(p.pos.x), n(p.pos.y), n(p.z), p.frozen, p.visible, p.hasLantern, p.hasHelmet, p.helmet, p.hasBell, p.anim, p.charge], lanterne: [l.lit, l.carried, l.carried || [n(l.pos.x), n(l.pos.y), n(l.pos.z)]],
  objets: w.objects.map(o => [o.model, n(o.pos.x), n(o.pos.y), n(o.pos.z), o.yaw, o.flip, w.pickable(o)].join(' ')).sort(), feux: w.braziers.map(b => [b.id, b.lit]), lampes: w.lamps.map(q => [q.id, q.lit, q.carried]), lumieres: w.lights.map(q => q.id).sort(),
  gens: [...w.puppets.values()].map(q => [q.kind, q.anim, n(q.x)].join(' ')).sort(), veilleurs: w.watchers.map(v => [v.id, v.state]), prises: w.hotspots.map(h => [h.id, h.enabled]), sols: [...w.beliefs.solids.values()].filter(q => q.on).map(q => q.id).sort(), murs: w.room.solids.length, toiles: w.room.screens.length, images: w.extraSprites.length,
  cadre: [w.camera.focus === null, w.camera.bounds], soleil: w.sunHurts, voile: [w.post.fade, w.post.snuff, w.post.flash, w.heroFade], silence: son.tu, boucles: [...boucles].sort(),
}; };

describe('mourir remet la salle à zéro, et on peut encore la finir', () => {
  // la salle des lampes tire au sort la place de notre cloche : sans la même graine, « 90 % du chemin » pouvait déjà être la sortie
  beforeEach(() => { let g = 7; vi.spyOn(Math, 'random').mockImplementation(() => (g = (g * 16807) % 2147483647) / 2147483647); });
  afterEach(() => { vi.restoreAllMocks(); });
  for (const lieu of ['lavoir', 'cour', 'grenier', 'route', 'attelage', 'fenetre', 'murs', 'lampes']) for (const part of [.3, .6, .9]) it(`${lieu}, à ${part * 100} % du chemin`, { timeout: 240_000 }, () => {
    const long = (durees[lieu] ??= (() => { const j = partie(lieu), n = j.jouer(); expect(j.fini(), 'la solution finit le lieu').toBe(true); return n; })());
    const j = partie(lieu); j.jouer(Math.round(long * part)); expect(j.fini()).toBe(false); const attente = j.mourir(), s = j.w.reprise.salle!; expect(attente).toBeLessThan(3.3); expect(s.morts).toBeGreaterThan(0);
    // une seule salle, sauf la route (un pli, une salle) et la chambre des lampes, où ce qu'on y a vécu compte dès la salle suivante
    if (lieu !== 'route' && lieu !== 'lampes') { expect(s.checkpoint).toBe('start'); expect(s.flags).toEqual(ACQUIS.flags); } expect(j.w.flags.avant).toBe(7); if (lieu !== 'lampes') expect([s.grace, s.journal.includes('temoin')]).toEqual([.1, true]); expect(j.saves.at(-1)!.salle!.morts).toBe(s.morts);
    // la même salle, pour qui y meurt à peine entré
    const { morts: _, level: __, checkpoint, ...keep } = s, neuf = partie(lieu, checkpoint, keep as Partial<SaveData>); neuf.jouer(1); neuf.mourir(); expect(etat(j)).toEqual(etat(neuf));
    j.jouer(); expect(j.fini(), 'finir après la mort').toBe(true);
  });
});
const durees: Record<string, number> = {};
