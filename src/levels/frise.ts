/**
 * LA FRISE. On entre au mur du puits et on en ressort par le même, sans une coupure (docs/SPOILERS_HISTOIRE.md §7 E).
 * On marche, et chaque pas change le mur. Points : un par tableau, `start soirs lavoir porte chute reveil dos retour`.
 * Hors des chapitres : on n'y vient que du fond. Pour les essais, `?level=frise&at=lavoir`.
 */
import type { Level, Script, World } from './api';
import { dos, retour, reveil } from './frise.apres';
import { FRISE, PLAN } from './frise.room';
import { Frise, HOMME } from './frise.scene';
import { chute, lavoir, porte, soirs } from './frise.vie';
import { decor } from './fond.image';

const TABLEAUX: [string, (f: Frise) => Script][] = [['soirs', soirs], ['lavoir', lavoir], ['porte', porte], ['chute', chute], ['reveil', reveil], ['dos', dos], ['retour', retour]];
const BAS = ['chute', 'reveil', 'dos', 'retour'];

/** Le fond tel qu'on vient de le quitter : le tas a perdu son ombre, le petit pas encore ; et le cerf-volant qu'on n'a pas su où mettre est resté par terre. */
function fond(w: World, vient: boolean) {
  const D = PLAN.depart, f = w.flags, d = decor(w, { dx: D.dx, dy: D.dy, ombres: false }); if (!vient) return; for (const o of [d.manteau, d.tete]) if (o) o.castsShadow = true;
  if (!f.fond_cerf && f.fond_kx !== undefined) w.addObject('cerfvolant', { x: f.fond_kx + D.dx, y: f.fond_ky! + D.dy, z: 0 }, 0, 2, { pickable: false });
}

export default function frise(): Level {
  let f!: Frise;
  return {
    id: 'frise', room: FRISE, echoes: [], sansAide: true,
    init(w, point) {
      const came = w.arrival, D = PLAN.depart, avant = came?.level === 'fond' ? came.puppets.get('nous') : undefined, bas = BAS.includes(point), depart = point === 'start' || !TABLEAUX.some(([id]) => id === point), S = FRISE.spawn[depart ? 'start' : point]!;
      const x = avant ? avant.x + D.dx : S.x, milieu = came ? came.camera.x + D.dx + 240 : depart ? 384 + D.dx : x + 30;
      Object.assign(w.player, { frozen: true, visible: false, hasLantern: false, bag: [null, null, null, null] }); w.audio.music('silence', 1.5);
      f = new Frise(w, x, bas, { mue: avant?.mue ?? Math.max(-1, Math.min(1, w.grace * 1.3)), scale: avant?.scale ?? (depart ? 1 : HOMME), anim: avant?.anim, vers: milieu - x }); if (avant) f.nous.animTime = avant.animTime;
      if (depart) fond(w, !!avant); else w.lantern.lit = false;
      w.camera.bounds = { x: 0, y: bas ? PLAN.bas - PLAN.haut : 0, w: PLAN.w, h: 270 }; w.camera.focus = { x: milieu, y: f.pied - 61 }; w.camera.snap(); if (!came) { w.post.fade = 1; if (!bas) w.run(w.fade(0, 1.2)); }
      const i = depart ? 0 : TABLEAUX.findIndex(([id]) => id === point);
      w.run((function* (): Script {
        if (depart) { w.checkpoint('start'); w.run((function* (): Script { yield 1.2; w.audio.hush?.(null, 4); })()); }
        for (const [id, joue] of TABLEAUX.slice(i)) { if (id !== 'soirs' && id !== 'retour') w.checkpoint(id); yield* joue(f); }
      })());
    },
    update(_, dt) { f.update(dt); },
    onPuppetEvent(w, id, e) {
      if (f.mur.entendre(id, e)) return; const p = w.puppets.get(id); if (!p) return;
      if (e === 'toux') f.son('child_cough', p.x, { gain: .7 }); else if (e === 'cuillere') f.son('spoon', p.x + 10, { gain: .55 }); else if (e === 'coup' && id === 'nous') { f.son('knock_loud', p.x + 18, { gain: .8 }); w.input.rumble(.22, .1, 60); }
      else if (e === 'serre' && id === 'nous') f.son('cape', p.x, { gain: .4 }); else if (e === 'assis') f.son('step_cloth', p.x, { gain: .5, rate: .8 }); else if (e === 'leve') f.son('lantern_raise', p.x, { gain: id === 'nous' ? .4 : .3 }); else if (e === 'prend' && p.anim === 'prend_manteau') f.son('cape', p.x, { gain: .4 });
    },
  };
}
