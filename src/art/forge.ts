/** LA FORGE ET LA MAIN, en chiffres : partagés par la cuisson des images (tools/chars/gardiens_forge.ts), le décor et le jeu. Px d'écran depuis ses pieds, images du clip. */
/**
 * Trois coups, puis il se redresse, retourne la pièce, écoute, et relève le marteau. `couvre` : jusqu'où le métal chante encore, et couvre un pas.
 * guette : le signe qu'il nous a entendus. Le marteau remonte et reste en l'air (`haut`), la cloche tournée du côté du bruit ; il tient (`tient`), puis se remet en face de son enclume.
 */
export const FORGE = {
  n: 77, fps: 12, enclume: { x: 32, y: 9, h: 23 }, piece: 4,
  temps: { coup1: 3, coup2: 14, grand: 26, dresse: 30, tourne: 36, ecoute: 47, leve: 63 }, couvre: 36,
  guette: { n: 22, fps: 12, haut: 6, tient: 15 }, laisse: { n: 17, fps: 12, pose: 8 },
};
/**
 * La main à la planche aux encoches. x, y : sa paume, au-dessus de la place vide, le bout des doigts sur le bois ; haut : sa hauteur quand elle est à la dernière encoche ; leve : d'où elle redescend ; manque : de combien elle passe dessous quand on est trop petit.
 * tete : quelqu'un s'est mis sur la marche, et c'est nous. Elle passe l'encoche, se pose un peu dessous, sur le capuchon ou sur la cloche (`haut`), descend à l'épaule, prend l'étoffe entre deux doigts, et la rend : ce n'est pas lui. y : elle est au-dessus de nous, plus près que le mur.
 * va : elle suit le bois du bas vers le haut, un cran après l'autre (`crans` : l'image de chacun), et se lève au-dessus de la place. Puis une seule suite : personne, trop petit, trop grand, ou lui.
 */
export const MAIN = {
  x: 42, y: -13, haut: 51, leve: 13, manque: 14, encoches: [20, 27, 34, 41, 48],
  va: { n: 34, fps: 10, crans: [7, 11, 15, 19, 23] }, cherche: { n: 74, fps: 10, contact: 7, retour: 51 }, bas: { n: 50, fps: 10, passe: 5, contact: 10, retour: 32 }, trop: { n: 38, fps: 10, contact: 3, pousse: 17 },
  juste: { n: 30, fps: 10, contact: 8 }, tient: { n: 16, fps: 4 }, quitte: { n: 22, fps: 10 },
  tete: { n: 64, fps: 10, encoche: 5, contact: 10, etoffe: 23, lache: 38, montre: 47, y: -3, haut: { capuche: 42, cloche: 46 } },
  /** devant l'autre : elle se pose sur sa cloche (`haut`), descend sur la robe, et s'y enfonce, il n'y a personne dedans. x, y : ses pieds à lui, du chariot */
  leurre: { n: 56, fps: 10, contact: 13, robe: 25, creux: 30, recule: 36, haut: 57, x: -42, y: 6 },
};
