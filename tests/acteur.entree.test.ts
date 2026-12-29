/** L'entrée de l'Acteur : ce qui porte ne glisse pas, rien ne saute, et elle part de poses et finit sur des appuis qui existaient déjà. */
import { describe, expect, it } from 'vitest';
import type { Puppet, PuppetPose } from '../src/core/types';
import { articulations, attache, PUPPET_ANIMS, setAnim, updatePuppet } from '../src/puppets/index';

const DT = 1 / 60, DEPART = 200, A = PUPPET_ANIMS.acteur.entree!, NEZ = 4, F1 = 10, F2 = 12, MAIN = 8;
const naitre = (o: Partial<Puppet> = {}): Puppet => ({ kind: 'acteur', anim: 'pose', x: DEPART, z: 0, screenId: 'mur', scale: 1, facing: 1, animTime: 0, alpha: 1, eyes: 0, dread: 0, fin: true, ...o });
const passer = (p: Puppet, s: number) => { for (let i = 0; i < Math.round(s * 60); i++) updatePuppet(p, DT); return p; };
/** où sont ses articulations sur le mur, chemin compris */
const mur = (p: Puppet) => articulations(p).map(o => ({ u: (p.x - DEPART) * p.facing + o.u * p.scale, v: o.v * p.scale }));
const pose = (nom: string, t: number) => { const q: PuppetPose = {}; PUPPET_ANIMS.acteur[nom]!.jeu(t, q); return q; };
/** la plus grande secousse d'une articulation en une image, le nez à part */
function secousse(p: Puppet, s: number) { let av = mur(p), corps = 0, nez = 0; for (let i = 0; i < s * 60; i++) { updatePuppet(p, DT); const ici = mur(p); ici.forEach((o, k) => { const d = Math.hypot(o.u - av[k]!.u, o.v - av[k]!.v) / p.scale; if (k === NEZ) nez = Math.max(nez, d); else corps = Math.max(corps, d); }); av = ici; } return { corps, nez }; }

describe("l'Acteur : l'entrée", () => {
  it('un pied posé, une canne plantée ne bougent plus, quoi que fasse le corps', () => {
    for (const scale of [1, 1.5]) for (const facing of [1, -1] as const) {
      const p = passer(naitre({ scale, facing }), 1.5); setAnim(p, 'entree');
      const appuis: Record<string, { x0: number; x1: number; n: number }> = {}, q: PuppetPose = {}; let pas = 0, av = [0, 0, 0];
      for (let i = 0; i < 10 * 60; i++) {
        updatePuppet(p, DT); A.jeu(Math.min(p.animTime, A.duree), q); const l = mur(p), c = attache(p, 'canne')!, haut = [q.f1y!, q.f2y!, q.kl! > 0 ? 1 : q.ky!];
        [l[F1]!.u, l[F2]!.u, (c.x - DEPART) * facing].forEach((x, k) => {
          if (haut[k]! > 0.001) { av[k] = 1; return; } if (av[k]) { pas++; av[k] = 0; }
          const a = appuis[`${['f1', 'f2', 'canne'][k]} ${pas}`] ??= { x0: x, x1: x, n: 0 }; a.x0 = Math.min(a.x0, x); a.x1 = Math.max(a.x1, x); a.n++;
        });
        // en place, la semelle est par terre : la jambe est assez longue pour ce que le corps lui demande
        for (const [k, f] of [[0, 'f1'], [1, 'f2']] as const) if (!haut[k] && Math.abs(q[f + 'a']!) < 0.5 && p.animTime > 0.4) expect(l[k ? F2 : F1]!.v / scale, `${f} à ${p.animTime.toFixed(2)}`).toBeLessThan(2.3);
      }
      expect(pas, 'un demi-pas, trois pas, un coup de canne').toBe(5);
      for (const k in appuis) expect(appuis[k]!.x1 - appuis[k]!.x0, `${k}, échelle ${scale}`).toBeLessThan(0.2 * scale);
    }
  });
  it('ne saute jamais, même quand il lui manque un morceau, et tient son salut sans couture', () => {
    for (let forme = 0; forme < 16; forme++) { const p = passer(naitre({ forme }), 1.5); setAnim(p, 'entree'); const s = secousse(p, 12); expect(s.corps, `forme ${forme}`).toBeLessThan(4.5); expect(s.nez, `forme ${forme} (tête)`).toBeLessThan(6); }
    const a = pose('entree', A.reprise!), b = pose('entree', A.duree); for (const k in b) expect(Math.abs(a[k]! - b[k]!), k).toBeLessThan(0.05);
  });
  it('part de `pose` et finit sur les appuis de `salue_bas`', () => {
    const debut = pose('entree', 0), repos = pose('pose', 0); for (const k in repos) expect(debut[k], k).toBeCloseTo(repos[k]!, 5);
    const S = PUPPET_ANIMS.acteur.salue_bas!, fin = pose('entree', A.duree), bas = pose('salue_bas', S.duree); for (const k of ['f1x', 'f2x', 'ch']) expect(fin[k], k).toBeCloseTo(bas[k]!, 5); for (const k of ['f1y', 'f2y']) expect(fin[k]).toBe(0);
    for (const suite of ['pose', 'attend', 'salue', 'salue_bas', 'montre', 's_etonne']) { const p = passer(naitre(), 1.5); setAnim(p, 'entree'); passer(p, 9); const x = p.x; setAnim(p, suite); const s = secousse(p, 2); expect(s.corps, suite).toBeLessThan(6.5); expect(s.nez, suite).toBeLessThan(8); expect(p.x, 'il reste où il a salué').toBe(x); }
  });
  it('la plume entend avant la tête ; dans le salut, chacun arrive à son heure', () => {
    const premier = (k: string, de: number, seuil: number) => { const v = pose('entree', de)[k] ?? 0; for (let t = de; t < A.duree; t += DT) if (Math.abs((pose('entree', t)[k] ?? 0) - v) > seuil) return t; return Infinity; };
    expect(premier('tete', 0.86, 2) - premier('frem', 0.86, 5)).toBeGreaterThan(0.15);
    const arrive = (k: string, seuil: number) => { const v = pose('entree', A.duree)[k]!; let t = A.duree; while (t > 6 && Math.abs(pose('entree', t)[k]! - v) < seuil) t -= DT; return t; };
    const l = [arrive('bx', 0.4), arrive('dos', 1.6), arrive('ka', 2), arrive('tete', 5)]; for (let i = 0; i < l.length; i++) for (let j = 0; j < i; j++) expect(Math.abs(l[i]! - l[j]!), `${i} ${j}`).toBeGreaterThan(DT);
  });
  it('dit chaque appui et chaque geste une fois', () => {
    const p = naitre(), vus: string[] = []; setAnim(p, 'entree'); for (let i = 0; i < 14 * 60; i++) vus.push(...updatePuppet(p, DT)); expect(vus).toHaveLength(A.evts!.length); expect(vus.filter(e => e === 'pas')).toHaveLength(4); expect(vus.filter(e => e === 'plonge')).toHaveLength(1);
  });
});
