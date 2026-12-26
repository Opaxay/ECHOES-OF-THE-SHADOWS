/**
 * LA CAPE DEVANT DES AVEUGLES. Une seule règle, au dortoir comme à la forge : voilé ET immobile, on n'est plus là.
 * Celui qui nous cherche vient tout près, se penche, tâte le vide devant nous, et rentre : tant qu'il ne trouve rien, il ne nous touche pas. Un pas, ou la cape lâchée sous sa main, et il nous tient.
 * Voilé en marchant, on n'est que discret : le pas pèse trois fois moins, partout pareil (PAS dans dortoir.dormeurs.ts, `step` dans src/world/player.ts).
 */
import type { SfxId, Vec2 } from '../core/types';
import { inPoly, nearestOnPoly } from '../world/geom';
import type { Script, Watcher, World } from './api';
import { pendant } from './seuil.echos';

const PAS = 1 / 60, /** près du but, il ralentit d'autant (K.grope, src/world/watcher.ts) */ TATE = .8;
/** bras : jusqu'où il étend la main quand il se penche (`penche_ecoute`), px. frole : d'où il se penche quand il ne trouvera rien, sa main s'arrête avant nous. pres : d'où il sent qu'il y a peut-être quelqu'un. ecoute : combien de temps il reste au-dessus de nous, s. bouge : au-delà on n'est plus immobile, px/s. */
export const CAPE = { bras: 42, frole: 60, pres: 62, ecoute: 2.7, bouge: 14 } as const;
const loin = (a: Vec2, b: Vec2) => Math.hypot(a.x - b.x, a.y - b.y);

/** Il vient se mettre à portée de main (ou à `ecart` px), du côté où il est déjà. */
export function* venir(w: World, v: Watcher, at: Vec2, allure = 80, ecart: number = CAPE.bras): Script {
  const cote = at.x < v.pos.x ? 1 : -1, de = { ...v.pos }, but = { x: at.x + cote * ecart, y: at.y + 2 }, d = loin(de, but); v.state = 'script'; v.cap = cote === 1 ? Math.PI : 0;
  if (d > 4) { v.anim = 'walk'; w.audio.sfx('watcher_step', { ...but, gain: .8 }); yield* pendant(Math.max(.25, d / allure), k => { v.pos.x = de.x + (but.x - de.x) * k; v.pos.y = de.y + (but.y - de.y) * k; }); }
}

/** Un seul nous prend. À moins de `libre` px de nous ou de lui, les autres se retirent d'un ou deux pas, jusqu'à `loin`, à `allure` px/s ; puis ils écoutent. `delai` : chacun son temps pour comprendre, s. */
const RETRAIT = { libre: 40, loin: 58, allure: 66, delai: .12, max: 1.1, mur: 12 };
function* retirer(w: World, v: Watcher, tient: Vec2): Script {
  const p = { ...w.player.pos }, pris: Vec2[] = [tient], polys = w.room.solids, passe = (q: Vec2) => pris.every(o => loin(o, q) >= RETRAIT.libre) && polys.every(s => !inPoly(s, q.x, q.y) && nearestOnPoly(s, q.x, q.y).d > RETRAIT.mur);
  // ceux qui s'éveillent ou arrivent pendant qu'il nous prend s'arrêtent à leur tour
  for (;;) {
    for (const o of w.watchers.filter(q => q !== v && q.state !== 'dort' && q.state !== 'script').sort((a, b) => loin(a.pos, p) - loin(b.pos, p))) {
      let but = { ...o.pos }; if (loin(but, p) < RETRAIT.libre || !passe(but)) { let d = 1e9; for (let a = 0; a < 16; a++) { const q = { x: p.x + Math.cos(a * Math.PI / 8) * RETRAIT.loin, y: p.y + Math.sin(a * Math.PI / 8) * RETRAIT.loin }; if (passe(q) && loin(q, o.pos) < d) { d = loin(q, o.pos); but = q; } } }
      const va = loin(but, o.pos) > 3; o.state = 'script'; o.cap = Math.atan2(p.y - o.pos.y, p.x - o.pos.x); o.anim = 'listen'; o.animTime = 0; if (va) w.run(ecouler(o, but, p, (pris.length - 1) * RETRAIT.delai)); pris.push(but);
    }
    yield 0;
  }
}
function* ecouler(o: Watcher, but: Vec2, p: Vec2, delai: number): Script {
  const pas = RETRAIT.allure * PAS; yield delai; o.cap = undefined; for (let t = 0; t < RETRAIT.max && o.state === 'script' && loin(but, o.pos) > pas; t += PAS) { o.anim = 'walk'; const d = loin(but, o.pos); o.pos.x += (but.x - o.pos.x) * pas / d; o.pos.y += (but.y - o.pos.y) * pas / d; yield 0; }
  if (o.state === 'script') { o.cap = Math.atan2(p.y - o.pos.y, p.x - o.pos.x); o.anim = 'listen'; o.animTime = 0; }
}

/** Où est sa main quand il se penche, px devant lui : de dos à nous ou de face, il ne la tend pas pareil. */
const MAIN = { gauche: 44, droite: 38 };
/**
 * Il nous emporte. Rien de brutal : il vient, il se penche, sa main se referme sur le capuchon, et nos pieds quittent le sol. Rend la main dans le noir, quand ses pas se sont éloignés ; au lieu de poser le héros ailleurs.
 * `vite` : on a déjà vu ça.
 */
export function* emporter(w: World, v: Watcher, vite = false): Script {
  const p = w.player, cote = p.pos.x < v.pos.x ? 1 : -1, son = (id: SfxId, at: Vec2, gain: number) => { w.audio.sfx(id, { x: at.x, y: at.y, gain }); }; p.vel.x = p.vel.y = 0; p.facing = cote === 1 ? 'e' : 'w';
  const calme = w.run(retirer(w, v, { x: p.pos.x + cote * CAPE.bras, y: p.pos.y + 2 })); yield* venir(w, v, { ...p.pos }); v.anim = 'penche_ecoute'; v.animTime = 0; son('breath_giant', v.pos, .9);
  if (vite) yield* pendant(.6, k => { v.animTime = 1.2 * k; }); else yield 1.4;
  // il ne pend pas à côté de sa main, mais dessous
  const x = p.pos.x, main = v.pos.x - (cote === 1 ? MAIN.gauche : -MAIN.droite); p.anim = 'fall'; son('cape', p.pos, 1);
  const leve = w.run(pendant(vite ? .5 : .9, k => { const u = k * k * (3 - 2 * k); p.z = 10 * u; p.pos.x = x + (main - x) * u; }));
  yield vite ? .25 : .6; w.run(w.fade(1, vite ? .4 : .7)); yield vite ? .5 : .95; leve();
  for (let i = 0; i < (vite ? 1 : 3); i++) { w.audio.sfx('watcher_step', { gain: .55 - i * .12, rate: .9 }); yield vite ? .3 : .52; }
  calme();
}

export class Cape {
  private sur: Watcher | null = null; /** ceux qui se tiennent devant nous, la main tendue : le chemin qu'ils auraient encore, px, et leur allure */ private retenus = new Map<Watcher, { reste: number; allure: number }>();
  /** `pris` : sa main s'est refermée. `rentre` : il n'a rien trouvé. */
  constructor(private w: World, private o: { pris(v: Watcher): void; rentre(v: Watcher): void }) {}
  /** Voilé, sans un geste : pour eux, personne. */
  get tient() { const p = this.w.player; return p.veiled && Math.hypot(p.vel.x, p.vel.y) < CAPE.bouge; }
  /** Ce que l'image en montre, y compris la première fois. */
  get fondu() { return this.tient || this.w.player.anim === 'veiled'; }
  private son(id: SfxId, at: Vec2, gain: number) { this.w.audio.sfx(id, { x: at.x, y: at.y, gain }); }

  /** À chaque pas du lieu, avec ceux qui sont debout. Celui qui cherche vient voir ; celui dont la ronde passe sur nous s'arrête aussi. Un seul se penche, les autres le laissent faire et rentrent. */
  update(geants: readonly Watcher[]) {
    this.retenir(geants);
    if (!this.tient || this.w.inEcho) return;
    for (const v of geants) { const d = loin(v.pos, this.w.player.pos); if (d > CAPE.pres || (v.state !== 'cherche' && v.state !== 'ronde')) continue; if (this.sur) v.state = 'retour'; else { this.sur = v; this.w.run(this.pencher(v)); } }
  }
  /**
   * Sans un geste mais à découvert, là où il a entendu : il allait nous marcher dessus. Il s'arrête à longueur de bras, et ne nous prend qu'à l'instant où il nous aurait touchés :
   * une heure qui sonne entre-temps nous sauve comme avant. Bouger ne sauve que s'il lui restait du chemin (`touche`, dans src/world/watcher.ts).
   */
  private retenir(geants: readonly Watcher[]) {
    const w = this.w, p = w.player, d = (v: Watcher) => loin(v.pos, p.pos), calme = !this.tient && !p.frozen && !w.inEcho && p.z < 30, bouge = Math.hypot(p.vel.x, p.vel.y) >= CAPE.bouge;
    for (const [v, r] of this.retenus) {
      r.reste -= r.allure * TATE * PAS; const pris = calme && v.state === 'cherche' && r.reste <= (bouge ? 26 : 8), fini = pris || bouge || !calme || v.state !== 'cherche';
      if (fini) { this.retenus.delete(v); if (!v.speed) v.speed = r.allure; } if (pris) return this.o.pris(v);
    }
    if (calme && !bouge) for (const v of geants) if (v.state === 'cherche' && v.speed && v.target && loin(v.target, p.pos) < 8 && d(v) <= CAPE.bras + 12 /* son élan */) { this.retenus.set(v, { reste: d(v), allure: v.speed }); v.speed = 0; }
  }
  private *pencher(v: Watcher): Script {
    const trouve = yield* this.examiner(v); if (v.state !== 'script') return; // une autre scène l'a repris
    if (trouve) { v.state = 'cherche'; this.o.pris(v); } else this.o.rentre(v);
  }
  /** Il se penche sur nous. Rend `true` si l'on a bougé sous sa main. */
  *examiner(v: Watcher): Generator<number | (() => boolean), boolean, void> {
    const w = this.w; let perdu = false; const tenu = () => { perdu ||= !this.tient; return perdu; }; this.sur = v;
    try {
      const vient = venir(w, v, { ...w.player.pos }, 80, CAPE.frole); for (let n = vient.next(); !n.done && !tenu(); n = vient.next()) yield n.value;
      if (!perdu) { v.anim = 'penche_ecoute'; v.animTime = 0; this.son('breath_giant', v.pos, .8); for (let t = 0; t < CAPE.ecoute && !tenu(); t += PAS) yield 0; }
    } finally { this.sur = null; }
    if (!perdu && v.state === 'script') { v.anim = 'idle'; yield .9; } return perdu;
  }
  /**
   * La première fois, c'est lui qui la tire sur lui, d'instinct : on voit ce qu'elle fait avant d'en avoir besoin. Le lieu tient le héros, et le rend après.
   * Il ne la lâche qu'une fois le géant rendormi : ça aussi, on le voit.
   */
  *montrer(v: Watcher): Script {
    const w = this.w, p = w.player; this.sur = v; v.state = 'script'; v.anim = 'remue'; v.animTime = 0; yield .5; this.son('watcher_toll', v.pos, .5); yield .92; // sa main est redescendue
    p.facing = Math.abs(v.pos.x - p.pos.x) > 12 ? (v.pos.x > p.pos.x ? 'e' : 'w') : v.pos.y > p.pos.y ? 's' : 'n'; w.audio.hush?.({ depth: .85, fade: .8, keep: ['breath_giant', 'cape', 'watcher_step', 'watcher_toll', 'hour'] });
    try {
      const vient = venir(w, v, { ...p.pos }, 58, CAPE.frole); let t = 0; for (let n = vient.next(); !n.done; n = vient.next()) { if (t < .3 && (t += PAS) >= .3) { p.anim = 'veiled'; this.son('cape', p.pos, 1); } yield n.value; }
      p.anim = 'veiled'; v.anim = 'penche_ecoute'; v.animTime = 0; yield 1.2; this.son('breath_giant', v.pos, .9); yield CAPE.ecoute - .7; v.anim = 'idle'; yield .6; this.o.rentre(v); t = 0; yield () => v.state === 'dort' || (t += PAS) > 4;
    } finally { p.anim = null; this.sur = null; w.audio.hush?.(null, 1.2); }
  }
}
