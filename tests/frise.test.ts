/** La frise, jouée par de vraies entrées : on en part et on y revient sans couture, on n'y reste jamais bloqué, et rien n'y va plus vite que nos pas. */
import { readFileSync } from 'node:fs';
import { PNG } from 'pngjs';
import { describe, expect, it } from 'vitest';
import { MODELS } from '../src/art/models/index';
import { silhouette } from '../src/art/voxsprite';
import type { SfxOpts } from '../src/core/types';
import { createInput } from '../src/input/input';
import { STARTS } from '../src/levels/episodes';
import { FOND } from '../src/levels/fond.room';
import frise from '../src/levels/frise';
import { chemin, gestes, TABLEAUX } from '../src/levels/frise.apres';
import { FRISE, PLAN } from '../src/levels/frise.room';
import { TOUX } from '../src/levels/frise.vie';
import { createWorld } from '../src/world/index';
import { quietAudio } from '../src/world/quiet';
import { OBJETS } from '../src/world/traces';

interface Note { t: number; id: string; x: number; o: SfxOpts }
function start(point: string, o: { flags?: Record<string, number>; traces?: Record<string, number[]>; grace?: number } = {}) {
  const sons: Note[] = [], lieux: string[] = [], gone: string[] = [], points: string[] = [], input = createInput(); let i = 0;
  const audio = { ...quietAudio(), sfx: (id: string, q: SfxOpts = {}) => { sons.push({ t: i / 60, id, x: q.x ?? 0, o: q }); }, place: (l: string) => { lieux.push(l); } };
  const w = createWorld({ audio, input, models: MODELS, onPrepare: (l, c) => { gone.push(`(${l}:${c})`); }, onGoto: (l, c) => { gone.push(`${l}:${c}`); }, onSave: d => { points.push(d.checkpoint); } });
  w.enter(frise(), point, { bag: [null, null, null, null], grace: o.grace ?? 0, flags: o.flags ?? {}, journal: [], playSeconds: 0, traces: o.traces ?? {} } as never);
  const nous = () => w.puppets.get('nous')!, parti = () => gone.some(q => !q.startsWith('('));
  /** un pas de jeu ; `main` agit avant, ou personne ne touche à rien */
  const pas = (main?: () => void) => { main?.(); input.update(); w.step(); i++; };
  /** On pousse, vers la droite, sauf quand l'image va de l'autre côté. */
  const pousse = () => input.injectMove({ x: nous().screenId === 'bas' && nous().x < 700 ? -1 : 1, y: 0 });
  const jusque = (f: () => boolean, s: number, main?: () => void) => { const fin = i + s * 60; while (i < fin && !f()) pas(main); return f(); };
  const a = (id: string) => sons.filter(q => q.id === id);
  return { w, input, sons, lieux, gone, points, nous, parti, pas, pousse, jusque, a, t: () => i / 60 };
}
const png = (id: string, quoi: string) => PNG.sync.read(readFileSync(new URL(`../public/art/rooms/${id}.${quoi}.png`, import.meta.url)));

describe('la frise', { timeout: 120_000 }, () => {
  it('n\'est dans aucun chapitre', () => { expect(JSON.stringify(STARTS)).not.toContain('frise'); });
  it('est, à ses deux bouts, la pierre même du puits : au pixel près', () => {
    for (const quoi of ['albedo', 'geo', 'mat']) {
      const a = png('puits', quoi), b = png('frise', quoi); expect([b.width, b.height]).toEqual([PLAN.w, PLAN.h]);
      for (const [p, [x0, x1]] of [[PLAN.depart, PLAN.vue.depart], [PLAN.retour, PLAN.vue.retour]] as const) { let faux = 0; for (let y = 0; y < 270; y++) for (let x = x0; x < x1 + 480 && x < p.x1; x++) if (a.data.readUInt32LE((y * a.width + x) * 4) !== b.data.readUInt32LE(((y + p.dy) * b.width + x + p.dx) * 4)) faux++; expect(faux, `${quoi} ${p.dx}`).toBe(0); }
    }
    expect(FRISE.reach).toBe(FOND.reach); expect(FRISE.ambience).toEqual(FOND.ambience);
  });

  it('d\'un bout à l\'autre en marchant : tout arrive, dans l\'ordre, sans courir, et l\'on ressort là où le puits nous attend', () => {
    const p = start('start', { grace: -.6 }), { w, nous } = p; let vite = 0, x = nous().x, bas = false, noir = -1;
    expect(p.jusque(p.parti, 300, () => { p.pousse(); const n = nous(); if ((n.screenId === 'bas') === bas) vite = Math.max(vite, /^(court|se_|prend)/.test(n.anim) ? 0 : Math.abs(n.x - x) < 6 ? Math.abs(n.x - x) * 60 : 0); x = n.x; bas = n.screenId === 'bas'; if (noir < 0 && x > PLAN.retour.dx + 262) noir = w.post.fade; expect(Number.isFinite(n.x)).toBe(true); })).toBe(true);
    expect(p.gone.at(-1)).toBe('fond:retour'); expect(p.gone).toContain('(fond:retour)'); expect(p.t()).toBeLessThan(270); expect(vite).toBeLessThan(52);
    expect(p.points.filter((q, i, l) => q !== l[i - 1])).toEqual(['start', 'lavoir', 'porte', 'chute', 'reveil', 'dos']);
    const ordre = ['child_two', 'child_laugh', 'spoon', 'washer_scream', 'knock_loud', 'land', 'bell', 'knock'].map(id => p.a(id).find(q => id !== 'knock' || q.o.rate! > 1)!.t); expect(ordre).toEqual([...ordre].sort((a, b) => a - b));
    expect(p.lieux.filter((q, i, l) => q !== l[i - 1])).toEqual(['frise', 'frise/fond', 'frise/dehors', 'frise/lavoir', 'frise/maison', 'frise/fond', ...TABLEAUX.map(q => `frise/${q.air}`), 'frise/fond']);
    // la même image des deux côtés
    const n = nous(), cam = w.camera.pos, F = FOND.ambience; expect(n.x - PLAN.retour.dx).toBeGreaterThanOrEqual(262); expect(cam.y).toBe(PLAN.retour.dy); expect(cam.x - PLAN.retour.dx).toBeGreaterThanOrEqual(PLAN.vue.retour[0]); expect(cam.x - PLAN.retour.dx).toBeLessThanOrEqual(PLAN.vue.retour[1]);
    expect(n.mue).toBeCloseTo(-.78); expect(n.scale).toBe(1.5); expect(noir).toBe(0); expect(w.ambience.echo).toBe(0); expect(w.ambience.shafts).toEqual([]);
    w.ambience.ambient.forEach((v, i) => expect(v).toBeCloseTo(F.ambient[i]!)); w.ambience.ambientGround.forEach((v, i) => expect(v).toBeCloseTo(F.ambientGround[i]!)); expect(w.ambience.fogAmount).toBeCloseTo(F.fogAmount); w.ambience.sunColor.forEach((v, i) => expect(v).toBeCloseTo(F.sunColor[i]!));
    const eau = w.lights.find(l => l.id === 'eau')!, vraie = FOND.lights.find(l => l.id === 'eau')!; expect(eau.pos).toEqual({ x: vraie.pos.x + PLAN.retour.dx, y: vraie.pos.y + PLAN.retour.dy, z: vraie.pos.z }); expect(eau.intensity).toBeCloseTo(vraie.intensity); for (const l of w.lights) if (l !== eau) expect(l.intensity, l.id).toBe(0); expect(w.puppets.size).toBe(1);
  });
  it('sans jamais lever le bras, ou en le levant : la même réponse, et la fois d\'après, rien', () => {
    for (const leve of [false, true]) {
      const p = start('soirs'); let k = 0; const main = () => { p.pousse(); if (leve) p.input.inject('raise', p.nous().anim !== 'prend_lampe' && (k++ % 54) < 30); }; expect(p.jusque(() => p.w.puppets.has('petit'), leve ? 20 : 48, main)).toBe(true); expect(p.a('door_open')).toHaveLength(1);
      expect(p.jusque(() => p.nous().x > 1100, 60, main)).toBe(true); expect(p.a('door_open')).toHaveLength(1); expect(p.a('child_two')).toHaveLength(1); expect(p.w.puppets.has('petit')).toBe(false); expect(p.points).not.toContain('porte');
    }
  });
  it('le geste s\'apprend par la main : rien ne bouge sans elle, une lampe répond à chaque lever, le deuxième ouvre la porte', () => {
    const p = start('soirs'), { nous } = p, la = () => p.w.puppets.get('la_haut'), leve = (s: number) => { const t = p.t(); p.jusque(() => p.t() - t > s, 60, () => p.input.inject('raise', true)); p.input.inject('raise', false); };
    expect(p.jusque(() => nous().anim === 'prend_lampe', 12, p.pousse)).toBe(true); p.input.injectMove({ x: 0, y: 0 });
    // il cherche : le bras part et retombe, plus d'une fois, sans jamais finir à sa place
    let essais = 0, avant = ''; expect(p.jusque(() => nous().anim === 'leve', 18, () => { if (nous().anim !== avant && nous().anim === 'amorce') essais++; avant = nous().anim; })).toBe(false); expect(essais).toBeGreaterThan(1); expect(la()).toBeUndefined();
    for (const k of [1, 2]) { const n = p.a('lantern_light').length; leve(.5); expect(p.jusque(() => p.a('lantern_light').length > n, .3), `lever ${k}`).toBe(true); expect(la()!.anim).toBe('repond_lampe'); expect(p.a('door_open')).toHaveLength(0); if (k < 2) p.jusque(() => false, 1.6); }
    expect(p.jusque(() => p.a('door_open').length > 0, 2.2)).toBe(true); expect(p.jusque(() => p.w.puppets.has('petit'), 1)).toBe(true);
    // le second soir, il lève et rien : le bras finit par redescendre tout seul
    expect(p.jusque(() => nous().x > 960 && nous().anim === 'prend_lampe', 30, p.pousse)).toBe(true); p.input.injectMove({ x: 0, y: 0 }); expect(p.jusque(() => nous().anim === 'debout', 4)).toBe(true); const n = p.sons.length; leve(.6); p.jusque(() => false, 2); leve(.6);
    expect(p.jusque(() => nous().anim === 'baisse_bras', 8)).toBe(true); expect(p.sons.slice(n).map(q => q.id)).not.toContain('door_open'); expect(p.w.puppets.has('la_haut')).toBe(false);
  });

  it('le bras levé sans jamais le baisser, ou des allers et retours sans fin : la soirée continue', () => {
    for (const tourne of [false, true]) { const p = start('soirs'); expect(p.jusque(() => p.nous().anim === 'prend_lampe', 12, p.pousse)).toBe(true); let k = 0; expect(p.jusque(() => p.w.puppets.has('petit'), 45, () => { if (tourne) p.input.injectMove({ x: k++ % 40 < 20 ? 1 : -1, y: 0 }); else p.input.inject('raise', true); })).toBe(true); }
  });

  it('au lavoir, pousser de toutes ses forces ne donne rien ; et la cuillère reprend, qu\'on pousse ou non', () => {
    for (const force of [true, false]) {
      const p = start('lavoir'), { nous } = p; expect(p.jusque(() => nous().anim === 's_assoit_lit', 10, p.pousse)).toBe(true); p.input.injectMove({ x: 0, y: 0 }); const place = nous().x; const main = force ? () => p.input.injectMove({ x: -1, y: 0 }) : undefined;
      expect(p.jusque(() => p.a('child_cough').length > 0, 40, main)).toBe(true); const t0 = p.t(), avant = p.a('spoon').length; expect(p.jusque(() => p.a('spoon').length > avant, 12, main)).toBe(true); const arret = p.t() - t0; expect(arret).toBeGreaterThan(TOUX.court - .6); expect(arret).toBeLessThan(TOUX.long + 2);
      expect(p.jusque(() => p.a('washer_scream').length > 0, 6, main)).toBe(true); expect(nous().facing).toBe(1); expect(nous().x).toBe(place); expect(p.jusque(() => !p.w.puppets.has('petit'), 9, main)).toBe(true); const t1 = p.t(); expect(p.jusque(() => nous().anim !== 'cuillere', 14, p.pousse)).toBe(true); expect(p.t() - t1).toBeGreaterThan(6);
    }
  });
  it('à la porte, on frappe deux et deux ; sans rien faire, la main se lève quand même', () => {
    for (const main of ['use', null] as const) { const p = start('porte'); expect(p.jusque(() => p.nous().x > PLAN.maison.porte + 8, 8, p.pousse)).toBe(true); p.input.injectMove({ x: 0, y: 0 }); let k = 0; expect(p.jusque(() => p.nous().anim === 'front_porte', 20, main ? () => p.input.inject(main, k++ % 30 < 4) : undefined)).toBe(true); expect(p.a('knock_loud')).toHaveLength(4); expect(p.a('mother_sob')).toHaveLength(1); }
  });
  it('après la porte, sans toucher à rien : tout va jusqu\'au bout, un peu moins vite', () => {
    const p = start('chute', { flags: { puits_petit: 1 } }); expect(p.jusque(p.parti, 170)).toBe(true); expect(p.gone.at(-1)).toBe('fond:retour'); expect(p.a('knock')).toHaveLength(1 + TABLEAUX.reduce((s, q) => s + q.coups, 0));
  });
  it('à tort et à travers, on arrive au même endroit', () => {
    for (const graine of [3, 11]) {
      const p = start('start', { flags: { puits_petit: 0 } }); let g = graine * 7919, k = 0; const h = () => (g = (g * 16807) % 2147483647) / 2147483647;
      expect(p.jusque(p.parti, 660, () => { if (k++ % 20) return; p.input.injectMove({ x: h() < .25 ? 0 : h() < .3 ? -1 : 1, y: h() < .2 ? 1 : 0 }); for (const q of ['raise', 'use', 'bell', 'lantern', 'veil', 'rotL', 'flip', 'sprint'] as const) p.input.inject(q, h() < .2); expect(p.w.player.visible).toBe(false); }), String(graine)).toBe(true); expect(p.gone.at(-1)).toBe('fond:retour');
    }
  });

  it('ses propres pas : les demi-tours restent, les errances s\'effacent', () => {
    const va = (...l: [number, number][]) => [250, ...l.flatMap(([x, n]) => Array.from({ length: n }, () => [x, 214, 0]).flat())]; expect(chemin(undefined, 371).at(-1)).toEqual(chemin([250], 371).at(-1));
    const court = chemin(va([371, 2], [420, 1], [460, 6], [400, 1], [340, 1], [238, 1]), 371); expect(court[0]!.x).toBe(460); expect(court[0]!.pause).toBeGreaterThan(.3); expect(court.at(-1)!.x).toBeLessThan(240);
    const perdu = chemin(va(...Array.from({ length: 60 }, (_, i): [number, number] => [i % 2 ? 300 + i : 520 - i, 3])), 371); let t = 0, x = 371; for (const b of perdu) { t += Math.abs(b.x - x) / 44 + b.pause; x = b.x; } expect(t).toBeLessThan(10); expect(perdu.length).toBeGreaterThan(1);
  });
  it('ce qu\'on tenait vraiment, dans l\'ordre ; les mains vides restent vides', () => {
    const tete = [408, 246, 0, 0, 1, 300, 230], m = (o: number, yaw: number) => 48 * (o + 1) + yaw, rel = (...l: number[]) => [...tete, ...l.flatMap(q => [400, 220, 0, q])]; const c = OBJETS.indexOf('cage');
    expect(gestes(rel(m(c, 0), m(c, 0), 0, m(c, 3)), 'habit')).toEqual([{ objet: 'cage', flip: 0, yaw: 0, t: .5 }, { objet: 'cage', flip: 0, yaw: 3, t: .25 }]); expect(gestes(rel(0, 0, 0), 'habit')).toEqual([]); expect(gestes(undefined, 'habit')[0]!.objet).toBe('habit');
    const p = start('dos', { traces: { dos_cour: rel(0, 0, 0) } }); expect(p.jusque(() => p.a('knock').length === 3, 12, p.pousse)).toBe(true); expect(p.nous().tenu).toBeUndefined(); expect(p.w.extraSprites).toHaveLength(0);
    // le tableau d'après n'a pas de relevé : il tient l'objet de secours, le bon, et c'est lui qu'on dessine dans sa main
    expect(p.jusque(() => p.a('knock').length === 6, 12, p.pousse)).toBe(true); const o = p.nous().tenu!; expect(Array.from({ length: 64 }, (_, i) => silhouette(MODELS[TABLEAUX[1]!.secours]!, i / 4, 0)).map(q => [q.w, q.h])).toContainEqual([o.w, o.h]); expect(o.bits.reduce((t, q) => t + q, 0)).toBeGreaterThan(40);
  });
  it('de dos, jamais deux fois la même image, et de plus en plus court', () => {
    const p = start('dos'), vus = TABLEAUX.map(() => new Set<string>()), duree = TABLEAUX.map(() => 0); expect(p.jusque(p.parti, 40, () => { p.pousse(); const i = PLAN.nuit.x.findIndex(x => Math.abs(p.nous().x - x) < 80), e = p.w.puppets.get('petit'); if (i < 0) return; duree[i]! += 1 / 60; if (e && e.alpha! > .5) vus[i]!.add(e.anim); })).toBe(true);
    const gestes = vus.map(q => [...q].sort().join(' ')); expect(new Set(gestes).size).toBe(TABLEAUX.length); expect(gestes[0]).toContain('frappe_bas'); expect(gestes[2]).toContain('assis'); expect(gestes[3]).toContain('marche'); expect(duree).toEqual([...duree].sort((a, b) => b - a));
  });
  it('si l\'on s\'était retourné ce jour-là, on se retourne, et il s\'assoit ; sinon il s\'en va', () => {
    const p = start('dos', { flags: { dos_cour: 1, dos_lampes: -1 } }), vus: [number, string][] = []; expect(p.jusque(() => p.a('knock').length > 6, 24, () => { p.pousse(); const e = p.w.puppets.get('petit'); if (e) vus.push([p.nous().x, e.anim]); if (p.nous().anim === 'se_retourne') vus.push([p.nous().x, 'nous']); })).toBe(true);
    const la = (x: number) => new Set(vus.filter(q => Math.abs(q[0] - x) < 1).map(q => q[1])); expect([...la(PLAN.nuit.x[0])]).toEqual(expect.arrayContaining(['nous', 'assis'])); expect([...la(PLAN.nuit.x[1])]).toContain('baisse_tete'); expect([...la(PLAN.nuit.x[1])]).not.toContain('nous');
  });
});
