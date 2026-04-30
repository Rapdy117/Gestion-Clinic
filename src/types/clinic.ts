/**
 * TYPES CORE - GESTION CLINIC
 * Respect strict du schéma SQL v1 & Architecture Pro Blue
 */

export interface Patient {
  id: number;
  code_patient?: string;
  nom: string;
  prenom?: string;
  sexe?: 'M' | 'F' | 'Autre';
  date_naissance?: string;
  age_texte?: string;
  telephone?: string;
  telephone_secondaire?: string;
  email?: string;
  adresse?: string;
  blood_group?: string;
  ville?: string;
  personne_contact_nom?: string;
  personne_contact_telephone?: string;
  observations?: string;
  poids?: number | null;
  taille?: number | null;
  actif: number;
  created_by?: number;
  updated_by?: number;
  created_at: string;
  updated_at: string;
}

export interface Medicament {
  id: number;
  code_medicament?: string;
  nom: string;
  forme?: string;
  dosage?: string;
  presentation?: string;
  unite_detail: string;
  unite_par_boite: number;
  seuil_alerte_unites: number;
  prix_achat_reference: number;
  prix_vente_defaut: number;
  unite_achat?: string | null;
  unite_vente?: string | null;
  prix_labo?: number;
  description?: string | null;
  nom_generique?: string | null;
  categorie_pharma?: string | null;
  fabricant?: string | null;
  code_barres?: string | null;
  rack_no?: string | null;
  abc_category?: string | null;
  ved_category?: string | null;
  re_order_quantity?: number;
  min_stock_quantity?: number;
  budgeted_quantity?: number;
  purchase_vat_percentage?: number;
  sales_vat_percentage?: number;
  is_vat_applicable?: number;
  is_expiry_applicable?: number;
  is_narcotic?: number;
  is_insurance_applicable?: number;
  govt_insurance_price?: number;
  purchase_discount?: number;
  storage_condition?: string | null;
  default_frequency?: string | null;
  default_duration?: string | null;
  stock_actuel?: number;
  stock_reserve?: number;
  stock_disponible?: number;
  actif: number;
}

export interface StockMouvement {
  id: number;
  medicament_id: number;
  medicament_nom?: string;
  medicament_forme?: string | null;
  medicament_dosage?: string | null;
  medicament_rack_no?: string | null;
  type_mouvement: 'entree' | 'sortie' | 'ajustement';
  quantite: number;
  unite: 'boite' | 'unite';
  quantite_unites_equivalent: number;
  source_type: string;
  source_id?: number | null;
  motif?: string | null;
  motif_categorie?: string | null;
  batch_no?: string | null;
  date_peremption?: string | null;
  rack_no?: string | null;
  emplacement_source?: string | null;
  emplacement_destination?: string | null;
  reference_document?: string | null;
  cout_unitaire?: number;
  prix_vente_unitaire?: number;
  statut_validation?: 'draft' | 'validated' | 'cancelled' | string;
  created_by?: number | null;
  validated_by?: number | null;
  validated_at?: string | null;
  date_mouvement: string;
  created_at?: string;
}

export interface StockLot {
  medicament_id: number;
  medicament_nom: string;
  medicament_forme?: string | null;
  medicament_dosage?: string | null;
  batch_no: string;
  date_peremption?: string | null;
  rack_no?: string | null;
  seuil_alerte_unites?: number;
  prix_achat_reference?: number;
  prix_vente_defaut?: number;
  quantite_unites: number;
  premiere_entree?: string | null;
  dernier_mouvement?: string | null;
  alerte_peremption: 'expire' | 'peremption_30' | 'peremption_90' | 'ok';
}

export type ConsultationStatus = 'brouillon' | 'validee' | 'cloturee';
export type ConsultationPriority = 'routine' | 'urgente' | 'critique';
export type ConsultationActionState = 'pending' | 'created' | 'planned' | 'not_required';

export interface Consultation {
  id: number;
  code_consultation?: string;
  patient_id: number;
  visit_id?: number | null;
  patient_nom: string;
  patient_prenom?: string;
  patient_sexe?: Patient['sexe'];
  patient_date_naissance?: string;
  medecin_id?: number;
  medecin_nom?: string | null;
  created_by?: number;
  updated_by?: number;
  statut: ConsultationStatus;
  motif?: string;
  notes?: string;
  date_consultation: string;
  date_validation?: string;
  date_cloture?: string;
  created_at: string;
  updated_at: string;
  priorite: ConsultationPriority;
  temperature?: number | null;
  poids?: number | null;
  taille?: number | null;
  tension?: string | null;
  diagnostic?: string | null;
  orientation?: string | null;
  chief_complaint?: string | null;
  history_present_illness?: string | null;
  review_systems?: string | null;
  objective_exam?: string | null;
  assessment_plan?: string | null;
  instructions?: string | null;
  examens_demandes?: string | null;
  allergies_snapshot?: string | null;
  antecedents_snapshot?: string | null;
  red_flags?: string | null;
  clinical_orders?: string | null;
  patient_education?: string | null;
  est_annule?: number | null;
  pulse?: number | null;
  respiratory_rate?: string | null;
  spo2?: number | null;
  pain_scale?: number | null;
  bmi?: number | null;
  followup_date?: string | null;
  facture_mode: ConsultationActionState;
  vente_mode: ConsultationActionState;
  rendezvous_mode: ConsultationActionState;
  has_facture: number;
  has_vente: number;
  total_actes: number;
  total_montant_actes: number;
}

export interface ConsultationAct {
  id: number;
  consultation_id: number;
  acte_id: number;
  acte_nom: string;
  quantite: number;
  prix_unitaire: number;
  montant_total: number;
  notes?: string | null;
}

export interface ConsultationDetail extends Consultation {
  patient: Patient;
  actes: ConsultationAct[];
}

export interface ConsultationInput {
  patient_id: number;
  visit_id?: number | null;
  medecin_id?: number;
  motif: string;
  notes: string;
  statut: ConsultationStatus;
  priorite: ConsultationPriority;
  temperature?: number | null;
  poids?: number | null;
  taille?: number | null;
  tension?: string | null;
  diagnostic?: string | null;
  orientation?: string | null;
  chief_complaint?: string | null;
  history_present_illness?: string | null;
  review_systems?: string | null;
  objective_exam?: string | null;
  assessment_plan?: string | null;
  instructions?: string | null;
  examens_demandes?: string | null;
  allergies_snapshot?: string | null;
  antecedents_snapshot?: string | null;
  red_flags?: string | null;
  clinical_orders?: string | null;
  patient_education?: string | null;
  est_annule?: number;
  pulse?: number | null;
  respiratory_rate?: string | null;
  spo2?: number | null;
  pain_scale?: number | null;
  bmi?: number | null;
  followup_date?: string | null;
  facture_mode: ConsultationActionState;
  vente_mode: ConsultationActionState;
  rendezvous_mode: ConsultationActionState;
}

export interface ConsultationActInput {
  acte_id: number;
  quantite: number;
  prix_unitaire?: number;
  notes?: string;
}

export interface PatientClinicalSummary {
  patient: Patient;
  activeVisit?: Visit | null;
  latestVitals?: {
    temperature?: number | null;
    poids?: number | null;
    taille?: number | null;
    tension?: string | null;
    pulse?: number | null;
    respiratory_rate?: string | null;
    spo2?: number | null;
    pain_scale?: number | null;
    bmi?: number | null;
    date_consultation?: string;
  } | null;
  history: Consultation[];
  prescriptions: Prescription[];
}

export type UserRole =
  | 'admin'
  | 'medecin'
  | 'secretaire'
  | 'pharmacien'
  | 'caissier'
  | 'superviseur';

export interface User {
  id: number;
  nom: string;
  prenom?: string;
  display_name?: string;
  initiales?: string;
  titre_affiche?: string;
  username?: string;
  telephone?: string;
  email?: string;
  role: UserRole;
  statut?: 'actif' | 'suspendu' | 'archive';
  services_autorises?: string;
  is_operator?: number;
  specialite?: string;
  matricule?: string;
  signature_label?: string;
  badge_color?: string;
  can_validate_consultation?: number;
  can_close_visit?: number;
  can_edit_validated_invoice?: number;
  can_adjust_stock?: number;
  can_edit_sale_price?: number;
  can_access_reports?: number;
  can_manage_users?: number;
  is_privileged: number;
  actif: number;
  last_login_at?: string | null;
  created_at: string;
  updated_at: string;
}

export interface Service {
  id: number;
  code_service?: string;
  nom: string;
  slug: string;
  ordre: number;
  actif: number;
  created_at: string;
  updated_at: string;
}

/** Clés gérées par GET/PUT /api/settings */
export interface ClinicSettings {
  clinic_name: string;
  clinic_subtitle: string;
  currency_code: string;
  currency_label: string;
  contact_phone: string;
  contact_email: string;
  timezone: string;
}

export type AppointmentStatus =
  | 'planifie'
  | 'confirme'
  | 'arrive'
  | 'no_show'
  | 'annule'
  | 'converti';

export interface Appointment {
  id: number;
  code_rdv?: string;
  patient_id: number;
  patient_nom: string;
  patient_prenom?: string;
  patient_code?: string | null;
  patient_telephone?: string | null;
  patient_blood_group?: string | null;
  patient_sexe?: Patient['sexe'] | null;
  patient_date_naissance?: string | null;
  service_id?: number | null;
  service_nom?: string | null;
  medecin_id?: number | null;
  medecin_nom?: string | null;
  priorite: ConsultationPriority;
  motif?: string;
  notes?: string;
  /** Durée prévue du créneau (planning type EMR) */
  duree_minutes?: number;
  /** Salle / ressource */
  salle?: string | null;
  planned_at: string;
  statut: AppointmentStatus;
  /** Visite créée après check-in (liste API) */
  visit_id?: number | null;
  created_at: string;
  updated_at: string;
}

export type VisitMode = 'rdv' | 'walk_in' | 'orientation';
export type VisitStatus = 'active' | 'completed' | 'cancelled';
export type ServiceTicketStatus =
  | 'waiting'
  | 'called'
  | 'in_progress'
  | 'done'
  | 'skipped'
  | 'cancelled';

export interface Visit {
  id: number;
  code_visite?: string;
  patient_id: number;
  patient_nom: string;
  patient_prenom?: string;
  patient_code?: string | null;
  patient_telephone?: string | null;
  patient_blood_group?: string | null;
  patient_sexe?: Patient['sexe'] | null;
  patient_date_naissance?: string | null;
  appointment_id?: number | null;
  current_service_id?: number | null;
  current_service_nom?: string | null;
  mode_entree: VisitMode;
  priorite: ConsultationPriority;
  statut: VisitStatus;
  arrival_at: string;
  departure_at?: string | null;
  notes?: string;
  created_at: string;
  updated_at: string;
}

export interface ServiceTicket {
  id: number;
  visit_id: number;
  service_id: number;
  service_nom: string;
  service_slug: string;
  patient_id: number;
  patient_nom: string;
  patient_prenom?: string;
  patient_code?: string | null;
  patient_telephone?: string | null;
  patient_blood_group?: string | null;
  patient_sexe?: Patient['sexe'] | null;
  patient_date_naissance?: string | null;
  priorite: ConsultationPriority;
  statut: ServiceTicketStatus;
  called_at?: string | null;
  started_at?: string | null;
  completed_at?: string | null;
  arrival_at?: string | null;
  source_ticket_id?: number | null;
  notes?: string | null;
  created_at: string;
  updated_at: string;
}

export interface PatientFlowSnapshot {
  active_visits: number;
  waiting_accueil: number;
  waiting_consultation: number;
  waiting_pharmacie: number;
  waiting_caisse: number;
}

export interface Acte {
  id: number;
  code_acte?: string;
  nom: string;
  description?: string;
  /** Regroupement type grille tarifaire (ex. Danphe bill item / service) */
  categorie?: string | null;
  /** Ordre d’affichage dans le catalogue */
  ordre?: number;
  prix_base: number;
  actif: number;
  /** Nombre d’inclusions dans des consultations (API liste) */
  usage_count?: number;
}

export type PrescriptionStatut =
  | 'brouillon'
  | 'validee'
  | 'partiellement_delivree'
  | 'delivree'
  | 'annulee';

export interface Prescription {
  id: number;
  consultation_id: number;
  visit_id?: number | null;
  patient_id: number;
  patient_nom: string;
  patient_prenom?: string;
  patient_code?: string | null;
  patient_telephone?: string | null;
  patient_blood_group?: string | null;
  prescripteur_id?: number | null;
  prescripteur_nom?: string | null;
  statut: PrescriptionStatut;
  priorite?: ConsultationPriority;
  /** @deprecated Ancien modèle — conservé pour compat lecture seule si présent en base */
  pharmacie_statut?: string;
  diagnostic_snapshot?: string | null;
  patient_instructions?: string | null;
  valid_until?: string | null;
  notes?: string | null;
  /** Allergies / intolérances saisies sur l’ordonnance (rappel sécurité, type Danphe + e-Rx) */
  allergies_snapshot?: string | null;
  date_prescription: string;
  date_debut?: string | null;
  date_fin?: string | null;
  created_at: string;
  updated_at: string;
  nb_lignes?: number;
}

export interface PrescriptionItem {
  id: number;
  prescription_id: number;
  medicament_id?: number | null;
  medicament_nom?: string | null;
  acte_id?: number | null;
  acte_nom?: string | null;
  equivalence_medicament_id?: number | null;
  equivalence_medicament_nom?: string | null;
  quantite: number;
  unite: 'boite' | 'unite';
  dosage?: string | null;
  route?: string | null;
  frequence?: string | null;
  duree?: number | null;
  duree_unite?: string | null;
  date_debut?: string | null;
  dose_max_journaliere?: string | null;
  substitution_autorisee?: number;
  statut_ligne?: 'active' | 'stopped' | 'dispensed' | 'annulee';
  planification?: string | null;
  annulation_motif?: string | null;
  equivalence_motif?: string | null;
  instructions?: string | null;
  notes?: string | null;
  /** Motif / indication clinique (proche DiagnosisId côté Danphe) */
  indication?: string | null;
  /** Renouvellements autorisés (Refill) */
  renouvellements?: number | null;
  prise_matin?: number | null;
  prise_midi?: number | null;
  prise_soir?: number | null;
  prise_nuit?: number | null;
  quantite_delivree_unites?: number;
}

export interface PrescriptionDetail extends Prescription {
  items: PrescriptionItem[];
}

export interface Supplier {
  id: number;
  code_fournisseur?: string;
  nom: string;
  telephone?: string;
  email?: string;
  adresse?: string;
  /** ex. grossiste, paracétamolistes, dispositif, labo */
  categorie?: string | null;
  /** Ordre d’affichage dans l’annuaire */
  ordre?: number;
  contact_nom?: string | null;
  notes?: string | null;
  actif: number;
  created_at: string;
  updated_at: string;
  /** Nombre de bons d’achat (API liste) */
  achats_count?: number;
}

export interface Purchase {
  id: number;
  code_achat?: string;
  fournisseur_id?: number | null;
  fournisseur_nom?: string | null;
  reference_document?: string | null;
  statut: 'brouillon' | 'valide' | 'annule';
  date_achat: string;
  /** Date prévue de livraison (saisie libre / input date) */
  date_livraison_prevue?: string | null;
  notes?: string | null;
  /** 1 = entrées stock complètes pour toutes les lignes (liste API) */
  stock_applique?: number;
  montant_total?: number;
  lignes_count?: number;
}

export interface PurchaseItem {
  id: number;
  achat_id: number;
  medicament_id: number;
  medicament_nom: string;
  quantite: number;
  unite: 'boite' | 'unite';
  quantite_unites_equivalent: number;
  prix_unitaire_achat: number;
  montant_ligne: number;
  lot?: string | null;
  date_peremption?: string | null;
  notes?: string | null;
}

export interface PurchaseDetail extends Purchase {
  items: PurchaseItem[];
}

export interface Sale {
  id: number;
  code_vente?: string;
  patient_id: number;
  patient_nom: string;
  patient_prenom?: string;
  consultation_id?: number | null;
  visit_id?: number | null;
  statut: 'brouillon' | 'validee' | 'cloturee' | 'annulee';
  date_vente: string;
  notes?: string | null;
  montant_total?: number;
  created_at: string;
  updated_at: string;
}

export interface SaleItem {
  id: number;
  vente_id: number;
  medicament_id: number;
  medicament_nom: string;
  quantite: number;
  unite: 'boite' | 'unite';
  quantite_unites_equivalent: number;
  prix_unitaire: number;
  prix_reference: number;
  prix_modifie: number;
  motif_modification_prix?: string | null;
  montant_ligne: number;
  notes?: string | null;
}

export interface SaleDetail extends Sale {
  items: SaleItem[];
}

export interface Delivery {
  id: number;
  code_delivrance?: string;
  prescription_id?: number | null;
  vente_id?: number | null;
  visit_id?: number | null;
  patient_id: number;
  patient_nom: string;
  patient_prenom?: string;
  statut: 'brouillon' | 'validee' | 'annulee';
  date_delivrance: string;
  stock_applique: number;
  /** Agrégation liste (API GET) */
  montant_total?: number;
  lignes_count?: number;
  notes?: string | null;
  created_at: string;
  updated_at: string;
}

export interface DeliveryItem {
  id: number;
  delivrance_id: number;
  medicament_id: number;
  medicament_nom: string;
  prescription_item_id?: number | null;
  quantite: number;
  unite: 'boite' | 'unite';
  quantite_unites_equivalent: number;
  montant_ligne: number;
  notes?: string | null;
}

export interface DeliveryDetail extends Delivery {
  items: DeliveryItem[];
  /** Total lignes (détail API) */
  montant_total: number;
}

export interface Invoice {
  id: number;
  code_facture?: string;
  patient_id: number;
  patient_nom: string;
  patient_prenom?: string;
  consultation_id?: number | null;
  vente_id?: number | null;
  visit_id?: number | null;
  statut: 'brouillon' | 'validee' | 'partiellement_payee' | 'payee' | 'annulee';
  date_facture: string;
  remise: number;
  montant_total_brut: number;
  montant_total_net: number;
  montant_paye?: number;
  solde_restant?: number;
  notes?: string | null;
  created_at: string;
  updated_at: string;
}

export interface InvoiceItem {
  id: number;
  facture_id: number;
  type_ligne: 'acte' | 'medicament' | 'examen' | 'manuel';
  reference_type?: string | null;
  reference_id?: number | null;
  description: string;
  quantite: number;
  prix_unitaire: number;
  montant_ligne: number;
}

export interface Payment {
  id: number;
  facture_id: number;
  visit_id?: number | null;
  patient_id?: number | null;
  patient_nom?: string;
  patient_prenom?: string;
  /** Code facture (jointure API liste) */
  code_facture?: string | null;
  /** Statut facture au moment du listage */
  facture_statut?: Invoice['statut'] | string | null;
  mode_paiement: 'especes' | 'mobile_money';
  montant: number;
  reference_paiement?: string | null;
  /** N° ticket / reçu caisse */
  code_recu?: string | null;
  notes?: string | null;
  date_paiement: string;
  created_at: string;
}

export interface InvoiceDetail extends Invoice {
  items: InvoiceItem[];
  payments: Payment[];
}

export interface VisitBillingRow {
  visit_id: number;
  code_visite?: string;
  arrival_at: string;
  departure_at?: string | null;
  statut_visite: VisitStatus;
  patient_id: number;
  patient_nom: string;
  patient_prenom?: string;
  facture_id?: number | null;
  code_facture?: string | null;
  statut_facture?: Invoice['statut'] | null;
  montant_total_net: number;
  montant_paye: number;
  solde_restant: number;
  nb_lignes: number;
  has_alert: boolean;
}

export interface ClotureCaisse {
  date: string;
  total_especes: number;
  total_mobile_money: number;
  total_remises: number;
  total_encaisse: number;
  nb_factures_payees: number;
  nb_factures_partielles: number;
  nb_factures_en_attente: number;
  cloture_at?: string | null;
  cloture_par?: number | null;
}

export interface ClinicNotification {
  id: number;
  type_notification: string;
  reference_type?: string | null;
  reference_id?: number | null;
  message: string;
  /** info | warning | critical */
  severite?: string | null;
  lu: number;
  read_at?: string | null;
  created_by?: number | null;
  created_at: string;
  /** Alias miroir API (lu) */
  read?: number;
}

export interface NotificationStats {
  total: number;
  unread: number;
  unreadCritical: number;
}

export interface VisitDetail extends Visit {
  tickets: ServiceTicket[];
  consultation?: Consultation | null;
  prescription?: Prescription | null;
  sale?: Sale | null;
  invoice?: Invoice | null;
  payments: Payment[];
}

/** Réponse GET /api/stats/reports */
export interface ReportStats {
  year: number;
  totalRevenue: number;
  totalPaiements: number;
  revenueData: Array<{ month: string; monthNum: number; revenue: number }>;
  sectorData: Array<{ name: string; value: number }>;
  kpis: {
    consultations: number;
    visites: number;
    rendezVous: number;
    ventes: number;
    delivrances: number;
    factures: number;
    paiements: number;
  };
}

/** Ligne GET /api/ventes/historique (jointures serveur) */
export interface VenteHistoriqueLigne {
  id: number;
  date_vente: string;
  medicament_nom: string;
  patient_nom: string;
  patient_prenom: string;
  quantite: number;
  prix_unitaire: number;
  montant_ligne: number;
  quantite_journaliere: number;
  montant_total_vendu_ar: number;
  reste_en_vente: number;
}

export interface VenteJourLigne {
  nom: string;
  forme: string;
  posologie: string;
  unite: string;
  stock_init: number;
  sortie: number;
  restant: number;
  qte_vendu: number;
  prix_labo: number;
  prix_cmmi: number;
  montant: number;
}

export interface VenteMedicamentHistorique {
  date: string;
  qte_vendu: number;
  montant: number;
}

/**
 * LOGIQUE METIER: CONVERSION BOITE <-> UNITE
 * Règle Inviolable : Gestion forcée Boîte ↔ Unité
 */
export const clinicLogic = {
  /**
   * Calcule le nombre total d'unités à partir des boîtes
   */
  boxesToUnits: (boxes: number, unitsPerBox: number): number => {
    return Math.floor(boxes * unitsPerBox);
  },

  /**
   * Calcule le nombre de boîtes entières et unités restantes
   */
  unitsToBoxes: (units: number, unitsPerBox: number): { boxes: number; remainingUnits: number } => {
    return {
      boxes: Math.floor(units / unitsPerBox),
      remainingUnits: units % unitsPerBox
    };
  }
};
