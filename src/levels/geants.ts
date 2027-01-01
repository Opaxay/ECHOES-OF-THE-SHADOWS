/**
 * CE QUE FAIT UN GÉANT À CLOCHE QUAND IL NOUS TROUVE. Trois gestes, écrits pour n'importe quelle salle : il vient, il soupçonne, il prend. Les images sont cuites par tools/chars/gardiens_prise.ts, les distances et les instants sont dans src/art/prise.ts.
 * Il ne marche, n'étend la main et n'abat sa cloche que là où aucun mur ne le sépare de nous (voie.ts) : il contourne, il change de côté, ou c'est nous qui reculons d'un pas ; s'il n'y a pas la place, il ne nous touche pas.
 */
import { AVALE, EFFLEURE } from '../art/prise';
import type { DrawSprite, Frame, Light, SfxId, Vec2 } from '../core/types';
import { enCourant } from '../world/foulees';
import { smooth } from '../world/geom';
import type { Script, Watcher, World } from './api';
import { eclairement } from './nuit';
import { pendant } from './seuil.echos';
import { chemin, CORPS, droite, libre, longueur, suivre } from './voie';

const PAS = 1 / 60, loin = (a: Vec2, b: Vec2) => Math.hypot(a.x - b.x, a.y - b.y);
/** tour : le détour qu'il accepte, px. gene : la place que prend un autre géant. nous : il ne nous marche pas dessus en venant. */
const K = { tour: 420, gene: 24, nous: 20 };
const son = (w: World, id: SfxId, at: Vec2, gain: number, rate = 1) => { w.audio.sfx(id, { x: at.x, y: at.y, gain, rate }); };

/** Où il se met pour nous atteindre : `s` 1 quand il est à l'ouest de nous et regarde vers l'est ; `la` ses pieds ; `nous` les nôtres ; `route` : par où il passe. */
export interface Place { s: 1 | -1; la: Vec2; nous: Vec2; route: Vec2[] }
/** À `dx` px de côté et `dy` px plus bas que nous : du côté où il a le moins de chemin à faire. `recul` : nous pouvons céder jusqu'à tant de px pour lui faire la place. null : aucun moyen de nous atteindre sans passer à travers quelque chose. */
export function place(w: World, v: Watcher, dx: number, dy: number, recul = 0): Place | null {
  const p = w.player.pos, autres = w.watchers.filter(o => o !== v), passe = Math.min(K.nous, loin(v.pos, p) - 3);
  const essai = (nous: Vec2, s: 1 | -1, detour = false): Place | null => {
    const la = { x: nous.x - s * dx, y: nous.y + dy }; if (!libre(w, la, CORPS.geant - 1) || !droite(w, la, nous) || autres.some(o => loin(o.pos, la) < K.gene)) return null;
    // il fait le tour de nous, il ne nous passe pas dessus
    const route = chemin(w, v.pos, la, CORPS.geant - 1, K.tour, passe > 6 ? [{ ...nous, r: passe }] : [], detour); return route && { s, la, nous, route };
  };
  for (let r = 0; r <= recul; r += 8) for (let i = 0; i < (r ? 16 : 1); i++) {
    const a = i * Math.PI / 8, nous = { x: p.x + Math.cos(a) * r, y: p.y + Math.sin(a) * r * .88 }; if (r && (!libre(w, nous, CORPS.heros) || !droite(w, p, nous, CORPS.heros) || autres.some(o => loin(o.pos, nous) < 16))) continue;
    const a1 = essai(nous, 1), a2 = essai(nous, -1); if (a1 && a2) return longueur(v.pos, a1.route) <= longueur(v.pos, a2.route) ? a1 : a2; if (a1 || a2) return a1 ?? a2;
    if (!r) { const l = essai(nous, v.pos.x <= p.x ? -1 : 1, true); if (l) return l; }
  }
  return null;
}
/** Peut-il seulement tendre la main vers nous ? Un mur entre lui et nous, et il ne nous a pas. */
export const atteint = (w: World, v: Watcher, at: Vec2 = w.player.pos) => droite(w, v.pos, at);

export const face = (p: World['player'], q: Vec2) => { const dx = q.x - p.pos.x, dy = q.y - p.pos.y; p.facing = Math.abs(dx) > Math.abs(dy) * .8 ? (dx > 0 ? 'e' : 'w') : dy > 0 ? 's' : 'n'; };
/** Coincés contre un meuble, nous reculons jusqu'à l'endroit où son geste a la place de se faire, puis nous nous tournons vers lui. Rend de quoi savoir si nous y sommes. */
export function ceder(w: World, v: Watcher, l: Place, allure: number): () => boolean {
  const p = w.player, de = { ...p.pos }, dx = l.nous.x - de.x, dy = l.nous.y - de.y, d = Math.hypot(dx, dy); if (d <= 1) return () => true; let la = false;
  w.run((function* (): Script { p.facing = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'e' : 'w') : dy > 0 ? 's' : 'n'; p.anim = 'walk'; yield* pendant(d / allure, k => { p.pos.x = de.x + dx * k; p.pos.y = de.y + dy * k; }); p.anim = null; face(p, v.pos); la = true; })()); return () => la;
}

/** Il marche jusque-là en contournant les murs, à `allure` px/s, et s'y arrête tourné vers `cap`. Sans chemin, il va aussi loin qu'il peut. */
export function* marcher(w: World, v: Watcher, la: Vec2, allure: number, cap?: number, route = chemin(w, v.pos, la, CORPS.geant - 1)): Script {
  v.state = 'script'; if (route && longueur(v.pos, route) > 4) { v.anim = enCourant(allure) ? 'charge' : 'walk'; yield* suivre(v, route, allure, c => { v.cap = c; }); }
  if (cap !== undefined) v.cap = cap;
}

/** Il vient se mettre à portée de main, `ecart` px à côté de nous : là où il se penche. Rend `true` s'il y est. */
export function* venir(w: World, v: Watcher, allure: number, ecart: number): Generator<number | (() => boolean), boolean, void> { const l = place(w, v, ecart, 2); if (l) yield* marcher(w, v, l.la, allure, l.s === 1 ? 0 : Math.PI, l.route); return !!l; }

// ───── les autres ─────
/** Un seul nous prend. À moins de `libre` px de nous ou de lui, les autres se retirent d'un ou deux pas, jusqu'à `loin`, à `allure` px/s ; puis ils écoutent. `delai` : chacun son temps pour comprendre, s. */
const RETRAIT = { libre: 40, loin: 58, allure: 66, delai: .12, max: 1.1, mur: 12 };
/** À lancer pendant qu'il nous prend, et à arrêter après : ceux qui s'éveillent ou arrivent entre-temps s'arrêtent à leur tour. */
export function* retirer(w: World, v: Watcher, tient: Vec2): Script {
  const p = { ...w.player.pos }, pris: Vec2[] = [tient], passe = (q: Vec2) => pris.every(o => loin(o, q) >= RETRAIT.libre) && libre(w, q, RETRAIT.mur);
  for (;;) {
    for (const o of w.watchers.filter(q => q !== v && q.state !== 'dort' && q.state !== 'script').sort((a, b) => loin(a.pos, p) - loin(b.pos, p))) {
      let but = { ...o.pos }; if (loin(but, p) < RETRAIT.libre || !passe(but)) { let d = 1e9; for (let a = 0; a < 16; a++) { const q = { x: p.x + Math.cos(a * Math.PI / 8) * RETRAIT.loin, y: p.y + Math.sin(a * Math.PI / 8) * RETRAIT.loin }; if (passe(q) && loin(q, o.pos) < d && droite(w, o.pos, q)) { d = loin(q, o.pos); but = q; } } }
      const va = loin(but, o.pos) > 3; o.state = 'script'; o.cap = Math.atan2(p.y - o.pos.y, p.x - o.pos.x); o.anim = 'listen'; o.animTime = 0; if (va) w.run(ecouler(o, but, p, (pris.length - 1) * RETRAIT.delai)); pris.push(but);
    }
    yield 0;
  }
}
function* ecouler(o: Watcher, but: Vec2, p: Vec2, delai: number): Script {
  const pas = RETRAIT.allure * PAS; yield delai; o.cap = undefined; for (let t = 0; t < RETRAIT.max && o.state === 'script' && loin(but, o.pos) > pas; t += PAS) { o.anim = 'walk'; const d = loin(but, o.pos); o.pos.x += (but.x - o.pos.x) * pas / d; o.pos.y += (but.y - o.pos.y) * pas / d; yield 0; }
  if (o.state === 'script') { o.cap = Math.atan2(p.y - o.pos.y, p.x - o.pos.x); o.anim = 'listen'; o.animTime = 0; }
}

// ───── le soupçon ─────
/** Où sa main tient la petite cloche à découvert, tournée vers nous ou de dos : là où elle est peinte (clips `idle_b_s` et `idle_b_n`). C'est sa main droite : elle n'est du côté du géant que dans l'une de ces deux vues. */
const MAIN = { s: { x: 9, z: 0 }, n: { x: 10, z: -1 } } as const;
/** Cette cloche-là, pixel pour pixel, sans la main : on passe de l'une à l'autre sans que rien ne change. Un chiffre par ton de bronze, de z 16 à z 2. */
const PEINTE = ['.....000.....', '....02220....', '...0220220...', '...0201022...', '...0222222...', '...0333321...', '..024443210..', '..024543210..', '..024543110..', '.01245332110.', '.01355432210.', '.033444332110', '.044433222210', '..004444400..', '....00000....'], TONS = [[28, 20, 32], [68, 40, 58], [116, 72, 50], [160, 110, 60], [204, 158, 86], [248, 224, 156]] as const, pendues = new Map<number, Frame>();
/** `bat` : elle se balance au bout de son anse, px. Ancre : à l'aplomb de l'anse, 0 px du sol quand la main la tient. */
function pendue(bat: number): Frame {
  const vu = pendues.get(bat); if (vu) return vu; const w = 21, h = 17, px = () => ({ w, h, data: new Uint8ClampedArray(w * h * 4) }), s = { albedo: px(), geo: px(), mat: px() };
  PEINTE.forEach((l, r) => { const z = 16 - r, dx = Math.round(bat * (1 - z / 16)); [...l].forEach((c, i) => { if (c === '.') return; const t = +c, x = i - 6, k = ((16 - z) * w + 10 + x + dx) * 4; s.albedo.data.set([...TONS[t]!, 255], k); s.geo.data.set([128 + Math.max(-1, Math.min(1, x / 5)) * 120, z > 10 ? 240 : z < 5 ? 200 : 164, z + 1, 255], k); s.mat.data.set([0, t ? 128 : 0, 0, 255], k); }); });
  const f = { surface: s, ax: 10, ay: 16 }; pendues.set(bat, f); return f;
}
/** La petite cloche sous la cape : elle dépasse de son côté à lui, et c'est elle qu'il touche. Elle sort de dessous l'étoffe, et y rentre ; elle ne surgit pas. À découvert, c'est celle qu'il a dans la main : il se tourne, elle est du bon côté. */
class Dessous {
  private s: DrawSprite; private sort = 0; /** à découvert : 0 à sa main .. 1 là où le doigt l'attend */ private tend = 0; private frappe = -1; private readonly at: Vec2;
  constructor(private w: World, private cote: 1 | -1) { const e = w.room.clarte ?? 1; this.at = { ...w.player.pos }; this.s = { frame: pendue(0), x: 0, y: 0, z: 0, alpha: 0, tint: [e, e, e], mute: true }; this.poser(); w.extraSprites.push(this.s); }
  private poser() { const c = EFFLEURE.cloche, haut = c.z - 2, p = this.w.player, nue = !!p.montree, k = smooth(nue ? this.tend : this.sort), M = nue ? MAIN[this.cote === 1 ? 's' : 'n'] : { x: 3, z: 3 }; this.s.x = this.at.x - this.cote * Math.round(M.x + (c.x - M.x) * k); this.s.y = this.at.y + (nue ? 0 : c.y); this.s.z = Math.round(M.z + (haut - M.z) * k); }
  private get cape() { const p = this.w.player; return p.veiled || /^(veil|cape_)/.test(p.anim ?? ''); }
  touche() { this.frappe = 0; }
  update(vue: boolean) {
    const p = this.w.player, cape = this.cape; if (cape) p.montree = false; else if (vue && p.frozen) { p.facing = this.cote === 1 ? 's' : 'n'; if (this.sort >= 1) p.montree = true; }
    this.sort = Math.max(0, Math.min(1, this.sort + (vue ? PAS : -PAS) / .3)); if (p.montree) this.tend = Math.max(0, Math.min(1, this.tend + (vue ? PAS : -PAS) / .4)); this.poser(); this.s.alpha = cape || p.montree ? 1 : 0; if (this.frappe < 0) return;
    // le doigt la pousse vers nous, elle revient, et finit de se balancer toute seule
    const u = this.frappe += PAS; this.s.frame = pendue(Math.round(this.cote * 2.6 * Math.exp(-1.7 * u) * Math.sin(13 * u + .5)));
  }
  private range() { this.w.player.montree = false; this.w.extraSprites = this.w.extraSprites.filter(o => o !== this.s); }
  /** Interrompu en plein geste, il baisse la main : elle ne saute pas du doigt à sa place. */
  retirer() { if (!this.w.player.montree || this.tend <= 0) { this.range(); return; } const d = this; this.w.run((function* (): Script { while (d.tend > 0 && d.w.player.montree && d.w.player.hasHelmet) { d.update(false); d.update(false); yield 0; } d.range(); })()); }
}
/**
 * Sa main se tend dans le noir : sans rien, elle se perd sur la dalle. Un reste de ciel tombe sur elle, entre lui et nous, du côté de la caméra : la paume, les doigts et la petite cloche se détachent, la salle reste grise.
 * `dx` : de nous vers lui ; `r` : à peine plus large que le geste ; `monte` : le temps de s'y faire, s ; `assez` : là où il y a déjà tant de lumière, elle ne sert à rien.
 */
const LUEUR = { dx: 26, dy: 20, z: 62, r: 92, force: 1.25, color: [.62, .76, 1] as [number, number, number], monte: .7, tombe: .5, assez: .55 };
export class Lueur {
  private readonly l: Light; private k = 0; private readonly noir: number; private readonly large: number;
  constructor(private w: World, cote: 1 | -1, nous: Vec2, /** plus large et plus franche, quand le geste est grand */ k = 1, /** ce qu'elle donne même près d'une fenêtre, 0..1 */ moins = 0) {
    const L = LUEUR; this.large = k; this.noir = Math.max(moins, k > 1 ? .36 : 0, 1 - eclairement(nous, w.lights.filter(l => l.id !== 'oeil')) / L.assez);
    this.l = { id: 'soupcon', pos: { x: nous.x - cote * L.dx, y: nous.y + L.dy, z: L.z }, radius: L.r * k, color: L.color, intensity: 0, flicker: 0, castsShadow: false, lointaine: true, ...(k > 1 && { vive: true }) }; w.lights.push(this.l);
  }
  update(vue: boolean) { this.k = Math.max(0, Math.min(1, this.k + (vue ? PAS * this.large / LUEUR.monte : -PAS / LUEUR.tombe))); this.l.intensity = LUEUR.force * this.large * this.noir * smooth(this.k); return this.k; }
  /** Quoi qui l'interrompe, elle s'éteint, elle ne claque pas. */
  retirer() { const { w, l } = this, u = () => this.update(false); w.run((function* (): Script { try { while (u() > 0) yield 0; } finally { w.lights = w.lights.filter(q => q !== l); } })()); }
}
/**
 * LE SOUPÇON. Il vient à nos côtés, se penche, et son doigt touche la petite cloche : une note claire, elle se balance. Il se fige, descend sa propre cloche comme une oreille, attend, et retire sa main.
 * `perdu` : lu à chaque pas jusqu'à ce qu'il retire sa main ; vrai, on s'est trahi. `calme` : il vient sans hâte, la première fois. Rend `true` si l'on s'est trahi : la suite est à `avaler`, qui part de là où il en est.
 */
export function* effleurer(w: World, v: Watcher, perdu: () => boolean, allure = 80, /** comment il vient */ aller: typeof marcher = marcher, /** de combien nous pouvons céder pour qu'il ait la place de tendre le bras, px */ recul = 0): Generator<number | (() => boolean), boolean, void> {
  const p = w.player, sans = p.hasHelmet && !p.helmet ? 0 : EFFLEURE.cloche.x - 5, l = place(w, v, EFFLEURE.ecart - sans, EFFLEURE.y, recul); v.state = 'script';
  // nulle part où se mettre : il écoute de là où il est, et n'étend pas la main
  if (!l) { v.cap = Math.atan2(p.pos.y - v.pos.y, p.pos.x - v.pos.x); v.anim = 'listen'; v.animTime = 0; for (let t = 0; t < EFFLEURE.retire; t += PAS) { if (perdu()) return true; yield 0; } return false; }
  const E = EFFLEURE, d = sans ? null : new Dessous(w, l.s), lueur = new Lueur(w, l.s, l.nous), la = ceder(w, v, l, 70);
  try {
    const va = aller(w, v, l.la, allure, l.s === 1 ? 0 : Math.PI, l.route); for (let n = va.next(); !n.done; n = va.next()) { if (perdu()) return true; const pres = loin(v.pos, l.la) < 60; d?.update(pres); lueur.update(pres); yield n.value; }
    while (!la()) { if (v.anim !== 'idle') { v.anim = 'idle'; v.animTime = 0; } yield 0; }
    v.anim = 'effleure'; v.animTime = 0; let t = 0; const passe = (s: number) => t < s && v.animTime >= s;
    while (v.animTime < E.fin && v.state === 'script') {
      if (v.animTime < E.retire && perdu()) return true; d?.update(v.animTime < E.retire + .5); lueur.update(v.animTime < E.retire + .5);
      if (passe(E.penche)) son(w, 'breath_giant', v.pos, .7);
      if (passe(E.contact)) { const c = { x: p.pos.x - l.s * E.cloche.x, y: p.pos.y }; d?.touche(); if (p.hasHelmet) { son(w, 'bell', c, .3, 1.6); w.ping({ ...c, z: p.helmet ? 34 : E.cloche.z + 4 }, .35); } else son(w, 'touch', c, .5); }
      if (passe(2.3)) son(w, 'breath_giant', v.pos, .9); t = v.animTime; yield 0;
    }
    return false;
  } finally { d?.retirer(); lueur.retirer(); }
}

// ───── la prise ─────
/** Ce qu'on entend quand une grande cloche se pose sur nous sans nous faire de mal : le bronze passe devant les oreilles et se cale, l'étoffe, puis deux coups de coeur dans le métal. */
function couvrir(w: World, at: Vec2) { son(w, 'helm_on', at, 1.1, .62); son(w, 'step_cloth', at, .7, .7); w.run((function* (): Script { yield .5; son(w, 'coeur_bronze', at, .55, .85); yield .85; son(w, 'coeur_bronze', at, .4, .82); })()); }
/** ruee : l'allure du dernier élan, px/s ; elan : le temps minimum de son pas, s. reprend : où commence le geste quand on l'a déjà vu, s. noir : combien il appuie encore avant le noir, s. ferme : le noir tombe en tant de s. recule : de combien nous pouvons céder pour qu'il ait la place, px. */
const P = { ruee: 175, elan: .26, reprend: 4 / 20, noir: [.42, .1], ferme: [.3, .22], recule: 96, avance: .3 } as const;
/**
 * LA PRISE. Il se jette sur nous, se redresse, s'arrache sa grande cloche des épaules, l'abat : elle nous couvre jusqu'aux genoux ; il se hisse, et se laisse tomber dessus de tout son poids. Rend la main dans le noir complet.
 * `emmene` : il ne nous tue pas, il nous emporte. La cloche descend sur nous, il la tient à deux mains, et tout s'assourdit : ni poids, ni écrasement, ni leur bruit.
 * Ensuite, une seule ligne : `w.recommencer()` ; ou, si l'histoire continue, ce que le lieu veut montrer d'autre. `vite` : on a déjà vu ça. Le héros doit être figé par le lieu avant l'appel.
 */
export function* avaler(w: World, v: Watcher, vite = false, emmene = false): Script {
  const p = w.player, i = vite ? 1 : 0; p.frozen = true; p.vel.x = p.vel.y = 0; p.helmet = false; p.animSpeed = 1; p.anim = null; const l = place(w, v, AVALE.x, -AVALE.y, P.recule); v.state = 'script';
  const vers = () => { face(p, v.pos); };
  if (!l) { // coincé là où sa cloche ne passe pas : on ne le voit pas nous prendre à travers un mur, on ne voit plus rien
    vers(); if (emmene) couvrir(w, p.pos); else w.audio.sfx('capture_ecrase', { delay: P.avance }); yield* w.fade(1, P.avance); w.camera.focus = null; yield .5; return;
  }
  const calme = w.run(retirer(w, v, l.la)), d = longueur(v.pos, l.route);
  // nous cédons d'un pas ou deux, dos à lui ; puis on se retourne, trop tard
  const la = ceder(w, v, l, 95); if (la()) vers();
  v.anim = 'charge'; yield* suivre(v, l.route, Math.min(P.ruee, d / P.elan), c => { v.cap = c; }); yield la; vers();
  v.pos = { x: p.pos.x - l.s * AVALE.x, y: p.pos.y - AVALE.y }; v.cap = l.s === 1 ? 0 : Math.PI; v.facing = l.s; v.anim = 'avale'; v.animTime = vite ? P.reprend : 0; p.facing = l.s === 1 ? 'w' : 'e'; son(w, 'breath_giant', v.pos, .9);
  // quoi qu'on demande d'autre à ce géant pendant ce temps, il finit son geste : sans cela on resterait figé
  let u = v.animTime; const jusqua = (s: number) => () => { if (v.anim !== 'avale' || v.state !== 'script') { v.state = 'script'; v.anim = 'avale'; v.animTime = u; } u = v.animTime; return u >= s; };
  if (emmene) {
    yield jusqua(AVALE.empoigne + .1); p.anim = 'look_up'; yield jusqua(AVALE.avale - .12); couvrir(w, p.pos); yield jusqua(AVALE.avale); w.input.rumble(.3, .15, 220); w.burst('dust', { x: p.pos.x, y: p.pos.y + 6, z: 2 }, 5);
    // il reste penché sur nous, sa cloche entre les mains : elle finit de se poser, et le noir vient d'en dessous
    const tient = w.run((function* (): Script { let t = 0; for (;;) { v.state = 'script'; v.anim = 'avale'; v.animTime = AVALE.avale + .06 * (1 - Math.cos(Math.min(t, 1) * Math.PI)); t += PAS; yield 0; } })());
    yield .55; yield* w.fade(1, .8); tient(); calme(); v.anim = 'idle'; w.camera.focus = null; p.anim = null; yield .5; return;
  }
  yield jusqua(AVALE.empoigne + .1); p.anim = 'look_up'; yield jusqua(AVALE.avale - .01); p.hasHelmet = false; /* elle est dessous, avec lui */ yield jusqua(AVALE.ecrase - P.avance); w.audio.sfx('capture_ecrase', { delay: P.avance }); // le vide se fait pendant qu'elle est en l'air, le choc tombe avec elle
  yield jusqua(AVALE.ecrase); p.visible = false; w.input.rumble(1, 1, 520); for (const c of [-1, 0, 1]) w.burst('dust', { x: p.pos.x + c * 17, y: p.pos.y + 6 - 5 * Math.abs(c), z: 2 }, c ? 7 : 5);
  yield jusqua(AVALE.mange + P.noir[i]!); yield* w.fade(1, P.ferme[i]!); calme(); v.anim = 'idle'; w.camera.focus = null; p.visible = true; p.anim = null; yield vite ? .25 : .6;
}
