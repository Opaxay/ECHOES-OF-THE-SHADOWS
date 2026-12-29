/** La salle jouée par de vraies entrées : chaque tableau, les erreurs, tous les rythmes d'appui, chaque reprise, les deux issues, et ce que coûte la foule. */
import { beforeAll, describe, expect, it } from 'vitest';
import type { SaveData } from '../src/core/types';
import { MODELS } from '../src/art/models/index';
import { chargerPublic } from '../src/art/public';
import { createInput } from '../src/input/input';
import salle from '../src/levels/salle';
import { HOMME, SALLE_GEO as G } from '../src/levels/salle.room';
import { createWorld } from '../src/world/index';
import { quietAudio } from '../src/world/quiet';
import { Robot } from '../src/world/robot';

const N = G.nord, A = G.axe;
async function start(point = 'start', keep: Partial<SaveData> = {}) {
  const log: string[] = [], saves: SaveData[] = [], partis: string[] = [], input = createInput(), w = createWorld({ audio: quietAudio(log), input, models: MODELS, onSave: d => { saves.push(structuredClone(d)); }, onGoto: (l, c) => { partis.push(`${l}/${c}`); } });
  w.enter(salle(), point, { bag: [], grace: 0, flags: {}, journal: [], playSeconds: 0, ...keep }); await chargerPublic(); await Promise.resolve();
  let sprites = 0, lights = 0, n = 0; const r = new Robot({ world: w, input, step: () => { input.update(); w.step(); if (++n % 12 === 0) { const s = w.scene(1); sprites = Math.max(sprites, s.objects.length + s.sprites.filter(q => { const a = q.frame.surface.albedo, X = q.x - q.frame.ax - s.cam.x, Y = q.y - (q.z ?? 0) - q.frame.ay - s.cam.y; return (q.alpha ?? 1) > 0 && X < 480 && X + a.w > 0 && Y < 270 && Y + a.h > 0; }).length); lights = Math.max(lights, s.lights.filter(l => l.intensity > 0).length); } } });
  const jusque = (c: string, s = 60) => { expect(r.until(() => w.checkpointId === c, s), `jusqu'à ${c}, resté à ${w.checkpointId}`).toBe(true); expect(r.until(() => !w.player.frozen, 10)).toBe(true); };
  /** lever deux fois, `n` images entre les deux */
  const signe = (n = 30) => { r.hold('raise', 14); r.step(Math.max(1, n - 14)); r.hold('raise', 14); r.step(14); };
  const toctoc = (n = 24) => { r.use('porte'); r.step(n - 1); r.tap('use'); };
  return { w, r, log, saves, partis, input, jusque, signe, toctoc, cout: () => ({ sprites, lights }) };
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
    const p = await start('start'), { w, r } = p, homme = () => w.puppets.get('homme')!; libre(p); JEU.epaules!(p); p.jusque('epaules'); const vus = new Set<string>(); r.until(() => { vus.add(homme().anim); return false; }, 26); expect([...vus]).toEqual(expect.arrayContaining(['haut_comme_ca', 'visiere'])); expect(w.checkpointId).toBe('epaules');
    r.walkTo(30, N + 68); p.input.injectMove({ x: -1, y: 0 }); expect(r.until(() => p.partis.length > 0, 6)).toBe(true); p.input.injectMove({ x: 0, y: 0 }); expect(p.partis).toEqual(['coulisses/retour']);
    // il revient avec : le rideau tombe derrière lui, et l'homme met un genou à terre
    const q = await start('retour', { flags: { ...w.flags }, bag: ['mannequin'] }); q.r.wait(2); expect(q.w.flags.sl_etape).toBe(1); expect(q.w.lamps[0]!.lit).toBe(true); expect(q.w.puppets.get('homme')!.anim).toBe('genou'); q.r.walkTo(4, N + 68, { seconds: 3 }); q.r.wait(1); expect(q.partis).toEqual([]); expect(q.w.player.pos.x).toBeGreaterThan(12); JEU.soir!(q); q.jusque('soir');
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
    // le chapeau ne quitte pas la scène ; rien ne l'exige
    const s = structuredClone(p.saves.at(-1)!), q = await start('souffle', structuredClone(s)); expect(q.r.pick('chapeau_plume')).toBe(true); expect(q.r.use('trappe')).toBe(true); expect(q.r.until(() => q.partis.length > 0, 20)).toBe(true); expect(q.w.player.bag.filter(Boolean)).toEqual([]); expect(q.w.flags).toMatchObject({ salle: -1 }); expect(q.w.flags.acteur).toBeUndefined(); expect(q.w.grace).toBeCloseTo(s.grace - .3);
    // rapporté : il est chez lui, et il y reste
    const u = await start('souffle', structuredClone(s)); expect(u.r.pick('chapeau_plume')).toBe(true); expect(u.r.place('chapeau_plume', G.croix.x - 18, G.croix.y + 12)).toBeTruthy(); u.r.wait(1); expect(u.w.flags.acteur).toBe(1); expect(u.w.grace).toBeCloseTo(s.grace + .3); expect(u.w.objects.filter(o => o.model === 'chapeau_plume').length).toBe(1);
    const v = await start('souffle', { flags: { ...u.w.flags }, grace: u.w.grace }); expect(v.w.objects.filter(o => o.model === 'chapeau_plume').length).toBe(1); expect(v.w.objects.find(o => o.model === 'chapeau_plume')!.pos.x).toBeGreaterThan(G.croix.x - 40);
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
      if (main === 'lampe posée') allumer(p); else if (main === 'lampe tenue') { expect(r.takeLamp('rampe')).toBe(true); for (let i = 0; i < 2; i++) { r.tap('rotR'); r.step(6); } r.walkTo(G.marque.x, N + 26, { near: 4 }); } else { r.takeLantern(); r.walkTo(G.marque.x, N + 14, { near: 4 }); r.wait(2); expect(w.checkpointId, 'pas levée').toBe('fenetre'); r.press('raise', true); }
      expect(r.until(() => fen()!.intensity > .45, 4), main).toBe(true); r.press('raise', false); p.jusque('revient');
    }
  });
  it('chaque erreur dit laquelle : trop petite, trop grande, à côté, de travers, trop basse', async () => {
    const voir = async (d: number, lampe: number, x: number = G.marque.x, yaw = 0) => { const p = await start('fenetre'), { w, r } = p, elle = w.puppets.get('souffleuse')!, homme = w.puppets.get('homme')!, vus = new Set<string>(); cadrer(p, x, d, lampe, yaw); let av = 99, recule = 0, grandit = 0; r.until(() => { vus.add(elle.anim); if (homme.anim === 'montre' && homme.lookAt?.x === G.marque.x) vus.add('la marque'); if (elle.anim === 'mime_grandit') { if (elle.animTime < av - 1e-4 && av - elle.animTime < .2) recule++; else if (elle.animTime > 2.7 && elle.animTime < 4.2) grandit++; } av = elle.animTime; return false; }, 7); expect(w.flags.sl_fen).toBeUndefined(); return { vus, recule, grandit, p }; };
    const petite = await voir(14, 100); expect(petite.grandit).toBeGreaterThan(20); expect(petite.recule).toBe(0); expect(petite.vus.has('non')).toBe(false);
    const grande = await voir(70, 94); expect(grande.recule).toBeGreaterThan(40);
    const cote = await voir(50, 94, G.marque.x - 34), travers = await voir(50, 94, G.marque.x, 3); for (const q of [cote, travers]) { expect(q.vus.has('non')).toBe(true); expect(q.vus.has('retient')).toBe(true); } expect(cote.vus.has('la marque')).toBe(true); expect(travers.p.w.puppets.get('homme')!.anim).not.toBe('montre');
    // la flamme trop basse : dans le trou, la lampe monte ; et l'on n'a rien perdu
    const { w, r, ...p } = await start('fenetre', { flags: { sl_v: 2, sl_etape: 3, sl_vu: 1, sl_fen: 304 } }), elle = w.puppets.get('souffleuse')!; r.putLantern(250, N + 96); r.takeLamp('rampe'); r.putLamp(G.marque.x, N + 20); r.wait(1.5); let monte = 0, av = 0; r.until(() => { if (elle.anim === 'mime_allume' && elle.animTime > 2.44 && elle.animTime < 3.4 && elle.animTime > av) monte++; av = elle.animTime; return false; }, 5); expect(monte).toBeGreaterThan(20); expect(elle.allure).toBe(0); expect(w.checkpointId).toBe('fenetre'); r.notch('rampe', 2); ({ ...p, w, r } as Partie).jusque('revient');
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
    const p = await start('fenetre'), { w, r } = p, o = () => w.objects.find(q => q.model === 'cape_theatre')!; cadrer(p, 200, 60, 100); expect(r.takeLamp('rampe')).toBe(true); r.walkTo(200, N + 40, { near: 4 }); r.aim(200, N + 60, 28); r.step(3); const yaw = o().yaw, n = w.lamps[0]!.notch; r.tap('rotR'); r.step(6); expect(o().yaw).toBe(yaw); expect(w.lamps[0]!.notch).toBe(n + 1);
    r.tap('use'); r.wait(.6); expect(w.lamps[0]!.carried).toBe(false); expect(w.player.bag.includes('cape_theatre')).toBe(false); expect(o()).toBeTruthy(); r.wait(.2); expect(r.pick('cape_theatre'), 'main vide, on le reprend').toBe(true);
  });
  it('elle recommence quand on sonne, et quand on s\'approche', async () => {
    const p = await start('fenetre'), { w, r } = p, elle = w.puppets.get('souffleuse')!; r.walkTo(60, N + 40); r.until(() => elle.anim === 'mime_grandit' && elle.animTime > 4, 40); r.ring(); r.wait(.4); expect(elle.anim).toBe('mime_grandit'); expect(elle.animTime).toBeLessThan(1);
    expect(r.until(() => elle.anim === 'retient', 40)).toBe(true); r.walkTo(166, N + 100); expect(r.until(() => elle.anim === 'mime_grandit', 1.5)).toBe(true);
  });
  it('quand il le retrouve, il n\'y a plus qu\'eux, et tout revient à sa place', async () => {
    const p = await start('revient', { bag: ['mannequin'] }), { w, r } = p, h = () => w.puppets.get('homme')!, fen = () => w.lights.some(l => l.id === 'fenetre'); expect(fen()).toBe(true); JEU.deux!(p); expect(r.until(() => h().anim === 'recoit_saut', 30)).toBe(true); r.wait(1); const o = w.objects.find(q => q.model === 'porte_habit')!;
    expect(h().scale).toBeGreaterThan(HOMME.taille * 1.35); expect(w.puppets.get('petit')!.scale / HOMME.petit).toBeCloseTo(h().scale / HOMME.taille, 1); expect(fen()).toBe(false); expect(o.trame).toBeGreaterThan(1); p.jusque('deux'); expect(h().scale).toBeCloseTo(HOMME.taille, 3); expect(h().z).toBeCloseTo(0, 3); expect(h().x).toBeCloseTo(HOMME.x, 3); expect(o.trame).toBeUndefined();
  });
  it('le dernier salut se joue dégagé, le portant se couche en plusieurs images, et le chapeau se rapporte aussitôt', async () => {
    for (const x of [110, 290, 304, 326]) {
      const p = await start('salut', { flags: { sl_etape: 6, sl_v: 2, sl_cloison: 1, sl_rampe: x + 1000 * (N + 24) + 2e6 } }), { w, r } = p, h = () => w.puppets.get('homme')!, la = (id: string) => w.objects.find(o => o.model === id); expect(r.until(() => h()?.anim === 'dernier_salut', 40)).toBe(true);
      expect(h().x, 'loin de ses affaires').toBeGreaterThan(G.portant.x + 70); expect(h().x, 'tout entier sur la toile').toBeLessThan(G.toile.x1 - 48); const l = w.lamps[0]!.pos.x; expect(l < h().x - 25 || l > h().x + 38, `une lampe devant lui : ${l}, ${h().x}`).toBe(true); expect(h().x - w.puppets.get('petit')!.x).toBeGreaterThan(30);
      if (x !== 304) continue; const vues = new Set<unknown>(); r.until(() => { const i = la('porte_habit_tete_nue')?.image; if (i) vues.add(i); return !!la('habits_tombes'); }, 20); expect(vues.size).toBeGreaterThanOrEqual(5); expect(la('souliers')!.pos.y).toBe(G.portant.y);
      expect(r.until(() => !!la('chapeau_plume'), 10)).toBe(true); expect(w.checkpointId).toBe('salut'); expect(r.pick('chapeau_plume')).toBe(true); expect(r.place('chapeau_plume', G.croix.x - 18, G.croix.y + 12)).toBeTruthy(); r.wait(.5); expect(w.flags.acteur).toBe(1); p.jusque('souffle', 60); expect(w.objects.filter(o => o.model === 'chapeau_plume').length).toBe(1);
    }
  });
  it('on n\'attend jamais plus de douze secondes sans rien pouvoir faire, sauf un souvenir et leurs retrouvailles', async () => {
    const p = await start('start', { bag: ['mannequin'] }), { w, r } = p, duree = (f: () => boolean) => { let n = 0; expect(r.until(() => { n++; return f(); }, 60)).toBe(true); return n / 60; }, homme = () => w.puppets.get('homme')!; expect(duree(() => !w.player.frozen), 'le balcon').toBeLessThan(12);
    JEU.epaules!(p); expect(duree(() => homme().anim === 'genou'), 'le réveil').toBeLessThan(12); percher(p); expect(duree(() => w.checkpointId === 'soir'), 'les épaules').toBeLessThan(12.8); const q = await start('fenetre'); cadrer(q); let n = 0; q.r.until(() => { n++; return froide(q); }, 40); expect(n / 60, 'le châssis').toBeLessThan(6); allumer(q); n = 0; q.r.until(() => { n++; return q.w.checkpointId === 'revient'; }, 40); expect(n / 60, 'la flamme').toBeLessThan(8);
    const s = await start('deux'); s.signe(); s.toctoc(); n = 0; s.r.until(() => { n++; return s.w.checkpointId === 'salut' && !s.w.player.frozen; }, 40); expect(n / 60, 'la cloison et les bravos').toBeLessThan(12.5); n = 0; s.r.until(() => { n++; return s.w.objects.some(o => o.model === 'chapeau_plume'); }, 40); expect(n / 60, 'le salut').toBeLessThan(12.5);
  });
});
