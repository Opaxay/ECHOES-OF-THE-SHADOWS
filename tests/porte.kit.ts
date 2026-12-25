/** La porte de la plaine, jouée par de vraies entrées, sans interface : le registre finit chaque étape aussitôt. */
import { MODELS } from '../src/art/models/index';
import type { ItemId } from '../src/core/types';
import { createInput } from '../src/input/input';
import porte from '../src/levels/porte';
import { createWorld } from '../src/world/index';
import { quietAudio } from '../src/world/quiet';
import { Robot } from '../src/world/robot';

export const SAC: ItemId[] = ['grand_cerfvolant', 'bobine'];
export function partie(point = 'start', o: { bag?: ItemId[]; flags?: Record<string, number> } = {}) {
  const sons: string[] = [], fins: string[] = [], points: string[] = [], silences: (number | null)[] = [], airs: string[] = [], input = createInput();
  const audio = { ...quietAudio(), sfx: (id: string) => { sons.push(id); }, music: (id: string) => { airs.push(id); }, musicPart: (n: number) => { airs.push(`couplet ${n}`); }, hush: (h: { depth?: number } | null) => { silences.push(h ? h.depth ?? 1 : null); } };
  const w = createWorld({ audio, input, models: MODELS, onEnd: (n?: { level: string; checkpoint: string }) => { fins.push(n ? `${n.level}:${n.checkpoint}` : 'fin'); }, onSave: (d: { checkpoint: string }) => { points.push(d.checkpoint); } } as never);
  w.enter(porte(), point, { bag: [0, 1, 2, 3].map(i => (o.bag ?? (point === 'start' || point === 'page' ? SAC : []))[i] ?? null), grace: .2, flags: { ...o.flags }, journal: [], playSeconds: 0, traces: {} } as never);
  const r = new Robot({ world: w, input, step: () => { input.update(); w.step(); audio.update(1 / 60); } }); r.step(2);
  const libre = (s = 90) => r.until(() => !w.player.frozen, s), lampe = () => w.allLights().find(l => l.id === 'ronde:lui');
  /** passe la page du début, puis accroche au crochet `i` et lève de `n` crans */
  const page = () => { r.walkTo(270, 372); r.until(() => !!w.flags.porte_page, 5); return libre(); };
  const accrocher = (i: number, n: number) => { r.stow(); const ok = r.use(`clou${i}`); r.wait(.3); while ((w.flags.porte_cran ?? 0) !== n) if (!r.use('bobine')) return false; return ok; };
  return { w, r, input, sons, fins, points, silences, airs, libre, lampe, page, accrocher, cerf: () => w.objects.find(q => q.model === 'grand_cerfvolant'), sac: () => w.player.bag.filter(b => b) };
}
