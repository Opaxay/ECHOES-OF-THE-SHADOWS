/**
 * LES PASSAGES DU HÉROS : ce qui relie deux poses que le jeu enchaîne. Il freine et pivote, s'arrête, s'enveloppe ou se découvre, baisse le bras, s'accroche et enjambe, porte, tombe.
 * Le jeu répond à la touche sans les attendre (src/world/player.ts) : ce ne sont que des images. `nu` : sans les bottes, que le jeu garde posées au sol.
 */
import { heroReach, HERO } from '../../src/art/stride';
import type { HeroPose } from './hero';
import { REST } from './hero';
import { ACTS, POING, YAW, attend, attendL, attendNu, bake, breath, creep, gait, gisant, held, hid, high, on, porte, run, runSpan, seq, span, type Act, type Dir, type Extra } from './hero_clips';
import { coiffe } from './hero_cloche';
import { TAU, at, lerp, smooth, type Ease, type V } from './math';
import type { Jobs } from './types';
import { ramp } from '../paint/kit';

const DIRS: Dir[] = ['s', 'n', 'e', 'w'];
/** ce qu'il a dans les mains : rien, la lanterne, un objet */
type Mains = '' | '_l' | '_o';
const base = (m: Mains, d: Dir): HeroPose => (m === '_l' ? held(d) : m === '_o' ? porte(d) : REST), lan = (m: Mains) => (m === '_l' ? { lan: on } : m === '_o' ? { tient: 'deux' as const } : {});
const REPOS = (m: Mains) => (m === '_l' ? attendL : m === '_o' ? (d: Dir) => attend(porte(d)) : attendNu), repos = (m: Mains, d: Dir) => breath(0, base(m, d));
const de = (nom: string) => (d: Dir): Act => ACTS[nom]!.act(d);

// ── porter ──
const bras = (d: Dir, k: number, up: number): Partial<HeroPose> => { const p = porte(d); return { rx: p.rx, ry: p.ry, rz: p.rz + k * up, lx: p.lx, ly: p.ly, lz: p.lz + k * up }; };
const porteActs: Record<string, (d: Dir) => Act> = {
  idle_o: d => ({ ...attend(porte(d)), tient: 'deux' }),
  walk_o: d => ({ n: 10, fps: 20, loop: true, afoot: true, stride: span(d), move: 50, gust: 12, tient: 'deux', pose: t => ({ ...gait(t, porte(d), d, { arms: false }), ...bras(d, .8, Math.cos(4 * Math.PI * (t - .4))) }) }),
  run_o: d => ({ n: 10, fps: 21, loop: true, afoot: true, stride: runSpan(d), move: 84, gust: 17, tient: 'deux', pose: t => { const p = run(t, d, porte(d), false); return { ...p, twist: p.twist * .6, ...bras(d, 1.1, Math.cos(4 * Math.PI * (t - .42))) }; } }),
};

// ── demi-tours et quarts de tour ──
/** Il plante le pied devant lui et se rejette en arrière ; il regarde encore où il allait, et ce qu'il porte continue sans lui. */
const frein = (m: Mains) => (d: Dir): Act => {
  const b = base(m, d), va = m === '_l' ? { ry: b.ry + 2, rz: b.rz + 1.8, lx: 7.4, ly: 3.4, lz: 17 } : m === '_o' ? { ry: b.ry + 1.6, ly: b.ly + 1.6, rz: b.rz - .6, lz: b.lz - .6 } : { rx: -6.6, ry: 4.4, rz: 16.6, lx: 7, ly: 3.6, lz: 17 };
  return { n: 4, fps: 22, de: 1, nu: true, ...lan(m), apres: de(m === '_l' ? 'walk_l' : 'walk'), air: () => [110, 0], pose: seq(4, { ...b, lean: 8, fry: 5, fly: -4 }, [[1, { ...va, hz: 13.2, hy: -1.4, lean: -1, npitch: 7, openL: .35 }, 'lin'], [3, { hz: 12.7, hy: -1.9, lean: -4, npitch: 9 }]]) };
};
/** De quel lacet à quel lacet, au plus court ; un demi-tour passe de face ou de profil, la lanterne devant lui : jamais de dos au joueur. */
const lacets = (a: Dir, b: Dir): [number, number] => { const y0 = YAW[a]; let y1 = YAW[b]; if (a + b === 'nw') y1 += 360; if (a + b === 'wn') y1 -= 360; return [y0, y1]; };
/** ce que fait son bras pendant qu'il tourne : rien, la lanterne levée, ou cachée (sans elle, tapi) */
type Etat = '' | 'haut_' | 'voile_';
/** La tête part la première, l'épaule suit, la cape arrive après. Les bras chargés, il fléchit davantage et le poids met deux images de plus à passer devant lui. Levée, la lanterne passe au-dessus de lui ; voilée, la main ne lâche pas la cape. */
const volte = (a: Dir, b: Dir, m: Mains, etat: Etat = '') => (): Act => {
  const pose = (d: Dir) => (etat === 'haut_' ? high(d) : etat ? (m ? hid() : creep()) : base(m, d));
  const [y0, y1] = lacets(a, b), loin = a + b === 'ew' || a + b === 'we' || a + b === 'ns' || a + b === 'sn', lourd = loin && m === '_o', haut = etat === 'haut_', n = lourd ? 7 : loin ? 5 : 3, p = pose(a), q = pose(b), sens = Math.sign(y1 - y0);
  return { n, fps: loin ? 30 : 22, de: 1, a: n - 1, nu: true, ...(etat === 'voile_' && m ? { lan: () => 2 as const } : lan(m)), pose: t => {
    const k = smooth(0, 1, t), o = Math.sin(t * Math.PI), out = { ...p } as Record<string, number>; for (const c in q) out[c] = lerp(p[c as keyof HeroPose], q[c as keyof HeroPose], k);
    const r = out as unknown as HeroPose;
    // il ne freine pas d'abord : ses pieds sont encore écartés d'un pas, là où le jeu les tient au sol ; la cape s'ouvre autour d'eux
    const a = (y1 - y0) * k * Math.PI / 180, e = etat && loin ? (haut ? 6 : 4.4) : 0, pieds = e ? { frx: -HERO.wide + e * Math.sin(a), fry: e * Math.cos(a), flx: HERO.wide - e * Math.sin(a), fly: -e * Math.cos(a) } : {};
    return { ...r, ...pieds, ryaw: (y1 - y0) * k, rz: r.rz + (haut ? 5 * o : 0), ry: r.ry * (haut ? 1 - .8 * o : 1), hz: r.hz - .5 + (haut ? 1.4 : lourd ? -1.7 : loin ? -.9 : -.3) * o, lean: r.lean + (loin ? 4 : 3) * (haut ? 1 - .6 * o : 1), nyaw: r.nyaw + sens * (loin ? 26 : 14) * o, twist: r.twist + sens * (loin ? 12 : 6) * o };
  } };
};
const TOURS: [Dir, Dir][] = DIRS.flatMap(a => DIRS.filter(b => b !== a).map(b => [a, b] as [Dir, Dir]));

// ── départ ──
/** Le buste part avant le pied, la cape reste en arrière : deux images, entre celles du repos et le premier pas. */
const depart = (m: Mains) => (d: Dir): Act => { const marche = m === '_o' ? porteActs.walk_o! : de('walk' + m), but = marche(d).pose(.1, d); return { n: 4, fps: 30, de: 1, a: 3, nu: true, ...lan(m), suite: marche, entre: .1, pose: seq(4, repos(m, d), [[3, { ...but, lean: but.lean + 1.5 }, 'lin']]) }; };

// ── arrêts ──
/** Le poids arrive sur le pied de devant, passe un peu trop loin, revient : l'étoffe le dépasse et retombe après lui. */
const arret = (m: Mains) => (d: Dir): Act => { const b = repos(m, d), bal = m === '_l' ? { ry: b.ry + 1.4, rz: b.rz + .5 } : {}; return { n: 8, fps: 20, de: 1, nu: true, ...lan(m), apres: de(m === '_l' ? 'walk_l' : 'walk'), suite: REPOS(m), air: t => [t < .3 ? 80 : 0, 0],
  pose: seq(8, { ...b, hz: 13.6, lean: 8, fry: 5, fly: -4 }, [[1, { ...bal, hz: 13.2, hy: -.4, lean: 6, npitch: 5, twist: b.twist + 4 }, 'lin'], [2, { hz: 13, lean: 1, npitch: 6 }, 'out'], [4, { ry: b.ry - .6, hz: 14.3, hy: 0, lean: b.lean + 2, npitch: b.npitch + 2, twist: b.twist - 2, fry: 1.4, fly: -1.4 }], [7, b]]) }; };
/** De la course, il faut deux temps : le pied planté loin devant, le corps en arrière ; puis tout ce qui le poussait lui passe sur les épaules. */
const derape = (m: Mains) => (d: Dir): Act => { const b = repos(m, d), va = m === '_l' ? { ry: b.ry + 2.2, rz: b.rz + 2, lx: 7.8, ly: 2.6, lz: 18.4 } : m === '_o' ? { ry: b.ry + 1.4, ly: b.ly + 1.4 } : { rx: -7.4, ry: 2.4, rz: 18, lx: 7.6, ly: 3, lz: 18.4 };
  return { n: 11, fps: 20, de: 1, nu: true, ...lan(m), apres: de(m === '_l' ? 'run_l' : 'run'), suite: REPOS(m), air: t => [t < .36 ? 150 * (1 - t / .36) : 0, 0],
    pose: seq(11, { ...b, hz: 13.4, lean: 14, fry: 6, fly: -5 }, [[1, { ...va, hz: 12.9, hy: -1.4, lean: 2, npitch: 6, openL: .4 }, 'lin'], [2, { hz: 12.3, hy: -2.2, lean: -7, npitch: 8 }, 'out'], [3, { hz: 12.2, lean: -7 }], [6, { ...b, hz: 13.4, hy: .3, lean: 11, npitch: 10, fry: 2, fly: -2 }], [8, { hz: 14.3, hy: 0, lean: 1, npitch: 0 }], [10, b]]) }; };

// ── la cape et le bras, en marchant (bottes à part) ou sur place ──
const pas = (p: HeroPose): HeroPose => ({ ...p, hz: p.hz - .5, lean: p.lean + 5, npitch: p.npitch - 2 });
/** De la marche voilée au pas, et retour. La main gauche va chercher le bord de la cape et l'amène devant la flamme ; l'étoffe la couvre, puis la découvre. */
const vient = (d: Dir): Act => { const a = pas(held(d)), b = pas(hid()); return { n: 6, fps: 20, de: 1, a: 5, nu: true, lan: t => (t * 5 < 3 ? 1 : 2), apres: de('walk_l'), pose: seq(6, a, [[2, { lx: 1.6, ly: 5.4, lz: 14.6, rx: -4, ry: 5.4, rz: 19.4, openR: .5, npitch: 5 }, 'lin'], [2.01, { grab: 1 }, 'lin'], [5, b, 'out']]) }; };
const va = (d: Dir): Act => { const a = pas(hid()), b = pas(held(d)); return { n: 6, fps: 20, de: 1, a: 5, nu: true, lan: t => (t * 5 < 1 ? 2 : 1), apres: de('veilwalk_l'), pose: seq(6, a, [[1, { lx: -.4, ly: 8.6, lz: 17.6, rx: -3, ry: 6.4, rz: 20, openR: .6 }, 'lin'], [2.8, { lx: 4.6, ly: 4.6, lz: 14.6, rx: -4.2, ry: 9, rz: 23 }, 'lin'], [3, { grab: 0 }, 'lin'], [5, b, 'out']]) }; };
/** Sur place, le même geste prend le temps qu'il faut. */
const decouvre = (d: Dir): Act => { const b = repos('_l', d); return { n: 8, fps: 20, de: 1, lan: t => (t * 7 < 1.5 ? 2 : 1), apres: de('veiled_l'), suite: attendL, pose: seq(8, hid(), [[1.4, { lx: -.4, ly: 8.6, lz: 17.8, rx: -3, ry: 6, rz: 20, openR: .6, hz: 13.6 }], [3.4, { lx: 4.8, ly: 4, lz: 14.4, rx: lerp(-3, b.rx, .8), ry: 9, rz: 23, openR: .9, hz: 14.5, lean: 4, npitch: 4 }, 'lin'], [3.6, { grab: 0 }, 'lin'], [5, { ...b, lean: 2 }, 'out'], [7, b]]) }; };
const bras_ = (d: Dir, monte: boolean, marche: boolean): Act => {
  const f = marche ? pas : (p: HeroPose) => p, a = f(monte ? held(d) : { ...high(d) }), b = marche ? f(monte ? high(d) : held(d)) : monte ? high(d) : repos('_l', d), mid = { rx: lerp(a.rx, b.rx, .5) - 1.4, ry: lerp(a.ry, b.ry, .5) + 2.4, rz: lerp(a.rz, b.rz, monte ? .6 : .55) };
  return { n: 6, fps: 20, de: 1, a: marche ? 5 : 6, nu: marche, lan: on, apres: de(marche ? (monte ? 'walk_l' : 'raisewalk_l') : 'raised_l'), ...(marche ? {} : { suite: attendL }), pose: seq(6, a, [[2, { ...mid, npitch: lerp(a.npitch, b.npitch, .5), lean: lerp(a.lean, b.lean, .5) }, 'lin'], [4, { ...b, rz: b.rz + (monte ? .8 : -.8), hz: b.hz - (monte ? 0 : .3) }, 'out'], [5, b]]) };
};
/** Mains vides : il se tapit en marchant, ou se redresse. */
const tatonne = (vers: boolean) => (): Act => { const a = pas(vers ? REST : creep()), b = pas(vers ? creep() : REST); return { n: 5, fps: 20, de: 1, a: 4, nu: true, apres: de(vers ? 'walk' : 'veilwalk'), pose: seq(5, a, [[4, b]]) }; };

// ── frapper à une porte ──
/** Le poing monte en deux images avant le premier coup, et redescend après le dernier. */
const poing: Record<string, (m: Mains) => Act> = {
  leve_poing: m => ({ n: 4, fps: 30, de: 1, a: 3, ...lan(m), apres: de(m ? 'idle_l' : 'idle'), pose: seq(4, repos(m, 'n'), [[1.6, { lx: 7.6, ly: 5, lz: 20.4, openL: .7, lean: 4 }, 'lin'], [3, { ...repos(m, 'n'), ...POING }, 'lin']]) }),
  baisse_poing: m => ({ n: 7, fps: 20, de: 1, ...lan(m), apres: de(m ? 'knock_l' : 'knock'), suite: REPOS(m), pose: seq(7, { ...repos(m, 'n'), ...POING }, [[2.6, { lx: 7.4, ly: 4.6, lz: 19, openL: .5, lean: 3, npitch: 3 }, 'in'], [5, { ...repos(m, 'n'), lz: 13 }, 'out'], [6, repos(m, 'n')]]) }),
};

// ── pousser ──
/** Contre une chose lourde qui roule, unités du modèle : devant lui, et du sol. */
const CONTRE = { y: 14, z: 20 };
/** De dos comme de face, les mains plus écartées : on les voit de part et d'autre du corps. */
const large = (d: Dir) => (d === 'n' || d === 's' ? 9 : 4.6);
/** Le dos penché dedans, les bras tendus. La lanterne pend au poignet droit, en retrait : elle ne touche pas ce qu'il pousse. */
const pousse = (m: Mains, d: Dir): HeroPose => ({ ...REST, hz: 13.6, hy: -1.4, lean: 19, npitch: -8, lx: large(d), ly: CONTRE.y, lz: CONTRE.z, openL: .95, openR: .95, ...(m ? { rx: -large(d) - 1.8, ry: CONTRE.y - 3, rz: CONTRE.z + 4 } : { rx: -large(d), ry: CONTRE.y, rz: CONTRE.z }) });
/** Ses mains ne bougent pas sur la chose : toute la marche est dans les hanches et les jambes. */
const pushwalk = (m: Mains) => (d: Dir): Act => ({ n: 10, fps: 16, loop: true, afoot: true, stride: span(d, .8), move: 44, gust: 9, ...lan(m), tient: 'gauche', pose: t => {
  const p = pousse(m, d), g = gait(t, p, d, { slow: .8, pas: .85, lift: 2.1, low: .5, arms: false }), a = Math.cos(2 * TAU * (t - .1)); return { ...g, twist: 5 * Math.cos(TAU * t), lean: p.lean + 1.6 * a, npitch: p.npitch + 2.4 * a, hy: p.hy + .5 * a };
} });
/** La chose s'arrête : il décolle les mains et se redresse. */
const lachePousse = (m: Mains) => (d: Dir): Act => ({ n: 8, fps: 20, de: 1, nu: true, ...lan(m), apres: pushwalk(m), suite: REPOS(m), pose: seq(8, pousse(m, d), [[2, { lean: 15, ly: 11, lz: 18, ...(m ? {} : { ry: 11, rz: 18 }) }, 'in'], [6, repos(m, d), 'out'], [7, repos(m, d)]]) });
/** Un coup d'épaule dans une porte barrée : il se tasse, l'épaule gauche part, il pèse dessus ; le bois le renvoie d'un petit pas. */
const epaule = (m: Mains) => (d: Dir): Act => ({ n: 18, fps: 30, events: { 5: 'choc' }, ...lan(m), suite: REPOS(m), air: () => [0, -240], pose: seq(18, base(m, d), [
  [3, { hz: 11, hy: -1.8, hx: -1.6, lean: 14, side: 12, twist: -16, npitch: 8, frx: -3.4, fry: -2.4, fly: 1, lx: 4.6, ly: 4, lz: 15 }, 'out'], [5, { hz: 13.2, hy: 2.6, hx: 2, lean: 21, side: -17, twist: 30, npitch: -2, fry: -4, frz: .8, frp: 30, fly: 3.4, lx: 2.6, ly: 5, lz: 17 }, 'in'], [7, { hy: 3, hz: 12.8, lean: 24, side: -19, npitch: 4 }],
  [12, { hz: 13, hy: -1.6, hx: -.6, lean: 2, side: 4, twist: 2, npitch: 8, fry: -3.4, frz: 0, frp: 0, fly: .8, flz: 1.2, lx: 5.4, ly: 4, lz: 14 }], [15, { hy: -.6, lean: 3, npitch: 4, fly: 0, flz: 0, fry: -1.4, frz: .8 }], [17, repos(m, d)]]) });

// ── l'échelle ──
const CORDE = ACTS.climb!.act('n'), monte0 = CORDE.pose(0, 'n'), L_ECH: Partial<HeroPose> = { rx: -8.4, ry: 3.6, openR: .95 };
const grimpe = (m: Mains) => (t: number): HeroPose => { const p = CORDE.pose(t, 'n'); return m ? { ...p, ...L_ECH, rz: p.rz + 1 } : p; };
const echelle = (m: Mains): Record<string, () => Act> => {
  const b = base(m, 'n'), g0 = grimpe(m)(0), en = (l: [number, Partial<HeroPose>, Ease?][], n: number, from: HeroPose) => seq(n, from, l);
  return {
    // il lève les bras vers le barreau, un pied y est déjà
    prend_echelle: () => ({ n: 5, fps: 20, de: 1, a: 4, ...lan(m), apres: de(m ? 'walk_l' : 'walk'), pose: en([[2, { hz: 13.6, lean: 5, npitch: -10, rz: 24, ry: 6, lx: 4.8, ly: 6, lz: 23, frz: 3, fry: 3, rx: m ? -9 : -5 }, 'lin'], [4, g0, 'out']], 5, pas(b)) }),
    lache_echelle: () => ({ n: 7, fps: 20, de: 1, ...lan(m), apres: () => ({ ...CORDE, ...lan(m), pose: grimpe(m) }), suite: REPOS(m), pose: en([[2, { hz: 13.2, lean: 6, npitch: 6, frz: 0, flz: 0, fry: 1.6, fly: 0, frp: 0, flp: 0, lz: 18, ly: 4 }], [4, { ...repos(m, 'n'), hz: 14.4 }], [6, repos(m, 'n')]], 7, g0) }),
    // en haut : le genou passe, les mains poussent sur les montants, il se déplie sur la dalle
    enjambe: () => ({ n: 7, fps: 20, de: 1, a: 6, nu: true, ...lan(m), apres: () => ({ ...CORDE, ...lan(m), pose: grimpe(m) }), pose: en([[2, { hz: 11.2, lean: 28, npitch: -6, side: -9, twist: 8, rz: m ? 20 : 14, lz: 13.4, ry: 5, ly: 5, lx: 8.6, rx: m ? -9.4 : -8.6, frz: 4, fry: 4 }], [4, { hz: 13, lean: 19, npitch: 0, side: 5, twist: -5, lz: 12, ly: 3 }], [6, pas(b)]], 7, g0) }),
    // d'en haut : dos au vide, il s'accroupit, une main sur le montant, et descend un pied qu'il ne voit pas
    descend: () => ({ n: 7, fps: 20, de: 1, a: 6, ...lan(m), suite: () => ({ ...CORDE, ...lan(m), pose: grimpe(m) }), pose: en([[2, { hz: 10.8, hy: -1, lean: 27, npitch: 16, nyaw: 22, side: -8, twist: 8, rz: m ? 21 : 13, ry: 5, lx: 8.6, rx: m ? -9.4 : -8.6, ly: 5, lz: 12.6, frz: 0, fry: 2, fly: -3, flz: -2.4, flp: 22 }], [4, { hz: 12.4, lean: 15, npitch: 12, nyaw: 12, side: 4, twist: -4, lz: 18, rz: m ? 23 : 18, fly: 1, flz: -3 }, 'lin'], [6, g0]], 7, pas(b)) }),
  };
};
/** Sans sol sous lui, lanterne en main. */
const lanterne: Record<string, (d: Dir) => Act> = {
  // pris ou lâché d'un coup, il ne la change pas de place : la main part d'où l'arrêt et la marche la tiennent, et la serre
  fall_l: d => { const f = ACTS.fall!.act(d), h = held(d); return { ...f, lan: on, pose: (t, q) => ({ ...f.pose(t, q), openR: .95, rx: h.rx, ry: h.ry + 1.2 * Math.sin(TAU * t), rz: h.rz + 1.2 * (1 - Math.cos(TAU * t)) }) }; },
};

// ── tomber à l'eau ──
/** Le pied ne trouve rien : les bras partent en l'air, le buste en arrière ; puis il bascule en avant et l'eau noire le prend, l'étoffe en dernier. */
export const PLONGEON = { n: 11, fps: 22, plouf: 5 };
const tombe = (m: Mains) => (d: Dir): Act => {
  const b = base(m, d), G = 620, t0 = 2.4 / PLONGEON.fps, corps = seq(PLONGEON.n, b, [[1, { hz: 13.4, lean: 11, npitch: 12, fry: 5, frz: -1, frp: 14, openL: .5 }, 'lin'], [2.6, { hz: 13.8, lean: -13, npitch: -8, side: 5, rx: -9.4, ry: 2, rz: 31, lx: 9, ly: 3, lz: 29, fry: 7, frz: 4, frp: -14, openR: .95, openL: .9 }, 'out'],
    [5, { lean: 14, npitch: 14, side: -6, rx: -10, ry: 6, rz: 34, lx: 9.6, ly: -1, lz: 33, fry: 2, frz: 3, fly: -5, flz: 5, flp: 40 }], [10, { lean: 4, npitch: -12, side: 0, rz: 40, lz: 41, lx: 6, rx: -7 }]]);
  return { n: PLONGEON.n, fps: PLONGEON.fps, events: { [PLONGEON.plouf]: 'plouf' }, eau: true, ...lan(m), lan: t => (m === '_l' && t * (PLONGEON.n - 1) < PLONGEON.plouf + 2 ? 1 : 0), apres: de(m === '_l' ? 'walk_l' : 'walk'), air: t => [0, t > .28 ? 260 : 20], pose: t => { const s = Math.max(0, t * (PLONGEON.n - 1) / PLONGEON.fps - t0), z = Math.min(52, .5 * G * s * s), p = corps(t); return { ...p, hz: p.hz - z, rz: p.rz - z, lz: p.lz - z, frz: p.frz - z, flz: p.flz - z }; } };
};

// ── bousculé ──
/** Un choc devant lui : il part en arrière, retombe assis, glisse sur une main sans lâcher la flamme, puis se relève. Jamais de coup montré : seulement le poids. */
const renverse = (m: Mains) => (d: Dir): Act => { const L = m === '_l', b = base(m, d), R = (x: number, y: number, z: number): Partial<HeroPose> => (L ? { rx: x, ry: y, rz: z, openR: .95 } : { rx: x * .6, ry: y * .7, rz: z > 26 ? 15 : z * .36 }); return { n: 27, fps: 15, events: { 0: 'choc', 5: 'land', 14: 'rise' }, ...lan(m), suite: REPOS(m),
  air: t => [t < .19 ? 110 : t > .44 && t < .72 ? 60 : 0, t > .06 && t < .175 ? 60 : t > .44 && t < .72 ? -85 : 0], pose: seq(27, { ...b, hz: 14, hy: -1, lean: -9, npitch: 14, ...R(-7, 12, 27), lx: 6.6, ly: 10.6, lz: 21, openL: .7 }, [
    [1, { hz: 14.4, hy: -2, lean: -18, npitch: 20, ...R(-8, 12.6, 29), fry: 4, fly: 2, frz: 1 }, 'out'],
    [2, { hz: 13.4, hy: -3, hpitch: -18, lean: 6, npitch: 22, fry: 8, frz: 5, frp: -26, fly: 6, flz: 3.4, flp: -20 }], [4, { hz: 7.6, hy: -4, hpitch: -34, lean: 24, npitch: 16, fry: 12, frz: 7, fly: 10.4, flz: 5, ly: 0, lx: 7.4, lz: 12, ...R(-8.4, 9, 26) }, 'lin'],
    [5, { hz: 3.2, hpitch: -30, lean: 12, npitch: 20, fry: 13, frz: 3, frp: -20, fly: 11.4, flz: 2, lx: 8, ly: -7, lz: 1.4, ...R(-8.6, 7, 17) }, 'in'], [6, { hz: 3.4, lean: -2, npitch: 6, side: 7, frz: 1.4, flz: .6, ly: -8, ...R(-9, 6, 25) }, 'out'], [8, { hz: 3, hpitch: -26, lean: 2, side: 11, npitch: 12, frz: 0, flz: 0, frp: -8, flp: -8, ...R(-9, 6.4, 23) }],
    [9, { npitch: 16 }], [11, { npitch: 13, lean: 4 }], [12, { npitch: -6, nyaw: -4, lean: 8, side: 8 }], [14, { hz: 6.8, hy: -3, hpitch: -4, lean: 26, side: 4, npitch: 8, nyaw: 0, fry: 3.6, frz: 0, frp: 0, flx: 2.8, fly: -5, flz: .6, flp: 56, lx: 7, ly: 2, lz: 6, ...R(-8.2, 8, 20) }],
    // il se hisse sans élan : l'écharpe le suit au lieu de lui passer sur la tête
    [18, { hz: 10.2, hy: -1.4, hpitch: 0, lean: 24, side: 0, npitch: 10, fly: -4, flp: 26, flz: .2, lx: 4.8, ly: 4.6, lz: 10.6, ...R(-7, 8.6, 20.4) }], [22, { ...b, hz: 13.9, lean: 5, npitch: 6 }], [25, repos(m, d)]]) }; };

// ── haler ──
/** La corde passe du poing, sur l'épaule gauche, jusque dans son dos : ces points sont dans le repère du buste, le dernier est `hand`, où le lieu attache la sienne. */
const BRICOLE: V[] = [[3, 5.4, 7.4], [3.3, 3, 10.3], [3.5, -.8, 11.3], [3.4, -4.4, 9.8], [3, -7.6, 7.6]], CHANVRE = { ramp: ramp('2a1c28 50383a 80604c b08c62 dcbc84'), base: .62, form: .8, pri: 2.4, bias: 2 };
const bricole = (): Extra => ({ apart: false, step: () => {}, mesh: (m, r) => m.tube([r.haL, ...BRICOLE.map(q => at(r.chest, q))], .62, CHANVRE, 6) });
/** Penché, les hanches basses, les pieds derrière lui : c'est la corde qui l'empêche de tomber. Lanterne à droite, la corde à la main gauche ; sans elle, les deux poings dessus. */
const attele = (m: Mains, d: Dir): HeroPose => { const h = held(d); return { ...REST, hz: 13, hy: .6, lean: 21, npitch: -9, twist: -5, lx: 2.8, ly: 9, lz: 19.6, openL: .85, ...(m ? { rx: h.rx, ry: h.ry + 2.6, rz: h.rz - 2.6, openR: .95 } : { rx: .4, ry: 9.8, rz: 17.2, openR: .8 }) }; };
/** Px d'une foulée : les deux tiers d'un pas ordinaire, et un pied qui porte les deux tiers du temps. Les bottes sont peintes : le lieu avance de `stride` px par boucle, sinon elles glissent. */
const PAS = .8, foulee = (d: Dir) => 2 * heroReach(CAPS[d]) * PAS / .66, CAPS: Record<Dir, number> = { e: 0, s: Math.PI / 2, w: Math.PI, n: -Math.PI / 2 };
const hale = (m: Mains) => (d: Dir): Act => ({ n: 12, fps: 12, loop: true, bottes: true, stride: foulee(d), move: foulee(d), gust: 7, ...lan(m), tient: BRICOLE[4], events: { 0: 'pas', 6: 'pas' }, pose: t => {
  // le poids tombe d'un coup sur la jambe qui se pose, puis il se hisse dessus lentement ; la tête plonge à chaque effort
  const p = attele(m, d), g = gait(t, p, d, { slow: foulee(d) / span(d), pas: PAS, lift: 2.2, arms: false }), a = 2 * TAU * t, tombe = Math.cos(a - .9) + .35 * Math.cos(2 * a - 1.4), tire = Math.cos(a - 1.7), c = Math.cos(TAU * t);
  return { ...g, hz: p.hz - .3 - .75 * tombe, lean: p.lean + 1.2 + 2.6 * tire, npitch: p.npitch + 4.5 * Math.cos(a - 1.1), twist: p.twist + 6 * c, hx: -.9 * Math.sin(TAU * (t - .05)), fry: g.fry - 2.6, fly: g.fly - 2.6, lz: p.lz - .5 * tombe, rz: p.rz - (m ? .9 : .5) * tombe, ly: p.ly + .5 * tire, ry: p.ry + .5 * tire };
} });
/** Il ne lâche rien : arc-bouté, il souffle, et la corde le reprend un peu à chaque fois. */
const haleTient = (m: Mains) => (d: Dir): Act => ({ n: 16, fps: 8, loop: true, bottes: true, ...lan(m), tient: BRICOLE[4], pose: t => {
  const p = attele(m, d), s = Math.sin(TAU * t - .6), e = Math.sin(TAU * t - 1.5); return { ...p, hz: 12.6 + .55 * s, lean: 20 - 2.8 * s, npitch: -1 + 5 * e, frx: -HERO.wide, flx: HERO.wide, fry: 2.6, fly: -8, flz: .8, flp: 30, hx: .5, lz: p.lz + .7 * s, rz: p.rz + .7 * s, ly: p.ly - .4 * s, ry: p.ry - .4 * s };
} });
/** Une main sur la corde, l'autre qui lève la lanterne à bout de bras : il se redresse contre la corde pour monter plus haut, et elle le rappelle quand le bras retombe. */
const cale = (d: Dir): HeroPose => ({ ...attele('_l', d), hz: 12.6, lean: 18, npitch: -2, frx: -HERO.wide, flx: HERO.wide, fry: 2.6, fly: -8, flz: .8, flp: 30, hx: .5 });
const leve = (d: Dir): HeroPose => { const c = cale(d), h = high(d); return { ...c, hz: 13.8, lean: 6, npitch: -18, twist: -9, rx: h.rx, ry: h.ry + 1, rz: h.rz - .6, openR: 1.05 }; };
const haleLeve = (monte: boolean) => (d: Dir): Act => { const a = monte ? cale(d) : leve(d), b = monte ? leve(d) : cale(d); return { n: 6, fps: 20, bottes: true, lan: on, tient: BRICOLE[4], pose: seq(6, a, monte ? [[1, { hz: 12, lean: 22, rz: a.rz + 1 }], [4, { ...b, hz: b.hz + .5, rz: b.rz + 1 }, 'out'], [5, b]] : [[2, { rx: lerp(a.rx, b.rx, .5) - 1.4, ry: lerp(a.ry, b.ry, .5) + 2, rz: lerp(a.rz, b.rz, .5), lean: 14, npitch: -8 }, 'lin'], [4, { ...b, hz: b.hz - .8, rz: b.rz - .8 }, 'in'], [5, b]]) }; };
const haleHaut = (d: Dir): Act => ({ n: 16, fps: 8, loop: true, bottes: true, lan: on, tient: BRICOLE[4], pose: t => { const p = leve(d), s = Math.sin(TAU * t - .6); return { ...p, hz: p.hz + .35 * s, lean: p.lean - 1.4 * s, rz: p.rz + .5 * s, lz: p.lz + .5 * s }; } });
/** Il tire et avance, la lanterne haute. */
const haleHautVa = (d: Dir): Act => { const g = hale('_l')(d), h = leve(d); return { ...g, pose: (t, k) => { const p = g.pose(t, k); return { ...p, rx: h.rx, ry: h.ry + .6, rz: h.rz - .8 - .6 * Math.cos(2 * TAU * t - .9), lean: p.lean - 9, npitch: p.npitch - 8, openR: h.openR }; } }; };

/** Les gestes qui n'ont pas besoin des quatre variantes à la main sont ici ; la cloche sur la tête, en calque, suit ceux des mains vides. `aussi` : reçoit ceux qu'il fait sans lanterne, pour les refaire autrement (hero_portee.ts). */
export function passagesJobs(aussi?: (nom: string, d: Dir, a: () => Act, vers?: Dir) => void): Jobs {
  const out: Jobs = {}, met = (nom: string, d: Dir, f: () => Act, cloche: '_c' | '_oc' | null) => {
    if (cloche) aussi?.(nom, d, f); out[`${nom}_${d}`] = () => bake(f(), d); if (cloche) out[`${nom.replace(/_o$/, '')}${cloche}_${d}`] = () => ({ ...bake(f(), d, coiffe()), over: `${nom}_${d}` });
  };
  const c = (m: Mains) => (m === '' ? '_c' : m === '_o' ? '_oc' : null);
  for (const d of DIRS) {
    for (const [k, a] of Object.entries(porteActs)) met(k, d, () => a(d), '_oc');
    for (const m of ['', '_l', '_o'] as const) { met(`frein${m}`, d, () => frein(m)(d), c(m)); met(`depart${m}`, d, () => depart(m)(d), c(m)); met(`arret${m}`, d, () => arret(m)(d), c(m)); met(`derape${m}`, d, () => derape(m)(d), c(m)); }
    for (const m of ['', '_l'] as const) { met(`tombe${m}`, d, () => tombe(m)(d), c(m)); met(`renverse${m}`, d, () => renverse(m)(d), null); }
    for (const [k, a] of Object.entries({ cape_vient_l: vient, cape_va_l: va, decouvre_l: decouvre, bras_monte_l: (q: Dir) => bras_(q, true, true), bras_baisse_l: (q: Dir) => bras_(q, false, true), rabaisse_l: (q: Dir) => bras_(q, false, false), ...lanterne })) met(k, d, () => a(d), null);
    met('cape_vient', d, tatonne(true), '_c'); met('cape_va', d, tatonne(false), '_c');
  }
  for (const [a, b] of TOURS) for (const m of ['', '_l', '_o'] as const) { const f = volte(a, b, m), n = `volte_${a}${b}`; out[n + m] = () => bake(f(), a); if (m !== '_l') aussi?.(n + m, a, f, b); if (m !== '_l') out[n + c(m)] = () => ({ ...bake(f(), a, coiffe()), over: n + m }); }
  for (const [a, b] of TOURS) for (const [e, m] of [['haut_', '_l'], ['voile_', '_l'], ['voile_', '']] as const) { const f = volte(a, b, m, e), n = `volte_${e}${a}${b}${m}`; out[n] = () => bake(f(), a); if (!m) aussi?.(n, a, f, b); if (!m) out[n + '_c'] = () => ({ ...bake(f(), a, coiffe()), over: n }); }
  for (const m of ['', '_l'] as const) for (const [k, a] of [...Object.entries(echelle(m)), ...Object.entries(poing).map(([k, f]) => [k, () => f(m)] as const)]) met(k + m, 'n', a, c(m));
  for (const d of DIRS) for (const m of ['', '_l'] as const) for (const [k, f] of [['hale', hale(m)], ['hale_tient', haleTient(m)]] as const) out[`${k}${m}_${d}`] = () => bake(f(d), d, bricole());
  for (const d of DIRS) for (const [k, f] of [['hale_monte', haleLeve(true)], ['hale_haut', haleHaut], ['hale_baisse', haleLeve(false)], ['hale_va_haut', haleHautVa]] as const) out[`${k}_l_${d}`] = () => bake(f(d), d, bricole());
  for (const m of ['', '_l'] as const) { met(`epaule${m}`, 'n', () => epaule(m)('n'), c(m)); for (const d of DIRS) { met(`pushwalk${m}`, d, () => pushwalk(m)(d), c(m)); met(`lache_pousse${m}`, d, () => lachePousse(m)(d), c(m)); } }
  met('climb_l', 'n', () => ({ ...CORDE, lan: on, pose: grimpe('_l') }), null); met('gisant', 's', gisant, null);
  return out;
}
