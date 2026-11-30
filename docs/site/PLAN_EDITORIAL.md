# Plan éditorial du blog

50 articles publiés, rédigés dans `apps/site/content/articles/*.md` et importés par `npm run import:articles -w @koeda/site` (voir `ADMIN_BLOG.md`). Public : gérants d'agences de livraison, dispatchers, caissières et e-commerçants du Cameroun, de Côte d'Ivoire, du Sénégal, du Bénin et du Togo.

## Recherche de mots-clés : méthode et limites

- **Source** : requêtes tapées sur les moteurs par la cible (recherche sur le web en novembre 2026), questions entendues chez les gérants (textes du site), sujets traités par les concurrents qui publient sur le paiement à la livraison et la gestion des livreurs à Douala, Abidjan, Dakar et Cotonou.
- **Constat** : la concurrence éditoriale est surtout composée de blogs de prestataires qui publient des chiffres non sourcés (taux d'échec, coûts). Notre angle : du concret de terrain, **aucun chiffre inventé**, des méthodes applicables avec ou sans logiciel.
- **Limites** : aucun outil de volumes n'était branché (Search Console du site neuf, pas d'Ahrefs ni de Semrush). Les volumes et difficultés ne sont donc **pas mesurés** ; l'intention et la priorité sont estimées. À revoir après trois mois de données Search Console (page Statistiques de l'admin).
- **Intentions** : I = informationnelle (apprendre, comprendre), C = commerciale (comparer, choisir un outil), P = pratique (faire une tâche précise).

## Thèmes, piliers et maillage

Chaque catégorie a un article pilier (★). Les articles satellites renvoient vers leur pilier et vers au moins deux autres articles ou pages du site (`/fonctionnalites`, `/tarifs`, `/simulateur`, `/livreur`, `/comment-ca-marche`). Chaque article porte un appel à l'action (bloc CTA) : essai gratuit (S), WhatsApp (W), application livreur (A) ou simulateur (Sim).

| # | Adresse (`/blog/…`) | Titre | Mot-clé principal | Int. | Catégorie | Liens internes prévus | CTA |
|---|---|---|---|---|---|---|---|
| 1 | creer-une-agence-de-livraison | Créer une agence de livraison en Afrique francophone : le guide de départ | créer une agence de livraison | I | gestion-agence ★ | 2, 9, 16, /tarifs | S |
| 2 | tarifs-de-livraison-par-zone | Fixer ses tarifs de livraison par zone sans perdre d'argent | tarifs de livraison par zone | P | gestion-agence | 1, 3, 22 | S |
| 3 | rentabilite-agence-de-livraison | Rentabilité d'une agence de livraison : où passe vraiment la marge | rentabilité | I | gestion-agence | 2, 18, /simulateur | Sim |
| 4 | pipeline-de-commandes | Le pipeline de commandes : voir toute la journée d'un coup d'œil | pipeline de commandes | I | gestion-agence | 24, 6, /fonctionnalites | S |
| 5 | tableau-de-bord-agence-de-livraison | Le tableau de bord d'une agence de livraison : les chiffres à regarder | tableau de bord agence de livraison | I | gestion-agence | 43, 3, 4 | S |
| 6 | dispatcher-livraison | Dispatcher en livraison : le métier qui tient la journée | dispatcher livraison | I | gestion-agence | 4, 46, 11 | S |
| 7 | gerer-le-stock-des-e-commercants | Gérer le stock des e-commerçants dans votre agence | gérer le stock des e-commerçants | P | gestion-agence | 19, 31, /fonctionnalites | S |
| 8 | livraison-pour-restaurants | Livraison pour restaurants : organiser une agence qui livre aussi des repas | livraison pour restaurants | I | gestion-agence | 2, 4, 27 | W |
| 9 | recruter-des-livreurs | Recruter des livreurs fiables : méthode pas à pas | recruter des livreurs | P | livreurs ★ | 47, 48, 12 | S |
| 10 | application-livreur | Application livreur : ce qu'elle doit faire (et ne pas faire) | application livreur | C | livreurs | 14, 15, /livreur | A |
| 11 | suivre-ses-livreurs | Suivre ses livreurs dans la journée sans les appeler toutes les heures | suivre ses livreurs | P | livreurs | 10, 4, 6 | S |
| 12 | remuneration-livreur | Rémunération d'un livreur : fixe, à la course ou mixte | rémunération livreur | I | livreurs | 45, 9, 50 | S |
| 13 | equipement-du-livreur | L'équipement du livreur : la liste utile, sans dépense inutile | équipement du livreur | P | livreurs | 9, 48, 37 | A |
| 14 | installer-une-apk | Installer une APK sur Android : le guide à envoyer à vos livreurs | installer une APK | P | livreurs | 10, /livreur, 48 | A |
| 15 | livrer-sans-reseau | Livrer sans réseau : garder la trace des courses quand la connexion coupe | livrer sans réseau | I | livreurs | 10, 17, 11 | A |
| 16 | paiement-a-la-livraison | Paiement à la livraison : le guide complet pour les agences | paiement à la livraison | I | paiement-livraison ★ | 17, 19, 21, 22 | S |
| 17 | caisse-du-soir | La caisse du soir avec les livreurs : une méthode qui évite les disputes | caisse du soir | P | paiement-livraison | 18, 23, 16 | Sim |
| 18 | ecart-de-caisse | Écart de caisse : trouver d'où vient l'argent manquant | écart de caisse | P | paiement-livraison | 17, 23, /simulateur | Sim |
| 19 | reversement-e-commercant | Reversement aux e-commerçants : calculer le net et éviter les litiges | reversement e-commerçant | P | paiement-livraison | 20, 22, 16 | S |
| 20 | releve-partenaire | Le relevé partenaire : ce qu'il doit contenir pour être accepté | relevé partenaire | P | paiement-livraison | 19, 42, 29 | S |
| 21 | mobile-money-livraison | Mobile Money et livraison : encaisser sans espèces, sans perdre la trace | mobile money livraison | I | paiement-livraison | 16, 17, 19 | S |
| 22 | facturer-les-echecs-de-livraison | Facturer les échecs de livraison : règles claires avec vos partenaires | facturer les échecs de livraison | P | paiement-livraison | 26, 19, 2 | S |
| 23 | controler-argent-encaisse-par-les-livreurs | Contrôler l'argent encaissé par les livreurs sans les soupçonner | argent encaissé par les livreurs | P | paiement-livraison | 17, 18, 11 | Sim |
| 24 | gerer-les-commandes-whatsapp | Gérer les commandes WhatsApp sans en perdre une seule | commandes WhatsApp | P | e-commerce-whatsapp ★ | 4, 27, 25, 26 | S |
| 25 | whatsapp-business-agence-de-livraison | WhatsApp Business pour une agence de livraison : réglages utiles | WhatsApp Business | P | e-commerce-whatsapp | 24, 29, 30 | W |
| 26 | reduire-les-echecs-de-livraison | Réduire les échecs de livraison : ce qui marche sur le terrain | réduire les échecs de livraison | P | e-commerce-whatsapp | 27, 22, 31 | S |
| 27 | confirmer-une-commande | Confirmer une commande avant de l'envoyer : le bon réflexe | confirmer une commande | P | e-commerce-whatsapp | 26, 24, 11 | S |
| 28 | trouver-des-e-commercants | Trouver des e-commerçants partenaires pour son agence | trouver des e-commerçants | I | e-commerce-whatsapp | 29, 1, 20 | W |
| 29 | suivi-de-commande-pour-e-commercants | Suivi de commande pour vos e-commerçants : moins d'appels, plus de confiance | suivi de commande | P | e-commerce-whatsapp | 24, 20, 28 | S |
| 30 | vendre-sur-whatsapp | Vendre sur WhatsApp et livrer : conseils à donner à vos e-commerçants | vendre sur WhatsApp | I | e-commerce-whatsapp | 27, 26, 21 | W |
| 31 | retour-de-colis | Retour de colis : gérer les refus et les retours sans désordre | retour de colis | P | e-commerce-whatsapp | 7, 22, 26 | S |
| 32 | expedition-inter-villes | Expédition inter-villes : le guide pour les agences de livraison | expédition inter-villes | I | expeditions ★ | 33, 35, 36 | S |
| 33 | envoyer-un-colis-par-agence-de-voyage | Envoyer un colis par agence de voyage : étapes et précautions | envoyer un colis par agence de voyage | P | expeditions | 32, 37, 36 | S |
| 34 | envoyer-un-colis-douala-yaounde | Envoyer un colis Douala Yaoundé : organisation côté agence | colis Douala Yaoundé | P | expeditions | 32, 33, 35 | S |
| 35 | frais-d-expedition | Frais d'expédition : qui paie quoi entre l'agence et le partenaire | frais d'expédition | P | expeditions | 32, 19, 22 | S |
| 36 | suivi-de-colis-inter-villes | Suivi de colis entre deux villes : garder la trace jusqu'au retrait | suivi de colis | P | expeditions | 32, 33, 29 | S |
| 37 | emballer-un-colis | Emballer un colis pour la livraison et l'expédition | emballer un colis | P | expeditions | 33, 13, 31 | W |
| 38 | logiciel-de-gestion-de-livraison | Logiciel de gestion de livraison : le guide pour bien choisir | logiciel de gestion de livraison | C | outils ★ | 41, 39, 40, /tarifs | S |
| 39 | cahier-de-livraison | Cahier de livraison : jusqu'où il tient, et quand passer à autre chose | cahier de livraison | C | outils | 38, 40, 44 | S |
| 40 | livraisons-sur-excel | Gérer ses livraisons sur Excel : modèle, limites et alternatives | livraisons sur Excel | C | outils | 39, 38, 43 | S |
| 41 | choisir-un-logiciel-de-livraison | Choisir un logiciel de livraison : 12 questions à poser avant de payer | choisir un logiciel de livraison | C | outils | 38, 10, /tarifs | S |
| 42 | bon-de-livraison | Bon de livraison, reçu, relevé : les documents utiles d'une agence | bon de livraison | P | outils | 20, 17, 38 | S |
| 43 | indicateurs-de-livraison | Indicateurs de livraison : les 8 à suivre chaque semaine | indicateurs de livraison | I | outils | 5, 3, 26 | S |
| 44 | digitaliser-une-agence-de-livraison | Digitaliser une agence de livraison en une semaine | digitaliser une agence de livraison | P | outils | 39, 38, /comment-ca-marche | S |
| 45 | paie-des-livreurs | La paie des livreurs : préparer le mois sans erreur | paie des livreurs | P | equipe-paie ★ | 12, 47, 46 | S |
| 46 | roles-et-permissions | Rôles et permissions dans une agence : qui voit quoi | rôles et permissions | P | equipe-paie | 6, 49, 45 | S |
| 47 | contrat-de-livreur | Contrat de livreur : les points à écrire noir sur blanc | contrat de livreur | I | equipe-paie | 9, 45, 12 | S |
| 48 | former-un-livreur | Former un livreur : la première semaine qui fait la différence | former un livreur | P | equipe-paie | 9, 14, 13 | A |
| 49 | caissiere-agence-de-livraison | La caissière d'une agence de livraison : missions et contrôles | caissière | I | equipe-paie | 17, 46, 18 | S |
| 50 | motiver-ses-livreurs | Motiver ses livreurs sans primes qui coûtent trop cher | motiver ses livreurs | P | equipe-paie | 12, 45, 11 | S |

## Ordre de publication

Les 50 articles sont publiés en une fois (accord du porteur). L'ordre du tableau fixe l'ordre d'affichage : le n° 1 est le plus récent. Les piliers sont placés en tête de leur thème.

## Règles d'écriture appliquées

- 900 mots au minimum, score SEO complet (mot-clé dans le titre, l'introduction, un H2 et l'adresse ; titre SEO de 30 à 60 caractères ; méta-description de 110 à 155 ; 3 H2 ; 3 liens internes ; un CTA ; une FAQ ; une couverture avec texte alternatif).
- Aucun chiffre de marché, taux ou témoignage inventé. Les montants cités sont des **exemples de calcul**, présentés comme tels.
- Pas de conseil juridique ou fiscal présenté comme certain : renvoi aux organismes compétents (CNPS, impôts, chambre de commerce).
- Chaque article porte une **note interne** (champ « Notes internes » de l'éditeur) qui liste ce que le porteur doit vérifier ou compléter avec son expérience.

## Couvertures

Sans clé Unsplash ni Pexels dans `.env`, chaque couverture est une illustration vectorielle générée aux couleurs de la catégorie (source « personnelle », licence « Illustration Koeda »). Avec `UNSPLASH_ACCESS_KEY` ou `PEXELS_API_KEY`, `npm run import:articles -w @koeda/site -- --covers` remplace les couvertures par des photos trouvées avec le champ `photo` de chaque article, en enregistrant source, auteur et licence.
