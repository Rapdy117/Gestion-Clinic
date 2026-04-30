# UI_SYSTEM.md — Gestion Clinic

## Statut
Document unique de référence UI/UX pour toute l'application.  
Remplace :
- `DESIGN_SYSTEM.md`
- `UI_UX_GUIDE.md`
- `FUTURE_UI_NOTES.md`

**Ecran de reference visuel** (meme app, meme config) : la route `GET /patients` (ex. `http://localhost:3000/patients` en local). Voir en detail `docs/regles-visualisation/REGLES_VISUELLES.md` — section *Reference ecran*.

## Direction validée (corrigée)
- Style : futuriste maîtrisé (pas gadget)
- Fond animé : global mais discret
- Champs premium : seulement sur zones clés
- Structure : adaptable par module
- Tableaux : interactifs
- Navigation : **sidebar principale + topbar secondaire**
- Mobile : prioritaire
- Formulaires : modernes et lisibles
- Densité : optimisée pour 1366×768
- Notifications : toast modernes

---

## 1. Objectif UX

Créer une interface :
- rapide à lire
- dense mais claire
- moderne sans excès
- adaptée aux écrans 1366×768 (réalité terrain)

Interdictions :
- UI gadget
- surcharge visuelle
- animations inutiles
- duplication de navigation

---

## 2. Layout global (corrigé)

Structure principale :

```text
Sidebar (navigation principale)
Topbar (actions globales)
Contenu
```

## Sidebar
- navigation principale
- modules métier
- compacte
- largeur réduite (optimisée 1366px)

## Topbar
- recherche
- notifications
- utilisateur
- actions globales

---

## 3. Densité & résolution (IMPORTANT)

Contrainte réelle :  
majorité des écrans = **1366×768**

Règles :
- réduire padding global
- réduire hauteur composants
- afficher contenu utile immédiatement
- éviter scroll inutile

---

## 4. Fond animé

Décision : fond animé conservé **MAIS** :

Règles :
- très discret
- opacité faible
- jamais derrière texte critique
- désactivable implicitement sur mobile

---

## 5. Navigation

Décision finale :  
**sidebar = navigation principale**  
**topbar ≠ duplication**

Interdictions :
- menu dupliqué
- navigation redondante
- surcharge horizontale

---

## 6. Tableaux

## Décision
Les tableaux doivent être **interactifs**.

## Capacités minimales
- tri
- recherche
- filtres
- hover clair
- actions visibles
- pagination
- responsive

## Présentation corrigée
- lignes compactes
- hauteur réduite
- densité optimisée
- lisibilité prioritaire

## Règles
- ne pas surcharger horizontalement
- garder les actions simples
- ne pas transformer les tableaux en mini-Excel illisible
- préserver un usage mobile correct

---

## 7. Mobile

## Décision
La compatibilité mobile est **très importante**.

## Conséquences
Chaque écran doit être pensé pour :
- téléphone
- tablette
- desktop

## Règles
- formulaires réorganisés verticalement
- tableaux simplifiés sur mobile
- topbar / navigation adaptée (drawer, etc.)
- zones tactiles larges
- animations allégées sur petits appareils si nécessaire

## Priorité
Le design ne doit jamais casser l'usage mobile.

---

## 8. Formulaires

## Décision
Formulaires **modernes avec animations**.

## Règles
- animation douce au focus
- labels clairs
- hiérarchie nette
- validation visible
- transitions courtes
- sections lisibles

## Bonne pratique
Même si le style est moderne :
- garder la lecture simple
- éviter les effets partout
- privilégier les champs importants

## Structure recommandée
- titre de section
- grille responsive
- actions fixes ou visibles
- résumé si formulaire long

---

## 9. Design visuel

Correction :  
**densité = équilibrée** mais orientée **productivité**

## Ajustements
- moins arrondi (réduire border-radius global)
- moins de glow inutile
- contraste plus net
- hiérarchie plus marquée

---

## 10. Animations

Règles :
- animations légères
- micro-interactions seulement
- pas d'effet permanent inutile

### Notifications (toast)
- apparition discrète
- animation fluide
- position cohérente
- distinction claire succès / erreur / warning / info
- disparition automatique si non critique

---

## 11. Champs premium

Utilisation limitée :
- recherche globale
- saisie clé
- actions critiques

Interdiction : partout

---

## 12. Pages prioritaires visuellement

## Style fort recommandé
- page connexion
- dashboard
- recherche globale
- consultation
- vente
- facture

---

## 13. Règles de cohérence

- l'animation doit rester subtile
- les composants premium doivent être réutilisés
- la logique métier reste prioritaire
- aucune page isolée
- pas de duplication nav
- le mobile doit être validé dès le départ
- le flux métier validé doit guider l’organisation des écrans
- les pages doivent éviter de charger trop de données au démarrage
- chaque refonte doit être faite page par page

---

## 14. Règles critiques ajoutées

Résolution cible : **1366×768**  
UI orientée usage réel  
priorité à la lisibilité métier  
éviter effet "template UI"

---

## Conclusion

Le design final doit être :
- moderne
- dense
- lisible
- rapide
- professionnel
- cohérent avec un usage clinique réel

**priorité = efficacité + clarté**
