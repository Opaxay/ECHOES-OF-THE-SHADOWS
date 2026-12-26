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
  const log: string[] = [], saves: SaveData[] = [], sorties: string[] = [], conseils = new Set<string>(), input = createInput(), w = createWorld({ onHint: id => { conseils.add(id); }, audio: quietAudio(log), input, models: MODELS, neuf: () => dortoir(), onSave: d => { saves.push(d); }, onGoto: (l, c) => { sorties.push(`${l}:${c}`); } });
  w.enter(dortoir(), point, { bag: [], grace: 0, flags, journal: [], playSeconds: 0 }); let pris = 0, dessus = false, eteint = false;
  const r = new Robot({ world: w, input, step: () => { input.update(); w.step(); const l = w.watchers.some(v => v.anim === 'avale'); if (l && !dessus) pris++; dessus = l; eteint ||= w.inSnuff && !w.revenu; } }); r.wait(.3);
  return { w, r, log, saves, sorties, conseils, input, d: dormeur(r, w, input, o), pris: () => pris, eteint: () => eteint, debout: () => w.watchers.filter(v => v.standing && v.id !== 'sonneur' && (v.state !== 'dort' || v.anim === 'reveil_debout')).length };
}
type Partie = ReturnType<typeof start>;
/** il a sa cloche, et on lui a déjà montré ce que fait la cape */
const CLOCHE = { dortoir_cloche: 1, vu_cape: 1 };
/** Elle n'est qu'à un endroit : au sol, à portée, pas sur lui. */
const auSol = ({ w }: Pick<Partie, 'w'>) => { const o = w.objects.filter(q => q.model === 'cloche_petite'), h = w.hotspots.find(q => q.id === 'casque')!; expect(o.length).toBe(1); expect(w.player.hasHelmet || w.player.helmet).toBe(false); expect(h.enabled).toBe(true); const d = Math.hypot(o[0]!.pos.x - w.player.pos.x, o[0]!.pos.y - w.player.pos.y); expect(d).toBeGreaterThan(10); expect(d).toBeLessThan(60); };
/** Un geste, sans la longue scène : elle est à lui, et plus par terre. */
const reprendre = ({ w, r }: Pick<Partie, 'w' | 'r'>) => { const t = w.time; expect(r.use('casque')).toBe(true); expect(r.until(() => !w.player.frozen && w.player.hasHelmet, 4)).toBe(true); expect(w.time - t).toBeLessThan(2.5); expect(w.objects.some(q => q.model === 'cloche_petite')).toBe(false); };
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
  it('qui se dépêche est repris, et recommence la salle', () => {
    for (const allure of ['marche', 'court', 'voile']) {
      const { w, r, pris, conseils } = start('seuil', CLOCHE); if (allure === 'court') r.press('sprint', true); let nord = 1600; for (let i = 0; i < 24; i++) { if (!w.player.hasHelmet && !w.player.frozen) r.use('casque'); r.walkTo(240, 330, { near: 5, seconds: 2, veiled: allure === 'voile' }); if (!w.player.frozen) nord = Math.min(nord, w.player.pos.y); }
      expect(pris(), allure).toBeGreaterThanOrEqual(1); expect(nord, allure).toBeGreaterThan(600); expect(conseils.has('sprint'), 'près d\'un géant, on ne souffle pas de courir').toBe(false);
    }
  });
  it('sans la cloche, on ne sort pas de la chambre : il se retourne vers elle, et personne ne le punit', () => {
    const { w, r, pris, log } = start('reveil'); r.wait(24); let nord = 1600; r.until(() => { nord = Math.min(nord, w.player.pos.y); return false; }, .1); for (let i = 0; i < 12; i++) { r.walkTo(290, 1440, { seconds: 2 }); if (!w.player.frozen) nord = Math.min(nord, w.player.pos.y); }
    expect(pris()).toBe(0); expect(nord).toBeGreaterThan(1455); expect(log).toContain('bell'); expect(w.player.hasHelmet).toBe(false); r.until(() => !w.player.frozen, 4); r.walkTo(150, 1500); expect(r.use('casque')).toBe(true); expect(r.until(() => !w.player.frozen, 8)).toBe(true); expect(w.player.hasHelmet).toBe(true); r.walkTo(222, 1520); r.walkTo(290, 1440, { seconds: 6 }); r.until(() => !w.player.frozen, 20); r.walkTo(290, 1440, { seconds: 3 }); expect(w.player.pos.y).toBeLessThan(1470);
  });
  it('un faux pas se pardonne à qui se fige', () => { const { w, r, d, pris, debout } = start('jour', CLOCHE); d.aller(240, 1205); r.until(() => !w.watchers.some(v => v.anim === 'salue'), 3); r.walkTo(240, 1150, { near: 2, seconds: .9 }); expect(debout()).toBeGreaterThan(0); expect(r.until(() => debout() === 0, 16)).toBe(true); expect(pris()).toBe(0); });

  it('la porte : à contretemps il reste contre elle, et elle cède à l\'heure ; personne ne s\'éveille', () => {
    const { w, r, d, log, input, debout, pris } = start('porte', CLOCHE), n = () => log.filter(s => s === 'bronze_push').length; d.coup(); r.wait(2.4); r.use('porte'); r.wait(1); expect(n()).toBe(0); expect(w.player.anim).toBe('push_rotate'); expect(debout()).toBe(0);
    d.coup(); r.wait(.4); expect(n()).toBe(1); expect(r.until(() => !w.player.frozen, 3)).toBe(true); expect(w.flags.dortoir_porte).toBeUndefined(); expect(pris()).toBe(0);
    // un pas de côté, et il la lâche ; un deuxième appui gronde encore
    r.until(() => !w.watchers.some(v => v.anim === 'salue'), 3); r.wait(.5); r.use('porte'); r.wait(1); const g = log.filter(s => s === 'gate').length; r.tap('use'); r.wait(1); expect(log.filter(s => s === 'gate').length).toBeGreaterThan(g); input.injectMove({ x: -1, y: 0 }); expect(r.until(() => !w.player.frozen, 1)).toBe(true); input.injectMove({ x: 0, y: 0 }); expect(n()).toBe(1); expect(debout()).toBe(0);
  });
  it('la porte : s\'acharner entre deux coups finit par éveiller quelqu\'un', () => { const { r, d, debout } = start('porte', CLOCHE); d.coup(); r.wait(2.1); r.use('porte'); for (let i = 0; i < 9; i++) { r.wait(.3); r.tap('use'); } r.wait(.6); expect(debout()).toBeGreaterThan(0); });
  it('la porte : quel que soit le rythme aucun appui ne se perd', () => {
    for (let gap = 14; gap <= 40; gap += 2) { const q = start('porte', CLOCHE); q.d.coup(); expect(q.r.use('porte')).toBe(true); const n = () => q.log.filter(s => s === 'bronze_push').length; q.r.step(gap - 3); q.r.tap('use'); q.r.wait(2.2); expect(n(), `${gap}`).toBe(2); expect(q.debout(), `${gap}`).toBe(0); }
  });
  it('un geste fait trop tôt, au lit, fait lever dès qu\'on le peut', () => { for (const s of [2.4, 3.5, 5]) { const { w, r } = start('reveil'); r.wait(s); r.tap('use'); expect(r.until(() => !w.player.frozen, 15), `${s}`).toBe(true); } });
  it('le vestiaire : une réponse par coup, toujours la même', () => {
    const dresses = (p: Partie) => p.w.watchers.filter(v => /^(reveil_debout|listen)$/.test(v.anim)).length, tetes = (p: Partie) => p.w.watchers.filter(v => /^v[oe]\d/.test(v.id) && v.anim === 'salue').length, coups = (p: Partie, l: readonly number[]) => { p.r.until(() => tetes(p) === 12, 4); return l.map(s => { p.r.wait(s); p.r.ring(); p.r.wait(.5); return [tetes(p), dresses(p)]; }); };
    // du trois quarts au quart de trop, tous s'inclinent ensemble ; avant, un seul se redresse, et le coup juste d'après les rendort tous
    for (const s of [3.7, 4.05, 5.4, 6.75, 7.4]) expect(coups(start('vestiaire', CLOCHE), [s, s]), `${s}`).toEqual([[12, 0], [12, 0]]);
    expect(coups(start('vestiaire', CLOCHE), [2.4, 2.4, 4.5])).toEqual([[0, 1], [0, 2], [12, 0]]);
    // ceux qu'un pas a redressés aussi, et même si l'on marche encore : jamais d'alerte après une bonne réponse
    const m = start('vestiaire', CLOCHE); coups(m, []); m.r.wait(3); m.r.walkTo(736, 700, { seconds: 1.2 }); expect(dresses(m)).toBeGreaterThan(0); m.input.injectMove({ x: 0, y: 1 }); m.r.ring(); m.r.wait(.4); expect(tetes(m)).toBe(12); m.input.injectMove({ x: 0, y: 0 }); const n = m.log.filter(q => q.startsWith('watcher_')).length; m.r.wait(3); expect(m.log.filter(q => q.startsWith('watcher_')).length).toBe(n); expect(m.pris()).toBe(0);
    // un coup dans le précédent se perd ; sonner sans compter ne mène nulle part
    const c = start('vestiaire', CLOCHE); coups(c, [5.4]); c.r.wait(.8); c.r.ring(); c.r.wait(.3); expect(dresses(c)).toBe(0); for (const s of [1.15, 1.8, 2.6, 3.2]) { const q = start('vestiaire', CLOCHE); for (let i = 0; i < 30 && !q.pris(); i++) { const t = q.w.time; q.r.ring(); q.r.walkTo(736, 506, { near: 3, seconds: Math.min(s, 1.6) }); q.r.wait(Math.max(0, t + s - q.w.time)); } expect(q.w.flags.dortoir_tete, `${s}`).toBeUndefined(); expect(q.pris(), `${s}`).toBeGreaterThan(0); }
  });
  it('le vestiaire : dans le silence ils se redressent un à un, puis l\'un vient ; un bon coup l\'arrête en chemin', () => {
    const p = start('vestiaire'), leves: number[] = []; let n = 0; p.r.until(() => { if (p.debout() > n) { n = p.debout(); leves.push(p.w.time); } return p.log.includes('watcher_alert'); }, 30); expect(leves.length).toBeGreaterThanOrEqual(3); expect(Math.min(...leves.slice(1).map((q, i) => q - leves[i]!))).toBeGreaterThan(1.5); expect(p.w.time).toBeGreaterThan(12);
    p.r.wait(1.4); p.r.ring(); p.r.wait(6); expect(p.pris()).toBe(0); expect(p.debout()).toBe(0); expect(p.w.watchers.every(v => Math.hypot(v.pos.x - v.path[0]!.x, v.pos.y - v.path[0]!.y) < 3)).toBe(true);
  });
  it('repris au vestiaire, on en repart de l\'entrée, la salle dort, et la cloche est par terre à côté de lui', () => {
    const { w, r, pris, debout, d, sorties } = start('vestiaire', CLOCHE), durees: number[] = []; for (let i = 0; i < 3; i++) { expect(r.until(() => pris() > i, 60)).toBe(true); const t = w.time; expect(r.until(() => w.revenu && !w.player.frozen && !w.watchers.some(v => v.anim === 'avale'), 12)).toBe(true); durees.push(w.time - t); expect(w.player.pos.y).toBeGreaterThan(850); expect(debout()).toBe(0); expect(w.checkpointId).toBe('vestiaire'); auSol({ w }); }
    expect(Math.max(...durees.slice(1))).toBeLessThan(6); reprendre({ w, r }); d.vestiaire(); expect(sorties).toEqual(['fonderie:start']);
  });
  it('un joueur maladroit, à un quart près, passe au premier ou au deuxième essai', () => {
    for (let g = 1; g <= 8; g++) { let s = g * 7919; const p = start('vestiaire', CLOCHE, { reflexe: .5, audace: 1.3 }), { d, sorties, pris, w } = p; d.vestiaire(5.4, .25, () => (s = (s * 48271) % 2147483647) / 2147483647); expect(sorties, `${g}`).toEqual(['fonderie:start']); expect(pris(), `${g}`).toBeLessThanOrEqual(1); expect(w.time, `${g}`).toBeLessThan(120); }
  });
  it('repris dans la nef, il se réveille au petit lit, libre en quelques secondes ; la cloche est au pied, et il ne la regarde plus longuement', () => {
    const { w, r, d, pris } = start('reveil'); d.lever(); expect(w.flags.vu_cloche).toBe(1); r.walkTo(222, 1520); r.walkTo(290, 1436);
    for (let i = 0; i < 2; i++) { r.press('sprint', true); for (let k = 0; k < 60 && pris() <= i; k++) r.walkTo(240, 330, { near: 5, seconds: 1 }); r.press('sprint', false); expect(pris()).toBe(i + 1); const a = w.time; expect(r.until(() => w.player.anim === 'lit_dort', 5)).toBe(true); expect(r.until(() => !w.player.frozen, 5)).toBe(true); expect(w.time - a).toBeLessThan(6); expect(w.checkpointId).toBe('reveil'); auSol({ w }); expect(w.flags.dortoir_cloche).toBeUndefined(); reprendre({ w, r }); r.walkTo(222, 1520); r.walkTo(290, 1436); }
  });
  it('chaque appui répond : la lampe pressée trop tôt attend, la clochette tinte même tenue', () => {
    const { w, r, log } = start('vestiaire', CLOCHE), n = () => log.filter(q => q === 'bell').length; r.wait(1); w.player.frozen = true; r.wait(.3); r.tap('lantern'); r.wait(.2); expect(w.player.helmet).toBe(false); w.player.frozen = false; r.wait(.2); expect(w.player.helmet).toBe(true);
    const a = n(); w.player.frozen = true; r.tap('bell'); r.wait(.1); expect(n()).toBe(a + 1); w.player.frozen = false; r.wait(1.5); r.ring(); r.wait(.3); const b = n(); r.tap('bell'); r.wait(.1); expect(n()).toBe(b + 1);
  });

  // ───── ce qui a perdu le premier joueur ─────
  it('ce qu\'il prend, il le regarde ; et le lieu rend tout', () => {
    const { w, r, log } = start('reveil'); r.wait(3); r.tap('use'); r.until(() => !w.player.frozen, 15); const n = w.extraSprites.length, l = w.lights.length; r.use('casque'); let vu = 0; r.until(() => { if (w.extraSprites.length > n) vu++; return !w.player.frozen; }, 8);
    expect(vu / 60).toBeGreaterThan(1.5); expect(w.extraSprites.length).toBe(n); expect(w.lights.length).toBe(l - 1); /* sa lueur au sol part avec elle */ expect(log.some(q => q.includes('bell'))).toBe(true); expect(w.player.anim).toBeNull(); expect(w.player.hasHelmet).toBe(true); expect(w.player.helmet).toBe(false);
  });
  it('l\'arche : jamais tête nue, toujours sous la cloche, et personne ne s\'éveille tant qu\'il est devant', () => {
    const nu = start('vestiaire', CLOCHE); nu.w.hero.teleport({ x: 736, y: 552 }); for (let i = 0; i < 14; i++) nu.r.walkTo(736 + (i % 3 - 1) * 24, 460, { near: 2, seconds: 2 }); expect(nu.sorties).toEqual([]); expect(nu.pris()).toBe(0); expect(nu.w.flags.dortoir_tete).toBeUndefined();
    expect(nu.r.helmet(true)).toBe(true); nu.r.walkTo(736, 506, { near: 3, seconds: 3 }); expect(nu.r.until(() => nu.w.flags.dortoir_tete === 1, 16)).toBe(true); nu.r.helmet(false); nu.r.walkTo(736, 470, { near: 2, seconds: 4 }); nu.r.wait(1.5); expect(nu.sorties).toEqual(['fonderie:start']); expect(nu.pris()).toBe(0);
    const la = start('vestiaire', CLOCHE); la.w.hero.teleport({ x: 736, y: 552 }); la.r.helmet(true); la.r.walkTo(736, 506, { near: 3, seconds: 3 }); expect(la.r.until(() => la.w.flags.dortoir_tete === 1, 6)).toBe(true);
  });
  it('la cape se montre une fois, dès la sortie de la chambre', () => {
    const { w, r, pris } = start('casque', { dortoir_cloche: 1 }); r.wait(1); r.until(() => !w.player.frozen, 20); for (let i = 0; i < 40 && !w.flags.vu_cape; i++) r.walkTo(280, 1462, { near: 3, seconds: .2 }); expect(r.until(() => w.player.anim === 'veiled', 12)).toBe(true); expect(r.until(() => !w.player.frozen, 12)).toBe(true); expect(w.flags.vu_cape).toBe(1); expect(w.player.anim).toBeNull(); expect(pris()).toBe(0);
    r.wait(8); expect(w.watchers.filter(v => v.standing).every(v => v.state === 'dort')).toBe(true);
  });
  it('voilé et immobile, personne ne nous trouve ; un pas sous sa main, et il nous tient', () => {
    for (const bouge of [false, true]) {
      const { w, r, d, pris } = start('jour', CLOCHE); d.coup(); r.until(() => !w.watchers.some(v => v.anim === 'salue'), 6); r.press('veil', true); r.wait(.5); const v = w.watchers.filter(q => q.standing).sort((a, b) => Math.hypot(a.pos.x - w.player.pos.x, a.pos.y - w.player.pos.y) - Math.hypot(b.pos.x - w.player.pos.x, b.pos.y - w.player.pos.y))[0]!;
      v.pos = { x: w.player.pos.x + 70, y: w.player.pos.y }; v.state = 'ronde'; v.hearing = 380; w.noise(w.player.pos, 120); expect(r.until(() => v.anim === 'effleure', 6)).toBe(true); r.wait(1.8); if (bouge) r.walkTo(w.player.pos.x - 40, w.player.pos.y, { veiled: true, seconds: 1 }); r.wait(bouge ? 3 : 12);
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
    let n = 0, ecart = 99; // jusqu'à ce qu'on soit pris : après, la salle recommence
    for (const point of ['jour', 'rangs', 'poele', 'chaines']) { const { w, r, pris } = start(point, { ...CLOCHE, vu_cape: 1 }), glas: number[] = [], sfx = w.audio.sfx; w.audio.sfx = (id, o) => { if (id === 'watcher_toll' && !w.revenu) glas.push(w.time); return sfx.call(w.audio, id, o); }; r.press('sprint', true); while (w.time < 15 && !pris()) r.walkTo(240, 330, { near: 5, seconds: .05 }); n += glas.length; glas.slice(1).forEach((q, k) => { ecart = Math.min(ecart, q - glas[k]!); }); }
    expect(n).toBeGreaterThan(3); expect(ecart).toBeLessThan(99); expect(ecart).toBeGreaterThan(1);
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
