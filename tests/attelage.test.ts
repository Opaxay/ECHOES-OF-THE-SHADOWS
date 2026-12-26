/** Le Grand Éteignoir joué par de vraies entrées, gardiens éveillés : le chemin entier, ce qui est facultatif, les erreurs, et chaque reprise. */
import { describe, expect, it } from 'vitest';
import type { SaveData } from '../src/core/types';
import type { CharFrame, CharSet } from '../src/art/chars';
import { MODELS } from '../src/art/models/index';
import { createInput } from '../src/input/input';
import attelage from '../src/levels/attelage';
import { File } from '../src/levels/attelage.file';
import { AIGUILLE, arret, ARRETS, BUTE, CHEVET, CLOCHE, CRANS, masse, PASSAGE, POSTE, queue, suivant, TRAVERSE, VIEUX } from '../src/levels/attelage.room';
import { createWorld } from '../src/world/index';
import { quietAudio } from '../src/world/quiet';
import { Robot } from '../src/world/robot';

function start(point = 'start', flags: Record<string, number> = {}, grace = 0) {
  const log: string[] = [], sons: { id: string; t: number }[] = [], saves: SaveData[] = [], gone: string[] = [], input = createInput(), audio = quietAudio(log), sfx = audio.sfx.bind(audio);
  audio.sfx = (id, o) => { sons.push({ id, t: w.time }); sfx(id, o); };
  const w = createWorld({ audio, input, models: MODELS, onSave: d => { saves.push(structuredClone(d)); }, onGoto: (l, c) => { gone.push(`${l}:${c}`); }, neuf: () => attelage() }), defaits = () => sons.filter(s => s.id === 'sun_wake').length;
  w.enter(attelage(), point, { bag: [], grace, flags: { ...flags }, journal: [], playSeconds: 0 }); const r = new Robot({ world: w, input, step: () => { input.update(); w.step(); } }); r.wait(.4);
  const cran = () => w.flags.at_cran ?? 0, gardes = () => w.watchers.filter(v => v.id.startsWith('haleur'));
  /** Laisser passer ce que le coup a réveillé : un, on s'écarte ; deux, on passe sous celui du rail pendant que l'autre longe le bord ; un en travers, on passe quand il est de l'autre côté. Rend le temps resté caché sans rien faire. */
  const cache = () => {
    if (!r.until(() => gardes().length > 0, 8)) return 0; const p = w.player.pos, v = gardes()[0]!;
    if (v.path.length > 1) { r.walkTo(POSTE.x - 92, 300, { near: 6 }); r.until(() => v.anim === 'listen' && v.pos.y < 250, 12); r.walkTo(POSTE.x + 76, 300, { near: 6 }); r.until(() => !gardes().length, 12); return 0; }
    if (gardes().length > 1) { r.wait(1.6); const [bas, haut] = [...gardes()].sort((a, b) => b.pos.y - a.pos.y) as [typeof v, typeof v], s = Math.sign(haut.pos.x - bas.pos.x); r.walkTo(p.x + s * 130, 300, { near: 6 }); } else r.walkTo(p.x + (v.pos.x > p.x ? -74 : 74), 298, { near: 4 });
    r.press('veil', true); const t0 = w.time; r.until(() => gardes().every(q => q.state === 'retour' || q.state === 'script'), 45); const seul = w.time - t0; r.until(() => !gardes().length, 20); r.press('veil', false); r.wait(.2); return seul;
  };
  /** Dans l'ombre de celui qui rentre, à pas de loup. */
  const suivre = (d = 48) => {
    r.press('veil', true); const vu = r.until(() => gardes()[0]?.state === 'retour', 45); let n = 0;
    while (gardes()[0] && w.player.pos.x < queue(cran()) + 4 && n++ < 3000) { const v = gardes()[0]!, s = w.ambience.sunDir, p = w.player.pos, tx = v.pos.x + s.x / s.y * d - p.x, ty = Math.min(306, v.pos.y + d) - p.y, l = Math.hypot(tx, ty); input.injectMove(l < 2 ? { x: 0, y: 0 } : { x: tx / l * Math.min(1, l / 6), y: ty / l * Math.min(1, l / 6) }); r.step(); }
    input.injectMove({ x: 0, y: 0 }); r.press('veil', false); r.wait(.4); return vu;
  };
  const sortir = () => { r.walkTo(1790, 236, { near: 4 }); r.walkTo(PASSAGE.x - 6, 190, { near: 4, seconds: 6 }); input.injectMove({ x: .1, y: -1 }); const ok = r.until(() => gone.length > 0, 6); input.injectMove({ x: 0, y: 0 }); return ok; };
  /** Tous les pas qui restent, en marchant avec eux. */
  const mener = () => { const l: number[] = []; let n = 0; while (cran() < CRANS && n++ < 12) { const vers = suivant(cran()); r.walkTo(queue(vers) + 300, 270, { near: 4 }); r.ring(); r.until(() => cran() === vers, 9); expect(cran()).toBe(vers); l.push(cache()); } return l; };
  const lever = (n = 2, s = .8) => { for (let i = 0; i < n; i++) { r.press('raise', true); r.wait(s); r.press('raise', false); r.wait(.5); } }, voiler = (s = 1.1) => { r.press('veil', true); r.wait(s); r.press('veil', false); r.wait(.1); };
  const rendre = () => { for (let i = 0; i < 3; i++) { r.use('cloche'); r.wait(1.2); } r.walkTo(CHEVET.x + 4, CHEVET.y, { near: 3 }); }, toc = (n = 3, f = 24) => { r.use('bois'); for (let i = 1; i < n; i++) { r.step(f - 2); r.tap('use'); } r.wait(.9); };
  return { w, r, sons, saves, gone, input, cran, gardes, cache, suivre, sortir, mener, lever, voiler, rendre, toc, defaits, pris: () => w.reprise.salle!.morts - defaits() };
}
const FIN = { at_cran: CRANS, at_aig: 1, at_vu: 1, at_ou: 600 };

describe('le Grand Éteignoir', { timeout: 180_000 }, () => {
  it('le chemin entier', () => {
    const j = start(), { w, r } = j, t0 = w.time; r.walkTo(230, 470, { near: 4 }); r.walkTo(340, 262, { near: 4 }); expect(w.checkpointId).toBe('masse'); r.ring(); r.wait(2.4); expect(j.cran()).toBe(1); r.walkTo(330, 304, { near: 3 });
    expect(j.suivre()).toBe(true); expect(w.shade(w.player.pos)).toBeGreaterThan(.95); expect(w.player.pos.x).toBeGreaterThan(queue(1) - 30); r.walkTo(queue(1) + 70, 280, { near: 4 }); expect(w.checkpointId).toBe('file');
    expect(r.use('levier')).toBe(true); r.wait(1.4); expect(w.flags.at_aig).toBe(1); const seul = j.mener(); expect(seul.length).toBe(ARRETS.length - 2); for (const s of seul) expect(s, 'attente, caché').toBeLessThan(8.5); expect(j.cran()).toBe(CRANS); expect(j.sortir()).toBe(true); expect(j.gone).toEqual(['fenetre:start']); expect([j.defaits(), j.pris()]).toEqual([0, 0]); expect(w.flags.vieil_eteigneur).toBe(-1); expect(w.grace).toBeLessThan(0); console.log('durée du robot', Math.round(w.time - t0), 's ; caché', seul.map(s => s.toFixed(1)).join(' '));
    // aucun son du lieu ne se répète à moins de deux secondes (les pas, la cloche et les gestes sont au joueur)
    const mien = /^(step_|bell$|lantern_|knock|watcher_|sun_|cape|crow|ping|choice_low|breath|item_|coeur_bronze|souffle_bronze)/, vus = new Map<string, number>(); for (const s of j.sons) if (!mien.test(s.id)) { const a = vus.get(s.id); if (a !== undefined) expect(s.t - a, s.id + ' à ' + s.t.toFixed(1)).toBeGreaterThan(1.9); vus.set(s.id, s.t); }
  });
  it('sans personne à suivre, le soleil ne se traverse pas', () => {
    for (const dy of [-.12, 0, .1]) { const { r, input, defaits, w } = start('masse', { at_cran: 1, at_vu: 1 }); r.walkTo(masse(1).x + 40, 250, { near: 3 }); r.wait(2); r.press('sprint', true); input.injectMove({ x: 1, y: dy }); r.wait(5); r.press('sprint', false); input.injectMove({ x: 0, y: 0 }); expect(defaits(), 'pente ' + dy).toBe(1); expect(w.player.pos.x).toBeLessThan(queue(1) - 40); expect(w.shade(w.player.pos)).toBeGreaterThan(.95); }
  });
  it('l’aiguille arrête la masse, le levier la libère', () => {
    const { w, r, cran, cache } = start('file', { at_cran: BUTE, at_vu: 1, at_ou: 260 }); for (let i = 0; i < 2; i++) { r.ring(); r.wait(2.6); expect(cran()).toBe(BUTE); cache(); } r.walkTo(AIGUILLE.levier.x + 10, AIGUILLE.levier.y + 20, { near: 4 }); expect(r.use('levier')).toBe(true); r.wait(1.4); r.walkTo(queue(BUTE + 1) + 120, 270, { near: 4 }); r.ring(); r.wait(2.6); expect(cran()).toBe(BUTE + 1);
  });
  it('à la course, on se défait à mi-chemin : loin de tout abri', () => {
    const { r, input, w } = start('masse', { at_cran: 1, at_vu: 1 }); r.walkTo(masse(1).x + 40, 250, { near: 3 }); r.wait(1); r.press('sprint', true); input.injectMove({ x: 1, y: 0 }); let x = 0, a = 0; for (let i = 0; i < 400 && !w.player.frozen; i++) { r.step(); x = w.player.pos.x; if (w.shade(w.player.pos) > .5) a = x; } expect(x - a).toBeGreaterThan(90); expect(queue(1) - 15 - x).toBeGreaterThan(100);
  });
  it('immobile et sans flamme, on n’est jamais pris, où qu’on ait sonné', () => {
    for (const [c, at_aig] of [[1, 0], [BUTE, 0], [BUTE, 1], [4, 1]] as const) for (const y of [223, 246, 270, 290]) for (const mode of ['posée', 'voilée']) {
      const { w, r, pris, defaits } = start('file', { at_cran: c, at_vu: 1, at_ou: 400, ...(at_aig ? { at_aig } : {}) }); w.hero.teleport({ x: Math.min(queue(suivant(c)) + 260, queue(c) + 600), y }); if (mode === 'posée') { w.lantern.carried = w.lantern.lit = w.player.hasLantern = false; w.lantern.pos = { x: 60, y: 700, z: 0 }; } else r.press('veil', true);
      r.tap('bell'); let pres = 99; for (let i = 0; i < 24 * 60; i++) { r.step(); for (const v of w.watchers) if (v.state !== 'script') pres = Math.min(pres, Math.hypot(v.pos.x - w.player.pos.x, v.pos.y - w.player.pos.y)); } expect(pris() + defaits(), `${c} ${y} ${mode}`).toBe(0); if (c !== BUTE || at_aig) expect(pres, 'il passe tout près').toBeLessThan(c === 4 ? 400 : 90);
    }
  });
  it('chargé, on se voile et on ne bouge plus : il renonce vite', () => {
    let charges = 0;
    for (const cran of [1, 4]) for (const y of [226, 250, 275, 300]) {
      const { w, r, gardes, pris } = start('file', { at_cran: cran, at_vu: 1, at_ou: 400, at_bute: 1, ...(cran > 1 ? { at_aig: 1 } : {}) }); w.hero.teleport({ x: Math.min(queue(suivant(cran)) + 260, queue(cran) + 620), y }); r.wait(.3); r.tap('bell'); r.until(() => gardes().length > 0, 16);
      let cape = 0, contre = 0;
      for (let i = 0; i < 22 * 60; i++) {
        const p = w.player.pos, d = Math.min(...gardes().map(v => Math.hypot(v.pos.x - p.x, v.pos.y - p.y))); if (!cape && gardes().some(v => v.state === 'charge') && d < 70) { cape = 1; charges++; } r.press('veil', !!cape); r.step(); if (cape && d < 24 && gardes().some(v => v.state === 'charge' || v.state === 'cherche')) contre++;
      }
      expect(cape && pris(), `arrêt ${cran}, y ${y}`).toBe(0); expect(contre / 60, `arrêt ${cran}, y ${y}`).toBeLessThan(3);
    }
    expect(charges).toBeGreaterThan(2);
  }, 60000);
  it('il court aussi vite que nous quand il nous entend courir, jamais plus : celui qu’on suit comme celui qui barre le chemin', () => {
    for (const cran of [1, 4]) {
      const { w, r, input, gardes } = start('file', { at_cran: cran, at_vu: 1, at_ou: 400, at_bute: 1, ...(cran > 1 ? { at_aig: 1 } : {}) }); w.lantern.lit = w.lantern.carried = false; w.lantern.pos = { x: 60, y: 300, z: 0 };
      r.tap('bell'); expect(r.until(() => gardes().some(v => v.state === 'cherche' || v.state === 'ronde'), 24)).toBe(true); r.wait(.3); const v = gardes()[0]!; w.hero.teleport({ x: queue(w.flags.at_cran!) + 60, y: 280 }); v.pos = { x: w.player.pos.x + 330, y: 250 };
      const l: { x: number; y: number }[] = []; let vite = 0; for (let i = 0; i < 260; i++) { w.noise({ ...w.player.pos }, 400); r.press('sprint', true); input.injectMove({ x: i % 40 < 20 ? 1 : -1, y: 0 }); r.step(); l.push({ ...v.pos }); if (l.length > 60) { const q = l.shift()!; vite = Math.max(vite, Math.hypot(v.pos.x - q.x, v.pos.y - q.y)); } }
      expect(vite, `arrêt ${cran}`).toBeGreaterThan(80); expect(vite, `arrêt ${cran}`).toBeLessThan(93);
    }
  });
  it('un coup pour rien ne fait attendre personne', () => {
    { const { w, r, gardes } = start('file', { at_cran: BUTE, at_vu: 1, at_ou: 260 }); r.ring(); expect(r.until(() => gardes().length > 0, 8)).toBe(true); r.press('veil', true); expect(r.until(() => !gardes().length, 20)).toBe(true); for (let i = 0; i < 3; i++) { r.ring(); r.wait(5); expect(gardes().length).toBe(0); } expect(w.player.frozen).toBe(false); }
    { const { r, gardes } = start('tete', FIN); for (let i = 0; i < 3; i++) { r.ring(); r.wait(5); expect(gardes().length).toBe(0); } }
  });
  it('autour de celui qui est tombé, on passe partout', () => {
    const { w, r } = start('tete', FIN), va = (x: number, y: number) => { r.walkTo(x, y, { near: 4, seconds: 6 }); expect(Math.hypot(w.player.pos.x - x, w.player.pos.y - y), `${x} ${y}`).toBeLessThan(6); };
    va(1660, 300); va(1800, 300); va(1772, 272); va(1782, 262); va(1748, 268); va(1700, 264); va(1660, 284); va(1720, 300); va(1764, 284); va(1764, 262); va(1764, 300);
    // tout droit, sans chercher son chemin : on glisse
    for (const [x, y, dx, dy] of [[1660, 284, 1, 0], [1664, 278, 1, .3], [1800, 283, -1, 0], [1770, 300, -1, -.4], [1668, 283, 1, 0]] as const) { w.hero.teleport({ x, y }); const input = (w as unknown as { input: ReturnType<typeof createInput> }).input; input.injectMove({ x: dx, y: dy }); r.wait(2.6); input.injectMove({ x: 0, y: 0 }); expect(Math.abs(w.player.pos.x - x), `${x} ${y}`).toBeGreaterThan(110); }
    for (const [x, y, dy] of [[1700, 300, -1], [1730, 264, 1], [1718, 302, -1]] as const) { w.hero.teleport({ x, y }); const input = (w as unknown as { input: ReturnType<typeof createInput> }).input; input.injectMove({ x: 0, y: dy }); r.wait(2); input.injectMove({ x: 0, y: 0 }); expect(Math.abs(w.player.pos.y - y), `${x} ${y}`).toBeGreaterThan(24); }
  });
  it('quand on sonne l’adieu, tous se tournent vers lui, et y restent tant qu’on est là', () => {
    const { w } = start('tete', FIN), f = new File(w, null, 0), passe = (s: number) => { for (let i = 0; i < s * 60; i++) f.update(1 / 60, 0, 0); }, tournes = () => f.hommes.filter(h => h.pose === 'tourne' && f.libre(h)).length; f.tourner(VIEUX.x); passe(4); expect(tournes()).toBe(f.hommes.length); f.tous('tire'); passe(30); expect(tournes()).toBe(f.hommes.length); f.saluer(14); passe(1); f.retourner(); passe(4); expect(tournes()).toBe(0); expect(f.hommes.every(h => !f.libre(h))).toBe(true);
  });
  it('chacun a toujours une image, quoi qu’on interrompe', () => {
    const px = () => ({ w: 2, h: 2, data: new Uint8ClampedArray(16).fill(255) }), image = (): CharFrame => ({ surface: { albedo: px(), geo: px(), mat: px() }, ax: 1, ay: 1 }) as CharFrame, set = {} as Record<string, unknown>;
    for (const [c, n] of [['attele_e', 8], ['attele2_e', 8], ['tire_e', 25], ['force_e', 25], ['detele_e', 31], ['rattele_e', 33], ['incline_e', 35], ['spin_cw', 32], ['idle_s', 12], ['salue_s', 41], ['shade', 16], ...Array.from({ length: 16 }, (_, i) => [`leg_walk_${i}`, 16] as const)] as const) set[c] = { fps: 8, loop: false, frames: Array.from({ length: n }, image) };
    const { w } = start('tete', FIN), f = new File(w, set as unknown as CharSet, 0), passe = (s: number, quoi: string) => { for (let i = 0; i < s * 60; i++) { f.update(1 / 60, 0, 0); for (const h of f.hommes) expect(h.sprite.frame?.surface, `${quoi}, ${h.pose} ${h.t.toFixed(2)}`).toBeDefined(); } };
    for (const s of [.1, .5, 1, 1.6, 4]) { f.tourner(VIEUX.x); passe(s, 'se tourne ' + s); f.saluer(8); passe(s, 'salue ' + s); f.retourner(); passe(s, 'reprend ' + s); f.tous('dresse', .1); passe(s, 'se dresse ' + s); f.tous('force'); passe(s, 'force ' + s); }
    f.joue(f.hommes[4]!, 'rattele'); f.tourner(VIEUX.x); passe(6, 'rentré'); expect(f.hommes[4]!.pose).toBe('tourne'); f.saluer(23); passe(3, 'révérence');
  });
  it('chaque reprise est à l’ombre, où qu’en soit la masse, et tout y est encore à faire', () => {
    for (let c = 0; c <= CRANS; c++) for (const id of ['masse', 'file', ...(c === CRANS ? ['tete'] : []), ...(c ? [] : ['start'])]) for (const at_ou of [40, 300, 600]) { const { w, r } = start(id, { at_cran: c, at_vu: 1, at_ou, at_aig: c > BUTE ? 1 : 0 }); expect(w.shade(w.player.pos), `${id} ${c}`).toBeGreaterThan(.95); expect(w.player.frozen).toBe(false); const x = w.player.pos.x; r.walkTo(x + 30, w.player.pos.y - 4, { seconds: .6 }); expect(w.player.pos.x - x, `${id} ${c} libre`).toBeGreaterThan(10); }
    { const j = start('masse', { at_cran: 3, at_vu: 1 }); j.r.ring(); j.r.wait(2.4); j.r.walkTo(masse(3).x - 10, 304, { near: 3 }); expect(j.suivre()).toBe(true); expect(j.w.player.pos.x).toBeGreaterThan(queue(3) - 30); expect(j.defaits() + j.pris()).toBe(0); }
    { const j = start('tete', FIN); expect(j.sortir()).toBe(true); expect(j.defaits()).toBe(0); }
  });
  it('on reprend la partie là où elle a été gardée', () => {
    const j = start('file', { at_cran: 1, at_vu: 1, at_ou: 300, at_aig: 1 }); j.r.ring(); j.r.wait(4.6); const s = j.saves.at(-1)!; expect(s.flags.at_cran).toBe(3); const k = start(s.checkpoint, s.flags); expect(k.cran()).toBe(3); expect(Math.abs(k.w.player.pos.x - j.w.player.pos.x)).toBeLessThan(80); expect(k.w.shade(k.w.player.pos)).toBeGreaterThan(.95);
  });
  it('une partie gardée quand elle s’arrêtait partout reste bonne', () => {
    expect([0, 1, 2, 3, 4, 5, 6, 7, 9, NaN, -2].map(c => arret(c, true))).toEqual([0, 1, 1, 3, 4, 4, 4, 7, 7, 0, 0]); expect([4, 7].map(c => arret(c, false))).toEqual([BUTE, BUTE]);
    const j = start('file', { at_cran: 6, at_vu: 1, at_ou: 600, at_aig: 1 }); expect(j.cran()).toBe(4); expect(j.w.shade(j.w.player.pos)).toBeGreaterThan(.95); j.mener(); expect(j.sortir()).toBe(true); expect(j.pris() + j.defaits()).toBe(0);
  });
  it('chaque arrêt réveille autre chose', () => {
    const qui = (at_cran: number, at_aig: number, at_ou = 380) => { const j = start('file', { at_cran, at_vu: 1, at_ou, ...(at_aig ? { at_aig } : {}) }), x = j.w.player.pos.x; j.r.ring(); expect(j.r.until(() => j.gardes().length > 0, 14)).toBe(true); j.r.wait(1.8); return { x, j, l: j.gardes().map(v => ({ x: v.pos.x, y: v.pos.y, points: v.path.length })).sort((a, b) => a.x - b.x) }; };
    { const { x, l } = qui(1, 0); expect(l.length).toBe(1); expect(l[0]!.x).toBeLessThan(x); } // un, qui vient de derrière
    { const { j, l } = qui(BUTE, 0); expect(j.cran()).toBe(BUTE); expect(l.length).toBe(1); expect(Math.abs(l[0]!.x - AIGUILLE.levier.x)).toBeLessThan(40); } // retenue : le bruit du levier l'attire
    { const { x, l } = qui(BUTE, 1); expect(l.length).toBe(2); expect(l[0]!.x).toBeLessThan(x); expect(l[1]!.x).toBeGreaterThan(x); expect(l[1]!.y - l[0]!.y).toBeGreaterThan(20); } // deux, un de chaque côté, chacun son chemin
    { const { j, l } = qui(4, 1); expect(j.cran()).toBe(CRANS); expect(l.length).toBe(1); expect(l[0]!.points).toBe(2); expect(Math.abs(l[0]!.x - POSTE.x)).toBeLessThan(30); } // le plus grand pas, puis un en travers
    // de l'ombre de la masse, il y a toujours quelqu'un à suivre ; elle, on marche avec
    for (const c of ARRETS.filter(a => a !== BUTE)) { const j = start('masse', { at_cran: c, at_vu: 1, at_aig: c > BUTE ? 1 : 0 }); j.r.ring(); for (let k = c + 1; k <= suivant(c); k++) { j.r.wait(.9); j.r.walkTo(masse(k).x - 10, 290, { near: 6 }); j.r.wait(.3); } j.r.until(() => j.w.flags.at_cran === suivant(c), 9); j.r.walkTo(masse(suivant(c)).x - 10, 300, { near: 6 }); expect(j.suivre(), 'suivre ' + c).toBe(true); expect(j.w.player.pos.x, 'suivre ' + c).toBeGreaterThan(queue(suivant(c)) - 30); expect(j.defaits() + j.pris(), 'suivre ' + c).toBe(0); }
  });
  it('sonner trop tôt, au bout de l’ombre, n’enferme personne au soleil', () => {
    const { w, r, defaits, cran } = start('start'); let loin = 0; for (let i = 0; i < 3; i++) { r.ring(); r.until(() => { loin = Math.max(loin, cran()); return false; }, 2.4); } expect(loin).toBeGreaterThan(0); r.wait(14); expect(w.shade(w.player.pos)).toBeGreaterThan(.95); expect(w.player.frozen).toBe(false); expect(defaits()).toBeLessThan(3);
  });
  it('pris, on se relève à l’ombre, tout étant comme en entrant', () => {
    for (const [id, x] of [['masse', masse(1).x], ['file', queue(1) + 300]] as const) { const j = start(id, { at_cran: 1, at_vu: 1, at_ou: 300 }); j.r.walkTo(x, 268, { near: 4 }); j.r.ring(); expect(j.r.until(() => j.pris() > 0, 30), id).toBe(true); j.r.wait(5); expect(j.w.player.frozen).toBe(false); expect(j.w.shade(j.w.player.pos), id).toBeGreaterThan(.95); expect(j.cran()).toBe(1); expect(j.gardes().length).toBe(0); }
  });
  it('ce que personne ne demande', () => {
    const j = start('tete', FIN), { w, r } = j; j.rendre(); expect(w.flags.at_roule).toBe(3); expect(Math.abs(w.player.pos.x - CLOCHE.a.x)).toBeLessThan(40); r.ring(); r.wait(2.4); j.toc(); j.lever(); j.voiler(); expect(w.flags.vieil_eteigneur).toBe(1); expect(w.grace).toBeCloseTo(.35); expect(r.until(() => !w.player.frozen, 20)).toBe(true); expect(j.gardes().length).toBe(0); expect(w.checkpointId).toBe('tete'); expect(j.sortir()).toBe(true); expect(w.grace).toBeCloseTo(.35);
    // gardé, puis repris
    const s = j.saves.at(-1)!, k = start(s.checkpoint, s.flags, .35); expect(k.w.flags.vieil_eteigneur).toBe(1); expect(k.sortir()).toBe(true); expect(k.w.grace).toBeCloseTo(.35);
  });
  it('un autre ordre ne donne rien, et l’on peut recommencer', () => {
    const j = start('tete', { ...FIN, at_roule: 3 }), { w, r } = j; r.walkTo(CHEVET.x + 4, CHEVET.y, { near: 3 }); j.toc(); j.lever(); j.voiler(); expect(w.flags.vieil_eteigneur).toBeUndefined(); r.ring(); r.wait(2); j.lever(); j.voiler(); expect(w.flags.vieil_eteigneur).toBeUndefined(); j.toc(2); j.lever(); j.voiler(); expect(w.flags.vieil_eteigneur).toBeUndefined(); j.toc(1); j.lever(); j.voiler(); expect(w.flags.vieil_eteigneur).toBe(1);
  });
  it('tous les rythmes d’appui', () => {
    for (const f of [14, 18, 22, 26, 30, 36, 40]) {
      { const j = start('tete', { ...FIN, at_roule: 3 }), { w, r } = j; r.walkTo(CHEVET.x + 4, CHEVET.y, { near: 3 }); r.ring(); r.wait(2); j.toc(3, f); j.lever(2, Math.max(.45, f / 60)); j.voiler(); expect(w.flags.vieil_eteigneur, 'frapper ' + f).toBe(1); }
      { const { w, r, cran } = start('file', { at_cran: 1, at_vu: 1, at_ou: 300, at_aig: 1 }); for (let i = 0; i < 4; i++) { r.tap('bell'); r.step(f - 3); } r.until(() => w.player.frozen, 4); expect(cran(), 'sonner ' + f).toBeGreaterThanOrEqual(2); expect(w.shade(w.player.pos)).toBeGreaterThan(.95); }
      { const { w, r } = start('tete', FIN); r.use('cloche'); for (let i = 0; i < 9; i++) { r.step(f - 3); r.tap('use'); } r.wait(1.5); expect(w.flags.at_roule, 'pousser ' + f).toBe(3); expect(w.player.frozen).toBe(false); expect(w.player.anim).toBe(null); }
    }
  });
  it('dans le bois comme ailleurs, frapper rend toujours la main', () => { const { w, r } = start('tete', FIN); r.walkTo(TRAVERSE.x, TRAVERSE.y + 14, { near: 3 }); for (let i = 0; i < 7; i++) { r.tap('use'); r.step(5); } r.wait(4); expect(w.player.frozen).toBe(false); expect(w.player.anim).toBe(null); });
});
