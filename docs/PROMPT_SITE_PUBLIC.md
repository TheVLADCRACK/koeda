# Prompt — Site public Koeda (koeda.nerix.site) + blog et son administration

> À copier-coller tel quel dans Claude Code, à la racine du dépôt Koeda.
> Rédigé le 29/11/2026. Ce prompt complète CLAUDE.md, docs/RULES.md et DESIGN.md : il ne les remplace pas.

---

## 0. Ce que je te demande

Tu vas construire le **site public de Koeda** dans `apps/site/` : le site vitrine, la page de téléchargement de l'application livreur, le blog, l'administration du blog et les statistiques du site.

L'application (back-office, espace partenaire, console, app livreur) est déjà développée. Le site doit donc donner l'impression d'appartenir au même produit : même identité, mêmes composants, même ton. Il doit aussi être nettement plus soigné qu'un site vitrine moyen, avec des animations travaillées, sans sacrifier la vitesse sur un téléphone Android d'entrée de gamme en 3G/4G.

Tu ne codes rien avant d'avoir suivi les étapes de la section 22 (analyse → questions → plan → maquettes → validation).

---

## 1. Règles non négociables

Ces règles s'ajoutent à celles de CLAUDE.md et docs/RULES.md. En cas de doute, ce sont les plus strictes qui s'appliquent.

1. Tu me parles toujours en français.
2. **Tu ne fais jamais de commit, de push ni de publication.** C'est moi qui le fais.
3. **Tu ne te cites jamais**, ni dans le code (commentaires, en-têtes, noms de fichiers) ni dans les textes du site.
4. **Tu demandes mon accord avant** : d'installer un paquet, de modifier quoi que ce soit dans `apps/app`, `apps/admin`, `apps/driver` ou `packages/*`, de créer ou modifier une ressource Neon, de toucher à une fonctionnalité critique (auth, paiement, données).
5. Tes questions, tu me les poses sous forme de formulaire (choix proposés, avec ta recommandation en premier).
6. Zéro secret dans le code. Tout passe par `apps/site/.env` (jamais commité) et `apps/site/.env.example` (commité, sans valeurs).
7. Le site n'a **aucun accès à la base de l'application** (PostgreSQL privée du VPS). Il a sa propre base Neon. C'était déjà écrit dans le cahier des charges, ça reste vrai.
8. Tu ne changes pas les versions des outils déjà utilisés dans le monorepo (Next.js, React, TypeScript, Tailwind, etc.). Le site utilise les mêmes.
9. Mon adresse e-mail personnelle n'apparaît nulle part dans le code, les exemples, les tests ou les captures, et n'est jamais présentée comme compte de test.
10. Tu ne fabriques ni témoignages, ni chiffres clients, ni logos de clients, ni avis. Là où il en faudrait, tu laisses un emplacement clairement marqué `[À COMPLÉTER]`.

---

## 2. Documents à lire avant toute chose

Lis-les en entier, dans cet ordre :

1. `CLAUDE.md` et `docs/RULES.md`
2. `DESIGN.md` (système de design de l'application : c'est la référence visuelle du site)
3. `docs/CAHIER DES CHARGES KOEDA.md` — en particulier tout ce qui concerne le site public, la page `/livreur`, la page de maintenance de secours, le portail d'affiliation et la signature « Généré avec Koeda »
4. `docs/PROJECT.md`, `docs/TECHNICAL.md`, `docs/ENVIRONMENT.md`
5. `docs/PLAN.md` et `docs/AUDIT_KOEDA.md` (pour savoir ce qui existe vraiment aujourd'hui)
6. `docs/tools/neon.md` et les autres fiches de `docs/tools/`
7. Le dossier `Exemples interfaces/` et `maquette.html` s'il existe
8. Le code de `packages/ui` (composants, jetons de design) et la façon dont `apps/app` les utilise

Ensuite, **analyse le site d'exemple `https://restio.nerix.site`** (mon autre SaaS) : structure des pages, rythme des sections, animations, transitions, micro-interactions, façon d'intégrer de vraies interfaces du produit dans la page, blog et son administration. Tu t'en inspires pour le niveau de finition et les mécaniques. Tu ne copies ni ses couleurs, ni sa typographie, ni ses textes : l'identité reste celle de Koeda (DESIGN.md, police Geist Sans, logo de `Exemples interfaces/brand/`).

Rends-moi un court compte rendu de cette analyse (ce que tu reprends, ce que tu adaptes, ce que tu écartes et pourquoi) avant de passer au plan.

---

## 3. Décisions déjà prises

| Sujet | Décision |
|---|---|
| Emplacement du code | `apps/site/` dans le monorepo, avec son propre `.env` et sa propre base Neon |
| Hébergement du site | Hostinger (hébergement web, pas le VPS) |
| Base du site | Nouveau projet Neon nommé **`koeda-site`** |
| Authentification de l'admin du blog | Better Auth sur Neon (Neon Auth), **pas d'inscription**, connexion **e-mail + mot de passe + code à 6 chiffres reçu par e-mail** à chaque connexion |
| Comptes admin autorisés | Liste d'e-mails dans `apps/site/.env` (`ADMIN_EMAILS`) |
| APK livreur | Stocké dans le **Neon Object Storage du projet `koeda-site`** ; le bouton pointe toujours sur la dernière version |
| Langues | Français par défaut, anglais ensuite (même logique que l'app) |
| Thème | Clair uniquement, comme l'app web |
| Mobile | Priorité absolue : la majorité des visiteurs arrive sur téléphone |

### Adresses

| Espace | Adresse |
|---|---|
| Site public | `https://koeda.nerix.site` |
| Administration du blog | `https://koeda.nerix.site/blog/admin` |
| Application (back-office, inscription, connexion) | `https://app.koeda.nerix.site` |
| Console d'administration Koeda | `https://admin.koeda.nerix.site` |

Le slug `admin` est réservé : aucun article ni catégorie ne peut l'utiliser. Vérifie aussi que `/blog/admin` ne peut jamais être indexé ni mis en cache public.

---

## 4. Architecture et stack

- `apps/site` : Next.js (même version que `apps/app`), App Router, TypeScript strict, rendu statique ou ISR partout où c'est possible, rendu serveur seulement pour l'admin et les API.
- Réutilise `packages/ui` (jetons, composants) et `packages/i18n` si c'est compatible avec le déploiement Hostinger. Si l'import d'un paquet du monorepo complique le build, propose-moi une solution (par exemple build autonome `output: "standalone"` qui embarque les paquets) avant de dupliquer quoi que ce soit.
- Le site **ne dépend pas** de `packages/db` : il a son propre schéma, ses propres migrations, dans `apps/site/db/`.
- ORM / migrations : le même outil que le reste du monorepo, pour ne pas en introduire un deuxième.
- Images : conversion WebP côté serveur, métadonnées supprimées, tailles responsives générées à l'envoi.
- Fichiers (médias du blog, APK) : Neon Object Storage du projet `koeda-site`, servis par URL publique ou URL signée courte selon le cas.
- Tarifs affichés sur le site : ils ne sont jamais recopiés à la main. Lis-les depuis la source de vérité de l'app (constantes de `packages/core` si les offres y sont définies, sinon une route publique en lecture seule de l'app du type `/api/public/pricing`). Si cette route n'existe pas, propose-la-moi : c'est une modification de `apps/app`, donc accord préalable.

Le site doit rester en ligne même si le VPS de l'app tombe. Tout ce qui vient de l'app (tarifs, état du service) a une valeur de repli en cache.

---

## 5. Design, animations, niveau de finition

### Base

- DESIGN.md fait foi : couleurs, rayons, ombres, espacements, typographie Geist Sans, ton des textes.
- Logo et icône : versions SVG déjà produites pour l'app. Favicons du site distincts de ceux de la console (comme pour l'app).
- Le site peut être plus expressif que l'app (titres plus grands, plus d'air, sections plus contrastées), mais un visiteur qui passe du site à l'app ne doit pas avoir l'impression de changer de produit.

### Animations

Je veux un site premium, vivant, inspiré de restio.nerix.site. Concrètement :

- apparitions au défilement (textes, cartes, captures) avec des courbes douces et des décalages courts ;
- section « héros » animée : par exemple une vraie interface Koeda qui se remplit (commandes qui arrivent, statuts qui passent de « En attente » à « Livrée », montant encaissé qui se met à jour) ;
- transitions entre étapes du « comment ça marche » liées au défilement ;
- micro-interactions sur les boutons, onglets, cartes de tarifs, bascule mensuel/annuel ;
- compteurs, graphiques qui se dessinent, chemins de livraison sur une carte stylisée.

Contraintes techniques :

- animations en CSS et via une seule bibliothèque légère si elle est déjà dans le monorepo ; sinon propose-moi un choix (avec son poids) avant d'installer quoi que ce soit ;
- uniquement `transform` et `opacity` pour ce qui bouge en continu ;
- tout ce qui est animé respecte `prefers-reduced-motion` (version statique propre, pas juste « animation coupée ») ;
- les animations lourdes ne démarrent que quand la section est visible, et se mettent en pause hors écran ;
- aucune animation ne doit retarder l'affichage du texte principal ni du bouton d'action.

### Budget de performance (mesuré en profil mobile, réseau 4G lent, CPU ralenti ×4)

- LCP < 2,5 s, CLS < 0,05, INP < 200 ms
- JavaScript initial de la page d'accueil < 150 Ko compressés (hors démos chargées à la demande)
- Lighthouse mobile ≥ 90 en performance, ≥ 95 en accessibilité, bonnes pratiques et SEO
- Polices auto-hébergées, `font-display: swap`, préchargement de la seule graisse utilisée au-dessus de la ligne de flottaison

---

## 6. Responsive : la priorité

La plupart des visiteurs viennent sur mobile. Le site doit être **parfait sur téléphone**, puis tout aussi bon sur tablette et ordinateur. Ce n'est pas une adaptation de la version bureau : on conçoit d'abord pour un écran de 360 px.

Règles :

- largeurs de test obligatoires : 320, 360, 390, 414, 768, 1024, 1280, 1440, 1920 px, en portrait et en paysage ;
- appareils de référence : Android d'entrée de gamme (Chrome), iPhone (Safari), un ordinateur (Chrome, Firefox, Safari, Edge) ;
- zones tactiles ≥ 44 × 44 px, aucun survol indispensable pour comprendre ou agir ;
- aucun défilement horizontal parasite, jamais ;
- menu mobile accessible au pouce, bouton « Créer mon compte » toujours atteignable (barre collante en bas sur mobile si les maquettes le valident) ;
- tableaux (tarifs, comparatifs) repensés pour le mobile : cartes empilées ou onglets, pas un tableau qui déborde ;
- texte lisible sans zoom (16 px minimum pour le corps), contrastes AA ;
- formulaires adaptés au clavier mobile (`inputmode`, `autocomplete`, `type="tel"` pour WhatsApp) ;
- l'administration du blog doit elle aussi fonctionner sur téléphone (relire, corriger une faute, publier, consulter les statistiques). L'écriture longue peut rester plus confortable sur ordinateur, mais rien ne doit être cassé sur mobile.

**Les démos intégrées (section 7) sont soumises aux mêmes règles** : elles doivent s'afficher et fonctionner sur mobile, pas seulement sur ordinateur.

---

## 7. Démos vivantes : intégrer le vrai code des maquettes

Comme sur Restio, le site ne montre pas de simples captures d'écran : il intègre **le code réel des interfaces** (maquettes validées et composants de l'app) pour que le visiteur voie et manipule Koeda.

Principe :

- on récupère le code d'une interface précise (une vue de `maquette.html`, un écran de `Exemples interfaces/`, ou directement un composant de `packages/ui` / `apps/app`) et on l'insère dans une page du site sous forme de **démo isolée** ;
- les démos tournent avec des **données fictives** réalistes (noms, quartiers de Yaoundé et Douala, montants en FCFA), jamais avec de vraies données ni des appels à l'API de l'app ;
- chaque démo est un composant autonome dans `apps/site/components/demos/`, chargé à la demande (import dynamique) quand il approche de l'écran, avec un aperçu statique léger en attendant ;
- pas d'iframe vers l'app en production : la démo vit dans le site ;
- styles isolés pour que la démo ne casse pas la page et inversement.

Démos à prévoir (à confirmer pendant les maquettes) :

1. Tableau des commandes du jour avec le pipeline En attente → Lancer → En cours → Livrée / Annulée / Échec
2. Collage d'un message WhatsApp transformé en commande (exemples du cahier des charges, montants « 13 900 » ou « 12. 9 00 FCFA »)
3. Écran de l'app livreur (liste des courses, changement de statut) affiché dans un cadre de téléphone
4. Point de caisse / reversements d'un partenaire
5. Statistiques (graphique livraisons et encaissements)

Comportement responsive de chaque démo :

- sur ordinateur : interface complète, interactive ;
- sur tablette : même interface, mise à l'échelle proprement ;
- sur mobile : **version mobile de l'interface** (celle que l'app affiche réellement sur téléphone), pas une version bureau réduite à 30 % et illisible ; l'écran livreur s'affiche plein cadre ;
- au toucher, rien ne doit bloquer le défilement de la page (pas de piège de défilement dans une démo).

Documente dans `docs/site/DEMOS.md` comment ajouter ou mettre à jour une démo quand l'interface de l'app change.

---

## 8. Pages du site public

Pour chaque page : textes en français naturel, sans jargon creux, en parlant aux gérants d'agences de livraison et aux e-commerçants d'Afrique francophone. Aucune promesse chiffrée inventée.

| Page | Adresse | Contenu attendu |
|---|---|---|
| Accueil | `/` | Promesse claire, démo héros, problèmes concrets (cahiers, WhatsApp, argent des livraisons difficile à suivre, reversements), fonctionnalités clés, démos, tarifs résumés, FAQ courte, appel à l'action |
| Fonctionnalités | `/fonctionnalites` | Commandes, livreurs, encaissements, reversements, stock, expéditions par agences de voyage, restaurants, paie, rôles, statistiques, espace partenaire — une section par bloc, avec démo quand c'est pertinent |
| Tarifs | `/tarifs` | Essentiel / Pro / Business, bascule mensuel / annuel, essai gratuit de 14 jours, parrainage, FAQ facturation ; prix lus depuis la source de vérité |
| Comment ça marche | `/comment-ca-marche` | Les étapes de la création du compte à la première journée de livraisons |
| Simulateur de pertes | `/simulateur` | Voir section 9 |
| Application livreur | `/livreur` | Voir section 10 |
| Blog | `/blog`, `/blog/[categorie]`, `/blog/[categorie]/[slug]` (ou `/blog/[slug]`, à trancher dans le plan) | Voir section 12 |
| Aide / FAQ | `/aide` | Questions fréquentes, regroupées, avec données structurées FAQ |
| Contact / démo | `/contact` | Voir section 9 |
| À propos | `/a-propos` | Qui est derrière Koeda (Nerix, Yaoundé) — `[À COMPLÉTER]` par moi |
| Mentions légales, confidentialité, cookies, CGU | `/legal/...` | Brouillons à faire relire, marqués comme tels |
| Maintenance / état du service | `/maintenance` | Page de secours servie par le site quand l'app est indisponible (cahier des charges) |
| Affiliés | `/affilies` | **Plus tard**, après le lancement : prévoir seulement l'emplacement dans la navigation et le routage, sans rien construire |
| 404 et 500 | — | Soignées, utiles (liens vers accueil, blog, aide) |

Navigation : logo, Fonctionnalités, Tarifs, Blog, Aide, « Se connecter » (lien), « Créer mon compte » (bouton principal). Pied de page complet : liens, légal, langues, lien vers `/livreur`, réseaux `[À COMPLÉTER]`.

---

## 9. Compléments demandés

### 9.1 Simulateur de pertes

Page `/simulateur` et version compacte intégrable dans l'accueil et dans les articles (bloc CTA de l'éditeur).

- Le visiteur saisit quelques valeurs simples : livraisons par jour, montant moyen encaissé, nombre de livreurs, temps passé chaque soir sur les comptes, part estimée des écarts de caisse.
- Le simulateur affiche une estimation de ce que ces écarts et ce temps coûtent par mois, puis ce que Koeda permet de suivre.
- Les hypothèses de calcul sont **affichées et modifiables**, avec une mention claire qu'il s'agit d'une estimation. Pas de chiffre « miracle ».
- Les formules sont dans `apps/site/lib/simulator.ts`, testées, et décrites dans `docs/site/SIMULATEUR.md` pour que je puisse les ajuster.
- Événement statistique à chaque simulation terminée, et bouton « Créer mon compte » à la fin.

### 9.2 Contact et demande de démo par WhatsApp

- Formulaire court : nom, entreprise, ville, pays, numéro WhatsApp, nombre de livreurs, message facultatif. Protégé par Turnstile (comme l'app).
- Bouton WhatsApp direct (`wa.me`, numéro dans le `.env`, message prérempli).
- Les demandes arrivent dans l'admin (`/blog/admin/demandes`) avec statut (nouvelle, contactée, convertie, sans suite) et une notification par e-mail à l'adresse définie dans le `.env`.
- Les clics WhatsApp sont comptés comme conversions secondaires.

### 9.3 Search Console par article

- Connexion à Google Search Console (compte de service ou OAuth, clés chiffrées, voir section 14).
- Pour chaque article : clics, impressions, CTR, position moyenne, principales requêtes, sur 7 / 30 / 90 jours.
- Vue globale : articles qui montent, articles qui baissent, requêtes où l'on est en page 2 (positions 11–20) à travailler.
- Synchronisation quotidienne par tâche planifiée, résultats stockés dans la base du site.

### 9.4 Redirections et liens cassés

- Quand l'adresse d'un article ou d'une catégorie change : redirection 301 créée automatiquement, sans chaîne de redirections.
- Écran « Redirections » dans l'admin : liste, ajout manuel, suppression, compteur d'utilisation.
- Vérificateur de liens : contrôle régulier des liens internes et externes des articles, liste des liens morts avec l'article concerné et un bouton pour corriger.
- Journal des 404 réelles du site, avec bouton « créer une redirection ».

---

## 10. Page `/livreur` : téléchargement de l'APK

Objectif : un livreur reçoit le lien `koeda.nerix.site/livreur` par WhatsApp, appuie sur un bouton, le fichier se télécharge et son téléphone lui propose de l'installer.

Fonctionnement :

- L'APK est stocké dans le Neon Object Storage de `koeda-site`, dans un dossier `apk/` avec un fichier par version (`koeda-livreur-1.4.0.apk`).
- La table `apk_releases` enregistre : version, code de version, taille, empreinte SHA-256, notes de version, date, statut (brouillon, publiée, retirée).
- Une adresse stable `https://koeda.nerix.site/livreur/telecharger` redirige vers la dernière version publiée. C'est ce lien que l'app et les messages utilisent.
- En-têtes de réponse : `Content-Type: application/vnd.android.package-archive` et `Content-Disposition: attachment; filename="koeda-livreur-X.Y.Z.apk"`. Vérifie que la chaîne Hostinger → Neon ne modifie pas ces en-têtes.
- Écran admin `/blog/admin/apk` : envoyer une nouvelle version, saisir les notes, publier, retirer.

Contenu de la page :

- gros bouton « Télécharger l'application » avec version, taille et date ;
- détection de l'appareil : sur Android, bouton direct ; sur iPhone, message clair (pas d'application iOS pour l'instant) ; sur ordinateur, QR code à scanner avec le téléphone ;
- guide illustré en 3 ou 4 étapes : autoriser l'installation depuis le navigateur, ouvrir le fichier, installer, se connecter avec son numéro et le code reçu ;
- solutions aux blocages courants (« installation bloquée », « application non installée », espace insuffisant, Play Protect) ;
- empreinte SHA-256 affichée pour les curieux ;
- notes de la dernière version et historique court.

Important : un fichier placé dans les « Releases » d'un dépôt GitHub privé n'est pas téléchargeable par le public. On ne passe donc pas par là.

---

## 11. Liens vers l'application

- « Se connecter » → `https://app.koeda.nerix.site/connexion` (vérifie la vraie route dans `apps/app`)
- « Créer mon compte » → `https://app.koeda.nerix.site/inscription` avec en paramètres : la langue, l'offre choisie si le clic vient de la page tarifs, les UTM d'origine et un identifiant de visite `kv` (voir section 13)
- Les adresses de l'app viennent du `.env` (`NEXT_PUBLIC_APP_URL`), jamais en dur.
- Si l'app est indisponible, le bouton mène à `/maintenance` au lieu d'une page d'erreur.

---

## 12. Blog public

- Liste des articles, pages de catégories, pages d'étiquettes (non indexées tant qu'elles ont moins de 3 articles), pages d'auteur.
- Page article : fil d'Ariane, titre, chapeau, auteur avec courte biographie, dates de publication et de mise à jour, temps de lecture, sommaire automatique (repliable sur mobile), image de couverture, contenu, blocs CTA, FAQ, articles liés, bouton de partage (WhatsApp en premier, puis Facebook, LinkedIn, copie du lien).
- Barre de progression de lecture discrète.
- Recherche dans le blog (côté serveur, simple, rapide).
- Flux RSS `/blog/rss.xml`.
- Données structurées : `BlogPosting`, `BreadcrumbList`, `FAQPage` quand il y a une FAQ, `Person` pour l'auteur, `Organization` pour Koeda.
- Image Open Graph générée automatiquement pour chaque article à partir du titre si aucune n'est fournie (1200 × 630).
- Articles en français d'abord. Une version anglaise n'existe que si elle est réellement traduite ; `hreflang` uniquement dans ce cas.

---

## 13. Administration du blog (`/blog/admin`)

Reprends les écrans de l'administration du blog de Restio (je t'ai décrit leur contenu ci-dessous) et ajoute les améliorations listées. Navigation latérale sur ordinateur, menu en bas ou tiroir sur mobile.

### 13.1 Articles

Tableau : titre, statut (brouillon, programmé, publié, archivé), catégorie, score SEO, vues sur 30 jours, clics Google sur 30 jours, dernière modification, actions (modifier, dupliquer, voir, supprimer avec confirmation). Filtres par statut, catégorie, auteur ; recherche ; tri. Sur mobile : cartes empilées.

### 13.2 Éditeur d'article

- Titre, chapeau, éditeur riche : H2, H3, paragraphe, gras, italique, lien, listes, citation, image, tableau, encadré (info, conseil, attention), bloc CTA (« Créer mon compte », simulateur, WhatsApp, téléchargement APK), code, rédaction assistée par IA (clé dans les intégrations).
- Enregistrement automatique du brouillon, avec indication « Enregistré il y a X s ».
- Panneau **Publication** : date, publier maintenant, programmer, enregistrer comme brouillon, aperçu sur mobile et sur ordinateur.
- Panneau **Score SEO** (liste de contrôle en direct) : mot-clé principal défini ; présent dans le titre, l'introduction, au moins un H2 et l'adresse ; titre SEO de 30 à 60 caractères ; méta-description de 110 à 155 caractères ; au moins 900 mots ; au moins 3 H2 ; au moins 3 liens internes ; un CTA ; texte alternatif sur toutes les images ; FAQ d'au moins 2 questions ; image de couverture ; pas de bourrage de mots-clés.
- Panneau **Référencement** : mot-clé principal, mots-clés secondaires, titre SEO, méta-description, adresse (slug), URL canonique, option « ne pas indexer », aperçu Google sur mobile et ordinateur, aperçu du partage WhatsApp / Facebook.
- Panneau **Classement** : catégorie, étiquettes, auteur, image de couverture 1200 × 630.
- Panneau **FAQ** : questions / réponses, transformées en données structurées.

Améliorations à ajouter :

- **historique des versions** de chaque article, avec comparaison et restauration ;
- **suggestions de liens internes** : pendant l'écriture, proposition d'articles existants à lier selon les mots-clés ;
- **alerte de cannibalisation** : prévenir si un autre article vise déjà le même mot-clé principal ;
- **lisibilité** : phrases trop longues, paragraphes trop denses, voix passive excessive ;
- **rappel de mise à jour** : article non modifié depuis 6 mois avec du trafic en baisse → signalé dans le tableau de bord ;
- **IndexNow** à la publication et à la mise à jour (Bing, Yandex), ping du sitemap ;
- **mode relecture** : commentaires sur un passage, à résoudre avant publication (utile si un rédacteur m'aide plus tard).

### 13.3 Catégories

Nom, adresse, nombre d'articles, ordre d'affichage (glisser-déposer), description, titre et méta-description de la page catégorie, texte d'introduction affiché en haut de la catégorie.

### 13.4 Médiathèque

- Envoi JPG, PNG, WebP, AVIF jusqu'à 8 Mo, conversion WebP automatique, suppression des métadonnées (EXIF, GPS), plusieurs tailles générées.
- Texte alternatif obligatoire avant insertion dans un article.
- Champs **source et licence** (Unsplash, Pexels, photo personnelle, capture Koeda) et crédit à afficher si la licence le demande.
- « Copier l'adresse », recherche, filtre « sans texte alternatif », liste des articles qui utilisent l'image, blocage de la suppression d'une image utilisée.

### 13.5 Demandes de contact

Voir 9.2.

### 13.6 APK livreur

Voir section 10.

### 13.7 Redirections et liens cassés

Voir 9.4.

### 13.8 Pixels et API de conversion

- Meta, TikTok, Snapchat, LinkedIn, Google (Ads et GA4 si je l'active).
- Pour chacun : identifiant du pixel, jeton de l'API de conversion, activé / désactivé, mode test, événements envoyés.
- Les pixels ne se chargent **qu'après « Tout accepter »** dans le bandeau cookies (ou acceptation de la catégorie marketing).
- Chaque conversion est envoyée par le navigateur et par le serveur **avec le même identifiant d'événement**, pour la déduplication.
- Événements standard : `PageView`, `ViewContent` (article, tarifs), `Lead` (demande de démo, clic WhatsApp), `CompleteRegistration` (compte créé confirmé par l'app), `Download` (APK).
- Journal des derniers envois serveur avec réponse de la plateforme, pour diagnostiquer.

### 13.9 Intégrations

Clé du fournisseur d'e-mails, clé de rédaction IA, Search Console, Turnstile si besoin. Les clés sont **chiffrées en AES-256-GCM** avec `SITE_ENCRYPTION_KEY`, ne sont **jamais renvoyées au navigateur** (seulement « configurée / non configurée » et les 4 derniers caractères), et peuvent être testées par un bouton « Tester la connexion ».

### 13.10 Statistiques (sans cookies)

Mesure interne, sans cookie et sans stockage sur l'appareil pour la simple fréquentation :

- visiteurs uniques (empreinte journalière : hachage IP + navigateur + sel quotidien renouvelé, jamais l'IP en clair), pages vues, durée et profondeur de lecture des articles ;
- clics sur « Créer mon compte », avec **l'emplacement du clic** (héros, barre collante, tarifs, article, simulateur…) ;
- **comptes créés confirmés par l'application** (voir plus bas) et taux de conversion visiteurs → comptes ;
- demandes de démo, clics WhatsApp, téléchargements de l'APK, simulations terminées ;
- graphique visiteurs par jour + clics d'inscription ;
- pages les plus vues, articles qui convertissent le mieux (comptes créés attribués à un article), sources (Google, WhatsApp, Facebook, direct…), campagnes UTM, pays, appareils, navigateurs ;
- périodes : 7, 30, 90 jours et période personnalisée, comparaison avec la période précédente ;
- export CSV.

Exclusion des robots connus et de mes propres visites (option « ne pas me compter » liée à la session admin).

**Confirmation des inscriptions par l'application** :

1. Au clic sur « Créer mon compte », le site ajoute un identifiant de visite `kv` (aléatoire, sans donnée personnelle) à l'adresse d'inscription.
2. L'app garde ce `kv` pendant l'inscription et, une fois le compte réellement créé, appelle `POST https://koeda.nerix.site/api/conversions/signup` avec `kv`, la date, l'offre et le pays, **signé en HMAC-SHA256** avec `SITE_CONVERSION_SECRET` (secret partagé, différent de tous les secrets d'auth).
3. Le site vérifie la signature et l'horodatage (fenêtre de 5 minutes, protection contre le rejeu), rattache la conversion à la visite d'origine (page, emplacement du clic, source, campagne) et envoie `CompleteRegistration` aux plateformes publicitaires par l'API de conversion.

L'étape 2 est une modification de `apps/app` : prépare le code et la documentation, mais **ne touche pas à l'app sans mon accord**. Explique dans `docs/site/CONVERSIONS.md` ce qui est transmis, ce qui ne l'est pas, et comment le désactiver.

Le `kv` et les UTM de la première visite sont gardés en `sessionStorage` le temps de la session, uniquement pour cette attribution. Mentionne-le dans la politique de confidentialité et signale-le-moi pour validation.

---

## 14. Authentification de l'administration

- Better Auth hébergé sur Neon (Neon Auth) dans le projet `koeda-site`. Aucun lien avec l'auth de l'app ni celle de la console : secrets différents, cookies différents, domaine de cookie limité à `koeda.nerix.site`.
- **Pas d'inscription** : l'inscription est désactivée dans la configuration, et la page d'inscription n'existe pas.
- Les comptes sont créés par un script (`npm run admin:create -- --email ...`) qui refuse toute adresse absente de `ADMIN_EMAILS`. À chaque connexion, le serveur revérifie que l'adresse est toujours dans la liste : retirer une adresse du `.env` coupe l'accès.
- Connexion : e-mail + mot de passe, puis **code à 6 chiffres envoyé par e-mail**, valable 10 minutes, usage unique, 5 essais maximum.
- Mot de passe : 12 caractères minimum, vérifié contre les mots de passe connus compromis si c'est possible sans service externe non validé.
- Limitation des tentatives par IP et par compte, Turnstile après 3 échecs, message d'erreur identique que l'adresse existe ou non.
- Mot de passe oublié : lien par e-mail, uniquement pour une adresse de la liste.
- Session : 7 jours glissants, cookie `HttpOnly`, `Secure`, `SameSite=Lax`. Liste des sessions actives et déconnexion à distance.
- Journal de connexion (date, IP tronquée, appareil, succès / échec).

À vérifier au début : que le Better Auth géré par Neon accepte bien la combinaison mot de passe + code e-mail en second facteur et la désactivation de l'inscription. Si ce n'est pas le cas, propose-moi l'alternative (Better Auth auto-hébergé dans `apps/site`, données dans la base Neon `koeda-site`) **avant** de coder.

Fournisseur d'e-mails : le même que l'app (SendPulse d'après TECHNICAL.md), avec une clé propre au site. Si Neon Auth impose son propre envoi, dis-le-moi.

---

## 15. Base de données `koeda-site`

Crée le projet Neon `koeda-site` (après mon accord) dans une région proche de nos utilisateurs ou de l'hébergement Hostinger : propose-moi la région avec ta justification. Une branche `main` pour la production, une branche `dev` pour le développement.

Schéma minimal à affiner dans le plan :

- auth (géré par Better Auth) ;
- `authors`, `categories`, `tags`, `posts`, `post_tags`, `post_revisions`, `post_faq`, `media`, `redirects`, `broken_links` ;
- `contact_requests` ;
- `apk_releases` ;
- `integrations` (valeurs chiffrées), `pixels`, `conversion_events`, `conversion_dispatch_log` ;
- `analytics_pageviews`, `analytics_events`, `analytics_daily` (agrégats), `search_console_daily` ;
- `not_found_log`, `admin_login_log`.

Les données brutes de statistiques sont agrégées chaque nuit puis purgées au-delà de 13 mois. Les agrégats sont conservés.

Documente tout dans `docs/site/DATABASE_SITE.md` (tables, index, rétention, diagramme).

---

## 16. SEO et visibilité dans les moteurs IA : fichiers à produire

| Fichier | Règles |
|---|---|
| `sitemap.xml` | Index de sitemaps : pages, articles, catégories. `lastmod` réel. `hreflang` seulement pour les pages traduites. Exclut admin, API, maintenance, pages de remerciement, étiquettes non indexées. Régénéré à chaque publication. |
| `robots.txt` | Autorise le site, bloque `/blog/admin`, `/api/`, les paramètres de recherche et de tri. Lien vers le sitemap. Position explicite sur les robots IA (GPTBot, ClaudeBot, PerplexityBot, Google-Extended…) : je veux être cité par les assistants IA, donc autorisés par défaut, avec une variable `.env` pour changer d'avis. |
| `llms.txt` | Format llmstxt.org : titre, résumé en une phrase, sections avec liens vers les pages clés (fonctionnalités, tarifs, comment ça marche, livreur, aide, meilleurs articles). Généré automatiquement. |
| `llms-full.txt` | Version longue en texte brut : description complète du produit, offres et prix à jour, FAQ, et contenu des articles publiés. Régénéré à chaque publication. |
| `.well-known/security.txt` | Contact sécurité (`[À COMPLÉTER]`), date d'expiration. |
| `manifest.webmanifest` | Nom, icônes, couleurs du thème. |
| `.htaccess` | Voir section 17 : HTTPS forcé, sans `www`, en-têtes de sécurité, compression, cache long pour les fichiers versionnés, cache court pour le HTML, blocage de l'accès aux fichiers sensibles (`.env`, `.git`, sauvegardes). Commenté ligne par ligne. |
| `.gitignore` | `.env*` sauf `.env.example`, `node_modules`, `.next`, builds, journaux, fichiers système, exports, fichiers d'APK locaux. |
| Données structurées | `Organization`, `WebSite` (avec recherche), `SoftwareApplication` (avec offres et prix), `BlogPosting`, `FAQPage`, `BreadcrumbList`. |
| Métadonnées | Titre et description uniques par page, canonique, Open Graph, Twitter, `theme-color`. |

Ajoute aussi : redirection de l'ancien slug vers le nouveau (section 9.4), pagination propre du blog, pas de contenu dupliqué entre `/blog/[slug]` et une éventuelle autre adresse.

---

## 17. Hébergement Hostinger et déploiement

Points à vérifier en tout début de projet, et à me signaler :

- Le site est en Next.js avec du rendu serveur (admin, API, ISR). Il faut donc une offre Hostinger qui exécute **Node.js** (applications web Node.js), pas un simple hébergement de fichiers statiques. Vérifie ce que permet mon offre actuelle ; si elle ne le permet pas, propose-moi les options (changer d'offre, export statique pour le site + admin ailleurs, etc.) avec leurs conséquences.
- Selon la façon dont Hostinger sert l'application Node (proxy devant le processus), le `.htaccess` peut être ignoré en tout ou partie. Dans ce cas, les mêmes règles (redirections, en-têtes, cache) doivent aussi exister dans la configuration Next.js (`next.config`, middleware). Le `.htaccess` reste fourni et documenté.
- Le build dans un monorepo : décris précisément comment on construit `apps/site` seul et ce qu'on envoie à Hostinger (build autonome, dossier à déployer, commande de démarrage, version de Node).
- Tâches planifiées (agrégation des statistiques, Search Console, liens cassés, programmation des articles, sitemap) : par le cron Hostinger s'il est disponible, sinon une alternative à me proposer.
- DNS : `koeda.nerix.site` vers Hostinger, sans casser `app.` et `admin.` qui pointent vers le VPS.

Fichiers à livrer :

- `apps/site/.env.example` complet et commenté
- `apps/site/.htaccess`, `apps/site/.gitignore`
- scripts `npm` : `dev`, `build`, `start`, `lint`, `typecheck`, `test`, `db:migrate`, `db:seed`, `admin:create`, `sitemap`, `check:links`
- `docs/site/DEPLOIEMENT_HOSTINGER.md` : pas à pas pour un premier déploiement et pour une mise à jour, avec la liste de contrôle d'après déploiement
- `docs/site/RETOUR_ARRIERE.md` : revenir à la version précédente en cas de problème

Tu prépares tout, mais **c'est moi qui déploie**.

---

## 18. Variables d'environnement (`apps/site/.env`)

À compléter et commenter dans `.env.example` :

```
# Adresses
NEXT_PUBLIC_SITE_URL=https://koeda.nerix.site
NEXT_PUBLIC_APP_URL=https://app.koeda.nerix.site
NEXT_PUBLIC_CONSOLE_URL=https://admin.koeda.nerix.site
APP_PRICING_URL=                      # source de vérité des tarifs, si API

# Base et stockage Neon (projet koeda-site)
DATABASE_URL=
DATABASE_URL_UNPOOLED=
NEON_STORAGE_ENDPOINT=
NEON_STORAGE_BUCKET=
NEON_STORAGE_ACCESS_KEY_ID=
NEON_STORAGE_SECRET_ACCESS_KEY=
NEON_STORAGE_PUBLIC_URL=

# Auth de l'admin du blog
SITE_AUTH_SECRET=                     # différent de BETTER_AUTH_SECRET et ADMIN_AUTH_SECRET
SITE_AUTH_URL=https://koeda.nerix.site
ADMIN_EMAILS=                         # liste séparée par des virgules

# Chiffrement des clés d'intégration
SITE_ENCRYPTION_KEY=                  # 32 octets en base64

# Conversions confirmées par l'app
SITE_CONVERSION_SECRET=

# E-mails
EMAIL_PROVIDER=sendpulse
EMAIL_API_ID=
EMAIL_API_SECRET=
EMAIL_FROM=
CONTACT_NOTIFICATION_EMAIL=

# Anti-robots
NEXT_PUBLIC_TURNSTILE_SITE_KEY=
TURNSTILE_SECRET_KEY=

# WhatsApp
NEXT_PUBLIC_WHATSAPP_NUMBER=
NEXT_PUBLIC_WHATSAPP_MESSAGE=

# Statistiques
ANALYTICS_SALT_ROTATION=daily
ANALYTICS_RAW_RETENTION_DAYS=395
ANALYTICS_EXCLUDED_IPS=
DEFAULT_UTM_SOURCE=

# Pixels (valeurs par défaut ; modifiables ensuite dans l'admin)
META_PIXEL_ID=
META_CAPI_TOKEN=
TIKTOK_PIXEL_ID=
TIKTOK_EVENTS_TOKEN=
SNAPCHAT_PIXEL_ID=
SNAPCHAT_CAPI_TOKEN=
LINKEDIN_PARTNER_ID=
LINKEDIN_CAPI_TOKEN=
GOOGLE_ADS_ID=
GOOGLE_ADS_CONVERSION_LABEL_SIGNUP=
GA4_MEASUREMENT_ID=
GA4_API_SECRET=

# Search Console
GSC_SITE_URL=
GSC_SERVICE_ACCOUNT_JSON=

# IA et indexation
AI_PROVIDER=
AI_API_KEY=
INDEXNOW_KEY=
ALLOW_AI_CRAWLERS=true

# Divers
CRON_SECRET=
NODE_ENV=production
```

Les valeurs saisies dans l'admin (pixels, intégrations) priment sur celles du `.env`, sauf les secrets d'auth, de chiffrement et de conversion qui restent uniquement dans le `.env`.

---

## 19. Sécurité

- En-têtes : CSP stricte (avec exceptions précises pour les pixels, chargés seulement après consentement), HSTS, `X-Content-Type-Options`, `Referrer-Policy`, `Permissions-Policy`, `frame-ancestors 'none'`.
- Toutes les routes `/blog/admin` et `/api/admin` protégées côté serveur, jamais seulement côté interface.
- Protection CSRF sur les actions de l'admin.
- Contenu des articles nettoyé à l'enregistrement et à l'affichage (aucun script injectable).
- Fichiers envoyés : vérification du vrai type (pas seulement l'extension), taille, nom réécrit.
- Limitation de débit sur le formulaire de contact, la connexion, l'API de conversions, les statistiques.
- Aucune trace d'IP en clair dans les statistiques.
- Fais un audit de sécurité du site à la fin, sur le modèle de `docs/SECURITY_AUDIT.md`, dans `docs/site/SECURITY_AUDIT_SITE.md`.

---

## 20. Contenu du blog

### Tout de suite : 3 articles de test

Pour valider le blog, l'éditeur, le score SEO, les données structurées et le rendu mobile, rédige **3 articles de test** :

- sujets réels et utiles pour notre cible (exemples à me confirmer : « Comment suivre l'argent encaissé par vos livreurs », « Gérer les commandes WhatsApp sans les perdre », « Reversements aux e-commerçants : éviter les litiges ») ;
- environ 1 000 à 1 300 mots chacun, ton humain, exemples concrets du terrain (Yaoundé, Douala, Abidjan, Cotonou, Lomé), sans statistiques inventées ;
- images libres de droits trouvées sur internet (Unsplash, Pexels), avec source, auteur et licence enregistrés dans la médiathèque ;
- chacun doit atteindre un score SEO complet, avec FAQ et CTA ;
- marqués comme articles de test dans l'admin, pour que je puisse les garder, les retoucher ou les supprimer.

### Après validation complète du site : 50 articles

Tu ne commences les 50 articles **qu'après ma validation explicite** du site entier. Avant d'écrire :

1. recherche de mots-clés pour l'Afrique francophone (Cameroun, Côte d'Ivoire, Sénégal, Bénin, Togo) : requêtes réelles, intention, difficulté ;
2. regroupement en thèmes (gestion d'une agence de livraison, livreurs, paiement à la livraison et Mobile Money, e-commerce WhatsApp, expéditions inter-villes, outils et comparatifs, recrutement et paie, etc.) avec des articles piliers et des articles satellites qui se lient entre eux ;
3. plan éditorial dans `docs/site/PLAN_EDITORIAL.md` : titre, mot-clé principal, intention, catégorie, liens internes prévus, CTA, ordre de publication ;
4. je valide le plan, puis tu rédiges par lots de 5 ou 10, que je relis avant publication.

Règles d'écriture de tous les articles : pas de formules toutes faites ni de remplissage, des phrases de longueurs variées, des exemples pratiques, des limites et des nuances, des sources citées quand on avance un fait. Chaque article signale en commentaire interne ce que je dois vérifier ou compléter avec mon expérience.

---

## 21. Documentation à produire (`docs/site/`)

- `README_SITE.md` : vue d'ensemble, lancer le projet en local
- `ARCHITECTURE_SITE.md` : structure des dossiers, rendu, cache, dépendances au monorepo
- `DATABASE_SITE.md`
- `DEMOS.md`
- `SIMULATEUR.md`
- `CONVERSIONS.md` : statistiques, pixels, API de conversion, confirmation des inscriptions
- `SEO_GEO.md` : fichiers générés, règles, liste de contrôle d'un article
- `DEPLOIEMENT_HOSTINGER.md`, `RETOUR_ARRIERE.md`
- `ADMIN_BLOG.md` : guide d'utilisation de l'admin, pour moi ou un futur rédacteur
- `PLAN_EDITORIAL.md` (plus tard)
- `SECURITY_AUDIT_SITE.md`
- Mise à jour de `docs/ENVIRONMENT.md` pour mentionner le `.env` du site

---

## 22. Étapes de travail et points de validation

1. **Analyse** : documents (section 2) + restio.nerix.site. Compte rendu court.
2. **Questions** : sous forme de formulaire, uniquement ce qui bloque vraiment, avec ta recommandation.
3. **Vérifications techniques** : offre Hostinger et Node.js, Neon Auth (second facteur, inscription désactivée), source des tarifs, build du monorepo. Résultats et propositions.
4. **Plan** : arborescence, pages, schéma de base, liste des démos, choix de la bibliothèque d'animation, découpage en lots. **J'attends ta proposition, je valide.**
5. **Maquettes** : un fichier `maquettes-site.html` autonome avec l'accueil, les tarifs, `/livreur`, une page article, la liste du blog, et les écrans principaux de l'admin (articles, éditeur, statistiques), chacun en version mobile et ordinateur, avec les animations clés. **Rien n'est codé avant ma validation des maquettes.**
6. **Développement par lots**, dans cet ordre conseillé : socle (projet, design, i18n, mise en page) → pages publiques → démos → `/livreur` et APK → auth admin → blog public + admin → statistiques, pixels, conversions → SEO/GEO et fichiers → simulateur, contact, Search Console, redirections → sécurité, performance, accessibilité. À la fin de chaque lot : ce qui est fait, comment le tester, ce qui reste.
7. **Recette** : tests sur toutes les largeurs de la section 6, Lighthouse mobile, accessibilité clavier et lecteur d'écran, liens, formulaires, téléchargement réel de l'APK sur un Android.
8. **3 articles de test**, puis je valide le site entier.
9. **Plan éditorial et 50 articles**, uniquement après ma validation.

Rappel : pas de commit, pas de publication, pas d'installation ni de modification de l'app sans mon accord.

---

## 23. Critères d'acceptation

Le site est considéré terminé quand :

- toutes les pages de la section 8 (sauf `/affilies`) existent en français, avec la version anglaise prévue ;
- le rendu est impeccable sur 320 à 1920 px, démos comprises, et Lighthouse mobile atteint les seuils de la section 5 ;
- `prefers-reduced-motion` donne une version statique propre ;
- l'APK se télécharge et s'installe depuis `/livreur` sur un vrai téléphone Android ;
- « Créer mon compte » et « Se connecter » mènent au bon endroit de l'app avec les bons paramètres ;
- l'admin n'est accessible qu'aux adresses de `ADMIN_EMAILS`, avec mot de passe + code e-mail, et aucune inscription n'est possible ;
- on peut créer, programmer, publier, modifier, restaurer une version et supprimer un article, gérer catégories, médias, redirections, demandes, APK, pixels, intégrations ;
- les statistiques affichent visiteurs, pages vues, clics d'inscription par emplacement, sources, campagnes, pays, appareils sur 7 / 30 / 90 jours ;
- les pixels ne se chargent qu'après consentement et les conversions serveur sont dédupliquées ;
- `sitemap.xml`, `robots.txt`, `llms.txt`, `llms-full.txt`, `security.txt`, RSS et données structurées sont valides ;
- les 3 articles de test atteignent le score SEO maximal et passent le test des résultats enrichis de Google ;
- la documentation de la section 21 est à jour ;
- aucun secret n'est présent dans le code, et l'audit de sécurité ne laisse aucun point critique ouvert.
