/** La fonderie jouée par le robot dans le vrai moteur : passer au rythme du marteau, ce que répond la main, les deux issues, le retour à chaque point de passage. */
import { describe, expect, it } from 'vitest';
import type { ItemId, SaveData } from '../src/core/types';
import { MODELS } from '../src/art/models/index';
import { createInput } from '../src/input/input';
import fonderie from '../src/levels/fonderie';
import { FONDERIE, FONDERIE_GEO as G } from '../src/levels/fonderie.room';
import { createWorld } from '../src/world/index';
import { inPoly } from '../src/world/geom';
import { quietAudio } from '../src/world/quiet';
import { Robot } from '../src/world/robot';
import { bodies } from './world.kit';

const VU = { echo_encoche: 1, echo_veillee: 1, /** la première fois qu'on nous rejoint est passée */ forge_cape: 1 }, M = G.marche, PORTE = ['geant_o', 'geant_e'];
function start(point = 'start', keep: Partial<SaveData> = {}) {
  const log: string[] = [], saves: SaveData[] = [], gone: string[] = [], input = createInput(), w = createWorld({ audio: quietAudio(log), input, models: MODELS, chars: bodies(), neuf: () => fonderie(), onSave: d => { saves.push(structuredClone(d)); }, onGoto: l => { gone.push(l); } });
  w.enter(fonderie(), point, { bag: ['habit'] as ItemId[], grace: 0, flags: { ...VU }, journal: [], playSeconds: 0, ...keep }); const r = new Robot({ world: w, input, step: () => { input.update(); w.step(); } }); r.wait(.3);
  /** ceux de cette vie-ci : après une capture, le lieu est tout neuf */ const geants = () => PORTE.map(id => w.watchers.find(v => v.id === id)!) as [typeof w.watchers[0], typeof w.watchers[0]], [o, e] = geants(), qui = (id: string) => w.watchers.find(v => v.id === id)!, obj = (m: string) => w.objects.find(q => q.model === m);
  /** la petite robe sur la marche, le seau dessus */
  const composer = (x: number = M.place, y = 170) => { if (!w.player.bag.includes('seau')) expect(r.pick('seau')).toBe(true); expect(r.place('habit', x, y)).not.toBeNull(); expect(r.place('seau', x, y, 0, 1)).not.toBeNull(); r.stow(); };
  /** il ne marche que pendant que le métal chante, et s'arrête avec lui */
  const rythme = (x: number, y: number, s = 90) => { const fin = w.time + s, reste = () => Math.hypot(w.player.pos.x - x, w.player.pos.y - y); while (reste() > 5 && w.time < fin && !w.player.frozen) { const f = qui('forgeron'); if (f.anim === 'forge' && f.animTime > .05 && f.animTime < 2.4) r.walkTo(x, y, { seconds: 2.8 - f.animTime, near: 4 }); else r.step(); } return reste() <= 6; };
  /** ce que la main a trouvé au dernier coup */
  const reponse = (s = 14) => { let q = ''; r.until(() => { if (/^main_(cherche|bas|trop|juste)$/.test(o.anim)) q = o.anim.slice(5); return !!q; }, s); return q; };
  const avancer = () => { r.use('chariot_s'); r.wait(1.8); };
  /** piétine sur place jusqu'à ce qu'une main se pose sur lui */
  const pietiner = (s = 30) => { for (let i = 0; i < s * 60 && !w.player.frozen; i++) { input.injectMove({ x: Math.floor(i / 20) % 2 ? .8 : -.8, y: 0 }); r.step(); } input.injectMove({ x: 0, y: 0 }); return w.player.frozen; };
  /** pris pour de bon : la salle repart de son entrée, la petite cloche est par terre à côté de lui ; il la reprend d'un geste */
  const repris = () => {
    expect(r.until(() => geants().some(v => v.anim === 'avale'), 4)).toBe(true); expect(r.until(() => w.revenu && !w.player.frozen, 12)).toBe(true); expect(w.player.anim).toBeNull(); expect(w.player.z).toBe(0); expect(w.player.hasHelmet || w.player.helmet).toBe(false); expect(geants().every(dort)).toBe(true); expect(w.flags.fonderie).toBeUndefined();
    const c = obj('cloche_petite')!, d = Math.hypot(c.pos.x - w.player.pos.x, c.pos.y - w.player.pos.y); expect(d).toBeGreaterThan(10); expect(d).toBeLessThan(40); expect(r.use('casque')).toBe(true); expect(r.until(() => w.player.hasHelmet && !w.player.frozen, 8)).toBe(true); expect(obj('cloche_petite')).toBeUndefined();
  };
  return { rythme, reponse, qui, repris, geants, w, r, o, e, log, saves, gone, input, obj, composer, avancer, pietiner, sonner: (x: number, y: number) => { r.walkTo(x, y); r.ring(); }, sortir: () => { r.walkTo(G.porte.cx, 176); r.walkTo(G.porte.cx, 140, { seconds: 4 }); r.wait(3); } };
}
const dort = (v: { state: string }) => v.state === 'dort';

describe('la fonderie', { timeout: 120_000 }, () => {
  it('première issue : la marche, l\'ombre à hauteur d\'encoche, cinq secondes sans un geste', () => {
    const { w, r, o, e, saves, gone, composer, sonner, sortir, reponse } = start('porte'); expect(w.player.hasLantern).toBe(false); expect(w.player.hasHelmet).toBe(true); r.helmet(true);
    composer(); sonner(M.place, 250); expect(reponse()).toBe('juste'); expect(w.flags.fonderie).toBeUndefined(); const t = w.time;
    expect(r.until(() => w.flags.fonderie === 1, 14)).toBe(true); expect(w.time - t).toBeGreaterThan(4.5); expect(w.grace).toBeGreaterThan(0); expect(r.until(() => saves.at(-1)?.checkpoint === 'ouverte' && !w.player.frozen, 30)).toBe(true);
    expect(o.pos.x).toBeLessThan(G.porte.anneaux[0] - 30); expect(e.pos.x).toBeGreaterThan(G.porte.anneaux[1] + 30); expect(w.objects.some(q => w.pickable(q))).toBe(false);
    // ils s'inclinent de part et d'autre, et l'on passe entre eux : le noir ne vient qu'après
    r.walkTo(G.porte.cx, 200); expect(r.until(() => [o, e].every(v => v.anim === 'salue'), 2)).toBe(true); sortir(); expect(gone).toEqual(['lampes']);
  });

  it('la vue ne glisse pas sous la main de celui qui pose, même si le géant s\'éveille à cet instant', () => {
    const { w, r, o } = start('porte'); r.walkTo(M.place - 6, 214); expect(r.place('habit', M.place, 170)).not.toBeNull(); r.stow(); expect(r.pick('seau') || w.player.bag.includes('seau')).toBe(true); r.walkTo(M.place - 6, 214); r.until(() => dort(o) && o.anim === 'dort_debout', 30); r.stow(); r.tap('slot1'); if (w.hand.item !== 'seau') r.tap('slot2'); expect(w.hand.item).toBe('seau'); r.aim(M.place, 170, w.supportAt(M.place, 170)); r.wait(.8);
    const vue = { ...w.camera.pos }, ou = { ...w.hand.ghost! }; let glisse = 0, but = 0; expect(r.until(() => { glisse = Math.max(glisse, Math.hypot(w.camera.pos.x - vue.x, w.camera.pos.y - vue.y)); if (w.hand.ghost) but = Math.max(but, Math.hypot(w.hand.ghost.x - ou.x, w.hand.ghost.y - ou.y)); return o.anim === 'main_tete'; }, 30)).toBe(true); expect(glisse).toBeLessThan(1); expect(but).toBeLessThan(1);
    // posée, la vue reprend sa place sur la marche
    r.tap('use'); r.stow(); expect(r.until(() => !!w.camera.focus, 2)).toBe(true);
  });
  it('ce qui a l\'air de servir répond à la main, et rien d\'autre ne change : la poche, le tas, un brasero, une chape, le bas-relief', () => {
    const B = G.poche, T = G.adieu.tas, b = G.braises[1]!, c = G.chapes[1]!, R = G.relief;
    for (const [nom, son, x, y, de] of [['poche', 'chain', B.x, B.y - 60, { x: B.x - 14, y: 206 }], ['tas', 'spoon', T.x, T.y - 16, { x: 250, y: 206 }], ['brasero', 'lamp_tick', b.x, b.y - 12, { x: 370, y: 214 }], ['chape', 'knock', c.x, c.y - 16, { x: 350, y: 322 }], ['relief', 'touch', (R.x0 + R.x1) / 2 + 24, 90, { x: 500, y: 186 }]] as const) {
      const { w, r, log } = start('start'); w.watchers.length = 0; w.hero.teleport({ ...de }); for (let i = 0; i < 12; i++) { r.aim(x, y); r.wait(.2); } const n = log.filter(q => q === son).length, bag = [...w.player.bag], objets = w.objects.map(o => o.pos.x); r.tap('use'); r.step(2); expect(w.player.frozen, nom).toBe(true);
      expect(r.until(() => log.filter(q => q === son).length > n, 3), nom).toBe(true); expect(r.until(() => !w.player.frozen, 3), nom).toBe(true); r.wait(.6); expect(w.player.anim, nom).toBeNull(); expect(w.player.bag).toEqual(bag); expect(w.objects.map(o => o.pos.x)).toEqual(objets);
    }
  });
  it('la clarté qui lève l\'ombre part de sa cloche, à l\'instant du coup : ce n\'est pas une lampe qui s\'allume toute seule', () => {
    const { w, r, composer } = start('porte'); composer(); r.walkTo(M.place, 250); r.wait(1); const vue = (id: string) => w.scene().lights.find(l => l.id === id); expect(vue('bruit')).toBeUndefined(); r.ring(); r.until(() => !!w.sons.bell && w.sons.bell.age > .1, 1); const p = w.player.pos;
    for (const id of ['bruit', 'bruit_main']) { const l = vue(id)!; expect(l, id).toBeDefined(); expect(Math.hypot(l.pos.x - p.x, l.pos.y - p.y), id).toBeLessThan(16); expect(l.color[2], id).toBeGreaterThan(l.color[0]); } const r0 = vue('bruit')!.radius; expect(r0).toBeLessThan(150); r.wait(.5); expect(vue('bruit')!.radius).toBeGreaterThan(200);
    // tant que la main cherche, le bronze luit ; ensuite, plus rien
    expect(r.until(() => w.flags.fonderie === 1, 30)).toBe(true); expect(vue('bruit_main')!.intensity).toBeGreaterThan(.5); expect(r.until(() => !w.lights.some(l => l.id === 'bruit_main'), 30)).toBe(true);
  });
  it('la main répond à chaque coup de cloche, sans jamais punir : personne, trop petit, trop grand', () => {
    const { w, r, o, e, composer, sonner, reponse } = start('porte'), rendu = () => { expect(r.until(() => dort(o) && o.anim === 'dort_debout', 20)).toBe(true); expect(w.player.frozen).toBe(false); expect(w.flags.fonderie).toBeUndefined(); expect(w.camera.focus).toBeNull(); expect(dort(e)).toBe(true); };
    const t = w.time; sonner(M.place, 250); expect(reponse()).toBe('cherche'); rendu(); expect(w.time - t).toBeGreaterThan(9);
    // même à ses pieds : c'est lui qui attend quelqu'un
    sonner(700, 200); expect(reponse()).toBe('cherche'); rendu();
    composer(M.place, 192); sonner(M.place, 276); expect(reponse()).toBe('bas'); rendu(); expect(r.pick('seau')).toBe(true); expect(r.pick('habit')).toBe(true);
    composer(); sonner(M.place, 206); expect(reponse()).toBe('trop'); rendu();
    // la bonne figure, mais pas à sa place : la main ne trouve personne
    expect(r.pick('seau')).toBe(true); expect(r.pick('habit')).toBe(true); composer(690, 192); sonner(690, 256); expect(reponse()).toBe('cherche'); rendu();
  });

  it('le premier coup devant la porte ne l\'ouvre jamais, même si tout est en place : le souvenir, la main dans le vide, et c\'est le suivant qui compte', () => {
    for (const autre of [false, true]) {
      const { w, r, o, composer, avancer, sonner, reponse } = start('porte', { flags: {} }); if (autre) avancer(); else composer(); sonner(autre ? 770 : M.place, autre ? 270 : 250); expect(r.until(() => w.inEcho, 2)).toBe(true); expect(r.until(() => !w.inEcho, 40)).toBe(true); expect(w.flags.fonderie).toBeUndefined();
      if (autre) expect(reponse()).toBe('cherche'); else expect(r.until(() => { expect(o.anim).not.toMatch(/^main_(cherche|bas|trop)/); return o.anim === 'listen'; }, 6)).toBe(true); /* rien ne manque qu'un bruit : il tend sa cloche, sa main ne tape pas dans le vide */ expect(r.until(() => dort(o) && o.anim === 'dort_debout', 20)).toBe(true); expect(w.flags.fonderie).toBeUndefined(); sonner(autre ? 770 : M.place, autre ? 270 : 250); expect(r.until(() => !!w.flags.fonderie, 26)).toBe(true); expect(w.flags.fonderie).toBe(autre ? -1 : 1);
    }
    // sorti du souvenir avant la fin, il se rejoue au coup suivant : ce que ce coup-là a dessiné compte, mais rien ne s'ouvre derrière lui
    const { w, r, avancer, sonner } = start('porte', { flags: {} }); avancer(); sonner(770, 270); r.until(() => w.inEcho, 2); r.wait(1); w.leaveEcho(); r.wait(14); sonner(770, 270); expect(r.until(() => w.inEcho, 2)).toBe(true); let pendant = 0; r.until(() => { if (w.inEcho && w.flags.fonderie) pendant++; return !w.inEcho; }, 40); expect(pendant).toBe(0); expect(r.until(() => w.flags.fonderie === -1, 12)).toBe(true);
  });

  it('rien ne sort de son sac sans lui, et la porte ouverte ne laisse rien à ramasser', () => {
    const { w, r, avancer, sonner } = start('porte'); expect(r.pick('seau')).toBe(true); r.stow(); const sac = [...w.player.bag]; avancer(); sonner(770, 270); expect(r.until(() => w.flags.fonderie === -1, 12)).toBe(true); r.wait(2); expect(w.player.bag).toEqual(sac); expect(w.objects.some(q => w.pickable(q))).toBe(false);
  });

  it('la peur : elle ne redescend pas tant qu\'il cherche à deux pas, et devant la porte on respire', () => {
    const { w, r, qui, input } = start('start', { bag: [] }), f = qui('forgeron'), danger = () => w.level.peur!.danger!(w); expect(danger()).toBe(0); r.wait(12); r.walkTo(250, 200, { veiled: true, seconds: 30 });
    r.until(() => f.animTime > 4 && f.animTime < 4.2, 14); for (let i = 0; i < 900 && f.anim !== 'forge_laisse'; i++) { input.injectMove({ x: Math.floor(i / 20) % 2 ? -.8 : .8, y: 0 }); r.step(); } input.injectMove({ x: 0, y: 0 }); expect(f.anim).toBe('forge_laisse'); r.press('veil', true); expect(r.until(() => f.state !== 'script', 4)).toBe(true); let haut = 0, baisse = 0; r.until(() => { const d = danger() ?? 0; if (/ecoute|cherche|charge/.test(f.state) && Math.hypot(f.pos.x - w.player.pos.x, f.pos.y - w.player.pos.y) < 90 && d < haut) baisse++; haut = d; return f.anim === 'forge' && f.state === 'script'; }, 60);
    expect(w.player.frozen).toBe(false); expect(baisse).toBe(0); r.press('veil', false); r.wait(3); expect(danger()).toBe(0); expect(start('porte').w.level.peur!.danger!(start('porte').w)).toBeNull();
  });

  it('le corps montre chaque geste de la main, du premier au dernier', () => {
    const { w, r, o, composer, sonner } = start('porte'), vus = new Map<string, Set<string>>(), voir = (fin: () => boolean, s: number) => r.until(() => { if (o.anim.startsWith('main_') && o.animTime > .05) vus.set(o.anim, (vus.get(o.anim) ?? new Set()).add(w.watcherAI.look(o).clip)); return fin(); }, s);
    const fait = (x: number, y: number) => { sonner(x, y); voir(() => o.anim.startsWith('main_'), 14); expect(voir(() => o.anim === 'dort_debout', 30)).toBe(true); };
    fait(M.place, 250); composer(M.place, 192); fait(M.place, 276); expect(r.pick('seau')).toBe(true); expect(r.pick('habit')).toBe(true); composer(); fait(M.place, 206); sonner(M.place, 250); expect(voir(() => w.flags.fonderie === 1 && o.anim === 'salue', 30)).toBe(true);
    expect([...vus.keys()].sort()).toEqual(['main_bas', 'main_cherche', 'main_juste', 'main_quitte', 'main_tient', 'main_trop', 'main_va']); for (const [anim, clips] of vus) expect([...clips], anim).toEqual([`${anim}_e`]);
  });

  it('dès qu\'on arrive devant la porte, il montre qui il attend : à l\'encoche il n\'y a pas de tête, sa main descend prendre l\'étoffe, la lâche, et l\'ongle revient à l\'encoche', () => {
    const { w, r, o, obj, log } = start('porte', { bag: [] }); expect(r.until(() => o.anim === 'main_va', 5)).toBe(true); expect(r.until(() => o.anim === 'main_tete', 6)).toBe(true); expect(w.player.frozen).toBe(false); let bouge = 0; const n = log.length; r.until(() => { if (obj('habit')!.image) bouge++; return o.anim !== 'main_tete'; }, 9);
    expect(bouge).toBeGreaterThan(30); expect(log.slice(n)).toEqual(expect.arrayContaining(['cape', 'knock'])); expect(r.until(() => dort(o), 9)).toBe(true); expect(obj('habit')!.image).toBeUndefined();
    // un seau tout seul à la place de la robe : la même réponse, jamais une main qui tape à côté
    expect(r.pick('habit')).toBe(true); r.stow(); expect(r.pick('seau')).toBe(true); expect(r.place('seau', M.place, 170, 0, 1)).not.toBeNull(); r.stow(); const vus = new Set<string>(); r.until(() => { vus.add(o.anim); return o.anim === 'main_tete'; }, 16); expect(vus.has('main_tete')).toBe(true); expect(vus.has('main_cherche')).toBe(false);
  });

  it('tout est en place et personne n\'a sonné : il ne tape pas dans le vide, il tend sa cloche et attend ; un coup donné là compte aussitôt', () => {
    const { w, r, o, reponse } = start('porte', { bag: [] }); r.until(() => o.anim === 'main_tete', 12); r.until(() => dort(o), 12); expect(r.pick('seau')).toBe(true); expect(r.place('seau', M.place, 170, 0, 1)).not.toBeNull(); r.stow(); r.walkTo(M.place, 250); const vus = new Set<string>();
    expect(r.until(() => { vus.add(o.anim); return o.anim === 'listen'; }, 14)).toBe(true); expect([...vus].some(a => /^main_(cherche|bas|trop)/.test(a))).toBe(false); r.wait(1); r.ring(); expect(reponse(8)).toBe('juste'); expect(r.until(() => w.flags.fonderie === 1, 14)).toBe(true);
  });

  it('le chariot cogné contre la porte : celui de l\'est tend sa cloche vers lui, puis se rendort', () => {
    const { w, r, e, avancer } = start('porte'); for (let i = 0; i < 3; i++) avancer(); expect(r.until(() => e.anim === 'listen', 4)).toBe(true); expect(Math.cos(e.cap!)).toBeLessThan(0); expect(r.until(() => dort(e), 12)).toBe(true); expect(w.flags.fonderie).toBeUndefined(); expect(w.player.frozen).toBe(false);
  });

  it('un coup de cloche pendant le geste n\'est pas perdu : la main recommence avec ce qu\'il a dessiné', () => {
    const { w, r, composer, sonner, reponse, o } = start('porte'); sonner(M.place, 250); expect(reponse()).toBe('cherche'); composer(); r.walkTo(M.place, 250); r.ring(); r.until(() => o.anim === 'main_va', 14); expect(reponse()).toBe('juste'); expect(r.until(() => w.flags.fonderie === 1, 14)).toBe(true);
  });

  it('bouger pendant les cinq secondes, ou sonner : il retire sa main et se rendort, autant de fois qu\'on veut', () => {
    const { w, r, o, composer, sonner, reponse } = start('porte'); composer();
    for (const k of [0, 1, 2]) {
      sonner(M.place, 250); expect(reponse()).toBe('juste'); r.wait(2); if (k === 1) r.ring(); else r.walkTo(M.place + 14, 262); expect(o.anim).toMatch(/main_quitte|listen/); expect(r.until(() => dort(o) && o.anim === 'dort_debout', 16)).toBe(true); expect(w.flags.fonderie).toBeUndefined(); expect(w.player.frozen).toBe(false); if (k === 1) { r.until(() => o.anim !== 'dort_debout', 4); r.until(() => dort(o) && o.anim === 'dort_debout', 30); }
    }
    sonner(M.place, 250); expect(r.until(() => w.flags.fonderie === 1, 24)).toBe(true);
  });

  it('le marteau couvre les pas : on passe derrière le forgeron en marchant avec lui, et l\'on prend le seau, puis la petite robe sur la marche', () => {
    const { w, r, rythme, qui, obj } = start('start', { bag: [] }), f = qui('forgeron'), l = qui('ecouteur'); let alerte = 0; const vu = () => { if (f.state !== 'script' || /ecoute|cherche|charge/.test(l.state)) alerte++; };
    expect(rythme(240, 366)).toBe(true); vu(); expect(rythme(470, 290)).toBe(true); vu(); expect(r.pick('seau')).toBe(true); expect(rythme(560, 260)).toBe(true); vu(); expect(alerte).toBe(0); expect(obj('habit')!.pos).toEqual({ x: M.place, y: 170, z: M.h }); expect(r.pick('habit')).toBe(true); expect(w.player.frozen).toBe(false); expect(obj('habit')).toBeUndefined(); expect(w.player.bag).toEqual(expect.arrayContaining(['habit', 'seau']));
  });

  it('le bruit dans le silence : il s\'arrête et tend sa cloche ; encore un, il couche ses outils et vient ; rien trouvé, il reprend', () => {
    const { w, r, qui, input } = start('start', { bag: [] }), f = qui('forgeron'), images = () => { let l = ''; r.until(() => { l += f.anim + ' '; return f.anim === 'forge_laisse'; }, 8); return l; };
    // d'abord le corbeau : il croasse dans le silence, le géant se penche, et reprend sans être venu
    r.wait(20); expect(f.state).toBe('script'); expect(f.anim).toBe('forge');
    r.walkTo(250, 200, { veiled: true, seconds: 30 }); r.until(() => f.animTime > 4 && f.animTime < 4.2, 14); input.injectMove({ x: 1, y: 0 }); r.wait(.4); input.injectMove({ x: 0, y: 0 }); 
    // le signe : le marteau en l'air, une seconde pleine avant que le lieu prenne peur
    expect(r.until(() => f.anim === 'forge_guette', 1.5)).toBe(true); const signe = w.time, danger = () => w.level.peur!.danger!(w) ?? 0; expect(danger()).toBe(0); expect(r.until(() => danger() > 0, 3)).toBe(true); expect(w.time - signe).toBeGreaterThan(1); expect(f.anim).toBe('forge_guette');
    expect(f.state).toBe('script'); expect(r.until(() => f.anim === 'forge' && f.animTime < 1, 10)).toBe(true); // un seul bruit : rien que l'alarme
    r.until(() => f.animTime > 4 && f.animTime < 4.2, 14); input.injectMove({ x: 1, y: 0 }); images(); input.injectMove({ x: 0, y: 0 }); expect(f.anim).toBe('forge_laisse'); r.press('veil', true); expect(r.until(() => f.state !== 'script', 4)).toBe(true); expect(r.until(() => f.state === 'script' && f.anim === 'forge', 60)).toBe(true); r.press('veil', false); expect(w.player.frozen).toBe(false); expect(Math.hypot(f.pos.x - G.forgeron.x, f.pos.y - G.forgeron.y)).toBeLessThan(1);
  });

  it('le marteau : deux coups pareils, puis un lourd d\'un autre métal ; un bruit, une cloche à n\'importe quel moment de la série, et il repart toujours du premier', () => {
    const FRANC = [1, 2, 3], LOURD = [4, 5];
    for (const quand of [0, .7, 1.5, 4.1]) {
      const { w, r, qui, input } = start('start', { bag: [] }), f = qui('forgeron'), coups: { t: number; q: string }[] = [], sfx = w.audio.sfx.bind(w.audio); w.audio.sfx = (id, o) => { if (id === 'forge') { expect([FRANC, LOURD]).toContainEqual(o!.takes); const lourd = o!.takes![0] === 4; expect(o!.gain).toBeCloseTo(lourd ? 1.5 : .85); coups.push({ t: w.time, q: lourd ? 'B' : 'A' }); } sfx(id, o); };
      r.walkTo(250, 200, { veiled: true, seconds: 30 }); r.until(() => f.anim === 'forge' && f.animTime < .1, 14); r.wait(13); r.until(() => f.animTime >= quand && f.animTime < quand + .1, 14);
      if (quand > 4) { input.injectMove({ x: 1, y: 0 }); r.wait(.4); input.injectMove({ x: 0, y: 0 }); expect(r.until(() => f.anim === 'forge_guette', 1.5)).toBe(true); } else { r.ring(); expect(r.until(() => f.anim === 'forge_laisse', 9)).toBe(true); r.press('veil', true); }
      const arret = w.time; expect(r.until(() => coups.filter(c => c.t > arret).length >= 6, 70)).toBe(true);
      const suites: string[] = []; coups.forEach((c, i) => { if (!i || c.t - coups[i - 1]!.t > 2) suites.push(c.q); else suites[suites.length - 1] += c.q; }); const apres = coups.filter(c => c.t > arret).map(c => c.q).join('');
      expect(apres.startsWith('AABAAB'), `${quand} s : ${suites.join(' ')}`).toBe(true); expect(suites.every(q => 'AAB'.startsWith(q)), suites.join(' ')).toBe(true); expect(suites.filter(q => q !== 'AAB').length).toBeLessThanOrEqual(1);
    }
  });

  it('pris par le forgeron : la salle recommence à son entrée, la petite robe et le seau à leur place', () => {
    const { w, r, qui, pietiner, input } = start('start', { bag: [] }); r.walkTo(250, 200, { veiled: true }); expect(pietiner(40)).toBe(true); expect(r.until(() => w.watchers.some(v => v.anim === 'avale'), 5)).toBe(true); expect(r.until(() => w.revenu && !w.player.frozen, 14)).toBe(true); input.injectMove({ x: 0, y: 0 });
    expect(w.watchers).toHaveLength(4); expect(qui('forgeron').anim).toBe('forge'); expect(w.checkpointId).toBe('start'); expect(w.flags.fonderie).toBeUndefined(); expect(w.objects.filter(q => q.model === 'habit' || q.model === 'seau')).toHaveLength(2);
  });

  it('seconde issue : le chariot avancé, toute la forge s\'incline, ils ouvrent et cherchent celui qui a sonné ; pris, on recommence la salle', () => {
    const { w, r, saves, gone, avancer, sonner, obj, pietiner, repris, geants, o, e } = start('porte'), y0 = obj('chariot')!.pos.y, encore = () => { avancer(); sonner(770, 270); expect(r.until(() => w.flags.fonderie === -1, 12)).toBe(true); };
    sonner(790, 278); r.wait(3); expect(w.flags.fonderie).toBeUndefined(); expect(r.until(() => dort(o) && o.anim === 'dort_debout', 20)).toBe(true); // de là, il déborde du mur
    avancer(); expect(obj('chariot')!.pos.y).toBeLessThan(y0); sonner(770, 270); expect(r.until(() => [o, e].every(v => v.anim === 'salue'), 6)).toBe(true); expect(r.until(() => w.flags.fonderie === -1, 12)).toBe(true); expect(w.grace).toBeLessThan(0);
    expect(r.until(() => saves.at(-1)?.checkpoint === 'chasse', 5)).toBe(true);
    // ils ont ouvert pour la grande cloche : l'un reste incliné, l'autre va la chercher, et sa main ne trouve qu'une robe vide. Alors seulement les deux se tournent vers lui, avant de venir
    expect(r.until(() => o.anim === 'main_leurre', 8)).toBe(true); expect(e.anim).toBe('salue'); expect(Math.hypot(o.pos.x - obj('chariot')!.pos.x, o.pos.y - obj('chariot')!.pos.y)).toBeLessThan(50); expect(w.player.frozen).toBe(false);
    expect(r.until(() => [o, e].every(v => v.anim === 'alert'), 6)).toBe(true); expect(w.inEcho).toBe(false); expect(r.until(() => [o, e].some(v => /ecoute|cherche/.test(v.state)), 2)).toBe(true); expect(w.player.frozen).toBe(false);
    // il reste planté là où il a sonné, puis court : on le prend
    expect(pietiner()).toBe(true); repris(); expect(w.checkpointId).toBe('porte'); expect(obj('chariot')!.pos.y).toBe(y0); expect(Math.hypot(w.player.pos.x - FONDERIE.spawn.porte!.x, w.player.pos.y - FONDERIE.spawn.porte!.y)).toBeLessThan(40);
    const compris = () => r.until(() => geants().every(v => v.anim === 'alert'), 14); encore(); expect(compris()).toBe(true);
    // prudent, à pas de loup, par le sud ; les deux font leur ronde pour de vrai
    for (let k = 0; k < 3 && !gone.length; k++) { if (w.flags.fonderie !== -1) { r.until(() => !w.player.frozen, 12); if (!w.player.hasHelmet) { r.use('casque'); r.wait(3); } encore(); compris(); } r.press('veil', true); r.wait(12); r.press('veil', false); /* sans un geste sous la cape : ils viennent, touchent, et repartent */ r.until(() => geants().every(v => Math.abs(v.pos.x - G.porte.cx) > 120), 20); r.walkTo(740, 268, { veiled: true, seconds: 40 }); r.walkTo(806, 172, { veiled: true, seconds: 40 }); r.walkTo(798, 140, { seconds: 4 }); r.wait(3); r.until(() => !w.player.frozen || gone.length > 0, 10); } expect(gone).toEqual(['lampes']);
  });

  it('pendant qu\'ils cherchent quelqu\'un dans la grande robe vide, rien ne nous retient : on sort, et c\'est du seuil qu\'on les voit comprendre', () => {
    const { w, r, gone, avancer, sonner, o, e } = start('porte'); avancer(); sonner(770, 270); expect(r.until(() => o.anim === 'walk' && w.flags.fonderie === -1, 14)).toBe(true); let vu = false; const voir = () => { vu ||= [o, e].every(v => v.anim === 'alert'); if (!vu) expect(gone).toEqual([]); return gone.length > 0; };
    for (const [x, y] of [[826, 236], [806, 176], [796, 140]] as const) r.walkTo(x, y, { seconds: 4 }); expect(o.anim).not.toBe('alert'); expect(r.until(voir, 14)).toBe(true); expect(vu).toBe(true); expect(gone).toEqual(['lampes']);
  });

  it('fermer le jeu pendant la prise n\'y échappe pas : la partie rouvre au début de la salle, chaque chose à sa place', () => {
    // au travail, par le forgeron : la petite robe déjà ramassée retourne au pied du soufflet
    const { w, r, saves, pietiner, obj } = start('start', { bag: [] }); w.hero.teleport({ x: 240, y: 366 }); r.wait(.3); expect(r.pick('habit')).toBe(true); w.hero.teleport({ x: 250, y: 200 }); r.wait(.3); expect(pietiner(40)).toBe(true); r.step(); expect(w.watchers.some(v => v.anim === 'avale' && v.animTime > .3)).toBe(false); expect(obj('habit')).toBeUndefined();
    const d = saves.at(-1)!; expect(d).toMatchObject({ level: 'fonderie', checkpoint: 'start', bag: [], salle: { checkpoint: 'start', morts: 1 } }); const b = start(d.checkpoint, d); b.r.wait(3); expect(b.w.player.frozen).toBe(false); expect(b.w.player.bag).not.toContain('habit'); expect(b.w.objects.filter(q => q.model === 'habit' || q.model === 'seau')).toHaveLength(2); const n = saves.length; expect(r.until(() => w.revenu, 14)).toBe(true); expect(saves[n]!.salle!.morts).toBe(1);
    // et pendant la chasse
    const c = start('chasse', { flags: { ...VU, fonderie: -1 } }); c.r.wait(1); c.w.hero.teleport({ x: c.o.pos.x + 40, y: c.o.pos.y + 34 }); expect(c.pietiner(60)).toBe(true); c.r.step(); const e = c.saves.at(-1)!; expect(e).toMatchObject({ checkpoint: 'chasse', flags: { fonderie: -1 }, salle: { morts: 1 } }); const f = start(e.checkpoint, e); f.r.wait(1); expect(f.w.player.frozen).toBe(false); expect([f.o, f.e].every(v => v.state === 'ronde')).toBe(true);
  });

  it('la cape : la même règle qu\'au dortoir, porte fermée ou pendant la chasse', () => {
    for (const bouge of [false, true]) {
      // réveillé par une course à ses pieds, il vient ; voilé sans un geste, on n'est plus là
      const { w, r, o, e, input } = start('porte'); r.walkTo(660, 184); r.press('sprint', true); for (let i = 0; i < 1800 && [o, e].every(dort); i++) { input.injectMove({ x: Math.floor(i / 30) % 2 ? -1 : 1, y: 0 }); r.step(); } input.injectMove({ x: 0, y: 0 }); r.press('sprint', false); expect([o, e].every(dort)).toBe(false);
      r.press('veil', true); expect(r.until(() => [o, e].some(v => v.anim === 'effleure' && v.state === 'script'), 14)).toBe(true); r.wait(1.8);
      if (bouge) { r.walkTo(w.player.pos.x - 60, w.player.pos.y + 20, { veiled: true, seconds: 1.5 }); expect(r.until(() => [o, e].some(v => v.anim === 'avale'), 4)).toBe(true); } else { r.wait(12); expect(w.player.frozen).toBe(false); expect(w.player.pos.y).toBeLessThan(200); expect([o, e].every(dort)).toBe(true); expect(w.flags.fonderie).toBeUndefined(); }
    }
    const { w, r } = start('chasse'); r.press('veil', true); r.wait(1); w.hero.teleport({ x: 640, y: 230 }); r.wait(60); expect(w.player.frozen).toBe(false); expect(Math.round(w.player.pos.x)).toBe(640);
  });

  it('où que soit le chariot, et d\'où qu\'on sonne à bonne distance, la bonne figure reste la bonne', () => {
    for (const cran of [0, 1, 2]) for (const [x, y] of [[M.place, 240], [712, 256], [742, 270]] as const) { const { composer, sonner, reponse } = start('porte', { flags: { ...VU, fonderie_porte: 1, fonderie_cran: cran } }); composer(); sonner(x, y); expect(reponse(), `cran ${cran}, de ${x},${y}`).toBe('juste'); }
  });

  it('la veillée se joue en entier, rend tout, et se quitte', () => {
    const { w, r, log, qui } = start('start', { flags: { echo_encoche: 1 } }), feux = w.lights.map(l => l.intensity), n = w.objects.length, /** la barre éclaire le marteau levé et chaque coup : on attend un instant où il ne fait ni l'un ni l'autre */ rendus = () => r.until(() => w.lights.every((l, i) => l.intensity === feux[i]), 9); r.walkTo(250, 210); r.helmet(true); expect(r.echo(70)).toBe(true); expect(w.flags.echo_veillee).toBe(1); r.wait(1); expect(w.puppets.size).toBe(0); expect(rendus()).toBe(true); expect(w.objects.length).toBe(n); expect(log.filter(l => /knock/.test(l)).length).toBeGreaterThanOrEqual(3);
    // il ne se rejoue pas : là où il était, une cloche fait maintenant venir celui qui frappe
    r.ring(); r.wait(2); expect(w.inEcho).toBe(false); expect(r.until(() => qui('forgeron').anim === 'forge_laisse', 6)).toBe(true);
    // et l'on en sort quand on veut
    const b = start('start', { flags: { echo_encoche: 1 } }); b.r.walkTo(250, 210); b.r.ring(); expect(b.r.until(() => b.w.inEcho, 2)).toBe(true); b.r.wait(12); b.r.tap('cancel'); b.r.wait(2); expect(b.w.inEcho).toBe(false); expect(b.r.until(() => b.w.lights.every((l, i) => l.intensity === feux[i]), 9)).toBe(true); expect(b.w.player.frozen).toBe(false);
  });

  it('à chaque souffle le four éclaire plus loin et la robe bouge ; prise ou portée ailleurs, elle est comme avant', () => {
    const { w, r, obj } = start('start', { bag: [] }), four = w.lights.find(l => l.id === 'four')!, robe = () => obj('habit')!; Object.assign(robe().pos, { x: 214, y: 364, z: 0 }); let clair = 0, sombre = 9, bouge = 0, calme = 0;
    r.until(() => { clair = Math.max(clair, four.intensity); sombre = Math.min(sombre, four.intensity); if (robe().image) bouge++; else calme++; return false; }, 9.2); expect(clair / sombre).toBeGreaterThan(1.25); expect(bouge / 60).toBeGreaterThan(1.5); expect(calme / 60).toBeGreaterThan(3);
    robe().pos.x = 400; bouge = 0; r.wait(2); r.until(() => { if (robe().image) bouge++; return false; }, 5); expect(bouge).toBe(0);
  });

  it('le souvenir de la porte ne se joue qu\'une fois, au premier coup ; puis le vrai géant refait le geste', () => {
    const { w, r, sonner, reponse, o } = start('porte', { flags: {} }); sonner(M.place, 250); expect(r.until(() => w.inEcho, 2)).toBe(true); expect(r.until(() => !w.inEcho, 20)).toBe(true); expect(w.flags.echo_encoche).toBe(1); expect(reponse()).toBe('cherche'); expect(r.until(() => dort(o) && o.anim === 'dort_debout', 20)).toBe(true);
    r.ring(); r.wait(1.5); expect(w.inEcho).toBe(false); expect(reponse()).toBe('cherche');
  });

  it('chaque point de passage se reprend', () => {
    const a = start('start'); a.composer(); a.avancer(); a.r.walkTo(620, 262); a.r.walkTo(700, 262); a.r.wait(1); const porte = a.saves.find(s => s.checkpoint === 'porte')!; expect(porte).toBeDefined();
    // enregistré à l'arrivée devant la porte ; on y repose, on sauve de nouveau à l'issue
    a.sonner(M.place, 250); a.r.until(() => a.saves.at(-1)!.checkpoint === 'ouverte', 40); const b = start('ouverte', a.saves.at(-1)); expect(Math.abs(b.obj('habit')!.pos.x - M.place)).toBeLessThan(3); /* le géant l'a remmené au bout de sa voie avant d'ouvrir */ expect(b.obj('chariot')!.pos.y).toBe(G.chariot.crans[G.chariot.depart]); b.r.wait(2); b.sortir(); expect(b.gone).toEqual(['lampes']);
    const c = start('porte', porte); expect(c.w.player.pos.x).toBeCloseTo(FONDERIE.spawn.porte!.x, 0); c.composer(); c.sonner(M.place, 250); expect(c.r.until(() => c.w.flags.fonderie === 1, 24)).toBe(true);
    const d = start('chasse', { flags: { ...VU, fonderie: -1 } }); d.r.wait(1); expect([d.o, d.e].every(v => v.state === 'ronde')).toBe(true); expect(d.w.objects.some(q => d.w.pickable(q))).toBe(false); expect(d.w.room.solids.some(s => inPoly(s, G.porte.cx, 140))).toBe(false);
    // un point inconnu ramène à l'entrée
    const f = start('nulle_part'); expect(Math.round(f.w.player.pos.x)).toBe(Math.round(FONDERIE.spawn.start!.x));
  });

  it('les refus ne se ressemblent pas : trop grand, il saute en arrière ; trop petit, quatre petites tapes ; de travers, le seau branle. Et jamais il ne tourne le dos à la marche', () => {
    const essai = (sx: number, y: number, de: number) => {
      const q = start('porte'), { w, r, o, log } = q; expect(r.pick('seau')).toBe(true); expect(r.place('habit', M.place, y)).not.toBeNull(); w.player.bag = w.player.bag.filter(i => i !== 'seau'); w.addObject('seau', { x: sx, y, z: q.obj('habit')!.pos.z + 19 }, 0, 1, { pickable: true }); w.objects.at(-1)!.pos.x = sx; r.wait(2); r.stow(); r.walkTo(M.place, de); r.wait(.5); expect(q.obj('seau')!.pos.x).toBe(sx); log.length = 0; r.ring();
      const x0 = o.pos.x, clips = new Set<string>(); let recul = 0, dos = 0, bouge = 0; r.until(() => { clips.add(o.anim); recul = Math.max(recul, x0 - o.pos.x); if (Math.cos(o.cap ?? 0) < .5) dos++; if (q.obj('seau')!.pos.x !== sx) bouge++; return dort(o) && o.anim === 'dort_debout' && clips.size > 3; }, 26); expect(o.pos.x).toBeCloseTo(FONDERIE.spawn.geant_o!.x, 5); expect(q.obj('seau')!.pos.x).toBe(sx); return { clips, recul, dos, bouge, log: [...log] };
    };
    const n = (l: string[], id: string) => l.filter(s => s.includes(id)).length, trop = essai(M.place, 170, 206), bas = essai(M.place, 192, 276), travers = essai(M.place + 7, 170, 250);
    expect([...trop.clips]).toContain('main_trop'); expect([...bas.clips]).toContain('main_bas'); expect([...travers.clips]).toContain('main_tete'); expect([trop.dos, bas.dos, travers.dos]).toEqual([0, 0, 0]);
    expect(trop.recul).toBeGreaterThan(12); expect(bas.recul).toBeLessThan(8); expect(travers.recul).toBeLessThan(8); expect(travers.bouge).toBeGreaterThan(20); expect(trop.bouge + bas.bouge).toBe(0);
    expect(n(trop.log, 'beam')).toBe(1); expect(n(bas.log, 'spoon')).toBeGreaterThanOrEqual(4); expect(n(bas.log, 'beam') + n(travers.log, 'beam')).toBe(0); expect(n(travers.log, 'bell_cracked')).toBeGreaterThan(3); expect(n(trop.log, 'bell_cracked') + n(bas.log, 'bell_cracked')).toBe(0);
  });

  it('monté sur la marche pour la première fois, on sait en cinq secondes et demie que ce n\'est pas nous', () => {
    const { w, r, o } = start('porte'); r.walkTo(M.place, 168); const t = w.time; expect(r.until(() => o.anim === 'main_tete' && o.animTime >= 1, 9)).toBe(true); expect(w.time - t).toBeLessThan(5.6);
  });

  it('la porte ouverte : la petite pile reste comme on l\'a faite, et le géant a remmené le chariot du passage', () => {
    const { w, r, e, obj, avancer, composer, sonner } = start('porte'); avancer(); avancer(); expect(obj('chariot')!.pos.y).toBe(G.chariot.crans[1]); composer(); const la = () => [obj('habit')!, obj('seau')!].map(q => [q.pos.x, q.pos.y, q.pos.z].map(Math.round).join()), avant = la();
    sonner(M.place, 250); expect(r.until(() => w.flags.fonderie === 1, 26)).toBe(true); let seul = 0, y = obj('chariot')!.pos.y; r.until(() => { const c = obj('chariot')!.pos; if (c.y !== y && Math.hypot(e.pos.x - c.x, e.pos.y - c.y) > 44) seul++; y = c.y; return !w.room.solids.some(s => inPoly(s, G.porte.cx, 140)); }, 40);
    expect(seul).toBe(0); expect(y).toBe(G.chariot.crans[G.chariot.depart]); r.wait(5); expect(la()).toEqual(avant); expect(obj('seau')!.pos.z).toBeGreaterThan(obj('habit')!.pos.z + 8); expect(w.objects.some(q => w.pickable(q))).toBe(false);
  });

  it('debout sur la voie quand il remmène le chariot, on est écarté, jamais pris dedans', () => {
    for (const dx of [-18, 0, 6, 14, 24, 40]) {
      const { w, r, obj, avancer, composer, sonner } = start('porte'), p = w.player; avancer(); avancer(); composer(); sonner(M.place, 250); expect(r.until(() => w.flags.fonderie === 1, 26)).toBe(true); r.until(() => !p.frozen, 20); w.hero.teleport({ x: G.chariot.x + dx, y: 238 });
      r.until(() => !w.room.solids.some(s => inPoly(s, G.porte.cx, 140)), 40); const c = obj('chariot')!.pos; expect(c.y).toBe(G.chariot.crans[G.chariot.depart]); expect(Math.abs(p.pos.x - c.x) < G.chariot.demi.x + 5 && Math.abs(p.pos.y - c.y) < G.chariot.demi.y + 5, `${dx}`).toBe(false); expect(r.walkTo(G.porte.cx, 196), `${dx}`).toBeLessThan(6);
    }
  });

  it('la première fois qu\'on nous rejoint à la forge, il tire la cape sur lui et ne bouge plus ; il ne se découvre qu\'au premier coup de marteau. La fois d\'après, on est pris', () => {
    const { w, r, qui, geants } = start('start', { bag: [], flags: { ...VU, forge_cape: 0 } }), f = qui('forgeron'), p = w.player; r.walkTo(150, 210, { seconds: 8 }); const venir = () => { r.ring(); r.until(() => p.frozen, 12); return p.frozen; };
    expect(venir()).toBe(true); expect(w.flags.forge_cape).toBe(1); expect(r.until(() => p.anim === 'veiled', 2)).toBe(true); const la = { ...p.pos }; let touche = 0; expect(r.until(() => { if (f.anim === 'effleure') touche++; return !p.frozen; }, 30)).toBe(true); expect(touche).toBeGreaterThan(60); expect(p.anim).toBeNull(); expect(Math.hypot(p.pos.x - la.x, p.pos.y - la.y)).toBeLessThan(1); expect(f.anim).toBe('forge'); expect(f.animTime).toBeLessThan(2.4); expect(w.revenu).toBe(false);
    expect(venir()).toBe(true); expect(r.until(() => [...geants(), f, qui('ecouteur')].some(v => v.anim === 'avale'), 6)).toBe(true);
  });

  it('on monte soi-même sur la marche : la main passe l\'encoche, se pose sur lui, tâte sa cape, et le laisse ; rien ne le punit', () => {
    for (const cloche of [false, true]) {
      const { w, r, o, e } = start('porte'); r.helmet(cloche); expect(r.walkTo(M.place, 168)).toBeLessThan(3); expect(w.player.z).toBe(M.h); r.ring(); const clip = cloche ? 'main_tete_c' : 'main_tete'; expect(r.until(() => o.anim === clip, 14)).toBe(true); r.step(2); expect(w.watcherAI.look(o).clip).toBe(`${clip}_e`);
      // il n'est tenu que le temps de la main, juste sous elle
      let tenu = 0; r.until(() => { if (w.player.frozen) tenu++; if (o.animTime > 1.2 && o.animTime < 3.5) { expect(Math.abs(w.player.pos.x - M.place)).toBeLessThan(3); expect(w.player.z).toBe(M.h); } return o.anim !== clip; }, 9); expect(tenu / 60).toBeGreaterThan(3); expect(tenu / 60).toBeLessThan(4.5); expect(w.player.anim).toBeNull();
      expect(r.until(() => dort(o) && o.anim === 'dort_debout', 9)).toBe(true); expect(dort(e)).toBe(true); expect(w.flags.fonderie).toBeUndefined(); expect(w.revenu).toBe(false); expect(r.walkTo(M.place, 214)).toBeLessThan(3); expect(w.player.z).toBe(0);
    }
    // sans même sonner : il s'y tient un instant, et on lui répond ; s'il en descend avant la main, elle ne trouve personne
    const { r, o, reponse } = start('porte'); r.walkTo(M.place, 168); expect(r.until(() => o.anim === 'main_va', 6)).toBe(true); r.walkTo(M.place, 214); expect(reponse()).toBe('cherche');
  });

  it('collé au chariot ou quelques pas plus bas, le même coup de cloche dit la même chose', () => {
    for (const cran of [0, 1, 2]) for (const dx of [0, -15, 28]) for (const dy of [18, 26, 44]) { const { w, r, o } = start('porte', { flags: { ...VU, fonderie_porte: 1, fonderie_cran: cran } }); w.hero.teleport({ x: G.chariot.x + dx, y: Math.min(283, G.chariot.crans[cran]! + dy) }); r.ring(); expect(r.until(() => o.anim === 'salue', 4), `cran ${cran}, ${dx}, ${dy}`).toBe(true); }
  });

  it('le chariot se prend par n\'importe quel point de son image, la grande cloche comprise', () => {
    for (const z of [4, 20, 40, 54]) for (const dx of [-6, 0, 7]) { const { r, obj, w } = start('porte'); r.walkTo(G.chariot.x + 4, 270); const c = obj('chariot')!; r.aim(c.pos.x + dx, c.pos.y, z); r.step(3); expect(w.hand.target, `${dx}, ${z}`).toEqual({ kind: 'hotspot', id: 'chariot_s' }); r.tap('use'); r.wait(2); expect(obj('chariot')!.pos.y).toBe(G.chariot.crans[2]); }
  });

  it('sonner à portée du forgeron le fait venir au premier coup, marteau ou pas, après une bonne seconde de signe ; celui des moules aussi', () => {
    for (const quand of [.6, 4.4]) { const { w, r, qui } = start('start', { bag: [] }), f = qui('forgeron'), g = w.level.peur!; r.wait(14); r.walkTo(110, 236, { veiled: true }); r.until(() => f.anim === 'forge' && Math.abs(f.animTime - quand) < .05, 14); r.ring(); expect(r.until(() => f.anim === 'forge_guette', 4)).toBe(true); const t = w.time; expect(f.state).toBe('script'); expect(r.until(() => f.anim === 'forge_laisse', 5)).toBe(true); expect(w.time - t).toBeGreaterThan(1); expect(r.until(() => f.state !== 'script', 4)).toBe(true); expect(g.danger!(w)).toBeGreaterThan(.3); }
    const { w, r, qui } = start('start', { bag: [] }), l = qui('ecouteur'); r.wait(14); w.hero.teleport({ x: 540, y: 300 }); r.wait(.2); r.ring(); expect(r.until(() => l.state === 'ecoute' || l.state === 'cherche', 5)).toBe(true);
  });

  it('frôlé, celui des moules se dresse d\'abord : on voit qui nous a entendus, et un pas de côté suffit encore', () => {
    for (const fuit of [false, true]) {
      const { w, r, qui, input } = start('start', { bag: [], flags: { vu_cape: 1, forge_cape: 1 } }), l = qui('ecouteur'); r.wait(3); r.until(() => l.anim === 'listen' && l.state === 'ronde', 20); w.hero.teleport({ x: l.pos.x, y: l.pos.y - 34 }); let signe = 0;
      for (let n = 0; n < 300 && l.anim !== 'avale'; n++) { const pres = Math.hypot(l.pos.x - w.player.pos.x, l.pos.y - w.player.pos.y); input.injectMove({ x: 0, y: signe ? (fuit ? -1 : 0) : pres > 20 ? 1 : 0 }); r.step(1); if (l.anim === 'alert' || l.state === 'ecoute') signe += 1 / 60; if (fuit && signe > .7) break; }
      expect(signe).toBeGreaterThan(.6); expect(w.player.frozen).toBe(!fuit); if (!fuit) expect(l.anim).toBe('avale');
    }
  });

  it('le chariot avance et recule d\'un cran à la fois, et s\'arrête devant ce qu\'on a posé', () => {
    const { w, r, obj, avancer } = start('porte'), y = () => obj('chariot')!.pos.y; for (let i = 2; i >= 0; i--) { avancer(); expect(y()).toBe(G.chariot.crans[i]); } expect(r.use('chariot_s')).toBe(false); r.use('chariot_n'); r.wait(1.8); expect(y()).toBe(G.chariot.crans[1]); expect(w.player.frozen).toBe(false);
    expect(r.place('habit', 790, 234)).not.toBeNull(); r.stow(); r.use('chariot_n'); r.wait(1.8); expect(y()).toBe(G.chariot.crans[1]); expect(w.player.frozen).toBe(false); expect(r.pick('habit')).toBe(true);
    // un appui donné pendant que le chariot roule n'est pas perdu, quel que soit son rythme
    for (const n of [14, 20, 27, 33, 40]) { const { r, obj, w } = start('porte'); r.use('chariot_s'); r.step(n); r.tap('use'); r.wait(4); expect(obj('chariot')!.pos.y, `${n} images`).toBe(G.chariot.crans[1]); expect(w.player.frozen).toBe(false); }
  });

  it('d\'où qu\'on prenne le chariot, collé à son flanc ou à son coin, le héros finit toujours par être rendu', () => {
    // il visait un point trop près du coin, le mur l'en repoussait à chaque pas : il marchait sur place, sans fin, tenu par la scène
    for (const cran of [3, 1]) for (const dir of ['chariot_s', 'chariot_n']) for (const x of [762, 772, 778, 802, 808, 818]) for (const dy of [-23, -18, -8, 0, 8, 17, 22]) {
      const { w, r, obj } = start('porte', { bag: [], flags: { ...VU, fonderie_cran: cran } }), y0 = G.chariot.crans[cran]!; w.hero.teleport({ x, y: y0 + dy }); r.step(2); const h = w.hotspots.find(q => q.id === dir)!; if (!h.enabled) continue;
      w.level.onUse!(w, dir); r.step(2); const ici = `cran ${cran}, ${dir}, de ${x},${y0 + dy}`; expect(r.until(() => !w.player.frozen, 6), ici).toBe(true); expect(obj('chariot')!.pos.y, ici).not.toBe(y0);
    }
  });

  it('entre le soufflet et la première chape, aucun creux où l\'on entre sans pouvoir passer', () => {
    // au bas du creux, à hauteur de la première chape : il monte droit, et rien ne l'avale
    const plein = (x: number, y: number) => FONDERIE.solids.some(q => inPoly(q, x, y)); for (let x = G.soufflet.x1 + 2; x < G.chapes[0].x - 2; x += 3) for (const y of [344, 350, 356]) expect(plein(x, y), `${x}, ${y}`).toBe(true);
  });
  it('les braises et l\'enclume ne se jettent pas aux pieds un rond noir plus large qu\'elles', () => {
    const feux = FONDERIE.lights.filter(l => /^(braise\d|enclume)$/.test(l.id)); expect(feux).toHaveLength(G.braises.length + 1);
    for (const l of feux) {
      const dessous = FONDERIE.occluders.filter(o => o.kind === 'cyl' && Math.hypot(o.x - l.pos.x, o.y - l.pos.y) < 6); expect(dessous, l.id).toHaveLength(1);
      // le rond que la flamme, posée au-dessus, dessine au sol autour de ce qui la porte
      const o = dessous[0]!; if (o.kind === 'cyl') expect(o.r * l.pos.z / (l.pos.z - o.z1), l.id).toBeLessThan(9);
    }
  });
});
