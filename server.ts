import express from 'express';
import path from 'path';
import fs from 'fs';
import csv from 'csv-parser';
import { fileURLToPath } from 'url';
import { createServer as createViteServer } from 'vite';
import Database from 'better-sqlite3';
import { createHash } from 'node:crypto';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

import { CSV_ACTES_60_40, CSV_ACTES_INJ, CSV_ACHATS, CSV_VENTES } from './src/data/seedData';

/**
 * GESTION CLINIC - SERVER v2.0
 * Backend en "Proxy" pour MariaDB/MySQL (Simulé par SQLite pour le Dev)
 * Strict Adhérence au schéma SQL v1.0
 */
async function startServer() {
  const app = express();
  const PORT = 3000;
  
  const db = new Database('clinic.db');
  db.pragma('journal_mode = WAL');

  // --- RÉINITIALISATION & MIGRATIONS (Alignement SQL v1.0) ---
  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      nom TEXT NOT NULL,
      prenom TEXT,
      display_name TEXT,
      initiales TEXT,
      titre_affiche TEXT,
      username TEXT UNIQUE,
      telephone TEXT,
      email TEXT UNIQUE,
      role TEXT CHECK(role IN ('admin','medecin','secretaire','pharmacien','caissier','superviseur')) NOT NULL DEFAULT 'secretaire',
      statut TEXT CHECK(statut IN ('actif','suspendu','archive')) NOT NULL DEFAULT 'actif',
      services_autorises TEXT,
      is_operator INTEGER DEFAULT 1,
      specialite TEXT,
      matricule TEXT,
      signature_label TEXT,
      badge_color TEXT,
      can_validate_consultation INTEGER DEFAULT 0,
      can_close_visit INTEGER DEFAULT 0,
      can_edit_validated_invoice INTEGER DEFAULT 0,
      can_adjust_stock INTEGER DEFAULT 0,
      can_edit_sale_price INTEGER DEFAULT 0,
      can_access_reports INTEGER DEFAULT 0,
      can_manage_users INTEGER DEFAULT 0,
      is_privileged INTEGER DEFAULT 0,
      actif INTEGER DEFAULT 1,
      password_hash TEXT,
      last_login_at DATETIME,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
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

    CREATE TABLE IF NOT EXISTS service_tickets (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      visit_id INTEGER NOT NULL,
      service_id INTEGER NOT NULL,
      statut TEXT CHECK(statut IN ('waiting','called','in_progress','done','skipped','cancelled')) NOT NULL DEFAULT 'waiting',
      source_ticket_id INTEGER,
      called_at DATETIME,
      started_at DATETIME,
      completed_at DATETIME,
      notes TEXT,
      created_by INTEGER,
      updated_by INTEGER,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (visit_id) REFERENCES visites(id),
      FOREIGN KEY (service_id) REFERENCES services(id),
      FOREIGN KEY (source_ticket_id) REFERENCES service_tickets(id),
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

    CREATE TABLE IF NOT EXISTS consultations (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      code_consultation TEXT UNIQUE,
      patient_id INTEGER NOT NULL,
      visit_id INTEGER,
      medecin_id INTEGER,
      created_by INTEGER,
      updated_by INTEGER,
      statut TEXT CHECK(statut IN ('brouillon','validee','cloturee')) NOT NULL DEFAULT 'brouillon',
      motif TEXT,
      notes TEXT,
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
      statut TEXT CHECK(statut IN ('brouillon','validee','partiellement_delivree','delivree','annulee')) NOT NULL DEFAULT 'brouillon',
      priorite TEXT CHECK(priorite IN ('routine','urgente','critique')) NOT NULL DEFAULT 'routine',
      diagnostic_snapshot TEXT,
      patient_instructions TEXT,
      valid_until TEXT,
      notes TEXT,
      date_prescription DATETIME DEFAULT CURRENT_TIMESTAMP,
      date_debut TEXT,
      date_fin TEXT,
      created_by INTEGER,
      updated_by INTEGER,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (consultation_id) REFERENCES consultations(id),
      FOREIGN KEY (visit_id) REFERENCES visites(id),
      FOREIGN KEY (patient_id) REFERENCES patients(id),
      FOREIGN KEY (prescripteur_id) REFERENCES users(id),
      FOREIGN KEY (created_by) REFERENCES users(id),
      FOREIGN KEY (updated_by) REFERENCES users(id)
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
      statut_ligne TEXT CHECK(statut_ligne IN ('active','stopped','dispensed','annulee')) NOT NULL DEFAULT 'active',
      acte_id INTEGER,
      planification TEXT,
      equivalence_medicament_id INTEGER,
      annulation_motif TEXT,
      equivalence_motif TEXT,
      pharmacie_last_action_by INTEGER,
      pharmacie_last_action_at DATETIME,
      instructions TEXT,
      notes TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (prescription_id) REFERENCES prescriptions(id),
      FOREIGN KEY (medicament_id) REFERENCES medicaments(id),
      FOREIGN KEY (equivalence_medicament_id) REFERENCES medicaments(id),
      FOREIGN KEY (pharmacie_last_action_by) REFERENCES users(id)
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
      consultation_id INTEGER,
      visit_id INTEGER,
      statut TEXT CHECK(statut IN ('brouillon','validee','cloturee','annulee')) NOT NULL DEFAULT 'brouillon',
      date_vente DATETIME DEFAULT CURRENT_TIMESTAMP,
      notes TEXT,
      created_by INTEGER,
      updated_by INTEGER,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (patient_id) REFERENCES patients(id),
      FOREIGN KEY (consultation_id) REFERENCES consultations(id),
      FOREIGN KEY (visit_id) REFERENCES visites(id),
      FOREIGN KEY (created_by) REFERENCES users(id)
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
  `);

  db.exec(`
    CREATE TABLE IF NOT EXISTS clinic_settings (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );
  `);

  // --- HELPER DE TRAÇABILITÉ (AUDIT) ---
  const logAudit = (tableName: string, recordId: number, actionType: string, oldValues: any, newValues: any, reason: string = 'User Action', userId: number = 1) => {
    try {
      db.prepare(`
        INSERT INTO audit_logs (table_name, record_id, action_type, old_values, new_values, action_reason, performed_by)
        VALUES (?, ?, ?, ?, ?, ?, ?)
      `).run(tableName, recordId, actionType, JSON.stringify(oldValues), JSON.stringify(newValues), reason, userId);
    } catch (e) {
      console.error('[AUDIT_ERROR]:', e);
    }
  };

  // --- MIGRATION AUTOMATIQUE DES COLONNES MANQUANTES ---
  const addColumnIfNotExists = (tableName: string, columnName: string, columnDef: string) => {
    const tableInfo = db.prepare(`PRAGMA table_info(${tableName})`).all() as any[];
    const exists = tableInfo.some(col => col.name === columnName);
    if (!exists) {
      console.log(`[MIGRATION] Ajout de la colonne ${columnName} à la table ${tableName}`);
      db.exec(`ALTER TABLE ${tableName} ADD COLUMN ${columnName} ${columnDef}`);
    }
  };

  addColumnIfNotExists('medicaments', 'unite_achat', 'TEXT');
  addColumnIfNotExists('medicaments', 'unite_vente', 'TEXT');
  addColumnIfNotExists('medicaments', 'prix_labo', 'REAL DEFAULT 0.00');
  addColumnIfNotExists('medicaments', 'nom_generique', 'TEXT');
  addColumnIfNotExists('medicaments', 'categorie_pharma', 'TEXT');
  addColumnIfNotExists('medicaments', 'fabricant', 'TEXT');
  addColumnIfNotExists('medicaments', 'code_barres', 'TEXT');
  addColumnIfNotExists('medicaments', 'rack_no', 'TEXT');
  addColumnIfNotExists('medicaments', 'abc_category', 'TEXT');
  addColumnIfNotExists('medicaments', 'ved_category', 'TEXT');
  addColumnIfNotExists('medicaments', 're_order_quantity', 'REAL DEFAULT 0.00');
  addColumnIfNotExists('medicaments', 'min_stock_quantity', 'REAL DEFAULT 0.00');
  addColumnIfNotExists('medicaments', 'budgeted_quantity', 'REAL DEFAULT 0.00');
  addColumnIfNotExists('medicaments', 'purchase_vat_percentage', 'REAL DEFAULT 0.00');
  addColumnIfNotExists('medicaments', 'sales_vat_percentage', 'REAL DEFAULT 0.00');
  addColumnIfNotExists('medicaments', 'is_vat_applicable', 'INTEGER DEFAULT 0');
  addColumnIfNotExists('medicaments', 'is_expiry_applicable', 'INTEGER DEFAULT 1');
  addColumnIfNotExists('medicaments', 'is_narcotic', 'INTEGER DEFAULT 0');
  addColumnIfNotExists('medicaments', 'is_insurance_applicable', 'INTEGER DEFAULT 0');
  addColumnIfNotExists('medicaments', 'govt_insurance_price', 'REAL DEFAULT 0.00');
  addColumnIfNotExists('medicaments', 'purchase_discount', 'REAL DEFAULT 0.00');
  addColumnIfNotExists('medicaments', 'storage_condition', 'TEXT');
  addColumnIfNotExists('medicaments', 'default_frequency', 'TEXT');
  addColumnIfNotExists('medicaments', 'default_duration', 'TEXT');
  addColumnIfNotExists('stock_mouvements', 'motif_categorie', 'TEXT');
  addColumnIfNotExists('stock_mouvements', 'batch_no', 'TEXT');
  addColumnIfNotExists('stock_mouvements', 'date_peremption', 'TEXT');
  addColumnIfNotExists('stock_mouvements', 'rack_no', 'TEXT');
  addColumnIfNotExists('stock_mouvements', 'emplacement_source', 'TEXT');
  addColumnIfNotExists('stock_mouvements', 'emplacement_destination', 'TEXT');
  addColumnIfNotExists('stock_mouvements', 'reference_document', 'TEXT');
  addColumnIfNotExists('stock_mouvements', 'cout_unitaire', 'REAL DEFAULT 0.00');
  addColumnIfNotExists('stock_mouvements', 'prix_vente_unitaire', 'REAL DEFAULT 0.00');
  addColumnIfNotExists('stock_mouvements', 'statut_validation', 'TEXT DEFAULT \'validated\'');
  addColumnIfNotExists('stock_mouvements', 'validated_by', 'INTEGER');
  addColumnIfNotExists('stock_mouvements', 'validated_at', 'DATETIME');

  addColumnIfNotExists('vente_items', 'quantite_journaliere', 'REAL DEFAULT 0.00');
  addColumnIfNotExists('vente_items', 'montant_total_vendu_ar', 'REAL DEFAULT 0.00');
  addColumnIfNotExists('vente_items', 'reste_en_vente', 'REAL DEFAULT 0.00');
  addColumnIfNotExists('users', 'display_name', 'TEXT');
  addColumnIfNotExists('users', 'initiales', 'TEXT');
  addColumnIfNotExists('users', 'titre_affiche', 'TEXT');
  addColumnIfNotExists('audit_logs', 'action_reason', 'TEXT DEFAULT \'User Action\'');
  addColumnIfNotExists('users', 'statut', 'TEXT DEFAULT \'actif\'');
  addColumnIfNotExists('users', 'services_autorises', 'TEXT');
  addColumnIfNotExists('users', 'is_operator', 'INTEGER DEFAULT 1');
  addColumnIfNotExists('users', 'specialite', 'TEXT');
  addColumnIfNotExists('users', 'matricule', 'TEXT');
  addColumnIfNotExists('users', 'signature_label', 'TEXT');
  addColumnIfNotExists('users', 'badge_color', 'TEXT');
  addColumnIfNotExists('users', 'can_validate_consultation', 'INTEGER DEFAULT 0');
  addColumnIfNotExists('users', 'can_close_visit', 'INTEGER DEFAULT 0');
  addColumnIfNotExists('users', 'can_edit_validated_invoice', 'INTEGER DEFAULT 0');
  addColumnIfNotExists('users', 'can_adjust_stock', 'INTEGER DEFAULT 0');
  addColumnIfNotExists('users', 'can_edit_sale_price', 'INTEGER DEFAULT 0');
  addColumnIfNotExists('users', 'can_access_reports', 'INTEGER DEFAULT 0');
  addColumnIfNotExists('users', 'can_manage_users', 'INTEGER DEFAULT 0');
  addColumnIfNotExists('patients', 'blood_group', 'TEXT');
  addColumnIfNotExists('actes', 'categorie', 'TEXT');
  addColumnIfNotExists('actes', 'ordre', 'INTEGER DEFAULT 0');
  addColumnIfNotExists('fournisseurs', 'categorie', 'TEXT');
  addColumnIfNotExists('fournisseurs', 'ordre', 'INTEGER DEFAULT 0');
  addColumnIfNotExists('fournisseurs', 'contact_nom', 'TEXT');
  addColumnIfNotExists('fournisseurs', 'notes', 'TEXT');
  addColumnIfNotExists('achats', 'date_livraison_prevue', 'TEXT');
  addColumnIfNotExists('paiements', 'code_recu', 'TEXT');
  addColumnIfNotExists('rendez_vous', 'duree_minutes', 'INTEGER NOT NULL DEFAULT 15');
  addColumnIfNotExists('rendez_vous', 'salle', 'TEXT');
  addColumnIfNotExists('consultations', 'priorite', 'TEXT DEFAULT \'routine\'');
  addColumnIfNotExists('consultations', 'temperature', 'REAL');
  addColumnIfNotExists('consultations', 'poids', 'REAL');
  addColumnIfNotExists('consultations', 'taille', 'REAL');
  addColumnIfNotExists('consultations', 'tension', 'TEXT');
  addColumnIfNotExists('consultations', 'diagnostic', 'TEXT');
  addColumnIfNotExists('consultations', 'orientation', 'TEXT');
  addColumnIfNotExists('consultations', 'chief_complaint', 'TEXT');
  addColumnIfNotExists('consultations', 'history_present_illness', 'TEXT');
  addColumnIfNotExists('consultations', 'review_systems', 'TEXT');
  addColumnIfNotExists('consultations', 'objective_exam', 'TEXT');
  addColumnIfNotExists('consultations', 'assessment_plan', 'TEXT');
  addColumnIfNotExists('consultations', 'instructions', 'TEXT');
  addColumnIfNotExists('consultations', 'allergies_snapshot', 'TEXT');
  addColumnIfNotExists('consultations', 'antecedents_snapshot', 'TEXT');
  addColumnIfNotExists('consultations', 'red_flags', 'TEXT');
  addColumnIfNotExists('consultations', 'clinical_orders', 'TEXT');
  addColumnIfNotExists('consultations', 'patient_education', 'TEXT');
  addColumnIfNotExists('consultations', 'pulse', 'INTEGER');
  addColumnIfNotExists('consultations', 'respiratory_rate', 'TEXT');
  addColumnIfNotExists('consultations', 'spo2', 'REAL');
  addColumnIfNotExists('consultations', 'pain_scale', 'INTEGER');
  addColumnIfNotExists('consultations', 'bmi', 'REAL');
  addColumnIfNotExists('consultations', 'followup_date', 'TEXT');
  addColumnIfNotExists('consultations', 'facture_mode', 'TEXT DEFAULT \'pending\'');
  addColumnIfNotExists('consultations', 'vente_mode', 'TEXT DEFAULT \'pending\'');
  addColumnIfNotExists('consultations', 'rendezvous_mode', 'TEXT DEFAULT \'pending\'');
  addColumnIfNotExists('consultations', 'visit_id', 'INTEGER');
  addColumnIfNotExists('consultations', 'examens_demandes', 'TEXT');
  addColumnIfNotExists('consultations', 'est_annule', 'INTEGER DEFAULT 0');
  addColumnIfNotExists('ventes', 'visit_id', 'INTEGER');
  addColumnIfNotExists('factures', 'visit_id', 'INTEGER');
  addColumnIfNotExists('prescriptions', 'priorite', 'TEXT DEFAULT \'routine\'');
  addColumnIfNotExists('prescriptions', 'diagnostic_snapshot', 'TEXT');
  addColumnIfNotExists('prescriptions', 'patient_instructions', 'TEXT');
  addColumnIfNotExists('prescriptions', 'valid_until', 'TEXT');
  addColumnIfNotExists('prescription_items', 'dosage', 'TEXT');
  addColumnIfNotExists('prescription_items', 'route', 'TEXT');
  addColumnIfNotExists('prescription_items', 'frequence', 'TEXT');
  addColumnIfNotExists('prescription_items', 'duree', 'INTEGER');
  addColumnIfNotExists('prescription_items', 'duree_unite', 'TEXT DEFAULT \'jours\'');
  addColumnIfNotExists('prescription_items', 'date_debut', 'TEXT');
  addColumnIfNotExists('prescription_items', 'dose_max_journaliere', 'TEXT');
  addColumnIfNotExists('prescription_items', 'substitution_autorisee', 'INTEGER DEFAULT 1');
  addColumnIfNotExists('prescription_items', 'statut_ligne', 'TEXT DEFAULT \'active\'');
  addColumnIfNotExists('prescription_items', 'acte_id', 'INTEGER');
  addColumnIfNotExists('prescription_items', 'planification', 'TEXT');
  addColumnIfNotExists('prescriptions', 'date_debut', 'TEXT');
  addColumnIfNotExists('prescriptions', 'date_fin', 'TEXT');

  // --- notifications : colonnes requises avant index (anciennes BDD souvent sans `lu`) ---
  const ensureNotificationSchema = () => {
    const table = 'notifications';
    const hasTable = Boolean(
      db.prepare(`SELECT 1 FROM sqlite_master WHERE type='table' AND name=?`).get(table)
    );
    if (!hasTable) return;
    const listCols = () =>
      (db.prepare(`PRAGMA table_info(${table})`).all() as { name: string }[]).map((c) => c.name.toLowerCase());
    const hasCol = (n: string) => listCols().includes(n.toLowerCase());
    const addCol = (name: string, def: string) => {
      if (hasCol(name)) return;
      console.log(`[MIGRATION] Ajout de la colonne ${name} à la table ${table}`);
      db.exec(`ALTER TABLE ${table} ADD COLUMN ${name} ${def}`);
    };
    // Ordre: lu d'abord (requis par idx_notifications_lu_created)
    addCol('lu', 'INTEGER NOT NULL DEFAULT 0');
    addCol('created_at', 'DATETIME DEFAULT CURRENT_TIMESTAMP');
    addCol('severite', "TEXT NOT NULL DEFAULT 'info'");
    addCol('read_at', 'DATETIME');
    try {
      if (hasCol('read') && hasCol('lu')) {
        db.prepare('UPDATE notifications SET lu = COALESCE("read", 0)').run();
      }
    } catch {
      /* copie read → lu: schémas exotiques seulement */
    }
  };
  ensureNotificationSchema();

  try {
    db.exec(`CREATE INDEX IF NOT EXISTS idx_notifications_lu_created ON notifications (lu, created_at)`);
  } catch (e) {
    console.error('[MIGRATION] idx_notifications_lu_created impossible:', e);
    throw e;
  }

  db.exec(`
    CREATE TABLE IF NOT EXISTS app_migrations (
      id TEXT PRIMARY KEY,
      applied_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );
  `);

  const prescriptionItemsSql = db.prepare(`SELECT sql FROM sqlite_master WHERE type='table' AND name='prescription_items'`).get() as { sql?: string } | undefined;
  const prescriptionsCols = db.prepare(`PRAGMA table_info(prescriptions)`).all() as { name: string }[];
  const needsPrescriptionsRebuild = prescriptionsCols.some((c) => c.name === 'pharmacie_statut');
  const needsItemsRebuild = Boolean(prescriptionItemsSql?.sql && !prescriptionItemsSql.sql.includes('annulee'));

  if (needsPrescriptionsRebuild || needsItemsRebuild) {
    const migrationKey = needsPrescriptionsRebuild ? 'prescriptions_unified_v1' : 'prescription_items_annulee_v1';
    if (!db.prepare(`SELECT 1 FROM app_migrations WHERE id = ?`).get(migrationKey)) {
      console.log('[MIGRATION] Reconstruction prescriptions / lignes (statuts unifiés)');
      db.pragma('foreign_keys = OFF');
      const run = db.transaction(() => {
        if (needsPrescriptionsRebuild) {
          db.exec(`ALTER TABLE prescriptions RENAME TO prescriptions_legacy`);
          db.exec(`
            CREATE TABLE prescriptions (
              id INTEGER PRIMARY KEY AUTOINCREMENT,
              consultation_id INTEGER,
              visit_id INTEGER,
              patient_id INTEGER NOT NULL,
              prescripteur_id INTEGER,
              statut TEXT NOT NULL DEFAULT 'brouillon' CHECK(statut IN ('brouillon','validee','partiellement_delivree','delivree','annulee')),
              priorite TEXT NOT NULL DEFAULT 'routine' CHECK(priorite IN ('routine','urgente','critique')),
              diagnostic_snapshot TEXT,
              patient_instructions TEXT,
              valid_until TEXT,
              notes TEXT,
              date_prescription DATETIME DEFAULT CURRENT_TIMESTAMP,
              created_by INTEGER,
              updated_by INTEGER,
              created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
              updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
              FOREIGN KEY (consultation_id) REFERENCES consultations(id),
              FOREIGN KEY (visit_id) REFERENCES visites(id),
              FOREIGN KEY (patient_id) REFERENCES patients(id),
              FOREIGN KEY (prescripteur_id) REFERENCES users(id),
              FOREIGN KEY (created_by) REFERENCES users(id),
              FOREIGN KEY (updated_by) REFERENCES users(id)
            );
          `);
          db.exec(`
            INSERT INTO prescriptions (
              id, consultation_id, visit_id, patient_id, prescripteur_id, statut, priorite,
              diagnostic_snapshot, patient_instructions, valid_until, notes, date_prescription,
              created_by, updated_by, created_at, updated_at
            )
            SELECT
              id, consultation_id, visit_id, patient_id, prescripteur_id,
              CASE
                WHEN statut = 'annulee' THEN 'annulee'
                WHEN statut = 'brouillon' THEN 'brouillon'
                WHEN statut = 'validee' AND COALESCE(pharmacie_statut, 'pending') = 'dispensed' THEN 'delivree'
                WHEN statut = 'validee' AND COALESCE(pharmacie_statut, 'pending') = 'cancelled' THEN 'annulee'
                ELSE statut
              END,
              priorite,
              diagnostic_snapshot, patient_instructions, valid_until, notes, date_prescription,
              created_by, updated_by, created_at, updated_at
            FROM prescriptions_legacy;
          `);
          db.exec(`DROP TABLE prescriptions_legacy`);
        }

        if (needsPrescriptionsRebuild || needsItemsRebuild) {
          db.exec(`ALTER TABLE prescription_items RENAME TO prescription_items_legacy`);
          db.exec(`
            CREATE TABLE prescription_items (
              id INTEGER PRIMARY KEY AUTOINCREMENT,
              prescription_id INTEGER NOT NULL,
              medicament_id INTEGER NOT NULL,
              quantite REAL NOT NULL DEFAULT 0.00,
              unite TEXT NOT NULL DEFAULT 'unite' CHECK(unite IN ('boite','unite')),
              dosage TEXT,
              route TEXT,
              frequence TEXT,
              duree INTEGER,
              duree_unite TEXT DEFAULT 'jours',
              date_debut TEXT,
              dose_max_journaliere TEXT,
              substitution_autorisee INTEGER DEFAULT 1,
              statut_ligne TEXT NOT NULL DEFAULT 'active' CHECK(statut_ligne IN ('active','stopped','dispensed','annulee')),
              equivalence_medicament_id INTEGER,
              annulation_motif TEXT,
              equivalence_motif TEXT,
              pharmacie_last_action_by INTEGER,
              pharmacie_last_action_at DATETIME,
              instructions TEXT,
              notes TEXT,
              created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
              updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
              FOREIGN KEY (prescription_id) REFERENCES prescriptions(id),
              FOREIGN KEY (medicament_id) REFERENCES medicaments(id),
              FOREIGN KEY (equivalence_medicament_id) REFERENCES medicaments(id),
              FOREIGN KEY (pharmacie_last_action_by) REFERENCES users(id)
            );
          `);
          db.exec(`
            INSERT INTO prescription_items (
              id, prescription_id, medicament_id, quantite, unite, dosage, route, frequence, duree, duree_unite,
              date_debut, dose_max_journaliere, substitution_autorisee, statut_ligne, instructions, notes, created_at, updated_at,
              equivalence_medicament_id, annulation_motif, equivalence_motif, pharmacie_last_action_by, pharmacie_last_action_at
            )
            SELECT
              id, prescription_id, medicament_id, quantite, unite, dosage, route, frequence, duree, duree_unite,
              date_debut, dose_max_journaliere, substitution_autorisee, statut_ligne, instructions, notes, created_at, updated_at,
              NULL, NULL, NULL, NULL, NULL
            FROM prescription_items_legacy;
          `);
          db.exec(`DROP TABLE prescription_items_legacy`);
        }
        db.prepare(`INSERT INTO app_migrations (id) VALUES (?)`).run(migrationKey);
      });
      run();
      db.pragma('foreign_keys = ON');
    }
  }

  addColumnIfNotExists('prescription_items', 'equivalence_medicament_id', 'INTEGER');
  addColumnIfNotExists('prescription_items', 'annulation_motif', 'TEXT');
  addColumnIfNotExists('prescription_items', 'equivalence_motif', 'TEXT');
  addColumnIfNotExists('prescription_items', 'pharmacie_last_action_by', 'INTEGER');
  addColumnIfNotExists('prescription_items', 'pharmacie_last_action_at', 'DATETIME');
  addColumnIfNotExists('delivrance_items', 'prescription_item_id', 'INTEGER');
  addColumnIfNotExists('prescriptions', 'allergies_snapshot', 'TEXT');
  addColumnIfNotExists('prescription_items', 'indication', 'TEXT');
  addColumnIfNotExists('prescription_items', 'renouvellements', 'INTEGER DEFAULT 0');
  addColumnIfNotExists('prescription_items', 'prise_matin', 'INTEGER DEFAULT 0');
  addColumnIfNotExists('prescription_items', 'prise_midi', 'INTEGER DEFAULT 0');
  addColumnIfNotExists('prescription_items', 'prise_soir', 'INTEGER DEFAULT 0');
  addColumnIfNotExists('prescription_items', 'prise_nuit', 'INTEGER DEFAULT 0');

  try {
    db.exec(`
      CREATE INDEX IF NOT EXISTS idx_prescriptions_patient_id ON prescriptions(patient_id);
      CREATE INDEX IF NOT EXISTS idx_prescriptions_prescripteur_id ON prescriptions(prescripteur_id);
      CREATE INDEX IF NOT EXISTS idx_prescriptions_statut ON prescriptions(statut);
      CREATE INDEX IF NOT EXISTS idx_prescriptions_date ON prescriptions(date_prescription);
      CREATE INDEX IF NOT EXISTS idx_prescriptions_consultation_id ON prescriptions(consultation_id);
      CREATE INDEX IF NOT EXISTS idx_consultations_patient_id ON consultations(patient_id);
      CREATE INDEX IF NOT EXISTS idx_consultations_medecin_id ON consultations(medecin_id);
      CREATE INDEX IF NOT EXISTS idx_consultations_date_consultation ON consultations(date_consultation);
      CREATE INDEX IF NOT EXISTS idx_consultations_statut ON consultations(statut);
      CREATE INDEX IF NOT EXISTS idx_consultations_visit_id ON consultations(visit_id);
      CREATE INDEX IF NOT EXISTS idx_stock_mouvements_medicament_id ON stock_mouvements(medicament_id);
      CREATE INDEX IF NOT EXISTS idx_stock_mouvements_date_mouvement ON stock_mouvements(date_mouvement);
    `);
  } catch {
    /* ignore if readonly or similar */
  }

  const getOperatorId = (req: express.Request) => {
    const headerValue = req.header('X-Operator-Id');
    const parsed = Number(headerValue || 1);
    return Number.isFinite(parsed) && parsed > 0 ? parsed : 1;
  };

  const getOperator = (req: express.Request) => {
    return db.prepare('SELECT * FROM users WHERE id = ?').get(getOperatorId(req)) as any;
  };

  const toBit = (v: any) => (Number(v) === 1 ? 1 : 0);
  const hashUserPassword = (plain: string | undefined | null) => {
    const s = plain != null ? String(plain).trim() : '';
    if (!s) return null;
    return createHash('sha256').update(s, 'utf8').digest('hex');
  };

  const requireRoles = (req: express.Request, res: express.Response, roles: string[]) => {
    const user = getOperator(req);
    if (!user || user.actif !== 1) {
      res.status(403).json({ error: 'OPERATEUR_INVALIDE' });
      return null;
    }
    if (!roles.includes(user.role) && user.role !== 'admin' && user.role !== 'superviseur') {
      res.status(403).json({ error: 'ROLE_DENIED' });
      return null;
    }
    return user;
  };

  const notify = (
    type: string,
    message: string,
    referenceType?: string,
    referenceId?: number,
    userId: number = 1,
    severite: 'info' | 'warning' | 'critical' = 'info'
  ) => {
    db.prepare(`
      INSERT INTO notifications (type_notification, reference_type, reference_id, message, created_by, severite)
      VALUES (?, ?, ?, ?, ?, ?)
    `).run(type, referenceType || null, referenceId || null, message, userId, severite);
  };

  const getServiceBySlug = (slug: string) => {
    return db.prepare('SELECT * FROM services WHERE slug = ?').get(slug) as any;
  };

  const ensureSeedData = () => {
    const userCount = db.prepare('SELECT COUNT(*) as count FROM users').get() as any;
    if (!userCount.count) {
      const seedUsers = [
        ['ADMIN', 'System', 'admin', 'admin@clinic.local', 'admin', 1],
        ['SECRETARIAT', 'Accueil', 'secretaire', 'secretariat@clinic.local', 'secretaire', 0],
        ['MARTIN', 'Docteur', 'dr_martin', 'martin@clinic.local', 'medecin', 0],
        ['PHARMA', 'Desk', 'pharma', 'pharma@clinic.local', 'pharmacien', 0],
        ['CAISSE', 'Desk', 'caisse', 'caisse@clinic.local', 'caissier', 0],
      ];
      const stmt = db.prepare(`
        INSERT INTO users (nom, prenom, username, email, role, is_privileged, actif)
        VALUES (?, ?, ?, ?, ?, ?, 1)
      `);
      for (const row of seedUsers) stmt.run(...row);
    }

    const serviceCount = db.prepare('SELECT COUNT(*) as count FROM services').get() as any;
    if (!serviceCount.count) {
      const seedServices = [
        ['SRV-ACC', 'Accueil', 'accueil', 1],
        ['SRV-CON', 'Consultation', 'consultation', 2],
        ['SRV-PHA', 'Pharmacie', 'pharmacie', 3],
        ['SRV-CAI', 'Caisse', 'caisse', 4],
      ];
      const stmt = db.prepare(`
        INSERT INTO services (code_service, nom, slug, ordre, actif)
        VALUES (?, ?, ?, ?, 1)
      `);
      for (const row of seedServices) stmt.run(...row);
    }

    const defaultClinicSettings: [string, string][] = [
      ['clinic_name', 'Gestion Clinic'],
      ['clinic_subtitle', 'Pilotage des parcours patients'],
      ['currency_code', 'MGA'],
      ['currency_label', 'Ar'],
      ['contact_phone', ''],
      ['contact_email', ''],
      ['timezone', 'Indian/Antananarivo'],
      ['frais_admission', '0'],
      ['forfait_consultation', '0'],
    ];
    const insSt = db.prepare('INSERT OR IGNORE INTO clinic_settings (key, value) VALUES (?, ?)');
    for (const row of defaultClinicSettings) insSt.run(...row);
  };

  ensureSeedData();

  /**
   * MOTEUR D'IMPORTATION MASSIVE 2026
   */
  const parseFrenchDate = (dateStr: string) => {
    if (!dateStr || dateStr.trim() === '' || dateStr === 'date') return new Date().toISOString();
    
    // Support standard ISO YYYY-MM-DD
    if (/^\d{4}-\d{2}-\d{2}/.test(dateStr)) {
      return dateStr.includes(' ') ? dateStr : `${dateStr} 12:00:00`;
    }

    const months: { [key: string]: string } = {
      'janv': '01', 'févr': '02', 'mars': '03', 'avr': '04', 'mai': '05', 'juin': '06',
      'juil': '07', 'août': '08', 'sept': '09', 'oct': '10', 'nov': '11', 'déc': '12'
    };
    const parts = dateStr.toLowerCase().split('-');
    if (parts.length === 3) {
      const day = parts[0].padStart(2, '0');
      const monthLabel = parts[1].replace('.', '');
      const month = months[monthLabel] || '01';
      const year = '20' + parts[2];
      return `${year}-${month}-${day} 12:00:00`;
    }
    return new Date().toISOString();
  };

  const consultationSelect = `
    SELECT 
      c.*,
      p.nom as patient_nom,
      p.prenom as patient_prenom,
      p.sexe as patient_sexe,
      p.date_naissance as patient_date_naissance,
      TRIM(COALESCE(um.nom, '') || ' ' || COALESCE(um.prenom, '')) as medecin_nom,
      CASE WHEN EXISTS(SELECT 1 FROM factures f WHERE f.consultation_id = c.id) THEN 1 ELSE 0 END as has_facture,
      CASE WHEN EXISTS(SELECT 1 FROM ventes v WHERE v.consultation_id = c.id) THEN 1 ELSE 0 END as has_vente,
      COALESCE((
        SELECT COUNT(*) FROM consultation_actes ca WHERE ca.consultation_id = c.id
      ), 0) as total_actes,
      COALESCE((
        SELECT SUM(ca.montant_total) FROM consultation_actes ca WHERE ca.consultation_id = c.id
      ), 0) as total_montant_actes
    FROM consultations c
    JOIN patients p ON c.patient_id = p.id
    LEFT JOIN users um ON um.id = c.medecin_id
  `;

  const normalizeActionMode = (value: string | undefined, allowedPlanned = false) => {
    const allowed = allowedPlanned
      ? ['pending', 'created', 'planned', 'not_required']
      : ['pending', 'created', 'not_required'];
    return allowed.includes(value || '') ? value : 'pending';
  };

  const validateConsultationPayload = (payload: any, currentStatus?: string) => {
    const statut = payload.statut || currentStatus || 'brouillon';
    if (!payload.patient_id) return 'Patient obligatoire';
    if (Number(payload.est_annule) === 1) return null;
    if (!payload.motif || !String(payload.motif).trim()) return 'Motif obligatoire';
    if (statut === 'validee' || statut === 'cloturee') {
      if (!payload.notes || !String(payload.notes).trim()) return 'Notes cliniques obligatoires avant validation';
      if (!payload.diagnostic || !String(payload.diagnostic).trim()) return 'Diagnostic obligatoire avant validation';
      if (!payload.assessment_plan || !String(payload.assessment_plan).trim()) return 'Plan de prise en charge obligatoire avant validation';
    }
    if (statut === 'cloturee') {
      if (normalizeActionMode(payload.facture_mode) === 'pending') return 'Facturation non traitée';
      if (normalizeActionMode(payload.vente_mode) === 'pending') return 'Sortie pharmacie non traitée';
      if (normalizeActionMode(payload.rendezvous_mode, true) === 'pending') return 'Orientation de sortie non traitée';
    }
    return null;
  };

  const computeUnitsEquivalent = (medicamentId: number, quantite: number, unite: string) => {
    const medicament = db.prepare('SELECT unite_par_boite FROM medicaments WHERE id = ?').get(medicamentId) as any;
    const unitsPerBox = Number(medicament?.unite_par_boite || 1);
    return unite === 'boite' ? quantite * unitsPerBox : quantite;
  };

  const prescribedLineUnits = (line: any) =>
    computeUnitsEquivalent(Number(line.medicament_id), Number(line.quantite || 0), String(line.unite || 'unite'));

  const deliveredUnitsForLine = (prescriptionId: number, lineId: number) => {
    const row = db.prepare(`
      SELECT COALESCE(SUM(di.quantite_unites_equivalent), 0) as t
      FROM delivrance_items di
      JOIN delivrances d ON d.id = di.delivrance_id
      WHERE d.prescription_id = ? AND d.statut = 'validee'
        AND di.prescription_item_id = ?
    `).get(prescriptionId, lineId) as any;
    return Number(row?.t || 0);
  };

  /** Recalcule partiellement_delivree / delivree à partir des délivrances validées (Option B). */
  const recalcPrescriptionDeliveryStatus = (prescriptionId: number) => {
    const pr = db.prepare('SELECT * FROM prescriptions WHERE id = ?').get(prescriptionId) as any;
    if (!pr) return;
    if (pr.statut === 'brouillon' || pr.statut === 'annulee') return;

    const lines = db.prepare(`
      SELECT * FROM prescription_items
      WHERE prescription_id = ? AND COALESCE(statut_ligne, 'active') != 'annulee'
    `).all(prescriptionId) as any[];

    if (!lines.length) return;

    let anyDelivered = false;
    let allComplete = true;
    const eps = 1e-6;
    for (const line of lines) {
      const need = prescribedLineUnits(line);
      if (need <= 0) continue;
      const got = deliveredUnitsForLine(prescriptionId, line.id);
      if (got > eps) anyDelivered = true;
      if (got + eps < need) allComplete = false;
    }

    let next = pr.statut as string;
    if (pr.statut === 'validee' || pr.statut === 'partiellement_delivree' || pr.statut === 'delivree') {
      if (allComplete && anyDelivered) next = 'delivree';
      else if (anyDelivered) next = 'partiellement_delivree';
      else next = 'validee';
    }
    if (next !== pr.statut) {
      db.prepare(`UPDATE prescriptions SET statut = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?`).run(next, prescriptionId);
    }
  };

  const recalcAllPrescriptionDeliveryStatuses = () => {
    const rows = db.prepare(`
      SELECT id FROM prescriptions
      WHERE statut IN ('validee','partiellement_delivree','delivree')
    `).all() as { id: number }[];
    for (const r of rows) recalcPrescriptionDeliveryStatus(r.id);
  };

  try {
    recalcAllPrescriptionDeliveryStatuses();
  } catch (e) {
    console.warn('[INIT] recalc prescriptions delivery status', e);
  }

  const assertPrescriptionReadyForValidee = (prescriptionId: number) => {
    const rows = db.prepare(`
      SELECT * FROM prescription_items
      WHERE prescription_id = ? AND COALESCE(statut_ligne, 'active') != 'annulee'
    `).all(prescriptionId) as any[];
    if (!rows.length) return 'PRESCRIPTION_ITEMS_REQUIRED';
    for (const r of rows) {
      const med = db.prepare('SELECT id FROM medicaments WHERE id = ?').get(r.medicament_id);
      if (!med) return 'MEDICAMENT_INCONNU';
      if (Number(r.quantite) <= 0) return 'QUANTITE_INVALIDE';
    }
    return null;
  };

  const createServiceTicket = (visitId: number, serviceId: number, userId: number, sourceTicketId?: number | null, notes?: string | null) => {
    return db.prepare(`
      INSERT INTO service_tickets (visit_id, service_id, statut, source_ticket_id, notes, created_by, updated_by)
      VALUES (?, ?, 'waiting', ?, ?, ?, ?)
    `).run(visitId, serviceId, sourceTicketId || null, notes || null, userId, userId).lastInsertRowid as number;
  };

  const computeInvoicePaymentState = (factureId: number) => {
    const invoice = db.prepare('SELECT * FROM factures WHERE id = ?').get(factureId) as any;
    const paid = db.prepare('SELECT COALESCE(SUM(montant), 0) as total FROM paiements WHERE facture_id = ?').get(factureId) as any;
    const montantPaye = Number(paid.total || 0);
    const totalNet = Number(invoice?.montant_total_net || 0);
    const soldeRestant = Math.max(totalNet - montantPaye, 0);
    const statut =
      soldeRestant === 0 && totalNet > 0 ? 'payee' :
      montantPaye > 0 ? 'partiellement_payee' :
      invoice?.statut === 'annulee' ? 'annulee' :
      invoice?.statut === 'validee' || invoice?.statut === 'payee' || invoice?.statut === 'partiellement_payee'
        ? (montantPaye > 0 ? 'partiellement_payee' : 'validee')
        : invoice?.statut || 'brouillon';

    return { montantPaye, soldeRestant, statut };
  };

  const buildVisitDetail = (visitId: number) => {
    const visit = db.prepare(`
      SELECT 
        v.*,
        p.nom as patient_nom,
        p.prenom as patient_prenom,
        p.code_patient as patient_code,
        p.telephone as patient_telephone,
        p.blood_group as patient_blood_group,
        p.sexe as patient_sexe,
        p.date_naissance as patient_date_naissance,
        s.nom as current_service_nom
      FROM visites v
      JOIN patients p ON p.id = v.patient_id
      LEFT JOIN services s ON s.id = v.current_service_id
      WHERE v.id = ?
    `).get(visitId) as any;

    if (!visit) return null;

    const tickets = db.prepare(`
      SELECT 
        st.*,
        sv.nom as service_nom,
        sv.slug as service_slug,
        v.patient_id,
        p.nom as patient_nom,
        p.prenom as patient_prenom,
        p.code_patient as patient_code,
        p.telephone as patient_telephone,
        p.blood_group as patient_blood_group,
        p.sexe as patient_sexe,
        p.date_naissance as patient_date_naissance,
        v.priorite,
        v.arrival_at
      FROM service_tickets st
      JOIN services sv ON sv.id = st.service_id
      JOIN visites v ON v.id = st.visit_id
      JOIN patients p ON p.id = v.patient_id
      WHERE st.visit_id = ?
      ORDER BY st.created_at ASC
    `).all(visitId);

    const consultation = db.prepare('SELECT * FROM consultations WHERE visit_id = ? ORDER BY created_at DESC LIMIT 1').get(visitId);
    const prescription = db.prepare('SELECT * FROM prescriptions WHERE visit_id = ? ORDER BY created_at DESC LIMIT 1').get(visitId);
    const sale = db.prepare('SELECT * FROM ventes WHERE visit_id = ? ORDER BY created_at DESC LIMIT 1').get(visitId);
    const invoice = db.prepare('SELECT * FROM factures WHERE visit_id = ? ORDER BY created_at DESC LIMIT 1').get(visitId) as any;
    const payments = invoice
      ? db.prepare('SELECT * FROM paiements WHERE facture_id = ? ORDER BY date_paiement DESC').all(invoice.id)
      : [];

    return {
      ...visit,
      tickets,
      consultation,
      prescription,
      sale,
      invoice: invoice ? { ...invoice, ...computeInvoicePaymentState(invoice.id) } : null,
      payments,
    };
  };

  const recalculateInvoiceTotals = (factureId: number) => {
    const invoice = db.prepare('SELECT remise FROM factures WHERE id = ?').get(factureId) as any;
    if (!invoice) return null;
    const items = db.prepare(`
      SELECT COALESCE(SUM(montant_ligne), 0) as total
      FROM facture_items
      WHERE facture_id = ?
    `).get(factureId) as any;
    const brut = Number(items?.total || 0);
    const remise = Number(invoice.remise || 0);
    const net = Math.max(brut - remise, 0);
    db.prepare(`
      UPDATE factures
      SET montant_total_brut = ?, montant_total_net = ?, updated_at = CURRENT_TIMESTAMP
      WHERE id = ?
    `).run(brut, net, factureId);
    return { brut, net };
  };

  const createVisitInvoice = (visitId: number, patientId: number, operatorId: number): number => {
    const existing = db.prepare('SELECT id FROM factures WHERE visit_id = ?').get(visitId) as any;
    if (existing) return existing.id;

    return db.transaction(() => {
      const existingInTx = db.prepare('SELECT id FROM factures WHERE visit_id = ?').get(visitId) as any;
      if (existingInTx) return existingInTx.id;

      const fraisSetting = db.prepare("SELECT value FROM clinic_settings WHERE key = 'frais_admission'").get() as any;
      const fraisAmount = fraisSetting ? Number(fraisSetting.value) : 0;
      const codeFac = `FAC-${Date.now()}-${Math.random().toString(36).slice(2, 7).toUpperCase()}`;

      const result = db.prepare(`
        INSERT INTO factures (code_facture, patient_id, visit_id, statut, remise, montant_total_brut, montant_total_net, notes, date_facture, created_by, updated_by)
        VALUES (?, ?, ?, 'brouillon', 0, 0, 0, ?, CURRENT_TIMESTAMP, ?, ?)
      `).run(codeFac, patientId, visitId, `Facture visite #${visitId}`, operatorId, operatorId);

      const factureId = Number(result.lastInsertRowid);

      if (fraisAmount > 0) {
        db.prepare(`
          INSERT INTO facture_items (facture_id, type_ligne, description, quantite, prix_unitaire, montant_ligne)
          VALUES (?, 'manuel', 'Frais d''admission', 1, ?, ?)
        `).run(factureId, fraisAmount, fraisAmount);
        recalculateInvoiceTotals(factureId);
      }

      logAudit('factures', factureId, 'CREATE', null, { visit_id: visitId }, 'INVOICE_CREATE_FROM_VISIT', operatorId);
      return factureId;
    })();
  };

  const injectConsultationLines = (consultationId: number, operatorId: number): void => {
    const consultation = db.prepare('SELECT * FROM consultations WHERE id = ?').get(consultationId) as any;
    if (!consultation?.visit_id) return;

    db.transaction(() => {
      const visitId = consultation.visit_id;
      const existing = db.prepare('SELECT id FROM factures WHERE visit_id = ?').get(visitId) as any;
      const factureId = existing ? existing.id : createVisitInvoice(visitId, consultation.patient_id, operatorId);

      const forfaitSetting = db.prepare("SELECT value FROM clinic_settings WHERE key = 'forfait_consultation'").get() as any;
      const forfait = forfaitSetting ? Number(forfaitSetting.value) : 0;

      if (forfait > 0) {
        const forfaitExists = db.prepare(
          "SELECT id FROM facture_items WHERE facture_id = ? AND reference_type = 'consultation_forfait' AND reference_id = ?"
        ).get(factureId, consultationId);
        if (!forfaitExists) {
          db.prepare(`
            INSERT INTO facture_items (facture_id, type_ligne, reference_type, reference_id, description, quantite, prix_unitaire, montant_ligne)
            VALUES (?, 'acte', 'consultation_forfait', ?, 'Forfait consultation', 1, ?, ?)
          `).run(factureId, consultationId, forfait, forfait);
        }
      }

      const actes = db.prepare(`
        SELECT ca.*, a.nom as acte_nom
        FROM consultation_actes ca
        JOIN actes a ON a.id = ca.acte_id
        WHERE ca.consultation_id = ?
      `).all(consultationId) as any[];

      for (const acte of actes) {
        const exists = db.prepare(
          "SELECT id FROM facture_items WHERE facture_id = ? AND reference_type = 'consultation_acte' AND reference_id = ?"
        ).get(factureId, acte.id);
        if (!exists) {
          db.prepare(`
            INSERT INTO facture_items (facture_id, type_ligne, reference_type, reference_id, description, quantite, prix_unitaire, montant_ligne)
            VALUES (?, 'acte', 'consultation_acte', ?, ?, ?, ?, ?)
          `).run(factureId, acte.id, acte.acte_nom, acte.quantite, acte.prix_unitaire, acte.montant_total);
        }
      }

      recalculateInvoiceTotals(factureId);
    })();
  };

  const injectDelivranceLines = (delivranceId: number, operatorId: number): void => {
    const delivrance = db.prepare('SELECT * FROM delivrances WHERE id = ?').get(delivranceId) as any;
    if (!delivrance?.visit_id) return;

    db.transaction(() => {
      const visitId = delivrance.visit_id;
      const existing = db.prepare('SELECT id FROM factures WHERE visit_id = ?').get(visitId) as any;
      const factureId = existing ? existing.id : createVisitInvoice(visitId, delivrance.patient_id, operatorId);

      const items = db.prepare(`
        SELECT di.*, m.nom as medicament_nom, m.prix_vente_defaut
        FROM delivrance_items di
        JOIN medicaments m ON m.id = di.medicament_id
        WHERE di.delivrance_id = ?
      `).all(delivranceId) as any[];

      for (const item of items) {
        const exists = db.prepare(
          "SELECT id FROM facture_items WHERE facture_id = ? AND reference_type = 'delivrance_item' AND reference_id = ?"
        ).get(factureId, item.id);
        if (!exists) {
          const prixUnitaire = Number(item.quantite) > 0
            ? Number(item.montant_ligne) / Number(item.quantite)
            : Number(item.prix_vente_defaut || 0);
          db.prepare(`
            INSERT INTO facture_items (facture_id, type_ligne, reference_type, reference_id, description, quantite, prix_unitaire, montant_ligne)
            VALUES (?, 'medicament', 'delivrance_item', ?, ?, ?, ?, ?)
          `).run(factureId, item.id, item.medicament_nom, item.quantite, prixUnitaire, item.montant_ligne);
        }
      }

      recalculateInvoiceTotals(factureId);
    })();
  };

  const buildInvoiceDetail = (factureId: number) => {
    const invoice = db.prepare(`
      SELECT
        f.*,
        p.nom as patient_nom,
        p.prenom as patient_prenom
      FROM factures f
      JOIN patients p ON p.id = f.patient_id
      WHERE f.id = ?
    `).get(factureId) as any;

    if (!invoice) return null;

    const items = db.prepare(`
      SELECT *
      FROM facture_items
      WHERE facture_id = ?
      ORDER BY created_at ASC
    `).all(factureId);

    const payments = db.prepare(`
      SELECT
        pay.*,
        p.nom as patient_nom,
        p.prenom as patient_prenom
      FROM paiements pay
      LEFT JOIN patients p ON p.id = pay.patient_id
      WHERE pay.facture_id = ?
      ORDER BY pay.date_paiement DESC
    `).all(factureId);

    return {
      ...invoice,
      ...computeInvoicePaymentState(factureId),
      items,
      payments,
    };
  };

  const buildPrescriptionDetail = (prescriptionId: number) => {
    const prescription = db.prepare(`
      SELECT
        pr.*,
        p.nom as patient_nom,
        p.prenom as patient_prenom,
        p.code_patient as patient_code,
        p.telephone as patient_telephone,
        p.blood_group as patient_blood_group,
        u.nom || ' ' || COALESCE(u.prenom, '') as prescripteur_nom
      FROM prescriptions pr
      JOIN patients p ON p.id = pr.patient_id
      LEFT JOIN users u ON u.id = pr.prescripteur_id
      WHERE pr.id = ?
    `).get(prescriptionId) as any;

    if (!prescription) return null;

    const items = db.prepare(`
      SELECT
        pi.*,
        m.nom as medicament_nom,
        me.nom as equivalence_medicament_nom,
        (
          SELECT COALESCE(SUM(di.quantite_unites_equivalent), 0)
          FROM delivrance_items di
          JOIN delivrances d ON d.id = di.delivrance_id
          WHERE d.prescription_id = pi.prescription_id AND d.statut = 'validee' AND di.prescription_item_id = pi.id
        ) as quantite_delivree_unites
      FROM prescription_items pi
      JOIN medicaments m ON m.id = pi.medicament_id
      LEFT JOIN medicaments me ON me.id = pi.equivalence_medicament_id
      WHERE pi.prescription_id = ?
      ORDER BY pi.created_at ASC
    `).all(prescriptionId);

    return {
      ...prescription,
      items,
    };
  };

  const buildPurchaseDetail = (purchaseId: number) => {
    const purchase = db.prepare(`
      SELECT
        a.*,
        f.nom as fournisseur_nom
      FROM achats a
      LEFT JOIN fournisseurs f ON f.id = a.fournisseur_id
      WHERE a.id = ?
    `).get(purchaseId) as any;

    if (!purchase) return null;

    const items = db.prepare(`
      SELECT
        ai.*,
        m.nom as medicament_nom
      FROM achat_items ai
      JOIN medicaments m ON m.id = ai.medicament_id
      WHERE ai.achat_id = ?
      ORDER BY ai.created_at ASC
    `).all(purchaseId);

    const montantTotal = items.reduce((sum: number, item: any) => sum + Number(item.montant_ligne || 0), 0);

    return {
      ...purchase,
      items,
      montant_total: montantTotal,
      stock_applique: items.every((item: any) =>
        db.prepare(`
          SELECT COUNT(*) as count
          FROM stock_mouvements
          WHERE source_type = 'achat' AND source_id = ?
        `).get(item.id)?.count > 0
      ) ? 1 : 0,
    };
  };

  const applyPurchaseStock = (purchaseId: number, userId: number) => {
    const purchase = db.prepare('SELECT * FROM achats WHERE id = ?').get(purchaseId) as any;
    const items = db.prepare('SELECT * FROM achat_items WHERE achat_id = ? ORDER BY id ASC').all(purchaseId) as any[];
    for (const item of items) {
      const already = db.prepare(`
        SELECT COUNT(*) as count
        FROM stock_mouvements
        WHERE source_type = 'achat' AND source_id = ?
      `).get(item.id) as any;
      if (Number(already?.count || 0) > 0) continue;
      db.prepare(`
        INSERT INTO stock_mouvements (
          medicament_id, type_mouvement, quantite, unite, quantite_unites_equivalent,
          source_type, source_id, motif, motif_categorie, batch_no, date_peremption, rack_no,
          reference_document, cout_unitaire, created_by, validated_by, validated_at, date_mouvement
        )
        VALUES (?, 'entree', ?, ?, ?, 'achat', ?, ?, 'purchase', ?, ?, ?, ?, ?, ?, ?, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
      `).run(
        item.medicament_id,
        item.quantite,
        item.unite || 'boite',
        item.quantite_unites_equivalent,
        item.id,
        `Validation achat #${purchaseId}`,
        item.lot || null,
        item.date_peremption || null,
        null,
        purchase.reference_document || `ACH-${purchaseId}`,
        Number(item.prix_unitaire_achat || 0),
        userId,
        userId
      );
    }
  };

  const buildSaleDetail = (saleId: number) => {
    const sale = db.prepare(`
      SELECT
        v.*,
        p.nom as patient_nom,
        p.prenom as patient_prenom
      FROM ventes v
      JOIN patients p ON p.id = v.patient_id
      WHERE v.id = ?
    `).get(saleId) as any;

    if (!sale) return null;

    const items = db.prepare(`
      SELECT
        vi.*,
        m.nom as medicament_nom
      FROM vente_items vi
      JOIN medicaments m ON m.id = vi.medicament_id
      WHERE vi.vente_id = ?
      ORDER BY vi.created_at ASC
    `).all(saleId);

    return {
      ...sale,
      items,
      montant_total: items.reduce((sum: number, item: any) => sum + Number(item.montant_ligne || 0), 0),
    };
  };

  const buildDeliveryDetail = (deliveryId: number) => {
    const delivery = db.prepare(`
      SELECT
        d.*,
        p.nom as patient_nom,
        p.prenom as patient_prenom
      FROM delivrances d
      JOIN patients p ON p.id = d.patient_id
      WHERE d.id = ?
    `).get(deliveryId) as any;

    if (!delivery) return null;

    const items = db.prepare(`
      SELECT
        di.*,
        m.nom as medicament_nom
      FROM delivrance_items di
      JOIN medicaments m ON m.id = di.medicament_id
      WHERE di.delivrance_id = ?
      ORDER BY di.created_at ASC
    `).all(deliveryId);

    const montantTotal = items.reduce((sum: number, row: { montant_ligne?: number }) => sum + Number(row.montant_ligne || 0), 0);
    return {
      ...delivery,
      items,
      montant_total: montantTotal,
    };
  };

  const applyDeliveryStock = (deliveryId: number, userId: number) => {
    const delivery = db.prepare('SELECT * FROM delivrances WHERE id = ?').get(deliveryId) as any;
    if (!delivery || delivery.stock_applique === 1 || delivery.statut !== 'validee') return;
    const items = db.prepare('SELECT * FROM delivrance_items WHERE delivrance_id = ? ORDER BY id ASC').all(deliveryId) as any[];
    for (const item of items) {
      db.prepare(`
        INSERT INTO stock_mouvements (
          medicament_id, type_mouvement, quantite, unite, quantite_unites_equivalent,
          source_type, source_id, motif, created_by, date_mouvement
        )
        VALUES (?, 'sortie', ?, ?, ?, 'delivrance', ?, ?, ?, CURRENT_TIMESTAMP)
      `).run(
        item.medicament_id,
        item.quantite,
        item.unite || 'unite',
        item.quantite_unites_equivalent,
        item.id,
        `Validation delivrance #${deliveryId}`,
        userId
      );
    }
    db.prepare(`
      UPDATE delivrances
      SET stock_applique = 1, updated_by = ?, updated_at = CURRENT_TIMESTAMP
      WHERE id = ?
    `).run(userId, deliveryId);
    if (delivery.prescription_id) {
      try {
        recalcPrescriptionDeliveryStatus(Number(delivery.prescription_id));
      } catch {
        /* ignore */
      }
    }
  };

  const buildFlowSnapshot = () => {
    const activeVisits = db.prepare(`SELECT COUNT(*) as count FROM visites WHERE statut = 'active'`).get() as any;
    const queueRows = db.prepare(`
      SELECT sv.slug, COUNT(*) as count
      FROM service_tickets st
      JOIN services sv ON sv.id = st.service_id
      WHERE st.statut IN ('waiting','called','in_progress')
      GROUP BY sv.slug
    `).all() as any[];
    const counts = Object.fromEntries(queueRows.map((row) => [row.slug, Number(row.count || 0)]));
    return {
      active_visits: Number(activeVisits?.count || 0),
      waiting_accueil: Number(counts.accueil || 0),
      waiting_consultation: Number(counts.consultation || 0),
      waiting_pharmacie: Number(counts.pharmacie || 0),
      waiting_caisse: Number(counts.caisse || 0),
    };
  };

  app.use(express.json());

  // --- LOGS DE TRAÇABILITÉ GLOBALE ---
  app.use((req, res, next) => {
    if (req.path.startsWith('/api')) {
      console.log(`[REQ] ${req.method} ${req.path} - ${new Date().toLocaleTimeString()}`);
      if (req.method !== 'GET') console.log('[PAYLOAD]', JSON.stringify(req.body));
    }
    next();
  });

  // --- MOTEUR D'IMPORTATION MASSIVE (CSV-PARSER) ---
  app.post('/api/import/all', async (req, res) => {
    const logs: string[] = [];
    let hasError = false;
    logs.push(`[${new Date().toISOString()}] INITIALISATION DE L'IMPORTATION MASSIVE 2026...`);

    const readCSV = (fileName: string): Promise<any[]> => {
      const filePath = path.join(__dirname, 'imports', fileName);
      return new Promise((resolve) => {
        const results: any[] = [];
        if (!fs.existsSync(filePath)) {
          logs.push(`[WARN] Fichier absent : ${fileName} (Vérifiez le dossier /imports)`);
          return resolve([]);
        }
        const stats = fs.statSync(filePath);
        logs.push(`[INFO] Lecture de ${fileName} (${stats.size} bytes)...`);

        // Utilisation de mapHeaders pour nettoyer les espaces et le BOM (Byte Order Mark)
        fs.createReadStream(filePath)
          .pipe(csv({ 
            separator: ',',
            mapHeaders: ({ header }) => header.trim().replace(/^\ufeff/, '')
          }))
          .on('data', (data) => {
            if (results.length === 0) {
              logs.push(`[DEBUG] Colonnes détectées (${fileName}): ${Object.keys(data).join('|')}`);
            }
            if (Object.values(data).some(val => val !== '')) {
              results.push(data);
            }
          })
          .on('end', () => {
            logs.push(`[DEBUG] ${fileName} : ${results.length} lignes chargées avec succès.`);
            resolve(results);
          })
          .on('error', (err) => {
            logs.push(`[ERROR] Échec lecture ${fileName}: ${err.message}`);
            resolve([]);
          });
      });
    };

    try {
      if (req.body.reset) {
        logs.push(`[RESET] Nettoyage de la base de données...`);
        try {
          db.transaction(() => {
            // Désactiver temporairement les clés étrangères pour un nettoyage propre
            db.exec('PRAGMA foreign_keys = OFF');
            db.exec('DELETE FROM stock_mouvements');
            db.exec('DELETE FROM vente_items');
            db.exec('DELETE FROM ventes');
            db.exec('DELETE FROM achat_items');
            db.exec('DELETE FROM achats');
            db.exec('DELETE FROM consultation_actes');
            db.exec('DELETE FROM consultations');
            db.exec('DELETE FROM actes');
            db.exec('DELETE FROM medicaments');
            db.exec('DELETE FROM patients WHERE nom != \'SYS\'');
            db.exec('DELETE FROM notifications');
            db.exec('DELETE FROM audit_logs');
            db.exec('PRAGMA foreign_keys = ON');
          })();
          logs.push(`[OK] Base de données réinitialisée.`);
        } catch (resetErr: any) {
          logs.push(`[WARN] Erreur lors du reset: ${resetErr.message}`);
        }
      }

      // Patient Système
      let pid: any;
      try {
        const exPat = db.prepare('SELECT id FROM patients WHERE nom = \'SYS\'').get() as any;
        if (exPat) pid = exPat.id;
        else {
          const res = db.prepare('INSERT INTO patients (nom, code_patient) VALUES (\'SYS\', \'SYSTEM\')').run();
          pid = res.lastInsertRowid;
        }
      } catch (patErr: any) {
        logs.push(`[ERROR] Impossible de créer/trouver le patient SYS: ${patErr.message}`);
        throw patErr;
      }

      // 1. MEDICAMENTS
      logs.push(`[STEP 1] Importation médicaments...`);
      const achatsData = await readCSV('achat_medicament_detail.csv');
      let medCount = 0;
      
      try {
        db.transaction(() => {
          for (const row of achatsData) {
            const nom = (row['medicament'] || '').trim();
            if (!nom) continue;

            const existing = db.prepare('SELECT id FROM medicaments WHERE nom = ?').get(nom) as any;
            const pAchat = parseFloat((row['prix_unitaire_labo'] || '0').toString().replace(/\s/g, '').replace(',', '.')) || 0;
            const qte = parseFloat((row['quantite_achetee'] || '0').toString().replace(/\s/g, '').replace(',', '.')) || 0;
            const dateA = parseFrenchDate(row['date'] || '');

            let mid;
            if (!existing) {
              mid = db.prepare(`
                INSERT INTO medicaments (nom, forme, dosage, prix_achat_reference, prix_labo, description, actif) 
                VALUES (?, ?, ?, ?, ?, ?, 1)
              `).run(nom, row['forme'] || '', row['posologie'] || '', pAchat, pAchat, row['designation_labo'] || '').lastInsertRowid;
              medCount++;
            } else {
              mid = existing.id;
              if (pAchat > 0) db.prepare('UPDATE medicaments SET prix_labo = ? WHERE id = ?').run(pAchat, mid);
            }

            if (mid && qte > 0) {
              db.prepare(`
                INSERT INTO stock_mouvements (medicament_id, type_mouvement, quantite, source_type, motif, date_mouvement) 
                VALUES (?, 'entree', ?, 'IMPORT', 'ACHAT_INITIAL', ?)
              `).run(mid, qte, dateA);
            }
          }
        })();
        logs.push(`[OK] ${medCount} médicaments créés.`);
      } catch (err: any) {
        hasError = true;
        logs.push(`[ERROR] Erreur lors de l'import des médicaments: ${err.message}`);
      }

      // 2. ACTES
      logs.push(`[STEP 2] Importation Actes médicaux...`);
      let acteRecordCount = 0;
      const acte40 = await readCSV('acte_40_detail.csv');
      const acte60 = await readCSV('acte_60_detail.csv');
      
      const processBatch = (data: any[]) => {
        if (data.length === 0) return;
        db.transaction(() => {
          for (const row of data) {
            const nom = (row['type_acte'] || '').trim();
            if (!nom) continue;
            
            const prix = parseFloat((row['prix_unitaire'] || '0').toString().replace(/\s/g, '').replace(',', '.')) || 0;
            const montant = parseFloat((row['montant_ligne'] || '0').toString().replace(/\s/g, '').replace(',', '.')) || 0;
            const dateC = parseFrenchDate(row['date'] || '');

            db.prepare('INSERT OR IGNORE INTO actes (nom, prix_base, actif) VALUES (?, ?, 1)').run(nom, prix);
            const acte = db.prepare('SELECT id FROM actes WHERE nom = ?').get(nom) as any;
            
            if (acte) {
              const cid = db.prepare('INSERT INTO consultations (patient_id, date_consultation, statut) VALUES (?, ?, \'cloturee\')').run(pid, dateC).lastInsertRowid;
              db.prepare('INSERT INTO consultation_actes (consultation_id, acte_id, prix_unitaire, montant_total) VALUES (?, ?, ?, ?)').run(cid, acte.id, prix, montant || prix);
              acteRecordCount++;
            }
          }
        })();
      };
      
      try {
        processBatch(acte40);
        processBatch(acte60);
        logs.push(`[OK] ${acteRecordCount} actes médicalisés.`);
      } catch (err: any) {
        hasError = true;
        logs.push(`[ERROR] Erreur lors de l'import des actes: ${err.message}`);
      }

      // 3. VENTES
      logs.push(`[STEP 3] Importation Ventes...`);
      const ventesData = await readCSV('vente_medicament_detail.csv');
      let vCount = 0;
      
      try {
        db.transaction(() => {
          for (const row of ventesData) {
            const medNom = (row['medicament'] || '').trim();
            if (!medNom) continue;

            const qv = parseFloat((row['quantite_vendue_journaliere'] || '0').toString().replace(/\s/g, '').replace(',', '.')) || 0;
            if (qv <= 0) continue;

            const pu = parseFloat((row['prix_unitaire_cmmi'] || '0').toString().replace(/\s/g, '').replace(',', '.')) || 0;
            const total = parseFloat((row['montant_vendu_journaliere'] || '0').toString().replace(/\s/g, '').replace(',', '.')) || 0;
            const reste = parseFloat((row['reste_medicament_en_vente'] || '0').toString().replace(/\s/g, '').replace(',', '.')) || 0;
            const dateV = parseFrenchDate(row['date'] || '');

            let med = db.prepare('SELECT id FROM medicaments WHERE nom = ?').get(medNom) as any;
            if (!med) {
               const res = db.prepare('INSERT INTO medicaments (nom, actif) VALUES (?, 1)').run(medNom);
               med = { id: res.lastInsertRowid };
            }

            const vid = db.prepare('INSERT INTO ventes (patient_id, statut, date_vente) VALUES (?, \'validee\', ?)').run(pid, dateV).lastInsertRowid;
            db.prepare(`
              INSERT INTO vente_items (vente_id, medicament_id, quantite, prix_unitaire, montant_ligne, reste_en_vente) 
              VALUES (?, ?, ?, ?, ?, ?)
            `).run(vid, med.id, qv, pu, total || (qv * pu), reste);
            
            db.prepare(`
              INSERT INTO stock_mouvements (medicament_id, type_mouvement, quantite, source_type, source_id, date_mouvement) 
              VALUES (?, 'sortie', ?, 'vente', ?, ?)
            `).run(med.id, qv, vid, dateV);
            
            vCount++;
          }
        })();
        logs.push(`[OK] ${vCount} lignes de vente importées.`);
      } catch (err: any) {
        hasError = true;
        logs.push(`[ERROR] Erreur lors de l'import des ventes: ${err.message}`);
      }

      logs.push(`[${hasError ? 'WARN' : 'SUCCESS'}] SYNCHRONISATION TOTALE 2026 TERMINÉE.`);
      res.json({ success: !hasError, logs });

    } catch (err: any) {
      console.error('[IMPORT_ERROR]:', err);
      logs.push(`[FATAL] Erreur critique système: ${err.message}`);
      res.status(500).json({ success: false, logs, error: err.message });
    }
  });

  app.get('/api/ventes/historique', (req, res) => {
    try {
      const list = db.prepare(`
        SELECT vi.*, v.date_vente, v.statut, m.nom as medicament_nom, p.nom as patient_nom, p.prenom as patient_prenom
        FROM vente_items vi
        JOIN ventes v ON vi.vente_id = v.id
        JOIN medicaments m ON vi.medicament_id = m.id
        JOIN patients p ON v.patient_id = p.id
        ORDER BY v.date_vente DESC
        LIMIT 500
      `).all();
      res.json(list);
    } catch (e) {
      console.error(e);
      res.status(500).json({ error: 'DB_ERROR' });
    }
  });

  // ── PHARMACIE: ventes par jour ──────────────────────────────
  app.get('/api/pharmacie/ventes-jour', (req, res) => {
    try {
      const operator = requireRoles(req, res, ['admin', 'pharmacien', 'superviseur', 'medecin']);
      if (!operator) return;
      const { date } = req.query as { date?: string };
      if (date && !/^\d{4}-\d{2}-\d{2}$/.test(date)) {
        return res.status(400).json({ error: 'Format date invalide (YYYY-MM-DD)' });
      }
      if (!date) {
        // Liste des dates ayant des ventes (non annulées)
        const rows = db.prepare(`
          SELECT DISTINCT date(v.date_vente) as sale_date
          FROM ventes v
          WHERE v.statut != 'annulee'
          ORDER BY sale_date DESC
        `).all() as { sale_date: string }[];
        return res.json(rows.map(r => r.sale_date));
      }
      // Médicaments vendus ce jour, groupés par médicament
      const rows = db.prepare(`
        SELECT
          m.nom,
          COALESCE(m.forme, '') as forme,
          COALESCE(m.dosage, '') as posologie,
          COALESCE(m.presentation, m.unite_detail, '') as unite,
          COALESCE(m.prix_labo, m.prix_achat_reference, 0) as prix_labo,
          COALESCE(m.prix_vente_defaut, 0) as prix_cmmi,
          COALESCE((SELECT SUM(CASE WHEN sm.type_mouvement = 'entree' THEN sm.quantite_unites_equivalent ELSE -sm.quantite_unites_equivalent END) FROM stock_mouvements sm WHERE sm.medicament_id = m.id), 0) as restant,
          SUM(vi.quantite) as qte_vendu,
          SUM(vi.quantite * vi.prix_unitaire) as montant
        FROM vente_items vi
        JOIN ventes v ON vi.vente_id = v.id
        JOIN medicaments m ON vi.medicament_id = m.id
        WHERE date(v.date_vente) = ? AND v.statut != 'annulee'
        GROUP BY m.id
        ORDER BY m.nom
      `).all(date) as any[];
      const result = rows.map(r => ({
        nom: r.nom,
        forme: r.forme,
        posologie: r.posologie,
        unite: r.unite,
        stock_init: Number(r.restant) + Number(r.qte_vendu),
        sortie: Number(r.qte_vendu),
        restant: Number(r.restant),
        qte_vendu: Number(r.qte_vendu),
        prix_labo: Number(r.prix_labo),
        prix_cmmi: Number(r.prix_cmmi),
        montant: Number(r.montant),
      }));
      res.json(result);
    } catch (e) {
      console.error(e);
      res.status(500).json({ error: 'DB_ERROR' });
    }
  });

  // ── PHARMACIE: historique ventes d'un médicament ────────────
  app.get('/api/pharmacie/ventes-medicament', (req, res) => {
    try {
      const operator = requireRoles(req, res, ['admin', 'pharmacien', 'superviseur', 'medecin']);
      if (!operator) return;
      const { nom } = req.query as { nom?: string };
      if (!nom || !nom.trim()) return res.status(400).json({ error: 'Paramètre nom requis' });
      const rows = db.prepare(`
        SELECT
          date(v.date_vente) as date,
          SUM(vi.quantite) as qte_vendu,
          SUM(vi.quantite * vi.prix_unitaire) as montant
        FROM vente_items vi
        JOIN ventes v ON vi.vente_id = v.id
        JOIN medicaments m ON vi.medicament_id = m.id
        WHERE m.nom = ? AND v.statut != 'annulee'
        GROUP BY date(v.date_vente)
        ORDER BY date
      `).all(nom) as any[];
      res.json(rows.map(r => ({
        date: r.date,
        qte_vendu: Number(r.qte_vendu),
        montant: Number(r.montant),
      })));
    } catch (e) {
      console.error(e);
      res.status(500).json({ error: 'DB_ERROR' });
    }
  });

  app.get('/api/audit', (req, res) => {
    try {
      const logs = db.prepare('SELECT * FROM audit_logs ORDER BY performed_at DESC LIMIT 100').all();
      res.json(logs);
    } catch (e) { res.json([]); }
  });

  app.get('/api/notifications/stats', (req, res) => {
    try {
      const total = (db.prepare('SELECT COUNT(*) as n FROM notifications').get() as { n: number }).n;
      const unread = (db.prepare('SELECT COUNT(*) as n FROM notifications WHERE lu = 0').get() as { n: number }).n;
      const unreadCritical = (
        db
          .prepare(
            `SELECT COUNT(*) as n FROM notifications
             WHERE lu = 0 AND COALESCE(severite, 'info') = 'critical'`
          )
          .get() as { n: number }
      ).n;
      res.json({ total, unread, unreadCritical });
    } catch (e) {
      res.status(500).json({ error: 'DB_ERROR' });
    }
  });

  app.get('/api/notifications', (req, res) => {
    try {
      const filter = String(req.query.filter || 'all') === 'unread' ? 'unread' : 'all';
      const limit = Math.min(200, Math.max(5, parseInt(String(req.query.limit || '100'), 10) || 100));
      const list =
        filter === 'unread'
          ? (db
              .prepare(
                `SELECT * FROM notifications WHERE lu = 0
                 ORDER BY
                   CASE COALESCE(severite, 'info') WHEN 'critical' THEN 0 WHEN 'warning' THEN 1 ELSE 2 END,
                   datetime(created_at) DESC
                 LIMIT ?`
              )
              .all(limit) as any[])
          : (db
              .prepare(
                `SELECT * FROM notifications
                 ORDER BY lu ASC,
                   CASE COALESCE(severite, 'info') WHEN 'critical' THEN 0 WHEN 'warning' THEN 1 ELSE 2 END,
                   datetime(created_at) DESC
                 LIMIT ?`
              )
              .all(limit) as any[]);
      res.json(list.map((item: any) => ({ ...item, read: item.lu })));
    } catch (e) {
      res.json([]);
    }
  });

  app.put('/api/notifications/:id/read', (req, res) => {
    try {
      db.prepare(`UPDATE notifications SET lu = 1, read_at = datetime('now') WHERE id = ?`).run(req.params.id);
      res.json({ success: true });
    } catch (e) {
      res.status(500).json({ error: 'DB_ERROR' });
    }
  });

  app.put('/api/notifications/read-all', (req, res) => {
    try {
      db.prepare(`UPDATE notifications SET lu = 1, read_at = datetime('now') WHERE lu = 0`).run();
      res.json({ success: true });
    } catch (e) {
      res.status(500).json({ error: 'DB_ERROR' });
    }
  });

  // --- API ROUTES ---

  app.get('/api/users', (req, res) => {
    try {
      const list = db.prepare(`
        SELECT
          id, nom, prenom, display_name, initiales, titre_affiche, username, telephone, email,
          role, statut, services_autorises, is_operator, specialite, matricule, signature_label,
          badge_color, can_validate_consultation, can_close_visit, can_edit_validated_invoice,
          can_adjust_stock, can_edit_sale_price, can_access_reports, can_manage_users,
          is_privileged, actif, last_login_at, created_at, updated_at
        FROM users
        ORDER BY actif DESC, nom ASC
      `).all();
      res.json(list);
    } catch (e) {
      res.status(500).json({ error: 'DB_ERROR' });
    }
  });

  app.post('/api/users', (req, res) => {
    const operator = requireRoles(req, res, ['admin', 'superviseur']);
    if (!operator) return;
    try {
      const {
        nom, prenom, display_name, initiales, titre_affiche, username, telephone, email,
        role, statut, services_autorises, is_operator, specialite, matricule, signature_label,
        badge_color, can_validate_consultation, can_close_visit, can_edit_validated_invoice,
        can_adjust_stock, can_edit_sale_price, can_access_reports, can_manage_users,
        is_privileged, actif, password_temp,
      } = req.body;
      const normalizedStatut = statut || (actif === 0 ? 'archive' : 'actif');
      const normalizedActif = normalizedStatut === 'actif' && actif !== 0 ? 1 : 0;
      const pwHash = hashUserPassword(password_temp);
      const result = db.prepare(`
        INSERT INTO users (
          nom, prenom, display_name, initiales, titre_affiche, username, telephone, email,
          role, statut, services_autorises, is_operator, specialite, matricule, signature_label,
          badge_color, can_validate_consultation, can_close_visit, can_edit_validated_invoice,
          can_adjust_stock, can_edit_sale_price, can_access_reports, can_manage_users,
          is_privileged, actif, password_hash
        )
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `).run(
        nom, prenom || null, display_name || null, initiales || null, titre_affiche || null,
        username || null, telephone || null, email || null, role || 'secretaire', normalizedStatut,
        services_autorises || null, toBit(is_operator), specialite || null, matricule || null,
        signature_label || null, badge_color || null, toBit(can_validate_consultation),
        toBit(can_close_visit), toBit(can_edit_validated_invoice), toBit(can_adjust_stock),
        toBit(can_edit_sale_price), toBit(can_access_reports), toBit(can_manage_users),
        toBit(is_privileged), normalizedActif, pwHash
      );
      logAudit('users', Number(result.lastInsertRowid), 'CREATE', null, req.body, 'USER_CREATE', operator.id);
      notify('user', `Nouvel utilisateur créé: ${nom}`, 'users', Number(result.lastInsertRowid), operator.id);
      res.json({ id: result.lastInsertRowid });
    } catch (e: any) {
      res.status(500).json({ error: e.message });
    }
  });

  app.put('/api/users/:id', (req, res) => {
    const operator = requireRoles(req, res, ['admin', 'superviseur']);
    if (!operator) return;
    try {
      const old = db.prepare('SELECT * FROM users WHERE id = ?').get(req.params.id);
      const {
        nom, prenom, display_name, initiales, titre_affiche, username, telephone, email,
        role, statut, services_autorises, is_operator, specialite, matricule, signature_label,
        badge_color, can_validate_consultation, can_close_visit, can_edit_validated_invoice,
        can_adjust_stock, can_edit_sale_price, can_access_reports, can_manage_users,
        is_privileged, actif, password_temp,
      } = req.body;
      const normalizedStatut = statut || (actif === 0 ? 'archive' : 'actif');
      const normalizedActif = normalizedStatut === 'actif' && actif !== 0 ? 1 : 0;
      const newPw = hashUserPassword(password_temp);
      const passwordSql = newPw ? ', password_hash = ?' : '';
      const values: any[] = [
        nom, prenom || null, display_name || null, initiales || null, titre_affiche || null,
        username || null, telephone || null, email || null, role, normalizedStatut,
        services_autorises || null, toBit(is_operator), specialite || null, matricule || null,
        signature_label || null, badge_color || null, toBit(can_validate_consultation),
        toBit(can_close_visit), toBit(can_edit_validated_invoice), toBit(can_adjust_stock),
        toBit(can_edit_sale_price), toBit(can_access_reports), toBit(can_manage_users),
        toBit(is_privileged), normalizedActif,
      ];
      if (newPw) values.push(newPw);
      values.push(req.params.id);
      db.prepare(`
        UPDATE users
        SET
          nom = ?, prenom = ?, display_name = ?, initiales = ?, titre_affiche = ?,
          username = ?, telephone = ?, email = ?, role = ?, statut = ?, services_autorises = ?,
          is_operator = ?, specialite = ?, matricule = ?, signature_label = ?, badge_color = ?,
          can_validate_consultation = ?, can_close_visit = ?, can_edit_validated_invoice = ?,
          can_adjust_stock = ?, can_edit_sale_price = ?, can_access_reports = ?, can_manage_users = ?,
          is_privileged = ?, actif = ?, updated_at = CURRENT_TIMESTAMP${passwordSql}
        WHERE id = ?
      `).run(...values);
      logAudit('users', Number(req.params.id), 'UPDATE', old, req.body, 'USER_UPDATE', operator.id);
      res.json({ success: true });
    } catch (e: any) {
      res.status(500).json({ error: e.message });
    }
  });

  app.delete('/api/users/:id', (req, res) => {
    const operator = requireRoles(req, res, ['admin', 'superviseur']);
    if (!operator) return;
    try {
      const id = Number(req.params.id);
      if (!Number.isFinite(id) || id < 1) {
        return res.status(400).json({ error: 'INVALID_ID' });
      }
      if (id === Number(operator.id)) {
        return res.status(400).json({ error: 'SELF_DEACTIVATE_DENIED' });
      }
      const target = db.prepare('SELECT * FROM users WHERE id = ?').get(id) as any;
      if (!target) {
        return res.status(404).json({ error: 'NOT_FOUND' });
      }
      db.prepare(
        `UPDATE users SET actif = 0, statut = 'archive', updated_at = CURRENT_TIMESTAMP WHERE id = ?`
      ).run(id);
      logAudit('users', id, 'SOFT_DELETE', target, { actif: 0, statut: 'archive' }, 'USER_DEACTIVATE', operator.id);
      notify('user', `Utilisateur desactive (archive): ${target.nom}`, 'users', id, operator.id);
      res.json({ success: true });
    } catch (e: any) {
      res.status(500).json({ error: e.message });
    }
  });

  const CLINIC_SETTING_KEYS = new Set([
    'clinic_name',
    'clinic_subtitle',
    'currency_code',
    'currency_label',
    'contact_phone',
    'contact_email',
    'timezone',
    'frais_admission',
    'forfait_consultation',
  ]);
  const defaultClinicSettingsMap: Record<string, string> = {
    clinic_name: 'Gestion Clinic',
    clinic_subtitle: 'Pilotage des parcours patients',
    currency_code: 'MGA',
    currency_label: 'Ar',
    contact_phone: '',
    contact_email: '',
    timezone: 'Indian/Antananarivo',
    frais_admission: '0',
    forfait_consultation: '0',
  };

  app.get('/api/settings', (req, res) => {
    try {
      const rows = db.prepare('SELECT key, value FROM clinic_settings').all() as { key: string; value: string }[];
      const out: Record<string, string> = { ...defaultClinicSettingsMap };
      for (const r of rows) {
        if (CLINIC_SETTING_KEYS.has(r.key)) out[r.key] = r.value;
      }
      res.json(out);
    } catch (e) {
      res.status(500).json({ error: 'DB_ERROR' });
    }
  });

  app.put('/api/settings', (req, res) => {
    const operator = requireRoles(req, res, ['admin', 'superviseur']);
    if (!operator) return;
    try {
      const body = (req.body || {}) as Record<string, unknown>;
      if (Object.keys(body).length === 0) {
        res.json({ success: true });
        return;
      }
      const tx = db.transaction(() => {
        for (const k of Object.keys(body)) {
          if (!CLINIC_SETTING_KEYS.has(k)) continue;
          const v = String(body[k] ?? '');
          if (v.length > 2000) throw new Error('VALEUR_TROP_LONGUE');
          db.prepare(
            `INSERT INTO clinic_settings (key, value, updated_at) VALUES (?, ?, CURRENT_TIMESTAMP)
             ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = CURRENT_TIMESTAMP`
          ).run(k, v);
        }
      });
      tx();
      logAudit('clinic_settings', 0, 'BULK_UPSERT', null, body, 'SETTINGS_UPDATE', operator.id);
      res.json({ success: true });
    } catch (e: any) {
      res.status(500).json({ error: e.message || 'DB_ERROR' });
    }
  });

  app.get('/api/services', (req, res) => {
    const all = String(req.query.all || req.query.include_inactive || '') === '1' || String(req.query.include_inactive) === 'true';
    const services = all
      ? db.prepare('SELECT * FROM services ORDER BY ordre ASC, nom ASC').all()
      : db.prepare('SELECT * FROM services WHERE actif = 1 ORDER BY ordre ASC, nom ASC').all();
    res.json(services);
  });

  app.post('/api/services', (req, res) => {
    const operator = requireRoles(req, res, ['admin', 'superviseur']);
    if (!operator) return;
    try {
      const { code_service, nom, slug, ordre, actif } = req.body;
      const result = db.prepare(`
        INSERT INTO services (code_service, nom, slug, ordre, actif, created_by, updated_by)
        VALUES (?, ?, ?, ?, ?, ?, ?)
      `).run(code_service || null, nom, slug, ordre || 0, actif === 0 ? 0 : 1, operator.id, operator.id);
      logAudit('services', Number(result.lastInsertRowid), 'CREATE', null, req.body, 'SERVICE_CREATE', operator.id);
      res.json({ id: result.lastInsertRowid });
    } catch (e: any) {
      res.status(500).json({ error: e.message });
    }
  });

  app.put('/api/services/:id', (req, res) => {
    const operator = requireRoles(req, res, ['admin', 'superviseur']);
    if (!operator) return;
    try {
      const old = db.prepare('SELECT * FROM services WHERE id = ?').get(req.params.id);
      const { code_service, nom, slug, ordre, actif } = req.body;
      db.prepare(`
        UPDATE services
        SET code_service = ?, nom = ?, slug = ?, ordre = ?, actif = ?, updated_by = ?, updated_at = CURRENT_TIMESTAMP
        WHERE id = ?
      `).run(code_service || null, nom, slug, ordre || 0, actif === 0 ? 0 : 1, operator.id, req.params.id);
      logAudit('services', Number(req.params.id), 'UPDATE', old, req.body, 'SERVICE_UPDATE', operator.id);
      res.json({ success: true });
    } catch (e: any) {
      res.status(500).json({ error: e.message });
    }
  });

  app.get('/api/appointments', (req, res) => {
    try {
      const status = req.query.status ? String(req.query.status) : null;
      const dateFrom = req.query.date_from ? String(req.query.date_from) : null;
      const dateTo = req.query.date_to ? String(req.query.date_to) : null;
      const medecinId = req.query.medecin_id ? Number(req.query.medecin_id) : null;
      const serviceId = req.query.service_id ? Number(req.query.service_id) : null;
      const patientId = req.query.patient_id ? Number(req.query.patient_id) : null;
      const prioriteQ = req.query.priorite ? String(req.query.priorite) : null;
      const q = String(req.query.q || '')
        .trim()
        .toLowerCase();
      let sql = `
        SELECT
          rdv.*,
          p.nom as patient_nom,
          p.prenom as patient_prenom,
          p.code_patient as patient_code,
          p.telephone as patient_telephone,
          p.blood_group as patient_blood_group,
          p.sexe as patient_sexe,
          p.date_naissance as patient_date_naissance,
          s.nom as service_nom,
          u.nom || ' ' || COALESCE(u.prenom, '') as medecin_nom,
          (SELECT v.id FROM visites v WHERE v.appointment_id = rdv.id ORDER BY v.id DESC LIMIT 1) as visit_id
        FROM rendez_vous rdv
        JOIN patients p ON p.id = rdv.patient_id
        LEFT JOIN services s ON s.id = rdv.service_id
        LEFT JOIN users u ON u.id = rdv.medecin_id
      `;
      const params: any[] = [];
      const where: string[] = [];
      if (status) {
        where.push('rdv.statut = ?');
        params.push(status);
      }
      if (dateFrom) {
        where.push('date(rdv.planned_at) >= date(?)');
        params.push(dateFrom);
      }
      if (dateTo) {
        where.push('date(rdv.planned_at) <= date(?)');
        params.push(dateTo);
      }
      if (medecinId) {
        where.push('rdv.medecin_id = ?');
        params.push(medecinId);
      }
      if (serviceId) {
        where.push('rdv.service_id = ?');
        params.push(serviceId);
      }
      if (patientId) {
        where.push('rdv.patient_id = ?');
        params.push(patientId);
      }
      if (prioriteQ && ['routine', 'urgente', 'critique'].includes(prioriteQ)) {
        where.push('rdv.priorite = ?');
        params.push(prioriteQ);
      }
      if (q) {
        where.push(
          '(LOWER(COALESCE(rdv.code_rdv, \'\')) LIKE ? OR LOWER(COALESCE(rdv.motif, \'\')) LIKE ? OR LOWER(COALESCE(rdv.notes, \'\')) LIKE ? OR LOWER(COALESCE(rdv.salle, \'\')) LIKE ? OR LOWER(COALESCE(p.nom, \'\')) LIKE ? OR LOWER(COALESCE(p.prenom, \'\')) LIKE ? OR LOWER(COALESCE(p.code_patient, \'\')) LIKE ? OR LOWER(COALESCE(p.telephone, \'\')) LIKE ? OR CAST(rdv.id AS TEXT) LIKE ? OR LOWER(COALESCE(s.nom, \'\')) LIKE ? OR LOWER(COALESCE(u.nom, \'\')) LIKE ? OR LOWER(COALESCE(u.prenom, \'\')) LIKE ?)'
        );
        const like = `%${q}%`;
        params.push(like, like, like, like, like, like, like, like, like, like, like, like);
      }
      if (where.length) sql += ` WHERE ${where.join(' AND ')} `;
      sql += ' ORDER BY rdv.planned_at ASC LIMIT 2000';
      res.json(db.prepare(sql).all(...params));
    } catch (e: any) {
      res.status(500).json({ error: e.message });
    }
  });

  app.post('/api/appointments', (req, res) => {
    const operator = requireRoles(req, res, ['secretaire']);
    if (!operator) return;
    try {
      const { patient_id, service_id, medecin_id, priorite, motif, notes, planned_at, statut, duree_minutes, salle } = req.body;
      const dur = Math.max(5, Math.min(480, Number(duree_minutes) || 15));
      const salleF = salle != null && String(salle).trim() !== '' ? String(salle).trim() : null;
      const result = db.prepare(`
        INSERT INTO rendez_vous (code_rdv, patient_id, service_id, medecin_id, priorite, motif, notes, duree_minutes, salle, planned_at, statut, created_by, updated_by)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `).run(
        `RDV-${Date.now()}`,
        patient_id,
        service_id || null,
        medecin_id || null,
        priorite || 'routine',
        motif || null,
        notes || null,
        dur,
        salleF,
        planned_at,
        statut || 'planifie',
        operator.id,
        operator.id
      );
      logAudit('rendez_vous', Number(result.lastInsertRowid), 'CREATE', null, req.body, 'APPOINTMENT_CREATE', operator.id);
      res.json({ id: result.lastInsertRowid });
    } catch (e: any) {
      res.status(500).json({ error: e.message });
    }
  });

  app.put('/api/appointments/:id', (req, res) => {
    const operator = requireRoles(req, res, ['secretaire']);
    if (!operator) return;
    try {
      const old = db.prepare('SELECT * FROM rendez_vous WHERE id = ?').get(req.params.id);
      const { patient_id, service_id, medecin_id, priorite, motif, notes, planned_at, statut, duree_minutes, salle } = req.body;
      const dur = Math.max(5, Math.min(480, Number(duree_minutes) || 15));
      const salleF = salle != null && String(salle).trim() !== '' ? String(salle).trim() : null;
      db.prepare(`
        UPDATE rendez_vous
        SET patient_id = ?, service_id = ?, medecin_id = ?, priorite = ?, motif = ?, notes = ?,
            duree_minutes = ?, salle = ?, planned_at = ?, statut = ?, updated_by = ?, updated_at = CURRENT_TIMESTAMP
        WHERE id = ?
      `).run(
        patient_id,
        service_id || null,
        medecin_id || null,
        priorite || 'routine',
        motif || null,
        notes || null,
        dur,
        salleF,
        planned_at,
        statut,
        operator.id,
        req.params.id
      );
      logAudit('rendez_vous', Number(req.params.id), 'UPDATE', old, req.body, 'APPOINTMENT_UPDATE', operator.id);
      res.json({ success: true });
    } catch (e: any) {
      res.status(500).json({ error: e.message });
    }
  });

  app.post('/api/appointments/:id/check-in', (req, res) => {
    const operator = requireRoles(req, res, ['secretaire']);
    if (!operator) return;
    try {
      const appointment = db.prepare('SELECT * FROM rendez_vous WHERE id = ?').get(req.params.id) as any;
      if (!appointment) return res.status(404).json({ error: 'NOT_FOUND' });

      const existingVisit = db.prepare('SELECT id FROM visites WHERE appointment_id = ? AND statut = \'active\'').get(req.params.id) as any;
      if (existingVisit) return res.json({ id: existingVisit.id, reused: true });

      const accueil = getServiceBySlug('accueil');
      const visitId = db.prepare(`
        INSERT INTO visites (code_visite, patient_id, appointment_id, mode_entree, priorite, current_service_id, statut, notes, created_by, updated_by)
        VALUES (?, ?, ?, 'rdv', ?, ?, 'active', ?, ?, ?)
      `).run(`VIS-${Date.now()}`, appointment.patient_id, req.params.id, appointment.priorite || 'routine', accueil?.id || appointment.service_id || null, appointment.notes || null, operator.id, operator.id).lastInsertRowid as number;

      createServiceTicket(visitId, accueil?.id || appointment.service_id, operator.id, null, 'Check-in accueil');
      db.prepare('UPDATE rendez_vous SET statut = \'converti\', updated_by = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?').run(operator.id, req.params.id);
      notify('visit', `Arrivée patient enregistrée pour rendez-vous #${appointment.id}`, 'visites', visitId, operator.id);
      logAudit('visites', visitId, 'CREATE', null, { appointment_id: req.params.id }, 'APPOINTMENT_CHECKIN', operator.id);
      res.json(buildVisitDetail(visitId));
    } catch (e: any) {
      res.status(500).json({ error: e.message });
    }
  });

  app.get('/api/visits', (req, res) => {
    try {
      const status = req.query.status ? String(req.query.status) : 'active';
      const list = db.prepare(`
        SELECT
          v.*,
          p.nom as patient_nom,
          p.prenom as patient_prenom,
          p.code_patient as patient_code,
          p.telephone as patient_telephone,
          p.blood_group as patient_blood_group,
          p.sexe as patient_sexe,
          p.date_naissance as patient_date_naissance,
          s.nom as current_service_nom
        FROM visites v
        JOIN patients p ON p.id = v.patient_id
        LEFT JOIN services s ON s.id = v.current_service_id
        WHERE (? = 'all' OR v.statut = ?)
        ORDER BY v.arrival_at DESC
      `).all(status, status);
      res.json(list);
    } catch (e: any) {
      res.status(500).json({ error: e.message });
    }
  });

  app.post('/api/visits', (req, res) => {
    const operator = requireRoles(req, res, ['secretaire']);
    if (!operator) return;
    try {
      const { patient_id, mode_entree, priorite, notes } = req.body;
      const accueil = getServiceBySlug('accueil');
      const result = db.prepare(`
        INSERT INTO visites (code_visite, patient_id, mode_entree, priorite, current_service_id, statut, notes, created_by, updated_by)
        VALUES (?, ?, ?, ?, ?, 'active', ?, ?, ?)
      `).run(`VIS-${Date.now()}`, patient_id, mode_entree || 'walk_in', priorite || 'routine', accueil?.id || null, notes || null, operator.id, operator.id);
      const visitId = Number(result.lastInsertRowid);
      try {
        createVisitInvoice(visitId, Number(patient_id), operator.id);
      } catch (invoiceErr: any) {
        console.error(`[billing] Failed to create invoice for visit ${visitId}:`, invoiceErr?.message);
      }
      if (accueil?.id) createServiceTicket(visitId, accueil.id, operator.id, null, 'Admission accueil');
      notify('visit', `Nouvelle visite active #${visitId}`, 'visites', visitId, operator.id);
      logAudit('visites', visitId, 'CREATE', null, req.body, 'VISIT_CREATE', operator.id);
      res.json(buildVisitDetail(visitId));
    } catch (e: any) {
      res.status(500).json({ error: e.message });
    }
  });

  app.get('/api/visits/billing', (req, res) => {
    try {
      const today = new Date().toISOString().slice(0, 10);
      const dateFrom = (req.query.date_from as string) || (req.query.date as string) || today;
      const dateTo = (req.query.date_to as string) || (req.query.date as string) || today;
      const q = ((req.query.q as string) || '').trim().toLowerCase();
      const statutFacture = (req.query.statut_facture as string) || '';

      const rows = db.prepare(`
        SELECT
          v.id as visit_id,
          v.code_visite,
          v.arrival_at,
          v.departure_at,
          v.statut as statut_visite,
          p.id as patient_id,
          p.nom as patient_nom,
          p.prenom as patient_prenom,
          f.id as facture_id,
          f.code_facture,
          f.statut as statut_facture,
          COALESCE(f.montant_total_net, 0) as montant_total_net,
          COALESCE((SELECT SUM(pay.montant) FROM paiements pay WHERE pay.facture_id = f.id), 0) as montant_paye,
          (SELECT COUNT(*) FROM facture_items fi WHERE fi.facture_id = f.id) as nb_lignes
        FROM visites v
        JOIN patients p ON p.id = v.patient_id
        LEFT JOIN factures f ON f.visit_id = v.id
        WHERE DATE(v.arrival_at) BETWEEN ? AND ?
        ORDER BY v.arrival_at DESC
      `).all(dateFrom, dateTo) as any[];

      let filtered = rows;
      if (q) {
        filtered = filtered.filter((r: any) =>
          (r.code_visite || '').toLowerCase().includes(q) ||
          (r.patient_nom || '').toLowerCase().includes(q) ||
          (r.patient_prenom || '').toLowerCase().includes(q) ||
          (r.code_facture || '').toLowerCase().includes(q)
        );
      }
      if (statutFacture) {
        filtered = filtered.filter((r: any) => r.statut_facture === statutFacture);
      }

      res.json(filtered.map((r: any) => ({
        ...r,
        solde_restant: Math.max(Number(r.montant_total_net || 0) - Number(r.montant_paye || 0), 0),
        has_alert: !!r.departure_at && (Number(r.montant_total_net || 0) - Number(r.montant_paye || 0)) > 0,
      })));
    } catch (e: any) {
      console.error(e);
      res.status(500).json({ error: 'DB_ERROR' });
    }
  });

  app.get('/api/visits/:id', (req, res) => {
    const detail = buildVisitDetail(Number(req.params.id));
    if (!detail) return res.status(404).json({ error: 'NOT_FOUND' });
    res.json(detail);
  });

  app.post('/api/visits/:id/close', (req, res) => {
    const operator = requireRoles(req, res, ['secretaire', 'caissier']);
    if (!operator) return;
    try {
      const closeNote = String(req.body?.note || '').trim();
      if (!closeNote) return res.status(400).json({ error: 'CLOSE_NOTE_REQUIRED' });

      const draftConsult = db.prepare(`
        SELECT COUNT(*) as count FROM consultations
        WHERE visit_id = ? AND statut = 'brouillon'
      `).get(req.params.id) as any;
      if (draftConsult.count > 0) return res.status(400).json({ error: 'DRAFT_CONSULTATION_REMAIN' });

      const draftInvoice = db.prepare(`
        SELECT COUNT(*) as count FROM factures
        WHERE visit_id = ? AND statut = 'brouillon'
      `).get(req.params.id) as any;
      if (draftInvoice.count > 0) return res.status(400).json({ error: 'DRAFT_INVOICE_REMAIN' });

      const closureText = `Clôture: ${closeNote}`;
      db.prepare(`
        UPDATE service_tickets
        SET
          statut = 'cancelled',
          completed_at = CURRENT_TIMESTAMP,
          notes = CASE
            WHEN notes IS NULL OR TRIM(notes) = '' THEN ?
            ELSE notes || ? || ?
          END,
          updated_by = ?,
          updated_at = CURRENT_TIMESTAMP
        WHERE visit_id = ? AND statut IN ('waiting','called','in_progress')
      `).run(closureText, '\n', closureText, operator.id, req.params.id);

      db.prepare(`
        UPDATE visites
        SET
          statut = 'completed',
          departure_at = CURRENT_TIMESTAMP,
          current_service_id = NULL,
          notes = CASE
            WHEN notes IS NULL OR TRIM(notes) = '' THEN ?
            ELSE notes || ? || ?
          END,
          updated_by = ?,
          updated_at = CURRENT_TIMESTAMP
        WHERE id = ?
      `).run(closureText, '\n', closureText, operator.id, req.params.id);
      notify('visit', `Visite #${req.params.id} clôturée`, 'visites', Number(req.params.id), operator.id);
      res.json({ success: true });
    } catch (e: any) {
      res.status(500).json({ error: e.message });
    }
  });

  app.get('/api/queues', (req, res) => {
    try {
      const service = req.query.service ? String(req.query.service) : null;
      let sql = `
        SELECT
          st.*,
          sv.nom as service_nom,
          sv.slug as service_slug,
          v.patient_id,
          p.nom as patient_nom,
          p.prenom as patient_prenom,
          p.code_patient as patient_code,
          p.telephone as patient_telephone,
          p.blood_group as patient_blood_group,
          p.sexe as patient_sexe,
          p.date_naissance as patient_date_naissance,
          v.priorite,
          v.arrival_at
        FROM service_tickets st
        JOIN services sv ON sv.id = st.service_id
        JOIN visites v ON v.id = st.visit_id
        JOIN patients p ON p.id = v.patient_id
        WHERE st.statut IN ('waiting','called','in_progress')
      `;
      const params: any[] = [];
      if (service) {
        sql += ' AND sv.slug = ?';
        params.push(service);
      }
      sql += `
        ORDER BY
          CASE v.priorite WHEN 'critique' THEN 0 WHEN 'urgente' THEN 1 ELSE 2 END,
          datetime(v.arrival_at) ASC,
          datetime(st.created_at) ASC
      `;
      res.json(db.prepare(sql).all(...params));
    } catch (e: any) {
      res.status(500).json({ error: e.message });
    }
  });

  app.post('/api/queue/:id/call', (req, res) => {
    const operator = requireRoles(req, res, ['secretaire', 'medecin', 'pharmacien', 'caissier']);
    if (!operator) return;
    db.prepare(`
      UPDATE service_tickets
      SET statut = 'called', called_at = CURRENT_TIMESTAMP, updated_by = ?, updated_at = CURRENT_TIMESTAMP
      WHERE id = ?
    `).run(operator.id, req.params.id);
    res.json({ success: true });
  });

  app.post('/api/queue/:id/start', (req, res) => {
    const operator = requireRoles(req, res, ['secretaire', 'medecin', 'pharmacien', 'caissier']);
    if (!operator) return;
    db.prepare(`
      UPDATE service_tickets
      SET statut = 'in_progress', started_at = CURRENT_TIMESTAMP, updated_by = ?, updated_at = CURRENT_TIMESTAMP
      WHERE id = ?
    `).run(operator.id, req.params.id);
    res.json({ success: true });
  });

  app.post('/api/queue/:id/complete', (req, res) => {
    const operator = requireRoles(req, res, ['secretaire', 'medecin', 'pharmacien', 'caissier']);
    if (!operator) return;
    const ticket = db.prepare('SELECT * FROM service_tickets WHERE id = ?').get(req.params.id) as any;
    db.prepare(`
      UPDATE service_tickets
      SET statut = 'done', completed_at = CURRENT_TIMESTAMP, updated_by = ?, updated_at = CURRENT_TIMESTAMP
      WHERE id = ?
    `).run(operator.id, req.params.id);
    if (ticket) {
      db.prepare('UPDATE visites SET current_service_id = NULL, updated_by = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?').run(operator.id, ticket.visit_id);
    }
    res.json({ success: true });
  });

  app.put('/api/queue/:id/notes', (req, res) => {
    const operator = requireRoles(req, res, ['secretaire', 'medecin', 'pharmacien', 'caissier']);
    if (!operator) return;
    try {
      const ticket = db.prepare('SELECT * FROM service_tickets WHERE id = ?').get(req.params.id) as any;
      if (!ticket) return res.status(404).json({ error: 'NOT_FOUND' });
      db.prepare(`
        UPDATE service_tickets
        SET notes = ?, updated_by = ?, updated_at = CURRENT_TIMESTAMP
        WHERE id = ?
      `).run(req.body.notes || null, operator.id, req.params.id);
      logAudit(
        'service_tickets',
        Number(req.params.id),
        'UPDATE',
        { notes: ticket.notes },
        { notes: req.body.notes || null },
        'QUEUE_NOTE_UPDATE',
        operator.id
      );
      res.json({ success: true });
    } catch (e: any) {
      res.status(500).json({ error: e.message });
    }
  });

  app.post('/api/queue/:id/transfer', (req, res) => {
    const operator = requireRoles(req, res, ['secretaire', 'medecin', 'pharmacien', 'caissier']);
    if (!operator) return;
    try {
      const ticket = db.prepare('SELECT * FROM service_tickets WHERE id = ?').get(req.params.id) as any;
      if (!ticket) return res.status(404).json({ error: 'NOT_FOUND' });
      const targetService = db.prepare('SELECT * FROM services WHERE id = ?').get(req.body.service_id) as any;
      if (!targetService) return res.status(404).json({ error: 'SERVICE_NOT_FOUND' });

      db.prepare(`
        UPDATE service_tickets
        SET statut = 'done', completed_at = CURRENT_TIMESTAMP, updated_by = ?, updated_at = CURRENT_TIMESTAMP
        WHERE id = ?
      `).run(operator.id, req.params.id);
      createServiceTicket(ticket.visit_id, targetService.id, operator.id, ticket.id, req.body.notes || null);
      db.prepare(`
        UPDATE visites
        SET current_service_id = ?, updated_by = ?, updated_at = CURRENT_TIMESTAMP
        WHERE id = ?
      `).run(targetService.id, operator.id, ticket.visit_id);
      notify('queue', `Patient transféré vers ${targetService.nom}`, 'visites', ticket.visit_id, operator.id);
      res.json({ success: true });
    } catch (e: any) {
      res.status(500).json({ error: e.message });
    }
  });

  app.get('/api/stats/flow', (_req, res) => {
    try {
      res.json(buildFlowSnapshot());
    } catch (e: any) {
      res.status(500).json({ error: e.message });
    }
  });

  app.get('/api/fournisseurs', (req, res) => {
    try {
      const includeAll = String(req.query?.all || '') === '1' || req.query?.all === 'true';
      const q = String(req.query?.q || '')
        .trim()
        .toLowerCase();
      const cat = String(req.query?.categorie || '').trim();
      const actifQ = req.query?.actif;
      const clauses: string[] = ['1=1'];
      const params: (string | number)[] = [];
      if (!includeAll) {
        if (actifQ === '0' || actifQ === '1') {
          clauses.push('f.actif = ?');
          params.push(Number(actifQ));
        } else {
          clauses.push('f.actif = 1');
        }
      }
      if (q) {
        clauses.push(
          '(LOWER(COALESCE(f.code_fournisseur, \'\')) LIKE ? OR LOWER(f.nom) LIKE ? OR LOWER(COALESCE(f.email, \'\')) LIKE ? OR LOWER(COALESCE(f.telephone, \'\')) LIKE ? OR LOWER(COALESCE(f.adresse, \'\')) LIKE ? OR LOWER(COALESCE(f.categorie, \'\')) LIKE ? OR LOWER(COALESCE(f.contact_nom, \'\')) LIKE ? OR LOWER(COALESCE(f.notes, \'\')) LIKE ?)'
        );
        const like = `%${q}%`;
        params.push(like, like, like, like, like, like, like, like);
      }
      if (cat) {
        clauses.push('COALESCE(f.categorie, \'\') = ?');
        params.push(cat);
      }
      const where = clauses.join(' AND ');
      const list = db.prepare(`
        SELECT
          f.*,
          (SELECT COUNT(*) FROM achats a WHERE a.fournisseur_id = f.id) as achats_count
        FROM fournisseurs f
        WHERE ${where}
        ORDER BY COALESCE(f.ordre, 0) ASC, f.nom ASC
        LIMIT 2000
      `).all(...params);
      res.json(list);
    } catch (e: any) {
      res.status(500).json({ error: e.message });
    }
  });

  app.post('/api/fournisseurs', (req, res) => {
    const operator = requireRoles(req, res, ['pharmacien']);
    if (!operator) return;
    try {
      const b = req.body;
      const cat =
        b.categorie != null && String(b.categorie).trim() !== '' ? String(b.categorie).trim() : null;
      const contact =
        b.contact_nom != null && String(b.contact_nom).trim() !== '' ? String(b.contact_nom).trim() : null;
      const notesF =
        b.notes != null && String(b.notes).trim() !== '' ? String(b.notes).trim() : null;
      const { code_fournisseur, nom, telephone, email, adresse, actif } = b;
      const result = db.prepare(`
        INSERT INTO fournisseurs (code_fournisseur, nom, telephone, email, adresse, categorie, ordre, contact_nom, notes, actif, created_by, updated_by)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `).run(
        code_fournisseur || null,
        nom,
        telephone || null,
        email || null,
        adresse || null,
        cat,
        Math.max(0, Number(b.ordre) || 0),
        contact,
        notesF,
        actif === 0 ? 0 : 1,
        operator.id,
        operator.id
      );
      logAudit('fournisseurs', Number(result.lastInsertRowid), 'CREATE', null, req.body, 'SUPPLIER_CREATE', operator.id);
      res.json({ id: result.lastInsertRowid });
    } catch (e: any) {
      res.status(500).json({ error: e.message });
    }
  });

  app.put('/api/fournisseurs/:id', (req, res) => {
    const operator = requireRoles(req, res, ['pharmacien']);
    if (!operator) return;
    try {
      const old = db.prepare('SELECT * FROM fournisseurs WHERE id = ?').get(req.params.id);
      const b = req.body;
      const cat =
        b.categorie != null && String(b.categorie).trim() !== '' ? String(b.categorie).trim() : null;
      const contact =
        b.contact_nom != null && String(b.contact_nom).trim() !== '' ? String(b.contact_nom).trim() : null;
      const notesF =
        b.notes != null && String(b.notes).trim() !== '' ? String(b.notes).trim() : null;
      const { code_fournisseur, nom, telephone, email, adresse, actif } = b;
      db.prepare(`
        UPDATE fournisseurs
        SET code_fournisseur = ?, nom = ?, telephone = ?, email = ?, adresse = ?,
            categorie = ?, ordre = ?, contact_nom = ?, notes = ?, actif = ?, updated_by = ?, updated_at = CURRENT_TIMESTAMP
        WHERE id = ?
      `).run(
        code_fournisseur || null,
        nom,
        telephone || null,
        email || null,
        adresse || null,
        cat,
        Math.max(0, Number(b.ordre) || 0),
        contact,
        notesF,
        actif === 0 ? 0 : 1,
        operator.id,
        req.params.id
      );
      logAudit('fournisseurs', Number(req.params.id), 'UPDATE', old, req.body, 'SUPPLIER_UPDATE', operator.id);
      res.json({ success: true });
    } catch (e: any) {
      res.status(500).json({ error: e.message });
    }
  });

  app.get('/api/prescriptions', (req, res) => {
    try {
      const status = req.query.status ? String(req.query.status) : null;
      const visitId = req.query.visit_id ? Number(req.query.visit_id) : null;
      const patientId = req.query.patient_id ? Number(req.query.patient_id) : null;
      const prescripteurId = req.query.prescripteur_id ? Number(req.query.prescripteur_id) : null;
      const dateFrom = req.query.date_from ? String(req.query.date_from) : null;
      const dateTo = req.query.date_to ? String(req.query.date_to) : null;
      let sql = `
        SELECT
          pr.*,
          p.nom as patient_nom,
          p.prenom as patient_prenom,
          p.code_patient as patient_code,
          p.telephone as patient_telephone,
          p.blood_group as patient_blood_group,
          u.nom || ' ' || COALESCE(u.prenom, '') as prescripteur_nom,
          (SELECT COUNT(*) FROM prescription_items pi WHERE pi.prescription_id = pr.id) as nb_lignes
        FROM prescriptions pr
        JOIN patients p ON p.id = pr.patient_id
        LEFT JOIN users u ON u.id = pr.prescripteur_id
      `;
      const where: string[] = [];
      const params: any[] = [];
      if (status) {
        where.push('pr.statut = ?');
        params.push(status);
      }
      if (visitId) {
        where.push('pr.visit_id = ?');
        params.push(visitId);
      }
      if (patientId) {
        where.push('pr.patient_id = ?');
        params.push(patientId);
      }
      if (prescripteurId) {
        where.push('pr.prescripteur_id = ?');
        params.push(prescripteurId);
      }
      if (dateFrom) {
        where.push(`date(pr.date_prescription) >= date(?)`);
        params.push(dateFrom);
      }
      if (dateTo) {
        where.push(`date(pr.date_prescription) <= date(?)`);
        params.push(dateTo);
      }
      if (where.length) sql += ` WHERE ${where.join(' AND ')} `;
      sql += ' ORDER BY pr.date_prescription DESC, pr.id DESC';
      res.json(db.prepare(sql).all(...params));
    } catch (e: any) {
      res.status(500).json({ error: e.message });
    }
  });

  app.get('/api/prescriptions/:id', (req, res) => {
    try {
      const detail = buildPrescriptionDetail(Number(req.params.id));
      if (!detail) return res.status(404).json({ error: 'NOT_FOUND' });
      res.json(detail);
    } catch (e: any) {
      res.status(500).json({ error: e.message });
    }
  });

  app.post('/api/prescriptions', (req, res) => {
    const operator = requireRoles(req, res, ['medecin']);
    if (!operator) return;
    try {
      if (!req.body.consultation_id) {
        return res.status(400).json({ error: 'CONSULTATION_REQUIRED' });
      }
      const consultation = db.prepare('SELECT * FROM consultations WHERE id = ?').get(req.body.consultation_id);
      if (!consultation) {
        return res.status(404).json({ error: 'CONSULTATION_NOT_FOUND' });
      }
      const patientId = req.body.patient_id || (consultation as any)?.patient_id;
      if (!patientId) return res.status(400).json({ error: 'PATIENT_REQUIRED' });
      const nextStatut = req.body.statut || 'brouillon';
      if (['validee', 'partiellement_delivree', 'delivree'].includes(nextStatut)) {
        return res.status(400).json({ error: 'CREATION_STATUT_BROUILLON_UNIQUEMENT' });
      }
      const result = db.prepare(`
        INSERT INTO prescriptions (
          consultation_id, visit_id, patient_id, prescripteur_id, statut, priorite,
          diagnostic_snapshot, patient_instructions, valid_until, notes, allergies_snapshot, created_by, updated_by
        )
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `).run(
        req.body.consultation_id || null,
        req.body.visit_id || (consultation as any)?.visit_id || null,
        patientId,
        req.body.prescripteur_id || operator.id,
        nextStatut === 'annulee' ? 'annulee' : 'brouillon',
        req.body.priorite || (consultation as any)?.priorite || 'routine',
        req.body.diagnostic_snapshot || (consultation as any)?.diagnostic || null,
        req.body.patient_instructions || null,
        req.body.valid_until || null,
        req.body.notes || null,
        req.body.allergies_snapshot != null && String(req.body.allergies_snapshot).trim()
          ? String(req.body.allergies_snapshot).trim()
          : null,
        operator.id,
        operator.id
      );
      const newId = Number(result.lastInsertRowid);
      logAudit('prescriptions', newId, 'CREATE', null, req.body, 'PRESCRIPTION_CREATE', operator.id);
      notify('prescription', `Prescription #${newId} créée`, 'prescriptions', newId, operator.id);
      res.json({ id: newId });
    } catch (e: any) {
      res.status(500).json({ error: e.message });
    }
  });

  app.put('/api/prescriptions/:id', (req, res) => {
    const operator = requireRoles(req, res, ['medecin']);
    if (!operator) return;
    try {
      const old = db.prepare('SELECT * FROM prescriptions WHERE id = ?').get(req.params.id) as any;
      if (!old) return res.status(404).json({ error: 'NOT_FOUND' });
      const consultation = req.body.consultation_id
        ? db.prepare('SELECT * FROM consultations WHERE id = ?').get(req.body.consultation_id)
        : null;
      let patientId = req.body.patient_id != null ? Number(req.body.patient_id) : old.patient_id;
      let visitId = req.body.visit_id != null ? (req.body.visit_id ? Number(req.body.visit_id) : null) : old.visit_id;
      let consultationId = req.body.consultation_id != null ? (req.body.consultation_id ? Number(req.body.consultation_id) : null) : old.consultation_id;
      if (consultation) {
        if (Number((consultation as any).patient_id) !== Number(patientId)) {
          return res.status(400).json({ error: 'PATIENT_CONSULTATION_MISMATCH' });
        }
        visitId = visitId || (consultation as any).visit_id || null;
      }
      const nextStatut = req.body.statut != null ? String(req.body.statut) : old.statut;
      const allowedStatuts = ['brouillon', 'validee', 'partiellement_delivree', 'delivree', 'annulee'];
      if (!allowedStatuts.includes(nextStatut)) return res.status(400).json({ error: 'STATUT_INVALIDE' });
      if (nextStatut === 'validee') {
        const err = assertPrescriptionReadyForValidee(Number(req.params.id));
        if (err) return res.status(400).json({ error: err });
      }
      /* Seul le recalcul auto met à jour partiellement_delivree / delivree */
      let statutToSave = nextStatut;
      if ((nextStatut === 'partiellement_delivree' || nextStatut === 'delivree') && nextStatut !== old.statut) {
        statutToSave = old.statut;
      }
      if (
        ['partiellement_delivree', 'delivree'].includes(old.statut) &&
        ['brouillon', 'validee'].includes(nextStatut)
      ) {
        return res.status(400).json({ error: 'STATUT_DELIVRANCE_VERROUILLE' });
      }
      const prescripteurId =
        req.body.prescripteur_id != null && req.body.prescripteur_id !== ''
          ? Number(req.body.prescripteur_id)
          : old.prescripteur_id;
      db.prepare(`
        UPDATE prescriptions
        SET consultation_id = ?, visit_id = ?, patient_id = ?, prescripteur_id = ?,
            statut = ?, priorite = ?, diagnostic_snapshot = ?, patient_instructions = ?, valid_until = ?, notes = ?,
            allergies_snapshot = ?, updated_by = ?, updated_at = CURRENT_TIMESTAMP
        WHERE id = ?
      `).run(
        consultationId,
        visitId,
        patientId,
        prescripteurId || null,
        statutToSave,
        req.body.priorite || old.priorite || 'routine',
        req.body.diagnostic_snapshot !== undefined ? req.body.diagnostic_snapshot : old.diagnostic_snapshot,
        req.body.patient_instructions !== undefined ? req.body.patient_instructions : old.patient_instructions,
        req.body.valid_until !== undefined ? req.body.valid_until : old.valid_until,
        req.body.notes !== undefined ? req.body.notes : old.notes,
        req.body.allergies_snapshot !== undefined ? req.body.allergies_snapshot : old.allergies_snapshot,
        operator.id,
        req.params.id
      );
      recalcPrescriptionDeliveryStatus(Number(req.params.id));
      logAudit('prescriptions', Number(req.params.id), 'UPDATE', old, req.body, 'PRESCRIPTION_UPDATE', operator.id);
      res.json({ success: true });
    } catch (e: any) {
      res.status(500).json({ error: e.message });
    }
  });

  app.post('/api/prescriptions/:id/items', (req, res) => {
    const operator = requireRoles(req, res, ['medecin']);
    if (!operator) return;
    try {
      const prescription = db.prepare('SELECT * FROM prescriptions WHERE id = ?').get(req.params.id) as any;
      if (!prescription) return res.status(404).json({ error: 'NOT_FOUND' });
      if (prescription.statut !== 'brouillon') return res.status(400).json({ error: 'PRESCRIPTION_LOCKED' });
      const medOk = db.prepare('SELECT id FROM medicaments WHERE id = ?').get(req.body.medicament_id);
      if (!medOk) return res.status(400).json({ error: 'MEDICAMENT_INCONNU' });
      const priseB = (v: any) => (v === true || v === '1' || Number(v) === 1 ? 1 : 0);
      const priseM = priseB(req.body.prise_matin);
      const priseMd = priseB(req.body.prise_midi);
      const priseS = priseB(req.body.prise_soir);
      const priseN = priseB(req.body.prise_nuit);
      db.prepare(`
        INSERT INTO prescription_items (
          prescription_id, medicament_id, quantite, unite, dosage, route, frequence, duree, duree_unite,
          date_debut, dose_max_journaliere, substitution_autorisee, statut_ligne,
          indication, renouvellements, prise_matin, prise_midi, prise_soir, prise_nuit,
          instructions, notes
        )
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `).run(
        req.params.id,
        req.body.medicament_id,
        Math.max(1, Number(req.body.quantite) || 1),
        req.body.unite || 'unite',
        req.body.dosage || null,
        req.body.route || null,
        req.body.frequence || null,
        req.body.duree ? Number(req.body.duree) : null,
        req.body.duree_unite || 'jours',
        req.body.date_debut || null,
        req.body.dose_max_journaliere || null,
        req.body.substitution_autorisee === false || Number(req.body.substitution_autorisee) === 0 ? 0 : 1,
        req.body.statut_ligne || 'active',
        req.body.indication != null && String(req.body.indication).trim() ? String(req.body.indication).trim() : null,
        req.body.renouvellements != null && req.body.renouvellements !== '' ? Math.max(0, Math.floor(Number(req.body.renouvellements))) : 0,
        priseM,
        priseMd,
        priseS,
        priseN,
        req.body.instructions || null,
        req.body.notes || null
      );
      logAudit('prescription_items', Number(req.params.id), 'CREATE', null, req.body, 'PRESCRIPTION_ITEM_CREATE', operator.id);
      res.json({ success: true });
    } catch (e: any) {
      res.status(500).json({ error: e.message });
    }
  });

  app.delete('/api/prescription-items/:id', (req, res) => {
    const operator = requireRoles(req, res, ['medecin']);
    if (!operator) return;
    try {
      const item = db.prepare(`
        SELECT pi.*, pr.statut as prescription_statut
        FROM prescription_items pi
        JOIN prescriptions pr ON pr.id = pi.prescription_id
        WHERE pi.id = ?
      `).get(req.params.id) as any;
      if (!item) return res.status(404).json({ error: 'NOT_FOUND' });
      if (item.prescription_statut !== 'brouillon') return res.status(400).json({ error: 'PRESCRIPTION_LOCKED' });
      db.prepare('DELETE FROM prescription_items WHERE id = ?').run(req.params.id);
      logAudit('prescription_items', Number(req.params.id), 'DELETE', item, null, 'PRESCRIPTION_ITEM_DELETE', operator.id);
      res.json({ success: true });
    } catch (e: any) {
      res.status(500).json({ error: e.message });
    }
  });

  app.put('/api/prescription-items/:id', (req, res) => {
    const operator = requireRoles(req, res, ['medecin']);
    if (!operator) return;
    try {
      const item = db.prepare(`
        SELECT pi.*, pr.statut as prescription_statut
        FROM prescription_items pi
        JOIN prescriptions pr ON pr.id = pi.prescription_id
        WHERE pi.id = ?
      `).get(req.params.id) as any;
      if (!item) return res.status(404).json({ error: 'NOT_FOUND' });
      if (item.prescription_statut !== 'brouillon') return res.status(400).json({ error: 'PRESCRIPTION_LOCKED' });
      const medOk = db.prepare('SELECT id FROM medicaments WHERE id = ?').get(req.body.medicament_id);
      if (!medOk) return res.status(400).json({ error: 'MEDICAMENT_INCONNU' });
      const priseB = (v: any) => (v === true || v === '1' || Number(v) === 1 ? 1 : 0);
      const priseM = priseB(req.body.prise_matin);
      const priseMd = priseB(req.body.prise_midi);
      const priseS = priseB(req.body.prise_soir);
      const priseN = priseB(req.body.prise_nuit);
      db.prepare(`
        UPDATE prescription_items
        SET medicament_id = ?, quantite = ?, unite = ?, dosage = ?, route = ?, frequence = ?,
            duree = ?, duree_unite = ?, date_debut = ?, dose_max_journaliere = ?, substitution_autorisee = ?,
            indication = ?, renouvellements = ?, prise_matin = ?, prise_midi = ?, prise_soir = ?, prise_nuit = ?,
            instructions = ?, notes = ?, updated_at = CURRENT_TIMESTAMP
        WHERE id = ?
      `).run(
        req.body.medicament_id,
        Math.max(1, Number(req.body.quantite) || 1),
        req.body.unite || 'unite',
        req.body.dosage || null,
        req.body.route || null,
        req.body.frequence || null,
        req.body.duree ? Number(req.body.duree) : null,
        req.body.duree_unite || 'jours',
        req.body.date_debut || null,
        req.body.dose_max_journaliere || null,
        req.body.substitution_autorisee === false || Number(req.body.substitution_autorisee) === 0 ? 0 : 1,
        req.body.indication != null && String(req.body.indication).trim() ? String(req.body.indication).trim() : null,
        req.body.renouvellements != null && req.body.renouvellements !== '' ? Math.max(0, Math.floor(Number(req.body.renouvellements))) : 0,
        priseM,
        priseMd,
        priseS,
        priseN,
        req.body.instructions || null,
        req.body.notes || null,
        req.params.id
      );
      logAudit('prescription_items', Number(req.params.id), 'UPDATE', item, req.body, 'PRESCRIPTION_ITEM_UPDATE', operator.id);
      res.json({ success: true });
    } catch (e: any) {
      res.status(500).json({ error: e.message });
    }
  });

  app.patch('/api/prescription-items/:id/circuit-pharmacie', (req, res) => {
    const operator = requireRoles(req, res, ['pharmacien', 'admin', 'superviseur']);
    if (!operator) return;
    try {
      const row = db.prepare(`
        SELECT pi.*, pr.statut as prescription_statut, pr.id as prescription_id
        FROM prescription_items pi
        JOIN prescriptions pr ON pr.id = pi.prescription_id
        WHERE pi.id = ?
      `).get(req.params.id) as any;
      if (!row) return res.status(404).json({ error: 'NOT_FOUND' });
      if (!['validee', 'partiellement_delivree', 'delivree'].includes(row.prescription_statut)) {
        return res.status(400).json({ error: 'PRESCRIPTION_NOT_READY_PHARMACY' });
      }
      const action = String(req.body.action || '');
      if (action === 'annuler_ligne') {
        const motif = String(req.body.motif || '').trim();
        if (!motif) return res.status(400).json({ error: 'MOTIF_REQUIS' });
        db.prepare(`
          UPDATE prescription_items
          SET statut_ligne = 'annulee', annulation_motif = ?, equivalence_medicament_id = NULL, equivalence_motif = NULL,
              pharmacie_last_action_by = ?, pharmacie_last_action_at = CURRENT_TIMESTAMP, updated_at = CURRENT_TIMESTAMP
          WHERE id = ?
        `).run(motif, operator.id, req.params.id);
        logAudit('prescription_items', Number(req.params.id), 'UPDATE', row, req.body, 'PRESCRIPTION_ITEM_PHARM_CANCEL', operator.id);
        recalcPrescriptionDeliveryStatus(Number(row.prescription_id));
        return res.json({ success: true });
      }
      if (action === 'equivalence') {
        const motif = String(req.body.motif || '').trim();
        const equivId = Number(req.body.equivalence_medicament_id);
        if (!motif) return res.status(400).json({ error: 'MOTIF_REQUIS' });
        if (!equivId) return res.status(400).json({ error: 'EQUIVALENCE_MEDICAMENT_REQUIS' });
        const med = db.prepare('SELECT id FROM medicaments WHERE id = ?').get(equivId);
        if (!med) return res.status(400).json({ error: 'MEDICAMENT_INCONNU' });
        if (equivId === Number(row.medicament_id)) return res.status(400).json({ error: 'EQUIVALENCE_IDENTIQUE' });
        db.prepare(`
          UPDATE prescription_items
          SET equivalence_medicament_id = ?, equivalence_motif = ?, annulation_motif = NULL,
              pharmacie_last_action_by = ?, pharmacie_last_action_at = CURRENT_TIMESTAMP, updated_at = CURRENT_TIMESTAMP
          WHERE id = ?
        `).run(equivId, motif, operator.id, req.params.id);
        logAudit('prescription_items', Number(req.params.id), 'UPDATE', row, req.body, 'PRESCRIPTION_ITEM_PHARM_EQUIV', operator.id);
        recalcPrescriptionDeliveryStatus(Number(row.prescription_id));
        return res.json({ success: true });
      }
      return res.status(400).json({ error: 'ACTION_INCONNUE' });
    } catch (e: any) {
      res.status(500).json({ error: e.message });
    }
  });

  app.get('/api/achats', (req, res) => {
    try {
      const statut = req.query?.statut ? String(req.query.statut) : '';
      const q = String(req.query?.q || '')
        .trim()
        .toLowerCase();
      const fournisseurId = req.query?.fournisseur_id ? Number(req.query.fournisseur_id) : 0;
      const dateFrom = String(req.query?.date_from || '').trim();
      const dateTo = String(req.query?.date_to || '').trim();
      const stockF = String(req.query?.stock || '').toLowerCase();
      const clauses: string[] = ['1=1'];
      const params: (string | number)[] = [];
      if (statut && ['brouillon', 'valide', 'annule'].includes(statut)) {
        clauses.push('a.statut = ?');
        params.push(statut);
      }
      if (fournisseurId > 0) {
        clauses.push('a.fournisseur_id = ?');
        params.push(fournisseurId);
      }
      if (dateFrom) {
        clauses.push('date(COALESCE(a.date_achat, a.created_at)) >= date(?)');
        params.push(dateFrom);
      }
      if (dateTo) {
        clauses.push('date(COALESCE(a.date_achat, a.created_at)) <= date(?)');
        params.push(dateTo);
      }
      if (q) {
        clauses.push(
          '(LOWER(COALESCE(a.code_achat, \'\')) LIKE ? OR LOWER(COALESCE(a.reference_document, \'\')) LIKE ? OR LOWER(COALESCE(a.notes, \'\')) LIKE ? OR CAST(a.id AS TEXT) LIKE ? OR LOWER(COALESCE(f.nom, \'\')) LIKE ?)'
        );
        const like = `%${q}%`;
        params.push(like, like, like, like, like);
      }
      if (stockF === 'applied' || stockF === '1') {
        clauses.push(`(
          a.statut = 'valide' AND NOT EXISTS (
            SELECT 1 FROM achat_items i
            WHERE i.achat_id = a.id
            AND NOT EXISTS (
              SELECT 1 FROM stock_mouvements sm
              WHERE sm.source_type = 'achat' AND sm.source_id = i.id
            )
          )
        )`);
      } else if (stockF === 'pending' || stockF === '0') {
        clauses.push(`(
          a.statut = 'valide' AND EXISTS (
            SELECT 1 FROM achat_items i
            WHERE i.achat_id = a.id
            AND NOT EXISTS (
              SELECT 1 FROM stock_mouvements sm
              WHERE sm.source_type = 'achat' AND sm.source_id = i.id
            )
          )
        )`);
      }
      const where = clauses.join(' AND ');
      const list = db.prepare(`
        SELECT
          a.*,
          f.nom as fournisseur_nom,
          COALESCE(SUM(ai.montant_ligne), 0) as montant_total,
          COUNT(ai.id) as lignes_count,
          (
            CASE
              WHEN a.statut != 'valide' THEN 0
              WHEN NOT EXISTS (SELECT 1 FROM achat_items i2 WHERE i2.achat_id = a.id) THEN 1
              WHEN EXISTS (
                SELECT 1 FROM achat_items i3
                WHERE i3.achat_id = a.id
                AND NOT EXISTS (
                  SELECT 1 FROM stock_mouvements sm2
                  WHERE sm2.source_type = 'achat' AND sm2.source_id = i3.id
                )
              ) THEN 0
              ELSE 1
            END
          ) as stock_applique
        FROM achats a
        LEFT JOIN fournisseurs f ON f.id = a.fournisseur_id
        LEFT JOIN achat_items ai ON ai.achat_id = a.id
        WHERE ${where}
        GROUP BY a.id
        ORDER BY a.date_achat DESC
        LIMIT 2000
      `).all(...params);
      res.json(list);
    } catch (e: any) {
      res.status(500).json({ error: e.message });
    }
  });

  app.get('/api/achats/:id', (req, res) => {
    try {
      const detail = buildPurchaseDetail(Number(req.params.id));
      if (!detail) return res.status(404).json({ error: 'NOT_FOUND' });
      res.json(detail);
    } catch (e: any) {
      res.status(500).json({ error: e.message });
    }
  });

  app.post('/api/achats', (req, res) => {
    const operator = requireRoles(req, res, ['pharmacien']);
    if (!operator) return;
    try {
      const dlp =
        req.body.date_livraison_prevue != null && String(req.body.date_livraison_prevue).trim() !== ''
          ? String(req.body.date_livraison_prevue).trim()
          : null;
      const result = db.prepare(`
        INSERT INTO achats (code_achat, fournisseur_id, reference_document, statut, date_livraison_prevue, notes, created_by, updated_by)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?)
      `).run(
        req.body.code_achat || `ACH-${Date.now()}`,
        req.body.fournisseur_id || null,
        req.body.reference_document || null,
        req.body.statut || 'brouillon',
        dlp,
        req.body.notes || null,
        operator.id,
        operator.id
      );
      logAudit('achats', Number(result.lastInsertRowid), 'CREATE', null, req.body, 'PURCHASE_CREATE', operator.id);
      res.json({ id: result.lastInsertRowid });
    } catch (e: any) {
      res.status(500).json({ error: e.message });
    }
  });

  app.put('/api/achats/:id', (req, res) => {
    const operator = requireRoles(req, res, ['pharmacien']);
    if (!operator) return;
    try {
      const old = db.prepare('SELECT * FROM achats WHERE id = ?').get(req.params.id) as any;
      if (!old) return res.status(404).json({ error: 'NOT_FOUND' });
      const dlp =
        req.body.date_livraison_prevue != null && String(req.body.date_livraison_prevue).trim() !== ''
          ? String(req.body.date_livraison_prevue).trim()
          : null;
      db.prepare(`
        UPDATE achats
        SET fournisseur_id = ?, reference_document = ?, statut = ?, date_livraison_prevue = ?, notes = ?, updated_by = ?, updated_at = CURRENT_TIMESTAMP
        WHERE id = ?
      `).run(
        req.body.fournisseur_id || null,
        req.body.reference_document || null,
        req.body.statut || old.statut,
        dlp,
        req.body.notes || null,
        operator.id,
        req.params.id
      );
      if (old.statut !== 'valide' && (req.body.statut || old.statut) === 'valide') {
        applyPurchaseStock(Number(req.params.id), operator.id);
        notify('stock', `Stock mis à jour depuis achat #${req.params.id}`, 'achats', Number(req.params.id), operator.id);
      }
      logAudit('achats', Number(req.params.id), 'UPDATE', old, req.body, 'PURCHASE_UPDATE', operator.id);
      res.json({ success: true });
    } catch (e: any) {
      res.status(500).json({ error: e.message });
    }
  });

  app.post('/api/achats/:id/items', (req, res) => {
    const operator = requireRoles(req, res, ['pharmacien']);
    if (!operator) return;
    try {
      const purchase = db.prepare('SELECT * FROM achats WHERE id = ?').get(req.params.id) as any;
      if (!purchase) return res.status(404).json({ error: 'NOT_FOUND' });
      if (purchase.statut === 'valide') return res.status(400).json({ error: 'PURCHASE_LOCKED' });
      const qty = Math.max(1, Number(req.body.quantite) || 1);
      const unite = req.body.unite || 'boite';
      const quantiteUnitesEquivalent = computeUnitsEquivalent(Number(req.body.medicament_id), qty, unite);
      const prixUnitaire = Number(req.body.prix_unitaire_achat || 0);
      const montantL = Math.round(qty * prixUnitaire * 100) / 100;
      db.prepare(`
        INSERT INTO achat_items (
          achat_id, medicament_id, quantite, unite, quantite_unites_equivalent,
          prix_unitaire_achat, montant_ligne, date_peremption, lot, notes
        )
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `).run(
        req.params.id,
        req.body.medicament_id,
        qty,
        unite,
        quantiteUnitesEquivalent,
        prixUnitaire,
        montantL,
        req.body.date_peremption || null,
        req.body.lot || null,
        req.body.notes || null
      );
      logAudit('achat_items', Number(req.params.id), 'CREATE', null, req.body, 'PURCHASE_ITEM_CREATE', operator.id);
      res.json({ success: true });
    } catch (e: any) {
      res.status(500).json({ error: e.message });
    }
  });

  app.delete('/api/achat-items/:id', (req, res) => {
    const operator = requireRoles(req, res, ['pharmacien']);
    if (!operator) return;
    try {
      const item = db.prepare(`
        SELECT ai.*, a.statut
        FROM achat_items ai
        JOIN achats a ON a.id = ai.achat_id
        WHERE ai.id = ?
      `).get(req.params.id) as any;
      if (!item) return res.status(404).json({ error: 'NOT_FOUND' });
      if (item.statut === 'valide') return res.status(400).json({ error: 'PURCHASE_LOCKED' });
      db.prepare('DELETE FROM achat_items WHERE id = ?').run(req.params.id);
      logAudit('achat_items', Number(req.params.id), 'DELETE', item, null, 'PURCHASE_ITEM_DELETE', operator.id);
      res.json({ success: true });
    } catch (e: any) {
      res.status(500).json({ error: e.message });
    }
  });

  app.get('/api/ventes', (req, res) => {
    try {
      const statut = req.query?.statut ? String(req.query.statut) : '';
      const q = String(req.query?.q || '')
        .trim()
        .toLowerCase();
      const clauses: string[] = ['1=1'];
      const params: (string | number)[] = [];
      if (statut && ['brouillon', 'validee', 'cloturee', 'annulee'].includes(statut)) {
        clauses.push('v.statut = ?');
        params.push(statut);
      }
      if (q) {
        clauses.push(
          '(LOWER(COALESCE(p.nom, \'\')) LIKE ? OR LOWER(COALESCE(p.prenom, \'\')) LIKE ? OR LOWER(COALESCE(v.code_vente, \'\')) LIKE ? OR CAST(v.id AS TEXT) LIKE ?)'
        );
        const like = `%${q}%`;
        params.push(like, like, like, like);
      }
      const where = clauses.join(' AND ');
      const list = db.prepare(`
        SELECT
          v.*,
          p.nom as patient_nom,
          p.prenom as patient_prenom,
          COALESCE(SUM(vi.montant_ligne), 0) as montant_total
        FROM ventes v
        JOIN patients p ON p.id = v.patient_id
        LEFT JOIN vente_items vi ON vi.vente_id = v.id
        WHERE ${where}
        GROUP BY v.id
        ORDER BY v.date_vente DESC
        LIMIT 500
      `).all(...params);
      res.json(list);
    } catch (e: any) {
      res.status(500).json({ error: e.message });
    }
  });

  app.get('/api/ventes/:id', (req, res) => {
    try {
      const detail = buildSaleDetail(Number(req.params.id));
      if (!detail) return res.status(404).json({ error: 'NOT_FOUND' });
      res.json(detail);
    } catch (e: any) {
      res.status(500).json({ error: e.message });
    }
  });

  app.post('/api/ventes', (req, res) => {
    const operator = requireRoles(req, res, ['pharmacien']);
    if (!operator) return;
    try {
      if (!req.body.patient_id) return res.status(400).json({ error: 'PATIENT_REQUIRED' });
      const result = db.prepare(`
        INSERT INTO ventes (code_vente, patient_id, consultation_id, visit_id, statut, notes, created_by, updated_by)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?)
      `).run(
        req.body.code_vente || `VTE-${Date.now()}`,
        req.body.patient_id,
        req.body.consultation_id || null,
        req.body.visit_id || null,
        req.body.statut || 'brouillon',
        req.body.notes || null,
        operator.id,
        operator.id
      );
      logAudit('ventes', Number(result.lastInsertRowid), 'CREATE', null, req.body, 'SALE_CREATE', operator.id);
      res.json({ id: result.lastInsertRowid });
    } catch (e: any) {
      res.status(500).json({ error: e.message });
    }
  });

  app.put('/api/ventes/:id', (req, res) => {
    const operator = requireRoles(req, res, ['pharmacien']);
    if (!operator) return;
    try {
      const old = db.prepare('SELECT * FROM ventes WHERE id = ?').get(req.params.id) as any;
      if (!old) return res.status(404).json({ error: 'NOT_FOUND' });
      if (old.statut === 'cloturee' && req.body.statut && req.body.statut !== old.statut) {
        return res.status(400).json({ error: 'SALE_CLOSED_NO_STATUS_CHANGE' });
      }
      const patientId = req.body.patient_id != null ? Number(req.body.patient_id) : Number(old.patient_id);
      const visitIdPre = req.body.visit_id !== undefined ? (req.body.visit_id ? Number(req.body.visit_id) : null) : (old.visit_id ?? null);
      const consIdPre = req.body.consultation_id !== undefined ? (req.body.consultation_id ? Number(req.body.consultation_id) : null) : (old.consultation_id ?? null);
      if (old.statut === 'cloturee') {
        if (
          Number(patientId) !== Number(old.patient_id) ||
          String(visitIdPre ?? '') !== String(old.visit_id ?? '') ||
          String(consIdPre ?? '') !== String(old.consultation_id ?? '')
        ) {
          return res.status(400).json({ error: 'SALE_LOCKED' });
        }
      }
      if (!patientId) {
        return res.status(400).json({ error: 'PATIENT_REQUIRED' });
      }
      const pat = db.prepare('SELECT id FROM patients WHERE id = ? AND actif = 1').get(patientId);
      if (!pat) {
        return res.status(400).json({ error: 'PATIENT_NOT_FOUND' });
      }
      const visitId = visitIdPre;
      const consId = consIdPre;
      const statut = req.body.statut || old.statut;
      const notes = req.body.notes !== undefined ? (req.body.notes || null) : (old.notes || null);
      const codeVente = req.body.code_vente !== undefined ? req.body.code_vente : old.code_vente;
      db.prepare(`
        UPDATE ventes
        SET code_vente = ?, patient_id = ?, visit_id = ?, consultation_id = ?, statut = ?, notes = ?,
            updated_by = ?, updated_at = CURRENT_TIMESTAMP
        WHERE id = ?
      `).run(
        codeVente || `VTE-${old.id}`,
        patientId,
        visitId,
        consId,
        statut,
        notes,
        operator.id,
        req.params.id
      );
      logAudit('ventes', Number(req.params.id), 'UPDATE', old, req.body, 'SALE_UPDATE', operator.id);
      res.json({ success: true });
    } catch (e: any) {
      res.status(500).json({ error: e.message });
    }
  });

  app.post('/api/ventes/:id/items', (req, res) => {
    const operator = requireRoles(req, res, ['pharmacien']);
    if (!operator) return;
    try {
      const sale = db.prepare('SELECT * FROM ventes WHERE id = ?').get(req.params.id) as any;
      if (!sale) return res.status(404).json({ error: 'NOT_FOUND' });
      if (sale.statut === 'cloturee') return res.status(400).json({ error: 'SALE_LOCKED' });
      const med = db.prepare('SELECT * FROM medicaments WHERE id = ?').get(req.body.medicament_id) as any;
      if (!med) return res.status(404).json({ error: 'MEDICAMENT_NOT_FOUND' });
      const qty = Math.max(1, Number(req.body.quantite) || 1);
      const unite = req.body.unite || 'unite';
      const quantiteUnitesEquivalent = computeUnitsEquivalent(Number(req.body.medicament_id), qty, unite);
      const prixReference = Number(med.prix_vente_defaut || 0);
      const prixUnitaire = Number(req.body.prix_unitaire ?? prixReference);
      const montantLigne = Math.round(qty * prixUnitaire * 100) / 100;
      db.prepare(`
        INSERT INTO vente_items (
          vente_id, medicament_id, quantite, unite, quantite_unites_equivalent,
          prix_unitaire, prix_reference, prix_modifie, motif_modification_prix, montant_ligne, notes
        )
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `).run(
        req.params.id,
        req.body.medicament_id,
        qty,
        unite,
        quantiteUnitesEquivalent,
        prixUnitaire,
        prixReference,
        prixUnitaire !== prixReference ? 1 : 0,
        req.body.motif_modification_prix || null,
        montantLigne,
        req.body.notes || null
      );
      logAudit('vente_items', Number(req.params.id), 'CREATE', null, req.body, 'SALE_ITEM_CREATE', operator.id);
      res.json({ success: true });
    } catch (e: any) {
      res.status(500).json({ error: e.message });
    }
  });

  app.delete('/api/vente-items/:id', (req, res) => {
    const operator = requireRoles(req, res, ['pharmacien']);
    if (!operator) return;
    try {
      const item = db.prepare(`
        SELECT vi.*, v.statut
        FROM vente_items vi
        JOIN ventes v ON v.id = vi.vente_id
        WHERE vi.id = ?
      `).get(req.params.id) as any;
      if (!item) return res.status(404).json({ error: 'NOT_FOUND' });
      if (item.statut === 'cloturee') return res.status(400).json({ error: 'SALE_LOCKED' });
      db.prepare('DELETE FROM vente_items WHERE id = ?').run(req.params.id);
      logAudit('vente_items', Number(req.params.id), 'DELETE', item, null, 'SALE_ITEM_DELETE', operator.id);
      res.json({ success: true });
    } catch (e: any) {
      res.status(500).json({ error: e.message });
    }
  });

  app.get('/api/delivrances', (req, res) => {
    try {
      const statut = req.query?.statut ? String(req.query.statut) : '';
      const q = String(req.query?.q || '')
        .trim()
        .toLowerCase();
      const stockF = String(req.query?.stock || '').toLowerCase();
      const clauses: string[] = ['1=1'];
      const params: (string | number)[] = [];
      if (statut && ['brouillon', 'validee', 'annulee'].includes(statut)) {
        clauses.push('d.statut = ?');
        params.push(statut);
      }
      if (q) {
        clauses.push(
          '(LOWER(COALESCE(p.nom, \'\')) LIKE ? OR LOWER(COALESCE(p.prenom, \'\')) LIKE ? OR LOWER(COALESCE(d.code_delivrance, \'\')) LIKE ? OR CAST(d.id AS TEXT) LIKE ?)'
        );
        const like = `%${q}%`;
        params.push(like, like, like, like);
      }
      if (stockF === 'applied' || stockF === '1') {
        clauses.push('d.stock_applique = 1');
      } else if (stockF === 'pending' || stockF === '0') {
        clauses.push('COALESCE(d.stock_applique, 0) = 0');
      }
      const where = clauses.join(' AND ');
      const list = db.prepare(`
        SELECT
          d.*,
          p.nom as patient_nom,
          p.prenom as patient_prenom,
          COALESCE(SUM(di.montant_ligne), 0) as montant_total,
          COUNT(di.id) as lignes_count
        FROM delivrances d
        JOIN patients p ON p.id = d.patient_id
        LEFT JOIN delivrance_items di ON di.delivrance_id = d.id
        WHERE ${where}
        GROUP BY d.id
        ORDER BY d.date_delivrance DESC
        LIMIT 500
      `).all(...params);
      res.json(list);
    } catch (e: any) {
      res.status(500).json({ error: e.message });
    }
  });

  app.get('/api/delivrances/:id', (req, res) => {
    try {
      const detail = buildDeliveryDetail(Number(req.params.id));
      if (!detail) return res.status(404).json({ error: 'NOT_FOUND' });
      res.json(detail);
    } catch (e: any) {
      res.status(500).json({ error: e.message });
    }
  });

  app.post('/api/delivrances', (req, res) => {
    const operator = requireRoles(req, res, ['pharmacien']);
    if (!operator) return;
    try {
      const prescription = req.body.prescription_id
        ? db.prepare('SELECT * FROM prescriptions WHERE id = ?').get(req.body.prescription_id)
        : null;
      const sale = req.body.vente_id
        ? db.prepare('SELECT * FROM ventes WHERE id = ?').get(req.body.vente_id)
        : null;
      const patientId = req.body.patient_id || (prescription as any)?.patient_id || (sale as any)?.patient_id;
      if (!patientId) return res.status(400).json({ error: 'PATIENT_REQUIRED' });
      const result = db.prepare(`
        INSERT INTO delivrances (
          code_delivrance, prescription_id, vente_id, visit_id, patient_id, statut, notes, created_by, updated_by
        )
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
      `).run(
        req.body.code_delivrance || `DEL-${Date.now()}`,
        req.body.prescription_id || null,
        req.body.vente_id || null,
        req.body.visit_id || (prescription as any)?.visit_id || (sale as any)?.visit_id || null,
        patientId,
        req.body.statut || 'brouillon',
        req.body.notes || null,
        operator.id,
        operator.id
      );
      if ((req.body.statut || 'brouillon') === 'validee') {
        applyDeliveryStock(Number(result.lastInsertRowid), operator.id);
        try {
          injectDelivranceLines(Number(result.lastInsertRowid), operator.id);
        } catch (err: any) {
          console.error(`[billing] injectDelivranceLines failed for new delivrance:`, err?.message);
        }
      }
      logAudit('delivrances', Number(result.lastInsertRowid), 'CREATE', null, req.body, 'DELIVERY_CREATE', operator.id);
      res.json({ id: result.lastInsertRowid });
    } catch (e: any) {
      res.status(500).json({ error: e.message });
    }
  });

  app.put('/api/delivrances/:id', (req, res) => {
    const operator = requireRoles(req, res, ['pharmacien']);
    if (!operator) return;
    try {
      const old = db.prepare('SELECT * FROM delivrances WHERE id = ?').get(req.params.id) as any;
      if (!old) return res.status(404).json({ error: 'NOT_FOUND' });
      if (old.statut === 'validee') {
        const notes = req.body.notes !== undefined ? (req.body.notes || null) : (old.notes || null);
        db.prepare(`
          UPDATE delivrances
          SET notes = ?, updated_by = ?, updated_at = CURRENT_TIMESTAMP
          WHERE id = ?
        `).run(notes, operator.id, req.params.id);
        logAudit('delivrances', Number(req.params.id), 'UPDATE', old, req.body, 'DELIVERY_UPDATE', operator.id);
        return res.json({ success: true });
      }
      const patientId = req.body.patient_id != null ? Number(req.body.patient_id) : Number(old.patient_id);
      if (!patientId) {
        return res.status(400).json({ error: 'PATIENT_REQUIRED' });
      }
      const pat = db.prepare('SELECT id FROM patients WHERE id = ? AND actif = 1').get(patientId);
      if (!pat) {
        return res.status(400).json({ error: 'PATIENT_NOT_FOUND' });
      }
      const prescriptionId =
        req.body.prescription_id !== undefined
          ? req.body.prescription_id
            ? Number(req.body.prescription_id)
            : null
          : (old.prescription_id ?? null);
      const venteId =
        req.body.vente_id !== undefined ? (req.body.vente_id ? Number(req.body.vente_id) : null) : (old.vente_id ?? null);
      const visitId =
        req.body.visit_id !== undefined ? (req.body.visit_id ? Number(req.body.visit_id) : null) : (old.visit_id ?? null);
      const newStatus = req.body.statut || old.statut;
      const notes = req.body.notes !== undefined ? (req.body.notes || null) : (old.notes || null);
      const codeDel = req.body.code_delivrance !== undefined ? req.body.code_delivrance : old.code_delivrance;
      db.prepare(`
        UPDATE delivrances
        SET code_delivrance = ?, patient_id = ?, prescription_id = ?, vente_id = ?, visit_id = ?,
            statut = ?, notes = ?, updated_by = ?, updated_at = CURRENT_TIMESTAMP
        WHERE id = ?
      `).run(
        codeDel || `DEL-${old.id}`,
        patientId,
        prescriptionId,
        venteId,
        visitId,
        newStatus,
        notes,
        operator.id,
        req.params.id
      );
      if (old.statut !== 'validee' && newStatus === 'validee') {
        applyDeliveryStock(Number(req.params.id), operator.id);
        try {
          injectDelivranceLines(Number(req.params.id), operator.id);
        } catch (err: any) {
          console.error(`[billing] injectDelivranceLines failed for delivrance ${req.params.id}:`, err?.message);
        }
      }
      logAudit('delivrances', Number(req.params.id), 'UPDATE', old, req.body, 'DELIVERY_UPDATE', operator.id);
      res.json({ success: true });
    } catch (e: any) {
      res.status(500).json({ error: e.message });
    }
  });

  app.post('/api/delivrances/:id/items', (req, res) => {
    const operator = requireRoles(req, res, ['pharmacien']);
    if (!operator) return;
    try {
      const delivery = db.prepare('SELECT * FROM delivrances WHERE id = ?').get(req.params.id) as any;
      if (!delivery) return res.status(404).json({ error: 'NOT_FOUND' });
      if (delivery.statut === 'validee') return res.status(400).json({ error: 'DELIVERY_LOCKED' });
      const qty = Math.max(1, Number(req.body.quantite) || 1);
      const unite = req.body.unite || 'unite';
      const prescItemId = req.body.prescription_item_id ? Number(req.body.prescription_item_id) : null;
      if (prescItemId && delivery.prescription_id) {
        const pit = db.prepare(
          'SELECT id FROM prescription_items WHERE id = ? AND prescription_id = ?'
        ).get(prescItemId, delivery.prescription_id);
        if (!pit) return res.status(400).json({ error: 'PRESCRIPTION_ITEM_MISMATCH' });
      } else if (prescItemId && !delivery.prescription_id) {
        return res.status(400).json({ error: 'DELIVERY_WITHOUT_PRESCRIPTION' });
      }
      const quantiteUnitesEquivalent = computeUnitsEquivalent(Number(req.body.medicament_id), qty, unite);
      const montantL = Math.round(Number(req.body.montant_ligne || 0) * 100) / 100;
      db.prepare(`
        INSERT INTO delivrance_items (
          delivrance_id, medicament_id, prescription_item_id, quantite, unite, quantite_unites_equivalent, montant_ligne, notes
        )
        VALUES (?, ?, ?, ?, ?, ?, ?, ?)
      `).run(
        req.params.id,
        req.body.medicament_id,
        prescItemId,
        qty,
        unite,
        quantiteUnitesEquivalent,
        montantL,
        req.body.notes || null
      );
      logAudit('delivrance_items', Number(req.params.id), 'CREATE', null, req.body, 'DELIVERY_ITEM_CREATE', operator.id);
      res.json({ success: true });
    } catch (e: any) {
      res.status(500).json({ error: e.message });
    }
  });

  app.delete('/api/delivrance-items/:id', (req, res) => {
    const operator = requireRoles(req, res, ['pharmacien']);
    if (!operator) return;
    try {
      const item = db.prepare(`
        SELECT di.*, d.statut
        FROM delivrance_items di
        JOIN delivrances d ON d.id = di.delivrance_id
        WHERE di.id = ?
      `).get(req.params.id) as any;
      if (!item) return res.status(404).json({ error: 'NOT_FOUND' });
      if (item.statut === 'validee') return res.status(400).json({ error: 'DELIVERY_LOCKED' });
      db.prepare('DELETE FROM delivrance_items WHERE id = ?').run(req.params.id);
      logAudit('delivrance_items', Number(req.params.id), 'DELETE', item, null, 'DELIVERY_ITEM_DELETE', operator.id);
      res.json({ success: true });
    } catch (e: any) {
      res.status(500).json({ error: e.message });
    }
  });

  // Patients
  app.get('/api/patients', (req, res) => {
    const search = req.query.search ? `%${String(req.query.search).trim()}%` : null;
    const list = db.prepare(`
      SELECT
        p.*,
        (
          SELECT c.poids
          FROM consultations c
          WHERE c.patient_id = p.id AND c.poids IS NOT NULL
          ORDER BY c.date_consultation DESC, c.id DESC
          LIMIT 1
        ) AS poids,
        (
          SELECT c.taille
          FROM consultations c
          WHERE c.patient_id = p.id AND c.taille IS NOT NULL
          ORDER BY c.date_consultation DESC, c.id DESC
          LIMIT 1
        ) AS taille
      FROM patients p
      WHERE p.actif = 1
        AND (
          ? IS NULL
          OR p.code_patient LIKE ?
          OR p.nom LIKE ?
          OR p.prenom LIKE ?
          OR p.telephone LIKE ?
          OR p.telephone_secondaire LIKE ?
          OR p.email LIKE ?
          OR p.ville LIKE ?
          OR p.personne_contact_nom LIKE ?
        )
      ORDER BY p.nom ASC
    `).all(search, search, search, search, search, search, search, search, search);
    res.json(list);
  });

  app.get('/api/patients/:id/clinical-summary', (req, res) => {
    try {
      const patientId = Number(req.params.id);
      const patient = db.prepare('SELECT * FROM patients WHERE id = ?').get(patientId);
      if (!patient) return res.status(404).json({ error: 'NOT_FOUND' });

      const history = db.prepare(`
        ${consultationSelect}
        WHERE c.patient_id = ?
        ORDER BY c.date_consultation DESC, c.id DESC
        LIMIT 6
      `).all(patientId);

      const prescriptions = db.prepare(`
        SELECT pr.*, u.nom as prescripteur_nom
        FROM prescriptions pr
        LEFT JOIN users u ON u.id = pr.prescripteur_id
        WHERE pr.patient_id = ?
        ORDER BY pr.date_prescription DESC, pr.id DESC
        LIMIT 4
      `).all(patientId);

      const activeVisit = db.prepare(`
        SELECT v.*, s.nom as current_service_nom
        FROM visites v
        LEFT JOIN services s ON s.id = v.current_service_id
        WHERE v.patient_id = ? AND v.statut = 'active'
        ORDER BY v.arrival_at DESC, v.id DESC
        LIMIT 1
      `).get(patientId);

      const latestVitals = db.prepare(`
        SELECT temperature, poids, taille, tension, pulse, respiratory_rate, spo2, pain_scale, bmi, date_consultation
        FROM consultations
        WHERE patient_id = ?
          AND (
            temperature IS NOT NULL OR poids IS NOT NULL OR taille IS NOT NULL OR tension IS NOT NULL
            OR pulse IS NOT NULL OR respiratory_rate IS NOT NULL OR spo2 IS NOT NULL OR pain_scale IS NOT NULL OR bmi IS NOT NULL
          )
        ORDER BY date_consultation DESC, id DESC
        LIMIT 1
      `).get(patientId);

      res.json({ patient, activeVisit, latestVitals, history, prescriptions });
    } catch (e) {
      console.error(e);
      res.status(500).json({ error: 'DB_ERROR' });
    }
  });

  app.get('/api/consultations', (req, res) => {
    try {
      const scope = req.query.scope === 'today' ? 'today' : 'all';
      const patientId = req.query.patient_id ? Number(req.query.patient_id) : null;
      const medecinId = req.query.medecin_id ? Number(req.query.medecin_id) : null;
      const statut = req.query.statut ? String(req.query.statut).trim() : null;
      const dateFrom = req.query.date_from ? String(req.query.date_from).trim() : null;
      const dateTo = req.query.date_to ? String(req.query.date_to).trim() : null;
      const where: string[] = [];
      const params: any[] = [];
      if (dateFrom) {
        where.push(`date(c.date_consultation) >= date(?)`);
        params.push(dateFrom);
      }
      if (dateTo) {
        where.push(`date(c.date_consultation) <= date(?)`);
        params.push(dateTo);
      }
      if (!dateFrom && !dateTo && scope === 'today') {
        where.push(`date(c.date_consultation) = date('now', 'localtime')`);
      }
      if (patientId && Number.isFinite(patientId)) {
        where.push('c.patient_id = ?');
        params.push(patientId);
      }
      if (medecinId && Number.isFinite(medecinId)) {
        where.push('c.medecin_id = ?');
        params.push(medecinId);
      }
      if (statut && ['brouillon', 'validee', 'cloturee'].includes(statut)) {
        where.push('c.statut = ?');
        params.push(statut);
      }
      const whereSql = where.length ? ` WHERE ${where.join(' AND ')}` : '';
      const list = db.prepare(`
        ${consultationSelect}
        ${whereSql}
        ORDER BY c.date_consultation DESC, c.id DESC
      `).all(...params);
      res.json(list);
    } catch (e) {
      console.error(e);
      res.status(500).json({ error: 'DB_ERROR' });
    }
  });

  app.get('/api/consultations/:id', (req, res) => {
    try {
      const consultation = db.prepare(`
        ${consultationSelect}
        WHERE c.id = ?
      `).get(req.params.id) as any;

      if (!consultation) {
        return res.status(404).json({ error: 'NOT_FOUND' });
      }

      const patient = db.prepare('SELECT * FROM patients WHERE id = ?').get(consultation.patient_id);
      const actes = db.prepare(`
        SELECT 
          ca.*,
          a.nom as acte_nom
        FROM consultation_actes ca
        JOIN actes a ON a.id = ca.acte_id
        WHERE ca.consultation_id = ?
        ORDER BY ca.created_at ASC
      `).all(req.params.id);

      res.json({
        ...consultation,
        patient,
        actes
      });
    } catch (e) {
      console.error(e);
      res.status(500).json({ error: 'DB_ERROR' });
    }
  });

  // Consultations - POST
  app.post('/api/consultations', (req, res) => {
    try {
      const operator = getOperator(req);
      const {
        patient_id,
        visit_id,
        medecin_id,
        motif,
        notes,
        statut,
        priorite,
        temperature,
        poids,
        taille,
        tension,
        diagnostic,
        orientation,
        chief_complaint,
        history_present_illness,
        review_systems,
        objective_exam,
        assessment_plan,
        instructions,
        allergies_snapshot,
        antecedents_snapshot,
        red_flags,
        clinical_orders,
        patient_education,
        pulse,
        respiratory_rate,
        spo2,
        pain_scale,
        bmi,
        followup_date,
        facture_mode,
        vente_mode,
        rendezvous_mode,
        examens_demandes,
        est_annule,
      } = req.body;
      const error = validateConsultationPayload({
        ...req.body,
        statut: statut || 'brouillon',
        facture_mode: normalizeActionMode(facture_mode),
        vente_mode: normalizeActionMode(vente_mode),
        rendezvous_mode: normalizeActionMode(rendezvous_mode, true)
      });
      if (error) {
        return res.status(400).json({ error });
      }

      const finalStatus = statut || 'brouillon';
      const estAnn = Number(est_annule) === 1 ? 1 : 0;
      const result = db.prepare(`
        INSERT INTO consultations (
          patient_id, visit_id, medecin_id, created_by, updated_by, motif, notes, statut, priorite, temperature, poids, taille, tension,
          diagnostic, orientation, chief_complaint, history_present_illness, review_systems, objective_exam, assessment_plan, instructions,
          allergies_snapshot, antecedents_snapshot, red_flags, clinical_orders, patient_education, examens_demandes, est_annule,
          pulse, respiratory_rate, spo2, pain_scale, bmi, followup_date, facture_mode, vente_mode, rendezvous_mode,
          date_consultation, date_validation, date_cloture
        )
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, CURRENT_TIMESTAMP, ?, ?)
      `).run(
        patient_id,
        visit_id || null,
        medecin_id || operator?.id || 1,
        operator?.id || 1,
        operator?.id || 1,
        motif,
        notes,
        finalStatus,
        priorite || 'routine',
        temperature ?? null,
        poids ?? null,
        taille ?? null,
        tension || null,
        diagnostic || null,
        orientation || null,
        chief_complaint || null,
        history_present_illness || null,
        review_systems || null,
        objective_exam || null,
        assessment_plan || null,
        instructions || null,
        allergies_snapshot || null,
        antecedents_snapshot || null,
        red_flags || null,
        clinical_orders || null,
        patient_education || null,
        examens_demandes || null,
        estAnn,
        pulse ?? null,
        respiratory_rate || null,
        spo2 ?? null,
        pain_scale ?? null,
        bmi ?? null,
        followup_date || null,
        normalizeActionMode(facture_mode),
        normalizeActionMode(vente_mode),
        normalizeActionMode(rendezvous_mode, true),
        finalStatus === 'validee' || finalStatus === 'cloturee' ? new Date().toISOString() : null,
        finalStatus === 'cloturee' ? new Date().toISOString() : null
      );
      
      const newId = result.lastInsertRowid as number;
      if (visit_id) {
        const consultationService = getServiceBySlug('consultation');
        if (consultationService?.id) {
          db.prepare(`
            UPDATE visites
            SET current_service_id = ?, updated_by = ?, updated_at = CURRENT_TIMESTAMP
            WHERE id = ?
          `).run(consultationService.id, operator?.id || 1, visit_id);
        }
      }
      logAudit('consultations', newId, 'CREATE', null, req.body, 'CONSULTATION_CREATE', operator?.id || 1);
      res.json({ id: newId });
    } catch (e: any) {
      res.status(500).json({ error: e.message });
    }
  });

  app.put('/api/consultations/:id', (req, res) => {
    try {
      const operator = getOperator(req);
      const { id } = req.params;
      const old = db.prepare('SELECT * FROM consultations WHERE id = ?').get(id) as any;
      if (!old) {
        return res.status(404).json({ error: 'NOT_FOUND' });
      }

      const payload = {
        ...old,
        ...req.body,
        facture_mode: normalizeActionMode(req.body.facture_mode ?? old.facture_mode),
        vente_mode: normalizeActionMode(req.body.vente_mode ?? old.vente_mode),
        rendezvous_mode: normalizeActionMode(req.body.rendezvous_mode ?? old.rendezvous_mode, true),
        est_annule: req.body.est_annule !== undefined ? (Number(req.body.est_annule) === 1 ? 1 : 0) : old.est_annule,
      };
      const error = validateConsultationPayload(payload, old.statut);
      if (error) {
        return res.status(400).json({ error });
      }

      const validationDate =
        old.statut !== 'validee' && old.statut !== 'cloturee' && payload.statut === 'validee'
          ? new Date().toISOString()
          : old.date_validation;
      const closureDate =
        old.statut !== 'cloturee' && payload.statut === 'cloturee'
          ? new Date().toISOString()
          : payload.statut === 'cloturee'
            ? old.date_cloture || new Date().toISOString()
            : null;
      
      db.prepare(`
        UPDATE consultations 
        SET patient_id = ?, visit_id = ?, medecin_id = ?, motif = ?, notes = ?, statut = ?, priorite = ?, temperature = ?, poids = ?, taille = ?, tension = ?,
            diagnostic = ?, orientation = ?, chief_complaint = ?, history_present_illness = ?, review_systems = ?, objective_exam = ?, assessment_plan = ?,
            instructions = ?, allergies_snapshot = ?, antecedents_snapshot = ?, red_flags = ?, clinical_orders = ?, patient_education = ?,
            examens_demandes = ?, est_annule = ?, pulse = ?, respiratory_rate = ?, spo2 = ?, pain_scale = ?, bmi = ?, followup_date = ?,
            facture_mode = ?, vente_mode = ?, rendezvous_mode = ?, date_validation = ?, date_cloture = ?, updated_by = ?, updated_at = CURRENT_TIMESTAMP
        WHERE id = ?
      `).run(
        payload.patient_id,
        payload.visit_id || old.visit_id || null,
        payload.medecin_id || operator?.id || 1,
        payload.motif,
        payload.notes,
        payload.statut,
        payload.priorite || 'routine',
        payload.temperature ?? null,
        payload.poids ?? null,
        payload.taille ?? null,
        payload.tension || null,
        payload.diagnostic || null,
        payload.orientation || null,
        payload.chief_complaint || null,
        payload.history_present_illness || null,
        payload.review_systems || null,
        payload.objective_exam || null,
        payload.assessment_plan || null,
        payload.instructions || null,
        payload.allergies_snapshot || null,
        payload.antecedents_snapshot || null,
        payload.red_flags || null,
        payload.clinical_orders || null,
        payload.patient_education || null,
        payload.examens_demandes ?? null,
        payload.est_annule ?? 0,
        payload.pulse ?? null,
        payload.respiratory_rate || null,
        payload.spo2 ?? null,
        payload.pain_scale ?? null,
        payload.bmi ?? null,
        payload.followup_date || null,
        payload.facture_mode,
        payload.vente_mode,
        payload.rendezvous_mode,
        validationDate,
        closureDate,
        operator?.id || 1,
        id
      );
      
      // Injection des lignes de facturation si la consultation vient d'être validée
      const updatedStatus = req.body.statut ?? old.statut;
      if (old.statut !== 'validee' && updatedStatus === 'validee') {
        try {
          injectConsultationLines(Number(req.params.id), operator?.id || 1);
        } catch (err: any) {
          console.error(`[billing] injectConsultationLines failed for consultation ${req.params.id}:`, err?.message);
        }
      }

      logAudit('consultations', Number(id), 'UPDATE', old, req.body, 'CONSULTATION_UPDATE', operator?.id || 1);
      res.json({ success: true });
    } catch (e: any) {
      res.status(500).json({ error: e.message });
    }
  });

  app.post('/api/consultations/:id/actes', (req, res) => {
    try {
      const operator = getOperator(req);
      const consultation = db.prepare('SELECT * FROM consultations WHERE id = ?').get(req.params.id) as any;
      if (!consultation) return res.status(404).json({ error: 'NOT_FOUND' });

      const { acte_id, quantite, prix_unitaire, notes } = req.body;
      const acte = db.prepare('SELECT * FROM actes WHERE id = ?').get(acte_id) as any;
      if (!acte) return res.status(404).json({ error: 'ACT_NOT_FOUND' });

      const qty = Math.max(1, Number(quantite) || 1);
      const unitPrice = Number(prix_unitaire ?? acte.prix_base ?? 0);
      const total = qty * unitPrice;

      db.prepare(`
        INSERT INTO consultation_actes (
          consultation_id, acte_id, quantite, prix_unitaire, montant_total, notes, saisi_par
        ) VALUES (?, ?, ?, ?, ?, ?, ?)
      `).run(req.params.id, acte_id, qty, unitPrice, total, notes || null, operator?.id || 1);

      logAudit('consultation_actes', Number(req.params.id), 'CREATE', null, req.body, 'CONSULTATION_ACT_CREATE', operator?.id || 1);
      res.json({ success: true });
    } catch (e: any) {
      res.status(500).json({ error: e.message });
    }
  });

  app.delete('/api/consultation-actes/:id', (req, res) => {
    try {
      const operator = getOperator(req);
      const old = db.prepare('SELECT * FROM consultation_actes WHERE id = ?').get(req.params.id);
      db.prepare('DELETE FROM consultation_actes WHERE id = ?').run(req.params.id);
      logAudit('consultation_actes', Number(req.params.id), 'DELETE', old, null, 'CONSULTATION_ACT_DELETE', operator?.id || 1);
      res.json({ success: true });
    } catch (e: any) {
      res.status(500).json({ error: e.message });
    }
  });

  app.post('/api/consultations/:id/facture', (req, res) => {
    try {
      const operator = getOperator(req);
      const consultation = db.prepare(`
        SELECT c.*, p.nom as patient_nom, p.prenom as patient_prenom
        FROM consultations c
        JOIN patients p ON p.id = c.patient_id
        WHERE c.id = ?
      `).get(req.params.id) as any;
      if (!consultation) return res.status(404).json({ error: 'NOT_FOUND' });

      const existing = db.prepare('SELECT id FROM factures WHERE consultation_id = ?').get(req.params.id) as any;
      if (existing) return res.json({ id: existing.id, reused: true });

      const result = db.prepare(`
        INSERT INTO factures (
          patient_id, consultation_id, visit_id, code_facture, montant_total_net, montant_total_brut,
          statut, notes, date_facture, created_by, updated_by
        )
        VALUES (?, ?, ?, ?, 0, 0, 'brouillon', ?, CURRENT_TIMESTAMP, ?, ?)
      `).run(
        consultation.patient_id,
        req.params.id,
        consultation.visit_id || null,
        `FAC-${Date.now()}`,
        `Facture auto générée pour consultation #${req.params.id}`,
        operator?.id || 1,
        operator?.id || 1
      );

      const factureId = Number(result.lastInsertRowid);
      const actes = db.prepare(`
        SELECT ca.*, a.nom as acte_nom
        FROM consultation_actes ca
        JOIN actes a ON a.id = ca.acte_id
        WHERE ca.consultation_id = ?
      `).all(req.params.id) as any[];
      for (const acte of actes) {
        db.prepare(`
          INSERT INTO facture_items (
            facture_id, type_ligne, reference_type, reference_id, description, quantite, prix_unitaire, montant_ligne
          )
          VALUES (?, 'acte', 'consultation_acte', ?, ?, ?, ?, ?)
        `).run(factureId, acte.id, acte.acte_nom, acte.quantite, acte.prix_unitaire, acte.montant_total);
      }
      recalculateInvoiceTotals(factureId);

      db.prepare(`
        UPDATE consultations
        SET facture_mode = 'created', updated_at = CURRENT_TIMESTAMP
        WHERE id = ?
      `).run(req.params.id);

      logAudit('factures', factureId, 'CREATE', null, { consultation_id: req.params.id }, 'INVOICE_CREATE_FROM_CONSULTATION', operator?.id || 1);
      res.json({ id: factureId });
    } catch (e: any) {
      res.status(500).json({ error: e.message });
    }
  });

  app.post('/api/consultations/:id/vente', (req, res) => {
    try {
      const operator = getOperator(req);
      const consultation = db.prepare('SELECT * FROM consultations WHERE id = ?').get(req.params.id) as any;
      if (!consultation) return res.status(404).json({ error: 'NOT_FOUND' });

      const existing = db.prepare('SELECT id FROM ventes WHERE consultation_id = ?').get(req.params.id) as any;
      if (existing) return res.json({ id: existing.id, reused: true });

      const result = db.prepare(`
        INSERT INTO ventes (patient_id, consultation_id, visit_id, code_vente, statut, notes, date_vente, created_by, updated_by)
        VALUES (?, ?, ?, ?, 'brouillon', ?, CURRENT_TIMESTAMP, ?, ?)
      `).run(
        consultation.patient_id,
        req.params.id,
        consultation.visit_id || null,
        `VTE-${Date.now()}`,
        `Vente liée à la consultation #${req.params.id}`,
        operator?.id || 1,
        operator?.id || 1
      );

      db.prepare(`
        UPDATE consultations
        SET vente_mode = 'created', updated_at = CURRENT_TIMESTAMP
        WHERE id = ?
      `).run(req.params.id);

      logAudit('ventes', Number(result.lastInsertRowid), 'CREATE', null, { consultation_id: req.params.id }, 'SALE_CREATE_FROM_CONSULTATION', operator?.id || 1);
      res.json({ id: result.lastInsertRowid });
    } catch (e: any) {
      res.status(500).json({ error: e.message });
    }
  });

  app.get('/api/factures', (req, res) => {
    try {
      const list = db.prepare(`
        SELECT
          f.*,
          p.nom as patient_nom,
          p.prenom as patient_prenom,
          COALESCE((SELECT SUM(pay.montant) FROM paiements pay WHERE pay.facture_id = f.id), 0) as montant_paye
        FROM factures f
        JOIN patients p ON f.patient_id = p.id
        ORDER BY f.date_facture DESC
      `).all();
      res.json(list.map((invoice: any) => ({
        ...invoice,
        solde_restant: Math.max(Number(invoice.montant_total_net || 0) - Number(invoice.montant_paye || 0), 0),
      })));
    } catch (e) {
      console.error(e);
      res.status(500).json({ error: 'DB_ERROR' });
    }
  });

  app.get('/api/factures/:id', (req, res) => {
    try {
      const detail = buildInvoiceDetail(Number(req.params.id));
      if (!detail) return res.status(404).json({ error: 'NOT_FOUND' });
      res.json(detail);
    } catch (e: any) {
      res.status(500).json({ error: e.message });
    }
  });

  app.post('/api/factures', (req, res) => {
    try {
      const operator = getOperator(req);
      const { patient_id, consultation_id, vente_id, visit_id, montant_total_net, statut, notes } = req.body;
      const result = db.prepare(`
        INSERT INTO factures (
          patient_id, consultation_id, vente_id, visit_id, code_facture, montant_total_net, montant_total_brut,
          statut, notes, date_facture, created_by, updated_by
        )
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, CURRENT_TIMESTAMP, ?, ?)
      `).run(
        patient_id,
        consultation_id || null,
        vente_id || null,
        visit_id || null,
        `FAC-${Date.now()}`,
        montant_total_net || 0,
        montant_total_net || 0,
        statut || 'brouillon',
        notes || null,
        operator?.id || 1,
        operator?.id || 1
      );
      
      const newId = result.lastInsertRowid as number;
      logAudit('factures', newId, 'CREATE', null, req.body, 'INVOICE_CREATE', operator?.id || 1);
      res.json({ id: newId });
    } catch (e: any) {
      res.status(500).json({ error: e.message });
    }
  });

  app.put('/api/factures/:id/annuler', (req, res) => {
    const operator = requireRoles(req, res, ['caissier', 'superviseur', 'admin']);
    if (!operator) return;
    try {
      const facture = db.prepare('SELECT * FROM factures WHERE id = ?').get(req.params.id) as any;
      if (!facture) return res.status(404).json({ error: 'NOT_FOUND' });
      if (facture.statut === 'payee') return res.status(400).json({ error: 'ALREADY_PAID' });
      if (facture.statut === 'annulee') return res.status(400).json({ error: 'ALREADY_CANCELLED' });

      const paid = db.prepare('SELECT COALESCE(SUM(montant),0) as t FROM paiements WHERE facture_id = ?').get(req.params.id) as any;
      if (Number(paid.t) > 0) return res.status(400).json({ error: 'HAS_PAYMENTS' });

      const motif = String(req.body?.motif || '').trim();
      if (!motif) return res.status(400).json({ error: 'MOTIF_REQUIRED' });

      db.prepare(`
        UPDATE factures
        SET statut = 'annulee', notes = ?, updated_by = ?, updated_at = CURRENT_TIMESTAMP
        WHERE id = ?
      `).run(`[ANNULÉ] ${motif}`, operator.id, req.params.id);

      logAudit('factures', Number(req.params.id), 'UPDATE', facture, { statut: 'annulee', motif }, 'INVOICE_CANCEL', operator.id);
      res.json({ success: true });
    } catch (e: any) {
      res.status(500).json({ error: e.message });
    }
  });

  app.put('/api/factures/:id', (req, res) => {
    try {
      const operator = getOperator(req);
      const { id } = req.params;
      const old = db.prepare('SELECT * FROM factures WHERE id = ?').get(id);
      const { statut, notes, remise } = req.body;
      
      db.prepare(`
        UPDATE factures 
        SET statut = ?, notes = ?, remise = ?, updated_by = ?, updated_at = CURRENT_TIMESTAMP
        WHERE id = ?
      `).run(statut, notes, remise, operator?.id || 1, id);
      recalculateInvoiceTotals(Number(id));
      
      logAudit('factures', Number(id), 'UPDATE', old, req.body, 'INVOICE_UPDATE', operator?.id || 1);
      res.json({ success: true });
    } catch (e: any) {
      res.status(500).json({ error: e.message });
    }
  });

  app.post('/api/factures/:id/items', (req, res) => {
    const operator = requireRoles(req, res, ['caissier']);
    if (!operator) return;
    try {
      const invoice = db.prepare('SELECT * FROM factures WHERE id = ?').get(req.params.id) as any;
      if (!invoice) return res.status(404).json({ error: 'NOT_FOUND' });
      if (invoice.statut === 'payee') return res.status(400).json({ error: 'INVOICE_LOCKED' });
      const qty = Math.max(1, Number(req.body.quantite) || 1);
      const unitPrice = Number(req.body.prix_unitaire || 0);
      db.prepare(`
        INSERT INTO facture_items (
          facture_id, type_ligne, reference_type, reference_id, description, quantite, prix_unitaire, montant_ligne
        )
        VALUES (?, ?, ?, ?, ?, ?, ?, ?)
      `).run(
        req.params.id,
        req.body.type_ligne || 'manuel',
        req.body.reference_type || null,
        req.body.reference_id || null,
        req.body.description,
        qty,
        unitPrice,
        qty * unitPrice
      );
      recalculateInvoiceTotals(Number(req.params.id));
      logAudit('facture_items', Number(req.params.id), 'CREATE', null, req.body, 'INVOICE_ITEM_CREATE', operator.id);
      res.json({ success: true });
    } catch (e: any) {
      res.status(500).json({ error: e.message });
    }
  });

  app.delete('/api/facture-items/:id', (req, res) => {
    const operator = requireRoles(req, res, ['caissier']);
    if (!operator) return;
    try {
      const item = db.prepare('SELECT * FROM facture_items WHERE id = ?').get(req.params.id) as any;
      if (!item) return res.status(404).json({ error: 'NOT_FOUND' });
      db.prepare('DELETE FROM facture_items WHERE id = ?').run(req.params.id);
      recalculateInvoiceTotals(Number(item.facture_id));
      logAudit('facture_items', Number(req.params.id), 'DELETE', item, null, 'INVOICE_ITEM_DELETE', operator.id);
      res.json({ success: true });
    } catch (e: any) {
      res.status(500).json({ error: e.message });
    }
  });

  app.get('/api/paiements', (req, res) => {
    try {
      const q = String(req.query?.q || '')
        .trim()
        .toLowerCase();
      const mode = String(req.query?.mode_paiement || '').trim();
      const factureId = req.query?.facture_id ? Number(req.query.facture_id) : 0;
      const patientId = req.query?.patient_id ? Number(req.query.patient_id) : 0;
      const visitId = req.query?.visit_id ? Number(req.query.visit_id) : 0;
      const dateFrom = String(req.query?.date_from || '').trim();
      const dateTo = String(req.query?.date_to || '').trim();
      const clauses: string[] = ['1=1'];
      const params: (string | number)[] = [];
      if (mode && ['especes', 'mobile_money'].includes(mode)) {
        clauses.push('pay.mode_paiement = ?');
        params.push(mode);
      }
      if (factureId > 0) {
        clauses.push('pay.facture_id = ?');
        params.push(factureId);
      }
      if (patientId > 0) {
        clauses.push('pay.patient_id = ?');
        params.push(patientId);
      }
      if (visitId > 0) {
        clauses.push('pay.visit_id = ?');
        params.push(visitId);
      }
      if (dateFrom) {
        clauses.push('date(pay.date_paiement) >= date(?)');
        params.push(dateFrom);
      }
      if (dateTo) {
        clauses.push('date(pay.date_paiement) <= date(?)');
        params.push(dateTo);
      }
      if (q) {
        clauses.push(
          '(LOWER(COALESCE(f.code_facture, \'\')) LIKE ? OR LOWER(COALESCE(pay.reference_paiement, \'\')) LIKE ? OR LOWER(COALESCE(pay.code_recu, \'\')) LIKE ? OR LOWER(COALESCE(pay.notes, \'\')) LIKE ? OR CAST(pay.id AS TEXT) LIKE ? OR LOWER(COALESCE(p.nom, \'\')) LIKE ? OR LOWER(COALESCE(p.prenom, \'\')) LIKE ? OR CAST(pay.facture_id AS TEXT) LIKE ?)'
        );
        const like = `%${q}%`;
        params.push(like, like, like, like, like, like, like, like);
      }
      const where = clauses.join(' AND ');
      const list = db.prepare(`
        SELECT
          pay.*,
          p.nom as patient_nom,
          p.prenom as patient_prenom,
          f.code_facture as code_facture,
          f.statut as facture_statut
        FROM paiements pay
        LEFT JOIN patients p ON p.id = pay.patient_id
        LEFT JOIN factures f ON f.id = pay.facture_id
        WHERE ${where}
        ORDER BY pay.date_paiement DESC
        LIMIT 2000
      `).all(...params);
      res.json(list);
    } catch (e: any) {
      res.status(500).json({ error: e.message });
    }
  });

  app.post('/api/paiements', (req, res) => {
    const operator = requireRoles(req, res, ['caissier']);
    if (!operator) return;
    try {
      const invoice = db.prepare('SELECT * FROM factures WHERE id = ?').get(req.body.facture_id) as any;
      if (!invoice) return res.status(404).json({ error: 'INVOICE_NOT_FOUND' });
      const amount = Number(req.body.montant || 0);
      if (amount <= 0) return res.status(400).json({ error: 'INVALID_AMOUNT' });
      const recu =
        req.body.code_recu != null && String(req.body.code_recu).trim() !== '' ? String(req.body.code_recu).trim() : null;
      const result = db.prepare(`
        INSERT INTO paiements (
          facture_id, visit_id, patient_id, mode_paiement, montant, reference_paiement, code_recu, notes, date_paiement, created_by
        )
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, CURRENT_TIMESTAMP, ?)
      `).run(
        req.body.facture_id,
        req.body.visit_id || invoice.visit_id || null,
        req.body.patient_id || invoice.patient_id || null,
        req.body.mode_paiement || 'especes',
        amount,
        req.body.reference_paiement || null,
        recu,
        req.body.notes || null,
        operator.id
      );

      const state = computeInvoicePaymentState(Number(req.body.facture_id));
      db.prepare(`
        UPDATE factures
        SET statut = ?, updated_by = ?, updated_at = CURRENT_TIMESTAMP
        WHERE id = ?
      `).run(state.statut, operator.id, req.body.facture_id);
      logAudit('paiements', Number(result.lastInsertRowid), 'CREATE', null, req.body, 'PAYMENT_CREATE', operator.id);
      notify('payment', `Paiement enregistré sur facture #${req.body.facture_id}`, 'factures', Number(req.body.facture_id), operator.id);
      res.json({ id: result.lastInsertRowid, ...state });
    } catch (e: any) {
      res.status(500).json({ error: e.message });
    }
  });

  app.get('/api/paiements/:id/recu', (req, res) => {
    try {
      const paiement = db.prepare(`
        SELECT pay.*, f.code_facture, f.montant_total_net, f.statut as facture_statut,
               p.nom as patient_nom, p.prenom as patient_prenom,
               v.code_visite
        FROM paiements pay
        JOIN factures f ON f.id = pay.facture_id
        JOIN patients p ON p.id = f.patient_id
        LEFT JOIN visites v ON v.id = f.visit_id
        WHERE pay.id = ?
      `).get(req.params.id) as any;

      if (!paiement) return res.status(404).json({ error: 'NOT_FOUND' });

      const clinicName = (db.prepare("SELECT value FROM clinic_settings WHERE key = 'clinic_name'").get() as any)?.value || 'Clinique';
      const totalPaid = (db.prepare('SELECT COALESCE(SUM(montant),0) as t FROM paiements WHERE facture_id = ?').get(paiement.facture_id) as any).t || 0;
      const soldeApres = Math.max(Number(paiement.montant_total_net || 0) - Number(totalPaid), 0);

      const html = `<!DOCTYPE html>
<html lang="fr"><head><meta charset="UTF-8">
<style>
  body{font-family:monospace;font-size:12px;max-width:320px;margin:0 auto;padding:16px}
  .center{text-align:center}.sep{border-top:1px dashed #000;margin:8px 0}
  .row{display:flex;justify-content:space-between}.bold{font-weight:bold}
  @media print{button{display:none}}
</style></head><body>
<div class="center bold">${clinicName}</div>
<div class="center">--- REÇU DE PAIEMENT ---</div>
<div class="sep"></div>
<div class="row"><span>Reçu n°</span><span>PAY-${paiement.id}</span></div>
<div class="row"><span>Date</span><span>${new Date(paiement.date_paiement).toLocaleString('fr-FR')}</span></div>
<div class="row"><span>Patient</span><span>${paiement.patient_nom} ${paiement.patient_prenom || ''}</span></div>
<div class="row"><span>Facture</span><span>${paiement.code_facture || `FAC-${paiement.facture_id}`}</span></div>
${paiement.code_visite ? `<div class="row"><span>Visite</span><span>${paiement.code_visite}</span></div>` : ''}
<div class="sep"></div>
<div class="row bold"><span>Montant encaissé</span><span>${Number(paiement.montant).toLocaleString('fr-FR')} Ar</span></div>
<div class="row"><span>Mode</span><span>${paiement.mode_paiement === 'mobile_money' ? 'Mobile money' : 'Espèces'}</span></div>
${paiement.reference_paiement ? `<div class="row"><span>Référence</span><span>${paiement.reference_paiement}</span></div>` : ''}
${paiement.code_recu ? `<div class="row"><span>N° reçu</span><span>${paiement.code_recu}</span></div>` : ''}
<div class="sep"></div>
<div class="row"><span>Solde restant</span><span>${soldeApres.toLocaleString('fr-FR')} Ar</span></div>
<div class="sep"></div>
<div class="center">Merci de votre confiance</div>
<button onclick="window.print()">🖨 Imprimer</button>
</body></html>`;

      res.setHeader('Content-Type', 'text/html; charset=utf-8');
      res.send(html);
    } catch (e: any) {
      res.status(500).json({ error: e.message });
    }
  });

  app.get('/api/caisse/cloture', (req, res) => {
    try {
      const date = (req.query.date as string) || new Date().toISOString().slice(0, 10);

      const enc = db.prepare(`
        SELECT
          COALESCE(SUM(CASE WHEN mode_paiement = 'especes' THEN montant ELSE 0 END), 0) as total_especes,
          COALESCE(SUM(CASE WHEN mode_paiement = 'mobile_money' THEN montant ELSE 0 END), 0) as total_mobile_money,
          COALESCE(SUM(montant), 0) as total_encaisse
        FROM paiements
        WHERE DATE(date_paiement) = ?
      `).get(date) as any;

      const fac = db.prepare(`
        SELECT
          COUNT(CASE WHEN statut = 'payee' THEN 1 END) as nb_payees,
          COUNT(CASE WHEN statut = 'partiellement_payee' THEN 1 END) as nb_partielles,
          COUNT(CASE WHEN statut IN ('brouillon','validee') THEN 1 END) as nb_en_attente,
          COALESCE(SUM(remise), 0) as total_remises
        FROM factures
        WHERE DATE(date_facture) = ?
      `).get(date) as any;

      const cloture = db.prepare(`
        SELECT performed_at, performed_by FROM audit_logs
        WHERE table_name = 'caisse_cloture' AND DATE(performed_at) = ?
        ORDER BY performed_at DESC LIMIT 1
      `).get(date) as any;

      res.json({
        date,
        total_especes: Number(enc.total_especes),
        total_mobile_money: Number(enc.total_mobile_money),
        total_encaisse: Number(enc.total_encaisse),
        total_remises: Number(fac.total_remises),
        nb_factures_payees: Number(fac.nb_payees),
        nb_factures_partielles: Number(fac.nb_partielles),
        nb_factures_en_attente: Number(fac.nb_en_attente),
        cloture_at: cloture?.performed_at || null,
        cloture_par: cloture?.performed_by || null,
      });
    } catch (e: any) {
      res.status(500).json({ error: 'DB_ERROR' });
    }
  });

  app.post('/api/caisse/cloture', (req, res) => {
    const operator = requireRoles(req, res, ['caissier', 'superviseur', 'admin']);
    if (!operator) return;
    try {
      const date = (req.body.date as string) || new Date().toISOString().slice(0, 10);
      const existing = db.prepare(
        "SELECT id FROM audit_logs WHERE table_name = 'caisse_cloture' AND DATE(performed_at) = ?"
      ).get(date);
      if (existing) return res.status(400).json({ error: 'ALREADY_CLOSED' });

      logAudit('caisse_cloture', 0, 'CREATE', null, { date }, 'CAISSE_CLOTURE', operator.id);
      res.json({ success: true });
    } catch (e: any) {
      res.status(500).json({ error: e.message });
    }
  });

  app.post('/api/patients', (req, res) => {
    try {
      const {
        code_patient,
        nom,
        prenom,
        sexe,
        date_naissance,
        age_texte,
        blood_group,
        telephone,
        telephone_secondaire,
        email,
        adresse,
        ville,
        personne_contact_nom,
        personne_contact_telephone,
        observations,
      } = req.body;
      const finalCode = code_patient || `PAT-${Date.now()}`;
      const result = db.prepare(`
        INSERT INTO patients (
          code_patient, nom, prenom, sexe, date_naissance, age_texte, blood_group,
          telephone, telephone_secondaire, email, adresse, ville,
          personne_contact_nom, personne_contact_telephone, observations, actif
        )
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1)
      `).run(
        finalCode,
        nom,
        prenom,
        sexe,
        date_naissance || null,
        age_texte || null,
        blood_group || null,
        telephone || null,
        telephone_secondaire || null,
        email || null,
        adresse || null,
        ville || null,
        personne_contact_nom || null,
        personne_contact_telephone || null,
        observations || null
      );
      
      const newId = result.lastInsertRowid as number;
      logAudit('patients', newId, 'CREATE', null, req.body);
      res.json({ id: newId });
    } catch (e) {
      console.error(e);
      res.status(500).json({ error: e instanceof Error ? e.message : 'DB_ERROR' });
    }
  });

  app.put('/api/patients/:id', (req, res) => {
    try {
      const {
        code_patient,
        nom,
        prenom,
        sexe,
        date_naissance,
        age_texte,
        blood_group,
        telephone,
        telephone_secondaire,
        email,
        adresse,
        ville,
        personne_contact_nom,
        personne_contact_telephone,
        observations,
      } = req.body;
      const { id } = req.params;
      db.prepare(`
        UPDATE patients 
        SET code_patient = ?, nom = ?, prenom = ?, sexe = ?, date_naissance = ?, age_texte = ?, blood_group = ?,
            telephone = ?, telephone_secondaire = ?, email = ?, adresse = ?, ville = ?,
            personne_contact_nom = ?, personne_contact_telephone = ?, observations = ?, updated_at = CURRENT_TIMESTAMP
        WHERE id = ?
      `).run(
        code_patient || null,
        nom,
        prenom,
        sexe,
        date_naissance || null,
        age_texte || null,
        blood_group || null,
        telephone || null,
        telephone_secondaire || null,
        email || null,
        adresse || null,
        ville || null,
        personne_contact_nom || null,
        personne_contact_telephone || null,
        observations || null,
        id
      );
      
      logAudit('patients', Number(id), 'UPDATE', null, req.body); // Simplified oldValues for now
      res.json({ success: true });
    } catch (e) {
      console.error(e);
      res.status(500).json({ error: e instanceof Error ? e.message : 'DB_ERROR' });
    }
  });

  app.delete('/api/patients/:id', (req, res) => {
    const { id } = req.params;
    // On fait un soft delete (désactivation) pour garder l'historique
    db.prepare('UPDATE patients SET actif = 0 WHERE id = ?').run(id);
    res.json({ success: true });
  });

  // Medicaments - CRUD  (?all=1 inclut les fiches inactives — admin)
  app.get('/api/medicaments', (req, res) => {
    try {
    const includeInactive = String(req.query?.all || '') === '1' || req.query?.all === 'true';
    const actifClause = includeInactive ? '' : 'AND m.actif = 1';
    const list = db.prepare(`
      SELECT m.*, 
      COALESCE(SUM(CASE WHEN sm.type_mouvement = 'entree' THEN sm.quantite_unites_equivalent ELSE -sm.quantite_unites_equivalent END), 0) as stock_actuel,
      COALESCE((
        SELECT SUM(
          CASE
            WHEN COALESCE(pi.statut_ligne, 'active') = 'annulee' THEN 0
            WHEN pr.statut NOT IN ('validee', 'partiellement_delivree') THEN 0
            WHEN COALESCE(pi.equivalence_medicament_id, pi.medicament_id) != m.id THEN 0
            ELSE
              CASE
                WHEN (
                  (CASE pi.unite WHEN 'boite' THEN pi.quantite * COALESCE(mx.unite_par_boite, 1) ELSE pi.quantite END)
                  - COALESCE((
                    SELECT SUM(di.quantite_unites_equivalent)
                    FROM delivrance_items di
                    JOIN delivrances d ON d.id = di.delivrance_id AND d.statut = 'validee' AND d.prescription_id = pr.id
                    WHERE di.prescription_item_id = pi.id
                  ), 0)
                ) > 0 THEN
                  (CASE pi.unite WHEN 'boite' THEN pi.quantite * COALESCE(mx.unite_par_boite, 1) ELSE pi.quantite END)
                  - COALESCE((
                    SELECT SUM(di.quantite_unites_equivalent)
                    FROM delivrance_items di
                    JOIN delivrances d ON d.id = di.delivrance_id AND d.statut = 'validee' AND d.prescription_id = pr.id
                    WHERE di.prescription_item_id = pi.id
                  ), 0)
                ELSE 0
              END
          END
        )
        FROM prescription_items pi
        JOIN prescriptions pr ON pr.id = pi.prescription_id
        JOIN medicaments mx ON mx.id = pi.medicament_id
        WHERE COALESCE(pi.equivalence_medicament_id, pi.medicament_id) = m.id
      ), 0) as stock_reserve,
      COALESCE(SUM(CASE WHEN sm.type_mouvement = 'entree' THEN sm.quantite_unites_equivalent ELSE -sm.quantite_unites_equivalent END), 0) - COALESCE((
        SELECT SUM(
          CASE
            WHEN COALESCE(pi.statut_ligne, 'active') = 'annulee' THEN 0
            WHEN pr.statut NOT IN ('validee', 'partiellement_delivree') THEN 0
            WHEN COALESCE(pi.equivalence_medicament_id, pi.medicament_id) != m.id THEN 0
            ELSE
              CASE
                WHEN (
                  (CASE pi.unite WHEN 'boite' THEN pi.quantite * COALESCE(mx.unite_par_boite, 1) ELSE pi.quantite END)
                  - COALESCE((
                    SELECT SUM(di.quantite_unites_equivalent)
                    FROM delivrance_items di
                    JOIN delivrances d ON d.id = di.delivrance_id AND d.statut = 'validee' AND d.prescription_id = pr.id
                    WHERE di.prescription_item_id = pi.id
                  ), 0)
                ) > 0 THEN
                  (CASE pi.unite WHEN 'boite' THEN pi.quantite * COALESCE(mx.unite_par_boite, 1) ELSE pi.quantite END)
                  - COALESCE((
                    SELECT SUM(di.quantite_unites_equivalent)
                    FROM delivrance_items di
                    JOIN delivrances d ON d.id = di.delivrance_id AND d.statut = 'validee' AND d.prescription_id = pr.id
                    WHERE di.prescription_item_id = pi.id
                  ), 0)
                ELSE 0
              END
          END
        )
        FROM prescription_items pi
        JOIN prescriptions pr ON pr.id = pi.prescription_id
        JOIN medicaments mx ON mx.id = pi.medicament_id
        WHERE COALESCE(pi.equivalence_medicament_id, pi.medicament_id) = m.id
      ), 0) as stock_disponible
      FROM medicaments m
      LEFT JOIN stock_mouvements sm ON m.id = sm.medicament_id
        AND COALESCE(sm.statut_validation, 'validated') = 'validated'
      WHERE 1=1 ${actifClause}
      GROUP BY m.id
      ORDER BY m.nom ASC
    `).all();
    res.json(list);
    } catch (e: any) {
      res.status(500).json({ error: e?.message || 'DB_ERROR' });
    }
  });

  app.post('/api/medicaments', (req, res) => {
    try {
      const {
        nom, forme, dosage, presentation, unite_detail, unite_par_boite, seuil_alerte_unites,
        prix_achat_reference, prix_vente_defaut, unite_achat, unite_vente, prix_labo, description,
        nom_generique, categorie_pharma, fabricant, code_barres, rack_no, abc_category, ved_category,
        re_order_quantity, min_stock_quantity, budgeted_quantity, purchase_vat_percentage, sales_vat_percentage,
        is_vat_applicable, is_expiry_applicable, is_narcotic, is_insurance_applicable, govt_insurance_price,
        purchase_discount, storage_condition, default_frequency, default_duration
      } = req.body;
      const result = db.prepare(`
        INSERT INTO medicaments (
          code_medicament, nom, forme, dosage, presentation, unite_detail, unite_par_boite, seuil_alerte_unites,
          prix_achat_reference, prix_vente_defaut, unite_achat, unite_vente, prix_labo, description,
          nom_generique, categorie_pharma, fabricant, code_barres, rack_no, abc_category, ved_category,
          re_order_quantity, min_stock_quantity, budgeted_quantity, purchase_vat_percentage, sales_vat_percentage,
          is_vat_applicable, is_expiry_applicable, is_narcotic, is_insurance_applicable, govt_insurance_price,
          purchase_discount, storage_condition, default_frequency, default_duration, actif
        )
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1)
      `).run(
        req.body.code_medicament || `MED-${Date.now()}`, nom, forme || null, dosage || null, presentation || null,
        unite_detail || 'unite', Number(unite_par_boite) || 1, Number(seuil_alerte_unites) || 0,
        Number(prix_achat_reference) || 0, Number(prix_vente_defaut) || 0, unite_achat || null, unite_vente || null,
        Number(prix_labo) || 0, description || null, nom_generique || null, categorie_pharma || null,
        fabricant || null, code_barres || null, rack_no || null, abc_category || null, ved_category || null,
        Number(re_order_quantity) || 0, Number(min_stock_quantity) || 0, Number(budgeted_quantity) || 0,
        Number(purchase_vat_percentage) || 0, Number(sales_vat_percentage) || 0, toBit(is_vat_applicable),
        is_expiry_applicable === false || Number(is_expiry_applicable) === 0 ? 0 : 1, toBit(is_narcotic),
        toBit(is_insurance_applicable), Number(govt_insurance_price) || 0, Number(purchase_discount) || 0,
        storage_condition || null, default_frequency || null, default_duration || null
      );
      
      const newId = result.lastInsertRowid as number;
      logAudit('medicaments', newId, 'CREATE', null, req.body);
      res.json({ id: newId });
    } catch (e: any) {
      res.status(500).json({ error: e.message });
    }
  });

  app.put('/api/medicaments/:id', (req, res) => {
    try {
      const { id } = req.params;
      const old = db.prepare('SELECT * FROM medicaments WHERE id = ?').get(id);
      const payload = { ...(old as any), ...req.body };
      
      db.prepare(`
        UPDATE medicaments 
        SET code_medicament = ?, nom = ?, forme = ?, dosage = ?, presentation = ?, unite_detail = ?, unite_par_boite = ?,
            seuil_alerte_unites = ?, prix_achat_reference = ?, prix_vente_defaut = ?, unite_achat = ?, unite_vente = ?,
            prix_labo = ?, description = ?, nom_generique = ?, categorie_pharma = ?, fabricant = ?, code_barres = ?,
            rack_no = ?, abc_category = ?, ved_category = ?, re_order_quantity = ?, min_stock_quantity = ?,
            budgeted_quantity = ?, purchase_vat_percentage = ?, sales_vat_percentage = ?, is_vat_applicable = ?,
            is_expiry_applicable = ?, is_narcotic = ?, is_insurance_applicable = ?, govt_insurance_price = ?,
            purchase_discount = ?, storage_condition = ?, default_frequency = ?, default_duration = ?,
            updated_at = CURRENT_TIMESTAMP
        WHERE id = ?
      `).run(
        payload.code_medicament || null, payload.nom, payload.forme || null, payload.dosage || null,
        payload.presentation || null, payload.unite_detail || 'unite', Number(payload.unite_par_boite) || 1,
        Number(payload.seuil_alerte_unites) || 0, Number(payload.prix_achat_reference) || 0,
        Number(payload.prix_vente_defaut) || 0, payload.unite_achat || null, payload.unite_vente || null,
        Number(payload.prix_labo) || 0, payload.description || null, payload.nom_generique || null,
        payload.categorie_pharma || null, payload.fabricant || null, payload.code_barres || null,
        payload.rack_no || null, payload.abc_category || null, payload.ved_category || null,
        Number(payload.re_order_quantity) || 0, Number(payload.min_stock_quantity) || 0,
        Number(payload.budgeted_quantity) || 0, Number(payload.purchase_vat_percentage) || 0,
        Number(payload.sales_vat_percentage) || 0, toBit(payload.is_vat_applicable),
        payload.is_expiry_applicable === false || Number(payload.is_expiry_applicable) === 0 ? 0 : 1,
        toBit(payload.is_narcotic), toBit(payload.is_insurance_applicable), Number(payload.govt_insurance_price) || 0,
        Number(payload.purchase_discount) || 0, payload.storage_condition || null, payload.default_frequency || null,
        payload.default_duration || null, id
      );
      
      logAudit('medicaments', Number(id), 'UPDATE', old, req.body);
      res.json({ success: true });
    } catch (e: any) {
      res.status(500).json({ error: e.message });
    }
  });

  // Stock Mouvements
  app.get('/api/stock/mouvements', (_req, res) => {
    try {
      const list = db.prepare(`
        SELECT
          sm.*,
          m.nom as medicament_nom,
          m.forme as medicament_forme,
          m.dosage as medicament_dosage,
          m.rack_no as medicament_rack_no,
          m.seuil_alerte_unites
        FROM stock_mouvements sm
        JOIN medicaments m ON m.id = sm.medicament_id
        ORDER BY sm.date_mouvement DESC
        LIMIT 500
      `).all();
      res.json(list);
    } catch (e: any) {
      res.status(500).json({ error: e.message });
    }
  });

  app.get('/api/stock/lots', (_req, res) => {
    try {
      const lots = db.prepare(`
        SELECT
          m.id as medicament_id,
          m.nom as medicament_nom,
          m.forme as medicament_forme,
          m.dosage as medicament_dosage,
          COALESCE(sm.batch_no, 'SANS_LOT') as batch_no,
          sm.date_peremption,
          COALESCE(sm.rack_no, m.rack_no) as rack_no,
          m.seuil_alerte_unites,
          m.prix_achat_reference,
          m.prix_vente_defaut,
          SUM(CASE WHEN sm.type_mouvement = 'entree' THEN sm.quantite_unites_equivalent ELSE -sm.quantite_unites_equivalent END) as quantite_unites,
          MIN(sm.date_mouvement) as premiere_entree,
          MAX(sm.date_mouvement) as dernier_mouvement,
          CASE
            WHEN sm.date_peremption IS NOT NULL AND date(sm.date_peremption) < date('now') THEN 'expire'
            WHEN sm.date_peremption IS NOT NULL AND date(sm.date_peremption) <= date('now', '+30 days') THEN 'peremption_30'
            WHEN sm.date_peremption IS NOT NULL AND date(sm.date_peremption) <= date('now', '+90 days') THEN 'peremption_90'
            ELSE 'ok'
          END as alerte_peremption
        FROM stock_mouvements sm
        JOIN medicaments m ON m.id = sm.medicament_id
        WHERE COALESCE(sm.statut_validation, 'validated') = 'validated'
        GROUP BY m.id, COALESCE(sm.batch_no, 'SANS_LOT'), sm.date_peremption, COALESCE(sm.rack_no, m.rack_no)
        HAVING quantite_unites > 0
        ORDER BY
          CASE WHEN sm.date_peremption IS NULL THEN 1 ELSE 0 END,
          sm.date_peremption ASC,
          m.nom ASC
      `).all();
      res.json(lots);
    } catch (e: any) {
      res.status(500).json({ error: e.message });
    }
  });

  app.post('/api/stock/mouvements', (req, res) => {
    try {
      const operator = getOperator(req);
      if (!operator || operator.actif !== 1) {
        return res.status(403).json({ error: 'OPERATEUR_INVALIDE' });
      }
      const {
        medicament_id, type_mouvement, quantite, unite, motif, motif_categorie, batch_no, date_peremption,
        rack_no, emplacement_source, emplacement_destination, reference_document, cout_unitaire,
        prix_vente_unitaire, statut_validation
      } = req.body;
      if (!['entree', 'sortie', 'ajustement'].includes(type_mouvement)) {
        return res.status(400).json({ error: 'TYPE_MOUVEMENT_INVALIDE' });
      }
      if (type_mouvement === 'ajustement' && operator.is_privileged !== 1 && operator.role !== 'admin' && operator.role !== 'superviseur') {
        return res.status(403).json({ error: 'PRIVILEGE_REQUIRED' });
      }
      const qty = Math.max(1, Number(quantite) || 1);
      const finalUnit = unite || 'unite';
      const qtyUnits = computeUnitsEquivalent(Number(medicament_id), qty, finalUnit);
      const validationStatus = statut_validation || 'validated';
      if (validationStatus === 'validated' && (type_mouvement === 'sortie' || type_mouvement === 'ajustement')) {
        const row = db.prepare(`
          SELECT COALESCE(SUM(
            CASE WHEN type_mouvement = 'entree' THEN quantite_unites_equivalent ELSE -quantite_unites_equivalent END
          ), 0) as disponible
          FROM stock_mouvements
          WHERE medicament_id = ? AND COALESCE(statut_validation, 'validated') = 'validated'
        `).get(medicament_id) as { disponible?: number };
        const disponible = Number(row?.disponible ?? 0);
        if (disponible < qtyUnits) {
          return res.status(400).json({ error: 'STOCK_INSUFFISANT', disponible, demande: qtyUnits });
        }
      }
      const result = db.prepare(`
        INSERT INTO stock_mouvements (
          medicament_id, type_mouvement, quantite, unite, quantite_unites_equivalent,
          source_type, motif, motif_categorie, batch_no, date_peremption, rack_no,
          emplacement_source, emplacement_destination, reference_document, cout_unitaire,
          prix_vente_unitaire, statut_validation, created_by, validated_by, validated_at, date_mouvement
        )
        VALUES (?, ?, ?, ?, ?, 'MANUEL', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
      `).run(
        medicament_id,
        type_mouvement,
        qty,
        finalUnit,
        qtyUnits,
        motif || null,
        motif_categorie || null,
        batch_no || null,
        date_peremption || null,
        rack_no || null,
        emplacement_source || null,
        emplacement_destination || null,
        reference_document || null,
        Number(cout_unitaire) || 0,
        Number(prix_vente_unitaire) || 0,
        validationStatus,
        operator.id,
        validationStatus === 'validated' ? operator.id : null
      );
      
      const newId = result.lastInsertRowid as number;
      logAudit('stock_mouvements', newId, 'CREATE', null, req.body, 'STOCK_MOVEMENT_CREATE', operator.id);
      res.json({ id: newId });
    } catch (e: any) {
      res.status(500).json({ error: e.message });
    }
  });

  // Actes — référentiel tarifaire (type service / billing item Danphe)
  app.get('/api/actes', (req, res) => {
    try {
      const includeAll = String(req.query?.all || '') === '1' || req.query?.all === 'true';
      const q = String(req.query?.q || '')
        .trim()
        .toLowerCase();
      const cat = String(req.query?.categorie || '').trim();
      const actifQ = req.query?.actif;
      const clauses: string[] = ['1=1'];
      const params: (string | number)[] = [];
      if (!includeAll) {
        if (actifQ === '0' || actifQ === '1') {
          clauses.push('a.actif = ?');
          params.push(Number(actifQ));
        } else {
          clauses.push('a.actif = 1');
        }
      }
      if (q) {
        clauses.push(
          '(LOWER(COALESCE(a.code_acte, \'\')) LIKE ? OR LOWER(a.nom) LIKE ? OR LOWER(COALESCE(a.description, \'\')) LIKE ? OR LOWER(COALESCE(a.categorie, \'\')) LIKE ?)'
        );
        const like = `%${q}%`;
        params.push(like, like, like, like);
      }
      if (cat) {
        clauses.push('COALESCE(a.categorie, \'\') = ?');
        params.push(cat);
      }
      const where = clauses.join(' AND ');
      const list = db.prepare(`
        SELECT
          a.*,
          (SELECT COUNT(*) FROM consultation_actes ca WHERE ca.acte_id = a.id) as usage_count
        FROM actes a
        WHERE ${where}
        ORDER BY COALESCE(a.ordre, 0) ASC, a.nom ASC
        LIMIT 2000
      `).all(...params);
      res.json(list);
    } catch (e: any) {
      res.status(500).json({ error: e.message });
    }
  });

  app.post('/api/actes', (req, res) => {
    const operator = requireRoles(req, res, ['medecin']);
    if (!operator) return;
    try {
      const result = db.prepare(`
        INSERT INTO actes (code_acte, nom, description, categorie, ordre, prix_base, actif, created_by, updated_by)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
      `).run(
        req.body.code_acte || null,
        req.body.nom,
        req.body.description || null,
        req.body.categorie != null && String(req.body.categorie).trim() !== '' ? String(req.body.categorie).trim() : null,
        Math.max(0, Number(req.body.ordre) || 0),
        Number(req.body.prix_base || 0),
        req.body.actif === 0 ? 0 : 1,
        operator.id,
        operator.id
      );
      logAudit('actes', Number(result.lastInsertRowid), 'CREATE', null, req.body, 'ACT_CREATE', operator.id);
      res.json({ id: result.lastInsertRowid });
    } catch (e: any) {
      res.status(500).json({ error: e.message });
    }
  });

  app.put('/api/actes/:id', (req, res) => {
    const operator = requireRoles(req, res, ['medecin']);
    if (!operator) return;
    try {
      const old = db.prepare('SELECT * FROM actes WHERE id = ?').get(req.params.id);
      db.prepare(`
        UPDATE actes
        SET code_acte = ?, nom = ?, description = ?, categorie = ?, ordre = ?,
            prix_base = ?, actif = ?, updated_by = ?, updated_at = CURRENT_TIMESTAMP
        WHERE id = ?
      `).run(
        req.body.code_acte || null,
        req.body.nom,
        req.body.description || null,
        req.body.categorie != null && String(req.body.categorie).trim() !== '' ? String(req.body.categorie).trim() : null,
        Math.max(0, Number(req.body.ordre) || 0),
        Number(req.body.prix_base || 0),
        req.body.actif === 0 ? 0 : 1,
        operator.id,
        req.params.id
      );
      logAudit('actes', Number(req.params.id), 'UPDATE', old, req.body, 'ACT_UPDATE', operator.id);
      res.json({ success: true });
    } catch (e: any) {
      res.status(500).json({ error: e.message });
    }
  });

  app.get('/api/medicaments/:id/stock', (req, res) => {
    try {
      const stock = db.prepare(`
        SELECT COALESCE(SUM(
          CASE WHEN type_mouvement = 'entree' THEN quantite_unites_equivalent ELSE -quantite_unites_equivalent END
        ), 0) as stock
        FROM stock_mouvements
        WHERE medicament_id = ?
          AND COALESCE(statut_validation, 'validated') = 'validated'
      `).get(req.params.id) as any;
      res.json({ stock: Number(stock?.stock || 0) });
    } catch (e: any) {
      res.status(500).json({ error: e.message });
    }
  });

  // Stock Stats (Calculé dynamiquement)
  app.get('/api/stats/stock', (req, res) => {
    const stats = db.prepare(`
      SELECT m.nom, 
      COALESCE(SUM(CASE WHEN sm.type_mouvement = 'entree' THEN sm.quantite_unites_equivalent ELSE -sm.quantite_unites_equivalent END), 0) as stock
      FROM medicaments m
      LEFT JOIN stock_mouvements sm ON m.id = sm.medicament_id
      GROUP BY m.id
    `).all();
    res.json(stats);
  });

  app.get('/api/stats/dashboard', (req, res) => {
    try {
      const patientCount = db.prepare('SELECT COUNT(*) as count FROM patients WHERE actif = 1').get() as any;
      const stockAlerts = db.prepare(`
        SELECT COUNT(*) as count FROM medicaments m
        LEFT JOIN (
          SELECT medicament_id, SUM(CASE WHEN type_mouvement = 'entree' THEN quantite ELSE -quantite END) as current_stock
          FROM stock_mouvements GROUP BY medicament_id
        ) s ON m.id = s.medicament_id
        WHERE m.actif = 1 AND (s.current_stock <= m.seuil_alerte_unites OR s.current_stock IS NULL)
      `).get() as any;
      
      const totalRevenue = db.prepare('SELECT SUM(montant_total_net) as total FROM factures WHERE statut = \'payee\'').get() as any;
      const recentSales = db.prepare(`
        SELECT SUM(montant_ligne) as total FROM vente_items vi
        JOIN ventes v ON vi.vente_id = v.id
        WHERE v.date_vente >= date('now', '-7 days')
      `).get() as any;

      res.json({
        patients: patientCount.count,
        alerts: stockAlerts.count,
        revenue: totalRevenue.total || 0,
        weeklySales: recentSales.total || 0
      });
    } catch (e: any) {
      res.status(500).json({ error: e.message });
    }
  });

  app.get('/api/stats/reports', (req, res) => {
    try {
      const y = Math.min(2100, Math.max(2000, parseInt(String(req.query.year ?? ''), 10) || new Date().getFullYear()));
      const yearStr = String(y);

      const monthlyRevenue = db
        .prepare(
          `
        SELECT strftime('%m', date_facture) as month_num, SUM(montant_total_net) as revenue
        FROM factures
        WHERE statut = 'payee' AND strftime('%Y', date_facture) = ?
        GROUP BY month_num
      `
        )
        .all(yearStr) as { month_num: string; revenue: number }[];

      const monthNames = [
        'Janv.',
        'Févr.',
        'Mars',
        'Avr.',
        'Mai',
        'Juin',
        'Juil.',
        'Août',
        'Sept.',
        'Oct.',
        'Nov.',
        'Déc.',
      ];
      const revenueData = monthNames.map((name, i) => {
        const row = monthlyRevenue.find((r) => parseInt(r.month_num, 10) === i + 1);
        return { month: name, monthNum: i + 1, revenue: row ? row.revenue : 0 };
      });

      const totalRevenue = db
        .prepare(
          `SELECT COALESCE(SUM(montant_total_net), 0) as t FROM factures
           WHERE statut = 'payee' AND strftime('%Y', date_facture) = ?`
        )
        .get(yearStr) as { t: number };
      const totalPaiements = db
        .prepare(`SELECT COALESCE(SUM(montant), 0) as t FROM paiements WHERE strftime('%Y', date_paiement) = ?`)
        .get(yearStr) as { t: number };

      const consultSum = db
        .prepare(
          `SELECT COALESCE(SUM(ca.montant_total), 0) as t
           FROM consultation_actes ca
           JOIN consultations c ON ca.consultation_id = c.id
           WHERE c.est_annule = 0 AND strftime('%Y', c.date_consultation) = ?`
        )
        .get(yearStr) as { t: number };
      const pharmSum = db
        .prepare(
          `SELECT COALESCE(SUM(vi.montant_ligne), 0) as t
           FROM vente_items vi
           JOIN ventes v ON vi.vente_id = v.id
           WHERE v.statut IN ('validee', 'cloturee') AND strftime('%Y', v.date_vente) = ?`
        )
        .get(yearStr) as { t: number };
      const c = consultSum.t || 0;
      const p = pharmSum.t || 0;
      const splitTotal = c + p;
      const pctConsult = splitTotal > 0 ? Math.floor((c / splitTotal) * 100) : 0;
      const sectorData = [
        { name: 'Consultations', value: pctConsult },
        { name: 'Pharmacie', value: splitTotal > 0 ? 100 - pctConsult : 0 },
      ];

      const consultations = (db
        .prepare(
          `SELECT COUNT(*) as n FROM consultations
           WHERE est_annule = 0 AND strftime('%Y', date_consultation) = ?`
        )
        .get(yearStr) as { n: number }).n;
      const visites = (
        db
          .prepare(
            `SELECT COUNT(*) as n FROM visites
             WHERE strftime('%Y', COALESCE(arrival_at, created_at)) = ?`
          )
          .get(yearStr) as { n: number }
      ).n;
      const rdv = (db
        .prepare(`SELECT COUNT(*) as n FROM rendez_vous WHERE strftime('%Y', planned_at) = ?`)
        .get(yearStr) as { n: number }).n;
      const ventes = (db
        .prepare(
          `SELECT COUNT(*) as n FROM ventes
           WHERE statut IN ('validee', 'cloturee') AND strftime('%Y', date_vente) = ?`
        )
        .get(yearStr) as { n: number }).n;
      const delivrances = (db
        .prepare(
          `SELECT COUNT(*) as n FROM delivrances
           WHERE statut = 'validee' AND strftime('%Y', date_delivrance) = ?`
        )
        .get(yearStr) as { n: number }).n;
      const factures = (db
        .prepare(`SELECT COUNT(*) as n FROM factures WHERE strftime('%Y', date_facture) = ?`)
        .get(yearStr) as { n: number }).n;
      const paiements = (db.prepare(`SELECT COUNT(*) as n FROM paiements WHERE strftime('%Y', date_paiement) = ?`).get(yearStr) as { n: number })
        .n;

      res.json({
        year: y,
        totalRevenue: totalRevenue.t,
        totalPaiements: totalPaiements.t,
        revenueData,
        sectorData,
        kpis: {
          consultations,
          visites,
          rendezVous: rdv,
          ventes,
          delivrances,
          factures,
          paiements,
        },
      });
    } catch (e: any) {
      res.status(500).json({ error: e.message });
    }
  });

  // --- DEV SERVER / PRODUCTION ---
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    app.use(express.static(path.join(__dirname, 'dist')));
    app.get('*', (req, res) => {
      res.sendFile(path.join(__dirname, 'dist', 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`[Clinic_Backend] Live on port ${PORT}`);
  });
}

startServer();
