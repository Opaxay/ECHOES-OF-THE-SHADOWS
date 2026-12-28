/**
 * LES DEUX SOUVENIRS DE LA SALLE (docs/SPOILERS_HISTOIRE.md, épisode 4).
 * Le premier va jusqu'à la porte, et le conte s'arrête là. Le second ne finit pas : il attend qu'on lui réponde.
 */
import type { Light, Puppet, SfxId, Vec2 } from '../core/types';
import { duo, PUPPET_ANIMS, seul } from '../puppets/index';
import type { EchoScene, Script, World } from './api';
import type { Salle } from './salle.gens';
import { SALLE_GEO as G } from './salle.room';
import { joue, pendant, va } from './seuil.echos';

const N = G.nord, A = G.axe, PORTE: Vec2 = { x: G.porte.x, y: N + 4 };
export interface Regie { gens(): Salle; /** la roue du treuil, en tours */ roue(tours: number): void; /** le conte d'aujourd'hui s'efface pendant qu'on se souvient, 0..1 */ present(k: number): void; /** les battants lâchent, et restent ouverts aujourd'hui */ trappe(): void; /** le souvenir est vu, ou quitté */ fini(id: 'dernier_soir' | 'signe', entier: boolean): void }

/** Au-dessus de la porte peinte : les deux souvenirs de cette scène sont dans le même mur, et le même signe se rouvre pour le second. */
export const GRAVURE = { x: 423, y: N, z: 88 };

export function dernierSoir(r: Regie): EchoScene {
  return { id: 'dernier_soir', at: { x: A, y: N + 70 }, r: 420, gravure: GRAVURE, sketches: ['lampe_scene'],
    *play(w) {
      const son = (id: SfxId, at: Vec2, gain = 1, rate = 1) => { w.audio.sfx(id, { x: at.x, y: at.y, gain, rate }); }, g = r.gens(), foule = { ...w.lights.find(l => l.id === 'reflet')! }; let entier = false, lampe: ReturnType<World['ronde']> | null = null;
      try {
        w.camera.focus = { x: A, y: N + 20 }; g.regarder(); g.agitation = 0; yield* pendant(1, k => { r.present(1 - k); }); yield .8;
        // une lampe entre, que personne ne tient ; elle connaît le chemin
        lampe = w.ronde({ id: 'soir', path: [{ x: -8, y: N + 76 }, { x: A - 34, y: N + 92 }, { x: A - 34, y: N + 91 }], speed: 44, stay: true, loop: false, bell: false, radius: 240, intensity: .95, prints: false }); yield () => lampe!.waiting && lampe!.travelled > 200; yield .5;
        son('bell', lampe.at, .5, 1); g.tous('penche', p => p.s.rang * .05 + p.q * .5); yield 1.8;
        const m = (id: string, kind: 'passeur' | 'enfant', x: number, anim: string, facing: 1 | -1, scale: number): Puppet => w.puppet(id, { kind, x, screenId: 'ecran', anim, facing, scale, alpha: 0, echo: true });
        // le père, son petit sur les épaules ; puis à terre ; puis nulle part
        const p = m('s_pere', 'passeur', A - 78, 'epaules_marche', 1, 1.55), e = m('s_petit', 'enfant', p.x, 'sur_epaules', 1, 1.5); duo(p, e, 'epaules_marche', { fondu: 0 }); w.run(pendant(.7, k => { p.alpha = e.alpha = k; })); son('child_laugh', { x: p.x, y: N }, .5, 1.05); yield* va(p, A - 14, 'epaules_marche'); duo(p, e, 'pose_a_terre'); yield 1.7; seul(e); joue(e, 'debout'); joue(p, 'debout'); yield .4;
        // il rapetisse en courant : ses pas aussi, et il avance d'autant moins
        const court = PUPPET_ANIMS.enfant.court!.vitesse!, x0 = e.x, d = A + 118 - x0, moyen = 1 - .62 / 2, duree = 1.9; joue(e, 'court'); e.allure = d / (court * e.scale * moyen * duree); son('child_laugh', { x: e.x, y: N }, .4, 1.1); yield* pendant(duree, k => { e.x = x0 + d * (k - .31 * k * k) / moyen; e.scale = 1.5 * (1 - .62 * k); e.z = 22 * k; e.alpha = 1 - Math.max(0, k - .6) / .4; }); w.removePuppet('s_petit'); yield .5;
        joue(p, 'leve'); g.tous('droit'); yield 2.6; const cri = m('s_loin', 'enfant', A + 118, 'debout', -1, .3); cri.z = 26; son('child_two', { x: cri.x, y: N }, .35, 1); w.run(pendant(1.2, k => { cri.alpha = .8 * k; })); g.tous('penche'); yield 1.6;
        // il revient. Il allait revenir.
        joue(cri, 'marche'); let vient = true; w.run((function* (): Script { while (vient && cri.scale < .98) { cri.x -= PUPPET_ANIMS.enfant.marche!.vitesse! * cri.scale / 60; cri.scale += .0032; cri.z = Math.max(8, cri.z - .06); yield 0; } if (vient) joue(cri, 'debout'); })()); yield 2.7;
        son('knock_loud', PORTE, 1, .92); yield .42; son('knock_loud', PORTE, 1, .9); vient = false; joue(cri, 'debout'); joue(p, 'debout'); w.camera.shake(.8, .12); g.tous(q => (q.s.cote < 0 || q.s.x < G.porte.x ? 'droite' : 'droit'), q => q.q * .3); yield 2.4;
        // la lampe s'arrête, hésite, revient d'un pas, sort
        w.camera.focus = { x: A + 70, y: N + 20 }; const de = { ...lampe.at }; lampe.remove(); lampe = w.ronde({ id: 'soir', path: [de, { x: de.x + 58, y: de.y - 22 }, { x: de.x + 40, y: de.y - 16 }, { x: G.porte.x - 4, y: N + 14 }], pauses: [{ at: 1, seconds: 1.5, bend: true }, { at: 2, seconds: 1.7 }], from: 0, speed: 38, stay: true, loop: false, bell: false, radius: 240, intensity: .95, prints: false });
        yield () => lampe!.waiting && lampe!.travelled > lampe!.length - 2; son('door_open', PORTE, .8, .9); yield .9; lampe.remove(); lampe = null; son('watcher_slam', PORTE, .35, .7);
        // sans lampe, plus d'ombres : le père et le petit, à un pas l'un de l'autre
        yield* pendant(.8, k => { p.alpha = 1 - k; cri.alpha = .8 * (1 - k); }); g.tous('droit', q => q.q * 2); yield 2; entier = true; yield* pendant(.5, k => { r.present(k); });
      } finally { lampe?.remove(); for (const id of ['s_pere', 's_petit', 's_loin']) w.removePuppet(id); const l = w.lights.find(q => q.id === 'reflet'); if (l) l.intensity = foule.intensity; w.camera.focus = null; r.present(1); g.agitation = .4; r.fini('dernier_soir', entier); }
    } };
}

/** Elle se retourne sur son siège. Ce n'est pas à la lampe d'alors qu'elle fait signe. */
export function signe(r: Regie): EchoScene {
  return { id: 'signe', at: { x: A, y: N + 70 }, r: 420, gravure: GRAVURE,
    *play(w) {
      const g = r.gens(), petite = g.petite, son = (id: SfxId, at: Vec2, gain = 1, rate = 1) => { w.audio.sfx(id, { x: at.x, y: at.y, gain, rate }); }, tr = { x: (G.trappe.x0 + G.trappe.x1) / 2, y: (G.trappe.y0 + G.trappe.y1) / 2 }; let entier = false;
      const m = w.puppet('machiniste', { kind: 'machiniste', x: G.treuil.x - 15, screenId: 'treuil', anim: 'attend_main', facing: 1, alpha: 0, echo: true, forme: 1 });
      // deux lanternes levées coup sur coup : on regarde dès la première image, un geste trop tôt compte quand même
      let fait = false, fini = false, haut = false, leve = -9; w.run((function* (): Script { while (!fait && !fini) { const k = w.raise; if (!haut && k > .7) { haut = true; if (w.time - leve < 2.6) fait = true; leve = w.time; } else if (haut && k < .45) haut = false; yield 0; } })());
      // le peu de clarté qu'il y avait autour d'elle, ce soir-là
      const pres: Light = { id: 'petite', pos: { x: petite.s.x + 4, y: petite.s.y + 16, z: 34 }, radius: 46, color: [1, .86, .6], intensity: 0, flicker: .1, castsShadow: false }; w.lights.push(pres);
      try {
        g.agitation = 0; g.regarder(); w.camera.focus = { x: A, y: N + 90 }; yield* pendant(1, k => { m.alpha = k; pres.intensity = .8 * k; r.present(1 - k); }); yield 1.4;
        g.montre(petite, 'petite_retournee'); son('child_two', petite.s, .4, 1.06); yield 1.6;
        // elle recommence tant qu'on ne lui a pas répondu ; lui attend, la main sur la roue
        let tour = 0;
        while (!fait) {
          for (const [pose, s] of [['petite_signe_1', .45], ['petite_signe_2', .4], ['petite_signe_1', .4], ['petite_signe_2', .45], ['petite_retournee', 2.4]] as const) { g.montre(petite, pose); let t = 0; yield () => (t += 1 / 60) >= s || fait; if (fait) break; }
          if (fait) break; tour++; if (tour % 2 === 1) joue(m, 'cherche'); else { joue(m, 'attend_main'); son('child_cough', petite.s, .25, 1.2); } let t = 0; yield () => (t += 1 / 60) >= 1.6 || fait;
        }
        g.montre(petite, 'petite_signe_2'); son('child_laugh', petite.s, .5, 1.1); yield .7; g.montre(petite, 'petite_retournee'); joue(m, 'treuille'); yield 1; g.montre(petite, 'droit'); w.camera.focus = { x: 140, y: N + 60 };
        for (const [i, s] of [2.5, 1.6, 1.8].entries()) { yield s; w.run(pendant(1.3, k => { r.roue(i + 1 - (1 - k) ** 2); })); son('wheel', { x: G.treuil.x, y: N + 4 }, .5, 1); son('chain', { x: G.treuil.x, y: N + 40 }, .3, 1.1); } yield .45; r.trappe(); son('gate', tr, .8, 1.1); w.camera.shake(1, .2); w.burst('dust', { ...tr, z: 2 }, 16); entier = true; yield 1.2; yield* pendant(.5, k => { m.alpha = 1 - k; pres.intensity = .8 * (1 - k); r.present(k); });
      } finally { fini = true; w.removePuppet('machiniste'); w.lights = w.lights.filter(l => l !== pres); g.montre(petite, 'droit'); petite.vers = 'droit'; g.agitation = .3; w.camera.focus = null; r.present(1); r.fini('signe', entier); }
    } };
}
