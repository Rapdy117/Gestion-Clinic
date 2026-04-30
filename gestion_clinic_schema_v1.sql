-- Gestion Clinic - Schéma SQL initial complet (Source de Vérité)
CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    nom TEXT NOT NULL,
    prenom TEXT,
    username TEXT UNIQUE,
    telephone TEXT,
    email TEXT UNIQUE,
    role TEXT CHECK(role IN ('admin','medecin','secretaire','pharmacien','caissier','superviseur')) NOT NULL DEFAULT 'secretaire',
    is_privileged INTEGER DEFAULT 0,
    actif INTEGER DEFAULT 1,
    password_hash TEXT,
    last_login_at DATETIME,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS patients (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    code_patient TEXT UNIQUE,
    nom TEXT NOT NULL,
    prenom TEXT,
    sexe TEXT CHECK(sexe IN ('M','F','Autre')),
    date_naissance TEXT,
    age_texte TEXT,
    telephone TEXT,
    telephone_secondaire TEXT,
    email TEXT,
    adresse TEXT,
    ville TEXT,
    personne_contact_nom TEXT,
    personne_contact_telephone TEXT,
    observations TEXT,
    blood_group TEXT,
    actif INTEGER DEFAULT 1,
    created_by INTEGER,
    updated_by INTEGER,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (created_by) REFERENCES users(id),
    FOREIGN KEY (updated_by) REFERENCES users(id)
);

CREATE TABLE IF NOT EXISTS medicaments (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    code_medicament TEXT UNIQUE,
    nom TEXT NOT NULL,
    forme TEXT,
    dosage TEXT,
    presentation TEXT,
    unite_detail TEXT DEFAULT 'unite',
    unite_par_boite INTEGER NOT NULL DEFAULT 1,
    seuil_alerte_unites INTEGER NOT NULL DEFAULT 0,
    prix_achat_reference REAL DEFAULT 0.00,
    prix_vente_defaut REAL DEFAULT 0.00,
    unite_achat TEXT,
    unite_vente TEXT,
    prix_labo REAL DEFAULT 0.00,
    nom_generique TEXT,
    categorie_pharma TEXT,
    fabricant TEXT,
    code_barres TEXT,
    rack_no TEXT,
    abc_category TEXT,
    ved_category TEXT,
    re_order_quantity REAL DEFAULT 0.00,
    min_stock_quantity REAL DEFAULT 0.00,
    budgeted_quantity REAL DEFAULT 0.00,
    purchase_vat_percentage REAL DEFAULT 0.00,
    sales_vat_percentage REAL DEFAULT 0.00,
    is_vat_applicable INTEGER DEFAULT 0,
    is_expiry_applicable INTEGER DEFAULT 1,
    is_narcotic INTEGER DEFAULT 0,
    is_insurance_applicable INTEGER DEFAULT 0,
    govt_insurance_price REAL DEFAULT 0.00,
    purchase_discount REAL DEFAULT 0.00,
    storage_condition TEXT,
    default_frequency TEXT,
    default_duration TEXT,
    description TEXT,
    actif INTEGER DEFAULT 1,
    created_by INTEGER,
    updated_by INTEGER,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (created_by) REFERENCES users(id),
    FOREIGN KEY (updated_by) REFERENCES users(id)
);

-- Référentiel achats / inventaire (type carnet fournisseurs hôpital, Danphe-style vendor)
CREATE TABLE IF NOT EXISTS fournisseurs (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    code_fournisseur TEXT UNIQUE,
    nom TEXT NOT NULL,
    telephone TEXT,
    email TEXT,
    adresse TEXT,
    categorie TEXT,
    ordre INTEGER NOT NULL DEFAULT 0,
    contact_nom TEXT,
    notes TEXT,
    actif INTEGER DEFAULT 1,
    created_by INTEGER,
    updated_by INTEGER,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (created_by) REFERENCES users(id),
    FOREIGN KEY (updated_by) REFERENCES users(id)
);

-- Bons de commande / réception stock (aligné server.ts)
CREATE TABLE IF NOT EXISTS achats (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    code_achat TEXT UNIQUE,
    fournisseur_id INTEGER,
    reference_document TEXT,
    statut TEXT CHECK(statut IN ('brouillon','valide','annule')) NOT NULL DEFAULT 'brouillon',
    date_achat DATETIME DEFAULT CURRENT_TIMESTAMP,
    date_livraison_prevue TEXT,
    notes TEXT,
    created_by INTEGER,
    updated_by INTEGER,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (fournisseur_id) REFERENCES fournisseurs(id),
    FOREIGN KEY (created_by) REFERENCES users(id),
    FOREIGN KEY (updated_by) REFERENCES users(id)
);

CREATE TABLE IF NOT EXISTS achat_items (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    achat_id INTEGER NOT NULL,
    medicament_id INTEGER NOT NULL,
    quantite REAL NOT NULL DEFAULT 0.00,
    unite TEXT DEFAULT 'boite',
    quantite_unites_equivalent REAL NOT NULL DEFAULT 0.00,
    prix_unitaire_achat REAL NOT NULL DEFAULT 0.00,
    montant_ligne REAL NOT NULL DEFAULT 0.00,
    date_peremption TEXT,
    lot TEXT,
    notes TEXT,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (achat_id) REFERENCES achats(id),
    FOREIGN KEY (medicament_id) REFERENCES medicaments(id)
);

CREATE TABLE IF NOT EXISTS actes (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    code_acte TEXT UNIQUE,
    nom TEXT NOT NULL,
    description TEXT,
    categorie TEXT,
    ordre INTEGER NOT NULL DEFAULT 0,
    prix_base REAL NOT NULL DEFAULT 0.00,
    actif INTEGER DEFAULT 1,
    created_by INTEGER,
    updated_by INTEGER,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (created_by) REFERENCES users(id),
    FOREIGN KEY (updated_by) REFERENCES users(id)
);

-- Parcours visite (aligné sur server.ts) — requis pour visit_id des consultations
CREATE TABLE IF NOT EXISTS services (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    code_service TEXT UNIQUE,
    nom TEXT NOT NULL,
    slug TEXT UNIQUE NOT NULL,
    ordre INTEGER NOT NULL DEFAULT 0,
    actif INTEGER DEFAULT 1,
    created_by INTEGER,
    updated_by INTEGER,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (created_by) REFERENCES users(id),
    FOREIGN KEY (updated_by) REFERENCES users(id)
);

-- Paramètres d’établissement (clé / valeur) — alimente GET/PUT /api/settings dans server.ts
CREATE TABLE IF NOT EXISTS clinic_settings (
    key TEXT PRIMARY KEY,
    value TEXT NOT NULL,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS rendez_vous (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    code_rdv TEXT UNIQUE,
    patient_id INTEGER NOT NULL,
    service_id INTEGER,
    medecin_id INTEGER,
    priorite TEXT CHECK(priorite IN ('routine','urgente','critique')) NOT NULL DEFAULT 'routine',
    motif TEXT,
    notes TEXT,
    duree_minutes INTEGER NOT NULL DEFAULT 15,
    salle TEXT,
    planned_at DATETIME NOT NULL,
    statut TEXT CHECK(statut IN ('planifie','confirme','arrive','no_show','annule','converti')) NOT NULL DEFAULT 'planifie',
    created_by INTEGER,
    updated_by INTEGER,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (patient_id) REFERENCES patients(id),
    FOREIGN KEY (service_id) REFERENCES services(id),
    FOREIGN KEY (medecin_id) REFERENCES users(id),
    FOREIGN KEY (created_by) REFERENCES users(id),
    FOREIGN KEY (updated_by) REFERENCES users(id)
);

CREATE TABLE IF NOT EXISTS visites (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    code_visite TEXT UNIQUE,
    patient_id INTEGER NOT NULL,
    appointment_id INTEGER,
    mode_entree TEXT CHECK(mode_entree IN ('rdv','walk_in','orientation')) NOT NULL DEFAULT 'walk_in',
    priorite TEXT CHECK(priorite IN ('routine','urgente','critique')) NOT NULL DEFAULT 'routine',
    current_service_id INTEGER,
    statut TEXT CHECK(statut IN ('active','completed','cancelled')) NOT NULL DEFAULT 'active',
    arrival_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    departure_at DATETIME,
    notes TEXT,
    created_by INTEGER,
    updated_by INTEGER,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (patient_id) REFERENCES patients(id),
    FOREIGN KEY (appointment_id) REFERENCES rendez_vous(id),
    FOREIGN KEY (current_service_id) REFERENCES services(id),
    FOREIGN KEY (created_by) REFERENCES users(id),
    FOREIGN KEY (updated_by) REFERENCES users(id)
);

CREATE TABLE IF NOT EXISTS consultations (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    code_consultation TEXT UNIQUE,
    patient_id INTEGER NOT NULL,
    visit_id INTEGER,
    medecin_id INTEGER,
    created_by INTEGER,
    updated_by INTEGER,
    statut TEXT CHECK(statut IN ('brouillon','validee','cloturee')) NOT NULL DEFAULT 'brouillon',
    priorite TEXT CHECK(priorite IN ('routine','urgente','critique')) NOT NULL DEFAULT 'routine',
    motif TEXT,
    notes TEXT,
    temperature REAL,
    poids REAL,
    taille REAL,
    tension TEXT,
    diagnostic TEXT,
    orientation TEXT,
    chief_complaint TEXT,
    history_present_illness TEXT,
    review_systems TEXT,
    objective_exam TEXT,
    assessment_plan TEXT,
    instructions TEXT,
    allergies_snapshot TEXT,
    antecedents_snapshot TEXT,
    red_flags TEXT,
    clinical_orders TEXT,
    patient_education TEXT,
    pulse INTEGER,
    respiratory_rate TEXT,
    spo2 REAL,
    pain_scale INTEGER,
    bmi REAL,
    followup_date TEXT,
    facture_mode TEXT DEFAULT 'pending',
    vente_mode TEXT DEFAULT 'pending',
    rendezvous_mode TEXT DEFAULT 'pending',
    examens_demandes TEXT,
    est_annule INTEGER NOT NULL DEFAULT 0 CHECK (est_annule IN (0,1)),
    date_consultation DATETIME DEFAULT CURRENT_TIMESTAMP,
    date_validation DATETIME,
    date_cloture DATETIME,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (patient_id) REFERENCES patients(id),
    FOREIGN KEY (visit_id) REFERENCES visites(id),
    FOREIGN KEY (medecin_id) REFERENCES users(id),
    FOREIGN KEY (created_by) REFERENCES users(id),
    FOREIGN KEY (updated_by) REFERENCES users(id)
);

CREATE TABLE IF NOT EXISTS consultation_actes (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    consultation_id INTEGER NOT NULL,
    acte_id INTEGER NOT NULL,
    quantite INTEGER NOT NULL DEFAULT 1,
    prix_unitaire REAL NOT NULL DEFAULT 0.00,
    repartition_pourcentage_personnel REAL NOT NULL DEFAULT 0.00,
    repartition_pourcentage_clinique REAL NOT NULL DEFAULT 100.00,
    montant_total REAL NOT NULL DEFAULT 0.00,
    montant_personnel REAL NOT NULL DEFAULT 0.00,
    montant_clinique REAL NOT NULL DEFAULT 0.00,
    contexte_repartition TEXT,
    notes TEXT,
    saisi_par INTEGER,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (consultation_id) REFERENCES consultations(id),
    FOREIGN KEY (acte_id) REFERENCES actes(id),
    FOREIGN KEY (saisi_par) REFERENCES users(id)
);

CREATE TABLE IF NOT EXISTS prescriptions (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    consultation_id INTEGER,
    visit_id INTEGER,
    patient_id INTEGER NOT NULL,
    prescripteur_id INTEGER,
    statut TEXT CHECK(statut IN ('brouillon','validee','annulee')) NOT NULL DEFAULT 'brouillon',
    priorite TEXT CHECK(priorite IN ('routine','urgente','critique')) NOT NULL DEFAULT 'routine',
    pharmacie_statut TEXT CHECK(pharmacie_statut IN ('pending','sent','dispensed','cancelled')) NOT NULL DEFAULT 'pending',
    diagnostic_snapshot TEXT,
    patient_instructions TEXT,
    valid_until TEXT,
    notes TEXT,
    allergies_snapshot TEXT,
    date_prescription DATETIME DEFAULT CURRENT_TIMESTAMP,
    created_by INTEGER,
    updated_by INTEGER,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (consultation_id) REFERENCES consultations(id),
    FOREIGN KEY (patient_id) REFERENCES patients(id),
    FOREIGN KEY (prescripteur_id) REFERENCES users(id)
);

CREATE TABLE IF NOT EXISTS prescription_items (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    prescription_id INTEGER NOT NULL,
    medicament_id INTEGER NOT NULL,
    quantite REAL NOT NULL DEFAULT 0.00,
    unite TEXT CHECK(unite IN ('boite','unite')) NOT NULL DEFAULT 'unite',
    dosage TEXT,
    route TEXT,
    frequence TEXT,
    duree INTEGER,
    duree_unite TEXT DEFAULT 'jours',
    date_debut TEXT,
    dose_max_journaliere TEXT,
    substitution_autorisee INTEGER DEFAULT 1,
    statut_ligne TEXT CHECK(statut_ligne IN ('active','stopped','dispensed')) NOT NULL DEFAULT 'active',
    instructions TEXT,
    notes TEXT,
    indication TEXT,
    renouvellements INTEGER DEFAULT 0,
    prise_matin INTEGER DEFAULT 0,
    prise_midi INTEGER DEFAULT 0,
    prise_soir INTEGER DEFAULT 0,
    prise_nuit INTEGER DEFAULT 0,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (prescription_id) REFERENCES prescriptions(id),
    FOREIGN KEY (medicament_id) REFERENCES medicaments(id)
);

CREATE TABLE IF NOT EXISTS stock_mouvements (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    medicament_id INTEGER NOT NULL,
    type_mouvement TEXT CHECK(type_mouvement IN ('entree','sortie','ajustement')) NOT NULL,
    quantite REAL NOT NULL DEFAULT 0.00,
    unite TEXT DEFAULT 'unite',
    quantite_unites_equivalent REAL NOT NULL DEFAULT 0.00,
    source_type TEXT NOT NULL,
    source_id INTEGER,
    motif TEXT,
    motif_categorie TEXT,
    batch_no TEXT,
    date_peremption TEXT,
    rack_no TEXT,
    emplacement_source TEXT,
    emplacement_destination TEXT,
    reference_document TEXT,
    cout_unitaire REAL DEFAULT 0.00,
    prix_vente_unitaire REAL DEFAULT 0.00,
    statut_validation TEXT DEFAULT 'validated',
    validated_by INTEGER,
    validated_at DATETIME,
    created_by INTEGER,
    date_mouvement DATETIME DEFAULT CURRENT_TIMESTAMP,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (medicament_id) REFERENCES medicaments(id),
    FOREIGN KEY (created_by) REFERENCES users(id)
);

CREATE TABLE IF NOT EXISTS ventes (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    code_vente TEXT UNIQUE,
    patient_id INTEGER NOT NULL,
    visit_id INTEGER,
    consultation_id INTEGER,
    statut TEXT CHECK(statut IN ('brouillon','validee','cloturee','annulee')) NOT NULL DEFAULT 'brouillon',
    date_vente DATETIME DEFAULT CURRENT_TIMESTAMP,
    notes TEXT,
    created_by INTEGER,
    updated_by INTEGER,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (patient_id) REFERENCES patients(id),
    FOREIGN KEY (visit_id) REFERENCES visites(id),
    FOREIGN KEY (consultation_id) REFERENCES consultations(id),
    FOREIGN KEY (created_by) REFERENCES users(id),
    FOREIGN KEY (updated_by) REFERENCES users(id)
);

CREATE TABLE IF NOT EXISTS vente_items (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    vente_id INTEGER NOT NULL,
    medicament_id INTEGER NOT NULL,
    quantite REAL NOT NULL DEFAULT 0.00,
    unite TEXT DEFAULT 'unite',
    quantite_unites_equivalent REAL NOT NULL DEFAULT 0.00,
    prix_unitaire REAL NOT NULL DEFAULT 0.00,
    prix_reference REAL DEFAULT 0.00,
    prix_modifie INTEGER DEFAULT 0,
    motif_modification_prix TEXT,
    montant_ligne REAL NOT NULL DEFAULT 0.00,
    quantite_journaliere REAL DEFAULT 0.00,
    montant_total_vendu_ar REAL DEFAULT 0.00,
    reste_en_vente REAL DEFAULT 0.00,
    notes TEXT,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (vente_id) REFERENCES ventes(id),
    FOREIGN KEY (medicament_id) REFERENCES medicaments(id)
);

-- Délivrance réelle (sortie stock) — aligné sur server.ts / flux Danphe pharmacy dispensing
CREATE TABLE IF NOT EXISTS delivrances (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    code_delivrance TEXT UNIQUE,
    prescription_id INTEGER,
    vente_id INTEGER,
    visit_id INTEGER,
    patient_id INTEGER NOT NULL,
    statut TEXT CHECK(statut IN ('brouillon','validee','annulee')) NOT NULL DEFAULT 'brouillon',
    stock_applique INTEGER DEFAULT 0,
    notes TEXT,
    date_delivrance DATETIME DEFAULT CURRENT_TIMESTAMP,
    created_by INTEGER,
    updated_by INTEGER,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (prescription_id) REFERENCES prescriptions(id),
    FOREIGN KEY (vente_id) REFERENCES ventes(id),
    FOREIGN KEY (visit_id) REFERENCES visites(id),
    FOREIGN KEY (patient_id) REFERENCES patients(id),
    FOREIGN KEY (created_by) REFERENCES users(id),
    FOREIGN KEY (updated_by) REFERENCES users(id)
);

CREATE TABLE IF NOT EXISTS delivrance_items (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    delivrance_id INTEGER NOT NULL,
    medicament_id INTEGER NOT NULL,
    prescription_item_id INTEGER,
    quantite REAL NOT NULL DEFAULT 0.00,
    unite TEXT CHECK(unite IN ('boite','unite')) NOT NULL DEFAULT 'unite',
    quantite_unites_equivalent REAL NOT NULL DEFAULT 0.00,
    montant_ligne REAL NOT NULL DEFAULT 0.00,
    notes TEXT,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (delivrance_id) REFERENCES delivrances(id),
    FOREIGN KEY (medicament_id) REFERENCES medicaments(id),
    FOREIGN KEY (prescription_item_id) REFERENCES prescription_items(id)
);

-- Facturation & encaissements (aligné server.ts)
CREATE TABLE IF NOT EXISTS factures (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    code_facture TEXT UNIQUE,
    patient_id INTEGER NOT NULL,
    consultation_id INTEGER,
    vente_id INTEGER,
    visit_id INTEGER,
    statut TEXT CHECK(statut IN ('brouillon','validee','partiellement_payee','payee','annulee')) NOT NULL DEFAULT 'brouillon',
    date_facture DATETIME DEFAULT CURRENT_TIMESTAMP,
    remise REAL NOT NULL DEFAULT 0.00,
    montant_total_brut REAL NOT NULL DEFAULT 0.00,
    montant_total_net REAL NOT NULL DEFAULT 0.00,
    notes TEXT,
    created_by INTEGER,
    updated_by INTEGER,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (patient_id) REFERENCES patients(id),
    FOREIGN KEY (consultation_id) REFERENCES consultations(id),
    FOREIGN KEY (vente_id) REFERENCES ventes(id),
    FOREIGN KEY (visit_id) REFERENCES visites(id),
    FOREIGN KEY (created_by) REFERENCES users(id),
    FOREIGN KEY (updated_by) REFERENCES users(id)
);

CREATE TABLE IF NOT EXISTS facture_items (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    facture_id INTEGER NOT NULL,
    type_ligne TEXT CHECK(type_ligne IN ('acte','medicament','manuel')) NOT NULL DEFAULT 'manuel',
    reference_type TEXT,
    reference_id INTEGER,
    description TEXT NOT NULL,
    quantite REAL NOT NULL DEFAULT 1.00,
    prix_unitaire REAL NOT NULL DEFAULT 0.00,
    montant_ligne REAL NOT NULL DEFAULT 0.00,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (facture_id) REFERENCES factures(id)
);

CREATE TABLE IF NOT EXISTS paiements (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    facture_id INTEGER NOT NULL,
    visit_id INTEGER,
    patient_id INTEGER,
    mode_paiement TEXT CHECK(mode_paiement IN ('especes','mobile_money')) NOT NULL DEFAULT 'especes',
    montant REAL NOT NULL DEFAULT 0.00,
    reference_paiement TEXT,
    code_recu TEXT,
    notes TEXT,
    date_paiement DATETIME DEFAULT CURRENT_TIMESTAMP,
    created_by INTEGER,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (facture_id) REFERENCES factures(id),
    FOREIGN KEY (visit_id) REFERENCES visites(id),
    FOREIGN KEY (patient_id) REFERENCES patients(id),
    FOREIGN KEY (created_by) REFERENCES users(id)
);

CREATE TABLE IF NOT EXISTS audit_logs (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    table_name TEXT NOT NULL,
    record_id INTEGER NOT NULL,
    action_type TEXT NOT NULL,
    old_values TEXT,
    new_values TEXT,
    action_reason TEXT,
    performed_by INTEGER,
    performed_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (performed_by) REFERENCES users(id)
);

CREATE TABLE IF NOT EXISTS notifications (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    type_notification TEXT NOT NULL,
    reference_type TEXT,
    reference_id INTEGER,
    message TEXT NOT NULL,
    severite TEXT NOT NULL DEFAULT 'info' CHECK (severite IN ('info', 'warning', 'critical')),
    lu INTEGER DEFAULT 0,
    read_at DATETIME,
    created_by INTEGER,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (created_by) REFERENCES users(id)
);

CREATE INDEX IF NOT EXISTS idx_notifications_lu_created ON notifications (lu, created_at);

-- ---------------------------------------------------------------------------
-- Rapports / pilotage (documentation)
-- Les agrégats de l’écran Rapports sont calculés dans server.ts (GET /api/stats/reports)
-- à partir des tables factures, paiements, consultations, consultation_actes, ventes,
-- vente_items, visites, rendez_vous, delivrances. Aucune migration obligatoire.
-- Requêtes ad-hoc possibles, ex. recettes mensuelles factures payées pour une année Y :
--   SELECT strftime('%m', date_facture) AS m, SUM(montant_total_net)
--   FROM factures WHERE statut = 'payee' AND strftime('%Y', date_facture) = 'Y'
--   GROUP BY m;
-- ---------------------------------------------------------------------------
