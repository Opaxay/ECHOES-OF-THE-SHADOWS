import type { Frame, Pixels } from '../core/types';
import { texture, type GL } from './gl';

const SIZE = 2048;
export interface Slot { u: number; v: number; w: number; h: number; vif?: number }

/** Atlas des images de sprites (3 canaux en parallèle), rempli à la demande, vidé d'un coup s'il déborde. */
export class SpriteAtlas {
  readonly tex: WebGLTexture[];
  private slots = new WeakMap<Frame, Slot>();
  private x = 0; private y = 0; private row = 0;
  constructor(private readonly gl: GL) { this.tex = [0, 1, 2].map(() => texture(gl, SIZE, SIZE, gl.RGBA8)); }

  /** Emplacement de l'image, téléversée au besoin. `null` si l'atlas vient d'être vidé : l'appelant recommence son lot. */
  get(f: Frame): Slot | null {
    const known = this.slots.get(f); if (known && known.vif === f.vif) return known;
    const { albedo, geo, mat } = f.surface, w = albedo.w, h = albedo.h; if (known) { known.vif = f.vif; this.put(0, albedo, known); this.put(1, geo, known); this.put(2, mat, known); return known; }
    if (w > SIZE || h > SIZE) throw new Error('sprite plus grand que l\'atlas');
    if (this.x + w > SIZE) { this.x = 0; this.y += this.row; this.row = 0; }
    if (this.y + h > SIZE) { this.slots = new WeakMap(); this.x = this.y = this.row = 0; return null; }
    const s: Slot = { u: this.x, v: this.y, w, h, vif: f.vif };
    this.put(0, albedo, s); this.put(1, geo, s); this.put(2, mat, s);
    this.x += w; this.row = Math.max(this.row, h); this.slots.set(f, s); return s;
  }
  private put(i: number, p: Pixels, s: Slot) {
    const gl = this.gl; gl.bindTexture(gl.TEXTURE_2D, this.tex[i]!);
    gl.texSubImage2D(gl.TEXTURE_2D, 0, s.u, s.v, p.w, p.h, gl.RGBA, gl.UNSIGNED_BYTE, p.data);
  }
}
