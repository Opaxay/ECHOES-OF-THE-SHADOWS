/** Le dortoir joué par de vraies entrées, dormeurs éveillables : les deux façons d'être pris, le lit vide, le joueur attentif, celui qui se dépêche, les erreurs, chaque reprise. */
import { describe, expect, it } from 'vitest';
import type { SaveData } from '../src/core/types';
import { MODELS } from '../src/art/models/index';
import { createInput } from '../src/input/input';
import { Cape } from '../src/levels/cape';
import dortoir from '../src/levels/dortoir';
import { couple, TRAVERSIN } from '../src/levels/dortoir.dessins';
import { DORTOIR } from '../src/levels/dortoir.room';
import { createWorld } from '../src/world/index';
import { quietAudio } from '../src/world/quiet';
import { Robot } from '../src/world/robot';
import { singe } from '../tools/singe';
import { dormeur } from './dortoir.robot';

function start(point = 'start', flags: Record<string, number> = {}, o?: Parameters<typeof dormeur>[3]) {
  const log: string[] = [], saves: SaveData[] = [], sorties: string[] = [], conseils = new Set<string>(), input = createInput(), w = createWorld({ onHint: id => { conseils.add(id); }, audio: quietAudio(log), input, models: MODELS, neuf: () => dortoir(), onSave: d => { saves.push(d); }, onGoto: (l, c) => { sorties.push(`${l}:${c}`); } });
  w.enter(dortoir(), point, { bag: [], grace: 0, flags, journal: [], playSeconds: 0 }); let pris = 0, dessus = false, eteint = false;
  const r = new Robot({ world: w, input, step: () => { input.update(); w.step(); const l = w.watchers.some(v => v.anim === 'avale'); if (l && !dessus) pris++; dessus = l; eteint ||= w.inSnuff && !w.revenu; } }); r.wait(.3);
  return { w, r, log, saves, sorties, conseils, input, d: dormeur(r, w, input, o), pris: () => pris, eteint: () => eteint, debout: () => w.watchers.filter(v => v.standing && v.id !== 'sonneur' && !v.anim.startsWith('chevet_') && (v.state !== 'dort' || v.anim === 'reveil_debout')).length };
}
type Partie = ReturnType<typeof start>;
/** il a sa cloche, et on lui a déjà montré ce que fait la cape */
const CLOCHE = { dortoir_cloche: 1, vu_cape: 1 };
/** Elle n'est qu'à un endroit : au sol, à portée, pas sur lui. */
const auSol = ({ w }: Pick<Partie, 'w'>) => { const o = w.objects.filter(q => q.model === 'cloche_petite'), h = w.hotspots.find(q => q.id === 'casque')!; expect(o.length).toBe(1); expect(w.player.hasHelmet || w.player.helmet).toBe(false); expect(h.enabled).toBe(true); const d = Math.hypot(o[0]!.pos.x - w.player.pos.x, o[0]!.pos.y - w.player.pos.y); expect(d).toBeGreaterThan(10); expect(d).toBeLessThan(60); };
/** Un geste, sans la longue scène : elle est à lui, et plus par terre. */
const reprendre = ({ w, r }: Pick<Partie, 'w' | 'r'>) => { const t = w.time; expect(r.use('casque')).toBe(true); expect(r.until(() => !w.player.frozen && w.player.hasHelmet, 4)).toBe(true); expect(w.time - t).toBeLessThan(2.5); expect(w.objects.some(q => q.model === 'cloche_petite')).toBe(false); };
/** Il passe le seuil pendant l'heure, et s'arrête net si on vient. */
const seuil = ({ w, r, d }: Pick<Partie, 'w' | 'r' | 'd'>) => { for (let i = 0; i < 10 && !w.player.frozen; i++) { d.coup(); for (let k = 0; k < 14 && !w.player.frozen; k++) r.walkTo(300, 1070, { near: 3, seconds: .1 }); } };
const reveille = ({ w, r, pris, eteint, saves, log }: Partie) => { expect(r.until(() => w.player.anim === 'lit_dort', 30)).toBe(true); expect(pris()).toBe(1); expect(eteint()).toBe(false); expect(w.player.hasLantern).toBe(false); expect(w.checkpointId).toBe('reveil'); expect(saves.at(-1)?.checkpoint).toBe('reveil'); /* on ne meurt pas : jamais le bruit de la mort */ expect(log).not.toContain('capture_ecrase'); expect(log).toContain('helm_on'); };

describe('le dortoir', { timeout: 120_000 }, () => {
  it('la rampe : il salue, et on vient le chercher', () => {
    const p = start(), { w, r } = p; r.walkTo(640, 212); for (let i = 0; i < 2; i++) { r.press('raise', true); r.wait(.45); r.press('raise', false); r.wait(.4); } expect(w.watchers[0]!.state).toBe('script'); reveille(p);
  });
  it('la rampe : il passe sans saluer', () => { const p = start(), { r, w } = p; r.walkTo(850, 240); r.walkTo(930, 245, { near: 4, seconds: 9 }); expect(w.player.frozen).toBe(false); r.walkTo(1000, 236, { seconds: 6 }); reveille(p); });
  it('la rampe : il le touche, ou il attend', () => { const p = start(); p.r.walkTo(884, 224, { near: 2, seconds: 9 }); reveille(p); const q = start(); q.r.wait(70); reveille(q); });

  it('attentif, il passe du premier coup, du petit lit à la forge', () => {
    for (const o of [{}, { reflexe: .55, audace: 1.25 }, { reflexe: .2, audace: 1.6, court: true }]) {
      const p = start('reveil', {}, o), { w, r, d, sorties, pris } = p; r.wait(3); d.lever(); expect(w.player.hasHelmet).toBe(true); expect(w.player.helmet).toBe(false); expect(d.chambre()).toBe(true); expect(w.player.hasHelmet).toBe(true); expect(d.nef()).toBe(true); expect(w.flags.dortoir_lit).toBe(2); expect(d.porte()).toBe(true); r.wait(1.5);
      expect(sorties).toEqual(['fonderie:start']); expect(pris()).toBe(0); expect(w.checkpointId).toBe('parvis');
    }
  });
  it('sous la cloche tout du long, c\'est le même chemin', () => { const { w, r, d, sorties, pris } = start('nef', CLOCHE); expect(r.helmet(true)).toBe(true); expect(d.nef()).toBe(true); expect(w.player.helmet).toBe(true); expect(d.porte()).toBe(true); r.wait(1.5); expect(sorties.length).toBe(1); expect(pris()).toBe(0); });
  it('qui se dépêche est repris, et recommence la salle', () => {
    for (const allure of ['marche', 'court', 'voile']) {
      const { w, r, pris, conseils } = start('nef', CLOCHE); if (allure === 'court') r.press('sprint', true); let nord = 1232; for (let i = 0; i < 24; i++) { if (!w.player.hasHelmet && !w.player.frozen) r.use('casque'); r.walkTo(240, 330, { near: 5, seconds: 2, veiled: allure === 'voile' }); if (!w.player.frozen) nord = Math.min(nord, w.player.pos.y); }
      expect(pris(), allure).toBeGreaterThanOrEqual(1); expect(nord, allure).toBeGreaterThan(330); expect(conseils.has('sprint'), 'près d\'un géant, on ne souffle pas de courir').toBe(false);
    }
  });
  it('sans la cloche, on ne sort pas de la chambre : il se retourne vers elle, et personne ne le punit', () => {
    const { w, r, d, pris, log } = start('reveil'); r.wait(24); let nord = 1232; for (let i = 0; i < 12; i++) { r.walkTo(300, 1060, { seconds: 2 }); if (!w.player.frozen) nord = Math.min(nord, w.player.pos.y); }
    expect(pris()).toBe(0); expect(nord).toBeGreaterThan(1078); expect(log).toContain('bell'); expect(w.player.hasHelmet).toBe(false); expect(w.flags.vu_vide).toBeUndefined(); r.until(() => !w.player.frozen, 4); d.clochette(); expect(w.player.hasHelmet).toBe(true); r.walkTo(214, 1150); r.walkTo(300, 1130); r.walkTo(300, 1070, { seconds: 4 }); expect(w.player.frozen).toBe(true); expect(w.watchers.find(v => v.id === 'oiseau')!.state).toBe('script');
  });
  it('le seuil tient aussi pendant un souvenir : on ne se retrouve pas dans la nef sans la cloche, sans se voir', () => {
    const { w, r, d, input } = start('reveil', { /* déjà vu : la première fois, il ne bouge pas du tout */ echo_voeu: 1 }); d.lever(); r.wait(12); r.ring(); expect(r.until(() => w.inEcho, 2)).toBe(true); r.wait(2); r.walkTo(322, 1112, { near: 4, seconds: 6 }); expect(w.inEcho).toBe(true);
    let haut = Infinity, vu = true; for (let n = 0; n < 20 * 60; n++) { input.injectMove({ x: 0, y: -1 }); r.step(1); haut = Math.min(haut, w.player.pos.y); const c = w.cameraPos, p = w.player.pos; vu &&= p.y - 40 > c.y && p.y < c.y + 270 && p.x > c.x && p.x < c.x + 480; }
    expect(vu).toBe(true); expect(haut).toBeGreaterThan(1060); expect(w.inEcho).toBe(false); expect(w.gravures.etat('voeu')).toBe('comblee');
  });
  it('un faux pas se pardonne à qui se fige', () => { const { w, r, d, pris, debout } = start('jour', CLOCHE); d.aller(240, 837); r.until(() => !w.watchers.some(v => v.anim === 'salue'), 3); r.walkTo(240, 782, { near: 2, seconds: .9 }); expect(debout()).toBeGreaterThan(0); expect(r.until(() => debout() === 0, 16)).toBe(true); expect(pris()).toBe(0); });

  it('la porte : une seule poussée, à n\'importe quelle heure, et personne ne s\'éveille', () => {
    for (const avant of [0, .9, 2.4, 4]) { const { w, r, d, log, debout, pris, sorties } = start('porte', CLOCHE); d.coup(); r.wait(avant); const y = w.player.pos.y; expect(r.use('porte')).toBe(true); expect(r.until(() => w.flags.dortoir_porte === 1, 4), `${avant}`).toBe(true); expect(w.player.pos.y).toBeLessThan(y); expect(log.filter(q => q === 'bronze_push').length).toBe(1); r.wait(1.5); expect(sorties).toEqual(['fonderie:start']); expect(debout()).toBe(0); expect(pris()).toBe(0); }
    // rester dehors, l'attendre, marcher contre elle : elle ne s'ouvre pas toute seule
    const q = start('porte', CLOCHE); q.input.injectMove({ x: 0, y: -1 }); q.r.wait(6); expect(q.w.flags.dortoir_porte).toBeUndefined(); expect(q.sorties).toEqual([]);
  });
  it('le lit vide : il le compte, l\'ombre reste, et il nous y remet ; ce n\'est pas une mort', () => {
    const { w, r, d, pris, saves } = start('casque', CLOCHE); r.wait(1); let vus = 0, suite = 0, tenue = 0, glas = 0; const pas = (f: () => boolean, s: number) => r.until(() => { const l = w.lights.find(q => q.id === 'glas'); if (l && l.intensity > 1.7) { suite += 1 / 60; if (l.pos.x < 140) tenue = Math.max(tenue, suite); } else suite = 0; if (l && !glas) vus++; glas = l ? 1 : 0; return f(); }, s);
    d.aller(214, 1130); seuil({ w, r, d }); expect(w.player.frozen).toBe(true); let t = w.time; expect(pas(() => w.player.anim === 'lit_reveil', 40)).toBe(true); expect(pas(() => !w.player.frozen, 6)).toBe(true);
    // l'homme d'à côté d'abord, puis le lit ; celui-là, au moins deux secondes et demie
    expect(vus).toBe(2); expect(tenue).toBeGreaterThan(2.5); expect(w.flags.vu_vide).toBe(1); expect(pris()).toBe(0); expect(w.revenu).toBe(false); expect(saves.every(q => (q.salle?.morts ?? 0) === 0)).toBe(true); auSol({ w }); expect(w.time - t).toBeLessThan(40); expect(w.lights.some(q => q.id === 'glas')).toBe(false);
    // la même chose encore : plus court, jamais moins de six secondes
    reprendre({ w, r }); vus = 0; for (let k = 0; k < 2; k++) { d.clochette(); d.aller(214, 1130); seuil({ w, r, d }); t = w.time; expect(pas(() => w.player.anim === 'lit_reveil', 20)).toBe(true); expect(r.until(() => !w.player.frozen, 6)).toBe(true); expect(w.time - t).toBeGreaterThan(6); expect(w.time - t).toBeLessThan(13); } expect(vus).toBe(0);
  });
  it('le lit rempli à moitié : il le défait, tout est par terre à portée, rien n\'est perdu', () => {
    for (const quoi of ['traversin', 'cloche'] as const) {
      const { w, r, d, pris, sorties } = start('casque', { ...CLOCHE, vu_vide: 1 }); if (quoi === 'traversin') { d.aller(230, 1168); d.aller(306, 1176); d.aller(372, 1172); d.coup(); expect(r.use('traversin')).toBe(true); r.until(() => !w.player.frozen, 4); expect(w.player.charge).toBe(true); d.aller(300, 1178); d.aller(200, 1172); d.aller(110, 1138); }
      expect(r.use('petit_lit')).toBe(true); r.until(() => !w.player.frozen, 4); expect(w.player.charge).toBeFalsy(); expect(w.player.hasHelmet).toBe(quoi === 'traversin'); d.aller(200, 1172); seuil({ w, r, d }); expect(w.player.frozen).toBe(true); expect(r.until(() => w.player.anim === 'lit_reveil', 40)).toBe(true); expect(r.until(() => !w.player.frozen, 6)).toBe(true);
      expect(w.flags.dortoir_lit).toBeUndefined(); auSol({ w }); expect(pris()).toBe(0); d.clochette(); if (quoi === 'traversin') { r.walkTo(150, 1160); expect(r.use('traversin')).toBe(true); r.until(() => !w.player.frozen, 4); expect(w.player.charge).toBe(true); r.use('petit_lit'); r.until(() => !w.player.frozen, 4); } expect(d.chambre(true)).toBe(true); expect(sorties).toEqual([]);
    }
  });
  it('sur l\'oreiller, elle n\'est plus sur lui : sa touche ne fait rien, la clochette et le souvenir marchent, et l\'heure la rend', () => {
    const { w, r, d, log } = start('veille', CLOCHE), v = w.watchers.find(q => q.id === 'oiseau')!; r.wait(1); expect(w.player.hasHelmet).toBe(false); expect(v.anim).toMatch(/^chevet_/); const o = () => w.objects.filter(q => q.model === 'cloche_petite'); expect(o().length).toBe(1); expect(o()[0]!.pos.y).toBeLessThan(1124); expect(w.hotspots.some(h => h.id === 'casque')).toBe(false);
    r.tap('lantern'); r.wait(.6); expect(w.player.helmet).toBe(false); expect(w.casque.k).toBe(0); const n = log.filter(q => q === 'bell').length; r.walkTo(150, 1140); expect(w.gravures.etat('voeu')).toBe('creuse'); r.ring(); r.wait(.2); expect(log.filter(q => q === 'bell').length).toBeGreaterThan(n);
    // le souvenir du mur, et sa gravure, sans elle
    expect(r.until(() => w.inEcho, 3)).toBe(true); expect(r.until(() => w.gravures.etat('voeu') === 'encre', 1.5)).toBe(true); r.wait(1.5); /* il est à genoux devant les ombres : il s'efface, et revient après */ expect(v.alpha).toBe(0); expect(r.until(() => !w.inEcho, 90)).toBe(true); r.wait(1); expect(v.alpha).toBe(1); expect(w.player.hasHelmet).toBe(false); expect(o().length).toBe(1); expect(w.player.frozen).toBe(false); expect(v.anim).toMatch(/^chevet_/);
    // hors de l'heure il la serre, et on n'y perd rien ; à l'heure sa main la quitte
    d.aller(88, 1140); r.until(() => v.anim === 'chevet_veille', 6); r.wait(.4); expect(r.use('oreiller')).toBe(true); expect(r.until(() => v.anim === 'chevet_serre', 2)).toBe(true); r.until(() => !w.player.frozen, 4); expect(w.player.hasHelmet).toBe(false); expect(o().length).toBe(1);
    // et sans elle on ne passe pas le seuil
    d.aller(200, 1172); for (let i = 0; i < 5; i++) d.aller(300, 1070); expect(w.player.pos.y).toBeGreaterThan(1078); d.aller(200, 1172); expect(d.chambre()).toBe(true); expect(w.player.hasHelmet).toBe(true); expect(o().length).toBe(0); r.tap('lantern'); r.wait(1); expect(w.player.helmet).toBe(true);
  });
  it('un bruit dans la chambre réveille le voisin, et c\'est l\'autre qui vient nous recoucher', () => {
    const { w, r, pris } = start('casque', { ...CLOCHE, vu_vide: 1 }); r.wait(1); r.until(() => w.watchers.some(v => v.anim === 'salue'), 8); r.until(() => !w.watchers.some(v => v.anim === 'salue'), 4); for (let i = 0; i < 8 && !w.player.frozen; i++) r.walkTo(i % 2 ? 330 : 370, 1172, { near: 4, seconds: 1 });
    // sa petite cloche est dans sa main, du côté du géant ; quand le doigt vient, une seule des deux est dessinée
    let vue = 0; expect(r.until(() => { const v = w.watchers.find(q => q.id === 'oiseau')!; if (v.anim === 'effleure' && v.animTime > 1.2 && v.animTime < 2) { vue++; expect(w.player.montree).toBe(true); expect(w.player.facing).toBe(v.pos.x < w.player.pos.x ? 's' : 'n'); } return w.player.anim === 'lit_reveil'; }, 20)).toBe(true); expect(vue).toBeGreaterThan(20); expect(w.player.montree).toBe(false); expect(pris()).toBe(0); expect(w.watchers.find(v => v.id === 'voisin')!.state).toBe('dort');
  });
  it('un point d\'une partie d\'avant mène quelque part', () => { for (const [point, flags, y] of [['vestiaire', CLOCHE, 1062], ['gamelles', CLOCHE, 1062], ['arche', { ...CLOCHE, dortoir_tete: 1 }, 1062], ['nulle_part', {}, 208]] as const) { const { w, r } = start(point, flags); r.wait(1); expect(w.player.frozen, point).toBe(false); expect(Math.abs(w.player.pos.y - y), point).toBeLessThan(4); } });
  it('un geste fait trop tôt, au lit, fait lever dès qu\'on le peut', () => { for (const s of [2.4, 3.5, 5]) { const { w, r } = start('reveil'); r.wait(s); r.tap('use'); expect(r.until(() => !w.player.frozen, 15), `${s}`).toBe(true); } });
  it('repris dans la nef, elle recommence à son entrée : la cloche par terre à côté de lui, le petit lit toujours plein', () => {
    const { w, r, d, pris, debout, sorties } = start('casque', { ...CLOCHE, vu_vide: 1 }); expect(d.chambre(true)).toBe(true); d.aller(300, 1062); expect(w.checkpointId).toBe('nef'); expect(w.reprise.salle?.checkpoint).toBe('nef');
    for (let i = 0; i < 2; i++) { r.press('sprint', true); for (let k = 0; k < 60 && pris() <= i; k++) r.walkTo(240, 330, { near: 5, seconds: 1 }); r.press('sprint', false); expect(pris()).toBe(i + 1); const a = w.time; expect(r.until(() => w.revenu && !w.player.frozen && !w.watchers.some(v => v.anim === 'avale'), 8)).toBe(true); expect(w.time - a).toBeLessThan(6); expect(w.checkpointId).toBe('nef'); expect(Math.hypot(w.player.pos.x - 300, w.player.pos.y - 1062)).toBeLessThan(8); auSol({ w }); expect(debout()).toBe(0); expect(w.watchers.find(v => v.id === 'oiseau')!.anim).toMatch(/^chevet_/); reprendre({ w, r }); }
    expect(d.nef()).toBe(true); expect(d.porte()).toBe(true); r.wait(1.5); expect(sorties).toEqual(['fonderie:start']);
  });
  it('chaque appui répond : la lampe pressée trop tôt attend, la clochette tinte même tenue', () => {
    const { w, r, log } = start('nef', CLOCHE), n = () => log.filter(q => q === 'bell').length; r.wait(1); w.player.frozen = true; r.wait(.3); r.tap('lantern'); r.wait(.2); expect(w.player.helmet).toBe(false); w.player.frozen = false; r.wait(.2); expect(w.player.helmet).toBe(true);
    const a = n(); w.player.frozen = true; r.tap('bell'); r.wait(.1); expect(n()).toBe(a + 1); w.player.frozen = false; r.wait(1.5); r.ring(); r.wait(.3); const b = n(); r.tap('bell'); r.wait(.1); expect(n()).toBe(b + 1);
  });

  // ───── ce qui a perdu le premier joueur ─────
  it('ce qu\'il prend, il le regarde ; et le lieu rend tout', () => {
    const { w, r, log } = start('reveil'); r.wait(3); r.tap('use'); r.until(() => !w.player.frozen, 15); const n = w.extraSprites.length, l = w.lights.length; r.use('casque'); let vu = 0; r.until(() => { if (w.extraSprites.length > n) vu++; return !w.player.frozen; }, 8);
    expect(vu / 60).toBeGreaterThan(1.5); expect(w.extraSprites.length).toBe(n); expect(w.lights.length).toBe(l - 1); /* sa lueur au sol part avec elle */ expect(log.some(q => q.includes('bell'))).toBe(true); expect(w.player.anim).toBeNull(); expect(w.player.hasHelmet).toBe(true); expect(w.player.helmet).toBe(false);
  });
  it('la cape se montre une fois, au premier dormeur de la nef', () => {
    const { w, r, pris } = start('nef', { dortoir_cloche: 1 }); r.wait(1); for (let i = 0; i < 40 && !w.flags.vu_cape; i++) r.walkTo(280, 900, { near: 3, seconds: .2 }); expect(r.until(() => w.player.anim === 'veiled', 12)).toBe(true); expect(r.until(() => !w.player.frozen, 12)).toBe(true); expect(w.flags.vu_cape).toBe(1); expect(w.player.anim).toBeNull(); expect(pris()).toBe(0);
    r.wait(8); expect(w.watchers.filter(v => v.standing && !v.anim.startsWith('chevet_')).every(v => v.state === 'dort')).toBe(true);
  });
  it('voilé et immobile, personne ne nous trouve ; un pas sous sa main, et il nous tient', () => {
    for (const bouge of [false, true]) {
      const { w, r, d, pris } = start('jour', CLOCHE); d.coup(); r.until(() => !w.watchers.some(v => v.anim === 'salue'), 6); r.press('veil', true); r.wait(.5); const v = w.watchers.filter(q => q.standing).sort((a, b) => Math.hypot(a.pos.x - w.player.pos.x, a.pos.y - w.player.pos.y) - Math.hypot(b.pos.x - w.player.pos.x, b.pos.y - w.player.pos.y))[0]!;
      v.pos = { x: w.player.pos.x + 70, y: w.player.pos.y }; v.state = 'ronde'; v.hearing = 380; w.noise(w.player.pos, 120); expect(r.until(() => v.anim === 'effleure', 6)).toBe(true); r.wait(1.8); if (bouge) r.walkTo(w.player.pos.x - 40, w.player.pos.y, { veiled: true, seconds: 1 }); r.wait(bouge ? 3 : 12);
      expect(pris(), `${bouge}`).toBe(bouge ? 1 : 0); if (!bouge) expect(v.state).toBe('dort');
    }
  });
  it('la peur ne retombe pas pendant que la main se tend : seulement quand il s\'est recouché, et pleine jusqu\'au noir s\'il nous prend', () => {
    for (const bouge of [false, true]) {
      const { w, r, d, pris, input } = start('jour', CLOCHE), danger = () => w.level.peur!.danger!(w) ?? 0; d.coup(); r.until(() => !w.watchers.some(v => v.anim === 'salue'), 6); r.press('veil', true); r.wait(.5); const v = w.watchers.filter(q => q.standing && !q.anim.startsWith('chevet_') && q.id !== 'sonneur').sort((a, b) => Math.hypot(a.pos.x - w.player.pos.x, a.pos.y - w.player.pos.y) - Math.hypot(b.pos.x - w.player.pos.x, b.pos.y - w.player.pos.y))[0]!;
      v.pos = { x: w.player.pos.x + 70, y: w.player.pos.y }; v.state = 'ronde'; v.hearing = 380; w.noise(w.player.pos, 120); let avant = 0, chute = 0, haut = 0, heures = 0, sonne = false, noir = false;
      r.until(() => { const k = danger(), pres = v.state !== 'dort' && Math.hypot(v.pos.x - w.player.pos.x, v.pos.y - w.player.pos.y) < 88, h = w.watchers.some(q => q !== v && q.anim === 'salue'); if (h && !sonne && pres) heures++; sonne = h; noir ||= w.post.fade > .98; if ((pres || pris()) && !noir) chute = Math.max(chute, avant - k); avant = k; haut = Math.max(haut, k);
        if (bouge && v.anim === 'effleure' && v.animTime > 1.6 && !pris()) input.injectMove({ x: -1, y: 0 }); if (pris() && !noir) expect(k).toBe(1); return noir || (v.state === 'dort' && k === 0); }, 30); input.injectMove({ x: 0, y: 0 });
      expect(haut).toBeGreaterThan(.25); expect(chute, `${bouge}`).toBeLessThan(1e-6); expect(noir).toBe(bouge); expect(pris()).toBe(bouge ? 1 : 0); if (!bouge) { expect(heures).toBeGreaterThan(0); expect(danger()).toBe(0); }
    }
  });
  it('le vieux bronze et les bouts de chaîne répondent, sans éveiller personne', () => {
    const { w, r, log, debout, pris } = start('poele', CLOCHE); r.wait(2); for (const [id, x, y, son] of [['poele', 240, 598, 'bell_cracked'], ['chaine0', 47, 860, 'chain'], ['chaine1', 431, 676, 'chain']] as const) { w.hero.teleport({ x, y }); r.wait(.4); const n = log.filter(q => q === son).length; expect(r.use(id), id).toBe(true); r.wait(1); expect(log.filter(q => q === son).length, id).toBe(n + 1); expect(w.player.frozen, id).toBe(false); }
    w.hero.teleport({ x: 240, y: 622 }); r.wait(.5); const n = log.filter(q => q === 'bell_cracked').length; r.ring(); r.wait(1.2); expect(log.filter(q => q === 'bell_cracked').length).toBe(n + 1); expect(debout()).toBe(0); expect(pris()).toBe(0);
  });

  it('le souvenir, sonné pendant que le géant repart : les ombres attendent qu\'il ait quitté l\'enduit', () => {
    const { w, r, d } = start('casque', { ...CLOCHE, vu_vide: 1 }), v = w.watchers.find(q => q.id === 'oiseau')!; r.wait(1); d.aller(214, 1130); seuil({ w, r, d }); expect(r.until(() => w.player.anim === 'lit_reveil', 30)).toBe(true); expect(r.until(() => !w.player.frozen, 8)).toBe(true); expect(v.pos.y).toBeGreaterThan(1098);
    r.ring(); expect(r.until(() => w.inEcho, 2)).toBe(true); let ombres = 0, devant = 0; r.until(() => { if ([...w.puppets].some(([k, q]) => k.startsWith('voeu') && q.alpha > .02)) { ombres++; if (v.pos.y > 1082 && !v.anim.startsWith('chevet_')) devant++; } return ombres > 300 || !w.inEcho; }, 30); expect(ombres).toBeGreaterThan(300); expect(devant).toBe(0);
  });
  it('le souvenir : entier ou quitté en route, il rend tout', () => {
    for (const s of [2, 12, 26, 34, null]) {
      const { w, r, d, log } = start('reveil'); d.lever(); r.wait(12); r.ring(); expect(r.until(() => w.inEcho, 2)).toBe(true); const n = w.extraSprites.length; if (s) { r.wait(s); r.tap('cancel'); } expect(r.until(() => !w.inEcho, 70), `${s}`).toBe(true); r.wait(3);
      expect([...w.puppets.keys()].filter(k => k.startsWith('voeu'))).toEqual([]); expect(w.extraSprites.length).toBe(n); expect(w.camera.focus).toBeNull(); expect(log.filter(l => l.startsWith('music:')).at(-1)).toBe('music:dortoir'); expect(w.player.frozen).toBe(false); expect(d.aller(214, 1150)).toBe(true);
    }
  });
  it('tout un rang s\'éveille : un seul glas à la fois', () => {
    let n = 0, ecart = 99; // jusqu'à ce qu'on soit pris : après, la salle recommence
    for (const point of ['jour', 'rangs', 'poele', 'chaines']) { const { w, r, pris } = start(point, { ...CLOCHE, vu_cape: 1 }), glas: number[] = [], sfx = w.audio.sfx; w.audio.sfx = (id, o) => { if (id === 'watcher_toll' && !w.revenu) glas.push(w.time); return sfx.call(w.audio, id, o); }; r.press('sprint', true); while (w.time < 15 && !pris()) r.walkTo(240, 330, { near: 5, seconds: .05 }); n += glas.length; glas.slice(1).forEach((q, k) => { ecart = Math.min(ecart, q - glas[k]!); }); }
    expect(n).toBeGreaterThan(3); expect(ecart).toBeLessThan(99); expect(ecart).toBeGreaterThan(1);
  });
  it('chaque reprise mène à la fin', () => {
    for (const point of ['casque', 'veille', 'nef', 'seuil', 'jour', 'poele', 'parvis']) {
      const { w, r, d, sorties, pris } = start(point, CLOCHE), dedans = point === 'casque' || point === 'veille'; expect(w.player.hasHelmet, point).toBe(point !== 'veille'); expect(!w.player.hasLantern && w.lantern.carried, point).toBe(true); if (dedans) expect(d.chambre(), point).toBe(true); expect(d.nef() && d.porte(), point).toBe(true); r.wait(1.5); expect(sorties, point).toEqual(['fonderie:start']); expect(pris(), point).toBe(0);
    }
  });
  it('au seuil sans elle, on voit pourquoi il s\'arrête : les mains à sa tête nue, puis il la regarde, l\'autre la serre, son bruit l\'éclaire', () => {
    const { w, r, log } = start('veille', CLOCHE), v = w.watchers.find(q => q.id === 'oiseau')!, l = () => w.lights.find(q => q.id === 'cloche_sol')!; w.player.pos = { x: 330, y: 1100 }; r.until(() => v.anim === 'chevet_salue', 60); r.until(() => v.anim === 'chevet_veille', 12); const n = log.filter(q => q === 'bell').length;
    let nue = 0; const geste = () => { if (w.player.anim === 'tete_nue') { nue++; expect(log.filter(q => q === 'bell').length, 'le geste avant son bruit').toBe(n); } return log.filter(q => q === 'bell').length > n; };
    r.press('up', true); expect(r.until(() => w.player.frozen, 3)).toBe(true); r.press('up', false); expect(r.until(geste, 2.4)).toBe(true); expect(nue).toBeGreaterThan(40); expect(w.player.facing).toBe('w'); expect(v.anim).toBe('chevet_serre'); expect(w.player.pos.y).toBeLessThan(1090);
    let clair = 0; expect(r.until(() => { clair = Math.max(clair, l().intensity * l().radius); return !w.player.frozen; }, 4)).toBe(true); expect(clair).toBeGreaterThan(150); expect(w.player.pos.x).toBeLessThan(328);
    // tout de suite après, il revient sans tout refaire
    nue = 0; r.press('up', true); r.wait(.5); r.until(() => w.player.frozen, 2); r.press('up', false); r.until(() => { if (w.player.anim === 'tete_nue') nue++; return !w.player.frozen; }, 3); expect(nue).toBe(0);
  });
  it('celui à l\'oiseau vient compter les lits : il ne passe jamais à travers nous, où qu\'on se soit arrêté au seuil', () => {
    for (const x of [268, 276, 290, 306, 324, 345, 368]) {
      const { w, r } = start('chambre', CLOCHE), v = w.watchers.find(q => q.id === 'oiseau')!; w.player.pos = { x, y: 1100 }; r.wait(.1); r.press('up', true); expect(r.until(() => w.player.frozen, 3)).toBe(true); r.press('up', false);
      let pres = 99; r.until(() => { if (v.anim === 'walk') pres = Math.min(pres, Math.hypot(v.pos.x - w.player.pos.x, v.pos.y - w.player.pos.y)); return v.anim === 'chevet_agenouille'; }, 40); expect(v.anim).toBe('chevet_agenouille'); expect(pres, `${x}`).toBeGreaterThan(46);
    }
  });
  it('la cloche reprise, il ne caresse pas le vide : le bout du traversin est sous sa main', () => {
    const { w, r } = start('veille', CLOCHE), v = w.watchers.find(q => q.id === 'oiseau')!, tete = () => w.extraSprites.find(q => q.frame === TRAVERSIN.tete)!.alpha; expect(tete()).toBe(0); r.walkTo(110, 1140);
    for (let i = 0; i < 40 && !w.player.hasHelmet; i++) { r.use('oreiller'); r.wait(.5); } expect(w.player.hasHelmet).toBe(true); expect(r.until(() => !w.player.frozen, 3)).toBe(true); expect(tete()).toBe(1); expect(v.anim).toMatch(/^chevet_/); expect(start('nef', CLOCHE).w.extraSprites.find(q => q.frame === TRAVERSIN.tete)!.alpha).toBe(1);
  });
  it('sonnée devant, la vieille cloche fendue montre ce qu\'on y a gravé, une image à la fois, et rien n\'en reste', () => {
    const { w, r } = start('poele', CLOCHE), vus = () => w.extraSprites.filter(q => couple.includes(q.frame)); r.walkTo(262, 612); for (let i = 0; i < 2; i++) { r.ring(); r.wait(.4); }
    expect(r.until(() => vus().length === 1 && vus()[0]!.frame === couple[8], 6)).toBe(true); expect(r.until(() => { expect(vus().length).toBeLessThan(2); return !vus().length; }, 6)).toBe(true);
  });
  it('dans la chambre, les deux coques du moule, le bronze, les souliers et le chapeau répondent à la main', () => {
    for (const [nom, son, x, y] of [['coque', 'knock', 232, 1155], ['coque est', 'knock', 252, 1166], ['bronze', 'spoon', 196, 1175], ['souliers', 'step_wood', 389, 1158], ['chapeau', 'cape', 444, 1108]] as const) {
      const { w, r, log } = start('veille', CLOCHE); w.player.pos = { x: x < 300 ? 262 : 400, y: 1184 }; r.wait(.4); r.aim(x, y); r.step(4); const n = log.filter(q => q === son).length; r.tap('use'); r.step(2); expect(w.player.frozen, nom).toBe(true);
      expect(r.until(() => log.filter(q => q === son).length > n, 3), nom).toBe(true); expect(r.until(() => !w.player.frozen, 3), nom).toBe(true); expect(w.player.anim, nom).toBeNull();
    }
  });
  it('sa cloche, demandée pendant qu\'on le tient : il la retient, elle tinte étouffée, et rien d\'autre ne change', () => {
    // celui à l'oiseau vient voir le lit ; puis, dans la nef, la main passe sur la cape
    const a = start('chambre', CLOCHE); seuil(a); expect(a.w.player.frozen).toBe(true); a.r.wait(.6); a.r.until(() => a.w.player.anim === null, 4); const b = start('nef', { dortoir_cloche: 1 }); b.r.wait(1); for (let i = 0; i < 40 && !b.w.flags.vu_cape; i++) b.r.walkTo(280, 900, { near: 3, seconds: .2 }); expect(b.r.until(() => b.w.player.anim === 'veiled', 20)).toBe(true); b.r.wait(.3);
    for (const [{ w, r, log }, sous] of [[a, false], [b, true]] as const) {
      const p = w.player, x = p.pos.x, n = log.filter(q => q === 'grip').length, anim = p.anim, vus = new Set<string | null | undefined>(); let bouge = 0; expect(p.frozen).toBe(true); r.tap('lantern'); for (let i = 0; i < 50; i++) { r.step(); vus.add(p.anim); bouge = Math.max(bouge, Math.abs(p.pos.x - x)); }
      expect(log.filter(q => q === 'grip').length).toBe(n + 1); expect(p.helmet).toBe(false); expect(vus.has(sous ? 'veiled' : 'helm_on')).toBe(true); expect(bouge > 0).toBe(sous); expect(p.pos.x).toBe(x); expect(p.anim).toBe(anim); expect(p.animSpeed ?? 1).toBe(1);
    }
  });
  it('le rideau noué ne cache personne : à hauteur du héros, rien n\'est peint devant lui', () => {
    for (const y of [1084, 1089]) for (const x of [352, 360, 366]) expect(DORTOIR.devant!.some(q => q.y > y && q.y < 1110 && x >= q.x0 - 6 && x <= q.x1 && q.z0 < 26)).toBe(false);
  });
  it('sous la cape, un doigt qui glisse un quart de seconde ne perd pas la partie ; la lâcher vraiment, si', () => {
    const { w, r } = start('nef', CLOCHE), c = new Cape(w, { pris: () => {}, rentre: () => {} }); r.press('veil', true); r.until(() => w.player.veiled, 3); r.wait(.5); expect(c.tient).toBe(true); r.press('veil', false); r.until(() => !w.player.veiled, 1); r.wait(.2); expect(c.tient).toBe(true); r.wait(.3); expect(c.tient).toBe(false);
  });
  it('une minute de n\'importe quoi, de chaque reprise', () => {
    for (const point of ['start', 'reveil', 'veille', 'nef', 'parvis']) { const { trouve } = singe('dortoir', 5, 1, { version: 1, level: 'dortoir', checkpoint: point, bag: [], grace: 0, flags: {}, journal: [], playSeconds: 0 }); expect([...trouve].map(([genre, v]) => `${genre} (${v.quand})`), point).toEqual([]); }
  });
});
