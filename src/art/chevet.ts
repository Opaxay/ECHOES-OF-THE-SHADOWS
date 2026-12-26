/**
 * AU CHEVET DU PETIT LIT : ce que le jeu et le peintre (tools/chars/gardiens_lit.ts) doivent savoir l'un de l'autre. Il est à genoux contre le lit, vu de dos, l'oreiller à sa gauche.
 * Distances en px du monde, instants en s depuis le début du clip.
 */
export const CHEVET = {
  /** ses genoux : de combien ils sont devant le bord du lit */ recul: 9,
  /** l'oreiller, à gauche de lui ; le dessus du matelas, celui de l'oreiller */ oreiller: 21, matelas: 13, tete: 17,
  /** il tâte : quand chaque main se pose */ tate: [.5, 1, 1.6, 2.2] as readonly number[],
  /** il remonte la couverture : la laine glisse, puis sa main se pose sur l'oreiller */ borde: { tire: .5, monte: 1.1, pose: 2 },
  /** endormi, l'heure le fait saluer : sa main quitte l'oreiller, et y revient */ salue: { lache: .25, revient: 1.9, tient: 2.5 },
  fps: 10, n: { agenouille: 11, tate: 36, releve: 12, borde: 28, endort: 22, veille: 16, salue: 28, serre: 13 },
} as const;
