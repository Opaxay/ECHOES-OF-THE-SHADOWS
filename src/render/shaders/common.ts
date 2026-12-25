/** Préambule commun. Tous les tampons internes ont leur ligne 0 EN HAUT : texel (x, y) = pixel de vue (x, y). */
export const HEAD = /* glsl */ `#version 300 es
precision highp float; precision highp int; precision highp sampler2D; precision highp sampler3D;
const vec3 INDIGO = vec3(.051, .043, .118);
const vec3 TURQ_LO = vec3(.16, .60, .78), TURQ_HI = vec3(.62, .96, .98);
float b2(vec2 a) { a = mod(a, 2.); return fract(a.x * .5 + a.y * a.y * .75); }
/** Bayer 4x4, -0.5..0.5, ancré au monde pour ne pas ramper quand la caméra glisse. */
float bayer(ivec2 p) { vec2 a = vec2(p & 3); return b2(floor(a * .5)) * .25 + b2(a) - .46875; }
float hash(vec2 p) { vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float noise(vec2 p) { vec2 i = floor(p), f = p - i; f *= f * (3. - 2. * f); return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y); }
float fbm(vec2 p) { return noise(p) * .56 + noise(p * 2.03 + 17.) * .28 + noise(p * 4.1 + 31.) * .16; }
float max3(vec3 c) { return max(c.r, max(c.g, c.b)); }
float lum(vec3 c) { return dot(c, vec3(.299, .587, .114)); }
`;

/** Plein écran sans tampon de sommets. */
export const QUAD = /* glsl */ `#version 300 es
void main() { gl_Position = vec4(float((gl_VertexID & 1) << 2) - 1., float((gl_VertexID & 2) << 1) - 1., 0., 1.); }`;

/**
 * G-BUFFER, 3 cibles RGBA8 :
 *   g0 = albédo, émissif    g1 = normale x, normale z, humidité, écran    g2 = z (16 bits), nature, identifiant d'objet
 */
export const GB_WRITE = /* glsl */ `
layout(location = 0) out vec4 o0; layout(location = 1) out vec4 o1; layout(location = 2) out vec4 o2;
void writeG(vec3 alb, float em, vec2 n, float wet, float scr, float z, int kind, int id) {
  float q = clamp(floor(z * 64. + .5), 0., 65535.);
  o0 = vec4(alb, em); o1 = vec4(n * .5 + .5, wet, scr);
  o2 = vec4(floor(q / 256.) / 255., mod(q, 256.) / 255., float(kind) / 255., float(id) / 255.);
}
`;
export const KINDS = /* glsl */ `
const int VOID = 0, DECOR = 1, CLOTH = 2, SPRITE = 3, VOXEL = 4;
// identifiant d'un drap : le soleil le traverse ; un drap mobile ignore en plus le masque peint, il est au soleil partout
const int SUNNY = 1, LOOSE = 2;
`;
export const GB_READ = KINDS + /* glsl */ `
uniform sampler2D u_g0, u_g1, u_g2; uniform ivec2 u_cam;
int kindOf(vec4 g2) { return int(g2.b * 255. + .5); }
float zOf(vec4 g2) { return (g2.r * 65280. + g2.g * 255.) / 64.; }
/** Position monde du centre du pixel : sy = y - z. */
vec3 worldOf(ivec2 v, float z) { ivec2 r = v + u_cam; return vec3(float(r.x) + .5, float(r.y) + .5 + z, z); }
uniform vec4 u_obj[16]; // par objet voxel : y dessiné, y réel, 1 / raccourci, x réel - x dessiné
/** Point réel du pixel. Un sprite voxel est dessiné en raccourci : sa profondeur propre se redéploie autour du pied de l'objet. */
vec3 posOf(ivec2 v, vec4 g2) {
  vec3 P = worldOf(v, zOf(g2)); int id = int(g2.a * 255. + .5) - 1;
  if (kindOf(g2) == VOXEL && id < 16) { vec4 b = u_obj[id]; P.y = b.y + (P.y - b.x) * b.z; P.x += b.w; }
  return P;
}
vec3 normalOf(vec4 g1) { vec2 n = g1.xy * 2. - 1.; return vec3(n.x, sqrt(max(0., 1. - dot(n, n))), n.y); }
`;
