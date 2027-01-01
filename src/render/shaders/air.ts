import { GB_READ, HEAD } from './common';

/** L'air : reflets dans l'eau, brume basse, faisceaux, halo des flammes. */
export const AIR_FS = HEAD + GB_READ + /* glsl */ `
uniform sampler2D u_lit, u_sh0, u_sh1; uniform float u_time;
uniform int u_nL; uniform vec4 u_lp[7]; uniform vec4 u_lc[7];
uniform vec3 u_fog, u_amb; uniform float u_fogAmt; uniform int u_ease; // palier d'allègement, voir src/render/allure.ts
uniform int u_nS; uniform vec4 u_s0[8]; uniform vec4 u_s1[8]; uniform vec3 u_sunCol;
out vec4 o;
/** elle éclaire, et rien n'en brille : voir Light.lointaine */
bool lointaine(int i) { return u_lc[i].a > .1 && u_lc[i].a < .9; }

/** Rayon réfléchi par une flaque : il monte de t et recule de t, donc remonte de 2t à l'écran. */
vec3 mirror(ivec2 v, vec3 P, float wet, out float hit) {
  float row = P.y * .55, water = smoothstep(.72, .95, wet);
  float wob = (sin(row + u_time * 1.9) + .7 * sin(row * 2.3 - u_time * 2.7) + (noise(vec2(P.x * .07, P.y * .22 - u_time * .5)) - .5) * 3.) * mix(.35, 1.1, water);
  int dx = int(floor(wob + .5)); hit = 0.;
  for (float t = 1.; t < 84.; t += (1. + t * .045) * (u_ease > 1 ? 1.8 : 1.)) {
    ivec2 q = ivec2(v.x + dx, v.y - int(2. * t)); if (q.y < 0) break; if (q.x < 0 || q.x > 479) return vec3(0);
    vec4 g = texelFetch(u_g2, q, 0); float z = zOf(g); if (kindOf(g) != VOID && z >= t - (u_ease > 1 ? 2. : .5) && z < t + 9. + t * .1) { hit = 1. - t / 110.; return texelFetch(u_lit, q, 0).rgb; }
  }
  return u_amb * .25;
}
float fogStep(float low, float n, float dz) { return max(0., floor(u_fogAmt * (low * smoothstep(.34, .68, n) + .05) * 11. + .5 + dz * .8)); }
void main() {
  ivec2 v = ivec2(gl_FragCoord.xy), r = v + u_cam; vec4 g2 = texelFetch(u_g2, v, 0), g1 = texelFetch(u_g1, v, 0), lit = texelFetch(u_lit, v, 0); int kind = kindOf(g2);
  vec3 col = lit.rgb, P = posOf(v, g2), N = normalOf(g1); float dz = bayer(r);
  if (kind == VOID) P = vec3(vec2(r) + .5, 0.);

  float wet = g1.b;
  if (kind == DECOR && wet > .06 && N.z > .5) {
    float hit; vec3 m = mirror(v, P, wet, hit); float k = wet * wet * .8; m = m * (.55 + .45 * hit);
    col = col * (1. - .45 * k) + m * k * mix(vec3(.9, .82, .92), vec3(.72, .86, 1.0), smoothstep(.7, 1., wet));
    float line = noise(vec2(P.x * .05 + sin(P.y * .3) * .4 + u_time * .12, P.y * .62 - u_time * .35)); // rides lentes : l'eau noire ne dort jamais tout à fait
    col += u_amb * smoothstep(.72, .95, wet) * (step(.80 + dz * .05, line) * .34 - step(line, .16) * .10);
    // éclats de la flamme brisés par les rides
    vec3 n = normalize(vec3((noise(vec2(P.x * .33, P.y * .9 + u_time * .8)) - .5) * .5, (noise(vec2(P.x * .21 + 9., P.y * .7 - u_time * .6)) - .5) * .34, 1.));
    for (int i = 0; i < u_nL; i++) {
      vec3 d = u_lp[i].xyz - P; float D = length(d); if (D > u_lp[i].w || u_lp[i].w < 0. || lointaine(i)) continue; d /= D;
      float s = pow(max(0., dot(reflect(vec3(0, -.7071, -.7071), n), d)), 46.), sh = i < 4 ? texelFetch(u_sh0, v, 0)[i] : texelFetch(u_sh1, v, 0)[i - 4], a = 1. - D / u_lp[i].w;
      col += u_lc[i].rgb * floor(s * 3. + .5 + dz * .5) / 3. * a * sh * wet * .95;
    }
  }

  // bronze poli : hors du sol, un canal « mouillé » >= .8 n'est pas de l'eau mais du métal (chambre des lampes). Chaque flamme y pose un point selon la normale du pixel :
  // il court quand elle bouge, et répond de bien plus loin que là où elle éclaire. Derrière le mur, rien.
  if (kind == DECOR && wet > .79 && N.z <= .5) {
    float poli = clamp((wet - .8) * 5., 0., 1.);
    for (int i = 0; i < u_nL; i++) {
      vec3 d = u_lp[i].xyz - P; float D = length(d), a = 1. - D / (u_lp[i].w * 2.3); if (a <= 0. || u_lp[i].w < 0. || d.y < -2. || lointaine(i)) continue; d /= D;
      float s = pow(max(0., dot(N, normalize(d + vec3(0, .7071, .7071)))), mix(12., 40., poli)), sh = i < 4 ? texelFetch(u_sh0, v, 0)[i] : texelFetch(u_sh1, v, 0)[i - 4];
      col += u_lc[i].rgb * floor(s * 4. + .5 + dz * .4) / 4. * (.7 + 1.5 * a) * mix(.55, 2.6, poli * poli) * sh;
    }
  }

  // éclairement de l'air devant ce pixel : la brume et la poussière prennent la couleur de la flamme
  vec3 air = vec3(0), halo = vec3(0);
  for (int i = 0; i < u_nL; i++) {
    if (u_lp[i].w < 0.) continue;
    vec3 d = u_lp[i].xyz - P; float a = max(0., 1. - length(d) / u_lp[i].w), sh = i < 4 ? texelFetch(u_sh0, v, 0)[i] : texelFetch(u_sh1, v, 0)[i - 4];
    air += u_lc[i].rgb * a * a * mix(.35, 1., sh); if (lointaine(i)) continue;
    vec2 s = vec2(u_lp[i].x, u_lp[i].y - u_lp[i].z) - vec2(r) - .5; float h = length(s), front = kind == VOID || P.y < u_lp[i].y + 1. ? 1. : .35;
    if (kind == CLOTH && P.y > u_lp[i].y) front = .55;
    halo += u_lc[i].rgb * front * (exp(-h * h / 26.) * .55 + exp(-h / 15.) * .20 + .05 * max(0., 1. - h / (u_lp[i].w * .8)));
  }
  if (u_fogAmt > 0. && kind != VOID) {
    // la brume va par paliers : le bruit, cher, n'est calculé que là où il peut en faire changer
    vec2 w = P.xy * vec2(.016, .030); float low = exp(-max(0., P.z) / 15.), k = fogStep(low, 0., dz);
    if (fogStep(low, 1., dz) > k) { float n = fbm(w + vec2(u_time * .055, u_time * .012)) * .6; k = fogStep(low, n, dz); if (u_ease > 1) k = fogStep(low, n + .2, dz); else if (fogStep(low, n + .4, dz) > k) k = fogStep(low, n + fbm(w * 1.9 - vec2(u_time * .035, -u_time * .02) + 7.) * .4, dz); }
    k = min(k / 11., .85);
    col = mix(col, u_fog * (.55 + 1.1 * u_amb) + u_fog * air * 1.15 + air * .10, k);
  }
  for (int i = 0; i < u_nS; i++) {
    vec4 a = u_s0[i], b = u_s1[i]; float y = float(r.y) + .5, t = (y - a.z) / max(1., a.w - a.z); if (t < 0. || t > 1.) continue;
    float off = b.x * (y - a.z), x = (float(r.x) + .5 - a.x - off) / max(1., a.y - a.x); if (x < 0. || x > 1.) continue;
    float edge = smoothstep(0., .16, x) * smoothstep(1., .84, x), str = .62 + .38 * noise(vec2(x * 7. + float(i) * 13., u_time * .13)), dust = u_ease > 2 ? 1. : .75 + .5 * fbm(vec2(r) * vec2(.03, .02) - vec2(u_time * .07, u_time * .11));
    float k = b.y * edge * str * dust * smoothstep(0., .06, t) * (1. - t * t * .75); k = floor(k * 10. + .5 + dz * .95) / 10.;
    col += (u_sunCol * .42 + col * .55) * k;
  }
  if (lit.a < .5) halo *= 1. - 1.7 * lit.a; // devant l'habitant d'un souvenir, l'air ne brille pas : voir light.ts
  o = vec4(col + halo, lit.a);
}`;

export const PARTICLE_VS = /* glsl */ `#version 300 es
precision highp float;
layout(location = 0) in vec4 a_pos; layout(location = 1) in vec4 a_col; layout(location = 2) in float a_glow;
uniform ivec2 u_cam; uniform int u_nL; uniform vec4 u_lp[7]; uniform vec4 u_lc[7]; uniform vec3 u_amb;
flat out vec4 v_col; flat out float v_y;
void main() {
  vec2 s = floor(vec2(a_pos.x, a_pos.y - a_pos.z) + .5) - vec2(u_cam); float n = max(1., floor(a_pos.w + .5));
  vec2 p = s - floor(n * .5) + vec2(gl_VertexID & 1, gl_VertexID >> 1) * n; gl_Position = vec4(p / vec2(240., 135.) - 1., 0., 1.);
  vec3 l = u_amb * .5; // une poussière n'existe que dans la lumière
  for (int i = 0; i < u_nL; i++) if (u_lp[i].w > 0.) { float a = max(0., 1. - distance(u_lp[i].xyz, a_pos.xyz) / u_lp[i].w); l += u_lc[i].rgb * a * a * 1.7; }
  v_col = vec4(a_col.rgb * mix(l, vec3(1.7), a_glow) * a_col.a, a_col.a * (1. - a_glow)); v_y = a_pos.y;
}`;
export const PARTICLE_FS = HEAD + GB_READ + /* glsl */ `
flat in vec4 v_col; flat in float v_y; out vec4 o;
void main() { ivec2 v = ivec2(gl_FragCoord.xy); vec4 g = texelFetch(u_g2, v, 0); if (kindOf(g) != VOID && worldOf(v, zOf(g)).y > v_y + 3.) discard; o = v_col; }`;
