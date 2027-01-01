/**
 * ON NE CONTINUE PAS SANS LA LAMPE. Une seule règle, la même partout : un passage vers la suite demande `w.retient('n')` au moment où le héros va le prendre.
 * Elle est dans sa main : rien, il passe. Posée quelque part : il s'arrête au seuil, se retourne vers elle, et là-bas sa flamme monte un instant. Dans la barre, sa case bat (src/ui/rapide.ts).
 * Il n'est jamais ramené en arrière : il reste où il est, et la main nous est rendue aussitôt.
 *
 * Les lieux qui ne le demandent pas, parce que l'histoire l'a prise ou l'a donnée : dortoir, fonderie, lampes et sa ruelle, la fin de l'arche, la fenêtre, fond, frise, rond.
 * Les toits et la cour ont mieux : le corbeau la lui rapporte (src/levels/oubli.corbeau.ts), et il ne passe qu'une fois qu'elle est dans sa main.
 */
import { VIEW_H, VIEW_W, type Light, type Vec2 } from '../core/types';
import type { Player, Script } from '../levels/api';
import type { GameWorld } from './index';

type Sens = Player['facing'];
const PAS = 1 / 60;
/** s : avant de se tourner ; le temps qu'a l'image pour aller la trouver ; la flamme haute ; ce qui reste quand on vient de le voir ; et au bout de combien de temps on le revoit en entier. */
const T = { arret: .22, aller: 1.5, flamme: 1, bref: .45, oubli: 14, insiste: 2.2 };
/** Elle et lui tiennent dans la même image, px. Et ce qu'il faut autour d'elle pour qu'on la voie. */
const ENSEMBLE = { x: VIEW_W - 90, y: VIEW_H - 90 }, MARGE = 34;
const VERS: Record<Sens, Vec2> = { n: { x: 0, y: -1 }, s: { x: 0, y: 1 }, e: { x: 1, y: 0 }, w: { x: -1, y: 0 } };

export class Seuils {
  /** ce que l'image regarde pendant ce temps, avant ce que le lieu demande */ vise: Vec2 | null = null;
  /** le bord qu'il ne passe pas ; `tic` : le dernier pas où il l'a demandé */
  private bord: Vec2 | null = null; private tic = -9; private fin = -99; private plein = -99; private enCours = false;
  constructor(private readonly w: GameWorld) {}
  clear() { this.vise = this.bord = null; this.tic = -9; this.fin = this.plein = -99; this.enCours = false; }

  /** Il va sortir par là. Vrai : il ne passe pas, elle n'est pas dans sa main. */
  retient(sens: Sens = 'n'): boolean {
    const w = this.w, p = w.player, l = w.lantern; if (l.carried) return false;
    const neuf = !this.bord || w.tick - this.tic > 12, v = VERS[sens]; this.tic = w.tick;
    if (neuf) this.bord = { ...p.pos };
    else { const b = this.bord!, loin = (p.pos.x - b.x) * v.x + (p.pos.y - b.y) * v.y; if (loin > 0) { p.pos.x -= v.x * loin; p.pos.y -= v.y * loin; } } // il s'arrête là ; rien ne le repousse
    const pousse = w.input.move.x * v.x + w.input.move.y * v.y > .3;
    if (!this.enCours && !p.frozen && !w.inEcho && !w.inSnuff && (neuf ? w.time - this.fin > .5 : pousse && w.time - this.fin > T.insiste)) w.run(this.scene(sens));
    return true;
  }
  private *scene(sens: Sens): Script {
    const w = this.w, p = w.player; this.enCours = true;
    try {
      // quelqu'un le charge : il ne s'arrête pas pour la regarder, mais elle l'appelle
      if (w.watchers.some(v => v.state === 'charge')) { this.appeler(); yield .3; return; }
      p.frozen = true; p.vel.x = p.vel.y = 0; p.facing = sens; const entier = w.time - this.plein > T.oubli; if (entier) yield T.arret;
      if (!w.inSnuff) yield* this.rappeler(entier); if (entier) this.plein = w.time;
    } finally { this.enCours = false; this.vise = null; this.fin = w.time; this.tic = w.tick; /* il poussait encore : c'est la même fois */ if (!w.inSnuff && !w.leaving) p.frozen = false; }
  }
  /** Il se retourne vers elle, l'image va la trouver, et sa flamme monte. Un lieu qui a sa propre façon de retenir le héros peut s'en servir au milieu de la sienne. */
  *rappeler(entier = true): Script {
    const w = this.w, p = w.player, l = w.lantern; if (l.carried) return; const d = { x: l.pos.x - p.pos.x, y: l.pos.y - p.pos.y };
    p.anim = null; p.facing = Math.abs(d.x) > Math.abs(d.y) * .8 ? (d.x > 0 ? 'e' : 'w') : d.y > 0 ? 's' : 'n'; if (!entier) { this.appeler(); yield T.bref; return; }
    const vue = { x: l.pos.x, y: l.pos.y - l.pos.z * .8 - 12 }, moi = { x: p.pos.x, y: p.pos.y - p.z * .8 - 20 }, tient = Math.abs(d.x) < ENSEMBLE.x && Math.abs(vue.y - moi.y) < ENSEMBLE.y;
    try {
      this.vise = tient ? { x: (vue.x + moi.x) / 2, y: (vue.y + moi.y) / 2 } : vue; const c = w.camera; yield .3;
      let t = 0; yield () => (t += PAS) > T.aller || Math.hypot(c.pos.x - c.prev.x, c.pos.y - c.prev.y) < .12 /* elle est arrivée, ou au bord du lieu */ || (vue.x > c.pos.x + MARGE && vue.x < c.pos.x + VIEW_W - MARGE && vue.y > c.pos.y + MARGE && vue.y < c.pos.y + VIEW_H - MARGE);
      this.appeler(); yield T.flamme;
    } finally { this.vise = null; }
  }
  /** Sa flamme se redresse, et la pierre autour s'éclaire un instant. Éteinte, ce n'est que son verre, dans la nuit. */
  private appeler() {
    const w = this.w, l = w.lantern; w.rappel++; w.sfx('lantern_swing', l.pos, { gain: .8, rate: 1.1 }); if (l.lit) { w.sfx('lantern_light', l.pos, { gain: .4, rate: 1.25 }); w.burst('ember', w.lamp.at, 6); }
    const q: Light = { id: 'appel', pos: { x: l.pos.x, y: l.pos.y + 4, z: l.pos.z + 14 }, radius: 82, color: l.lit ? [1, .8, .46] : [.6, .72, 1], intensity: 0, flicker: 0, castsShadow: false }; w.lights.push(q);
    w.run((function* (): Script { try { for (let t = 0; t < 1 && !l.carried; t += PAS / 1.1) { const k = Math.sin(Math.PI * Math.min(1, t)) ** 1.5; q.intensity = 1.35 * k; if (l.lit) w.lamp.power = Math.max(w.lamp.power, 1 + .6 * k); yield 0; } /* elle monte et redescend : jamais d'un coup */ } finally { w.lights = w.lights.filter(o => o !== q); } })());
  }
}
