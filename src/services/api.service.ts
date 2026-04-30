import { http } from './http';
import {
  Acte,
  Appointment,
  ClinicNotification,
  ClotureCaisse,
  Consultation,
  ConsultationActInput,
  ConsultationDetail,
  ConsultationInput,
  Delivery,
  DeliveryDetail,
  Invoice,
  InvoiceDetail,
  Medicament,
  Patient,
  PatientClinicalSummary,
  PatientFlowSnapshot,
  Payment,
  Prescription,
  PrescriptionDetail,
  Purchase,
  PurchaseDetail,
  Sale,
  SaleDetail,
  Service,
  ServiceTicket,
  StockLot,
  StockMouvement,
  Supplier,
  User,
  Visit,
  VisitBillingRow,
  VisitDetail,
  ReportStats,
  VenteHistoriqueLigne,
  NotificationStats,
  ClinicSettings,
  VenteJourLigne,
  VenteMedicamentHistorique,
} from '../types/clinic';

type IdResponse = { id: number };
type SuccessResponse = { success: true };

export const clinicApi = {
  getPatients: async (params?: { search?: string }): Promise<Patient[]> => {
    const res = await http.get<Patient[]>('/patients', { params });
    return res.data;
  },
  createPatient: async (patient: Partial<Patient>): Promise<number> => {
    const res = await http.post<IdResponse>('/patients', patient);
    return res.data.id;
  },
  updatePatient: async (id: number, patient: Partial<Patient>): Promise<void> => {
    await http.put(`/patients/${id}`, patient);
  },
  deletePatient: async (id: number): Promise<void> => {
    await http.delete(`/patients/${id}`);
  },
  getPatientClinicalSummary: async (id: number): Promise<PatientClinicalSummary> => {
    const res = await http.get<PatientClinicalSummary>(`/patients/${id}/clinical-summary`);
    return res.data;
  },

  getUsers: async (): Promise<User[]> => {
    const res = await http.get<User[]>('/users');
    return res.data;
  },
  createUser: async (payload: Partial<User>): Promise<number> => {
    const res = await http.post<IdResponse>('/users', payload);
    return res.data.id;
  },
  updateUser: async (id: number, payload: Partial<User>): Promise<void> => {
    await http.put(`/users/${id}`, payload);
  },
  deleteUser: async (id: number): Promise<void> => {
    await http.delete(`/users/${id}`);
  },

  getClinicSettings: async (): Promise<ClinicSettings> => {
    const res = await http.get<ClinicSettings>('/settings');
    return res.data;
  },
  updateClinicSettings: async (payload: Partial<ClinicSettings>): Promise<void> => {
    await http.put('/settings', payload);
  },
  getServices: async (params?: { includeInactive?: boolean }): Promise<Service[]> => {
    const res = await http.get<Service[]>('/services', {
      params: params?.includeInactive ? { all: 1 } : undefined,
    });
    return res.data;
  },
  createService: async (payload: Partial<Service>): Promise<number> => {
    const res = await http.post<IdResponse>('/services', payload);
    return res.data.id;
  },
  updateService: async (id: number, payload: Partial<Service>): Promise<void> => {
    await http.put(`/services/${id}`, payload);
  },

  getNotificationStats: async (): Promise<NotificationStats> => {
    const res = await http.get<NotificationStats>('/notifications/stats');
    return res.data;
  },
  getNotifications: async (params?: {
    filter?: 'all' | 'unread';
    limit?: number;
  }): Promise<ClinicNotification[]> => {
    const res = await http.get<ClinicNotification[]>('/notifications', {
      params: params
        ? (Object.fromEntries(
            Object.entries(params).filter(([, v]) => v !== undefined)
          ) as Record<string, string | number>)
        : undefined,
    });
    return res.data;
  },
  markNotificationRead: async (id: number): Promise<void> => {
    await http.put(`/notifications/${id}/read`);
  },
  markAllNotificationsRead: async (): Promise<void> => {
    await http.put('/notifications/read-all');
  },

  getFlowSnapshot: async (): Promise<PatientFlowSnapshot> => {
    const res = await http.get<PatientFlowSnapshot>('/stats/flow');
    return res.data;
  },

  getAppointments: async (params?: {
    status?: string;
    date_from?: string;
    date_to?: string;
    medecin_id?: number;
    service_id?: number;
    patient_id?: number;
    priorite?: string;
    q?: string;
  }): Promise<Appointment[]> => {
    const res = await http.get<Appointment[]>('/appointments', {
      params: params
        ? (Object.fromEntries(
            Object.entries(params).filter(([, v]) => v !== undefined && v !== '' && v !== null)
          ) as Record<string, string | number>)
        : undefined,
    });
    return res.data;
  },
  createAppointment: async (payload: Partial<Appointment>): Promise<number> => {
    const res = await http.post<IdResponse>('/appointments', payload);
    return res.data.id;
  },
  updateAppointment: async (id: number, payload: Partial<Appointment>): Promise<void> => {
    await http.put(`/appointments/${id}`, payload);
  },
  checkInAppointment: async (id: number): Promise<VisitDetail> => {
    const res = await http.post<VisitDetail>(`/appointments/${id}/check-in`);
    return res.data;
  },

  getVisits: async (status: 'active' | 'completed' | 'cancelled' | 'all' = 'active'): Promise<Visit[]> => {
    const res = await http.get<Visit[]>('/visits', { params: { status } });
    return res.data;
  },
  getVisitDetail: async (id: number): Promise<VisitDetail> => {
    const res = await http.get<VisitDetail>(`/visits/${id}`);
    return res.data;
  },
  createVisit: async (payload: Partial<Visit>): Promise<VisitDetail> => {
    const res = await http.post<VisitDetail>('/visits', payload);
    return res.data;
  },
  closeVisit: async (id: number, note: string): Promise<void> => {
    await http.post(`/visits/${id}/close`, { note });
  },

  getQueue: async (service?: string): Promise<ServiceTicket[]> => {
    const res = await http.get<ServiceTicket[]>('/queues', {
      params: service ? { service } : undefined,
    });
    return res.data;
  },
  callQueueTicket: async (id: number): Promise<void> => {
    await http.post(`/queue/${id}/call`);
  },
  startQueueTicket: async (id: number): Promise<void> => {
    await http.post(`/queue/${id}/start`);
  },
  completeQueueTicket: async (id: number): Promise<void> => {
    await http.post(`/queue/${id}/complete`);
  },
  updateQueueTicketNotes: async (id: number, notes: string): Promise<void> => {
    await http.put(`/queue/${id}/notes`, { notes });
  },
  transferQueueTicket: async (id: number, serviceId: number, notes?: string): Promise<void> => {
    await http.post(`/queue/${id}/transfer`, { service_id: serviceId, notes });
  },

  getConsultations: async (
    params?:
      | 'today'
      | 'all'
      | {
          scope?: 'today' | 'all';
          patient_id?: number;
          medecin_id?: number;
          statut?: 'brouillon' | 'validee' | 'cloturee' | '';
          date_from?: string;
          date_to?: string;
        }
  ): Promise<Consultation[]> => {
    const raw = typeof params === 'string' ? { scope: params } : params;
    const p = raw
      ? (Object.fromEntries(
          Object.entries(raw).filter(([, v]) => v !== undefined && v !== null && v !== '')
        ) as Record<string, string | number | undefined>)
      : undefined;
    const res = await http.get<Consultation[]>('/consultations', {
      params: p,
    });
    return res.data;
  },
  getConsultationDetail: async (id: number): Promise<ConsultationDetail> => {
    const res = await http.get<ConsultationDetail>(`/consultations/${id}`);
    return res.data;
  },
  createConsultation: async (cons: ConsultationInput): Promise<number> => {
    const res = await http.post<IdResponse>('/consultations', cons);
    return res.data.id;
  },
  updateConsultation: async (id: number, cons: ConsultationInput): Promise<void> => {
    await http.put(`/consultations/${id}`, cons);
  },
  addConsultationAct: async (consultationId: number, payload: ConsultationActInput): Promise<void> => {
    await http.post(`/consultations/${consultationId}/actes`, payload);
  },
  deleteConsultationAct: async (actId: number): Promise<void> => {
    await http.delete(`/consultation-actes/${actId}`);
  },
  createConsultationFacture: async (consultationId: number): Promise<number> => {
    const res = await http.post<IdResponse>(`/consultations/${consultationId}/facture`);
    return res.data.id;
  },
  createConsultationVente: async (consultationId: number): Promise<number> => {
    const res = await http.post<IdResponse>(`/consultations/${consultationId}/vente`);
    return res.data.id;
  },

  getActes: async (params?: {
    all?: boolean;
    q?: string;
    actif?: 0 | 1;
    categorie?: string;
  }): Promise<Acte[]> => {
    const p = params
      ? (Object.fromEntries(
          Object.entries({ ...params, all: params.all ? 1 : undefined }).filter(
            ([, v]) => v !== undefined && v !== '' && v !== null
          )
        ) as Record<string, string | number>)
      : undefined;
    const res = await http.get<Acte[]>('/actes', { params: p });
    return res.data;
  },
  createActe: async (payload: Partial<Acte>): Promise<number> => {
    const res = await http.post<IdResponse>('/actes', payload);
    return res.data.id;
  },
  updateActe: async (id: number, payload: Partial<Acte>): Promise<void> => {
    await http.put(`/actes/${id}`, payload);
  },

  getMedicaments: async (params?: { all?: boolean }): Promise<Medicament[]> => {
    const res = await http.get<Medicament[]>('/medicaments', {
      params: params?.all ? { all: 1 } : undefined,
    });
    return res.data;
  },
  createMedicament: async (payload: Partial<Medicament>): Promise<number> => {
    const res = await http.post<IdResponse>('/medicaments', payload);
    return res.data.id;
  },
  updateMedicament: async (id: number, payload: Partial<Medicament>): Promise<void> => {
    await http.put(`/medicaments/${id}`, payload);
  },
  getStockLevel: async (medicamentId: number): Promise<number> => {
    const res = await http.get<{ stock: number }>(`/medicaments/${medicamentId}/stock`);
    return res.data.stock;
  },

  getStockMovements: async (): Promise<StockMouvement[]> => {
    const res = await http.get<StockMouvement[]>('/stock/mouvements');
    return res.data;
  },
  getStockLots: async (): Promise<StockLot[]> => {
    const res = await http.get<StockLot[]>('/stock/lots');
    return res.data;
  },
  recordStockMovement: async (payload: Partial<StockMouvement>): Promise<number> => {
    const res = await http.post<IdResponse>('/stock/mouvements', payload);
    return res.data.id;
  },

  getSuppliers: async (params?: {
    all?: boolean;
    q?: string;
    actif?: 0 | 1;
    categorie?: string;
  }): Promise<Supplier[]> => {
    const p = params
      ? (Object.fromEntries(
          Object.entries({ ...params, all: params.all ? 1 : undefined }).filter(
            ([, v]) => v !== undefined && v !== '' && v !== null
          )
        ) as Record<string, string | number>)
      : undefined;
    const res = await http.get<Supplier[]>('/fournisseurs', { params: p });
    return res.data;
  },
  createSupplier: async (payload: Partial<Supplier>): Promise<number> => {
    const res = await http.post<IdResponse>('/fournisseurs', payload);
    return res.data.id;
  },
  updateSupplier: async (id: number, payload: Partial<Supplier>): Promise<void> => {
    await http.put(`/fournisseurs/${id}`, payload);
  },

  getPrescriptions: async (params?: {
    status?: string;
    visit_id?: number;
    patient_id?: number;
    prescripteur_id?: number;
    date_from?: string;
    date_to?: string;
  }): Promise<Prescription[]> => {
    const res = await http.get<Prescription[]>('/prescriptions', { params });
    return res.data;
  },
  getPrescriptionDetail: async (id: number): Promise<PrescriptionDetail> => {
    const res = await http.get<PrescriptionDetail>(`/prescriptions/${id}`);
    return res.data;
  },
  createPrescription: async (payload: Partial<Prescription>): Promise<number> => {
    const res = await http.post<IdResponse>('/prescriptions', payload);
    return res.data.id;
  },
  updatePrescription: async (id: number, payload: Partial<Prescription>): Promise<void> => {
    await http.put(`/prescriptions/${id}`, payload);
  },
  addPrescriptionItem: async (id: number, payload: any): Promise<void> => {
    await http.post(`/prescriptions/${id}/items`, payload);
  },
  updatePrescriptionItem: async (id: number, payload: any): Promise<void> => {
    await http.put(`/prescription-items/${id}`, payload);
  },
  deletePrescriptionItem: async (id: number): Promise<void> => {
    await http.delete(`/prescription-items/${id}`);
  },
  patchPrescriptionItemPharmacie: async (
    id: number,
    payload: { action: 'annuler_ligne' | 'equivalence'; motif: string; equivalence_medicament_id?: number }
  ): Promise<void> => {
    await http.patch(`/prescription-items/${id}/circuit-pharmacie`, payload);
  },

  getPurchases: async (params?: {
    statut?: string;
    q?: string;
    fournisseur_id?: number;
    date_from?: string;
    date_to?: string;
    stock?: 'pending' | 'applied' | '';
  }): Promise<Purchase[]> => {
    const res = await http.get<Purchase[]>('/achats', {
      params: params
        ? (Object.fromEntries(
            Object.entries(params).filter(([, v]) => v !== undefined && v !== '')
          ) as Record<string, string | number>)
        : undefined,
    });
    return res.data;
  },
  getPurchaseDetail: async (id: number): Promise<PurchaseDetail> => {
    const res = await http.get<PurchaseDetail>(`/achats/${id}`);
    return res.data;
  },
  createPurchase: async (payload: Partial<Purchase>): Promise<number> => {
    const res = await http.post<IdResponse>('/achats', payload);
    return res.data.id;
  },
  updatePurchase: async (id: number, payload: Partial<Purchase>): Promise<void> => {
    await http.put(`/achats/${id}`, payload);
  },
  addPurchaseItem: async (id: number, payload: any): Promise<void> => {
    await http.post(`/achats/${id}/items`, payload);
  },
  deletePurchaseItem: async (id: number): Promise<void> => {
    await http.delete(`/achat-items/${id}`);
  },

  getSales: async (params?: { statut?: string; q?: string }): Promise<Sale[]> => {
    const res = await http.get<Sale[]>('/ventes', {
      params: params
        ? (Object.fromEntries(
            Object.entries(params).filter(([, v]) => v !== undefined && v !== '')
          ) as { statut?: string; q?: string })
        : undefined,
    });
    return res.data;
  },
  getSaleDetail: async (id: number): Promise<SaleDetail> => {
    const res = await http.get<SaleDetail>(`/ventes/${id}`);
    return res.data;
  },
  createSale: async (payload: Partial<Sale>): Promise<number> => {
    const res = await http.post<IdResponse>('/ventes', payload);
    return res.data.id;
  },
  updateSale: async (id: number, payload: Partial<Sale>): Promise<void> => {
    await http.put(`/ventes/${id}`, payload);
  },
  addSaleItem: async (id: number, payload: any): Promise<void> => {
    await http.post(`/ventes/${id}/items`, payload);
  },
  deleteSaleItem: async (id: number): Promise<void> => {
    await http.delete(`/vente-items/${id}`);
  },

  getDeliveries: async (params?: { statut?: string; q?: string; stock?: 'pending' | 'applied' | '0' | '1' }): Promise<Delivery[]> => {
    const res = await http.get<Delivery[]>('/delivrances', {
      params: params
        ? (Object.fromEntries(
            Object.entries(params).filter(([, v]) => v !== undefined && v !== '')
          ) as Record<string, string>)
        : undefined,
    });
    return res.data;
  },
  getDeliveryDetail: async (id: number): Promise<DeliveryDetail> => {
    const res = await http.get<DeliveryDetail>(`/delivrances/${id}`);
    return res.data;
  },
  createDelivery: async (payload: Partial<Delivery>): Promise<number> => {
    const res = await http.post<IdResponse>('/delivrances', payload);
    return res.data.id;
  },
  updateDelivery: async (id: number, payload: Partial<Delivery>): Promise<void> => {
    await http.put(`/delivrances/${id}`, payload);
  },
  addDeliveryItem: async (id: number, payload: any): Promise<void> => {
    await http.post(`/delivrances/${id}/items`, payload);
  },
  deleteDeliveryItem: async (id: number): Promise<void> => {
    await http.delete(`/delivrance-items/${id}`);
  },

  getFactures: async (): Promise<Invoice[]> => {
    const res = await http.get<Invoice[]>('/factures');
    return res.data;
  },
  getFactureDetail: async (id: number): Promise<InvoiceDetail> => {
    const res = await http.get<InvoiceDetail>(`/factures/${id}`);
    return res.data;
  },
  createFacture: async (payload: Partial<Invoice>): Promise<number> => {
    const res = await http.post<IdResponse>('/factures', payload);
    return res.data.id;
  },
  updateFacture: async (id: number, payload: Partial<Invoice>): Promise<void> => {
    await http.put(`/factures/${id}`, payload);
  },
  addFactureItem: async (id: number, payload: any): Promise<void> => {
    await http.post(`/factures/${id}/items`, payload);
  },
  deleteFactureItem: async (id: number): Promise<void> => {
    await http.delete(`/facture-items/${id}`);
  },

  getPayments: async (params?: {
    q?: string;
    mode_paiement?: 'especes' | 'mobile_money';
    facture_id?: number;
    patient_id?: number;
    visit_id?: number;
    date_from?: string;
    date_to?: string;
  }): Promise<Payment[]> => {
    const res = await http.get<Payment[]>('/paiements', {
      params: params
        ? (Object.fromEntries(
            Object.entries(params).filter(([, v]) => v !== undefined && v !== '')
          ) as Record<string, string | number>)
        : undefined,
    });
    return res.data;
  },
  createPayment: async (payload: Partial<Payment>): Promise<number> => {
    const res = await http.post<IdResponse>('/paiements', payload);
    return res.data.id;
  },

  getVisitsBilling: async (params?: {
    date?: string;
    date_from?: string;
    date_to?: string;
    q?: string;
    statut_facture?: string;
  }): Promise<VisitBillingRow[]> => {
    const res = await http.get<VisitBillingRow[]>('/visits/billing', {
      params: params
        ? (Object.fromEntries(
            Object.entries(params).filter(([, v]) => v !== undefined && v !== '')
          ) as Record<string, string>)
        : undefined,
    });
    return res.data;
  },

  annulerFacture: async (id: number, motif: string): Promise<void> => {
    await http.put(`/factures/${id}/annuler`, { motif });
  },

  getClotureCaisse: async (date: string): Promise<ClotureCaisse> => {
    const res = await http.get<ClotureCaisse>('/caisse/cloture', { params: { date } });
    return res.data;
  },

  postClotureCaisse: async (date: string): Promise<void> => {
    await http.post('/caisse/cloture', { date });
  },

  getReportStats: async (params?: { year?: number }): Promise<ReportStats> => {
    const res = await http.get<ReportStats>('/stats/reports', {
      params: params?.year != null ? { year: params.year } : undefined,
    });
    return res.data;
  },

  getVentesHistorique: async (): Promise<VenteHistoriqueLigne[]> => {
    const res = await http.get<VenteHistoriqueLigne[]>('/ventes/historique');
    return res.data;
  },

  getVentesDatesList: async (): Promise<string[]> => {
    const res = await http.get<string[]>('/pharmacie/ventes-jour');
    return res.data;
  },

  getVentesJour: async (date: string): Promise<VenteJourLigne[]> => {
    const res = await http.get<VenteJourLigne[]>('/pharmacie/ventes-jour', { params: { date } });
    return res.data;
  },

  getVentesMedicament: async (nom: string): Promise<VenteMedicamentHistorique[]> => {
    const res = await http.get<VenteMedicamentHistorique[]>('/pharmacie/ventes-medicament', { params: { nom } });
    return res.data;
  },
};
