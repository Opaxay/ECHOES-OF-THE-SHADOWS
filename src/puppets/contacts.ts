/** Points de contact, en px à l'échelle 1, mesurés vers l'avant depuis `p.x` : à multiplier par facing et scale pour caler le décor. */
export const CONTACT = {
  /** plan vertical de la porte : mère qui la tient, enfant qui y frappe */
  porteMere: 17, porteEnfant: 13,
  /** écart entre la mère et l'enfant qui marchent main dans la main (l'enfant devant) */
  mainDansLaMain: 13,
  /** chaîne que retiennent les gisants */
  chaine: 10,
  /** cierge que couvre l'éteigneur ; sa flamme est à `flammeHaut` px du sol */
  flamme: 38, flammeHaut: 26,
  /** la laveuse (donne_boire) s'agenouille à `malade` px devant le gisant (boit_aide), tournée vers lui */
  malade: 21,
} as const;
