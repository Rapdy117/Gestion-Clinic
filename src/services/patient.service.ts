import { 
  collection, 
  addDoc, 
  updateDoc, 
  deleteDoc, 
  doc, 
  getDocs, 
  query, 
  orderBy,
  Timestamp
} from 'firebase/firestore';
import { db } from '../lib/firebase';
import { Patient } from '../types';

const COLLECTION_NAME = 'patients';

export const patientService = {
  async getAll(): Promise<Patient[]> {
    const q = query(collection(db, COLLECTION_NAME), orderBy('lastName', 'asc'));
    const snapshot = await getDocs(q);
    return snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Patient));
  },

  async create(patient: Omit<Patient, 'id' | 'createdAt'>): Promise<string> {
    const docRef = await addDoc(collection(db, COLLECTION_NAME), {
      ...patient,
      createdAt: new Date().toISOString(),
    });
    return docRef.id;
  },

  async update(id: string, patient: Partial<Patient>): Promise<void> {
    const docRef = doc(db, COLLECTION_NAME, id);
    await updateDoc(docRef, patient);
  },

  async delete(id: string): Promise<void> {
    const docRef = doc(db, COLLECTION_NAME, id);
    await deleteDoc(docRef);
  }
};
