# CLAUDE.md

Ce fichier fournit les consignes de travail pour Claude Code lorsqu’il intervient sur ce dépôt.

## Projet

**Gestion Clinic** est une application web de gestion de clinique, bilingue français / anglais.

Le projet repose actuellement sur une architecture Node.js avec un backend Express et un frontend React/Vite, mais cette organisation doit être progressivement clarifiée et découpée afin d’éviter une concentration excessive de logique dans un seul fichier serveur.

L’application utilise actuellement SQLite comme base de données principale locale et couvre les besoins métiers essentiels : patients, rendez-vous, consultations, prescriptions, ventes, pharmacie, stock, facturation et suivi administratif.

## Commandes

```bash
npm install        # Installer les dépendances et reconstruire better-sqlite3 via le hook postinstall
npm run dev        # Démarrer Express + Vite sur le port 3000 (tsx server.ts)
npm run build      # Construire le frontend (vite build -> dist/)
npm run lint       # Vérification TypeScript uniquement (tsc --noEmit)
npm run clean      # Supprimer dist/
```

Aucune suite de tests n’est actuellement configurée.

## Architecture actuelle

L’architecture technique repose sur un backend Node.js utilisant Express pour exposer des endpoints API (`/api/*`) et sur un frontend développé avec React et Vite.

Le frontend utilise React Router pour la navigation, TanStack Query pour la gestion des données serveur, et Tailwind CSS pour le style.

La base de données actuelle repose sur SQLite via better-sqlite3, sans ORM, afin de conserver un contrôle direct sur les requêtes.

## Critique technique

L’utilisation de SQLite constitue une limite dans un contexte multi-utilisateur : verrouillage, accès concurrent et accès réseau limité.

Dans un environnement WAMP, il est plus adapté de migrer vers MySQL afin de supporter plusieurs utilisateurs simultanés, améliorer la gestion des connexions et préparer une évolution vers un déploiement réseau réel.

## Orientation base de données

- Développement actuel : SQLite.
- Cible : MySQL sous environnement WAMP.
- Objectif : usage multi-utilisateur réel, stabilité, accès réseau et meilleure évolutivité.

La migration doit être préparée proprement en isolant la couche d’accès aux données. Il faut éviter de mélanger SQLite et MySQL directement dans le code métier.

## Backend

Le backend est actuellement centralisé dans `server.ts`, qui regroupe :

- la définition des routes API ;
- la logique métier ;
- l’accès à la base de données ;
- l’initialisation de l’application.

Cette organisation simplifie le démarrage du projet mais entraîne une forte concentration de responsabilités, rendant le code difficile à maintenir, à faire évoluer et à tester.

## Critique backend

Cette architecture pose plusieurs problèmes :

- difficulté de maintenance à mesure que le projet grandit ;
- couplage fort entre routes, logique métier et accès aux données ;
- risque élevé d’introduire des bugs lors des modifications ;
- impossibilité de réutiliser ou isoler certaines parties du code ;
- impact potentiel sur les performances si des traitements lourds sont exécutés dans le même flux.

## Orientation backend

Le refactor doit se faire progressivement, page par page, et non par refactor global brutal.

Structure cible recommandée :

```text
server.ts
routes/
services/
db/
middlewares/
```

Le refactor doit respecter les règles suivantes :

- ne pas casser les pages existantes ;
- analyser la page avant modification ;
- corriger la logique métier liée à la page ;
- optimiser les appels API ;
- supprimer les doublons et le code inutile ;
- éviter les solutions parallèles inutiles.

## Frontend et performance

Le frontend doit éviter les chargements excessifs de données lors de l’ouverture des pages.

Chaque page doit charger uniquement les données nécessaires à son affichage immédiat, puis compléter les informations progressivement selon les actions de l’utilisateur : recherche, filtre, pagination, sélection d’un patient, ouverture d’une consultation ou consultation d’un historique.

## Critique frontend

Si une page charge trop de données dès son ouverture, cela augmente l’utilisation mémoire, ralentit l’interface, surcharge l’API et peut donner une impression d’application lourde.

Ce problème est particulièrement important pour les pages contenant des patients, ventes, stock, consultations ou historiques.

## Orientation frontend

Les appels API doivent être ciblés, paginés et déclenchés au bon moment.

TanStack Query doit être utilisé avec un cache contrôlé, sans requêtes répétées inutiles ni rechargement global systématique.

## Modèle métier

Le modèle métier couvre les principales entités nécessaires à la gestion d’une clinique : patients, rendez-vous, consultations, prescriptions, ventes, médicaments, fournisseurs, stock et utilisateurs.

Ces entités doivent être structurées de manière cohérente afin de refléter le flux réel d’une clinique, où chaque action est liée à un patient et s’inscrit dans un processus logique.

## Critique métier

Une incohérence dans le modèle métier peut entraîner :

- des données dupliquées ou incohérentes ;
- des difficultés d’affichage dans l’interface ;
- des erreurs dans la facturation ou le suivi médical ;
- une complexité inutile dans le code.

Le modèle doit éviter toute ambiguïté :

- une consultation appartient à un patient ;
- une prescription est généralement issue d’une consultation initiale mais peut s’exécuter sur plusieurs jours ;
- une facture est rattachée à une visite ;
- une visite est le point central de rattachement des opérations métier.

## Gestion des rôles et sécurité

L’application intègre un système de gestion des rôles permettant de contrôler l’accès aux différentes fonctionnalités selon le profil utilisateur.

Rôles principaux :

- administrateur ;
- médecin ;
- secrétaire ;
- pharmacien ;
- caissier ;
- superviseur.

Chaque action critique doit être protégée par une vérification des droits côté serveur.

Un contrôle uniquement côté frontend est insuffisant et ne doit jamais être considéré comme fiable.

Le contrôle des rôles doit être :

- centralisé via des middlewares côté backend ;
- systématique sur chaque endpoint API ;
- indépendant du frontend ;
- basé sur une source fiable : session, token ou contexte utilisateur.

## Import/export

L’application doit prévoir des mécanismes d’import/export fiables pour faciliter la migration, la sauvegarde et la reprise des données.

Les données essentielles à couvrir sont :

- patients ;
- utilisateurs ;
- médicaments ;
- stock ;
- ventes ;
- consultations ;
- prescriptions ;
- actes ;
- services ;
- paramètres.

Les exports doivent utiliser un format clair et versionné.

Les imports doivent valider les données avant insertion, éviter les doublons et préserver les relations entre entités.

## Intelligence artificielle

L’application intègre des fonctionnalités liées à l’intelligence artificielle via Google Gemini, avec la possibilité d’intégrer d’autres fournisseurs d’IA selon les besoins : OpenAI, Claude ou autres.

Ces fonctions doivent rester complémentaires au métier principal de la clinique et ne doivent pas bloquer l’utilisation normale de l’application si une API externe est indisponible ou mal configurée.

## Critique IA

Une intégration rigide à un seul fournisseur d’IA crée un verrou technologique, augmente les risques de dépendance, de coût, de quotas, de latence et limite la capacité d’évolution.

## Orientation IA

Le système doit prévoir une abstraction des services IA :

- module central de type `ai_provider` ;
- possibilité de changer de fournisseur sans impacter le reste du code ;
- activation ou désactivation selon configuration ;
- gestion propre des erreurs ;
- désactivation sans casser le système principal.

## Stratégie globale

Le projet doit d’abord définir et valider son flux métier réel.

Le refactor doit ensuite se faire page par page, de manière progressive, afin de corriger l’interface, la logique métier, les performances et les échanges API sans casser les fonctionnalités existantes.

La stratégie recommandée est :

- définir le flux métier réel ;
- valider les rôles impliqués à chaque étape ;
- refactoriser ensuite page par page ;
- garder les modifications ciblées et vérifiables ;
- éviter les refactors globaux non maîtrisés.
