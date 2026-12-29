/** Le dessous joué par le robot dans le vrai moteur : les deux issues, le joueur qui se trompe, le retour à chaque point de passage. */
import { describe, expect, it } from 'vitest';
import type { ItemId, SaveData } from '../src/core/types';
import { MODELS } from '../src/art/models/index';
import { createInput } from '../src/input/input';
import dessous from '../src/levels/dessous';
import { YEUX, ombreDebout } from '../src/levels/dessous.dessins';
import { DESSOUS, DESSOUS_GEO as G, PONT } from '../src/levels/dessous.room';
import { createWorld } from '../src/world/index';
import { quietAudio } from '../src/world/quiet';
import { Robot } from '../src/world/robot';
import { bodies } from './world.kit';

const N = G.nord, S = DESSOUS.spawn;
function start(point = 'start', keep: Partial<SaveData> = {}) {
  const log: string[] = [], quand: [number, string][] = [], saves: SaveData[] = [], input = createInput(); let fin = 0, n = 0;
  const w = createWorld({ audio: quietAudio(log), input, models: MODELS, chars: bodies(), onSave: d => { saves.push(structuredClone(d)); }, onEnd: () => { fin++; } });
  w.enter(dessous(), point, { bag: [], grace: 0, flags: {}, journal: [], playSeconds: 0, ...keep }); const r = new Robot({ world: w, input, step: () => { input.update(); const k = log.length; w.step(); n++; for (const l of log.slice(k)) quand.push([n / 60, l]); } });
  const sac = () => w.player.bag.filter(Boolean), libre = (s = 12) => r.until(() => !w.player.frozen, s); r.wait(.3); libre();
  const obj = (m: string) => w.objects.find(q => q.model === m), poser = (x: number, y: number) => { r.takeLantern(); if ((x > G.fosse.x1) !== (w.player.pos.x > G.fosse.x1)) r.walkTo(x > G.fosse.x1 ? 460 : 300, 200); const d = r.putLantern(x, y); r.wait(.1); return d; };
  const frapper = (...pauses: number[]) => { r.walkTo(G.porte.x, N + 18); r.tap('use'); for (const p of pauses) { r.step(p); r.tap('use'); } };
  return { w, r, sac, log, quand, saves, input, obj, poser, frapper, libre, fini: () => fin, sortir: () => { r.takeLantern(); r.walkTo(G.porte.x, N + 30); r.walkTo(G.porte.x, N + 6, { seconds: 2 }); return r.until(() => fin > 0, 30); } };
}
const ailes = (g: ReturnType<typeof start>, x = S.ailes!.x, y = S.ailes!.y) => { g.poser(x, y); return g.r.until(() => g.saves.at(-1)?.checkpoint === 'pont' && !g.w.player.frozen, 10); };

describe('le dessous', { timeout: 120_000 }, () => {
  it('première issue, d\'un bout à l\'autre : l\'aile, la fosse, la maison, notre place', () => {
    const g = start('start', { flags: { salle: 1 }, bag: ['cape_theatre', 'perche'] as ItemId[] }), { w, r, saves } = g; expect(g.sac()).toEqual([]);
    expect(w.lantern.carried).toBe(false); expect(w.lantern.lit).toBe(false); r.takeLantern(); expect(w.lantern.lit).toBe(true);
    r.walkTo(460, 200, { seconds: 8 }); expect(w.player.pos.x).toBeLessThan(G.fosse.x0); expect(ailes(g)).toBe(true);
    r.takeLantern(); r.walkTo(PONT.x + PONT.w / 2, PONT.y + PONT.h / 2); r.walkTo(460, 200); expect(w.player.pos.x).toBeGreaterThan(G.fosse.x1);
    g.poser(S.maison!.x, S.maison!.y); expect(r.until(() => saves.at(-1)!.checkpoint === 'loge', 3)).toBe(true); expect(w.puppets.size).toBe(3); expect(w.flags.dessous).toBeUndefined();
    r.walkTo(676, 206); expect(r.until(() => w.flags.dessous === 1, 12)).toBe(true); expect(w.grace).toBeGreaterThan(0); expect(r.until(() => saves.at(-1)!.checkpoint === 'porte', 6)).toBe(true); expect(w.puppets.size).toBe(0);
    expect(g.sortir()).toBe(true); expect(w.puppets.size).toBe(0); expect(g.obj('maison_poupee')).toBeUndefined(); expect(g.obj('maison_sans_enfant')).toBeDefined(); expect(g.fini()).toBe(1);
  });

  it('seconde issue : deux coups à la porte ; aucun appui ne se perd, quel que soit son rythme', () => {
    for (const n of [4, 14, 20, 27, 33, 40, 60]) {
      const g = start('loge', { flags: { salle: -1 } }), { w, r } = g; g.poser(S.maison!.x, S.maison!.y); r.wait(1.6); g.frapper(n); expect(r.until(() => w.flags.dessous === -1, 10), `${n} images`).toBe(true); expect(w.grace).toBeLessThan(0);
      expect(g.libre()).toBe(true); if (n === 20) expect(g.sortir()).toBe(true);
    }
  });

  it('rien du théâtre ne passe la trappe, et aucun pantin ne prend notre place', () => {
    const g = start('start', { flags: { salle: -1 }, bag: ['mannequin', 'perche'] as ItemId[] }), { w } = g; expect(g.sac()).toEqual([]); expect(w.flags.ds_pantin).toBeUndefined(); expect(g.obj('mannequin')).toBeUndefined();
  });

  it('le joueur qui se trompe : lampe ailleurs, trop près, coups dans le vide, un seul coup, image emportée', () => {
    const g = start(), { w, r } = g; for (const [x, y] of [[110, 215], [250, 240], [200, 200], [320, 236]] as const) { g.poser(x, y); r.wait(2); expect(g.saves.at(-1)!.checkpoint).toBe('start'); } expect(ailes(g)).toBe(true);
    r.takeLantern(); g.frapper(20, 20); r.wait(3); expect(w.flags.dessous).toBeUndefined(); expect(w.player.frozen).toBe(false);
    for (const [x, y] of [[540, 225], [640, 214], [800, 230]] as const) { g.poser(x, y); r.wait(2); expect(w.puppets.size, `${x},${y}`).toBe(0); }
    // on se met à sa place quand il n'y a personne à la maison
    r.walkTo(740, 190); r.wait(2); expect(w.flags.dessous).toBeUndefined();
    g.poser(S.maison!.x, S.maison!.y); r.wait(2); expect(w.puppets.size).toBe(3); expect(g.obj('maison_murs')).toBeDefined(); g.frapper(); r.wait(3); expect(w.flags.dessous).toBeUndefined(); expect(w.player.frozen).toBe(false);
    r.takeLantern(); r.wait(1); expect(w.puppets.size).toBe(0); expect(g.obj('maison_ombre')).toBeDefined(); expect(g.obj('maison_murs')).toBeUndefined();
    // devant la porte sans s'arrêter : on passe
    g.poser(S.maison!.x, S.maison!.y); r.wait(2); r.walkTo(800, 230); r.walkTo(700, 230); r.walkTo(676, 206); expect(r.until(() => w.flags.dessous === 1, 12)).toBe(true);
  });

  it('une image juste n\'est jamais refusée', () => {
    for (const [x, y] of [[160, 247], [174, 247], [186, 247], [174, 241], [190, 241], [184, 235]] as const) { const g = start(); expect(ailes(g, x, y), `ailes ${x},${y}`).toBe(true); }
    for (const [x, y] of [[640, 229], [630, 240], [655, 240], [640, 249], [668, 247]] as const) { const g = start('loge'); g.poser(x, y); expect(g.r.until(() => g.w.puppets.size === 3, 3), `maison ${x},${y}`).toBe(true); }
    // tenue à la main, immobile
    const h = start(); h.r.takeLantern(); for (const [x, y] of [[172, 242], [176, 240], [180, 240]] as const) { if (h.saves.at(-1)!.checkpoint === 'pont') break; h.r.walkTo(x, y, { near: 2 }); h.r.wait(2.5); } expect(h.r.until(() => h.saves.at(-1)!.checkpoint === 'pont', 8)).toBe(true);
  });

  it('on ne sort pas sans sa lampe', () => {
    const g = start('porte', { flags: { dessous: 1 } }), { w, r } = g; g.poser(690, 220); r.walkTo(G.porte.x, N + 30); r.walkTo(G.porte.x, N + 6, { seconds: 2 }); r.wait(3); expect(g.fini()).toBe(0); expect(w.player.frozen).toBe(false); expect(g.sortir()).toBe(true);
  });

  it('chaque point de passage se reprend', () => {
    for (const point of ['pont', 'loge', 'porte'] as const) {
      const g = start(point, { flags: { ...(point === 'porte' ? { dessous: -1 } : {}) }, bag: ['mannequin'] as ItemId[] }), { w, r } = g; expect(Math.hypot(w.player.pos.x - S[point]!.x, w.player.pos.y - S[point]!.y)).toBeLessThan(3); expect(w.lantern.carried && w.lantern.lit).toBe(true);
      expect(g.sac()).toEqual([]); if (point === 'porte') { expect(g.sortir()).toBe(true); continue; } r.walkTo(308, 192); r.walkTo(460, 200); expect(w.player.pos.x).toBeGreaterThan(G.fosse.x1); g.poser(S.maison!.x, S.maison!.y); r.wait(1.5); expect(w.puppets.size).toBe(3);
      // la lampe laissée de l'autre côté se reprend
      g.poser(300, 200); r.walkTo(460, 200); r.walkTo(300, 214); expect(r.takeLantern()).toBe(true);
    }
  });

  it('ce qu\'on voit ne saute pas : la lampe froide quitte la main une fois, les gens se lèvent, et passent l\'un devant l\'autre', () => {
    // froide, elle est dans la main ou au sol : jamais les deux, jamais rallumée
    const g = start('start', { flags: { salle: 1 } }), { w } = g; expect(w.lantern.carried).toBe(false); expect(w.player.hasLantern).toBe(false); expect(w.scene(1).lights.some(l => l.id === 'lantern' && l.intensity > .05)).toBe(false);
    for (const issue of ['joie', 'peur'] as const) {
      const g = start('loge'), { w, r } = g, de = (id: string) => w.puppets.get(id); g.poser(S.maison!.x, S.maison!.y);
      // l'ombre du bois reste sous eux le temps qu'ils naissent, puis s'en va
      const bois = () => w.extraSprites.filter(q => Math.abs(q.y - N - .4) < .01 && (q.alpha ?? 1) > 0).length; expect(r.until(() => w.puppets.size === 3, 3)).toBe(true); r.step(1); expect(bois(), issue).toBe(1); r.wait(1.2); expect(bois(), issue).toBe(0);
      const debout: string[] = []; let saut = 0, loin = -99; const x: number[] = [], pas = w.step.bind(w);
      // les yeux tournés vers la porte, elle reste sur son tabouret
      r.until(() => { debout.push(de('dame')!.anim); return false; }, 9); expect([...new Set(debout)], issue).toEqual(['veille_assise']);
      w.step = () => { pas(); const petit = de('petit'), chien = de('chien'); if (!petit || !chien) return; [petit, chien].forEach((q, i) => { saut = Math.max(saut, Math.abs(q.x - (x[i] ?? q.x))); x[i] = q.x; }); if (petit.alpha === 1) loin = petit.x - chien.x; };
      if (issue === 'joie') r.walkTo(676, 206); else g.frapper(20); r.until(() => w.flags.dessous !== undefined, 16);
      expect(w.flags.dessous, issue).toBeDefined(); expect(saut, issue).toBeLessThan(2.5); expect(Math.abs(loin), `${issue} : l'un devant l'autre`).toBeGreaterThan(14); expect(loin > 0, issue).toBe(issue !== 'peur');
    }
  });

  it('il se met à leur hauteur avant qu\'on coure vers lui, et on les voit tous les deux, entiers, plus de deux secondes', () => {
    const debout = ombreDebout(2.9).surface.albedo.h, g = start('loge'), { w, r } = g; g.poser(S.maison!.x, S.maison!.y); r.wait(1.6); r.walkTo(676, 206); const moi = () => w.extraSprites.find(q => Math.abs(q.x - G.porte.x) < 50 && Math.abs(q.y - N - 6.5) < .01)!;
    expect(r.until(() => w.player.anim === 'kneel', 6)).toBe(true); const petit = w.puppets.get('petit')!, x0 = petit.x; expect(r.until(() => petit.x > x0 + 1, 4)).toBe(true); const bas = moi().frame.surface.albedo.h; expect(bas).toBeLessThan(debout * .75);
    // il a sauté : la marionnette n'y est plus, celui qui est peint y est ; et de lui, rien ne passe sous l'ombre qui le tient
    expect(r.until(() => petit.alpha === 0, 4)).toBe(true); r.wait(.6); let n = 0; r.until(() => { if (w.player.anim === 'kneel') n++; return w.player.anim !== 'kneel'; }, 6); expect(n / 60).toBeGreaterThan(2); expect(r.until(() => w.flags.dessous === 1, 2)).toBe(true); expect(r.until(() => !w.player.frozen, 5)).toBe(true); expect(w.player.anim).not.toBe('kneel'); expect(w.ownShadow).toBeCloseTo(.5);
  });

  it('en arrivant, le jour de là-haut tombe sur le géant ; notre flamme approche, et il ne pâlit pas les ombres', () => {
    for (const salle of [1, -1]) { const g = start('start', { flags: { salle } }), { w, r } = g, jour = () => w.lights.find(l => l.id === 'trou')!.intensity; r.wait(2); expect(jour()).toBeGreaterThan(.8); g.poser(200, 240); r.wait(2.5); expect(jour()).toBeLessThan(.4); }
    const h = start('loge'); h.r.walkTo(680, 210, { seconds: 12 }); expect(h.w.lights.find(l => l.id === 'trou')!.intensity).toBe(0);
  });

  it('le mur de la loge se souvient : moins de quinze secondes, jamais pendant qu\'ils sont là, et tout est rendu, même quitté en route', () => {
    for (const quitte of [0, .4, 3, 6, 10]) {
      const g = start('loge'), { w, r, log } = g, portee = w.room.reach, lampes = w.lights.length; r.walkTo(460, 200); r.walkTo(530, 212); const images = w.extraSprites.length; r.ring(); expect(r.until(() => w.inEcho && w.puppets.has('echo_lampe'), 4)).toBe(true); const t0 = w.time;
      if (quitte) { r.wait(quitte); w.leaveEcho(); } else { expect(r.until(() => !w.inEcho, 16)).toBe(true); expect(w.time - t0).toBeLessThan(15); expect(w.flags.echo_loge_appel).toBe(1); expect(log.filter(l => l.startsWith('knock')).length).toBe(2); }
      r.wait(1.5); expect(w.room.reach, `${quitte}`).toBe(portee); expect(w.lights.length).toBe(lampes); expect(w.extraSprites.length).toBe(images); expect(w.puppets.size).toBe(0); expect(w.camera.focus).toBeNull(); expect(w.flags.dessous).toBeUndefined();
    }
    const g = start('loge'), { w, r } = g; g.poser(S.maison!.x, S.maison!.y); r.wait(1.6); expect(w.puppets.size).toBe(3); r.ring(); r.wait(2); expect(w.inEcho).toBe(false); expect(w.puppets.size).toBe(3);
    // au début, le géant d'abord
    const h = start(); h.r.ring(); h.r.wait(2); expect(h.w.inEcho).toBe(false);
  });

  it('les deux yeux avancent ensemble', () => {
    const g = start(), { w, r } = g, ecarts = new Set<number>(); g.poser(S.ailes!.x, S.ailes!.y); let haut = 0, x: number | null = null;
    r.until(() => { const y = w.extraSprites.filter(q => Math.abs(q.y - N - .8) < .01 && (q.alpha ?? 1) > 0); if (y.length === 2) { ecarts.add(y[1]!.x - y[0]!.x); const m = (y[0]!.x + y[1]!.x) / 2; if (x !== null) haut = Math.max(haut, Math.abs(m - x)); x = m; } return false; }, 14);
    expect([...ecarts]).toEqual([2 * Math.round(YEUX.x)]); expect(haut).toBeLessThan(6);
  });

  it('aucun bruit ne se répète à moins de deux secondes, hors du pas et des coups qu\'on donne', () => {
    const g = start('start', { flags: { salle: -1 } }), { r, quand } = g; expect(ailes(g)).toBe(true); g.poser(S.maison!.x, S.maison!.y); r.wait(30); r.walkTo(676, 206); r.wait(14);
    const vus = new Map<string, number>(), trop: string[] = []; for (const [t, l] of quand) { const id = l.split(/\W/)[0]!; if (/^(music|hush)|step|grip|knock|lantern|kneel|rise|cape|touch|land/.test(id)) continue; const a = vus.get(id); if (a !== undefined && t - a < 2) trop.push(`${id} ${a.toFixed(1)} ${t.toFixed(1)}`); vus.set(id, t); } expect(trop).toEqual([]);
  });
});
