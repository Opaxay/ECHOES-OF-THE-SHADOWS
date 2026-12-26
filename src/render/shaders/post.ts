import { HEAD } from './common';

/** Descente de la chaîne de flou ; la première étape isole ce qui brûle. */
export const DOWN_FS = HEAD + /* glsl */ `
uniform sampler2D u_src; uniform vec2 u_texel; uniform float u_first; out vec4 o;
vec3 pick(vec2 p) { vec3 c = min(texture(u_src, p).rgb, vec3(4)); return u_first > 0. ? c * smoothstep(.72, 1.45, max3(c)) : c; }
void main() {
  vec2 uv = gl_FragCoord.xy * u_texel * 2.;
  o = vec4((pick(uv) * 4. + pick(uv + u_texel) + pick(uv - u_texel) + pick(uv + vec2(u_texel.x, -u_texel.y)) + pick(uv - vec2(u_texel.x, -u_texel.y))) / 8., 1);
}`;
export const UP_FS = HEAD + /* glsl */ `
uniform sampler2D u_src; uniform vec2 u_texel; out vec4 o;
void main() {
  vec2 uv = gl_FragCoord.xy * u_texel * .5, h = u_texel; vec3 c = vec3(0);
  c += texture(u_src, uv + vec2(-h.x, 0)).rgb + texture(u_src, uv + vec2(h.x, 0)).rgb + texture(u_src, uv + vec2(0, -h.y)).rgb + texture(u_src, uv + vec2(0, h.y)).rgb;
  c += 2. * (texture(u_src, uv + h * .5).rgb + texture(u_src, uv - h * .5).rgb + texture(u_src, uv + vec2(h.x, -h.y) * .5).rgb + texture(u_src, uv + vec2(-h.x, h.y) * .5).rgb);
  o = vec4(c / 12., 1);
}`;

/** Dernières retouches, communes à l'image et aux braises qui tombent par-dessus. */
const FINISH = /* glsl */ `
uniform vec4 u_fx;     // fondu, éclair, vignettage, désaturation
uniform vec3 u_fadeCol;
vec3 tenue(vec3 c, vec2 p, float dz, float s) {
  if (s > 0.) c *= 1. - smoothstep(.93, 1., s);
  vec2 n = (p - vec2(240., 135.)) / vec2(240., 135.); float vg = u_fx.z * smoothstep(.35, 1.75, dot(n, n) + dz * .06); c = mix(c, INDIGO * .28, clamp(vg, 0., 1.));
  return mix(c, vec3(lum(c)) * vec3(.92, .96, 1.08), u_fx.w);
}
vec3 sortie(vec3 c, float dz) {
  c = mix(c, vec3(1., .95, .82), clamp(floor(u_fx.y * 8. + .5 + dz * .8) / 8., 0., 1.));
  float fd = clamp(floor(u_fx.x * 12. + .5 + dz * .9 * step(.001, u_fx.x) * step(u_fx.x, .999)) / 12., 0., 1.); c = mix(c, u_fadeCol, fd);
  return clamp(c, 0., 1.) + dz * .010 * (1. - fd); // juste de quoi lier les dégradés sombres ; un fondu complet est exactement noir
}
vec3 finish(vec3 c, vec2 p, float dz, float s) { return sortie(tenue(c, p, dz, s), dz); }
`;

/** Ce que ressent celui qui joue, posé sur l'image finie : la peur (src/world/peur.ts) et le silence qui brûle (src/world/hushes.ts). À zéro, rien n'est touché. */
const FEEL = /* glsl */ `
uniform sampler2D u_g0; uniform vec3 u_feel; // peur, battement, brûlure
/** Le rouge se lit sur la couleur propre des choses : sous une lanterne orangée, une pierre reste une pierre. v : la clarté reçue, car dans le noir le rouge ne se voit pas non plus. */
float rouge(vec3 a, float v) {
  float m = max3(a), d = m - min(a.r, min(a.g, a.b)) + 1e-4, h = a.r >= m ? (a.g - a.b) / d * 60. : 99.;
  return (1. - smoothstep(9., 15., h)) * smoothstep(-45., -25., h) * smoothstep(.5, .68, d / (m + 1e-4)) * smoothstep(.06, .20, v);
}
/** Tout devient gris, les rouges montent, et les bords se referment à chaque battement. propre : couleur propre du pixel, noire là où rien n'est peint. */
vec3 effroi(vec3 c, vec3 propre, vec2 p, float k, float bat) {
  c = clamp(c, 0., 1.); float m = max3(c), l = dot(c, vec3(.32, .46, .36)), g = pow(l * .6 + smoothstep(0., 1., l) * .4, .88), r = length((p - vec2(240., 135.)) / vec2(240., 135.));
  g *= 1. - k * (.42 + .22 * bat) * smoothstep(.62 - .10 * bat, 1.35, r);
  return mix(c, mix(g * vec3(.97, .985, 1.03), vec3(min(1., m * 1.35 + .10), l * .16, l * .20), rouge(propre, m)), k);
}
/** Comme une pellicule restée devant la lampe : les noirs se bouchent, les demi-teintes se gorgent, les clairs fondent en crème, le grain sort. Les teintes restent celles du lieu, jamais des couleurs pures d'écran ; rien ne tremble. */
vec3 brulure(vec3 c, vec2 v, float dz, float k) {
  c = clamp(c, 0., 1.); float y = lum(c) + 1e-4, n = y < .34 ? .34 * pow(y / .34, 1. + .38 * k) : 1. - .66 * pow((1. - y) / .66, 1. + .6 * k);
  c = n + (c - y) * (n / y) * (1. + .8 * k * smoothstep(0., .16, n)); float lo = min(c.r, min(c.g, c.b)), hi = max3(c), t = min(lo < 0. ? n / (n - lo) : 1., hi > 1. ? (1. - n) / (hi - n) : 1.); c = n + (c - n) * t;
  c = mix(c, vec3(1., .93, .80), .8 * k * smoothstep(.58, 1., n));
  return c + (hash(v + floor(u_time * 12.) * vec2(17.3, 9.1)) - .5) * .17 * k * smoothstep(0., .10, n) * (1. - .7 * smoothstep(.5, 1., n)) + dz * .03 * k;
}
`;

/** Étalonnage, écho, extinction, fondu. Travaille en 480x270 : tout effet reste fait de pixels du jeu. */
export const POST_FS = HEAD + FINISH + 'uniform float u_time;' + FEEL + /* glsl */ `
uniform sampler2D u_scene, u_bloom; uniform ivec2 u_cam;
uniform vec4 u_echo;   // écho global, rayon de l'onde (0 = pas d'onde), centre
uniform vec3 u_snuff;  // avancement, x et y de la flamme
out vec4 o;

vec4 sceneAt(vec2 p) { return p.x < 0. || p.y < 0. || p.x >= 480. || p.y >= 270. ? vec4(INDIGO * .2, 0) : texelFetch(u_scene, ivec2(p), 0); }
/** L'éteignoir : demi-largeur de la cloche à la hauteur h au-dessus de sa lèvre (0 hors du bronze). */
float bellWidth(float h) {
  float w = 72. + 24. * exp(-h / 8.) - h * .10; if (h > 92.) { float d = (h - 92.) / 44.; w *= sqrt(max(0., 1. - d * d)); }
  return h < 0. || h > 136. ? 0. : w;
}
vec3 bronzeTone(float t) {
  const vec3 C[6] = vec3[6](vec3(.040, .036, .085), vec3(.110, .125, .188), vec3(.220, .200, .235), vec3(.480, .330, .240), vec3(.800, .580, .330), vec3(1., .880, .600));
  return C[int(clamp(floor(t * 6.), 0., 5.))];
}

void main() {
  ivec2 v = ivec2(gl_FragCoord.xy), r = v + u_cam; vec2 p = vec2(v) + .5; float dz = bayer(r);
  float s = u_snuff.x, glow = 1.; vec2 F = u_snuff.yz, f = p - F;

  // ── extinction : la lumière est aspirée vers la flamme, puis le bronze tombe ──
  float suck = smoothstep(.03, .33, s), open = 1e4, hit = s - .34; vec2 q = p;
  if (s > 0.) {
    float d = length(f) + 1e-3; q = F + f * (1. + suck * suck * (20. / (d * .16 + 8.)) * smoothstep(0., 14., d));
    open = mix(360., 118., pow(suck, .7)) * (1. - smoothstep(.31, .355, s)); glow = 1. + 1.1 * smoothstep(0., .04, s) * (1. - smoothstep(.05, .18, s)) + .5 * smoothstep(.20, .33, s);
  }
  // ── onde de la cloche : un anneau qui plie l'image et la bascule vers le passé ──
  float past = u_echo.x, ring = 0.;
  if (u_echo.y > 0.) {
    vec2 e = p - u_echo.zw; float d = length(e) + 1e-3, w = d - u_echo.y; past = max(past, step(w + dz * 9., 0.));
    float band = exp(-w * w / 90.); q -= e / d * band * 7. * sign(-w + .01); ring = exp(-w * w / 7.) + .35 * exp(-(w + 13.) * (w + 13.) / 12.) + .15 * exp(-(w + 27.) * (w + 27.) / 20.);
  }

  vec4 px = sceneAt(q); if (u_feel.z > 0.) { vec2 e = floor((q - vec2(240., 135.)) / 240. * 1.6 * u_feel.z + .5), M = vec2(479., 269.); px.r = mix(px.r, sceneAt(clamp(q + e, vec2(0), M)).r, .6); px.b = mix(px.b, sceneAt(clamp(q - e, vec2(0), M)).b, .6); } // les couleurs se décollent un peu, vers les bords ; une étoile d'un pixel reste une étoile
  vec3 c = px.rgb, b = texture(u_bloom, q / vec2(480., 270.)).rgb;
  b *= (1. - (px.a < .5 ? 1.7 * px.a : .6)) / (1. + .8 * max3(b)); // un corps se découpe sur l'éblouissement, et le plein soleil ne noie pas l'image
  c = (c + b * (mix(.55, .95, past) + .5 * u_feel.z)) * glow;

  // courbe : les noirs tombent vers l'indigo, les hautes lumières fondent en crème sans jamais se voiler
  float m = max3(c); c *= m > .7 ? (.7 + .36 * (1. - exp(-(m - .7) / 1.05))) / m : 1.;
  c = mix(c, vec3(1., .92, .70), smoothstep(.95, 2.3, m) * .55);
  float y = lum(c); c = mix(vec3(y), c, 1.12);
  c += INDIGO * (1. - smoothstep(0., .22, y)) * .62; c *= mix(vec3(.92, .90, 1.10), vec3(1.03, 1., .95), smoothstep(.04, .5, y));

  if (past > 0.) {
    // le souvenir : bleus morts, ors délavés, blancs qui bavent, pellicule qui grouille
    float l = clamp(lum(c) * .96 + lum(b) * .22 + .02, 0., 1.); vec3 g = mix(mix(vec3(.075, .105, .165), vec3(.40, .42, .43), smoothstep(0., .42, l)), vec3(.99, .92, .74), smoothstep(.36, 1.02, l));
    g = mix(g, c, .20); float gr = hash(vec2(v) + floor(u_time * 14.) * vec2(17.3, 9.1)) - .5; g += gr * .055 * (1. - l * .5);
    vec2 n = (p - vec2(240., 135.)) / vec2(240., 135.); g = mix(g, vec3(.74, .71, .62) * .42, smoothstep(.75, 1.7, dot(n, n)) * .55);
    c = mix(c, g, past * (1. - .62 * step(.5, px.a)));
  }
  c += vec3(1., .84, .54) * floor(ring * 4. + .5 + dz) / 4. * .75;

  bool peint = true; // la cloche qui tombe cache ce qu'il y a dessous, rouge compris
  if (s > 0.) {
    float d = length(f * vec2(1., 1.2)), k = floor(clamp((open - d) / (open * .45 + 3.), 0., 1.) * 6. + .5 + dz * .8) / 6.; // la poche de lumière se referme par paliers
    c = mix(INDIGO * .22 * (1. - suck), c, clamp(k, 0., 1.));
    // le bronze s'abat : chute accélérée, léger rebond, éclairé par-dessous tant que la flamme vit
    float fall = clamp((s - .11) / .23, 0., 1.), drop = mix(-F.y - 60., 6., fall * fall * fall) - (hit > 0. ? 5. * exp(-hit * 34.) * abs(sin(hit * 60.)) : 0.);
    float lipR = 96., x = f.x, h = drop + 13. * sqrt(max(0., 1. - x * x / (lipR * lipR))) - f.y, w = bellWidth(h);
    float heat = hit < 0. ? .45 + .75 * fall * fall : 1.2 * exp(-hit * 16.), life = 1. - smoothstep(.05, .20, hit);
    if (abs(x) < w && life > 0.) {
      float u = x / w, t = .10 + heat * (.20 + .62 * exp(-h / 24.)) * (1. - u * u * .55) + .07 * smoothstep(.22, 0., abs(u + .5)) * smoothstep(130., 60., h);
      if (h < 3.) t += .34 * heat; else if (h < 5.) t -= .22; // lèvre brûlante, puis gorge
      if (abs(h - 17.) < 1.5 || abs(h - 88.) < 1.) t += .13; if (abs(h - 20.) < .8 || abs(h - 58.) < .8 || abs(h - 62.) < .8) t -= .10;
      if (h > 26. && h < 52.) t -= .10 * step(.5, fract((u * (1. + u * u * .18)) * 7. + step(39., h) * .5)) * step(abs(h - 39.), 11.); // frise de silhouettes usées
      t -= .16 * smoothstep(.55, .8, fbm(vec2(u * 9., h * .11))); if (w - abs(x) < 1.6) t = min(t, .12);
      vec3 b = bronzeTone(t + dz * .10); b = mix(b, lum(b) * vec3(.62, 1.02, .98), .6 * step(.60, fbm(vec2(u * 7. + 3., h * .09)))); // vert-de-gris
      c = mix(INDIGO * .22, b, life); peint = false;
    } else if (abs(abs(x) - 0.) < 11. && h > 134. && h < 150. && life > 0. && length(vec2(x, h - 140.)) < 10. && length(vec2(x, h - 141.)) > 5.) c = bronzeTone(.14 * life);
    // choc : la lumière prisonnière fuse sous la lèvre, puis noir total et braises qui meurent
    if (hit > 0.) {
      float after = smoothstep(.06, .20, hit), leak = 1. - smoothstep(.02, .10, hit), g = f.y - 6. - 13. * sqrt(max(0., 1. - x * x / (lipR * lipR)));
      c = mix(c, INDIGO * .20, after);
      c += vec3(1., .86, .60) * leak * (smoothstep(2.6, 0., abs(g)) * smoothstep(100. + hit * 3200., 60., abs(x)) * 1.5 + .55 * floor(smoothstep(46., 0., g) * step(0., g) * exp(-x * x / 9000.) * 5. + .5 + dz) / 5.);
      float ghost = exp(-dot(f, f) / 90.) * smoothstep(.05, .14, hit) * (1. - smoothstep(.20, .58, hit)); c += vec3(.16, .40, .52) * floor(ghost * 5. + .5 + dz) / 5. * .42; // la flamme reste imprimée sur la rétine
    }
  }
  c = tenue(c, p, dz, s);
  if (u_feel.z > 0.) c = brulure(c, vec2(v), dz, u_feel.z);
  if (u_feel.x > 0.) c = effroi(c, peint && q.x >= 0. && q.y >= 0. && q.x < 480. && q.y < 270. ? texelFetch(u_g0, ivec2(q), 0).rgb : vec3(0), p, u_feel.x, u_feel.y);
  o = vec4(sortie(c, dz), 1);
}`;

/** Les braises que l'éteignoir fait jaillir, un petit carré chacune : les chercher à chaque pixel coûtait le prix de toutes les ombres. */
export const EMBERS = 34;
export const EMBER_VS = HEAD + /* glsl */ `
uniform vec3 u_snuff; flat out vec4 v_e; // position, taille, âge
void main() {
  float hit = u_snuff.x - .34, a = float(gl_InstanceID), r0 = hash(vec2(a, 3.7)), r1 = hash(vec2(a, 9.1)), r2 = hash(vec2(a, 15.3)), T = hit * 1.7, end = .35 + .70 * hash(vec2(a, 5.3)), t = T / end;
  float side = r0 < .5 ? -1. : 1.; vec2 e = vec2(side * (70. + 34. * r2 + (30. + 230. * r1) * (1. - exp(-T * 2.4)) * .42), 12. + 9. * r2 - (30. + 170. * r0 * r1 + 60. * r2) * T + 210. * T * T);
  e.y = min(e.y, 20. + 30. * r2); e.x += sin(T * 11. + a) * 2. * t; float sz = t > 1. ? 0. : r2 > .6 && t < .45 ? 2. : 1.;
  v_e = vec4(ceil(u_snuff.yz + e - .5), sz, t); gl_Position = vec4((v_e.xy + vec2(gl_VertexID & 1, gl_VertexID >> 1) * sz) / vec2(240., 135.) - 1., 0., 1.);
}`;
export const EMBER_FS = HEAD + FINISH + /* glsl */ `
uniform vec3 u_snuff; uniform ivec2 u_cam; flat in vec4 v_e; out vec4 o;
void main() {
  float t = v_e.w; ivec2 v = ivec2(gl_FragCoord.xy);
  o = vec4(finish(mix(mix(vec3(1., .94, .66), vec3(1., .46, .16), smoothstep(0., .35, t)), vec3(.40, .07, .16), smoothstep(.45, 1., t)) * (1. - t * t * .7), vec2(v) + .5, bayer(v + u_cam), u_snuff.x), 1);
}`;

export const BLIT_FS = HEAD + /* glsl */ `
uniform sampler2D u_src; uniform vec4 u_view; uniform float u_scale; uniform int u_exact; out vec4 o;
void main() {
  vec2 p = (gl_FragCoord.xy - u_view.xy) / u_scale; p.y = 270. - p.y; // seule passe où l'image se remet à l'endroit de l'écran
  if (u_exact == 1) { o = vec4(texelFetch(u_src, clamp(ivec2(floor(p)), ivec2(0), ivec2(479, 269)), 0).rgb, 1); return; }
  // facteur non entier : seul le pixel d'écran à cheval sur deux pixels du jeu est mélangé
  vec2 k = floor(p - .5), e = clamp((p - .5 - k - .5) * u_scale + .5, 0., 1.); o = vec4(texture(u_src, (k + .5 + e) / vec2(480., 270.)).rgb, 1);
}`;
