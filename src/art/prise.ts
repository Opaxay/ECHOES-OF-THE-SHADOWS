/**
 * QUAND UN GÉANT À CLOCHE NOUS TROUVE, en chiffres. Partagé par la cuisson des images (tools/chars/gardiens_prise.ts) et par le jeu (src/levels/cape.ts) :
 * le doigt peint et la petite cloche, la grande cloche peinte et celui qu'elle prend, doivent être au même endroit au pixel près.
 * Tout est donné pour un géant qui regarde vers l'est ; vers l'ouest, x change de signe.
 */
/**
 * LE SOUPÇON (`effleure`, e w, sans ses jambes). `ecart` : ses pieds à tant de px de nous, et `y` px plus près de la caméra. `cloche` : où la petite cloche dépasse de la cape, sa bouche, depuis nos pieds, du côté où il est.
 * `penche` : il est au-dessus de nous. `contact` : son doigt la touche. `retire` : sa main s'en va, il n'écoute plus ; `fin` : redressé. s.
 */
export const EFFLEURE = { ecart: 54, y: 2, cloche: { x: 10, y: -1, z: 9 }, fps: 12, n: 46, penche: 6 / 12, contact: 18 / 12, retire: 34 / 12, fin: 45 / 12 } as const;
/**
 * LA PRISE (`avale`, e w, jambes comprises). `x`, `y` : où sa cloche tombe, px depuis ses pieds : c'est là que nous devons être.
 * `empoigne` : ses deux mains se ferment sur sa propre cloche. `haut` : elle est au bout de ses bras. `avale` : elle est sur nous jusqu'aux genoux. `ecrase` : elle touche le sol. `mange` : ce qui dépassait encore est rentré dessous. s.
 */
export const AVALE = { x: 27, y: 7, avant: 30.6, fps: 20, n: 53, empoigne: 6 / 20, haut: 13 / 20, avale: 20 / 20, ecrase: 30 / 20, mange: 42 / 20, fin: 52 / 20 } as const;
/**
 * SANS PETITE CLOCHE (`effleure_tete`, e w, sans ses jambes). La même main, mais c'est le sommet de notre tête qu'elle cherche, là où l'un des leurs en aurait une : elle touche, elle retouche, il n'y a rien.
 * `ecart`, `y` : comme plus haut. `z` : notre tête. `contact`, `encore` : ses deux touches ; `compris` : sa cloche se penche, il sait ; la suite est à la prise. s.
 */
export const TETE_NUE = { ecart: 48, y: 2, z: 32, fps: 12, n: 42, penche: 6 / 12, contact: 18 / 12, encore: 26 / 12, compris: 33 / 12, fin: 41 / 12 } as const;
