/**
 * IL N'Y A PERSONNE DANS LE LIT : ce que le peintre (tools/chars/veilleur_decouvre.ts) et le jeu (src/levels/dortoir.decouvre.ts) doivent savoir l'un de l'autre. Instants en s depuis le début de chaque clip, distances en px de l'écran.
 */
export const DECOUVRE = {
  fps: 30,
  /** à genoux, la main sur le bout du traversin : elle s'enfonce, appuie encore, il comprend ; la main gauche ouvre la couverture ; la droite prend le traversin par ce bout-là, le sort, le tient en l'air, le secoue une fois, le recouche ; il lève la tête et cherche ; il pousse pour se lever, et le voilà en marche */
  lit: { creux: .28, encore: .9, comprend: 1.1, tire: 1.5, ouvert: 2, prend: 2.35, haut: 3.35, secoue: 3.95, baisse: 4.5, pose: 5.4, cherche: 5.65, leve: 6.2, fin: 7.85 },
  /** il arrive en marchant vers le nord, tant de px avant l'endroit où il s'arrête ; il tend l'oreille ; il appelle, un coup ; il revient sur ses pas ; il part vers ce qu'il a entendu */
  arrive: { px: 30, fin: 1.7 }, tient: 3, appelle: { glas: .42, fin: 1.7 }, rentre: { soupir: .5, fin: 2.5, px: 30 }, part: { fin: 1.15, px: 26 },
} as const;
/** Où est le traversin quand il l'a reposé, depuis la tête du lit : son milieu, sa hauteur. */
export const REPOSE = { x: 43, y: -11, z: 13 } as const;
