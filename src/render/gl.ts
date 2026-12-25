/** Petite couche WebGL2 : programmes, textures, cibles. Aucune allocation une fois l'initialisation faite. */

export type GL = WebGL2RenderingContext;

export class Program {
  readonly p: WebGLProgram;
  private readonly locs = new Map<string, WebGLUniformLocation | null>();
  private readonly shaders: WebGLShader[];
  /** Lance la compilation sans l'attendre : le pilote peut en mener plusieurs de front. `check` relève les erreurs ensuite. */
  constructor(private readonly gl: GL, private readonly name: string, vert: string, frag: string) {
    const p = this.p = gl.createProgram()!;
    this.shaders = ([[gl.VERTEX_SHADER, vert], [gl.FRAGMENT_SHADER, frag]] as const).map(([type, src]) => { const s = gl.createShader(type)!; gl.shaderSource(s, src); gl.compileShader(s); gl.attachShader(p, s); return s; });
    gl.linkProgram(p);
  }
  check() {
    const gl = this.gl;
    if (!gl.getProgramParameter(this.p, gl.LINK_STATUS) && !gl.isContextLost()) throw new Error(`programme ${this.name} : ${[gl.getProgramInfoLog(this.p), ...this.shaders.map(s => gl.getShaderInfoLog(s))].filter(Boolean).join('\n')}`);
    for (const s of this.shaders) gl.deleteShader(s);
  }
  loc(n: string) { let l = this.locs.get(n); if (l === undefined) { l = this.gl.getUniformLocation(this.p, n); this.locs.set(n, l); } return l; }
  use() { this.gl.useProgram(this.p); return this; }
  i(n: string, x: number) { this.gl.uniform1i(this.loc(n), x); return this; }
  i2(n: string, x: number, y: number) { this.gl.uniform2i(this.loc(n), x, y); return this; }
  f(n: string, x: number) { this.gl.uniform1f(this.loc(n), x); return this; }
  f2(n: string, x: number, y: number) { this.gl.uniform2f(this.loc(n), x, y); return this; }
  f3(n: string, x: number, y: number, z: number) { this.gl.uniform3f(this.loc(n), x, y, z); return this; }
  rgb(n: string, c: readonly [number, number, number]) { this.gl.uniform3f(this.loc(n), c[0], c[1], c[2]); return this; }
  f4(n: string, x: number, y: number, z: number, w: number) { this.gl.uniform4f(this.loc(n), x, y, z, w); return this; }
  /** tableau de vec4, `count` éléments utiles */
  v4(n: string, a: Float32Array, count: number) { if (count > 0) this.gl.uniform4fv(this.loc(n), a, 0, count * 4); return this; }
  fv(n: string, a: Float32Array) { this.gl.uniform1fv(this.loc(n), a); return this; }
  tex(n: string, unit: number, t: WebGLTexture | null, target = 0x0de1 /* TEXTURE_2D */) {
    const gl = this.gl; gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(target, t); gl.uniform1i(this.loc(n), unit); return this;
  }
}

export function texture(gl: GL, w: number, h: number, format: number, linear = false): WebGLTexture {
  const t = gl.createTexture()!; gl.bindTexture(gl.TEXTURE_2D, t); gl.texStorage2D(gl.TEXTURE_2D, 1, format, w, h);
  const f = linear ? gl.LINEAR : gl.NEAREST;
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, f); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, f);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  return t;
}

export interface Target { fbo: WebGLFramebuffer; tex: WebGLTexture[]; w: number; h: number }
export function target(gl: GL, w: number, h: number, formats: number[], o: { depth?: boolean; linear?: boolean } = {}): Target {
  const tex = formats.map(f => texture(gl, w, h, f, o.linear)), fbo = gl.createFramebuffer()!;
  gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
  tex.forEach((t, i) => gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0 + i, gl.TEXTURE_2D, t, 0));
  if (o.depth) { const rb = gl.createRenderbuffer(); gl.bindRenderbuffer(gl.RENDERBUFFER, rb); gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT24, w, h); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, rb); }
  gl.drawBuffers(tex.map((_, i) => gl.COLOR_ATTACHMENT0 + i));
  const st = gl.checkFramebufferStatus(gl.FRAMEBUFFER);
  if (st !== gl.FRAMEBUFFER_COMPLETE && !gl.isContextLost()) throw new Error(`cible de rendu incomplète (0x${st.toString(16)})`);
  return { fbo, tex, w, h };
}
export function bindTarget(gl: GL, t: Target) { gl.bindFramebuffer(gl.FRAMEBUFFER, t.fbo); gl.viewport(0, 0, t.w, t.h); }
