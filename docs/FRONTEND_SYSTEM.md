# FRONTEND_SYSTEM.md — Gestion Clinic

## Objectif
Définir la base frontend complète (architecture + shell).

Fusion de :
- `FRONTEND_FOUNDATION.md`
- `APP_SHELL.md`

---

## 1. Stack validée

- React + Vite
- TypeScript
- Tailwind CSS
- React Router
- TanStack Query

---

## 2. Structure projet

```text
/src
  /app
  /components
    /shell
    /ui
  /pages
  /modules
  /services
  /hooks
  /utils
  /types
  /styles
```

---

## 3. Shell obligatoire

Le frontend repose sur un shell unique :

- AppLayout
- Sidebar (navigation principale)
- TopNavigation (actions globales)
- MobileMenu
- AnimatedBackground
- NotificationLayer
- PageContainer
- PageHeader
- PageToolbar

Toutes les pages doivent passer par ce shell.

---

## 4. Règles fondamentales

- ne pas coder logique métier dans UI
- ne pas dupliquer navigation
- ne pas recréer le shell dans les pages
- séparation stricte :
  - UI
  - logique
  - données

---

## 5. Routing

React Router obligatoire.

---

## 6. Data

TanStack Query pour :
- fetch
- cache
- invalidation

Règles de performance :
- ne pas charger toutes les données à l’ouverture d’une page
- utiliser pagination, filtres et chargement progressif
- éviter les requêtes répétées inutiles
- déclencher les appels API selon l’action utilisateur
- afficher d’abord les données utiles immédiatement

---

## 7. UI

Composants de base :
- Button
- Input (premium)
- DataTable
- Toast

---

## 8. Priorité de construction

1. Shell
2. UI components
3. Modules métier

---

## Conclusion

Le frontend doit rester :
- simple
- cohérent
- réutilisable
- évolutif
