import { GB_WRITE, HEAD, KINDS } from './common';

const DEPTH = /* glsl */ `uniform ivec2 u_cam; float depthOf(float y) { return clamp(1. - (y - float(u_cam.y) + 64.) / 1024., 0., 1.); }`;

export const DECOR_FS = HEAD + GB_WRITE + KINDS + DEPTH + /* glsl */ `
uniform sampler2D u_alb, u_geo, u_mat; uniform ivec2 u_size;
uniform int u_nScr; uniform vec4 u_scr[16]; uniform vec4 u_scrY[16]; // x0 x1 z0 z1 ; y, drap, au soleil
void main() {
  ivec2 r = ivec2(gl_FragCoord.xy) + u_cam;
  o0 = o1 = o2 = vec4(0); gl_FragDepth = 1.;
  if (r.x < 0 || r.y < 0 || r.x >= u_size.x || r.y >= u_size.y) return;
  vec4 a = texelFetch(u_alb, r, 0); if (a.a < .5) return;
  vec4 g = texelFetch(u_geo, r, 0), m = texelFetch(u_mat, r, 0);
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
out vec2 v_uv; flat out vec4 v_box; flat out vec4 v_tint; flat out vec4 v_misc; flat out float v_flip;
void main() {
  vec2 c = vec2(gl_VertexID & 1, gl_VertexID >> 1);
  vec2 p = a_dst.xy + c * a_dst.zw; gl_Position = vec4(p / vec2(240., 135.) - 1., 0., 1.);
  v_uv = c * a_dst.zw; v_box = vec4(a_src.xy, a_dst.zw); v_flip = a_src.z; v_tint = a_tint; v_misc = vec4(a_misc.xy, a_src.w, a_misc.z);
}`;

export const SPRITE_FS = HEAD + GB_WRITE + KINDS + DEPTH + /* glsl */ `
in vec2 v_uv; flat in vec4 v_box; flat in vec4 v_tint; flat in vec4 v_misc; flat in float v_flip;
uniform sampler2D u_alb, u_geo, u_mat;
void main() {
  ivec2 p = ivec2(v_uv); if (v_flip > .5) p.x = int(v_box.z) - 1 - p.x; p += ivec2(v_box.xy);
  vec4 a = texelFetch(u_alb, p, 0); ivec2 r = ivec2(gl_FragCoord.xy) + u_cam;
  if (a.a < .5 || v_tint.a <= bayer(r) + .5) discard; // la transparence d'un sprite est un tramage : il reste dans le G-buffer
  vec4 g = texelFetch(u_geo, p, 0), m = texelFetch(u_mat, p, 0);
  vec2 n = clamp((g.rg * 255. - 128.) / 127., -1., 1.); if (v_flip > .5) n.x = -n.x;
  bool cloth = int(v_misc.x) == CLOTH; float z = max(0., v_misc.z + g.b * 255. - (cloth ? .5 : 0.)), y = float(r.y) + .5 + z; // un drap est un plan, comme un mur : voir DECOR_FS
  writeG(a.rgb * v_tint.rgb, m.r, n, m.g, cloth ? 1. : 0., z, int(v_misc.x), int(v_misc.y)); gl_FragDepth = depthOf(y + v_misc.w);
}`;
