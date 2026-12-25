/** LA VILLE dans le jeu : ses planches, son image refaite quand quelque chose bouge, et ses fenêtres qui répondent. */
import type { DrawSprite, Pixels } from '../core/types';
import type { World } from './api';
import { PLAN as P } from './murs.room';
import { ETAT_VILLE, VILLE, Ville, type EtatVille } from './murs.ville';
import { avant } from './rond.toile';

async function planche(nom: string): Promise<Pixels> {
  const r = await fetch(`${import.meta.env.BASE_URL}art/rooms/murs.${nom}.png`); if (!r.ok) throw new Error(`Image introuvable : murs.${nom}`);
  // valeurs exactes : ni gestion des couleurs ni alpha prémultiplié
  const b = await createImageBitmap(await r.blob(), { premultiplyAlpha: 'none', colorSpaceConversion: 'none' }), c = new OffscreenCanvas(b.width, b.height).getContext('2d', { willReadFrequently: true })!; c.drawImage(b, 0, 0);
  const d = c.getImageData(0, 0, b.width, b.height); b.close(); return { w: d.width, h: d.height, data: d.data };
}
let ville: Promise<Ville | null> | null = null, prete: Ville | null = null;
/** À appeler dès l'entrée. Rend null là où il n'y a pas d'images (essais sans navigateur) : la scène se joue quand même. */
export const chargerVille = () => ville ??= typeof OffscreenCanvas === 'undefined' ? Promise.resolve(null) : Promise.all(['ville_a', 'ville_b'].map(planche)).then(([a, b]) => prete = new Ville({ a: a!, b: b! }, (r, g, b) => { const c = avant(r, g, b); return [c[0] * 255, c[1] * 255, c[2] * 255]; })).catch((e: unknown) => { console.warn(e); ville = null; return null; });

const serre = (v: number, a = 0, b = 1) => Math.max(a, Math.min(b, v)), doux = (a: number, b: number, v: number) => { const t = serre((v - a) / (b - a)); return t * t * (3 - 2 * t); };
/** Réponse d'une fenêtre, `t` s après qu'elle s'est allumée : la lampe monte deux fois, puis reste. Lent : aucun éclair. */
export const reponse = (t: number) => t < 0 ? 0 : t < .3 ? doux(0, .3, t) * .75 : .75 + .25 * doux(.3, .6, t) - .62 * Math.exp(-(((t - .95) / .17) ** 2)) - .62 * Math.exp(-(((t - 1.75) / .17) ** 2));
/** Dernier groupe de fenêtres ; celle d'en haut, 255, n'en est pas : c'est `foyer` qui lui donne son heure. */
export const GROUPES = 255;

export class ImageVille {
  readonly etat: EtatVille = ETAT_VILLE(); /** instant où chaque groupe s'allume ; Infinity : il reste noir */ readonly heure = new Float32Array(256).fill(Infinity); t = 0;
  private sprite: DrawSprite | null = null; private cle = ''; private suite: Generator<void> | null = null;
  constructor(private readonly w: World) {}
  /** Combien ont répondu, 0..1. */
  get allumees() { let n = 0; for (let i = 0; i < GROUPES; i++) if (this.heure[i]! <= this.t) n++; return n / GROUPES; }
  /** `lampe` : son abscisse dans le lieu ; `leve` 0..1 ; `force` 0..1 : ce qui arrive jusqu'à la ville */
  update(dt: number, lampe: number, leve: number, force: number) {
    this.t += dt; if (!prete) return; if (this.suite) { if (this.suite.next().done) { this.suite = null; this.montrer(); } return; }
    const e = this.etat, V = P.gradins.ville; e.x = lampe - V.x; e.leve = leve; e.force = force; let bouge = 0; for (let i = 0; i <= GROUPES; i++) { const v = Math.round(reponse(this.t - this.heure[i]!) * 14) / 14; if (v !== e.fenetres[i]) { e.fenetres[i] = v; bouge++; } }
    const cle = `${Math.round(e.x * .5)}:${Math.round(leve * 40)}:${Math.round(force * 20)}:${Math.round(e.grille * 12)}:${Math.round(e.air * 40)}:${e.veille.map(v => Math.round(v * 5)).join('')}`; if (cle === this.cle && !bouge) return; this.cle = cle; this.suite = prete.etapes(e); if (!this.sprite) { for (const _ of this.suite) void _; this.suite = null; this.montrer(); }
  }
  /** `oui` faux : on ne la regarde plus */
  montrer(oui = true) { const w = this.w, V = P.gradins.ville; if (this.sprite) w.extraSprites = w.extraSprites.filter(s => s !== this.sprite); this.sprite = null; if (!oui || !prete) { this.cle = ''; return; } this.sprite = prete.sprite({ x: V.x, y: V.y + VILLE.h - 1 }); w.extraSprites.push(this.sprite); }
}
