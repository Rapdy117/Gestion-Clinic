import React, { createContext, useContext, useState, useEffect } from 'react';

type Language = 'fr' | 'en';

interface LanguageContextType {
  language: Language;
  setLanguage: (lang: Language) => void;
  t: (key: string) => string;
}

const translations = {
  fr: {
    dashboard: 'Tableau de bord',
    patients: 'Patients',
    consultations: 'Consultations',
    appointments: 'Rendez-vous',
    stock: 'Stock / Médicaments',
    medicaments: 'Catalogue',
    billing: 'Facturation & paiements',
    reports: 'Rapports',
    audit: 'Audit Système',
    settings: 'Paramètres',
    total_patients: 'Patients Total',
    daily_revenue: 'Chiffre Jours',
    critical_stock: 'Stock Critique',
    total_consultations: 'Consultations',
    search_placeholder: 'Rechercher (Patient, Médicament, Acte)...',
    node_connected: 'Node_Connecté: Stable',
    mode_dark: 'Mode Sombre',
    mode_light: 'Mode Clair',
    notifications: 'Notifications Système',
    fullscreen: 'Plein Écran',
    new_patient: 'Nouveau Registre',
    patient_id: 'ID Patient',
    patient_name: 'Nom & Prénom',
    phone: 'Téléphone',
    blood_group: 'Gr. Sanguin',
    status: 'Statut',
    actions: 'Actions',
    loading: 'Synchronisation...',
    no_records: 'Aucun enregistrement trouvé',
    all_nodes_stable: 'Tous les nœuds sont stables',
    financial_channel: 'Chaîne Financière',
    inventory_nodes: 'Nœuds Inventaire',
    security_audit: 'Audit de Sécurité',
    nav_core: 'CORE',
    nav_medical: 'MEDICAL',
    nav_management: 'MANAGEMENT',
    brand_title: 'GESTION CLINIC',
    brand_subtitle: 'Architecture_V1',
    sidebar_tagline: 'flux patient multi-service',
    admissions: 'Accueil',
    prescriptions: 'Prescriptions',
    sales: 'Ventes',
    pharmacie: 'Pharmacie',
    deliveries: 'Délivrances',
    payments: 'Paiements',
    users: 'Utilisateurs',
    acts: 'Actes',
    suppliers: 'Fournisseurs',
    purchases: 'Achats',
    config: 'Config',
    connection_ok: 'Connecté',
    connection_error: 'Hors ligne',
    connection_checking: 'Vérification…',
    operator: 'Opérateur',
    active_profile: 'Profil actif',
    flow_accueil: 'Accueil',
    flow_consultation: 'Consultation',
    flow_pharmacie: 'Pharmacie',
    flow_caisse: 'Caisse',
    loading_short: 'chargement...',
    stock_nav: 'Stock',
    dept_consultation: 'Consultation',
    dept_pharmacy: 'Pharmacie',
    dept_acts: 'Actes & services',
    activity_scanner: 'Scanner d activité',
    patient_flow: 'Flux patients',
    live_queue_monitor: 'File d attente (live)',
    sync_active: 'Sync active',
    rank: 'Rang',
    patient_identity: 'Identité',
    service: 'Service',
    door: 'Porte',
    system_version: 'Version',
    encryption: 'Chiffrement',
    secure_channel: 'Canal sécurisé',
    processor: 'Processeur',
    refresh_seq: 'Rafraîchissement',
    security_lvl: 'Niveau sécurité',
    root_access: 'Racine / admin',
    hdr_operator: 'OPÉRATEUR_SYSTÈME',
    hdr_access_key: 'CLÉ_ACCÈS',
    hdr_designation: 'DÉSIGNATION',
    hdr_auth_lvl: 'NIVEAU_AUTORISATION',
    hdr_dept_tag: 'TAG_DÉPT',
    hdr_matricule: 'MATRICULE',
    hdr_comm_link: 'LIEN_COMM',
    hdr_node_state: 'ÉTAT_NŒUD',
    hdr_commands: 'COMMANDES',
  },
  en: {
    dashboard: 'Dashboard',
    patients: 'Patients',
    consultations: 'Consultations',
    appointments: 'Appointments',
    stock: 'Stock / Medicines',
    medicaments: 'Catalog',
    billing: 'Billing & payments',
    reports: 'Reports',
    audit: 'System Audit',
    settings: 'Settings',
    total_patients: 'Total Patients',
    daily_revenue: 'Daily Revenue',
    critical_stock: 'Critical Stock',
    total_consultations: 'Consultations',
    search_placeholder: 'Search (Patient, Medicine, Act)...',
    node_connected: 'Node_Connected: Stable',
    mode_dark: 'Dark Mode',
    mode_light: 'Light Mode',
    notifications: 'System Notifications',
    fullscreen: 'Full Screen',
    new_patient: 'New Registry',
    patient_id: 'Patient ID',
    patient_name: 'Name & Surname',
    phone: 'Phone',
    blood_group: 'Blood Group',
    status: 'Status',
    actions: 'Actions',
    loading: 'Synchronizing...',
    no_records: 'No records found',
    all_nodes_stable: 'All nodes are stable',
    financial_channel: 'Financial Channel',
    inventory_nodes: 'Inventory Nodes',
    security_audit: 'Security Audit',
    nav_core: 'CORE',
    nav_medical: 'MEDICAL',
    nav_management: 'MANAGEMENT',
    brand_title: 'GESTION CLINIC',
    brand_subtitle: 'Architecture_V1',
    sidebar_tagline: 'multi-service patient flow',
    admissions: 'Reception',
    prescriptions: 'Prescriptions',
    sales: 'Sales',
    pharmacie: 'Pharmacy',
    deliveries: 'Dispensing',
    payments: 'Payments',
    users: 'Users',
    acts: 'Acts',
    suppliers: 'Suppliers',
    purchases: 'Purchases',
    config: 'Config',
    connection_ok: 'Connected',
    connection_error: 'Offline',
    connection_checking: 'Checking…',
    operator: 'Operator',
    active_profile: 'Active profile',
    flow_accueil: 'Reception',
    flow_consultation: 'Consultation',
    flow_pharmacie: 'Pharmacy',
    flow_caisse: 'Cash desk',
    loading_short: 'loading...',
    stock_nav: 'Stock',
    dept_consultation: 'Consultation',
    dept_pharmacy: 'Pharmacy',
    dept_acts: 'Acts & services',
    activity_scanner: 'Activity scanner',
    patient_flow: 'Patient flow',
    live_queue_monitor: 'Live queue',
    sync_active: 'Sync active',
    rank: 'Rank',
    patient_identity: 'Identity',
    service: 'Service',
    door: 'Door',
    system_version: 'Version',
    encryption: 'Encryption',
    secure_channel: 'Secure channel',
    processor: 'Processor',
    refresh_seq: 'Refresh',
    security_lvl: 'Security level',
    root_access: 'Root / admin',
    hdr_operator: 'SYSTEM_OPERATOR',
    hdr_access_key: 'ACCESS_KEY',
    hdr_designation: 'DESIGNATION',
    hdr_auth_lvl: 'AUTHORIZATION_LEVEL',
    hdr_dept_tag: 'DEPT_TAG',
    hdr_matricule: 'MATRICULE',
    hdr_comm_link: 'COMM_LINK',
    hdr_node_state: 'NODE_STATE',
    hdr_commands: 'COMMANDES',
  }
};

const LanguageContext = createContext<LanguageContextType | undefined>(undefined);

export const LanguageProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [language, setLanguageState] = useState<Language>(() => {
    return (localStorage.getItem('clinic_lang') as Language) || 'fr';
  });

  const setLanguage = (lang: Language) => {
    setLanguageState(lang);
    localStorage.setItem('clinic_lang', lang);
  };

  const t = (key: string) => {
    return (translations[language] as any)[key] || key;
  };

  return (
    <LanguageContext.Provider value={{ language, setLanguage, t }}>
      {children}
    </LanguageContext.Provider>
  );
};

export const useLanguage = () => {
  const context = useContext(LanguageContext);
  if (!context) throw new Error('useLanguage must be used within LanguageProvider');
  return context;
};
