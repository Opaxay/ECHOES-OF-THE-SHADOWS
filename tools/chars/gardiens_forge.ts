/**
 * LA FORGE ET LA PORTE. Le forgeron : deux coups, un troisième plus lourd, puis il se redresse, retourne sa pièce, penche sa cloche et écoute ; tout est dans son corps, on doit le lire de loin.
 * Et la main de celui qui garde une place à la porte : elle suit les encoches de la planche, jusqu'à la dernière, puis descend sur la place à cette hauteur-là ; ce qu'elle trouve décide du reste.
 * Vers l'est seulement : l'enclume est à sa droite, la porte à sa gauche. Les cotes que le jeu doit connaître sont dans src/art/forge.ts.
 */
import { ramp } from '../paint/kit';
import { STAND, VSim, vrig, type VPose, type VRig } from './veilleur';
import { P, bake, capOf, seq, wave, type Act } from './veilleur_clips';
import { Mesh, type CMat } from './mesh';
import { type Bone, type V, add, at, deg, dir, keys, lerp, mad, mul, norm, smooth, sub, type Ease } from './math';
import { FORGE, MAIN } from '../../src/art/forge';
import { SQUASH, torsoYaw } from '../../src/art/stride';
import type { Jobs } from './types';
import { shoot } from './pixel';

const CAP = capOf('e'), YAW = torsoYaw(CAP);
/** Un point autour de ses pieds, px d'écran (x, y au sol, z), dans le repère de son corps. */
const point = (x: number, y: number, z: number): V => { const Y = y / SQUASH, c = Math.cos(YAW), s = Math.sin(YAW); return [x * c - Y * s, x * s + Y * c, z]; };
/** Le poing (ou la paume), `l` px au-delà du poignet : on cherche le poignet qui l'amène exactement là où il doit être. */
const mener = (p: VPose, s: 0 | 1, but: V, l: number): VPose => {
  let w: V = [...but]; for (let k = 0; k < 7; k++) { const q = s ? { ...p, lx: w[0], ly: w[1], lz: w[2] } : { ...p, rx: w[0], ry: w[1], rz: w[2] }, r = vrig(q, 0), f = paume(r, s, l); w = add(w, sub(but, f)); }
  return s ? { ...p, lx: w[0], ly: w[1], lz: w[2] } : { ...p, rx: w[0], ry: w[1], rz: w[2] };
};
const paume = (r: VRig, s: 0 | 1, l: number): V => mad(r.ha[s], norm(sub(r.ha[s], r.el[s])), l);

// ── le marteau ──
const FER: CMat = { ramp: ramp('0a0a16 1c1c2c 34343f 565660 84838a c4beb8'), base: .52, form: 1.5, wet: .3, pri: 1.6 }, FACE: CMat = { ...FER, base: .74 }, MANCHE: CMat = { ramp: ramp('140c18 2c1a24 4a3034 6e4a40 9a7050 caa072'), base: .56, form: 1.1, pri: 1.6 };
const BRAISE: CMat = { ramp: ramp('5a1418 a42c1c dc5a22 f89a38 ffd070 fff4c4'), base: .66, form: .5, emit: .95, pri: 2.2, noLine: true };
/** poing : où il est (repère du corps) ; ma : où pointe le manche, 0 devant, 90 en l'air, 180 derrière ; pz, roule : la pièce, soulevée et retournée par la pince */
interface Outil { fx: number; fy: number; fz: number; ma: number; pz: number; roule: number }
const LONG = 18, TETE = 5.2, POING = 5.6, PINCE = 5.2;
/** ce que frappe le marteau : le dessus de la pièce */
const C = point(FORGE.enclume.x, FORGE.enclume.y, FORGE.enclume.h + FORGE.piece);
const manche = (ma: number): [V, V] => { const a = ma * deg; return [[-.05, Math.cos(a), Math.sin(a)], [0, Math.sin(a), -Math.cos(a)]]; };
/** Le poing qui pose la face du marteau exactement sur la pièce. */
const choc = (ma: number, dz = 0): Partial<Outil> => { const [d, e] = manche(ma), f = sub(sub([C[0], C[1], C[2] + dz], mul(d, LONG)), mul(e, TETE)); return { fx: f[0], fy: f[1], fz: f[2], ma }; };
const HAUT: Partial<Outil> = { fx: -15, fy: 0, fz: 78, ma: 122 }, PLUS: Partial<Outil> = { fx: -15, fy: -3, fz: 86, ma: 134 };
/** il écoute, le marteau posé de tout son poids au bord de l'enclume */
const POSE: Partial<Outil> = { ...choc(-7, -FORGE.piece + .4), fx: choc(-7).fx! - 5 };
const T = FORGE.temps, OUTIL: [number, Partial<Outil>, Ease?][] = [
  [0, HAUT], [1, { ...HAUT, fz: 78.8 }], [2, { fx: -9, fy: 17, fz: 60, ma: 74 }, 'lin'], [T.coup1, choc(0), 'lin'], [T.coup1 + 1, choc(7, 3.4), 'out'], [T.coup1 + 2, choc(3, 1.2)], [T.coup1 + 3, choc(5, 2)], [10, { fx: -12, fy: 9, fz: 58, ma: 96 }], [12, HAUT, 'out'], [13, { fx: -9, fy: 17, fz: 60, ma: 74 }, 'lin'],
  [T.coup2, choc(0), 'lin'], [T.coup2 + 1, choc(7, 3.4), 'out'], [T.coup2 + 2, choc(3, 1.2)], [T.coup2 + 3, choc(5, 2)], [21, { fx: -13, fy: 7, fz: 62, ma: 104 }], [23.4, PLUS, 'out'], [24, { ...PLUS, fz: 86.8 }], [25, { fx: -9, fy: 19, fz: 62, ma: 70 }, 'lin'],
  // le dernier : il ne rebondit pas, il reste dans le métal
  [T.grand, choc(-2, -1), 'lin'], [T.grand + 1, choc(1, .4), 'out'], [T.grand + 2, choc(-1, -.8)], [T.dresse, choc(-1, -.8)], [35, { fx: choc(-7).fx! - 6, fy: choc(-7).fy! - 5, fz: choc(-7).fz! + 7, ma: 8 }], [38, POSE, 'in'], [T.leve, POSE], [69, { fx: -13, fy: 8, fz: 56, ma: 92 }], [73, HAUT, 'out'], [FORGE.n, HAUT]];
const PIECE: [number, Partial<Outil>, Ease?][] = [[0, { pz: 0, roule: 0 }], [T.tourne, { pz: 0, roule: 0 }], [T.tourne + 2, { pz: 7, roule: 20 }], [T.tourne + 5, { pz: 8, roule: 170 }], [T.tourne + 7, { pz: 0, roule: 180 }, 'in'], [FORGE.n, { pz: 0, roule: 180 }]];
const outil = (i: number): Outil => { const o = keys<Outil>({ fx: 0, fy: 0, fz: 0, ma: 0, pz: 0, roule: 0 }, OUTIL)(i), q = keys<Outil>(o, PIECE)(i); return { ...o, pz: q.pz, roule: q.roule }; };
/** Le corps : il se hisse avec le marteau, et retombe avec lui. Le troisième coup prend tout l'homme. */
const LEVE: Partial<VPose> = { hz: 34.6, hy: -2.5, hpitch: -2, lean: 9, bp: 4, by: -4, br: 0, twist: -12, side: -3, up: 0, rc: 1, lc: .9 }, TAPE: Partial<VPose> = { hz: 30.4, hy: .5, hpitch: 5, lean: 30, bp: 25, twist: 6, side: 2 }, OUIE: Partial<VPose> = { hz: 33.4, hy: -.5, hpitch: 2, lean: 17, twist: -4, side: -3, bp: 1, by: -35, br: -31 };
const FORGERON = keys<VPose>({ ...STAND, elb: .62, rc: 1, lc: .9 }, [
  [0, LEVE], [1, { bp: 1 }], [T.coup1, TAPE, 'lin'], [T.coup1 + 1, { hz: 30.9, bp: 28 }, 'out'], [T.coup1 + 3, { hz: 30.7, bp: 24 }], [12, { ...LEVE }, 'out'], [T.coup2, TAPE, 'lin'], [T.coup2 + 1, { hz: 30.9, bp: 28 }, 'out'], [T.coup2 + 3, { hz: 30.7, bp: 24 }],
  [23.4, { hz: 36, hy: -4, hpitch: -5, lean: 1, bp: -12, twist: -18, side: -4 }, 'out'], [24, { bp: -14 }], [T.grand, { hz: 27.6, hy: 2, hpitch: 9, lean: 37, bp: 34, twist: 9, side: 3 }, 'lin'], [T.grand + 1, { hz: 28.4, bp: 40 }, 'out'], [T.dresse, { hz: 28.2, bp: 36 }],
  // il se redresse : c'est le signal
  [T.dresse + 4, { hz: 34.6, hy: -1.5, hpitch: 0, lean: 11, bp: -3, twist: 0, side: 0, up: 1.5 }, 'out'], [T.tourne + 4, { hz: 33.2, lean: 21, bp: 17, up: 0, by: 6 }], [T.ecoute, OUIE, 'back'], [T.ecoute + 8, { br: -32.4, by: -36 }], [T.leve - 2, { br: -31, by: -35 }],
  [T.leve + 4, { by: -4, br: 0, bp: 12, hz: 32, lean: 20, side: 0 }], [73, LEVE, 'out'], [FORGE.n, LEVE]]);
const GAUCHE = point(FORGE.enclume.x - 13, FORGE.enclume.y - 4, FORGE.enclume.h + 7);
/** Le coup se voit autant qu'il s'entend : la pièce jette ses étincelles dans le jeu ; ici, seule sa main suit la pince. */
const tenir = (p: VPose, o: Outil): VPose => mener(mener(p, 0, [o.fx, o.fy, o.fz], POING), 1, [GAUCHE[0], GAUCHE[1], GAUCHE[2] + o.pz * .8], POING);
const forge = (t: number): VPose => { const i = t * FORGE.n; return tenir(FORGERON(i), outil(i)); };
function marteau(m: Mesh, r: VRig, ma: number) {
  const f = paume(r, 0, POING), [d, e] = manche(ma).map(v => norm(dir(r.root, v))) as [V, V], h: Bone = { o: mad(f, d, LONG), x: norm(dir(r.root, [1, 0, 0])), y: d, z: e };
  m.limb(mad(f, d, -5), mad(f, d, LONG), 1.15, 1.35, MANCHE, { seg: 8 }); m.box(h, [0, 0, -.6], [2.9, 3, TETE - 1.2], FER); m.box(h, [0, 0, TETE - 1.1], [3.3, 3.4, 1.1], FACE); m.box(h, [0, 0, -TETE + .3], [2.2, 2.4, .9], FACE);
}
/** La pièce au bout de la pince : une barre ardente, qui finira en battant de cloche. */
function pince(m: Mesh, r: VRig, o: Outil) {
  const f = paume(r, 1, POING), c = at(r.root, [C[0], C[1], FORGE.enclume.h + FORGE.piece / 2 + o.pz]), v = norm(sub(c, f)), b: Bone = (() => { const a = o.roule * deg, s: V = [-v[1], v[0], 0], u: V = [0, 0, 1], x = add(mul(s, Math.cos(a)), mul(u, Math.sin(a))), z = add(mul(u, Math.cos(a)), mul(s, -Math.sin(a))); return { o: c, x: norm(x), y: v, z: norm(z) }; })();
  m.box(b, [0, 1, 0], [2.1, PINCE + 1, FORGE.piece / 2], BRAISE); m.ell(b, [0, PINCE + 1.4, 0], [2.9, 2.6, 2.1], BRAISE, 8);
  for (const s of [-1, 1] as const) m.limb(add(f, mul(b.x, s * 1.3)), add(at(b, [s * 1.6, -PINCE + 1, 0]), [0, 0, .3]), .75, .7, FER, { seg: 6 });
}
const cogne = (i: number) => { for (const [c, k] of [[T.coup1, .22], [T.coup2, .22], [T.grand, .42]] as const) if (i >= c && i < c + 5) return ((i - c) & 1 ? -1 : 1) * (c + 5 - i) * k; return 0; };
const FORGERON_ACT: Act = { n: FORGE.n, fps: FORGE.fps, loop: true, gust: 2.4, ring: cogne, air: () => 8, pese: i => .55 * Math.max(0, ...[T.coup1, T.coup2, T.grand].map(c => smooth(c - 2, c, i) * (1 - smooth(c + 7, c + 12, i)))), pose: forge, events: { [T.coup1]: 'coup', [T.coup2]: 'coup', [T.grand]: 'grand', [T.dresse]: 'dresse', [T.tourne + 7]: 'tourne', [T.ecoute]: 'ecoute', [T.leve]: 'leve' }, plus: (m, r, t) => { const o = outil(t * FORGE.n); marteau(m, r, o.ma); pince(m, r, o); } };
/**
 * Il nous a entendus. Le marteau remonte et ne retombe pas ; la cloche se tourne par-dessus l'épaule, du côté du bruit (`s` : 1 derrière lui, vers le mur ; -1 vers nous). De loin, c'est cette silhouette-là qu'on doit reconnaître : elle n'arrive jamais quand il travaille.
 */
const GU = FORGE.guette, VEILLE = (s: 1 | -1): Partial<VPose> => ({ ...LEVE, hz: 35.8, hy: -3, lean: 3, bp: -9, by: 66 * s, br: 13 * s, twist: -6 + 17 * s, up: 2.5 });
const guetteur = (s: 1 | -1) => keys<VPose>({ ...FORGERON(T.ecoute + 8) }, [[0, {}], [2, { bp: 5, by: 14 * s, br: -8, hz: 34, lean: 13 }], [GU.haut, VEILLE(s), 'back'], [GU.haut + 4, { bp: -7, br: 15 * s }], [GU.tient, {}], [GU.n - 1, { ...FORGERON(0) }]]);
const LEVER = keys<Outil>({ ...outil(T.ecoute + 8) }, [[0, {}], [2, { fx: -11, fy: 10, fz: 52, ma: 78 }], [GU.haut, { ...HAUT, fz: 80 }, 'out'], [GU.tient, {}], [GU.n - 1, HAUT]]);
const guette = (s: 1 | -1): Act['pose'] => { const c = guetteur(s); return t => { const i = t * (GU.n - 1); return tenir(c(i), LEVER(i)); }; };
/** Il se redresse d'un coup, et la bande de son bras droit, lancée par-dessus le coude, s'y tenait toute raide un tiers de seconde : ici elle pèse comme une étoffe mouillée, et retombe avec lui. */
class Mouillee extends VSim {
  /** les bandes qui pèsent : celle du bras droit, puis celle du gauche */ protected n = 1;
  override step(p: VPose, yaw: number, dt: number, way?: number): VRig {
    const r = super.step(p, yaw, dt, way); for (const { v } of this.bands.slice(0, this.n)) for (let k = 0; k < v.length; k++) v[k] = v[k]! * (1 - 14 * dt) - (k % 3 === 2 ? 1400 * dt : 0); return r;
  }
}
class Mouillees extends Mouillee { protected override n = 2; }
const GUETTE_ACT = (s: 1 | -1): Act => ({ n: GU.n, fps: GU.fps, gust: 2.4, air: () => 8, sim: Mouillee, pose: guette(s), events: { [GU.haut]: 'guette' }, plus: (m, r, t) => { const o = LEVER(t * (GU.n - 1)); marteau(m, r, o.ma); pince(m, r, o); } });
/** On l'a tiré de son ouvrage : la cloche déjà tournée vers nous, il couche le marteau et la pince sur l'enclume, et se redresse les mains vides. */
const N_LAISSE = FORGE.laisse.n, LAISSE = (s: 1 | -1) => keys<VPose>({ ...guetteur(s)(GU.tient) }, [[0, {}], [2, { by: 72 * s, bp: -11 }], [7, { by: 26 * s, br: 0, bp: 20, lean: 27, hz: 31.6, up: 0, twist: 0 }], [9, { rc: .25, lc: .25 }], [N_LAISSE - 1, STAND]]), COUCHER = keys<Outil>({ ...LEVER(GU.tient) }, [[0, {}], [2, { fz: 81 }], [5, { fx: -10, fy: 12, fz: 54, ma: 60 }], [7, outil(T.ecoute + 8), 'in'], [N_LAISSE, {}]]);
const laisse = (s: 1 | -1): Act['pose'] => { const c = LAISSE(s); return t => { const i = t * (N_LAISSE - 1), o = COUCHER(i), p = c(i), q = tenir(p, o), k = smooth(8, N_LAISSE - 2, i), m = (a: number, b: number) => lerp(a, b, k); return { ...p, rx: m(q.rx, p.rx), ry: m(q.ry, p.ry), rz: m(q.rz, p.rz), lx: m(q.lx, p.lx), ly: m(q.ly, p.ly), lz: m(q.lz, p.lz) }; }; };
/** Ses outils restent là où il les a couchés : le jeu les y dessine tant qu'il est loin (le même maillage, sans lui). */
const LAISSE_ACT = (s: 1 | -1): Act => ({ n: N_LAISSE, fps: FORGE.laisse.fps, gust: 2.4, pose: laisse(s), events: { [FORGE.laisse.pose]: 'pose' }, plus: (m, r, t) => { const i = t * (N_LAISSE - 1); if (i > FORGE.laisse.pose) return; const o = COUCHER(i), q = i < 7 ? r : vrig(forge((T.ecoute + 8) / FORGE.n), YAW / deg); marteau(m, q, o.ma); pince(m, q, o); } });

/** Les mêmes, seuls sur l'enclume : pour le décor (tools/rooms/fonderie.ts). */
export function outilsPoses(cadre: { w: number; h: number; ax: number; ay: number }) { const m = new Mesh(), o = outil(T.ecoute + 8), r = vrig(forge((T.ecoute + 8) / FORGE.n), YAW / deg); marteau(m, r, o.ma); pince(m, r, o); return shoot(m, { ...cadre, ss: 4 }); }

// ── la main ──
/** Ce que cherche sa paume, px d'écran depuis ses pieds, et à quel point elle le cherche. */
interface Main { x: number; z: number; y: number; k: number }
const H = MAIN.haut, REPOS: Main = { x: MAIN.x - 12, z: 34, y: MAIN.y + 4, k: 0 };
const main = (n: number, base: VPose, corps: Parameters<typeof seq>[2], m0: Main, m: [number, Partial<Main>, Ease?][]): Act['pose'] => { const c = seq(n, base, corps), g = keys<Main>(m0, [[0, {}], ...m]); return t => {
  const p = c(t), q = g(t * (n - 1)); if (q.k <= 0) return p; const s = mener(p, 1, point(q.x, q.y, q.z + 2), 6), u = (a: number, b: number) => lerp(a, b, q.k); return { ...p, lx: u(p.lx, s.lx), ly: u(p.ly, s.ly), lz: u(p.lz, s.lz) };
}; };
/** Penché sur quelqu'un de petit. L'autre main sur la cuisse. HAUTE : la main levée au-dessus de la place, avant de descendre. */
const VERS: Partial<VPose> = { hz: 33.4, hy: 1.5, hpitch: 4, lean: 21, twist: -11, side: 3, bp: 26, by: 27, br: 4, rx: -14, ry: 13, rz: 28, rc: .5, lc: .16, lb: 14, elb: .9 }, HAUTE: Partial<VPose> = { ...VERS, hz: 34.2, lean: 17, bp: 20, lb: 4 };
/** Accroupi pour la première encoche, d'il y a longtemps. */
const CREUX: Partial<VPose> = { ...VERS, hz: 28.6, hpitch: 9, lean: 33, bp: 40, lc: .3, lb: 0 };
const LA: Main = { x: MAIN.x, y: MAIN.y, z: H, k: 1 }, DESSUS: Main = { ...LA, z: H + MAIN.leve }, BOIS = MAIN.x + 2, FIN = (n: number): [number, Partial<Main>] => [n - 3, { ...REPOS }];
// il monte le long du bois : le doigt bute dans chaque encoche, s'y arrête, saute à la suivante
const VA = MAIN.va, va = main(VA.n, STAND, [[2, { hz: 33, lean: 17 }], [VA.crans[0]!, CREUX], [VA.crans[1]!, { hz: 29.8, lean: 31, bp: 37 }], [VA.crans[2]!, { hz: 31, lean: 28, bp: 34 }], [VA.crans[3]!, { hz: 32.2, lean: 25, bp: 30 }], [VA.crans[4]!, { ...VERS, lc: .3, lb: 4 }], [26, {}], [VA.n - 2, HAUTE]], REPOS,
  [[1, {}], ...VA.crans.flatMap((c, i): [number, Partial<Main>, Ease?][] => { const z = MAIN.encoches[i]! + 2; return [...(i ? [[c - 1, { x: BOIS - 1.6, z: z - 3 }, 'in'] as [number, Partial<Main>, Ease]] : []), [c, { x: BOIS, y: MAIN.y, z, k: 1 }, i ? 'lin' : undefined], [c + 1, { z: z - .8 }], [c + 2, { x: BOIS, z: z - .8 }]]; }), [26, {}], [VA.n - 2, { ...DESSUS }]]);
const CHE = MAIN.cherche, cherche = main(CHE.n, P(HAUTE), [[CHE.contact, VERS], [14, { bp: 28 }], [17, { lc: .5 }], [21, { lc: .2, bp: 27 }], [33, { bp: 36, lean: 27, hz: 31.6 }], [44, { bp: 34, lean: 26 }], [CHE.retour, { bp: 24, by: 20, lean: 20, hz: 33.4 }], [59, { bp: 31, by: 16 }], [65, {}], [CHE.n - 1, STAND]], DESSUS,
  // rien sous la paume : deux petites tapes, par habitude ; puis plus bas, de part et d'autre ; puis de nouveau là où il devrait être, les doigts au bois
  [[CHE.contact, { ...LA }, 'io'], [15, {}], [18, { z: H - 5 }], [20, { z: H }], [22, { z: H - 5 }], [24, { z: H }], [27, {}], [34, { z: H - 18, x: MAIN.x - 3 }], [38, { x: MAIN.x + 3 }], [42, { x: MAIN.x - 4, z: H - 20 }], [45, { x: MAIN.x, z: H - 16 }], [CHE.retour, { z: H }], [64, {}], FIN(CHE.n)]);
// trop petit : elle passe l'encoche sans s'arrêter, il se penche à peine, c'est elle qui descend, de deux encoches ; elle tapote tout en bas ; puis elle remonte montrer l'encoche, et ce qu'il manque
const BAS = MAIN.bas, B = H - MAIN.manque, bas = main(BAS.n, P(HAUTE), [[BAS.passe, { ...VERS, lb: 8 }], [BAS.contact, { hz: 30.2, hpitch: 7, lean: 29, bp: 33, by: 24 }], [25, { bp: 35 }], [BAS.retour, { ...VERS, bp: 30, by: 6 }], [36, { by: -6 }], [40, { by: 10, bp: 27 }], [43, {}], [BAS.n - 1, STAND]], DESSUS,
  [[BAS.passe, { z: H }, 'lin'], [BAS.contact, { z: B }, 'out'], [12, { z: B + 7 }], [14, { z: B }, 'in'], [16, { z: B + 7 }], [18, { z: B }, 'in'], [20, { z: B + 5 }], [22, { z: B }, 'in'], [25, {}], [BAS.retour, { z: H, x: BOIS }], [42, {}], FIN(BAS.n)]);
// trop grand : elle bute bien avant l'encoche, saute en l'air, il se rejette en arrière ; et il repousse, la paume devant lui
const TROP = MAIN.trop, trop = main(TROP.n, P(HAUTE), [[TROP.contact, { lean: 19, bp: 24 }, 'lin'], [TROP.contact + 2, { hz: 36, hy: -5, hpitch: -6, lean: -5, bp: -26, by: 20, br: 0, up: 3, lc: 0, lb: -34, side: -3 }, 'out'], [12, { bp: -22, lean: -3 }], [TROP.pousse, { hz: 33.4, hy: 1, hpitch: 3, lean: 20, bp: -4, by: 24, up: 1, lb: -58, side: 2 }, 'out'], [25, { lean: 21 }], [31, { bp: 6, lean: 13, lb: -10, up: 0 }], [TROP.n - 1, STAND]], DESSUS,
  [[TROP.contact, { z: H + 8 }, 'in'], [TROP.contact + 2, { x: MAIN.x - 14, z: H + 30 }, 'out'], [12, { x: MAIN.x - 15, z: H + 27 }], [TROP.pousse, { x: MAIN.x - 1, z: H - 3 }, 'out'], [25, {}], [TROP.n - 4, { ...REPOS }]]);
/**
 * Nous, sur la marche. Elle passe l'encoche sans rien trouver, et se pose plus bas, doucement, à plat ; elle reste. Puis elle descend à l'épaule et prend l'étoffe entre deux doigts, deux fois. Il écoute ce que sa main lui dit, la rouvre, et la remonte à l'encoche.
 * Aucun recul, aucun geste contre nous : il s'est trompé de personne, c'est tout.
 */
const TET = MAIN.tete, tete = (z: number) => { const T: Main = { ...LA, x: MAIN.x + 3, y: TET.y, z }, E: Main = { x: MAIN.x - 5, y: TET.y + 3, z: 27, k: 1 }; return main(TET.n, P(HAUTE), [[TET.encoche, { ...VERS, lc: .2, lb: 8 }], [TET.contact, { hz: 31.6, hpitch: 6, lean: 26, bp: 33, by: 25, br: 8, lc: .2, lb: 14 }], [17, { bp: 35 }], [TET.etoffe, { hz: 30.4, lean: 29, bp: 38, by: 22, br: 4, lc: .55 }], [26, { lc: .85 }], [30, { by: 14, br: 12 }], [TET.lache - 2, {}], [TET.lache, { lc: .3, bp: 30, by: 4, br: 0 }], [TET.montre, { ...VERS, bp: 28, by: 2 }], [55, { by: 14 }], [57, {}], [TET.n - 1, STAND]], DESSUS,
  [[TET.encoche, { z: H, y: MAIN.y + 2 }, 'lin'], [TET.contact, T, 'out'], [12, { z: z - .8 }], [16, {}], [TET.etoffe, E], [26, { x: E.x + 1.4, z: E.z + 1.5 }], [29, { x: E.x - 1, z: E.z - 1 }], [32, { x: E.x + 1.4, z: E.z + 1.5 }], [35, { x: E.x - .6, z: E.z }], [TET.lache, {}], [TET.lache + 3, { x: MAIN.x - 9, z: 38, y: -8 }], [TET.montre, { z: H, x: BOIS, y: MAIN.y }], [57, {}], FIN(TET.n)]); };
/** Devant la grande cloche du chariot, qui ne passe pas la porte. Il lui met la main dessus comme à quelqu'un, avec respect ; elle descend sur la robe, cherche l'épaule, et s'enfonce : l'étoffe est vide. Il la retire d'un coup et se redresse. */
const LEU = MAIN.leurre, leurre = main(LEU.n, STAND, [[8, { ...VERS, hz: 35.4, lean: 11, bp: 8, by: 24, lb: -20 }], [LEU.contact, { hz: 34.6, lean: 15, bp: 18, lb: -34, lc: .2 }], [18, { bp: 22 }], [LEU.robe, { hz: 31.6, lean: 26, bp: 34, by: 22, br: 6, lb: 0, lc: .3 }], [LEU.creux, { hz: 30, lean: 31, bp: 42, lc: .8 }], [33, { br: 14 }], [LEU.recule, { hz: 36, hy: -4.5, hpitch: -6, lean: -5, bp: -22, by: 22, br: 0, up: 3, lc: 0, lb: -20, side: -3, rx: STAND.rx, ry: STAND.ry, rz: STAND.rz }, 'out'], [44, { bp: -16, lean: -2 }], [LEU.n - 1, STAND]], { x: MAIN.x - 14, y: -2, z: 36, k: 0 },
  [[2, {}], [8, { x: MAIN.x - 3, y: -LEU.y, z: LEU.haut + 11, k: 1 }], [LEU.contact, { z: LEU.haut }, 'io'], [18, {}], [21, { x: MAIN.x - 11, y: -LEU.y + 5, z: 42 }], [LEU.robe, { x: MAIN.x - 9, z: 23 }], [27, {}], [LEU.creux, { x: MAIN.x + 1, y: -LEU.y + 3, z: 19 }, 'in'], [31, { x: MAIN.x - 1 }], [33, { x: MAIN.x + 2, z: 21 }], [LEU.recule, { x: MAIN.x - 18, y: 0, z: 58 }, 'out'], [44, { z: 54 }], [LEU.n - 4, { x: MAIN.x - 14, y: -2, z: 36, k: 0 }]]);
/** Il est là. La main ne tremble pas ; une seconde après, la cloche s'incline. */
const TIENT: Partial<VPose> = { ...VERS, hz: 32.4, lean: 25, bp: 48, by: 9, br: 14, lc: .24, lb: 16 };
const JUS = MAIN.juste, juste = main(JUS.n, P(HAUTE), [[JUS.contact, { ...VERS, lc: .22, lb: 16 }], [JUS.contact + 10, {}], [JUS.n - 5, TIENT], [JUS.n - 1, {}]], DESSUS, [[JUS.contact, { ...LA }, 'io'], [JUS.n - 1, {}]]);
const tient: Act['pose'] = (t, cap) => main(2, P({ ...TIENT, hz: TIENT.hz! + .3 * wave(t), bp: TIENT.bp! + .9 * wave(t, -.12) }), [], LA, [])(0, cap);
const QUI = MAIN.quitte, quitte = main(QUI.n, P(TIENT), [[4, {}], [10, { ...HAUTE, bp: 26, br: 4 }], [QUI.n - 1, STAND]], LA, [[3, {}], [10, { z: H + 8, x: MAIN.x - 3 }], [12, {}], FIN(QUI.n)]);
const VA_ACT: Act = { n: VA.n, fps: VA.fps, gust: 2.4, air: () => 9, events: Object.fromEntries(VA.crans.map(c => [c, 'cran'])), pose: va }, apres = (o: Pick<Act, 'n' | 'fps' | 'pose'> & Partial<Act>, de = VA_ACT): Act => ({ gust: 2.4, air: () => 9, apres: de, ...o });
const JUSTE_ACT = apres({ n: JUS.n, fps: JUS.fps, events: { [JUS.contact]: 'touche' }, pose: juste });
const TETE_ACT = (z: number) => apres({ n: TET.n, fps: TET.fps, events: { [TET.contact]: 'touche', [TET.etoffe]: 'etoffe', [TET.lache]: 'lache' }, pose: tete(z) });
const ACTS: Record<string, Act> = {
  forge: FORGERON_ACT, forge_guette: GUETTE_ACT(1), forge_guette_s: GUETTE_ACT(-1), forge_laisse: LAISSE_ACT(1), forge_laisse_s: LAISSE_ACT(-1), main_va: VA_ACT, main_juste: JUSTE_ACT,
  main_cherche: apres({ n: CHE.n, fps: CHE.fps, events: { [CHE.contact]: 'cran' }, pose: cherche }), main_bas: apres({ n: BAS.n, fps: BAS.fps, events: { [BAS.passe]: 'cran', [BAS.contact]: 'touche' }, pose: bas }), main_trop: apres({ n: TROP.n, fps: TROP.fps, events: { [TROP.contact]: 'touche', [TROP.pousse]: 'pousse' }, pose: trop }),
  main_leurre: { n: LEU.n, fps: LEU.fps, gust: 2.4, air: () => 9, sim: Mouillees, events: { [LEU.contact]: 'touche', [LEU.creux]: 'creux', [LEU.recule]: 'recule' }, pose: leurre }, main_tete: TETE_ACT(TET.haut.capuche), main_tete_c: TETE_ACT(TET.haut.cloche),
  main_tient: { n: MAIN.tient.n, fps: MAIN.tient.fps, loop: true, gust: 2.4, pose: tient }, main_quitte: apres({ n: QUI.n, fps: QUI.fps, pose: quitte }, JUSTE_ACT),
};
export const forgeJobs = (): Jobs => Object.fromEntries(Object.entries(ACTS).map(([n, a]) => [`${n}_e`, () => bake(a, CAP)]));
