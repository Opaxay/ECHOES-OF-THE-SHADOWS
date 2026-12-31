/**
 * LE VOL DU CORBEAU, en chiffres. Partagé par la cuisson des images (tools/chars : le manteau est simulé le long de ce vol) et par le jeu,
 * qui le lui fait parcourir : l'étoffe peinte et le chemin suivi doivent être les mêmes.
 * L'origine est l'endroit qu'il quitte, ou celui où il se pose ; `x` est compté vers l'avant, jamais il ne diminue : il ne vole pas à reculons.
 */
type Point = readonly [number, number];
/** Courbe lisse par des points, sans jamais dépasser entre deux. */
function courbe(p: readonly Point[]): (t: number) => number {
  const n = p.length, d = p.slice(1).map((q, i) => (q[1] - p[i]![1]) / (q[0] - p[i]![0])), m = p.map((_, i) => (i === 0 ? d[0]! : i === n - 1 ? d[n - 2]! : d[i - 1]! * d[i]! <= 0 ? 0 : 2 / (1 / d[i - 1]! + 1 / d[i]!)));
  return t => {
    if (t <= p[0]![0]) return p[0]![1]; if (t >= p[n - 1]![0]) return p[n - 1]![1] + m[n - 1]! * (t - p[n - 1]![0]); let i = 0; while (t > p[i + 1]![0]) i++;
    const [a, u] = p[i]!, [b, v] = p[i + 1]!, h = b - a, k = (t - a) / h, k2 = k * k, k3 = k2 * k; return u * (2 * k3 - 3 * k2 + 1) + m[i]! * h * (k3 - 2 * k2 + k) + v * (3 * k2 - 2 * k3) + m[i + 1]! * h * (k3 - k2);
  };
}
export interface Allure {
  /** px par seconde une fois lancé */ vite: number;
  /** secondes de freinage, ailes ouvertes */ frein: number;
  /** ce qu'il lui faut pour prendre sa vitesse */ lance: number;
  /** hauteur au-dessus de l'arrivée, selon les secondes qui restent : sur le sol, il se laisse descendre ; sur un perchoir, il plonge dessous et remonte s'y poser */
  sol: (reste: number) => number; perchoir: (reste: number) => number;
  /** hauteur gagnée depuis la poussée */ monte: (t: number) => number; plonge: (t: number) => number;
}
export const ALLURES: Record<'leger' | 'charge' | 'lanterne', Allure> = {
  leger: {
    vite: 185, frein: .9, lance: .3, sol: courbe([[0, 0], [.12, 2.5], [.3, 5.5], [.55, 7], [.9, 14], [1.5, 42], [2.3, 92], [3.4, 150]]), perchoir: courbe([[0, 0], [.1, 2], [.25, 3], [.5, -4], [.85, -7], [1.4, 12], [2.2, 58], [3.4, 128]]),
    monte: courbe([[0, 0], [.1, 6], [.25, 13], [.5, 23], [1, 54], [2, 132], [3, 212]]), plonge: courbe([[0, 0], [.1, 5], [.3, 9], [.6, 14], [1, 36], [2, 112], [3, 194]]),
  },
  // le manteau pèse presque autant que lui : il s'enfonce entre deux coups d'aile, et gagne sa hauteur sou par sou
  charge: {
    vite: 124, frein: 1, lance: 1, sol: courbe([[0, 0], [.15, 1], [.4, 5], [.7, 7], [1.1, 14], [1.8, 36], [2.8, 72], [4, 112]]), perchoir: courbe([[0, 0], [.12, 3], [.3, 4], [.6, -3], [1, -6], [1.7, 8], [2.6, 36], [4, 78]]),
    monte: courbe([[0, 0], [.12, 4], [.34, 10], [.52, 9], [.8, 17], [1.02, 17], [1.5, 32], [2.4, 66], [3.6, 116], [5, 176]]), plonge: courbe([[0, 0], [.2, 2.5], [.4, 3], [.75, -2], [1.1, -4], [1.6, 4], [2.5, 28], [3.6, 66], [5, 116]]),
  },
  // la lanterne ne pèse pas tant, mais elle balance : il va lentement, exprès. Chaque battement le porte, chaque plané le laisse descendre (RETOUR) ; au bout il passe sous le bord, et remonte s'y poser
  lanterne: {
    vite: 128, frein: 1.35, lance: .5, sol: courbe([[0, 0], [.15, 2], [.4, 5], [.7, 7], [1.1, 14], [1.8, 36], [2.8, 72], [4, 112]]),
    perchoir: courbe([[0, 0], [.1, 2.5], [.25, 4], [.45, 1], [.7, -8], [1.05, -19], [1.35, -24], [1.7, -22], [2.07, -25], [2.5, -32], [2.87, -35], [3.2, -31], [3.6, -34], [3.95, -30], [4.35, -33], [5, -30]]),
    monte: courbe([[0, 0], [.1, 5], [.25, 11], [.5, 18], [.9, 30], [1.5, 54], [2.4, 92], [3.6, 146]]), plonge: courbe([[0, 0], [.1, 4], [.3, 6], [.6, 5], [1, 10], [2, 44], [3, 84]]),
  },
};
/** Chemin fait `t` secondes après la poussée. */
export const parti = (a: Allure, t: number) => a.vite * (t - a.lance * (1 - Math.exp(-t / a.lance)));
/** Chemin qui reste, `reste` secondes avant de toucher. */
export const encore = (a: Allure, reste: number) => { const u = Math.min(1, reste / a.frein); return a.vite * (a.frein * (u * u - u * u * u / 3) + Math.max(0, reste - a.frein)); };
/** Durée d'un trajet de `d` px, des deux pattes en l'air aux deux pattes posées. */
export const duree = (a: Allure, d: number) => d / a.vite + a.lance + a.frein / 3;

/** Instants des images, en secondes, et distances : la poussée, le contact, le bec qui se ferme ou s'ouvre. Écrits ici une fois ; la cuisson les peint, le jeu s'y tient. */
export const INSTANTS = {
  /** de l'élan ramassé à la poussée, puis au contact depuis le début du freinage */ pousse: 3 / 15, touche: 10 / 15, pousseCharge: 5 / 15, toucheCharge: 15 / 15,
  /** le bec se ferme sur une petite chose, s'ouvre sur ce qu'il lâche, ou d'un coup de tête en l'air sur ce qui y pend */ pince: 6 / 14, lache: 6 / 11, ouvre: 3 / 13,
  /** les bottines ont touché, il lâche le manteau */ lacheCharge: 18 / 15,
  /** par terre : il mord la manche, le manteau bascule, tombe, il l'a par le col */ mord: 4 / 15, cede: 16 / 15, tombe: 21 / 15, prise: 29 / 15,
  /** le manteau debout, à cette distance devant lui, quand il va le tirer ; et de combien il saute en arrière quand il tombe */ devant: 17, recul: 10,
  /** couché, à cette distance de ses pattes ; et les bottines sous le bec, quand il le rend */ couche: 12, devantLache: 6,
};
/**
 * LE RETOUR, la lanterne au bec, d'un seul film peint : un long plané, un battement ample, encore un plané, deux coups d'aile à contre-air, les pattes devant ; il touche, plie, se redresse, replie ses ailes. Images, à `fps` par seconde.
 * Avant ce film il bat des ailes en boucle (`bat`) ; après, il attend (`garde`), puis se penche (`tend`, le bec arrive en `au`) et la tient au bout du bec (`offre`).
 * D'un point à l'autre de l'image le trajet est plus court : le film se prend en route, à l'une des `entrees`, ailes basses, juste comme l'essor finit.
 * Par terre, l'anneau est plus haut que lui : il se hausse pour le prendre (`prend`, le bec se ferme en `prise`), et s'arrache avec (`emporte`, la poussée en `pousse`).
 */
export const RETOUR = { fps: 15, bat: 11, touche: 43, n: 55, entrees: [0, 13, 24], garde: 40, tend: 13, au: 9, offre: 24, prend: 13, prise: 7, emporte: 18, pousse: 5 };
/** Le chemin de ce petit saut en arrière, `t` secondes après le début du geste : le corps le fait dans l'image, dont l'ancre ne bouge pas. */
export const bond = courbe([[0, 0], [15.5 / 15, 0], [17 / 15, 1], [19 / 15, 6], [21 / 15, INSTANTS.recul], [3, INSTANTS.recul]]);
/** Hauteur de ses pattes quand le manteau qu'il porte touche le sol. */
export const SUSPENDU = 11;
