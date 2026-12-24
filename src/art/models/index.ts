import type { ItemId, PropId, VoxelModel } from '../../core/types';
import * as items from './items';
import * as props from './props';
import { tas_puits } from './tas';

/** Tous les modèles, sculptés une seule fois au chargement. */
export const MODELS: Record<ItemId | PropId, VoxelModel> = {
  balle: items.balle(), chaise: items.chaise(), cerfvolant: items.cerfvolant(), manteau: items.manteau(), seau: items.seau(),
  pot: items.pot(), bois_cerf: items.bois_cerf(), cage: items.cage(), chandelier: items.chandelier(), branche: items.branche(),
  poupee: props.poupee(), panier: props.panier(), patere: props.patere(), tas_puits: tas_puits(), brasero: props.brasero(),
  roue: props.roue(), cruche: props.cruche(), bougie: props.bougie(),
};
