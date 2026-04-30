export interface Patient {
  id: string;
  firstName: string;
  lastName: string;
  birthDate: string;
  gender: 'M' | 'F';
  phone?: string;
  email?: string;
  address?: string;
  bloodGroup?: string;
  createdAt: string;
}

export interface Medicament {
  id: string;
  name: string;
  type?: string;
  boxPrice: number;
  unitPrice: number;
  unitsPerBox: number;
  minStock: number;
}

export interface Acte {
  id: string;
  name: string;
  price: number;
  category?: string;
}

export interface Consultation {
  id: string;
  patientId: string;
  date: string;
  reason: string;
  diagnosis?: string;
  notes?: string;
  status: 'scheduled' | 'completed' | 'cancelled';
  acteIds: string[];
  snapshots: Record<string, number>; // acteId -> price at that time
}

export interface StockMouvement {
  id: string;
  medicamentId: string;
  type: 'IN' | 'OUT';
  quantityUnit: number;
  reason?: string;
  date: string;
  referenceId?: string;
}

export interface Vente {
  id: string;
  patientId: string;
  date: string;
  totalAmount: number;
  status: 'pending' | 'paid' | 'partially_paid';
}
