# Référence SQL — Gestion Clinic

## Statut
Le schéma SQL complet importable existe dans le fichier :

- `gestion_clinic_schema_v1.sql`

## Tables principales
- users
- patients
- visites
- service_tickets
- medicaments
- actes
- consultations
- consultation_actes
- prescriptions
- prescription_items
- fournisseurs
- achats
- achat_items
- ventes
- vente_items
- delivrances
- delivrance_items
- stock_mouvements
- factures
- facture_items
- paiements
- settings
- notifications
- audit_logs

## Points structurants
- clés étrangères complètes
- traçabilité des créations/modifications
- séparation claire des responsabilités
- stock basé sur `stock_mouvements`
- facture globale possible pour actes + médicaments
- délivrance réelle séparée de la prescription et de la vente
- visite obligatoire pour rattacher les opérations métier
- facture rattachée à une visite
- paiements multiples possibles pour une facture
- prescription potentiellement multi-jours
- stock géré par lots, expirations et mouvements
- paramètres nécessaires pour les règles variables

## Vues utiles
- `v_stock_disponible`
- `v_factures_solde`

## Points à vérifier dans le schéma

- présence effective de `visites`
- relation facture → visite
- relation paiement → facture
- gestion des lots / expirations
- support des prescriptions multi-jours
- table `settings` pour les options métier
