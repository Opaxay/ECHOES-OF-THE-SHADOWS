/**
 * LE ROND : ce qu'on voit du fond du puits en levant la tête. Cinq moments, une seule image (rond.toile.ts). Ce qui s'y joue : docs/SPOILERS_HISTOIRE.md §7.
 * Points : `start` et `ciel` ; `eclipse` (reprend où elle en était) ; `noir` ; `etoiles` ; `aube` ; `seul` = noir, étoiles et aube de la fin courte.
 */
import type { SfxId, SfxOpts } from '../core/types';
import type { Level, World } from './api';
import { written } from './registry';
import { ROND } from './rond.room';
import { ImageRond, baisse, chargerRond } from './rond.image';
import type { Etat } from './rond.toile';

const doux = (a: number, b: number, v: number) => { const t = Math.max(0, Math.min(1, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
type Acte = 'ciel' | 'eclipse' | 'noir' | 'etoiles' | 'aube';
/** Éclipse : durée si l'on vient de lâcher la manette (s), avancée où un gant se lève, durées de son geste, avancée où l'on regarde le mur, et quand on prépare ce passage. */
export const ECLIPSE = { duree: 40, gant: .36, leve: 1, tient: 3.4, baisse: 1.3, prepare: .4, mur: .6 };
/** Noir : la note se tait, deux secondes de rien, le bronze touche la pierre et sonne douze secondes, les souffles, puis encore du noir. */
export const NOIR = { note: .9, cloche: 2.9, souffles: 14.4, fin: 19.5 };
export const ETOILES = { cloches: 7, tetes: 9.5, visages: 14, vus: 27, fin: 37, seul: 20 };
export const AUBE = { oiseau: 6.5, partis: 11, lueur: 8, fin: 24 };

// les images d'abord : le lieu n'est « chargé » que lorsqu'on peut le peindre
await chargerRond();

/** `etat` : ce que l'image montre en ce moment, pour les essais. */
export default function rond(): Level & { readonly etat: Etat } {
  let w!: World, image!: ImageRond, acte: Acte = 'ciel', t = 0, avance = 0, elan = 0, geste = 0, parti = false; const faits = new Set<string>();
  // sons de la fin : pas tous écrits au moment où ces lignes le sont ; un nom inconnu ne sonne pas, et rien ne casse
  const son = (id: string, o?: SfxOpts) => { w.audio.sfx(id as SfxId, o); }, boucle = (cle: string, id: string, o: SfxOpts | null) => { w.audio.loop(cle, id as SfxId, o); };
  /** une fois par acte, quand `t` passe l'instant dit */
  const a = (quand: number, nom: string, f: () => void) => { if (t >= quand && !faits.has(nom)) { faits.add(nom); f(); } };
  const seul = () => !!w.flags.rond_seul;

  function entrer(q: Acte) {
    acte = q; t = 0; faits.clear(); const vue = q === 'etoiles' || q === 'aube' ? 'haut' : 'bas'; if (!image || image.etat.vue !== vue) { image?.ranger(); image = new ImageRond(w, vue); }
    const e = image.etat; w.post.vignette = 0; w.post.fadeColor = [0, 0, 0];
    if (q === 'ciel') { e.treuil = true; e.t = 3; w.post.fade = 1; }
    if (q === 'eclipse') { avance = w.flags.rond_avance ?? 0; e.bronze = avance; e.cloches = doux(.12, .24, avance); e.t = 40; w.post.fade = 0; }
    if (q === 'noir') { for (const f of ['rond_avance', 'rond_gant', 'rond_mur']) delete w.flags[f]; w.checkpoint(seul() ? 'seul' : 'noir'); w.post.fade = Math.max(w.post.fade, seul() ? 1 : 0); e.bronze = 1; e.cloches = 0; e.treuil = seul(); }
    if (q === 'etoiles') { w.checkpoint('etoiles'); e.jour = 0; e.t = 60; e.treuil = seul(); e.bronze = seul() ? 0 : 1; e.nuit = .3; e.tetes = !seul(); e.partis = 1; w.post.fade = 1; }
    if (q === 'aube') { w.checkpoint('aube'); e.jour = 0; e.t = Math.max(e.t, 60); e.treuil = seul(); e.nuit = 1; e.tetes = !seul(); e.visages = 1; e.partis = 0; w.post.fade = 0; if (written('fond')) w.prepare('fond', 'matin'); }
    if (q === 'noir' || q === 'etoiles' || q === 'aube') { boucle('coeur', 'heart', null); boucle('sommeil', 'sleep_breath', null); if (q !== 'noir') boucle('soleil', 'note', { gain: 0 }); }
    image.net();
  }
  const partir = (point: string) => { if (parti || !written('fond')) return; parti = true; w.goto('fond', point, { net: true }); };

  const JOUER: Record<Acte, (dt: number) => void> = {
    ciel() { const e = image.etat; w.post.fade = 1 - doux(0, .7, t); e.jour = baisse(t % 14); e.corbeau = (t % 14) / 4 * 1.25 - .14; },
    eclipse(dt) {
      // elle n'avance que si l'on ne touche à rien ; elle ne recule jamais
      const e = image.etat, calme = w.input.idle, vite = calme > .8 ? 1 + .5 * doux(10, 26, calme) : 0, G = ECLIPSE; let bloque = false;
      if (avance >= G.gant && !w.flags.rond_gant) {
        // un gant se lève et les autres s'arrêtent. Il attend que nous aussi nous soyons immobiles
        bloque = true; if (geste < G.leve || geste >= G.leve + G.tient || vite > 0) geste += dt; if (geste >= G.leve + G.tient + G.baisse) w.flags.rond_gant = 1;
        e.gant = doux(0, G.leve, geste) * (1 - doux(G.leve + G.tient, G.leve + G.tient + G.baisse, geste));
      } else e.gant = 0;
      const but = bloque ? 0 : vite; elan += (but - elan) * Math.min(1, dt * (but > elan ? 1.1 : 5)); avance = Math.min(1, avance + elan * dt / G.duree); e.bronze = avance; e.cloches = doux(.1, .22, avance) * (1 - doux(.78, .92, avance));
      boucle('bronze', 'bronze_slide', elan > .04 ? { gain: .34 * Math.min(1, elan), rate: .92 + .08 * elan } : null);
      boucle('coeur', 'heart', { gain: .5 * (1 - .5 * avance), rate: 1 - .3 * avance }); boucle('sommeil', 'sleep_breath', { gain: .4 });
      if (avance >= G.prepare && !w.flags.rond_mur) a(0, 'prepare', () => { if (written('fond')) w.prepare('fond', 'eclipse'); });
      if (avance >= G.mur && !w.flags.rond_mur && written('fond')) { w.flags.rond_mur = 1; w.flags.rond_avance = avance; partir('eclipse'); }
      if (avance >= 1) { boucle('bronze', 'bronze_slide', null); entrer('noir'); }
    },
    noir() {
      w.post.fade = Math.max(w.post.fade, doux(.15, NOIR.note - .1, t)); if (t > NOIR.note) image.ranger();
      a(NOIR.note, 'note', () => { boucle('soleil', 'note', { gain: 0 }); w.audio.music('silence', .05); w.audio.hush?.({ depth: 1, fade: 0 }); });
      a(NOIR.cloche, 'cloche', () => { w.audio.hush?.(null, 0); son('great_bell'); }); a(NOIR.souffles, 'souffles', () => { son('breaths_out'); }); a(NOIR.fin, 'fin', () => { entrer('etoiles'); });
    },
    etoiles() {
      const e = image.etat, E = ETOILES, s = seul(); w.post.fade = 1 - doux(0, 2.6, t); if (!s) { e.bronze = 1 - doux(.4, 9.5, t); a(.4, 'glisse', () => { son('bronze_slide', { gain: .25 }); }); }
      e.nuit = .3 + .7 * doux(1, s ? 14 : 16, t); if (s) { a(E.seul, 'fin', () => { entrer('aube'); }); return; }
      a(E.cloches, 'cloches', () => { son('bells_down'); }); e.partis = 1 - doux(E.tetes, E.visages + 1, t); e.visages = Math.max(0, Math.min(1, (t - E.visages) / (E.vus - E.visages))); a(E.fin, 'fin', () => { entrer('aube'); });
    },
    aube() {
      const e = image.etat, A = AUBE; e.partis = doux(1.5, A.partis, t); e.aube = .16 * doux(1, 9, t) + .84 * doux(7, A.fin - 1, t); e.nuit = 1 - .75 * doux(6, A.fin - 3, t);
      e.soleil.k = doux(A.lueur, A.lueur + 5, t); e.soleil.a = 2.85 - 1.25 * Math.max(0, t - A.lueur) / (A.fin - A.lueur); e.corbeau = (t - A.fin + 8) / 5;
      a(A.oiseau, 'oiseau', () => { son('dawn_bird', { gain: .8 }); }); a(A.fin, 'fin', () => { partir('matin'); }); // pas encore de matin où aller : l'image reste là, elle est belle
    },
  };

  return {
    id: 'rond', room: ROND, echoes: [], sansAide: true, get etat() { return image.etat; },
    init(monde, point) {
      w = monde; Object.assign(w.player, { visible: false, frozen: true, hasLantern: false }); w.lantern.lit = false; w.camera.focus = { x: 240, y: 135 }; w.camera.snap();
      if (point === 'seul') w.flags.rond_seul = 1; else if (point === 'eclipse') w.flags.rond_seul = 0;
      entrer(point === 'seul' ? 'noir' : point === 'eclipse' || point === 'noir' || point === 'etoiles' || point === 'aube' ? point : 'ciel');
    },
    update(_, dt) { t += dt; JOUER[acte](dt); image.maj(dt); },
  };
}
