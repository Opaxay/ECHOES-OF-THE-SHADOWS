/** Le Puits joué de bout en bout par de vraies entrées, et les façons de s'y perdre : si ce test passe, on ne reste jamais au fond. */
import { describe, expect, it } from 'vitest';
import type { SaveData } from '../src/core/types';
import { MODELS } from '../src/art/models/index';
import { createInput } from '../src/input/input';
import puits from '../src/levels/puits';
import { PUITS_GEO as G } from '../src/levels/puits.room';
import { createWorld } from '../src/world/index';
import { quietAudio } from '../src/world/quiet';
import { Robot } from '../src/world/robot';

function start(point: string) {
  const saves: SaveData[] = [], gone: string[] = [], input = createInput(), w = createWorld({ audio: quietAudio([]), input, models: MODELS, onSave: d => { saves.push(d); }, onGoto: l => { gone.push(l); } });
  w.enter(puits(), point); const r = new Robot({ world: w, input, step: () => { input.update(); w.step(); } }); r.wait(1);
  const pousse = (y: number, f: () => boolean, s = 12) => { input.injectMove({ x: 0, y }); const ok = r.until(f, s); input.injectMove({ x: 0, y: 0 }); r.wait(.2); return ok; };
  return { w, r, saves, gone, pousse, chien: () => w.puppets.get('chien')!, monte: () => { r.walkTo(G.ladder.x, G.wallY + 10); return pousse(-1, () => w.player.z >= G.gallery.z - .1); }, sort: () => { pousse(-1, () => w.player.frozen, 3); return r.until(() => gone.length > 0, 12); } };
}
type Partie = ReturnType<typeof start>;
const compose = ({ r }: Partie) => { expect(r.pick('balle') && r.pick('chaise')).toBe(true); expect(r.putLantern(572, 298)).toBeLessThan(3); expect(r.place('chaise', 572, 262, 8)).not.toBeNull(); expect(r.place('balle', 542, 224)).not.toBeNull(); r.walkTo(600, 300); r.wait(7); };

describe('le puits', { timeout: 60_000 }, () => {
  it('réveil passé en gardant une touche ; le gardien repousse, la balle l\'apprivoise', () => {
    const { w, r, saves, chien } = start('start'); expect(w.player.frozen).toBe(true); r.press('use', true); r.wait(1.6); r.press('use', false); r.wait(1.5);
    expect(w.player.frozen).toBe(false); expect(saves.at(-1)?.checkpoint).toBe('reveil'); expect(r.find('balle')).toBeNull(); expect(r.takeLantern()).toBe(true); r.wait(.2); expect(r.find('balle')).not.toBeNull();
    r.walkTo(256, 258); for (let i = 0; i < 200 && !w.player.frozen; i++) r.walkTo(214, 236, { seconds: .05 }); expect(chien().scale).toBeGreaterThan(1.7); r.until(() => !w.player.frozen, 3); expect(Math.hypot(w.player.pos.x - 192, w.player.pos.y - 204)).toBeGreaterThan(90);
    expect(r.echo(30)).toBe(true); r.pick('balle'); r.putLantern(300, 272); r.walkTo(330, 228); expect(r.until(() => !!w.flags.puits_ami, 8)).toBe(true); expect(saves.at(-1)?.checkpoint).toBe('ami');
    r.wait(4); expect(Math.abs(chien().x - 345)).toBeLessThan(32);
  });
  it('l\'échelle d\'ombre ne porte que sous le regard du chien ; en haut, la vraie descend ; la balle laissée devant la bougie', () => {
    const p = start('ami'), { w, r, saves, gone, chien } = p; compose(p); expect(r.state().solids).toContain('echelle'); expect(p.monte()).toBe(true);
    p.pousse(-1, () => false, 1); r.wait(1.5); expect(gone).toHaveLength(0);                                        // sans lanterne, il n'entre pas dans le noir
    expect(r.use('crochet')).toBe(true); r.wait(4); expect(saves.at(-1)?.checkpoint).toBe('remonte'); p.pousse(1, () => w.player.z < .1);
    expect(r.takeLantern() && r.pick('balle')).toBe(true); expect(r.place('balle', 236, 222)).not.toBeNull(); expect(r.kindle('bougie')).toBe(true); r.wait(3); expect(Math.abs(chien().x - 236)).toBeLessThan(32);
    expect(p.monte()).toBe(true); expect(p.sort()).toBe(true); expect(gone).toEqual(['lavoir']); expect(w.grace).toBeCloseTo(.35); expect(w.flags.puits_chien).toBe(1);
  });
  it('la balle emportée : il suit jusqu\'au pied de l\'échelle, et reste', () => {
    const p = start('remonte'); expect(p.r.pick('balle')).toBe(true); expect(p.monte()).toBe(true); expect(p.sort()).toBe(true); expect(p.w.grace).toBeCloseTo(-.3); expect(p.chien().anim).toBe('hurle'); expect(p.chien().x).toBeGreaterThan(530);
  });
  it('sans chien, la même ombre n\'est qu\'une ombre', () => {
    const p = start('ami'), { r, w } = p; r.pick('chaise'); r.putLantern(572, 298); r.place('chaise', 572, 262, 8); r.wait(6); expect(r.state().solids).not.toContain('echelle'); p.monte(); expect(w.player.z).toBe(0);
  });
  it('la flamme meurt en pleine montée : on tombe, on se relève, on recommence', () => {
    const p = start('ami'), { r, w } = p; compose(p); r.walkTo(G.ladder.x, G.wallY + 10); p.pousse(-1, () => w.player.z > 40); w.lantern.lit = false; r.wait(2); expect(w.player.z).toBe(0); expect(w.player.frozen).toBe(false); w.lantern.lit = true; r.wait(4); expect(p.monte()).toBe(true);
  });
  it('la lanterne abandonnée contre le corps, chez le gardien, se reprend toujours', () => {
    const { r, w } = start('reveil'); r.takeLantern(); r.wait(.5); r.walkTo(246, 262); r.press('veil', true); r.walkTo(222, 236, { seconds: 5, veiled: true }); r.press('veil', false); r.tap('lantern'); r.wait(3); expect(w.lantern.carried).toBe(false);
    for (let i = 0; i < 3 && !w.lantern.carried; i++) { r.until(() => !w.player.frozen, 3); r.takeLantern(); } expect(w.lantern.carried).toBe(true);
  });
});
