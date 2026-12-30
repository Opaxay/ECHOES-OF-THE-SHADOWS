import { ERASE, ERASE_SOFT, FACING } from '../../world/soleil';
import { GB_READ, HEAD } from './common';

/** Éclairage : lumières + soleil + ambiant, ombres-habitants, lisières. Sortie HDR, alpha = corps réel. */
export const LIGHT_FS = HEAD + GB_READ + /* glsl */ `
uniform sampler2D u_sh0, u_sh1, u_shade, u_sunMask; uniform float u_time; uniform ivec2 u_size;
uniform int u_nL; uniform vec4 u_lp[7]; uniform vec4 u_lc[7]; uniform vec4 u_front[7]; uniform float u_lampShade; // force et portée vraies, sans vacillement
uniform vec3 u_amb, u_ambG, u_sunDir, u_sunCol; uniform int u_sun, u_sunCh; // 0 absent, 1 partout, 2 masque ; canal du masque
uniform int u_nCt; uniform vec4 u_ct[16]; uniform vec4 u_ctLow[16];
uniform int u_shadeOn; uniform ivec2 u_shake; // bit 0 : murs, bit 1 : sol
uniform int u_nB; uniform vec4 u_bRect[8]; uniform vec4 u_bA[8]; // force (négative : l'ombre a quitté le tissu ; + 2 : c'est ce dont l'ombre est pleine), au sol ? + .4 * prise, trouble (négatif : éclat du bord qui durcit), pâleur (place * 63 + force)
uniform vec4 u_hero; // x = force, y = nature
uniform vec4 u_echo; // x = écho global, y = rayon de l'onde (vue), zw = centre
out vec4 o;

float vis(int i, vec4 a, vec4 b) { return i < 4 ? a[i] : b[i - 4]; }
/** Ce qu'une lampe donne à un drap de face : même formule et même seuil que frontLight (src/world/soleil.ts), pour que l'image dise ce que le jeu lit. */
float front(int i, vec3 P) {
  vec3 d = u_lp[i].xyz - P; if (d.y <= 0. || u_lc[i].a < .5) return 0.;
  float D = length(d), a = max(0., 1. - D / u_front[i].y); return u_front[i].x * a * sqrt(a) * (${FACING.toFixed(3)} + ${(1 - FACING).toFixed(3)} * d.y / D);
}
/** La lumière qui faiblit vire de l'or au braise puis au prune : c'est la rampe maîtresse de docs/ART.md. */
vec3 ember(float q) { return mix(mix(mix(vec3(.72, .40, 1.10), vec3(1.02, .64, .74), smoothstep(.03, .24, q)), vec3(1.13, .91, .58), smoothstep(.20, .55, q)), vec3(1.12, 1.05, .76), smoothstep(.6, 1.5, q)); }

void main() {
  ivec2 v = ivec2(gl_FragCoord.xy), r = v + u_cam; vec4 g0 = texelFetch(u_g0, v, 0), g1 = texelFetch(u_g1, v, 0), g2 = texelFetch(u_g2, v, 0);
  int kind = kindOf(g2); if (kind == VOID) { o = vec4(INDIGO * .22, 0.); return; }
  vec3 P = posOf(v, g2), N = normalOf(g1); vec4 s0 = texelFetch(u_sh0, v, 0), s1 = texelFetch(u_sh1, v, 0);
  bool figure = kind >= SPRITE, sunny = kind == CLOTH && g2.a > 0. && u_sun > 0 && u_sunDir.y < 0.; float wash = 0.; // un drap que le soleil frappe par derrière ; part de l'ombre du soleil qu'une lampe y efface
  if (kind == CLOTH) { N.x += .16 * sin(P.x * .16 + P.z * .05 + u_time * .9) + .08 * sin(P.x * .41 - u_time * 1.4); N = normalize(N); } // le drap respire

  // arêtes de silhouette : elles accrochent la lumière venue de derrière
  vec2 rim = vec2(0);
  if (figure) {
    ivec2 vl = ivec2(max(v.x - 1, 0), v.y), vq = ivec2(min(v.x + 1, textureSize(u_g2, 0).x - 1), v.y), vt = ivec2(v.x, max(v.y - 1, 0)); // le bord de l'image n'est pas une arête
    float y0 = worldOf(v, zOf(g2)).y - 7.; vec4 l = texelFetch(u_g2, vl, 0), q = texelFetch(u_g2, vq, 0), t = texelFetch(u_g2, vt, 0);
    rim.x = (worldOf(vq, zOf(q)).y < y0 ? 1. : 0.) - (worldOf(vl, zOf(l)).y < y0 ? 1. : 0.);
    rim.y = worldOf(vt, zOf(t)).y < y0 ? 1. : 0.;
  }

  vec3 L = vec3(0), R = vec3(0); float best = 1e-4; vec4 w0 = vec4(0), w1 = vec4(0); // w = part de chaque lumière, sans ombre
  float gap = 0.; if (sunny) { for (int i = 0; i < u_nL; i++) { float f = front(i, P), s = vis(i, s0, s1); wash = max(wash, smoothstep(${(ERASE - ERASE_SOFT).toFixed(4)}, ${(ERASE + ERASE_SOFT).toFixed(4)}, s * f)); gap = max(gap, smoothstep(.01, .08, f) * (1. - s)); } gap *= u_lampShade * (1. - .7 * wash); } // une chose dressée devant une lampe : sans cela, orange sur orange, on croirait qu'il ne se passe rien
  for (int i = 0; i < u_nL; i++) {
    vec3 d = u_lp[i].xyz - P; float D = length(d), a = 1. - D / u_lp[i].w; if (a <= 0.) continue; d /= D + 1e-3;
    float nl = dot(N, d), base = .24 + .30 * max(0., N.z), w = nl > 0. ? base + (1. - base) * nl : base * max(0., 1. + nl * 4.); vec3 c = u_lc[i].rgb;
    if (kind == CLOTH) { if (d.y < 0.) { w = .30 + .62 * -d.y; c *= vec3(1.06, .86, .62); } else w = max(w, .2); } // rétroéclairé
    if (figure) w = max(w, .34 + .3 * d.y);
    float e = 1.85 * (1. - exp(-1.95 * pow(a, 1.8) * w)), s = vis(i, s0, s1); if (figure) e *= .78; L += c * e * s;
    float m = e * max3(c); best = max(best, m); if (i < 4) w0[i] = m; else w1[i - 4] = m;
    if (figure) R += c * 1.5 * a * a * s * max(0., dot(rim, d.xz) * .9) * smoothstep(.35, -.45, d.y);
  }
  if (u_sun > 0) {
    float m = u_sun == 1 ? 1. : (r.x < u_size.x && r.y < u_size.y && r.x >= 0 && r.y >= 0 ? texelFetch(u_sunMask, r, 0)[u_sunCh] : 0.);
    if (figure && u_sun == 2) { ivec2 f = ivec2(r.x, int(P.y)); m = f.y < u_size.y && f.x < u_size.x ? texelFetch(u_sunMask, max(f, 0), 0)[u_sunCh] : 0.; } // un corps reçoit le soleil du sol qu'il foule
    if (kind == CLOTH && int(g2.a * 255. + .5) == LOOSE) m = 1.;
    float nl = dot(N, u_sunDir), w = nl > 0. ? .42 + .58 * nl : .42 * max(0., 1. + nl * 3.); if (kind == CLOTH && u_sunDir.y < 0.) w = .5 + .5 * -u_sunDir.y; if (sunny) w *= .44 * (1. - .72 * abs(N.x)); // un pli, c'est deux épaisseurs à traverser
    if (figure && u_sunDir.y < 0.) { w *= .35; R += u_sunCol * m * s1.b * max(0., rim.y + abs(rim.x)) * -u_sunDir.y; } // à contre-jour : silhouette sombre, bord en feu
    float e = 1.55 * m * w * max3(u_sunCol);
    L += u_sunCol * 1.55 * m * w * (sunny ? 1. : s1.b); if (figure) R += u_sunCol * m * s1.b * max(0., dot(rim, u_sunDir.xz)) * .8;
    best = max(best, e); w1.z = e;
  }

  // habitants-ombres : ils avalent la lumière, donc n'existent vraiment que là où il y en a
  vec3 sh = vec3(0); float swallow = 0.;
  if (u_shadeOn > 0 && !figure) {
    bool on = g1.a > .5 || (u_shadeOn > 1 && N.z > .6 && P.z < 3.);
    if (on) { sh = texelFetch(u_shade, clamp(v + u_shake, ivec2(0), ivec2(479, 269)), 0).rgb; swallow = sh.r; }
  }
  if (sunny) {
    float gone = sh.b > .002 ? 0. : wash, parti = 0.; for (int i = 0; i < u_nB; i++) { vec4 b = u_bRect[i]; vec2 q = min(P.xz - b.xy, b.xy + b.zw - P.xz); if (min(q.x, q.y) > -2.) parti = max(parti, -u_bA[i].x); }
    swallow = max(swallow * (1. - gone), (1. - s1.b) * (1. - wash) * (1. - parti)); sh.g *= 1. - gone; } // sur ce tissu l'ombre d'une chose et celle d'un habitant sont la même nuit : le soleil les pose, une lampe les efface ; un souvenir (canal bleu, voir drawShade) n'a pas besoin de lumière
  float past = u_echo.x; if (u_echo.y > 0.) past = max(past, step(distance(vec2(v), u_echo.zw), u_echo.y));

  L *= (1. - (sunny ? 1. : .95) * swallow) * (1. - gap);
  float m = max3(L), dz = bayer(r), q = floor(m * 10. + .5 + dz * .5) / 10.; // paliers francs, tramage réservé aux passages
  if (m > 1e-3) L *= q / m; L *= ember(q);
  float mine = min(1., s1.a * u_hero.x * 1.7), big = smoothstep(.5, .9, u_hero.x); // notre ombre, après les paliers : trop ténue, ils l'avaleraient ; franche, elle perd sa teinte et devient la plus noire de toutes
  if (u_hero.x > 0.) L *= max(vec3(0), 1. - mine * mix(u_hero.y < 0. ? vec3(.72, 1.25, 1.2) : vec3(1.1, .98, .75), vec3(1), big));

  vec3 A = mix(u_ambG, u_amb, N.z * .5 + .5); A = mix(A, A * 1.1 + vec3(.16, .15, .13), past * .8); L *= 1. - .3 * past;
  if (big > 0.) A *= 1. - .45 * mine * big * (u_sun > 0 ? s1.b : 1.);
  float ao = 0.; // contact au pied des objets ; le héros n'en a pas, et c'est voulu
  for (int i = 0; i < u_nCt; i++) { vec4 c = u_ct[i]; float h = P.z - u_ctLow[i].x; if (kind == DECOR && abs(h + .75) < 2.25) ao = max(ao, 1. - distance(P.xy * vec2(1., 1.3), c.xy * vec2(1., 1.3)) / c.z); }
  ao = floor(clamp(ao * 1.6, 0., 1.) * 3. + .5 + dz * .6) / 3.; A *= 1. - .42 * ao; L *= 1. - .22 * ao;
  A *= sunny ? .5 - .46 * swallow : 1. - .42 * swallow; if (sunny) { L += vec3(.34, .36, .40) * wash * (1. - swallow); L *= vec3(1., 1.26, 1.18) / (1. + .5 * max(0., max3(L) - .75)); } // jamais blanc : l'éclat du tissu baverait sur les ombres qu'il porte

  // un corps loin de toute flamme garde un souffle de clarté froide et un fil au sommet : on devine, on ne cherche pas
  if (kind == SPRITE) { float dark = 1. - smoothstep(.04, .30, best); A = mix(A, dot(A, vec3(.333)) * vec3(1.12, 1.18, 1.42), .62 * dark) * (1. + .55 * dark); R += u_amb * vec3(.55, .75, 1.) * (rim.y * 1.5 + abs(rim.x) * .8) * dark; }

  vec3 col = g0.rgb * (A + L) + R * (.25 + g0.rgb * .75);
  col = mix(col, INDIGO * (.5 + .9 * min(1., best) * (1. - .85 * past)), swallow * (.6 + .3 * past) * min(1., best * 3.)); // dans un souvenir l'air est clair : près de notre lampe, l'habitant n'y serait plus qu'un contour
  if (!figure) col *= 1. - .6 * swallow * g0.a; // à contre-jour elle est noire : une lumière a beau être claire, son ombre n'est pas grise
  col = mix(col, g0.rgb * 1.45, g0.a * (figure ? 1. : 1. - .95 * swallow)); // ce qui brûle garde sa couleur, même sous sa propre flamme ; devant une vitre d'or, l'habitant l'avale
  col += mix(TURQ_LO, TURQ_HI, smoothstep(.4, .95, sh.g)) * sh.g * 1.7 + mix(TURQ_LO * .8, vec3(1., .72, .34), past) * sh.b * 1.15;

  // lisière de croyance : le contour de l'ombre composée prend feu en turquoise, de bas en haut
  if (sunny) { w0 = vec4(0); w1 = vec4(0, 0, best, 0); s1.b = 1. - swallow; } // la tache d'une lampe n'est pas l'ombre qu'on croit
  float porte = 0.; // ce que l'ombre crue porte ici, au sol
  if (u_nB > 0 && !figure) for (int i = 0; i < u_nB; i++) {
    vec4 b = u_bRect[i]; float am = u_bA[i].x; if (am <= 0.) continue; bool jauge = am > 1.5; if (jauge) am -= 2.; bool floorB = u_bA[i].y > .5; vec2 p = floorB ? P.xy : P.xz;
    if (floorB ? (N.z < .5 || P.z > 3.) : g1.a < .5) continue;
    vec2 inr = min(p - b.xy, b.xy + b.zw - p); float edge = min(inr.x, inr.y); if (edge < -1.) continue; edge = clamp(edge * .34 + .34, 0., 1.);
    vec4 k0 = min(vec4(1), w0 / best * 1.6) * smoothstep(.02, .12, w0), k1 = min(vec4(1), w1 / best * 1.6) * smoothstep(.02, .12, w1), b0 = step(.5, s0), b1 = step(.5, s1), in0 = (1. - b0) * k0, in1 = (1. - b1) * k1; in1.a = 0.;
    float inside = max(max(max(in0.x, in0.y), max(in0.z, in0.w)), max(in1.x, max(in1.y, in1.z))), line = 0., halo = 0.; if (floorB) porte = max(porte, inside * edge * am);
    for (int k = 0; k < 8; k++) {
      ivec2 d = k == 0 ? ivec2(1, 0) : k == 1 ? ivec2(-1, 0) : k == 2 ? ivec2(0, 1) : k == 3 ? ivec2(0, -1) : k == 4 ? ivec2(2, 1) : k == 5 ? ivec2(-2, 1) : k == 6 ? ivec2(1, -2) : ivec2(-1, -2);
      vec4 n2 = texelFetch(u_g2, v + d, 0); if (kindOf(n2) != kind || abs(worldOf(v + d, zOf(n2)).y - P.y) > 4.) continue;
      vec4 a = step(.5, texelFetch(u_sh0, v + d, 0)), c = texelFetch(u_sh1, v + d, 0); if (sunny) c.b = 1. - max(1. - c.b, texelFetch(u_shade, clamp(v + d + u_shake, ivec2(0), ivec2(479, 269)), 0).r) * (1. - wash); c = step(.5, c);
      vec4 x0 = max(vec4(0), a - b0) * k0, x1 = max(vec4(0), c - b1) * k1, y0 = max(vec4(0), b0 - a) * k0, y1 = max(vec4(0), b1 - c) * k1;
      float lit = max(max(max(x0.x, x0.y), max(x0.z, x0.w)), max(x1.x, max(x1.y, x1.z))), drk = max(max(max(y0.x, y0.y), max(y0.z, y0.w)), max(y1.x, max(y1.y, y1.z)));
      if (k < 4) line = max(line, lit); halo = max(halo, drk * (k < 4 ? 1. : .5));
    }
    float hgt = floorB ? 1. - (p.y - b.y) / b.w : (p.y - b.y) / b.w, front = clamp((am * 1.45 - hgt - .35 * noise(p * .13)) * 3.5, 0., 1.);
    float breath = .86 + .14 * sin(u_time * 2.3 + p.y * .09), quiver = step(.72 - .06 * am, noise(vec2(p.x * .22 + sin(u_time * .8 + p.y * .12) * .6, p.y * .5 - u_time * 2.2)) + dz * .10);
    float pr = fract(u_bA[i].y) * 2.5, bord = halo, encre = 0., crete = 0.; if (pr > 0.) { // elle devient réelle : l'encre monte dans la forme, déborde d'un pixel, se resserre et durcit
      float vague = noise(vec2((p.x + p.y * .3) * .075 + u_time * 1.4, u_time * 1.9)) - .5, d = mix(-6., b.w + 8., pr * (1.25 - .25 * pr)) + vague * 11. - hgt * b.w, coule = step(pr, .97);
      encre = step(0., d) * max(smoothstep(.15, .5, inside), step(.8, bord) * step(d, 9. + 14. * noise(p * .11 + 3.)) * coule); crete = encre * step(d, 1.6) * coule; front = max(front, step(0., d)); }
    if (jauge) { // pleine d'encre claire, des pieds à la tête : un niveau franc, une crête, un trait épais. Elle se lit de loin, sur l'ombre même
      float d = am * b.w * 1.04 - (p.y - b.y) + (noise(vec2(p.x * .16 + u_time * .9, u_time * 1.3)) - .5) * 3., plein = step(0., d) * smoothstep(.1, .4, inside), bordure = step(0., d) * max(line, halo);
      col = mix(col, INDIGO * vec3(.5, .9, 1.1), smoothstep(.1, .4, inside) * edge * .5);
      col = mix(col, mix(TURQ_LO, TURQ_HI, .04 + .24 * quiver + .2 * am) * (.6 + .22 * am), plein * edge * .8);
      col = mix(col, TURQ_HI * 1.15, clamp(max(plein * step(d, 1.8), bordure), 0., 1.) * edge * breath); continue; }
    float tr = max(0., u_bA[i].z), ec = max(0., -u_bA[i].z), reflet = ec > 0. ? 1. - smoothstep(.0, .17, abs(hgt + .22 * (p.x - b.x) / b.z - 1.5 + 1.75 * ec)) : 0., /* il court le long du bord, comme sur une laque qui sèche */ pk = fract(u_bA[i].w); if (pk > 0.) edge *= 1. - pk * (1. - smoothstep(.08, .5, abs((p.x - b.x) / b.z - floor(u_bA[i].w) / 63.)));
    if (tr > 0.) { float n = noise(p * .24 + vec2(sin(u_time * 1.3) * 1.5, u_time * 2.1)); line = (noise(p * .17 - u_time * 3.4) < .42 * tr ? step(.9, halo) : line) * step(.62 * tr, n + .12); halo *= 1. - .6 * tr; } // des trous courent le long du trait, et il saute d'un pixel
    col = mix(col, INDIGO * vec3(.7, 1.15, 1.25) * .8, clamp(inside * 1.3, 0., 1.) * edge * am * .72);
    col += TURQ_LO * inside * edge * front * (.05 * am + quiver * (.05 + .15 * am)) * (1. - encre); col = mix(col, vec3(.016, .015, .034), encre * edge * .9) + (mix(TURQ_LO, TURQ_HI, .6) * crete * .9 + TURQ_LO * encre * reflet * .3) * edge;
    col += (mix(TURQ_LO, TURQ_HI, am * am) * line * 1.45 + TURQ_LO * halo * .34) * edge * front * mix(breath, 1. + .6 * reflet, pr) * (.35 + .65 * am) * (1. - encre * step(inside, .15));
  }
  if (porte > 0. && u_shadeOn > 1) { col = mix(col, INDIGO * vec3(.9, 1.9, 2.3), .75 * swallow * porte); col = max(col, mix(TURQ_LO, TURQ_HI, .5) * sh.b * 1.2); } // qui marche sur une ombre est du même noir qu'elle : son contour reste, et il est un peu moins noir
  o = vec4(col, figure ? 1. : .49 * swallow); // alpha = être réel : dans le souvenir, lui seul garde ses couleurs ; sous .5, l'habitant d'un souvenir, qu'un halo n'a pas à recouvrir
}`;

const GLOW = /* glsl */ `
vec4 glow(vec4 c) {
  c.rgb *= u_gain * (1. + u_burn * smoothstep(.80, 1., max3(c.rgb)));
  c.rgb *= mix(vec3(1.45, .62, .34), vec3(1), smoothstep(.2, .75, u_gain)); // un soleil qui faiblit vire à la braise, jamais au gris
  return vec4(c.rgb * c.a, c.a);
}`;
/** Lointains déjà peints en lumière : posés derrière tout, là où le décor est percé. */
export const LAYER_VS = /* glsl */ `#version 300 es
precision highp float; uniform vec4 u_rect; out vec2 v_uv;
void main() { vec2 c = vec2(gl_VertexID & 1, gl_VertexID >> 1); v_uv = c * u_rect.zw; gl_Position = vec4((u_rect.xy + v_uv) / vec2(240., 135.) - 1., 0., 1.); }`;
export const LAYER_FS = HEAD + GB_READ + /* glsl */ `
in vec2 v_uv; uniform sampler2D u_img; uniform vec3 u_src; uniform float u_gain, u_burn; out vec4 o;
${GLOW}
void main() {
  if (kindOf(texelFetch(u_g2, ivec2(gl_FragCoord.xy), 0)) != VOID) discard;
  vec4 c = texelFetch(u_img, ivec2(v_uv + u_src.xy), 0); c.a *= u_src.z;
  o = glow(c);
}`;
/** Le grand soleil : le même dessin que les disques peints des salles, à n'importe quelle taille (mêmes bandes, même tramage au pixel). */
export const DISC_FS = HEAD + GB_READ + /* glsl */ `
uniform float u_gain, u_burn, u_spot, u_time; uniform vec4 u_disc; // centre, rayon, ligne d'horizon
out vec4 o;
${GLOW}
/** Quelqu'un debout, de face ; q en demi-corps, y vers le bas. > 0 dedans */
float someone(vec2 q) {
  float y = q.y, x = q.x, u = abs(x), hip = .05 * smoothstep(.9, .1, abs(y - .1)); // un peu de poids sur une jambe
  float legs = min(min(y - .1, .99 - y), .085 - .02 * y - min(abs(x - .10 - .02 * y), abs(x + .10 + .05 * y)));
  float coat = min(min(y + .64, .44 - y), mix(.06, .245, smoothstep(-.66, -.47, y)) - .065 * smoothstep(-.42, -.12, y) + .045 * smoothstep(-.1, .42, y) - abs(x + hip * .5));
  float arms = min(min(y + .5, .12 - y), .052 - abs(u - .235 - .05 * smoothstep(-.5, -.1, y) + .03 * smoothstep(-.1, .12, y)));
  return max(max(legs, max(coat, arms)), .135 - length((q - vec2(-.01, -.78)) * vec2(1.12, .92)));
}
void main() {
  ivec2 v = ivec2(gl_FragCoord.xy); if (float(v.y) >= u_disc.w || kindOf(texelFetch(u_g2, v, 0)) != VOID) discard;
  vec2 p = vec2(v) + .5 - u_disc.xy; float r = u_disc.z, d = length(p) - r, dz = bayer(v), near = length((p - vec2(0, r * .13)) * vec2(1.08, 1.)) / r; vec4 c;
  if (d < 0.) {
    c = vec4(d > -max(1.6, r * .016) ? vec3(1., .70, .31) : d > -max(4., r * .075) * (1. + dz * .3) ? vec3(1., .84, .45) : near > .62 + dz * .16 ? vec3(1., .94, .745) : vec3(1., .965, .82), 1.);
    if (u_spot > 0.) { vec2 q = (p - r * vec2(.055, .035)) * 9. / r; q.x += .022 * sin(q.y * 8. + u_time * 1.6) + .012 * sin(q.y * 19. - u_time * 2.7); float w = mix(.55, .02, sqrt(u_spot)), f = mix(.62 - length(q * vec2(1.5, .85)), someone(q), smoothstep(.15, .6, u_spot));
      c.rgb = mix(c.rgb, vec3(.20, .07, .11), floor(smoothstep(-w, w, f + dz * w * .4) * 4. + .5) / 4. * mix(.35, .95, u_spot) * smoothstep(0., .08, u_spot)); }
  } else c = vec4(1., .753, .376, floor(max(0., 1. - d / (r * .28 + 11.)) * 5. + .5 + dz) / 9.);
  if (c.a <= 0.) discard;
  o = glow(c);
}`;
