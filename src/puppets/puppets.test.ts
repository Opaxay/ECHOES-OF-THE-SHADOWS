import { describe, expect, it } from 'vitest';
import type { Puppet, PuppetKind } from '../core/types';
import { BARQUE_FIGURE } from '../art/models/tas';
import { articulations, auLoin, flamme, PUPPET_ANIMS, peindre, setAnim, updatePuppet } from './index';

const VOULU: Record<PuppetKind, string> = {
  chien: 'couche dort dresse_oreilles leve attend_assis trotte court saute_vers joue grogne gemit tourne_en_rond regarde_haut hurle assis_ordre',
  enfant: 'marche court lance_balle ramasse rit cerf_volant tousse mains se_cache dort pousse_dehors frappe_porte descend_echelle s_allonge donne_main leve_bras_deux ecoute frappe_bas baisse_tete marche_lent_main_au_mur',
  mere: 'tient_porte sert_table recule veille_assise berce cache jette ramasse brule pousse_enfant sanglote se_fige tourne_tete caresse detourne_visage pousse_fort ouvre_porte prend_main marche hurle fuit glisse_au_sol leve_lampe_deux va_aux_volets sursaute_regarde',
  gisant: 'respire tourne_tete tend_main boit terreur lache se_detend retient_chaine',
  balle: 'roule', laveuse: 'lave porte_eau donne_boire montre_du_doigt recule cuillere', eteigneur: 'marche couvre_flamme incline_tete emporte civiere non_de_la_tete penche_ecoute',
  vieille: 'attend main_en_visiere leve_lampe_deux tire_rideau souffle se_redresse rit tend_les_bras s_en_va',
  fils: 'fige leve_bras_deux ote_chapeau marche rame_sur_epaule tend_la_main',
  voisin: 'accoude cherche montre_du_doigt cache_yeux se_retire leve_lampe', lampe: 'portee posee levee deux_fois au_visage s_eteint',
  passeur: 'tas debout marche',
};
const TOUS = Object.keys(VOULU) as PuppetKind[], NEZ = 4, DT = 1 / 60;
const naitre = (kind: PuppetKind, anim: string, o: Partial<Puppet> = {}): Puppet => ({ kind, anim, x: 200, z: 0, screenId: 'mur', scale: 1, facing: 1, animTime: 0, alpha: 1, eyes: 0, dread: 0, ...o });
/** plus grand déplacement d'une articulation en une image ; le nez à part, car une tête de carton se retourne d'un coup */
function secousse(p: Puppet, images: number, a?: (i: number) => void) {
  let avant = articulations(p), corps = 0, nez = 0;
  for (let i = 0; i < images; i++) {
    a?.(i); updatePuppet(p, DT); const ici = articulations(p);
    ici.forEach((o, k) => { const d = Math.hypot(o.u - avant[k]!.u, o.v - avant[k]!.v); if (k === NEZ && p.kind !== 'chien') nez = Math.max(nez, d); else corps = Math.max(corps, d); }); avant = ici;
  }
  return { corps, nez };
}

describe('marionnettes', () => {
  it('jouent tout le répertoire demandé', () => { for (const k of TOUS) for (const n of VOULU[k].split(' ')) expect(PUPPET_ANIMS[k][n], `${k}.${n}`).toBeTruthy(); });

  it('ne sautent jamais d\'une image à l\'autre, boucles comprises', () => {
    for (const k of TOUS) for (const n in PUPPET_ANIMS[k]) { const s = secousse(naitre(k, n), Math.ceil(PUPPET_ANIMS[k][n]!.duree * 130)); expect(s.corps, `${k}.${n}`).toBeLessThan(6.5); expect(s.nez, `${k}.${n} (tête)`).toBeLessThan(8); }
  }, 30000);

  it('passent de n\'importe quel geste à n\'importe quel autre sans saut', () => {
    for (const k of TOUS) { const l = Object.keys(PUPPET_ANIMS[k]); for (const a of l) for (const b of l) if (a !== b) {
      const p = naitre(k, a, { animTime: PUPPET_ANIMS[k][a]!.duree * 0.4 }); updatePuppet(p, DT); const s = secousse(p, 34, i => { if (i === 3) setAnim(p, b); }); expect(s.corps, `${k} ${a} > ${b}`).toBeLessThan(10); expect(s.nez, `${k} ${a} > ${b} (tête)`).toBeLessThan(11);
    } }
  }, 60000);

  it('marchent sans glisser à la vitesse annoncée', () => {
    for (const k of TOUS) for (const n in PUPPET_ANIMS[k]) {
      if (k === 'lampe') continue; // personne ne la porte
      const a = PUPPET_ANIMS[k][n]!; if (!a.vitesse || a.vitesse < 0) continue;
      const p = naitre(k, n), pieds = k === 'chien' ? [5, 7, 9, 11] : [10, 12], sol = k === 'chien' ? 1 : 2.2; let avant = articulations(p), pose = 0, glisse = 0;
      for (let i = 0; i < 120; i++) { p.x += a.vitesse * DT; updatePuppet(p, DT); const ici = articulations(p); const bas = pieds.filter(f => ici[f]!.v < sol && avant[f]!.v < sol); for (const f of bas) { pose++; glisse += Math.abs(ici[f]!.u - avant[f]!.u + a.vitesse * DT); } avant = ici; }
      if (pose) expect(glisse / pose, `${k}.${n}`).toBeLessThan(0.4);
    }
  });

  it('signalent chaque évènement une fois', () => {
    const p = naitre('enfant', 'frappe_porte'); let n = 0; for (let i = 0; i < 23 * 60; i++) n += updatePuppet(p, DT).filter(e => e === 'coup').length; expect(n).toBe(9);
  });

  it('une reprise en boucle ne rejoue pas les sons du début', () => {
    const suite = (kind: PuppetKind, anim: string, s: number) => { const p = naitre(kind, anim), l: string[][] = []; for (let i = 0; i < s * 60; i++) { const e = updatePuppet(p, 1 / 60); if (e.length) l.push(e); } return l; };
    expect(suite('enfant', 'frappe_porte', 40).flat()).toEqual(Array(9).fill('coup'));
    for (const k of TOUS) for (const n of Object.keys(PUPPET_ANIMS[k])) for (const e of suite(k, n, 14)) expect(new Set(e).size, `${k} ${n} ${e}`).toBe(e.length);
  });

  it('se peignent sur leur mur, contour d\'écho compris, et passent derrière un drap', () => {
    const out = new Uint8ClampedArray(480 * 270 * 4), scene = { cam: { x: 0, y: 0 }, time: 0, puppets: [naitre('mere', 'debout', { echo: true })], screens: [{ id: 'mur', y: 200, x0: 0, x1: 400, z0: 0, z1: 120 }] };
    const compte = (c: number) => { let n = 0; for (let i = c; i < out.length; i += 4) if (out[i]! > 200) n++; return n; };
    peindre(scene, out); const noir = compte(0); expect(noir).toBeGreaterThan(400); expect(compte(2)).toBeGreaterThan(80);
    for (let y = 200; y < 270; y++) for (let x = 0; x < 480; x++) expect(out[(y * 480 + x) * 4]).toBe(0);
    peindre({ ...scene, screens: [...scene.screens, { id: 'drap', y: 230, x0: 0, x1: 400, z0: 30, z1: 60 }] }, out); expect(compte(0)).toBeLessThan(noir * 0.8);
  });

  it('le fils figé a, à très peu près, l\'ombre du tas de la barque', () => {
    const out = new Uint8ClampedArray(480 * 270 * 4), mur = [{ id: 'mur', y: 200, x0: 0, x1: 480, z0: 0, z1: 200 }], p = naitre('fils', 'fige'); let deux = 0, un = 0;
    for (let i = 0; i < 90; i++) updatePuppet(p, DT); peindre({ cam: { x: 0, y: 0 }, time: 0, screens: mur, puppets: [p] }, out);
    for (let r = 0; r < 64; r++) for (let c = -24; c < 24; c++) { const a = out[((199 - r) * 480 + 200 + c) * 4]! > 100, b = BARQUE_FIGURE(c, r + 0.5); if (a && b) deux++; if (a || b) un++; }
    expect(deux / un).toBeGreaterThan(0.97);
  });

  it('au loin, suivent quand même la caméra au pixel', () => {
    const out = new Uint8ClampedArray(480 * 270 * 4), p = naitre('voisin', 'accoude', { forme: 3 }), noirs = (cam: number) => {
      peindre({ cam: { x: cam, y: 0 }, time: 0, screens: [{ id: 'mur', y: 200, x0: 0, x1: 480, z0: 0, z1: 200 }], puppets: [p] }, out);
      const l: number[] = []; for (let i = 0; i < out.length; i += 4) if (out[i]! > 100) l.push(i / 4 + cam); return l;
    };
    auLoin(p); updatePuppet(p, DT); const ici = noirs(0); expect(ici.length).toBeGreaterThan(150); expect(noirs(37)).toEqual(ici);
  });

  it('disent où brûle ce qu\'elles tiennent', () => {
    const p = naitre('lampe', 'tenue'); updatePuppet(p, DT); const f = flamme(p)!; expect(f.v).toBeGreaterThan(0.8); expect(f.z).toBeGreaterThan(8); expect(flamme(naitre('mere', 'debout'))).toBeNull();
  });

  it('au sol, s\'arrêtent à la limite nord si on en donne une, caméra comprise', () => {
    const out = new Uint8ClampedArray(480 * 270 * 4), peint = (nord?: number) => {
      peindre({ cam: { x: 0, y: 40 }, time: 0, screens: [], puppets: [naitre('mere', 'debout', { echo: true, floor: { y: 200, dx: 10, dy: -70, nord } })] }, out);
      let haut = 0, bas = 0; for (let y = 0; y < 270; y++) for (let x = 0; x < 480; x++) { const i = (y * 480 + x) * 4; if (out[i]! || out[i + 2]!) { if (y + 40 < 170) haut++; else bas++; } } return { haut, bas };
    };
    const libre = peint(), borne = peint(170); expect(libre.haut).toBeGreaterThan(100); expect(borne).toEqual({ haut: 0, bas: libre.bas }); expect(peint(260)).toEqual({ haut: 0, bas: 0 });
  });
});
