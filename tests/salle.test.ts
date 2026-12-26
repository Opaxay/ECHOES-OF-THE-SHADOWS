/** La salle jouée par de vraies entrées : chaque tableau, les erreurs, tous les rythmes d'appui, chaque reprise, les deux issues, et ce que coûte la foule. */
import { beforeAll, describe, expect, it } from 'vitest';
import type { SaveData } from '../src/core/types';
import { MODELS } from '../src/art/models/index';
import { chargerPublic } from '../src/art/public';
import { createInput } from '../src/input/input';
import salle from '../src/levels/salle';
import { SALLE_GEO as G } from '../src/levels/salle.room';
import { createWorld } from '../src/world/index';
import { quietAudio } from '../src/world/quiet';
import { Robot } from '../src/world/robot';

const N = G.nord, A = G.axe, TOUT = ['mannequin', 'cape_theatre', 'perche'] as const;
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
/** où va la rampe, puis la lanterne */
const lampes = ({ w, r }: Partie, rampe: [number, number], lanterne: [number, number]) => { if (w.lantern.carried) r.putLantern(130, N + 118); expect(r.takeLamp('rampe')).toBe(true); r.putLamp(rampe[0], rampe[1]); r.notch('rampe', 2); expect(r.takeLantern()).toBe(true); r.putLantern(...lanterne); };
const JEU: Record<string, (p: Partie) => void> = {
  epaules: p => { p.r.ring(); }, perdu: p => { expect(p.r.place('mannequin', 170, N + 26)).toBeTruthy(); lampes(p, [170, N + 49], [172, N + 116]); }, fenetre: ({ r }) => { r.takeLantern(); r.putLantern(250, N + 92); },
  soir: p => { p.r.takeLantern(); expect(p.r.place('cape_theatre', 300, N + 42)).toBeTruthy(); expect(p.r.place('perche', 300, N + 46)).toBeTruthy(); lampes(p, [300, N + 24], [300, N + 116]); }, revient: ({ r }) => { r.takeLantern(); r.ring(); },
  deux: ({ w, r }) => { for (const id of TOUT) if (!w.player.bag.includes(id)) expect(r.pick(id)).toBe(true); r.place('mannequin', 352, N + 26); r.walkTo(352, N + 124); r.walkTo(352, N + 60, { seconds: 8 }); }, signe: p => { p.signe(); p.toctoc(); },
  souffle: p => { p.r.ring(); p.r.until(() => p.w.inEcho, 3); p.r.wait(5); p.signe(); }, fin: ({ w, r }) => { if (!w.player.bag.includes('mannequin')) r.pick('mannequin'); r.putLantern(A - 10, N + 100); },
};
const ORDRE = Object.keys(JEU);

describe('la salle', { timeout: 240_000 }, () => {
  beforeAll(async () => { await chargerPublic(); });
  it('de bout en bout, et chaque point de reprise', async () => {
    const p = await start('start', { bag: [...TOUT] }); p.r.until(() => !p.w.player.frozen, 30); for (const c of ORDRE) { JEU[c]!(p); p.jusque(c, 90); }
    expect(p.w.flags.salle).toBe(1); expect(p.w.lantern.lit).toBe(false); expect(p.r.use('trappe')).toBe(true); expect(p.r.until(() => p.partis.length > 0, 20)).toBe(true); expect(p.partis).toEqual(['dessous/start']); expect(p.w.player.bag.filter(Boolean)).toEqual(['mannequin']); expect(p.w.journal).toEqual(expect.arrayContaining(['lampe_scene', 'deux_moities', 'etoiles'])); expect(p.cout().sprites).toBeLessThanOrEqual(256); expect(p.cout().lights).toBeLessThanOrEqual(6);
    // reprendre à chaque point, et faire le tableau suivant
    for (let i = 0; i < ORDRE.length - 1; i++) { const s = p.saves.find(q => q.checkpoint === ORDRE[i])!; expect(s, ORDRE[i]).toBeTruthy(); const q = await start(s.checkpoint, structuredClone(s)); JEU[ORDRE[i + 1]!]!(q); q.jusque(ORDRE[i + 1]!, 90); }
  });
  it('la même chose avec moins : on peut repartir chercher ce qui manque', async () => {
    const p = await start('start', { bag: ['mannequin'] }), { w, r } = p; r.until(() => !w.player.frozen, 30); r.ring(); p.jusque('epaules'); r.place('mannequin', 170, N + 26); r.walkTo(30, N + 68); p.input.injectMove({ x: -1, y: 0 }); expect(r.until(() => p.partis.length > 0, 6)).toBe(true); p.input.injectMove({ x: 0, y: 0 }); expect(p.partis).toEqual(['coulisses/retour']);
    const q = await start('retour', { flags: { ...w.flags }, bag: ['cape_theatre', 'perche'] }); expect(q.w.player.frozen).toBe(false); expect(q.w.objects.find(o => o.model === 'mannequin')?.pos).toMatchObject({ x: 170, y: N + 26 }); q.r.wait(2); q.r.walkTo(4, N + 68, { seconds: 3 }); q.r.wait(1); expect(q.partis).toEqual([]); expect(q.w.player.pos.x).toBeGreaterThan(12);
    lampes(q, [170, N + 49], [172, N + 116]); q.jusque('perdu');
  });
  it('ce qui ne suffit pas', async () => {
    const p = await start('epaules', { bag: [...TOUT] }), { w, r } = p; r.place('mannequin', 170, N + 26); r.putLantern(172, N + 116); r.wait(4); expect(w.checkpointId).toBe('epaules'); lampes(p, [250, N + 49], [172, N + 116]); r.wait(4); expect(w.checkpointId).toBe('epaules');
    const q = await start('revient'); q.r.place('mannequin', 352, N + 26); q.r.walkTo(352, N + 62); q.r.wait(3); expect(q.w.checkpointId).toBe('revient');
    // une moitié n'est pas la salle
    const s = await start('deux'); s.signe(); s.r.wait(4); s.signe(); s.r.wait(3); expect(s.w.checkpointId).toBe('deux'); s.toctoc(); s.jusque('signe'); const u = await start('deux'); u.toctoc(); u.r.wait(4); expect(u.w.checkpointId).toBe('deux'); u.r.walkTo(200, N + 70); u.signe(); u.jusque('signe');
  });
  it('à tous les rythmes, aucun appui ne se perd', async () => {
    for (let n = 14; n <= 40; n += 2) {
      const p = await start('fenetre'), { r, log } = p, coups = () => log.filter(l => /\bknock\b/.test(l)).length; expect(r.use('porte')).toBe(true); for (let i = 0; i < 4; i++) { r.step(n - 1); r.tap('use'); } r.wait(2.5); expect(coups(), `coups, ${n} images`).toBe(5);
      const q = await start('deux'); q.toctoc(n); q.r.wait(1.5); q.signe(Math.max(n, 20)); q.jusque('signe'); q.r.ring(); expect(q.r.until(() => q.w.inEcho, 3)).toBe(true); q.r.wait(3); q.signe(Math.max(n, 20)); q.jusque('souffle');
    }
  });
  it('les souvenirs qu\'on quitte', async () => {
    const p = await start('soir'), { w, r } = p; r.ring(); r.until(() => w.inEcho, 3); r.wait(12); r.ring(); r.wait(3); if (w.inEcho) expect(r.until(() => !w.inEcho, 60)).toBe(true); p.jusque('revient'); expect([...w.puppets.keys()].filter(k => k !== 'dos')).toEqual(['souffleuse']); expect(w.objects.length).toBeGreaterThan(0);
    // sonner pendant que la salle retient encore son souffle compte
    const q = await start('fenetre', { bag: [...TOUT] }); JEU.soir!(q); q.r.until(() => q.w.checkpointId === 'soir', 60); expect(q.w.checkpointId).toBe('soir');
  });
  it('la lampe ne se donne pas par mégarde, et se reprend', async () => {
    const p = await start('signe', { bag: [...TOUT] }), { w, r } = p; r.putLantern(A, N + 100); r.ring(); r.until(() => w.inEcho, 3); r.wait(4); p.signe(); if (r.until(() => w.checkpointId === 'souffle', 30)) { r.wait(5); expect(w.lantern.lit).toBe(true); r.takeLantern(); }
    const q = await start('souffle', { bag: [...TOUT] }); q.r.putLantern(A - 10, N + 100); q.r.wait(.8); q.r.tap('lantern'); q.r.wait(4); expect(q.w.lantern).toMatchObject({ carried: true, lit: true }); expect(q.w.flags.salle).toBeUndefined();
    for (let i = 0; i < 10; i++) { q.r.tap('lantern'); q.r.wait(.45); } expect(q.w.flags.salle).toBeUndefined(); expect(q.w.lantern.lit).toBe(true);
  });
  it('l\'autre issue, d\'où qu\'on vienne', async () => {
    for (const [x, y] of [[128, N + 112], [32, N + 126], [72, N + 92], [180, N + 60]] as const) {
      const p = await start('souffle', { bag: [...TOUT] }), { w, r } = p; r.walkTo(x, y); expect(r.use('trappe'), `${x}`).toBe(true); expect(r.until(() => p.partis.length > 0, 15)).toBe(true); expect(w.flags.salle).toBe(-1); expect(w.grace).toBeCloseTo(-.3); expect(w.lantern.lit).toBe(true); expect(w.player.bag.filter(Boolean)).toEqual(['mannequin']);
    }
    // ni sans le pantin, ni sans la lanterne
    const p = await start('souffle', { bag: [...TOUT] }), { w, r } = p; r.place('mannequin', 330, N + 40); r.use('trappe'); r.wait(4); expect(p.partis).toEqual([]); expect(w.player.frozen).toBe(false); r.pick('mannequin'); r.putLantern(330, N + 60); r.use('trappe'); r.wait(4); expect(p.partis).toEqual([]); r.takeLantern(); r.use('trappe'); expect(r.until(() => p.partis.length > 0, 15)).toBe(true);
  });
  it('quand il n\'y a plus personne, on peut aller rendre, et revenir', async () => {
    const p = await start('fin', { bag: [...TOUT], flags: { salle: 1, sl_etape: 9, sl_cloison: 1, sl_vu: 1 } }), { w, r } = p; r.walkTo(30, N + 68); p.input.injectMove({ x: -1, y: 0 }); expect(r.until(() => p.partis.length > 0, 6)).toBe(true); p.input.injectMove({ x: 0, y: 0 }); expect(p.partis).toEqual(['coulisses/retour']);
    const q = await start('retour', { flags: { ...w.flags, acteur: 1 } }); expect(q.w.lantern.lit).toBe(true); q.r.wait(2); expect(q.w.lantern.lit).toBe(false); expect(q.r.use('trappe')).toBe(true); expect(q.r.until(() => q.partis.length > 0, 15)).toBe(true); expect(q.w.flags.salle).toBe(1);
  });
  it('rien ne reste pris sous la trappe', async () => {
    const p = await start('signe', { bag: [...TOUT] }), { w, r } = p; r.place('mannequin', 70, N + 124); r.walkTo(60, N + 112); r.ring(); r.until(() => w.inEcho, 3); r.wait(4); p.signe(); p.jusque('souffle'); const o = w.objects.find(q => q.model === 'mannequin')!; expect(o.pos.x > G.trappe.x1 || o.pos.y < G.trappe.y0).toBe(true); expect(r.walkTo(180, N + 70, { seconds: 10 })).toBeLessThan(8); expect(r.pick('mannequin')).toBe(true);
  });
  it('rien ne bascule d\'un coup : elle se retourne sous la scène, la trappe s\'ouvre par degrés, on descend droit par l\'échelle', async () => {
    const p = await start('epaules', { bag: [...TOUT] }), { w, r } = p, elle = w.puppets.get('souffleuse')!; let cap = elle.facing; const tours: number[] = [], pas = w.step.bind(w);
    w.step = () => { pas(); if (elle.facing !== cap) { tours.push(elle.z); cap = elle.facing; } }; JEU.perdu!(p); p.jusque('perdu'); r.wait(1.5); JEU.fenetre!(p); p.jusque('fenetre'); r.wait(1.5);
    expect(tours.length).toBe(2); for (const z of tours) expect(z).toBeLessThanOrEqual(-G.trou.h + 1); expect(elle.z).toBeCloseTo(0, 5);
    const q = await start('signe', { bag: [...TOUT] }), v = q.w, battants = () => v.extraSprites.find(s => s.x === G.trappe.x0 && Math.abs(s.y - G.trappe.y0 + .5) < .01 && (s.alpha ?? 1) > 0)?.frame, vues = new Set<unknown>(); let dedans = false;
    q.r.ring(); q.r.until(() => v.inEcho, 3); q.r.wait(4); q.signe(); q.r.until(() => { const f = battants(); if (f) { vues.add(f); dedans ||= v.inEcho; } return v.checkpointId === 'souffle' && !v.player.frozen; }, 90); expect(dedans).toBe(true); expect(vues.size).toBeGreaterThan(5);
    const xs = new Set<number>(); let y = -99, recul = 0; expect(q.r.use('trappe')).toBe(true); q.r.until(() => { if (v.player.anim === 'climb' && v.player.visible) { xs.add(Math.round(v.player.pos.x)); recul = Math.max(recul, y - v.player.pos.y); y = v.player.pos.y; } return q.partis.length > 0; }, 20); expect(q.partis.length).toBe(1); expect([...xs]).toEqual([G.trappe.echelle]); expect(recul).toBeLessThan(.01);
  });
  it('ce dont ce n\'est pas l\'heure répond à chaque appui, et ne cède pas', async () => {
    for (const id of ['treuil', 'battants']) for (let n = 14; n <= 44; n += 6) {
      const p = await start('fenetre'), { w, r, input } = p; let gestes = 0, av: string | null = null; const pas = (k: number) => { for (let i = 0; i < k; i++) { r.step(1); const a = w.player.anim; if (a && a !== av && (a === 'push_rotate' || a === 'pick')) gestes++; av = a; } };
      expect(r.use(id)).toBe(true); for (let i = 0; i < 3; i++) { pas(n - 3); input.inject('use', true); pas(3); input.inject('use', false); } pas(200); expect(gestes, `${id}, ${n} images`).toBeGreaterThanOrEqual(4); expect(gestes).toBeLessThanOrEqual(5); expect(w.player.frozen).toBe(false); expect(w.checkpointId).toBe('fenetre'); expect(p.log.filter(l => /\bchain\b/.test(l)).length).toBeLessThanOrEqual(2);
    }
    const q = await start('souffle'); expect(q.r.use('treuil')).toBe(false); expect(q.r.use('battants')).toBe(false);
  });
  it('la salle répond à ce qui est presque juste', async () => {
    const hausses = (p: Partie) => p.w.extraSprites.filter(s => s.y > G.sud && (s.z ?? 0) >= 3).length, forme = (p: Partie) => p.w.puppets.get('souffleuse')!.forme ?? 0;
    // une figure sur deux : la moitié se fige, se voit, et se défait avec elle
    const p = await start('epaules', { bag: [...TOUT] }); p.r.wait(2); expect(hausses(p)).toBe(0); expect(forme(p)).toBe(0); p.r.place('mannequin', 170, N + 26); p.r.putLantern(172, N + 116); p.r.wait(3); expect(forme(p)).toBe(1); expect(hausses(p)).toBeGreaterThan(8); /* une moitié ne porte pas le liseré de ce qui est cru */ expect(p.w.scene(1).belief.length).toBe(0);
    p.r.takeLantern(); p.r.walkTo(330, N + 90); p.r.wait(4); expect(forme(p)).toBe(0); expect(p.w.checkpointId).toBe('epaules');
    // du plus loin au plus près
    const q = await start('fenetre', { bag: [...TOUT] }); q.r.wait(2); const n = [hausses(q)]; q.r.place('cape_theatre', 300, N + 42); q.r.putLantern(300, N + 116); q.r.wait(4); n.push(hausses(q)); q.r.place('perche', 300, N + 46); q.r.wait(4); n.push(hausses(q)); q.r.takeLamp('rampe'); q.r.putLamp(262, N + 24); q.r.wait(4); n.push(hausses(q)); expect(q.w.checkpointId).toBe('fenetre'); for (let i = 1; i < n.length; i++) expect(n[i], n.join(' ')).toBeGreaterThan(n[i - 1]!);
  });
  it('quand il ne manque que la hauteur, elle lève une lampe ; et la molette suffit', async () => {
    const p = await start('epaules', { bag: [...TOUT] }), { w, r } = p, elle = w.puppets.get('souffleuse')!; r.place('mannequin', 200, N + 26); r.stow(); r.putLantern(200, N + 94); r.takeLamp('rampe'); r.putLamp(200, N + 49); expect(w.lamps[0]!.notch).toBe(0);
    expect(r.until(() => elle.anim === 'mime_hausse', 5)).toBe(true); r.wait(6); expect(elle.anim).toBe('mime_hausse'); expect(w.checkpointId).toBe('epaules'); r.notch('rampe', 2); p.jusque('perdu');
  });
  it('une réussite est voulue : les flammes posées, le petit du côté qu\'elle a montré', async () => {
    const p = await start('perdu', { bag: [...TOUT] }), { w, r } = p; r.place('mannequin', 170, N + 26); r.stow(); lampes(p, [170, N + 49], [172, N + 116]); r.wait(1); expect(w.checkpointId).toBe('perdu');
    // à l'envers : elle fait non, la salle ne suit pas
    r.takeLantern(); r.putLantern(90, N + 92); const elle = w.puppets.get('souffleuse')!; expect(r.until(() => elle.anim === 'non', 4)).toBe(true); r.wait(3); expect(w.checkpointId).toBe('perdu');
    // à l'endroit, mais dans la main : tout le monde se penche, et attend qu'on la pose
    r.takeLantern(); r.walkTo(250, N + 92); r.wait(4); expect(w.checkpointId).toBe('perdu'); r.takeLantern(); r.putLantern(250, N + 92); p.jusque('fenetre');
  });
  it('le troisième tableau, d\'une arche collée à la toile jusqu\'au bout : chaque pas lève plus de têtes, et elle montre ce qui reste', async () => {
    const p = await start('fenetre', { bag: [...TOUT] }), { w, r, log } = p, elle = w.puppets.get('souffleuse')!, n: number[] = [], gasps = () => log.filter(l => /\bgasp\b/.test(l)).length, compte = () => { r.walkTo(120, N + 84); r.wait(4); n.push(w.extraSprites.filter(s => s.y > G.sud && (s.z ?? 0) >= 3).length); }, arche = () => w.objects.find(o => o.model === 'cape_theatre')!;
    r.putLantern(200, N + 96); expect(w.lantern.pos.x).toBeCloseTo(200, 0); compte(); r.place('cape_theatre', 200, N + 10); r.stow(); compte(); expect(arche().trame).toBeGreaterThan(.9); r.walkTo(200, N + 30); r.wait(1); expect(arche().trame).toBeUndefined(); r.place('perche', 200, N + 26); r.stow(); compte();
    expect(elle.anim).toBe('mime_grandit'); expect(gasps()).toBe(0); for (const id of ['perche', 'cape_theatre'] as const) { r.pick(id); r.stow(); } r.place('cape_theatre', 200, N + 42); r.stow(); r.place('perche', 200, N + 46); r.stow(); compte(); expect(elle.anim).toBe('mime_allume'); expect(arche().trame).toBeUndefined();
    r.takeLamp('rampe'); r.putLamp(240, N + 24); r.notch('rampe', 2); compte(); expect(gasps()).toBeGreaterThan(0); for (let i = 1; i < n.length; i++) expect(n[i], n.join(' ')).toBeGreaterThan(n[i - 1]!); expect(w.checkpointId).toBe('fenetre'); r.takeLamp('rampe'); r.putLamp(200, N + 24); p.jusque('soir');
  });
  it('le treuil soulève la trappe d\'un doigt, et un seul coup à la porte retourne la moitié droite', async () => {
    const p = await start('fenetre'), { w, r } = p, elle = w.puppets.get('souffleuse')!, joints = () => w.extraSprites.some(s => s.x === G.trappe.x0 && Math.abs(s.y - G.trappe.y0) < 1 && (s.alpha ?? 1) > 0); expect(joints()).toBe(false); r.use('treuil'); r.wait(.6); expect(joints()).toBe(true); r.wait(3); expect(joints()).toBe(false); expect(w.checkpointId).toBe('fenetre');
    r.use('porte'); expect(r.until(() => elle.anim === 'non', 1.5)).toBe(true); r.wait(6); expect(w.checkpointId).toBe('fenetre');
  });
  it('le premier souvenir : celui qu\'on porte se voit, descend, et ne surgit jamais', async () => {
    const { w, r } = await start('soir', { bag: [...TOUT] }), de = (id: string) => w.puppets.get(id); r.ring(); expect(r.until(() => de('s_pere')?.anim === 'epaules_marche' && de('s_pere')!.alpha === 1, 30)).toBe(true);
    expect(de('s_petit')).toMatchObject({ anim: 'sur_epaules', alpha: 1 }); expect(de('s_petit')!.x).toBeCloseTo(de('s_pere')!.x, 0); expect(r.until(() => de('s_petit')?.anim === 'descend_epaules', 6)).toBe(true);
    let saut = 0, x = de('s_petit')!.x; r.until(() => { const e = de('s_petit'); if (!e) return true; saut = Math.max(saut, Math.abs(e.x - x)); x = e.x; return false; }, 8); expect(saut).toBeLessThan(2.5); expect(x).toBeGreaterThan(G.axe + 110);
  });
  it('elle recommence quand on sonne, et quand on s\'approche', async () => {
    const p = await start('fenetre'), { w, r } = p, elle = w.puppets.get('souffleuse')!; r.walkTo(60, N + 40); r.until(() => elle.anim === 'mime_fenetre' && elle.animTime > 4, 40); r.ring(); r.wait(.4); expect(elle.anim).toBe('mime_fenetre'); expect(elle.animTime).toBeLessThan(1);
    expect(r.until(() => elle.anim === 'retient', 40)).toBe(true); r.walkTo(200, N + 88); expect(r.until(() => elle.anim === 'mime_fenetre', 1.5)).toBe(true);
  });
  it('le côté gauche refuse, et montre vers quoi se retourner', async () => {
    for (const ouvert of [true, false]) for (const porte of [true, false]) {
      if (ouvert && porte) continue; const p = await start('epaules', { bag: [...TOUT], flags: ouvert ? { sl_etape: 1, sl_vu: 1 } : {} }), { w, r, input } = p; if (ouvert) { w.player.bag.splice(0, 4, 'mannequin', null, null, null); r.wait(1); } if (!porte) r.putLantern(300, N + 80);
      r.walkTo(40, N + 68); input.injectMove({ x: -1, y: 0 }); expect(r.until(() => w.player.anim === 'refuse', 3), `${ouvert} ${porte}`).toBe(true); input.injectMove({ x: 0, y: 0 }); expect(r.until(() => !!w.camera.focus, 2)).toBe(true); expect(w.player.facing).toBe('e'); expect(r.until(() => !w.player.frozen, 3)).toBe(true); expect(w.camera.focus).toBeNull(); expect(w.player.pos.x).toBeGreaterThan(24); expect(p.partis).toEqual([]);
    }
  });
  it('toute la scène se parcourt', async () => { const { r } = await start('souffle'); for (const [x, y] of [[24, N + 30], [440, N + 20], [440, N + 135], [316, N + 130], [240, N + 95], [120, N + 135], [26, N + 135], [72, N + 90], [240, N + 12]] as const) expect(r.walkTo(x, y, { seconds: 12, near: 6 }), `${x},${y}`).toBeLessThan(12); });
});
