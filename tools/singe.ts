/**
 * LE SINGE : joue n'importe comment, longtemps, avec de vraies entrées, et signale ce qui ne devrait jamais arriver.
 *   npx tsx tools/singe.ts [lieu] [graine ou plage 1-4] [minutes de jeu] [parties.json : départ à chaque point de reprise]
 * FINIR=1 : après le chaos, résout le lieu pour prouver qu'on n'est jamais enfermé. SON=knock : liste chaque départ de ce son.
 * Une ligne par genre de problème, avec le nombre de fois et la première : graine, seconde, geste.
 */
import { readFileSync } from 'node:fs';
import type { ItemId, SaveData, SfxOpts, Silence } from '../src/core/types';
import { VIEW_H, VIEW_W } from '../src/core/types';
import { MODELS } from '../src/art/models/index';
import { createInput } from '../src/input/input';
import type { Level } from '../src/levels/api';
import arche from '../src/levels/arche';
import atelier from '../src/levels/atelier';
import foyer from '../src/levels/foyer';
import murs from '../src/levels/murs';
import coulisses from '../src/levels/coulisses';
import { COULISSES_GEO } from '../src/levels/coulisses.room';
import attelage from '../src/levels/attelage';
import { AIGUILLE, BUTE, CHEVET, CRANS, PASSAGE, POSTE, queue, suivant } from '../src/levels/attelage.room';
import fenetre from '../src/levels/fenetre';
import route from '../src/levels/route';
import { crete, pli } from '../src/levels/route.room';
import cour from '../src/levels/cour';
import dehors from '../src/levels/dehors';
import dessous from '../src/levels/dessous';
import dortoir from '../src/levels/dortoir';
import grenier from '../src/levels/grenier';
import { PLAN, place } from '../src/levels/grenier.room';
import fond from '../src/levels/fond';
import fonderie from '../src/levels/fonderie';
import lampes from '../src/levels/lampes';
import { LAMPES } from '../src/levels/lampes.room';
import lavoir from '../src/levels/lavoir';
import porte from '../src/levels/porte';
import puits from '../src/levels/puits';
import salle from '../src/levels/salle';
import { HOMME, SALLE_GEO } from '../src/levels/salle.room';
import seuil from '../src/levels/seuil';
import toits from '../src/levels/toits';
import { inPoly } from '../src/world/geom';
import { REACH } from '../src/world/hand';
import { createWorld, type GameWorld } from '../src/world/index';
import { Nav } from '../src/world/nav';
import { quietAudio } from '../src/world/quiet';
import { Robot } from '../src/world/robot';
import { DEBOUT } from '../src/world/items';
import { dormeur } from '../tests/dortoir.robot';
import { rang } from '../tests/grenier.robot';
import { bodies } from '../tests/world.kit';

/** `vent` : ce que le vent balance, et qui a le droit de bouger seul. `tendu` : ce qu'un lieu garde sans que ce soit un objet posé. */
export const LIEUX: Record<string, { make: () => Level; bag: ItemId[]; vent?: string[]; tendu?: (w: GameWorld) => string[] }> = { foyer: { make: foyer, bag: [] }, fond: { make: fond, bag: [] }, coulisses: { make: coulisses, bag: [] }, route: { make: route, bag: [] }, attelage: { make: attelage, bag: [] }, fenetre: { make: fenetre, bag: [] }, grenier: { make: grenier, bag: [], tendu: w => w.objects.filter(o => o.model === 'veilleuse' && !w.pickable(o)).map(o => o.model) }, dessous: { make: dessous, bag: [] }, fonderie: { make: fonderie, bag: [], tendu: w => w.flags.fonderie ? ['habit', 'seau'] : [] }, cour: { make: cour, bag: [], tendu: w => w.objects.some(o => o.model === 'grand_manteau' && !w.pickable(o)) ? ['grand_manteau'] : [], vent: ['grand_manteau', 'manteau_linge', 'poisson_tole', 'barque', 'tas_barque', 'lampe_fenetre'] }, puits: { make: puits, bag: [] }, lavoir: { make: lavoir, bag: ['balle', 'chaise', 'manteau'] }, seuil: { make: seuil, bag: ['seau', 'manteau', 'chaise', 'balle'] }, dehors: { make: dehors, bag: ['manteau'] }, arche: { make: arche, bag: ['manteau', 'chaise'] }, toits: { make: toits, bag: [], vent: ['cage'], tendu: w => w.flags.toits_drap ? ['drap'] : [] }, dortoir: { make: dortoir, bag: [] }, murs: { make: murs, bag: [] }, atelier: { make: atelier, bag: [], vent: ['grand_cerfvolant'], tendu: w => w.objects.filter(o => !w.pickable(o)).map(o => o.model) }, porte: { make: porte, bag: ['grand_cerfvolant', 'bobine'], vent: ['grand_cerfvolant'], tendu: w => w.objects.filter(o => !w.pickable(o)).map(o => o.model) }, lampes: { make: lampes, bag: [] }, salle: { make: salle, bag: ['mannequin'] } };
const ACTIONS = ['use', 'lantern', 'helmet', 'bell', 'veil', 'raise', 'sprint', 'rotR', 'rotL', 'flip', 'slot1', 'slot2', 'slot3', 'slot4', 'cancel'] as const;

/** `voie` : laquelle des deux issues le parcours veut (parcours.page.ts) ; sans elle, la plus courte. */
type Aide = (r: Robot, w: GameWorld, input: ReturnType<typeof createInput>, libre: () => void, voie?: 'douce' | 'dure') => void;
const leve = (r: Robot, s: number, n = 2) => { for (let i = 0; i < n; i++) { r.press('raise', true); r.wait(s); r.press('raise', false); r.wait(.45); } };
const pousse = (r: Robot, input: ReturnType<typeof createInput>, y: number, f: () => boolean, s = 12) => { input.injectMove({ x: 0, y }); r.until(f, s); input.injectMove({ x: 0, y: 0 }); r.wait(.2); };
const prend = (r: Robot, w: GameWorld, ...l: ItemId[]) => { for (const i of l) if (!w.player.bag.includes(i)) { if (!w.player.bag.includes(null)) { const autre = w.player.bag.find(b => b && !l.includes(b)); if (autre) for (const [x, y] of [[0, 26], [26, 0], [-26, 0], [0, -26]] as const) if (r.place(autre, w.player.pos.x + x, w.player.pos.y + y)) break; } r.pick(i); } };
export const SOLUTION: Record<string, Aide> = {
  dehors: (r, w) => { r.until(() => !w.player.frozen, 14); r.walkTo(700, 236, { near: 6, seconds: 60 }); r.walkTo(990, 234, { near: 6, seconds: 60 }); r.wait(20); },
  coulisses: (r, w, input, libre) => {
    r.stow(); r.until(() => w.lamps.length > 0, 8); /* un souvenir tout juste fini : la lampe d'aujourd'hui se rallume */ if (w.checkpointId === 'start') {
      // pourquoi le petit attend là : sans ce souvenir, personne ne tourne la roue
      const c = COULISSES_GEO.croix.petite; if (!w.flags.echo_coulisses_attente) { r.walkTo(c.x + 6, c.y + 30, { seconds: 20 }); r.ring(); r.until(() => w.inEcho, 4); libre(); }
      // ce qui traîne devant le mur du treuil ferait d'autres ombres
      if (!w.lantern.carried) { if (w.lamps[0]!.carried) r.putLamp(480, 330); r.takeLantern(); }
      for (const o of [...w.objects]) if (w.pickable(o) && o.model !== 'cerceau' && o.pos.x > 540 && o.pos.x < 760) { if (!w.player.bag.includes(null)) { r.place(w.player.bag[0]!, 440, 340); r.stow(); } r.pick(o.uid); r.stow(); }
      prend(r, w, 'cerceau'); r.stow(); r.place('cerceau', 640, 296); r.stow(); r.putLantern(596, 360); r.takeLamp('rampe'); r.putLamp(686, 360); r.notch('rampe', 0); r.until(() => w.checkpointId !== 'start', 20); libre();
    }
    // sans le petit, la salle ne se joue pas : elle nous renverrait le chercher ici
    prend(r, w, 'mannequin'); r.stow(); r.takeLantern(); r.walkTo(836, 278, { seconds: 20 }); pousse(r, input, -1, () => w.player.frozen, 3); libre();
  },
  route: (r, w, input, libre) => {
    r.stow(); r.takeLantern(); const c = w.checkpointId, va = (id: Parameters<typeof pli>[0], ...l: (readonly [number, number])[]) => { const p = pli(id); for (const [x, y] of l) { r.walkTo(p.x + x, p.y + y, { near: 3, seconds: 12 }); r.wait(2); libre(); } }, tient = (a: 'raise' | 'veil') => { r.press(a, true); r.wait(.9); r.press(a, false); r.wait(4.6); };
    const crete2 = (id: 'start' | 'faille' | 'arbre') => { const p = pli(id), x = p.x + p.passe; r.walkTo(x, crete(p, x) + 16, { near: 4, seconds: 12 }); pousse(r, input, -1, () => w.checkpointId !== c, 4); r.wait(2); libre(); };
    if (c === 'start') { va('start', [258, 400], [406, 372], [572, 330], [700, 232], [656, 192]); crete2('start'); }
    else if (c === 'faille') { if (w.player.pos.y > 250) { va('faille', [276, 300], [362, 300]); tient('raise'); va('faille', [358, 192]); } crete2('faille'); }
    else if (c === 'arbre') { if (w.player.pos.y > 700) { va('arbre', [186, 344], [350, 336]); r.ring(); r.wait(7); va('arbre', [350, 180]); } va('arbre', [207, 170]); crete2('arbre'); }
    else { if (c === 'champ') { va('champ', [118, 290], [262, 240]); tient('veil'); r.until(() => !w.player.frozen, 14); input.injectMove({ x: 1, y: 0 }); r.until(() => w.checkpointId === 'portes', 14); input.injectMove({ x: 0, y: 0 }); r.wait(2); } va('champ', [762, 160]); r.use('porte1'); r.wait(4.4); r.walkTo(pli('champ').x + 766, 634, { seconds: 4 }); input.injectMove({ x: .1, y: -1 }); r.wait(3); input.injectMove({ x: 0, y: 0 }); libre(); }
  },
  attelage: (r, w, input, libre, voie) => {
    r.stow(); r.takeLantern(); const f = w.flags, c = () => f.at_cran ?? 0, l = () => w.watchers.filter(v => v.id.startsWith('haleur')), calme = () => { if (!l().length) return; r.press('veil', true); r.until(() => !l().length, 40); r.press('veil', false); r.wait(.2); };
    r.press('veil', false); libre();
    if (w.player.pos.y > 330) { r.walkTo(230, 470, { near: 6, seconds: 8 }); } if (w.player.pos.x < queue(c()) - 20) {
      calme(); const m = 330 + 56 * c(); r.walkTo(m, 262, { near: 5, seconds: 12 }); libre(); if (w.player.pos.x > queue(c()) - 20) return; r.ring(); r.wait(2.2); r.walkTo(330 + 56 * c() - 8, 304, { near: 4 }); r.press('veil', true); r.until(() => l()[0]?.state === 'retour', 40); let n = 0;
      while (l()[0] && w.player.pos.x < queue(c()) + 4 && n++ < 2400) { const v = l()[0]!, s = w.ambience.sunDir, p = w.player.pos, x = v.pos.x + s.x / s.y * 48 - p.x, y = Math.min(306, v.pos.y + 48) - p.y, d = Math.hypot(x, y); input.injectMove(d < 2 ? { x: 0, y: 0 } : { x: x / d * Math.min(1, d / 6), y: y / d * Math.min(1, d / 6) }); r.step(); }
      input.injectMove({ x: 0, y: 0 }); r.press('veil', false); r.wait(.3); libre(); if (w.player.pos.x < queue(c()) - 30) return;
    }
    if (!f.at_aig && c() <= BUTE) { calme(); r.walkTo(Math.max(queue(c()) + 20, AIGUILLE.levier.x), AIGUILLE.levier.y + 18, { near: 5 }); r.use('levier'); r.wait(1.4); libre(); }
    // un seul : on s'écarte ; deux : on passe sous celui du rail ; un en travers : on passe quand il est de l'autre côté
    const passer = () => { const v = l()[0]; if (!v) return; const x = w.player.pos.x; if (v.path.length > 1) { if (x > POSTE.x + 40) return; r.walkTo(POSTE.x - 92, 300, { near: 6 }); r.until(() => v.anim === 'listen' && v.pos.y < 250, 14); r.walkTo(POSTE.x + 76, 300, { near: 6 }); }
      else if (l().length > 1) { r.wait(1.6); const [bas, haut] = [...l()].sort((a, b) => b.pos.y - a.pos.y); if (bas && haut) r.walkTo(x + Math.sign(haut.pos.x - bas.pos.x) * 130, 300, { near: 6 }); } else r.walkTo(x + (v.pos.x > x ? -74 : 74), 298, { near: 6 }); };
    for (let i = 0; i < 12 && c() < CRANS; i++) { passer(); calme(); const vers = suivant(c()); r.walkTo(queue(vers) + 300, 270, { near: 6 }); r.ring(); r.until(() => c() === vers, 9); r.until(() => l().length > 0, 8); passer(); calme(); libre(); }
    if (w.player.pos.x < POSTE.x) passer();
    if (voie === 'douce' && !f.vieil_eteigneur) { calme(); for (let i = 0; i < 6 && (f.at_roule ?? 0) < 3; i++) { r.use('cloche'); r.wait(1.2); } r.walkTo(CHEVET.x + 4, CHEVET.y, { near: 3 }); r.ring(); r.wait(2.4); r.use('bois'); for (let i = 0; i < 2; i++) { r.step(22); r.tap('use'); } r.wait(.9); leve(r, .8); r.press('veil', true); r.wait(1.1); r.press('veil', false); r.wait(.5); libre(); }
    calme(); r.walkTo(1790, 236, { near: 4 }); r.walkTo(PASSAGE.x - 6, 190, { near: 4, seconds: 6 }); pousse(r, input, -1, () => w.player.frozen, 4); r.wait(4); libre();
  },
  dessous: (r, w, input, libre, voie) => {
    r.stow(); const lampe = (x: number, y: number) => { r.takeLantern(); if (x > 420 && w.player.pos.x < 420) r.walkTo(460, 200); r.putLantern(x, y); }, au = (c: string) => w.checkpointId === c; if (au('start')) { lampe(166, 248); r.until(() => au('pont'), 12); libre(); }
    if (!w.flags.dessous) { lampe(640, 232); r.wait(1.6); if (voie === 'dure') { r.walkTo(744, 170); r.tap('use'); r.step(30); r.tap('use'); } else r.walkTo(676, 206); r.until(() => au('porte'), 16); libre(); }
    r.takeLantern(); r.walkTo(744, 184); pousse(r, input, -1, () => w.player.frozen, 3); libre();
  },
  fonderie: (r, w, _input, libre, voie) => {
    r.stow(); const a = (id: string) => w.watchers.find(v => v.id === id)!, reste = (x: number, y: number) => Math.hypot(w.player.pos.x - x, w.player.pos.y - y);
    // repris, sa petite cloche a roulé à deux pas : il ne s'en va jamais sans elle
    const sienne = () => { if (!w.player.hasHelmet && w.hotspots.some(h => h.id === 'casque')) { r.use('casque'); r.until(() => w.player.hasHelmet && !w.player.frozen, 10); } }; if (w.player.pos.x < 200 || w.flags.fonderie) sienne();
    /** au pas du marteau : il ne marche que pendant que le métal chante */
    const rythme = (x: number, y: number, s = 80) => { const fin = w.time + s; while (reste(x, y) > 6 && w.time < fin && !w.player.frozen) { const f = a('forgeron'); if (f.anim !== 'forge') { r.press('veil', true); r.until(() => f.anim === 'forge', 40); r.press('veil', false); } else if (f.animTime > .05 && f.animTime < 2.4) r.walkTo(x, y, { seconds: 2.8 - f.animTime, near: 4 }); else r.step(); } };
    if (!w.flags.fonderie && voie === 'dure') {
      if (w.player.pos.x < 560) { rythme(290, 286); rythme(476, 284); rythme(600, 262); } for (let k = 0; k < 3 && (w.flags.fonderie_cran ?? 3) > 2; k++) { r.use('chariot_s'); r.wait(1.8); }
      for (let k = 0; k < 3 && !w.flags.fonderie; k++) { r.walkTo(770, 270); r.ring(); r.wait(1); libre(); r.until(() => !!w.flags.fonderie, 24); } r.wait(2);
    } else if (!w.flags.fonderie) {
      // la petite robe attend déjà sur la marche ; il ne manque que le seau
      if (w.player.pos.x < 440) { rythme(290, 286); rythme(476, 284); } prend(r, w, 'seau'); r.stow(); if (w.player.pos.x < 560) rythme(600, 262);
      const o = a('geant_o'); r.until(() => o.anim === 'dort_debout', 40); if (w.player.bag.includes('habit')) r.place('habit', 730, 170); r.place('seau', 730, 170, 0, 1); r.stow(); r.walkTo(730, 250); r.ring(); r.until(() => !!w.flags.fonderie, 45); libre(); r.until(() => w.checkpointId === 'ouverte', 30);
    }
    if (w.flags.fonderie! < 0) { r.walkTo(520, 268, { veiled: true, seconds: 60 }); r.until(() => ['geant_o', 'geant_e'].every(id => a(id).state === 'ronde' && Math.abs(a(id).pos.x - 790) > 120), 40); r.walkTo(740, 268, { veiled: true, seconds: 40 }); r.walkTo(806, 172, { veiled: true, seconds: 40 }); } else r.walkTo(806, 172);
    r.walkTo(798, 140, { seconds: 4 }); r.wait(3); libre();
  },
  cour: (r, w, input, libre, voie) => {
    // oubliée dans la ruelle, elle se reprend comme on est venu : en attendant sous le porche que le géant s'éloigne
    if (!w.lantern.carried && w.lantern.pos.x < 300 && w.player.pos.x > 300) { const g = w.watchers[0]!; r.walkTo(350, 266); r.until(() => g.state === 'ronde' && g.facing < 0 && g.pos.x < 200, 60); r.walkTo(162, 232, { veiled: true }); r.press('veil', true); r.until(() => g.state === 'ronde' && g.pos.x > 225, 60); r.press('veil', false); }
    r.stow(); r.takeLantern(); const v = w.watchers[0]!, moudre = () => { r.use('treuil'); r.press('use', true); r.wait(12); r.press('use', false); r.wait(.3); };
    if (w.flags.cour === undefined) {
      if (w.player.pos.x < 300) { r.walkTo(162, 232, { veiled: true }); r.press('veil', true); r.until(() => v.state === 'ronde' && v.pos.x < 110, 60); r.press('veil', false); r.walkTo(420, 262); }
      if (!w.flags.cour_barque) { moudre(); if (!w.flags.cour_barricade) { r.use('taquet'); r.wait(1); /* le fracas l'attire : immobile dans le noir, le temps qu'il cherche et qu'il rentre */ r.walkTo(744, 292, { veiled: true }); r.press('veil', true); r.wait(6); r.until(() => v.state === 'ronde' && v.pos.x < 260, 90); r.press('veil', false); } moudre(); } libre();
      if (w.flags.cour === undefined && voie === 'dure') {
        if (!w.objects.some(o => o.model === 'grand_manteau' && w.pickable(o)) && !w.player.bag.includes('grand_manteau')) { r.use('manteau'); r.wait(1); }
        for (const b of [...w.player.bag]) if (b && b !== 'grand_manteau' && b !== 'chapeau' && w.player.bag.filter(q => !q).length < 2) { r.place(b, w.player.pos.x - 60, w.player.pos.y + 20); r.stow(); } prend(r, w, 'grand_manteau', 'chapeau'); r.place('grand_manteau', 744, 252); r.place('chapeau', 744, 252); r.stow(); r.takeLantern(); r.walkTo(742, 291); input.injectMove({ x: 0, y: -.3 }); r.step(3); input.injectMove({ x: 0, y: 0 }); r.wait(.4); leve(r, .45); libre(); r.until(() => w.flags.cour === -1, 60); libre();
      }
      if (w.flags.cour === undefined) { if (w.player.bag.includes(null) && w.objects.some(o => o.model === 'grand_manteau' && w.pickable(o))) r.pick('grand_manteau'); else if (!w.player.bag.includes(null) && !w.player.bag.includes('grand_manteau')) { r.place(w.player.bag[0]!, w.player.pos.x + 20, w.player.pos.y); r.stow(); r.pick('grand_manteau'); }
        if (w.player.bag.includes('grand_manteau')) { r.use('corde'); r.wait(1); } r.use('corde'); r.walkTo(572, 262); r.wait(1); for (let i = 0; i < 2; i++) { r.press('raise', true); r.wait(.45); r.press('raise', false); r.wait(.4); } r.wait(1); libre(); r.press('cancel', true); r.press('cancel', false); }
    }
    r.takeLantern(); r.walkTo(470, 236); r.walkTo(470, 180); r.walkTo(661, 128, { seconds: 12 }); r.wait(3); libre();
  },
  arche: (r, w, input, libre, voie) => {
    r.stow(); r.takeLantern(); const coups: Record<string, number[]> = { m2: [.55, .55], m4: [.55, .55], m1: [.55], m5: [] };
    if (!w.flags.arche_porte) { if (w.player.pos.y < 250) r.walkTo(w.player.pos.x, 300); for (const id of ['m2', 'm4', 'm1', 'm5']) { r.use(id); for (const g of coups[id]!) { r.wait(g - 3 / 60); r.tap('use'); } r.wait(3); } r.until(() => !!w.flags.arche_porte, 6); r.wait(5); libre(); }
    if (voie === 'douce' && w.flags.rue !== 1 && w.player.pos.x < 1200) { r.walkTo(1060, 282); r.until(() => w.objects.some(o => o.model === 'pot') && w.objects.some(o => o.model === 'manteau'), 20); libre(); prend(r, w, 'manteau', 'pot'); r.stow(); r.place('manteau', 1128, 260); r.place('pot', 1128, 260, 4); r.stow(); r.putLantern(1128, 302); r.until(() => w.flags.rue === 1, 8); libre(); r.takeLantern(); }
    if (w.player.pos.x < 1200) { r.walkTo(1044, 253, { near: 3 }); pousse(r, input, -1, () => w.checkpointId === 'place', 8); r.wait(1.2); }
    r.walkTo(1462, 262, { seconds: 12 }); r.wait(34); libre();
  },
  grenier: (r, w, input, libre, voie) => {
    const g = rang(r, w, input); r.stow(); if (w.player.z > 0) { g.sortir(); libre(); return; } if (!w.lantern.carried) r.takeLantern();
    // d'abord les places vides de la file, avec n'importe quelle lampe qui n'y est pas ; de l'autre côté, on rentre avec la lampe
    const vides = () => [2, 3, 4, 5, 6, 7, 8, 9, 13, 14].filter(n => !g.juste(n)), libres = () => w.objects.filter(o => o.model === 'veilleuse' && w.pickable(o));
    const est = (x: number) => x > 640, poser = (n: number) => { r.wait(1.3); if (!w.player.bag.includes('veilleuse')) { const o = libres().filter(q => est(q.pos.x) === g.estLa() && (q.pos.y > 600 || q.pos.x < 122 || est(q.pos.x))).sort((a, b) => Math.abs(a.pos.x - place(n).x) - Math.abs(b.pos.x - place(n).x))[0]; if (o) r.pick(o.uid); } r.stow(); const o = g.lampe(place(n).x, place(n).y); if (o && !g.juste(n) && Math.hypot(o.pos.x - place(n).x, o.pos.y - place(n).y) < 13) { r.pick(o.uid); r.stow(); } r.place('veilleuse', place(n).x, place(n).y); r.stow(); };
    for (let k = 0; k < 14; k++) {
      const v = vides(), a = g.estLa(), ici = v.find(n => (n > 9) === a); if (ici !== undefined) { poser(ici); continue; } if (v.length) { if (a) g.rentrer(); else g.traverser(); continue; }
      if (!a && voie === 'dure' && !w.player.bag.includes('veilleuse')) { g.voler(0); r.stow(); g.traverser(false); continue; }
      if (!a) { g.traverser(); continue; } if (g.juste(15)) { if (g.monter()) { r.wait(1); g.sortir(); libre(); } return; } poser(15); if (!g.juste(15) && !w.player.bag.includes('veilleuse')) g.rentrer();
    }
  },
  porte: (r, w, input, libre, voie) => {
    const pousser = (id: string) => { r.use(id); r.wait(.4); libre(); }; if (!w.lantern.carried) r.takeLantern(); r.stow();
    if (w.checkpointId === 'start') { r.walkTo(270, 372); r.wait(1); libre(); } const f = w.flags;
    // la grande cloche poussée d'un seul rang : son ombre avale l'autre
    if (!f.porte_fin && voie === 'dure') { if (!f.porte_clou) { prend(r, w, 'grand_cerfvolant', 'bobine'); r.stow(); r.use('clou4'); r.wait(.4); } for (let k = 0; k < 5 && f.porte_cran !== 2; k++) r.use('bobine'); for (let k = 0; k < 4 && f.porte_cloche !== 2; k++) pousser('cloche_o'); r.stow(); r.walkTo(300, 410); r.until(() => !!f.porte_fin, 120); }
    if (!f.porte_fin) { if (f.porte_clou && f.porte_clou !== 4) r.use(`clou${f.porte_clou - 1}`); for (let k = 0; k < 4 && (f.porte_cloche ?? 3) > 0; k++) pousser('cloche_o'); if (!f.porte_clou) { prend(r, w, 'grand_cerfvolant', 'bobine'); r.stow(); r.use('clou3'); r.wait(.4); } for (let k = 0; k < 5 && f.porte_cran !== 3; k++) r.use('bobine'); r.stow(); r.walkTo(300, 410); r.until(() => !!f.porte_fin, 40); }
    r.until(() => w.checkpointId === 'ouverte', 60); libre(); if (!f.porte_pas) { r.walkTo(214, 330); r.walkTo(148, 292, { near: 4 }); r.until(() => !!f.porte_pas, 30); libre(); } r.walkTo(112, 262, { near: 4 }); input.injectMove({ x: 0, y: -1 }); r.until(() => w.player.frozen, 3); input.injectMove({ x: 0, y: 0 }); r.wait(8);
  },
  fenetre: (r, w, input, libre) => {
    const c = () => w.checkpointId; r.press('veil', false); if (c() === 'start' || c() === 'plaine') {
      if (!w.player.helmet) { if (w.player.pos.y > 760) { for (const [x, y] of [[478, 925], [462, 850], [500, 780]] as const) r.walkTo(x, y, { near: 4, seconds: 6 }); } for (let k = 0; k < 4 && !w.player.helmet; k++) { r.tap('helmet'); r.wait(1.2); } }
      for (let k = 0; k < 80 && w.warm; k++) { const a = w.warm.pos, p = w.player.pos, x = a.x - p.x, y = a.y - p.y, d = Math.hypot(x, y); if (d < 26) break; input.injectMove({ x: x / d, y: y / d }); r.wait(.15); input.injectMove({ x: 0, y: 0 }); } r.tap('helmet'); r.wait(4); libre();
    }
    for (let k = 0; k < 3; k++) { r.tap('use'); r.wait(2); libre(); r.wait(.5); }
  },
  foyer: (r, w, input, libre) => {
    r.stow(); const dehors = () => w.player.pos.y > 400;
    if (dehors() && w.checkpointId === 'start') { r.until(() => w.puppets.has('elle') || !!w.hotspots.find(h => h.id === 'porte')?.enabled, 12); if (!w.puppets.has('elle')) { r.walkTo(408, 588, { near: 5 }); r.use('porte'); r.until(() => w.puppets.has('elle') && !w.player.frozen, 25); } r.walkTo(380, 580, { near: 4 }); r.until(() => w.checkpointId === 'ouverte', 60); libre(); }
    if (dehors()) { r.walkTo(408, 582, { near: 4 }); pousse(r, input, -1, () => !dehors(), 14); libre(); r.wait(2); }
    if (!w.lantern.carried) r.takeLantern(); r.walkTo(309, 302, { near: 6 }); if (w.checkpointId !== 'trappe') { r.use('trappe'); r.until(() => w.checkpointId === 'trappe' && !w.player.frozen, 60); } r.walkTo(309, 300, { near: 5 }); pousse(r, input, -1, () => w.player.frozen, 4); r.wait(6); libre();
  },
  fond: (r, w, input, libre, voie) => {
    // au retour de la frise, c'est l'ombre qui obéit : le héros, lui, reste figé jusqu'au bout
    if (/^(retour|jeu|eclipse|matin)$/.test(w.checkpointId)) {
      if (w.checkpointId === 'retour') { r.wait(3); input.injectMove({ x: -1, y: 0 }); r.wait(1.4); input.injectMove({ x: 0, y: 0 }); r.wait(4); if (voie !== 'dure') { leve(r, .6); r.until(() => w.checkpointId === 'jeu', 90); } }
      r.wait(200); return;
    }
    const la = (id: 'manteau' | 'balle') => w.objects.find(o => o.model === id), ici = (id: 'manteau' | 'balle') => { const o = la(id); return !!o && Math.hypot(o.pos.x - 402, o.pos.y - 204) < 7; };
    if (w.checkpointId !== 'pret') {
      r.stow(); if (w.lantern.pos.z > 50 && !w.player.hasLantern) { if (w.player.z < 90) { r.walkTo(572, 206); pousse(r, input, -1, () => w.player.z >= 95.9); } r.wait(3); r.takeLantern(); }
      if (w.player.z > 0) pousse(r, input, 1, () => w.player.z < .1); if (w.lantern.carried || Math.hypot(w.lantern.pos.x - 408, w.lantern.pos.y - 246) > 1) { r.takeLantern(); r.putLantern(412, 254); r.wait(1.5); }
      if (!ici('manteau') || !ici('balle') || la('manteau')!.flip) { prend(r, w, 'balle', 'manteau'); r.place('manteau', 404, 204); r.place('balle', 404, 204); } r.until(() => w.checkpointId === 'pret', 10);
    }
    libre(); input.injectMove({ x: 0, y: 0 }); r.wait(2); pousse(r, input, 1, () => false, 1); input.injectMove({ x: 1, y: 0 }); r.wait(6); input.injectMove({ x: 0, y: 0 }); libre();
  },
  murs: (r, w, input, libre) => {
    // tout droit, au joystick : chercher son chemin dans une image aussi longue coûte trop cher
    r.stow(); const n = (x: number) => w.room.screens.find(q => x < q.x1 + 20)?.y ?? 286, va = (x: number) => { for (let k = Math.abs(x - w.player.pos.x) * 3 + 300; k > 0 && Math.abs(x - w.player.pos.x) > 3; k--) { const q = w.player.pos; input.injectMove({ x: Math.sign(x - q.x), y: Math.max(-1, Math.min(1, (n(q.x) + 26 - q.y) / 12)) }); r.step(1); } input.injectMove({ x: 0, y: 0 }); r.step(1); };
    const f = w.flags, seul = () => !f.murs_pont && w.player.pos.x < 800; if (seul()) { r.takeLantern(); va(690); r.putLantern(704, 268); r.wait(1); r.walkTo(740, 246, { near: 3 }); r.wait(1); r.walkTo(880, 246, { near: 4 }); }
    if (!w.lantern.carried) { va(w.lantern.pos.x); r.takeLantern(); } va(2760); r.wait(3); if (w.checkpointId !== 'ouvert') { r.walkTo(2840, 308, { near: 3 }); r.wait(1); for (let i = 0; i < 2; i++) { r.press('raise', true); r.wait(.7); r.press('raise', false); r.wait(.5); } r.until(() => w.checkpointId === 'ouvert', 40); r.wait(1); }
    r.walkTo(2840, 300, { near: 3 }); pousse(r, input, -1, () => w.player.frozen, 4); r.wait(3); libre();
  },
  atelier: (r, w, _, libre, voie) => {
    r.stow(); r.takeLantern(); if (voie === 'dure' && w.flags.derniere !== 2) { r.walkTo(232, 200); const h = w.hotspots.find(q => q.id === 'main')!; r.approach(h.x, h.y, 20); r.aim(h.x, h.y); r.press('use', true); r.until(() => w.flags.derniere === 2, 100); r.wait(12); r.press('use', false); r.wait(1); }
    if (!w.flags.derniere) { r.walkTo(232, 200); r.use('main'); r.press('use', true); r.wait(1.4); r.press('use', false); r.wait(1); r.aim(252, 180); r.press('use', true); r.wait(6); r.press('use', false); r.wait(1); }
    prend(r, w, 'grand_cerfvolant', 'bobine'); r.stow(); r.walkTo(150, 174); r.use('porte'); r.wait(4); libre();
  },
  puits: (r, w, input, libre) => {
    r.stow(); const haut = () => { r.walkTo(572, w.room.screens.find(s => s.id === 'mur')!.y + 10); pousse(r, input, -1, () => w.player.z >= 95.9); };
    if (w.player.z > 0) { if (w.flags.puits_echelle) { pousse(r, input, -1, () => w.player.frozen, 3); return; } if (r.use('crochet')) { r.wait(4); return; } pousse(r, input, 1, () => w.player.z < .1); }
    r.takeLantern(); if (!w.flags.puits_echelle) { prend(r, w, 'balle', 'chaise'); if (!w.flags.puits_ami) { r.putLantern(300, 272); r.walkTo(330, 228); r.until(() => !!w.flags.puits_ami, 12); r.wait(3); r.takeLantern(); } r.putLantern(572, 298); r.place('chaise', 572, 262, 8); r.place('balle', 542, 224); r.walkTo(600, 300); r.until(() => r.state().solids.includes('echelle'), 14); haut(); r.use('crochet'); r.wait(4); pousse(r, input, 1, () => w.player.z < .1); r.takeLantern(); }
    prend(r, w, 'chaise', 'manteau'); haut(); pousse(r, input, -1, () => w.player.frozen, 3); r.until(() => !w.player.frozen, 6); libre();
  },
  lavoir: (r, w, _input, libre) => {
    const v = w.watchers[0]!, calme = () => { r.walkTo(120, 214, { veiled: true }); r.until(() => v.state === 'ronde' && v.pos.x > 640, 100); }; r.stow(); if (!w.flags.lavoir_roue) r.takeLantern();
    if (!w.flags.lavoir_roue) {
      if (w.player.pos.x > 526) { r.use('roue'); r.wait(8); libre(); return; }
      r.until(() => v.state === 'ronde' || v.state === 'dort', 60); if (v.state === 'dort') { r.walkTo(250, 336); r.echo(50); r.until(() => !w.braziers[0]!.lit && !w.player.frozen, 50); }
      prend(r, w, 'chaise'); r.place('chaise', 484, 298, 4); calme(); r.kindle('B1'); r.walkTo(250, 180, { veiled: true }); r.until(() => ['ecoute', 'cherche'].includes(v.state) && v.pos.x < 330, 100); r.kindle('B2'); r.putLantern(450, 298); r.until(() => r.state().solids.includes('pont'), 16); r.walkTo(530, 298, { seconds: 2 }); r.walkTo(586, 298, { seconds: 8 }); r.use('roue'); r.until(() => v.state === 'retour' || w.inSnuff, 40); libre(); return;
    }
    // pris, tout serait à refaire : on ne repasse le pont que lui loin, et la flamme couverte
    if (!w.lantern.carried || !w.player.bag.includes('seau')) { r.press('veil', true); r.until(() => v.state === 'ronde' && (v.pos.x > 690 || v.pos.x < 300), 120); r.press('veil', false); r.takeLantern(); prend(r, w, 'seau'); r.walkTo(620, 298, { veiled: true }); r.press('veil', true); }
    if (!w.flags.lavoir_herse) { r.until(() => v.pos.x < 420 && v.state === 'ronde', 100); r.press('veil', false); prend(r, w, 'seau'); r.walkTo(800, 300); r.place('seau', 832, 231); r.kindle('B3'); r.until(() => !!w.flags.lavoir_herse, 14); libre(); }
    r.takeLantern(); r.walkTo(950, 142, { seconds: 14 }); r.wait(3); libre();
  },
  seuil: (r, w, input, libre) => {
    r.stow(); if (!w.flags.seuil && !w.flags.seuil_fuite) { if (!w.flags.seuil_volets) { r.use('volets'); r.wait(2); } r.takeLantern(); if (!w.objects.some(o => o.model === 'manteau') && !w.player.bag.includes('manteau')) { r.use('coffre'); r.wait(3); } const tete: ItemId = w.player.bag.includes('balle') || w.objects.some(o => o.model === 'balle') ? 'balle' : 'pot'; prend(r, w, 'manteau', tete); r.place('manteau', 716, 166); r.place(tete, 716, 166, tete === 'pot' ? 4 : 0); r.putLantern(716, 252); r.wait(8); for (const c of ['porte', 'porte_e', 'porte']) { r.use(c); r.wait(.9); } r.until(() => !!w.flags.seuil, 6); libre(); }
    if (w.flags.seuil_fuite && !w.flags.seuil) { r.use('porte'); r.until(() => !!w.flags.seuil, 30); libre(); }
    r.takeLantern(); r.walkTo(715, 176, { near: 5 }); pousse(r, input, -1, () => w.player.frozen, 3); r.wait(3); libre();
  },
  toits: (r, w, input, libre) => {
    r.stow(); r.takeLantern(); const d = w.flags.toits_drap; if (w.player.z > 60) { input.injectMove({ x: .8, y: 0 }); r.wait(.8); r.until(() => { const x = w.player.pos.x; input.injectMove({ x: x < 709 ? .5 : x > 719 ? -.5 : 0, y: -1 }); return w.player.frozen; }, 9); input.injectMove({ x: 0, y: 0 }); r.wait(2); return; }
    if (d && d !== 3) { r.use('drap'); r.wait(1); } if (!w.flags.toits_drap) { prend(r, w, 'drap'); r.stow(); r.use('corde2'); r.wait(1); }
    if (!r.state().solids.includes('echelle')) { r.walkTo(570, 268); r.wait(.6); for (let k = 0; k < 4; k++) { r.press('raise', true); r.wait(.45); r.press('raise', false); r.wait(.4); if (k % 2) r.wait(1); } r.wait(6); } // deux fenêtres closes rouvertes
    r.walkTo(658, 265); r.press('veil', true); r.until(() => r.state().solids.includes('echelle'), 25); r.press('veil', false); r.walkTo(664, 263, { near: 1 }); pousse(r, input, -1, () => w.player.z >= 87.9, 8); libre();
  },
  dortoir: (r, w, input, libre) => {
    const d = dormeur(r, w, input); if (w.player.hasLantern) { r.walkTo(1000, 236, { seconds: 14 }); r.until(() => w.player.anim === 'lit_dort', 20); } if (w.player.frozen) d.lever(); d.clochette(); r.wait(6); if (d.chambre() && d.nef()) d.porte(); libre();
  },
  lampes: (r, w, input, libre, voie) => {
    const N = 316, dehors = () => /^(coin|miroir)$/.test(w.checkpointId), pres = (d: number) => w.checkpointId !== 'nuit' && w.watchers.some(v => v.id.startsWith('ronde') && Math.hypot(v.pos.x - w.player.pos.x, v.pos.y - w.player.pos.y) < (v.state === 'dort' ? 70 : v.state === 'script' ? 68 : d));
    /** l'un d'eux approche : la cape, et plus un geste */
    const va = (x: number, y: number, near = 5) => { for (let i = 0; i < 500 && Math.hypot(w.player.pos.x - x, w.player.pos.y - y) > near + 2; i++) { if (w.player.frozen) { r.until(() => !w.player.frozen, 12); casque(); } if (w.player.pos.y > N && pres(w.player.hasLantern ? 136 : 96)) { r.press('veil', true); r.until(() => !pres(w.player.hasLantern ? 152 : 112) || w.player.frozen, 60); r.press('veil', false); r.step(4); } else r.walkTo(x, y, { near, seconds: .4 }); } };
    const casque = () => { if (!w.player.hasHelmet && w.hotspots.some(h => h.id === 'casque')) { r.use('casque'); r.wait(1.5); } }, lampe = () => { if (!w.flags.lampes_notre) { const h = w.hotspots.find(q => q.id === 'lanterne'); if (!h) return; for (let k = 0; k < 4 && !w.player.frozen; k++) { va(h.x, h.y, 3); r.until(() => !pres(70), 20); r.tap('lantern'); r.wait(.1); } libre(); } else if (!w.lantern.carried) { va(w.lantern.pos.x, w.lantern.pos.y + 14, 8); r.takeLantern(); } };
    r.stow(); casque();
    // l'ombre de l'échelle, jusqu'à la trappe
    if (!dehors() && voie === 'dure' && !w.flags.souffrant) { lampe(); va(724, N + 34); r.walkTo(724, 286, { near: 6 }); const J = LAMPES.spawn.juste!, T = LAMPES.spawn.trappe!; r.putLantern(J.x, J.y); r.wait(2.5); r.walkTo(T.x, T.y + 4, { near: 3 }); input.injectMove({ x: 0, y: -1 }); r.until(() => w.flags.souffrant === -1, 14); input.injectMove({ x: 0, y: 0 }); r.wait(3); libre(); r.until(dehors, 20); libre(); if (!dehors()) return; }
    if (!dehors() && w.flags.souffrant !== 1) { if (w.player.z > 0) { input.injectMove({ x: 0, y: 1 }); r.until(() => w.player.z === 0 || w.player.frozen, 6); input.injectMove({ x: 0, y: 0 }); libre(); } lampe(); va(724, N + 34); r.walkTo(724, 286, { near: 6 }); r.walkTo(842, 236, { near: 6 }); r.press('veil', true); r.until(() => w.flags.souffrant === 1, 40); r.press('veil', false); libre(); }
    if (!dehors() && w.flags.souffrant === 1) { r.until(() => w.checkpointId === 'nuit', 20); lampe(); for (let k = 0; k < 2 && w.player.hasHelmet; k++) { r.walkTo(322, N + 28, { near: 4, seconds: 40 }); r.tap(w.lantern.carried && w.player.hasLantern ? 'lantern' : 'helmet'); r.wait(.2); libre(); r.wait(.3); } r.walkTo(900, 420, { near: 6, seconds: 30 }); r.walkTo(1104, N + 40, { near: 5, seconds: 20 }); r.wait(8); r.walkTo(1144, N + 10, { near: 4, seconds: 12 }); input.injectMove({ x: 0, y: -1 }); r.until(() => w.player.frozen, 6); input.injectMove({ x: 0, y: 0 }); r.until(dehors, 10); libre(); }
    if (dehors()) { r.wait(2); libre(); r.takeLantern(); r.wait(.5); casque(); r.use('flaque'); libre(); }
  },
  salle: (r, w, input, libre, voie) => {
    const G = SALLE_GEO, N = G.nord, A = G.axe, etape = () => w.flags.sl_etape ?? 0, suivre = (n: number, s = 60) => { r.until(() => etape() > n, s); libre(); }, prends = () => { if (w.lamps[0]!.carried) r.putLamp(G.sienne.x, G.sienne.y); r.stow(); if (!w.lantern.carried) r.takeLantern(); }, tout = (...l: ItemId[]) => { for (const id of l) if (!w.player.bag.includes(id)) { r.pick(id); r.stow(); } };
    for (let k = 0; k < 14; k++) {
      // tant que le petit manque, l'ouest reste ouvert : on retourne le chercher
      const n = etape(), l = w.lamps[0]!; if (n < 8 && !w.player.bag.includes('mannequin') && !w.objects.some(o => o.model === 'mannequin')) { prends(); r.walkTo(30, N + 68); input.injectMove({ x: -1, y: 0 }); r.wait(6); input.injectMove({ x: 0, y: 0 }); libre(); return; }
      if (n === 0) { prends(); r.stow(); if (!l.lit) { r.approach(l.pos.x, l.pos.y, 28); r.aim(l.pos.x, l.pos.y, 8); r.step(2); r.tap('use'); } suivre(n); }
      else if (n === 1) { tout('mannequin'); r.place('mannequin', HOMME.x, N + 46); r.stow(); r.putLantern(HOMME.x, N + 120); suivre(n); }
      else if (n === 2) { prends(); r.ring(); r.wait(1); libre(); suivre(n, 20); }
      else if (n === 3) {
        // premier temps : le châssis à mi-chemin de la lanterne, son ombre autour de la marque ; second temps : sa lampe, haute, devant les carreaux
        const x = G.marque.x; if (w.flags.sl_fen === undefined) { tout('cape_theatre'); r.place('cape_theatre', x, N + 50); r.stow(); if (!w.lantern.carried) r.takeLantern(); r.putLantern(x, N + 94); r.until(() => w.flags.sl_fen !== undefined, 8); r.wait(4); if (w.flags.sl_fen === undefined) continue; }
        if (w.lantern.carried) r.putLantern(250, N + 96); if (!l.carried) r.takeLamp('rampe'); r.putLamp(x, N + 24); r.notch('rampe', 2); if (!l.lit) { r.approach(l.pos.x, l.pos.y, 28); r.aim(l.pos.x, l.pos.y, 8); r.step(2); r.tap('use'); } suivre(n);
      }
      else if (n === 4) { prends(); tout('mannequin'); r.place('mannequin', G.croix.x, G.croix.y); r.stow(); r.walkTo(166, N + 126); r.walkTo(172, N + 58, { seconds: 9 }); suivre(n, 20); }
      else if (n === 5) { prends(); for (let i = 0; i < 2; i++) { r.hold('raise', 14); r.step(16); } r.wait(.6); r.use('porte'); r.step(23); r.tap('use'); suivre(n); }
      else if (n === 6) suivre(n);
      // le chapeau qui a roulé retourne sur la veste : personne ne le demande
      else if (voie === 'douce' && !w.flags.acteur) { tout('chapeau_plume'); r.place('chapeau_plume', G.portant.x - 12, G.portant.y + 16); r.stow(); r.wait(3); if (!w.flags.acteur) return; }
      else if (n === 7 && voie === 'douce') { prends(); r.putLantern(A - 10, N + 100); suivre(n, 90); }
      else { prends(); r.use('trappe'); r.wait(12); libre(); return; }
    }
  },
};

export function singe(lieu: string, graine: number, minutes: number, depart?: SaveData) {
  let s = graine * 7919 + 13; const rnd = () => { s = (s * 16807) % 2147483647; return s / 2147483647; }, pick = <T>(l: readonly T[]) => l[Math.floor(rnd() * l.length)]!, entre = (a: number, b: number) => a + (b - a) * rnd();
  const trouve = new Map<string, { n: number; quand: string }>(), sons = new Map<string, number[]>(), saves: SaveData[] = [], input = createInput(), ici = LIEUX[lieu]!; let tu: Silence | null = null, tuT = 0, gel = 0, t = 0, geste = 'entrée', fini = false, repos = false, horsVue = 0;
  const dis = (genre: string, detail = '') => { const q = trouve.get(genre); if (q) q.n++; else trouve.set(genre, { n: 1, quand: `graine ${graine}, ${t.toFixed(0)} s, ${geste}${detail ? ' : ' + detail : ''}` }); };
  const audio = { ...quietAudio(), sfx: (id: string, o: SfxOpts = {}) => { if (/^step_|cape|lantern_swing|drip|ui_|watcher_step/.test(id) || (id === 'item_rotate' && (geste === 'tourne' || geste === 'pose'))) return; if (process.env.SON === id) console.log(t.toFixed(2), geste, w.inEcho ? 'souvenir' : '', id, JSON.stringify(o)); const k = `${id}${o.of ? ' ' + String(o.of) : ''}`, l = sons.get(k) ?? []; l.push(t); while (l.length && l[0]! < t - 6) l.shift(); sons.set(k, l); if (l.length === 13 && l[0]! > t - 6) dis(`son répété : ${k}`, `13 fois en ${(t - l[0]!).toFixed(1)} s${repos ? ', sans rien toucher' : ''}`); }, hush: (q: Silence | null) => { tu = q; tuT = 0; } };
  const w = createWorld({ audio, input, models: MODELS, chars: bodies(), neuf: () => ici.make(), onSave: d => { saves.push(structuredClone(d)); }, onGoto: () => { fini = true; }, onEnd: () => { fini = true; } });
  if (depart) { saves.push(depart); w.enter(ici.make(), depart.checkpoint, structuredClone(depart)); } else w.enter(ici.make(), 'start', { bag: [...ici.bag], grace: 0, flags: {}, journal: [], playSeconds: 0 });
  const tout = () => [...w.player.bag.filter(Boolean), ...w.objects.filter(o => w.pickable(o)).map(o => DEBOUT[o.model] ?? o.model), ...(ici.tendu?.(w) ?? [])].sort().join(' '); let inventaire = '', pris = false, morts = 0, resout = false;
  const step = () => {
    input.update(); w.step(); t += 1 / 60; const m = w.reprise.salle?.morts ?? 0; const meurt = m > morts; morts = m; if (meurt) inventaire = ''; if (meurt && resout) throw new Error('mort'); // la salle recommence : chaque chose est rentrée chez elle
    const p = w.player, c = w.camera.pos;
    for (const [n, v] of Object.entries({ x: p.pos.x, y: p.pos.y, z: p.z, cx: c.x, cy: c.y, lx: w.lantern.pos.x, ly: w.lantern.pos.y, lz: w.lantern.pos.z })) if (!Number.isFinite(v)) dis('valeur folle : ' + n);
    if (w.inSnuff || w.jour.active || p.anim === 'snuffed' || (p.anim === 'fall' && p.frozen)) pris = true; // pris aussi par les gardiens qu'un lieu mène lui-même
    gel = p.frozen && !w.inEcho ? gel + 1 / 60 : 0; if (gel > 60 && !fini) { dis('héros gelé plus de 60 s'); gel = -1e6; }
    if (tu) { tuT += 1 / 60; if (tuT > 45 && !p.frozen && !w.inEcho) { dis('silence qui ne finit pas', JSON.stringify(tu)); tuT = -1e6; } }
    if (!p.frozen && !w.camera.focus && !w.inSnuff) { const sx = p.pos.x - c.x, sy = p.pos.y - p.z - c.y; horsVue = sx < 0 || sx > VIEW_W || sy - 20 < 0 || sy > VIEW_H ? horsVue + 1 : 0; if (horsVue === 90) dis('héros hors de l\'image', `${p.pos.x.toFixed(0)},${p.pos.y.toFixed(0)}`); }
    if (p.z === 0 && !p.frozen && w.hero.mode === 'walk') for (const q of w.room.solids) if (inPoly(q, p.pos.x, p.pos.y)) { dis('héros dans un mur', `${p.pos.x.toFixed(0)},${p.pos.y.toFixed(0)}`); break; }
  };
  const r = new Robot({ world: w, input, step }), nav = () => new Nav({ w: w.room.art.w, h: w.room.art.h, solids: w.room.solids, voids: w.room.voids, r: w.player.radius + 1.5, voidCost: Infinity, circles: [] });
  const libre = () => { for (let i = 0; i < 90 * 60 && (w.player.frozen || w.inEcho || w.inSnuff) && !fini; i++) step(); }, hasard = () => ({ x: entre(20, w.room.art.w - 20), y: entre(120, w.room.art.h - 20) });
  const coince = () => { // on pousse dans les huit sens : si rien ne bouge, on est pris
    if (w.player.frozen || w.player.z > 0 || !w.hero.canAct) return; let loin = 0; const de = { ...w.player.pos }; for (let k = 0; k < 8 && loin < 3; k++) { input.injectMove({ x: Math.cos(k * Math.PI / 4), y: Math.sin(k * Math.PI / 4) }); for (let i = 0; i < 20; i++) step(); loin = Math.max(loin, Math.hypot(w.player.pos.x - de.x, w.player.pos.y - de.y)); } input.injectMove({ x: 0, y: 0 }); if (loin < 3 && !w.player.frozen) dis('héros coincé', `${de.x.toFixed(0)},${de.y.toFixed(0)}`);
  };
  const gestes: Record<string, () => void> = {
    marche: () => { const a = hasard(); if (nav().free(a.x, a.y)) r.walkTo(a.x, a.y, { near: 6, seconds: 8, veiled: rnd() < .2 }); },
    fonce: () => { const a = rnd() * 6.283; input.injectMove({ x: Math.cos(a), y: Math.sin(a) }); r.wait(entre(.3, 2.5)); input.injectMove({ x: 0, y: 0 }); coince(); },
    ramasse: () => { const l = w.objects.filter(o => w.pickable(o)); if (l.length) r.pick(pick(l).uid); },
    pose: () => { const b = w.player.bag.filter((q): q is ItemId => q !== null), p = w.player.pos; if (b.length) r.place(pick(b), p.x + entre(-46, 46), p.y + entre(-46, 46), Math.floor(rnd() * 16), pick([0, 1, 2] as const)); },
    tourne: () => { const l = w.objects.filter(o => w.pickable(o)); if (l.length) r.orient(pick(l).uid, Math.floor(rnd() * 16)); },
    lanterne: () => { if (w.lantern.carried) { const p = w.player.pos; r.putLantern(p.x + entre(-40, 40), p.y + entre(-40, 40)); } else r.takeLantern(); },
    cloche: () => { r.ring(); r.wait(1); if (rnd() < .5) libre(); }, touche: () => { const l = w.hotspots.filter(h => h.enabled); if (l.length) r.use(pick(l).id); }, feu: () => { if (w.braziers.length) r.kindle(pick(w.braziers).id); },
    pianote: () => { for (let k = 0; k < 14; k++) { const a = pick(ACTIONS); input.injectMove({ x: entre(-1, 1), y: entre(-1, 1) }); r.aim(w.player.pos.x + entre(-60, 60), w.player.pos.y + entre(-60, 60)); r.hold(a, 1 + Math.floor(rnd() * 24)); } input.injectMove({ x: 0, y: 0 }); coince(); },
    repos: () => { libre(); if (fini) return; r.stow(); r.wait(3); repos = true; pris = false; sons.clear(); const o = w.objects.filter(q => !ici.vent?.includes(q.model)).map(q => [q.uid, q.model, q.pos.x, q.pos.y, q.pos.z] as const), l = { ...w.lantern.pos }, porte = w.lantern.carried, de = { ...w.player.pos }; r.wait(8); repos = false; if (w.player.frozen || w.inEcho || pris) return;
      for (const [uid, m, x, y, z] of o) { const q = w.object(uid); if (q && Math.hypot(q.pos.x - x, q.pos.y - y, q.pos.z - z) > .3) dis(`objet qui bouge seul : ${m}`, `${x.toFixed(1)},${y.toFixed(1)} vers ${q.pos.x.toFixed(1)},${q.pos.y.toFixed(1)}`); } if (!porte && !w.lantern.carried && Math.hypot(w.lantern.pos.x - l.x, w.lantern.pos.y - l.y) > .3) dis('lanterne qui bouge seule'); if (Math.hypot(w.player.pos.x - de.x, w.player.pos.y - de.y) > .3) dis('héros qui glisse à l\'arrêt'); },
    reprend: () => { const d = saves.at(-1); if (!d || d.level !== lieu) return; w.enter(ici.make(), d.checkpoint, structuredClone(d)); inventaire = ''; r.wait(2); },
  };
  const poids = ['marche', 'marche', 'fonce', 'fonce', 'ramasse', 'ramasse', 'pose', 'pose', 'tourne', 'lanterne', 'lanterne', 'cloche', 'touche', 'feu', 'pianote', 'repos', ...(rnd() < .5 ? ['reprend'] : [])];
  for (geste = 'réveil', libre(); t < minutes * 60 && !fini;) {
    const avant = geste; geste = pick(poids); if (geste === 'reprend' && rnd() < .7) geste = avant in gestes ? avant : 'marche';
    try { gestes[geste]!(); input.injectMove({ x: 0, y: 0 }); input.injectAim(null); for (const a of ACTIONS) input.inject(a, false); libre(); } catch (e) { dis('PLANTAGE : ' + (e as Error).message, (e as Error).stack?.split('\n')[1]?.trim()); break; }
    if (fini) break; const a = tout(); if (inventaire && a !== inventaire && a.length < inventaire.length) dis('objet disparu', `${inventaire} -> ${a}`); inventaire = a;
    // tout ce qui se ramasse doit rester à portée, sur une rive ou l'autre
    if (!w.player.frozen && w.player.z === 0) { const n = nav(); for (const o of [...w.objects.filter(q => w.pickable(q)).map(q => ({ nom: q.model as string, ...q.pos })), ...(w.lantern.carried ? [] : [{ nom: 'lanterne', ...w.lantern.pos }])]) { let bon = false; for (let k = 0; k < 24 && !bon; k++) for (const d of [10, 20, REACH - 12]) { const x = o.x + Math.cos(k * Math.PI / 12) * d, y = o.y + Math.sin(k * Math.PI / 12) * d; if (n.free(x, y)) { bon = true; break; } } if (!bon) dis(`hors de portée : ${o.nom}`, `${o.x.toFixed(0)},${o.y.toFixed(0)}`); } }
  }
  // et après tout ça, peut-on encore finir ? quelques essais par reprise, comme un joueur qui sait
  let resolu: boolean | null = null;
  if (process.env.FINIR && !fini) { geste = 'finir'; const vus = new Set<string>(); for (let k = 0; k < 4 && !fini; k++) { if (!vus.has(w.checkpointId)) { vus.add(w.checkpointId); k = 0; } try { resout = true; SOLUTION[lieu]?.(r, w, input, libre); } catch { /* il réessaiera */ } resout = false; input.injectMove({ x: 0, y: 0 }); for (const a of ACTIONS) input.inject(a, false); libre(); } resolu = fini; if (!fini) dis('IMPOSSIBLE DE FINIR', JSON.stringify({ d: w.checkpointId, sac: w.player.bag, f: w.flags, p: w.player.pos, l: w.lantern.pos, o: w.objects.filter(o => w.pickable(o)).map(o => [o.model, Math.round(o.pos.x), Math.round(o.pos.y), Math.round(o.pos.z)].join()) })); }
  return { trouve, t, fini, resolu };
}

/** Un joueur qui sait, mais qui arrive avec CE sac-là : va-t-il jusqu'à la sortie du lieu ? Rend le lieu d'après, ou null s'il y reste enfermé. */
export function finit(lieu: string, bag: ItemId[], voie?: 'douce' | 'dure', flags: Record<string, number> = {}, avec?: (w: GameWorld) => void): string | null {
  const input = createInput(); let sortie: string | null = null;
  const w = createWorld({ audio: quietAudio(), input, models: MODELS, chars: bodies(), neuf: () => LIEUX[lieu]!.make(), onGoto: l => { sortie ??= l; }, onEnd: n => { sortie ??= n?.level ?? 'fin'; } });
  w.enter(LIEUX[lieu]!.make(), 'start', { bag, grace: 0, flags: { ...flags }, journal: [], playSeconds: 0 }); avec?.(w); const FIN = new Error('sorti'); let pas = 0;
  const r = new Robot({ world: w, input, step: () => { if (sortie || ++pas > 60 * 60 * 20) throw FIN; input.update(); w.step(); } }), libre = () => { for (let i = 0; i < 90 * 60 && (w.player.frozen || w.inEcho || w.inSnuff); i++) r.step(); };
  for (let k = 0, point = ''; k < 4 && !sortie; k++) { if (point !== w.checkpointId) { point = w.checkpointId; k = 0; } try { libre(); SOLUTION[lieu]!(r, w, input, libre, voie); libre(); } catch (e) { if (e !== FIN) throw e; if (!sortie) return null; } input.injectMove({ x: 0, y: 0 }); input.injectAim(null); for (const a of ACTIONS) input.inject(a, false); }
  return sortie;
}

if (process.argv[1]?.endsWith('singe.ts')) {
  const [, , lieu = 'puits', g = '1', m = '6', reprises = ''] = process.argv, all = new Map<string, { n: number; quand: string }>(), [a, b] = g.split('-').map(Number); let duree = 0, sorties = 0, finis = 0, essais = 0;
  const departs: (SaveData | undefined)[] = reprises ? (JSON.parse(readFileSync(reprises, 'utf8')) as SaveData[]).filter(d => d.level === lieu) : [undefined];
  for (const d of departs) for (let k = a!; k <= (b ?? a!); k++) { const q = singe(lieu, k, Number(m), d); duree += q.t; if (q.resolu !== null) { essais++; if (q.resolu) finis++; } if (q.fini) sorties++; for (const [genre, v] of q.trouve) { const e = all.get(genre), quand = (d ? `reprise ${d.checkpoint}, ` : '') + v.quand; if (e) e.n += v.n; else all.set(genre, { n: v.n, quand }); } }
  console.log(`\n== ${lieu} : ${departs.length} départs, ${(duree / 60).toFixed(0)} min de jeu, ${sorties} sorties${essais ? `, terminable après coup ${finis}/${essais}` : ''}`); for (const [genre, v] of [...all].sort((x, y) => y[1].n - x[1].n)) console.log(`${String(v.n).padStart(5)} × ${genre} (${v.quand})`);
}
