/** La salle jouée par de vraies entrées : chaque tableau, les erreurs, tous les rythmes d'appui, chaque reprise, les deux issues, et ce que coûte la foule. */
import { beforeAll, describe, expect, it } from 'vitest';
import type { SaveData } from '../src/core/types';
import { MODELS } from '../src/art/models/index';
import { chargerPublic } from '../src/art/public';
import { createInput } from '../src/input/input';
import salle from '../src/levels/salle';
import { GRANDIT, Grandir, jugerRetour, type Retour } from '../src/levels/salle.presque';
import { HOMME, SALLE_GEO as G } from '../src/levels/salle.room';
import { attache } from '../src/puppets/index';
import { createWorld } from '../src/world/index';
import { quietAudio } from '../src/world/quiet';
import { Robot } from '../src/world/robot';
import { ombreDuPetit } from '../src/world/shadowscene';

const N = G.nord, A = G.axe;
async function start(point = 'start', keep: Partial<SaveData> = {}) {
  const log: string[] = [], saves: SaveData[] = [], partis: string[] = [], boucles = new Map<string, { id: string; gain: number }>(), touches = new Set<string>(), input = createInput(), w = createWorld({ audio: { ...quietAudio(log), loop: (k, id, o) => { if (o) boucles.set(k, { id, gain: o.gain ?? 1 }); else boucles.delete(k); } }, input, models: MODELS, onHint: id => { touches.add(id); }, onSave: d => { saves.push(structuredClone(d)); }, onGoto: (l, c) => { partis.push(`${l}/${c}`); } });
  w.enter(salle(), point, { bag: [], grace: 0, flags: {}, journal: [], playSeconds: 0, ...keep }); await chargerPublic(); await Promise.resolve();
  let sprites = 0, lights = 0, n = 0; const r = new Robot({ world: w, input, step: () => { input.update(); w.step(); if (++n % 12 === 0) { const s = w.scene(1); sprites = Math.max(sprites, s.objects.length + s.sprites.filter(q => { const a = q.frame.surface.albedo, X = q.x - q.frame.ax - s.cam.x, Y = q.y - (q.z ?? 0) - q.frame.ay - s.cam.y; return (q.alpha ?? 1) > 0 && X < 480 && X + a.w > 0 && Y < 270 && Y + a.h > 0; }).length); lights = Math.max(lights, s.lights.filter(l => l.intensity > 0).length); } } });
  const jusque = (c: string, s = 60) => { expect(r.until(() => w.checkpointId === c, s), `jusqu'à ${c}, resté à ${w.checkpointId}`).toBe(true); expect(r.until(() => !w.player.frozen, 10)).toBe(true); };
  /** lever deux fois, `n` images entre les deux */
  const signe = (n = 30) => { r.hold('raise', 14); r.step(Math.max(1, n - 14)); r.hold('raise', 14); r.step(14); };
  const toctoc = (n = 24) => { r.use('porte'); r.step(n - 1); r.tap('use'); };
  return { w, r, log, saves, partis, input, boucles, touches, jusque, signe, toctoc, cout: () => ({ sprites, lights }) };
}
type Partie = Awaited<ReturnType<typeof start>>;
/** il pose le petit devant la lanterne : son ombre vient s'asseoir */
const percher = ({ r }: Partie) => { expect(r.place('mannequin', HOMME.x, N + 46)).toBeTruthy(); r.stow(); r.putLantern(HOMME.x, N + 120); };
/** premier temps : le châssis à mi-chemin de la lanterne, son ombre autour de la marque */
const cadrer = ({ w, r }: Partie, x: number = G.marque.x, d = 50, lampe = 94, yaw = 0) => { if (!w.player.bag.includes('cape_theatre')) expect(r.pick('cape_theatre')).toBe(true); r.stow(); expect(r.place('cape_theatre', x, N + d)).toBeTruthy(); if (yaw) w.objects.find(o => o.model === 'cape_theatre')!.yaw = yaw; r.stow(); if (!w.lantern.carried) r.takeLantern(); r.putLantern(x, N + lampe); };
const froide = ({ w, saves }: Partie) => w.checkpointId === 'fenetre' && saves.at(-1)?.flags.sl_fen !== undefined;
/** second temps : sa lampe, haute, devant les carreaux */
const allumer = ({ w, r }: Partie, x: number = G.marque.x) => { if (w.lantern.carried) r.putLantern(250, N + 96); expect(r.takeLamp('rampe')).toBe(true); r.putLamp(x, N + 24); r.notch('rampe', 2); };
const fenetre = (p: Partie, x?: number) => { cadrer(p, x); expect(p.r.until(() => froide(p), 12), 'le premier temps').toBe(true); allumer(p); };
const ramener = ({ w, r }: Partie) => { r.takeLantern(); if (!w.player.bag.includes('mannequin')) expect(r.pick('mannequin')).toBe(true); expect(r.place('mannequin', G.croix.x, G.croix.y)).toBeTruthy(); r.stow(); r.walkTo(166, N + 126); r.walkTo(174, N + 58, { seconds: 9 }); };
/** Ce qu'on fait pour arriver à chaque étape. */
const JEU: Record<string, (p: Partie) => void> = {
  epaules: ({ w, r }) => { const { x, y } = w.lamps[0]!.pos; r.approach(x, y, 28); r.aim(x, y, 8); r.step(2); r.tap('use'); r.until(() => w.lamps[0]!.lit, 2); expect(w.lamps[0]!.lit).toBe(true); }, soir: percher, fenetre: ({ r }) => { r.takeLantern(); r.ring(); }, revient: fenetre, deux: ramener, salut: p => { p.r.takeLantern(); p.signe(); p.toctoc(); }, souffle: () => {},
  fin: ({ r }) => { r.takeLantern(); r.putLantern(A - 10, N + 100); },
};
const ORDRE = Object.keys(JEU), libre = (p: Partie, s = 40) => expect(p.r.until(() => !p.w.player.frozen, s)).toBe(true);

describe('la salle', { timeout: 240_000 }, () => {
  beforeAll(async () => { await chargerPublic(); });
  it('de bout en bout, et chaque point de reprise', async () => {
    const p = await start('start', { bag: ['mannequin'] }); libre(p); for (const c of ORDRE) { JEU[c]!(p); p.jusque(c, 90); }
    expect(p.w.flags.salle).toBe(1); expect(p.w.lantern.lit).toBe(false); expect(p.r.use('trappe')).toBe(true); expect(p.r.until(() => p.partis.length > 0, 20)).toBe(true); expect(p.partis).toEqual(['dessous/start']); expect(p.w.player.bag.filter(Boolean)).toEqual([]); expect(p.w.flags.sl_v).toBe(2);
    expect(p.w.journal).toEqual(expect.arrayContaining(['lampe_scene', 'deux_moities', 'etoiles'])); expect(p.cout().sprites).toBeLessThanOrEqual(256); expect(p.cout().lights).toBeLessThanOrEqual(6);
    // reprendre à chaque point, et faire le tableau suivant
    for (let i = 0; i < ORDRE.length - 1; i++) { const s = p.saves.find(q => q.checkpoint === ORDRE[i])!; expect(s, ORDRE[i]).toBeTruthy(); const q = await start(s.checkpoint, structuredClone(s)); JEU[ORDRE[i + 1]!]!(q); q.jusque(ORDRE[i + 1]!, 90); }
  });
  it('le pantin oublié : il le réclame, et on retourne le chercher', async () => {
    const p = await start('start'), { w, r } = p, homme = () => w.puppets.get('homme')!; libre(p); JEU.epaules!(p); p.jusque('epaules'); const vus = new Set<string>(); r.until(() => { vus.add(homme().anim); return false; }, 26); expect([...vus]).toEqual(expect.arrayContaining(['chapeau_leve', 'demande'])); expect(w.checkpointId).toBe('epaules');
    r.walkTo(30, N + 68); p.input.injectMove({ x: -1, y: 0 }); expect(r.until(() => p.partis.length > 0, 6)).toBe(true); p.input.injectMove({ x: 0, y: 0 }); expect(p.partis).toEqual(['coulisses/retour']);
    // il revient avec : le rideau tombe derrière lui, et l'homme met un genou à terre
    const q = await start('retour', { flags: { ...w.flags }, bag: ['mannequin'] }); q.r.wait(2); expect(q.w.flags.sl_etape).toBe(1); expect(q.w.lamps[0]!.lit).toBe(true); expect(q.w.puppets.get('homme')!.anim, 'au fond du sac, il ne le voit pas').toBe('demande'); q.r.walkTo(4, N + 68, { seconds: 3 }); q.r.wait(1); expect(q.partis).toEqual([]); expect(q.w.player.pos.x).toBeGreaterThan(12); JEU.soir!(q); q.jusque('soir');
  });
  it('une partie d\'avant y rentre par la porte, sans rien perdre ni rien garder de trop', async () => {
    for (const [point, etape] of [['epaules', 1], ['perdu', 2], ['soir', 4], ['signe', 7], ['souffle', 8]] as const) for (const bag of [['mannequin', 'cape_theatre', 'perche'], []] as const) {
      const p = await start(point, { bag: [...bag], flags: { sl_etape: etape, sl_vu: 1, sl_cloison: 1, sl_mannequin: 170226 } }), { w } = p; libre(p); expect(w.checkpointId, point).toBe('start'); expect(w.player.bag.filter(Boolean)).toEqual(['mannequin']); expect(w.objects.filter(o => o.model === 'mannequin')).toEqual([]); expect(w.objects.filter(o => o.model === 'cape_theatre').length).toBe(1); expect(w.objects.filter(o => o.model === 'perche')).toEqual([]); expect(w.lamps[0]!.lit).toBe(false);
      if (etape === 4) { JEU.epaules!(p); p.jusque('epaules'); JEU.soir!(p); p.jusque('soir'); }
    }
  });
  it('sa lampe, portée ailleurs, y reste ; et elle attend une flamme', async () => {
    const p = await start('start', { bag: ['mannequin'] }), { w, r } = p; libre(p); r.wait(6); expect(w.checkpointId).toBe('start'); expect(w.puppets.get('homme')!.anim).toBe('bras_ouverts');
    JEU.epaules!(p); p.jusque('epaules'); r.putLantern(130, N + 118); expect(r.takeLamp('rampe')).toBe(true); r.putLamp(330, N + 60); r.takeLantern(); JEU.soir!(p); p.jusque('soir'); const s = p.saves.at(-1)!, q = await start('soir', structuredClone(s)); expect(q.w.lamps[0]!.pos.x).toBeCloseTo(330, -1); expect(q.w.lamps[0]!.lit).toBe(true); JEU.fenetre!(q); q.jusque('fenetre', 90);
  });
  it('ce qui ne suffit pas', async () => {
    // à côté de lui, ou trop bas : il le sent venir, il ne l'a pas
    const p = await start('epaules', { bag: ['mannequin'] }), { w, r } = p; r.place('mannequin', 250, N + 46); r.stow(); r.walkTo(166, N + 120); r.wait(3); expect(w.checkpointId).toBe('epaules'); expect(w.puppets.get('homme')!.anim).toBe('genou'); expect(w.puppets.has('petit')).toBe(false);
    // il ne revient pas d'un seul coup : il faut le ramener
    const q = await start('revient', { bag: ['mannequin'] }); q.r.walkTo(174, N + 62); q.r.place('mannequin', G.croix.x, G.croix.y); q.r.stow(); q.r.wait(4); expect(q.w.checkpointId).toBe('revient');
    // une moitié n'est pas la salle
    const s = await start('deux'); s.signe(); s.r.wait(4); s.signe(); s.r.wait(3); expect(s.w.checkpointId).toBe('deux'); s.toctoc(); s.jusque('salut'); const u = await start('deux'); u.toctoc(); u.r.wait(4); expect(u.w.checkpointId).toBe('deux'); u.r.walkTo(200, N + 70); u.signe(); u.jusque('salut');
  });
  it('le petit : jamais un saut, et il s\'en va du côté d\'où l\'on viendra', async () => {
    const p = await start('epaules', { bag: ['mannequin'] }), { w } = p, e = () => w.puppets.get('petit'); percher(p); expect(p.r.until(() => !!e(), 10)).toBe(true); let saut = 0, x = e()!.x, dernier = x; p.r.until(() => { const q = e(); if (!q) return true; saut = Math.max(saut, Math.abs(q.x - x)); x = dernier = q.x; return false; }, 30); expect(saut).toBeLessThan(4); expect(dernier).toBeLessThan(G.toile.x0 + 14); expect(p.log.some(l => /\bgrelot\b/.test(l))).toBe(true); p.jusque('soir'); expect(w.puppets.get('homme')).toMatchObject({ anim: 'bras_ouverts', x: HOMME.x });
  });
  it('la dernière note tombe une fois le silence ouvert, sinon il l\'avale ; et chaque course du petit n\'a qu\'une prise de grelot', async () => {
    const ecoute = ({ w }: Partie) => { const l: string[] = [], a = w.audio, sfx = a.sfx.bind(a), hush = a.hush?.bind(a); a.sfx = (id, o) => { l.push(id + (o?.takes ?? []).join('')); sfx(id, o); }; a.hush = (s, b) => { l.push(s ? 'ferme' : 'ouvre'); hush?.(s, b); }; return l; };
    const p = await start('revient', { bag: ['mannequin'] }), l = ecoute(p); ramener(p); p.jusque('deux'); const n = l.indexOf('note_finale'); expect(n).toBeGreaterThan(0); expect(l.slice(0, n).filter(q => q === 'ferme' || q === 'ouvre').at(-1)).toBe('ouvre');
    const q = await start('epaules', { bag: ['mannequin'] }), m = ecoute(q); percher(q); q.jusque('soir'); expect(m.filter(s => s === 'grelot56')).toHaveLength(2);
  });
  it('à tous les rythmes, aucun appui ne se perd', async () => {
    for (let n = 14; n <= 40; n += 2) {
      const p = await start('fenetre'), { r, log } = p, coups = () => log.filter(l => /\bknock\b/.test(l)).length; expect(r.use('porte')).toBe(true); for (let i = 0; i < 4; i++) { r.step(n - 1); r.tap('use'); } r.wait(2.5); expect(coups(), `coups, ${n} images`).toBe(5);
      const q = await start('deux'); q.toctoc(n); q.r.wait(1.5); q.signe(Math.max(n, 20)); q.jusque('salut');
    }
  });
  it('la cloison ne prend pas plus de dix secondes, et tout le monde y passe', async () => {
    const p = await start('deux'), { w, r } = p; p.signe(); r.wait(2); r.use('porte'); r.step(23); r.tap('use'); let fige = 0; r.until(() => { if (w.player.frozen) fige += 1 / 60; return w.checkpointId === 'salut'; }, 40); expect(w.checkpointId).toBe('salut'); expect(fige).toBeLessThan(12.5); expect(w.flags.sl_cloison).toBe(1);
  });
  it('le dernier salut : ce qui reste, et ce qu\'on peut rapporter', async () => {
    const p = await start('salut'), { w, r } = p, la = (id: string) => w.objects.find(o => o.model === id); p.jusque('souffle', 90); expect(w.puppets.has('homme')).toBe(false); expect(w.puppets.has('petit')).toBe(false); expect(la('porte_habit')).toBeUndefined(); expect(la('habits_tombes')).toBeTruthy(); expect(la('mannequin')!.pos).toMatchObject({ x: G.croix.x, y: G.croix.y }); expect(la('chapeau_plume')!.pos).toMatchObject({ ...G.chapeau });
    // le chapeau ne quitte pas la scène : à la trappe, il va le rendre de lui-même, puis il descend
    const s = structuredClone(p.saves.at(-1)!), q = await start('souffle', structuredClone(s)); expect(q.r.pick('chapeau_plume')).toBe(true); expect(q.r.use('trappe')).toBe(true); expect(q.r.until(() => q.partis.length > 0, 20)).toBe(true); expect(q.w.player.bag.filter(Boolean)).toEqual([]); expect(q.w.flags).toMatchObject({ salle: -1 }); expect(q.w.flags.acteur).toBe(1); expect(q.w.grace).toBeCloseTo(s.grace);
    // rapporté : il est chez lui, et il y reste
    const u = await start('souffle', structuredClone(s)); expect(u.r.pick('chapeau_plume')).toBe(true); expect(u.r.place('chapeau_plume', G.croix.x - 18, G.croix.y + 12)).toBeTruthy(); u.r.wait(1); expect(u.w.flags.acteur).toBe(1); expect(u.w.grace).toBeCloseTo(s.grace + .3); expect(u.w.objects.filter(o => o.model === 'chapeau_plume').length).toBe(1);
    const v = await start('souffle', { flags: { ...u.w.flags }, grace: u.w.grace }); expect(v.w.objects.filter(o => o.model === 'chapeau_plume').length).toBe(1); expect(v.w.objects.find(o => o.model === 'chapeau_plume')!.pos.x).toBeGreaterThan(G.croix.x - 40);
  });
  it('un chapeau à la main, un clic n\'importe où dans la trappe ouverte fait descendre, et le chapeau est sur la veste', async () => {
    const T = G.trappe; for (const [dx, y] of [[4, T.y0 + 4], [28, T.y0 + 18], [52, T.y1 - 4], [50, T.y0 + 5]] as const) {
      const p = await start('fin', { bag: ['chapeau_plume'], flags: { salle: 1, sl_etape: 8, sl_v: 2, sl_cloison: 1, sl_vu: 1 } }), { w, r } = p, poses: number[] = []; r.wait(1); r.walkTo(118, N + 104); r.tap('slot1'); r.aim(T.x0 + dx, y); r.step(3); expect(w.hand.item).toBe('chapeau_plume'); expect(w.hand.ghost, `${dx},${y}`).toBeNull();
      r.tap('use'); r.until(() => { const c = w.objects.find(o => o.model === 'chapeau_plume'); if (c) poses.push(c.pos.x); return p.partis.length > 0; }, 14); expect(p.partis).toEqual(['dessous/start']); expect(w.flags.acteur).toBe(1); expect(new Set(poses).size).toBe(1); expect(Math.abs(poses[0]! - G.croix.x)).toBeLessThan(30); expect(w.player.bag.filter(Boolean)).toEqual([]);
    }
  });
  it('après le noir : notre lanterne d\'abord, aucun bruit de flamme sans flamme, et une salle vide qui se tait', async () => {
    const p = await start('souffle'), { w, r, log, boucles } = p, gens = () => [...boucles.values()].filter(b => /crowd|audience|applause/.test(b.id)); r.wait(1); expect(gens().length).toBeGreaterThan(0); JEU.fin!(p); p.jusque('fin', 90); r.wait(2); expect(gens()).toEqual([]); expect([...boucles.values()].filter(b => b.id === 'fire' && b.gain > .02)).toEqual([]);
    // sa petite lampe est juste à côté : la touche et le clic prennent la nôtre
    const l = w.lamps[0]!; const n = log.length; r.walkTo(l.pos.x + 26, l.pos.y + 20); r.putLantern(l.pos.x + 12, l.pos.y + 4); r.walkTo(l.pos.x - 4, l.pos.y + 14); r.tap('lantern'); r.wait(1); expect(w.lantern.carried).toBe(true); expect(l.carried).toBe(false);
    r.tap('lantern'); r.wait(.6); r.aim(l.pos.x, l.pos.y, 10); r.step(3); expect(w.hand.target?.kind).not.toBe('lamp'); r.tap('lantern'); r.wait(1); expect(w.lantern).toMatchObject({ carried: true, lit: false }); expect(l.lit).toBe(false); expect(log.slice(n)).not.toContain('lantern_light');
    // et s'il part sans elle, elle l'appelle, mais sans flamme non plus
    r.putLantern(300, N + 70); r.use('trappe'); r.wait(4); expect(p.partis).toEqual([]); expect(log.slice(n)).not.toContain('lantern_light');
  });
  it('la touche qui retourne ne se montre pas pour le décor de fenêtre, sauf s\'il est à l\'envers', async () => {
    const p = await start('fenetre'), { r, touches, w } = p; r.wait(1); expect(r.pick('cape_theatre')).toBe(true); r.aim(300, N + 60); r.wait(3); expect(w.hand.item).toBe('cape_theatre'); expect(touches.has('use')).toBe(true); expect(touches.has('flip')).toBe(false); r.tap('flip'); r.wait(.5); expect(touches.has('flip')).toBe(true);
  });
  it('la lampe ne se donne pas par mégarde, et se reprend', async () => {
    const p = await start('salut'), { w, r } = p; r.putLantern(A, N + 98); if (r.until(() => w.checkpointId === 'souffle', 90)) { r.wait(5); expect(w.lantern.lit).toBe(true); }
    const q = await start('souffle'); q.r.putLantern(A - 10, N + 98); q.r.wait(.8); q.r.tap('lantern'); q.r.wait(4); expect(q.w.lantern).toMatchObject({ carried: true, lit: true }); expect(q.w.flags.salle).toBeUndefined();
    for (let i = 0; i < 10; i++) { q.r.tap('lantern'); q.r.wait(.45); } expect(q.w.flags.salle).toBeUndefined(); expect(q.w.lantern.lit).toBe(true);
  });
  it('l\'autre issue, d\'où qu\'on vienne', async () => {
    for (const [x, y] of [[128, N + 112], [32, N + 126], [72, N + 92], [180, N + 60]] as const) {
      const p = await start('souffle'), { w, r } = p; r.walkTo(x, y); expect(r.use('trappe'), `${x}`).toBe(true); expect(r.until(() => p.partis.length > 0, 15)).toBe(true); expect(w.flags.salle).toBe(-1); expect(w.grace).toBeCloseTo(-.3); expect(w.lantern.lit).toBe(true); expect(w.player.bag.filter(Boolean)).toEqual([]);
    }
    // pas sans la lanterne
    const p = await start('souffle'), { r } = p; r.putLantern(330, N + 60); r.use('trappe'); r.wait(4); expect(p.partis).toEqual([]); expect(p.w.player.frozen).toBe(false); r.takeLantern(); r.use('trappe'); expect(r.until(() => p.partis.length > 0, 15)).toBe(true);
  });
  it('quand il n\'y a plus personne, on peut aller rendre, et revenir', async () => {
    const p = await start('fin', { flags: { salle: 1, sl_etape: 8, sl_v: 2, sl_cloison: 1, sl_vu: 1 } }), { w, r } = p; r.walkTo(30, N + 68); p.input.injectMove({ x: -1, y: 0 }); expect(r.until(() => p.partis.length > 0, 6)).toBe(true); p.input.injectMove({ x: 0, y: 0 }); expect(p.partis).toEqual(['coulisses/retour']);
    const q = await start('retour', { flags: { ...w.flags } }); expect(q.w.lantern.lit).toBe(true); q.r.wait(2); expect(q.w.lantern.lit).toBe(false); expect(q.r.use('trappe')).toBe(true); expect(q.r.until(() => q.partis.length > 0, 15)).toBe(true); expect(q.w.flags.salle).toBe(1);
  });
  it('rien ne reste pris sous la trappe, et on descend droit par l\'échelle', async () => {
    const p = await start('salut'), { w, r } = p; r.walkTo(72, N + 112); p.jusque('souffle', 90); expect(r.walkTo(180, N + 70, { seconds: 10 })).toBeLessThan(8);
    const xs = new Set<number>(); let y = -99, recul = 0; expect(r.use('trappe')).toBe(true); r.until(() => { if (w.player.anim === 'climb' && w.player.visible) { xs.add(Math.round(w.player.pos.x)); recul = Math.max(recul, y - w.player.pos.y); y = w.player.pos.y; } return p.partis.length > 0; }, 20); expect(p.partis.length).toBe(1); expect([...xs]).toEqual([G.trappe.echelle]); expect(recul).toBeLessThan(.01);
  });
  it('ce dont ce n\'est pas l\'heure répond à chaque appui, et ne cède pas', async () => {
    for (const id of ['treuil', 'battants']) for (let n = 14; n <= 44; n += 10) {
      const p = await start('fenetre'), { w, r, input } = p; let gestes = 0, av: string | null = null; const pas = (k: number) => { for (let i = 0; i < k; i++) { r.step(1); const a = w.player.anim; if (a && a !== av && (a === 'push_rotate' || a === 'pick')) gestes++; av = a; } };
      expect(r.use(id)).toBe(true); for (let i = 0; i < 3; i++) { pas(n - 3); input.inject('use', true); pas(3); input.inject('use', false); } pas(200); expect(gestes, `${id}, ${n} images`).toBeGreaterThanOrEqual(4); expect(gestes).toBeLessThanOrEqual(5); expect(w.player.frozen).toBe(false); expect(w.checkpointId).toBe('fenetre');
    }
    const q = await start('souffle'); expect(q.r.use('treuil')).toBe(false); expect(q.r.use('battants')).toBe(false);
  });
  it('la fenêtre en deux temps : l\'ombre reste, froide ; puis une flamme, posée ou tenue, et elle s\'allume', async () => {
    for (const main of ['lampe posée', 'lampe tenue', 'lanterne levée'] as const) {
      const p = await start('fenetre'), { w, r } = p, elle = w.puppets.get('souffleuse')!, fen = () => w.lights.find(l => l.id === 'fenetre'); r.wait(.5); expect(elle.anim).toBe('mime_grandit'); cadrer(p); expect(r.until(() => !!fen(), 3), 'une seconde suffit').toBe(true); expect(r.until(() => froide(p), 6)).toBe(true);
      expect(fen()!.intensity).toBeLessThan(.1); expect(w.checkpointId).toBe('fenetre'); r.wait(3); expect(w.objects.some(o => o.model === 'cape_theatre'), 'il est remonté').toBe(false); expect(elle.anim).toBe('mime_allume'); expect(w.checkpointId).toBe('fenetre');
      if (main === 'lampe posée') allumer(p); else if (main === 'lampe tenue') { expect(r.takeLamp('rampe')).toBe(true); for (let i = 0; i < 2; i++) { r.cran(true); r.step(6); } r.walkTo(G.marque.x, N + 26, { near: 4 }); } else { r.takeLantern(); r.walkTo(G.marque.x, N + 14, { near: 4 }); r.wait(2); expect(w.checkpointId, 'pas levée').toBe('fenetre'); r.press('raise', true); }
      expect(r.until(() => fen()!.intensity > .45, 4), main).toBe(true); r.press('raise', false); p.jusque('revient');
    }
  });
  it('chaque erreur dit laquelle : trop petite, trop grande, à côté, de travers, trop basse', async () => {
    const voir = async (d: number, lampe: number, x: number = G.marque.x, yaw = 0) => { const p = await start('fenetre'), { w, r } = p, elle = w.puppets.get('souffleuse')!, homme = w.puppets.get('homme')!, vus = new Set<string>(); cadrer(p, x, d, lampe, yaw); let av = 99, recule = 0, grandit = 0; r.until(() => { vus.add(elle.anim); if (homme.anim === 'montre' && homme.lookAt?.x === G.marque.x) vus.add('la marque'); if (elle.anim === 'mime_grandit') { if (elle.animTime < av - 1e-4 && av - elle.animTime < .2) recule++; else if (elle.animTime > 2.7 && elle.animTime < 4.2) grandit++; } av = elle.animTime; return false; }, 7); expect(w.flags.sl_fen).toBeUndefined(); return { vus, recule, grandit, p }; };
    const petite = await voir(14, 100); expect(petite.grandit).toBeGreaterThan(20); expect(petite.recule).toBe(0); expect(petite.vus.has('non')).toBe(false);
    const grande = await voir(70, 94); expect(grande.recule).toBeGreaterThan(40);
    const cote = await voir(50, 94, G.marque.x - 34), travers = await voir(50, 94, G.marque.x, 3); for (const q of [cote, travers]) { expect(q.vus.has('non')).toBe(true); expect(q.vus.has('retient')).toBe(true); } expect(cote.vus.has('la marque')).toBe(true); expect(travers.p.w.puppets.get('homme')!.anim).not.toBe('montre');
    // la flamme trop basse : dans le trou, la lampe monte ; et l'on n'a rien perdu
    const { w, r, ...p } = await start('fenetre', { flags: { sl_v: 2, sl_etape: 3, sl_vu: 1, sl_fen: 304 } }), elle = w.puppets.get('souffleuse')!; r.takeLantern(); r.walkTo(G.marque.x, N + 24, { near: 4 }); r.wait(1.5); let monte = 0, av = 0; r.until(() => { if (elle.anim === 'mime_allume' && elle.animTime > 2.44 && elle.animTime < 3.4 && elle.animTime > av) monte++; av = elle.animTime; return false; }, 5); expect(monte).toBeGreaterThan(20); expect(elle.allure).toBe(0); expect(w.checkpointId).toBe('fenetre'); r.press('raise', true); r.until(() => w.checkpointId === 'revient', 20); r.press('raise', false); ({ ...p, w, r } as Partie).jusque('revient');
  });
  it('des marges pour un stick : à une quinzaine de px près, tout passe', async () => {
    for (const [x, d, lampe] of [[G.marque.x + 7, 50, 94], [G.marque.x - 7, 50, 94], [G.marque.x, 42, 94], [G.marque.x, 56, 94], [G.marque.x, 50, 80], [G.marque.x, 50, 118]] as const) { const p = await start('fenetre'); cadrer(p, x, d, lampe); if (Math.abs(x - G.marque.x) > 1) { p.r.takeLantern(); p.r.putLantern(G.marque.x, N + lampe); } expect(p.r.until(() => froide(p), 9), `${x},${d},${lampe}`).toBe(true); }
    for (const x of [G.marque.x - 28, G.marque.x + 28]) { const p = await start('fenetre', { flags: { sl_v: 2, sl_etape: 3, sl_vu: 1, sl_fen: 304 } }); allumer(p, x); p.jusque('revient'); }
  });
  it('reprise au milieu des deux temps, et vieilles parties : le châssis ne revient pas, la barre disparaît', async () => {
    const p = await start('fenetre'); cadrer(p); expect(p.r.until(() => froide(p), 9)).toBe(true); const s = structuredClone(p.saves.at(-1)!); expect(s.checkpoint).toBe('fenetre');
    const q = await start('fenetre', s), fen = () => q.w.lights.find(l => l.id === 'fenetre'); q.r.wait(1); expect(fen()).toBeTruthy(); expect(fen()!.intensity).toBeLessThan(.1); expect(q.w.objects.some(o => o.model === 'cape_theatre')).toBe(false); allumer(q); q.jusque('revient');
    const u = await start('fenetre', { bag: ['mannequin', 'perche', 'cape_theatre'], flags: { sl_v: 2, sl_etape: 3, sl_vu: 1, sl_perche: 300260 } }); u.r.wait(.5); expect(u.w.player.bag.filter(Boolean)).toEqual(['mannequin', 'cape_theatre']); expect(u.w.objects.some(o => o.model === 'perche')).toBe(false); expect(u.w.flags.sl_perche).toBeUndefined(); fenetre(u); u.jusque('revient');
    const v = await start('revient', { bag: ['mannequin', 'perche', 'cape_theatre'], flags: { sl_v: 2, sl_etape: 4, sl_vu: 1, sl_fen: 298 } }); v.r.wait(.5); expect(v.w.player.bag.filter(Boolean)).toEqual(['mannequin']);
  });
  it('sa lampe dans la main, la molette règle son mât et le clic la pose, même devant le châssis', async () => {
    const p = await start('fenetre'), { w, r } = p, o = () => w.objects.find(q => q.model === 'cape_theatre')!; cadrer(p, 200, 60, 100); expect(r.takeLamp('rampe')).toBe(true); r.walkTo(200, N + 40, { near: 4 }); r.aim(200, N + 60, 28); r.step(3); const yaw = o().yaw, n = w.lamps[0]!.notch; r.cran(true); r.step(6); expect(o().yaw).toBe(yaw); expect(w.lamps[0]!.notch).toBe(n + 1);
    r.tap('use'); r.wait(.6); expect(w.lamps[0]!.carried).toBe(false); expect(w.player.bag.includes('cape_theatre')).toBe(false); expect(o()).toBeTruthy(); r.wait(.2); expect(r.pick('cape_theatre'), 'main vide, on le reprend').toBe(true);
  });
  it('elle recommence quand on sonne, et quand on s\'approche', async () => {
    const p = await start('fenetre'), { w, r } = p, elle = w.puppets.get('souffleuse')!; r.walkTo(60, N + 40); r.until(() => elle.anim === 'mime_grandit' && elle.animTime > 4, 40); r.ring(); r.wait(.4); expect(elle.anim).toBe('mime_grandit'); expect(elle.animTime).toBeLessThan(1);
    expect(r.until(() => elle.anim === 'souffle_texte', 40), 'entre deux, elle lui souffle son texte').toBe(true); r.walkTo(166, N + 100); expect(r.until(() => elle.anim === 'mime_grandit', 1.5)).toBe(true);
  });
  it('quand il le retrouve, il n\'y a plus qu\'eux, et tout revient à sa place', async () => {
    const p = await start('revient', { bag: ['mannequin'] }), { w, r } = p, h = () => w.puppets.get('homme')!, fen = () => w.lights.some(l => l.id === 'fenetre'); expect(fen()).toBe(true); JEU.deux!(p); expect(r.until(() => h().anim === 'recoit_saut', 30)).toBe(true); r.wait(1); const o = w.objects.find(q => q.model === 'porte_habit')!;
    expect(h().scale).toBeGreaterThan(HOMME.taille * 1.27); expect(w.puppets.get('petit')!.scale / HOMME.petit).toBeCloseTo(h().scale / HOMME.taille, 1); expect(fen()).toBe(false); expect(o.trame, 'ses affaires ne pâlissent plus').toBeUndefined(); expect(h().x + 28 * h().scale, 'et ils ne vont pas jusqu\'à elles').toBeLessThan(G.portant.x); p.jusque('deux'); expect(h().scale).toBeCloseTo(HOMME.taille, 3); expect(h().z).toBeCloseTo(0, 3); expect(h().x).toBeCloseTo(HOMME.x, 3); expect(o.trame).toBeUndefined();
  });
  it('le dernier salut : le petit rentre d\'abord ; puis l\'ombre et ses habits, un seul geste ; et le silence', async () => {
    for (const x of [110, 304]) {
      const p = await start('salut', { flags: { sl_etape: 6, sl_v: 2, sl_cloison: 1, sl_rampe: x + 1000 * (N + 24) + 2e6 } }), { w, r, log } = p, h = () => w.puppets.get('homme')!, la = (id: string) => w.objects.find(o => o.model === id); expect(r.until(() => h()?.anim === 'merci', 40)).toBe(true);
      expect(w.puppets.has('petit'), 'il est chez lui, il ne partira avec personne').toBe(false); expect(Math.abs(h().x - G.portant.x), 'son ombre est celle de ses habits').toBeLessThan(30); expect(h().x - 80).toBeGreaterThan(G.toile.x0 - 10);
      // à chaque image, le vrai chapeau est où l'ombre tient le sien, à sa mesure
      const vues = new Set<unknown>(), chapeau = () => w.extraSprites.find(s => s.y > G.portant.y && s.y < G.portant.y + 6 && s.frame.surface.albedo.w < 60 && s.frame.surface.albedo.w > 24), hauts: number[][] = []; r.wait(.2);
      r.until(() => { const s = chapeau(), o = attache(h(), 'chapeau')!, i = la('porte_habit_tete_nue')?.image; if (i) vues.add(i); if (s && h().forme !== 15) hauts.push([o.z, s.z ?? 0]); return h().forme === 15; }, 20); expect(hauts.length).toBeGreaterThan(300); const k = hauts[0]![1]! / hauts[0]![0]!; for (const [a, b] of hauts) expect(Math.abs(b! - a! * k)).toBeLessThan(4); expect(Math.max(...hauts.map(q => q[1]!)) - Math.min(...hauts.map(q => q[1]!)), 'il monte, il descend').toBeGreaterThan(30);
      // plus personne dedans : tout tombe au même instant, et les deux chapeaux touchent terre ensemble
      let n = 0; expect(r.until(() => { n++; const i = la('porte_habit_tete_nue')?.image; if (i) vues.add(i); return !!la('habits_tombes'); }, 5)).toBe(true); expect(n / 60).toBeLessThan(.8); expect(vues.size).toBeGreaterThanOrEqual(8); expect(la('souliers')!.pos.y).toBe(G.portant.y); r.until(() => { n++; return log.some(l => /chapeau_roule/.test(l)); }, 5); expect(n / 60).toBeCloseTo(1.45, 1);
      expect(r.until(() => !!la('chapeau_plume'), 10)).toBe(true); expect(w.checkpointId).toBe('salut'); const avant = log.length; r.wait(2); expect(log.slice(avant).filter(l => /clap|chain|wheel|knock|cape|gate/.test(l)), 'deux secondes sans rien').toEqual([]);
      if (x !== 304) continue; expect(r.pick('chapeau_plume')).toBe(true); expect(r.place('chapeau_plume', G.croix.x - 18, G.croix.y + 12)).toBeTruthy(); r.wait(.5); expect(w.flags.acteur).toBe(1); p.jusque('souffle', 60); expect(w.objects.filter(o => o.model === 'chapeau_plume').length).toBe(1);
    }
  });
  it('« un petit, haut comme ça ? » : lui, puis elle ; et dès qu\'il le voit, il met un genou à terre', async () => {
    const p = await start('start', { bag: ['mannequin'] }), { w, r, log } = p, h = () => w.puppets.get('homme')!, elle = () => w.puppets.get('souffleuse')!; libre(p); JEU.epaules!(p); let n = 0; expect(r.until(() => { n++; return h().anim === 'demande'; }, 10)).toBe(true); expect(n / 60, 'la question vient vite').toBeLessThan(6);
    r.wait(1.8); expect(elle().anim, 'd\'abord lui').toBe('retient'); r.wait(1.2); expect(elle().anim, 'puis elle').toBe('mime_petit'); r.wait(5); expect(log.some(l => /grelot/.test(l)), 'dans le sac, un grelot').toBe(true); expect(h().anim).toBe('demande');
    r.tap('slot1'); r.wait(.3); expect(h().anim).toBe('s_etonne'); r.wait(1.6); expect(h().anim).toBe('genou'); expect(elle().anim).toBe('mime_epaules'); r.stow(); r.wait(3); expect(h().anim, 'rangé, il le redemande').toBe('demande');
  });
  it('ils nous disent merci : des épaules, puis dans ses bras, et toute la salle nous regarde', async () => {
    const p = await start('epaules', { bag: ['mannequin'] }), { w, r } = p, h = () => w.puppets.get('homme')!; percher(p); expect(r.until(() => h().anim === 'epaules_merci', 20)).toBe(true); expect(w.puppets.get('petit')!.anim).toBe('juche_signe'); r.wait(.4); expect(w.lights.some(l => l.id === 'nous')).toBe(true);
    const q = await start('revient', { bag: ['mannequin'] }); JEU.deux!(q); expect(q.r.until(() => q.w.puppets.get('homme')!.anim === 'merci_bras', 40)).toBe(true); expect(q.w.puppets.get('petit')!.anim).toBe('etreinte_signe'); q.r.wait(.6); expect(q.w.lights.some(l => l.id === 'nous')).toBe(true); expect(q.w.checkpointId, 'avant les bravos').toBe('revient'); q.jusque('deux'); expect(q.w.lights.some(l => l.id === 'nous')).toBe(false);
  });
  it('ils attendent depuis ce soir-là : la poussière et les toiles, jusqu\'à ce qu\'ils se lèvent', async () => {
    const p = await start('deux'), { w, r } = p, toiles = () => w.extraSprites.filter(s => s.alpha === .85 && s.z === 33).length, n = toiles(); expect(n).toBeGreaterThanOrEqual(5); p.signe(); r.wait(3); expect(toiles(), 'à gauche elles ont cédé').toBeLessThan(n); expect(toiles(), 'à droite, pas encore').toBeGreaterThan(0); p.toctoc(); p.jusque('salut'); expect(toiles()).toBe(0);
    const q = await start('souffle'); expect(q.w.extraSprites.some(s => s.alpha === .85 && s.z === 33)).toBe(false);
  });
  it('on frôle ses affaires : son ombre perd l\'équilibre avec elles, une fois', async () => {
    const p = await start('epaules'), { w, r } = p, h = () => w.puppets.get('homme')!; r.wait(1); r.walkTo(G.portant.x + 40, N + 34); r.walkTo(G.portant.x - 20, N + 28, { seconds: 2 }); expect(h().anim).toBe('vacille'); r.wait(3); expect(h().anim).toBe('demande'); expect(w.objects.find(o => o.model === 'porte_habit')!.image).toBeUndefined(); r.walkTo(G.portant.x + 40, N + 34); r.walkTo(G.portant.x - 20, N + 28, { seconds: 2 }); expect(h().anim).not.toBe('vacille');
  });
  it('on n\'attend jamais plus de douze secondes sans rien pouvoir faire, sauf un souvenir et leurs retrouvailles', async () => {
    const p = await start('start', { bag: ['mannequin'] }), { w, r } = p, duree = (f: () => boolean) => { let n = 0; expect(r.until(() => { n++; return f(); }, 60)).toBe(true); return n / 60; }, homme = () => w.puppets.get('homme')!; expect(duree(() => !w.player.frozen), 'le balcon').toBeLessThan(12);
    JEU.epaules!(p); expect(duree(() => homme().anim === 'demande'), 'le réveil').toBeLessThan(6); percher(p); expect(duree(() => w.checkpointId === 'soir'), 'les épaules').toBeLessThan(12.8); const q = await start('fenetre'); cadrer(q); let n = 0; q.r.until(() => { n++; return froide(q); }, 40); expect(n / 60, 'le châssis').toBeLessThan(6); allumer(q); n = 0; q.r.until(() => { n++; return q.w.checkpointId === 'revient'; }, 40); expect(n / 60, 'la flamme').toBeLessThan(8);
    const s = await start('deux'); s.signe(); s.toctoc(); n = 0; s.r.until(() => { n++; return s.w.checkpointId === 'salut' && !s.w.player.frozen; }, 40); expect(n / 60, 'la cloison et les bravos').toBeLessThan(12.5); n = 0; s.r.until(() => { n++; return s.w.objects.some(o => o.model === 'chapeau_plume'); }, 40); expect(n / 60, 'le salut').toBeLessThan(12.5);
  });
  it('un seul geste, et déjà quelques-uns osent ; la moitié gagnée le reste, quoi qu\'on fasse, et répond encore', async () => {
    const p = await start('deux'), { w, r, log } = p, elle = w.puppets.get('souffleuse')!, debout = (c: -1 | 1) => w.extraSprites.filter(s => s.y > G.sud && (s.x - A) * c > 0 && (s.z ?? 0) >= 2).length, vus = new Set<string>();
    r.wait(3); expect(elle.anim).toBe('mime_deux'); r.hold('raise', 14); r.wait(1.2); expect(log.filter(l => /lantern_light/.test(l)).length, 'des lampes se lèvent').toBeGreaterThanOrEqual(3); expect(w.checkpointId).toBe('deux'); r.wait(3); expect(debout(-1)).toBeLessThan(8);
    // un coup, puis un autre cinq secondes après : cela compte
    expect(r.use('porte')).toBe(true); r.wait(5); expect(debout(1)).toBeLessThan(8); r.use('porte'); r.wait(4); expect(debout(1), 'toute la moitié droite est debout').toBeGreaterThan(35);
    r.press('veil', true); r.wait(2); r.press('veil', false); r.wait(20); expect(debout(1), 'ni le voile ni le temps ne la rassoient').toBeGreaterThan(35); r.until(() => { vus.add(elle.anim); return false; }, 14); expect([...vus]).toContain('mime_leve'); expect([...vus]).not.toContain('mime_deux'); expect([...vus]).not.toContain('mime_frappe');
    const n = log.filter(l => /knock/.test(l)).length; r.use('porte'); r.wait(1.6); expect(log.filter(l => /knock/.test(l)).length - n, 'ils frappent encore').toBeGreaterThanOrEqual(4); p.signe(); p.jusque('salut');
  });
  it('trop tôt : la salle retient son souffle, et elle lève le doigt', async () => {
    const p = await start('epaules', { bag: ['mannequin'] }), { w, r, log } = p, elle = w.puppets.get('souffleuse')!; r.wait(1); const g = () => log.filter(l => /gasp/.test(l)).length, a = g(); cadrer(p); expect(r.until(() => elle.anim === 'non', 5), 'le châssis au bon endroit').toBe(true); expect(g()).toBeGreaterThan(a); r.wait(3); expect(w.checkpointId).toBe('epaules'); expect(w.puppets.get('homme')).toBeTruthy();
  });
  it('trop tôt : cela se joue sur la fenêtre et sur l\'homme, et tant qu\'elle y reste on le redit', async () => {
    for (const point of ['start', 'epaules', 'soir']) {
      const p = await start(point, { bag: ['mannequin'], ...(point === 'start' ? { flags: { sl_vu: 1, sl_etape: 0, sl_v: 2 } } : {}) }), { w, r } = p; libre(p); r.wait(1); cadrer(p); let plein = 0, gauche = 0, droite = 0, fois = 0, av = 0, s = 0; const n = w.checkpointId;
      r.until(() => { const b = w.scene(1).belief.find(q => q.jauge && Math.abs(q.rect.x + q.rect.w / 2 - G.marque.x) < 20)?.amount ?? 0, h = w.puppets.get('homme')!; plein = Math.max(plein, b); if (b > .3) s++; if (b > .3 && av <= .3) fois++; av = b; if (h.lookAt?.x === G.marque.x) droite++; if (h.lookAt && h.lookAt.x < h.x) gauche++; return false; }, 20);
      expect(plein, point).toBeGreaterThan(.5); expect(plein).toBeLessThan(.8); expect(s).toBeGreaterThan(60); expect(droite).toBeGreaterThan(60); expect(gauche).toBeGreaterThan(20); expect(fois).toBeGreaterThanOrEqual(2); expect(w.checkpointId).toBe(n); expect(w.player.frozen).toBe(false);
    }
  });
  it('une lampe posée au pied de la fenêtre suffit, même au plus bas ; pas celle qui y était déjà', async () => {
    const flags = { sl_v: 2, sl_etape: 3, sl_vu: 1, sl_fen: 304 }, p = await start('fenetre', { flags }); p.r.putLantern(250, N + 96); p.r.takeLamp('rampe'); p.r.putLamp(G.marque.x, N + 36); expect(p.w.lamps[0]!.notch).toBe(0); p.jusque('revient');
    const q = await start('fenetre', { flags }); q.r.takeLantern(); q.r.putLantern(G.marque.x + 12, N + 40); q.jusque('revient');
    const u = await start('fenetre'); u.r.putLantern(250, N + 96); u.r.takeLamp('rampe'); u.r.putLamp(G.marque.x + 28, N + 24); u.r.takeLantern(); cadrer(u); expect(u.r.until(() => froide(u), 12)).toBe(true); u.r.wait(6); expect(u.w.checkpointId, 'personne n\'a rien allumé').toBe('fenetre');
  });
  it('le dernier geste : ailleurs, elle montre le bord ; un peu à côté, cela suffit', async () => {
    const p = await start('souffle'), { w, r } = p, elle = w.puppets.get('souffleuse')!; r.wait(1); expect(elle.anim).toBe('mime_souffle'); expect(w.lights.find(l => l.id === 'ici')!.intensity).toBeGreaterThan(.1); r.putLantern(330, N + 60); expect(r.until(() => elle.anim === 'ici', 3)).toBe(true); r.wait(4); expect(w.lantern.lit).toBe(true);
    r.takeLantern(); r.putLantern(160, N + 115); p.jusque('fin', 90); expect(w.flags.salle).toBe(1);
  });
  it('partir sans sa lanterne : elle l\'appelle, et il la regarde', async () => {
    const p = await start('soir'), { w, r } = p; r.putLantern(330, N + 60); for (const o of [...w.objects]) if (o.model === 'mannequin') w.removeObject(o.uid); w.player.bag.fill(null); r.wait(1.5); r.walkTo(30, N + 68); p.input.injectMove({ x: -1, y: 0 }); expect(r.until(() => w.lights.some(l => l.id === 'appel' && l.intensity > .8), 4)).toBe(true); p.input.injectMove({ x: 0, y: 0 }); expect(w.player.facing).toBe('e'); expect(p.partis).toEqual([]); libre(p, 6); expect(w.lights.some(l => l.id === 'appel')).toBe(false);
  });
});

/** Ce qu'un joueur neuf a fait soixante et onze coups durant, sans que rien ne lui dise oui. */
describe('le petit qui revient', { timeout: 240_000 }, () => {
  beforeAll(async () => { await chargerPublic(); });
  const plein = (v: Partie) => v.w.scene(1).belief.find(b => b.jauge)?.amount ?? 0, reparti = ({ w }: Partie) => w.puppets.has('petit');
  /** l'ombre du pantin en (px, d), lampe tenue en (lx, dl) */
  const ombre = (px: number, d: number, lx: number, dl: number): Retour | null => { const o = { uid: 1, model: 'mannequin', pos: { x: px, y: N + d, z: 0 }, yaw: 0, flip: 0, castsShadow: true, visible: true } as never, p = ombreDuPetit(o, { pos: { x: lx, y: N + dl, z: 18 } }, N); return p && jugerRetour(o, p); };
  /** on tient chaque place `s` secondes */
  const suivre = (g: Grandir, l: readonly (readonly [px: number, d: number, lx: number, dl: number, s: number])[]) => { for (const [px, d, lx, dl, s] of l) for (let i = 0; i < s * 60; i++) if (g.update(ombre(px, d, lx, dl), 1 / 60) >= 1) return 1; return g.vu; };
  it('petite puis plus grande : de partout sur la scène, et le trou de la souffleuse laisse toujours assez de recul', () => {
    const fond = G.trou.y0 - N; let n = 0;
    for (const px of [196, 210, 226, 240, 256]) for (const d of [8, 14, 20, 26, 34, 42]) for (const dep of [fond, fond - 14, fond - 28]) {
      // il avance lentement, et il s'arrête quand il voit que cela monte
      const g = new Grandir(); let ok = false, dl = dep; for (let i = 0; i < 1800 && !ok; i++) { const av = g.vu; ok = g.update(ombre(px, d, px, dl), 1 / 60) >= 1; if (g.vu <= av && dl > d + 9) dl -= .1; } n++; expect(ok, `pantin ${px},${d} ; parti de ${dep}`).toBe(true);
    } expect(n).toBe(90);
  });
  it('à la même place, même réponse, d\'où qu\'on soit parti une fois qu\'on l\'a vu petit ; et pleine, c\'est gagné', () => {
    // il arrive de près, recule un peu, revient : ce qui le faisait perdre
    const g = new Grandir(); expect(suivre(g, [[228, 26, 226, 74, 2]])).toBeLessThan(.2); expect(suivre(g, [[228, 26, 226, 88, .4], [228, 26, 226, 66, 2]])).toBe(1);
    const h = new Grandir(); expect(suivre(h, [[228, 26, 226, 104, 1], [228, 26, 226, 66, 2]])).toBe(1);
  });
  it('jamais une ombre presque pleine à qui l\'on ne répond pas : passé les deux tiers, elle finit seule', () => {
    for (let dl = 104; dl > 50; dl -= .25) { const g = new Grandir(); suivre(g, [[226, 26, 226, 104, .2]]); const v = suivre(g, [[226, 26, 226, dl, 2]]); expect(v < .71 || v === 1, `lampe à ${dl} : ${v}`).toBe(true); }
  });
  it('trop grande, à côté, ou la lanterne qui change de main : elle redescend doucement, et reprend', () => {
    const g = new Grandir(); suivre(g, [[226, 26, 226, 104, .5], [226, 26, 226, 66, .9]]); const v = g.vu; expect(v).toBeGreaterThan(.6);
    suivre(g, [[226, 26, 226, 44, .3]]); expect(g.vu).toBeGreaterThan(v - .15); suivre(g, [[226, 26, 226, 66, .1], [226, 26, 150, 66, .3]]); expect(g.vu).toBeGreaterThan(v - .2); expect(suivre(g, [[226, 26, 226, 66, 1.2]])).toBe(1);
    // de l'autre côté de la fenêtre, jamais
    const c = new Grandir(); expect(suivre(c, [[346, 26, 346, 104, 1], [346, 26, 346, 60, 4]])).toBe(0); expect(ombre(346, 26, 346, 60)!.ecart).toBe('cote'); expect(GRANDIT.x1).toBeLessThan(G.marque.x - G.marque.w / 2);
  });
  it('la petite ombre d\'une lampe et la grande d\'une autre ne font pas un petit qui grandit ; et l\'on voit toujours l\'ombre se remplir une seconde', () => {
    const g = new Grandir(), a = { ...ombre(226, 26, 226, 104)!, lampe: 'a' }, b = { ...ombre(226, 26, 226, 60)!, lampe: 'b' }; expect(b.h).toBeGreaterThan(a.h * 1.3); for (let i = 0; i < 60; i++) g.update(a, 1 / 60); for (let i = 0; i < 180; i++) g.update(b, 1 / 60); expect(g.vu).toBe(0);
    // presque pleine, elle disparaît un instant, elle revient : on la revoit avant que ce soit gagné
    const h = new Grandir(); suivre(h, [[226, 26, 226, 104, .5], [226, 26, 226, 66, 1.1]]); expect(h.vu).toBeGreaterThan(.8); for (let i = 0; i < 70; i++) h.update(null, 1 / 60); let n = 0; while (h.update(ombre(226, 26, 226, 66), 1 / 60) < 1 && n < 200) n++; expect(n).toBeGreaterThanOrEqual(58); expect(n).toBeLessThan(120);
    // un éclair de petite ombre ne compte pas
    const e = new Grandir(); e.update(b, 1 / 60); e.update({ ...a, lampe: 'b' }, 1 / 60); for (let i = 0; i < 120; i++) e.update(b, 1 / 60); expect(e.vu).toBeLessThan(.4);
  });
  it('dans le vrai jeu : d\'une ombre moyenne, en regardant de tous côtés, sans jamais reculer jusqu\'au trou', async () => {
    const p = await start('revient', { bag: ['mannequin'] }), { w, r } = p; r.walkTo(214, N + 84); expect(r.place('mannequin', 228, N + 26)).toBeTruthy(); r.stow(); r.wait(2); expect(reparti(p)).toBe(false);
    // à petits pas, la lanterne change de main à chaque regard
    let sommet = 0, chutes = 0, av = 0; for (let y = 82; y > 50 && !reparti(p); y -= 3) { r.walkTo(y % 2 ? 210 : 216, N + y, { near: 2 }); for (let i = 0; i < 60 && !reparti(p); i++) { r.step(1); const v = plein(p); if (v < av - .1 && !reparti(p)) chutes++; av = v; sommet = Math.max(sommet, v); } }
    expect(reparti(p), `au mieux ${sommet}`).toBe(true); expect(chutes).toBe(0); p.jusque('deux');
  });
  it('le pantin à la main, la lanterne par terre : cela compte aussi, et il ne reste pas dans la main', async () => {
    const p = await start('revient', { bag: ['mannequin'] }), { w, r } = p; r.walkTo(200, N + 88); r.putLantern(222, N + 92); r.hold('slot1', 2); r.walkTo(214, N + 22, { near: 3 }); r.aim(226, N + 14, 2); r.wait(1.5); for (let d = 16; d < 54 && !reparti(p); d += 3) { r.walkTo(214, N + d + 6, { near: 3 }); r.aim(226, N + d, 2); r.wait(.5); }
    expect(reparti(p)).toBe(true); r.wait(.5); expect(w.player.bag).not.toContain('mannequin'); expect(w.objects.filter(o => o.model === 'mannequin').length).toBe(1); p.jusque('deux');
  });
  it('lever sa lampe pour chercher ne fait dire non à personne', async () => {
    const p = await start('revient', { bag: ['mannequin'] }), { w, r } = p, elle = w.puppets.get('souffleuse')!; let non = 0; r.walkTo(214, N + 84); r.place('mannequin', 228, N + 26); r.stow(); p.signe(); p.signe(); r.until(() => { if (elle.anim === 'non') non++; return false; }, 3); expect(non).toBe(0); expect(w.checkpointId).toBe('revient');
  });
  it('du mauvais côté de la fenêtre, on lui montre sa place ; et personne ne frappe pendant qu\'il cherche', async () => {
    const p = await start('revient', { bag: ['mannequin'] }), { w, r } = p, craie = () => w.lights.find(l => l.id === 'craie')!.intensity; let dos = 0, vu = 0, montre = 0; r.walkTo(330, N + 80); r.place('mannequin', 344, N + 30); r.stow();
    r.until(() => { vu = Math.max(vu, craie()); const h = w.puppets.get('homme')!; if (h.anim === 'montre' && h.facing > 0 && h.lookAt?.x === G.croix.x) montre++; return false; }, 6); expect(vu).toBeGreaterThan(1); expect(montre).toBeGreaterThan(60);
    r.until(() => { if (w.puppets.has('dos')) dos++; return false; }, 20); r.pick('mannequin'); ramener(p); r.until(() => { if (w.puppets.has('dos')) dos++; return w.checkpointId === 'deux'; }, 40); expect(dos).toBe(0); expect(w.checkpointId).toBe('deux');
    // quand il n'y a plus rien à trouver, oui
    const q = await start('souffle'); expect(q.r.until(() => q.w.puppets.has('dos'), 14)).toBe(true);
  });
  it('la gravure n\'est au mur que quand son souvenir y est ; avant, sonner dessous ne promet rien', async () => {
    const p = await start('start', { bag: ['mannequin'] }), { w, r } = p; libre(p); expect(w.gravures.sprites.length).toBe(0); JEU.epaules!(p); p.jusque('epaules'); expect(w.gravures.sprites.length).toBe(0); JEU.soir!(p); p.jusque('soir'); r.wait(3.5); expect(w.gravures.etat('dernier_soir')).toBe('creuse');
    const q = await start('revient', { bag: ['mannequin'] }); q.r.wait(.2); expect(q.w.gravures.sprites.length).toBe(1);
  });
});
