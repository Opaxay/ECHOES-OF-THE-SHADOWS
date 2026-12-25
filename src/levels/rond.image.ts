/** L'IMAGE du rond dans le jeu : ses planches, sa mise à jour morceau par morceau, et l'ouverture de l'épisode 1, qui peut se jouer par-dessus n'importe quelle salle. */
import type { DrawSprite, Pixels, Vec2 } from '../core/types';
import type { Script, World } from './api';
import { ETAT, Toile, type Etat, type Planches } from './rond.toile';

/** Loin devant tout ce que la salle contient : le rendu trie par le pied, et ce pied-là est très au sud. */
const DEVANT = 500, PAS = 1 / 60;
const doux = (a: number, b: number, v: number) => { const t = Math.max(0, Math.min(1, (v - a) / (b - a))); return t * t * (3 - 2 * t); };

async function planche(nom: string): Promise<Pixels> {
  const r = await fetch(`${import.meta.env.BASE_URL}art/rooms/rond.${nom}.png`); if (!r.ok) throw new Error(`Image introuvable : rond.${nom}`);
  // valeurs exactes : ni gestion des couleurs ni alpha prémultiplié
  const b = await createImageBitmap(await r.blob(), { premultiplyAlpha: 'none', colorSpaceConversion: 'none' }), c = new OffscreenCanvas(b.width, b.height).getContext('2d', { willReadFrequently: true })!; c.drawImage(b, 0, 0);
  const d = c.getImageData(0, 0, b.width, b.height); b.close(); return { w: d.width, h: d.height, data: d.data };
}
let toile: Promise<Toile | null> | null = null, prete: Toile | null = null;
/** À appeler tôt. Rend null là où il n'y a pas d'images (essais sans navigateur) : la scène se joue quand même, sans rien montrer. */
export function chargerRond(): Promise<Toile | null> {
  const noms = ['bas', 'haut', 'treuil', 'treuilh', 'ciel', 'nuages', 'gens', 'cloche', 'clocheh', 'mains'] as const;
  return toile ??= typeof OffscreenCanvas === 'undefined' ? Promise.resolve(null) : Promise.all(noms.map(planche)).then(l => prete = new Toile(Object.fromEntries(noms.map((n, i) => [n, l[i]!])) as unknown as Planches)).catch((e: unknown) => { console.warn(e); toile = null; return null; });
}

/** Un quart d'image par pas de jeu, donc quinze images par seconde : c'est la cadence de l'eau et des nuages peints, et jamais un pas trop long. */
export class ImageRond {
  readonly etat: Etat; private suite: Generator<void, void, void> | null = null; private sprite: DrawSprite | null = null;
  /** `coin` : celui de la caméra quand on le connaît d'avance. En arrivant sans noir, elle est encore dans le lieu quitté au moment où l'on peint la première image. */
  constructor(private readonly w: World, vue: Etat['vue'], private readonly coin?: Vec2) { this.etat = ETAT(vue); }
  /** Tout de suite et en entier : à l'arrivée, et quand on change de vue. */
  net() { if (!prete) return; this.suite = null; prete.composer(this.etat); this.montrer(); }
  maj(dt: number) {
    this.etat.t += dt; if (!prete) return; this.suite ??= prete.etapes(this.etat); if (this.suite.next().done) { this.suite = null; this.montrer(); }
    const s = this.sprite, c = this.camera(); if (s) { s.x = c.x; s.y = c.y + DEVANT; }
  }
  ranger() { this.suite = null; this.oter(); }
  private camera(): Vec2 { return this.coin ?? (this.w.camera as { pos?: Vec2 }).pos ?? { x: 0, y: 0 }; }
  private oter() { const s = this.sprite; if (s) this.w.extraSprites = this.w.extraSprites.filter(q => q !== s); this.sprite = null; }
  private montrer() { const c = this.camera(); this.oter(); this.sprite = { ...prete!.sprite({ x: c.x, y: c.y + DEVANT }), z: DEVANT }; this.w.extraSprites.push(this.sprite); }
}

/** Le jour d'or n'est pas tout à fait fixe : il baisse deux fois, à peine, comme une flamme qu'on respire. */
export const baisse = (t: number) => 1 - .16 * Math.exp(-(((t - 1.7) / .16) ** 2)) - .1 * Math.exp(-(((t - 2.35) / .13) ** 2));
/**
 * OUVERTURE DE L'ÉPISODE 1 : le rond d'or, un oiseau le traverse, puis les yeux se ferment.
 * `yield* cielOuverture(w)` dans un script de la salle du puits, héros gelé, avant son réveil. Rend l'écran NOIR (post.fade = 1) : à l'appelant de le rouvrir, comme d'habitude.
 * Appeler `chargerRond()` au chargement du lieu ; si les images ne sont pas là, on ne montre rien et on rend la main aussitôt.
 */
export function* cielOuverture(w: World, secondes = 4): Script {
  let la = prete !== null; if (!la) { void chargerRond().then(() => { la = true; }); for (let t = 0; !la && t < 3; t += PAS) yield 0; }
  if (!prete) { w.post.fade = 1; return; }
  const im = new ImageRond(w, 'bas'), avant = { ambience: w.ambience, vignette: w.post.vignette }, e = im.etat; e.treuil = true; e.t = 3; w.ambience = { ...w.ambience, fogAmount: 0, shafts: [] }; w.post.vignette = 0;
  try { im.net(); for (let t = 0; t < secondes; t += PAS) { w.post.fade = Math.max(1 - doux(0, .7, t), doux(secondes - .34, secondes - .04, t)); e.jour = baisse(t); e.corbeau = t / secondes * 1.25 - .14; im.maj(PAS); yield 0; } } finally { w.post.fade = 1; im.ranger(); w.ambience = avant.ambience; w.post.vignette = avant.vignette; }
}
