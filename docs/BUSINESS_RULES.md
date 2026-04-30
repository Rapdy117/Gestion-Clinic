# Règles Métier — Gestion Clinic

## Actes médicaux
- Les actes utilisent une répartition financière.
- La répartition est variable selon le contexte : médecin, situation, etc.
- Le prix d’un acte peut évoluer dans le temps.
- Le prix utilisé doit être figé au moment de la consultation.
- La répartition utilisée doit être figée à l’opération.

## Médicaments
- Gestion en boîte et en unité.
- Conversion boîte → unité obligatoire.
- Le prix de vente peut être modifié lors de la vente.
- Toute modification de prix doit être tracée.

## Stock
- Le stock diminue à la délivrance réelle.
- Une prescription ne diminue pas automatiquement le stock.
- L’ajustement manuel est réservé aux utilisateurs privilégiés.
- Le stock est calculé à partir des mouvements.

## Vente
- Une vente doit toujours être liée à un patient.
- Une vente peut être liée à une consultation ou être indépendante.
- La vente n’est pas la même chose que la délivrance réelle.

## Facturation
- Une facture globale peut contenir les actes et les médicaments.

## Paiements
- Le paiement partiel est autorisé.
- Modes de paiement validés :
  - espèces
  - mobile money

## Consultations
- Statuts :
  - brouillon
  - validée
  - clôturée
- Après validation, la modification est réservée à l’administrateur.

## Accueil / Admissions
- Le tableau de suivi accueil est alimenté par deux sources :
  - les visites créées depuis le **Nouveau formulaire**
  - les rendez-vous synchronisés à la date du jour
- Une visite correspond à un enregistrement de passage patient.
- Un ticket correspond au numéro de passage dans la file d’attente.
- À l’accueil, la prise en charge a seulement deux issues fonctionnelles :
  - orienter le patient vers un service
  - clôturer la visite avec une note obligatoire
- Chaque ligne de suivi avec ticket expose seulement deux boutons : **Gestion accueil** et **Clôturer**.
- Les actions de gestion et de clôture s’ouvrent en popup, sans panneau latéral permanent.
- La note d’un ticket peut être modifiée directement depuis sa carte via **Modifier** puis **Sauvegarde**.
- Les actions **Appeler** et **Démarrer** ne sont pas exposées dans l’interface accueil tant qu’il n’existe pas de vrai système d’appel/audio.
- Le suivi accueil doit être présenté en cartes compactes, pas en tableau avec en-tête.

## Flux
Le système doit supporter :
- consultation complète
- consultation simple puis clôture
- vente directe
- consultation + vente
- flux non linéaire

## Flux métier central validé

- Chaque passage patient doit obligatoirement créer une visite.
- La visite est l’événement court du jour et sert de point central.
- Les étapes sont optionnelles : consultation, acte, pharmacie, service, facturation.
- Une opération métier ne doit pas être isolée : elle doit être rattachée à une visite.
- Le patient peut être créé rapidement avec un minimum d’informations, puis complété plus tard.

## Orientation patient

- L’orientation initiale est faite par l’accueil.
- L’orientation peut être assistée automatiquement selon le motif.
- Une visite peut contenir plusieurs services.
- Une file d’attente / ticket par service est recommandée.

## Consultations

- Une visite peut contenir plusieurs consultations.
- Une consultation peut exister sans prescription.
- Les consultations sont historisées dans le dossier patient.
- L’historique patient affiche un résumé, avec accès au détail complet.

## Prescriptions et actes

- Une prescription peut être modifiée après création.
- Une prescription peut durer plusieurs jours.
- Des actes planifiés peuvent être exécutés sans nouvelle consultation.
- La prescription est un processus long, distinct de la visite.

## Facturation et paiements

- Une facture est rattachée à une visite.
- Le crédit est autorisé.
- Les paiements partiels sont autorisés.
- Plusieurs règlements peuvent solder une même facture.
- Le traitement pharmacie intégré ou séparé doit être configurable dans les paramètres.

## Pharmacie et stock

- La vente sans prescription est configurable dans les paramètres.
- Les lots et dates d’expiration doivent être gérés.
- Les alertes de stock faible sont obligatoires.
- Les achats fournisseurs alimentent directement le stock.
