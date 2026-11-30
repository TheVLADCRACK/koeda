# Démos intégrées

Les démos sont de vraies interfaces Koeda recopiées de `maquettes/maquette.html` (écrans A-12, A-13, A-15, A-23, A-26, A-44, D-03, D-05, D-06), avec des données fictives (Douala, Yaoundé, FCFA). Aucune donnée réelle, aucun appel à l'API de l'app, pas d'iframe.

| Fichier | Démo | Écran source |
|---|---|---|
| `components/demos/hero-demo.tsx` | tableau de bord vivant (commandes, statuts, encaissé) | A-12 |
| `pipeline-demo.tsx` | pipeline, bouton « Lancer » | A-13, A-14 |
| `paste-demo.tsx` | collage WhatsApp, **vrai analyseur** `parseWhatsApp` de `@koeda/core` | A-15 |
| `driver-demo.tsx` | app livreur dans un téléphone (thème sombre) | D-03, D-05, D-06 |
| `cash-demo.tsx` | caisse du jour | A-23 |
| `stats-demo.tsx` | statistiques (courbe qui se dessine) | A-44 |

Règles communes (`shared.tsx`, `demo.module.css`) :
- **Chargement** : `<Demo name="…" />` affiche un aperçu statique, puis importe le code quand la démo approche de l'écran (`rootMargin` 400 px) ; `eager` pour le héros (au repos du navigateur).
- **Responsive par conteneur** (`container-type: inline-size`) : barre latérale dès 540 px de large, indicateurs sur 4 colonnes dès 780 px, colonnes du pipeline dès 720 px, sinon la **version mobile** de l'interface (en-tête mobile, onglets).
- **Animation** : `useTicker` ne tourne que si la démo est visible, l'onglet actif et le mouvement accepté ; en mouvement réduit, état final statique.
- **Défilement** : aucun écouteur tactile bloquant, aucun `touch-action: none`.
- **Styles isolés** : CSS Modules ; seuls les jetons de `packages/ui/tokens.css` sont partagés.

## Mettre à jour une démo quand l'app change

1. Repérer l'écran dans `maquettes/maquette.html` (identifiant A-xx / D-xx) ou le composant de `apps/app/components`.
2. Reporter le balisage dans le composant de démo en remplaçant les données par celles de `ORDERS` (`shared.tsx`) ; garder les classes du module CSS.
3. Reporter les nouvelles règles de style dans `demo.module.css` avec les jetons (jamais de couleur en dur, sauf le thème sombre de l'app livreur).
4. Vérifier à 360, 768 et 1440 px, et en mouvement réduit.
5. Ajouter une démo : nouveau fichier `xxx-demo.tsx` (export par défaut, prop `lang`), l'enregistrer dans `DEMOS` de `demo.tsx`.
