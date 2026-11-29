# PROJECT.md — Koeda (produit)

> Référence produit. La source détaillée reste `docs/CAHIER DES CHARGES KOEDA.md` : en cas de doute, c'est lui qui fait foi, puis ce fichier. Toute nouvelle consigne du porteur est reportée ici et dans le cahier des charges.

## 1. En une phrase

Koeda est un SaaS qui remplace le trio **WhatsApp + cahier + caisse du soir** des entreprises de livraison africaines : on sait à tout moment où est chaque colis, chaque livreur et chaque franc.

**Principe permanent** : toujours la solution la plus simple. Le serveur ne fait que l'essentiel et le critique ; documents, rapports et exports sont générés dans le navigateur à la demande, jamais stockés, et signés « Généré avec Koeda » avec le lien du site public (`PUBLIC_SITE_URL`). Pas d'automatisation inutile.

## 2. Marché et cible

| | |
|---|---|
| Marché | Entreprises de livraison du dernier kilomètre en Afrique. Lancement au Cameroun (Douala, Yaoundé), inscription ouverte à **tous les pays d'Afrique**. |
| Cible principale (formule **Pro**, mise en avant) | Agences établies (1 à 3 ans d'activité), 4 à 12 livreurs, une ville, 50 à 300 livraisons par jour |
| Cible d'entrée (formule **Essentiel**) | Agences qui démarrent, 1 à 3 livreurs, gérant seul |
| Cible haute (formule **Business**) | Grandes agences, souvent multi-villes |
| Qui paie | L'agence de livraison (abonnement mensuel ou annuel via KPay) |
| Langues | Français et anglais au MVP |

Réalité terrain à respecter (ne jamais « occidentaliser » le produit) :
- les commandes arrivent par WhatsApp, au format court (produit, quantité, montant total, heure, lieu, téléphone) ;
- pas d'adresses postales : un quartier, un repère, un appel au client ;
- le livreur encaisse en espèces (COD), rapporte le cash au bureau ;
- l'agence reverse au partenaire à la main (Orange Money, MTN, espèces) après le relevé du soir ;
- échec = frais facturés au partenaire ; annulation = rien ; retour = une livraison ; stockage = montant mensuel libre ;
- les livreurs sont des salariés (commission : paramètre facultatif de l'agence, dès la V1).

## 3. Les surfaces

| Surface | Utilisateurs | Hébergement | Priorité |
|---|---|---|---|
| **Back-office agence** (web) | Propriétaire, employés (permissions à la carte) | VPS | Cœur du MVP |
| **App livreur** (Android et iOS, Capacitor) | Livreurs | APK depuis le site public ; App Store pour iOS | Cœur du MVP |
| **Espace partenaire** (web, PWA) | E-commerçants, restaurants (= partenaires) | VPS | Fin du MVP, facultatif |
| **Console d'administration** | Équipe Koeda (super admin, support) | VPS, application séparée | MVP |
| **Site public** (+ portail des affiliés après le lancement) | Prospects, livreurs (téléchargement de l'APK), affiliés plus tard | Hostinger, sans accès à la base | Après l'application |

## 4. Les acteurs

| Acteur | Rôle |
|---|---|
| Propriétaire | Crée l'agence, gère tout, seul à gérer l'abonnement |
| Employé | Droits choisis un par un, à partir de modèles : dispatcher, closeur, caissier, comptable, gestionnaire de stock |
| Livreur | Reçoit les commandes lancées, les clôture (livrée / annulée / échec), voit son activité. Connexion : numéro + code d'activation de 6 chiffres (10 min). Pas de mot de passe, pas de PIN, pas de profil modifiable. |
| Partenaire | Client de l'agence (e-commerçant, restaurant…). Un seul compte, plusieurs agences possibles. |
| Client final | Reçoit le colis. Pas de compte. |
| Affilié | Créateur de contenu / apporteur d'affaires, créé par la console, commission en argent |
| Admin Koeda | Super admin ou support (lecture seule) |

## 5. Parcours principaux

1. **Inscription agence** : prénom, nom, e-mail, **pays** (Afrique, recherche à la saisie), téléphone (indicatif auto), WhatsApp, mot de passe, CGU (+ case séparée pour les messages commerciaux). Google / Apple possibles. Code de vérification par e-mail. Devise et fuseau déduits du pays.
2. **Onboarding** : agence (nom, logo, ville) → questionnaire obligatoire (versionné, modifiable depuis la console) → livreurs → partenaires → première commande guidée → activation des notifications.
3. **Commande** : collage du message WhatsApp (analyse instantanée) ou formulaire → pipeline **En attente** (À affecter / Prêtes à lancer) → **Lancer** → push sonore au livreur → **En cours** → Livrée / Annulée / Échec.
4. **Caisse** : fiche du livreur (collecté, remis, reste, colis à rendre), versements multiples, écarts.
5. **Relevé du soir** (rappel à 20 h par défaut) → généré dans le navigateur à la demande → partage WhatsApp + PDF → reversement saisi à la main → reçu.
6. **Archivage** chaque jour à 5 h (heure locale, simple filtre) ; après 90 jours, suppression automatique de tout ce qui n'est ni financier ni critique ; chiffres conservés pour toujours.
7. **Abonnement** : essai **14 jours** (+7 si parrainé) → paiement KPay (1, 3, 6, 12 mois ; −20 % à l'année ; aucun paiement manuel ; carte facturée en USD si KPay ne couvre pas le pays) → rappels J-7 (J-14 pour plusieurs mois), J0, J+3 → blocage à J+7 (l'app livreur n'est jamais bloquée en pleine livraison).

## 6. Modules du MVP

| Module | Contenu clé |
|---|---|
| Comptes et équipe | Propriétaire + employés, rôles modèles, permissions à la carte, sessions et appareils |
| Partenaires | Fiche (nom commercial = identifiant), numéro de reversement, stock activé ou non, frais de stockage, classement et taux (livraison, échec, annulation) |
| Commandes | Champs du bon WhatsApp, analyseur de collage, pipeline, minuteurs, créneaux du jour (7 h – 18 h), types Livraison / Expédition / Retour, report = simple trace, rappels, recherche |
| Zones et tarifs | Facultatifs, servent seulement à pré-remplir les frais |
| App livreur | Android et iOS : réception temps réel avec son, fiche commande, 3 issues, hors ligne (SQLite), « Mon activité », partage de l'app, mises à jour sans réinstallation (mécanisme maison) ; démarrage 0,1 s et < 10 Mo visés |
| Caisse | Fiche de caisse, versements, écarts, colis à rendre |
| Relevés et reversements | Relevé du soir, solde (positif ou créance), reversement manuel, paiement reçu du partenaire, contestations |
| Stock | Produits par partenaire, mouvements (jamais de saisie directe des quantités), bons de réception, inventaire du jour |
| Pilotage | Tableau de bord du jour, statistiques permanentes, journal d'activité |
| RH | Fiche employé + paie simple : salaire fixe, primes, commission livreur facultative (montant fixe par livraison réussie) ; récap du mois généré dans le navigateur. Pas de cotisations sociales ni de bulletins (CDC 8.20) |
| Notifications | Centre de notifications, Web Push, son dans l'onglet, push FCM livreur |
| Support | Chat intégré + FAQ, réponses depuis la console (assistant automatique plus tard) |
| Abonnement | KPay, factures (générées dans le navigateur), page Abonnement, carte Parrainage |
| Console admin (essentielle) | Vue d'ensemble, fiches agences, abonnements et paiements, contrôle KPay de base, tarifs, prolonger l'essai / offrir des jours, parrainage, support + FAQ, erreurs et santé des services, maintenance, suppression définitive, journal admin. Après le pilote : analytique avancée, centre d'alertes, retours d'onboarding détaillés, affiliation, pilotage technique fin |
| Messages aux agences | E-mail (SendPulse) + notifications dans l'app ; WhatsApp ouvert d'un clic depuis la console (lien `wa.me`) |

## 7. Formules (prix Cameroun, configurables par pays)

| | Essentiel | **Pro** (recommandée) | Business |
|---|---|---|---|
| Prix mensuel | 9 900 F | 19 900 F | 39 900 F |
| Livreurs actifs | 3 | 12 | Illimités |
| Utilisateurs back-office | 1 | 5 | Illimités |
| Commandes | Illimitées | Illimitées | Illimitées |
| Espace partenaire | 3 partenaires connectés | Illimité | Illimité |
| Marque | Logo de l'agence sur les PDF | Logo de l'agence sur les PDF | Logo de l'agence sur les PDF + rapports personnalisés |

La mention « Généré avec Koeda » (lien vers le site public) est **toujours affichée**, dans toutes les formules.
| Multi-villes | — | — | ✓ |

Pas de remboursement. Un mois = 30 jours. Renouvellement anticipé : les jours s'ajoutent.

## 8. Croissance

- **Parrainage agence → agence (V1)** : la filleule gagne 7 jours d'essai, la marraine **14 jours** au premier paiement de la filleule. Carte sur la page Abonnement (lien, Copier, Partager sur WhatsApp, compteurs).
- **Affiliation (après le lancement)** : −10 % avec code (−30 % avec l'annuel), commission 10 % sur le premier paiement, 14 jours en attente, versements manuels. Pas le canal principal ; ni maquettes ni code avant le pilote.

## 9. Hors périmètre du MVP

Preuve de livraison, GPS temps réel, optimisation de tournées, marketplace d'agences, paiement Mobile Money à la porte, reversement automatique par API, assistant automatique du support, programme d'affiliation, API WhatsApp Business, Google Play, console avancée (analytique MRR/cohortes, centre d'alertes), cotisations sociales et bulletins de paie, simulateur de prix dans l'app, mode sombre du web, SMS (jamais).

## 10. Vocabulaire imposé

| Terme | Sens |
|---|---|
| Partenaire | Client de l'agence (e-commerçant, restaurant…). **Jamais** pour un affilié. |
| Espace affilié | Portail des affiliés (site public) |
| Lancer | Envoyer la commande au livreur |
| Montant à collecter | Ce que le livreur encaisse. Le livreur ne voit jamais les frais. |
| Versement | Livreur → caisse de l'agence |
| Reversement | Agence → partenaire |
| Relevé | Récapitulatif du partenaire avec net à reverser |

## 11. Indicateurs de réussite du MVP

> 90 % des commandes de l'agence passent par Koeda · > 70 % créées par collage sans correction · 100 % des livreurs utilisent l'app chaque jour · > 90 % des relevés envoyés depuis Koeda · au moins 2 agences pilotes sur 3 prêtes à payer.
