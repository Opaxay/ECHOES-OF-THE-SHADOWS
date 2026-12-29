/** LE SOUVENIR DE LA SALLE (docs/SPOILERS_HISTOIRE.md, épisode 4). Il commence et finit sur l'image d'aujourd'hui. */
import type { Light, SfxId, Vec2 } from '../core/types';
import type { EchoScene, Script, World } from './api';
import type { Salle } from './salle.gens';
import { SALLE_GEO as G } from './salle.room';
import { flamme } from '../puppets';
import { joue, pendant } from './seuil.echos';

const lisse = (k: number) => k * k * (3 - 2 * k);

const N = G.nord, A = G.axe;
export interface Regie { gens(): Salle; /** ce qui vit aujourd'hui sur la toile s'efface pendant qu'on se souvient, 0..1 */ present(k: number): void; /** le souvenir est vu, ou quitté */ fini(id: 'dernier_soir', entier: boolean): void }

/** Au-dessus de la porte peinte. */
export const GRAVURE = { x: 423, y: N, z: 88 };

/** s, depuis le début : la dernière lampe s'éteint, et l'air du conte s'arrête là, une note trop tôt ; puis on revient à aujourd'hui. */
const ETEINT = 26.8, FIN = 28;
/** Ce que notre lanterne éclaire pendant le souvenir, px ; et de combien la sienne brûlait plus haut, ce soir-là. */
const NOUS = 62, HAUTE = 1.3;
/** La lampe que personne ne tient, vue à travers la toile comme dans tous les souvenirs : sa taille (celle d'un homme debout près de lui) ; d'où elle part, au-dessus de la petite croix où il n'y a personne ; où les coups l'arrêtent, derrière lui, en pleine toile ; jusqu'où elle revient ; où la toile finit. */
const LAMPE = { taille: 1.95, z: -12, coups: 214, retour: 224, hors: 56 };
/** D'où l'on frappe : la porte de la rue, derrière les coulisses, à gauche de l'image. */
const RUE: Vec2 = { x: -10, y: N + 60 };
/**
 * IL A TENU LA SALLE. La même minute que dans les coulisses, vue de l'autre côté du mur : la lampe part chercher le petit, on frappe, et elle ne revient pas.
 * Il fait signe, il meuble, on rit, on ne rit plus. Alors il comprend, et il rouvre les bras, cette fois pour eux.
 * La première et la dernière image sont celles d'aujourd'hui, au pixel : la marionnette d'autrefois se pose exactement sur celle du présent.
 */
export function dernierSoir(r: Regie): EchoScene {
  return { id: 'dernier_soir', at: { x: A, y: N + 70 }, r: 420, gravure: GRAVURE, sketches: ['lampe_scene'],
    *play(w) {
      const son = (id: SfxId, at: Vec2, gain = 1, rate = 1, takes?: readonly number[]) => { w.audio.sfx(id, { x: at.x, y: at.y, gain, rate, ...(takes ? { takes } : {}) }); }, g = r.gens(), t0 = w.time, a = (s: number) => () => w.time - t0 >= s;
      const ici = w.puppets.get('homme'), sienne = w.lamps[0], force = sienne?.intensity ?? 0, salle = w.room, portee = salle.reach, reflet = w.lights.find(l => l.id === 'reflet'), rayon = reflet?.radius ?? 0, habits = w.objects.find(o => o.model.startsWith('porte_habit')), ombre = habits?.castsShadow ?? false; let entier = false;
      // peinte la première : elle passe derrière lui, et c'est lui qu'elle découpe
      const lampe = w.puppet('s_lampe', { kind: 'lampe', x: G.croix.x + 20, z: LAMPE.z, screenId: 'ecran', facing: -1, scale: LAMPE.taille, anim: 'tenue', alpha: 0, echo: true }), feu: Light = { id: 's_feu', pos: { x: G.croix.x, y: N + 16, z: 50 }, radius: 170, color: [1, .76, .42], intensity: 0, flicker: .05, castsShadow: false }, rond: Light = { id: 's_rond', pos: { x: G.croix.x, y: G.croix.y + 3, z: 26 }, radius: 46, color: [1, .82, .52], intensity: 0, flicker: 0, castsShadow: false, lointaine: true }; w.lights.push(feu, rond);
      const p = w.puppet('s_homme', { kind: 'acteur', x: ici?.x ?? A - 40, z: 0, screenId: 'ecran', anim: 'bras_ouverts', facing: -1, scale: ici?.scale ?? 1.43, alpha: 0, echo: true }), toile = { x: p.x, y: N }; p.animTime = ici?.anim === 'bras_ouverts' ? ici.animTime : 9;
      const baisse = (k: number) => { if (sienne) sienne.intensity = force * k; },
        /** Ses affaires, ce soir-là, il les porte : pas de portant (`trame` : à 1 / .62, plus rien n'en reste, voir src/world/scene.ts). */
        portant = (la: number) => { if (!habits) return; habits.trame = la < 1 ? (1 - la) / .62 : undefined; habits.castsShadow = la > .5 && ombre; },
        /** Notre lanterne n'est pas de ce soir-là : `k` 0, elle n'éclaire plus que nous, et la toile ne vit que des leurs. Sans cela, on ne verrait pas la sienne baisser. */
        notre = (k: number) => { salle.reach = NOUS + ((portee ?? 240) - NOUS) * k; if (reflet) reflet.radius = rayon * (.25 + .75 * k); }, rire = (part: number, ...voix: readonly (readonly [SfxId, number, number, number])[]) => { g.tous(q => (q.q < part ? 'penche' : null), q => q.q * .5); for (const [id, x, gain, rate] of voix) son(id, { x, y: G.sud + 40 }, gain, rate); };
      try {
        /* le cadre d'autrefois est celui d'aujourd'hui */ g.regarder(); g.agitation = 0; son('air_conte', toile, .8); yield* pendant(.8, k => { r.present(1 - k); p.alpha = lampe.alpha = Math.min(1, k * 1.6); notre(1 - k); portant(1 - k); baisse(1 + (HAUTE - 1) * k); });
        // la lampe que personne ne tient. Le petit doit revenir à côté de lui : elle éclaire sa place, vide, elle s'y penche, et elle s'en va le chercher
        let suit = true; const force2 = { feu: 1, rond: 1 }; let vite = 0; w.run((function* (): Script { for (let k = 0; suit; k = Math.min(1, k + 1 / 40)) { const f = flamme(lampe), x = f?.x ?? lampe.x; feu.pos.x = x; feu.pos.z = Math.max(20, f?.z ?? 40); feu.intensity = (.8 * k + .5 * vite) * force2.feu; rond.intensity = 1.25 * k * force2.rond; p.lookAt = { x, z: feu.pos.z }; p.penche = 7 * Math.tanh((p.x - x) / 90); yield 0; } p.lookAt = undefined; const de = p.penche ?? 0; yield* pendant(.8, k => { p.penche = de * (1 - k); }); })());
        const pas = function* (x: number, allure: number): Script { const d = x > lampe.x ? 1 : -1, v = 23 * LAMPE.taille * allure / 60; if (lampe.facing !== d) lampe.facing = d; if (lampe.anim !== 'portee') joue(lampe, 'portee'); lampe.allure = allure; while (Math.abs(x - lampe.x) > v) { lampe.x += d * v; yield 0; } lampe.x = x; lampe.allure = 1; joue(lampe, 'tenue'); };
        yield* pendant(.5, k => { lampe.z = LAMPE.z - 15 * lisse(k); lampe.penche = -4 * lisse(k); }); yield .75; yield* pendant(.45, k => { lampe.z = LAMPE.z - 15 * (1 - lisse(k)); lampe.penche = -4 * (1 - lisse(k)); }); yield* pas(LAMPE.coups, 1.1);
        // on frappe. Elle s'arrête net. Elle revient d'un pas vers la place vide, elle hésite ; et elle s'en va, vite, derrière lui, et toute la lumière de la toile s'en va avec elle
        yield .1; son('knock_loud', RUE, 1, .92); yield .42; son('knock_loud', RUE, 1, .9); w.camera.shake(.6, .1); g.tous(q => (q.q < .45 ? 'gauche' : null), q => q.q * .5); yield .65; yield* pas(LAMPE.retour, .9); yield* pendant(.35, k => { lampe.penche = 6 * lisse(k); }); yield .55;
        w.run(pendant(.9, k => { force2.rond = 1 - k; })); w.run(pendant(.3, k => { lampe.penche = 6 * (1 - k); })); w.run((function* (): Script { yield 1.7; yield* pendant(.75, k => { force2.feu = 1 - k; }); })()); w.run(pendant(1.2, k => { vite = Math.sin(k * Math.PI); })); yield* pas(LAMPE.hors, 1.75);
        lampe.alpha = 0; son('door_open', RUE, .6, .9); suit = false; feu.intensity = rond.intensity = 0; g.regarder(); yield a(9.4);
        // les bras tombent. Il fait signe vers les coulisses, l'air de rien : la salle croit que c'est dans la pièce
        joue(p, 'se_releve'); yield a(11.8); joue(p, 'appelle'); yield a(12.9); rire(.4, ['child_laugh', 130, .35, 1.08]); yield a(14);
        // il meuble : le chapeau, puis la mine triste, celle qui fait toujours rire
        w.camera.focus = { x: A, y: N + 20 }; joue(p, 'chapeau_leve', 0, 1); yield a(15); rire(.7, ['child_laugh', 150, .5, 1], ['boy_laugh', 330, .4, 1.05]); yield a(17.4); joue(p, 'mine_triste'); yield a(19.3); rire(1, ['boy_laugh', 300, .5, .96], ['child_laugh', 116, .45, 1.12], ['clap', 360, .3, 1]); yield a(20.4);
        // plus personne ne rit ; et l'image a rejoint son cadre bien avant la fin
        w.camera.focus = null; g.tous('droit', q => q.q * .9); yield a(21); baisse(.55 * HAUTE); son('lamp_tick', { x: toile.x, y: N + 40 }, .4, 1, [1, 2, 3]); son('audience_cough', { x: 330, y: G.sud + 60 }, .4); joue(p, 'visiere', .5, -1); yield a(22.6);
        baisse(.26 * HAUTE); son('lamp_tick', { x: toile.x, y: N + 40 }, .4, .92, [4, 5, 6]);
        // il a compris. Le chapeau, bien droit ; et les bras, pour eux
        yield a(22.9); joue(p, 'retrouve_tete', 3.1); yield a(24.3); joue(p, 'bras_ouverts'); yield a(ETEINT);
        baisse(0); w.audio.hush?.({ depth: 1, fade: .05 }); yield a(FIN - .6); entier = true;
        const la = w.puppets.get('homme'); yield* pendant(.6, k => { if (la && la.anim === p.anim) la.animTime = p.animTime; r.present(k); baisse(k); notre(k); portant(k); });
      } finally { w.removePuppet('s_lampe'); w.removePuppet('s_homme'); w.lights = w.lights.filter(l => l !== feu && l !== rond); if (sienne) sienne.intensity = force; notre(1); portant(1); w.camera.focus = null; w.audio.hush?.(null, 2.4); r.present(1); g.agitation = .4; r.fini('dernier_soir', entier); }
    } };
}
