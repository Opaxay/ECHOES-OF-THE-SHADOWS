/** La porte de la plaine, jouée par de vraies entrées : les deux réponses, ceux qui se trompent, ceux qui ne font rien, et chaque reprise. */
import { describe, expect, it } from 'vitest';
import type { ItemId } from '../src/core/types';
import { PLAN as P } from '../src/levels/porte.room';
import { SAC, partie } from './porte.kit';

type Partie = ReturnType<typeof partie>;
/** loin du mur : notre lanterne n'y pâlit rien */
const recule = (p: Partie) => { p.r.stow(); p.r.walkTo(300, 410); }, fini = (p: Partie, s = 40) => p.r.until(() => !!p.w.flags.porte_fin, s);
const appuis = (p: Partie) => p.w.hotspots.filter(h => h.enabled).map(h => h.id);
/** De l'instant où l'on a répondu jusqu'au pied dans l'empreinte, puis, à pied, jusque de l'autre côté de la porte. */
function dehors(p: Partie) {
  expect(p.r.until(() => p.points.at(-1) === 'ouverte', 60)).toBe(true); expect(p.libre()).toBe(true); expect(p.silences.at(-1)).toBe(1); expect(p.sac()).toEqual([]); expect(appuis(p)).toEqual(['pupitre']);
  expect(p.w.puppets.size).toBe(0); p.r.walkTo(214, 344); p.r.wait(.5); expect(p.w.player.frozen).toBe(false); p.r.walkTo(P.pas[3]!.x, P.pas[3]!.y, { near: 4 }); expect(p.r.until(() => p.w.player.frozen, 2)).toBe(true); expect(p.r.until(() => !!p.w.flags.porte_pas, 40)).toBe(true); passe(p);
}
/** Le pas est vu : tant qu'on ne va pas soi-même jusqu'à la porte, on reste là. */
function passe(p: Partie) {
  expect(p.w.player.frozen).toBe(false); p.r.wait(8); expect(p.fins).toEqual([]); expect(p.w.journal).not.toContain('pas_sable'); expect(p.w.player.pos.y).toBeGreaterThan(P.mur - 14); p.input.injectMove({ x: 0, y: -1 }); expect(p.r.until(() => p.fins.length > 0, 4)).toBe(false); p.input.injectMove({ x: -.6, y: -.8 }); expect(p.r.until(() => p.fins.length > 0, 4)).toBe(true); p.input.injectMove({ x: 0, y: 0 }); p.r.wait(2); expect(p.fins).toEqual(['route:start']); expect(p.w.journal).toContain('pas_sable'); expect(p.w.player.anim).toBeNull();
}

describe('la porte de la plaine', { timeout: 60_000 }, () => {
  it('la page se fait quand on approche, une seule fois ; avant, rien ne s\'accroche encore de travers', () => {
    const p = partie(); expect(p.sac()).toEqual(SAC); p.r.wait(6); expect(p.w.flags.porte_page).toBeUndefined(); expect(p.page()).toBe(true); expect(p.points.at(-1)).toBe('page'); p.r.wait(4); p.r.walkTo(214, 400); p.r.wait(1); expect(p.w.player.frozen).toBe(false);
  });
  it('au crochet du fil rouge, un géant l\'avale ; on l\'écarte, on lève le fil, et elle s\'envole', () => {
    const p = partie(); p.page(); expect(p.accrocher(P.crocs.fil, 2)).toBe(true); expect(p.sac()).toEqual([]); recule(p); expect(p.r.until(() => p.sons.includes('gasp'), 20)).toBe(true); expect(fini(p, 40)).toBe(false); expect(p.w.flags.porte_recul).toBeUndefined();
    expect(p.r.use('cloche_o')).toBe(true); expect(p.libre(5)).toBe(true); expect(p.w.flags.porte_cloche).toBe(P.cloche.depart - 1); recule(p); expect(fini(p)).toBe(true); expect(p.w.flags.porte_fin).toBe(1); expect(p.w.puppets.has('vol')).toBe(true); expect(p.cerf()!.castsShadow).toBe(false); dehors(p); expect(p.airs.join()).toMatch(/couplet 1,porte,.*silence,couplet 0,porte,silence$/);
  });
  it('quitter pendant la scène, puis reprendre : la réponse pèse autant que si l\'on était resté', () => {
    for (const fin of [1, -1]) { const p = partie('vol', { flags: { porte_clou: 5, porte_cran: 2, porte_page: 1, porte_fin: fin } }); expect(p.r.until(() => p.points.at(-1) === 'ouverte', 90)).toBe(true); expect(p.w.grace, `${fin}`).toBeCloseTo(.2 + .3 * fin); }
  });
  it('l\'autre réponse : ramener la cloche dessus. Il recule deux fois d\'abord, et on peut encore l\'ôter', () => {
    const p = partie(); p.page(); p.accrocher(4, 2); p.r.use('cloche_o'); p.libre(5); recule(p); expect(p.r.until(() => p.w.flags.porte_recul === 2, 40)).toBe(true); expect(p.w.flags.porte_fin).toBeUndefined(); expect(fini(p)).toBe(true); expect(p.w.flags.porte_fin).toBe(-1); dehors(p);
    const q = partie(); q.page(); q.accrocher(4, 2); q.r.use('cloche_o'); q.libre(5); recule(q); q.r.until(() => q.w.flags.porte_recul === 1, 30); q.r.use('cloche_o'); q.libre(5); recule(q); expect(fini(q)).toBe(true); expect(q.w.flags.porte_fin).toBe(1);
  });
  it('retombée, elle n\'est plus nulle part : un bruit de papier, et le mur est vide bien avant que la porte s\'ouvre', () => {
    const p = partie('pendu', { flags: { porte_clou: 5, porte_cran: 3, porte_cloche: 2, porte_recul: 2 } }); recule(p); expect(fini(p)).toBe(true); expect(p.w.flags.porte_fin).toBe(-1); const n = p.sons.length; expect(p.w.puppets.has('vol')).toBe(true);
    expect(p.r.until(() => p.sons.slice(n).includes('crumple'), 6)).toBe(true); p.r.wait(1.2); expect(p.w.puppets.has('vol')).toBe(false); expect(p.points.at(-1)).toBe('vol'); dehors(p);
  });
  it('quand il a peur il revient sur ses pas : sa lampe ne saute jamais d\'un endroit à l\'autre', () => {
    const p = partie(); p.page(); p.accrocher(3, 2); recule(p); const l = () => p.w.rondes[0]!; expect(p.r.until(() => l().halted, 30)).toBe(true); let a = { ...l().at }, pire = 0;
    for (let k = 0; k < 60 * 9; k++) { p.r.step(1); const b = l().at; pire = Math.max(pire, Math.hypot(b.x - a.x, b.y - a.y)); a = { ...b }; } expect(pire).toBeLessThan(4); expect(a.x).toBeLessThan(300);
  });
  it('c\'est elle qui ouvre : l\'ombre est à la porte quand la porte cède', () => {
    const p = partie('vol', { flags: { porte_clou: 4, porte_cran: 2, porte_cloche: 0, porte_fin: 1 } }); let x = 999; expect(p.r.until(() => { const o = p.w.puppets.get('vol'); if (o) x = o.x; return !o; }, 60)).toBe(true); expect(Math.abs(x - P.plaine.x)).toBeLessThan(30); expect(p.points.at(-1)).toBe('vol'); dehors(p);
  });
  it('mal placé, trop bas, ou sous notre propre lumière : il cherche peut-être, il repart, rien n\'est perdu', () => {
    for (const [i, n] of [[0, 4], [1, 2], [3, 0], [3, 1], [4, 1]] as const) { const p = partie('pendu', { flags: { porte_clou: i + 1, porte_cran: n, porte_cloche: 0 } }); recule(p); expect(fini(p, 26), `crochet ${i}, cran ${n}`).toBe(false); expect(p.w.player.frozen).toBe(false); }
    const p = partie('pendu', { flags: { porte_clou: 4, porte_cran: 2, porte_cloche: 0 } }); p.r.walkTo(440, 326); expect(fini(p, 26)).toBe(false); recule(p); expect(fini(p)).toBe(true);
    const q = partie('pendu', { flags: { porte_clou: 4, porte_cran: 2, porte_cloche: 0 } }); q.r.walkTo(440, 326); q.r.press('veil', true); expect(fini(q)).toBe(true); // cachée, elle ne pâlit plus rien
  });
  it('on décroche, on change de crochet, on tourne la bobine dans les deux sens : le sac s\'y retrouve toujours', () => {
    const p = partie(); p.page(); for (const i of [0, 2, 4, 1]) { expect(p.accrocher(i, 1)).toBe(true); expect(p.sac()).toEqual([]); expect(p.w.objects.filter(o => o.model === 'bobine')).toHaveLength(1); p.r.stow(); p.r.wait(1.2); expect(p.r.use('clou' + i)).toBe(true); expect(p.sac().sort()).toEqual([...SAC].sort()); expect(p.cerf()).toBeUndefined(); }
    p.accrocher(3, 4); p.r.use('bobine'); expect(p.w.flags.porte_cran).toBe(0); p.r.tap('rotR'); p.r.wait(.3); expect(p.w.flags.porte_cran).toBe(0); for (let k = 0; k < 7; k++) { p.r.tap('rotL'); p.r.wait(.1); } expect(p.w.flags.porte_cran).toBe(4); p.r.wait(1); expect(p.cerf()!.pos.z).toBe(48);
  });
  it('montrer le crochet là-haut suffit, le cerf-volant en main ; et le clic de trop le balance sans le décrocher', () => {
    const p = partie(); p.page(); p.r.walkTo(420, 292, { near: 3 }); p.r.tap('slot1'); p.r.wait(.2); expect(p.w.hand.item).toBe('grand_cerfvolant');
    p.r.aim(430 + 14, P.crocs.y - P.crocs.z); p.r.step(3); p.r.tap('use'); p.r.wait(.9); expect(p.w.flags.porte_clou).toBe(4); expect(p.cerf()!.pos.y).toBe(P.crocs.y + 2); expect(p.w.player.frozen).toBe(false); expect(p.sac()).toEqual([]);
    expect(p.r.use('clou3')).toBe(true); expect(p.w.flags.porte_clou).toBe(4); expect(p.cerf()).toBeTruthy(); p.r.wait(1.4); expect(p.r.use('clou3')).toBe(true); expect(p.cerf()).toBeUndefined(); expect(p.sac()).toHaveLength(2);
  });
  it('deux passages pour rien, et l\'on y travaille : il revient sur ses pas au lieu de finir son tour ; personne n\'y touche, il le finit', () => {
    const p = partie('page', { flags: {} }), l = () => p.w.rondes[0]!, passage = () => { p.r.until(() => l().at.x < P.crocs.x[3]!, 20); const ok = p.r.until(() => l().at.x > P.crocs.x[3]! + 40, 20); expect(ok).toBe(true); }; for (let k = 0; k < 3; k++) { p.r.use('cloche_o'); p.libre(5); } p.accrocher(3, 1); recule(p);
    passage(); expect(p.r.until(() => l().at.x > 600, 8)).toBe(true); passage(); expect(p.r.use('bobine')).toBe(true); for (let k = 0; k < 4; k++) p.r.use('bobine'); expect(p.w.flags.porte_cran).toBe(1); recule(p); const t = p.w.time; passage(); passage(); expect(p.w.time - t).toBeLessThan(15); expect(p.w.flags.porte_fin).toBeUndefined();
    p.r.wait(26); passage(); expect(p.r.until(() => l().at.x > 600, 8)).toBe(true);
  });
  it('tant qu\'on n\'y a pas touché, la grande cloche roule d\'elle-même quand on cogne, et ce qu\'elle cachait se découvre un peu', () => {
    const p = partie(); p.page(); p.accrocher(3, 2); recule(p); const c = () => p.w.objects.find(o => o.model === 'chariot')!, part = () => { const a = p.w.shadowRect(p.cerf()!, 'ronde:lui', 'mur')!, b = p.w.shadowRect(c(), 'ronde:lui', 'mur')!; return Math.max(0, Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x)) / a.w; };
    expect(p.r.until(() => p.w.rondes[0]!.halted, 30)).toBe(true); const x = c().pos.x; expect(part()).toBe(1); expect(p.r.until(() => Math.abs(c().pos.x - x) > 20, 4)).toBe(true); expect(p.w.rondes[0]!.halted).toBe(true); expect(part()).toBeLessThan(.8); p.r.wait(3); expect(c().pos.x).toBe(x); expect(p.w.flags.porte_cloche).toBeUndefined();
  });
  it('la porte de la ville est barrée : on force, rien ne bouge, et de l\'autre côté on répond', () => {
    const p = partie('page'); p.r.walkTo(620, 296); p.r.stow(); const n = p.sons.length; expect(p.r.use('ville2')).toBe(true); p.r.wait(.8); expect(p.sons.slice(n)).toContain('beam'); expect(p.r.until(() => p.sons.slice(n).includes('knock_loud'), 3)).toBe(true); p.r.wait(1); expect(p.w.player.frozen).toBe(false); expect(p.w.player.anim).toBeNull(); expect(p.w.flags.porte_fin).toBeUndefined();
  });
  it('la porte ouverte : rien ne part de loin ; il faut aller soi-même jusqu\'à elle, d\'où qu\'on vienne', () => {
    for (const [x, y] of [[214, 344], [190, 328], [216, 372], [150, 330], [92, 300]] as const) { const p = partie('ouverte'); p.r.walkTo(x, y); const c = { x: 92, y: 222 }, q = p.w.player.pos, d = Math.hypot(c.x - q.x, c.y - q.y); p.input.injectMove({ x: (c.x - q.x) / d, y: (c.y - q.y) / d }); p.r.wait(.12); expect(p.w.player.frozen, `${x},${y}`).toBe(false); }
    for (const [x, y] of [[60, 360], [92, 356], [150, 360], [250, 300]] as const) {
      const p = partie('ouverte'); p.r.wait(.5); p.r.walkTo(x, y); p.r.wait(1); expect(p.w.player.frozen, `${x},${y}`).toBe(false); const c = { x: 92, y: 222 }, q = p.w.player.pos, d = Math.hypot(c.x - q.x, c.y - q.y); p.input.injectMove({ x: (c.x - q.x) / d, y: (c.y - q.y) / d });
      expect(p.r.until(() => p.w.player.frozen, 4), `${x},${y}`).toBe(true); const de = p.w.player.pos; expect(Math.hypot(de.x - P.plaine.x, de.y - P.mur), `${x},${y}`).toBeLessThan(76); p.input.injectMove({ x: 0, y: 0 }); expect(p.r.until(() => !!p.w.flags.porte_pas, 40)).toBe(true); expect(p.fins).toEqual([]);
      const a = p.w.player.pos, l = Math.hypot(92 - a.x, 222 - a.y); p.input.injectMove({ x: (92 - a.x) / l, y: (222 - a.y) / l }); expect(p.r.until(() => p.fins.length > 0, 4), `${x},${y}`).toBe(true);
    }
  });
  it('le pas déjà vu ne se rejoue pas quand on revient', () => { const p = partie('ouverte', { flags: { porte_pas: 1 } }); p.r.walkTo(148, 292, { near: 3 }); p.r.wait(1); expect(p.w.player.frozen).toBe(false); p.r.walkTo(120, 262, { near: 3 }); p.input.injectMove({ x: -.3, y: -1 }); expect(p.r.until(() => p.fins.length > 0, 4)).toBe(true); });
  it('à la souris, rien ne s\'accroche parce qu\'on est à côté : il faut montrer le crochet ; montrer le chariot le pousse', () => {
    const p = partie('page'), clic = (x: number, y: number) => { p.r.aim(x, y); p.r.step(3); p.r.tap('use'); p.r.wait(1.2); }; p.r.stow(); p.r.walkTo(445, 300, { near: 3 });
    for (const [x, y] of [[369, 310], [430, 240], [470, 330], [500, 290]] as const) { clic(x, y); expect(p.w.flags.porte_clou, `${x},${y}`).toBeFalsy(); expect(p.sac()).toHaveLength(2); }
    const q = partie('page'), c = () => q.w.objects.find(o => o.model === 'chariot')!; q.r.stow(); for (const [x, d] of [[440, 1], [340, -1]] as const) { const n = q.w.flags.porte_cloche ?? P.cloche.depart; q.r.walkTo(x, x > 400 ? 300 : 340); q.r.walkTo(c().pos.x + d * 34, 322, { near: 3 }); q.r.aim(c().pos.x + d * 8, 296); q.r.step(3); q.r.tap('use'); q.r.wait(.4); q.libre(5); expect(q.w.flags.porte_clou).toBeFalsy(); expect(q.w.flags.porte_cloche).toBe(n + d); }
    p.r.walkTo(440, 300, { near: 3 }); clic(430, P.crocs.y - P.crocs.z + 4); p.r.wait(1); expect(p.w.flags.porte_clou).toBe(4); const n = p.w.flags.porte_cran; p.r.walkTo(530, 312, { near: 3 }); clic(470, 330); expect(p.w.flags.porte_cran).toBe(n); clic(549, 285); expect(p.w.flags.porte_cran).toBe(n! + 1);
  });
  it('le livre sur son pupitre répond à la main : la page se soulève et se recouche, avant comme après', () => {
    for (const point of ['page', 'ouverte']) { const p = partie(point), nb = p.w.extraSprites.length; p.r.walkTo(216, 396, { near: 4 }); const n = p.sons.length; p.r.aim(198, 356); p.r.step(3); p.r.tap('use'); p.r.wait(.6); expect(p.sons.slice(n), point).toContain('page_tourne'); expect(p.w.extraSprites.length).toBe(nb + 1); expect(p.w.player.frozen).toBe(false); p.r.wait(1.2); expect(p.w.extraSprites.length).toBe(nb); p.r.tap('use'); p.r.wait(.6); expect(p.sons.slice(n).filter(s => s === 'page_tourne')).toHaveLength(2); }
  });
  it('la cloche va d\'un bout à l\'autre de ses rails, garde l\'appui donné en route, et ne passe pas sur une lanterne', () => {
    const p = partie('page'), chariot = () => p.w.objects.find(o => o.model === 'chariot')!; for (let k = 0; k < 6 && p.w.hotspots.find(h => h.id === 'cloche_o')!.enabled; k++) { expect(p.r.use('cloche_o')).toBe(true); p.r.wait(.5); p.r.tap('use'); expect(p.libre(6)).toBe(true); }
    expect(p.w.flags.porte_cloche).toBe(0); expect(chariot().pos.x).toBe(586); expect(p.r.use('cloche_o')).toBe(false); while (p.w.hotspots.find(h => h.id === 'cloche_e')!.enabled) { expect(p.r.use('cloche_e')).toBe(true); expect(p.libre(6)).toBe(true); } expect(chariot().pos.x).toBe(346);
    const q = partie('page'); q.r.putLantern(450, 322); q.r.stow(); expect(q.r.use('cloche_o')).toBe(true); q.libre(5); expect(q.w.flags.porte_cloche).toBeUndefined();
  });
  it('sonner la fait repartir ; dix minutes à ne rien faire ne décident rien', () => {
    const p = partie('pendu', { flags: { porte_clou: 4, porte_cran: 2 } }); recule(p); p.r.wait(8); p.r.tap('bell'); p.r.wait(2); expect(p.lampe()!.pos.x).toBeLessThan(250); p.r.wait(300); expect(p.w.flags.porte_fin).toBeUndefined(); expect(p.points).toEqual(['pendu']);
  });
  it('chaque reprise mène dehors, avec ou sans ce qu\'on portait', () => {
    for (const point of ['start', 'page']) for (const bag of [[], ['bobine'], SAC] as ItemId[][]) { const p = partie(point, { bag }); if (point === 'start') p.page(); expect(p.sac().sort()).toEqual([...SAC].sort()); p.accrocher(3, 3); p.r.use('cloche_o'); p.libre(5); recule(p); expect(fini(p)).toBe(true); }
    for (const fin of [1, -1]) for (const point of ['vol', 'ouverte']) { const p = partie(point, { flags: { porte_clou: 3, porte_cran: 4, porte_fin: fin } }); if (point === 'vol') p.r.until(() => p.points.at(-1) === 'ouverte', 60); expect(p.w.flags.porte_fin).toBe(fin); dehors(p); }
    dehors(partie('ouverte'));
  });
});
