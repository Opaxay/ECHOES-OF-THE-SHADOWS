/**
 * Un appui, un coup ; deux appuis rapprochés, deux coups. Un lieu guette souvent la touche pendant sa propre scène : l'appui qui la lance ne doit pas y compter une seconde fois.
 */
import { readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { chargerPublic } from '../src/art/public';
import { MODELS } from '../src/art/models/index';
import type { ItemId, SfxOpts } from '../src/core/types';
import { createInput } from '../src/input/input';
import type { Level, World } from '../src/levels/api';
import arche from '../src/levels/arche';
import atelier from '../src/levels/atelier';
import attelage from '../src/levels/attelage';
import { CHEVET, CRANS } from '../src/levels/attelage.room';
import coulisses from '../src/levels/coulisses';
import cour from '../src/levels/cour';
import dessous from '../src/levels/dessous';
import dortoir from '../src/levels/dortoir';
import fonderie from '../src/levels/fonderie';
import lampes from '../src/levels/lampes';
import { LAMPES_GEO } from '../src/levels/lampes.room';
import porte from '../src/levels/porte';
import salle from '../src/levels/salle';
import seuil from '../src/levels/seuil';
import { createWorld } from '../src/world/index';
import { quietAudio } from '../src/world/quiet';
import { Robot } from '../src/world/robot';
import { bodies, play } from './world.kit';

const chars = bodies();
interface Vu { w: World; r: Robot; /** fois où ce geste repart du début */ geste(nom: string): number; sons: { id: string; o: SfxOpts }[] }
function lieu(level: Level, point: string, o: { bag?: ItemId[]; flags?: Record<string, number> } = {}): Vu {
  const input = createInput(), sons: Vu['sons'] = [], audio = { ...quietAudio(), sfx: (id: string, q?: SfxOpts) => { sons.push({ id, o: q ?? {} }); } }, w = createWorld({ audio, input, models: MODELS, chars } as never), gestes: string[] = []; let avant: string | null = null;
  w.enter(level, point, { bag: [0, 1, 2, 3].map(i => o.bag?.[i] ?? null), grace: 0, flags: { ...o.flags }, journal: [], playSeconds: 0 } as never);
  const r = new Robot({ world: w, input, step: () => { input.update(); w.step(); const a = w.player.anim ?? null; if (a && a !== avant) gestes.push(a); avant = a; } }); r.wait(.3); r.until(() => !w.player.frozen, 12); r.wait(.3);
  return { w, r, geste: n => gestes.filter(g => g === n).length, sons };
}
/** `coups` : ce que le lieu a fait depuis le début */
interface Essai { nom: string; va(): Vu; point: string; /** ce n'est pas un point : la main sur ce que montre la souris */ vise?: { x: number; y: number }; coups(v: Vu): number }
const knock = (v: Vu) => v.geste('knock'), force = (v: Vu) => v.geste('push_rotate');
const ESSAIS: Record<string, Essai[]> = {
  arche: [{ nom: 'une porte', va: () => lieu(arche(), 'start'), point: 'm1', coups: knock }],
  attelage: [{ nom: 'la traverse', va: () => { const v = lieu(attelage(), 'tete', { flags: { at_cran: CRANS, at_aig: 1, at_vu: 1, at_ou: 600, at_roule: 3 } }); v.r.walkTo(CHEVET.x + 4, CHEVET.y, { near: 3 }); return v; }, point: 'bois', coups: knock }],
  coulisses: [{ nom: 'la porte de la rue', va: () => lieu(coulisses(), 'start'), point: 'rue', coups: force }],
  dessous: [{ nom: 'la porte', va: () => lieu(dessous(), 'loge'), point: 'porte', coups: knock }],
  'dessous.roue': [{ nom: 'la roue des machines', va: () => lieu(dessous(), 'pont'), point: 'tambour', coups: force }],
  dortoir: [{ nom: 'un bout de chaîne', va: () => { const v = lieu(dortoir(), 'poele', { flags: { dortoir_cloche: 1, vu_cape: 1 } }); (v.w as unknown as { hero: { teleport(at: { x: number; y: number }): void } }).hero.teleport({ x: 431, y: 676 }); v.r.wait(.3); return v; }, point: 'chaine1', coups: force }],
  fonderie: [{ nom: 'le chariot', va: () => lieu(fonderie(), 'porte', { bag: ['habit'] }), point: 'chariot_s', coups: v => v.sons.filter(s => s.id === 'wheel').length }],
  lampes: [{ nom: 'une jarre de la loge', va: () => lieu(lampes(), 'loge'), point: '', vise: { x: LAMPES_GEO.jarres[0]!.x, y: LAMPES_GEO.jarres[0]!.y - 8 }, coups: v => v.sons.filter(s => s.id === 'knock' && s.o.gain === .5).length }],
  porte: [{ nom: 'la grande cloche', va: () => lieu(porte(), 'page', { bag: ['grand_cerfvolant', 'bobine'] }), point: 'cloche_o', coups: v => v.sons.filter(s => s.id === 'wheel').length }],
  salle: [{ nom: 'la porte', va: () => lieu(salle(), 'start'), point: 'porte', coups: knock }, { nom: 'le treuil', va: () => lieu(salle(), 'start'), point: 'treuil', coups: force }],
  seuil: [{ nom: 'la porte', va: () => lieu(seuil(), 'start'), point: 'porte', coups: knock }],
};
/** Ils guettent la touche sans qu'un appui sur un point y mène : rien à compter. */
const SANS = { bloque: 'les lieux qui forcent sont essayés un par un', 'foyer.porte': 'deux coups et deux coups, écrits d\'avance', 'frise.vie': 'aucun point : la touche seule', grenier: 'un appui dans le vide', route: 'chaque porte ne se frappe qu\'une fois', toucher: 'essayé par les lieux qui s\'en servent' };

describe('un appui, un coup', { timeout: 120_000 }, () => {
  it('la scène que lance un appui ne le voit pas ; le suivant, si', () => {
    for (const n of [1, 2]) {
      let vus = 0, lance = 0, w!: World; const o = play({ chars, init: q => { q.hotspots.push({ id: 'h', x: 200, y: 170, r: 40, enabled: true }); q.player.pos = { x: 200, y: 195 }; w = q; }, level: { onUse: () => { lance++; w.run((function* () { w.player.frozen = true; for (let i = 0; i < 60; i++) { if (w.input.pressed('use')) vus++; yield 0; } w.player.frozen = false; })()); } } }), { robot: r } = o;
      expect(r.use('h')).toBe(true); r.step(12); if (n === 2) r.tap('use'); r.wait(1.2); expect(lance).toBe(1); expect(vus).toBe(n - 1);
    }
  });
  for (const [id, essais] of Object.entries(ESSAIS)) for (const { nom, va, point, vise, coups } of essais) it(`${id} : ${nom}`, async () => {
    if (id === 'salle') await chargerPublic();
    for (const n of [1, 2]) { const v = va(), de = coups(v); if (vise) { v.r.aim(vise.x, vise.y); v.r.step(3); v.r.tap('use'); } else expect(v.r.use(point), 'à portée').toBe(true); v.r.step(12); if (n === 2) v.r.tap('use'); v.r.wait(vise ? 9 : 4); expect(coups(v) - de, `${n} appui(s)`).toBe(n); }
  });
  it('cour : le treuil donne un élan, deux en donnent plus', () => {
    const va = (n: number) => { const v = lieu(cour(), 'start'); Object.assign(v.w.watchers[0]!, { state: 'script', pos: { x: 60, y: 284 } }); const b = () => v.w.objects.find(o => o.model === 'barque')!.pos.x, x = b(); expect(v.r.use('treuil')).toBe(true); r2(v.r, n); return { px: Math.abs(b() - x), prises: v.geste('roue_prend') }; }, r2 = (r: Robot, n: number) => { r.wait(1); if (n === 2) r.tap('use'); r.wait(3); };
    const un = va(1), deux = va(2); expect(un.prises).toBe(1); expect(un.px).toBeGreaterThan(0); expect(deux.px).toBeGreaterThan(un.px * 1.4); expect(deux.px).toBeLessThan(un.px * 2.4);
  });
  it('atelier : un appui bref le fait s\'agenouiller une fois', () => {
    const v = lieu(atelier(), 'main'); let tenues = 0, avant = false; expect(v.r.use('main')).toBe(true); for (let i = 0; i < 120; i++) { v.r.step(); const t = !!v.w.holding; if (t && !avant) tenues++; avant = t; } expect(tenues).toBeLessThanOrEqual(1); expect(v.geste('kneel')).toBeLessThanOrEqual(1);
  });
  it('tout lieu qui guette la touche pendant sa scène est essayé ici', () => {
    const src = new URL('../src/levels/', import.meta.url), guettent = readdirSync(src).filter(f => f.endsWith('.ts') && /pressed\('use'\)|new Bloque\(/.test(readFileSync(new URL(f, src), 'utf8'))).map(f => f.slice(0, -3)); expect(guettent.filter(f => !(f in ESSAIS) && !(f in SANS))).toEqual([]);
  });
});
