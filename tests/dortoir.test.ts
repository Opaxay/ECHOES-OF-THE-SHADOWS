/** Le dortoir joué par de vraies entrées, dormeurs éveillables : les deux façons d'être pris, le joueur attentif, celui qui se dépêche, les erreurs, chaque reprise. */
import { describe, expect, it } from 'vitest';
import type { SaveData } from '../src/core/types';
import { MODELS } from '../src/art/models/index';
import { createInput } from '../src/input/input';
import dortoir from '../src/levels/dortoir';
import { createWorld } from '../src/world/index';
import { quietAudio } from '../src/world/quiet';
import { Robot } from '../src/world/robot';
import { singe } from '../tools/singe';
import { dormeur } from './dortoir.robot';

function start(point = 'start', flags: Record<string, number> = {}, o?: Parameters<typeof dormeur>[3]) {
  const log: string[] = [], saves: SaveData[] = [], sorties: string[] = [], input = createInput(), w = createWorld({ audio: quietAudio(log), input, models: MODELS, onSave: d => { saves.push(d); }, onGoto: (l, c) => { sorties.push(`${l}:${c}`); } });
  w.enter(dortoir(), point, { bag: [], grace: 0, flags, journal: [], playSeconds: 0 }); let pris = 0, porte = false, eteint = false;
  const r = new Robot({ world: w, input, step: () => { input.update(); w.step(); const l = w.player.frozen && w.player.anim === 'snuffed'; if (l && !porte) pris++; porte = l; eteint ||= w.inSnuff; } }); r.wait(.3);
  return { w, r, log, saves, sorties, input, d: dormeur(r, w, input, o), pris: () => pris, eteint: () => eteint, debout: () => w.watchers.filter(v => v.standing && v.id !== 'sonneur' && (v.state !== 'dort' || v.anim === 'reveil_debout')).length };
}
type Partie = ReturnType<typeof start>;
/** il a sa cloche, et on lui a déjà montré ce que fait la cape */
const CLOCHE = { dortoir_cloche: 1, dortoir_cape: 1 };
const reveille = ({ w, r, pris, eteint, saves }: Partie) => { expect(r.until(() => w.player.anim === 'lit_dort', 30)).toBe(true); expect(pris()).toBe(1); expect(eteint()).toBe(false); expect(w.player.hasLantern).toBe(false); expect(w.checkpointId).toBe('reveil'); expect(saves.at(-1)?.checkpoint).toBe('reveil'); };

describe('le dortoir', { timeout: 120_000 }, () => {
  it('la rampe : il salue, et on vient le chercher', () => {
    const p = start(), { w, r } = p; r.walkTo(640, 212); for (let i = 0; i < 2; i++) { r.press('raise', true); r.wait(.45); r.press('raise', false); r.wait(.4); } expect(w.watchers[0]!.state).toBe('script'); reveille(p);
  });
  it('la rampe : il passe sans saluer', () => { const p = start(), { r, w } = p; r.walkTo(850, 240); r.walkTo(930, 245, { near: 4, seconds: 9 }); expect(w.player.frozen).toBe(false); r.walkTo(1000, 236, { seconds: 6 }); reveille(p); });
  it('la rampe : il le touche, ou il attend', () => { const p = start(); p.r.walkTo(884, 224, { near: 2, seconds: 9 }); reveille(p); const q = start(); q.r.wait(70); reveille(q); });

  it('attentif, il passe du premier coup, de la rampe à l\'arche', () => {
    for (const o of [{}, { reflexe: .55, audace: 1.25 }, { reflexe: .2, audace: 1.6, court: true }]) {
      const p = start('reveil', {}, o), { w, r, d, sorties, pris } = p; r.wait(3); d.lever(); expect(w.player.hasHelmet).toBe(true); expect(w.player.helmet).toBe(false); expect(d.nef()).toBe(true); expect(d.porte()).toBe(true); expect(d.passer()).toBe(true); d.vestiaire();
      expect(sorties).toEqual(['fonderie:start']); expect(pris()).toBe(0); expect(w.checkpointId).toBe('vestiaire');
    }
  });
  it('sous la cloche tout du long, c\'est le même chemin', () => { const { w, r, d, sorties, pris } = start('seuil', CLOCHE); expect(r.helmet(true)).toBe(true); expect(d.nef() && d.porte() && d.passer()).toBe(true); expect(w.player.helmet).toBe(true); d.vestiaire(); expect(sorties.length).toBe(1); expect(pris()).toBe(0); });
  it('qui se dépêche est repris, bordé, et n\'avance pas', () => {
    for (const allure of ['marche', 'court', 'voile']) {
      const { w, r, pris } = start('seuil', CLOCHE); if (allure === 'court') r.press('sprint', true); let nord = 1600; for (let i = 0; i < 24; i++) { r.walkTo(240, 330, { near: 5, seconds: 2, veiled: allure === 'voile' }); if (!w.player.frozen) nord = Math.min(nord, w.player.pos.y); }
      expect(pris(), allure).toBeGreaterThanOrEqual(1); expect(nord, allure).toBeGreaterThan(600); expect(w.player.hasHelmet).toBe(true);
    }
  });
  it('sans la cloche, on ne sort pas de la chambre', () => { const { w, r, pris } = start('reveil'); r.wait(24); r.walkTo(290, 1440, { seconds: 24 }); r.wait(6); expect(pris()).toBe(1); expect(r.until(() => !w.player.frozen, 30)).toBe(true); expect(w.player.hasHelmet).toBe(true); expect(w.objects.length).toBe(0); expect(w.hotspots.find(h => h.id === 'casque')!.enabled).toBe(false); });
  it('un faux pas se pardonne à qui se fige', () => { const { w, r, d, pris, debout } = start('jour', CLOCHE); d.aller(240, 1205); r.until(() => !w.watchers.some(v => v.anim === 'salue'), 3); r.walkTo(240, 1150, { near: 2, seconds: .9 }); expect(debout()).toBeGreaterThan(0); expect(r.until(() => debout() === 0, 16)).toBe(true); expect(pris()).toBe(0); });

  it('la porte : à contretemps elle retombe, et quel que soit le rythme aucun appui ne se perd', () => {
    const { w, r, d, debout, pris } = start('porte', CLOCHE); d.coup(); r.wait(2.4); r.use('porte'); r.wait(1); expect(w.flags.dortoir_porte).toBeUndefined(); expect(debout()).toBeGreaterThan(0); expect(pris()).toBe(0);
    for (let gap = 14; gap <= 40; gap += 2) { const q = start('porte', CLOCHE); q.d.coup(); expect(q.r.use('porte')).toBe(true); const n = () => q.log.filter(s => s === 'bronze_push').length; q.r.step(gap - 3); q.r.tap('use'); q.r.wait(2.2); expect(n(), `${gap}`).toBe(2); expect(q.debout(), `${gap}`).toBe(0); }
  });
  it('un geste fait trop tôt, au lit, fait lever dès qu\'on le peut', () => { for (const s of [2.4, 3.5, 5]) { const { w, r } = start('reveil'); r.wait(s); r.tap('use'); expect(r.until(() => !w.player.frozen, 15), `${s}`).toBe(true); } });
  it('le vestiaire : sans cloche ils s\'éveillent, trop tôt ils remuent, au bon moment ils dorment', () => {
    const a = start('vestiaire'); a.r.wait(30); expect(a.debout()).toBeGreaterThan(0);
    const b = start('vestiaire'); b.r.wait(5); b.r.ring(); b.r.wait(1.4); expect(b.debout()).toBe(0); b.r.ring(); b.r.wait(.6); expect(b.w.watchers.every(v => v.anim === 'salue' || v.id === 'portier')).toBe(true);
    b.r.wait(2); b.r.ring(); b.r.wait(1); expect(b.debout()).toBeGreaterThan(0);
    // repris là, on se réveille de l'autre côté ; la porte est restée ouverte et l'heure a repris
    const c = start('vestiaire'); for (let i = 0; i < 12 && !c.pris(); i++) c.r.walkTo(736, 500, { seconds: 1 }); expect(c.pris()).toBe(1); expect(c.r.until(() => !c.w.player.frozen, 30)).toBe(true); expect(c.w.player.pos.x).toBeLessThan(480); expect(c.w.flags.dortoir_porte).toBe(1); expect(c.d.nef() && c.d.passer()).toBe(true);
  });

  // ───── ce qui a perdu le premier joueur ─────
  it('ce qu\'il prend, il le regarde ; et le lieu rend tout', () => {
    const { w, r, log } = start('reveil'); r.wait(3); r.tap('use'); r.until(() => !w.player.frozen, 15); const n = w.extraSprites.length, l = w.lights.length; r.use('casque'); let vu = 0; r.until(() => { if (w.extraSprites.length > n) vu++; return !w.player.frozen; }, 8);
    expect(vu / 60).toBeGreaterThan(1.5); expect(w.extraSprites.length).toBe(n); expect(w.lights.length).toBe(l); expect(log.some(q => q.includes('bell'))).toBe(true); expect(w.player.anim).toBeNull(); expect(w.player.hasHelmet).toBe(true); expect(w.player.helmet).toBe(false);
  });
  it('l\'arche : jamais tête nue, toujours sous la cloche, et personne ne s\'éveille tant qu\'il est devant', () => {
    const nu = start('vestiaire', CLOCHE); nu.w.hero.teleport({ x: 736, y: 552 }); for (let i = 0; i < 14; i++) nu.r.walkTo(736 + (i % 3 - 1) * 24, 460, { near: 2, seconds: 2 }); expect(nu.sorties).toEqual([]); expect(nu.pris()).toBe(0); expect(nu.w.flags.dortoir_tete).toBeUndefined();
    expect(nu.r.helmet(true)).toBe(true); nu.r.walkTo(736, 506, { near: 3, seconds: 3 }); expect(nu.r.until(() => nu.w.flags.dortoir_tete === 1, 16)).toBe(true); nu.r.helmet(false); nu.r.walkTo(736, 470, { near: 2, seconds: 4 }); nu.r.wait(1.5); expect(nu.sorties).toEqual(['fonderie:start']); expect(nu.pris()).toBe(0);
    const la = start('vestiaire', CLOCHE); la.w.hero.teleport({ x: 736, y: 552 }); la.r.helmet(true); la.r.walkTo(736, 506, { near: 3, seconds: 3 }); expect(la.r.until(() => la.w.flags.dortoir_tete === 1, 6)).toBe(true);
  });
  it('la cape se montre une fois, dès la sortie de la chambre', () => {
    const { w, r, pris } = start('casque', { dortoir_cloche: 1 }); r.wait(1); r.until(() => !w.player.frozen, 20); for (let i = 0; i < 40 && !w.flags.dortoir_cape; i++) r.walkTo(280, 1462, { near: 3, seconds: .2 }); expect(r.until(() => w.player.anim === 'veiled', 12)).toBe(true); expect(r.until(() => !w.player.frozen, 12)).toBe(true); expect(w.flags.dortoir_cape).toBe(1); expect(w.player.anim).toBeNull(); expect(pris()).toBe(0);
    r.wait(8); expect(w.watchers.filter(v => v.standing).every(v => v.state === 'dort')).toBe(true);
  });
  it('voilé et immobile, personne ne nous trouve ; un pas sous sa main, et il nous tient', () => {
    for (const bouge of [false, true]) {
      const { w, r, d, pris } = start('jour', CLOCHE); d.coup(); r.until(() => !w.watchers.some(v => v.anim === 'salue'), 6); r.press('veil', true); r.wait(.5); const v = w.watchers.filter(q => q.standing).sort((a, b) => Math.hypot(a.pos.x - w.player.pos.x, a.pos.y - w.player.pos.y) - Math.hypot(b.pos.x - w.player.pos.x, b.pos.y - w.player.pos.y))[0]!;
      v.pos = { x: w.player.pos.x + 70, y: w.player.pos.y }; v.state = 'ronde'; v.hearing = 380; w.noise(w.player.pos, 120); expect(r.until(() => v.anim === 'penche_ecoute', 6)).toBe(true); r.wait(1.8); if (bouge) r.walkTo(w.player.pos.x - 40, w.player.pos.y, { veiled: true, seconds: 1 }); r.wait(bouge ? 3 : 12);
      expect(pris(), `${bouge}`).toBe(bouge ? 1 : 0); if (!bouge) expect(v.state).toBe('dort');
    }
    // au vestiaire, celui qui se lève vient droit sur l'entrée : c'est là qu'il se voilait, et qu'il était pris
    const p = start('vestiaire', CLOCHE); p.r.press('veil', true); p.r.wait(60); expect(p.pris()).toBe(0);
  });
  it('la porte : tenir continue de pousser, et marcher contre elle ne réveille personne', () => {
    for (const avant of [0, 1.3, 3.1]) { const { w, r, d, pris } = start('porte', CLOCHE); d.coup(); r.wait(avant); r.walkTo(382, 196, { near: 3, seconds: 2 }); d.coup(); r.use('porte'); r.press('use', true); expect(r.until(() => w.flags.dortoir_porte === 1, 14), `${avant}`).toBe(true); expect(pris()).toBe(0); r.press('use', false); }
    const { w, r, d, log, input, debout } = start('porte', CLOCHE); r.wait(3); input.injectMove({ x: 0, y: -1 }); r.wait(6); expect(w.player.anim).toBe('push_rotate'); expect(log.filter(q => q === 'gate').length).toBe(1); expect(debout()).toBe(0);
    // et l'appui donné en s'appuyant compte comme un autre
    d.coup(); r.tap('use'); r.wait(.6); expect(log.filter(q => q === 'bronze_push').length).toBe(1); r.wait(2); expect(w.player.anim).toBe('push_rotate'); input.injectMove({ x: 0, y: 0 }); r.wait(.2); expect(w.player.anim).toBeNull(); expect(w.flags.dortoir_porte).toBeUndefined();
  });
  it('le vieux bronze et les bouts de chaîne répondent, sans éveiller personne', () => {
    const { w, r, log, debout, pris } = start('poele', CLOCHE); r.wait(2); for (const [id, x, y, son] of [['poele', 240, 966, 'bell_cracked'], ['chaine0', 47, 860, 'chain'], ['chaine1', 431, 676, 'chain']] as const) { w.hero.teleport({ x, y }); r.wait(.4); const n = log.filter(q => q === son).length; expect(r.use(id), id).toBe(true); r.wait(1); expect(log.filter(q => q === son).length, id).toBe(n + 1); expect(w.player.frozen, id).toBe(false); }
    w.hero.teleport({ x: 240, y: 990 }); r.wait(.5); const n = log.filter(q => q === 'bell_cracked').length; r.ring(); r.wait(1.2); expect(log.filter(q => q === 'bell_cracked').length).toBe(n + 1); expect(debout()).toBe(0); expect(pris()).toBe(0);
  });
  it('au vestiaire, on voit l\'heure manquer avant que rien ne remue', () => {
    const { w, r } = start('vestiaire', CLOCHE); r.wait(5); const q = () => w.watchers.filter(v => v.id !== 'portier' && v.anim === 'salue').length; expect(r.until(() => q() === 0, 4)).toBe(true); expect(r.until(() => q() > 8, 4)).toBe(true); expect(w.time).toBeLessThan(9); expect(r.until(() => q() === 0, 3)).toBe(true);
  });

  it('le souvenir : entier ou quitté en route, il rend tout', () => {
    for (const s of [2, 12, 26, 34, null]) {
      const { w, r, d, log } = start('reveil'); d.lever(); r.wait(12); r.ring(); expect(r.until(() => w.inEcho, 2)).toBe(true); const n = w.extraSprites.length; if (s) { r.wait(s); r.tap('cancel'); } expect(r.until(() => !w.inEcho, 70), `${s}`).toBe(true); r.wait(3);
      expect([...w.puppets.keys()].filter(k => k.startsWith('voeu'))).toEqual([]); expect(w.extraSprites.length).toBe(n); expect(w.camera.focus).toBeNull(); expect(log.filter(l => l.startsWith('music:')).at(-1)).toBe('music:dortoir'); expect(w.player.frozen).toBe(false); expect(d.aller(290, 1436)).toBe(true);
    }
  });
  it('tout un rang s\'éveille : un seul glas à la fois', () => {
    const { w, r, log } = start('jour', CLOCHE), glas: number[] = []; let n = 0; r.press('sprint', true);
    while (w.time < 25) { r.walkTo(240, 330, { near: 5, seconds: .05 }); const m = log.filter(l => l.includes('watcher_toll')).length; for (; n < m; n++) glas.push(w.time); }
    expect(glas.length).toBeGreaterThan(3); expect(Math.min(...glas.slice(1).map((q, i) => q - glas[i]!))).toBeGreaterThan(1);
  });
  it('chaque reprise mène à la fin', () => {
    for (const point of ['casque', 'seuil', 'jour', 'poele', 'gamelles', 'parvis', 'vestiaire']) {
      const { w, d, sorties, pris } = start(point, point === 'vestiaire' ? { ...CLOCHE, dortoir_porte: 1 } : CLOCHE); expect(w.player.hasHelmet && !w.player.hasLantern && w.lantern.carried, point).toBe(true); if (point !== 'vestiaire') expect(d.nef() && d.porte() && d.passer(), point).toBe(true); d.vestiaire(); expect(sorties, point).toEqual(['fonderie:start']); expect(pris(), point).toBe(0);
    }
  });
  it('une minute de n\'importe quoi, de chaque reprise', () => {
    for (const point of ['start', 'reveil', 'jour', 'parvis', 'vestiaire']) { const { trouve } = singe('dortoir', 5, 1, { version: 1, level: 'dortoir', checkpoint: point, bag: [], grace: 0, flags: {}, journal: [], playSeconds: 0 }); expect([...trouve].map(([genre, v]) => `${genre} (${v.quand})`), point).toEqual([]); }
  });
});
