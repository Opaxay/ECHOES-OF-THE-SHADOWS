/** Le Lavoir joué par de vraies entrées : les deux issues, l'attente à la roue, la chute, et tout ce qui pourrait y enfermer quelqu'un. */
import { describe, expect, it } from 'vitest';
import type { ItemId, SaveData, SfxOpts, Silence } from '../src/core/types';
import { MODELS } from '../src/art/models/index';
import { BODY } from '../src/audio/bank';
import { createInput } from '../src/input/input';
import lavoir from '../src/levels/lavoir';
import { createWorld } from '../src/world/index';
import { quietAudio } from '../src/world/quiet';
import { Robot } from '../src/world/robot';
import { sketch } from '../src/ui/sketches';

/** Ce qu'on entendrait : `tu` = le silence en cours, `su` = chaque son demandé, `perdu` s'il est tombé dans un silence qui ne l'épargne pas. */
function oreille() {
  const o = { tu: null as Silence | null, su: [] as { id: string; q: SfxOpts; perdu: boolean; tu: boolean }[], audible: (id: string, from = 0) => o.su.slice(from).some(s => s.id === id && !s.perdu) };
  const audio = { ...quietAudio(), hush: (s: Silence | null) => { o.tu = s; }, sfx: (id: string, q: SfxOpts = {}) => { const k = o.tu?.keep as readonly string[] | undefined; o.su.push({ id, q, tu: !!o.tu, perdu: !!o.tu && !k?.includes(id) && !(k?.includes('corps') && BODY.has(id)) }); } };
  return { o, audio };
}
function start(point: string, bag: ItemId[] = ['chaise', 'balle'], flags: Record<string, number> = {}) {
  const { o: son, audio } = oreille(), saves: SaveData[] = [], gone: string[] = [], input = createInput(), w = createWorld({ audio, input, models: MODELS, onSave: d => { saves.push(d); }, onGoto: l => { gone.push(l); }, neuf: () => lavoir() });
  w.enter(lavoir(), point, { bag, grace: 0, flags, journal: [], playSeconds: 0 }); const r = new Robot({ world: w, input, step: () => { input.update(); w.step(); } }), v = w.watchers[0]!; r.wait(.3);
  return { w, r, son, saves, gone, input, v, near: () => Math.hypot(v.pos.x - w.player.pos.x, v.pos.y - w.player.pos.y), away: () => { v.state = 'script'; v.pos = { x: 200, y: 300 }; }, pont: () => r.state().solids.includes('pont') };
}

describe('le lavoir', { timeout: 120_000 }, () => {
  it('de l\'entrée à l\'escalier : la leçon, le leurre, le pont, la roue, la coupe', () => {
    const { w, r, v, gone, pont } = start('start'); r.until(() => !w.player.frozen, 12); r.walkTo(250, 336); expect(v.occupe).toBe(true); // au chevet du lit vide, il ne nous sait pas là
   
    expect(r.echo(40)).toBe(true); expect(r.until(() => !w.braziers[0]!.lit && !w.player.frozen, 40)).toBe(true); expect(w.journal).toContain('veilleur');
    expect(r.place('chaise', 484, 298, 4)).not.toBeNull();
    r.walkTo(120, 214, { veiled: true }); expect(r.until(() => v.state === 'ronde' && v.pos.x > 640, 100)).toBe(true); r.kindle('B1'); r.walkTo(250, 180, { veiled: true }); expect(r.until(() => ['ecoute', 'cherche'].includes(v.state) && v.pos.x < 330, 100)).toBe(true);
    r.kindle('B2'); r.putLantern(450, 298); expect(r.until(pont, 16)).toBe(true); r.walkTo(586, 298, { seconds: 8 }); expect(w.player.pos.x).toBeGreaterThan(560);
    expect(r.use('roue')).toBe(true); r.until(() => v.state === 'cherche', 5); r.until(() => v.state === 'retour' || w.inSnuff, 30); expect(w.inSnuff).toBe(false); // pris ici, tout serait à refaire : il attend que le géant soit loin, et rentre la flamme couverte
    expect(r.until(() => v.state === 'ronde' && (v.pos.x > 690 || v.pos.x < 300), 120) && r.takeLantern()).toBe(true); expect(r.pick('seau')).toBe(true); r.walkTo(620, 298, { veiled: true }); r.press('veil', true); r.until(() => v.pos.x < 420, 100); r.press('veil', false); r.walkTo(800, 300);
    expect(r.place('seau', 832, 231)).not.toBeNull(); r.kindle('B3'); expect(r.until(() => !!w.flags.lavoir_herse, 12)).toBe(true); expect(w.flags.lavoir_herse).toBe(1); expect(w.grace).toBeCloseTo(.3);
    r.wait(6); r.walkTo(950, 142, { seconds: 12 }); r.wait(3); expect(gone).toEqual(['seuil']); expect(Object.keys(w.flags).some(k => k.startsWith('lavoir_pose'))).toBe(false);
  });
  it('l\'ombre entière sans personne pour la voir : chaque fois la main s\'enfonce et l\'image montre ceux qui la cherchent, l\'ombre s\'éclaire et meurt avec leur main, et rien ne porte', () => {
    const { w, r, input, v, pont, away } = start('draps'); away(); v.state = 'ronde'; r.pick('chaise'); r.place('chaise', 486, 298, 12); r.putLantern(456, 298); r.wait(1.5); expect(pont()).toBe(false);
    for (const fois of [1, 2]) {
      v.pos = { x: 170, y: 384 }; v.state = 'ronde'; v.heat = 0; r.walkTo(484, 284, { near: 2 }); r.wait(1.8); let vers = false, tenu = 0, haut = 0, bas = 1, cherche = 0; const lueur = () => w.scene().belief.find(b => b.onFloor)?.amount ?? 0; input.injectMove({ x: 1, y: 0 }); for (let i = 0; i < 90 && !w.player.frozen; i++) r.step(1); input.injectMove({ x: 0, y: 0 }); expect(w.player.frozen, `essai ${fois}`).toBe(true);
      while (w.player.frozen && tenu++ < 400) { r.step(1); if (w.camera.focus) vers = true; if (w.puppets.get('noye_e')!.anim === 'cherche') cherche++; haut = Math.max(haut, lueur()); if (haut > .5) bas = Math.min(bas, lueur()); } expect(w.player.frozen).toBe(false); expect(vers).toBe(true); expect(cherche).toBeGreaterThan(90); expect(haut).toBeGreaterThan(.5); r.until(() => { bas = Math.min(bas, lueur()); return !w.camera.focus; }, 6); expect(bas).toBeLessThan(.2); expect(w.camera.focus).toBeNull(); expect(w.player.pos.x).toBeLessThan(498); expect(w.hero.mode).toBe('walk'); expect(pont()).toBe(false);
    }
  });
  it('l\'ordre est libre : l\'ombre d\'abord, assis dans le noir ils la cherchent ; le feu ensuite, ils se lèvent, ils passent, et elle porte', () => {
    const { w, r, pont, away } = start('draps'); away(); r.place('chaise', 486, 298, 12); r.putLantern(456, 298); expect(r.until(() => w.puppets.get('noye_e')!.anim === 'cherche' && !!w.camera.focus, 6)).toBe(true); expect(w.player.frozen).toBe(false);
    r.until(() => !w.camera.focus, 8); r.takeLantern(); r.kindle('B2'); r.putLantern(456, 298); expect(r.until(() => !!w.puppets.get('passe_e') && !!w.puppets.get('passe_o'), 14)).toBe(true); expect(r.until(pont, 8)).toBe(true); expect(w.puppets.get('noye_e')!.alpha).toBe(0);
    expect(r.until(() => !!w.flags.lavoir_passes, 10)).toBe(true); r.wait(2); for (const id of ['passe_e', 'passe_o']) expect(w.puppets.get(id)!.x, id).toBeGreaterThan(566); // de l'autre côté, ils nous attendent
    r.walkTo(586, 298, { seconds: 8 }); expect(r.until(() => !w.puppets.get('passe_e') && !w.puppets.get('passe_o'), 12)).toBe(true); expect(pont()).toBe(true);
  });
  it('éclairés, ils se lèvent, vont à l\'eau, y mettent un pied, renoncent et reviennent ; l\'image le montre une fois, et nous laisse marcher', () => {
    const { w, r, pont, away } = start('draps'); away(); const e = w.puppets.get('noye_e')!, o = w.puppets.get('noye_o')!, la = e.x; r.wait(3); expect([e.anim, o.anim]).toEqual(['assis', 'assis']); r.kindle('B2'); r.walkTo(410, 306);
    const vu: string[] = []; let focus = 0, avant = false, gele = 0, loin = 0; for (let i = 0; i < 60 * 34; i++) { r.step(1); if (vu.at(-1) !== e.anim) vu.push(e.anim); if (w.camera.focus && !avant) focus++; avant = !!w.camera.focus; if (w.player.frozen) gele++; loin = Math.max(loin, e.x); }
    const tour = ['se_leve', 'marche', 'tate', 'se_tend', 'renonce', 'marche', 'respire', 'marche', 'tate']; let k = 0; for (const a of vu) if (a === tour[k]) k++; expect(k, vu.join(' ')).toBe(tour.length); expect([focus, gele]).toEqual([1, 0]); expect(loin).toBeGreaterThan(la + 12); expect(pont()).toBe(false);
  });
  it('la lanterne contre leur drap suffit à les lever ; qu\'on la reprenne, ils se rassoient', () => {
    const { w, r, away } = start('draps'); away(); const e = w.puppets.get('noye_e')!; r.walkTo(410, 262); expect(r.until(() => e.anim === 'se_leve', 3)).toBe(true); r.wait(4); r.walkTo(250, 190); expect(r.until(() => e.anim === 'assis', 12)).toBe(true);
  });
  it('l\'ombre manque sous eux : ils s\'enfoncent, on les retrouve assis dans le drap, et ils recommencent', () => {
    const { w, r, pont, away } = start('draps'); away(); r.place('chaise', 486, 298, 12); r.kindle('B2'); r.putLantern(456, 298); expect(r.until(() => (w.puppets.get('passe_e')?.x ?? 0) > 520, 16)).toBe(true); w.lantern.lit = false; expect(r.until(() => !w.puppets.get('passe_e'), 3)).toBe(true); r.wait(1); expect(pont()).toBe(false); expect(w.flags.lavoir_passes).toBeUndefined();
    const e = w.puppets.get('noye_e')!; expect(r.until(() => e.alpha === 1, 4)).toBe(true); w.lantern.lit = true; expect(r.until(() => !!w.flags.lavoir_passes, 24)).toBe(true); expect(pont()).toBe(true);
  });
  it('un souvenir n\'est pas un piège : le géant qui arrive s\'arrête, écoute, et ne prend personne ; après, on a le temps de couvrir sa flamme', () => {
    const { w, r, v } = start('draps'); r.walkTo(402, 200); v.state = 'ronde'; v.pos = { x: 520, y: 250 }; r.ring(); expect(r.until(() => w.inEcho, 2)).toBe(true); let pres = 999;
    while (w.inEcho) { r.step(); pres = Math.min(pres, Math.hypot(v.pos.x - w.player.pos.x, v.pos.y - w.player.pos.y)); expect(w.inSnuff).toBe(false); } expect(pres).toBeGreaterThan(80); expect(v.anim).toBe('listen');
    v.pos = { x: w.player.pos.x + 12, y: w.player.pos.y + 6 }; r.wait(2.8); expect(w.inSnuff).toBe(false);
  });
  it('la page du géant : au premier tiers du dessin on n\'a encore que sa cloche, et elle est entière', () => {
    const d = sketch('veilleur', 0), n = Math.floor(d.n / 3), y = Array.from({ length: n }, (_, i) => d.y[i]!); expect(Math.min(...y)).toBeLessThan(40); expect(y.slice(0, Math.floor(n / 2)).every(v => v < 100)).toBe(true);
  });
  it('un souvenir déjà vu ne revient qu\'à qui sonne contre sa gravure, et pas deux fois de suite', () => {
    const sonne = (x: number, y: number, vu: boolean) => { const { w, r, away } = start('draps', ['chaise'], vu ? { echo_lavoir_eteigneur: 1, echo_lavoir_soif: 1 } : {}); away(); r.walkTo(x, y); r.ring(); r.wait(1); return { w, r }; };
    expect(sonne(402, 250, false).w.inEcho).toBe(true); expect(sonne(402, 250, true).w.inEcho).toBe(false); const { w, r } = sonne(432, 176, true); expect(w.inEcho).toBe(true); w.leaveEcho(); r.wait(2); r.ring(); r.wait(1); expect(w.inEcho).toBe(false); r.wait(8); r.ring(); r.wait(1); expect(w.inEcho).toBe(true);
  });
  it('la chaise au bord de l\'eau ne barre pas l\'ombre qu\'elle fait : on la frôle ; ailleurs, on bute encore', () => {
    const passe = (x: number, y: number) => { const { w, r, input, away } = start('draps', []); away(); w.objects.find(o => o.model === 'chaise')!.pos = { x, y, z: 0 }; w.hero.teleport({ x: x - 24, y: y + 1 }); input.injectMove({ x: 1, y: 0 }); r.wait(.8); input.injectMove({ x: 0, y: 0 }); return { x: w.player.pos.x - x, y: Math.abs(w.player.pos.y - y) }; };
    const bord = passe(478, 298); expect(bord.x).toBeGreaterThan(4); expect(bord.y).toBeLessThan(13); const corps = (x: number) => { const { w } = start('draps', []); w.objects.find(o => o.model === 'chaise')!.pos = { x, y: 298, z: 0 }; return w.bodies().some(c => c.x === x && c.y === 298); }; expect([corps(486), corps(420)]).toEqual([false, true]);
  });
  it('la cloche : ils lâchent de terreur, et leurs cris l\'appellent', () => {
    const { w, r, v, gone, away } = start('passerelle', ['seau']); away(); r.walkTo(800, 268); expect(r.place('seau', 836, 231, 0, 1)).not.toBeNull(); r.putLantern(836, 262); v.state = 'ronde'; expect(r.until(() => !!w.flags.lavoir_herse, 12)).toBe(true);
    expect(w.flags.lavoir_herse).toBe(2); expect(w.grace).toBeCloseTo(-.3); expect(r.until(() => v.state === 'ecoute' || v.state === 'cherche', 3)).toBe(true); r.wait(1.5); r.takeLantern(); r.walkTo(950, 142, { seconds: 12 }); r.wait(3); expect(gone).toEqual(['seuil']);
  });
  it('immobile dans le noir près de la roue, on n\'est jamais pris', () => {
    for (const [hx, hy] of [[596, 264], [604, 262], [580, 246]] as const) for (const at of [[470, 387], [649, 184], [300, 384], [790, 190]] as const) {
      const { w, r, v, near } = start('berge_est', []); w.lantern.carried = w.player.hasLantern = false; w.lantern.pos = { x: 450, y: 298, z: 0 }; w.hero.teleport({ x: hx, y: hy }); v.pos = { x: at[0], y: at[1] }; r.step(2);
      w.level.onUse!(w, 'roue'); let closest = 999; for (let i = 0; i < 60 * 35 && !w.inSnuff; i++) { r.step(); closest = Math.min(closest, near()); } expect(w.inSnuff).toBe(false); expect(closest).toBeLessThan(40);
    }
  });
  it('le feu meurt pendant la traversée : l\'eau noire rend le lavoir tel qu\'en y entrant, et le sac tel qu\'alors', () => {
    const { w, r, pont, input, away } = start('draps'); away(); r.place('chaise', 484, 298, 4); r.kindle('B2'); r.putLantern(450, 298); expect(r.until(pont, 16)).toBe(true);
    r.walkTo(526, 298, { seconds: 6 }); w.lantern.lit = false; expect(r.until(() => w.hero.mode === 'plunge', 4)).toBe(true); r.wait(5); expect(w.hero.canAct).toBe(true); expect(w.player.bag.filter(Boolean)).toEqual(['chaise', 'balle']); expect(w.braziers.some(b => b.lit)).toBe(false); expect(w.lantern.lit && w.lantern.carried).toBe(true);
    expect(w.player.pos).toEqual({ x: 150, y: 226 }); const seau = w.objects.find(o => o.model === 'seau')!.pos; expect([seau.x, seau.y]).toEqual([716, 318]); input.injectMove({ x: -1, y: 0 }); r.wait(.5); input.injectMove({ x: 0, y: 0 }); expect(w.player.pos.x).toBeLessThan(135);
  });
  it('à chaque reprise, avec n\'importe quel sac, tout ce qu\'il faut est là une seule fois ; ce qu\'on a posé n\'a pas bougé', () => {
    const bags: ItemId[][] = [[], ['chaise'], ['seau'], ['balle', 'manteau', 'cerfvolant'], ['cerfvolant', 'pot', 'chaise', 'seau']];
    for (const at of ['start', 'draps', 'berge_est', 'passerelle', 'herse']) for (const bag of bags) { const { w } = start(at, bag); for (const m of ['chaise', 'seau'] as const) expect([...w.objects.map(o => o.model), ...w.player.bag].filter(q => q === m), `${at} ${bag} ${m}`).toHaveLength(1); }
    const { w, r, saves, away } = start('passerelle', ['seau', 'manteau']); away(); r.place('manteau', 700, 300, 6); r.walkTo(800, 268); r.place('seau', 832, 231); r.kindle('B3'); expect(r.until(() => w.checkpointId === 'herse', 15)).toBe(true);
    const s = saves.at(-1)!, again = start(s.checkpoint, s.bag, s.flags).w; for (const m of ['seau', 'manteau'] as const) { const [a, b] = [w, again].map(q => q.objects.find(o => o.model === m)!) as [typeof w.objects[0], typeof w.objects[0]]; expect([b.pos, b.yaw, b.flip]).toEqual([{ x: Math.round(a.pos.x), y: Math.round(a.pos.y), z: a.pos.z }, a.yaw, a.flip]); }
  });
  it('la cloche se fait aussi au brasero, sur la marque de la pierre ; le seau debout n\'en est jamais une', () => {
    for (const [y, flip, want] of [[224, 1, 2], [231, 1, 2], [239, 1, 2], [231, 0, 1]] as const) { const { w, r, away } = start('passerelle', ['seau']); away(); r.walkTo(800, 268); expect(r.place('seau', 832, y, 0, flip)).not.toBeNull(); r.kindle('B3'); r.until(() => !!w.flags.lavoir_herse, 6); expect(w.flags.lavoir_herse, `y ${y} sens ${flip}`).toBe(want); }
  });
});

describe('presque juste, au lavoir', { timeout: 60_000 }, () => {
  const suivre = (g: ReturnType<typeof start>, s: number) => { const vu = new Set<string>(); for (let i = 0; i < s * 60; i++) { g.r.step(1); vu.add(g.w.puppets.get('noye_o')!.anim); } return vu; };
  it('une ombre qui n\'est pas la bonne, tout contre eux : la main la touche, se referme sur rien et retombe, une seule fois ', () => {
    const g = start('draps', ['manteau']), { w, r, son } = g; g.away(); r.kindle('B2'); r.walkTo(402, 300); const n = son.su.length; r.place('manteau', 402, 267); w.lantern.lit = false; /* une seule lampe : le brasero */ const vu = suivre(g, 9); expect([...vu]).toEqual(expect.arrayContaining(['tend_main', 'se_detend'])); expect(son.audible('dying_murmur', n) && son.audible('dying_relief', n)).toBe(true);
    const m = son.su.length; expect(suivre(g, 8).has('tend_main')).toBe(false); expect(son.audible('dying_relief', m)).toBe(false); expect(g.pont()).toBe(false);
  });
  it('le souffle se presse à mesure que l\'ombre approche', () => {
    const fort = (x: number) => { const g = start('draps', ['manteau']); g.away(); g.r.kindle('B2'); g.r.walkTo(402, 300); g.w.addObject('manteau', { x, y: 267, z: 16 }); const n = g.son.su.length; g.r.wait(4); return Math.max(0, ...g.son.su.slice(n).filter(q => q.id === 'dying_murmur' && q.q.x! < 400).map(q => q.q.gain ?? 1)); };
    expect(fort(402)).toBeGreaterThan(.35); expect(fort(402)).toBeGreaterThan(fort(452) + .1);
  });
  it('la chose qu\'on montre au-dessus de la pierre s\'y pose ; montrée sur le drap, elle tombe devant lui, jamais derrière', () => {
    const vise = (vx: number, vy: number) => { const { w, r, input, away } = start('draps', ['seau']); away(); r.walkTo(402, 292); r.tap('slot1'); r.wait(.6); input.injectAim({ x: 10, y: 10 }); r.step(2); for (let i = 0; i < 40; i++) { const c = w.cameraPos; input.injectAim({ x: vx - c.x, y: vy - c.y }); r.step(1); } const g = w.aimed; input.injectAim(null); return g; };
    for (const [x, y] of [[392, 228], [400, 236], [368, 240], [392, 268]] as const) { const g = vise(x, y); expect(g, `${x},${y}`).not.toBeNull(); expect(g!.pos.z, `${x},${y}`).toBe(16); }
    const d = vise(440, 212); expect(d!.pos.y).toBeGreaterThan(231);
  });
  it('même collé au drap, ce qu\'on montre dessus tombe devant, sous nos yeux', () => {
    for (const dy of [1, 2, 3, 5, 8]) {
      const { w, r, input, away } = start('draps', ['chaise']); away(); r.walkTo(222, 392); r.tap('slot1'); r.wait(.6); w.player.pos = { x: 222, y: 364 + dy }; input.injectAim({ x: 10, y: 10 }); r.step(2);
      for (let i = 0; i < 40; i++) { const c = w.cameraPos; input.injectAim({ x: 236 - c.x, y: 340 - c.y }); r.step(1); } const g = w.aimed; input.injectAim(null); expect(g, `à ${dy} px`).not.toBeNull(); expect(g!.pos.y, `à ${dy} px`).toBeGreaterThan(364);
    }
  });
  it('le seau posé près de la trace ronde de la pierre de l\'est s\'y cale, et cela s\'entend ; ailleurs, non', () => {
    const { w, r, son, away } = start('passerelle', ['seau', 'manteau']); away(); r.walkTo(800, 268); let n = son.su.length; r.place('seau', 836, 229); r.wait(.4); const o = w.objects.find(q => q.model === 'seau')!; expect([o.pos.x, o.pos.y]).toEqual([832, 231]); expect(son.audible('grip', n)).toBe(true);
    r.pick('seau'); n = son.su.length; r.place('seau', 816, 231); r.wait(.4); expect(w.objects.find(q => q.model === 'seau')!.pos.x).toBeLessThan(820); expect(son.audible('grip', n)).toBe(false);
  });
  it('une ombre qui n\'arrive pas en face : la main montre où elle manque, une fois par essai, et rend la marche', () => {
    const { w, r, input, son, away, v } = start('draps'); away(); r.pick('chaise'); r.place('chaise', 470, 298, 12); r.putLantern(456, 298); r.wait(1); r.walkTo(484, 306, { near: 2 }); r.wait(.5); v.state = 'ronde'; v.pos = { x: 900, y: 372 };
    const pousser = () => { input.injectMove({ x: 1, y: 0 }); for (let i = 0; i < 90 && !w.player.frozen; i++) r.step(1); input.injectMove({ x: 0, y: 0 }); return w.player.frozen; }; const n = son.su.length; expect(pousser()).toBe(true);
    let t = 0; while (w.player.frozen && t++ < 400) r.step(1); expect(w.player.frozen).toBe(false); const la = son.su.slice(n).find(q => q.id === 'belief_break')!.q.x!; expect(la).toBeGreaterThan(505); expect(la).toBeLessThan(545); expect(w.camera.focus).toBeNull(); r.wait(2); expect(pousser()).toBe(false);
  });
  it('tant que l\'ombre répond, il ne quitte pas sa ronde pour une flamme ; mais pas plus de quinze secondes, et il finit par venir', () => {
    const quand = (bon: boolean) => { const { w, r, v } = start('draps', ['manteau']); v.state = 'script'; v.pos = { x: 900, y: 300 }; r.kindle('B2'); r.walkTo(402, 300); if (bon) r.place('manteau', 402, 267); r.walkTo(250, 180, { veiled: true }); r.wait(1); v.pos = { x: 480, y: 384 }; v.path.forEach(q => { q.x = 480; q.y = 384; }); v.state = 'ronde'; let t = 0; while (v.state === 'ronde' && t < 60 * 60) { r.step(1); t++; } return t / 60; };
    const seul = quand(false), bon = quand(true); expect(seul).toBeLessThan(6); expect(bon).toBeGreaterThan(seul + 8); expect(bon).toBeLessThan(seul + 18);
  });
});

describe('les silences du lavoir', { timeout: 60_000 }, () => {
  const tete = (w: ReturnType<typeof start>['w']) => ['noye_o', 'noye_e', 'nord', 'sud'].every(id => w.puppets.get(id)!.anim === (id.startsWith('noye') ? 'assis_regarde' : 'tourne_tete'));
  const arrive = () => { const g = start('start'), { w, r } = g; r.until(() => !w.player.frozen, 12); r.walkTo(150, 226); r.wait(2); r.walkTo(262, 236); expect(r.until(() => !!g.son.tu, 8)).toBe(true); return g; };

  it('entre les draps : toutes les têtes, un souffle très bas, puis l\'eau du canal ; une seule fois', () => {
    const { w, r, son } = arrive(); r.wait(5); expect(tete(w)).toBe(true); expect(son.su.some(s => s.id === 'dying_murmur' && s.tu && !s.perdu && s.q.gain! < .2)).toBe(true);
    const n = son.su.length; r.walkTo(362, 250); expect(son.tu).toBeNull(); expect(son.audible('splash', n)).toBe(true); r.wait(1); r.walkTo(262, 236); r.wait(9); expect(son.tu).toBeNull();
  });
  it('entre les draps : la cloche, son souvenir et la capture s\'entendent, et rendent le son', () => {
    const a = arrive(); let n = a.son.su.length; a.r.ring(); a.r.wait(1); expect(a.son.tu).toBeNull(); expect(a.son.audible('bell', n)).toBe(true); expect(a.son.audible('echo_in', n)).toBe(true);
    const b = arrive(); n = b.son.su.length; b.w.snuff(b.v); b.r.step(2); expect(b.son.tu).toBeNull(); b.r.until(() => b.w.hero.canAct && b.v !== b.w.watchers[0], 12); b.r.wait(2); /* la première fois, il revient sur celui qu'il a pris */ expect(b.w.hero.canAct && b.v !== b.w.watchers[0]).toBe(true); expect(b.son.audible('capture_ecrase', n)).toBe(true); expect(b.son.audible('watcher_slam', n) || b.son.audible('item_drop', n)).toBe(false); expect(b.son.audible('splash', n)).toBe(false); expect(b.son.tu).toBeNull();
  });
  it('ailleurs, rien ne se coupe : ni sur l\'ombre, ni quand il cherche tout près de la roue', () => {
    const a = start('draps'); a.away(); a.r.place('chaise', 484, 298, 4); a.r.kindle('B2'); a.r.putLantern(450, 298); expect(a.r.until(a.pont, 16)).toBe(true);
    let n = a.son.su.length; a.r.walkTo(526, 298); a.w.lantern.lit = false; expect(a.r.until(() => a.w.hero.mode === 'plunge', 4)).toBe(true); a.r.wait(2); expect(['belief_break', 'splash'].every(id => a.son.audible(id, n))).toBe(true); expect(a.son.su.slice(n).some(s => s.tu)).toBe(false);
    const b = start('berge_est', []); b.w.lantern.carried = b.w.player.hasLantern = false; b.w.lantern.pos = { x: 450, y: 298, z: 0 }; b.w.hero.teleport({ x: 596, y: 264 }); b.v.pos = { x: 300, y: 384 }; b.r.step(2); n = b.son.su.length; expect(b.r.use('roue')).toBe(true);
    expect(b.r.until(() => b.v.state === 'cherche' && b.near() < 80, 25)).toBe(true); b.r.wait(3); expect(b.son.audible('watcher_step', n)).toBe(true); expect(b.son.su.slice(n).some(s => s.tu)).toBe(false);
  });
  it('recharger ou quitter le lieu en plein retrait rend toujours le son', () => {
    const g = arrive(), s = g.saves.at(-1)!; g.w.enter(lavoir(), s.checkpoint, s); expect(g.son.tu).toBeNull(); g.r.wait(2); expect(g.son.tu).toBeNull(); const h = arrive(); h.w.quiet(); expect(h.son.tu).toBeNull();
  });
  it('les gestes s\'entendent : la roue qu\'on empoigne avant qu\'elle hurle, le seau qu\'on montre aux mains', () => {
    const a = start('berge_est', []); const n = a.son.su.length; a.r.use('roue'); a.r.wait(1); const ids = a.son.su.slice(n).map(s => s.id); expect(ids.indexOf('grip')).toBeGreaterThanOrEqual(0); expect(ids.indexOf('wheel')).toBeGreaterThan(ids.indexOf('grip'));
    const b = start('passerelle', ['seau']); b.away(); b.r.walkTo(800, 268); b.r.kindle('B3'); const m = b.son.su.length; b.r.place('seau', 832, 231); b.r.until(() => b.son.audible('chain', m), 2); expect(b.w.flags.lavoir_herse).toBeUndefined(); expect(b.son.audible('chain', m) && b.son.audible('dying_murmur', m)).toBe(true);
  });
});
