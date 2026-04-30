import { StockMouvement } from '../types';

/**
 * Calcul le stock actuel pour un médicament donné basé sur ses mouvements.
 * RÈGLE MÉTIER : Interdiction de décrémenter à la prescription. Uniquement à la DELIVRANCE.
 */
export const calculateQuantityBalance = (mouvements: StockMouvement[]): number => {
  return mouvements.reduce((acc, mov) => {
    if (mov.type === 'IN') {
      return acc + mov.quantityUnit;
    } else {
      return acc - mov.quantityUnit;
    }
  }, 0);
};

/**
 * Convertit des boîtes en unités.
 */
export const boxesToUnits = (boxes: number, unitsPerBox: number): number => {
  return boxes * unitsPerBox;
};

/**
 * Calcul le prix d'un acte figé.
 */
export const getSnapshotPrice = (acteId: string, snapshots: Record<string, number>, currentPrice: number): number => {
  return snapshots[acteId] ?? currentPrice;
};
