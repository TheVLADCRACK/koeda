# DESIGN.md — Système de design de Koeda

> Référence unique pour toutes les interfaces : back-office, espace partenaire, console d'administration, app livreur, site public. Tiré de l'analyse des 25 maquettes du dossier `Exemples interfaces/` (à la racine du projet). Ces maquettes sont une **inspiration de style**, pas des écrans à copier : on reprend leur langage visuel, on l'applique aux écrans de Koeda.
>
> **Identité de marque** (couleur principale, déclinaisons du logo, ton) : définie par le porteur. Couleur principale fixée le 20/11/2026 : Indigo (§ 3.2). Toute décision de marque du porteur est reportée ici avant d'être codée.

---

## 1. L'esprit

**Premium, calme, dense sans être chargé.** Les maquettes de référence (Pathline, Enrolliq, Grand Prix Hotel, applis mobiles « Vacation », « Remove payment method ») partagent cinq traits :

1. **Beaucoup de blanc.** Fond blanc ou gris très clair, cartes blanches, filets fins. La couleur est rare, donc elle signifie quelque chose.
2. **Une seule couleur d'action** (bleu vif), utilisée pour le bouton principal, l'élément actif et les liens. Les autres couleurs ne servent qu'aux statuts et aux données.
3. **Hiérarchie par la typographie**, pas par des décorations : un titre net, un sous-titre gris, des chiffres en gras, des métadonnées petites et grises.
4. **Des listes qui se lisent en un coup d'œil** : pastille d'état à gauche, titre + ligne de métadonnées au centre, valeur alignée à droite.
5. **Des écrans qui expliquent** : chaque écran dit ce qui se passe et ce qui va se passer (« Ce relevé est prêt. Partagez-le avant 21 h. »), comme les écrans « What happens next » des maquettes.

Ce qu'on **ne** fait pas : dégradés partout, ombres lourdes, couleurs saturées en aplat, icônes 3D, illustrations décoratives dans l'app, texte gris clair illisible au soleil.

## 2. Inventaire des maquettes et ce qu'on en retient

| # | Maquette | Ce qu'on reprend | Écran Koeda concerné |
|---|---|---|---|
| 1, 2, 3 | Pathline « Your path right now », « Updating your path » | Liste à pastilles d'état (✓ vert, numéro cerclé, ligne active surlignée en bleu clair), métadonnées « point de couleur + libellé · icône + type », valeur alignée à droite ; panneau « What's being checked » avec étapes cochées | Pipeline (liste mobile), détail commande, file « En cours » |
| 4, 5, 9 | « Factoring warm-up: done » | Tableau sobre (en-tête gris clair, filets, pastilles de résultat « • Correct »), carte récapitulative à droite (grand chiffre « 3/10 », barres par catégorie), frise « What happens next » | Relevé du partenaire, fiche de caisse livreur, résultat d'import |
| 6, 7, 8 | Pathline exercice / vidéo | En-tête d'écran de tâche (← retour, titre, étape, actions à droite, minuteur cerclé rouge), colonne gauche de contexte + zone de travail à droite, barre de raccourcis clavier | Saisie de commande (collage à gauche, fiche à droite), minuteurs |
| 10, 12 | « Here's where you're starting » | Jauge semi-circulaire, liste « Gaps to close » avec badges (« Needed first », « Weak », « Moderate »), panneau gauche de synthèse | Tableau de bord partenaire (taux de livraison/échec), retours d'onboarding |
| 11, 23 | « Reading your answers », « Finding courses… » | Écran de traitement : liste d'étapes avec icône, texte de statut à droite, ✓ / sablier / rond vide, squelettes de résultats | Analyse d'un collage multiple, import Excel, génération des relevés |
| 13, 14 | Assistant « Set up your path » | Assistant en deux panneaux : contexte à gauche, étape à droite (indicateur d'étapes en tirets, grand titre, cartes de choix illustrées avec case à cocher, « Back » à gauche, bouton principal à droite) | Onboarding de l'agence, questionnaire |
| 15, 16, 17 | Grand Prix Hotel « Reports & Analytics » | Barre latérale groupée (sections en petites capitales grises), rangée de KPI (icône teintée, libellé, grand chiffre, variation ▲/▼ colorée), sélecteur de rapports en cartes, graphiques doux (barres arrondies grises avec une barre mise en avant, aire bleue en dégradé, grilles pointillées) | Tableau de bord agence, statistiques, console admin |
| 18 | Mobile « Vacation » | Anneau de progression, cartes empilées, lignes de réglage (icône · libellé · valeur · chevron), bouton principal en pilule pleine largeur | App livreur (Mon activité), page Abonnement mobile |
| 19 | « Remove payment method? » | Boîte de confirmation destructive : grande icône dans un halo doux, titre centré, aperçu de l'objet, « Annuler » en contour + action rouge en pilule | Toutes les confirmations destructives (annuler une commande, suspendre un livreur, supprimer) |
| 20, 22 | Cartes mobiles riches | Carte haute avec visuel, puces (« chips »), méta en ligne (★ · ⏱ · ≡), deux boutons côte à côte (secondaire gris, principal bleu) | Fiche commande livreur (Appeler / WhatsApp), fiche produit |
| 21 | « What topics are you interested in? » | Barre de progression en segments, liste de choix en cartes avec case à cocher, « Skip » discret | Questionnaire d'onboarding sur mobile |
| 24 | Enrolliq connexion | Écran partagé : formulaire centré à gauche (bouton Google plein, Apple et autre en contour, mentions légales), panneau illustratif à droite sur fond quadrillé avec mini-cartes flottantes du produit | Connexion / inscription agence, connexion console |
| 25 | Carte de course (carte + trajet) | Montant en gros, ligne de méta, carte arrondie, frise verticale départ → arrivée (cercle → épingle), ligne de pied | Fiche commande livreur (lieu, expédition), suivi partenaire |

Les fonds pastel dégradés (vert sauge, bleu ciel, lavande, pêche) des maquettes sont des **mises en scène de présentation**. On ne les utilise que sur le site public et les écrans de connexion, jamais derrière les écrans de travail.

## 3. Jetons de design

Les jetons vivent dans `packages/ui/tokens.css` (variables CSS, Tailwind 4 `@theme`) et sont partagés avec l'app livreur. **Aucune valeur en dur dans les composants.**

### 3.1 Couleurs — neutres

Thème **sombre** : utilisé seulement par l'app livreur pour l'instant (thème du téléphone par défaut). Le web (back-office, espace partenaire, console, site) est en **thème clair** ; son mode sombre viendra plus tard, avec les mêmes jetons.

| Jeton | Clair | Sombre | Usage |
|---|---|---|---|
| `--bg` | `#FFFFFF` | `#0B0D12` | Fond des écrans de travail |
| `--bg-subtle` | `#F7F8FA` | `#11141B` | Fond de page derrière les cartes, barre latérale |
| `--surface` | `#FFFFFF` | `#151922` | Cartes, panneaux, boîtes |
| `--surface-muted` | `#F3F4F6` | `#1B202B` | En-têtes de tableau, champs, puces, survol |
| `--border` | `#EDEFF2` | `#262C38` | Filets, contours de carte |
| `--border-strong` | `#DDE1E7` | `#333A48` | Contours de champs, boutons secondaires |
| `--text` | `#111318` | `#F3F5F8` | Titres, chiffres, texte principal |
| `--text-secondary` | `#4E505C` | `#B4BAC6` | Texte courant secondaire |
| `--text-muted` | `#8A90A0` | `#7D8494` | Métadonnées, libellés, aides |
| `--text-on-accent` | `#FFFFFF` | `#FFFFFF` | Texte sur bouton principal |

Le gris le plus clair autorisé pour un texte utile est `--text-muted` (contraste ≥ 4,5:1 sur blanc). Dans l'app livreur, montants et boutons visent 7:1.

### 3.2 Couleurs — marque et action : **Indigo** (choisie le 20/11/2026)

| Jeton | Valeur | Usage |
|---|---|---|
| `--accent` | `#2B44D9` | Bouton principal, élément actif, liens, focus, couleur du logo. Texte blanc dessus : 7,2:1 |
| `--accent-hover` | `#1F33B3` | Survol |
| `--accent-soft` | `#EBEEFC` | Ligne active, fond de sélection, puce active |
| `--accent-ring` | `rgba(43,68,217,.28)` | Anneau de focus |
| `--ink` | `#0E1747` | Indigo très foncé : fonds de marque sombres, titres de marque |
| `--accent-dark` | `#8392E9` | Couleur d'action en **thème sombre** (app livreur) : 6,1:1 sur `--surface` sombre |

### 3.3 Couleurs — statuts et données

| Jeton | Valeur (pastille, graphique) | Fond doux (`-soft`) | Texte (`-text`, ≥ 4,5:1) | Sens dans Koeda |
|---|---|---|---|---|
| `--success` | `#1FB866` | `#E8F8EF` | `#157E46` | Livrée, payé, synchronisé, variation positive |
| `--danger` | `#E8344A` | `#FDECEE` | `#D5182F` | Échec, écart, erreur, action destructive, variation négative |
| `--warning` | `#F59E0B` | `#FEF4E2` | `#9A6306` | À affecter, en retard bientôt, attention |
| `--orange` | `#F97316` | `#FFF1E7` | `#B74E05` | Prête à lancer, heure de livraison proche |
| `--info` | `#0EA5E9` | `#E0F2FE` | `#0369A1` | En cours (bleu ciel, distinct de l'indigo d'action ; décision du 20/11) |
| `--neutral` | `#8A90A0` | `#F1F2F4` | `#666D7E` | Annulée, archivée, désactivé |
| `--violet` | `#7C5CFC` | `#F1EDFF` | `#6C48FC` | Badge « Reportée », expédition |

**Règle** : un libellé de statut s'écrit toujours avec la variante `-text` sur le fond `-soft` ; la couleur vive ne sert qu'aux pastilles, points, barres et icônes (décision du 20/11 : les couleurs vives en texte n'atteignaient pas 4,5:1).

Statuts de commande (CDC 10.2) : À affecter = ambre · Prête = orange · En cours = bleu ciel · Livrée = vert · Échec = rouge · Annulée = gris · Reportée = violet.

Palette de graphiques (séries, dans cet ordre) : `#2B44D9`, `#F59E0B`, `#1FB866`, `#7C5CFC`, `#E8344A`, `#14B8C4`. Une barre mise en avant peut porter un dégradé doux (`#FFC24D → #FF8A3D`, comme maquette 15) ; les autres barres restent `--surface-muted`.

### 3.4 Typographie

| Jeton | Taille / interligne | Graisse | Usage |
|---|---|---|---|
| `display` | 32/40 | 600 | Titre d'assistant, grand chiffre de synthèse (« 3/10 ») |
| `h1` | 24/32 | 600 | Titre d'écran |
| `h2` | 18/26 | 600 | Titre de carte, de section |
| `h3` | 15/22 | 600 | Titre de ligne de liste |
| `body` | 14/20 | 400 | Texte courant (back-office) |
| `body-mobile` | 16/24 | 400 | Texte courant (app livreur, mobile) |
| `small` | 13/18 | 400 | Métadonnées, cellules secondaires |
| `caption` | 12/16 | 500 | Libellés de KPI, en-têtes de tableau |
| `overline` | 11/16, `letter-spacing: .06em`, majuscules | 600 | Sections de la barre latérale (« COMMANDES », « ARGENT ») |
| `kpi` | 28/34 | 600 | Chiffres des tuiles KPI |
| `amount-xl` | 34/40 | 700 | Montant à collecter dans l'app livreur |

Police : **Geist Sans partout** (web, app livreur, documents PDF), variable, auto-hébergée en WOFF2, sous-ensemble latin, repli `system-ui`. Chiffres : `font-variant-numeric: tabular-nums` partout où l'on aligne des montants. Montants formatés selon la devise de l'agence : `13 900 F`, `₦16,000`.

### 3.5 Espacements, rayons, ombres

- Grille de 4 px. Échelle : 4, 8, 12, 16, 20, 24, 32, 40, 48.
- Padding de carte : 20 (back-office), 16 (mobile). Écart entre cartes : 16 à 24.
- Rayons : `--radius-sm` 8 (puces, petits boutons) · `--radius-md` 12 (champs, boutons, lignes actives) · `--radius-lg` 16 (cartes) · `--radius-xl` 24 (boîtes de dialogue, cartes mobiles) · `--radius-full` (pilules, pastilles).
- Ombres très légères :
  - `--shadow-card` : `0 1px 2px rgba(16,24,40,.04)` + contour `--border` ;
  - `--shadow-pop` : `0 8px 24px rgba(16,24,40,.08)` (menus, popovers) ;
  - `--shadow-accent` : `0 8px 20px rgba(43,68,217,.28)` (bouton principal mobile uniquement).
- Mouvement : 150 à 200 ms, `cubic-bezier(.2,.8,.2,1)`, uniquement opacité et transformations. `prefers-reduced-motion` respecté.

## 4. Mise en page

### 4.1 Back-office et console (ordinateur)

```
┌──────────────┬─────────────────────────────────────────────────────────┐
│ [logo] Agence▾│ Commandes / Pipeline                      [Actions] [+] │
│ 🔍 Rechercher │ Pipeline                                                │
│               │ Mardi 18 novembre · 46 commandes                        │
│ COMMANDES     │ ┌──KPI──┐ ┌──KPI──┐ ┌──KPI──┐ ┌──KPI──┐ ┌──KPI──┐       │
│ ▣ Pipeline 12 │ └───────┘ └───────┘ └───────┘ └───────┘ └───────┘       │
│ ▢ Archives    │ ┌───────────────┐ ┌───────────────┐ ┌─────────────────┐ │
│ ARGENT        │ │ En attente  7 │ │ En cours   12 │ │ Terminées  36   │ │
│ ▢ Caisse      │ │  cartes…      │ │  cartes…      │ │  cartes…        │ │
│ ▢ Relevés     │ └───────────────┘ └───────────────┘ └─────────────────┘ │
│ …             │                                                         │
│ ┌ Essai : 9 j┐│                                                         │
│ ☾ Thème  ? Aide│                                                        │
│ (◉) Nom ▾     │                                                         │
└──────────────┴─────────────────────────────────────────────────────────┘
```

- **Barre latérale** 248 px, fond `--bg-subtle`, repliable en icônes (72 px). En haut : logo + nom de l'agence + sélecteur (antennes en Business). Puis champ de recherche (⌘K). Puis groupes de navigation avec titres `overline`. Élément : icône 18 px + libellé 14 + compteur à droite (puce grise, rouge si urgent). Élément actif : fond `--surface`, contour `--border`, texte `--text`. En bas : carte d'état (essai, progression de l'onboarding), Thème, Aide, profil.
- **En-tête de page** : fil d'Ariane `small` gris (« Commandes / Pipeline »), titre `h1`, sous-titre gris, actions alignées à droite (boutons secondaires en contour, un seul bouton principal).
- **Contenu** : largeur fluide, maximum 1440 px, grille de 12 colonnes, gouttière 24.
- **Panneau latéral de détail** (480 px, à droite) pour ouvrir une commande sans quitter le pipeline.

### 4.2 Espace partenaire et mobile web

Une colonne, en-tête compact (logo de l'agence, nom du partenaire), onglets en bas (Commandes · Argent · Stock & chiffres). Les tableaux deviennent des listes de cartes.

### 4.2 bis Console d'administration

- Même coque que le back-office, avec le **logo Koeda complet seul**, sans mention « Console » à côté (décision du 20/11). Le favicon (pastille ambre) distingue l'outil interne.
- Barre latérale en trois groupes (CDC 8.17.1) : Pilotage · Revenus · Plateforme. Les écrans prévus après le pilote restent visibles dans les maquettes ; l'affiliation apparaît grisée « Plus tard ».
- Barre du haut : grande recherche globale (⌘K), période, notifications, profil. Sur mobile, la recherche passe en bouton.
- Connexion sans Google ni Apple ni inscription : logo complet centré en haut, carte centrée avec l'icône Koeda, mot de passe puis **code e-mail à chaque connexion**.
- Graphiques d'évolution par jour : **barres** (la dernière en couleur pleine avec sa valeur), pas de courbe fine.
- Formules affichées en étiquettes : Essentiel (gris), Pro (indigo doux), Business (encre). Pays affichés par leur code ISO (CM, CI, SN…) dans une étiquette grise, sans drapeau.
- Actions sensibles (offrir des jours, prolonger l'essai, suspendre, supprimer) en boîte de dialogue avec **motif obligatoire** ; la suppression définitive montre ses quatre étapes.
- Support : boîte de réception en trois colonnes (liste, conversation, fiche de l'agence) ; sur mobile, la conversation prend l'écran avec un bouton retour et la fiche passe dessous.

### 4.3 App livreur (Capacitor)

- En-tête : **logo Koeda** (jamais celui de l'agence), puis avatar, « Bonjour Paul » et le nom de l'agence sur la ligne du dessous (décision du 20/11). Les notifications portent l'icône et le nom Koeda, l'agence sur la ligne du dessous.
- Mise en page inspirée de la maquette de référence du porteur : carte sombre (indigo très foncé) « prochaine livraison » avec tracé décoratif, actions rapides en cercles, cartes blanches à vignette, barre de navigation flottante en pilule, fiche commande avec en-tête sombre (trajet) et panneau clair qui remonte, boutons rayon 12 (seule la barre de navigation reste en pilule).
- Carte de synthèse du jour (livrées · échecs · annulées ; **À remettre** en gros).
- Onglets segmentés « À livrer (n) » / « Terminées ».
- Liste de cartes de commande (voir 5.6).
- Barre flottante en bas : Accueil · Commandes · Activité · Réglages (Réglages ouvre une fenêtre, pas une page).
- L'accueil est un **tableau de bord** (prochaine livraison, actions rapides fonctionnelles : appeler l'agence, Ma caisse, À livrer, Historique ; à remettre ; livrées, échecs, annulées ; deux prochaines commandes). La liste complète vit dans la page **Commandes**. Pages : Ma caisse (encaissements, versements, colis à rendre) et Historique (archives).
- Carte de commande : identifiant, partenaire, produit, lieu à gauche ; **montant à collecter** et heure ou statut à droite ; aucune illustration.
- Zone tactile minimale 48 px, boutons d'issue 56 px de haut, pleine largeur.
- Thème clair et sombre, **par défaut celui du téléphone**.
- Conçue sur une base de 360 × 640 points, fluide jusqu'à 430 ; vérifiée à 360, 375, 393 et 412 de large.

### 4.4 Points de rupture

`sm` 640 · `md` 768 · `lg` 1024 (barre latérale visible) · `xl` 1280 · `2xl` 1536.

## 5. Composants

Base : **shadcn/ui** restylé avec les jetons ci-dessus. Réutiliser avant de créer.

### 5.1 Boutons

| Variante | Style | Usage |
|---|---|---|
| Principal | Fond `--accent`, texte blanc, rayon 12 (web et mobile), hauteur 40 (web) / 52–56 (mobile), icône à droite si l'action avance (« Continuer › ») | **Une seule fois par zone** |
| Secondaire | Fond `--surface`, contour `--border-strong`, texte `--text` | Actions annexes (« Exporter CSV », « Retour ») |
| Discret | Sans fond, texte `--text-secondary`, fond au survol | Barres d'outils, menus |
| Destructif | Fond `--danger`, texte blanc ; ou contour rouge pour les cas moins graves | Annuler une commande, suspendre, supprimer |
| Icône | 36×36, contour fin, rayon 10 | Menu ⋯, filtres, fermeture |

États : survol, focus (anneau `--accent-ring` 3 px), désactivé (opacité 45 %), **chargement** (indicateur + libellé conservé, bouton désactivé pour empêcher le double envoi).

### 5.2 Champs

**Règle globale** : le texte d'un champ (valeur, texte d'exemple, indicatif, suffixe) est **toujours centré verticalement**, par une règle de base appliquée à tous les champs, jamais réglée champ par champ. Hauteur 40 (web) / 48 (mobile), fond `--surface`, contour `--border-strong`, rayon 12, libellé au-dessus en `small` 500, aide en dessous en `small` gris, erreur en rouge sous le champ (le formulaire n'est jamais vidé). Champ montant : chiffres seulement, devise affichée en suffixe gris. Champ téléphone : drapeau + indicatif du pays à gauche. Recherche : icône loupe, raccourci `⌘K` affiché à droite.

Zone **« Coller le message WhatsApp »** : grande zone de texte en `--surface-muted`, bordure pointillée, icône de presse-papiers, texte d'aide ; après analyse, chaque champ reconnu porte une coche verte, un champ incertain un fond `--warning` doux.

### 5.3 Puces et badges

- **Pastille de statut** : rond 6 px de la couleur + libellé `small` 500, fond doux, rayon pleine pilule (« • Livrée »). Toujours couleur **et** mot.
- **Badge** : texte 11–12 500, fond doux, rayon 6 (« Partenaire », « Expédition », « Reportée », « Recommandée »).
- **Compteur** : pilule grise `caption`, rouge si action urgente.

### 5.4 Tuile KPI (maquettes 15–17)

```
┌─────────────────────────┐
│ [▢] Collecté aujourd'hui│  ← icône 28 px dans un carré teinté + libellé caption gris
│ 148 400 F               │  ← kpi, tabular-nums
│ ▲ 12,4 % vs mardi dernier│ ← small, vert/rouge + flèche pleine
└─────────────────────────┘
```

Rangée de 4 ou 5 tuiles. Cliquable vers la liste concernée. Un chiffre absent affiche un **état vide explicite** (« — Pas encore de donnée »), jamais un zéro inventé.

### 5.5 Listes et tableaux

- **Liste à pastilles** (maquettes 1–2) : pastille d'état à gauche (✓ dans un cercle vert doux, numéro cerclé, sablier), titre `h3`, ligne de méta en dessous (point coloré + libellé · icône + type), valeur alignée à droite en `body` 500 tabulaire. Ligne active : fond `--accent-soft`, rayon 12.
- **Tableau** (maquettes 4–5) : en-tête `caption` gris sur `--surface-muted`, lignes de 44 px séparées par des filets, colonnes numériques alignées à droite, résultat en pastille. Tri, filtres et pagination. Sur mobile : liste de cartes.

### 5.6 Carte de commande (pipeline et app livreur)

```
┌──────────────────────────────────────────┐
│ Kanga Shop                  ⏱ 42 min   ⋯ │  ← nom du partenaire (h3) · minuteur · menu
│ Powerbank × 1                            │  ← produit (body)
│ Jouvence · 6 58 56 06 86                 │  ← lieu · téléphone (small, gris)
│ 13 900 F   frais 1 000 F    🕒 15 h      │  ← montant (600) · frais (gris) · heure
│ [ Affecter un livreur ]                  │  ← une seule action principale
└──────────────────────────────────────────┘
```

Compacte (≈ 132 px de haut), rayon 16, contour `--border`. Minuteur gris → orange (> 30 min) ; heure neutre → orange (≤ 60 min) → rouge (atteinte). Badges Partenaire / Expédition / Retour / Reportée en haut à droite. Dans l'app livreur : pas de frais, montant à collecter en `amount-xl` dans la fiche.

### 5.7 Colonnes du pipeline

Colonne : titre `h2` + compteur, sous-groupes repliables (« À affecter », « Prêtes à lancer »), bandeau rouge en tête pour les commandes en retard. Défilement interne, cartes virtualisées. Sur mobile : onglets segmentés avec compteurs.

### 5.8 Indicateur d'étapes et frise

- Assistant : tirets horizontaux, l'étape courante plus large et en `--accent` (maquettes 12–14) ; « Étape 2 sur 5 · Livreurs » au-dessus.
- Frise « Et ensuite » (maquette 5) : points reliés par une ligne, étapes passées en vert, étape courante en bleu, futures en gris.
- Frise verticale départ → arrivée (maquette 25) pour l'expédition et le suivi.

### 5.9 Écran de traitement (maquettes 11, 23)

Titre avec icône animée sobre, phrase qui donne la durée (« Cela prend une dizaine de secondes. Rien n'est perdu. »), liste d'étapes (icône · libellé · statut à droite · ✓ / sablier / rond vide), squelettes du résultat en dessous.

### 5.10 Boîtes de dialogue

- Standard : rayon 24, largeur 440, titre `h2`, texte, actions en bas à droite.
- **Destructive** (maquette 19) : icône dans un halo doux de la couleur, titre centré, aperçu de l'objet concerné (« Commande MTJ-1254 · Kanga Shop »), « Annuler » en contour + action rouge. Les actions graves demandent en plus une saisie (nom, « SUPPRIMER ») ou un code e-mail.
- Mobile : feuille montante (bottom sheet) avec poignée.
- **Fond flouté** (28/11/2026) : toute fenêtre ou tout panneau latéral floute l'écran derrière (`backdrop-filter: blur(8px)`), à la manière d'Apple.
- **Boutons du pied** : côte à côte et de même largeur (« Annuler » / action) ; dans un panneau latéral, « Fermer » à gauche et l'action principale à droite.
- **Suppression d'un livreur** : saisie du nom du livreur pour activer « Supprimer ».

### 5.10 bis Copie au clic

Tout code, numéro ou montant à copier (code d'activation, numéro de reversement) se copie **en cliquant sur la valeur elle-même**, en plus de l'icône copier : la valeur s'efface, « Copié » apparaît en vert, puis la valeur revient ; la même animation rejoue à chaque clic (composant `CopyValue`).

### 5.11 Graphiques

Barres arrondies (rayon 8), série mise en avant colorée, autres en gris doux ; aires en dégradé de `--accent` à transparent ; grilles horizontales pointillées `--border` ; axes en `caption` gris ; légende par points ; info-bulle en `--shadow-pop`. Pas de graphique 3D, pas de camembert au-delà de 4 parts. Bibliothèque légère (Recharts ou équivalent), chargée seulement sur les pages qui en ont besoin.

### 5.12 Notifications, toasts, bandeaux

- Toast en bas à droite (web) / en haut (mobile), 4 s, avec action « Annuler » quand c'est possible.
- Bandeaux pleine largeur : hors ligne (gris), notifications désactivées (bleu doux, cliquable), abonnement (orange), maintenance (rouge doux).
- Centre de notifications : liste groupée par jour, balayage pour supprimer, corbeille rouge pour tout vider (avec confirmation).

### 5.13 Carte Parrainage (page Abonnement)

Titre `h2` « Parrainage », texte explicatif, champ de lien en lecture seule + bouton « Copier » (contour, icône), bouton « Partager sur WhatsApp », ligne de compteurs en `small` gris (« Filleuls inscrits : 0 · abonnés : 0 · jours gagnés : 0 »). Texte : la filleule reçoit 7 jours d'essai en plus, la marraine gagne 14 jours dès le premier paiement de sa filleule.

### 5.14 États obligatoires de chaque écran

Chargement (squelettes, jamais d'écran blanc) · vide (phrase utile + action : « Aucune commande en attente. Collez un message WhatsApp pour commencer. ») · erreur (message clair + code de référence + Réessayer / Signaler) · hors ligne · droits insuffisants · agence bloquée.

## 6. Connexion, inscription, onboarding

- **Connexion / inscription** (maquette 24) : écran partagé. À gauche, logo, titre « Bienvenue sur Koeda », bouton Google plein, Apple en contour, séparateur « ou », e-mail + mot de passe, mentions légales, sélecteur de langue en haut. À droite (≥ `lg`), panneau sur fond quadrillé très clair avec mini-cartes flottantes du produit (une carte de commande, une tuile « Collecté aujourd'hui », un relevé) et une phrase de valeur.
- **Assistant d'onboarding** (maquettes 13–14, 21) : panneau gauche de contexte (ce qui est déjà configuré, conseils), panneau droit avec indicateur d'étapes, grand titre, cartes de choix, « ‹ Retour » en bas à gauche et bouton principal en bas à droite. Le questionnaire n'a pas de bouton « Passer ».

## 7. Logos et identité

- Fichiers source : `Exemples interfaces/brand/` (`icone.png`, `logo.png`, `icone + logo.png`), noir sur blanc.
- Livrables à produire : **SVG uniquement** dans `packages/ui/assets/brand/` : `koeda-icon.svg`, `koeda-wordmark.svg`, `koeda-lockup.svg`, avec variantes `-dark` (blanc sur sombre) et en couleur de marque quand le porteur l'aura fixée. Couleur pilotée par `currentColor` pour s'adapter au thème. Favicons et icônes d'app générés depuis le SVG de l'icône.
- Zone de protection : la hauteur du « o » de Koeda autour du logo. Taille minimale de l'icône : 20 px ; du logo complet : 96 px de large.
- **Pas de marque blanche** (décision du 20/11) : l'espace partenaire, l'app livreur et la console portent toujours le logo Koeda, quelle que soit la formule. Le logo de l'agence figure seulement sur ses documents (PDF). La mention discrète et cliquable « Généré avec Koeda » (lien `PUBLIC_SITE_URL`) reste **toujours affichée**.
- Documents (relevés, reçus, bons, factures, rapports) : générés dans le navigateur à la demande, jamais stockés ; mise en page commune, Geist Sans, pied de page « Généré avec Koeda ».

### 7.1 Décisions d'identité (20/11/2026) — **identité validée par le porteur**

- **Fichiers définitifs** dans `packages/ui/assets/brand/` : logos (`koeda-icon`, `koeda-wordmark`, `koeda-lockup`) en `currentColor`, en `-dark` (blanc) et en `-brand` (indigo) ; `favicons/` (site public, application de l'agence, console, espace partenaire ; l'espace affilié aura le sien après le lancement) ; `app/` (Android : couches avant et arrière ; iOS 1024 ; PWA de l'espace partenaire masquable ; icône de notification monochrome ; écrans de démarrage clair et sombre). Les exports PNG exigés par Android et iOS seront produits au lot 3, à partir de ces SVG.
- **Favicons** : site public = icône indigo sur fond transparent ; application de l'agence = icône blanche sur carré indigo ; console = icône blanche sur carré presque noir + pastille ambre ; espace partenaire = icône indigo sur fond doux cerclé.
- **Illustrations** : dessin au trait de 2 px, une touche d'indigo, fond rond doux, SVG en ligne (voir `maquettes/maquette.html`, I-08).

- **Livrables produits** (en attente de validation) : `packages/ui/assets/brand/koeda-icon.svg`, `koeda-wordmark.svg`, `koeda-lockup.svg` (`currentColor`) ; `packages/ui/assets/fonts/Geist-Variable.woff2` ; section Identité de `maquettes/maquette.html` (I-01 à I-10). Favicons, icônes d'app et variantes en couleur seront écrits en fichiers une fois la couleur choisie.
- **Couleur principale : Indigo `#2B44D9`** (choisie le 20/11/2026 parmi trois directions : Indigo, Émeraude, Terre). Jetons en § 3.2.
- **Logo** : vectorisation **fidèle, légèrement nettoyée** (courbes lissées, alignements corrigés, net dès 16 px), sans changement visible du dessin.
- **Icônes** : **Hugeicons, version gratuite** (`@hugeicons/core-free-icons` 4.4.0, **licence MIT vérifiée**, copie dans `packages/ui/assets/icons/HUGEICONS-LICENSE.md`), style trait 1,5 px, 18–20 px ; seules les icônes utilisées sont embarquées en SVG. On n'en dessine jamais soi-même. Correspondances : tableau de bord `DashboardSquare01`, pipeline `Kanban`, archives `Archive02`, caisse `Wallet01`, relevés `Invoice01`, reversements `MoneySend01`, partenaires `Handshake` (poignée de main), commandes livrées `SafeDelivery01` (main qui remet un colis), livreurs `Motorbike02`, stock `Warehouse`, statistiques `Analytics01`, équipe `UserGroup`, paramètres `Settings02` (engrenage), support `CustomerSupport`, notifications `BellRing` (cloche qui sonne, plus illustrative qu'une cloche simple — décision du 23/11). Le jeu gratuit n'a ni « deux personnes qui se serrent la main » ni « colis passé de main en main » : ce sont les plus proches (choix du 20/11).
- **Illustrations** (états vides, onboarding, code e-mail) : volume léger, fond rond indigo doux, objet blanc au trait indigo foncé, une touche d'indigo, ombre portée, petits éclats (maquette I-08).
- **Sous-menu de section** : colonne à gauche du contenu (Paramètres, Équipe et RH). Quand le contenu a besoin de largeur (tableaux), il est réduit aux icônes (52 px) avec une infobulle ; en mobile, il devient une rangée défilante.
- **Mention « Généré avec Koeda »** : le lien est porté par le mot « Koeda » ; l'adresse du site n'est jamais écrite en clair.
- **Formules d'abonnement** : prix par mois en grand ; en annuel, ancien prix mensuel barré en rouge, montant annuel et économie juste dessous ; interrupteur Mensuel / Annuel ; « Voir tout ce qui est inclus » pour la liste complète. À l'expiration, la formule supérieure est mise en avant (couronnes dorées, appel à l'action principal).
- **Aucune mention de l'absence de remboursement** dans l'interface : elle figure dans les conditions acceptées à l'inscription.
- **Logo affiché** : l'espace partenaire et l'app livreur montrent toujours le logo Koeda ; l'agence apparaît par son nom (sélecteur d'agence, ligne sous le logo).
- **Frises (historique, étapes)** : ligne et pastilles sur le même axe vertical, pastille de 12 px centrée sur la ligne.
- **Aucun emoji dans l'interface** : icônes Hugeicons et drapeaux SVG à la place.
- **Connexion et inscription** : panneau de droite avec une carte de quartier et un trajet de livraison, voile clair à gauche, cartes du produit alignées sur une même colonne.
- **Police** : Geist Sans partout.

## 8. Rédaction de l'interface

- Français et anglais, phrases courtes, verbes d'action sur les boutons (« Lancer », « Partager le relevé »).
- **Vouvoiement**, ton direct et sans jargon : « Collez le message WhatsApp », « Votre relevé est prêt ».
- Vocabulaire imposé de `docs/PROJECT.md` § 10 (partenaire, lancer, montant à collecter, versement, reversement).
- Jamais de jargon technique ni anglicisme inutile dans l'interface française.
- Chaque message d'erreur dit ce qui s'est passé et quoi faire.

## 9. Accessibilité

HTML sémantique, navigation complète au clavier, focus visible, contrastes ≥ 4,5:1 (7:1 pour l'app livreur), cibles tactiles ≥ 44 px (48–56 dans l'app livreur), textes agrandissables, `aria-live` pour les nouvelles commandes, jamais la couleur seule pour porter un sens.

## 10. Contrôle avant validation d'une maquette

- [ ] Une seule action principale par zone
- [ ] Jetons uniquement, aucune couleur en dur
- [ ] Statuts : couleur + mot
- [ ] États chargement / vide / erreur / hors ligne présents
- [ ] Thème clair vérifié (le sombre ne concerne que l'app livreur pour l'instant)
- [ ] Mobile vérifié (360 px) et ordinateur (1440 px)
- [ ] Montants en chiffres tabulaires, devise de l'agence
- [ ] Vocabulaire conforme à PROJECT.md
- [ ] Poids : pas d'image ni de bibliothèque superflue
