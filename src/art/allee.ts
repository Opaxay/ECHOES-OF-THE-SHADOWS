/**
 * LE BRAS EN TRAVERS DE L'ALLÉE (planche `bras`), en chiffres. Partagé par la cuisson (tools/chars/allee_bras.ts) et par le jeu (src/levels/allee.ts).
 * Tout est donné pour un géant du rang de l'ouest, tourné vers l'est, depuis ses pieds quand il dort ; à l'est, x change de signe.
 */
export const BRAS = {
  fps: 30,
  /** `bras_leve` : il s'éveille et relève la tête vers nous ; `glas`, sa cloche cogne ; `vu`, la tête est droite. Ensuite il guette. s */
  leve: { glas: .2, vu: .42, n: 1.6 },
  /** `bras_tend` : un grand pas hors du rang, et le bras barre l'allée. `pas` : son pied tombe ; `dehors` : la main est ouverte devant nous ; `tate` à `fin` : elle cherche. s */
  tend: { pas: .36, dehors: .46, tate: .7, frole: 1.35, n: 2.1 },
  /** `bras_ferme` : elle se referme (`serre`), et il se redresse en nous tirant à lui. `bras_rentre`, `bras_recouche` : il regagne sa place, ou seulement le sommeil. s */
  ferme: { serre: .14, n: .5 }, rentre: { /** ses pieds se reposent */ pas: [.62, .84], n: 1.35 }, recouche: { n: .9 },
  /** où est la paume, px depuis ses pieds d'avant : loin, plus près de la caméra, et sa hauteur */
  main: { x: 84, y: 30, z: 33 },
} as const;
