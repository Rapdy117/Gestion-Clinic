# Règles du projet & couverture des pages

Document de référence : il relie les **règles** suivies pour ce dépôt à l’**état des écrans** (présents / absents) et aux **manques** constatés dans le code actuel.

---

## 1. Règles et principes (synthèse)

### 1.1 Règles métier documentées (`security_spec.md`)

- Un **patient** doit avoir prénom, nom et genre (invariants données).
- Un **mouvement de stock** doit référencer un médicament, un type et une quantité **> 0**.
- Une **consultation** doit être liée à un **patient** existant.
- Les **prix des actes** en consultation sont des **snapshots** : ne pas les modifier après clôture.
- Le fichier décrit aussi des scénarios de sécurité (refus d’écriture anonyme, injection, etc.) — l’application actuelle en **SQLite + API Express** ne reprend pas tous ces garde-fous côté serveur ; à traiter comme **cible** plutôt que comme état réel.

### 1.2 Règles de travail (équipe / Cursor)

- Lire les fichiers concernés avant de modifier ; privilégier des changements **ciblés**.
- **Ne pas modifier l’UI** sans demande explicite (sauf tâche demandée).
- **Retirer progressivement** les dépendances directes à MikroTik dans les pages ; **déplacer la logique métier vers le backend**.
- Utiliser des **valeurs neutres** si une donnée backend n’est pas disponible.
- En cas de doute : signaler l’information manquante et **demander avant de modifier**.

### 1.2b Cohérence visuelle (référence live)

- **Écran cible** pour le rendu (même config que l’app) : **`/patients`** — ex. `http://localhost:3000/patients` (adapter le port / l’hôte à l’environnement).
- Détail : `docs/regles-visualisation/REGLES_VISUELLES.md` (section *Référence écran*), `docs/UI_SYSTEM.md`.

### 1.3 Architecture actuelle (constat technique)

- **Frontend** : React + Vite, routes dans `src/App.tsx`, navigation dans `src/components/shell/Sidebar.tsx`.
- **Backend** principal de l’UI : `server.ts` (Express + better-sqlite3), routes sous `/api/...`.
- Pas de proxy `/api` dans `vite.config.ts` : en dev, l’API doit être servie de façon cohérente avec l’URL utilisée par le front (`VITE_API_URL` ou même origine).

---

## 2. Pages / modules **non présents** (pas d’écran dédié ou pas de périmètre réel)

Liste des **fonctions métier ou écrans habituellement attendus** qui **n’existent pas** sous forme de page React dédiée **ou** sans route dans l’application (hors fallback `*`).

| Module / écran | Détail |
|----------------|--------|
| **Authentification** | Pas de route `/login`, pas de page de connexion dans `src/pages/`. |
| **Utilisateurs & rôles** | Table `users` côté SQL, aucune UI d’administration des comptes. |
| **Paramètres / configuration clinique** | Pas de page Paramètres (tarifs globaux, préférences, etc.). |
| **Notifications** | Table `notifications` en schéma, aucune page centre de notifications. |
| **Achats & fournisseurs** | Tables `achats`, `achat_items`, aucune page dédiée. |
| **Ventes (vue dédiée)** | Historique branché sur `/api/ventes/historique` dans **Rapports** (`SalesHistory`), pas de page « Ventes » à part entière dans la sidebar. |
| **Catalogue des actes (gestion)** | `GET /api/actes` existe ; pas de page pour créer / modifier des actes. |
| **Mouvements de stock (saisie)** | Stats agrégées via `/api/stats/stock` ; pas de page « entrée / sortie / ajustement » ni POST associé dans `server.ts`. |
| **Création / édition facture** | `GET /api/factures` seulement ; pas de POST/PUT factures exposés pour la page Facturation. |
| **Création / édition consultation** | `GET /api/consultations` seulement ; pas de POST/PUT consultations. |

**Route catch-all** : toute URL non déclarée dans `App.tsx` affiche `MODULE_IN_DEVELOPMENT [404]`.

---

## 3. Pages **déjà présentes** — éléments manquants ou incohérences

### 3.1 Dashboard (`/`)

- Courbes **« tendance »** (`chartData`, `sparklineData`) : **données statiques**, non reliées à la base.
- Carte **revenu journalier** (`2.4M`, etc.) : **valeur fictive**, pas d’agrégat API dédié.
- Partiellement branché : **patients** (`clinicApi.getPatients`), **stock critique** (`/api/stats/stock`).

### 3.2 Rendez-vous (`/appointments`)

- Page branchée sur les rendez-vous via API (`/api/appointments`).
- Le pointage accueil existe via `/api/appointments/:id/check-in`.
- Les rendez-vous du jour alimentent aussi le suivi accueil.

### 3.2bis Accueil / Admissions (`/admissions`)

- Page branchée sur **rendez-vous**, **visites**, **tickets de file** et **snapshot de flux**.
- Règle UI actuelle : le suivi accueil est affiché en **cartes compactes**, sans en-tête de tableau.
- Barre de travail : recherche, **Nouveau formulaire**, **Actualiser**.
- **Nouveau formulaire** ouvre en popup le formulaire de réception/admission ; il alimente le suivi par création de visite ou rendez-vous.
- Chaque ligne ticket affiche deux boutons : **Gestion accueil** et **Clôturer**.
- **Gestion accueil** et **Clôturer** ouvrent des popups dédiées ; il n’y a plus de panneau latéral permanent.
- La note ticket est éditable depuis la carte via **Modifier** puis **Sauvegarde**.
- Les actions **Appeler** et **Démarrer** existent encore côté API mais ne sont plus exposées dans cette interface.

### 3.3 Patients (`/patients`)

- **CRUD** patient branché (liste, création, mise à jour, archivage) via API — périmètre le plus complet.
- **Correction récente** : Le champ **Groupe Sanguin** (`blood_group`) a été ajouté à la table SQL et au moteur de migration pour éviter les erreurs 500 lors de la création/mise à jour.
- Fiche patient **détaillée** (historique consultations, ventes, pièces jointes) : **non prévue** comme page séparée.

### 3.4 Consultations (`/consultations`)

- Lecture liste via **`GET /api/consultations`**.
- **Bug de filtrage par statut** : l’UI utilise les clés `validée` et `clôturée` (accents), alors que le schéma SQL impose **`validee`** et **`cloturee`** (sans accent) — les colonnes **Validée / Clôturée** risquent d’**rester vides** même avec des données.
- **Nouvelle consultation**, **Démarrer Session_Live** : **sans** appel API.
- Pas de détail consultation, pas d’édition des actes / snapshots.

### 3.5 Médicaments (`/medicaments`)

- Liste **`GET /api/medicaments`** OK.
- **Nouveau médicament**, **Ajouter Premier_Node**, export / filtres avancés : **pas** d’implémentation API (`POST`/`PUT` médicaments absents dans `server.ts`).
- Filtre **Alertes stock** : logique simplifiée / **peu alignée** sur le stock réel (`CRITICAL` basé sur `seuil_alerte_unites` sans jointure stock).

### 3.6 Stock (`/stock`)

- Tableau branché sur **`/api/stats/stock`** + infos **`/api/medicaments`**.
- **Entrées / sorties du jour** : affichées à **`0`**, **non calculées**.
- Pas de **saisie de mouvements** ni lien vers achats.

### 3.7 Facturation (`/billing`)

- Liste **`GET /api/factures`** OK.
- **Champ montant** : l’UI utilise `inv.total_net` alors que le schéma factures expose plutôt **`montant_total_net`** — risque d’affichage **`undefined`/incorrect** sans adaptation.
- **Statuts** : l’UI compare à `'payée'`, `'partiel'` alors que le schéma utilise **`payee`**, **`partiellement_payee`**, etc. — **badges / couleurs** potentiellement faux.
- **Nouvelle facture**, impressions / téléchargements : **non branchés**.

### 3.8 Rapports (`/reports`)

- Graphiques **revenus / secteurs** : **jeux de données statiques** (`revenueData`, `sectorData`), pas d’API reporting.
- **`SalesHistory`** : branché sur **`/api/ventes/historique`** (partie la plus « réelle »).
- Boutons **Filtrer**, **Exporter PDF** : **sans** implémentation.

### 3.9 Audit (`/audit`)

- Onglet **logs** : **`GET /api/audit`** uniquement ; **aucune écriture** `INSERT` dans `audit_logs` depuis les opérations métier courantes — flux souvent **vide** ou non représentatif.
- Pas d’édition / résolution d’incidents depuis l’UI.
- Onglet **migration** : **`POST /api/import/all`**.
- **Amélioration récente** : La migration remonte désormais les erreurs étape par étape (via un flag `hasError`) au lieu de toujours renvoyer un succès silencieux.

---

## 4. Synthèse rapide

- **Une seule zone** est globalement **complète** au sens CRUD + API : **Patients**.
- Le reste est **surtout en lecture seule**, **mock**, ou **décalé** par rapport au schéma (statuts, noms de champs).
- Les **pages manquantes** les plus structurantes pour coller au schéma SQL actuel : **auth**, **utilisateurs**, **notifications**, **achats**, **RDV persistés**, **saisie stock**, **CRUD médicaments / actes / consultations / factures**.

## 4bis. Flux métier cible validé

- Toute opération métier passe par une visite.
- Les étapes du parcours sont optionnelles.
- L’accueil crée ou retrouve le patient, crée la visite, puis oriente.
- Une visite peut inclure plusieurs consultations, services, actes ou ventes.
- Une prescription peut durer plusieurs jours.
- Une facture est rattachée à une visite.
- Le paiement partiel et le crédit sont autorisés.
- La pharmacie peut être intégrée ou séparée selon paramètre.

---

## 5. Journal des corrections récentes (Avril 2026)

| Date | Objet | Impact |
|------|-------|--------|
| 23/04 | **Correction Patient 500** | Ajout de `blood_group` dans `server.ts` et `clinic.db`. |
| 23/04 | **Fiabilisation Migration** | Détection et rapport d'erreurs réels dans `/api/import/all`. |
| 23/04 | **Sécurisation API** | Ajout de blocs `try-catch` sur les routes d'écriture Patient. |
| 26/04 | **Refonte Accueil / Admissions** | Suivi en cartes détaillées, formulaire de réception en popup, gestion et clôture en popups, flux accueil limité à orienter ou clôturer. |

---

## 6. Recommandations prioritaires (Quick Wins)

Pour aligner rapidement le front sur le schéma SQL existant sans refonte majeure :

1. **Consultations** : Supprimer les accents dans les clés de filtrage (`validée` -> `validee`) pour que les listes ne soient pas vides.
2. **Facturation** : Renommer le mapping `total_net` en `montant_total_net` dans `Billing.tsx`.
3. **Statuts Factures** : Aligner les badges sur `payee` et `partiellement_payee` au lieu de `payée`/`partiel`.
4. **Stock** : Brancher les filtres d'alerte sur une vraie jointure SQL ou un calcul backend plutôt que sur la simple présence d'un seuil.

*Dernière mise à jour du fichier : 26 avril 2026 suite à la refonte Accueil / Admissions.*
