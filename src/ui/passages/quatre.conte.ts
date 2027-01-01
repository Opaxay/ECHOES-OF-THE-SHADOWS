/** LE CONTE, SUR LA TOILE DU PASSAGE : un grand au chapeau à plume, un petit au même chapeau sur ses épaules. Le petit saute, court vers la gauche, rapetisse, n'est plus là ; le grand, un genou à terre, ouvre les bras et l'attend, et la lumière s'en va.
 *  Ce sont les ombres du jeu (src/puppets), à la taille de la toile : celles qu'on retrouvera au chapitre. */
import type { Puppet, Screen } from '../../core/types';
import { duo, peindre, seul, setAnim, updatePuppet } from '../../puppets/index';
import { clamp, mix, smooth } from '../gfx';

const W = 480, H = 270;
/** s, depuis le début du passage : où en est le conte */
export const CONTE = { part: 4.15, joie: 5.1, pose: 6.35, court: 7.75, seul: 9.1, bras: 8.55, tremble: 10.5, glisse: 10.95, noir: 13.2 } as const;
const C = CONTE, /** tailles */ GRAND = 1.08, PETIT = 1.1, /** où il est quand l'affiche s'anime, px */ DEPART = 268, /** où il s'arrête */ ICI = 236, ENVOI = 1.5, /** de combien on le hisse, px */ HAUT = { x: 0, z: 0 }, /** plus bas que ça, px, le fil de jour s'arrête : ses jambes tiennent au grand */ NUQUE = 64, /** la lampe : d'où elle part, derrière lui ; sa taille ; jusqu'où elle passe, derrière le rideau */ FEU = { x: 290, taille: 1.45, sort: 58 };

export class Conte {
  private readonly grand: Puppet; private readonly petit: Puppet; private readonly lampe: Puppet; private readonly ecran: Screen; private readonly vu = new Uint8ClampedArray(W * H * 4);
  private etape = 0; private vie = 0;
  /** `sol` : la ligne où ils marchent ; `x0`, `x1`, `haut` : la toile */
  constructor(private readonly sol: number, private readonly x0: number, x1: number, haut: number) {
    this.ecran = { id: 'toile', y: sol, x0, x1, z0: 0, z1: sol - haut } as Screen;
    const ombre = (kind: 'acteur' | 'enfant' | 'lampe', scale: number, forme: number): Puppet => ({ kind, x: DEPART, z: 0, screenId: 'toile', scale, facing: -1, anim: 'pose', animTime: 0, alpha: 1, eyes: 0, dread: 0, forme, fin: true } as Puppet);
    this.grand = ombre('acteur', GRAND, 0); this.petit = ombre('enfant', PETIT, 1); this.petit.anim = 'sur_epaules'; this.lampe = ombre('lampe', FEU.taille, 0); this.lampe.x = FEU.x; this.lampe.anim = 'posee'; duo(this.grand, this.petit, 'epaules_marche'); for (let i = 0; i < 50; i++) this.vivre(1 / 60);
    this.grand.x = DEPART; /* les deux bras en l'air : on lui voit un corps et une tête à lui */ this.petit.animTime = 2.95; this.vivre(1 / 60);
  }
  private vivre(dt: number) { this.vie += dt; for (const p of [this.grand, this.petit]) updatePuppet(p, dt); }
  /** `t` : l'heure du passage. Rend ce qui s'entend à cet instant. */
  step(t: number, dt: number): readonly ('grelot' | 'sol')[] {
    const { grand: g, petit: p } = this, dit: ('grelot' | 'sol')[] = [], passe = (n: number, a: number) => { if (this.etape === n && t >= a) { this.etape++; return true; } return false; }; if (t < C.part || t > C.noir + .1) return dit; // la toile est noire : plus rien à peindre
    if (passe(0, C.joie)) dit.push('grelot');
    if (t < C.pose) g.x = mix(DEPART, ICI, clamp((t - C.part) / (C.pose - C.part)));
    if (passe(1, C.pose)) duo(g, p, 'pose_a_terre');
    if (passe(2, C.court)) { seul(p); this.de = p.x; p.facing = -1; setAnim(p, 'court'); dit.push('sol'); }
    if (this.etape === 3 && t > C.court) {
      // il s'éloigne pour de bon : plus petit, plus haut sur la toile, et il sort par la gauche
      const u = clamp((t - C.court) / ENVOI), k = u * u * (1.6 - .6 * u); p.x = mix(this.de, this.x0 - 12, k); p.scale = PETIT * mix(1, .5, smooth(.1, 1, u)); p.z = 7 * smooth(.2, 1, u); if (u >= 1) { p.alpha = 0; this.etape = 4; }
    }
    // il est encore un genou à terre : ses bras s'ouvrent vers celui qui court, qui va revenir ; et ils restent ouverts
    if (!this.ouvre && t >= C.bras) { this.ouvre = true; setAnim(g, 'bras_ouverts'); g.animTime = 1.02; }
    if (t > C.tremble - .4) this.porter(t, dt); this.perche = 1 - smooth(C.pose + .1, C.pose + .6, t); this.vivre(dt); this.sale = true; return dit;
  }
  /** Deux coups, au loin. La lampe, derrière la toile, tressaille ; au second on la prend, elle passe derrière lui et s'en va, au pas de quelqu'un qu'on ne voit pas. */
  private porter(t: number, dt: number) {
    const l = this.lampe; if (t >= C.glisse - .25 && l.anim === 'posee') { setAnim(l, 'portee'); l.allure = 2.4; } const x = Conte.ouLampe(t); l.x = x; updatePuppet(l, dt);
    if (t < C.glisse - .3 || t > C.noir) { this.eclaire = false; return; } this.eclaire = true; peindre({ cam: { x: 0, y: 0 }, time: this.vie, screens: [this.ecran], puppets: [l] }, this.vue);
  }
  /** la lampe est là, on la voit à travers la toile */
  eclaire = false; private readonly vue = new Uint8ClampedArray(W * H * 4);
  /** où elle en est : elle part doucement, puis presse le pas */
  static ouLampe(t: number) { const u = clamp((t - C.glisse) / (C.noir - C.glisse)); return mix(FEU.x, FEU.sort, u * (.62 + .38 * u)); }
  /** Sa monture en ce point, 0..1 ; et ce que sa flamme y met de clair, 0..1 : un coeur blanc, un rond qui fond. */
  monture(x: number, y: number) { return this.eclaire ? this.vue[(y * W + x) * 4]! / 255 : 0; }
  feu(x: number, y: number, t: number) {
    if (!this.eclaire) return 0; const d = Math.hypot(x - this.lampe.x + 8 * FEU.taille, (y - this.sol + 22 * FEU.taille) * 1.05), k = smooth(C.glisse - .3, C.glisse + .25, t); return k * Math.min(1, 1.15 * Math.exp(-((d / 13) ** 2)) + .62 * Math.exp(-d / 26));
  }
  private ouvre = false;
  /** d'où il part en courant : là où il vient d'être posé */
  private de = ICI;
  /** à repeindre : on ne peint que ce qui se montre */
  private sale = true;
  private peindre() {
    this.sale = false;
    const tirer = (puppets: Puppet[], out: Uint8ClampedArray) => peindre({ cam: { x: 0, y: 0 }, time: this.vie, screens: [this.ecran], puppets }, out), h = this.perche;
    if (h <= 0 || this.petit.alpha <= 0) { tirer(this.petit.alpha > 0 ? [this.grand, this.petit] : [this.grand], this.vu); return; }
    // là-haut, sa tête passe au-dessus de l'autre chapeau, un fil de jour entre eux : côte à côte, à cette taille, on ne lisait qu'un seul homme très coiffé
    tirer([this.grand], this.vu); tirer([this.petit], this.seulet); const { vu, seulet } = this, dx = Math.round(-HAUT.x * h * this.grand.facing), dy = Math.round(HAUT.z * h), X = Math.round(this.grand.x);
    // porté, il est derrière ; dès que les mains le prennent, il passe devant
    const devant = this.etape > 1, dessus = devant ? seulet : vu, ox = devant ? dx : 0, oy = devant ? dy : 0, plein = (x: number, y: number) => dessus[((y + oy) * W + x - ox) * 4]! > 90, mis: number[] = [];
    for (let y = 1; y < this.sol - 1; y++) for (let x = Math.max(9, X - 60); x < Math.min(W - 9, X + 60); x++) {
      const i = (y * W + x) * 4, v = seulet[((y + dy) * W + x - dx) * 4]!, bord = plein(x, y) || plein(x - 1, y) || plein(x + 1, y) || plein(x, y - 1) || plein(x, y + 1);
      if (devant) { if (v > 90) mis.push(i, v); else if (bord) mis.push(i, 0); } else if (v > 90 && !(bord && this.sol - y > NUQUE)) mis.push(i, v);
    }
    for (let i = 0; i < mis.length; i += 2) vu[mis[i]!] = mis[i + 1]!;
  }
  /** 1 : sur ses épaules ; 0 : il en est descendu */
  private perche = 1; private readonly seulet = new Uint8ClampedArray(W * H * 4);
  /** Le noir de l'ombre en ce point de la toile, 0..1. Quand la lumière part à gauche, l'ombre s'étire à droite et pâlit. */
  noir(x: number, y: number, t: number): number {
    const u = smooth(C.glisse, C.noir - .15, t), X = this.grand.x, haut = this.sol - y, sx = u > 0 ? Math.round(X + (x - X - u * haut * .5) / (1 + 1.1 * u)) : x; if (sx < 0 || sx >= W || y < 0 || y >= H) return 0;
    if (this.sale) this.peindre(); return this.vu[(y * W + sx) * 4]! / 255 * (1 - .5 * u);
  }
  /** La lampe derrière la toile : 0..1 selon la colonne. Elle tremble ; on la prend, et le jour se resserre autour d'elle et part avec elle, jusque derrière le rideau. */
  static jour(x: number, t: number): number {
    if (t < C.tremble) return 1; if (t >= C.noir + .3) return 0; const f = 1 - .22 * Math.abs(Math.sin((t - C.tremble) * 17)) * smooth(C.tremble, C.tremble + .1, t) * (1 - .6 * smooth(C.glisse, C.glisse + .3, t)), v = clamp((t - C.glisse) / (C.noir - C.glisse)); if (v <= 0) return f;
    const cx = mix(240, Conte.ouLampe(t) - 11, smooth(0, .3, v)), r = mix(300, 78, smooth(0, .42, v)), d = (x - cx) / r; return f * Math.exp(-d * d) * (1 - smooth(C.noir - .2, C.noir + .3, t));
  }
}
