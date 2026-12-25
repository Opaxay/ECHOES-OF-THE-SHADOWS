/**
 * Le livre qu'on a forcément en arrivant à chaque épisode : les pages que tous les parcours traversent, dans l'ordre où elles se vivent.
 * Sert quand on ouvre un chapitre sans avoir joué les précédents ici : un livre vide y serait un oubli.
 */
const PAGES: readonly (readonly string[])[] = [
  ['chien_balle', 'enfant_echelle', 'echelle_cassee', 'laveuses', 'eteigneur_bougie', 'enfant_doigt', 'veilleur', 'table_trois', 'enfant_tousse', 'mains_noires', 'lit_ombre', 'jouets_jetes', 'mere_porte', 'coups_porte', 'corbeau', 'cite_soleil'],
  ['portes_eteintes', 'deux_lampes', 'rideau_tire', 'geant_suie'],
  ['voeu', 'veillee', 'borde', 'chaise_vide', 'petite_cloche'],
  ['coulisses_toile', 'coulisses_attente', 'lampe_scene', 'deux_moities', 'affiche_ailee', 'petite_maison'],
  ['les_rangs', 'lutrin'],
  ['cerfvolant_pas_fini', 'clou_fil', 'pas_sable'],
];
export const livreDe = (episode: number): string[] => PAGES.slice(0, episode).flat();
/** Complète un livre à trous (une partie d'avant, commencée au milieu) sans rien déranger de ce qui y est. */
export const completer = (episode: number, livre: readonly string[]): string[] => { const l = livreDe(episode); return [...l, ...livre.filter(p => !l.includes(p))]; };
