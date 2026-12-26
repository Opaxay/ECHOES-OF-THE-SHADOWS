/**
 * LES RACCORDS DU HÉROS : les images entre deux états du jeu. Il freine et pivote, s'arrête, s'enveloppe, s'accroche, enjambe (dessinés par tools/chars/hero_gestes.ts).
 * Pour l'image seulement : à l'appui, le jeu a déjà tourné, stoppé ou saisi l'échelle. Un raccord couvre le geste de fond, qui avance dessous, et cède au moindre changement.
 */
import type { Clip } from '../core/types';
import type { Player } from '../levels/api';

export type Cote = Player['facing'];
export const BACK = { n: 's', s: 'n', e: 'w', w: 'e' } as const;
/** `de`, `vers` : le côté qu'il montre au début et à la fin ; `tour` : il pivote, son nom porte les deux côtés */
export interface Raccord { nom: string; de: Cote; vers: Cote; tour: boolean; t: number; dur: number }
/** Le geste de fond, et le côté où le jeu le tourne. */
export interface Etat { nom: string; d: Cote }
/** `trouve` : le clip d'un raccord, s'il est peint avec ce qu'il a dans les mains ; `elan(d)` : px/s qui l'emportent encore vers `d` ; `lance` : il marchait depuis assez longtemps pour avoir à s'arrêter ; `course` : il courait à l'instant ; `haut` : il est au-dessus du sol ; `reste` : instant du geste de fond, s */
export interface Alentour { trouve(r: Pick<Raccord, 'nom' | 'de' | 'tour'>): Clip | null; elan(d: Cote): number; lance: boolean; course: boolean; haut: boolean; reste: number }

const LIBRE = /^(idle|walk|run)$/, VA = /^(walk|run)$/;
/** Poses qui partent debout, les pieds sous lui : il peut s'y tourner d'abord. */
const DEBOUT = /^(kneel|look_up|refuse|pick|place|put|take|use|bell|knock|push_rotate|helm_o|land|saisit|roue_prend)/;
/** Finis debout, ou lâchés en route : il se tourne sans repasser par une image droite. */
const REDRESSE = /^(look_up|refuse|pick|place|put|take|use|bell|knock|land)$/;
/** Coupés avant la fin, ils la jouent quand même tant qu'il ne bouge pas. */
const FINIT = /^(rise|renverse)$/;
/** Peints sans les bottes : le jeu les pose lui-même au sol. */
export const NU = /^(frein|volte|arret|derape|cape|bras|enjambe)/;

export class Raccords {
  private file: Raccord[] = []; private was: Etat | null = null;
  get tete(): Raccord | null { return this.file[0] ?? null; }
  clear() { this.file = []; this.was = null; }
  /** Le côté que montre l'image, quand le jeu le tourne vers `d`. */
  regard(d: Cote): Cote { const r = this.tete; return !r ? d : r.t < r.dur / 2 ? r.de : r.vers; }

  suit(now: Etat, dt: number, o: Alentour): Raccord | null {
    const was = this.was, r = this.tete; this.was = { ...now };
    if (r && ((r.t += dt) >= r.dur - 1e-6 || (r.nom === 'frein' && o.elan(r.de) < 6))) this.file.shift();
    if (was && (was.nom !== now.nom || was.d !== now.d)) this.file = this.choisit(was, now, o);
    if (this.tete && !o.trouve(this.tete)) this.file = []; // il a pris ou lâché quelque chose en route
    return this.tete;
  }

  private choisit(was: Etat, now: Etat, o: Alentour): Raccord[] {
    const out: Raccord[] = [], r = this.tete, vu = this.regard(was.d), va = VA.test(now.nom), allait = VA.test(was.nom);
    const met = (nom: string, de = now.d, vers = de, tour = false) => { const c = o.trouve({ nom, de, tour }); if (c) out.push({ nom, de, vers, tour, t: 0, dur: c.frames.length / c.fps }); }, tourne = (a: Cote, b: Cote) => { if (a !== b) met(`volte_${a}${b}`, a, b, true); };
    if (now.nom === 'climb') { tourne(vu, 'n'); met(o.haut ? 'descend' : 'prend_echelle'); return out; }
    if (was.nom === 'climb') { if (!LIBRE.test(now.nom)) return out; if (o.haut) met('enjambe', 'n'); else if (!va) met('lache_echelle', 'n'); tourne('n', now.d); return out; }
    if (now.nom === 'idle' && was.d === now.d && r && FINIT.test(r.nom)) return this.file;
    if (now.nom === 'idle' && was.d === now.d && FINIT.test(was.nom)) { met(was.nom); if (out[0]) out[0].t = o.reste; return out.filter(q => q.t < q.dur); }
    if (vu !== now.d) {
      if (!(LIBRE.test(was.nom) || REDRESSE.test(was.nom)) || !(LIBRE.test(now.nom) || DEBOUT.test(now.nom))) return out;
      if (va && allait && BACK[vu] === now.d && o.elan(vu) > 20) met('frein', vu); tourne(vu, now.d);
    } else if (r?.tour && LIBRE.test(was.nom) && LIBRE.test(now.nom)) out.push(...this.file);
    if (now.nom === 'idle' && allait && o.lance) met(o.course ? 'derape' : 'arret');
    if (out.length) return out;
    if (now.nom === 'veilwalk' && allait) met('cape_vient'); else if (now.nom === 'raisewalk' && allait) met('bras_monte');
    else if (/^veil(walk|ed)$/.test(was.nom)) { if (va) met('cape_va'); else if (now.nom === 'idle') met('decouvre'); }
    else if (/^raise(walk|d)?$/.test(was.nom)) { if (va) met('bras_baisse'); else if (now.nom === 'idle') met('rabaisse'); }
    return out;
  }
}
