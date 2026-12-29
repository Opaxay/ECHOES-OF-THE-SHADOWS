/** LES GESTES DU GARÇON AUX CLOCHES. Les autres lui viennent de l'enfant (garcon.ts). */
import type { PuppetPose } from '../core/types';
import { pas, vitesse } from './humain';
import { atelier, lisse, TAU, type Anim } from './pose';

/** la cloche entre ses deux mains, contre son ventre */
const TIENT: PuppetPose = { cm: 1, c1: 0, c2: 0, m1x: 6.6, m1y: -6.6, a1: 60, k1: 1, o1: 0, m2x: 7.8, m2y: -6, a2: 60, k2: 1, o2: 0.2, bust: 1, dos: 4, clou: 0 };
/** Le clou travaille par salves : quatre traits, une pause. Rend 0..1 selon l'heure du geste `lit_grave`. */
const SALVE = 1.5;
export const grave = (t: number) => { const u = t % SALVE; return lisse(0, 0.12, u) * (1 - lisse(1.05, 1.18, u)); };
/** où il la pose, devant lui (px à l'échelle 1) */
export const SOL = 12;
/** à portée de la flamme qu'il doit couvrir, devant lui (px à l'échelle 1) */
export const FLAMME = 14;
/** accroupi, les deux mains sur elle, elle touche le sol */
const BAS: PuppetPose = { by: 6.4, bx: -1, bust: 34, dos: 14, tete: 34, c1: 1, c2: 1, t1x: SOL - 1.4, t1y: 7, t2x: SOL + 1.4, t2y: 7, a1: 150, a2: 150, csx: SOL, clou: 0 };
/** les bras tendus, la cloche au-dessus de la flamme */
const DESSUS: PuppetPose = { cm: 1, c1: 1, c2: 1, t1x: FLAMME - 1.6, t1y: 29, t2x: FLAMME + 1, t2y: 29, a1: 80, a2: 80, clou: 0, bust: 6, dos: 5 };
/** assis dans un lit, les jambes sous la couverture ; l'origine est posée sur le matelas */
const LIT: PuppetPose = { by: 2.6, bx: 0, bust: 6, dos: 9, cou: 6, tete: 6, f1x: 9.6, f2x: 9, g1: 0.5, g2: 0.5, m1x: 5, m1y: -8, m2x: 6, m2y: -7.4, drap: 1, dbord: 1.5, clou: 1 };
const COUCHE: PuppetPose = { by: 2.6, bx: 0, bust: -84, dos: 2, cou: 8, tete: -66, f1x: 9.6, f2x: 9, g1: 0.5, g2: 0.5, m1x: 6, m1y: 1.4, m2x: 5.4, m2y: 1, drap: 1, dbord: -8.5, clou: 0 };

export function JEU(base: PuppetPose, descend: Anim): Record<string, Anim> {
  const { cles } = atelier(base);
  return {
    tient_cloche: cles(6, true, [[0, TIENT], [1.8, { bx: 0.5, tete: 14 }], [2.8, { tete: 16, m1y: -6.2, m2y: -5.6 }], [4.4, { bx: -0.4, tete: -6 }], [5.2, { tete: -4 }]]),
    marche_cloche: { duree: 0.72, boucle: true, vitesse: vitesse(4.3, 0.6, 0.72), jeu: (t, q) => { const f = t / 0.72, c = Math.cos(f * TAU * 2 - 0.5); Object.assign(q, TIENT, { bust: 4, tete: 5, by: 11.9 }); q.m1y! -= 0.4 * c; q.m2y! -= 0.4 * c; pas(f, q, 4.3, 2.2, { bob: 0.7 }); } },

    // ── ce qu'il fait de sa cloche ──
    // il s'accroupit et la pose devant lui, à SOL px ; à 'pose' elle ne bouge plus
    pose_cloche: cles(2.3, false, [[0, { ...TIENT, cs: 0, csx: SOL, t1x: 7, t1y: 13, t2x: 9.6, t2y: 13.4 }], [0.95, { ...BAS, cm: 1, cs: 0 }], [1.05, { ...BAS, cm: 0, cs: 1 }], [1.3, { t1y: 7, t2y: 7, by: 6.4, tete: 36 }], [1.6, { c1: 1, c2: 1, t1x: 9, t2x: 10.6 }], [2.2, { c1: 0, c2: 0, by: 11.9, bx: 0, bust: 1, dos: 4, tete: 18, m1x: 1.6, m1y: -10.6, m2x: 2.4, m2y: -10.4, a1: 0, a2: 0 }], [2.3, { cs: 1, cm: 0 }]], { evts: [{ t: 1, nom: 'pose' }] }),
    // il la reprend par l'anse, au bout du bras, et la secoue deux fois ; il finit en la tenant à deux mains
    reprend_sonne: cles(3.2, false, [[0, { cs: 1, cp: 0, cm: 0, csx: SOL, clou: 0, c1: 0, c2: 0, t1x: 9, t1y: 16, a1: 120 }], [0.55, { c1: 1, t1x: SOL, t1y: 15, bust: 12, tete: 24, o1: 0, cs: 1, cp: 0 }], [0.65, { cs: 0, cp: 1 }], [1.05, { t1x: 12, t1y: 25, bust: -2, tete: -6 }], [1.2, { t1x: 14 }], [1.36, { t1x: 9 }], [1.52, { t1x: 14 }], [1.68, { t1x: 9.6 }], [1.9, { t1x: 11.4, t1y: 24, cp: 1, cm: 0, c2: 0, t2x: 10, t2y: 14 }], [2.4, { bust: 0, tete: 6, a1: 100 }], [2.9, { ...TIENT, cp: 0, c1: 1, t1x: 7, t1y: 13, c2: 1, t2x: 9.6, t2y: 13.4 }], [3.2, { c1: 0, c2: 0, a1: 60 }]], { evts: [{ t: 1.2, nom: 'sonne' }, { t: 1.52, nom: 'sonne' }] }),
    // la même chose quand il l'avait déjà dans les mains, puis il s'en coiffe : à la fin elle est sur sa tête
    sonne_coiffe: cles(4, false, [
      [0, { ...TIENT, cp: 0, ct: 0, t1x: 7, t1y: 13, t2x: 9.6, t2y: 13.4 }], [0.35, { c1: 1, t1x: 9, t1y: 21, cm: 1, cp: 0 }], [0.5, { cm: 0, cp: 1 }], [0.85, { t1x: 12, t1y: 26, bust: -2, tete: -8 }], [1, { t1x: 14.4 }], [1.16, { t1x: 9 }], [1.32, { t1x: 14.4 }], [1.48, { t1x: 9.6 }], [1.8, { t1x: 12, t1y: 26 }],
      [2.1, { c2: 1, cp: 1, cm: 0, t2x: 9.6, t2y: 18 }], [2.35, { cp: 0, cm: 1, t1x: 10, t1y: 24, t2x: 12, t2y: 24, bust: 0 }], [2.95, { t1x: 0.4, t1y: 32.6, t2x: 3.4, t2y: 32.6, cm: 1, ct: 0, tete: 0 }], [3.25, { cm: 0, ct: 1, tete: 6 }], [3.34, { t1x: 0.4, t1y: 32, t2x: 3.4, t2y: 32 }], [3.58, { t1x: 7, t1y: 25, t2x: 8.4, t2y: 25 }], [3.82, { t1x: 4.6, t1y: 16, t2x: 5.4, t2y: 16, c1: 1, c2: 1 }], [4, { c1: 0, c2: 0, m1x: 1.6, m1y: -10.6, m2x: 2.4, m2y: -10.4, a1: 0, a2: 0, k1: 1, k2: 1, dos: 3, tete: 0, bust: 1 }]], { evts: [{ t: 1, nom: 'sonne' }, { t: 1.32, nom: 'sonne' }, { t: 3.2, nom: 'coiffe' }] }),
    // du bout de son clou, trois petits coups sur le bronze
    tape_trois: cles(2.6, false, [[0, { ...TIENT, cg: 0, clou: 0 }], [0.4, { cg: 1, cm: 0, clou: 1, m1x: 3.4, m1y: -3, a1: 80, ac: 10, m2x: 8.4, m2y: -5.4, tete: 18 }], ...[0.72, 1.14, 1.56].flatMap(t => [[t - 0.14, { m1x: 2.6, m1y: -2.4 }], [t, { m1x: 5, m1y: -5.2 }, 'choc'], [t + 0.12, { m1x: 3.2, m1y: -3.6 }]] as [number, PuppetPose, 'choc'?][]), [1.9, { cg: 1, cm: 0, clou: 1, m1x: 3.2, tete: 18, ac: 10 }], [2.6, { ...TIENT, cg: 0, tete: 2 }]], { evts: [0.72, 1.14, 1.56].map(t => ({ t, nom: 'tape' })) }),
    // à bout de bras, deux fois, comme on lève une lampe
    leve_deux: cles(3.2, false, [[0, { ...TIENT, tete: 0 }], [0.2, { by: 11.2, bust: 5 }], [0.65, { m1x: 6, m1y: 7.4, m2x: 7.6, m2y: 7.8, by: 12.2, bust: -4, tete: -18 }], [0.95, { m1y: 6.8, m2y: 7.2 }], [1.4, { m1x: 6.8, m1y: -4, m2x: 8, m2y: -3.4, bust: 0, tete: -4, by: 11.6 }], [1.9, { m1x: 6, m1y: 8, m2x: 7.6, m2y: 8.4, by: 12.6, bust: -4, tete: -20, f1a: -20, f2a: -20 }], [2.4, { m1y: 7.4, m2y: 7.8, by: 12.4, f1a: -18, f2a: -18 }], [3.2, { ...TIENT, by: 11.9, f1a: 0, f2a: 0, tete: 0 }]], { evts: [{ t: 0.6, nom: 'leve' }, { t: 1.86, nom: 'leve' }] }),
    // il la descend sur une flamme qui n'est pas là, tout doucement, jusqu'au sol, et ses mains restent dessus
    couvre_sol: cles(3, false, [[0, { ...TIENT, cs: 0, csx: SOL, t1x: 7, t1y: 13, t2x: 9.6, t2y: 13.4 }], [0.8, { c1: 1, c2: 1, t1x: SOL - 1.4, t1y: 21, t2x: SOL + 1.4, t2y: 21, by: 11.9, bust: 8, tete: 18 }], [2.2, { ...BAS, cm: 1, cs: 0 }], [2.4, { cm: 0, cs: 1 }], [3, { ...BAS, tete: 42, cm: 0, cs: 1 }]], { evts: [{ t: 2.25, nom: 'pose' }] }),
    // accroupi, ses mains sur elle ; il se relève quand on lui touche la tête
    // une corde pend devant lui. Sur la pointe des pieds, il l'attrape haut, et la descend à deux fois
    tire_corde: cles(2.4, false, [[0, { c1: 0, c2: 0, t1x: 6, t1y: 24, t2x: 5, t2y: 21, a1: 10, a2: 10, clou: 0 }], [0.5, { c1: 1, c2: 1, t1x: 6, t1y: 37, t2x: 6, t2y: 33.6, by: 13.4, f1a: -30, f2a: -30, tete: -26, bust: -2 }], [0.7, { t1y: 37.4, t2y: 34 }], [1.15, { t1y: 21, t2y: 17.6, by: 11, f1a: 0, f2a: 0, tete: -14, bust: 5 }], [1.5, { t1y: 34, t2y: 21, by: 12.2, tete: -22, bust: 0 }], [1.62, { t2y: 30.4 }], [2.1, { t1x: 6, t2x: 6, t1y: 15, t2y: 12, by: 10.6, bust: 9, tete: -8, c1: 1, c2: 1 }], [2.4, { c1: 0.3, c2: 0.3, by: 11.9, bust: 1, tete: 0, a1: 0, a2: 0 }]], { evts: [{ t: 0.7, nom: 'tire' }, { t: 1.6, nom: 'tire' }] }),
    // une étoffe sur les épaules : il se ramasse, puis l'ouvre d'un coup, à bout de bras, devant et derrière lui ; et il tient. L'étoffe est au lieu, de `main` à `main2`
    ouvre: cles(3.4, false, [[0, { c1: 1, c2: 1, t1x: 5, t1y: 19, t2x: 2.6, t2y: 18.6, k1: 1, k2: 1, a1: 40, a2: 40, clou: 0, by: 11.9, tete: 12 }], [0.45, { t1x: 4, t1y: 17, t2x: 1, t2y: 17, by: 10.6, bust: 10, tete: 16 }], [1.1, { t1x: 14, t1y: 28, t2x: -10.6, t2y: 26, k1: -1, k2: -1, a1: 100, a2: -100, by: 13, bust: -2, tete: -4, f1a: -20, f2a: -20 }], [1.5, { t1y: 26.6, t2y: 24.8, by: 12.2, bust: 1, tete: 8, f1a: 0, f2a: 0 }], [3.4, { t1x: 14, t1y: 26.8, t2x: -10.6, t2y: 25, tete: 12 }]], { evts: [{ t: 0.8, nom: 'ouvre' }] }),
    se_releve: cles(1.4, false, [[0, { ...BAS, cs: 1, cm: 0, tete: 42 }], [0.4, { c1: 1, c2: 1, bust: 30 }], [1, { by: 11.9, bx: 0, bust: 0 }], [1.4, { c1: 0, c2: 0, dos: 4, tete: -10, m1x: 1.6, m1y: -10.6, m2x: 2.4, m2y: -10.4, a1: 0, a2: 0 }]]),
    sur_elle: cles(5, true, [[0, { ...BAS, cs: 1, cm: 0, tete: 42 }], [2.4, { tete: 38 }]]),

    // ── ce qu'on lui demande, et qu'il ne peut pas ──
    // les bras tendus au-dessus de la flamme (FLAMME px devant lui) ; il descend, il s'arrête ; il recommence, moins bas ; il reste là
    hesite: cles(9, false, [
      [0, { ...TIENT, t1x: 7, t1y: 13, t2x: 9.6, t2y: 13.4, trem: 0 }], [1.1, { ...DESSUS, tete: 12, trem: 0 }], [1.9, { t1y: 29, t2y: 29, tete: 22 }], [3.1, { t1y: 23, t2y: 23, bust: 9, tete: 26 }], [3.5, { t1y: 22.4, t2y: 22.4, trem: 0.7 }], [4.3, { t1y: 26.4, t2y: 26.4, bust: 5, tete: 10, trem: 0.6 }], [5.2, { t1y: 26.4, t2y: 26.4, tete: 18 }], [6.2, { t1y: 24, t2y: 24, bust: 7, tete: 24 }], [6.8, { t1y: 24, t2y: 24, trem: 0.8 }], [7.8, { t1y: 27.6, t2y: 27.6, bust: 3, tete: 2, trem: 0.4 }], [9, { ...DESSUS, t1y: 27.6, t2y: 27.6, bust: 3, tete: 2, trem: 0.4 }]], { evts: [{ t: 3.3, nom: 'arrete' }, { t: 6.6, nom: 'arrete' }] }),
    // une main sur sa tête l'aplatit : il s'était mis sur la pointe des pieds
    toise: cles(8, false, [[0, { bust: 0, dos: 1, cou: 3, tete: 0, m1x: 0.6, m1y: -11, m2x: 0.2, m2y: -11 }], [0.7, { by: 13.6, f1a: -34, f2a: -34, bust: -2, tete: -6, ep: 0.8 }], [1.5, { by: 13.5, f1a: -33, f2a: -33 }], [1.85, { by: 11.7, f1a: 0, f2a: 0, bust: 0, tete: 2, ep: 0 }, 'choc'], [2.2, { by: 11.9 }], [8, { bust: 0, dos: 1, cou: 3, tete: 0, f1x: 2.2 }]], { evts: [{ t: 1.85, nom: 'plat' }] }),
    grimpe: { duree: descend.duree, boucle: true, monte: 14, jeu: (t, q) => { descend.jeu((descend.duree - t % descend.duree) % descend.duree, q); q.tete = -14 + 4 * Math.sin(t / descend.duree * TAU); q.clou = 0; } },

    // ── au lit : l'origine est sur le matelas, la tête du côté de son dos ──
    lit_assis: cles(5, true, [[0, LIT], [1.8, { tete: 0, bust: 7 }], [3.4, { tete: 9 }]]),
    lit_couche: cles(2.6, false, [[0, LIT], [0.4, { m1x: -3, m1y: -9, k1: -0.6, bust: 2 }], [1.5, { ...COUCHE, dbord: 1.5, tete: -50, k1: 0.4 }], [2, { tete: -66, dbord: 1.5 }], [2.6, { ...COUCHE, dbord: -8.5 }]]),
    lit_dort: cles(6, true, [[0, COUCHE], [3, { tete: -64, dbord: -8.3 }]]),
    // les yeux ouverts : il se redresse sur un coude, puis tout droit
    lit_redresse: cles(1.5, false, [[0, { ...COUCHE, clou: 0 }], [0.35, { tete: -30, dos: 14, m1x: -4, m1y: -5, k1: -0.7, dbord: -8 }], [1.05, { ...LIT, bust: 12, tete: 0 }], [1.5, LIT]]),
    // il grave là où il regarde (`lookAt`), par petits traits, la langue entre les dents
    lit_grave: cles(6, true, [[0, { ...LIT, bust: 15, dos: 12, tete: 14, c1: 1, t1x: 13, t1y: 14, a1: 80, o1: 0, ac: 6, vise: 1, m2x: 8.6, m2y: -6 }], [2.6, { tete: 19, bust: 17 }], [3, { bust: 14 }], [5.4, { tete: 14 }]], { fondu: 0.45, plus: (t, q) => { q.gratte = Math.sin(t % SALVE * TAU * 3.4) * 1.3 * grave(t); } }),
    lit_s_endort: cles(3.4, false, [[0, { ...LIT, bust: 18, dos: 14, tete: 14, m1x: 7, m1y: -7 }], [0.6, { bust: 10, tete: 34, dos: 16 }], [0.95, { tete: 6, bust: 8 }], [1.4, { m1x: 5, m1y: -8, clou: 1 }], [2.5, { ...COUCHE, dbord: 1, tete: -52 }], [3.4, COUCHE]]),
  };
}
