# Spec — Page Pharmacie Hi-Fi

**Date :** 2026-04-28  
**Référence design :** `Pharmacie Hi-Fi.html` (handoff bundle)  
**Stratégie :** Migration complète Option A — remplacement des pages Sales, Stock, Purchases par une page unifiée `/pharmacie`

---

## 1. Architecture & Routing

### Nouveau fichier
`src/pages/Pharmacie.tsx`

### Route
`/pharmacie` ajoutée dans `App.tsx` (section `nav_medical`)

### Sidebar
Les 3 entrées `sales`, `stock`, `purchases` dans `nav_medical` sont remplacées par une seule entrée :
```
{ nameKey: 'pharmacie', path: '/pharmacie', icon: Pill }
```

### Structure interne
```
Pharmacie.tsx
 ├── [Topbar slot contextuel]  ← titre + onglets + boutons injectés dans Topbar
 ├── LeftSidebar               ← contenu selon onglet actif
 ├── VueVentes                 ← onglet ventes
 ├── VueStock                  ← onglet stock
 ├── VueAchats                 ← onglet achats
 └── RightPanel                ← fiche médicament (ventes + stock uniquement)
```

### Topbar contextuelle
Quand `location.pathname === '/pharmacie'`, la Topbar affiche :
- Icône 💊 + titre **PHARMACIE** + sous-titre `Médicaments · Stock · Ventes`
- 3 onglets : Ventes / Stock / Achats
- Boutons d'action : `🖨 Rapport` + `+ Action`

**Mécanisme de state :** l'onglet actif est géré via un URL search param `?tab=ventes` (défaut). `useSearchParams()` dans `Pharmacie.tsx` lit et écrit ce param. La Topbar lit aussi `useSearchParams()` pour savoir quel onglet mettre en surbrillance. Cela rend l'URL partageable et évite un contexte React supplémentaire.

La Topbar est également restaurée sur la base du design d'origine fourni par l'utilisateur :
- Avatar utilisateur (initiales + glow cyan)
- Compteurs système (Crit_Stock, Today_Consult, Sys_Health)
- Statut API (STABLE / DEG)
- Sélecteur de langue FR/EN
- Toggle thème, notifications, fullscreen

---

## 2. Onglet Ventes

### Sources de données
| Donnée | Endpoint |
|---|---|
| Liste des dates avec ventes | `GET /api/pharmacie/ventes-jour` (liste de dates) |
| Médicaments vendus ce jour | `GET /api/pharmacie/ventes-jour?date=YYYY-MM-DD` |
| Prix médicaments | `getMedicaments()` existant |

### Nouvel endpoint backend requis
`GET /api/pharmacie/ventes-jour?date=YYYY-MM-DD`

Retourne pour chaque médicament vendu ce jour :
```json
[{
  "nom": "CEFTRIAXONE",
  "forme": "Amp inj",
  "posologie": "1g",
  "unite": "1g pdr+EPPI",
  "stock_init": 10,
  "sortie": 3,
  "restant": 7,
  "qte_vendu": 3,
  "prix_labo": 2000,
  "prix_cmmi": 4000,
  "montant": 12000
}]
```

Construit à partir des `sale_items` joints aux `sales` (filtre par date) et aux `medicaments`.

### Métriques
- Total vendu jour (somme montants)
- Nb médicaments vendus (qte_vendu > 0)
- Dividendes estimés (total × 0.206)
- Stock alertes (restant ≤ 1)

### Sidebar gauche
- Input date + boutons Veille / Lendemain
- Liste des jours ayant des ventes (cliquable), avec total et nb vendus par jour

### Tableau
Colonnes : Médicament | Forme/Posologie | Stock init. | Sortie | Restant | Prix Labo | Prix CMMI | Vendu (Ar)

Indicateurs visuels :
- Bordure gauche verte si vendu, rouge si restant ≤ 1
- Couleur Restant : vert > 1, amber = 1, rouge = 0

### Footer
- `Exporter` + `+ Nouvelle vente` (modal création vente)

---

## 3. Onglet Stock

### Source de données
`getMedicaments()` existant — champs `stock_disponible`, `seuil_alerte`, `prix_achat`, `prix_vente`

### Statut calculé côté frontend
- `rupture` : stock ≤ 0
- `alerte` : 0 < stock ≤ seuil_alerte
- `ok` : stock > seuil_alerte

### Métriques
- Médicaments en stock (stock > 0)
- En alerte / rupture
- Valeur totale stock (somme stock × prix_achat)
- Ruptures (stock ≤ 0)

### Sidebar gauche
- Mini résumé : valeur totale, nb ruptures, nb alertes
- Filtre : Tous / En alerte / Rupture (select)

### Tableau
Colonnes : Médicament | Forme | Stock actuel | Seuil alerte | Prix Labo | Prix CMMI | Statut

Barre de progression par ligne : `min(100, stock / (seuil × 3) × 100)%`

Couleur barre : rouge (rupture) / amber (alerte) / vert (ok)

### Footer
- `Exporter CSV` + `+ Ajuster stock` (modal mouvement de stock)

---

## 4. Onglet Achats

### Source de données
`getPurchases()` existant

### Métriques
- Total achats (somme montants)
- Nb bons d'achat
- Moyenne par bon
- Dernier achat (date + libellé)

### Mini bar chart
Volumes par bon d'achat (barres proportionnelles, dernière barre mise en avant)

### Sidebar gauche
- Résumé total + nb bons
- Filtre plage de dates (date_from / date_to)

### Tableau
Colonnes : Date | Code bon | Nb articles | Montant total | Statut

### Footer
- `Voir détail` + `+ Nouveau bon` (modal création bon d'achat)

---

## 5. Panneau détail médicament (droite)

Affiché sur onglets **Ventes** et **Stock** uniquement. Masqué sur Achats.

**Déclencheur :** clic sur une ligne du tableau — toggle (clic à nouveau = ferme)

**Contenu :**
- En-tête : nom, forme, badge statut
- Grille 2×2 : Stock actuel / Seuil alerte / Prix Labo / Prix CMMI
- Marge brute : `((prixCmmi - prixLabo) / prixCmmi × 100)%`
- Mini bar chart : historique des quantités vendues (données déjà chargées en mémoire)
- Total vendu Ar + Quantité totale vendue
- Boutons : **Ajuster stock** / **Voir ordonnances** / **Historique complet**

**Source :** 
- Infos stock : données déjà chargées par `getMedicaments()`
- Historique ventes (mini bar chart) : nouvel endpoint `GET /api/pharmacie/ventes-medicament?nom=X` qui retourne les quantités vendues par date pour ce médicament. Chargé uniquement à la sélection d'un médicament (`enabled: !!selMed`).

---

## 6. Migration & nettoyage

À effectuer en dernière étape, une fois la page Pharmacie validée :

### Fichiers à supprimer
- `src/pages/Sales.tsx`
- `src/pages/Stock.tsx`
- `src/pages/Purchases.tsx`

### App.tsx
- Retirer imports et routes `/sales`, `/stock`, `/purchases`
- Ajouter import `Pharmacie` + route `/pharmacie`

### Sidebar.tsx
- Retirer entrées `sales`, `stock_nav`, `purchases` de `nav_medical`
- Ajouter `{ nameKey: 'pharmacie', path: '/pharmacie', icon: Pill }`

### LanguageProvider
- Ajouter clé `pharmacie` (FR: `Pharmacie`, EN: `Pharmacy`)

### Topbar.tsx
- Restaurer design d'origine (avatar, compteurs système, statut API dynamique)
- Ajouter slot contextuel pour onglets Pharmacie

---

## 7. Nouvel endpoint backend

### `GET /api/pharmacie/ventes-medicament?nom=X`

Retourne l'historique des ventes d'un médicament par date :
```json
[{ "date": "2026-01-02", "qte_vendu": 1, "montant": 4000 }, ...]
```

Utilisé exclusivement par le RightPanel pour le mini bar chart.

---

### `GET /api/pharmacie/ventes-jour`

**Sans paramètre :** retourne la liste des dates ayant des ventes
```json
["2026-01-02", "2026-01-07", "2026-01-10"]
```

**Avec `?date=YYYY-MM-DD` :** retourne les médicaments vendus ce jour (voir structure §2)

**Implémentation :** requête SQL sur `sale_items` JOIN `sales` JOIN `medicaments` filtrée par `date(sales.created_at) = ?`

---

## Résumé des changements

| Fichier | Action |
|---|---|
| `src/pages/Pharmacie.tsx` | Créer |
| `src/components/shell/Topbar.tsx` | Modifier (restauration + slot contextuel) |
| `src/components/shell/Sidebar.tsx` | Modifier (entrées nav) |
| `src/App.tsx` | Modifier (routes) |
| `src/components/shell/LanguageProvider.tsx` | Modifier (clés i18n) |
| `server.ts` ou `routes/pharmacie.ts` | Ajouter endpoints `ventes-jour` + `ventes-medicament` |
| `src/pages/Sales.tsx` | Supprimer |
| `src/pages/Stock.tsx` | Supprimer |
| `src/pages/Purchases.tsx` | Supprimer |
