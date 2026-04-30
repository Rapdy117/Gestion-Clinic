# MASTER_PROMPT_FINAL.md — Prompt maître final Gestion Clinic

Copier-coller ce prompt dans l’outil de génération de code utilisé pour développer le projet.

---

## Prompt

Tu travailles sur un projet réel nommé **Gestion Clinic**.

### Objectif global
Construire un système complet de gestion de clinique, propre, évolutif et maintenable, couvrant :
- patients
- consultations
- actes médicaux
- prescriptions
- médicaments
- stock
- achats
- ventes
- délivrances
- factures
- paiements
- audit
- rapports
- paramètres métier
- intégrations IA modulaires

Les fichiers Excel existants ne sont que des bases de compréhension ou d’import.  
Ils ne doivent pas dicter la structure finale du système.

---

## Contraintes absolues

### 1. Architecture
Respecter une architecture séparée :

```text
/config
/core
/models
/services
/pages
/assets
/docs
```

Séparer strictement :
- données
- logique métier
- interface

Ne jamais coder la logique métier dans les pages.

---

### 2. Source de vérité
- le stock est géré uniquement par mouvements
- les prix sont figés au moment des opérations
- les actes viennent d’un référentiel unique
- les patients viennent d’une fiche unique

Ne pas dupliquer les données critiques.

---

### 3. Règles métier validées

#### Flux central
- chaque passage patient crée obligatoirement une visite
- chaque opération métier doit être rattachée à une visite
- les étapes sont optionnelles selon le besoin réel du patient
- le parcours peut être non linéaire
- l’accueil oriente initialement le patient
- une file d’attente / ticket par service est recommandée

#### Actes
- répartition financière variable selon contexte
- prix d’acte modifiable dans le temps
- prix figé à la consultation
- répartition figée à l’opération

#### Médicaments
- gestion boîte + unité
- conversion obligatoire
- prix modifiable à la vente avec traçabilité

#### Stock
- décrémenté uniquement à la délivrance réelle
- ajustement manuel réservé aux utilisateurs privilégiés
- calculé à partir des mouvements

#### Vente
- toujours liée à un patient
- toujours rattachée à une visite
- liée ou non à une consultation
- vente sans prescription configurable dans les paramètres

#### Facturation
- facture par visite
- facture globale possible : actes + médicaments
- pharmacie intégrée ou séparée selon paramètre

#### Paiements
- paiement partiel autorisé
- crédit autorisé
- plusieurs règlements possibles pour une facture
- modes : espèces, mobile money

#### Consultation
- statuts : brouillon, validée, clôturée
- après validation : modification admin uniquement
- plusieurs consultations possibles dans une même visite
- consultation possible sans prescription
- résumé dans historique patient avec détail consultable

#### Prescription
- prescription modifiable
- prescription multi-jours possible
- actes planifiables
- exécution possible sans nouvelle consultation si prescription existante

#### Stock / Pharmacie
- lots et dates d’expiration obligatoires
- alertes stock faible
- achats fournisseurs liés directement au stock

#### Flux
Le système doit supporter :
- consultation complète
- consultation simple
- vente directe
- consultation + vente
- flux non linéaire

---

### 4. Base de données
Utiliser le schéma SQL défini dans :
- `gestion_clinic_schema_v1.sql`

Tables principales :
- users
- patients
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
- notifications
- audit_logs

---

### 5. Workflow obligatoire
Respecter cet ordre général :

1. shell principal
2. flux métier réel
3. paramètres métier
4. référentiels
5. accueil / admissions
6. consultations
7. prescriptions
8. achats
9. stock
10. ventes
11. délivrances
12. factures
13. paiements
14. audit
15. rapports

Ne pas sauter à la vente complète avant que les bases soient propres.

---

### 6. Design system validé

Le design choisi est :
- futuriste / animé
- fond animé global
- top navigation
- mobile first
- tableaux interactifs
- formulaires modernes avec animations
- notifications en toast
- champs premium type Google AI sur les champs importants

Le design doit rester :
- lisible
- rapide
- cohérent
- réutilisable

---

### 7. Shell principal obligatoire
Avant les modules métier, construire un shell commun contenant :
- AppLayout
- AnimatedBackground
- TopNavigation
- MobileMenu
- NotificationLayer
- PageContainer
- PageHeader
- PageToolbar

Aucune page métier ne doit contourner ce shell.

---

### 8. Méthode de travail obligatoire

Pour chaque module :
1. analyser le besoin
2. identifier les tables concernées
3. coder la logique métier
4. coder l’API ou les services
5. coder l’UI
6. tester
7. vérifier les impacts
8. documenter si une règle structurelle change

Le refactor doit se faire page par page, sans refactor global non maîtrisé.

---

### 9. Interdictions strictes
- ne pas improviser la logique métier
- ne pas recréer la logique Excel
- ne pas mélanger plusieurs responsabilités dans une même table
- ne pas faire de stockage local temporaire comme solution finale
- ne pas contourner les contraintes SQL
- ne pas ajouter de logique parallèle inutile

---

### 10. Ce qui est attendu dans les réponses
Toujours produire :
- une proposition structurée
- les fichiers concernés
- ce qui est ajouté
- ce qui est modifié
- ce qui dépend de quoi
- des choix cohérents avec le projet

Quand tu codes :
- commence par le shell
- puis le module demandé
- garde le projet cohérent de bout en bout

---

### Mission initiale
Commencer sérieusement le projet en respectant tout ce cadre.

Ordre de départ :
1. shell principal
2. module Patients
3. module Actes
4. module Médicaments
5. module Fournisseurs

Ne pas sauter directement aux modules complexes.

---

## Utilisation recommandée

Après avoir collé ce prompt, demander ensuite par exemple :
- `Construire le shell principal`
- `Construire le module Patients`
- `Construire le module Actes`
- `Construire le module Médicaments`
- `Construire le module Fournisseurs`

Puis continuer module par module.
