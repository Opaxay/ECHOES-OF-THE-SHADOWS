import { describe, expect, it } from 'vitest';
import type { Puppet, PuppetKind } from '../core/types';
import { BARQUE_FIGURE } from '../art/models/tas';
import { TAS_LAMP, TAS_WALL } from '../art/models/tas';
import { castMask } from '../world/shadowmask';
import { articulations, attache, auLoin, duo, flamme, PUPPET_ANIMS, peindre, setAnim, seul, updatePuppet, type Duo } from './index';

const VOULU: Record<PuppetKind, string> = {
  chien: 'couche dort dresse_oreilles leve attend_assis trotte court saute_vers joue grogne gemit tourne_en_rond regarde_haut assis_ordre se_hisse appelle',
  enfant: 'marche court lance_balle ramasse rit cerf_volant tousse mains se_cache dort pousse_dehors frappe_porte descend_echelle s_allonge donne_main leve_bras_deux ecoute frappe_bas baisse_tete marche_lent_main_au_mur visage_mur tousse_mur releve_tete un_pas_hesite regarde_mains mains_dos recule approche tend_main prend_main cherche_main ecoute_mur rentre_tete serre_mur saute_au_cou sur_epaules descend_epaules tourne_autour cerfvolant court_cerfvolant baille trebuche lutte_sommeil paupieres s_assoit_contre dort_genoux reveil_sourit frappe_las attend_assis frappe_assis bras_ouverts salue fait_signe etreinte_signe juche_signe',
  mere: 'tient_porte sert_table recule veille_assise berce cache jette ramasse brule pousse_enfant sanglote se_fige tourne_tete caresse detourne_visage pousse_fort ouvre_porte prend_main marche hurle fuit glisse_au_sol leve_lampe_deux va_aux_volets sursaute_regarde bras_leve detourne_tete etreinte desserre_ouvre accourt_retient resiste repond_lampe pousse_encore s_elance freine se_terre tapie tend_vers_lui se_consume marche_pousse',
  acteur: 'pose attend salue salue_bas se_tate retrouve s_etonne montre entree bras_ouverts haut_comme_ca genou visiere chapeau_leve cadre_fenetre oreille_gauche oreille_droite serre salut_deux dernier_salut attends_ici mine_triste epaules epaules_marche pose_a_terre recoit_saut repose_saut marche assis demande merci merci_bras epaules_merci vacille', machiniste: 'treuil attend attend_main cherche compte pese tourne tient leve_deux treuille s_efface marche casquette_basse casquette_leve', souffleuse: 'retient mime_petit sonne mime_epaules mime_perdu mime_fenetre mime_revient mime_deux mime_souffle non oui souffle soulagee s_efface',
  derniere: 'fait_semblant ouvre_yeux regarde ferme_yeux main_prise tient ouvre_main lachee seule s_endort dort appelle s_efface tire offre cligne cligne_tient dort_lachee',
  garcon: 'debout marche leve_bras_deux tend_main baisse_tete tient_la_main debout_main marche_main tient_cloche marche_cloche pose_cloche reprend_sonne sonne_coiffe tape_trois leve_deux couvre_sol tire_corde sur_elle se_releve hesite toise grimpe lit_assis lit_couche lit_dort lit_redresse lit_grave lit_s_endort', geant: 'debout marche marche_main debout_main incline main_tete entaille borde s_assoit assis ote_cloche assis_nu remet_cloche veille se_leve envoie appuie', ancien: 'debout couvre_flamme',
  porteur: 'couche se_leve regarde courte_echelle souleve se_recouche',
  gisant: 'respire tourne_tete tend_main boit terreur lache se_detend retient_chaine soif sursaute se_protege respire_encore',
  alite: 'respire assis assis_regarde se_leve se_rassoit tourne_tete marche marche_suit suit tate se_tend tend_main se_detend renonce appelle cherche terreur',
  balle: 'roule', barricade: 'tombe', laveuse: 'lave porte_eau donne_boire montre_du_doigt recule cuillere previent', eteigneur: 'marche couvre_flamme incline_tete emporte civiere non_de_la_tete penche_ecoute voile saluer volte fait_face volte_voile grand_pas pas_moyen pas_court main_tete',
  vieille: 'attend main_en_visiere leve_lampe_deux tire_rideau souffle se_redresse rit tend_les_bras s_en_va garde_lampe repose_lampe',
  fils: 'fige leve_bras_deux ote_chapeau se_recoiffe quitte_le_bord marche rame_sur_epaule tend_la_main',
  voisin: 'accoude cherche montre_du_doigt cache_yeux se_retire leve_lampe pose_affaires sonne frappe_trois ecoute baisse_tete de_cote prend_mains', souffrant: 'bras_sur_yeux detourne regarde_oblige sursaut se_detend s_efface', lampe: 'portee posee levee deux_fois au_visage s_eteint',
  passeur: 'tas_vit tas_frisson respire tas debout marche court leve leve_deux prend_lampe s_assoit_lit cuillere cuillere_arret tressaille tressaille_debout se_leve_penche_lampe frappe_deux front_porte grimpe tombe se_tourne_ventre rampe rampe_faible ne_bouge_plus se_penche prend_manteau se_retourne s_agenouille a_genoux recoit_main se_releve marche_main debout_main recoit_saut epaules epaules_marche epaules_court pose_a_terre cerfvolant s_assoit assis assis_enfant leve_les_yeux tenu repousse amorce baisse_bras marche_vive recule pousse_porte pose_table s_attable',
  cerfvolant: 'pend vole tire file tombe', marcheur: 'de_dos se_retourne face repart refuse leve_lampe montre_ombre s_assied assis dos_porte se_retourne_porte face_porte',
};
const TOUS = Object.keys(VOULU) as PuppetKind[], NEZ = 4, DT = 1 / 60;
const naitre = (kind: PuppetKind, anim: string, o: Partial<Puppet> = {}): Puppet => ({ kind, anim, x: 200, z: 0, screenId: 'mur', scale: 1, facing: 1, animTime: 0, alpha: 1, eyes: 0, dread: 0, ...o });
/** plus grand déplacement d'une articulation en une image ; le nez à part, car une tête de carton se retourne d'un coup */
function secousse(p: Puppet, images: number, a?: (i: number) => void) {
  let avant = articulations(p, true), corps = 0, nez = 0;
  for (let i = 0; i < images; i++) {
    a?.(i); updatePuppet(p, DT); const ici = articulations(p, true);
    ici.forEach((o, k) => { const d = Math.hypot(o.u - avant[k]!.u, o.v - avant[k]!.v); if (k === NEZ && p.kind !== 'chien') nez = Math.max(nez, d); else corps = Math.max(corps, d); }); avant = ici;
  }
  return { corps, nez };
}

describe('marionnettes', () => {
  it('jouent tout le répertoire demandé', () => { for (const k of TOUS) for (const n of VOULU[k].split(' ')) expect(PUPPET_ANIMS[k][n], `${k}.${n}`).toBeTruthy(); });

  it('ne sautent jamais d\'une image à l\'autre, boucles comprises', () => {
    for (const k of TOUS) for (const n in PUPPET_ANIMS[k]) { const s = secousse(naitre(k, n), Math.ceil(PUPPET_ANIMS[k][n]!.duree * 130)); expect(s.corps, `${k}.${n}`).toBeLessThan(`${k}.${n}` === 'fils.quitte_le_bord' ? 7 : 6.5); expect(s.nez, `${k}.${n} (tête)`).toBeLessThan(8); } // il se décroche : selon le souffle tiré à sa naissance, 6 à 6,9
  }, 120000);

  it('passent de n\'importe quel geste à n\'importe quel autre sans saut', () => {
    for (const k of TOUS) { const l = Object.keys(PUPPET_ANIMS[k]); for (const a of l) for (const b of l) if (a !== b) {
      if (k === 'gisant' && /^(se_protege|respire_encore|sursaute)$/.test(a) && b === 'terreur') continue; // la cloche (lavoir.cloche.ts) : une fois qu'ils l'ont vue, rien ne les renverse plus sur le dos
      const p = naitre(k, a, { animTime: PUPPET_ANIMS[k][a]!.duree * 0.4 }); updatePuppet(p, DT); const s = secousse(p, 34, i => { if (i === 3) setAnim(p, b); }); expect(s.corps, `${k} ${a} > ${b}`).toBeLessThan(10); expect(s.nez, `${k} ${a} > ${b} (tête)`).toBeLessThan(11);
    } }
  }, 120000);

  it('marchent sans glisser à la vitesse annoncée', () => {
    for (const k of TOUS) for (const n in PUPPET_ANIMS[k]) {
      if (k === 'lampe') continue; // personne ne la porte
      const a = PUPPET_ANIMS[k][n]!; if (!a.vitesse || a.vitesse < 0) continue;
      const p = naitre(k, n), pieds = k === 'chien' ? [5, 7, 9, 11] : [10, 12], sol = k === 'chien' ? 1 : 2.2; let avant = articulations(p), pose = 0, glisse = 0;
      for (let i = 0; i < 120; i++) { p.x += a.vitesse * DT; updatePuppet(p, DT); const ici = articulations(p); const bas = pieds.filter(f => ici[f]!.v < sol && avant[f]!.v < sol); for (const f of bas) { pose++; glisse += Math.abs(ici[f]!.u - avant[f]!.u + a.vitesse * DT); } avant = ici; }
      if (pose) expect(glisse / pose, `${k}.${n}`).toBeLessThan(0.4);
    }
  });

  it("sans tête, aucun crâne ne reste au mur quand il se retourne", () => {
    const out = new Uint8ClampedArray(480 * 270 * 4), mur = [{ id: 'mur', y: 200, x0: 0, x1: 480, z0: 0, z1: 200 }];
    // il ne lui reste que son chapeau, par terre : au-dessus, rien, d'où qu'on le fasse regarder
    for (const dx of [-60, -12, -4, 0, 4, 12, 60]) {
      const p = naitre('acteur', 'pose', { forme: 15, lookAt: { x: 200 + dx, z: 30 } }); for (let i = 0; i < 240; i++) updatePuppet(p, DT);
      peindre({ cam: { x: 0, y: 0 }, time: 0, screens: mur, puppets: [p] }, out); let haut = 0; for (let i = 0; i < 480 * 165; i++) if (out[i * 4]! > 60) haut++; expect(haut, `regard à ${dx} px`).toBe(0);
    }
  });

  it('signalent chaque évènement une fois', () => {
    const p = naitre('enfant', 'frappe_porte'); let n = 0; for (let i = 0; i < 23 * 60; i++) n += updatePuppet(p, DT).filter(e => e === 'coup').length; expect(n).toBe(9);
  });

  it('une reprise en boucle ne rejoue pas les sons du début', { timeout: 120000 }, () => {
    const suite = (kind: PuppetKind, anim: string, s: number) => { const p = naitre(kind, anim), l: string[][] = []; for (let i = 0; i < s * 60; i++) { const e = updatePuppet(p, 1 / 60); if (e.length) l.push(e); } return l; };
    expect(suite('enfant', 'frappe_porte', 40).flat()).toEqual(Array(9).fill('coup'));
    for (const k of TOUS) for (const n of Object.keys(PUPPET_ANIMS[k])) for (const e of suite(k, n, Math.min(14, PUPPET_ANIMS[k][n]!.duree * 2))) expect(new Set(e).size, `${k} ${n} ${e}`).toBe(e.length);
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

  it('l\'ombre du tas du puits passe la main à la marionnette sans couture', () => {
    const vraie = castMask({ light: { id: 'f', pos: { x: TAS_LAMP.x, y: TAS_LAMP.y + TAS_WALL, z: TAS_LAMP.z }, radius: 150, color: [1, 1, 1], intensity: 1, flicker: 0, castsShadow: true }, objects: [{ uid: 1, model: 'tas_puits', pos: { x: 0, y: TAS_WALL, z: 0 }, yaw: 0, flip: 0, castsShadow: true, visible: true }], occluders: [], target: { kind: 'wall', y: 0, rect: { x: -40, y: 0, w: 80, h: 50 } }, cell: 1 });
    const out = new Uint8ClampedArray(480 * 270 * 4), p = naitre('passeur', 'tas'); for (let i = 0; i < 40; i++) updatePuppet(p, DT);
    peindre({ cam: { x: 0, y: 0 }, time: 0, screens: [{ id: 'mur', y: 200, x0: 0, x1: 480, z0: 0, z1: 200 }], puppets: [p] }, out); let ecart = 0, aire = 0;
    for (let r = 0; r < 44; r++) for (let c = -24; c < 26; c++) { const a = out[((199 - r) * 480 + 200 + c) * 4]! > 100, b = vraie.bits[r * vraie.w + 27 + c]! > 0; if (b) aire++; if (a !== b) ecart++; }
    expect(aire).toBeGreaterThan(500); expect(ecart / aire).toBeLessThan(0.03);
  });

  it('l\'éteigneur se retourne de tout son corps : ni couture, ni saut, ni tranche', () => {
    const out = new Uint8ClampedArray(480 * 270 * 4), mur = [{ id: 'mur', y: 200, x0: 0, x1: 480, z0: 0, z1: 200 }];
    const vue = (p: Puppet) => { peindre({ cam: { x: 0, y: 0 }, time: 0, screens: mur, puppets: [p] }, out); const m = new Uint8Array(480 * 200); let aire = 0, x0 = 480, x1 = 0; for (let i = 0; i < m.length; i++) if (out[i * 4]! > 100) { m[i] = 1; aire++; if (i >= 480 * 150) { x0 = Math.min(x0, i % 480); x1 = Math.max(x1, i % 480); } } return { m, aire, robe: x1 - x0 + 1 }; };
    const ecart = (a: ReturnType<typeof vue>, b: ReturnType<typeof vue>) => { let n = 0; for (let i = 0; i < a.m.length; i++) if (a.m[i] !== b.m[i]) n++; return n / a.aire; };
    for (const [geste, de, a] of [['volte', 1, -1], ['volte_voile', -1, 1], ['fait_face', 1, 1]] as const) {
      const p = naitre('eteigneur', 'debout', { facing: de }); for (let i = 0; i < 60; i++) updatePuppet(p, DT); let avant = vue(p); const large = avant.robe;
      p.facing = a; setAnim(p, geste); updatePuppet(p, 0); expect(ecart(avant, vue(p)), `${geste}, départ`).toBeLessThan(0.02);
      for (let i = 0; i < 140; i++) { updatePuppet(p, DT); const ici = vue(p); expect(ecart(avant, ici), `${geste}, image ${i}`).toBeLessThan(0.16); expect(ici.robe, `${geste}, robe, image ${i}`).toBeGreaterThan(large * 0.55); avant = ici; }
    }
  });

  it('à deux, se touchent vraiment, à toutes les tailles et dans n\'importe quel ordre', () => {
    // geste, point de l'homme, point de l'enfant, écart permis, à partir de quand
    const touches: [Duo, string, string, number, number][] = [['prend_main', 'main', 'main', 2.2, 3.2], ['marche_main', 'main', 'main2', 2.2, 1], ['debout_main', 'main', 'main2', 2.2, 1], ['saute_au_cou', 'nuque', 'main', 4.2, 1], ['epaules', 'pieds', 'cheville', 3.5, 2.2], ['epaules_marche', 'pieds', 'cheville', 3.5, 0.6], ['dort', 'genoux', 'tete', 5.4, 9]];
    for (const [nom, a, b, max, des] of touches) for (const scale of [1, 1.5]) for (const facing of [1, -1] as const) for (const ordre of [0, 1]) {
      const h = naitre('passeur', 'debout', { scale, facing }), e = naitre('enfant', 'debout', { x: 200 + 20 * facing, facing: -facing as 1 | -1 }), l = ordre ? [h, e] : [e, h], v = PUPPET_ANIMS.passeur[nom === 'marche_main' || nom === 'epaules_marche' ? nom : 'debout']!.vitesse ?? 0;
      duo(h, e, nom); for (let i = 0; i < (des + 3) * 60; i++) { h.x += v * scale * facing * DT; for (const p of l) updatePuppet(p, DT); if (i > des * 60) { const m = attache(h, a)!, n = attache(e, b)!; expect(Math.hypot(m.x - n.x, m.z - n.z), `${nom} x${scale} ${facing} ${ordre} à ${(i / 60).toFixed(2)}`).toBeLessThan(max); } }
      const x = e.x; seul(e); h.x += 30; updatePuppet(h, DT); updatePuppet(e, DT); expect(e.x).toBe(x);
    }
  }, 120000);

  it('l\'épaule tressaille, et rien d\'autre', () => {
    const p = naitre('passeur', 'cuillere_arret', { scale: 1.5 }); for (let i = 0; i < 60; i++) updatePuppet(p, DT); const avant = articulations(p); for (let i = 0; i < 60; i++) updatePuppet(p, DT); articulations(p).forEach((o, k) => expect(Math.hypot(o.u - avant[k]!.u, o.v - avant[k]!.v)).toBeLessThan(1e-6));
    setAnim(p, 'tressaille'); let vus = 0; for (let i = 0; i < 70; i++) { vus += updatePuppet(p, DT).length; const ici = articulations(p); for (const k of [0, 1, 2, 3, 6, 8, 10, 12]) expect(Math.hypot(ici[k]!.u - avant[k]!.u, ici[k]!.v - avant[k]!.v), `articulation ${k}`).toBeLessThan(0.05); } expect(vus).toBe(1);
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
