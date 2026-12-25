/**
 * LES QUATRE SOUVENIRS DE LA MAISON (docs/SPOILERS.md §2). Dans n'importe quel ordre, à volonté.
 * Chacun est une pièce muette : on ne coupe jamais un silence pour aller plus vite.
 */
import type { DrawSprite, Frame, MusicId, Puppet, SfxId, Silence } from '../core/types';
import { CONTACT, PUPPET_ANIMS } from '../puppets/index';
import type { EchoScene, Script, World } from './api';
import { Balle, LACHER, SUR_BOIS } from './balle';
import { BOL_OMBRE, PORTE_X, TABLE_OMBRE } from './seuil.dessins';
import { PLAN, SEUIL } from './seuil.room';

const S = SEUIL.spawn, MUR = PLAN.mur, PAS = 1 / 60;
/** Place de la mère qui tient la porte, aujourd'hui comme ce soir-là. */
export const MERE_X = PORTE_X - CONTACT.porteMere;
/** Où se tient celui qui frappe. */
export const ENFANT_X = PORTE_X + CONTACT.porteEnfant;

/** Ce que les souvenirs demandent au lieu. */
export interface Regie {
  /** présence de la mère d'aujourd'hui, 0..1 */
  presente(a: number): void;
  musique(id: MusicId, fondu: number): void;
  /** foyer rallumé, 0..1 */
  feu(k: number): void;
  /** jour qui passe sous la porte : 1 = comme à l'instant, plus quand elle s'ouvre */
  jour(k: number): void;
  /** le monde se tait ; null : un son précis vient de le rouvrir */
  silence(q: Silence | null): void;
  /** le souvenir s'arrête avant sa fin : le lieu revient en douceur à ce qu'il était */
  coupe(): void;
}

export function* pendant(s: number, f: (k: number) => void): Script { for (let t = 0; t < s; t += PAS) { f(t / s); yield 0; } f(1); }
/** Change de geste, éventuellement en cours de route. */
export const joue = (p: Puppet, anim: string, depuis = 0) => { p.anim = anim; p.animTime = depuis; };
/** Marche jusqu'à x au pas de l'animation : les pieds ne glissent pas. `dos` : à reculons. */
export function* va(p: Puppet, x: number, anim = 'marche', dos = false): Script {
  const v = Math.abs(PUPPET_ANIMS[p.kind][anim]!.vitesse ?? 20) * p.scale * PAS, d = x > p.x ? 1 : -1; p.facing = dos ? -d as 1 | -1 : d; if (p.anim !== anim) joue(p, anim);
  while (Math.abs(x - p.x) > v) { p.x += d * v; yield 0; } p.x = x;
}
/** Un corps qu'on déplace sans qu'il marche : recul, bousculade. */
const pousse = (p: Puppet, dx: number, s: number): Script => { const x = p.x; return pendant(s, k => { p.x = x + dx * k * (2 - k); }); };

export function echos(r: Regie): EchoScene[] {
  /** Montre la scène sans jamais perdre le héros de vue. */
  const cadrer = (w: World, x: number) => { const p = w.player.pos; w.camera.focus = { x: Math.max(p.x - 185, Math.min(p.x + 185, x)), y: Math.min(196, p.y - 24) }; };
  /** Tout ce qu'une scène emprunte au lieu lui est rendu, même si elle est coupée. */
  const scene = (id: string, r0: number, sketches: string[], x: number, jeu: (o: Outils) => Script): EchoScene => ({
    id, at: S[id]!, r: r0, sketches,
    *play(w) {
      const prets: DrawSprite[] = []; let fini = false; r.musique('echo', 1.2); r.presente(.35); cadrer(w, x);
      try {
        yield* jeu({
          w,
          son: (s, q, gain = 1, rate = 1, delay = 0) => { w.audio.sfx(s, { x: q, y: MUR, gain, rate, delay }); },
          dessin: (frame, q, z = 0, alpha = 0) => { const d: DrawSprite = { frame, x: Math.round(q), y: MUR + 1, z, alpha }; prets.push(d); w.extraSprites.push(d); return d; },
          paraitre: (s, ...l) => pendant(s, k => { for (const p of l) p.alpha = k; }),
          partir: (s, ...l) => { const a = l.map(p => p.alpha ?? 1); return pendant(s, k => { l.forEach((p, i) => { p.alpha = a[i]! * (1 - k); }); }); },
        }); fini = true;
      } finally { r.silence(null); w.extraSprites = w.extraSprites.filter(d => !prets.includes(d)); r.presente(1); if (fini) { r.feu(0); r.jour(1); } else r.coupe(); w.camera.focus = null; }
    },
  });

  // ───── la table : trois couverts, deux places prises ─────
  const table = scene('E1', 84, ['table_trois', 'mains_noires'], 384, function* ({ w, son, dessin, paraitre, partir }) {
    const m = w.puppet('echo_mere', { kind: 'mere', x: 362, screenId: 'mur', anim: 'sert_table', facing: 1, alpha: 0 }), e = w.puppet('echo_enfant', { kind: 'enfant', x: 407, screenId: 'mur', anim: 'rit', facing: -1, alpha: 0 });
    const t = dessin(TABLE_OMBRE, 368), bol = dessin(BOL_OMBRE, 384, 23);
    m.lookAt = { x: 384, z: 24 }; son('mother_voice', m.x, .5); yield* paraitre(1.5, m, e, t); son('child_laugh', e.x, .7); yield 1.3;
    joue(e, 'debout'); e.lookAt = { x: 384, z: 24 }; yield 2.2; bol.alpha = 1; son('item_put', 384, .35, 1.5); joue(m, 'debout'); m.lookAt = { x: e.x, z: 27 }; yield 1.5;
    // la première toux, on peut encore croire qu'elle passera
    e.lookAt = undefined; joue(e, 'tousse'); yield 1.9; joue(m, 'marche'); yield* va(m, e.x - 17); joue(m, 'caresse', .4); m.lookAt = { x: e.x - 4, z: 24 }; yield 2.4;
    joue(e, 'mains'); e.lookAt = undefined; yield 1.5;
    r.musique('silence', 3.5); yield 1.3; m.lookAt = { x: e.x - 8, z: 18 }; yield 1;
    // elle a vu. Son corps recule avant elle.
    joue(m, 'recule'); son('mother_breath', m.x, 1); son('step_cloth', m.x, .7, 1.2); w.run(pousse(m, -19, .5)); yield .32;
    w.run(pendant(.3, k => { bol.x = Math.round(384 + 7 * k); bol.z = Math.round(23 * (1 - k * k)); })); m.lookAt = { x: e.x, z: 22 };
    // il tend les mains vers elle : c'est toujours elle qui sait quoi faire
    yield .3; son('item_put', bol.x, 1, .62); w.burst('dust', { x: bol.x, y: MUR + 4, z: 1 }, 5); yield 2.3; yield* va(m, m.x - 12, 'marche', true); joue(m, 'recule', 2.2); yield 1.4;
    joue(e, 'debout'); e.lookAt = { x: m.x, z: 48 }; yield 2.3; son('child_call', e.x, .35); yield 2.2; yield* partir(1.4, m, e, t, bol);
  });

  // ───── le lit : elle le veille, puis elle le cache ─────
  /** assez loin de lui pour que leurs deux ombres se lisent : collées, il n'était plus qu'un pli de sa robe */
  const CACHE = 125;
  const lit = scene('E2', 128, ['enfant_tousse', 'lit_ombre'], 128, function* ({ w, son, paraitre, partir }) {
    const g = w.puppet('echo_passant', { kind: 'eteigneur', x: 230, screenId: 'mur', anim: 'marche', facing: -1, alpha: 0, scale: 1.2 });
    const e = w.puppet('echo_enfant', { kind: 'enfant', x: 66, z: 17, screenId: 'mur', anim: 'dort', facing: -1, alpha: 0 }), m = w.puppet('echo_mere', { kind: 'mere', x: 108, screenId: 'mur', anim: 'veille_assise', facing: -1, alpha: 0 });
    son('mother_voice', m.x, .55, .94); yield* paraitre(1.7, m, e); yield 1.6; son('child_cough', e.x, .3); yield 2.1; w.audio.sfx('mother_voice', { x: m.x, y: MUR, gain: .4, rate: .9, takes: [3, 4] }); yield 1.8;
    // une cloche, loin, dans la rue
    son('watcher_toll', 420, .16); yield 1.2; r.musique('silence', 3); m.lookAt = { x: 300, z: 60 }; yield 1.4; son('watcher_toll', 330, .34); yield .35;
    m.lookAt = undefined; m.facing = 1; joue(m, 'debout'); m.lookAt = { x: 300, z: 60 }; w.audio.sfx('item_rotate', { of: 'chaise', x: m.x, y: MUR, gain: .8, rate: .8 }); son('mother_breath', m.x, .7); yield .7;
    e.z = 0; e.x = 96; e.facing = 1; joue(e, 'court'); e.alpha = .2; w.run(pendant(.3, k => { e.alpha = .2 + .8 * k; })); son('step_cloth', e.x, .9, .85); son('step_wood', e.x, .5, 1.3); son('step_wood', e.x, .4, 1.4, .16); m.x = CACHE; joue(m, 'cache'); yield* va(e, 101, 'court'); joue(e, 'se_cache'); m.lookAt = { x: 220, z: 60 };
    // il passe. Son ombre traverse le mur, et eux avec.
    const pas = (gain: number) => { son('watcher_step', g.x, gain); };
    son('watcher_toll', 250, .6); w.run(pendant(1.8, k => { g.alpha = .62 * k; })); let foulee = 0; const avance = (x: number) => (function* (): Script { joue(g, 'marche', g.animTime); while (g.x > x) { g.x -= 15 * PAS; if ((foulee -= PAS) < 0) { foulee = 1.05; pas(.5); w.camera.shake(1, .12); } m.lookAt = { x: g.x, z: 66 }; yield 0; } })();
    yield* avance(193); joue(g, 'incline_tete'); yield 1.7;
    // le pire moment
    son('child_cough', e.x, .2, 1.1); m.dread = .5; m.lookAt = { x: e.x, z: 20 }; yield .5; m.lookAt = { x: g.x, z: 66 }; yield 3;
    son('watcher_toll', g.x, .75); yield .8; w.run(pendant(5, k => { g.alpha = .62 * (1 - k * k); })); yield* avance(112); son('watcher_toll', -60, .3); yield* pendant(1.6, k => { m.dread = .5 * (1 - k); });
    // elle le serre contre elle ; puis elle regarde ses propres mains
    son('mother_breath', m.x, .8, .85); e.x = 99; joue(e, 'debout'); e.facing = 1; m.facing = -1; joue(m, 'caresse', .3); w.run(pousse(m, 114 - CACHE, .5)); m.lookAt = { x: e.x + 4, z: 25 }; yield 3.2; son('child_cough', e.x, .4); yield 1.2;
    joue(m, 'recule'); m.lookAt = { x: m.x - 8, z: 34 }; w.run(pousse(m, 9, .6)); yield 2.4; e.lookAt = { x: m.x, z: 48 }; joue(e, 'donne_main'); e.facing = 1; yield 2.6; yield* partir(1.5, m, e);
  });

  // ───── l'âtre : ce qu'elle brûle, ce qu'elle jette ─────
  const atre = scene('E3', 84, ['jouets_jetes'], 430, function* ({ w, son, paraitre, partir }) {
    const m = w.puppet('echo_mere', { kind: 'mere', x: 450, screenId: 'mur', anim: 'brule', facing: 1, alpha: 0 }), e = w.puppet('echo_enfant', { kind: 'enfant', x: 346, screenId: 'mur', anim: 'marche', facing: 1, alpha: 0 });
    const b = new Balle(w, MUR, 'wood', SUR_BOIS), feu = (n: number) => { son('brazier_light', 516, .6); w.burst('ember', { x: 514, y: PLAN.atre.avant, z: 14 }, n); };
    w.run(pendant(1.6, k => { r.feu(k); })); son('brazier_light', 516, .5); yield* paraitre(1.6, m); son('step_cloth', m.x, .8, .7); yield 1.4; feu(16); w.run(pendant(.7, k => { r.feu(1 + .7 * Math.sin(k * Math.PI)); })); yield 1;
    w.run((function* (): Script { w.run(pendant(1, k => { e.alpha = k; })); yield* va(e, 354); joue(e, 'debout'); e.lookAt = { x: m.x, z: 46 }; })()); yield 2.1;
    /** Le bras part, la main s'ouvre : à partir de là elle ne suit plus que son élan, jusqu'à l'arrêt. */
    const lance = function* (p: Puppet, geste: keyof typeof LACHER, vx: number, vz: number, but?: number): Script {
      const l = LACHER[geste]; while (p.animTime + PAS <= l.t) yield 0; const x = p.x + p.facing * l.u, z = l.v - CONTACT.balle; b.part(x, z, but === undefined ? vx : b.elan(x, z, vz, but), vz); w.run((function* (): Script { while (b.ombre.alpha && !b.posee) { b.vole(); yield 0; } })());
    };
    /** Se baisser sur elle : elle quitte le sol dans la main, pas avant. */
    const ramasse = function* (p: Puppet, u: number, t: number, s: number): Script { p.lookAt = undefined; const x = b.x - p.facing * u; yield* va(p, x, 'marche', (x > p.x ? 1 : -1) !== p.facing); joue(p, 'ramasse'); while (p.animTime + PAS <= t) yield 0; b.cache(); son('step_cloth', p.x, .7, p === e ? 1.2 : .8); yield s - t; };
    // la balle. Elle ne le regarde pas. Il la reçoit dans le manteau.
    yield* va(m, 438); joue(m, 'jette'); son('step_cloth', m.x, .8, 1.35, 1.7); b.butoir = { x: e.x + 7, cote: 1, tape: () => { son('step_cloth', e.x, .6, 1.3); } }; yield* lance(m, 'jette', -52, 30); e.lookAt = { x: b.x, z: b.z }; while (!b.posee) { e.lookAt = { x: b.x, z: b.z }; yield 0; }
    // il croit qu'elle joue
    e.lookAt = undefined; joue(e, 'rit'); son('child_laugh', e.x, .9); yield 1.1; yield* ramasse(e, CONTACT.ramasseEnfant, .5, 1.3); joue(m, 'debout', 1); m.lookAt = { x: e.x, z: 26 };
    joue(e, 'lance_balle', .2); yield* lance(e, 'lance_balle', 0, 46, m.x - CONTACT.ramasseMere - 3); yield 1; son('child_laugh', e.x, .7, 1.05); joue(e, 'rit');
    while (!b.posee) { m.lookAt = { x: b.x, z: b.z }; yield 0; } r.musique('silence', 3); yield .7; joue(e, 'debout'); e.lookAt = { x: m.x, z: 48 }; yield 1.5;
    // elle recommence. Plus fort.
    son('mother_breath', m.x, .8); yield* ramasse(m, CONTACT.ramasseMere, 1.1, 2.3); joue(m, 'jette', .8); son('step_cloth', m.x, 1.1, 1.15, .9); e.lookAt = { x: m.x - 50, z: 60 }; yield* lance(m, 'jette', -150, 34);
    // par-dessus lui
    while (b.x > 306 && !b.posee) { if (b.x < e.x) e.facing = -1; e.lookAt = { x: b.x, z: b.z }; yield 0; }
    b.cache(); e.lookAt = { x: 300, z: 6 }; son('splash', 309, .16, .8, 1); yield 2.8;
    // il regarde là où elle est tombée, puis elle
    e.facing = 1; e.lookAt = { x: m.x, z: 48 }; yield 1.4; m.facing = 1; joue(m, 'brule', 4.2); yield 1; feu(8); joue(e, 'tousse', .3); yield 2.8; joue(e, 'debout'); w.run(pendant(1.6, k => { r.feu(1 - k); })); yield* partir(1.6, m, e);
  });

  // ───── la porte ─────
  const porte = scene('E4', 98, ['coups_porte'], PORTE_X, function* ({ w, son, paraitre }) {
    r.presente(0); const m = w.puppet('echo_mere', { kind: 'mere', x: MERE_X - 14, screenId: 'mur', anim: 'pousse_enfant', facing: 1, alpha: 0 }), e = w.puppet('echo_enfant', { kind: 'enfant', x: MERE_X, screenId: 'mur', anim: 'pousse_dehors', facing: -1, alpha: 0 });
    son('door_open', PORTE_X, .45, 1.2); w.run(pendant(.8, k => { r.jour(1 + 3 * k); })); yield* paraitre(1.1, m, e); yield 1.22;
    // il est dehors avant d'avoir compris
    yield .9; w.run(pendant(.35, k => { e.x = MERE_X + 13 * k; })); yield .5; son('gate', PORTE_X, .7, 1.25); son('knock', PORTE_X, .9, .55); w.camera.shake(2, .2); r.jour(1); r.musique('silence', 6);
    e.x = ENFANT_X; joue(e, 'debout'); e.lookAt = { x: PORTE_X - 10, z: 46 }; joue(m, 'tient_porte'); yield* pendant(.45, k => { m.x = MERE_X - 14 + 14 * k * (2 - k); });
    son('mother_breath', m.x, .8); yield 2.6; e.lookAt = undefined; joue(e, 'frappe_porte'); const temps = (t: number) => () => e.animTime >= t;
    // trois
    yield temps(1); joue(m, 'pousse_fort'); yield temps(3.1); son('child_call', e.x, .45); yield temps(4.4); joue(m, 'tient_porte', 1);
    // trois
    yield temps(6.4); joue(m, 'tourne_tete'); yield temps(9.2); son('mother_breath', m.x, .6, .9); joue(m, 'tient_porte', 2);
    // deux
    yield temps(12.5); m.lookAt = { x: PORTE_X + 2, z: 19 }; yield temps(15.4); m.lookAt = undefined;
    // un. Et plus rien au monde, pas même la fin du coup : on écoute le suivant.
    yield temps(15.62); r.silence({ depth: 1, fade: 1.2 });
    yield temps(17); joue(m, 'glisse_au_sol'); w.run(pendant(2.6, k => { m.x = MERE_X - 6 * k; e.x = ENFANT_X + 8 * k; })); yield temps(20.6); r.silence(null); son('mother_sob', m.x, .9, .92); yield temps(22.6); son('child_cough', e.x, .28, .95); yield temps(27);
    // deux silhouettes assises, une planche entre elles. Puis une.
    yield* pendant(4.2, k => { e.alpha = 1 - k; }); yield 3.4; joue(m, 'tient_porte'); w.run(pendant(1.2, k => { m.x = MERE_X - 6 + 6 * k; })); yield 2.8;
  });
  return [table, lit, atre, porte];
}

interface Outils {
  w: World;
  son(id: SfxId, x: number, gain?: number, rate?: number, delay?: number): void;
  /** ajoute un petit dessin au mur, retiré avec la scène */
  dessin(f: Frame, x: number, z?: number, alpha?: number): DrawSprite;
  paraitre(s: number, ...l: { alpha?: number }[]): Script;
  partir(s: number, ...l: { alpha?: number }[]): Script;
}
