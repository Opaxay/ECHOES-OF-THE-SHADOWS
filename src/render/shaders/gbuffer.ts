import { GB_WRITE, HEAD, KINDS } from './common';

const CREUX = `const int CREUX = 99;`; // le même numéro que dans index.ts
const DEPTH = /* glsl */ `uniform ivec2 u_cam; float depthOf(float y) { return clamp(1. - (y - float(u_cam.y) + 64.) / 1024., 0., 1.); }`;

export const DECOR_FS = HEAD + GB_WRITE + KINDS + DEPTH + /* glsl */ `
uniform sampler2D u_alb, u_geo, u_mat; uniform ivec2 u_size;
uniform int u_nScr; uniform vec4 u_scr[16]; uniform vec4 u_scrY[16]; // x0 x1 z0 z1 ; y, drap, au soleil
uniform float u_crest; // voir Ambience.crest
void main() {
  ivec2 r = ivec2(gl_FragCoord.xy) + u_cam;
  o0 = o1 = o2 = vec4(0); gl_FragDepth = 1.;
  if (r.x < 0 || r.y < 0 || r.x >= u_size.x || r.y >= u_size.y) return;
  vec4 a = texelFetch(u_alb, r, 0); if (a.a < .5) return;
  vec4 g = texelFetch(u_geo, r, 0), m = texelFetch(u_mat, r, 0);
  if (u_crest > 0.) {
    // les brins de la crête tiennent au sol, pas à l'image : ils avancent avec lui, et la ligne reste
    float X = float(r.x), d = gl_FragCoord.y - u_crest - 4.5 * sin(X * .0105 + 1.7) - 2.4 * sin(X * .031 + 1.), brin = hash(vec2(X, floor(mod(float(r.y), 420.) / 7.))); // 420 : la bande qui se repete (World.endless)
    if (d < (brin > .58 ? -4. * (brin - .58) / .42 : 0.)) return;
    float feu = d < 1. ? .5 : .30 * exp(-d / 9.); m.r = max(m.r, feu); a.rgb = mix(a.rgb, vec3(1., .86, .58), min(1., feu * 1.5));
  }
  vec2 n = clamp((g.rg * 255. - 128.) / 127., -1., 1.);
  // le texel de hauteur Z d'un mur couvre [Z-1, Z] : on vise son centre, et le plan du mur retombe pile sur y = Y
  float z = max(0., g.b * 255. - .5 * (1. - clamp(n.y, 0., 1.))), y = float(r.y) + .5 + z; int kind = DECOR, id = 0;
  for (int i = 0; i < u_nScr; i++) {
    vec4 c = u_scr[i]; if (abs(y - u_scrY[i].x) > 2.5 || float(r.x) < c.x || float(r.x) >= c.y || z < c.z || z > c.w) continue;
    if (u_scrY[i].y > .5) { if (m.b > .5) { kind = CLOTH; id = u_scrY[i].z > .5 ? SUNNY : 0; } } else if (z < 14. && a.r + a.g + a.b > .15) m.b = 1.; // plinthe d'un écran : les ombres y gardent leurs pieds
  }
  writeG(a.rgb, m.r, n, m.g, m.b, z, kind, id); gl_FragDepth = depthOf(y);
}`;

export const SPRITE_VS = /* glsl */ `#version 300 es
precision highp float;
layout(location = 0) in vec4 a_dst; layout(location = 1) in vec4 a_src; layout(location = 2) in vec4 a_tint; layout(location = 3) in vec4 a_misc;
out vec2 v_uv; flat out vec4 v_box; flat out vec4 v_tint; flat out vec4 v_misc; flat out float v_flip, v_pale;
void main() {
  vec2 c = vec2(gl_VertexID & 1, gl_VertexID >> 1);
  vec2 p = a_dst.xy + c * a_dst.zw; gl_Position = vec4(p / vec2(240., 135.) - 1., 0., 1.);
  v_uv = c * a_dst.zw; v_box = vec4(a_src.xy, a_dst.zw); v_flip = a_src.z; v_tint = a_tint; v_misc = vec4(a_misc.xy, a_src.w, a_misc.z); v_pale = a_misc.w;
}`;

export const SPRITE_FS = HEAD + GB_WRITE + KINDS + CREUX + DEPTH + /* glsl */ `
in vec2 v_uv; flat in vec4 v_box; flat in vec4 v_tint; flat in vec4 v_misc; flat in float v_flip, v_pale;
uniform sampler2D u_alb, u_geo, u_mat, u_murA, u_murG, u_murM; uniform vec2 u_pied; // où il se tient, px du monde
bool bare(ivec2 q) { ivec2 s = ivec2(v_box.zw); return q.x < 0 || q.y < 0 || q.x >= s.x || q.y >= s.y || texelFetch(u_alb, q + ivec2(v_box.xy), 0).a < .5; }
/** Pixel au bord de la silhouette, le plus long à s'user. Un vide d'un seul pixel n'est pas le dehors : c'est la trame du tissu. */
bool brink(ivec2 q) { for (int i = 0; i < 4; i++) { ivec2 d = ivec2(i == 0 ? 1 : i == 1 ? -1 : 0, i == 2 ? 1 : i == 3 ? -1 : 0); if (bare(q + d) && bare(q + 2 * d)) return true; } return false; }
void main() {
  ivec2 p = ivec2(v_uv); if (v_flip > .5) p.x = int(v_box.z) - 1 - p.x; p += ivec2(v_box.xy);
  vec4 a = texelFetch(u_alb, p, 0); ivec2 r = ivec2(gl_FragCoord.xy) + u_cam;
  if (a.a < .5 || v_tint.a <= bayer(r) + .5) discard; // la transparence d'un sprite est un tramage : il reste dans le G-buffer
  if (int(v_misc.y) == CREUX) { // creusé dans le mur : on reprend la matière du décor, on l'assombrit, on la fait pencher ; elle garde sa place, ses joints et ses ombres
    ivec2 t = textureSize(u_murA, 0); if (r.x < 0 || r.y < 0 || r.x >= t.x || r.y >= t.y) discard; vec4 s = texelFetch(u_murA, r, 0); if (s.a < .5) discard;
    vec4 h = texelFetch(u_murG, r, 0), e = texelFetch(u_murM, r, 0); vec2 n = clamp((h.rg * 255. - 128.) / 127. + (texelFetch(u_geo, p, 0).rg * 255. - 128.) / 127., -1., 1.); n /= max(1., length(n) * 1.05); float g = texelFetch(u_mat, p, 0).r;
    vec3 c = mix(s.rgb * a.r * 1.9922, vec3(lum(s.rgb)) * vec3(1.02, 1., .98) * 1.2 + .05, a.b); c = mix(mix(c, vec3(.040, .030, .085), a.g), vec3(.20, .74, .88), g);
    float z = max(0., h.b * 255. - .5 * (1. - clamp((h.g * 255. - 128.) / 127., 0., 1.))), y = float(r.y) + .5 + z; writeG(c, max(e.r, g * .7), n, e.g, e.b, z, DECOR, 0); gl_FragDepth = depthOf(y + 1.); return;
  }
  float lueur = 0.;
  if (v_pale > 0.) {
    // le soleil l'use par flocons, qui montent ; puis (Jour.defait) il s'en va de la tête aux pieds, là où tient son ombre
    vec2 q = vec2(r) - floor(u_pied); float grain = noise(vec2(q.x * .40, q.y * .30 + v_pale * 15.)) * .74 + hash(q) * .26, fin = clamp((v_pale - .56) / .44, 0., 1.);
    float use = .36 * smoothstep(.12, .56, v_pale) * (brink(p - ivec2(v_box.xy)) ? .7 : 1.) + smoothstep(0., .45, fin * 1.45 - clamp(1. + q.y / 42., 0., 1.)); if (grain < use) discard;
    a.rgb = mix(a.rgb, vec3(lum(a.rgb)) * vec3(1.02, .98, .94) * (1. + .5 * v_pale) + .22 * v_pale, smoothstep(0., .55, v_pale));
    lueur = smoothstep(.09, .02, grain - use) * smoothstep(.10, .40, v_pale); a.rgb = mix(a.rgb, vec3(1., .93, .74), lueur);
  }
  vec4 g = texelFetch(u_geo, p, 0), m = texelFetch(u_mat, p, 0); m.r = max(m.r, .55 * lueur);
  vec2 n = clamp((g.rg * 255. - 128.) / 127., -1., 1.); if (v_flip > .5) n.x = -n.x;
  bool cloth = int(v_misc.x) == CLOTH, wall = int(v_misc.x) == DECOR; float z = max(0., v_misc.z + g.b * 255. - (cloth ? .5 : wall ? .5 * (1. - clamp(n.y, 0., 1.)) : 0.)), y = float(r.y) + .5 + z; // un drap est un plan, comme un mur, ou une pièce qu'on y a découpée : voir DECOR_FS
  writeG(a.rgb * v_tint.rgb, m.r, n, m.g, cloth ? 1. : wall ? m.b : 0., z, int(v_misc.x), int(v_misc.y)); gl_FragDepth = depthOf(v_misc.w > 1. ? max(y + 1., v_misc.w) : y + v_misc.w);
}`;
