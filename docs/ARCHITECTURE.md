# Architecture — Gestion Clinic

## Objectif
Construire un système complet de gestion de clinique, stable, évolutif et sans refactor majeur.

L’évolution du projet doit se faire par refactor progressif page par page, après validation du flux métier réel.

## Principes
1. Une seule source de vérité par donnée
2. Séparation stricte entre données, logique métier et interface
3. Les fichiers Excel sont des sources d’entrée, pas la structure du système
4. Le stock est géré par mouvements
5. Les prix sont figés au moment des opérations métier
6. Les calculs dérivés ne doivent pas être stockés comme source principale
7. Une visite est le point central de rattachement des opérations métier
8. Une prescription peut être un processus multi-jours
9. Les paramètres doivent piloter les comportements variables : crédit, pharmacie séparée/intégrée, vente sans prescription

## Structure cible
```text
/config
/core
/models
/services
/pages
/assets
/docs
/imports
```

## Modules principaux
1. Référentiels
2. Utilisateurs / rôles
3. Patients
4. Consultations
5. Actes médicaux
6. Prescriptions
7. Médicaments
8. Stock
9. Achats
10. Ventes
11. Délivrances
12. Factures
13. Paiements
14. Audit
15. Rapports
16. Paramètres
17. Intelligence artificielle

## Base de données cible

- SQLite peut rester utilisé pour le développement local simple.
- Pour un usage multi-utilisateur réel sous WAMP, la cible recommandée est MySQL.
- La couche d’accès aux données doit être isolée pour éviter de disperser les requêtes SQL dans l’interface ou les routes.

## IA

- L’intégration IA doit être modulaire.
- Gemini peut être utilisé comme fournisseur initial.
- Le système doit permettre d’ajouter d’autres fournisseurs IA.
- L’absence ou l’indisponibilité d’une API IA ne doit jamais bloquer les fonctions principales.

## Règles de construction
- une page = un module ou un sous-module clair
- ne pas mélanger consultation, vente, stock et facture dans un seul écran
- ne pas coder la logique métier dans l’UI
- documenter chaque décision structurante
