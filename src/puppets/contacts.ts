/** Points de contact, en px à l'échelle 1, mesurés vers l'avant depuis `p.x` : à multiplier par facing et scale pour caler le décor. */
export const CONTACT = {
  /** plan vertical de la porte : mère qui la tient, enfant qui y frappe */
  porteMere: 17, porteEnfant: 13, /** à 56 px */ porteHomme: 19,
  /** la mère à une fenêtre (`forme` 1) : hauteur où l'appui la coupe, depuis ses pieds */
  appuiMere: 25,
  /** l'enfant, le front contre une pierre (visage_mur) : distance de la pierre */
  pierreEnfant: 9,
  /** celui qui prend la lampe que personne ne tient se place à `lampe` px derrière l'origine de celle-ci : elle passe devant son manteau */
  lampe: 6,
  /** écart entre la mère et l'enfant qui marchent main dans la main (l'enfant devant) */
  mainDansLaMain: 13,
  /** chaîne que retiennent les gisants */
  chaine: 10,
  /** cierge que couvre l'éteigneur ; sa flamme est à `flammeHaut` px du sol */
  flamme: 38, flammeHaut: 26,
  /** la laveuse (donne_boire) s'agenouille à `malade` px devant le gisant (boit_aide), tournée vers lui */
  malade: 21,
  /** rayon de la balle ; où elle touche le sol quand la mère ou l'enfant se baisse pour la prendre (ramasse) */
  balle: 2.9, ramasseMere: 13, ramasseEnfant: 10.2,
  /** la vieille femme, depuis le milieu de l'appui : pied de la lampe sur l'appui ; tringle de son rideau (demi-largeur, hauteur) */
  lampeVieille: 17, rideau: 20, rideauHaut: 40,
  /** la mère ouvre (ouvre_porte), en s depuis le début du geste : sa main pousse le verrou, il est au bout, elle tire, la porte cède */
  ouvreMere: { pousse: 2.36, verrou: 2.52, tire: 4.3, cede: 5.3 },
  /** l'axe du treuil du machiniste, et le rayon de sa manivelle */
  treuil: { x: 15, z: 24, r: 6.4 },
} as const;
