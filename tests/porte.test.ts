/** La porte de la plaine, jouée par de vraies entrées : les deux réponses, ceux qui se trompent, ceux qui ne font rien, et chaque reprise. */
import { describe, expect, it } from 'vitest';
import type { ItemId } from '../src/core/types';
import { PLAN as P } from '../src/levels/porte.room';
import { SAC, partie } from './porte.kit';

type Partie = ReturnType<typeof partie>;
/** loin du mur : notre lanterne n'y pâlit rien */
const recule = (p: Partie) => { p.r.stow(); p.r.walkTo(300, 410); }, fini = (p: Partie, s = 40) => p.r.until(() => !!p.w.flags.porte_fin, s);
/** De l'instant où l'on a répondu jusqu'au pied dans l'empreinte. */
function dehors(p: Partie) {
  expect(p.r.until(() => p.points.at(-1) === 'ouverte', 60)).toBe(true); expect(p.libre()).toBe(true); expect(p.silences.at(-1)).toBe(1); expect(p.sac()).toEqual([]); expect(p.w.hotspots.some(h => h.enabled)).toBe(false);
  expect(p.w.puppets.size).toBe(0); p.r.walkTo(P.pas[0]!.x + 26, P.pas[0]!.y + 22); expect(p.fins).toEqual([]); p.r.walkTo(P.pas[0]!.x, P.pas[0]!.y, { near: 4 }); expect(p.r.until(() => p.fins.length > 0, 40)).toBe(true); p.r.wait(4); expect(p.fins).toEqual(['route:start']);
}

describe('la porte de la plaine', { timeout: 60_000 }, () => {
  it('la page se fait quand on approche, une seule fois ; avant, rien ne s\'accroche encore de travers', () => {
    const p = partie(); expect(p.sac()).toEqual(SAC); p.r.wait(6); expect(p.w.flags.porte_page).toBeUndefined(); expect(p.page()).toBe(true); expect(p.points.at(-1)).toBe('page'); p.r.wait(4); p.r.walkTo(214, 400); p.r.wait(1); expect(p.w.player.frozen).toBe(false);
  });
  it('au crochet du fil rouge, un géant l\'avale ; on l\'écarte, on lève le fil, et elle s\'envole', () => {
    const p = partie(); p.page(); expect(p.accrocher(P.crocs.fil, 2)).toBe(true); expect(p.sac()).toEqual([]); recule(p); expect(p.r.until(() => p.sons.includes('gasp'), 20)).toBe(true); expect(fini(p, 40)).toBe(false); expect(p.w.flags.porte_recul).toBeUndefined();
    expect(p.r.use('cloche_o')).toBe(true); expect(p.libre(5)).toBe(true); expect(p.w.flags.porte_cloche).toBe(P.cloche.depart - 1); recule(p); expect(fini(p)).toBe(true); expect(p.w.flags.porte_fin).toBe(1); expect(p.w.puppets.has('vol')).toBe(true); expect(p.cerf()!.castsShadow).toBe(false); dehors(p); expect(p.airs.join()).toMatch(/couplet 1,porte,.*silence,couplet 0,porte,silence$/);
  });
  it('l\'autre réponse : ramener la cloche dessus. Il recule deux fois d\'abord, et on peut encore l\'ôter', () => {
    const p = partie(); p.page(); p.accrocher(4, 2); p.r.use('cloche_o'); p.libre(5); recule(p); expect(p.r.until(() => p.w.flags.porte_recul === 2, 40)).toBe(true); expect(p.w.flags.porte_fin).toBeUndefined(); expect(fini(p)).toBe(true); expect(p.w.flags.porte_fin).toBe(-1); dehors(p);
    const q = partie(); q.page(); q.accrocher(4, 2); q.r.use('cloche_o'); q.libre(5); recule(q); q.r.until(() => q.w.flags.porte_recul === 1, 30); q.r.use('cloche_o'); q.libre(5); recule(q); expect(fini(q)).toBe(true); expect(q.w.flags.porte_fin).toBe(1);
  });
  it('mal placé, trop bas, ou sous notre propre lumière : il cherche peut-être, il repart, rien n\'est perdu', () => {
    for (const [i, n] of [[0, 4], [1, 2], [3, 0], [3, 1], [4, 1]] as const) { const p = partie('pendu', { flags: { porte_clou: i + 1, porte_cran: n, porte_cloche: 0 } }); recule(p); expect(fini(p, 26), `crochet ${i}, cran ${n}`).toBe(false); expect(p.w.player.frozen).toBe(false); }
    const p = partie('pendu', { flags: { porte_clou: 4, porte_cran: 2, porte_cloche: 0 } }); p.r.walkTo(440, 326); expect(fini(p, 26)).toBe(false); recule(p); expect(fini(p)).toBe(true);
    const q = partie('pendu', { flags: { porte_clou: 4, porte_cran: 2, porte_cloche: 0 } }); q.r.walkTo(440, 326); q.r.press('veil', true); expect(fini(q)).toBe(true); // cachée, elle ne pâlit plus rien
  });
  it('on décroche, on change de crochet, on tourne la bobine dans les deux sens : le sac s\'y retrouve toujours', () => {
    const p = partie(); p.page(); for (const i of [0, 2, 4, 1]) { expect(p.accrocher(i, 1)).toBe(true); expect(p.sac()).toEqual([]); expect(p.w.objects.filter(o => o.model === 'bobine')).toHaveLength(1); p.r.stow(); expect(p.r.use('clou' + i)).toBe(true); expect(p.sac().sort()).toEqual([...SAC].sort()); expect(p.cerf()).toBeUndefined(); }
    p.accrocher(3, 4); p.r.use('bobine'); expect(p.w.flags.porte_cran).toBe(0); p.r.tap('rotL'); p.r.wait(.3); expect(p.w.flags.porte_cran).toBe(0); for (let k = 0; k < 7; k++) { p.r.tap('rotR'); p.r.wait(.1); } expect(p.w.flags.porte_cran).toBe(4); p.r.wait(1); expect(p.cerf()!.pos.z).toBe(48);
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
