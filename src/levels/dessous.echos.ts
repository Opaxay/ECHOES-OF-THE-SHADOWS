/** LE SOUVENIR DE LA LOGE (docs/SPOILERS_HISTOIRE.md, épisode 4) : treize secondes, facultatif. On vient chercher la lampe ; elle regarde encore une fois la petite maison, et elle y va. */
import type { DrawSprite, Light } from '../core/types';
import { flamme, PUPPET_ANIMS } from '../puppets';
import type { EchoScene, Script } from './api';
import { BATTANTS, laPorte, porteOuverte } from './dessous.dessins';
import { DESSOUS_GEO as G } from './dessous.room';
import { joue, pendant, va } from './seuil.echos';

const N = G.nord, lisse = (k: number) => k * k * (3 - 2 * k);
/** La taille de ceux d'alors ; où se tient celle qui veille sur la maison ; jusqu'où il entre ; la portée de notre lanterne, qui n'est pas de ce soir-là. */
const GRAND = 1.5, VEILLE = G.maison.x - 18, ENTRE = 694, NOUS = 62;
/** Au mur nu, entre le perchoir et l'établi : on passe devant en allant au miroir. */
export const GRAVURE = { x: 556, y: N, z: 82, m: 'pignon' } as const;

export function appel(): EchoScene {
  return { id: 'loge_appel', at: { x: 590, y: N + 50 }, r: 150, gravure: GRAVURE,
    *play(w) {
      const son = (id: Parameters<typeof w.audio.sfx>[0], x: number, gain = 1, rate = 1) => { w.audio.sfx(id, { x, y: N, gain, rate }); }, salle = w.room, portee = salle.reach, duree = (n: string) => PUPPET_ANIMS.acteur[n]!.duree;
      const l = w.puppet('echo_lampe', { kind: 'lampe', x: VEILLE, screenId: 'loge', facing: 1, scale: GRAND, anim: 'tenue', alpha: 0, echo: true }), feu: Light = { id: 'echo_feu', pos: { x: G.maison.x, y: N + 26, z: 40 }, radius: 150, color: [1.1, .76, .42], intensity: 0, flicker: .08, castsShadow: false };
      let porte: DrawSprite | null = null, suit = true, force = 0; w.lights.push(feu); w.camera.focus = { x: 660, y: 135 };
      const battre = (k: number) => { if (k <= 0) { w.extraSprites = w.extraSprites.filter(s => s !== porte); porte = null; return; } if (!porte) { porte = laPorte(1); w.extraSprites.push(porte); } porte.frame = porteOuverte(Math.max(1, Math.round(k * BATTANTS))); };
      /** elle se penche sur la petite maison, ou s'en relève */
      const penche = function* (de: number, a: number, s: number): Script { yield* pendant(s, k => { l.penche = de + (a - de) * lisse(k); l.z = -9 * Math.abs(l.penche) / 11; }); };
      const marche = function* (x: number, presse: number): Script { const v = PUPPET_ANIMS.lampe.portee!.vitesse! * GRAND * presse / 60, d = x > l.x ? 1 : -1; if (l.facing !== d) l.facing = d; joue(l, 'portee'); l.allure = presse; while ((x - l.x) * d > v) { l.x += d * v; yield 0; } l.x = x; l.allure = 1; joue(l, 'tenue'); };
      try {
        w.run((function* (): Script { while (suit) { const f = flamme(l); if (f) { feu.pos.x = f.x; feu.pos.z = Math.max(16, f.z); } feu.intensity = .85 * force * l.alpha; yield 0; } })());
        l.penche = 11; l.z = -9; son('lamp_tick', G.maison.x, .2); yield* pendant(.7, k => { l.alpha = Math.min(1, k * 1.4); force = k; salle.reach = NOUS + ((portee ?? 240) - NOUS) * (1 - k); }); yield .8;
        // deux coups gais : c'est l'heure. Elle se redresse, et le chapeau à plume passe la porte
        son('knock', G.porte.x, .8, 1.16); yield .17; son('knock', G.porte.x, .85, 1.2); yield .2; w.run(penche(11, 0, .4)); yield .25; son('door_open', G.porte.x, .7, 1.1); yield* pendant(.45, battre);
        // il sort du jour de la porte : tant qu'il est dedans, rien de lui ne se peint
        const h = w.puppet('echo_homme', { kind: 'acteur', x: G.porte.x + 2, screenId: 'loge', facing: -1, scale: GRAND, anim: 'marche', alpha: 1, echo: true }); h.lookAt = { x: G.maison.x, z: 40 }; yield* va(h, ENTRE); joue(h, 'chapeau_leve'); yield Math.min(1.5, duree('chapeau_leve'));
        // viens, ils arrivent. Elle fait un pas vers lui ; puis elle revient à la petite maison, une dernière fois
        joue(h, 'appelle'); w.run(marche(VEILLE + 16, 1)); yield 1.5; h.lookAt = undefined; w.run((function* (): Script { yield .2; h.facing = 1; joue(h, 'marche'); yield* va(h, G.porte.x + 2); h.alpha = 0; })());
        l.facing = -1; yield* marche(VEILLE + 34, 1.1); yield* penche(0, -14, .4); yield 1; yield* penche(-14, 0, .3); yield* marche(G.porte.x + 4, 2.1); yield* pendant(.25, k => { l.alpha = 1 - k; });
        // personne ne reste avec eux
        w.run(pendant(.4, k => { battre(1 - k); })); son('door_open', G.porte.x, .45, .85); yield .9; yield* pendant(.5, k => { salle.reach = NOUS + ((portee ?? 240) - NOUS) * k; });
      } finally { suit = false; for (const n of ['echo_lampe', 'echo_homme']) w.removePuppet(n); w.lights = w.lights.filter(q => q !== feu); battre(0); if (portee === undefined) delete salle.reach; else salle.reach = portee; w.camera.focus = null; }
    } };
}
