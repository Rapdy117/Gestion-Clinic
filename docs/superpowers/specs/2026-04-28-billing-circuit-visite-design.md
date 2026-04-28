# Billing — Circuit de visite & Refonte de la page

**Date :** 2026-04-28
**Périmètre :** Refonte complète de la page Billing + câblage du circuit de facturation visite-centric
**Statut :** Approuvé — prêt pour implémentation

---

## 1. Décisions architecturales

| Décision | Choix retenu | Raison |
|---|---|---|
| Modèle de facturation | Une facture unique par visite | Simplicité caisse, référence unique |
| Déclenchement des lignes | Semi-automatique | Chaque phase propose, le caissier valide/ajuste |
| Création de la facture | Dès l'ouverture de la visite | Facture disponible dès l'admission |
| Sources de lignes | Toutes : actes, médicaments, examens, admission, manuel | Couverture complète |
| Vue principale | Visites du jour avec statut facturation | Flux naturel du caissier |

---

## 2. Circuit complet de la visite

```
ADMISSION (Réception)
  └─ Visite créée → facture brouillon créée automatiquement (visit_id lié)
     └─ Ligne optionnelle : frais d'admission/forfait dossier (clinic_settings)

CONSULTATION (Médecin)
  └─ Consultation validée (statut → 'validee')
     → injectConsultationLines(visit_id, consultation_id)
     ├─ Ligne : frais de consultation (forfait depuis clinic_settings)
     └─ Lignes : actes médicaux (consultation_actes × prix_unitaire)

PRESCRIPTION → DÉLIVRANCE (Pharmacien)
  └─ Délivrance validée (statut → 'validee')
     → injectDelivranceLines(visit_id, delivrance_id)
     └─ Lignes : médicaments délivrés (delivrance_items × prix_unitaire medicament)

EXAMENS / LABO
  └─ Examen demandé ou résultat enregistré
     → injectExamenLine(visit_id, examen_id)
     └─ Ligne : examen (type_ligne = 'examen')

PRESTATIONS MANUELLES
  └─ Ajoutées directement par le caissier depuis la page Billing
     └─ Lignes : chambre, soins infirmiers, etc. (type_ligne = 'manuel')

CAISSE (Caissier)
  └─ Visite sélectionnée → facture visualisée avec toutes les lignes proposées
     ├─ Ajustement : modifier quantité, prix, supprimer une ligne
     ├─ Ajout de lignes manuelles
     ├─ Validation facture (statut → 'validee')
     └─ Enregistrement paiement(s) → statut → 'payee' / 'partiellement_payee'
```

### Règle d'idempotence

Chaque injection de lignes vérifie l'existence via `reference_type` + `reference_id` dans `facture_items`. Une ligne déjà présente n'est jamais dupliquée. Si la facture n'existe pas encore lors d'une injection (ex: visite créée sans trigger), elle est créée automatiquement avant l'injection.

---

## 3. Changements backend

### 3.1 Nouveaux triggers dans server.ts

#### Trigger 1 — Création de visite → facture brouillon
```
POST /api/visits
  → createVisitInvoice(visit_id, patient_id)
  → INSERT INTO factures (visit_id, patient_id, statut='brouillon', ...)
  → Si clinic_settings[frais_admission] > 0 :
      INSERT INTO facture_items (type_ligne='manuel', description='Frais admission', ...)
```

#### Trigger 2 — Validation consultation → lignes actes
```
PUT /api/consultations/:id  avec statut → 'validee'
  → injectConsultationLines(facture_id, consultation_id)
  → Ligne forfait consultation si clinic_settings[forfait_consultation] > 0
  → Pour chaque consultation_acte :
      INSERT INTO facture_items (type_ligne='acte', reference_type='consultation_acte',
        reference_id=acte.id, description=acte.nom, quantite, prix_unitaire, montant_ligne)
      si non déjà présent
```

#### Trigger 3 — Validation délivrance → lignes médicaments
```
PUT /api/delivrances/:id/validate  avec statut → 'validee'
  → injectDelivranceLines(facture_id, delivrance_id)
  → Pour chaque delivrance_item :
      INSERT INTO facture_items (type_ligne='medicament', reference_type='delivrance_item',
        reference_id=item.id, description=medicament.nom, quantite, prix_unitaire, montant_ligne)
      si non déjà présent
```

### 3.2 Nouvel endpoint pour la page Billing

```
GET /api/visits/billing
  Params:
    date       (défaut: today, format YYYY-MM-DD)
    date_from  (plage de dates)
    date_to
    q          (recherche : code_visite, nom patient, code_facture)
    statut_facture (brouillon | validee | partiellement_payee | payee | annulee)

  Retourne par visite :
    visit_id, code_visite, arrival_at, statut (visite)
    patient_id, patient_nom, patient_prenom
    facture_id, code_facture, statut_facture
    montant_total_net, montant_paye, solde_restant
    nb_lignes
```

### 3.3 Évolution schéma DB

Aucun changement de schéma obligatoire — `factures.visit_id`, `facture_items.reference_type` et `reference_id` existent déjà.

Évolution optionnelle si les examens sont gérés :
```sql
-- Ajouter 'examen' dans le CHECK de facture_items.type_ligne
-- type_ligne TEXT CHECK(type_ligne IN ('acte','medicament','examen','manuel'))
```

---

## 4. Page Billing — Layout

### 4.1 Structure générale

```
┌─────────────────────────────────────────────────────────────────┐
│  BARRE DE RECHERCHE MULTI-CRITÈRES                              │
│  [ ID visite ]  [ Nom patient ]  [ Date du ]→[ au ]  [Statut▼] │
└─────────────────────────────────────────────────────────────────┘

┌──────────────────────────┐  ┌──────────────────────────────────┐
│  VISITES DU JOUR         │  │  FACTURE DE LA VISITE            │
│                          │  │                                  │
│  VIS-001 · RAKOTO Jean   │  │  FAC-001 · VIS-001               │
│  [EN ATTENTE]  08:30     │  │  ─────────────────────────────── │
│                          │  │  Lignes :                        │
│  VIS-002 · RANDRIA Marie │  │  [Manuel]  Frais admission 2 000 │
│  [PARTIEL]     09:15     │  │  [Acte]    Consultation    5 000 │
│                          │  │  [Médic.]  Amoxicilline×2  3 600 │
│  VIS-003 · RASOA Mamy    │  │  + Ajouter ligne manuelle        │
│  [SOLDÉ]       10:00     │  │  ─────────────────────────────── │
│                          │  │  Total net :          10 600 Ar  │
│  VIS-004 · ZAFY Paul     │  │  Payé :                5 000 Ar  │
│  [BROUILLON]   11:20     │  │  Solde :               5 600 Ar  │
│                          │  │                                  │
│  ─────────────────────── │  │  [ Valider facture ]             │
│  Encaissé :   45 000 Ar  │  │  [ Enregistrer paiement ]        │
│  En attente : 12 000 Ar  │  └──────────────────────────────────┘
└──────────────────────────┘
```

### 4.2 Comportements détaillés

**Liste des visites (panel gauche)**
- Affiche les visites du jour par défaut, triées par `arrival_at` ASC
- La recherche multi-critères (code_visite, nom patient, plage de dates, statut) permet d'accéder aux visites passées
- Badge couleur par statut facture : Brouillon (gris) / En attente (orange) / Partiel (amber) / Soldé (vert) / Annulé (rouge)
- Métriques en bas : total encaissé du jour, total en attente, nombre de factures

**Facture de la visite (panel droit)**
- Chargée via `GET /api/factures/:id` (endpoint existant, déjà enrichi)
- Chaque ligne affiche son badge source : `Acte` / `Médicament` / `Examen` / `Manuel`
- Actions par ligne : modifier quantité/prix, supprimer (si facture non encore validée)
- Formulaire d'ajout de ligne manuelle (description, quantité, prix unitaire)
- Bouton "Valider facture" : passe le statut à `validee` (bloque les modifications de lignes)
- Formulaire paiement : montant, mode (espèces / mobile money), référence, code reçu
- Paiements multiples supportés (affichés en liste sous le formulaire)

**Suppression de la section "Créer une facture manuellement"**
La création manuelle de facture est supprimée — toute facture est désormais liée à une visite. Les factures orphelines existantes restent accessibles via la recherche.

---

## 5. Rôles concernés

| Rôle | Action |
|---|---|
| Réception | Crée la visite → déclenche la facture brouillon |
| Médecin | Valide la consultation → injecte les lignes actes |
| Pharmacien | Valide la délivrance → injecte les lignes médicaments |
| Caissier | Ajuste les lignes, valide la facture, encaisse |
| Superviseur / Admin | Accès lecture à toutes les visites/factures |

---

## 6. Ce qui ne change pas

- La table `factures` et `facture_items` — aucune migration
- La table `paiements` — aucun changement
- L'endpoint `GET /api/factures/:id` (buildInvoiceDetail) — réutilisé tel quel
- L'endpoint `POST /api/paiements` — réutilisé tel quel
- Les pages Consultations et Pharmacie — seules leurs validations déclenchent désormais des injections de lignes en plus

---

## 7. Extensions terrain — Priorité 1 (même itération ou itération suivante immédiate)

Ces éléments sont nécessaires au fonctionnement réel de la caisse et doivent être planifiés dans les prochains sprints.

### 7.1 Reçu de paiement imprimable

Après chaque encaissement, le caissier doit pouvoir imprimer ou afficher un reçu simple :
- Nom patient, date, code facture, lignes payées, montant encaissé, mode, solde restant
- Format : PDF généré côté serveur (ou HTML imprimable via `window.print()`)
- Endpoint : `GET /api/paiements/:id/recu` → PDF ou HTML

### 7.2 Annulation de facture / avoir

En pratique, des erreurs de facturation surviennent. Un avoir ou une annulation doit être possible :
- Annulation : facture passe à `annulee` si aucun paiement enregistré
- Avoir : si paiement déjà effectué, création d'une ligne de crédit (`type_ligne = 'avoir'`, montant négatif) ou remboursement manuel tracé
- Toute annulation/avoir nécessite une raison + validation superviseur
- Schéma DB : ajouter `motif_annulation TEXT` et `annule_par INTEGER` dans `factures`

### 7.3 Alerte visite clôturée mais facture non soldée

Quand une visite passe à `completed` (departure_at renseigné) mais que la facture est encore `brouillon`, `validee` ou `partiellement_payee` :
- Alerte visible dans la liste des visites (badge rouge `⚠ Non soldé`)
- Notification dans le module Notifications
- Le superviseur voit les visites clôturées avec solde restant > 0

### 7.4 Remise avec autorisation superviseur

En pratique, un médecin peut vouloir accorder une remise à un patient. Sans contrôle, cela crée des pertes non tracées.
- Remise < seuil configuré (`clinic_settings[remise_libre_max]`) : caissier peut l'appliquer librement
- Remise ≥ seuil : nécessite une approbation superviseur (workflow : demande → approbation → appliquée)
- Toute remise est tracée avec : qui l'a demandée, qui l'a approuvée, motif

### 7.5 Clôture de caisse journalière

En fin de journée, le superviseur ou caissier chef doit pouvoir clôturer la caisse :
- Récapitulatif : total espèces, total mobile money, total remises, total annulations
- Comparaison avec les encaissements attendus (solde théorique vs réel)
- Signature numérique (recorded_by + timestamp)
- Endpoint : `POST /api/caisse/cloture` + `GET /api/caisse/cloture?date=`
- Vue dédiée dans la page Billing (onglet ou section séparée)

---

## 8. Extensions terrain — Priorité 2 (itérations futures planifiées)

### 8.1 Gestion des assurances / tiers payant

Dans la réalité malgache, certains patients sont couverts par CNAPS, ARO, NY HAVANA ou assurance employeur. La facture doit distinguer :
- Part patient (payée directement)
- Part assureur (facturée à l'organisme)
- Schéma DB : ajouter `assurance_id`, `taux_couverture`, `montant_assurance`, `montant_patient` dans `factures`
- Workflow : caissier saisit l'organisme + numéro de police → calcul automatique des parts

### 8.2 Grille tarifaire par catégorie patient

En pratique, une clinique applique souvent des tarifs différents selon la catégorie :
- Standard / VIP / Indigent / Assurance / Personnel clinique
- Schéma DB : table `tarifs` liée aux `actes` et `medicaments` avec `categorie_patient`
- Lors de l'injection des lignes, le prix est sélectionné selon la catégorie du patient

### 8.3 Vue des factures impayées / relance

Un suivi des impayés est indispensable pour la gestion financière :
- Onglet dédié dans Billing : liste des factures `partiellement_payee` + `validee` de plus de N jours
- Filtre par médecin, service, plage de dates
- Export CSV pour suivi comptable

### 8.4 Historique des modifications de lignes

Toute modification de prix ou de quantité sur une ligne doit être auditée :
- Qui a modifié, quand, valeur avant / après, motif
- Utiliser la table `audit_logs` existante (déjà présente dans le schéma)
- Visible dans le détail de la facture pour le superviseur

---

## 9. Extensions terrain — Priorité 3 (futur selon évolution du projet)

### 9.1 Facturation des examens labo / imagerie

Quand le module laboratoire sera défini, les examens demandés lors de la consultation alimenteront automatiquement la facture via un trigger similaire aux actes.
- `type_ligne = 'examen'` à ajouter dans le CHECK de `facture_items`
- Trigger : demande d'examen validée → injection ligne dans la facture de la visite

### 9.2 Facturation d'hospitalisation / chambre (récurrente)

Pour les patients hospitalisés, des frais journaliers (chambre, soins infirmiers) s'accumulent :
- Une tâche planifiée (CRON) ajoute une ligne par jour de séjour
- Lié à la visite active (statut `active` > 24h)

### 9.3 Facture pro forma / devis

Avant une intervention planifiée, une estimation peut être remise au patient :
- Statut `proforma` (non encaissable, non comptabilisée)
- Convertible en facture réelle au moment de la visite

### 9.4 Avance / acompte avant prestation

Certaines procédures (chirurgie, hospitalisation) nécessitent un acompte :
- Paiement enregistré sur une facture `brouillon` avant que les lignes soient finalisées
- L'acompte est déduit du solde final

### 9.5 Modes de paiement additionnels

Ajouter `carte_bancaire` et `cheque` dans `paiements.mode_paiement` pour les cliniques équipées de terminaux de paiement.

### 9.6 Remboursement / trop-perçu

Si un patient a trop payé (erreur de saisie, annulation partielle) :
- Créer un paiement négatif ou une ligne `avoir` sur la facture suivante
- Traçabilité complète : motif, validé par superviseur
