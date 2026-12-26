import { describe, expect, it } from 'vitest';
import { MODELS } from '../src/art/models/index';
import type { Puppet, PuppetKind } from '../src/core/types';
import { createInput } from '../src/input/input';
import puits from '../src/levels/puits';
import { articulations, PUPPET_ANIMS, peindre, setAnim, updatePuppet, verser } from '../src/puppets';
import { Accueil } from '../src/ui/accueil';
import { createWorld } from '../src/world/index';
import { quietAudio } from '../src/world/quiet';

const DT = 1 / 60, W = 480, X = 240, SOL = 200, mur = [{ id: 'mur', y: SOL, x0: 0, x1: W, z0: 0, z1: SOL }];
const naitre = (kind: PuppetKind, anim: string, o: Partial<Puppet> = {}): Puppet => ({ kind, anim, x: X, z: 0, screenId: 'mur', scale: 1.2, facing: -1, animTime: 0, alpha: 1, eyes: 0, dread: 0, ...o });
const out = new Uint8ClampedArray(W * 270 * 4);
/** ce qu'on voit au mur : un octet par pixel */
function vue(p: Puppet) { peindre({ cam: { x: 0, y: 0 }, time: 0, screens: mur, puppets: [p] }, out); const m = new Uint8Array(W * SOL); for (let i = 0; i < m.length; i++) if (out[i * 4]! > 100) m[i] = 1; return m; }
const aire = (m: Uint8Array, x0 = 0, x1 = W) => { let n = 0; for (let i = 0; i < m.length; i++) if (m[i] && i % W >= x0 && i % W < x1) n++; return n; };
/** pixels noirs que rien ne touche */
const seuls = (m: Uint8Array) => { let n = 0; for (let i = W + 1; i < m.length - W - 1; i++) if (m[i] && !(m[i - 1]! + m[i + 1]! + m[i - W]! + m[i + W]! + m[i - W - 1]! + m[i - W + 1]! + m[i + W - 1]! + m[i + W + 1]!)) n++; return n; };

/** pixels noirs qui ne tiennent pas au plus gros morceau. `enLair` : sans ce qui pose au sol, un seau, une chaussure sous l'ourlet */
function detaches(m: Uint8Array, enLair = false) {
  const vu = new Uint8Array(m.length); let gros = 0, tout = 0, pose = 0, sol = false;
  for (let i = 0; i < m.length; i++) if (m[i] && !vu[i]) { const pile = [i]; vu[i] = 1; let n = 0, bas = 0; while (pile.length) { const k = pile.pop()!; n++; bas = Math.max(bas, k); for (const d of [1, -1, W, -W, W + 1, W - 1, -W + 1, -W - 1]) if (m[k + d] && !vu[k + d]) { vu[k + d] = 1; pile.push(k + d); } } tout += n; const la = enLair && bas >= W * (SOL - 3); if (n > gros) { if (sol) pose += gros; gros = n; sol = la; } else if (la) pose += n; }
  return tout - gros - pose;
}

describe('les ombres coulent comme une encre', () => {
  it('le machiniste se retourne vers sa lampe, la prend à deux mains et la rentre de deux crans', () => {
    const p = naitre('machiniste', 'regle', { scale: 1 }) /* il regarde à gauche, la lampe est à sa droite */, mat: number[] = [], T = PUPPET_ANIMS.machiniste.regle!.duree; expect(T).toBe(5.4);
    for (let i = 1; i <= T * 60; i++) {
      const e = updatePuppet(p, DT), t = i * DT, a = articulations(p, true), nez = a[4]!.u - a[3]!.u, [, , , , , , m1, , m2] = a;
      if (e.includes('mat')) mat.push(t);
      // le nez, le torse et les deux mains du même côté : celui de la lampe
      if (t > 1.3 && t < 4) { expect(nez, `nez à ${t.toFixed(2)}`).toBeGreaterThan(0); for (const m of [m1!, m2!]) { expect(m.u, `main à ${t.toFixed(2)}`).toBeGreaterThan(17); expect(m.u).toBeLessThan(25); } }
      if (t < 0.2 || t > 5.2) expect(nez, `nez à ${t.toFixed(2)}`).toBeLessThan(0);
      if (e.includes('mat')) mat.push(m1!.v);
    }
    expect(mat).toHaveLength(4); expect(mat[0]).toBeCloseTo(1.7, 1); expect(mat[2]).toBeCloseTo(3.2, 1); expect(mat[3]!, 'les mains descendent avec le mât').toBeLessThan(mat[1]! - 5);
  });

  it('sa lampe ne surgit ni ne disparaît jamais d\'un coup', () => {
    const p = naitre('machiniste', 'treuil'); for (let i = 0; i < 60; i++) updatePuppet(p, DT); setAnim(p, 'regle');
    // la bande du mur où elle se dresse, derrière lui
    const x0 = X + 26; let avant = aire(vue(p), x0), plein = 0, saut = 0; for (let i = 0; i < 330; i++) { updatePuppet(p, DT); const n = aire(vue(p), x0); saut = Math.max(saut, Math.abs(n - avant)); plein = Math.max(plein, n); avant = n; } expect(plein).toBeGreaterThan(12); expect(saut / plein).toBeLessThan(0.3);
  }, 60000);

  it('d\'un geste à l\'autre elles fondent : ni trou, ni poussière, ni saut, et l\'encre se garde', () => {
    const p = naitre('machiniste', 'compte'); for (let i = 0; i < 90; i++) updatePuppet(p, DT); let avant = vue(p); const n0 = aire(avant);
    for (const g of ['pese', 'leve_deux', 'treuil', 'regle', 'treuille']) {
      setAnim(p, g); for (let i = 0; i < 110; i++) {
        updatePuppet(p, DT); const ici = vue(p); let ecart = 0; for (let k = 0; k < ici.length; k++) if (ici[k] !== avant[k]) ecart++; const n = aire(ici);
        expect(ecart / n, `${g}, image ${i}`).toBeLessThan(0.34); expect(seuls(ici), `${g}, poussières, image ${i}`).toBeLessThan(3); expect(n / n0, `${g}, volume, image ${i}`).toBeGreaterThan(0.7); expect(n / n0, `${g}, volume, image ${i}`).toBeLessThan(1.6); avant = ici;
      }
    }
  }, 60000);

  it('même quand tout le corps passe d\'un côté à l\'autre, la tête et les mains tiennent au corps', () => {
    for (const [a, b] of [['cherche', 'cherche'], ['tient', 'cherche'], ['pese', 's_efface']] as const) {
      const p = naitre('machiniste', a, { forme: 1 }); for (let i = 0; i < 170; i++) updatePuppet(p, DT); vue(p); p.facing = 1; if (b !== a) setAnim(p, b);
      for (let i = 0; i < 70; i++) { updatePuppet(p, DT); expect(detaches(vue(p)), `${a} > ${b}, image ${i}`).toBeLessThan(9); }
    }
  }, 60000);

  it('les autres ombres aussi : rien ne se déchire, et rien ne saute', () => {
    const suites: [PuppetKind, string, 1 | -1][] = [
      ['mere', 'debout sanglote vient_lampe recule_lampe glisse_au_sol', 1], ['enfant', 'debout suit_balle lance_loin tend_tousse pleure_genoux', 1], ['chien', 'couche dresse_oreilles leve joue gemit se_couche', 1],
      ['laveuse', 'porte_eau pose_seau recule', -1], ['gisant', 'respire tend_main boit_aide terreur respire', 1], ['passeur', 'front_porte repousse recule marche tenu', -1], ['eteigneur', 'marche debout incline_tete', -1],
    ];
    for (const [k, l, facing] of suites) {
      const g = l.split(' '), p = naitre(k, g[0]!, { facing }); for (let i = 0; i < 60; i++) updatePuppet(p, DT); let avant: Uint8Array = vue(p);
      for (const a of g.slice(1)) {
        const film: Uint8Array[] = []; setAnim(p, a); for (let i = 0; i < 56; i++) { updatePuppet(p, DT); film.push(vue(p)); }
        const libre = Math.max(detaches(avant, true), detaches(film[55]!, true)); // un tabouret : il a le droit d'être à part
        film.forEach((ici, i) => { let ecart = 0; for (let q = 0; q < ici.length; q++) if (ici[q] !== avant[q]) ecart++; expect(ecart / Math.max(aire(ici), aire(avant)), `${k}.${a}, saut, image ${i}`).toBeLessThan(0.36); expect(detaches(ici, true), `${k}.${a}, morceaux, image ${i}`).toBeLessThan(libre + 14); avant = ici; });
      }
    }
  }, 120000);

  it('trop nombreuses, les plus petites plient sans couler, et aucune ne disparaît', () => {
    const l = [1.4, 1.3, 1.2, 1.1, 1, 0.9].map((scale, i) => naitre('mere', 'debout', { scale, x: 40 + i * 80 })), peinture = () => { peindre({ cam: { x: 0, y: 0 }, time: 0, screens: mur, puppets: l }, out); const m = new Uint8Array(W * SOL); for (let i = 0; i < m.length; i++) if (out[i * 4]! > 100) m[i] = 1; return m; };
    for (let i = 0; i < 40; i++) { l.forEach(p => updatePuppet(p, DT)); peinture(); } const n0 = l.map(p => aire(peinture(), p.x - 40, p.x + 40)); l.forEach(p => setAnim(p, 'sanglote'));
    for (let i = 0; i < 60; i++) { l.forEach(p => updatePuppet(p, DT)); const m = peinture(); l.forEach((p, k) => expect(aire(m, p.x - 40, p.x + 40) / n0[k]!, `la ${k}, image ${i}`).toBeGreaterThan(0.6)); }
  }, 60000);

  it('un souvenir naît de l\'encre, de la tête aux pieds, et y retourne sans laisser de miettes', () => {
    for (const k of ['mere', 'enfant', 'chien', 'laveuse', 'passeur', 'eteigneur', 'machiniste'] as const) {
      const g = Object.keys(PUPPET_ANIMS[k]).find(a => a === 'debout') ?? Object.keys(PUPPET_ANIMS[k])[0]!, p = naitre(k, g, { echo: true, alpha: 0 }), temoin = naitre(k, g, { echo: true });
      for (let i = 0; i < 30; i++) for (const q of [p, temoin]) updatePuppet(q, DT); expect(aire(vue(p))).toBe(0);
      const bas = (m: Uint8Array) => Math.floor(m.lastIndexOf(1) / W), film: Uint8Array[] = [];
      for (let i = 1; i <= 78; i++) { p.alpha = Math.min(1, i * DT / 0.8); for (const q of [p, temoin]) { updatePuppet(q, DT); vue(q); } film.push(vue(p)); }
      const fini = vue(temoin), pied = bas(fini); expect(bas(film[9]!), `${k} : l'encre vient d'en haut`).toBeLessThan(pied - 3); expect(bas(film[40]!), `${k} : elle touche le sol`).toBeGreaterThanOrEqual(pied - 1);
      expect(aire(film[24]!) / aire(fini), `${k} : elle déborde un peu`).toBeGreaterThan(1.02); expect(Math.abs(aire(film[77]!) / aire(fini) - 1), `${k} : puis se resserre`).toBeLessThan(0.04); // à la pose près, chacun respire à son rythme
      // il s'en va : de moins en moins haut, d'un seul tenant avec le sol
      let haut = 0; for (let i = 1; i <= 42; i++) { p.alpha = Math.max(0, 1 - i * DT / 0.7); updatePuppet(p, DT); const m = vue(p), n = aire(m), y = Math.floor(m.indexOf(1) / W); if (n) { expect(y, `${k}, image ${i}`).toBeGreaterThanOrEqual(haut - 1); haut = Math.max(haut, y); } if (i > 34) expect(n / aire(fini), `${k}, image ${i}`).toBeLessThan(0.45); }
      expect(aire(vue(p))).toBe(0);
    }
  }, 60000);

  it('posé là d\'un coup, il y est tout de suite ; ce qui est dur ne coule pas ; au loin, il reste pâle', () => {
    const p = naitre('mere', 'debout', { echo: true, alpha: 0 }); for (let i = 0; i < 20; i++) updatePuppet(p, DT); p.alpha = 1; updatePuppet(p, DT); const n = aire(vue(p)); for (let i = 0; i < 40; i++) updatePuppet(p, DT); expect(Math.abs(n / aire(vue(p)) - 1)).toBeLessThan(0.06);
    const b = naitre('balle', 'roule', { echo: true, alpha: 0 }), noir = () => { vue(b); let v = 0; for (let i = 0; i < W * SOL; i++) v = Math.max(v, out[i * 4]!); return v; }; for (let i = 0; i < 24; i++) { b.alpha = i / 48; updatePuppet(b, DT); } expect(noir()).toBeCloseTo(255 * 23 / 48, -1);
    const l = naitre('eteigneur', 'debout', { echo: true, alpha: 0 }); for (let i = 0; i < 150; i++) { l.alpha = Math.min(0.62, i / 170); updatePuppet(l, DT); vue(l); let v = 0; for (let q = 0; q < W * SOL; q++) v = Math.max(v, out[q * 4]!); expect(v).toBeLessThanOrEqual(159); }
  });

  it('une ombre coule dans une autre : elle part de l\'image d\'avant, arrive à la sienne, et ne sème rien en route', () => {
    const chien = naitre('chien', 'attend_assis', { scale: 3 }), lui = naitre('eteigneur', 'debout', { x: X + 30, scale: 1.8 }), temoin = naitre('eteigneur', 'debout', { x: X + 30, scale: 1.8 }); for (let i = 0; i < 20; i++) { updatePuppet(chien, DT); vue(chien); updatePuppet(temoin, DT); }
    const depart = vue(chien), pareil = (a: Uint8Array, b: Uint8Array) => { let d = 0; a.forEach((v, i) => { if (v !== b[i]) d++; }); return d / Math.max(aire(a), aire(b)); }; expect(verser(chien, lui)).toBe(true); let m = depart, tient = Infinity;
    for (let i = 0; i < 40; i++) { for (const p of [lui, temoin]) updatePuppet(p, DT); m = vue(lui); if (!i) expect(pareil(m, depart), 'sans saut').toBeLessThan(0.12); tient = Math.min(tient, aire(m)); expect(seuls(m), `image ${i}`).toBeLessThan(3); }
    expect(tient / Math.min(aire(depart), aire(m)), 'il y a toujours quelqu\'un').toBeGreaterThan(0.6); expect(pareil(m, vue(temoin)), 'elle arrive').toBeLessThan(0.08); expect(verser(naitre('mere', 'debout'), lui), 'personne à verser').toBe(false);
  });

  it('à l\'accueil, aussi vite qu\'on parcoure le menu, le mur n\'est jamais vide ni encombré', () => {
    for (const pas of [2, 7, 20, 50]) {
      const a = new Accueil(null); Object.assign(a, { intro: 1, retour: true, time: 2, power: 1, allumee: true, chapitres: 4 }); let plein = 0;
      for (const q of ['new', 'continue', 'chapters', 'options', 'credits', 'quit', 'new'] as const) { a.montrer(q); for (let i = 0; i < (q === 'new' && !plein ? 60 : pas); i++) { a.update(DT, null, false); const s = a.scene(); peindre(s, out); let n = 0; for (let k = 0; k < out.length; k += 4) if (out[k]! > 100) n++; if (plein) { expect(n, `${q}, ${pas} images par ligne, image ${i}`).toBeGreaterThan(1500); expect(s.puppets.length).toBeLessThan(13); } } plein = 1; }
    }
  }, 60000);

  it('une ombre qui devient réelle porte tout de suite ; l\'encre met une demi-seconde à la remplir, et le reflet s\'éteint', () => {
    const input = createInput(), w = createWorld({ audio: quietAudio(), input, models: MODELS, onSave: () => {}, onGoto: () => {} }); w.enter(puits(), 'ami'); const pas = () => { input.update(); w.step(); }, R = { x: 300, y: 0, w: 20, h: 60 }, vue = () => w.scene(1).belief.find(b => b.rect === R); for (let i = 0; i < 10; i++) pas();
    w.setSolidShadow('essai', true, R, false, 'mur'); expect(w.ladderAt(310, null, 20, 0), 'on y grimpe avant que l\'encre soit montée').not.toBeNull();
    const suite: number[] = [], reflet: number[] = []; for (let i = 0; i < 90; i++) { pas(); const b = vue(); suite.push(b?.prise ?? 0); reflet.push(b?.eclat ?? 0); }
    expect(suite[5]).toBeLessThan(0.3); expect(Math.abs(suite.findIndex(v => v === 1) / 60 - 0.45)).toBeLessThan(0.06); expect(suite.every((v, i) => !i || v >= suite[i - 1]!)).toBe(true); expect(Math.max(...reflet)).toBeGreaterThan(0.8); expect(reflet[89]).toBe(0);
    w.setSolidShadow('essai', false, R, false, 'mur'); expect(w.ladderAt(310, null, 20, 0)).toBeNull(); for (let i = 0; i < 24; i++) pas(); expect(vue()?.prise ?? 0).toBe(0);
  });
});
