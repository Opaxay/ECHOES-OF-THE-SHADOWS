/**
 * LA MARCHE, en chiffres : celle du veilleur, puis celle du héros. Partagée par la cuisson des images (tools/chars) et par le jeu :
 * le pied peint et le pied posé au sol doivent être le même.
 * Les angles sont des caps à l'écran, en radians : 0 vers l'est, un quart de tour vers le sud.
 */
/** La vue de 3/4 écrase la profondeur : un pas vers le bas de l'image couvre deux fois moins de pixels que le même pas de côté. */
export const SQUASH = .5;
export const DIRS = ['e', 'se', 's', 'sw', 'w', 'nw', 'n', 'ne'] as const;
export type Dir = (typeof DIRS)[number];
/** nombre de caps dessinés pour les jambes, et d'images pour un tour complet sur place */
export const LEG_DIRS = 16, SPIN = 32;
/** Part du cycle où un pied porte. Au-delà de la moitié : les deux pieds se partagent un instant le poids. */
export const STANCE = .64;
/** Foulée (deux pas) vers l'est et vers le sud, en px ; `weight` : à quel point le corps tombe vite sur la jambe et se hisse lentement. */
export interface Gait { x: number; y: number; weight: number; /** instant du cycle où il va le plus vite, si ce n'est pas quand le poids tombe */ vif?: number }
export const GAITS: Record<'walk' | 'grope' | 'charge' | 'wade', Gait> = {
  walk: { x: 44, y: 32, weight: .5 }, grope: { x: 30, y: 22, weight: .55 }, charge: { x: 142, y: 102, weight: .16, vif: .38 }, wade: { x: 34, y: 25, weight: .35 },
};
export const strideOf = (g: Gait, a: number) => 1 / Math.hypot(Math.cos(a) / g.x, Math.sin(a) / g.y);
/** Durée relative de chaque instant du cycle. Moyenne 1 : la vitesse moyenne ne change pas. Le plus vif : quand le poids tombe sur la jambe. */
export const linger = (g: Gait, phase: number) => 1 - g.weight * Math.cos(4 * Math.PI * (phase - (g.vif ?? .04)));
/** Le héros va vite pour sa taille : un pied ne porte que le temps que le corps passe au-dessus. Les foulées sont dans ses clips. */
export const HERO = { wide: 2.5, drawn: .6 };
/** jusqu'où sa botte se pose devant lui, px d'écran */
export const heroReach = (a: number) => Math.hypot(6.2 * Math.cos(a), 4.2 * Math.sin(a));
/** Le héros, par direction : lacet de son corps, degrés (jamais tout à fait de face ni de profil), et ses pieds au repos [vers sa gauche, devant lui], droit puis gauche. */
export const HERO_YAW = { s: -14, e: 68, n: 168, w: -68 } as const;
export const HERO_FEET: readonly [readonly [number, number], readonly [number, number]] = [[-2.1, .4], [2.1, -.6]];
/** Pieds au repos dans le repère du corps : [vers sa gauche, devant lui]. Droit, puis gauche. */
export const REST_FEET: readonly [readonly [number, number], readonly [number, number]] = [[-5.6, 2], [5.6, -2.5]];
/** Lacet du modèle (0 = de face) qui avance selon ce cap à l'écran. */
export const yawOf = (a: number) => Math.atan2(Math.cos(a), Math.sin(a) / SQUASH);
export const capOf = (yaw: number) => Math.atan2(Math.cos(yaw) * SQUASH, Math.sin(yaw));
/** Point au sol [vers sa gauche, devant lui] d'un corps tourné de `yaw`, en px d'écran. */
export const onGround = (yaw: number, left: number, ahead: number) => ({ x: Math.cos(yaw) * left + Math.sin(yaw) * ahead, y: (Math.cos(yaw) * ahead - Math.sin(yaw) * left) * SQUASH });
/** Lacet du buste pour les huit directions : jamais de face, ni de dos, ni de profil stricts, les trois quarts se lisent mieux. */
const TORSO = [62, 34, -9, -34, -62, -128, -188, -232].map(d => (d * Math.PI) / 180);
export function torsoYaw(a: number) {
  const u = ((((a / (Math.PI / 4)) % 8) + 8) % 8), i = Math.floor(u), p = TORSO[i]!, q = i === 7 ? TORSO[0]! - 2 * Math.PI : TORSO[i + 1]!; return p + (q - p) * (u - i);
}
/** L'escalier du lavoir : deux marches par boucle de `monte`, `y` px vers le fond et `z` vers le haut. Comme au halage, le corps ne se déplace qu'en changeant d'image. */
export const MONTEE = { n: 18, fps: 20, y: 12, z: 14 };
/** LE HALAGE : la masse tirée d'un pas (s, px). `avance` : où elle en est, 0..1, `k` allant de 0 à 1 une fois les chaînes tendues. */
export const HALAGE = { duree: 1.85, tend: .35, pas: 56, images: 25, avance: (k: number) => k * k * (2.2 - 1.2 * k) };
/** Un attelé, corps et jambes, n'est qu'une image : elle ne se déplace qu'en changeant, et de pixels entiers. Sinon ses pieds glisseraient. Px parcourus depuis le début du pas, image par image. */
export const HALAGE_BONDS: readonly number[] = Array.from({ length: HALAGE.images }, (_, i) => Math.round(HALAGE.pas * HALAGE.avance(Math.max(0, Math.min(1, (i / (HALAGE.images - 1) * HALAGE.duree - HALAGE.tend) / (HALAGE.duree - HALAGE.tend))))));
