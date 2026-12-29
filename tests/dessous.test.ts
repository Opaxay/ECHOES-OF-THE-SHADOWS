/** Le dessous joué par le robot dans le vrai moteur : les deux issues, le joueur qui se trompe, le retour à chaque point de passage. */
import { describe, expect, it } from 'vitest';
import type { ItemId, Puppet, SaveData } from '../src/core/types';
import { AILES, EPAULES, MAISON } from '../src/art/models/dessous';
import { MODELS } from '../src/art/models/index';
import { createInput } from '../src/input/input';
import dessous from '../src/levels/dessous';
import { OUVRE, YEUX, ombreAilee } from '../src/levels/dessous.dessins';
import { DESSOUS, DESSOUS_GEO as G, PONT } from '../src/levels/dessous.room';
import { image } from '../src/levels/dessous.gens';
import { PUPPET_HEIGHT } from '../src/puppets';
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
    r.walkTo(676, 206); expect(r.until(() => w.flags.dessous === 1, 16)).toBe(true); expect(w.grace).toBeGreaterThan(0); expect(r.until(() => saves.at(-1)!.checkpoint === 'porte', 6)).toBe(true); expect(w.puppets.size, 'ils restent à table').toBe(4);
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
    g.poser(S.maison!.x, S.maison!.y); r.wait(2); r.walkTo(800, 230); r.walkTo(700, 230); r.walkTo(676, 206); expect(r.until(() => w.flags.dessous === 1, 16)).toBe(true);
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
      const bois = () => w.extraSprites.filter(q => Math.abs(q.y - N - .4) < .01 && (q.alpha ?? 1) > 0).length; expect(r.until(() => w.puppets.size === 3, 3)).toBe(true); r.step(1); /* eux trois, ce qu'il y a sur la chaise, la chaise, et la porte de chez eux */ expect(bois(), issue).toBe(6); r.wait(2.8); expect(bois(), issue).toBe(2);
      const debout: string[] = []; let saut = 0, loin = -99; const x: number[] = [], pas = w.step.bind(w);
      // les yeux tournés vers la porte, elle reste sur son tabouret
      r.until(() => { debout.push(de('dame')!.anim); return false; }, 9); expect([...new Set(debout)], issue).toEqual(['veille_assise']);
      w.step = () => { pas(); const petit = de('petit'), chien = de('chien'); if (!petit || !chien) return; [petit, chien].forEach((q, i) => { saut = Math.max(saut, Math.abs(q.x - (x[i] ?? q.x))); x[i] = q.x; }); if (petit.alpha === 1) loin = petit.x - chien.x; };
      if (issue === 'joie') r.walkTo(676, 206); else g.frapper(20); r.until(() => w.flags.dessous !== undefined, 16);
      expect(w.flags.dessous, issue).toBeDefined(); expect(saut, issue).toBeLessThan(2.5); expect(Math.abs(loin), `${issue} : l'un devant l'autre`).toBeGreaterThan(14); /* à table avec elle, ou dans ses jupes */ expect(loin, issue).toBeLessThan(0);
    }
  });

  it('dans la petite maison, le cerf-volant bouge le premier, puis le chien, qui saute après ; la dame en dernier', () => {
    const g = start('loge'), { w, r } = g, de = (id: string) => w.puppets.get(id)!, ne = (id: string) => (de(id).alpha ?? 1) > .9, t: Record<string, number> = {}, gestes: string[] = []; g.poser(S.maison!.x, S.maison!.y); expect(r.until(() => w.puppets.size === 3, 3)).toBe(true); expect(de('petit').anim).toBe('cerf_volant'); const t0 = w.time;
    const joues: string[] = [], x: number[] = []; let vole = 99;
    r.until(() => { for (const id of ['petit', 'chien', 'dame']) if (ne(id)) t[id] ??= w.time - t0; const a = de('chien').anim, b = de('petit'); if (gestes.at(-1) !== a) gestes.push(a); if (joues.at(-1) !== b.anim) joues.push(b.anim); if (b.anim === 'court_cerfvolant') { x.push(b.x); vole = Math.min(vole, w.time - t0); } return false; }, 9.5);
    expect(t.petit).toBeLessThan(.7); expect(t.chien! - t.petit!).toBeGreaterThan(.6); expect(t.dame! - t.chien!).toBeGreaterThan(.8); expect(gestes.slice(0, 3)).toEqual(['attend_assis', 'trotte', 'saute_vers']); expect(gestes.at(-1)).toBe('attend_assis');
    // debout sous sa ficelle on croyait qu'il tirait une sonnette : il court, le cerf-volant vole derrière lui, d'un bout à l'autre de la maison
    expect(joues).toContain('court_cerfvolant'); expect(vole).toBeLessThan(4); expect(Math.max(...x) - Math.min(...x)).toBeGreaterThan(50); expect(joues.at(-1)).toBe('debout');
    // puis le chien est devant la chaise vide, tourné vers elle, et les deux autres la regardent aussi ; il n'y a plus rien dessus
    const im = image(w.allLights().find(l => l.id === 'lanterne')!.pos)!, chaise = im.x + MAISON.chaise * im.k; expect(de('chien').x).toBeGreaterThan(chaise); expect(de('chien').x).toBeLessThan(de('petit').x - 8); expect(de('chien').facing).toBe(-1); for (const q of ['dame', 'chien', 'petit']) expect(Math.abs(de(q).lookAt!.x - chaise)).toBeLessThan(1); expect(g.obj('maison_murs')).toBeDefined();
    // et l'on rejoue
    joues.length = 0; r.until(() => { joues.push(de('petit').anim); return false; }, 8); expect(joues).toContain('court_cerfvolant');
  });

  it('notre ombre passe chez eux : ils se tournent vers elle, on tire la chaise vide, le chien l\'attend à la porte ; elle s\'en va, il fait signe, et rien n\'est joué', () => {
    // entre la lampe et la maison sans s'arrêter, puis derrière la maison, où l'on s'attarde
    for (const [lampe, a, b] of [[244, [640, 229], [590, 236]], [232, [650, 190], [650, 190]]] as const) {
      const g = start('loge'), { w, r } = g, de = (id: string) => w.puppets.get(id)!; g.poser(640, lampe); expect(r.until(() => w.puppets.size === 3, 3)).toBe(true); r.walkTo(700, 238); r.wait(3);
      const im = image(w.allLights().find(l => l.id === 'lanterne')!.pos)!, chaise = () => w.extraSprites.find(q => Math.abs(q.y - N - .4) < .01 && Math.abs(q.x - im.x - (MAISON.chaise + .8) * im.k) < 8)!.x, x0 = chaise(); let tiree = 0, chien = 0; const vus = new Set<string>();
      const voir = () => { if (w.puppets.size < 3) return; tiree = Math.max(tiree, chaise() - x0); chien = Math.max(chien, de('chien').x); vus.add(de('petit').anim); }, pas = w.step.bind(w); w.step = () => { pas(); voir(); };
      r.walkTo(a[0], a[1], { near: 3 }); r.walkTo(b[0], b[1], { near: 3 }); r.wait(3); expect(tiree, `${lampe}`).toBeGreaterThan(2); expect(chien).toBeGreaterThan(im.x + (MAISON.porte - 6) * im.k); expect(vus.has('ecoute') && vus.has('leve_bras_deux')).toBe(true);
      r.walkTo(560, 236); r.wait(6); expect(chaise()).toBe(x0); expect(['debout', 'marche', 'lance_cerfvolant', 'court_cerfvolant']).toContain(de('petit').anim); expect(w.flags.dessous).toBeUndefined(); expect(w.player.frozen).toBe(false);
    }
  });

  it('un seul coup à la porte : ils s\'arrêtent net et ils écoutent ; un second tant qu\'ils écoutent, et ils savent. Trop tard, c\'est de nouveau le premier', () => {
    for (const apres of [2.6, 7]) {
      const g = start('loge'), { w, r } = g, de = (id: string) => w.puppets.get(id)!; g.poser(S.maison!.x, S.maison!.y); expect(r.until(() => w.puppets.size === 3, 3)).toBe(true); r.walkTo(G.porte.x, N + 18); expect(r.until(() => de('petit').anim === 'court_cerfvolant', 12)).toBe(true); r.tap('use'); expect(r.until(() => de('petit').anim === 'ecoute', .6)).toBe(true);
      expect(de('chien').anim).toBe('dresse_oreilles'); for (const q of ['dame', 'petit', 'chien']) expect(de(q).lookAt!.x).toBe(G.porte.x); const x = [de('petit').x, de('chien').x]; r.wait(2); expect([de('petit').x, de('chien').x]).toEqual(x); expect(de('petit').anim).toBe('ecoute'); expect(w.player.frozen).toBe(false);
      r.wait(apres - 2); r.tap('use'); r.wait(2); expect(w.puppets.get('chien')?.anim, `${apres}`).toBe(apres < 3 ? 'grogne' : 'dresse_oreilles'); r.wait(4); expect(w.flags.dessous).toBe(apres < 3 ? -1 : undefined);
    }
  });

  it('ce qu\'on montre du doigt répond, d\'où qu\'on soit et où qu\'on le montre : la roue par son moyeu, la porte par le haut, le coffre par son couvercle', () => {
    const clic = (r: Robot, x: number, y: number, z: number) => { r.aim(x, y, z); r.step(2); r.tap('use'); r.wait(2.4); };
    const g = start('pont'); g.r.walkTo(150, 215); let n = g.log.length; clic(g.r, 116, G.tambour.y1, G.tambour.z + 6); expect(g.log.slice(n).some(l => l.startsWith('wheel'))).toBe(true);
    const h = start('loge'); h.r.walkTo(790, 206); n = h.log.length; clic(h.r, G.malle.x0 + 8, G.malle.y1, G.malle.h - 3); expect(h.log.slice(n)).toContain('item_refuse'); expect(h.w.player.frozen).toBe(false);
    h.r.walkTo(722, 200); n = h.log.length; clic(h.r, G.porte.x + 6, N + 3, G.porte.h - 12); expect(h.log.slice(n).some(l => l.startsWith('knock'))).toBe(true); expect(h.w.flags.dessous).toBeUndefined();
  });

  it('derrière la petite maison, on se voit au travers, et la lanterne aussi ; devant, elle est pleine', () => {
    const g = start('loge'), { r } = g, t = () => g.obj('maison_poupee')!.trame ?? 0; expect(t()).toBe(0); r.walkTo(640, 190); r.wait(.5); expect(t()).toBeGreaterThan(.6); r.putLantern(640, 196); r.walkTo(560, 236); r.wait(.5); expect(t()).toBeGreaterThan(.6); r.takeLantern(); r.walkTo(640, 240); r.wait(.5); expect(t()).toBe(0);
  });

  it('il ne sort pas par la porte : il suit le corbeau par l\'échelle, sous nos yeux, là où le passage qui vient le reprend', () => {
    const g = start('porte', { flags: { dessous: 1 } }), { w, r } = g; expect(g.sortir()).toBe(true); const p = w.player; expect(p.anim).toBe('climb'); expect(p.pos.x).toBe(G.echelle.x); expect(p.z).toBeGreaterThan(30); expect(p.pos.y).toBeGreaterThan(N + 4); expect(w.ambience.sunColor).toEqual([0, 0, 0]); r.step(1);
  });

  it('il vient de dehors et referme derrière lui ; le petit n\'approche jamais de la porte avec lui, personne ne se touche, et tout finit à table : quatre, et plus une chaise vide', () => {
    const g = start('loge'), { w, r } = g, de = (id: string) => w.puppets.get(id)!; g.poser(S.maison!.x, S.maison!.y); r.wait(1.6); r.walkTo(676, 206); const joyeux = new Set<string>(); expect(r.until(() => { const c = w.puppets.get('chien'); if (c) joyeux.add(c.anim); return w.puppets.has('nous'); }, 8)).toBe(true);
    const im = image(w.allLights().find(l => l.id === 'lanterne')!.pos)!, X = (u: number) => im.x + u * im.k, seuil = X(MAISON.porte), nous = de('nous'), haut = (q: Puppet) => PUPPET_HEIGHT[q.kind] * q.scale; expect(haut(nous) / haut(de('dame'))).toBeGreaterThan(.9); expect(haut(nous) / haut(de('dame'))).toBeLessThan(1.1);
    // dehors d'abord, et le chien saute déjà de joie
    expect(nous.x).toBeGreaterThan(seuil + 8); expect(joyeux.has('saute_vers') || joyeux.has('joue')).toBe(true);
    // leur porte : sa largeur sur le mur, close, ouverte, close
    const porte = () => w.extraSprites.find(q => Math.abs(q.y - N - .4) < .01 && Math.abs(q.x - seuil) < 5 && q.frame.surface.albedo.h > 50)!.frame.surface.albedo.w, close = porte(), lampe = () => w.extraSprites.find(q => Math.abs(q.y - N - 5.4) < .01); expect(close).toBeLessThan(5);
    const gestes: string[] = []; let ouverte = false, pres = 999, dedans = false, tenu = 0; const t0 = w.time;
    r.until(() => { const e = de('petit'); if (w.flags.dessous) return true; if (gestes.at(-1) !== nous.anim) gestes.push(nous.anim); ouverte ||= porte() > 18; if (nous.x < seuil) { dedans = true; expect(e.x, 'il est déjà à table').toBeLessThan(X(MAISON.table) + 2); } pres = Math.min(pres, nous.x - e.x);
      expect(e.alpha).toBe(1); expect(e.z).toBeGreaterThan(nous.z - .01); if (nous.anim === 's_attable' && Math.abs(nous.x - X(MAISON.chaise)) < 4) tenu++; return false; }, 16);
    expect(dedans && ouverte).toBe(true); expect(porte(), 'refermée').toBe(close); expect(gestes).toEqual(['debout', 'marche_vive', 'pousse_porte', 'marche', 'pose_table', 's_attable']); expect(pres, 'jamais collés').toBeGreaterThan(24); expect(w.flags.dessous).toBe(1); expect(tenu / 60).toBeGreaterThan(3.4); expect(w.time - t0).toBeLessThan(12);
    // la lanterne est sur leur table, plus dans sa main ; chacun à sa place : elle, le petit, nous, le chien
    expect(nous.forme).toBe(0); const l = lampe()!; expect(l.x).toBeGreaterThan(de('petit').x); expect(l.x).toBeLessThan(X(MAISON.table + MAISON.long)); const x = ['dame', 'petit', 'nous', 'chien'].map(q => de(q).x); for (let i = 1; i < 4; i++) expect(x[i]! - x[i - 1]!).toBeGreaterThan(12); expect(x[3]).toBeLessThan(seuil - 20);
    // la vraie porte s'ouvre, ils y sont encore, et notre ombre avec eux ; ils ne s'en vont qu'avec la lampe
    expect(r.until(() => !w.player.frozen, 5)).toBe(true); r.wait(3); expect(w.puppets.size).toBe(4); expect(nous.alpha).toBe(1); expect(w.ownShadow).toBeCloseTo(0); r.takeLantern(); r.wait(.6); expect(w.puppets.size).toBe(0); expect(lampe()).toBeUndefined(); expect(g.obj('maison_ombre')).toBeDefined(); expect(w.player.anim).not.toBe('kneel'); expect(w.ownShadow).toBeCloseTo(.5);
  });

  it('le pantin de bois reprend ses ailes quand son ombre ouvre les siennes : l\'ange, c\'est lui', () => {
    const g = start(), { w } = g, A = () => g.obj('ailes_bois')!.pos, B = g.obj('geant_bois')!.pos, dos = () => Math.hypot(A().x - B.x, A().z + AILES.boulon - EPAULES); expect(dos()).toBeGreaterThan(20); expect(ailes(g)).toBe(true); expect(dos()).toBeLessThan(1); expect(A().y).toBeLessThan(B.y); expect(w.flags.dessous).toBeUndefined();
    const h = start('loge'), a = h.obj('ailes_bois')!.pos; expect(Math.abs(a.x - B.x)).toBeLessThan(1);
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

  it('l\'ombre qui s\'éveille est un ange avant d\'être un pont : deux ailes ouvertes plus haut que sa tête, un cercle d\'or, une bonne seconde', () => {
    const g = start(), { w, r } = g; g.poser(S.ailes!.x, S.ailes!.y); const ouvert = ombreAilee(OUVRE - 1), sprite = () => w.extraSprites.some(q => q.frame === ouvert.mur && (q.alpha ?? 1) > 0); expect(r.until(sprite, 14)).toBe(true); let n = 0;
    while (sprite()) { expect(w.objects.length && r.state().solids.includes('aile'), 'le pont vient après').toBe(false); n++; r.step(); } expect(n / 60).toBeGreaterThan(1); expect(r.until(() => w.checkpointId === 'pont', 6)).toBe(true); expect(w.lights.find(l => l.id === 'aureole')!.intensity).toBeGreaterThan(.4);
    // à gauche comme à droite, une aile large, dont le haut dépasse la tête ; et de l'or des deux côtés
    const { albedo: a } = ouvert.mur.surface, X = ouvert.mur.ax, haut = (x0: number, x1: number) => { for (let y = 0; y < a.h; y++) for (let x = x0; x < x1; x++) if (a.data[(y * a.w + x) * 4 + 3]! && a.data[(y * a.w + x) * 4]! < 100) return a.h - 1 - y; return 0; }, or = (x0: number, x1: number) => { let q = 0; for (let y = 0; y < a.h; y++) for (let x = x0; x < x1; x++) if (a.data[(y * a.w + x) * 4 + 3]! && a.data[(y * a.w + x) * 4]! > 200) q++; return q; };
    const tete = haut(X - 6, X + 6); expect(haut(X - 60, X - 40)).toBeGreaterThan(tete); expect(haut(X + 40, X + 60)).toBeGreaterThan(tete); expect(or(X - 40, X)).toBeGreaterThan(60); expect(or(X, X + 40)).toBeGreaterThan(60);
    // une partie reprise plus loin le retrouve tel quel
    const h = start('loge'); expect(h.w.lights.some(l => l.id === 'aureole' && l.intensity > .4)).toBe(true);
  });

  it('en arrivant, l\'affiche est éclairée : c\'est elle qu\'on voit en descendant', () => { for (const salle of [1, -1]) { const g = start('start', { flags: { salle } }); g.r.wait(2); expect(g.w.lights.find(l => l.id === 'affiche')!.intensity).toBeGreaterThan(.8); } });

  it('le murmure de la salle ne descend pas avec nous : plus rien n\'en sonne au dessous, ni sous le carton du chapitre', () => {
    // ce que la carte son joue vraiment, et non ce que le lieu lui a demandé
    const sonne = new Map<string, string>(), q = quietAudio(), input = createInput(), w = createWorld({ audio: { ...q, loop: (k, id, o) => { if (o) sonne.set(k, id); else sonne.delete(k); } }, input, models: MODELS, chars: bodies(), onSave: () => {}, onEnd: () => {} }), garde = { bag: [], grace: 0, flags: { salle: 1 }, journal: [], playSeconds: 0 };
    w.enter(dessous(), 'start', garde); w.audio.loop('assis', 'audience', { x: 240, y: 100, gain: .7 }); w.audio.loop('foule', 'crowd', { gain: .5 }); expect([...sonne.values()].sort()).toEqual(expect.arrayContaining(['audience', 'crowd']));
    w.enter(dessous(), 'start', garde); for (let i = 0; i < 120; i++) { input.update(); w.step(); } expect([...sonne.values()].filter(id => id === 'audience' || id === 'crowd')).toEqual([]);
    w.quiet(); expect(sonne.size).toBe(0);
  });

  it('la fin du chapitre fait taire le monde au milieu d\'un pas : ce pas-là s\'achève sans rien rallumer, et le lieu suivant sonne de nouveau', () => {
    const sonne = new Map<string, string>(), q = quietAudio(), input = createInput(), garde = { bag: [], grace: 0, flags: {}, journal: [], playSeconds: 0 }; let fin = 0;
    // comme main.ts : au signal de la fin, plus un son. Il arrive pendant un pas, d'un script du lieu
    const w = createWorld({ audio: { ...q, loop: (k, id, o) => { if (o) sonne.set(k, id); else sonne.delete(k); } }, input, models: MODELS, chars: bodies(), onSave: () => {}, onEnd: () => { fin++; w.quiet(); } }), pas = (n: number) => { for (let i = 0; i < n; i++) { input.update(); w.step(); } };
    w.enter(dessous(), 'loge', garde); pas(60); expect(sonne.get('lanterne')).toBe('fire');
    w.run((function* () { yield .1; w.endEpisode({ level: 'grenier', checkpoint: 'start' }); w.audio.loop('vent', 'wind', { gain: .2 }); })()); pas(7); expect(fin).toBe(1); expect([...sonne]).toEqual([]);
    w.enter(dessous(), 'loge', garde); pas(60); expect(sonne.get('lanterne')).toBe('fire');
  });

  it('la roue des machines répond : elle part, le bois claque, ses cordes courent, puis elle s\'arrête ; on la relance quand on veut', () => {
    for (const point of ['start', 'porte']) {
      const g = start(point), { w, r } = g; if (point === 'start') r.takeLantern(); const images = new Set<unknown>(), roue = () => w.extraSprites.find(q => q.mur && q.frame.surface.albedo.w === 2 * G.tambour.r + 3)!, repos = roue().frame, courent = () => w.extraSprites.filter(q => q.mur && q.frame.surface.albedo.w === 3 && q.alpha).length;
      expect(courent()).toBe(0); if (point === 'porte') r.walkTo(300, 200); const n = g.log.length; expect(r.use('tambour'), point).toBe(true); expect(r.until(() => courent() === 2, 3)).toBe(true); r.until(() => { images.add(roue().frame); return !w.player.frozen; }, 3); expect(w.player.frozen).toBe(false);
      expect(r.until(() => { images.add(roue().frame); return !courent(); }, 8), 'elle finit par s\'arrêter').toBe(true); expect(images.size).toBeGreaterThan(20); expect(roue().frame).not.toBe(repos); expect(g.log.slice(n).filter(l => l.includes('step_wood')).length).toBeGreaterThan(6); expect(r.use('tambour')).toBe(true); expect(r.until(() => courent() === 2, 3)).toBe(true); expect(w.flags.dessous ?? 0).toBe(point === 'porte' ? -1 : 0);
    }
  });

  it('jamais plus de six lumières à la fois : la septième ne se verrait pas', () => {
    const g = start('start', { flags: { salle: 1 } }), { w, r } = g, compte = () => w.allLights().filter(l => l.intensity > 0).length; let max = 0; expect(ailes(g)).toBe(true); r.takeLantern(); const pas = () => { max = Math.max(max, compte()); };
    for (const [x, y] of [[60, 200], [300, 200], [378, 200], [420, 200], [470, 200], [520, 200], [600, 200], [650, 200], [760, 200], [840, 210]] as const) { for (let i = 0; i < 12 && Math.hypot(w.player.pos.x - x, w.player.pos.y - y) > 8; i++) { r.walkTo(x, y, { seconds: .4 }); pas(); } r.wait(.2); pas(); } expect(w.player.pos.x).toBeGreaterThan(800); expect(max).toBeLessThanOrEqual(6);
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
