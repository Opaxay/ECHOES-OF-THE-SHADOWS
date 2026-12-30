/**
 * LES QUATRE SOUVENIRS DE LA MAISON (docs/SPOILERS.md §2). Dans n'importe quel ordre, à volonté.
 * Chacun est une pièce muette : on ne coupe jamais un silence pour aller plus vite.
 */
import type { DrawSprite, Frame, Light, MusicId, Puppet, RGB, SfxId, Silence } from '../core/types';
import { attache, CONTACT, flamme, PUPPET_ANIMS } from '../puppets/index';
import type { EchoScene, GravureAt, Script, World } from './api';
import { Balle, LACHER, SUR_BOIS } from './balle';
import { jusqua } from './puits.echos';
import { image, LAMPE_OMBRE, PORTE_X, souvenir, TABLE_OMBRE } from './seuil.dessins';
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
  /** la porte de ce soir-là, en degrés sur ses gonds : 90 grande ouverte, 0 close */
  porte(deg: number): void;
  /** le monde se tait ; null : il revient, en `retour` secondes, ou d'un coup avec un son précis */
  silence(q: Silence | null, retour?: number): void;
  /** le souvenir s'arrête avant sa fin : le lieu revient en douceur à ce qu'il était */
  coupe(): void;
}

export function* pendant(s: number, f: (k: number) => void): Script { for (let t = 0; t < s; t += PAS) { f(t / s); yield 0; } f(1); }
/** Change de geste, éventuellement en cours de route ; `cap` : en se retournant. */
export const joue = (p: Puppet, anim: string, depuis = 0, cap = p.facing) => { p.facing = cap; p.anim = anim; p.animTime = depuis; };
/** Marche jusqu'à x au pas de l'animation : les pieds ne glissent pas. */
export function* va(p: Puppet, x: number, anim = 'marche'): Script {
  const v = Math.abs(PUPPET_ANIMS[p.kind][anim]!.vitesse ?? 20) * p.scale * PAS, d = x > p.x ? 1 : -1; p.facing = d; if (p.anim !== anim) joue(p, anim);
  while (Math.abs(x - p.x) > v) { p.x += d * v; yield 0; } p.x = x;
}

/** px entre la joue de la mère et la tranche de la porte : sans eux, le bois lui coupe le visage. Et la force de l'ombre qui est derrière. */
const ECART = 3, DEHORS = .62;
/** La porte de ce soir-là, vue par la tranche : ce qu'il y a entre eux. Du bois et ses deux pentures, éclairés comme le mur : peinte en vif, c'était un trait bleu et rouge. */
const PLANCHE = image(3, PLAN.porte.z1 - 2, (x, z) => [13, 14, 55, 56].includes(z) ? { c: [[74, 72, 80], [58, 56, 66], [30, 27, 38]][x] as RGB } : { c: ([[112, 84, 62], (z * 7 + (z >> 3) * 5) % 11 < 3 ? [70, 50, 42] : [82, 60, 48], [40, 28, 34]][x]) as RGB });
/** Un bol qui se renverse vers la droite, par huitièmes de tour : 0 droit, 8 à l'envers. Son milieu est en (6, 5). */
const BOLS = Array.from({ length: 9 }, (_, i) => { const a = i * Math.PI / 8, c = Math.cos(a), s = Math.sin(a); return souvenir(11, 11, (x, z) => { const u = (x - 5) * c - (z - 5) * s, v = (x - 5) * s + (z - 5) * c; return v > -1.6 && v < 1.6 && Math.abs(u) < (v > -.6 ? 4.6 : 2.6); }); });

/** Où le mur est gravé, près de chaque chose dont il se souvient. */
const GRAVURES: Record<string, GravureAt> = { E1: { x: 364, y: MUR, z: 62, m: 'couverts' }, E2: { x: 219, y: MUR, z: 64, m: 'chevet' }, E3: { x: 433, y: MUR, z: 72, m: 'langues' }, E4: { x: 676, y: MUR, z: 66, m: 'paume' } };

export function echos(r: Regie): EchoScene[] {
  /** Montre la scène sans jamais perdre le héros de vue. */
  const cadrer = (w: World, x: number) => { const p = w.player.pos; w.camera.focus = { x: Math.max(p.x - 185, Math.min(p.x + 185, x)), y: Math.min(196, p.y - 24) }; };
  /** Tout ce qu'une scène emprunte au lieu lui est rendu, même si elle est coupée. */
  const scene = (id: string, r0: number, sketches: string[], x: number, jeu: (o: Outils) => Script): EchoScene => ({
    id, at: S[id]!, r: r0, sketches, gravure: GRAVURES[id]!,
    *play(w) {
      const prets: DrawSprite[] = [], lampes: Light[] = []; let fini = false; r.musique('echo', 1.2); r.presente(.35); cadrer(w, x);
      try {
        yield* jeu({
          w,
          son: (s, q, gain = 1, rate = 1, delay = 0) => { w.audio.sfx(s, { x: q, y: MUR, gain, rate, delay }); },
          dessin: (frame, q, z = 0, alpha = 0) => { const d: DrawSprite = { frame, x: Math.round(q), y: MUR + 1, z, alpha }; prets.push(d); w.extraSprites.push(d); return d; },
          lumiere: (id, at, radius) => { const l: Light = { id, pos: at, radius, color: [1.2, .7, .3], intensity: 0, flicker: .2, castsShadow: false }; lampes.push(l); w.lights.push(l); return l; },
          // les corps sont pleins avant la fin du temps donné, et s'en vont après son début : à demi effacés, le mur se dessine à travers eux
          paraitre: (s, ...l) => pendant(s, k => { for (const p of l) p.alpha = Math.min(1, k * 1.7); }),
          partir: (s, ...l) => { const a = l.map(p => p.alpha ?? 1); return pendant(s, k => { l.forEach((p, i) => { p.alpha = a[i]! * Math.min(1, (1 - k) * 1.7); }); }); },
        }); fini = true;
      } finally { r.silence(null); w.extraSprites = w.extraSprites.filter(d => !prets.includes(d)); for (const l of lampes) w.lights.splice(w.lights.indexOf(l), 1); r.presente(1); if (fini) { r.feu(0); r.jour(1); } else r.coupe(); w.camera.focus = null; }
    },
  });

  // ───── la table : trois couverts, deux places prises ─────
  // tout se joue juste à droite de la niche : à genoux, elle y laissait la moitié de son visage
  const table = scene('E1', 108, ['table_trois', 'mains_noires'], 407, function* (o) {
    const { w, son, dessin, lumiere, paraitre, partir } = o, m = w.puppet('echo_mere', { kind: 'mere', x: 445, screenId: 'mur', anim: 'leve_lampe_deux', facing: 1, alpha: 0, fin: true }), e = w.puppet('echo_enfant', { kind: 'enfant', x: 406, screenId: 'mur', anim: 'rit', facing: -1, alpha: 0, fin: true });
    const t = dessin(TABLE_OMBRE, 372), bol = dessin(BOLS[0]!, 395), pose = (x: number, z: number, n: number) => { bol.x = Math.round(x); bol.z = Math.round(z) - 5; bol.frame = BOLS[Math.max(0, Math.min(8, Math.round(n)))]!; }; pose(395, 24, 0);
    // sa lampe éclaire la scène : quand elle s'écarte, la lumière s'en va avec elle
    const l = lumiere('lampe', { x: m.x + 9, y: MUR + 14, z: 34 }, 90); w.run((function* (): Script { for (;;) { const f = flamme(m)!; l.pos.x = f.x; l.pos.z = f.z; yield 0; } })()); w.run(pendant(1.5, k => { l.intensity = .4 * k; }));
    // elle fait signe à quelqu'un, dehors. Son geste attend qu'on la voie.
    m.allure = .55; son('mother_voice', m.x, .5); yield* paraitre(1.5, m, e, t, bol); m.allure = 1; son('child_laugh', e.x, .7); yield 1.5;
    // on répond de la rue : le fer d'une lanterne qu'on lève, deux fois, à travers les volets. Tout baisse, le temps de tendre l'oreille
    const rue = () => w.audio.sfx('lantern_raise', { x: S.volets!.x, y: MUR, gain: 6, takes: [1] }); r.silence({ depth: .6, fade: .7, keep: ['lantern_raise', 'child_two'] }); yield .8;
    // l'enfant dresse la tête au premier coup ; au second, il sait qui c'est
    rue(); yield .3; joue(e, 'debout'); e.lookAt = { x: S.volets!.x, z: 58 }; yield .65; rue(); yield .45; e.lookAt = undefined; joue(e, 'bondit', 0, 1); yield* jusqua(e, 'saute'); w.audio.sfx('child_two', { x: e.x, y: MUR, gain: .8, takes: [1, 2] }); r.silence(null, 1.2); yield* jusqua(e, 'sol'); son('step_wood', e.x, .7, 1.25); yield .48; son('step_wood', e.x, .5, 1.35);
    // elle vient à lui, elle se met à sa hauteur
    yield .5; m.facing = -1; yield .4; joue(m, 'vient_lampe'); w.run((function* (): Script { yield* jusqua(e); joue(e, 'debout'); e.lookAt = { x: m.x - 4, z: 42 }; })()); yield 1.45; son('step_cloth', m.x, .7, .8); yield* jusqua(m);
    // la première toux, on peut encore croire qu'elle passera
    e.lookAt = undefined; joue(e, 'boit', 0, -1); let tenu = true; w.run((function* (): Script { yield .4; while (tenu) { const a = attache(e, 'main')!, b = attache(e, 'main2')!; pose((a.x + b.x) / 2 - 1, Math.max(24, (a.z + b.z) / 2 + 3.4), e.animTime > .75 ? 1 : 0); yield 0; } })());
    yield* jusqua(e); joue(e, 'tousse_table'); w.run((function* (): Script { yield .12; joue(m, 'rassure'); })()); yield .1; tenu = false;
    // le bol retombe de travers, au bord ; il bascule, et c'est à l'envers qu'il s'arrête
    const x0 = bol.x, z0 = bol.z! + 5; yield* pendant(.1, k => { pose(x0 + (398 - x0) * k, z0 + (24 - z0) * k, 1); }); son('item_put', 398, .4, 1.4); yield* pendant(.26, k => { pose(398 + 2.5 * k * k, 24 - 1.5 * k * k, 1 + 3 * k * k); });
    yield* pendant(.4, k => { pose(400.5 + 1.5 * k, 22.5 - 3 * k - 18.5 * k * k, 4 + 4 * k); }); son('item_put', 402, 1, .62); w.burst('dust', { x: 402, y: MUR + 4, z: 1 }, 5); yield* pendant(.2, k => { pose(402, 1 + 3 * Math.sin(k * Math.PI), 8 - 1.4 * Math.sin(k * Math.PI)); }); son('item_put', 402, .3, .9); pose(402, 1, 8);
    yield* jusqua(e); joue(e, 'voit_mains'); yield* jusqua(e, 'frotte'); son('step_cloth', e.x, .4, 1.4); yield .28; son('step_cloth', e.x, .4, 1.5); r.musique('silence', 3); yield* jusqua(e);
    // il les lui montre. Elle approche la lampe.
    joue(e, 'montre_mains', 0, 1); e.lookAt = { x: m.x - 5, z: 38 }; yield .35; joue(m, 'eclaire_mains'); yield 2.8;
    // elle a vu. Son corps recule avant elle.
    joue(m, 'recule_lampe'); son('mother_breath', m.x, 1); son('step_cloth', m.x, .7, 1.2); yield 1.7; e.lookAt = { x: m.x - 5, z: 48 }; joue(e, 'avance_mains'); yield .6; joue(m, 'recule_encore'); yield 1.3; son('child_call', e.x, .35); yield .9;
    // alors il les cache
    e.lookAt = undefined; joue(e, 'cache_mains'); yield 2.7; w.run(pendant(1.4, k => { l.intensity = .4 * (1 - k); })); yield* partir(1.4, m, e, t, bol);
  });

  // ───── le lit : elle le veille, puis elle le cache ─────
  const lit = scene('E2', 128, ['enfant_tousse', 'lit_ombre'], 128, function* (o) {
    const { w, son, dessin, lumiere, paraitre, partir } = o, g = w.puppet('echo_passant', { kind: 'eteigneur', x: 243, screenId: 'mur', anim: 'marche', animTime: 1.2, facing: -1, alpha: 0, scale: 1.2 });
    // il ne quittera pas ce lit ; elle, le tabouret et le bord du lit
    const e = w.puppet('echo_enfant', { kind: 'enfant', x: 66, z: 17, screenId: 'mur', anim: 'dort', facing: -1, alpha: 0, fin: true }), m = w.puppet('echo_mere', { kind: 'mere', x: 108, screenId: 'mur', anim: 'veille_assise', facing: -1, alpha: 0, fin: true, fil: 200 });
    // la petite lampe est là, tout près
    const petite = dessin(LAMPE_OMBRE, 39, 18), l = lumiere('lampe', { x: 39, y: MUR + 12, z: 30 }, 84); w.run(pendant(1.7, k => { l.intensity = .5 * k; }));
    son('mother_hum', m.x); yield* paraitre(1.7, m, e, petite); yield 1.4; joue(e, 'tousse_dort'); yield .2; son('child_cough', e.x, .3); yield 2; joue(e, 'dort'); w.audio.sfx('mother_voice', { x: m.x, y: MUR, gain: .4, rate: .9, takes: [3, 4] }); yield 1.3;
    // une cloche, loin, dans la rue
    son('bell_cracked', 420, .3); yield 1.2; r.musique('silence', 3); m.lookAt = { x: 300, z: 60 }; yield 1.4; son('bell_cracked', 330, .42); yield .35;
    // elle se met entre la porte et lui
    m.lookAt = undefined; joue(m, 'se_leve_lit'); w.audio.sfx('item_rotate', { of: 'chaise', x: m.x, y: MUR, gain: .8, rate: .8 }); son('mother_breath', m.x, .7); yield .4; e.facing = 1; joue(e, 's_eveille'); son('step_cloth', e.x, .5, 1.2); yield 1.1;
    // il passe. Son ombre traverse le mur, et eux avec.
    const pas = (gain: number) => { son('watcher_step', g.x, gain); };
    son('bell_cracked', 250, .62); w.run(pendant(1.8, k => { g.alpha = .62 * k; })); let foulee = 0; const avance = (x: number) => (function* (): Script { joue(g, 'marche', g.animTime); while (g.x > x) { g.x -= 15 * PAS; if ((foulee -= PAS) < 0) { foulee = 1.05; pas(.5); w.camera.shake(1, .12); } if (m.lookAt) m.lookAt = { x: g.x, z: 66 }; yield 0; } })();
    // alors elle se referme sur lui
    w.run((function* (): Script { yield .5; joue(m, 'couvre_lit'); yield .22; joue(e, 'se_tapit'); son('step_cloth', e.x, .9, .85); yield .66; son('step_wood', m.x, .5, .8); son('step_cloth', e.x, .8, .7); yield .7; m.lookAt = { x: g.x, z: 66 }; })());
    yield* avance(206); joue(g, 'penche_ecoute'); yield 1.7;
    // le pire moment
    joue(e, 'tousse_tapi'); yield .16; son('child_cough', e.x, .2, 1.1); m.dread = .3; m.lookAt = undefined; joue(m, 'couvre_bouche'); yield .8; m.lookAt = { x: g.x, z: 66 };
    // il a entendu. Et il fait non.
    yield .3; joue(g, 'non_de_la_tete'); yield 2.6;
    // son ombre s'en va avant les planches de la fenêtre, où elle finirait sans tête ; ses pas, eux, continuent
    son('bell_cracked', g.x, .75); yield .8; w.run(pendant(2, k => { g.alpha = .62 * (1 - k * k); })); yield* avance(125); son('bell_cracked', -60, .4); m.lookAt = undefined; yield* pendant(1.6, k => { m.dread = .3 * (1 - k); });
    // elle le serre contre elle ; puis elle regarde ses propres mains
    son('mother_breath', m.x, .8, .85); joue(m, 'serre_lit'); yield .3; joue(e, 'se_blottit_lit'); son('step_cloth', e.x, .6); yield 3.3; joue(e, 'tousse_blotti'); yield .25; son('child_cough', e.x, .4); yield .9;
    joue(m, 'regarde_mains_lit'); yield 1.45; son('step_cloth', m.x, .7, 1.2); yield .55; son('step_wood', m.x, .6, .8); yield .6; w.audio.sfx('item_rotate', { of: 'chaise', x: m.x, y: MUR, gain: .6, rate: .7 });
    // il lui tend la main, de là où il est
    joue(e, 'tend_main_lit'); yield 2.6; w.run(pendant(1.5, k => { l.intensity = .5 * (1 - k); })); yield* partir(1.5, m, e, petite);
  });

  // ───── l'âtre : ce qu'elle brûle, ce qu'elle jette ─────
  const atre = scene('E3', 84, ['jouets_jetes'], 430, function* ({ w, son, paraitre, partir }) {
    const m = w.puppet('echo_mere', { kind: 'mere', x: 445, screenId: 'mur', anim: 'jette_drap', facing: 1, alpha: 0, fin: true }), e = w.puppet('echo_enfant', { kind: 'enfant', x: 326, screenId: 'mur', anim: 'debout', facing: 1, alpha: 0, fin: true });
    const b = new Balle(w, MUR, 'wood', SUR_BOIS), feu = (n: number) => { son('brazier_light', 516, .6); w.burst('ember', { x: 514, y: PLAN.atre.avant, z: 14 }, n); };
    // (elle se tient à droite de la niche : penchée sur son geste, son visage y passait derrière)
    /** La main s'ouvre : à partir de là elle ne suit plus que son élan, jusqu'à l'arrêt. */
    const lance = function* (p: Puppet, geste: keyof typeof LACHER, vx: number, vz: number, but?: number): Script {
      while (p.animTime + PAS <= LACHER[geste]) yield 0; const { x, z } = attache(p, 'bout')!, h = z - CONTACT.balle; b.part(x, h, but === undefined ? vx : b.elan(x, h, vz, but), vz); w.run((function* (): Script { while (b.ombre.alpha && !b.posee) { b.vole(); yield 0; } })());
    };
    /** Se baisser sur elle : elle quitte le sol dans la main, pas avant. */
    const ramasse = function* (p: Puppet): Script { p.lookAt = undefined; joue(p, 'ramasse'); const t = PUPPET_ANIMS[p.kind].ramasse!.evts![0]!.t; while (p.animTime + PAS <= t) yield 0; b.cache(); son('step_cloth', p.x, .7, p === e ? 1.2 : .8); yield* jusqua(p); };
    // la balle est restée par terre, derrière elle
    b.part(m.x - CONTACT.ramasseMere, 0, 0, 0); b.ombre.alpha = 0; w.run(pendant(1.6, k => { r.feu(k); })); son('brazier_light', 516, .5); m.allure = .35; yield* paraitre(1.6, m, b.ombre); m.allure = 1;
    yield* jusqua(m, 'lache'); son('step_cloth', m.x, .9, .7); yield* jusqua(m, 'feu'); feu(16); w.run(pendant(.9, k => { r.feu(1 + .7 * Math.sin(k * Math.PI)); }));
    // il était derrière le vaisselier
    w.run((function* (): Script { yield .5; e.alpha = 1; joue(e, 'vient_voir'); yield* jusqua(e); joue(e, 'debout'); e.lookAt = { x: m.x, z: 46 }; })()); yield* jusqua(m, 'essuie'); son('step_cloth', m.x, .4, 1.2); yield* jusqua(m);
    // elle voit la balle. Elle ne le regarde pas. Il la reçoit dans le manteau.
    joue(m, 'debout', 0, -1); m.lookAt = { x: b.x, z: 3 }; yield .8; w.run((function* (): Script { yield 1.7; e.lookAt = undefined; joue(e, 'suit_balle'); })()); yield* ramasse(m); joue(m, 'jette_bas'); w.run((function* (): Script { yield* jusqua(m); joue(m, 'debout'); })());
    b.butoir = { x: e.x + 7, cote: 1, tape: () => { b.vx = b.elan(b.x, b.z, b.vz, e.x + CONTACT.ramasseEnfant); e.lookAt = undefined; joue(e, 'recoit'); son('step_cloth', e.x, .6, 1.3); } }; yield* jusqua(m, 'elan'); son('step_cloth', m.x, .8, 1.35); yield* lance(m, 'jette_bas', -68, 20); while (b.butoir) { e.lookAt = { x: b.x, z: b.z }; yield 0; }
    // il croit qu'elle joue
    yield* jusqua(e, 'rit'); son('child_laugh', e.x, .9); yield* jusqua(e); m.lookAt = { x: e.x, z: 26 }; yield* ramasse(e); joue(e, 'lance_balle', .2); yield* lance(e, 'lance_balle', 0, 46, m.x - CONTACT.ramasseMere);
    w.run((function* (): Script { yield .9; son('child_laugh', e.x, .7, 1.05); yield* jusqua(e); joue(e, 'suit_balle'); })()); while (!b.posee) { m.lookAt = { x: b.x, z: b.z }; yield 0; } r.musique('silence', 3); yield 1.1;
    // elle recommence. Plus fort.
    yield* ramasse(m); joue(m, 'serre_balle'); son('mother_breath', m.x, .7, .9); yield* jusqua(m); joue(m, 'jette_loin'); yield* jusqua(m, 'elan'); son('step_cloth', m.x, 1.1, 1.15); yield* lance(m, 'jette_loin', -230, 23); son('mother_breath', m.x, .8, 1.15);
    w.run((function* (): Script { yield* jusqua(m); joue(m, 'sanglote', 0, 1); yield .5; son('mother_sob', m.x, .4); })());
    // par-dessus lui
    e.lookAt = undefined; joue(e, 'manque_balle'); yield () => b.x < 326 || b.posee; b.cache(); son('splash', 309, .16, .8, 1);
    // il regarde là où elle est tombée, puis elle
    yield* jusqua(e); joue(e, 'debout', 0, -1); e.lookAt = { x: 300, z: 6 }; yield 1.7; e.lookAt = undefined; joue(e, 'se_retourne', 0, 1); yield* jusqua(e); yield .5;
    // elle l'entend. Elle ne se retourne pas.
    joue(e, 'tousse_debout'); yield* jusqua(e, 'toux'); joue(m, 'se_raidit'); yield 1; feu(8); yield* jusqua(e); yield .8; w.run(pendant(1.6, k => { r.feu(1 - k); })); yield* partir(1.6, m, e);
  });

  // ───── la porte ─────
  const porte = scene('E4', 98, ['coups_porte'], PORTE_X, function* ({ w, son, dessin, paraitre }) {
    r.presente(0); r.porte(90); const m = w.puppet('echo_mere', { kind: 'mere', x: MERE_X - 14, screenId: 'mur', anim: 'pousse_enfant', facing: 1, alpha: 0, fin: true }), e = w.puppet('echo_enfant', { kind: 'enfant', x: MERE_X, screenId: 'mur', anim: 'projete', facing: -1, alpha: 0, fin: true }), planche = dessin(PLANCHE, PORTE_X + ECART, 2); planche.mur = true;
    son('door_open', PORTE_X, .45, 1.2); w.run(pendant(.8, k => { r.jour(1 + .3 * k); })); yield* paraitre(1.1, m, e); yield* jusqua(m, 'pousse'); son('step_cloth', e.x, .9, .9); yield .58;
    // il est dehors avant d'avoir compris. Leurs mains sont encore tendues.
    joue(m, 'referme'); yield 1.3; w.run(pendant(.42, k => { r.porte(90 * (1 - k * k)); if (k > .6) e.alpha = 0; })); yield* jusqua(m, 'claque'); son('plank_fall', PORTE_X, .9, .7); son('knock', PORTE_X, .9, .55); w.camera.shake(2, .2); r.jour(1); r.musique('silence', 6); w.run(pendant(.15, k => { planche.alpha = k; }));
    // le battant l'a couvert : il ne revient qu'une fois la porte close, plus pâle, de l'autre côté du bois
    e.x += ECART; w.run((function* (): Script { yield .35; yield* pendant(.9, k => { e.alpha = DEHORS * k; }); })());
    joue(e, 'porte_close'); yield* jusqua(m); joue(m, 'tient_porte'); son('mother_breath', m.x, .8); yield* jusqua(e); joue(e, 'frappe_porte'); const temps = (t: number) => () => e.animTime >= t;
    // trois
    yield temps(1); joue(m, 'pousse_fort');
    // un pas monte dans la rue. Il appelle. Ce n'est personne.
    yield temps(1.7); w.run((function* (): Script { for (let i = 0; i < 5; i++) { son('step_stone', PORTE_X + 70 + 14 * i, .3 - .04 * i, .9); yield .42; } })()); yield temps(3.1); w.audio.sfx('child_two', { x: e.x, y: MUR, gain: .6, takes: [3, 4] }); yield temps(4.4); joue(m, 'revient_porte'); yield temps(5.5); joue(m, 'tient_porte', 2.1);
    // trois
    yield temps(6.4); joue(m, 'tourne_tete'); yield temps(9.2); son('mother_breath', m.x, .6, .9); joue(m, 'tient_porte', 2);
    // deux
    yield temps(12.5); m.lookAt = { x: PORTE_X + 2, z: 19 }; yield temps(15.4); m.lookAt = undefined;
    // un. Puis presque plus rien : la pièce respire encore, une poutre travaille, et on écoute le coup suivant. Muet tout à fait, cela passait pour une panne de son
    yield temps(15.62); r.silence({ depth: .18, fade: 2.6 });
    yield temps(17); joue(m, 'glisse_au_sol'); son('step_cloth', m.x, .9, .7); yield temps(18.2); w.audio.sfx('poutre' as SfxId, { x: PORTE_X - 40, y: MUR, gain: 1.5, takes: [4] }); yield temps(19.5); son('mother_breath', m.x, .5, .8); yield temps(20.6); r.silence(null, 2.4); son('mother_sob', m.x, .9, .92); yield temps(22.6); son('child_cough', e.x, .28, .95);
    // deux paumes, une planche entre elles. Puis une.
    yield 1.1; joue(e, 'paume_assis'); yield 1.5; joue(m, 'paume_a_terre'); yield 2; yield* pendant(4.2, k => { e.alpha = DEHORS * (1 - k); });
    // les jours passent sous la porte, un par un. Puis un pas monte, un long, un court ; et deux coups, un temps, deux coups. Un poing d'homme.
    w.run((function* (): Script { yield 1.5; for (const [g, v, s] of [[.4, .82, .6], [.26, .98, .34], [.55, .82, .6], [.36, .98, 0]] as const) { son('step_stone', PORTE_X + 12, g, v); yield s; } })());
    yield* pendant(2.75, k => { r.jour(.56 + .44 * Math.cos(k * 22 * Math.PI)); }); yield .75;
    for (let n = 0; n < 4; n++) { son('knock_loud', PORTE_X + 6, .8, .97 + .03 * (n % 2)); w.camera.shake(.8, .1); if (n === 1) joue(m, 'se_releve'); yield n === 1 ? .72 : .27; }
    yield* jusqua(m); joue(m, 'tient_porte'); yield* pendant(1, k => { planche.alpha = 1 - k; });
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
