/** LA PETITE CLOCHE DANS SON DOS : tant qu'elle n'est pas sur sa tête, elle pend là, en bandoulière. On sait donc toujours s'il l'a, et ce que c'est. */
import type { DrawSprite, Frame, Pixels, RGB, Surface } from '../core/types';
import type { Player } from '../levels/api';

const px = (w: number, h: number): Pixels => ({ w, h, data: new Uint8ClampedArray(w * h * 4) }), vide = (w: number, h: number): Surface => ({ albedo: px(w, h), geo: px(w, h), mat: px(w, h) });
/** Rayon de la petite cloche selon la hauteur, bouche en bas, en px de sa vraie taille : la courbe de tools/chars/hero_cloche.ts. */
const TAILLE: readonly (readonly [z: number, r: number])[] = [[0, 6.75], [.7, 6.6], [1.6, 5.9], [2.8, 5.2], [4.4, 4.85], [6.2, 4.65], [7.9, 4.1], [9, 2.8], [9.5, .4]];
const rayon = (z: number) => { for (let i = 1; i < TAILLE.length; i++) { const a = TAILLE[i - 1]!, b = TAILLE[i]!; if (z <= b[0]) return a[1] + (b[1] - a[1]) * Math.max(0, (z - a[0]) / (b[0] - a[0])); } return 0; };
const BRONZE: readonly RGB[] = [[28, 20, 32], [68, 40, 58], [116, 72, 50], [160, 110, 60], [204, 158, 86], [248, 224, 156]];
/** La cloche, un peu renversée vers nous : l'anse, l'épaule, la lèvre, et le creux, juste de la taille d'une tête. `e` : grossissement ; `bat` : elle se balance, px ; `lueur` : ce qu'elle rend d'elle-même dans le noir, 0..1. Ancre : le milieu de sa bouche. */
export function montree(e: number, bat: number, lueur = .22): Frame {
  const R = Math.ceil(6.75 * e), H = Math.ceil(12.4 * e), creux = Math.max(1, Math.round(1.7 * e)), w = 2 * R + 7, h = H + creux + 2, s = vide(w, h), cx = R + 3, pose = (x: number, z: number, t: number, n: readonly [number, number]) => { const i = ((H - z) * w + cx + x) * 4; s.albedo.data.set([...BRONZE[Math.max(0, Math.min(5, Math.round(t)))]!, 255], i); s.geo.data.set([128 + n[0] * 127, 128 + n[1] * 127, 8 + z, 255], i); s.mat.data.set([t > .5 ? lueur * 255 : 0, 60, 0, 255], i); };
  const glisse = (z: number) => Math.round(bat * (1 - z / H));
  for (let z = 0; z <= Math.floor(9.5 * e); z++) {
    const v = z / e, r = rayon(v) * e; for (let x = -Math.floor(r); x <= Math.floor(r); x++) {
      // un jour franc à gauche, la joue sombre à droite, un filet au bas de la robe, une lèvre claire
      const u = x / (r + .01), filet = Math.abs(v - 2.4) < .5 / e, eclat = Math.exp(-(((u + .45) / .17) ** 2)) * (v > 1 && v < 8.4 ? 2 : .8); pose(x + glisse(z), z, 3.4 - u * 1.1 - u * u * .7 + eclat + (v < .8 ? 1.2 : 0) - (filet ? 1.5 : 0) - (Math.abs(u) > .93 ? 1 : 0), [u * .9, .15 + v * .06]);
    }
  }
  for (let a = 0; a <= 40; a++) { const q = a / 40 * Math.PI, x = Math.round(Math.cos(q) * 2 * e), z = Math.round((9.2 + Math.sin(q) * 2.6) * e); for (let k = 0; k < Math.max(1, Math.round(e * .8)); k++) pose(x + glisse(z), z - k, k ? 3 : 4.6, [Math.cos(q) * .5, .6]); }
  // sa bouche, tournée vers nous : la lèvre d'en face, puis le noir
  for (let y = 0; y <= creux; y++) for (let x = -R; x <= R; x++) { const q = Math.hypot(x / R, y / (creux + .4)); if (q <= 1) pose(x + glisse(0), -y, q > .84 ? 4.4 - x / R : 0, q > .84 ? [x / R * .7, -.2] : [0, -.6]); }
  return { surface: s, ax: cx, ay: H };
}
/** Au repos, puis quand elle bat sur sa hanche au rythme du pas. */
const pendue = [-1, 0, 1].map(b => montree(1, b, .06));

/** Où elle pend, selon le côté qu'il montre : x, y (devant ou derrière lui), hauteur de sa bouche. */
const PEND: Record<Player['facing'], readonly [number, number, number]> = { n: [1, 0, 9], s: [8, 0, 7], e: [-7, 0, 8], w: [7, 0, 8] };
/** Poses où on ne la voit pas là : il la met, il l'ôte, il la porte déjà, elle est sous la cape, il dort, il s'écroule. */
const SANS = /^(helm|veil|cape_|decouvre|lit_|wake|gisant|snuffed|s_affaisse|tombe|renverse)|_c_/;
/** Hauteur du corps au repos, px : les images sont rognées au plus juste, leur ancre dit donc de combien il monte et descend en marchant. */
const DEBOUT = 34;
let la = 0, quand = 0;
/** Où on la voit, et depuis quand : quand il se retourne elle passe d'un côté à l'autre, à VA px/s, au lieu d'y sauter. */
const VA = 100; let place: [number, number] | null = null, vue = 0;
/** 0 rangée .. 1 pendue. Sa main se libère ou se charge : elle sort de sous la cape, ou y rentre, elle ne surgit pas. */
export function pend(oui: boolean, t: number): number { const dt = t - quand; quand = t; return (la = dt < 0 || dt > .5 ? +oui : Math.max(0, Math.min(1, la + (oui ? dt : -dt) / .22))); }
/** `pas` : où il en est de son cycle, 0..1 (0 à l'arrêt). */
export function ceinture(cote: Player['facing'], clip: string, corps: Frame, pas: number, x: number, y: number, z: number): DrawSprite | null {
  if (SANS.test(clip)) { la = 0; return null; } // cachée : elle reviendra de dessous la cape, sans surgir
  const [x1, dy, z1] = PEND[cote], dt = quand - vue; vue = quand; if (!place || dt < 0 || dt > .12) place = [x1, z1]; else { const n = Math.hypot(x1 - place[0], z1 - place[1]), k = n ? Math.min(1, VA * dt / n) : 1; place = [place[0] + (x1 - place[0]) * k, place[1] + (z1 - place[1]) * k]; }
  // au milieu du chemin elle est derrière lui, sauf s'il nous tourne le dos
  const dx = Math.round(place[0]), dz = Math.round(place[1]), cache = cote !== 'n' && Math.abs(dx) < 5 ? 3 : 0, saute = Math.max(-5, Math.min(2, corps.ay - DEBOUT));
  return { frame: pendue[1 + Math.round(Math.sin(pas * Math.PI * 2))]!, x: x + dx, y: y + dy - cache, z: z + dz + saute + dy - cache, mute: true };
}
