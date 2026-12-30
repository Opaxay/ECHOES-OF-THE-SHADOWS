/**
 * LE REFUS. On l'a envoyé entre les barreaux, parce que lui seul y passait, couvrir la dernière lampe. Il tient sa petite cloche au-dessus de la flamme, comme les grands tiennent la leur, et il n'y arrive pas.
 * Tout se voit de profil : la flamme devant lui, la grille dans son dos. Une idée par temps : la lumière fait mal à l'homme couché ; la cloche, il ne peut pas ; le châle ouvert, et l'homme dort ; il s'en va, et la lumière revient.
 * Le troisième temps est LE plan : le plus long, le plus grand, et tout le reste s'y tait. À la fin, la lampe brûle toujours, et la petite cloche est par terre à côté.
 */
import type { DrawSprite, Frame, MusicId, Puppet, SfxId, Silence } from '../core/types';
import { attache, CLOCHE_POSEE, FLAMME, GRILLE, petit, PUPPET_ANIMS, SOL } from '../puppets/index';
import type { EchoScene, Script } from './api';
import { Chale, rayon } from './lampes.chale';
import { LAMPES_GEO as G } from './lampes.room';
import { souvenir } from './seuil.dessins';
import { joue, pendant } from './seuil.echos';

/** Ce que le souvenir emprunte au lieu. */
export interface Regie {
  musique(id: MusicId, fondu: number): void;
  silence(q: Silence | null, retour?: number): void;
  /** l'ombre couchée d'aujourd'hui s'efface pendant qu'on se souvient, 0..1 */
  couche(k: number): void;
  /** la flamme de la pièce, qui est aussi celle du souvenir : 1 comme aujourd'hui, 0 étouffée ; null, on la rend au lieu */
  flamme?(k: number | null): void;
}
const MUR = G.loge.n, PAS = 1 / 60, LUI = petit(3), T = G.trappe;
/** `LAMPE` : la marionnette de la lampe la porte un peu devant son point d'appui. */
const LAMPE = 7;
/** De gauche à droite : l'homme couché, la lampe, le garçon (`ouvre` : assez près d'elle pour que l'étoffe la cache tout entière), l'échelle, elle, puis les barreaux et celui qui l'a envoyé. */
const X = { homme: G.couche.ombre, lampe: G.lampe.x - 2, petit: G.lampe.x - 2 + FLAMME * LUI.scale, ouvre: G.lampe.x + 7, /** là où il pose la cloche, à côté de la lampe : la vraie y est encore */ pose: G.lampe.x + 13 + SOL * LUI.scale, elle: G.chaise.x, barreaux: 938, maitre: 938 + GRILLE };
/** assez écartés pour qu'on voie, entre deux barreaux, ce qui est gravé sur la cloche */
const ECART = 21, FER = souvenir(ECART * 2 + 2, 118, (x, z) => x % ECART < 2 || z === 12 || z === 100);
/** L'échelle passe par la trappe : ce qui est au-dessus de `HAUT` est déjà dans le trou. `libre` : de combien ses pieds ont quitté le sol. Une corde pend dessous, jusqu'à hauteur de main. */
const HAUT = T.z0 + 6, BOUT = 38, COUPES = new Map<number, Frame>();
const echelleA = (libre: number): Frame => { const h = Math.max(1, HAUT - Math.round(libre)); let f = COUPES.get(h); if (!f) COUPES.set(h, f = souvenir(16, h, (x, z) => x < 2 || x > 13 || z % 13 === 6)); return f; };
const corde = (bas: number): Frame => { const h = -Math.max(1, HAUT - Math.round(bas)); let f = COUPES.get(h); if (!f) COUPES.set(h, f = souvenir(1, -h, () => true)); return f; };

/** Le geste `se_detend` de l'homme couché : on le parcourt nous-mêmes, d'où le bras quitte les yeux (`de`) jusqu'où il dort. */
const DORT = { de: 4, a: 28, duree: 4.2, tient: 2.6 };

export function refus(r: Regie): EchoScene {
  return {
    // la page s'écrit dès qu'on l'a vu : un vieil homme, un bras sur les yeux
    id: 'refus', at: { x: G.chaise.x, y: G.chaise.y + 14 }, r: 60, gravure: { x: 917, y: MUR, z: 66, m: 'dossier' }, sketches: ['chaise_vide'],
    *play(w) {
      const son = (id: SfxId, x: number, gain = 1, rate = 1, takes?: number[]) => { w.audio.sfx(id, { x, y: MUR, gain, rate, takes }); }, qui = (id: string, q: Pick<Puppet, 'kind' | 'x' | 'anim' | 'facing'> & Partial<Puppet>) => w.puppet('refus_' + id, { screenId: 'chevet', alpha: 0, ...q });
      const fer: DrawSprite = { frame: FER, x: X.barreaux + ECART, y: MUR + 1, z: 0, alpha: 0 }, echelle: DrawSprite = { frame: echelleA(HAUT - 1), x: T.x, y: MUR + .5, z: HAUT - 1, alpha: 0 }, fil: DrawSprite = { frame: corde(BOUT), x: T.x - 2, y: MUR + .5, z: BOUT, alpha: 0 };
      const feu: DrawSprite = { frame: rayon(0), x: X.lampe, y: MUR + .3, z: 7, alpha: 0 };
      /** ses pieds à cette hauteur ; la corde va de sa main au premier barreau */
      const hisse = (z: number, main: number) => { echelle.z = Math.round(z); echelle.frame = echelleA(z); echelle.alpha = z < HAUT - 1 ? .9 : 0; fil.z = Math.round(main); fil.frame = corde(main); fil.alpha = z > main + 1 ? .9 : 0; };
      /** le râtelier d'aujourd'hui est juste devant : on voit au travers le temps du souvenir */
      const devant = w.objects.find(o => o.model === 'ratelier'), voile = (k: number) => { if (devant) devant.trame = k ? 1.6 * k : undefined; };
      r.musique('echo', 1.2); w.camera.focus = { x: 872, y: MUR };
      const homme = qui('homme', { kind: 'souffrant', x: X.homme, z: G.couche.z - 7, scale: G.couche.scale, anim: 'bras_sur_yeux', facing: 1 }), lampe = qui('lampe', { kind: 'lampe', x: X.lampe - LAMPE, anim: 'posee', facing: 1 }), elle = qui('elle', { kind: 'voisin', x: X.elle, anim: 'de_cote', facing: -1, forme: 10 });
      const maitre = qui('maitre', { kind: 'geant', x: X.maitre, anim: 'envoie', facing: -1, forme: 1 }), lui = qui('petit', { kind: 'garcon', x: X.petit, anim: 'tient_cloche', facing: -1, ...petit(3, 'mains') }), chale = new Chale(lui, MUR);
      w.extraSprites.push(feu, chale.s, echelle, fil, fer);
      // la lumière, d'un bout à l'autre : `clair` 1 elle lui arrive dans les yeux, 0 l'étoffe l'arrête. Les traits d'or et la pièce entière disent la même chose
      let clair = 0, vit = true, t = 0; const arret = w.run((function* (): Script { while (vit) { t += PAS; feu.frame = rayon(t); feu.alpha = .8 * clair; chale.suivre(PAS); yield 0; } })());
      const lumiere = (k: number) => { clair = k; r.flamme?.(.14 + .86 * k); };
      /** il marche jusque-là */
      const va = function* (x: number, anim: string, allure = 1): Script { const s = Math.sign(x - lui.x) as 1 | -1 | 0; if (!s) return; joue(lui, anim, 0, s); lui.allure = allure; const v = PUPPET_ANIMS.garcon[anim]!.vitesse! * LUI.scale * PAS * allure; while (Math.abs(x - lui.x) > v) { lui.x += s * v; yield 0; } lui.x = x; lui.allure = 1; };
      try {
        const tous = [homme, lampe, elle, maitre, lui]; yield* pendant(1.2, k => { for (const q of tous) q.alpha = k; fer.alpha = k; fil.alpha = .9 * k; r.couche(1 - k); voile(k); lumiere(k); }); yield .4;
        // 1. la lumière lui fait mal : il se tourne, les deux bras sur la tête
        joue(homme, 'detourne'); son('sufferer_moan', homme.x, .8); yield* pendant(.7, k => { r.flamme?.(1 + .3 * Math.sin(k * Math.PI)); }); yield .7;
        // 2. on l'a envoyé la couvrir : la cloche au-dessus de la flamme, et il ne peut pas
        joue(lui, 'hesite', .3); son('boy_breath', lui.x, .5, 1, [1]); yield 1; joue(maitre, 'appuie'); yield 1.9; son('boy_breath', lui.x, 1, 1, [2]); lui.lookAt = { x: X.elle + 14, z: 42 }; yield .7;
        // elle lui prend les mains, et lui met son châle sur les épaules
        yield* va(X.pose, 'marche_cloche'); joue(lui, 'tient_cloche'); joue(elle, 'prend_mains', .5); elle.lookAt = { x: lui.x + 3, z: 30 }; yield .9; son('mains_prises', (lui.x + elle.x) / 2, .6); yield .5; son('cape', lui.x, .5); yield* pendant(.6, k => { chale.s.alpha = k; }); yield .3;
        // la cloche, par terre, à côté de la flamme. Pas dessus
        lui.lookAt = elle.lookAt = undefined; joue(lui, 'pose_cloche', .2, -1); lui.allure = 1.5; r.musique('silence', 1.6); yield .55; son('bell', lui.x, .22, 1.7); son('item_put', lui.x, .4, 1.2); yield .85; lui.allure = 1; joue(elle, 'de_cote');
        const laissee = qui('cloche', { kind: 'garcon', x: lui.x - SOL * LUI.scale, anim: 'debout', facing: -1, ...CLOCHE_POSEE, alpha: 1 }); lui.forme = LUI.forme;
        // 3. LE plan. Il ouvre l'étoffe devant la flamme : la nuit tombe sur l'homme, le bras quitte ses yeux, et il dort
        yield* va(X.ouvre, 'marche'); joue(lui, 'ouvre', 0, -1); yield .75; son('cape', lui.x, 1, .8); yield* pendant(.5, k => { lumiere(1 - k * k * (3 - 2 * k)); }); yield .35;
        joue(homme, 'se_detend', DORT.de); homme.allure = 0; son('sufferer_breath', homme.x, .8, 1, [3]); yield* pendant(DORT.duree, k => { homme.animTime = DORT.de + (DORT.a - DORT.de) * k; }); son('sufferer_breath', homme.x, .7, 1, [4]); yield DORT.tient;
        // 4. derrière la grille on s'impatiente ; il a peur, il lâche : la lumière revient, et le bras aussi
        son('bell', X.barreaux, .5, .7); w.camera.shake(.4, .15); joue(lui, 'ouvre', 1.1); lui.allure = -1.8; yield* pendant(.4, k => { lumiere(k); chale.s.alpha = 1 - k * k; }); lui.allure = 1; homme.allure = .95; joue(homme, 'sursaut'); son('sufferer_moan', homme.x, .8, 1.12); yield .9; homme.allure = 1; joue(homme, 'bras_sur_yeux');
        // il s'en va par le haut, vite, et l'échelle avec lui
        lui.lookAt = { x: T.x + 20, z: T.z0 }; yield* va(T.x - 8, 'marche'); lui.lookAt = undefined; joue(lui, 'tire_corde', .3, 1); lui.allure = 1.6; const main = () => Math.min(BOUT, attache(lui, 'main')!.z - 3); yield .4;
        son('step_wood', T.x, .9, .7); yield* pendant(.45, k => { hisse((HAUT - 1) * (1 - k * k), main()); }); son('knock', T.x, .5, .9); yield .2;
        joue(lui, 'grimpe', 0, 1); lui.allure = 2.6; const monte = PUPPET_ANIMS.garcon.grimpe!.monte! * LUI.scale * 2.6 * PAS; for (let n = 0; lui.z < T.z0 + 4; n++) { lui.z += monte; if (n % 17 === 12) son('step_wood', T.x, .35, 1.2); lui.alpha = Math.min(1, (T.z0 + 4 - lui.z) / 14); yield 0; } w.removePuppet('refus_petit');
        // là-haut on la remonte d'un trait ; la corde a cassé, elle tombe. Personne ne passera plus par là
        son('step_wood', T.x, .7, 1); yield* pendant(.5, k => { hisse((HAUT - 1) * k * (2 - k), HAUT); }); echelle.alpha = 0; son('grip', T.x, .5, .8); fil.frame = corde(HAUT - 34); fil.alpha = .9; yield* pendant(.42, k => { fil.z = (HAUT - 34) * (1 - k * k); }); son('item_drop', T.x, .35, .8); yield* pendant(.5, k => { fil.alpha = .9 * (1 - k); });
        // personne ne court après lui. Contre les barreaux, une cloche s'appuie
        joue(maitre, 'appuie', 1.4); yield .8; son('bell', X.barreaux, .3, .7); yield 1.5;
        yield* pendant(1.2, k => { for (const q of [homme, elle, maitre]) q.alpha = 1 - k; fer.alpha = 1 - k; lumiere(1); clair = 1 - k; }); yield .3; yield* pendant(1, k => { lampe.alpha = laissee.alpha = 1 - k; r.couche(k); voile(1 - k); });
      } finally {
        vit = false; arret(); const miens = [fer, echelle, fil, feu, chale.s]; for (const id of ['homme', 'lampe', 'elle', 'maitre', 'petit', 'cloche']) w.removePuppet('refus_' + id); w.extraSprites = w.extraSprites.filter(d => !miens.includes(d)); r.couche(1); r.flamme?.(null); voile(0); w.camera.focus = null; r.silence(null, 1.5); r.musique('lampes', 3);
      }
    },
  };
}
