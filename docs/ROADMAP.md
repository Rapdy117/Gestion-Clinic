# ROADMAP.md — Gestion Clinic

## Objectif
Fusion de :
- `WORKFLOW.md`
- `IMPLEMENTATION_ROADMAP.md`

---

## Ordre global

```text
Cadrage
→ Flux métier réel
→ Paramètres métier
→ Référentiels
→ Consultations
→ Prescriptions
→ Achats
→ Stock
→ Ventes
→ Délivrances
→ Factures
→ Paiements
→ Audit
→ Rapports
```

---

## Modules

1. Patients
2. Utilisateurs
3. Actes
4. Médicaments
5. Fournisseurs
5bis. Accueil / Admissions
6. Consultations
7. Prescriptions
8. Achats
9. Stock
10. Ventes
11. Délivrances
12. Factures
13. Paiements
14. Audit
15. Rapports

---

## Méthode par module

1. analyse
2. données
3. logique métier
4. UI
5. test
6. validation

---

## Règles

- ne pas coder à l'aveugle
- respecter les règles métier
- tester avant de continuer
- documenter les décisions

---

## Priorité actuelle

1. stabilisation du flux Accueil / Admissions
2. module Médicaments
3. module Actes

---

## Avancement actuel

### Accueil / Admissions

Statut : en cours, refonte UI principale réalisée.

Fait :
- suivi accueil affiché en cartes compactes au lieu d’un tableau
- barre de travail avec recherche, **Nouveau formulaire** et **Actualiser**
- formulaire de réception déplacé en popup **Nouveau formulaire**
- lignes de suivi détaillées avec patient, passage, ticket, service, heure, statut, note
- deux boutons par ligne ticket : **Gestion accueil** et **Clôturer**
- gestion accueil et clôture affichées en popups dédiées
- édition directe de la note ticket via **Modifier** puis **Sauvegarde**
- suppression UI des actions **Appeler** et **Démarrer**
- alimentation du suivi par visites/tickets et rendez-vous du jour
- build validé avec `npm run build`

À suivre :
- vérifier le flux complet avec données réelles en réception
- clarifier les statuts backend conservés mais non exposés côté UI (`called`, `in_progress`)
- améliorer l’ergonomie mobile des popups si nécessaire

---

## Conclusion

Travailler module par module, sans sauter d'étape.
