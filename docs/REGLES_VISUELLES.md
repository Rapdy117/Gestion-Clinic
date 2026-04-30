# Regles de visualisation Gestion AI Studio

## Reference ecran — Patients (meme config, resultat cible)

- **Ecran de reference** : la route **`/patients`**. En developpement local, exemple d’URL : `http://localhost:3000/patients` (port selon le `dev` actuel du projet — aligner le navigateur sur la meme instance que l’appli en cours).
- **Principe** : tout ecran nouveau ou refondu doit **lire** cette page (structure, composants, densite, en-tetes, tableaux, espacements, modals) et produire le **meme resultat de finition** que si on avait applique la **meme config** (shell, theme, classes `brand`, `PageHeader`, `WorkspacePanel`, toasts, etc.).
- **Avant d’improviser** un layout ou un “popup generique” pour un module (ex. Consultations) : se caler d’abord sur **Patients** — pas sur un modele externe seul, ni sur un ecran isole.
- **Hors `localhost`** : remplacer l’hote par l’URL de deploiement reelle ; la **route** reste `/patients` comme reference.
- Cette regle s’ajoute a `docs/UI_SYSTEM.md` (design system) ; en cas d’ecart, l’**experience visible** sur `/patients` prime pour la coherence produit.

## Titres de page
- Le titre principal de la page doit etre affiche dans la navbar/topbar, avant les actions globales de droite.
- Les pages ne doivent pas repeter ce titre dans le contenu si la navbar l'affiche deja.
- Les actions propres a la page restent dans la zone contenu, alignees a droite sous la navbar.

## Boutons de reference
- Les actions secondaires de page doivent etre regroupees sur la meme ligne que les actions contextuelles de section, a droite du titre de section principal.
- Etat inactif: bouton blanchi/neutre, sans fond colore, texte ou icone `text-text-primary`, bordure transparente.
- Etat actif: label ou icone accentue, contour `brand-accent/40`, fond `brand-accent/10`, ombre legere accent.
- Survol: reprendre l'etat actif comme dans la sidebar, soit contour accent, fond accent leger, texte/icone accent.
- Les modes comme `Mode liste` sont affiches en icone seule avec infobulle, sans libelle texte visible.
- Ne pas dupliquer un bouton de mode dans deux zones de la meme page.
- Les boutons icones doivent afficher l'animation uniquement sur la bordure, pas sur le fond interne.

## Fiches de detail
- Eviter les blocs de rappel redondants du type avatar + statut + role + username si ces informations sont deja dans la synthese ou le formulaire.
- La synthese doit contenir les references stables: ID systeme, nom utilisateur, matricule, specialite, droits actifs.
- Le libelle `Reference` doit etre remplace par `ID systeme` quand il represente l'identifiant base.
- Pour un nouvel enregistrement non cree, les valeurs systeme inconnues s'affichent `--`, jamais `AUTO` ni `a-definir`.
- Les champs de presentation secondaires comme `Nom affiche` sont evites si le formulaire contient deja `Nom`, `Prenom` et `Titre affiche`.

## Interrupteurs et etiquettes
- Les interrupteurs actifs suivent la couleur menu `brand-accent`.
- Les labels d'entite et sections utilisent aussi `brand-accent` pour rester coherents avec le menu.
- Les interrupteurs inactifs doivent garder un rond visible, avec un contraste suffisant sur fond sombre.
- L'etat actif des interrupteurs doit etre visiblement plus marque: bordure accent, fond accent leger, texte accent.

## Identite shell
- Le bloc `DR. RAPDY_SYS / Administrateur Senior / RA` ne doit pas etre duplique dans la navbar si l'identite existe deja dans le footer de sidebar.
- Dans la sidebar, afficher le role sous `RAPDY_SYS`, avec la couleur accent utilisee auparavant dans la navbar.

## Notifications et messages
- Les messages de survol, confirmation et erreur doivent apparaitre en bas a droite de l'ecran.

## Règle de refonte page par page

- Toute refonte visuelle doit respecter le flux métier validé.
- Une page ne doit pas afficher des blocs métier sans relation claire avec la visite, le patient, la facture ou la prescription.
- Les données secondaires doivent être chargées progressivement.

## Tableaux Cyber-HUD (Standard Mission Control)
- **Conteneur** : Seamless (sans cadre extérieur superflu). Le tableau est encapsulé dans un HUD avec motif de grille radiale (`radial-gradient`) et effet de verre dépoli (`backdrop-blur-xl`).
- **Défilement** : Le défilement est strictement **interne** au tableau. L'en-tête (`thead`) doit être **fixe** (`sticky top-0`) avec un effet de flou pour rester lisible sur le contenu défilant.
- **En-têtes** : Typographie technique (`font-black uppercase italic`), espacement des lettres large (`tracking-[0.2em]`). Les libellés doivent suivre la nomenclature HUD (ex: `OPERATEUR_SYSTEME`, `NODE_STATE`) et être traduisibles (FR/EN).
- **Lignes (Nodes)** :
  - Chaque ligne est traitée comme un "nœud système" avec une barre d'accentuation à gauche (`border-l-4`).
  - **Survol** : Illumination de la barre latérale, halo lumineux (`glow`) sur l'avatar et apparition des commandes à droite.
  - **Sélection** : Le clic sur une ligne active le "mode sélection" qui maintient tous les effets visuels de survol de manière persistante.
- **Données Techniques** : Utilisation systématique de polices mono-espace (`font-mono`) pour les identifiants, matricules, téléphones et clés d'accès.
- **Barre de Statut (Footer)** : Chaque tableau doit comporter une barre de statut technique en bas affichant le nombre de nœuds (`TOTAL_NODES`), l'état de synchronisation (`SYNC: REALTIME`) et un indicateur d'activité pulsé.
- **Actions** : Les commandes de ligne (Modifier, Supprimer) sont centrées à droite et ne deviennent visibles (en pleine opacité) qu'au survol ou en sélection.
