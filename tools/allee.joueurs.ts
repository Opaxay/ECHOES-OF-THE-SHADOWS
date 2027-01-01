/** LES JOUEURS DE L'ALLÉE : un passage de la nef par de vraies entrées, du seuil à la porte, et ce qu'on en retient. Le tableau : tools/allee.ts ; les essais : tests/allee.test.ts. */
import { MODELS } from '../src/art/models/index';
import { createInput } from '../src/input/input';
import dortoir from '../src/levels/dortoir';
import { createWorld } from '../src/world/index';
import { quietAudio } from '../src/world/quiet';
import { Robot } from '../src/world/robot';

/** Du seuil à la porte, sans rien toucher par terre : tout droit dans l'axe, et l'on contourne le poêle et la chaîne. */
const ROUTE = [[300, 1062], [240, 1000], [240, 837], [240, 760], [244, 690], [196, 640], [186, 572], [220, 500], [304, 440], [304, 392], [240, 330], [300, 240], [382, 196]] as const;
export interface Passage { arrive: boolean; pris: boolean; y: number; s: number; remue: number; debout: number; glas: number; avant: number; ou: string }
/** `i` sur `N` : le départ, décalé dans l'heure. */
export function passage(joueur: string, i: number, N = 10): Passage {
  const log: string[] = [], input = createInput(), w = createWorld({ audio: quietAudio(log), input, models: MODELS, neuf: () => dortoir() }); w.enter(dortoir(), 'nef', { bag: [], grace: 0, flags: { dortoir_cloche: 1, vu_cape: 1 }, journal: [], playSeconds: 0 });
  let pris = false, t0 = 0, vu = 1e9, entendu = 1e9, remue = new Set<string>(), debout = new Set<string>(), glas = 0, yp = 0, tp = 0, par = ''; const sfx = w.audio.sfx; w.audio.sfx = (id, o) => { if ((id === 'watcher_toll' || id === 'watcher_alert') && !pris) { glas++; entendu = Math.min(entendu, w.time); } return sfx.call(w.audio, id, o); };
  const r = new Robot({ world: w, input, step: () => { input.update(); w.step(); for (const q of w.watchers) { if (!q.standing || q.id === 'sonneur') continue; if (q.anim === 'remue') remue.add(q.id); else if (!/^(dort_debout|salue|chevet_)/.test(q.anim)) { if (!debout.has(q.id)) vu = Math.min(vu, w.time); debout.add(q.id); } if (q.anim === 'remue') vu = Math.min(vu, w.time); } if (!pris && (w.player.frozen || w.watchers.some(q => q.anim === 'avale'))) { pris = true; yp = w.player.pos.y; tp = w.time - t0; par = w.watchers.find(q => /avale|charge|barre|ferme/.test(q.anim))?.id ?? '?'; } } });
  r.wait(.3); r.wait(i * 5.4 / N); t0 = w.time; const baissees = () => w.watchers.some(q => q.anim === 'salue'), fin = () => pris || w.player.pos.y < 250, dernier = { x: 300, y: 1062 };
  const vers = (ok: () => boolean) => { const c = ROUTE.find(([, y]) => y < w.player.pos.y - 8) ?? ROUTE.at(-1)!; void ok; dernier.x = c[0]; dernier.y = c[1]; const p = w.player.pos, d = Math.hypot(c[0] - p.x, c[1] - p.y); input.injectMove({ x: (c[0] - p.x) / d, y: (c[1] - p.y) / d }); r.step(); };
  if (joueur === 'court') r.press('sprint', true); if (joueur === 'cape') r.press('veil', true);
  if (joueur === 'droit' || joueur === 'court' || joueur === 'cape') for (let k = 0; k < 60 * 60 && !fin(); k++) vers(() => true);
  // il marche presque tout le temps : il ne se fige que dans la dernière seconde avant l'heure, le temps qu'elle pardonne
  else if (joueur === 'presque') { let coup = -99, bas = false; for (let k = 0; k < 60 * 60 && !fin(); k++) { const b = baissees(); if (b && !bas) coup = w.time; bas = b; if (coup > 0 && w.time - coup > 4.4) { input.injectMove({ x: 0, y: 0 }); r.step(); } else vers(() => true); } }
  // il réagit en .3 s et s'arrête à 1,7 s du coup ; celui qui s'arrête mal fait un demi-pas de plus que ce que l'heure couvre
  else for (let h = 0; h < 30 && !fin(); h++) { r.until(() => !baissees() || fin(), 3); r.until(() => baissees() || fin(), 7); const t = w.time, va = joueur === 'mal' ? 1.95 + .25 : 1.7; r.wait(.3); while (!fin() && w.time - t < va) vers(() => true); input.injectMove({ x: 0, y: 0 }); r.step(2); }
  input.injectMove({ x: 0, y: 0 }); return { arrive: !pris, pris, y: Math.round(pris ? yp : w.player.pos.y), s: +(pris ? tp : w.time - t0).toFixed(1), remue: remue.size, debout: debout.size, glas, avant: pris ? +(t0 + tp - Math.min(vu, 1e8)).toFixed(1) : 0, ou: par };
}
