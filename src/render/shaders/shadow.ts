import { AVANCE, GRANDIT, LOIN, PAR, PETIT, SEUIL, VOXEL_VU } from '../../art/models/lisse';
import { SUN_REACH } from '../../world/shadowcast';
import { SIFT } from '../../world/soleil';
import { GB_READ, HEAD } from './common';

const REACH = SUN_REACH.toFixed(1), f = (v: number) => v.toFixed(5);

/**
 * OMBRES EXACTES. Une passe par lumière, limitée au rectangle éclairé, écrit sa visibilité dans un canal.
 * Pour chaque pixel : un rayon vers la flamme à travers les voxels (saut par champ de distance), les boîtes, les
 * cylindres, puis les draps qui tamisent sans flouter. Même géométrie que src/world/shadowmask.ts.
 */
export const SHADOW_FS = HEAD + GB_READ + /* glsl */ `
uniform vec4 u_light;  // xyz + portée ; portée < 0 : lumière directionnelle, xyz = direction
uniform sampler3D u_vox; uniform float u_soft;
uniform sampler2D u_relief; uniform int u_rel; // décor peint vu de dessus (src/render/relief.ts), et si cette lumière-ci le traverse
uniform sampler2D u_noon; uniform int u_noonCh; // au huitième : 0 là où le soleil peint n'arrive nulle part alentour ; canal lu, -1 sans soleil peint
uniform int u_nObj; uniform vec4 u_r0[16], u_r1[16], u_r2[16], u_min[16], u_max[16], u_ball[16]; // u_ball : ce qui l'entoure vu de dessus, centre et rayon ; .5 : pas d'ombre aux murs, 1 + h : elle n'y est montée qu'à h px
uniform int u_nOcc; uniform vec4 u_occA[32], u_occB[32]; // boîte x0 y0 x1 y1 ou cylindre x y r ; z0, z1, 1 si cylindre, rayon de ce qui l'entoure
uniform int u_nCloth; uniform vec4 u_cloth[8]; uniform vec4 u_clothY[8]; // y ; 1 : son ombre au sol est déjà dans le masque peint du soleil
out vec4 o;

/** Rayon p + d·t, t dans [t0, 1], dans la grille d'un modèle. Là où l'ombre agrandit assez les voxels pour qu'on les voie, il s'arrête sur la surface lissée. */
bool hitVoxels(int i, vec3 P, vec3 D, float t0) {
  vec3 p = vec3(dot(u_r0[i].xyz, P) + u_r0[i].w, dot(u_r1[i].xyz, P) + u_r1[i].w, dot(u_r2[i].xyz, P) + u_r2[i].w);
  vec3 d = vec3(dot(u_r0[i].xyz, D), dot(u_r1[i].xyz, D), dot(u_r2[i].xyz, D));
  d += vec3(equal(d, vec3(0))) * 1e-6; vec3 inv = 1. / d;
  vec3 a = (u_min[i].xyz - p) * inv, b = (u_max[i].xyz - p) * inv, lo = min(a, b), hi = max(a, b);
  float t = max(t0, max(lo.x, max(lo.y, lo.z))), t1 = min(1., min(hi.x, min(hi.y, hi.z))); if (t >= t1) return false;
  int n = int(u_min[i].w); float top = n >= 1024 ? 63. : 31.; n &= 1023; ivec3 base = ivec3(n & 7, (n >> 3) & 7, n >> 6) * 32; vec3 up = step(0., d); float len = length(d), e = 1e-3 / len;
  bool fin = t0 <= 0. && 1. >= ${f(VOXEL_VU)} * (1. - t) * length(u_r0[i].xyz); t += e; // jamais sur son propre corps : son image est faite des voxels
  for (int k = 0; k < 160 && t < t1; k++) {
    vec3 g = p + d * t, c = clamp(floor(g), 0., top); float v = floor(texelFetch(u_vox, base + ivec3(c), 0).r * 255. + .5), q = 1.;
    if (v < (fin ? 1.5 : ${f(SEUIL + .5)})) return true;
    if (v >= ${f(LOIN)}) q = v - ${f(LOIN)};
    else if (fin) { float s = texture(u_vox, (vec3(base) + clamp(g, .5, top + .5)) / vec3(textureSize(u_vox, 0))).r * 255. - ${f(SEUIL)}; if (s <= 0.) return true; t += max(${f(PETIT)} + ${f(GRANDIT)} * float(k), s * ${f(AVANCE / PAR)}) / len; continue; }
    vec3 x = (mix(c + 1. - q, c + q, up) - p) * inv; t = max(min(x.x, min(x.y, x.z)), t) + e;
  }
  return false;
}
bool hitOccluder(int i, vec3 P, vec3 D) {
  vec4 A = u_occA[i], B = u_occB[i]; float t0 = 0., t1 = 1.;
  bool ground = P.z < 1.; // sol compris dans l'emprise : le dessin d'un pied rond est aplati, seule la moitié opposée à la flamme est à l'ombre
  float iz = abs(D.z) < 1e-5 ? 1e5 : 1. / D.z, za = (B.x - P.z) * iz, zb = (B.y - P.z) * iz;
  if (abs(D.z) < 1e-5) { if (P.z < B.x || P.z > B.y) return false; } else { t0 = max(t0, min(za, zb)); t1 = min(t1, max(za, zb)); }
  if (B.z < .5) {
    if (P.x > A.x + .01 && P.x < A.z - .01 && P.y > A.y + .01 && P.y < A.w - .01 && P.z < B.y) return ground && B.x < 1. && dot(P.xy - (A.xy + A.zw) * .5, D.xy) < 0.; // sinon on est peint sur cet occulteur
    vec2 d = D.xy + vec2(equal(D.xy, vec2(0))) * 1e-5, a = (A.xy - P.xy) / d, b = (A.zw - P.xy) / d, lo = min(a, b), hi = max(a, b);
    t0 = max(t0, max(lo.x, lo.y)); t1 = min(t1, min(hi.x, hi.y));
  } else {
    vec2 q = P.xy - A.xy; float a = dot(D.xy, D.xy) + 1e-9, b = dot(q, D.xy), c = dot(q, q) - A.z * A.z;
    if (c < 0. && P.z < B.y) return ground && B.x < 1. && b < 0.;
    float h = b * b - a * c; if (h <= 0.) return false; h = sqrt(h); t0 = max(t0, (-b - h) / a); t1 = min(t1, (-b + h) / a);
  }
  return t1 - t0 > 1e-4;
}
/** Le rayon (vu de dessus) passe-t-il à moins de r du point c ? Refus sûr, cinq à dix fois moins cher que le vrai test : presque tout s'arrête là. */
bool near(vec2 P, vec2 D, float dd, vec3 c) { vec2 q = c.xy - P; float k = q.x * D.y - q.y * D.x; return k * k <= c.z * c.z * dd; }
/** Quelque chose de peint se dresse-t-il entre P et P + D ? On monte d'un étage dans le vide, on redescend devant un obstacle. Une pente est peinte en marches d'un pixel : plus basses que 1,3, elles ne comptent pas. */
bool hitRelief(vec3 P, vec3 D) {
  vec2 inv = 1. / (D.xy + vec2(equal(D.xy, vec2(0))) * 1e-4), up = step(0., D.xy), size = vec2(textureSize(u_relief, 0)); float len = length(D.xy) + 1e-3, e = .02 / len, t = 0.; int k = 0; bool inside = true;
  for (int i = 0; i < 120 && t < 1.; i++) {
    vec2 p = P.xy + D.xy * t; float s = float(1 << k); vec2 c = floor(p / s), x = ((c + up) * s - P.xy) * inv; float t1 = max(t, min(1., min(x.x, x.y))) + e, za = P.z + D.z * t, zb = P.z + D.z * t1;
    vec2 h = any(lessThan(p, vec2(0))) || any(greaterThanEqual(p, size)) ? vec2(255, 0) : texelFetch(u_relief, ivec2(c), k).rg * 255.;
    if (h.y <= min(za, zb) + 1.3 || h.x >= max(za, zb) + .5) { inside = false; t = t1; k = min(k + 1, 5); }
    else if (k > 0) k--;
    else if (inside && t * len < 10.) t = t1; // il part de l'intérieur d'une chose peinte : il en sort d'abord
    else return true;
  }
  return false;
}
/** Ce que les draps entre P et L laissent passer. */
float sifted(vec3 P, vec3 D, vec3 L, int sift) { // sift : 1 seulement ceux qui bougent, 2 tous
  float v = 1.;
  for (int i = 0; i < u_nCloth; i++) {
    if (sift == 1 && u_clothY[i].y > .5) continue;
    float Y = u_clothY[i].x, a = P.y - Y, b = L.y - Y; if (abs(a) < 2.6 || a * b >= 0.) continue;
    vec3 q = P + D * (a / (a - b)); vec4 c = u_cloth[i]; if (q.x > c.x && q.x < c.y && q.z > c.z && q.z < c.w) v *= ${SIFT};
  }
  return v;
}
void main() {
  ivec2 v = ivec2(gl_FragCoord.xy); vec4 g2 = texelFetch(u_g2, v, 0); int kind = kindOf(g2);
  if (kind == VOID) { o = vec4(1); return; }
  vec3 P = posOf(v, g2), N = normalOf(texelFetch(u_g1, v, 0)); int self = kind == VOXEL ? int(g2.a * 255. + .5) : -1;
  bool sun = u_light.w < 0.; int sift = !sun ? 2 : kind == CLOTH && g2.a > 0. ? 0 : 1; // deux draps l'un derrière l'autre : seul ce qui les sépare du soleil compte
  if (sun && u_noonCh >= 0 && kind == DECOR) { // la moitié d'une salle n'a pas de soleil à perdre
    ivec2 c = (v + u_cam) >> 3, w = textureSize(u_noon, 0); if (c.x < 0 || c.y < 0 || c.x >= w.x || c.y >= w.y || texelFetch(u_noon, c, 0)[u_noonCh] == 0.) { o = vec4(1); return; }
  }
  vec3 L = sun ? P + u_light.xyz * ${REACH} : u_light.xyz, D = L - P;
  if (!sun && dot(D, D) > u_light.w * u_light.w) { o = vec4(1); return; }
  // flamme de rayon non nul : deux points de part et d'autre, soit un seul ton de pénombre qui s'élargit avec la distance
  vec3 s = u_soft > 0. ? normalize(cross(D, vec3(0, 0, 1)) + 1e-4) * u_soft * (sun ? 6. : 1.) : vec3(0), La = L + s, Lb = L - s, Da = La - P, Db = Lb - P;
  vec3 a = u_soft > 0. ? vec3(1) : vec3(1, 0, 0); float dd = dot(D.xy, D.xy);
  for (int i = 0; i < u_nOcc; i++) {
    vec4 A = u_occA[i], B = u_occB[i]; if (!near(P.xy, D.xy, dd, vec3(B.z < .5 ? (A.xy + A.zw) * .5 : A.xy, B.w))) continue;
    if (a.x > 0. && hitOccluder(i, P, D)) a.x = 0.; if (a.y > 0. && hitOccluder(i, P, Da)) a.y = 0.; if (a.z > 0. && hitOccluder(i, P, Db)) a.z = 0.;
    if (a == vec3(0)) { o = vec4(0); return; }
  }
  bool mur = kind == DECOR && N.z < .5; float encre = P.z + 1. + (sin(P.x * .31) + sin(P.x * .83 + 1.) * .6 + 1.6) * 3.; // l'ombre qui remonte au mur y va en coulures, chaque colonne à son heure
  for (int i = 0; i < u_nObj; i++) {
    if (mur && u_ball[i].w > .25 && encre > u_ball[i].w || self > 0 && int(-u_max[i].w) == self) continue; // rang négatif : l'ombre n'est pas celle du dessin, elle ne s'y pose pas
    bool own = int(u_max[i].w) == self; if (!own && !near(P.xy, D.xy, dd, u_ball[i].xyz)) continue;
    vec3 off = own ? N * 1.1 : vec3(0), Q = P + off, e = own ? 1.6 / vec3(length(D), length(Da), length(Db)) : vec3(0); // sur son propre corps : décoller du voxel de départ
    if (a.x > 0. && hitVoxels(i, Q, D - off, e.x)) a.x = 0.; if (a.y > 0. && hitVoxels(i, Q, Da - off, e.y)) a.y = 0.; if (a.z > 0. && hitVoxels(i, Q, Db - off, e.z)) a.z = 0.;
    if (a == vec3(0)) { o = vec4(0); return; }
  }
  if (u_rel > 0) {
    vec3 off = N * 1.5, Q = P + off; if (a.x > 0. && hitRelief(Q, D - off)) a.x = 0.; if (a.y > 0. && hitRelief(Q, Da - off)) a.y = 0.; if (a.z > 0. && hitRelief(Q, Db - off)) a.z = 0.;
    if (a == vec3(0)) { o = vec4(0); return; }
  }
  if (sift > 0 && u_nCloth > 0) { a.x *= sifted(P, D, L, sift); if (u_soft > 0.) a.yz *= vec2(sifted(P, Da, La, sift), sifted(P, Db, Lb, sift)); }
  o = vec4(u_soft > 0. ? (a.x * 2. + a.y + a.z) * .25 : a.x);
}`;

/**
 * Ombre du héros : une silhouette plate dressée face à chaque lumière. Passe absente quand strength = 0. Naissante, elle s'efface en s'éloignant ;
 * franche (u_big), elle file jusqu'à sa tête, ses cornes ou ses ailes s'ouvrent, et des gens peuvent y voyager.
 */
export const HERO_SHADOW_FS = HEAD + GB_READ + /* glsl */ `
uniform vec2 u_hero; uniform float u_nature, u_big, u_time; uniform int u_nL; uniform vec4 u_lp[7]; uniform vec4 u_lc[7];
uniform int u_nCrew; uniform float u_crew[8];
out vec4 o;
float body(float u, float v) {
  float a = abs(u), w = mix(8.6, 5.2, smoothstep(0., 23., v)) + 1.4 * smoothstep(5., 0., v), up = max(0., u_nature);
  w += up * (11. * smoothstep(8., 23., v) - 2.2 * abs(fract(v / 5.) - .5) * step(v, 20.)) * smoothstep(26.5, 23., v) * step(8., v); // épaules qui s'évasent, bas découpé en plumes
  if (u_nCrew > 0) w += 3.; w -= u_big * 2.4 * smoothstep(18., 23., v) * (1. - up); // franche, elle a un cou ; habitée, elle s'élargit
  float d = v < 24. ? w - a : -9.;
  d = max(d, 6.6 - length(vec2(u, max(0., v - 27.) * .78 + min(0., v - 27.))) * 1.12);
  float k = max(0., -u_nature); // deux pointes à la capuche
  if (k > 0. && v > 29. && u_big < .5) { float h = (v - 29.) / (3. + 8. * k); if (h < 1.) d = max(d, 1.7 * (1. - h) + .35 - abs(a - 3.2 - 1.6 * h * h)); }
  if (u_big > 0.) {
    if (k > 0.) { float h = (v - 27.) / (6. + 11. * k * u_big); if (h > 0. && h < 1.) d = max(d, 3. * (1. - h * h) + .4 - abs(a - 3.5 - 9. * sin(h * 2.5) * k * u_big)); } // de vraies cornes : elles s'écartent puis se redressent
    if (up > 0.) { // de vraies ailes : elles montent jusqu'au poignet, puis la pointe retombe loin sur le côté ; le bas se découpe en longues plumes
      float x = (a - 3.) / (4. + 42. * up * u_big), y = max(0., x - .3) / .7; if (x > 0. && x < 1.) { float top = 22. + 9. * sin(min(x / .3, 1.) * 1.57) - 14. * pow(y, 1.7), low = 14. + 6. * smoothstep(.14, 0., x) - 2. * x + 5.5 * fract(x * 6.) * (1. - .6 * y); d = max(d, min(top - v, v - low)); }
    }
  }
  return smoothstep(-.5, .5, d) * step(0., v);
}
/** Les passagers, vus au sol : a en travers, b le long de l'ombre, px. L'ombre reste noire, eux y sont à peine plus clairs, serrés, chacun à son pas ; ceux du bord dépassent. Deux points clairs pour les yeux. */
float crew(float a, float b, float inside, float len) {
  float step_ = min(24., (len - 21.) / max(1., float((u_nCrew - 1) / 2)));
  float v = -1.;
  for (int i = u_nCrew - 1; i >= 0; i--) { // le plus proche de nous passe devant
    float k = u_crew[i]; if (k < .05) continue;
    float f = float(i), side = (i & 1) == 0 ? -1. : 1., pas = sin(u_time * (3.4 + .5 * fract(f * .37)) + f * 2.1); // chacun a son pas
    vec2 q = vec2(a - side * (5.4 + .6 * sin(f * 1.7)) - .4 * pas, b - 12. - (floor(f * .5) + (side > 0. ? .45 : 0.)) * step_) / k; float u = abs(q.x);
    float legs = min(min(q.y - max(0., pas * sign(q.x)) * 1.6, 7. - q.y), 1.35 - abs(u - 1.7)), trunk = min(min(q.y - 5., 14.4 - q.y), mix(2.9, 3.6, smoothstep(6., 11., q.y)) - 2.4 * smoothstep(11.5, 14.4, q.y) - u), d = max(max(legs, trunk), 2.8 - length(q - vec2(0, 16.8))) * k;
    if (d > 0.) v = sin(u_time * .8 + f * 3.) > -.9 && abs(q.y - 16.8) * k < .5 && abs(u * k - 1.5) < .5 ? .1 : .4; else if (d > -1.) v = 1.; // cerné de noir : on les compte
  }
  return v < 0. ? inside : v;
}
void main() {
  ivec2 p = ivec2(gl_FragCoord.xy); vec4 g2 = texelFetch(u_g2, p, 0); int kind = kindOf(g2); o = vec4(0);
  if (kind == VOID || kind == SPRITE) return;
  vec3 P = posOf(p, g2); float sum = 0., all = 1e-3; bool flat_ = P.z < 2.;
  for (int i = 0; i < u_nL; i++) {
    bool sun = u_lp[i].w < 0.; vec3 L = sun ? vec3(u_hero, 0.) + u_lp[i].xyz * 900. : u_lp[i].xyz;
    vec3 D = L - P; float e = sun ? .8 : max(0., 1. - length(D) / u_lp[i].w); e *= e * max3(u_lc[i].rgb); if (e <= 0.) continue; all += e;
    vec2 n = L.xy - u_hero; float dl = length(n); n /= dl + 1e-4; float s = dot(P.xy - u_hero, n); if (s >= -.5) continue;
    vec3 Q = P + D * (-s / (dl - s)); // il faut une vraie distance à la flamme : jamais la lanterne qu'il porte
    float a = dot(P.xy - u_hero, vec2(-n.y, n.x)), k = body(dot(Q.xy - u_hero, vec2(-n.y, n.x)), Q.z); if (sun && flat_ && u_nCrew > 0) k = crew(a, -s, k, 33. * length(u_lp[i].xy) / max(.05, u_lp[i].z));
    sum += e * k * smoothstep(18., 40., dl) * mix(exp(s / 110.), 1., u_big);
  }
  o = vec4(sum / all * min(1., all * 3.));
}`;
