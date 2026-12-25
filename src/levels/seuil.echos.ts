/**
 * LES QUATRE SOUVENIRS DE LA MAISON (docs/SPOILERS.md §2). Dans n'importe quel ordre, à volonté.
 * Chacun est une pièce muette : on ne coupe jamais un silence pour aller plus vite.
 */
import type { DrawSprite, Frame, Light, MusicId, Puppet, SfxId, Silence } from '../core/types';
import { CONTACT, PUPPET_ANIMS } from '../puppets/index';
import type { EchoScene, Script, World } from './api';
import { Balle, LACHER, SUR_BOIS } from './balle';
import { BOL_OMBRE, LAMPE_OMBRE, LOSANGE, PORTE_X, TABLE_OMBRE } from './seuil.dessins';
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
  /** la porte de ce soir-là : 1 grande ouverte, 0 close */
  porte(k: 0 | 1): void;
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
      const prets: DrawSprite[] = [], lampes: Light[] = []; let fini = false; r.musique('echo', 1.2); r.presente(.35); cadrer(w, x);
      try {
        yield* jeu({
          w,
          son: (s, q, gain = 1, rate = 1, delay = 0) => { w.audio.sfx(s, { x: q, y: MUR, gain, rate, delay }); },
          dessin: (frame, q, z = 0, alpha = 0) => { const d: DrawSprite = { frame, x: Math.round(q), y: MUR + 1, z, alpha }; prets.push(d); w.extraSprites.push(d); return d; },
          lumiere: (id, at, radius) => { const l: Light = { id, pos: at, radius, color: [1.2, .7, .3], intensity: 0, flicker: .2, castsShadow: false }; lampes.push(l); w.lights.push(l); return l; },
          paraitre: (s, ...l) => pendant(s, k => { for (const p of l) p.alpha = k; }),
          partir: (s, ...l) => { const a = l.map(p => p.alpha ?? 1); return pendant(s, k => { l.forEach((p, i) => { p.alpha = a[i]! * (1 - k); }); }); },
        }); fini = true;
      } finally { r.silence(null); w.extraSprites = w.extraSprites.filter(d => !prets.includes(d)); for (const l of lampes) w.lights.splice(w.lights.indexOf(l), 1); r.presente(1); if (fini) { r.feu(0); r.jour(1); } else r.coupe(); w.camera.focus = null; }
    },
  });

  /** En bas, dans la rue, quelqu'un lève une lampe, deux fois. Elle entre par les deux losanges des volets et passe sur le plancher. */
  function* lueur({ dessin, lumiere }: Outils, x: number): Script {
    const y = MUR + 24, d = [dessin(LOSANGE, x), dessin(LOSANGE, x)], l = lumiere('lueur', { x, y, z: 10 }, 78); for (const q of d) q.y = y;
    for (let n = 0; n < 2; n++) { yield* pendant(.8, k => { const h = Math.sin(k * Math.PI); d.forEach((q, i) => { q.alpha = Math.min(1, 1.5 * h); q.x = Math.round(x + 12 - 16 * h + 17 * i); }); l.intensity = .7 * h; }); yield .14; }
  }

  // ───── la table : trois couverts, deux places prises ─────
  const table = scene('E1', 84, ['table_trois', 'mains_noires'], 384, function* (o) {
    const { w, son, dessin, lumiere, paraitre, partir } = o, m = w.puppet('echo_mere', { kind: 'mere', x: 362, screenId: 'mur', anim: 'leve_lampe_deux', facing: 1, alpha: 0 }), e = w.puppet('echo_enfant', { kind: 'enfant', x: 407, screenId: 'mur', anim: 'rit', facing: -1, alpha: 0 });
    const t = dessin(TABLE_OMBRE, 368), bol = dessin(BOL_OMBRE, 384, 23), petite = dessin(LAMPE_OMBRE, 352, 23);
    // elle fait signe à quelqu'un, dehors. Son geste attend qu'on la voie.
    const l = lumiere('lampe', { x: m.x + 14, y: MUR + 14, z: 34 }, 90); w.run(pendant(1.5, k => { l.intensity = .5 * k; })); m.allure = .55; son('mother_voice', m.x, .5); yield* paraitre(1.5, m, e, t); m.allure = 1; son('child_laugh', e.x, .7); yield 2;
    // on lui répond. L'enfant sait qui c'est.
    w.run(lueur(o, 462)); yield .5; e.facing = 1; joue(e, 'debout'); e.lookAt = { x: 560, z: 58 }; w.run(pendant(.34, k => { e.z = 7 * Math.sin(k * Math.PI); })); yield .12; w.audio.sfx('child_two', { x: e.x, y: MUR, gain: .8, takes: [1, 2] }); yield 1;
    joue(m, 'sert_table', 3); m.lookAt = { x: 384, z: 24 }; petite.alpha = 1; l.pos.x = 352; yield .8;
    e.facing = -1; e.lookAt = { x: 384, z: 24 }; bol.alpha = 1; son('item_put', 384, .35, 1.5); joue(m, 'debout'); m.lookAt = { x: e.x, z: 27 }; yield 1.2;
    // la première toux, on peut encore croire qu'elle passera
    e.lookAt = undefined; joue(e, 'tousse'); yield 1.9; joue(m, 'marche'); yield* va(m, e.x - 17); joue(m, 'caresse', .4); m.lookAt = { x: e.x - 4, z: 24 }; yield 2.4;
    joue(e, 'mains'); e.lookAt = undefined; yield 1.5;
    r.musique('silence', 3.5); yield 1.3; m.lookAt = { x: e.x - 8, z: 18 }; yield 1;
    // elle a vu. Son corps recule avant elle.
    joue(m, 'recule'); son('mother_breath', m.x, 1); son('step_cloth', m.x, .7, 1.2); w.run(pousse(m, -19, .5)); yield .32;
    w.run(pendant(.3, k => { bol.x = Math.round(384 + 7 * k); bol.z = Math.round(23 * (1 - k * k)); })); m.lookAt = { x: e.x, z: 22 };
    // il tend les mains vers elle : c'est toujours elle qui sait quoi faire
    yield .3; son('item_put', bol.x, 1, .62); w.burst('dust', { x: bol.x, y: MUR + 4, z: 1 }, 5); yield 2.3; yield* va(m, m.x - 12, 'marche', true); joue(m, 'recule', 2.2); yield 1.4;
    joue(e, 'debout'); e.lookAt = { x: m.x, z: 48 }; yield 2.3; son('child_call', e.x, .35); yield 2.2; w.run(pendant(1.4, k => { l.intensity = .5 * (1 - k); })); yield* partir(1.4, m, e, t, bol, petite);
  });

  // ───── le lit : elle le veille, puis elle le cache ─────
  const lit = scene('E2', 128, ['enfant_tousse', 'lit_ombre'], 128, function* (o) {
    const { w, son, dessin, lumiere, paraitre, partir } = o, g = w.puppet('echo_passant', { kind: 'eteigneur', x: 230, screenId: 'mur', anim: 'marche', animTime: 1.2, facing: -1, alpha: 0, scale: 1.2 });
    // il ne quittera pas ce lit ; elle, le tabouret et le bord du lit
    const e = w.puppet('echo_enfant', { kind: 'enfant', x: 66, z: 17, screenId: 'mur', anim: 'dort', facing: -1, alpha: 0, fin: true }), m = w.puppet('echo_mere', { kind: 'mere', x: 108, screenId: 'mur', anim: 'veille_assise', facing: -1, alpha: 0, fin: true });
    // la petite lampe est là, tout près. Dehors on fait signe, deux fois ; personne ne regarde.
    const petite = dessin(LAMPE_OMBRE, 39, 18), l = lumiere('lampe', { x: 39, y: MUR + 12, z: 30 }, 84); w.run(pendant(1.7, k => { l.intensity = .5 * k; }));
    son('mother_hum', m.x); yield* paraitre(1.7, m, e, petite); w.run(lueur(o, 168)); yield 1.4; joue(e, 'tousse_dort'); yield .2; son('child_cough', e.x, .3); yield 2; joue(e, 'dort'); w.audio.sfx('mother_voice', { x: m.x, y: MUR, gain: .4, rate: .9, takes: [3, 4] }); yield 1.3;
    // une cloche, loin, dans la rue
    son('bell_cracked', 420, .3); yield 1.2; r.musique('silence', 3); m.lookAt = { x: 300, z: 60 }; yield 1.4; son('bell_cracked', 330, .42); yield .35;
    // elle se met entre la porte et lui
    m.lookAt = undefined; joue(m, 'se_leve_lit'); w.audio.sfx('item_rotate', { of: 'chaise', x: m.x, y: MUR, gain: .8, rate: .8 }); son('mother_breath', m.x, .7); yield .4; e.facing = 1; joue(e, 's_eveille'); son('step_cloth', e.x, .5, 1.2); yield 1.1;
    // il passe. Son ombre traverse le mur, et eux avec.
    const pas = (gain: number) => { son('watcher_step', g.x, gain); };
    son('bell_cracked', 250, .62); w.run(pendant(1.8, k => { g.alpha = .62 * k; })); let foulee = 0; const avance = (x: number) => (function* (): Script { joue(g, 'marche', g.animTime); while (g.x > x) { g.x -= 15 * PAS; if ((foulee -= PAS) < 0) { foulee = 1.05; pas(.5); w.camera.shake(1, .12); } if (m.lookAt) m.lookAt = { x: g.x, z: 66 }; yield 0; } })();
    // alors elle se referme sur lui
    w.run((function* (): Script { yield .5; joue(m, 'couvre_lit'); yield .22; joue(e, 'se_tapit'); son('step_cloth', e.x, .9, .85); yield .66; son('step_wood', m.x, .5, .8); son('step_cloth', e.x, .8, .7); yield .7; m.lookAt = { x: g.x, z: 66 }; })());
    yield* avance(193); joue(g, 'penche_ecoute'); yield 1.7;
    // le pire moment
    joue(e, 'tousse_tapi'); yield .16; son('child_cough', e.x, .2, 1.1); m.dread = .5; m.lookAt = undefined; joue(m, 'couvre_bouche'); yield .8; m.lookAt = { x: g.x, z: 66 };
    // il a entendu. Et il fait non.
    yield .3; joue(g, 'non_de_la_tete'); yield 2.6;
    son('bell_cracked', g.x, .75); yield .8; w.run(pendant(5, k => { g.alpha = .62 * (1 - k * k); })); yield* avance(112); son('bell_cracked', -60, .4); m.lookAt = undefined; yield* pendant(1.6, k => { m.dread = .5 * (1 - k); });
    // elle le serre contre elle ; puis elle regarde ses propres mains
    son('mother_breath', m.x, .8, .85); joue(m, 'serre_lit'); yield .3; joue(e, 'se_blottit_lit'); son('step_cloth', e.x, .6); yield 3.3; joue(e, 'tousse_blotti'); yield .25; son('child_cough', e.x, .4); yield .9;
    joue(m, 'regarde_mains_lit'); yield 1.45; son('step_cloth', m.x, .7, 1.2); yield .55; son('step_wood', m.x, .6, .8); yield .6; w.audio.sfx('item_rotate', { of: 'chaise', x: m.x, y: MUR, gain: .6, rate: .7 });
    // il lui tend la main, de là où il est
    joue(e, 'tend_main_lit'); yield 2.6; w.run(pendant(1.5, k => { l.intensity = .5 * (1 - k); })); yield* partir(1.5, m, e, petite);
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
    r.presente(0); r.porte(1); const m = w.puppet('echo_mere', { kind: 'mere', x: MERE_X - 14, screenId: 'mur', anim: 'pousse_enfant', facing: 1, alpha: 0 }), e = w.puppet('echo_enfant', { kind: 'enfant', x: MERE_X, screenId: 'mur', anim: 'pousse_dehors', facing: -1, alpha: 0 });
    son('door_open', PORTE_X, .45, 1.2); w.run(pendant(.8, k => { r.jour(1 + 3 * k); })); yield* paraitre(1.1, m, e); yield 1.22;
    // il est dehors avant d'avoir compris
    yield .9; w.run(pendant(.35, k => { e.x = MERE_X + 13 * k; })); yield .5; son('gate', PORTE_X, .7, 1.25); son('knock', PORTE_X, .9, .55); w.camera.shake(2, .2); r.porte(0); r.jour(1); r.musique('silence', 6);
    e.x = ENFANT_X; joue(e, 'debout'); e.lookAt = { x: PORTE_X - 10, z: 46 }; joue(m, 'tient_porte'); yield* pendant(.45, k => { m.x = MERE_X - 14 + 14 * k * (2 - k); });
    son('mother_breath', m.x, .8); yield 2.6; e.lookAt = undefined; joue(e, 'frappe_porte'); const temps = (t: number) => () => e.animTime >= t;
    // trois
    yield temps(1); joue(m, 'pousse_fort');
    // un pas monte dans la rue. Il appelle. Ce n'est personne.
    yield temps(1.7); w.run((function* (): Script { for (let i = 0; i < 5; i++) { son('step_stone', PORTE_X + 70 + 14 * i, .3 - .04 * i, .9); yield .42; } })()); yield temps(3.1); w.audio.sfx('child_two', { x: e.x, y: MUR, gain: .6, takes: [3, 4] }); yield temps(4.4); joue(m, 'tient_porte', 1);
    // trois
    yield temps(6.4); joue(m, 'tourne_tete'); yield temps(9.2); son('mother_breath', m.x, .6, .9); joue(m, 'tient_porte', 2);
    // deux
    yield temps(12.5); m.lookAt = { x: PORTE_X + 2, z: 19 }; yield temps(15.4); m.lookAt = undefined;
    // un. Et plus rien au monde, pas même la fin du coup : on écoute le suivant.
    yield temps(15.62); r.silence({ depth: 1, fade: 1.2 });
    yield temps(17); joue(m, 'glisse_au_sol'); w.run(pendant(2.6, k => { m.x = MERE_X - 6 * k; e.x = ENFANT_X + 8 * k; })); yield temps(20.6); r.silence(null); son('mother_sob', m.x, .9, .92); yield temps(22.6); son('child_cough', e.x, .28, .95); yield temps(27);
    // deux silhouettes assises, une planche entre elles. Puis une.
    yield* pendant(4.2, k => { e.alpha = 1 - k; });
    // les jours passent sous la porte, un par un. Puis un pas monte, un long, un court ; et deux coups, un temps, deux coups. Un poing d'homme.
    w.run((function* (): Script { yield 1.5; for (const [g, v, s] of [[.4, .82, .6], [.26, .98, .34], [.55, .82, .6], [.36, .98, 0]] as const) { son('step_stone', PORTE_X + 12, g, v); yield s; } })());
    yield* pendant(2.75, k => { r.jour(.56 + .44 * Math.cos(k * 22 * Math.PI)); }); yield .75;
    for (let n = 0; n < 4; n++) { son('knock_loud', PORTE_X + 6, .8, .97 + .03 * (n % 2)); w.camera.shake(.8, .1); if (n === 1) { m.lookAt = { x: PORTE_X + 8, z: 44 }; } yield n === 1 ? .72 : .27; }
    m.lookAt = undefined; joue(m, 'tient_porte'); w.run(pendant(.9, k => { m.x = MERE_X - 6 + 6 * k; })); yield 1.8;
  });
  return [table, lit, atre, porte];
}

interface Outils {
  w: World;
  son(id: SfxId, x: number, gain?: number, rate?: number, delay?: number): void;
  /** ajoute un petit dessin au mur, retiré avec la scène */
  dessin(f: Frame, x: number, z?: number, alpha?: number): DrawSprite;
  /** ajoute une petite lumière, éteinte, retirée avec la scène */
  lumiere(id: string, at: { x: number; y: number; z: number }, radius: number): Light;
  paraitre(s: number, ...l: { alpha?: number }[]): Script;
  partir(s: number, ...l: { alpha?: number }[]): Script;
}
