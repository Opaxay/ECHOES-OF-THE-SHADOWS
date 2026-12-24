/** Façade de la reconnaissance d'ombres : projection (shadowcast), silhouettes (shadowmatch), gabarits et seuils (templates). */
export { castMask } from './shadowcast';
export { matchShape, rateShape, matchLadder, bridgeCoverage, bridgeStats, prepareShapes, type MatchOptions, type LadderFit, type BridgeStats } from './shadowmatch';
