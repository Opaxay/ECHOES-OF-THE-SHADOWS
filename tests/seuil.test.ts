/** Le Seuil et Dehors joués par de vraies entrées : les deux issues, ce qui manque au sac, ce que le joueur peut casser, et le silence qui ne doit jamais rester. */
import { describe, expect, it } from 'vitest';
import type { ItemId, SaveData, Silence } from '../src/core/types';
import { MODELS } from '../src/art/models/index';
import { createInput } from '../src/input/input';
import dehors from '../src/levels/dehors';
import { OBJETS } from '../src/world/traces';
import seuil from '../src/levels/seuil';
import type { Level } from '../src/levels/api';
import { createWorld } from '../src/world/index';
import { quietAudio } from '../src/world/quiet';
import { Robot } from '../src/world/robot';

const PORTE = { x: 716, y: 166 };
function start(level: Level, point: string, sac: ItemId[], drapeaux: Record<string, number> = {}) {
  const saves: SaveData[] = [], gone: string[] = [], log: string[] = [], input = createInput(), son = { tu: null as Silence | null, fins: 0 };
  const w = createWorld({ audio: { ...quietAudio(log), hush: s => { son.tu = s; log.push(s ? 'silence' : 'monde'); } }, input, models: MODELS, onSave: d => { saves.push(d); }, onGoto: (l, c) => { gone.push(l + ':' + c); }, onEnd: () => { son.fins++; } });
  w.enter(level, point, { bag: sac, grace: 0, flags: drapeaux, journal: [], playSeconds: 0 }); const r = new Robot({ world: w, input, step: () => { input.update(); w.step(); } }); r.wait(1);
  const mere = () => w.puppets.get('mere')?.anim, pose = (id: ItemId, at = PORTE, yaw = 0, flip: 0 | 1 = 0) => { expect(r.place(id, at.x, at.y, yaw, flip), id).not.toBeNull(); };
  const frappe = () => { for (const p of ['porte', 'porte_e', 'porte']) { r.use(p); r.wait(.9); } r.until(() => !!w.flags.seuil, 4); };
  const libre = () => r.until(() => !w.player.frozen, 70), /** on ne passe pas sans sa lanterne (world/seuils.ts) */ sort = () => { if (!w.lantern.carried) r.takeLantern(); r.walkTo(715, 176, { near: 5 }); input.injectMove({ x: 0, y: -1 }); r.wait(1); input.injectMove({ x: 0, y: 0 }); r.wait(1.5); };
  return { w, r, saves, gone, log, son, mere, pose, frappe, libre, sort };
}
const ferme = { seuil_volets: 1 };

describe('le seuil', { timeout: 60_000 }, () => {
  it('l\'enfant sur la porte, volets clos, trois coups : elle ouvre, et la partie reprise la trouve ouverte', () => {
    const p = start(seuil(), 'start', ['manteau', 'balle']), { w, r, son, log } = p; p.pose('manteau'); p.pose('balle'); r.putLantern(716, 252); r.wait(8);
    expect(p.mere()).not.toBe('caresse'); r.use('volets'); r.wait(7); expect(p.mere()).toBe('caresse'); expect(son.tu?.keep).toContain('knock');
    // qui ne frappe pas ne reste pas enfermé dans le silence
    r.wait(12); expect(son.tu).toBeNull(); p.frappe(); expect(w.flags.seuil).toBe(1); expect(w.grace).toBeGreaterThan(.3); expect(p.libre()).toBe(true);
    expect(son.tu).toBeNull(); expect(log.lastIndexOf('door_open')).toBeGreaterThan(log.lastIndexOf('silence')); expect(p.saves.at(-1)?.checkpoint).toBe('ouverte'); p.sort(); expect(p.gone).toEqual(['dehors:porte']);
    const q = start(seuil(), 'ouverte', [], { ...w.flags }); expect(q.w.puppets.size).toBe(0); q.sort(); expect(q.gone).toEqual(['dehors:porte']);
  });
  it('rien dans le sac : le coffre et le pot suffisent', () => {
    const p = start(seuil(), 'start', [], ferme), { w, r } = p; expect(r.use('coffre')).toBe(true); r.wait(1.5); expect(r.pick('manteau') && r.pick('pot')).toBe(true); p.pose('manteau'); p.pose('pot', PORTE, 4); r.putLantern(716, 252); r.wait(8); p.frappe(); expect(w.flags.seuil).toBe(1);
  });
  it('une balle sur un seau n\'est pas un enfant, cerf-volant ou non', () => {
    for (const plus of [[], ['cerfvolant']] as ItemId[][]) for (const [y, lampe, yaw] of [[164, 252, 8], [170, 244, 8], [176, 236, 4]] as const) {
      const p = start(seuil(), 'start', ['seau', 'balle', ...plus], ferme); p.pose('seau', { x: 716, y }, yaw, 1); p.pose('balle', { x: 716, y }); if (plus.length) p.pose('cerfvolant', { x: 740, y: 168 }); p.r.putLantern(716, lampe); p.r.wait(5);
      expect(['caresse', 'se_fige']).not.toContain(p.mere()); p.frappe(); expect(p.w.flags.seuil).toBeUndefined();
    }
  });
  it('la cloche ou la bête : elle s\'arrache à la porte ; on ouvre soi-même', () => {
    for (const bete of [false, true]) {
      const p = start(seuil(), 'start', bete ? ['manteau'] : ['seau'], ferme), { w, r } = p;
      if (bete) { r.use('trophee'); r.wait(2); expect(r.pick('bois_cerf')).toBe(true); p.pose('manteau', { x: 716, y: 196 }); p.pose('bois_cerf', { x: 716, y: 196 }); r.putLantern(716, 236); } else { p.pose('seau', { x: 658, y: 206 }, 8, 1); r.putLantern(662, 238); }
      expect(r.until(() => !!w.flags.seuil_fuite, 14)).toBe(true); expect(w.flags.seuil).toBeUndefined(); expect(p.libre()).toBe(true); expect(w.grace).toBeLessThan(-.3);
      const q = start(seuil(), 'fuite', [], { ...w.flags }); expect(q.r.use('porte')).toBe(true); expect(q.r.until(() => q.w.flags.seuil === -1 && !q.w.player.frozen, 30)).toBe(true); q.sort(); expect(q.gone).toEqual(['dehors:porte']);
    }
  });
  it('la porte ouverte, le sac se vide : rien d\'inutile ne reste ni ne se reprend, et la suite sait ce qu\'il avait gardé', () => {
    const p = start(seuil(), 'start', ['manteau', 'balle', 'cerfvolant'], ferme), { w, r, son } = p; expect(r.pick('pot')).toBe(true); p.pose('manteau'); p.pose('balle'); r.putLantern(716, 252); r.wait(8); p.frappe(); expect(w.flags.seuil).toBe(1);
    // tant qu'elle n'a pas ouvert, il porte encore tout ; la main pleine n'y change rien
    expect(w.player.bag.filter(Boolean).sort()).toEqual(['cerfvolant', 'pot']); expect(p.libre()).toBe(true); expect(w.player.bag).toEqual([null, null, null, null]); expect(w.hand.item).toBeNull(); expect(son.tu).toBeNull();
    expect(w.kept('pot') && w.kept('cerfvolant')).toBe(true); expect(w.kept('manteau')).toBe(false); expect(w.objects.filter(o => w.pickable(o))).toEqual([]); expect(r.pick('balle')).toBe(false); expect(w.hotspots.filter(h => h.enabled)).toEqual([]);
    const s = p.saves.at(-1)!; expect(s.checkpoint).toBe('ouverte'); expect(s.bag).toEqual([]); expect(s.flags.garde_pot).toBe(1);
    // une partie d'avant, sac encore plein : il se vide sans rien montrer
    const q = start(seuil(), 'ouverte', ['pot', 'balle'], { ...ferme, seuil: 1 }); expect(q.w.player.bag).toEqual([null, null, null, null]); expect(q.w.kept('balle')).toBe(true); expect(q.w.objects.filter(o => q.w.pickable(o))).toEqual([]);
  });
  it('elle s\'est enfuie : plus rien à composer, plus rien à prendre, seulement la porte', () => {
    const p = start(seuil(), 'start', ['seau', 'balle'], ferme), { w, r } = p; p.pose('seau', { x: 658, y: 206 }, 8, 1); r.putLantern(662, 238); expect(r.until(() => !!w.flags.seuil_fuite, 14)).toBe(true); expect(p.libre()).toBe(true); r.wait(.5);
    expect(w.player.bag).toEqual([null, null, null, null]); expect(w.objects.filter(o => w.pickable(o))).toEqual([]); expect(w.hotspots.filter(h => h.enabled).map(h => h.id).sort()).toEqual(['porte', 'porte_e', 'volets']); expect(p.saves.at(-1)?.checkpoint).toBe('fuite');
  });
  it('les quatre souvenirs, dans le désordre : rien ne reste fermé, ni l\'image ni le son', () => {
    const p = start(seuil(), 'start', ['manteau', 'balle', 'seau', 'chaise']), { w, r, son } = p;
    for (const [x, y] of [[715, 196], [118, 210], [500, 192], [398, 266]] as const) { r.walkTo(x, y, { near: 5 }); expect(r.echo(80), String(x)).toBe(true); r.wait(1); expect(son.tu).toBeNull(); expect(w.player.frozen).toBe(false); }
    expect(Object.keys(w.flags).filter(f => f.startsWith('echo_')).sort()).toEqual(['echo_E1', 'echo_E2', 'echo_E3', 'echo_E4']); expect(p.mere()).toBe('tient_porte');
  });
  it('la table : deux coups dans la rue, côté volets, puis l\'enfant se tourne et lance ses deux notes', () => {
    const { w, r, son } = start(seuil(), 'start', []), dit: [string, number, number][] = [], sfx = w.audio.sfx; r.walkTo(398, 266, { near: 5 }); let t = 0, tourne = -1;
    w.audio.sfx = (id, o) => { if (id === 'lantern_raise' || id === 'child_two') { dit.push([id, t, o?.x ?? 0]); if (id === 'lantern_raise') expect(son.tu?.keep).toContain(id); } sfx(id, o); };
    w.playEcho(w.level!.echoes![0]!); for (; t < 8; t += 1 / 60) { r.step(1); if (tourne < 0 && (w.puppets.get('echo_enfant')?.lookAt?.x ?? 0) > 700) tourne = t; }
    expect(dit.map(d => d[0])).toEqual(['lantern_raise', 'lantern_raise', 'child_two']); const [un, deux, cri] = dit as [typeof dit[0], typeof dit[0], typeof dit[0]];
    // deux coups qu'on distingue, à droite de tout le monde ; la tête d'abord, la voix après le second
    expect(un[2]).toBeGreaterThan(800); expect(deux[1] - un[1]).toBeGreaterThan(.7); expect(tourne).toBeGreaterThan(un[1]); expect(tourne).toBeLessThan(deux[1]); expect(cri[1]).toBeGreaterThan(deux[1] + .4); expect(son.tu).toBeNull();
  });
  it('se promener dans la maison n\'éteint jamais rien', () => {
    const { r, son } = start(seuil(), 'start', []); for (const [x, y] of [[118, 205], [260, 240], [500, 200], [640, 210]] as const) { r.walkTo(x, y, { near: 5 }); r.wait(2); expect(son.tu).toBeNull(); }
  });
  it('deux fois deux, dans le bon rythme : elle quitte la porte, un moment, et y revient ; dans un autre, non', () => {
    const joue = (ecarts: number[]) => { const { w, r, log } = start(seuil(), 'start', []); r.use('porte'); for (const e of ecarts) { r.wait(e); r.tap('use'); } r.wait(1); return { w, r, log, x: () => w.puppets.get('mere')!.x }; };
    for (const p of [.2, .35, .55]) for (const t of [1.1, 1.8]) {
      const { w, r, log, x } = joue([p, t, p]); expect(log.filter(l => l === 'knock'), `${p} ${t}`).toHaveLength(4); const x0 = x(); let loin = x0; expect(r.until(() => { loin = Math.min(loin, x()); return loin < 440; }, 30), `${p} ${t}`).toBe(true);
      // rien ne la distrait en chemin, et elle finit par reprendre sa place
      w.level.onBell?.(w, w.player.pos); r.use('porte'); expect(r.until(() => x() > 690, 30)).toBe(true); r.wait(12); expect(w.puppets.get('mere')!.anim).toMatch(/porte|pousse|tourne/); expect(w.flags.seuil).toBeUndefined();
    }
    for (const e of [[.9, .9, .9], [.4, .4, .4], [1.4, .4, 1.4]]) { const { r, x } = joue(e); r.wait(16); expect(x(), String(e)).toBeGreaterThan(660); }
  });
  it('une lampe levée deux fois : elle tourne la tête, une seule fois, et rien d\'autre ne change', () => {
    const { w, r, mere } = start(seuil(), 'start', []); r.walkTo(640, 200); const leve = () => { for (let k = 0; k < 2; k++) { r.hold('raise', 20); r.wait(.35); } }, vu = () => r.until(() => mere() === 'tourne_tete' && !!w.puppets.get('mere')!.lookAt, 3);
    r.wait(6); leve(); expect(vu()).toBe(true); expect(r.until(() => mere() === 'tient_porte', 12)).toBe(true); r.wait(3); leve(); r.wait(.6); expect(w.puppets.get('mere')!.eyes).toBeLessThan(.8);
  });
  it('l\'oiseau part avec le manteau seul, avant qu\'on reprenne la main ; le reste tombe et ne sert plus à rien', () => {
    for (const tete of ['balle', 'pot'] as const) {
      const p = start(seuil(), 'start', ['manteau', 'balle', 'pot'], ferme), { w, r, log } = p; p.pose('manteau'); p.pose(tete, PORTE, tete === 'pot' ? 4 : 0); r.putLantern(716, 252); r.wait(8); p.frappe(); expect(w.flags.seuil, tete).toBe(1); const elle = () => w.objects.find(o => o.model === tete)!;
      expect(r.until(() => w.crowAt?.carrying === 'manteau', 60)).toBe(true); expect(w.player.frozen).toBe(true); expect(w.objects.some(o => o.model === 'manteau')).toBe(false);
      // elle quitte le sol avec l'étoffe, retombe, rebondit une seule fois
      const n = log.length; let haut = 0, rebonds = 0, avant = 0, tombe = false; for (let k = 0; k < 200; k++) { r.wait(1 / 60); const z = elle().pos.z; haut = Math.max(haut, z); if (z > avant && tombe) rebonds++; tombe = z < avant; avant = z; } expect(haut).toBeGreaterThan(9); expect(rebonds).toBe(1); expect(log.slice(n).filter(l => l === 'item_drop')).toHaveLength(2);
      expect(p.libre()).toBe(true); expect(r.until(() => !w.crowAt, 8), 'chargé, il s\'envole lentement, mais il s\'en va').toBe(true); expect(w.kept('manteau')).toBe(false);
      const la = { ...elle().pos }; expect(la.z).toBe(0); expect(elle().visible).toBe(true); expect(w.pickable(elle())).toBe(false); expect(r.pick(tete)).toBe(false); expect(la.x).toBeGreaterThan(740);
      // la partie reprise la retrouve au même endroit, une seule fois ; la porte reste libre
      const q = start(seuil(), 'ouverte', [], { ...p.saves.at(-1)!.flags }), chez = q.w.objects.filter(o => o.model === tete); expect(chez).toHaveLength(1); expect(chez[0]!.pos).toEqual(la); expect(chez[0]!.yaw).toBe(elle().yaw); expect(q.w.pickable(chez[0]!)).toBe(false);
      for (const s of [p, q]) { s.sort(); expect(s.gone).toEqual(['dehors:porte']); const t = s.w.traces.data.reste_seuil!, i = OBJETS.indexOf(tete); expect([...Array(t.length / 6).keys()].filter(k => t[k * 6] === i).map(k => t.slice(k * 6 + 1, k * 6 + 4))).toEqual([[la.x, la.y, 0]]); }
    }
  });
  it('le manteau debout, ou seul : ce qui était dessus tombe à côté, et rien ne tombe de rien', () => {
    const p = start(seuil(), 'start', ['manteau'], ferme), { w, r } = p; r.use('trophee'); r.wait(2); expect(r.pick('bois_cerf')).toBe(true); p.pose('manteau', { x: 716, y: 196 }); p.pose('bois_cerf', { x: 716, y: 196 }); r.putLantern(716, 236);
    expect(r.until(() => !!w.flags.seuil_fuite, 14)).toBe(true); expect(r.until(() => w.crowAt?.carrying === 'manteau', 20)).toBe(true); expect(r.until(() => !w.crowAt, 12)).toBe(true); expect(p.libre()).toBe(true); r.wait(1);
    const o = w.objects.find(q => q.model === 'bois_cerf')!; expect(o.visible).toBe(true); expect(o.pos.z).toBe(0); expect(w.pickable(o)).toBe(false); expect(w.flags.seuil_paquet).toBe(1);
    const q = start(seuil(), 'fuite', [], { ...w.flags }), la = q.w.objects.filter(x => x.model === 'bois_cerf'); expect(la).toHaveLength(1); expect(la[0]!.pos).toEqual(o.pos);
    // resté dans le sac, ou posé loin de là : l'oiseau le prend quand même, et rien d'autre ne bouge
    const s = start(seuil(), 'start', ['manteau', 'seau'], ferme); s.pose('seau', { x: 658, y: 206 }, 8, 1); const la0 = { ...s.w.objects.find(x => x.model === 'seau')!.pos }; s.r.putLantern(662, 238); expect(s.r.until(() => !!s.w.flags.seuil_fuite, 14)).toBe(true); expect(s.r.until(() => s.w.crowAt?.carrying === 'manteau', 20)).toBe(true); expect(s.w.flags.seuil_tete).toBeUndefined(); expect(s.w.objects.find(x => x.model === 'seau')!.pos).toEqual(la0);
  });
  it('le petit tas de la niche : un cri au loin, une seule fois, à une seule place', () => {
    const { w, r, log } = start(seuil(), 'start', []), cris = () => log.filter(l => l === 'crow').length; expect(w.objects.some(o => o.model === 'tas_niche' && !w.pickable(o))).toBe(true);
    r.putLantern(460, 200); r.wait(3); expect(cris()).toBe(0); r.takeLantern(); r.wait(1); r.putLantern(427, 188); r.wait(6); expect(cris()).toBe(1);
  });
  it('tout essayer trop vite ne casse rien', () => {
    const { w, r, mere } = start(seuil(), 'start', ['manteau', 'balle']); for (let k = 0; k < 24; k++) { r.use(['porte', 'volets', 'porte_e', 'trophee'][k % 4]!); if (k % 5 === 0) r.ring(); r.wait(.2); }
    r.wait(50); expect(w.player.frozen).toBe(false); expect(w.flags.seuil).toBeUndefined(); expect(mere()).toBeDefined();
  });
});

describe('dehors', { timeout: 60_000 }, () => {
  it('ce que l\'oiseau rapporte dépend de ce qu\'on avait gardé, sac vidé ou non', () => {
    const bec = (sac: ItemId[], plus: Record<string, number>) => { const { w, r } = start(dehors(), 'porte', sac, { seuil: 1, ...plus }); expect(w.player.bag).toEqual([null, null, null, null]); r.wait(5); r.walkTo(740, 236, { near: 6, seconds: 60 }); r.wait(3); return w.crowAt?.carrying; };
    expect(bec([], {})).toBe('cerfvolant'); expect(bec(['cerfvolant'], {})).toBe('balle'); expect(bec([], { garde_cerfvolant: 1 })).toBe('balle'); expect(bec([], { garde_cerfvolant: 1, garde_balle: 1 })).toBe('manteau'); expect(bec([], { seuil_paquet: 1, seuil_tete: 1, seuil_tete_x: 740, seuil_tete_y: 218 }), 'le manteau, sans ce qui était dessus').toBe('manteau');
  });
  it('quelqu\'un reste derrière le parapet, et suit des yeux', () => {
    const { w, r } = start(dehors(), 'porte', [], { seuil: 1 }); r.wait(3); r.walkTo(300, 238, { near: 6, seconds: 60 }); expect(r.until(() => !w.puppets.has('mere') && !w.puppets.has('enfant') && w.extraSprites.length === 1, 70)).toBe(true); r.wait(2);
    // il respire et cligne des yeux : on compare ce qu'il montre en six secondes, de chaque côté
    const vues = () => { const s = new Set<unknown>(); for (let i = 0; i < 40; i++) { r.wait(.15); s.add(w.extraSprites[0]!.frame); } return s; }, a = vues(); expect(a.size).toBeGreaterThan(1);
    r.walkTo(520, 238, { near: 6, seconds: 60 }); const b = vues(), agauche = [...a].filter(f => !b.has(f)); expect([...b].some(f => !a.has(f))).toBe(true); expect(agauche.length).toBeGreaterThan(0);
    r.walkTo(300, 238, { near: 6, seconds: 60 }); const c = vues(); expect(agauche.some(f => c.has(f))).toBe(true); expect(w.extraSprites).toHaveLength(1);
    const seul = start(dehors(), 'porte', [], { seuil: -1 }); seul.r.wait(40); expect(seul.w.extraSprites).toHaveLength(0);
  });
  it('les deux façons d\'y arriver finissent une seule fois, même en revenant sur ses pas', () => {
    for (const issue of [1, -1]) {
      const { r, son, log } = start(dehors(), 'porte', ['seau'], { seuil: issue }); expect(son.tu?.depth).toBeGreaterThan(.3); expect(son.tu?.depth, 'presque rien, mais jamais le néant').toBeLessThan(.6); r.wait(4.5); expect(son.tu).toBeNull(); expect(son.fins).toBe(0);
      r.walkTo(700, 236, { near: 6, seconds: 60 }); r.walkTo(120, 240, { near: 6, seconds: 60 }); r.walkTo(990, 234, { near: 6, seconds: 90 }); r.wait(20); expect(son.fins).toBe(1); expect(log.filter(s => s === 'crow').length).toBe(1);
    }
  });
});
