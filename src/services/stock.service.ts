import { 
  collection, 
  addDoc, 
  getDocs, 
  query, 
  where,
  orderBy
} from 'firebase/firestore';
import { db } from '../lib/firebase';
import { StockMouvement } from '../types';
import { calculateQuantityBalance } from '../core/stock';

const COLLECTION_NAME = 'stock_mouvements';

export const stockService = {
  async getMouvementsByMedicament(medicamentId: string): Promise<StockMouvement[]> {
    const q = query(
      collection(db, COLLECTION_NAME), 
      where('medicamentId', '==', medicamentId),
      orderBy('date', 'desc')
    );
    const snapshot = await getDocs(q);
    return snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as StockMouvement));
  },

  async getStockLevel(medicamentId: string): Promise<number> {
    const mouvements = await this.getMouvementsByMedicament(medicamentId);
    return calculateQuantityBalance(mouvements);
  },

  async addMouvement(mouvement: Omit<StockMouvement, 'id'>): Promise<string> {
    const docRef = await addDoc(collection(db, COLLECTION_NAME), mouvement);
    return docRef.id;
  },

  async getAllMouvements(limit: number = 50): Promise<StockMouvement[]> {
    const q = query(
      collection(db, COLLECTION_NAME),
      orderBy('date', 'desc')
    );
    const snapshot = await getDocs(q);
    return snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as StockMouvement));
  }
};
