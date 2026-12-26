/** La fonderie jouée par le robot dans le vrai moteur : les deux issues, le joueur qui se trompe, le retour à chaque point de passage. */
import { describe, expect, it } from 'vitest';
import type { ItemId, SaveData } from '../src/core/types';
import { MODELS } from '../src/art/models/index';
import { createInput } from '../src/input/input';
import fonderie from '../src/levels/fonderie';
import { FONDERIE, FONDERIE_GEO as G } from '../src/levels/fonderie.room';
import { createWorld } from '../src/world/index';
import { inPoly } from '../src/world/geom';
import { quietAudio } from '../src/world/quiet';
import { Robot } from '../src/world/robot';
import { bodies } from './world.kit';

function start(point = 'start', keep: Partial<SaveData> = {}) {
  const log: string[] = [], saves: SaveData[] = [], gone: string[] = [], input = createInput(), w = createWorld({ audio: quietAudio(log), input, models: MODELS, chars: bodies(), neuf: () => fonderie(), onSave: d => { saves.push(structuredClone(d)); }, onGoto: l => { gone.push(l); } });
  w.enter(fonderie(), point, { bag: ['habit'] as ItemId[], grace: 0, flags: {}, journal: [], playSeconds: 0, ...keep }); const r = new Robot({ world: w, input, step: () => { input.update(); w.step(); } }); r.wait(.3);
  /** ceux de cette vie-ci : après une capture, le lieu est tout neuf */ const geants = () => w.watchers as [typeof w.watchers[0], typeof w.watchers[0]], [o, e] = geants(), obj = (m: string) => w.objects.find(q => q.model === m);
  /** la petite robe sur la pierre, le seau dessus */
  const composer = (x = 731, y = 190) => { if (!w.player.bag.includes('seau')) expect(r.pick('seau')).toBe(true); expect(r.place('habit', x, y)).not.toBeNull(); expect(r.place('seau', x, y, 0, 1)).not.toBeNull(); r.stow(); };
  const avancer = () => { r.use('chariot_s'); r.wait(1.8); };
  /** piétine sur place jusqu'à ce qu'une main se pose sur lui */
  const pietiner = (s = 30) => { for (let i = 0; i < s * 60 && !w.player.frozen; i++) { input.injectMove({ x: Math.floor(i / 20) % 2 ? .8 : -.8, y: 0 }); r.step(); } input.injectMove({ x: 0, y: 0 }); return w.player.frozen; };
  /** pris pour de bon : la salle repart de son entrée, la petite cloche est par terre à côté de lui ; il la reprend d'un geste */
  const repris = () => {
    expect(r.until(() => geants().some(v => v.anim === 'avale'), 4)).toBe(true); expect(r.until(() => w.revenu && !w.player.frozen, 12)).toBe(true); expect(w.player.anim).toBeNull(); expect(w.player.z).toBe(0); expect(w.player.hasHelmet || w.player.helmet).toBe(false); expect(geants().every(dort)).toBe(true); expect(w.flags.fonderie).toBeUndefined();
    const c = obj('cloche_petite')!, d = Math.hypot(c.pos.x - w.player.pos.x, c.pos.y - w.player.pos.y); expect(d).toBeGreaterThan(10); expect(d).toBeLessThan(40); expect(r.use('casque')).toBe(true); expect(r.until(() => w.player.hasHelmet && !w.player.frozen, 8)).toBe(true); expect(obj('cloche_petite')).toBeUndefined();
  };
  return { repris, geants, w, r, o, e, log, saves, gone, input, obj, composer, avancer, pietiner, sonner: (x: number, y: number) => { r.walkTo(x, y); r.ring(); }, sortir: () => { r.walkTo(G.porte.cx, 176); r.walkTo(G.porte.cx, 140, { seconds: 4 }); r.wait(3); } };
}
const dort = (v: { state: string }) => v.state === 'dort';

describe('la fonderie', { timeout: 120_000 }, () => {
  it('première issue : le bruit, l\'ombre, cinq secondes sans un geste', () => {
    const { w, r, o, e, saves, gone, composer, sonner, sortir } = start(); expect(w.player.hasLantern).toBe(false); expect(w.player.hasHelmet).toBe(true); r.helmet(true);
    composer(); sonner(705, 262); expect(r.until(() => o.state !== 'dort', 6)).toBe(true); expect(w.flags.fonderie).toBeUndefined();
    expect(r.until(() => w.flags.fonderie === 1, 14)).toBe(true); expect(w.grace).toBeGreaterThan(0); expect(r.until(() => saves.at(-1)?.checkpoint === 'ouverte' && !w.player.frozen, 20)).toBe(true);
    expect(o.pos.x).toBeLessThan(G.porte.anneaux[0] - 30); expect(e.pos.x).toBeGreaterThan(G.porte.anneaux[1] + 30); expect(w.objects.some(q => w.pickable(q))).toBe(false);
    sortir(); expect(gone).toEqual(['lampes']); expect([o, e].every(dort)).toBe(true);
  });

  it('seconde issue : le chariot avancé, ils ouvrent et cherchent celui qui a sonné ; pris, on recommence la salle', () => {
    const { w, r, o, e, saves, gone, avancer, sonner, obj, pietiner, repris, geants } = start('porte'); const y0 = obj('chariot')!.pos.y; sonner(790, 278); r.wait(3); expect(w.flags.fonderie).toBeUndefined(); // de là, il déborde du mur
    avancer(); expect(obj('chariot')!.pos.y).toBeLessThan(y0); sonner(770, 270); expect(r.until(() => w.flags.fonderie === -1, 6)).toBe(true); expect(w.grace).toBeLessThan(0);
    expect(r.until(() => saves.at(-1)?.checkpoint === 'chasse', 5)).toBe(true); expect(r.until(() => [o, e].some(v => /ecoute|cherche/.test(v.state)), 1)).toBe(true); expect(w.player.frozen).toBe(false);
    // il reste planté là où il a sonné, puis court : on le prend
    expect(pietiner()).toBe(true); repris(); expect(w.checkpointId).toBe('porte'); expect(obj('chariot')!.pos.y).toBe(y0); expect(Math.hypot(w.player.pos.x - FONDERIE.spawn.porte!.x, w.player.pos.y - FONDERIE.spawn.porte!.y)).toBeLessThan(40);
    avancer(); sonner(770, 270); expect(r.until(() => w.flags.fonderie === -1, 6)).toBe(true); r.until(() => !w.player.frozen, 6);
    // prudent, à pas de loup, par le sud ; les deux font leur ronde pour de vrai
    for (let k = 0; k < 3 && !gone.length; k++) { if (w.flags.fonderie !== -1) { repris(); avancer(); sonner(770, 270); r.until(() => w.flags.fonderie === -1, 6); } r.press('veil', true); r.wait(12); r.press('veil', false); /* sans un geste sous la cape : ils viennent, touchent, et repartent */ r.until(() => geants().every(v => Math.abs(v.pos.x - G.porte.cx) > 120), 20); r.walkTo(740, 268, { veiled: true, seconds: 40 }); r.walkTo(806, 172, { veiled: true, seconds: 40 }); r.walkTo(798, 140, { seconds: 4 }); r.wait(3); r.until(() => !w.player.frozen || gone.length > 0, 10); } expect(gone).toEqual(['lampes']);
  });

  it('le joueur qui se trompe : mauvaise pile, mauvais endroit, un geste de trop, trop près', () => {
    const { w, r, o, e, composer, sonner, obj, pietiner, repris } = start(); sonner(430, 300); r.wait(3); expect([o, e].every(v => dort(v) && v.anim === 'dort_debout')).toBe(true);
    // la robe seule : ils s'intéressent, sans plus
    expect(r.place('habit', 731, 190)).not.toBeNull(); r.stow(); sonner(705, 262); r.wait(4); expect(w.flags.fonderie).toBeUndefined(); expect([o, e].every(dort)).toBe(true); expect(r.pick('habit')).toBe(true);
    // de travers : l'ombre file hors du compte
    composer(); sonner(560, 200); r.wait(4); expect(w.flags.fonderie).toBeUndefined();
    // on bouge pendant qu'il vient : il rentre, et l'on peut recommencer
    sonner(705, 262); expect(r.until(() => o.state === 'retour', 6)).toBe(true); r.walkTo(716, 268); expect(r.until(() => dort(o) && Math.abs(o.pos.x - G.porte.anneaux[0]) < 6 && o.anim === 'dort_debout', 14)).toBe(true); r.wait(4); expect(w.flags.fonderie).toBeUndefined();
    // on sonne pendant qu'il vient
    sonner(705, 262); expect(r.until(() => o.state === 'retour', 6)).toBe(true); r.ring(); r.wait(2); expect(w.flags.fonderie).toBeUndefined(); expect(r.until(() => dort(o) && Math.abs(o.pos.x - G.porte.anneaux[0]) < 6, 14)).toBe(true);
    // à ses pieds : il se réveille, il nous prend, et tout est à refaire : la robe est dans le sac, le seau à sa place
    r.walkTo(676, 184); r.ring(); r.wait(2); expect(dort(o)).toBe(false); expect(pietiner()).toBe(true); repris(); expect(w.checkpointId).toBe('start'); expect(w.player.pos.x).toBeLessThan(540); expect(obj('habit')).toBeUndefined(); expect(w.player.bag).toContain('habit'); expect(obj('seau')!.pos.z).toBe(0);
    r.wait(3); composer(); sonner(705, 262); expect(r.until(() => w.flags.fonderie === 1, 14)).toBe(true);
  });

  it('la cape : la même règle qu\'au dortoir, porte fermée ou pendant la chasse', () => {
    for (const bouge of [false, true]) {
      // réveillé par la cloche sonnée à ses pieds, il vient ; voilé sans un geste, on n'est plus là
      const { w, r, o, e } = start('porte'); r.walkTo(676, 184); r.ring(); r.press('veil', true); expect(r.until(() => [o, e].some(v => v.anim === 'effleure' && v.state === 'script'), 14)).toBe(true); r.wait(1.8);
      if (bouge) { r.walkTo(w.player.pos.x - 60, w.player.pos.y + 20, { veiled: true, seconds: 1.5 }); expect(r.until(() => [o, e].some(v => v.anim === 'avale'), 4)).toBe(true); } else { r.wait(12); expect(w.player.frozen).toBe(false); expect(w.player.pos.y).toBeLessThan(200); expect([o, e].every(dort)).toBe(true); expect(w.flags.fonderie).toBeUndefined(); }
    }
    const { w, r } = start('chasse'); r.press('veil', true); r.wait(1); w.hero.teleport({ x: 640, y: 230 }); r.wait(60); expect(w.player.frozen).toBe(false); expect(Math.round(w.player.pos.x)).toBe(640);
  });

  it('des deux côtés, sur chaque pierre, et par terre assez loin', () => {
    for (const [x, y, hx, hy] of [[851, 190, 870, 262], [731, 190, 664, 256], [660, 204, 668, 276]] as const) { const { w, r, composer, sonner } = start('porte'); composer(x, y); sonner(hx, hy); expect(r.until(() => w.flags.fonderie === 1, 16), `${x},${y}`).toBe(true); }
  });

  it('où que soit le chariot, la bonne figure reste la bonne', () => {
    for (const cran of [0, 1, 2]) for (const [x, hx] of [[731, 690], [851, 892]] as const) { const { w, r, composer, sonner } = start('porte', { flags: { fonderie_porte: 1, fonderie_cran: cran } }); composer(x); sonner(hx, 262); expect(r.until(() => w.flags.fonderie === 1, 16), `cran ${cran}, pierre ${x}`).toBe(true); }
  });

  it('le souvenir se joue en entier, rend tout, et se quitte', () => {
    const { w, r, log } = start(), feux = w.lights.map(l => l.intensity), n = w.objects.length; r.walkTo(250, 210); r.helmet(true); expect(r.echo(70)).toBe(true); expect(w.flags.echo_veillee).toBe(1); r.wait(1); expect(w.puppets.size).toBe(0); expect(w.lights.map(l => l.intensity)).toEqual(feux); expect(w.objects.length).toBe(n); expect(log.filter(l => /knock/.test(l)).length).toBeGreaterThanOrEqual(3);
    r.ring(); r.until(() => w.inEcho, 2); r.wait(12); r.tap('cancel'); r.wait(2); expect(w.inEcho).toBe(false); expect(w.lights.map(l => l.intensity)).toEqual(feux); expect(w.player.frozen).toBe(false);
  });

  it('chaque point de passage se reprend', () => {
    const a = start(); a.composer(); a.avancer(); a.r.walkTo(620, 262); a.r.walkTo(700, 262); a.r.wait(1); const porte = a.saves.find(s => s.checkpoint === 'porte')!; expect(porte).toBeDefined();
    // enregistré à l'arrivée devant la porte ; on y repose, on sauve de nouveau à l'issue
    a.sonner(705, 262); a.r.until(() => a.saves.at(-1)!.checkpoint === 'ouverte', 40); const b = start('ouverte', a.saves.at(-1)); expect(Math.abs(b.obj('habit')!.pos.x - 731)).toBeLessThan(3); expect(b.obj('chariot')!.pos.y).toBe(G.chariot.crans[2]); b.r.wait(2); b.sortir(); expect(b.gone).toEqual(['lampes']);
    const c = start('porte', porte); expect(c.w.player.pos.x).toBeCloseTo(FONDERIE.spawn.porte!.x, 0); c.composer(); c.sonner(705, 262); expect(c.r.until(() => c.w.flags.fonderie === 1, 16)).toBe(true);
    const d = start('chasse', { flags: { fonderie: -1 } }); d.r.wait(1); expect([d.o, d.e].every(v => v.state === 'ronde')).toBe(true); expect(d.w.objects.some(q => d.w.pickable(q))).toBe(false); expect(d.w.room.solids.some(s => inPoly(s, G.porte.cx, 140))).toBe(false);
    // sans robe dans le sac, elle attend près de l'entrée
    const f = start('start', { bag: [] }); expect(f.r.pick('habit')).toBe(true);
  });

  it('le chariot avance et recule d\'un cran à la fois, et s\'arrête devant ce qu\'on a posé', () => {
    const { w, r, obj, avancer } = start('porte'), y = () => obj('chariot')!.pos.y; for (let i = 2; i >= 0; i--) { avancer(); expect(y()).toBe(G.chariot.crans[i]); } expect(r.use('chariot_s')).toBe(false); r.use('chariot_n'); r.wait(1.8); expect(y()).toBe(G.chariot.crans[1]); expect(w.player.frozen).toBe(false);
    expect(r.place('habit', 790, 234)).not.toBeNull(); r.stow(); r.use('chariot_n'); r.wait(1.8); expect(y()).toBe(G.chariot.crans[1]); expect(w.player.frozen).toBe(false); expect(r.pick('habit')).toBe(true);
    // un appui donné pendant que le chariot roule n'est pas perdu, quel que soit son rythme
    for (const n of [14, 20, 27, 33, 40]) { const { r, obj, w } = start('porte'); r.use('chariot_s'); r.step(n); r.tap('use'); r.wait(4); expect(obj('chariot')!.pos.y, `${n} images`).toBe(G.chariot.crans[1]); expect(w.player.frozen).toBe(false); }
  });
});
