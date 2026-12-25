/** OPTIONS du joueur : valeurs, enregistrement, et réglage appliqué à l'image. */
import { VIEW_H, VIEW_W } from '../core/types';
import { fitViewport } from '../render/viewport';

export type Lang = 'fr' | 'en';
export interface Options {
  lang: Lang;
  master: number; music: number; sfx: number;   // 0..1
  /** luminosité du jeu, 0..1 ; .5 = l'image telle que peinte */
  bright: number;
  fullscreen: boolean;
  rumble: boolean;
  /** gestes maintenus (voiler, lever) : un appui les tient, le suivant les lâche */
  latch: boolean;
  /** secousses de caméra coupées */
  reduceShake: boolean;
  /** éclairs, battements et scintillements adoucis */
  reduceFlash: boolean;
  /** multiple entier de 480x270, ou 'auto' = le plus grand qui tient */
  scale: 'auto' | number;
  /** famille de boutons dessinée ; 'auto' = celle de la manette branchée */
  pad: 'auto' | 'xbox' | 'ps' | 'switch';
}
const STORE = 'echoes.options';
const defaults = (): Options => ({
  lang: typeof navigator !== 'undefined' && /^fr/i.test(navigator.language) ? 'fr' : 'en',
  master: .8, music: .8, sfx: .9, bright: .5, fullscreen: false, rumble: true, latch: false, reduceShake: false,
  reduceFlash: typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches, scale: 'auto', pad: 'auto',
});
export function loadOptions(): Options {
  const o = defaults();
  try {
    const s = JSON.parse(localStorage.getItem(STORE) ?? '{}') as Partial<Options>;
    for (const k of Object.keys(o) as (keyof Options)[]) if (typeof s[k] === typeof o[k] || (k === 'scale' && typeof s[k] === 'number')) (o as unknown as Record<string, unknown>)[k] = s[k];
  } catch { /* stockage interdit ou abîmé */ }
  o.fullscreen = false; // le navigateur exige un geste du joueur : on y revient à son premier clic (lastFull)
  return o;
}
/** Le navigateur (ou la page qui encadre le jeu) permet-il le plein écran ? */
export const canFull = () => typeof document !== 'undefined' && document.fullscreenEnabled === true;
/** Le joueur était-il en plein écran la dernière fois ? À lire avant d'enregistrer quoi que ce soit. */
export function lastFull(): boolean { try { return (JSON.parse(localStorage.getItem(STORE) ?? '{}') as Partial<Options>).fullscreen === true; } catch { return false; } }
/** Gain appliqué à l'image pour un réglage de luminosité : le noir reste noir. */
export const brightGain = (v: number) => (v < .5 ? .75 + v * .5 : 1 + (v - .5) * 1.4);
export function saveOptions(o: Options) { try { localStorage.setItem(STORE, JSON.stringify(o)); } catch { /* navigation privée */ } }

/** Plus grand multiple qui tient dans la fenêtre, compté en pixels PHYSIQUES pour rester net sur tous les écrans. */
export const maxScale = (winW: number, winH: number, dpr: number) => Math.max(1, Math.floor(Math.min(winW * dpr / VIEW_W, winH * dpr / VIEW_H)));
export interface Fit { x: number; y: number; w: number; h: number; scale: number }
/** Place de l'image dans la fenêtre, en px CSS. « auto » suit exactement le cadrage du rendu, pour que les deux canvas se superposent. */
export function fitView(winW: number, winH: number, dpr: number, scale: Options['scale']): Fit {
  if (scale === 'auto') { const v = fitViewport(Math.round(winW * dpr), Math.round(winH * dpr)); return { x: v.x / dpr, y: v.y / dpr, w: v.w / dpr, h: v.h / dpr, scale: v.scale }; }
  const s = Math.max(1, Math.min(maxScale(winW, winH, dpr), scale)), w = VIEW_W * s / dpr, h = VIEW_H * s / dpr;
  // le coin tombe sur un pixel physique, sinon toute l'image bave
  const snap = (v: number) => Math.floor(v * dpr) / dpr;
  return { x: snap((winW - w) / 2), y: snap((winH - h) / 2), w, h, scale: s };
}
