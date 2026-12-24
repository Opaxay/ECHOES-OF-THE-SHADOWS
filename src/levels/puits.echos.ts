/** LES DEUX SOUVENIRS DU PUITS (docs/SPOILERS.md §2) : la balle, puis l'échelle. Ils se rejouent à volonté. */
import type { DrawSprite } from '../core/types';
import type { EchoScene, Script, World } from './api';
import { BALLE_OMBRE, ECHELLE_OMBRE } from './puits.dessins';
import { PUITS, PUITS_GEO as G } from './puits.room';

const S = PUITS.spawn, MUR = G.wallY, PAS = 1 / 60;

export function* pendant(s: number, f: (k: number) => void): Script { for (let t = 0; t < s; t += PAS) { f(t / s); yield 0; } f(1); }
/** Montre un petit dessin le temps d'une scène, et le retire même si elle est coupée. */
function* avec(w: World, s: DrawSprite, jeu: Script): Script { w.extraSprites.push(s); try { yield* jeu; } finally { w.extraSprites = w.extraSprites.filter(q => q !== s); } }
/** Montre la scène sans jamais perdre le héros de vue. */
const cadrer = (w: World, x: number) => { const p = w.player.pos; w.camera.focus = { x: Math.max(p.x - 185, Math.min(p.x + 185, x)), y: Math.min(200, p.y - 20) }; };

/** Le jeu, le rire, puis la toux. À la fin, le chien est exactement là où on le trouve aujourd'hui. */
export const ECHO_BALLE: EchoScene = {
  id: 'balle', at: { x: 214, y: 262 }, r: 210, sketches: ['chien_balle'],
  play(w) {
    const balle: DrawSprite = { frame: BALLE_OMBRE, x: 0, y: MUR + 1, z: 0, alpha: 0 };
    return avec(w, balle, (function* (): Script {
      const e = w.puppet('echo_enfant', { kind: 'enfant', x: 226, screenId: 'mur', anim: 'rit', facing: 1, alpha: 0 }), c = w.puppet('echo_chien', { kind: 'chien', x: 260, screenId: 'mur', anim: 'joue', facing: -1, alpha: 0 });
      const son = (id: 'child_laugh' | 'dog_happy' | 'dog_whine', x: number, gain = 1) => { w.audio.sfx(id, { x, y: MUR, gain }); };
      const cours = function* (x: number, v: number, anim: string, f?: () => void): Script { c.facing = x > c.x ? 1 : -1; c.anim = anim; while (Math.abs(x - c.x) > v * PAS) { c.x += c.facing * v * PAS; f?.(); yield 0; } c.x = x; };
      // la balle : une seule position, continue. En l'air elle tombe, au sol elle rebondit de moins en moins puis roule et s'arrête.
      let x = 0, z = 0, vx = 0, vz = 0; const montre = () => { balle.x = Math.round(x); balle.z = Math.round(z); };
      const vole = () => {
        x += vx * PAS; if (z > 0 || vz > 0) { vz -= 190 * PAS; z += vz * PAS; }
        if (z <= 0) { z = 0; if (vz < -26) { w.audio.sfx('item_put', { x, y: MUR, of: 'balle', on: 'dirt', gain: Math.min(.4, -vz * .004), rate: 1.5 }); vz *= -.5; vx *= .72; } else { vz = 0; vx *= Math.exp(-1.9 * PAS); } } montre();
      };
      // dans la gueule elle suit la tête ; quand il se retourne, elle passe devant lui au lieu de sauter d'un bord à l'autre
      let cote = 1; const gueule = () => { cote += (c.facing - cote) * (1 - Math.exp(-16 * PAS)); const k = 1 - Math.exp(-26 * PAS); x += (c.x + cote * 13 - x) * k; z += (8 + (c.anim === 'trotte' ? Math.abs(Math.sin(c.animTime * 9)) * 1.4 : 0) - z) * k; montre(); };
      /** il ouvre la gueule : elle tombe, rebondit à peine, s'arrête contre ses pattes */
      const lache = () => { vx = c.facing * 5; vz = 0; };
      son('child_laugh', e.x); yield* pendant(1.7, k => { e.alpha = c.alpha = Math.min(1, k * 2.4); cadrer(w, 270); });
      // il lance ; le chien la laisse passer, puis fonce. L'animation dessine le premier vol, nous les rebonds.
      e.anim = 'lance_balle'; e.animTime = 0; c.anim = 'dresse_oreilles'; c.animTime = .1; yield .8; c.facing = 1; yield .75; c.anim = 'court'; let v = 0; const file = () => { v = Math.min(118, v + 420 * PAS); c.x += v * PAS; cadrer(w, c.x); };
      // elle garde l'élan du lancer (92 px/s) et touche le sol à la vitesse où l'animation l'y amène
      yield* pendant(.39, file); x = e.x + 88; vx = 92; vz = -106; balle.alpha = 1; vole();
      yield* pendant(.62, () => { vole(); if (c.x < x - 15) file(); }); c.anim = 'saute_vers'; c.animTime = .42; yield* pendant(.42, () => { vole(); c.lookAt = { x: x + 4, z: z + 6 }; c.x += (x - 12 - c.x) * .1; });
      c.lookAt = undefined; son('dog_happy', c.x); e.anim = 'rit'; son('child_laugh', e.x, .8); yield* pendant(.5, gueule);
      yield* cours(e.x + 30, 96, 'trotte', () => { gueule(); cadrer(w, c.x); });
      // il la pose, il attend la suite
      lache(); c.anim = 'joue'; c.animTime = 1.2; yield* pendant(.9, vole); e.anim = 'tousse'; e.animTime = 0; yield 1.4; c.anim = 'attend_assis'; c.animTime = 1.8; yield 1.3;
      // plus la force : il longe le mur, il se couche
      e.facing = -1; e.anim = 'marche'; yield* pendant(1.2, () => { e.x -= 19.9 * PAS; cadrer(w, 236); }); e.anim = 's_allonge'; e.animTime = 0; yield 1.5;
      c.facing = -1; c.anim = 'debout'; yield* pendant(.3, gueule); yield* cours(e.x + 21, 40, 'trotte', gueule); lache(); c.anim = 'attend_assis'; c.animTime = 0; yield* pendant(2.4, vole);
      c.anim = 'gemit'; c.animTime = 2.4; son('dog_whine', c.x); yield 1.7;
      // il passe par-dessus pour aller se coucher : une patte la heurte, elle s'en va rouler vers l'eau, de moins en moins vite
      const b = S.balle!; let tour = 0, partie = false; const roule = () => {
        if (!partie && c.x < x - 1) { partie = true; const d = Math.max(20, b.x - x); vx = d * .82; vz = 24; w.audio.sfx('item_put', { x, y: MUR, of: 'balle', on: 'dirt', gain: .35, rate: 1.3 }); }
        if (!partie) return; const x0 = x; z = Math.max(0, z + (vz -= 190 * PAS) * PAS); if (!z) vz = 0; vx *= Math.exp(-.82 * PAS); x += vx * PAS; montre();
        if ((tour += x - x0) > 6) { tour = 0; w.audio.sfx('item_rotate', { x, y: MUR, of: 'balle', on: 'dirt', gain: Math.min(.42, .1 + vx * .011), rate: .85 + vx * .012 }); }
      };
      yield* cours(S.chien!.x, 14.5, 'marche', roule); c.facing = 1; c.anim = 'couche'; c.animTime = 0;
      yield* pendant(1.8, k => { roule(); balle.alpha = Math.min(1, (1 - k) * 3); e.alpha = 1 - k; });
      if (w.objects.some(o => o.model === 'balle' && o.pos.x === b.x && o.pos.y === b.y)) { w.burst('splash', { ...b, z: 2 }, 5); w.audio.sfx('drip', { ...b, gain: 1, rate: .7 }); } yield .5;
    })());
  },
};

/** L'échelle entière, l'enfant qui descend rejoindre son chien, l'échelle qui lâche. */
export const ECHO_ECHELLE: EchoScene = {
  id: 'echelle', at: { x: 566, y: 262 }, r: 210, sketches: ['enfant_echelle', 'echelle_cassee'],
  play(w) {
    const x = G.ladder.x, bas: DrawSprite = { frame: ECHELLE_OMBRE, x, y: MUR + .5, z: 0, alpha: 0 };
    return avec(w, bas, (function* (): Script {
      const c = w.puppet('echo_chien', { kind: 'chien', x: x - 34, screenId: 'mur', anim: 'regarde_haut', facing: 1, alpha: 0 }), e = w.puppet('echo_enfant', { kind: 'enfant', x: x - 6, z: 88, screenId: 'mur', anim: 'descend_echelle', facing: 1, alpha: 0 });
      const son = (id: 'dog_bark' | 'dog_whine' | 'step_wood' | 'knock' | 'gate', gain = 1, rate = 1) => { w.audio.sfx(id, { x, y: MUR, gain, rate }); };
      c.lookAt = { x, z: 90 }; yield* pendant(1.5, k => { bas.alpha = c.alpha = Math.min(1, k * 2); e.z = 88; cadrer(w, x - 40); });
      son('dog_bark', .6, 1.15); let pas = 0;
      const descend = function* (z: number, v: number): Script { while (e.z > z) { e.z = Math.max(z, e.z - v * PAS); e.animTime += PAS * (v / 14 - 1); e.alpha = Math.min(1, (90 - e.z) / 14); c.lookAt = { x, z: e.z + 14 }; if ((pas += v * PAS) > 13) { pas -= 13; son('step_wood', .45, 1.15); } yield 0; } };
      yield* descend(62, 30); yield* descend(44, 19); e.anim = 'tousse'; e.animTime = .3; yield 1.1; e.anim = 'descend_echelle'; yield* descend(17, 17);
      // un craquement, une seconde où rien ne bouge
      son('knock', 1, .6); w.camera.shake(1.5, .15); c.anim = 'dresse_oreilles'; c.animTime = .1; yield .55;
      son('gate', 1, 1.3); let v = 0, z = 0; e.anim = 'se_cache'; e.animTime = 0;
      yield* pendant(.45, k => { v += 620 * PAS; z -= v * PAS; e.z = Math.max(0, 17 + z); bas.alpha = 1 - k; bas.z = Math.max(-30, z); }); w.camera.shake(3, .3); w.burst('dust', { x, y: MUR + 6, z: 2 }, 14); son('step_wood', 1, .6);
      c.lookAt = undefined; c.anim = 'debout'; yield .8; c.anim = 'marche'; yield* pendant(.6, () => { c.x += 14 * PAS; }); c.anim = 'gemit'; c.animTime = 2.2; son('dog_whine', .7); yield 1.3;
      // il regarde en haut, puis ses mains
      e.anim = 'mains'; e.animTime = 0; c.anim = 'regarde_haut'; c.lookAt = { x: e.x, z: 26 }; yield 5.2;
      c.lookAt = undefined; e.facing = c.facing = -1; e.anim = c.anim = 'marche'; yield* pendant(2.8, k => { e.x -= 19.9 * PAS; c.x -= 16 * PAS; e.alpha = c.alpha = Math.min(1, (1 - k) * 2); });
    })());
  },
};
