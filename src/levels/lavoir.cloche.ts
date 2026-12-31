/**
 * LA CLOCHE DU LAVOIR. On montre la cloche à ceux qui tiennent la chaîne ; ils la lâchent, et la grille s'ouvre. On voit pourquoi ils lâchent : dans l'ombre de la cloche, ils voient celui qui la porte. Et on voit qu'ils vivent.
 * D'abord la chaîne leur file d'un cran entre les doigts, la grille se soulève d'une main, et ce peu de jour les montre, tournés vers la cloche. Elle reste sur le mur tant qu'ils en ont peur.
 */
import type { Light, Puppet, Rect, SfxId } from '../core/types';
import { PUPPET_ANIMS, setAnim } from '../puppets/index';
import { smooth } from '../world/geom';
import type { Script, World } from './api';

const STEP = 1 / 60;
/** `vif` : le geste part d'un coup, sans se fondre dans le précédent */
const act = (p: Puppet, anim: string, from = 0, vif = false) => { if (p.anim !== anim) setAnim(p, anim, { depuis: from, ...(vif && { fondu: .1 }) }); };
function* each(s: number, f: (k: number) => void): Script { for (let t = 0; t < s; t += STEP) { f(t / s); yield 0; } f(1); }

/** ce que la scène du lavoir prête à la réponse : ses deux ombres, la place de la cloche, et sa grille */
export interface Peur {
  w: World; a: Puppet; b: Puppet; mur: number; chaine: { x: number; y: number };
  /** le pan de mur où ils la voient */
  pan: Rect;
  /** 0 fermée .. 1 ouverte */
  grille(k: number): void;
  /** plus rien ne barre l'escalier */
  passage(): void;
}
/** force de la lame de jour */
const LAME = 1.2;
export function* peur(s: Peur): Script {
  const { w, a, b, mur } = s, deux = [a, b], son = (id: SfxId, x: number, gain: number, rate = 1) => w.audio.sfx(id, { x, y: mur, gain, rate });
  const lampe = (id: string, x: number, z: number, radius: number): Light => { const l: Light = { id, pos: { x, y: mur + 40, z }, radius, color: [1, .56, .26], intensity: 0, flicker: .04, castsShadow: false }; w.lights.push(l); return l; };
  // la cloche reste vraie, là où elle est, tant qu'ils la craignent : on peut encore bouger la lampe, son bord la suit
  const c = { x: 822, z: 28, l: 74, h: 74 }, elle = { x: 0, z: 0 }; let craint = true;
  const revoir = (tient: true | number = true) => { const m = w.findShape('cloche', a.screenId, s.pan, { strict: 0 }); if (m) Object.assign(c, { x: m.x, z: m.z, l: m.widthPx, h: m.heightPx }); elle.x = c.x; elle.z = c.z + c.h * .7; if (m) w.setBelief('chaine', 1, { x: m.x - m.widthPx / 2 - 2, y: m.z, w: m.widthPx + 4, h: m.heightPx + 3 }, false, { reelle: tient }); else w.setBelief('chaine', 0, s.pan); };
  revoir(); w.run(function* () { while (craint) { yield .05; if (craint) revoir(); } }());

  // ── ils l'ont vue : tout le corps le dit, et la chaîne aussi ──
  for (const g of deux) { g.lookAt = elle; g.eyes = 1; g.dread = Math.min(g.dread, .35); }
  act(a, 'sursaute', 0, true); act(b, 'sursaute', .06, true); son('bell_cracked', c.x, .3, .7); son('dying_terror', a.x, .6); w.audio.sfx('chain', { ...s.chaine, gain: .8, rate: 1.2 }); w.noise(s.chaine, 1100); w.camera.shake(3, .5);
  // la grille se soulève d'un cran : par-dessous, une lame de jour. Trop courte pour toucher la cloche
  const lame = lampe('lame', 938, 34, 116); w.audio.sfx('gate', { x: 950, y: mur, gain: .4, rate: 1.3 });
  yield* each(.16, k => { s.grille(.17 * k); lame.intensity = LAME * k; }); w.burst('dust', { x: 950, y: mur + 2, z: 16 }, 6);

  /** la grille finit de monter, le grand jour n'est pas encore là */
  const leve = function* (): Script { w.audio.sfx('chain', s.chaine); w.audio.sfx('gate', { x: 950, y: mur }); w.noise(s.chaine, 1100); yield* each(.9, k => { s.grille(.17 + .83 * k * k); }); w.camera.shake(6, .5); w.burst('dust', { x: 950, y: mur + 2, z: 90 }, 16); s.passage(); };
  /** et maintenant il entre : il efface la cloche du mur, et rien d'autre */
  const jour = function* (t: number): Script { if (craint) { craint = false; revoir(.1); } const l = lampe('jour', 950, 70, 230); yield* each(t, k => { l.intensity = 1.5 * smooth(k); lame.intensity = LAME * (1 - smooth(k)); }); };
  /** ils sont là, ils respirent, et ils nous suivent des yeux */
  const vivants = function* (l: Puppet[]): Script { for (;;) { for (const g of l) { g.lookAt = { x: w.player.pos.x, z: 34 }; g.eyes += (.8 - g.eyes) * .04; g.dread += (0 - g.dread) * .03; } yield 0; } };

  // du noir même de la cloche, il sort : la capuche, la hampe, et au bout la petite cloche. Il la descend au-dessus d'eux, comme sur une flamme
  const lui = w.puppet('porteur', { kind: 'eteigneur', forme: 1, screenId: a.screenId, x: Math.max(812, Math.min(836, c.x)) - 4, z: a.z, scale: 1.26, facing: 1, anim: 'marche', alpha: 0, eyes: 0 }), va = PUPPET_ANIMS.eteigneur.marche!.vitesse! * lui.scale; lui.allure = 1.5;
  w.run(function* () { const x0 = lui.x; let t = 0; while (lui.x < x0 + 22) { lui.x += va * 1.5 * STEP; lui.alpha = Math.min(1, (t += STEP) / .5); yield 0; } act(lui, 'voile', .5); lui.allure = 1.7; }());
  yield .7; for (const g of deux) g.lookAt = { x: lui.x + 40, z: 86 }; son('watcher_step', lui.x, .5, .9); yield .55; w.run(function* () { yield .4; yield* leve(); }());
  const tasse = function* (g: Puppet): Script { act(g, 'se_protege', 0, true); son('grip', g.x, .5, 1.2); g.lookAt = undefined; yield* each(.4, k => { g.eyes = 1 - k; }); };
  w.run(tasse(b)); yield .2; w.run(tasse(a)); son('dying_murmur', b.x, .7, 1.3); yield 1.5;
  // la grande cloche s'efface la première : il ne reste que lui, et la sienne au-dessus de leurs têtes. Puis le jour l'emporte à son tour
  craint = false; revoir(.1); yield 1; w.run(jour(1.9)); yield .4; const o = lui.alpha; yield* each(1.3, k => { lui.alpha = o * (1 - smooth(k)); }); w.removePuppet('porteur');
  const souffle = function* (g: Puppet, gain: number): Script { act(g, 'respire_encore'); yield .9; g.lookAt = elle; son('dying_relief', g.x, gain, g === a ? 1 : .88); yield 1.4; w.run(vivants([g])); };
  w.run(souffle(b, .7)); yield .6; yield* souffle(a, .5);
}
