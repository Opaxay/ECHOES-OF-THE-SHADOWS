/** Des corps posés sur une toile, puis éclairés. Une image les pose, la suivante les éclaire, avec la pièce autour d'eux : trente poses par seconde,
 *  et jamais les deux travaux dans la même image. Si l'écran va moins vite que ça, on fait tout d'un coup. */
import { Buf } from '../../gfx';
import { Deux, H, W, type Planche } from '../deux';
import { Toile, type Feux } from './toile';

const POSE = 1, LUMIERE = 2, TOUT = 3;
export abstract class Vivants extends Deux {
  private readonly toile = new Toile(); protected abstract readonly feux: Feux; /** de combien ils s'éloignent plus vite que le mur pendant le recul */ protected abstract readonly fuite: number;
  /** la dernière image éclairée : la pièce et ceux qui y sont, 0 là où l'on voit dehors */
  private readonly vu = new Buf(W, H); /** `vu` montre aussi les murs, pas seulement les gens */ private plein = false; private pose = false; private avant = -9; private peinte = -9; private posee = 0; private montree = 0; private tremble = 0;
  /** l'instant où l'on regarde les planches : une main et le bois qu'elle tient sont toujours de la même pose */
  protected quand = 0;
  /** pose tout le monde sur la toile, du plus loin au plus proche */
  protected abstract poser(q: Toile): void;
  /** le mur est bâti, personne n'est encore devant */
  protected devant() { /* rien de plus */ }
  /** la planche que cloue ce marteau : il finit de redescendre avant de passer à la suivante */
  protected clouee(coups: readonly number[]): Planche { const n = this.cours, av = this.planches[n - 1]; return av && this.t < av.t + coups[1]! + .4 ? av : this.planches[n]!; }
  override step(dt: number) { super.step(dt); this.quand = this.t; }
  /** au temps qui passe, pas au nombre d'images : dehors ne ralentit pas sur un écran lent */
  protected override repeint() { if (this.vie - this.peinte < this.rythme() / 60 - .004) return false; this.peinte = this.vie; return true; }
  protected override dedans(b: Buf, s: number, sec: number) {
    const q = this.toile, etape = this.vie - this.avant > 1 / 45 ? TOUT : this.pose ? LUMIERE : POSE, neuf = etape !== POSE, fixe = s < 1.0001, cy = this.cadre.cy, vu = this.vu.px, px = b.px; this.avant = this.vie; this.pose = !neuf;
    if (etape !== LUMIERE) { const z = 1 + (s - 1) * this.fuite; q.efface(); q.prends(240 - 240 * z, cy - cy * z + sec, 0, z); this.poser(q); q.rends(); this.posee = this.t; this.tremble = sec; }
    if (neuf || !fixe || !this.plein) {
      if (neuf && fixe) sec = this.tremble; this.quand = neuf ? this.posee : this.montree; this.batisse(s, sec); this.quand = this.t;
      if (neuf) { this.devant(); q.cache(this.M); vu.fill(0); } else for (let i = 0; i < vu.length; i++) if (vu[i]) this.M[i] = 3;
      this.lumiere(); this.murs(neuf && fixe ? this.vu : b, s, sec); if (neuf) { this.feux.lueur.v = this.lampe; q.eclaire(this.vu, this.feux); this.plein = fixe; this.montree = this.posee; }
    }
    for (let i = 0; i < vu.length; i++) { const c = vu[i]!; if (c) px[i] = c; }
    this.eclats(b, sec); this.airs(b, s);
  }
}
