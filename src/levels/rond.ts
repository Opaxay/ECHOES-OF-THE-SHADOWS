/**
 * LE ROND : ce qu'on voit du fond du puits en levant la tête. Cinq moments, une seule image (rond.toile.ts). Ce qui s'y joue : docs/SPOILERS_HISTOIRE.md §7.
 * Points : `start` et `ciel` ; `eclipse` (reprend où elle en était) ; `noir` ; `etoiles` ; `aube` ; `seul` = noir, étoiles et aube de la fin courte.
 */
import type { Action, SfxId, SfxOpts } from '../core/types';
import type { Level, World } from './api';
import { written } from './registry';
import { enTrain, occupe, PARTIR, PLACES, REPONDENT } from './rond.gens';
import { ROND } from './rond.room';
import { ImageRond, baisse, chargerRond } from './rond.image';
import { MATIN, type Etat } from './rond.toile';

const doux = (a: number, b: number, v: number) => { const t = Math.max(0, Math.min(1, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
/** Ceux qui la tirent se penchent d'abord, et s'écartent quand sa lèvre arrive : il ne reste que leurs mains. */
const penches = (k: number) => doux(0, .06, k) * (1 - doux(.62, .78, k));
type Acte = 'ciel' | 'eclipse' | 'noir' | 'etoiles' | 'aube';
/** Éclipse : durée si l'on vient de lâcher la manette (s), avancée où un gant se lève (on voit alors la cloche presque entière), durées de son geste, avancée où l'on regarde le mur, et quand on prépare ce passage. */
export const ECLIPSE = { duree: 40, gant: .42, leve: 1, tient: 3.4, baisse: 1.3, prepare: .4, mur: .6 };
/** Noir : la note se tait, le bronze touche la pierre deux secondes plus tard ; à la fin, par toute la ville, on souffle les lampes, et ce souffle-là ouvre les étoiles. */
export const NOIR = { note: .9, cloche: 2.9, souffles: 15.8, fin: 18.3 };
/**
 * Ce qui respire dans le noir, du début à la fin : premier souffle, puis tous les `pas` secondes ; `dure` : jusqu'où on l'entend. Chacun a son pas, sa hauteur et son côté :
 * le petit, celui qu'on entend depuis qu'il s'est endormi ; lui, long et grave ; le chien, court et par le nez, et qui rêve une fois ou deux. Jamais deux secondes sans l'un d'eux, même quand le chien n'est pas là.
 */
export const DORMEURS = [
  { qui: 'petit', son: 'sleep_breath', de: 1, pas: 3.6, dure: 2.45, gain: .72, rate: 1, cote: 0 },
  { qui: 'lui', son: 'sufferer_breath', de: 3.3, pas: 5.2, dure: 2.7, gain: 1.35, rate: .8, cote: -70, takes: [3, 4] },
  { qui: 'chien', son: 'prompter_breath', de: 4.5, pas: 3.1, dure: 1.4, gain: .8, rate: 1.9, cote: 80 },
] as const;
const REVES = [8.9, 15.1];
/** Étoiles : on pose les cloches, quelqu'un, puis les autres, puis l'oeil trouve les visages ; une étoile file ; on reste. `seul` : la fin courte, sans personne. */
export const ETOILES = { ouvert: 11, cloches: 8, venus: 10, tous: 25, visages: 24, vus: 44, file: 54, fin: 69, seul: 27 };
/** Ce qui compte pour un geste, en plus de tout ce qui remue (stick, souris). */
const GESTES: readonly Action[] = ['use', 'lantern', 'helmet', 'bell', 'veil', 'raise', 'sprint', 'rotL', 'rotR', 'flip', 'cancel'];
/** Celui qui répond : combien de temps après les étoiles, et combien de temps ça prend. */
const REPONSE = { apres: .45, dure: 1.6 };
/** Matin : le bleu, le rose (ils sont encore là, on les voit enfin à la lumière), ils s'en vont, l'or tourne sur la pierre, l'oiseau passe. */
export const AUBE = { oiseau: 12, rose: 23, part: 21, partis: 21 + PARTIR, lueur: 25, vol: 36.5, fin: 46 };

// les images d'abord : le lieu n'est « chargé » que lorsqu'on peut le peindre
await chargerRond();

/** `etat` : ce que l'image montre en ce moment, pour les essais. */
export default function rond(): Level & { readonly etat: Etat } {
  let w!: World, image!: ImageRond, acte: Acte = 'ciel', t = 0, avance = 0, elan = 0, geste = 0, parti = false, reste = false, calme0 = 0, tour = 0, fait = false; const faits = new Set<string>(), souffles = [0, 0, 0];
  // sons de la fin : pas tous écrits au moment où ces lignes le sont ; un nom inconnu ne sonne pas, et rien ne casse
  const son = (id: string, o?: SfxOpts) => { w.audio.sfx(id as SfxId, o); }, boucle = (cle: string, id: string, o: SfxOpts | null) => { w.audio.loop(cle, id as SfxId, o); };
  /** une fois par acte, quand `t` passe l'instant dit */
  const a = (quand: number, nom: string, f: () => void) => { if (t >= quand && !faits.has(nom)) { faits.add(nom); f(); } };
  const seul = () => !!w.flags.rond_seul;

  function entrer(q: Acte) {
    acte = q; t = 0; faits.clear(); souffles.fill(0); const vue = q === 'etoiles' || q === 'aube' ? 'haut' : 'bas'; if (!image || image.etat.vue !== vue) { image?.ranger(); image = new ImageRond(w, vue, { x: 0, y: 0 }); }
    const e = image.etat; w.post.vignette = 0; w.post.fadeColor = [0, 0, 0];
    if (q === 'ciel') { e.treuil = true; e.t = 3; w.post.fade = 1; }
    if (q === 'eclipse') { avance = w.flags.rond_avance ?? 0; e.bronze = avance; e.cloches = penches(avance); e.t = 40; w.post.fade = 0; }
    if (q === 'noir') { for (const f of ['rond_avance', 'rond_gant', 'rond_mur']) delete w.flags[f]; w.checkpoint(seul() ? 'seul' : 'noir'); w.post.fade = Math.max(w.post.fade, seul() ? 1 : 0); e.bronze = 1; e.cloches = 0; e.treuil = seul(); }
    if (q === 'etoiles') { w.checkpoint('etoiles'); e.jour = 0; e.t = MATIN - (seul() ? ETOILES.seul : ETOILES.fin); e.treuil = seul(); e.bronze = seul() ? 0 : 1; e.nuit = .3; e.tetes = !seul(); e.venus = 0; w.post.fade = 1; w.audio.hush?.(null, 3); }
    if (q === 'aube') { w.checkpoint('aube'); e.jour = 0; e.t = MATIN; e.treuil = seul(); e.nuit = 1; e.tetes = !seul(); e.venus = e.visages = 1; e.partis = 0; e.filante = -1; w.post.fade = 0; if (written('fond')) w.prepare('fond', 'matin'); }
    if ((q === 'noir' && !reste) || q === 'etoiles' || q === 'aube') { boucle('coeur', 'heart', null); boucle('sommeil', 'sleep_breath', null); if (q !== 'noir') boucle('soleil', 'note', { gain: 0 }); }
    image.net();
  }
  /** Le joueur vient-il de faire quelque chose ? Vrai au premier instant seulement. À lire une fois par pas. */
  function geste1() { const c = w.input.idle, oui = c < .05 && calme0 > .3 || GESTES.some(q => w.input.pressed(q)); calme0 = c; return oui; }
  /** Rien à faire ici, mais rien ne reste sans réponse : aussitôt, les étoiles peintes se ravivent. Et si personne ne bougeait, l'un de ceux dont on voit le visage s'incline à son tour, et sa cloche tinte contre la pierre. */
  function repondre() {
    const e = image.etat; if (e.ravive <= .5) { e.ravive = 1; son('ping', { gain: .22, rate: 1.5 }); }
    if (e.salue >= 0 || !e.tetes || occupe(t, t + REPONSE.apres + REPONSE.dure)) return;
    const vus = REPONDENT.map(id => PLACES.findIndex(q => q.id === id)).filter(n => e.visages >= PLACES[n]!.vu + .05 && !enTrain(PLACES[n]!.id, t)); if (!vus.length) return;
    const n = vus[tour++ % vus.length]!; e.salue = n; e.salut = -REPONSE.apres; son('ping', { gain: .45, rate: .82 + .05 * (n % 5), delay: REPONSE.apres });
  }
  const partir = (point: string) => { if (parti || !written('fond')) return; parti = true; w.goto('fond', point, { net: true }); };

  const JOUER: Record<Acte, (dt: number) => void> = {
    ciel() { const e = image.etat; w.post.fade = 1 - doux(0, .7, t); e.jour = baisse(t % 14); e.corbeau = (t % 14) / 4 * 1.25 - .14; },
    eclipse(dt) {
      // elle n'avance que si l'on ne touche à rien ; elle ne recule jamais ; et si l'on part voir le mur, elle attend le départ, même s'il tarde
      const e = image.etat, calme = w.input.idle, vite = calme > .8 && !parti ? 1 + .5 * doux(10, 26, calme) : 0, G = ECLIPSE; let bloque = false;
      if (avance >= G.gant && !w.flags.rond_gant) {
        // un gant se lève et les autres s'arrêtent. Il attend que nous aussi nous soyons immobiles
        bloque = true; if (geste < G.leve || geste >= G.leve + G.tient || vite > 0) geste += dt; if (geste >= G.leve + G.tient + G.baisse) w.flags.rond_gant = 1;
        e.gant = doux(0, G.leve, geste) * (1 - doux(G.leve + G.tient, G.leve + G.tient + G.baisse, geste));
      } else e.gant = 0;
      const but = bloque ? 0 : vite; elan += (but - elan) * Math.min(1, dt * (but > elan ? 1.1 : 5)); avance = Math.min(1, avance + elan * dt / G.duree); e.bronze = avance; e.cloches = penches(avance);
      boucle('bronze', 'bronze_slide', elan > .04 ? { gain: .34 * Math.min(1, elan), rate: .92 + .08 * elan } : null);
      boucle('coeur', 'heart', { gain: .5 * (1 - .5 * avance), rate: 1 - .3 * avance }); boucle('sommeil', 'sleep_breath', { gain: .4 });
      if (avance >= G.prepare && !w.flags.rond_mur) a(0, 'prepare', () => { if (written('fond')) w.prepare('fond', 'eclipse'); });
      if (avance >= G.mur && !w.flags.rond_mur && written('fond')) { w.flags.rond_mur = 1; w.flags.rond_avance = avance; partir('eclipse'); }
      if (avance >= 1) { reste = true; entrer('noir'); }
    },
    noir() {
      w.post.fade = Math.max(w.post.fade, doux(.15, NOIR.note - .1, t)); if (t > NOIR.note) image.ranger();
      // ce qui sonnait encore s'éteint avec l'image : un arrêt net s'entendrait comme une coupure
      if (reste) { const k = 1 - doux(0, NOIR.note - .1, t), fini = t >= NOIR.note; boucle('bronze', 'bronze_slide', fini ? null : { gain: .34 * k }); boucle('coeur', 'heart', fini ? null : { gain: .25 * k, rate: .7 }); boucle('sommeil', 'sleep_breath', fini ? null : { gain: .4 * k }); reste = !fini; }
      a(NOIR.note, 'note', () => { boucle('soleil', 'note', { gain: 0 }); w.audio.music('silence', .05); w.audio.hush?.({ depth: 1, fade: 0, keep: ['great_bell', 'breaths_out', 'dog_whine', ...DORMEURS.map(q => q.son)] }); });
      const x = w.player.pos.x, y = w.player.pos.y, chien = w.flags.puits_chien === 1 || seul();
      DORMEURS.forEach((q, n) => { if (q.qui === 'chien' && !chien || t < q.de + q.pas * souffles[n]!) return; souffles[n]!++; son(q.son, { x: x + q.cote, y, gain: q.gain, rate: q.rate, ...('takes' in q ? { takes: q.takes } : {}) }); });
      if (chien) REVES.forEach((r, n) => { a(r, `reve${n}`, () => { son('dog_whine', { x: x + 80, y, gain: .22, rate: .92, takes: [3] }); }); });
      a(NOIR.cloche, 'cloche', () => { son('great_bell'); }); a(NOIR.souffles, 'souffles', () => { son('breaths_out', { gain: .8 }); }); a(NOIR.fin, 'fin', () => { entrer('etoiles'); });
    },
    etoiles() {
      if (fait) repondre();
      const e = image.etat, E = ETOILES, s = seul(); w.post.fade = 1 - doux(0, 2.6, t); if (!s) { e.bronze = 1 - doux(.4, E.ouvert, t); boucle('bronze', 'bronze_slide', t < E.ouvert ? { gain: .25 * doux(.2, 1.4, t) * (1 - doux(E.ouvert - 1.5, E.ouvert, t)) } : null); }
      e.nuit = .3 + .7 * doux(1, s ? 14 : 18, t); e.filante = (t - (s ? 17 : E.file)) / 1.1; if (s) { a(E.seul, 'fin', () => { entrer('aube'); }); return; }
      a(E.cloches, 'cloches', () => { son('bells_down'); }); e.venus = Math.max(0, Math.min(1, (t - E.venus) / (E.tous - E.venus))); e.visages = Math.max(0, Math.min(1, (t - E.visages) / (E.vus - E.visages))); a(E.fin, 'fin', () => { entrer('aube'); });
    },
    aube() {
      const e = image.etat, A = AUBE; e.partis = Math.max(0, Math.min(1, (t - A.part) / (A.partis - A.part))); e.aube = .28 * doux(1, 15, t) + .27 * doux(11, A.rose, t) + .45 * doux(A.rose + 1, A.fin - 4, t); e.nuit = 1 - .75 * doux(5, A.fin - 12, t);
      e.soleil.k = doux(A.lueur, A.lueur + 7, t); e.soleil.a = 2.85 - 1.25 * Math.max(0, t - A.lueur) / (A.fin - A.lueur); e.corbeau = (t - A.vol) / 7;
      // les yeux quittent le ciel : on rend à `fond` un écran couleur de son mur avant le jour, à lui de le rouvrir
      w.post.fadeColor = [.08, .055, .2]; w.post.fade = doux(A.fin - 1.6, A.fin - .05, t);
      a(A.oiseau, 'oiseau', () => { son('dawn_bird', { gain: .8 }); }); a(A.vol, 'vol', () => { son('dawn_bird', { gain: .6 }); }); a(A.fin, 'fin', () => { partir('matin'); });
    },
  };

  return {
    id: 'rond', room: ROND, echoes: [], sansAide: true, get etat() { return image.etat; },
    init(monde, point) {
      w = monde; Object.assign(w.player, { visible: false, frozen: true, hasLantern: false }); w.lantern.lit = false; w.camera.focus = { x: 240, y: 135 }; w.camera.snap();
      if (point === 'seul') w.flags.rond_seul = 1; else if (point === 'eclipse') w.flags.rond_seul = 0;
      entrer(point === 'seul' ? 'noir' : point === 'eclipse' || point === 'noir' || point === 'etoiles' || point === 'aube' ? point : 'ciel');
    },
    update(_, dt) {
      t += dt; fait = geste1(); const e = image.etat; if (e.salue >= 0 && (e.salut += dt) > REPONSE.dure) e.salue = -1; e.ravive = Math.max(0, e.ravive - dt / 1.1);
      JOUER[acte](dt); image.maj(dt);
    },
  };
}
