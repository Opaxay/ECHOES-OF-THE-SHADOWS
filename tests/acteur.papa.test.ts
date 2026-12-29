/** Les gestes de l'Acteur avec son petit : ce qui porte ne glisse pas, rien ne saute, les raccords ferment, et jusqu'au dernier salut on dit « un monsieur ». */
import { describe, expect, it } from 'vitest';
import type { Puppet, PuppetPose } from '../src/core/types';
import { articulations, attache, duo, peindre, PUPPET_ANIMS, setAnim, updatePuppet, type Duo } from '../src/puppets/index';

const DT = 1 / 60, A = PUPPET_ANIMS.acteur, NEZ = 4, F1 = 10, F2 = 12, MAIN = 6;
const PLACE = 'genou bras_ouverts se_releve chapeau_leve haut_comme_ca visiere oreille_gauche oreille_droite cadre_fenetre appelle attends_ici mine_triste salut_deux assis demande merci vacille'.split(' ');
const naitre = (o: Partial<Puppet> = {}): Puppet => ({ kind: 'acteur', anim: 'pose', x: 200, z: 0, screenId: 'mur', scale: 1, facing: 1, animTime: 0, alpha: 1, eyes: 0, dread: 0, fin: true, ...o });
const petit = (o: Partial<Puppet> = {}) => naitre({ kind: 'enfant', anim: 'debout', forme: 1, x: 230, facing: -1, ...o });
const passer = (l: Puppet[], s: number, f?: () => void) => { for (let i = 0; i < Math.round(s * 60); i++) { for (const p of l) updatePuppet(p, DT); f?.(); } };
const pose = (nom: string, t: number) => { const q: PuppetPose = { ...debut }; A[nom]!.jeu(t, q); return q; };
const debut: PuppetPose = {}; A.pose!.jeu(0, debut);
const mur = (p: Puppet) => articulations(p, true).map(o => ({ u: p.x * p.facing + o.u * p.scale, v: o.v * p.scale }));
function secousse(l: Puppet[], s: number, p = l[0]!) { let av = articulations(p, true), corps = 0, nez = 0; passer(l, s, () => { const ici = articulations(p, true); ici.forEach((o, k) => { const d = Math.hypot(o.u - av[k]!.u, o.v - av[k]!.v); if (k === NEZ) nez = Math.max(nez, d); else corps = Math.max(corps, d); }); av = ici; }); return { corps, nez }; }
const SCENE = { cam: { x: 0, y: 0 }, time: 0, screens: [{ id: 'mur', y: 200, x0: 0, x1: 480, z0: 0, z1: 200 }] }, out = new Uint8ClampedArray(480 * 270 * 4);
/** l'encre au mur : combien, et de quelle hauteur à quelle hauteur */
const encre = (l: Puppet[], x0 = 0, x1 = 480) => { peindre({ ...SCENE, puppets: l }, out); let n = 0, haut = 0; for (let y = 0; y < 200; y++) for (let x = x0; x < x1; x++) if (out[(y * 480 + x) * 4]! > 100) { n++; haut = Math.max(haut, 200 - y); } return { n, haut }; };

describe("l'Acteur et son petit", () => {
  it('un pied posé, une canne plantée ne glissent pas, ni dans le geste ni dans le raccord', () => {
    for (const nom of PLACE) for (const scale of [1, 1.45]) {
      const p = naitre({ scale }); passer([p], 1.5); setAnim(p, nom); let av = mur(p), ca = attache(p, 'canne')!, pied = 0, canne = 0;
      const f = () => { const ici = mur(p), c = attache(p, 'canne')!; for (const k of [F1, F2]) if (ici[k]!.v < 2.12 * scale && av[k]!.v < 2.12 * scale) pied = Math.max(pied, Math.abs(ici[k]!.u - av[k]!.u) / scale); if (c.z < 0.25 && ca.z < 0.25) canne = Math.max(canne, Math.abs(c.x - ca.x) / scale); av = ici; ca = c; };
      passer([p], A[nom]!.duree, f); setAnim(p, 'pose'); passer([p], 1.2, f); expect(pied, `${nom}, pied`).toBeLessThan(0.35); expect(canne, `${nom}, canne`).toBeLessThan(0.35);
    }
  }, 60000);
  it('rien ne saute, quoi qu\'on lui ait pris, en y entrant, en y restant, en en sortant', () => {
    for (const nom of [...PLACE, 'dernier_salut']) for (let forme = 0; forme <= 16; forme++) {
      const p = naitre({ forme }); passer([p], 0.5); setAnim(p, nom); const s = secousse([p], Math.min(12, A[nom]!.duree + 0.5)); setAnim(p, 'pose'); const r = secousse([p], 0.8);
      expect(Math.max(s.corps, r.corps), `${nom}, forme ${forme}`).toBeLessThan(forme ? 7.5 : 6.5); expect(Math.max(s.nez, r.nez), `${nom}, forme ${forme} (tête)`).toBeLessThan(8);
    }
  }, 120000);
  it('ils partent de `pose` ; ceux qui finissent y reviennent, ceux qui durent se referment sur eux-mêmes', () => {
    const memes = (a: PuppetPose, b: PuppetPose, qui: string) => { for (const k in b) if (k !== 'cap' && k !== 'tr' && k in debut) expect(Math.abs((a[k] ?? debut[k] ?? 0) - b[k]!), `${qui} ${k}`).toBeLessThan(0.35); };
    for (const nom of PLACE.filter(n => n !== 'se_releve')) memes(pose(nom, 0), debut, `${nom}, début`);
    for (const nom of [...PLACE, 'serre', 'epaules']) { const a = A[nom]!; if (a.reprise) memes(pose(nom, a.reprise), pose(nom, a.duree), `${nom}, reprise`); else memes(pose(nom, a.duree), debut, `${nom}, fin`); }
  }, 60000);
  it("jusqu'au dernier salut il ne se plie jamais en deux", () => {
    for (const nom of [...PLACE, 'marche', 'epaules_marche', 'epaules']) for (let t = 0; t <= A[nom]!.duree; t += 0.05) { const q = pose(nom, t); expect(q.bust!, `${nom} à ${t.toFixed(2)}`).toBeLessThan(24); }
    let bas = 0; for (let t = 0; t < 5; t += 0.05) bas = Math.max(bas, pose('dernier_salut', t).bust!); expect(bas).toBeGreaterThan(50);
  }, 60000);
  it('tient les bras ouverts tant qu\'on veut : ils fatiguent, et ils ne se ferment jamais', () => {
    const p = naitre(); setAnim(p, 'bras_ouverts'); passer([p], 2.6); let bas = 99, haut = -99; passer([p], 40, () => { const l = articulations(p); expect(Math.abs(l[MAIN]!.u - l[8]!.u), 'une main loin de l\'autre').toBeGreaterThan(26); bas = Math.min(bas, l[MAIN]!.v, l[8]!.v); haut = Math.max(haut, l[MAIN]!.v, l[8]!.v); });
    expect(haut - bas).toBeGreaterThan(5); expect(haut - bas).toBeLessThan(18);
  }, 60000);
  it('tend l\'oreille du côté de la salle qu\'on lui demande, de quelque côté qu\'il soit tourné', () => {
    for (const facing of [1, -1] as const) for (const [nom, cote] of [['oreille_gauche', -1], ['oreille_droite', 1]] as const) { const p = naitre({ facing }); passer([p], 0.5); setAnim(p, nom); passer([p], 3); const l = articulations(p, true); expect(Math.sign(l[NEZ]!.u - l[2]!.u), `${nom} ${facing}`).toBe(cote); }
  }, 60000);
  it('avec le petit, les mains et les pieds se touchent à toutes les tailles', () => {
    const touches: [Duo, string, string, number, number, number][] = [['epaules', 'siege', 'fesse', 5, 1, 8], ['epaules_marche', 'siege', 'fesse', 5, 0.6, 4], ['saute_au_cou', 'main', 'fesse', 4.5, 1.3, 9], ['saute_au_cou', 'main2', 'dos', 4.5, 1.3, 9]];
    for (const [nom, a, b, max, de, fin] of touches) for (const scale of [1.45]) for (const e of [0.9, 1, 1.1]) for (const facing of [1, -1] as const) {
      const h = naitre({ scale, facing }), n = petit({ scale: scale * e, x: 200 + 26 * facing, facing: -facing as 1 | -1 }), l = facing > 0 ? [h, n] : [n, h]; duo(h, n, nom); passer(l, de); passer(l, fin - de, () => { const m = attache(h, a)!, o = attache(n, b)!; expect(Math.hypot(m.x - o.x, m.z - o.z) / scale, `${nom} ${a} x${e} ${facing}, ${h.animTime.toFixed(2)} s`).toBeLessThan(max * e); }); // la fesse est sous le bassin, à la mesure du petit
    }
  }, 60000);
  it('sur les épaules, la tête du petit dépasse le grand chapeau, à toutes les tailles', () => {
    for (const e of [0.85, 1, 1.1]) { const h = naitre({ scale: 1.45 }), n = petit({ scale: 1.45 * e }); duo(h, n, 'epaules'); passer([h, n], 4); const seul = encre([h]).haut, deux = encre([h, n]).haut; expect(deux - seul, `petit x${e}`).toBeGreaterThan(e < 1 ? 5 : 11); } // la plume du grand, dressée, compte dans sa hauteur
  }, 60000);
  it('le dernier salut : la canne, la cape, puis lui ; le chapeau reste, et rien ne disparaît d\'un coup', () => {
    for (const lieu of [true, false]) {
      const p = naitre({ scale: 1.45 }), dit: string[] = []; passer([p], 1); setAnim(p, 'dernier_salut'); let av = encre([p]).n;
      for (let i = 0; i < 9 * 60; i++) { if (lieu && i === Math.round(5.4 * 60)) p.forme = 15; dit.push(...updatePuppet(p, DT)); const ici = encre([p]).n; expect(Math.abs(ici - av) / Math.max(av, 300), `à ${(i / 60).toFixed(2)}`).toBeLessThan(0.3); av = ici; }
      expect(dit).toEqual(['chapeau', 'cape', 'plonge', 'canne', 'canne', 'cape', 'chute']); expect(p.forme).toBe(15);
      const e = encre([p]); expect(e.haut).toBeLessThan(26); expect(e.n).toBeGreaterThan(200); passer([p], 3); expect(encre([p]).haut, 'il ne bouge plus').toBe(e.haut);
    }
  }, 60000);
  it('coiffé ou non, le petit garde sa taille ; tête nue, il ne manque au grand que son chapeau', () => {
    const nu = encre([petit({ scale: 1, forme: 0 })]), coiffe = encre([petit({ scale: 1 })]); expect(coiffe.n).toBeGreaterThan(nu.n * 1.12); expect(coiffe.haut).toBeGreaterThan(nu.haut);
    const lui = encre([naitre()]), sans = encre([naitre({ forme: 16 })]); expect(sans.haut).toBeLessThan(lui.haut - 4); expect(sans.n).toBeGreaterThan(lui.n * 0.7);
  }, 60000);
});

describe('le petit chapeau tombé pendant l’étreinte', () => {
  for (const cote of [1, -1] as const) it(`reste où il est tombé tant qu’on ne le ramasse pas (${cote > 0 ? 'vers la droite' : 'vers la gauche'})`, () => {
    const mk = (kind: Puppet['kind'], anim: string, x: number, facing: 1 | -1, o: Partial<Puppet> = {}): Puppet => ({ kind, anim, x, z: 0, screenId: 'mur', scale: 1.43, facing, animTime: 0, alpha: 1, eyes: 0, dread: 0, fin: true, ...o });
    const h = mk('acteur', 'bras_ouverts', 200, cote, { animTime: 3 }), e = mk('enfant', 'court', 200 + 46 * cote, -cote as 1 | -1, { forme: 1, scale: 1.45 }), pas = (t: number, f?: () => void) => { for (let k = 0; k < t * 60; k++) { updatePuppet(h, 1 / 60); updatePuppet(e, 1 / 60); f?.(); } };
    pas(0.2); duo(h, e, 'saute_au_cou'); pas(1.3); const o = attache(e, 'chapeau')!; expect((o.x - h.x) * cote).toBeGreaterThan(30); expect(o.z).toBeLessThan(4);
    const reste = () => { const q = attache(e, 'chapeau')!; expect(Math.abs(q.x - o.x)).toBeLessThan(1.6); expect(q.z).toBeLessThan(4); };
    pas(4, reste); duo(h, e, 'repose_saut'); pas(1.6, reste); pas(1.4); expect(attache(e, 'chapeau')!.z).toBeGreaterThan(36);
  });
});
