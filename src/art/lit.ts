/**
 * SA MAIN S'EN VA DE LA PETITE CLOCHE : les instants que le peintre (tools/chars/veilleur_lit.ts) et le jeu (src/levels/dortoir.main.ts) doivent savoir l'un de l'autre. En s, depuis le coup de l'heure.
 */
export const MAIN = {
  /** ses doigts quittent le bronze ; sa main est loin ; elle se remet en route ; elle se pose ; il dort de nouveau */ lache: .3, loin: 1, revient: 3.3, pose: 4.1, fin: 4.4,
  /** il respire, incliné : entre ces deux instants rien ne change que son souffle, on peut l'y faire attendre */ souffle: [2.1, 3.25] as const,
  /** on a pris la cloche sous sa main : il serre, tire, tire encore, lâche, se rendort */ retient: { serre: .1, tire: .34, encore: .95, lache: 1.5, fin: 2.4 },
} as const;
