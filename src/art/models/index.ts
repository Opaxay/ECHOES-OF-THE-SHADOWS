import type { ItemId, PropId, VoxelModel } from '../../core/types';
import { manteauQuiTombe, potQuiRoule } from './chute';
import * as cloches from './cloches';
import * as costume from './costume';
import * as dessous from './dessous';
import * as grenier from './grenier';
import * as items from './items';
import * as lampes from './lampes';
import * as portant from './portant';
import * as props from './props';
import * as rue from './rue';
import { tas_barque, tas_fondeur, tas_lampiste, tas_niche, tas_puits } from './tas';
import * as theatre from './theatre';

const pot = items.pot();
/** Tous les modèles, sculptés une seule fois au chargement. */
export const MODELS: Record<ItemId | PropId, VoxelModel> = {
  balle: items.balle(), chaise: items.chaise(), cerfvolant: items.cerfvolant(), manteau: items.manteau(), seau: items.seau(),
  pot, bois_cerf: items.bois_cerf(), cage: items.cage(), chandelier: items.chandelier(), branche: items.branche(),
  poupee: props.poupee(), panier: props.panier(), patere: props.patere(), tas_puits: tas_puits(), tas_puits_avant: tas_puits(false), brasero: props.brasero(),
  roue: props.roue(), cruche: props.cruche(), bougie: props.bougie(),
  echelle_toit: rue.echelle_toit(), tas_barque: tas_barque(), tas_niche: tas_niche(), tas_lampiste: tas_lampiste(), tas_fondeur: tas_fondeur(),
  barque: rue.barque(), drap: rue.drap(), grand_manteau: rue.grand_manteau(), manteau_linge: rue.manteau_linge(), poisson_tole: rue.poisson_tole(), valet: rue.valet(), chapeau: rue.chapeau(), lampe_fenetre: rue.lampe_fenetre(),
  ...manteauQuiTombe(), ...potQuiRoule(pot),
  cloche_petite: cloches.cloche_petite(), habit: cloches.habit(), chale: cloches.chale(), chariot: cloches.chariot(),
  ratelier: lampes.ratelier(), grille: lampes.grille(), grille_trou: lampes.grille_trou(), grille_tordue: lampes.grille_tordue(),
  mannequin: theatre.mannequin(), mannequin_assis: theatre.mannequin_assis(), cerceau: theatre.cerceau(), cape_theatre: theatre.cape_theatre(), perche: theatre.perche(),
  chapeau_plume: costume.chapeau_plume(), porte_habit: portant.porte_habit(0), porte_habit_tete_nue: portant.porte_habit(1), porte_habit_nu: portant.porte_habit(2), habits_tombes: costume.habits_tombes(), souliers: costume.souliers(),
  lampe_rampe: theatre.rampe(0, false), lampe_rampe_mi: theatre.rampe(1, false), lampe_rampe_haut: theatre.rampe(2, false),
  geant_bois: dessous.geant_bois(), ailes_bois: dessous.ailes_bois(), maison_poupee: dessous.maison_poupee(), maison_sans_enfant: dessous.maison_sans_enfant(), maison_ombre: dessous.maison_ombre(), maison_murs: dessous.maison_murs(),
  grand_cerfvolant: grenier.grand_cerfvolant(), bobine: grenier.bobine(), veilleuse: grenier.veilleuse(),
};
