import { GB_READ, HEAD } from './common';

/** Éther : de l'indigo au blanc glacé. Le trait ne connaît que ces tons-là. */
const TONES = /* glsl */ `
const vec3 ETHER[7] = vec3[7](vec3(0), vec3(.070, .098, .240), vec3(.110, .225, .420), vec3(.155, .415, .590), vec3(.275, .680, .800), vec3(.560, .890, .920), vec3(.920, 1., .985));
`;

/**
 * SOUS LA CLOCHE, première passe : ce que chaque bruit trace. Les arêtes viennent du G-buffer (plans, plis, identités), un pixel d'épaisseur, posé du côté de
 * la surface la plus proche. Tout est déduit de l'âge de l'onde : rien n'est gardé d'une image à l'autre, donc rien ne tremble quand la caméra glisse.
 */
export const SOUND_FS = HEAD + GB_READ + TONES + /* glsl */ `
uniform sampler2D u_sw0, u_sw1, u_shade; uniform ivec2 u_shake; uniform int u_shadeOn; uniform float u_time, u_soft; uniform vec4 u_me; // nous : les pieds, la force de notre marque
uniform int u_nW; uniform vec4 u_w[8], u_wv[8]; // source et portée ; chemin du front, âge, force
uniform float u_hard[17]; uniform int u_nB; uniform vec4 u_bRect[8], u_bA[8];
out vec4 o;
#define SW(t, o) texelFetch(t, clamp(v + (o), ivec2(0), ivec2(479, 269)), 0)
const ivec2 E = ivec2(1, 0), S = ivec2(0, 1);
bool mute(vec4 g) { return kindOf(g) == SPRITE && g.a > 0.; }
vec4 g2At(ivec2 v) { return texelFetch(u_g2, clamp(v, ivec2(0), ivec2(479, 269)), 0); }
vec3 nAt(ivec2 v) { return normalOf(texelFetch(u_g1, clamp(v, ivec2(0), ivec2(479, 269)), 0)); }
/** Écart entre deux pixels voisins : > 0, une surface passe devant l'autre (a devant : 1, b devant : 2). */
int cut(ivec2 a, ivec2 b, vec4 ga, vec4 gb, vec3 na, vec3 nb) {
  int ka = kindOf(ga), kb = kindOf(gb); if (kb == VOID) return ka == VOID ? 0 : 1; if (ka == VOID) return 2;
  vec3 A = worldOf(a, zOf(ga)), B = worldOf(b, zOf(gb)), D = B - A; float off = min(abs(dot(na, D)), abs(dot(nb, D)));
  bool same = ka == kb && ga.a == gb.a; if (same && off < (ka >= SPRITE ? 3.6 : 2.2)) return 0;
  if (!same && ka < SPRITE && kb < SPRITE && off < 2.2) return 0;
  return ka >= SPRITE && kb < SPRITE ? 1 : kb >= SPRITE && ka < SPRITE ? 2 : A.y >= B.y ? 1 : 2;
}
float fold(ivec2 a, ivec2 b) { vec3 na = nAt(a), nb = nAt(b); return cut(a, b, g2At(a), g2At(b), na, nb) > 0 ? 0. : 1. - dot(na, nb); }
/** Pli le long d'un axe : le plus fort de trois écarts qui se suivent, pour qu'un joint d'un pixel ne fasse pas deux traits. */
float crease(ivec2 v, ivec2 d) { float m = fold(v - d, v); if (m < .02) return 0.; return m > fold(v - 2 * d, v - d) && m >= fold(v, v + d) ? m : 0.; }
/** De combien avance-t-on dans la direction u quand on glisse d'un pixel d'écran sur une surface de normale N ? Un trait d'un pixel en dépend. */
float slide(vec3 u, vec3 N) { float q = max(.15, N.y + N.z), a = (u.y + u.z) / q; return max(abs(u.x - N.x * a), abs(u.y - N.y * a)); }

void main() {
  ivec2 v = ivec2(gl_FragCoord.xy), r = v + u_cam; vec4 g2 = g2At(v), g1 = texelFetch(u_g1, v, 0); int kind = kindOf(g2); o = vec4(0);
  if (kind == VOID) return;
  vec4 gw = g2At(v - E), ge = g2At(v + E), gn = g2At(v - S), gs = g2At(v + S);
  // nous n'avons pas d'écho, mais nous savons où nous sommes : une silhouette froide, d'une teinte que rien d'autre ne porte
  if (mute(g2)) { if (distance(posOf(v, g2).xy, u_me.xy) < 40.) o = vec4((mute(gw) && mute(ge) && mute(gn) && mute(gs) ? vec3(.085, .070, .250) : vec3(.330, .280, .840)) * u_me.w, .2); return; }
  if (mute(gw) || mute(ge) || mute(gn) || mute(gs)) return; // le vide du héros garde un pixel de marge
  vec3 P = posOf(v, g2), N = normalOf(g1); float dz = bayer(r);

  // matière : ce qui brille sonne, le tissu étouffe
  float wet = g1.b, hard = kind == CLOTH ? 0. : kind == VOXEL ? u_hard[int(g2.a * 255. + .5) - 1] : kind == SPRITE ? (wet > .1 ? 1. : .15) : .5 + .5 * smoothstep(.1, .3, wet) * (1. - smoothstep(.62, .8, wet)); bool water = wet > .75 && N.z > .5;

  // habitants-ombres : le son les traverse sans rien y trouver ; leur bord tremble au passage
  float shade = 0.; bool wall = u_shadeOn > 0 && kind < SPRITE && (g1.a > .5 || (u_shadeOn > 1 && N.z > .6 && P.z < 3.));

  vec4 s0 = SW(u_sw0, 0), s1 = SW(u_sw1, 0), hole0 = vec4(1), hole1 = vec4(1); bool heard = false;
  for (int i = 0; i < u_nW; i++) { float d = length(P - u_w[i].xyz) + 1e-3; heard = heard || (d <= u_w[i].w && u_wv[i].x > d && (i < 4 ? s0[i] : s1[i - 4]) >= .5); }
  // autour de nous, un fil de décor ne s'éteint jamais tout à fait : les bords, et plus près les joints du sol, sans les matières ni les géants
  float ici = distance(P.xy, u_me.xy); bool fil = kind < SPRITE && u_me.w > 0. && 1. - smoothstep(50., 125., ici) > dz + .5;
  // une forme devient réelle : ce que le son contourne se remplit d'encre, du pied à la tête ; puis son bord luit une fois
  float encre = 0., luit = 0.; if (kind < SPRITE) for (int i = 0; i < u_nB; i++) {
    float pr = fract(u_bA[i].y) * 2.5; vec4 b = u_bRect[i]; bool ground = u_bA[i].y > .5; vec2 p = (ground ? P.xy : P.xz) - b.xy; if (pr <= 0. || (ground ? N.z : N.y) <= .5 || min(min(p.x, p.y), min(b.z - p.x, b.w - p.y)) < -3.) continue;
    float h = ground ? 1. - p.y / b.w : p.y / b.w, q = mix(-6., b.w + 8., pr * (1.25 - .25 * pr)) + (noise(vec2((p.x + p.y * .3) * .075 + u_time * 1.4, u_time * 1.9)) - .5) * 11. - h * b.w, ec = -u_bA[i].z; if (q < 0.) continue;
    luit = max(luit, u_bA[i].x * (ec > 0. ? .74 + .26 * (1. - smoothstep(0., .17, abs(h + .22 * p.x / b.z - 1.5 + 1.75 * ec))) : .74));
    for (int k = 0; k < u_nW; k++) { float d = length(P - u_w[k].xyz), R = u_wv[k].x, pw = u_wv[k].z; if (pw < .35 || d > u_w[k].w || R <= d || (k < 4 ? s0[k] : s1[k - 4]) >= .5) continue; // un grand bruit seulement, et tant qu'il dure
      encre = max(encre, u_bA[i].x * (q < 1.6 && pr < .97 ? .8 : .17) * smoothstep(0., .25, 1. - u_wv[k].y * (1. - d / R) / ((.62 + .78 * sqrt(pw)) * mix(.6, 1.45, hard)))); }
  }
  if (!heard && !fil) { if (encre > .1) o = vec4(ETHER[int(encre * 6.4 + .5)], encre); return; } // aucun bruit n'est arrivé jusqu'ici : rien à chercher

  // une même surface continue-t-elle dans les quatre directions ? Sinon son bord n'est pas celui d'un trou.
  ivec4 near = ivec4(cut(v, v - E, g2, gw, N, nAt(v - E)), cut(v, v + E, g2, ge, N, nAt(v + E)), cut(v, v - S, g2, gn, N, nAt(v - S)), cut(v, v + S, g2, gs, N, nAt(v + S))); bvec4 on = equal(near, ivec4(0));
  bool bord = any(equal(near, ivec4(1))); fil = fil && (bord || (1. - smoothstep(24., 84., ici) > dz + .5 && max(crease(v, E), crease(v, S)) > .06)); if (!heard) { if (fil || encre > .1) o = vec4(ETHER[max(1, int(encre * 6.4 + .5))], max(.1, encre)); return; }
  #define HOLE(b, o) if (b) { hole0 = min(hole0, SW(u_sw0, o)); hole1 = min(hole1, SW(u_sw1, o)); }
  if (kind < SPRITE) { HOLE(on.x, -E) HOLE(on.y, E) HOLE(on.z, -S) HOLE(on.w, S) }
  float known = 0.; // dans une forme reconnue, le bord du trou reste vif tant que le dessin vit
  for (int i = 0; i < u_nB; i++) { vec4 b = u_bRect[i]; bool ground = u_bA[i].y > .5; vec2 p = abs((ground ? P.xy : P.xz) - b.xy - b.zw * .5) - b.zw * .5; if ((ground ? N.z : N.y) > .5 && max(p.x, p.y) < 3.) known = max(known, min(1., u_bA[i].x)); }
  float line = 0., fill = 0., shiver = 0., rive = 0.; vec3 F = N.z > .78 ? vec3(0, 0, 1) : N.y > .78 ? vec3(0, 1, 0) : N; // l'usure de la pierre ne doit pas hacher les cercles
  for (int i = 0; i < u_nW; i++) {
    vec3 L = P - u_w[i].xyz; float d = length(L) + 1e-3, reach = u_w[i].w, R = u_wv[i].x, age = u_wv[i].y, pw = u_wv[i].z; if (d > reach || R <= d) continue;
    float s = i < 4 ? s0[i] : s1[i - 4], hole = i < 4 ? hole0[i] : hole1[i - 4]; if (s < .5) continue;
    float t = age * (1. - d / R), fall = 1. - smoothstep(.45, 1., d / reach), big = smoothstep(.35, .8, pw); // t : depuis quand le front est passé ici
    float rem = max(0., 1. - t / ((.62 + .78 * sqrt(pw)) * mix(.6, 1.45, hard))), hit = u_soft > 0. ? smoothstep(0., .12, t) * exp(-t / .2) * .3 : exp(-t / (.045 + .05 * pw));
    float k = fall * (.2 + .8 * smoothstep(-.18, .05, dot(N, -L / d))) * (.66 + .34 * sqrt(pw));
    line = max(line, k * (rem * .72 + hit * mix(.16, .6, big))); // un pas ne claque pas : il y en a quatre par seconde
    // un grand bruit remplit aussi les surfaces : cercles à pas égal (chacun à même distance de la source), semis, et le bord net des trous
    float body = 0.;
    if (kind < SPRITE) {
      float gap = water ? 7. : kind == CLOTH ? 12. : hard > .8 && F.z < .9 ? 5. : 9.; vec3 T = L - F * dot(L, F); float rho = length(T) + 1e-3, f = (rho + (water ? 1.5 * sin(P.x * .21 + P.y * .3) : 0.)) / gap;
      body = max(step(abs(f - floor(f + .5)) * gap, .5 * slide(T / rho, F)) * .56, step(.42, dz) * .34); if (hole < .5) { body = 1.; rive = big; }
    } else if (hard > .6) { float f = d / 4.; body = step(abs(f - floor(f + .5)) * 4., .5 * slide(L / d, N)) * .56; }
    fill = max(fill, big * k * body * (max(rem * .72, hole < .5 ? known * .9 * smoothstep(0., .25, rem) : 0.) + hit * .8));
    // le front lui-même, un fil qui balaie sols et murs
    fill = max(fill, step(abs(R - d - .5), .5 * slide(L / d, N) + .5) * fall * mix(.34, .8, big) * (u_soft > 0. ? .5 : 1.));
    shiver = max(shiver, (1. - smoothstep(.3, .55, t)) * fall);
  }
  float edge = 0.;
  if (bord) edge = 1.;
  else if (!water && line > fill) {
    float c = max(crease(v, E), crease(v, S)); float lo = kind == CLOTH ? .03 : kind >= SPRITE ? .22 : .035;
    if (c > lo) edge = kind >= SPRITE ? .62 : mix(.55, .95, smoothstep(.06, .5, c));
  }
  float val = max(line * edge, max(fill, rive * luit));
  if (wall) {
    float w = floor(u_time * 24.), a = 3.2 * shiver * shiver; ivec2 off = ivec2(int(floor((hash(vec2(float(r.y >> 1), w)) - .5) * 2. * a + .5)), int(floor((hash(vec2(float(r.x >> 2), w + 7.)) - .5) * a + .5)));
    #define SH(d) step(.4, texelFetch(u_shade, clamp(v + u_shake + off + (d), ivec2(0), ivec2(479, 269)), 0).r)
    shade = SH(ivec2(0)); float rim = shade < .5 ? max(max(SH(E), SH(-E)), max(SH(S), SH(-S))) : 0.;
    val = max(val * (1. - shade), rim * shiver * .82);
  }
  val = max(val, encre);
  int tone = int(clamp(floor(val * 6.4 + .5 + dz * .9 * step(.01, val)), 0., 6.));
  if (fil) tone = max(tone, 1);
  o = vec4(ETHER[tone], val);
}`;

/** Seconde passe : le noir, le trait et son souffle, la chaleur, et le bord du bronze quand on met ou qu'on ôte la cloche. */
export const HELMET_FS = HEAD + /* glsl */ `
uniform sampler2D u_base, u_lines, u_glow; uniform ivec2 u_cam; uniform float u_k, u_time, u_fade; uniform vec3 u_fadeCol;
uniform int u_nH; uniform vec4 u_heat[12]; // centre (vue), rayon (négatif : un trait couché), force
uniform vec3 u_moi; // nos pieds (vue), force
bool rond(vec2 e) { return length(e * vec2(1., 1.8)) < 11.; }
out vec4 o;
vec3 bronze(float t) { const vec3 C[7] = vec3[7](vec3(.016, .014, .036), vec3(.050, .046, .100), vec3(.115, .125, .185), vec3(.240, .230, .250), vec3(.480, .360, .260), vec3(.800, .610, .360), vec3(1., .900, .640)); return C[int(clamp(floor(t * 7.), 0., 6.))]; }
void main() {
  ivec2 v = ivec2(gl_FragCoord.xy), r = v + u_cam; vec2 p = vec2(v) + .5; float dz = bayer(r);
  vec3 c = texelFetch(u_lines, v, 0).rgb + texture(u_glow, p / vec2(480., 270.)).rgb * .5;
  for (int i = 0; i < u_nH; i++) {
    vec4 h = u_heat[i]; vec2 e = (p - h.xy) * vec2(1., 1.15); float a = length(e) + (noise(vec2(p.x * .11, p.y * .13 - u_time * 1.1) + float(i) * 9.) - .5) * h.z * .5, w = exp(-a * a / (h.z * h.z * .42)) * h.w * (.9 + .1 * sin(u_time * 1.7 + float(i) * 2.3));
    if (h.z < 0.) { e = (p - h.xy) * vec2(.2, 3.4); w = exp(-dot(e, e) / (h.z * h.z * .42)) * h.w; } // la fente sous une porte : elle ne bat pas
    w = floor(w * 6. + .5 + dz) / 6.; c += mix(vec3(.36, .07, .15), vec3(1., .50, .24), w) * w * .85;
  }
  if (u_moi.z > 0.) {
    // notre place, par-dessus tout, même sous la main d'un géant : un halo froid et un cercle à nos pieds
    vec2 e = p - u_moi.xy; float a = length((e + vec2(0., 13.)) * vec2(1., .75)), w = floor(exp(-a * a / 190.) * u_moi.z * 3. + .5 + dz) / 6.; c += vec3(.30, .26, .80) * w * .6;
    if (rond(e) && !(rond(e + vec2(1, 0)) && rond(e - vec2(1, 0)) && rond(e + vec2(0, 1)) && rond(e - vec2(0, 1)))) c = mix(c, vec3(.52, .47, 1.), .35 + .6 * u_moi.z);
  }
  if (u_k < 1.) {
    // le bronze passe devant les yeux : son bord est un cercle, vu d'en dessous puis d'au-dessus
    float x = (p.x - 240.) / 300., y = 135. - mix(1.45, -1.55, u_k) * 135. * sqrt(1. + x * x * 1.6), h = y - p.y; // h : au-dessus de la lèvre
    if (h < 0.) c = texelFetch(u_base, v, 0).rgb * (1. - .35 * smoothstep(-60., 0., h));
    else {
      float t = h < 2. ? .92 : h < 4. ? .62 : h < 13. ? .52 - .16 * (h - 4.) / 9. : h < 15. ? .16 : .34 * exp(-(h - 15.) / 26.); t *= 1. - .45 * x * x; if (abs(h - 24.) < 1. || abs(h - 40.) < .6) t += .07;
      float m = 1. - smoothstep(30., 90., h); c = mix(c, bronze(t + dz * .1), max(step(h, 15.), step(dz + .5, m)));
    }
  }
  float fd = clamp(floor(u_fade * 12. + .5 + dz * .9 * step(.001, u_fade) * step(u_fade, .999)) / 12., 0., 1.);
  o = vec4(mix(clamp(c, 0., 1.), u_fadeCol, fd), 1);
}`;
