/** Deux touches rapides, deux outils ; le sac et le carnet dans un seul menu ; et l'on ne continue pas l'aventure sans la lampe. */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { paireDe, ranger } from '../src/input/outils';
import { createInput } from '../src/input/input';
import { Besace } from '../src/ui/besace';
import { DeuxPages } from '../src/ui/deuxpages';
import { Journal } from '../src/ui/journal';
import { loadOptions } from '../src/ui/options';
import { sketchId } from '../src/ui/sketches';
import { quietAudio } from '../src/world/quiet';
import { finit } from '../tools/singe';
import { bodies, play } from './world.kit';

const nu = { chars: bodies(), init: (w: Parameters<NonNullable<Parameters<typeof play>[0]>['init'] & object>[0]) => { w.player.hasHelmet = true; } };

describe('deux touches, deux outils', () => {
  it('la lanterne ne met jamais la cloche, la cloche ne pose jamais la lanterne', () => {
    const { world: w, robot: r } = play(nu); r.wait(.5);
    r.tap('quick2'); r.wait(1.5); expect(w.player.helmet).toBe(true); expect(w.lantern.carried).toBe(true);
    r.tap('quick1'); r.wait(1); expect(w.lantern.carried).toBe(false); expect(w.player.helmet).toBe(true);
    r.tap('quick2'); r.wait(1.5); expect(w.player.helmet).toBe(false); expect(w.lantern.carried).toBe(false);
    r.tap('quick1'); r.wait(1); expect(w.lantern.carried).toBe(true); expect(w.player.helmet).toBe(false);
  });
  it('sans la cloche, sa touche ne fait rien ; et elle ne se pose jamais par terre', () => {
    const a = play({ chars: bodies() }); a.robot.wait(.5); a.robot.tap('quick2'); a.robot.wait(1.5); expect(a.world.player.helmet).toBe(false); expect(a.world.lantern.carried).toBe(true); expect(a.world.objects).toHaveLength(0);
    const { world: w, robot: r } = play(nu); r.wait(.5); for (let i = 0; i < 6; i++) { r.tap('quick2'); r.wait(1.3); r.walkTo(120 + 20 * i, 200); expect(w.player.hasHelmet).toBe(true); expect(w.objects).toHaveLength(0); }
  });
  it('échangées, chacune fait ce que fait l\'autre ; le choix voyage avec la partie', () => {
    const { world: w, robot: r } = play(nu); ranger(w.flags, 'lantern', 1); expect(paireDe(w.flags)).toEqual(['helmet', 'lantern']); r.wait(.5);
    r.tap('quick1'); r.wait(1.5); expect(w.player.helmet).toBe(true); expect(w.lantern.carried).toBe(true); r.tap('quick2'); r.wait(1); expect(w.lantern.carried).toBe(false);
    const garde = JSON.parse(JSON.stringify(w.flags)) as Record<string, number>; expect(paireDe(garde)).toEqual(['helmet', 'lantern']); ranger(garde, 'lantern', 0); expect(paireDe(garde)).toEqual(['lantern', 'helmet']); ranger(garde, 'lantern', 0); expect(paireDe(garde)).toEqual(['lantern', 'helmet']); expect(paireDe({})).toEqual(['lantern', 'helmet']);
  });
});

describe('les réglages d\'avant', () => {
  const garde = new Map<string, string>(); beforeEach(() => { garde.clear(); vi.stubGlobal('localStorage', { getItem: (k: string) => garde.get(k) ?? null, setItem: (k: string, v: string) => { garde.set(k, v); }, removeItem: (k: string) => { garde.delete(k); } }); });
  it('les deux nouvelles arrivent sans rien prendre à personne', () => {
    const i = createInput(), l = i.bindings, tout = Object.values(l).flat(); expect(l.quick1).toEqual(['KeyF', 'Pad2']); expect(l.quick2).toEqual(['KeyR', 'Pad3']); expect(l.bell).toEqual(['Space', 'Pad1']); expect(new Set(tout).size).toBe(tout.length);
  });
});

describe('le bouton qui annule et qui sonne', () => {
  const b = (r: ReturnType<typeof play>['robot']) => { r.press('cancel', true); r.press('bell', true); r.step(2); r.press('cancel', false); r.press('bell', false); r.step(2); };
  it('rien à annuler, il sonne ; une chose en main, il la range et se tait', () => {
    const { world: w, robot: r, log } = play({ chars: bodies(), init: q => { q.player.bag[0] = 'balle'; } }); r.wait(.5); const sonne = () => log.filter(l => l === 'bell').length; b(r); expect(sonne()).toBe(1); r.wait(4);
    r.tap('slot1'); r.wait(.4); expect(w.hand.item).toBe('balle'); b(r); r.wait(.5); expect(w.hand.item).toBeNull(); expect(w.player.bag).toContain('balle'); expect(sonne()).toBe(1);
  });
  it('un souvenir qui commence ne s\'arrête pas du bouton qui vient de sonner ; Échap, lui, en sort tout de suite', () => {
    const lance = () => { const p = play({ chars: bodies() }); p.robot.wait(.5); p.world.playEcho({ id: 'e', at: { x: 0, y: 0 }, r: 1, *play() { yield 9; } }); p.robot.until(() => p.world.inEcho, 3); return p; };
    const x = lance(); x.robot.wait(.6); b(x.robot); expect(x.world.inEcho).toBe(true); x.robot.wait(1.4); b(x.robot); x.robot.wait(1.5); expect(x.world.inEcho).toBe(false);
    const y = lance(); y.robot.wait(.6); y.robot.tap('cancel'); y.robot.wait(1.5); expect(y.world.inEcho).toBe(false);
  });
});

describe('le sac et le carnet, un seul menu', () => {
  const menu = (vu: string[] = []) => {
    const { world: w } = play(nu), i = createInput(); let gardes = 0; const sons = quietAudio(), o = loadOptions(), j = new Journal(i, sons, () => {}), d = new DeuxPages(i, sons, o, j, new Besace(i, sons, o, () => { gardes++; })); for (const q of vu) j.known.add(sketchId(q)!);
    const pas = (n = 1) => { let f = false; for (let k = 0; k < n; k++) { i.update(); f = d.update(1 / 60, w) || f; } return f; }, tape = (a: Parameters<typeof i.inject>[0]) => { i.inject(a, true); const f = pas(2); i.inject(a, false); return pas(30) || f; };
    const clic = (x: number, y: number) => { i.update(); Object.assign(i.pointer, { x, y, click: true, moved: true }); d.update(1 / 60, w); Object.assign(i.pointer, { click: false }); pas(30); }; return { w, i, d, pas, tape, clic, gardes: () => gardes };
  };
  it('une page neuve l\'ouvre au carnet ; sinon, sur la dernière regardée', () => {
    const m = menu(['chien']); m.d.show(['chien', 'echelle']); expect(m.d.page).toBe('carnet'); m.pas(600); m.tape('pageL'); expect(m.d.page).toBe('sac'); m.d.close(); m.pas(40); const n = menu(['chien']); n.d.show(['chien']); expect(n.d.page).toBe('sac'); n.pas(40); n.tape('pageR'); expect(n.d.page).toBe('carnet'); n.pas(60); n.d.close(); n.pas(40); n.d.show(['chien']); expect(n.d.page).toBe('carnet');
  });
  it('au clavier et à la manette : sur un outil, l\'autre touche rapide les échange ; la clochette n\'en prend aucune', () => {
    const { w, d, pas, tape, gardes } = menu(['chien']); d.show(['chien'], 'sac'); pas(40); tape('quick2'); expect(paireDe(w.flags)).toEqual(['helmet', 'lantern']); expect(gardes()).toBe(1); tape('quick1'); expect(paireDe(w.flags)).toEqual(['lantern', 'helmet']);
    tape('right'); tape('quick1'); expect(paireDe(w.flags), 'la clochette a sa propre touche').toEqual(['lantern', 'helmet']); tape('right'); tape('quick1'); expect(paireDe(w.flags)).toEqual(['helmet', 'lantern']); expect(tape('journal')).toBe(true);
  });
  it('à la souris : on prend l\'outil, on le pose sur une touche ; un signet tourne la page', () => {
    const { w, d, pas, clic } = menu(['chien']); d.show(['chien'], 'sac'); pas(40); clic(206, 80); clic(116, 195); expect(paireDe(w.flags)).toEqual(['helmet', 'lantern']); clic(280, 8); expect(d.page).toBe('carnet'); pas(60); clic(200, 8); expect(d.page).toBe('sac');
  });
});

/** Un robot qui sait joue le lieu. Au moment de sortir, la lanterne n'est plus dans sa main : il ne doit pas passer. On la lui rend, et il passe. */
const PASSAGES = { puits: 'lavoir', lavoir: 'seuil', seuil: 'dehors', dehors: 'toits', arche: 'dortoir', coulisses: 'salle', dessous: 'grenier', grenier: 'atelier', atelier: 'porte', porte: 'route', route: 'attelage', attelage: 'fenetre', murs: 'foyer', foyer: 'fond' } as const;
describe('on ne continue pas sans la lampe', { timeout: 120_000 }, () => {
  for (const [lieu, apres] of Object.entries(PASSAGES)) it(lieu, () => {
    let t0 = -1, refus = 0, tourne = '', rappel = 0, fige = 0, libre = 0; const pos = { x: 0, y: 0 };
    const va = finit(lieu, [], undefined, {}, w => {
      const vrai = w.retient.bind(w), pas = w.step.bind(w);
      w.retient = s => { if (t0 < 0 && w.lantern.carried && w.player.hasLantern) { t0 = w.tick; Object.assign(pos, w.player.pos); Object.assign(w.lantern, { carried: false, pos: { x: w.player.pos.x + (s === 'e' ? -70 : 46), y: w.player.pos.y + 30, z: w.player.z } }); } const non = vrai(s); if (non) refus++; return non; };
      w.step = () => { pas(); if (t0 < 0 || w.lantern.carried) return; if (w.player.frozen) fige++; else libre++; if (w.rappel && !tourne) { rappel = w.rappel; tourne = w.player.facing; } if (w.tick - t0 > 60 * 5) { expect((w as unknown as { leaving: unknown }).leaving, 'parti sans elle').toBeNull(); w.lantern.carried = true; } };
    });
    expect(t0, 'le lieu demande').toBeGreaterThan(0); expect(refus).toBeGreaterThan(0); expect(rappel).toBe(1); expect(['e', 's', 'w']).toContain(tourne); expect(libre, 'la main nous est rendue').toBeGreaterThan(30); expect(va).toBe(apres);
  });
});
