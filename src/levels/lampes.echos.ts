/**
 * LE REFUS. On l'a envoyé entre les barreaux, parce que lui seul y passait, couvrir la dernière lampe. Il tient sa petite cloche au-dessus de la flamme, comme les grands tiennent la leur, et il n'y arrive pas.
 * Tout se voit de profil : la flamme devant lui, la grille dans son dos. À la fin, la lampe brûle toujours, et la petite cloche est par terre à côté.
 */
import type { DrawSprite, Frame, MusicId, Puppet, SfxId, Silence } from '../core/types';
import { attache, CLOCHE_POSEE, FLAMME, GRILLE, petit, PUPPET_ANIMS, SOL } from '../puppets/index';
import type { EchoScene, Script } from './api';
import { LAMPES_GEO as G } from './lampes.room';
import { souvenir } from './seuil.dessins';
import { joue, pendant } from './seuil.echos';

/** Ce que le souvenir emprunte au lieu. */
export interface Regie {
  musique(id: MusicId, fondu: number): void;
  silence(q: Silence | null, retour?: number): void;
  /** l'ombre couchée d'aujourd'hui s'efface pendant qu'on se souvient, 0..1 */
  couche(k: number): void;
}
const MUR = G.loge.n, PAS = 1 / 60, LUI = petit(3), T = G.trappe;
/** `LAMPE` : la marionnette de la lampe la porte un peu devant son point d'appui. */
const LAMPE = 7;
/** De gauche à droite : l'homme couché, la lampe, le garçon, l'échelle, elle, puis les barreaux et celui qui l'a envoyé. */
const X = { homme: G.couche.x, lampe: G.lampe.x - 2, petit: G.lampe.x - 2 + FLAMME * LUI.scale, /** là où il pose la cloche, à côté de la lampe : la vraie y est encore */ pose: G.lampe.x + 13 + SOL * LUI.scale, elle: G.chaise.x, barreaux: 938, maitre: 938 + GRILLE };
/** assez écartés pour qu'on voie, entre deux barreaux, ce qui est gravé sur la cloche */
const ECART = 21, FER = souvenir(ECART * 2 + 2, 118, (x, z) => x % ECART < 2 || z === 12 || z === 100);
/** L'échelle passe par la trappe : ce qui est au-dessus de `HAUT` est déjà dans le trou. `libre` : de combien ses pieds ont quitté le sol. Une corde pend dessous, jusqu'à hauteur de main. */
const HAUT = T.z0 + 6, BOUT = 38, COUPES = new Map<number, Frame>();
const echelleA = (libre: number): Frame => { const h = Math.max(1, HAUT - Math.round(libre)); let f = COUPES.get(h); if (!f) COUPES.set(h, f = souvenir(16, h, (x, z) => x < 2 || x > 13 || z % 13 === 6)); return f; };
const corde = (bas: number): Frame => { const h = -Math.max(1, HAUT - Math.round(bas)); let f = COUPES.get(h); if (!f) COUPES.set(h, f = souvenir(1, -h, () => true)); return f; };

export function refus(r: Regie): EchoScene {
  return {
    id: 'refus', at: { x: G.chaise.x, y: G.chaise.y + 14 }, r: 60, plume: { x: 917, y: MUR, z: 66 }, sketches: [],
    *play(w) {
      const son = (id: SfxId, x: number, gain = 1, rate = 1, takes?: number[]) => { w.audio.sfx(id, { x, y: MUR, gain, rate, takes }); }, qui = (id: string, q: Pick<Puppet, 'kind' | 'x' | 'anim' | 'facing'> & Partial<Puppet>) => w.puppet('refus_' + id, { screenId: 'chevet', alpha: 0, ...q });
      const fer: DrawSprite = { frame: FER, x: X.barreaux + ECART, y: MUR + 1, z: 0, alpha: 0 }, echelle: DrawSprite = { frame: echelleA(HAUT - 1), x: T.x, y: MUR + .5, z: HAUT - 1, alpha: 0 }, fil: DrawSprite = { frame: corde(BOUT), x: T.x - 2, y: MUR + .5, z: BOUT, alpha: 0 }; w.extraSprites.push(echelle, fil, fer);
      /** ses pieds à cette hauteur ; la corde va de sa main au premier barreau */
      const hisse = (z: number, main: number) => { echelle.z = Math.round(z); echelle.frame = echelleA(z); echelle.alpha = z < HAUT - 1 ? .9 : 0; fil.z = Math.round(main); fil.frame = corde(main); fil.alpha = z > main + 1 ? .9 : 0; };
      /** le râtelier d'aujourd'hui est juste devant : on voit au travers le temps du souvenir */
      const devant = w.objects.find(o => o.model === 'ratelier'), voile = (k: number) => { if (devant) devant.trame = k ? 1.4 * k : undefined; };
      r.musique('echo', 1.2); w.camera.focus = { x: 872, y: MUR };
      try {
        const homme = qui('homme', { kind: 'souffrant', x: X.homme, z: G.couche.z - 7, anim: 'bras_sur_yeux', facing: 1 }), lampe = qui('lampe', { kind: 'lampe', x: X.lampe - LAMPE, anim: 'posee', facing: 1 }), elle = qui('elle', { kind: 'voisin', x: X.elle, anim: 'de_cote', facing: -1, forme: 10 });
        const maitre = qui('maitre', { kind: 'geant', x: X.maitre, anim: 'envoie', facing: -1, forme: 1 }), lui = qui('petit', { kind: 'garcon', x: X.petit, anim: 'tient_cloche', facing: -1, ...petit(3, 'mains') });
        const tous = [homme, lampe, elle, maitre, lui]; yield* pendant(1.2, k => { for (const q of tous) q.alpha = k; fer.alpha = k; fil.alpha = .9 * k; r.couche(1 - k); voile(k); }); yield .7;
        // il lève la cloche au-dessus de la flamme ; derrière la grille, la main qui montrait se retire
        joue(lui, 'hesite'); son('boy_breath', lui.x, .5, 1, [1]); yield 1.2; joue(maitre, 'appuie'); maitre.allure = .8; yield 2.1; son('boy_breath', lui.x, .7, 1, [2]); lui.lookAt = undefined; yield 3.3; son('sufferer_breath', homme.x, .5, 1, [1]); joue(homme, 'detourne'); yield .8;
        // il regarde la flamme, puis le vieil homme, puis elle
        lui.lookAt = { x: homme.x + 21, z: 16 }; yield 1.4; joue(lui, 'tient_cloche', 0, 1); lui.lookAt = { x: X.elle + 14, z: 42 }; yield .9;
        // il va vers elle, tout doucement : la flamme est derrière lui
        joue(lui, 'marche_cloche'); const v = PUPPET_ANIMS.garcon.marche_cloche!.vitesse! * LUI.scale * PAS * .8; lui.allure = .8; while (lui.x < X.pose) { lui.x = Math.min(X.pose, lui.x + v); yield 0; } joue(lui, 'tient_cloche'); lui.allure = 1; yield .3;
        // elle lui prend les deux mains
        joue(elle, 'prend_mains'); elle.lookAt = { x: lui.x + 3, z: 30 }; yield 1.4; son('mains_prises', (lui.x + elle.x) / 2, .6); yield 2.9;
        // il pose la cloche par terre, à côté de la flamme. Pas dessus
        lui.lookAt = undefined; elle.lookAt = undefined; joue(elle, 'de_cote'); yield .5;
        joue(lui, 'tient_cloche', 0, -1); yield .55; joue(lui, 'pose_cloche'); r.musique('silence', 2.5); yield 1; son('bell', lui.x, .22, 1.7); son('item_put', lui.x, .4, 1.2); yield 1.3;
        const laissee = qui('cloche', { kind: 'garcon', x: lui.x - SOL * LUI.scale, anim: 'debout', facing: -1, ...CLOCHE_POSEE, alpha: 1 }); lui.forme = LUI.forme; joue(lui, 'debout'); yield .5;
        // la trappe, là-haut. Il ne se retourne pas
        lui.lookAt = { x: T.x + 20, z: T.z0 }; yield .6; const pied = T.x - 8; joue(lui, 'marche', 0, pied > lui.x ? 1 : -1); while (Math.abs(pied - lui.x) > .4) { lui.x += Math.sign(pied - lui.x) * Math.min(.4, Math.abs(pied - lui.x)); yield 0; }
        // il tire la corde à deux fois : l'échelle descend
        lui.lookAt = undefined; joue(lui, 'tire_corde', 0, 1); const main = () => Math.min(BOUT, attache(lui, 'main')!.z - 3); yield .7;
        son('step_wood', T.x, .4, .8); yield* pendant(.45, k => { hisse(HAUT - 1 - 24 * k * (2 - k), main()); }); yield* pendant(.45, () => { hisse(HAUT - 25, main()); });
        // au second coup elle vient toute seule, jusqu'au sol
        son('step_wood', T.x, .4, .7); yield* pendant(.55, k => { hisse((HAUT - 25) * (1 - k * k), main()); }); son('knock', T.x, .5, .9); yield .4;
        joue(lui, 'grimpe', 0, 1); lui.allure = 1.7; const monte = PUPPET_ANIMS.garcon.grimpe!.monte! * LUI.scale * 1.7 * PAS; for (let n = 0; lui.z < T.z0 + 4; n++) { lui.z += monte; if (n % 26 === 18) son('step_wood', T.x, .35, 1.2); lui.alpha = Math.min(1, (T.z0 + 4 - lui.z) / 14); yield 0; } w.removePuppet('refus_petit');
        // et de là-haut il la remonte, à bout de bras, par trois fois
        yield .35; for (const [de, a] of [[0, 27], [27, 56], [56, HAUT - 1]] as const) { son('step_wood', T.x, .35, 1); yield* pendant(.34, k => { hisse(de + (a - de) * k * (2 - k), HAUT); }); yield .16; }
        // personne ne court après lui. Contre les barreaux, une cloche s'appuie
        maitre.allure = 1; joue(maitre, 'appuie', 1.4); yield 1.2; son('bell', X.barreaux, .3, .7); yield .42; son('bell', X.barreaux, .1, 2.1); yield 1.8;
        yield* pendant(1.6, k => { for (const q of [homme, elle, maitre]) q.alpha = 1 - k; fer.alpha = 1 - k; }); yield .8; yield* pendant(1.4, k => { lampe.alpha = laissee.alpha = 1 - k; r.couche(k); voile(1 - k); });
      } finally {
        for (const id of ['homme', 'lampe', 'elle', 'maitre', 'petit', 'cloche']) w.removePuppet('refus_' + id); w.extraSprites = w.extraSprites.filter(d => d !== fer && d !== echelle && d !== fil); r.couche(1); voile(0); w.camera.focus = null; r.silence(null, 1.5); r.musique('lampes', 3);
      }
    },
  };
}
