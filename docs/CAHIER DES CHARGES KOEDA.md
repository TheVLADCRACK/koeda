# Cahier des charges — Koeda

**Plateforme de gestion pour entreprises de livraison en Afrique**

| | |
|---|---|
| Version | 1 — document de travail |
| Date | 17 novembre 2026 |
| Porteur | Vladimir — Nerix |
| Statut | Valider pour le développement |
| Documents sources | Enquête terrain (4 agences, Douala et Yaoundé), notes CDC antérieures, rapport de recherche « Logiciel livraison Afrique francophone » |

---

## 0. Comment lire ce document

Ce cahier des charges couvre tout le produit, y compris ce qui ne sera pas dans la première version. Chaque fonctionnalité porte une étiquette de version :

- **V1** : dans le MVP qui part en pilote chez les premières agences.
- **V1.1** : juste après le pilote, une fois les premiers retours terrain intégrés.
- **V2** : plus tard, quand le produit a des clients payants.

Les décisions prises sont listées en section 1. Les hypothèses à vérifier sont marquées **[À VÉRIFIER]**. Les décisions tranchées et celles encore ouvertes sont regroupées en section 17. Les montants sont dans la devise de l'agence (FCFA dans les exemples).

### Ce qui change entre la version 1.0 et la version 1.1

| Sujet | Version 1.0 | Version 1.1 |
|---|---|---|
| Hébergement | Neon (base, auth, stockage) + Vercel | **VPS du porteur (Hostinger KVM 2 : 2 vCPU AMD EPYC, 8 Go de RAM, 100 Go NVMe, 8 To de bande passante, sauvegardes hebdomadaires) avec Coolify**. PostgreSQL, authentification (Better Auth) et services auto-hébergés. Fichiers dans **Neon Object Storage**, jamais sur le VPS. |
| Abonnements au SAAS | **SaasPay** les moyens locaux de chaque pays | Négocier les frais au pres de l'agrégateur |
| Couverture | **Tous les pays d'Afrique** sélectionnables à l'inscription ; devise et fuseau déduits du pays | **Tous les pays d'Afrique** sélectionnables à l'inscription (décision du 19/11) ; devise et fuseau déduits du pays |
| Langues | **Français et anglais** dès la V1, sélecteur en haut de l'écran sélectionnables à l'inscription/connexion | **Français et anglais** au MVP ; autres langues populaires ajoutées pour l'expansion (simples fichiers de traduction), sélecteur en haut de l'écran sélectionnables à l'inscription/connexion |
| Cycle de commande | **Pipeline simple** : En attente → En cours → Livrée / Annulée / Échec | **Pipeline simple** : En attente → En cours → Livrée / Annulée / Échec |
| Saisie de commande | Formulaire réduit aux **champs réels des bons de commande** | Formulaire réduit aux **champs réels des bons de commande** + collage WhatsApp calqué sur leur format |
| Frais de livraison | **Saisis par l'agence à chaque commande**. Les zones deviennent de simples suggestions facultatives. | **Saisis par l'agence à chaque commande**. Les zones deviennent de simples suggestions facultatives. |
| Contrats partenaires | Seule règle propre à un partenaire : ses frais de stockage (montant libre). | Règles de reversement, seuils, commissions, frais d'échec. |
| Échec / annulation | **Échec = frais facturés. Annulation = rien de facturé.** | **Échec = frais facturés. Annulation = rien de facturé.** |
| Planification | Commandes programmées à n'importe quelle date | **Pas de commande pour le lendemain**. Heure de livraison facultative, le jour même, entre 7 h et 18 h. Un report est une simple trace ; la commande est ressaisie le jour venu. |
| Confirmation | Intégrée au pipeline (la commande reste « En attente » jusqu'au lancement) | Intégrée au pipeline (la commande reste « En attente » jusqu'au lancement) |
| Courses express | **Pas encore** | Module dédié |
| Expéditions interurbaines | Détails dans la note, frais (course + agence de voyage) comptés comme une **créance sur le partenaire** | Détails dans la note, frais (course + agence de voyage) comptés comme une **créance sur le partenaire** |
| Retours | Statut spécifique | **Un retour est une livraison** à part entière |
| Suggestion d'affectation, plafond de cash | **Supprimés** | **Supprimés** |
| App livreur | Connexion/inscription avec numero  | **Numéro + code d'activation à 6 chiffres (10 min, renvoyable)**, aucun mot de passe ni PIN, aucune gestion de disponibilité |
| Gestion RH | Gestion de tout les employers (Salaires, roles, charges) | **V1** : gestion des employés (salaires, rôles, charges, primes). **Commission des livreurs : paramètre facultatif** de l'agence. Contenu détaillé à préciser. |
| Preuve de livraison | Non | Non |
| Espace partenaire | V1 obligatoire un partenaire peut travailler avec plusieurs agences avec un seul compte | **Livré à la fin du MVP** |
| Archivage | **Chaque jour à 5 h heure locale de l'entreprise qui utilise**. Archives visibles 90 jours, puis effacement du détail. Les chiffres sont gardés pour toujours. | **V1, version simple** (8.13) : après 90 jours, tout ce qui n'est pas financier ou critique est supprimé automatiquement |
| Support | **Chat de support dans le SAAS** avec FAQ et assistant automatique, géré depuis la console admin | **Chat simple + FAQ**, réponses données par l'équipe depuis la console. L'assistant automatique viendra après le lancement. |

### Compléments du 19 novembre 2026

Ces ajouts reprennent ce qui a fait ses preuves dans Restio (application déjà développée par le porteur : onboarding, notifications, administration, abonnements, parrainage, affiliation, gestion des erreurs), adapté à Koeda. **Aucune étiquette de version existante n'a été modifiée** : chaque complément suit la version de la section qu'il complète.

| Où | Ajout |
|---|---|
| 7.6 à 7.9 | Questionnaire d'onboarding obligatoire et modifiable, mot de passe oublié en 4 étapes, autorisation des notifications, demande de suppression du compte |
| 8.11.1 | Centre de notifications (suppression, liens, push du back-office) |
| 8.15.5 à 8.15.7 | Règles de calcul de l'abonnement, page Abonnement de l'agence, fiabilité des paiements |
| 8.16.1 à 8.16.4 | Parrainage entre agences (carte « Parrainage » sur la page Abonnement), programme d'affiliation, espace affilié, règles anti-abus |
| 8.17.1 à 8.17.15 | Console d'administration détaillée : sécurité, vue d'ensemble, fiches, abonnements, contrôle KPay, tarifs, centre d'alertes, retours d'onboarding, analytique, monitoring, maintenance, suppression définitive, journal |
| 8.19 | Gestion des erreurs |
| 11.8 | Tables ajoutées |
| 16.2, 17.3 | Points à vérifier et incohérences relevées dans le document |
| 8.17.11, 8.17.11 bis, 8.19, 11.13 | Journaux lisibles dans la console, pilotage technique, système d'erreurs, organisation du dépôt et de l'hébergement (ajouts du 19/11, après décisions) |

### Décisions du 20 novembre 2026

Elles priment sur toute formulation contraire restée dans le document.

| Sujet | Décision |
|---|---|
| **Principe d'économie du serveur** | Le serveur ne fait que l'essentiel et le critique. Tout le reste est produit **dans le navigateur ou dans l'app**, à partir des données servies par l'API, **à la demande**. Pas d'automatisation inutile. Toujours la solution la plus simple. |
| Documents (relevés, reçus, bons, factures, rapports, exports) | Générés **dans le navigateur, sur action de l'utilisateur**, à partir des données du serveur. **Jamais stockés** : seules les données comptent. Chaque document porte la mention « Généré avec Koeda » et le lien du site public, lu dans `PUBLIC_SITE_URL` (le lien peut changer). |
| Mention « Généré avec Koeda » | **Toujours affichée**, dans toutes les formules, avec un lien vers le site public. |
| Police | **Geist Sans** partout (web, app livreur, documents). |
| App livreur | **Android et iOS dès la V1** (Capacitor). |
| Performances de l'app livreur | Objectifs : démarrage **0,1 s**, application **< 10 Mo**, données **< 10 Mo par jour**, sans renoncer à aucune fonction. Mesurés en continu. |
| Temps réel | Objectif **< 250 ms**, toujours avec la solution la plus simple et sans consommer de ressources inutilement. |
| Mises à jour sans réinstallation | **Mécanisme maison**, gratuit, sans service externe : l'app télécharge les mises à jour signées et les applique au démarrage, ou tout de suite quand c'est possible. Aucune limite de nombre (8.5.1). |
| Mode sombre du web | **Pas maintenant.** Le web est en thème clair ; l'app livreur garde clair + sombre. |
| Parrainage | **Dès la V1.** La marraine gagne **14 jours** au premier paiement confirmé de sa filleule. |
| Rappels d'abonnement | J-7 (J-14 pour les abonnements de plusieurs mois), J0, J+3, puis blocage à J+7 |
| Paiement | **Aucun paiement manuel.** Tout passe par KPay. Pays non couvert par KPay : paiement par carte via KPay, **facturé en USD** ; la devise locale reste affichée à titre indicatif. |
| Support | Chat simple + FAQ, réponses depuis la console. Assistant automatique plus tard. |
| Archivage | Simple : après 90 jours, suppression automatique de tout ce qui n'est ni financier ni critique (8.13). |
| Connexion partenaire | E-mail (codes), numéro WhatsApp (contact), mot de passe (sécurité). |
| Gestion RH | V1, commission des livreurs en paramètre facultatif. |
| Simulation des prix | Pas dans l'application ; éventuellement sur le site public. |
| PostgreSQL | **Version 17**, choisie explicitement dans Coolify (qui propose 18 par défaut) : on retient la version la plus éprouvée, pas la plus récente. |
| Fichiers | **Neon Object Storage**, jamais sur le VPS. Les ressources du VPS sont surveillées et économisées. |
| Session de l'app livreur | Jeton Better Auth via le plugin « Bearer » (pas de guide Capacitor officiel). |
| VPS | Confirmé : 2 vCPU AMD EPYC, 8 Go de RAM, 100 Go NVMe, 8 To de bande passante, sauvegardes hebdomadaires gratuites. **Situé au Brésil** (latence mesurée < 220 ms vers l'Afrique centrale, contre plus de 500 ms depuis la France). |
| Gestion RH (contenu) | Fiche employé + **paie simple** : salaire fixe, primes ponctuelles, commission livreur facultative ; récapitulatif du mois généré dans le navigateur. Pas de cotisations sociales ni de bulletins (8.20). |
| Commission des livreurs | **Montant fixe par livraison réussie**, réglé par l'agence (le livreur ne voit jamais les frais). |
| Affiliation | **Après le lancement.** Ni maquettes ni code de l'espace affilié avant le pilote. Le parrainage entre agences reste en V1. |
| Frais visibles par le partenaire | **Après la fin de la commande** (livrée ou échec), comme dans le relevé. |
| Console d'administration | **Console essentielle au lancement** (8.17) ; analytique avancée, centre d'alertes et pilotage technique fin après le pilote. |
| Journaux | **Erreurs seules en base** (regroupées, avec code de référence) + santé des services ; journaux détaillés dans Coolify, avec rotation. |
| Messages de la plateforme | **E-mail (SendPulse) + notifications dans l'app** au lancement ; WhatsApp ouvert d'un clic depuis la console (lien `wa.me`). API WhatsApp Business plus tard. |
| Distribution Android | **APK seul**, téléchargé depuis le site public. Pas de Google Play pour l'instant. |
| Identité | Couleur principale : 3 directions proposées à l'étape 4. Interface en **vouvoiement**, direct et sans jargon. Logo vectorisé **fidèle, légèrement nettoyé**. Icônes **Hugeicons (version gratuite)**, licence vérifiée avant installation. |
| Domaine | **`koeda.nerix.site` pour l'instant** ; tous les liens passent par des variables d'environnement, le domaine définitif viendra plus tard. |
| Prototype de la phase 0 | **Pendant les maquettes**, juste après la validation du plan, en code jetable séparé de l'application. |
| Sécurité de la console | Mot de passe + code e-mail à chaque connexion, limite de tentatives, journal. Pas de restriction par IP. |
| Marque blanche | **Supprimée de toutes les formules.** Logo Koeda seul dans l'app livreur, l'espace partenaire et la console ; logo de l'agence uniquement sur ses documents PDF. |

---

## 1. Décisions prises

| Sujet | Décision |
|---|---|
| Cible du MVP | **Agences déjà établies (1 à 3 ans d'activité), 4 à 12 livreurs, une ville** : c'est la cible de la formule **Pro**, celle qu'on met en avant (meilleur rapport qualité-prix). Les agences qui démarrent (1 à 3 livreurs) prennent l'**Essentiel** pour commencer. Les grandes agences, souvent multi-villes (jusqu'à 300 livraisons par jour et par ville), sont la cible de **Business**. |
| Pays de lancement | Cameroun (Douala, Yaoundé). Inscription ouverte à tous les pays d'Afrique. |
| Extension | Ajouter un pays, une devise, une langue ou un moyen de paiement déjà pris en charge par KPay se fait par configuration (section 6). |
| Utilisateurs | Un **propriétaire** qui gère tout, et des **utilisateurs** dont les droits sont choisis un par un, à partir de rôles modèles (dispatcher, closeur, caissier, comptable, gestionnaire de stock). Les livreurs ont leur propre app. |
| Confirmation | Pas de rôle figé. Celui qui a la permission « Gestion des  commandes » confirme avec le client, puis lance. |
| Frais de livraison | Saisis à chaque commande par l'agence (zone, horaire, expédition). Pré-remplissage possible si l'agence a défini des zones. |
| Facturation au partenaire | Livrée : frais facturés. **Échec : frais facturés.** Annulée : rien. Retour : traité comme une livraison. Stockage : montant mensuel libre par partenaire. |
| Reversements | Faits **à la main** par l'agence (Mobile Money, espèces) après envoi du relevé, puis **saisis dans le logiciel**. Le numéro Mobile Money du partenaire est enregistré sur sa fiche. Pas de reversement automatique en V1. |
| Encaissement par le livreur | En espèces par défaut. L'encaissement Mobile Money par le livreur n'est pas géré en V1. |
| App livreur | Application **Android et iOS dès la V1** (Capacitor), premium, ultra légère et extrêmement rapide (démarrage 0,1 s visé, < 10 Mo). Android 8 à 17 ; iOS à partir de la version minimale acceptée par Capacitor 8 [À VÉRIFIER], jusqu'à iOS 27. Android : APK téléchargeable depuis le site public et partageable par lien. iOS : distribution par l'App Store. |
| Preuve de livraison | Aucune. Le contrôle se fait au retour du livreur (cash et stock). |
| Hébergement | VPS Hostinger KVM 2 du porteur (2 vCPU, 8 Go), déploiements par **Coolify** depuis GitHub, nom de domaine déjà acquis. Le serveur ne fait que l'essentiel : tout ce qui peut l'être est produit dans le navigateur ou l'app, à la demande. |
| Base de données | **PostgreSQL 17 auto-hébergé** sur le VPS, sauvegardé hors du serveur chaque jour. |
| Fichiers | **Neon Object Storage**, jamais sur le VPS. Les documents (relevés, reçus, factures, rapports) ne sont jamais stockés : ils sont générés dans le navigateur. |
| Authentification | **Better Auth** (open source, intégré à notre base). Google, Apple, e-mail + mot de passe pour les agences. Numéro + code d'activation pour les livreurs. Hébergé dans l'application sur le VPS ; la console et le portail des affiliés l'utilisent aussi. |
| Abonnements | Encaissés via **KPay** avec les moyens de paiement locaux (Orange Money, MTN, Moov, Wave, Airtel, carte… selon le pays). |
| Communication avec les agences | Par **WhatsApp** (numéro demandé à l'inscription) et dans le **chat de support** de l'app. Aucun SMS. |
| Langues | Français et anglais, sélecteur visible a l'inscription et dans les parametres. |
| Restaurants | Partenaires dont la gestion de stock est désactivée. Pas de module de course express. |

---

## 2. Le problème à résoudre

### 2.1 Ce qui se passe aujourd'hui dans une agence

Une agence type à Douala ou Yaoundé a entre 1 et 5 livreurs, fait autour de  50 livraisons par jour (jusqu'à 300 pour les plus actives) et existe depuis moins de trois ans. Son outil de travail, c'est WhatsApp, un cahier et la caisse du soir.

Le parcours d'une commande ressemble à ceci :

1. L'e-commerçant poste la commande dans un groupe WhatsApp dédié ou en message privé.
2. Quelqu'un à l'agence (le gérant, un dispatcher, parfois une closeuse) appelle le client pour confirmer.
3. La commande est transférée au livreur de la zone, par message, appel ou sur un tableau au bureau.
4. Le livreur appelle le client pour trouver l'adresse à partir d'un point de repère.
5. Il encaisse l'argent du produit en espèces.
6. Le soir, il rentre au bureau et remet le cash. On compte dans un cahier.
7. L'agence envoie au partenaire un récapitulatif : commandes reçues, livrées, frais par commande, total des frais, net à verser.
8. Elle verse le net par paiement mobile, chaque soir ou chaque semaine selon l'accord.

Trois agences sur quatre gardent aussi en dépôt le stock de leurs e-commerçants, suivi sur un cahier par client ou directement dans le groupe WhatsApp.

### 2.2 Ce qui casse

| Douleur observée | Conséquence | Source |
|---|---|---|
| Commandes perdues dans le flux WhatsApp | Client pas livré, partenaire mécontent | Enquête |
| Numéros incomplets, repères introuvables | Déplacements inutiles, retards | Enquête |
| Le partenaire ne voit pas le statut | Il appelle l'agence plusieurs fois par jour | Enquête (fonction la plus demandée) |
| Calcul du net à reverser long et contesté | Retards de reversement, litiges | Enquête |
| Litiges sur les livraisons échouées | Qui paie le déplacement ? | Enquête |
| Pertes de cash non mesurées | Les agences répondent « je ne sais pas » ou « moins de 25 000 F » | Enquête |
| Inventaire par partenaire impossible | Comptages complets à la main, pertes, vols | Enquête + observations |
| Produits identiques chez deux partenaires | Colis confondus | Enquête (verbatim) |
| Feuilles de comptabilité perdues | Aucune vue d'ensemble, aucune croissance pilotée | Observations |

### 2.3 Ce que les agences veulent voir chaque soir

D'après l'enquête, dans l'ordre :

1. Total encaissé comparé au total reversé aux vendeurs.
2. Bénéfice net réel de la journée.
3. Stock restant par partenaire.
4. Livraisons réussies comparées aux annulées.
5. Commissions à payer à chaque livreur, performance par zone.

### 2.4 Pourquoi les logiciels existants ne conviennent pas

Les logiciels internationaux (Shipday, Tookan, Onfleet, Track-POD, Detrack) font bien le dispatch, l'app livreur et la preuve de livraison. Ils ont été pensés pour des marchés où le client paie en ligne et où chaque maison a une adresse :

- ils ne gèrent pas le cycle complet du paiement à la livraison (cash livreur, net partenaire, reversement) ;
- ils supposent une adresse avec rue et numéro ;
- ils sont facturés en dollars, par livreur ou par tâche, avec une carte bancaire internationale. Pour 10 livreurs, Track-POD revient à environ 300 000 FCFA par mois, pour un budget déclaré de 10 000 à 25 000 FCFA ;
- ils ne connaissent ni WhatsApp comme canal de commande, ni le Mobile Money.

Le modèle le plus proche de ce qu'il faut construire existe au Maroc et en Algérie (Sendit, Yalidine, Ozon, avec eGrow pour la confirmation) : portail marchand, frais de livraison, de COD et de retour séparés, versement périodique avec relevé. Aucun équivalent packagé n'a été trouvé en Afrique centrale et de l'Ouest. Les noms NovatraCloud et TransportBook, cités dans les notes antérieures, n'ont pas pu être vérifiés.

Le vrai concurrent est donc le trio WhatsApp + cahier + Excel, et les agences de développement sur mesure.

### 2.5 Pratiques précisées par le porteur (novembre 2026)

Ces points viennent de l'audit des agences par le porteur. Ils corrigent certaines hypothèses de la recherche.

- **Le bon de commande réel est très court.** Le partenaire envoie sur WhatsApp : produit, quantité, montant total à encaisser, heure de livraison (souvent vide), lieu de livraison (un quartier), téléphone du client. Exemple réel :

  ```
  Nombre de commande : 1
  Produit : Powerbank
  Montant total : 13 900 FCFA
  Heure de livraison :
  Lieu de livraison : jouvence
  Téléphone : +237 6 58 56 06 86
  ```

  Le partenaire ne détaille jamais les frais : il donne le **montant total à collecter**. C'est l'agence qui décide des frais de livraison de chaque commande.
- **Les frais varient d'une commande à l'autre** : selon la zone, parfois l'horaire, et surtout selon que le colis est livré en ville ou **expédié dans une autre ville** via une agence de voyage. Exemple : une agence de Yaoundé reçoit une commande pour Bali (Douala). Elle facture 1 000 F de course jusqu'à l'agence de voyage + 2 000 F d'expédition, soit 3 000 F de frais.
- **Les échecs sont facturés, pas les annulations.** Un échec, c'est le livreur qui s'est déplacé pour rien (client injoignable, refus, adresse introuvable). Une annulation, c'est une erreur ou un client qui se désiste avant le départ.
- **Les retours sont des livraisons.** Aller récupérer un colis ou le rapporter au partenaire est facturé comme une course normale.
- **Le stockage se négocie partenaire par partenaire**, en montant libre (3 000, 5 000, 10 000, 20 000 F par mois selon l'espace occupé), parfois offert le premier mois.
- **Il n'y a ni seuil de reversement, ni commission, ni frais de transfert** dans les accords. L'agence reverse chaque soir ou chaque semaine, à la main, puis enregistre le versement.
- **Les livreurs sont des salariés** dans la plupart des agences. La commission existe, mais elle est minoritaire.
- **Les petites agences sont les plus ouvertes** : elles n'ont aucun logiciel et travaillent sur papier. Les grandes agences utilisent Excel, sont souvent présentes dans plusieurs villes (jusqu'à 300 livraisons par jour et par ville, 5 à 15 livreurs par ville) et représentent un potentiel de revenu plus élevé par compte.
- **Les partenaires peuvent continuer d'utiliser WhatsApp** pour envoyer leurs commandes. Le logiciel ne doit pas les obliger à changer.
- **Un partenaire peut travailler avec plusieurs agences** en même temps.

---

## 3. Vision et principes produit

### 3.1 Promesse

> Savoir à tout moment où est chaque colis, chaque livreur et chaque franc.

Pour le partenaire : « Vous voyez vos commandes, votre stock et votre argent sans appeler l'agence. »

### 3.2 Principes de conception

1. **L'argent d'abord, la carte ensuite.** Le cœur du produit est un registre fiable du cash, des frais et des stocks, de la gestion complete de l'entreprise. La carte et l'optimisation de tournées passent après.
2. **Absorber WhatsApp, pas le combattre.** Les commandes naissent dans WhatsApp et continueront d'y naître. Le logiciel doit rendre la saisie depuis WhatsApp plus rapide que le transfert manuel, et renvoyer vers WhatsApp (partage de relevés, liens d'appel) plutôt que d'exiger que tout le monde change d'outil.
3. **Le numéro de téléphone est l'adresse.** Une commande sans téléphone valide n'existe pas. Le lieu de livraison en texte complète, et le livreur appelle le client.
4. **Rien ne s'efface.** Toute modification d'un montant, d'un statut ou d'un stock laisse une trace. On corrige par une écriture inverse, jamais en écrasant.
5. **Le livreur a trois secondes.** L'app livreur se lit en plein soleil, d'une main, sur un téléphone d'entrée de gamme, avec un réseau qui coupe.
6. **Configurable sans développeur.** Zones, tarifs, motifs d'échec, règles de reversement, modèles de paie, pays et devises sont des données, pas du code.
7. **Une ville d'abord.** La cible du MVP est l'agence établie de 4 à 12 livreurs dans une seule ville (formule Pro). Le multi-villes est prévu dans le modèle de données dès le départ, mais son interface vient plus tard.
8. **Le serveur ne fait que l'essentiel.** Il garde les données et applique les règles critiques (droits, argent, stock, paiements). Documents, rapports, exports et calculs d'affichage sont produits dans le navigateur ou l'app, à la demande, jamais stockés. Pas d'automatisation inutile. Toujours la solution la plus simple.

### 3.3 Ce que le produit n'est pas

- Pas une plateforme de livraison grand public comme Yango ou Gozem : on ne livre rien, on équipe ceux qui livrent.
- Pas une marketplace qui met en relation commerçants et agences (V2 éventuelle, produit séparé).
- Pas un logiciel de comptabilité générale. On produit les chiffres de l'activité de livraison et une section dédié a la comptable.
- Pas un intermédiaire financier. En V1, l'argent ne transite jamais par la plateforme.

---

---

## 4. Périmètre par version

| Module | V1 | V1.1 | V2 |
|---|---|---|---|
| Inscription, onboarding, sessions et appareils | ✓ | | |
| Équipe : propriétaire, utilisateurs, permissions à la carte | ✓ | | |
| Partenaires (fiche, numéro de reversement, frais de stockage, statistiques) | ✓ | | |
| Commandes : saisie rapide, collage WhatsApp | ✓ | Import Excel/CSV | API e-commerce |
| Pipeline des commandes (En attente → En cours → terminé) | ✓ | Vue Kanban glisser-déposer | |
| Heure de livraison du jour, minuteurs et alertes | ✓ | | |
| Expéditions interurbaines et retours | ✓ | Numéro de suivi de l'agence de voyage | |
| Zones et tarifs (facultatifs, en suggestion) | ✓ | | Zones pré-remplies par ville |
| App livreur Android et iOS, temps réel, hors ligne | ✓ | | |
| Fiche de caisse par livreur et versements | ✓ | | |
| Relevés partenaires (PDF + partage WhatsApp) | ✓ | Envoi WhatsApp automatique | |
| Reversements saisis à la main, contestations | ✓ | | Reversement automatique par API |
| Stock des partenaires | ✓ | Scan QR / code-barres | |
| Tableau de bord, statistiques, classement des partenaires | ✓ | Rapports programmés par e-mail | |
| Archivage quotidien, archives 90 jours, statistiques permanentes | ✓ | | |
| Notifications internes et push livreur | ✓ | | |
| Chat de support avec FAQ (réponses depuis la console) | ✓ | Assistant automatique | |
| Abonnement payé via KPay/mois | ✓ | | |
| Messages WhatsApp de la plateforme aux agences (abonnement, annonces) | ✓ (manuel ou semi-automatique) | Automatisé | |
| Espace partenaire (suivi, envoi de commandes, argent, stock, chiffres) | ✓ | | Application dédiée |
| Programme d'affiliation et espace affilié | | ✓ (après le lancement) | |
| Liste noire de clients | ✓ | Score de fiabilité | |
| Parrainage entre agences | ✓ | | |
| Multi-villes dans l'interface (antennes, caisses séparées) | Modèle de données prêt | ✓ | |
| Gestion RH (salaires, rôles, charges, primes) | ✓ | | |
| Commissions des livreurs (paramètre facultatif) | ✓ | | |
| Paiement Mobile Money à la porte | | | ✓ |
| Preuve de livraison, GPS temps réel, optimisation de tournées | | | Seulement si le marché le demande |

---

## 5. Acteurs, comptes et permissions

### 5.1 Les acteurs

| Acteur | Qui c'est | Interface |
|---|---|---|
| **Administrateur de la plateforme** | Notre équipe | Console d'administration (web) |
| **Propriétaire** | La personne qui a créé le compte de l'agence. Il a tous les droits, y compris l'abonnement et la suppression du compte. Un seul par agence en V1 (transfert de propriété possible via le support). | Back-office web |
| **Utilisateur** | Employé de l'agence ajouté par le propriétaire, avec des droits choisis | Back-office web |
| **Livreur** | Employé de l'agence, rattaché à une seule agence | App Android / iOS |
| **Partenaire** (= e-commerçant) | Client de l'agence : e-commerçant, restaurant, boutique… Peut travailler avec plusieurs agences. | Aucune obligatoire ; espace partenaire facultatif mais parfaitement fonctionnel |
| **Client final** | La personne qui reçoit le colis. Pas de compte. | Aucune |

### 5.2 Permissions à la carte, rôles modèles

Les rôles ne sont **pas figés**. Quand le propriétaire ajoute un utilisateur :

1. Il saisit le prénom, le nom, le téléphone et l'e-mail de l'utilisateur.
2. Il choisit un **rôle modèle** (ou « Personnalisé »). La liste des permissions s'affiche aussitôt, pré-cochée selon le modèle : il voit d'un coup d'œil ce que ce rôle permet.
3. Il coche ou décoche librement. L'utilisateur garde les permissions cochées, pas le rôle : changer plus tard le modèle ne modifie pas les utilisateurs existants.
4. Le propriétaire peut créer ses propres modèles (« Caissière du soir »…), les renommer, les supprimer.

**Permissions disponibles** (groupées par écran) :

| Groupe | Permissions |
|---|---|
| Commandes | Voir · Créer · Modifier · Annuler · Affecter / réaffecter un livreur · Lancer · Marquer livrée / échec à la place du livreur · Voir les archives |
| Partenaires | Voir · Créer / modifier · Voir les statistiques et soldes |
| Livreurs | Voir · Créer / modifier · Suspendre / supprimer · Générer un code d'activation |
| Caisse | Voir les fiches de caisse · Enregistrer un versement de livreur · Valider un écart |
| Reversements | Voir les relevés · Enregistrer un reversement · Traiter une contestation |
| Stock | Voir · Réceptionner · Ajuster / inventorier |
| Pilotage | Voir le tableau de bord opérationnel · Voir les chiffres financiers (KPI, revenus, bénéfice) · Exporter |
| Paramètres | Zones et tarifs · Motifs · Utilisateurs et permissions (propriétaire seulement par défaut) · Abonnement (propriétaire seulement) |

**Rôles modèles livrés par défaut** :

| Modèle | Ce qu'il coche |
|---|---|
| Dispatcher | Commandes (tout sauf archives), partenaires (voir), livreurs (voir), tableau de bord opérationnel |
| Closeur | Commandes : voir, créer, modifier, annuler, lancer |
| Caissier | Commandes (voir), caisse (tout sauf valider un écart), reversements, relevés |
| Comptable | Tout en lecture, chiffres financiers, exports |
| Gestionnaire de stock | Stock (tout), commandes (voir), partenaires (voir) |

### 5.3 Règles d'isolement

- Une agence ne voit jamais les données d'une autre agence. C'est garanti par la base de données elle-même (11.6).
- Un livreur ne voit que ses propres commandes et sa propre fiche. Il ne voit jamais les frais de livraison, ni les autres livreurs.
- Après archivage, le numéro du client n'apparaît plus dans l'app livreur.
- Un partenaire ne voit, agence par agence, que ses commandes, ses produits, son stock, ses relevés et ses statistiques.
- Le propriétaire est le seul à pouvoir modifier le profil d'un livreur. Le livreur n'a pas de page de profil modifiable.

### 5.4 Identifiants stables

Chaque compte (propriétaire, utilisateur, livreur, partenaire) est identifié par un **identifiant interne invisible**, jamais par son numéro de téléphone ni son e-mail. Le numéro et l'e-mail sont des attributs modifiables. Changer de numéro ne casse ni l'historique ni les liens avec les agences.

---

## 6. Tous les pays d'Afrique sans modification de code

### 6.1 Ce qui est de la configuration

| Donnée | Ce qui se passe à l'inscription |
|---|---|
| Pays | Liste des **pays d'Afrique uniquement**, triée par ordre alphabétique dans la langue choisie, avec drapeau, et **recherche à la saisie** : taper « cam » affiche Cameroun. |
| Indicatif et format du numéro | Pré-remplis selon le pays ; validation de la longueur et du format (bibliothèque `libphonenumber`) pour le téléphone **et** le WhatsApp. |
| Devise | Déduite du pays (XAF au Cameroun, XOF en Côte d'Ivoire, NGN au Nigeria, DZD en Algérie, GHS au Ghana…). L'utilisateur n'écrit jamais la devise : il tape `16000`, l'application affiche `16 000 FCFA` ou `₦16,000`. |
| Fuseau horaire | Déduit du pays. Pour les pays à plusieurs fuseaux (RD Congo), un choix apparaît. Il règle l'archivage de 5 h, l'heure du relevé, les créneaux de livraison. |
| Langue | Français ou anglais, sélecteur toujours visible en haut a inscription ou connexion et dans les parametres. Le choix par défaut suit la langue du navigateur. |
| Moyens de paiement de l'abonnement | Ceux que KPay propose dans ce pays (8.15). |

Ces données vivent dans des tables de référence (`countries`, `currencies`, `timezones`, `payment_methods_by_country`) éditables depuis la console admin. Les 54 pays sont chargés dès le départ, avec leur devise ISO 4217 et son nombre de décimales.

### 6.2 Règles techniques

- **Montants** : entiers en unité mineure + code devise. Le nombre de décimales vient de la table des devises (0 pour le FCFA, 2 pour le naira). Le champ de saisie n'accepte que des chiffres (et un séparateur décimal seulement si la devise en a).
- **Téléphones** : stockés au format international (E.164), affichés au format local.
- **Dates** : stockées en UTC, affichées dans le fuseau de l'agence.
- **Textes** : tout passe par les fichiers de traduction `fr` et `en`. Aucun texte en dur.
- Une agence a **un pays, une devise, un fuseau**. Ses antennes (V1.1) sont dans des villes du même pays.

### 6.3 Ce qui demandera du code

Un **nouveau prestataire** (autre agrégateur que KPay, service de messagerie) demande d'écrire un connecteur, isolé derrière une interface commune (11.9). Ajouter un pays ou un moyen de paiement déjà couvert par KPay reste de la configuration.

---

## 7. Inscription, connexion et onboarding

### 7.1 Création du compte de l'agence (V1)

**Méthodes** : Google, Apple, ou e-mail + mot de passe.

**Formulaire (inscription par e-mail), dans cet ordre** :

1. Prénom
2. Nom
3. Adresse e-mail
4. **Pays** (avant le téléphone, pour que l'indicatif se remplisse tout seul)
5. Numéro de téléphone (indicatif pré-rempli, format vérifié)
6. Numéro WhatsApp (même contrôle que le téléphone), suivi d'une case « Identique au numéro de téléphone », décochée par défaut : cochée, le champ WhatsApp disparaît (décision du 20/11)
7. Mot de passe (affichage commutable par l'icône œil, indicateur de robustesse)
8. Case obligatoire : « J'accepte les conditions d'utilisation et la politique de confidentialité » (liens cliquables)
9. Case facultative, décochée : « J'accepte de recevoir des offres et des nouveautés sur WhatsApp/Email »

La case 9 est séparée de la case 8 parce que l'envoi de messages promotionnels demande un accord distinct, à la fois au regard des lois sur les données personnelles et des règles de WhatsApp Business. Les messages liés au service (abonnement, sécurité, réponses du support) n'en dépendent pas.

Avec Google ou Apple, le nom et l'e-mail sont repris du compte, puis l'écran suivant demande le pays, le téléphone, le WhatsApp et l'acceptation des conditions.

**Vérification** :
- Contrôle anti-robot invisible (Cloudflare Turnstile).
- Code à 6 chiffres envoyé **par e-mail**, valable 10 minutes, renvoi possible après 60 s.
- 5 échecs de connexion → blocage de 15 minutes pour ce compte et cette adresse IP.
- Mot de passe oublié : code par e-mail.

### 7.2 Onboarding de l'agence (Modifiable depuis la console Admin)

Objectif : créer sa première commande moins de 10 minutes après l'inscription.

| Étape | Contenu | Obligatoire |
|---|---|---|
| 1. Votre agence | Nom de l'agence, logo (facultatif), ville principale (liste filtrée par pays, ajout libre possible) | Oui |
| 2. Vos livreurs | Nom et téléphone de chaque livreur, code d'activation généré | Non |
| 3. Vos partenaires | Nom commercial, téléphone, numéro Mobile Money de reversement | Non |
| 4. Première commande | Collage guidé d'un exemple de bon de commande WhatsApp | Non |

Les zones et tarifs ne font **pas** partie de l'onboarding : l'agence les crée quand elle veut, depuis les paramètres. Une liste de tâches reste visible sur le tableau de bord tant que les étapes 2 et 3 ne sont pas faites.

### 7.3 Sessions et appareils (V1)

Dans **Paramètres > Sécurité**, chaque utilisateur voit la liste de ses sessions : type d'appareil, navigateur, ville approximative, date de dernière activité, « cet appareil ». Un bouton **Déconnecter** par session, et **Déconnecter tous les autres appareils**. Cas d'usage : un téléphone volé, déconnecté en deux clics depuis l'ordinateur.

Le propriétaire voit aussi les sessions de ses utilisateurs et des livreurs, et peut les fermer.

### 7.4 Connexion des livreurs (V1)

Ni mot de passe, ni PIN, ni SMS.

1. Dans **Livreurs > Ajouter**, l'agence saisit le nom et le numéro du livreur. Le système affiche un **code de sécurité à 6 chiffres valable 10 minutes** et pouvant etre revoyer si le liveur ne l'a toujours pas utiliser pour se connecter a l'app dédier.
2. L'agence transmet le code au livreur (de vive voix ou par WhatsApp via un bouton partager) et lui partage l'app avec le bouton **Partager l'application** et cette appliation doit pouvoir recevoir des mises a jours en arriere plan sans jamais demander de reinstaller et sans passer par les stores(8.5.1).
3. Dans l'app, le livreur saisit **son numéro et le code**. Le système vérifie que le compte existe, qu'il n'est pas suspendu et que le code est valide.
4. Le compte devient **actif** et le téléphone reste connecté en permanace meme si il redemarre le téléphone et le laisse éteint pandant 30 jours. Il ne redemandera rien tant que l'agence ne ferme pas la session.
5. Code expiré ou nouveau téléphone : l'agence clique **Générer un nouveau code**. L'ancien appareil est déconnecté à la première utilisation du nouveau code.

Protection : 5 codes faux → numéro bloqué 15 minutes. Le code est stocké haché. Un code ne sert qu'une fois.

Statuts d'un livreur côté agence : **En attente d'activation** · **Actif** · **Suspendu** (deux clics : Suspendre → Confirmer ; l'app se déconnecte aussitôt, l'historique reste) · **Supprimé** (le compte disparaît des listes, mais ses livraisons passées restent attribuées à son nom dans les statistiques).

### 7.5 Comptes partenaires (fin du MVP)

- Un partenaire a **un seul compte**, même s'il travaille avec trois agences.
- Chaque agence garde sa propre fiche du partenaire (nom affiché, frais de stockage, notes). Le compte partenaire relie ces fiches.
- Création : l'ajoute comme partenaire avec son téléphone. Si le partenaire ouvre un compte,il le fait normalement et est relié aux agences qui l'ont déjà enregistré (l'agence confirme le rattachement).
- Compte : **e-mail** (pour recevoir les codes), **numéro WhatsApp** (pour être contacté facilement) et **mot de passe** (sécurité). Connexion par e-mail + mot de passe, ou par Google ; avec Google, le numéro WhatsApp est demandé juste après la création du compte. Mot de passe oublié : code par e-mail.
- Le numéro et l'e-mail sont modifiables dans le profil. L'identifiant interne ne change jamais.

### 7.6 Questionnaire d'onboarding obligatoire

Repris de Restio, où il alimente l'analyse des inscriptions.

- Juste après l'étape 1 de l'onboarding (7.2), quelques questions courtes à choix. **Pas de bouton « Passer »** : la réponse est obligatoire, mais une question ne prend que quelques secondes.
- Questions de départ (modifiables depuis la console) :
  1. Combien de livreurs avez-vous aujourd'hui ? (1 à 3 · 4 à 10 · 11 à 20 · plus de 20)
  2. Combien de livraisons faites-vous par jour ? (moins de 20 · 20 à 50 · 50 à 150 · plus de 150)
  3. Comment gérez-vous vos commandes aujourd'hui ? (cahier · WhatsApp seulement · Excel · autre logiciel)
  4. Gardez-vous le stock de vos partenaires ? (oui · non · parfois)
  5. Comment avez-vous connu Koeda ? (bouche-à-oreille · une autre agence · Facebook · TikTok · WhatsApp · Google · autre)
- Les questions sont **versionnées** : modifier une question crée une nouvelle version, et chaque réponse reste attachée à la version à laquelle l'agence a répondu. Les statistiques ne mélangent donc jamais deux formulations.
- Traduction de chaque question dans les langues actives.
- Les agences déjà inscrites ne sont pas sollicitées quand le questionnaire change.
- Les réponses apparaissent dans la fiche de l'agence (console) et dans la page **Retours d'onboarding** (8.17.9).

### 7.7 Mot de passe oublié (agences, utilisateurs, partenaires, administrateurs)

Un seul parcours, sur une seule page qui évolue :

1. **E-mail** : l'utilisateur saisit son adresse. Message neutre : « Si un compte existe, un code vient d'être envoyé. » (on ne révèle pas si l'adresse existe).
2. **Code** : 6 cases, collage du code accepté, boutons **Valider** et **Renvoyer** (actif après 60 s). Code valable 10 minutes, 5 essais.
3. **Nouveau mot de passe** : sur la même page, nouveau mot de passe + confirmation, contrôle qu'ils sont identiques et assez robustes.
4. **Confirmation** : message de réussite, toutes les autres sessions sont fermées, redirection vers la connexion.

### 7.8 Autorisation des notifications (back-office et espace partenaire)

- Une étape **« Activer les notifications »** est proposée à la fin de l'inscription et à l'installation de l'application web sur l'écran d'accueil.
- Tant que les notifications ne sont pas autorisées, un **bandeau cliquable** le rappelle en haut du back-office, avec un bouton « Activer » et une croix pour le fermer (décision du porteur du 23/11, remplace le bandeau permanent).
- Un navigateur ne permet pas d'imposer l'autorisation. Accepter, refuser la demande ou fermer le bandeau avec la croix le masquent de la même façon ; fermer ne vaut pas autorisation.
- Sur iPhone, les notifications web demandent que l'application soit ajoutée à l'écran d'accueil : le bandeau le dit.
- Le son des nouvelles commandes reste la première alerte quand l'onglet est ouvert (8.11).

### 7.9 Demande de suppression du compte

- Le propriétaire n'a **pas de bouton qui efface son compte d'un coup** : une fausse manipulation détruirait l'historique de toute l'agence.
- **Paramètres > Compte > Demander la suppression** ouvre une demande dans le chat de support, avec la procédure expliquée (export préalable des données proposé).
- La suppression elle-même est exécutée par l'administration de la plateforme, avec un délai de 7 jours annulable (8.17.13).

---

## 8. Spécifications fonctionnelles

### 8.1 Paramètres de l'agence

#### 8.1.1 Zones et tarifs : facultatifs, en suggestion (V1)

Une agence peut travailler **sans aucune zone**. Les zones servent seulement à aller plus vite.

- **Paramètres > Zones et tarifs** : l'agence crée « Zone A », « Zone B »… avec un tarif (ex. 1 000 F, 1 500 F) et y ajoute des quartiers en texte libre (« Biyem-Assi », « Mendong », « Jouvence »).
- À la saisie d'une commande, quand le lieu de livraison correspond à un quartier connu (en tolérant les fautes et les variantes : « biyem », « biyemassi »), les **frais sont pré-remplis** avec le tarif de la zone. L'agence peut toujours les changer.
- Si le lieu ne correspond à rien, le champ frais reste vide et l'agence tape le montant. Un bouton discret propose « Ajouter Jouvence à une zone ».
- Les quartiers déjà saisis dans des commandes passées sont proposés en autocomplétion, même sans zone.

V2 : modèles de zones proposés par ville, construits à partir des données anonymisées des agences.

#### 8.1.2 Motifs (V1)

Listes courtes, livrées par défaut, modifiables par l'agence (ajouter, renommer, masquer ; jamais supprimer un motif déjà utilisé).

| Annulation (rien n'est facturé) | Échec (frais facturés) |
|---|---|
| Annulée par le client | Client injoignable |
| Annulée par le partenaire | Adresse introuvable |
| Erreur de saisie | Client a refusé le colis |
| Commande reportée | Client n'avait pas l'argent |
| Autre (texte libre) | Autre (texte libre) |

#### 8.1.3 Réglages généraux (V1)

| Réglage | Valeur par défaut |
|---|---|
| Plage des créneaux de livraison | 7 h – 18 h, modifiable dans les paramètres. **Le système tourne 24 h/24** : les commandes sont reçues, créées et affectées à toute heure (beaucoup arrivent dès 3 h) ; seule la plage proposée pour l'heure de livraison est limitée. |
| Heure d'envoi du relevé du soir | 20 h (modifiable : 19 h, 21 h…) |
| Heure de l'archivage quotidien | 5 h (modifiable depuis la console admin) |
| Alerte « commande en attente depuis » | 30 min |
| Alerte « heure de livraison proche » | 30 min avant |
| Préfixe des numéros de commande | Initiales de l'agence (ex. `MTJ-01254`) |
| Son des nouvelles commandes dans le back-office | Activé |

---

### 8.2 Partenaires (V1)

#### 8.2.1 Fiche partenaire

| Champ | Détail |
|---|---|
| Nom commercial | Obligatoire. C'est **l'identifiant que tout le monde utilise** (pas de code court). En cas d'homonyme dans l'agence, le système demande un complément (« Kanga Shop — Bastos »). |
| Téléphone / WhatsApp | Obligatoire, format vérifié selon le pays |
| **Numéro de reversement** | Numéro Mobile Money sur lequel l'agence envoie l'argent + opérateur (liste selon le pays) + nom du titulaire. Possibilité d'en enregistrer deux. Affiché en gros, avec bouton copier, au moment du reversement. |
| Type | E-commerce, restaurant, boutique, pharmacie, autre (indicatif, sert aux statistiques) |
| **Gestion de stock** | Activée / désactivée. Désactivée par défaut pour un restaurant. Quand elle est désactivée, le produit d'une commande se tape en texte libre. |
| **Frais de stockage** | Montant mensuel libre (ex. , 3000 F, 10 000 F), date de début de facturation (pour offrir le premier mois). Vide = pas de frais. |
| Fréquence de reversement habituelle | Chaque soir / chaque semaine (sert aux rappels, ne bloque rien) |
| Notes internes | Invisibles du partenaire |
| Statut | Actif · Suspendu · Archivé |

Il n'y a **pas de contrat** au sens de règles de calcul : ni seuil, ni commission, ni frais de transfert, ni frais d'échec spécifiques. Les frais sont décidés commande par commande.

#### 8.2.2 Liste et classement des partenaires

La liste est triée par défaut par **nombre de commandes livrées sur 30 jours** (les partenaires qui rapportent le plus en haut). Autres tris : frais générés, taux d'échec, solde à reverser, nom.

Pour chaque partenaire :

| Indicateur | Définition |
|---|---|
| Commandes reçues | Toutes les commandes créées, période choisie |
| Livrées | Statut Livrée |
| **Taux de livraison** | Livrées ÷ (Livrées + Échecs + Annulées après lancement) |
| **Taux d'échec** | Échecs ÷ commandes lancées. Indicateur clé : les échecs sont facturés et révèlent un problème de confirmation chez le partenaire. |
| Taux d'annulation | Annulées ÷ reçues |
| Frais générés | Somme des frais facturés (livrées + échecs + stockage) |
| Solde à reverser | 8.7 |

Les mêmes indicateurs sont visibles par le partenaire dans son espace, s'il l'utilise.

#### 8.2.3 Produits d'un partenaire

Uniquement si la gestion de stock est activée (8.8). Chaque produit **appartient à un partenaire**. Deux partenaires peuvent avoir chacun un « Powerbank » : ce sont deux produits différents, et le partenaire est toujours affiché à côté du nom. Le produit garde le nom que lui donne le partenaire, sans code technique visible.

---

### 8.3 Commandes et pipeline

#### 8.3.1 Les champs d'une commande

Calqués sur le bon de commande réel. Pas plus.

| Champ | Type | Obligatoire | Remarque |
|---|---|---|---|
| Partenaire | Liste avec recherche, triée par activité | Oui | Le choix filtre les produits |
| Produit(s) | Liste des produits du partenaire (stock activé) ou texte libre (stock désactivé) | Oui | Plusieurs lignes possibles liste a choix multiple dans la liste des produits propre au partenaire selectionner |
| Quantité | Nombre entier | Oui | Par défaut 1 avec bouton (-,+) pour gerer les quantités |
| **Montant à collecter** | Nombre, chiffres seulement | Oui (0 accepté si déjà payé) | Le total que le livreur encaisse. La devise est implicite. |
| Téléphone du client | Numéro avec indicatif du pays pré-rempli | Oui |  |
| Lieu de livraison | Texte avec autocomplétion des quartiers connus | Oui | Ex. « Jouvence », « Bonamoussadi, carrefour Kotto » |
| **Frais de livraison** | Nombre | Oui (peut être 0) | Pré-rempli si le lieu correspond à une zone |
| Heure de livraison | Créneau du jour | Non | 8.3.4 |
| Type | Livraison (défaut) · Expédition · Retour | Oui | 8.4 |
| Livreur | Liste des livreurs actifs | Non | Peut être choisi plus tard |


Champs créés automatiquement : numéro de commande, date et heure de création, auteur, origine (saisie, collage, partenaire).

**Contrôles** :
- les montants n'acceptent que des chiffres. « 12. 9 00 FCFA », « 12, 9 00 FCFA » devient 12 900 ; un montant inférieur à 100 ou supérieur à 5 000 000 demande une confirmation ;
- doublon probable (même téléphone + même partenaire + même montant en 24 h) : avertissement avec lien vers l'autre commande ;
- client en liste noire : avertissement avec l'historique ;
- stock disponible insuffisant : la commande est bloquée, avec la quantité disponible affichée.

#### 8.3.2 Créer une commande : trois chemins

**A. Coller le message WhatsApp (chemin principal)**

1. Bouton **+ Nouvelle commande**. La zone « Coller le message » est en haut du formulaire, déjà sélectionnée.
2. Le dispatcher colle le texte reçu. L'analyse est instantanée, dans le navigateur.
3. Les champs se remplissent. Chaque champ reconnu est marqué ✓ ; un champ incertain est surligné en orange ; un champ manquant reste vide et prend le curseur.
4. Il complète ce qui manque (souvent le partenaire, les frais, le livreur) et valide.

Règles d'analyse (V1, par expressions régulières et dictionnaires) :

| Donnée | Ce que l'analyseur reconnaît |
|---|---|
| Étiquettes | « Produit », « Article » ; « Montant », « Montant total », « Prix », « Total » ; « Lieu », « Lieu de livraison », « Quartier », « Adresse » ; « Téléphone », « Tel », « Tél », « Numéro » ; « Heure », « Heure de livraison » ; « Nombre de commande », « Quantité », « Qté ». Insensible à la casse, aux accents, aux espaces autour des deux-points. |
| Montant | Tous les chiffres après l'étiquette, séparateurs ignorés : `13 900`, `13.900`,  `13,900`, `12. 9 00`, `13900F`, `13 900 FCFA`, `13k` (= 13 000) |
| Téléphone | Formats internationaux et locaux du pays de l'agence : `+237 6 58 56 06 86`, `237658560686`, `658560686`, `6 58 56 06 86` |
| Lieu | Texte après l'étiquette, comparé aux quartiers connus pour pré-remplir les frais |
| Heure | `15h`, `15 h`, `15:00`, `à 15h` ; vide si non renseignée |
| Plusieurs commandes | Un nouveau bloc commence à chaque répétition de l'étiquette « Nombre de commande » ou « Produit », ou après une ligne vide double. Chaque bloc donne une fiche ; toutes s'affichent en liste à valider. |
| Partenaire | Si le message contient un nom de partenaire connu, il est pré-sélectionné. Sinon, le dernier partenaire utilisé est proposé fonction du produit selectionner. |
| Produit | Comparé aux produits du partenaire (tolérance aux fautes). Inconnu : proposition « Créer ce produit » ou texte libre si le stock est désactivé. |

Les deux exemples réels fournis par le porteur sont des **cas de test obligatoires** (annexe C).

V1.1 : quand l'analyse par règles échoue (message très désordonné, note vocale transcrite), un modèle de langage propose un pré-remplissage, toujours validé par un humain.

**B. Formulaire manuel** — mêmes champs, saisie au clavier, Entrée pour valider, la fiche suivante s'ouvre avec le même partenaire.

**C. Envoyée par le partenaire** — si le partenaire utilise son espace (8.9), sa commande arrive directement dans le pipeline (8.3.3), **avec un son**.

**Deux boutons de validation** :
- **Créer** → la commande entre dans le pipeline « En attente ».
- **Créer et lancer** (actif seulement si un livreur est choisi) → la commande part tout de suite au livreur. C'est pour les commandes déjà confirmées par téléphone, pour ne pas faire deux clics de plus.

#### 8.3.3 Le pipeline

Le pipeline est **l'écran principal** du back-office. Une commande y reste tant qu'elle n'est pas terminée, **même plusieurs jours**.

```
┌───────────────────────────┬──────────────────────────┬─────────────────────────┐
│ EN ATTENTE (7)            │ EN COURS (12)            │ TERMINÉES AUJOURD'HUI   │
│                           │                          │ Livrées 31 · Échecs 3   │
│ ▸ À affecter (4)          │ Par livreur ou par heure │ Annulées 2              │
│ ▸ Prêtes à lancer (3)     │                          │                         │
└───────────────────────────┴──────────────────────────┴─────────────────────────┘
```

| Colonne | Contient | Bouton principal de la carte |
|---|---|---|
| **En attente › À affecter** | Commandes sans livreur. Les commandes envoyées par un partenaire arrivent ici avec un son et un badge « Partenaire ». | **Affecter un livreur** |
| **En attente › Prêtes à lancer** | Commandes avec un livreur, pas encore lancées (en cours de confirmation, ou heure de livraison plus tard) | **Lancer** |
| **En cours** | Commandes lancées : le livreur les a reçues sur son téléphone | aucun (les actions sont dans le menu ⋯) |
| **Terminées aujourd'hui** | Livrées, échecs, annulées depuis le dernier archivage | aucun |

**Une seule action principale par carte**, et un menu **⋯** pour le reste :

| Où | Actions du menu ⋯ |
|---|---|
| En attente | Modifier · Changer de livreur · Annuler (motif d'annulation, **rien n'est facturé**) · Copier le texte de la commande · Historique |
| En cours | Réaffecter à un autre livreur · Marquer livrée · Marquer échec (motif + texte) · Annuler (motif) · Modifier · Historique |
| Terminées | Corriger le statut (tracé, droit dédié) · Historique |

**Affecter un livreur** ouvre une petite liste : nom du livreur, ses quartiers habituels (calculés sur 30 jours), nombre de commandes en cours, point vert s'il a ouvert l'app dans les 30 dernières minutes. Pas de suggestion automatique en V1.

**Lancer** envoie la commande au livreur **en temps réel** (notification sonore) et la fait passer dans « En cours ». C'est le geste qui veut dire « confirmé avec le client, on y va ». Lancement groupé possible : sélectionner plusieurs cartes du même livreur → Lancer.

**Ordre d'affichage dans « En attente »** : les plus récentes en haut (c'est là que tombent les nouvelles commandes, avec le son). Deux exceptions remontent tout en haut, dans un bandeau rouge :
- les commandes dont l'heure de livraison est dépassée ou à moins de 60 minutes ;
- les commandes en attente depuis plus de 24 heures.

Un tri « plus anciennes d'abord » est proposé en un clic.

**Carte de commande** (compacte, lisible en un coup d'œil) :

```
┌──────────────────────────────────────────┐
│ Kanga Shop                  ⏱ 42 min   ⋯ │
│ Powerbank × 1                            │
│ Jouvence · 6 58 56 06 86                 │
│ 13 900 F   frais 1 000 F    🕒 15 h      │
│ [ Affecter un livreur ]                  │
└──────────────────────────────────────────┘
```

- **Minuteur d'attente** : temps écoulé depuis la création, en minutes puis en heures (« 42 min », « 3 h », « 2 j »). Gris, puis orange après le seuil d'alerte (30 min par défaut).
- **Heure de livraison** : neutre ; orange à 60 minutes de l'heure ; **rouge** quand l'heure est atteinte ou dépassée.
- Badge « Expédition », « Retour » ou « Partenaire » si besoin.
- Clic sur la carte : panneau latéral avec le détail et l'historique horodaté.

Sur mobile, les colonnes deviennent des onglets avec compteurs.

V1.1 : glisser-déposer d'une carte d'une colonne à l'autre.

#### 8.3.4 Heure de livraison (V1)

- Facultative. Une commande vaut **pour le jour même** : on ne programme pas de commande pour le lendemain (on la saisira le lendemain).
- Le sélecteur ne propose que des **heures pleines restantes** dans la plage de l'agence (7 h – 18 h par défaut) :
  - à 7 h 20 : 8 h, 9 h … 18 h ;
  - à 13 h 05 : 14 h, 15 h, 16 h, 17 h, 18 h ;
  - à 17 h 10 : 18 h ;
  - après 18 h : le champ est grisé (« plus de créneau aujourd'hui »).
- L'heure n'empêche rien : c'est un repère pour le dispatcher, qui lance quand il juge le moment venu. Le minuteur passe au rouge à l'heure dite.

#### 8.3.5 Les statuts

```
                       ┌──────────────► ANNULÉE  (rien facturé)
                       │
EN ATTENTE ──(Lancer)──► EN COURS ──┬──► LIVRÉE  (frais facturés)
 · À affecter                        ├──► ÉCHEC   (frais facturés)
 · Prêtes à lancer                   └──► ANNULÉE (rien facturé)
                                          │
                     case « Reporter » ───┘ (simple trace, voir 8.3.6)
```

| Statut | Qui le donne | Effet financier |
|---|---|---|
| En attente | Création | Aucun |
| En cours | Agence (Lancer) | Le montant entre dans la caisse attendue du livreur à la livraison |
| **Livrée** | Livreur (ou agence) | Montant collecté dû par le livreur ; frais facturés au partenaire |
| **Échec** | Livreur (ou agence) | **Frais facturés au partenaire** ; rien à collecter ; colis à rendre au dépôt |
| **Annulée** | Agence (avant ou après lancement) ou livreur | Rien de facturé ; colis à rendre au dépôt s'il était parti |

Chaque changement est enregistré (ancien statut, nouveau, auteur, heure, appareil, motif, texte). Une commande n'est **jamais supprimée** : on l'annule.

#### 8.3.6 Commandes reportées

Le report n'est pas un statut en plus : c'est une **case à cocher** au moment d'un échec ou d'une annulation.

- Case **Reporter** décochée par défaut. Cochée, elle ouvre juste en dessous du motif un champ texte court : « Le client propose : … » (ex. « demain matin », « samedi après 14 h »).
- La commande se termine normalement (échec : frais facturés ; annulation : rien). Le report est **une simple trace** : badge « Reportée » sur la commande terminée, texte du client visible dans le détail et dans le relevé.
- Le jour venu, l'agence **ressaisit** la commande, comme aujourd'hui. Pour aller plus vite, le menu ⋯ d'une commande reportée propose **Dupliquer** : une nouvelle commande pré-remplie arrive dans « En attente ».
- Une liste « Reportées récemment » (7 derniers jours) dans le pipeline évite qu'un report soit oublié.

#### 8.3.7 Recherche et filtres (V1)

- Recherche instantanée : numéro de commande, téléphone (même partiel), partenaire, produit, lieu, livreur.
- Filtres : statut, date, partenaire, produit, livreur, type (livraison / expédition / retour).
- Le partenaire est toujours affiché à côté du produit, pour distinguer deux « Powerbank » de partenaires différents.

#### 8.3.8 Rappels (V1)

Sur une commande en attente : « Me rappeler dans 30 min / 1 h / à telle heure ». À l'échéance : alerte sonore dans le back-office, et notification du navigateur si l'onglet est en arrière-plan.

---

### 8.4 Expéditions et retours (V1)

#### 8.4.1 Expédition vers une autre ville

Pour un client hors de la ville de l'agence, le colis est déposé dans une agence de voyage. **L'agence de livraison ne collecte rien** : le client a réglé le partenaire par ailleurs.

- Type **Expédition**. **Montant à collecter = 0**, bloqué par défaut.
- Les détails tiennent dans la **note** (texte libre) : nom du client, ville de destination, agence de voyage, numéro du client, éventuellement numéro de bordereau. Aucun champ structuré de plus en V1.
- **Frais** : l'agence saisit le total facturé au partenaire (ex. 1 000 F de course jusqu'à l'agence de voyage + 2 000 F d'expédition = 3 000 F). Un détail facultatif « dont frais payés à l'agence de voyage » permet de calculer la vraie marge : cette part est une dépense de l'agence, pas un revenu.
- Le livreur reçoit la course comme une autre, avec la note. **Livrée** = colis remis à l'agence de voyage.
- **Les frais deviennent une créance sur le partenaire** : comme rien n'est collecté, la ligne pèse −3 000 F dans son solde. L'agence la récupère de trois façons, à son choix (8.7.4) : déduction sur un prochain reversement, paiement direct du partenaire, ou attente.

#### 8.4.2 Retours

Un retour est une **livraison à part entière** : aller chercher un colis chez un client, ou rapporter des articles au partenaire.

- Type **Retour**, montant à collecter 0 par défaut, frais saisis par l'agence (facturés comme une livraison).
- Si le partenaire a la gestion de stock, un retour vers le dépôt réintègre les articles (8.8).
- Bouton **Créer un retour** dans le menu ⋯ d'une commande en échec : la fiche est pré-remplie.

---

### 8.5 Application livreur (V1)

#### 8.5.1 Installation et partage

- **Android** : **APK seul**, téléchargeable depuis une page du **site public** (`/livreur`) : bouton « Télécharger l'application Android ». Le fichier APK est hébergé dans notre stockage (Neon Object Storage). Pas de Google Play pour l'instant (décision du 20/11) ; la page de téléchargement explique en images comment autoriser l'installation.
- **iOS** : distribution par l'App Store (compte développeur Apple requis) [À VÉRIFIER : coût du compte, délai de validation Apple].
- Dans le back-office, **Livreurs > Partager l'application** : sur téléphone, ouvre le menu de partage du système (WhatsApp, e-mail…) ; sur ordinateur, copie le lien. Le message pré-rempli contient le lien et la marche à suivre.

**Mises à jour sans réinstallation (mécanisme maison, sans service externe)**

- Au démarrage, l'app demande à l'API s'il existe une nouvelle version de sa couche web (interface et logique). Si oui, elle télécharge **uniquement les fichiers modifiés**, listés dans un manifeste **signé** par notre clé privée.
- L'app vérifie la signature avec la **clé publique embarquée** dans l'application, puis l'empreinte de chaque fichier. Un fichier altéré ou une signature invalide : la mise à jour est rejetée et journalisée.
- La nouvelle version s'applique au prochain démarrage, ou tout de suite quand aucune livraison n'est en cours de saisie. Si elle ne démarre pas correctement, l'app revient seule à la version précédente.
- Aucune limite au nombre de mises à jour, aucun service tiers, aucun coût. Publication et retour arrière depuis la console (8.17.11 bis).
- **Limite physique** : un changement de la partie native (nouvelle permission, nouveau plugin, nouveau son de notification) exige une nouvelle version de l'application. Pour que ce cas reste exceptionnel, la première version embarque d'emblée tous les plugins natifs et le son définitif. Sur iOS, les mises à jour de la couche web doivent rester dans les règles de l'App Store [À VÉRIFIER].
- Le mécanisme est prototypé et validé en phase 0 (14.1).

#### 8.5.2 Ce qu'est l'app, et ce qu'elle n'est pas

C'est un **outil de travail rattaché à l'agence**, pas un service où le livreur choisit quand travailler. Il n'y a ni bouton « en service / hors service », ni « je termine ma journée », ni profil à modifier. L'app reçoit les commandes, permet de les clôturer, et montre au livreur son activité.

#### 8.5.3 Réception d'une commande

Quand l'agence clique **Lancer** :

1. Le téléphone joue un **son distinctif** et vibre, même app fermée et écran éteint.
2. La notification affiche : partenaire, lieu, montant à collecter.
3. La commande apparaît en haut de « À livrer ».

Si l'agence **réaffecte** la commande, elle disparaît de l'app du premier livreur avec une notification « Commande retirée ».

#### 8.5.4 Écran principal

```
┌─────────────────────────────────┐
│ MTJ Livraison          Paul     │
│                                 │
│ Aujourd'hui                     │
│ 9 livrées · 1 échec · 0 annulée │
│ À remettre : 128 400 F          │
├─────────────────────────────────┤
│ [ À LIVRER (4) ] [ TERMINÉES ]  │
├─────────────────────────────────┤
│ Kanga Shop          🕒 15 h     │
│ Powerbank × 1                   │
│ Jouvence                        │
│ 13 900 F                        │
├─────────────────────────────────┤
│ Skine               ⏱ 1 h 10    │
│ Écouteurs × 2                   │
│ Bonamoussadi                    │
│ 12 900 F                        │
└─────────────────────────────────┘
│ Accueil │ Mon activité │        │
```

- « À livrer » : commandes en cours, celles qui ont une heure de livraison proche en premier, puis par ordre de lancement.
- Le livreur voit le **montant à collecter**, jamais les frais de livraison.
- Bandeau discret en cas de réseau absent : « Hors ligne — 2 actions seront envoyées dès le retour du réseau ».

#### 8.5.5 Fiche d'une commande

Partenaire · produit(s) et quantités · **montant à collecter** (en très gros) · lieu de livraison · heure souhaitée · note · type (badge Expédition / Retour).

Boutons de contact : **Appeler** · **WhatsApp** (conversation ouverte avec un message pré-rempli : « Bonjour, je suis le livreur de MTJ Livraison pour votre commande Kanga Shop. ») · **Appeler l'agence**.

Trois boutons d'issue, en bas, larges :

| Bouton | Ce qui s'ouvre | Obligatoire |
|---|---|---|
| **Livrée** | Confirmation « 13 900 F encaissés ? » → Oui. Lien discret « Le montant est différent » (saisie + motif). | Confirmation |
| **Annulée** | Liste des motifs d'annulation (ou texte libre) · case **Reporter** | Un motif |
| **Échec** | **Texte libre obligatoire**, champ de plusieurs lignes (« Expliquez ce qui s'est passé »), 10 caractères minimum · liste de motifs en raccourci au-dessus · case **Reporter** | Le texte |

Cocher **Reporter** fait apparaître sous le motif un champ texte simple : « Date ou moment proposé par le client ».

#### 8.5.6 Mon activité

Pas de décoration : uniquement ce qui sert au livreur et à l'agence.

- **Ma fiche du jour** : commandes reçues, livrées, échecs, annulées ; **montant à remettre** (somme des montants collectés sur les livraisons du jour) ; déjà remis (versements enregistrés par la caisse) ; reste à remettre ; **colis à rendre** (articles des échecs et annulations après lancement).
- **Mes chiffres** : livrées cette semaine, ce mois-ci ; taux de livraison ; comparaison avec la semaine précédente.
- **Mes zones** : les quartiers où il livre le plus souvent (calculés automatiquement à partir des lieux de livraison).
- **Historique** : tableau des commandes des 30 derniers jours (date, partenaire, lieu, montant, issue).

#### 8.5.7 Hors ligne et temps réel

- Toutes les commandes en cours et les 30 derniers jours d'historique sont gardés dans une **base SQLite** sur le téléphone.
- Chaque action (livrée, échec, annulée) est enregistrée sur le téléphone avec l'heure réelle, puis envoyée **dès que le réseau revient**, automatiquement. L'agence, et le partenaire s'il a un espace, voient le changement en temps réel à ce moment-là.
- Chaque action a un identifiant unique : envoyée deux fois, elle n'est appliquée qu'une fois.
- Conflit (commande réaffectée pendant que le livreur était hors ligne et qu'il l'a livrée) : la livraison déclarée avec encaissement l'emporte toujours, et l'agence reçoit une alerte à trancher.

#### 8.5.8 Exigences de l'app

- **Premium, ultra légère et extrêmement rapide**, sans renoncer à aucune fonction : interface soignée, animations courtes, pas de carte, pas d'image lourde, pas de bibliothèque superflue.
- Fonctionne d'Android 8 à Android 17, et sur iOS de la version minimale acceptée par Capacitor 8 [À VÉRIFIER] à iOS 27 ; conçue pour les écrans récents, testée sur des téléphones de 2 Go de RAM.
- Objectifs : **démarrage 0,1 s** (affichage immédiat des données gardées sur le téléphone), **application < 10 Mo**, **données < 10 Mo par jour**. Mesurés sur de vrais téléphones d'entrée de gamme.
- Doit **recevoir les commandes à toute heure** sans rester ouverte : c'est la notification push qui réveille l'app, pas un service qui tourne en permanence (qui viderait la batterie et serait tué par le système).

---

### 8.6 Caisse des livreurs (V1)

Le livreur rapporte l'argent au bureau, en une ou plusieurs fois. La caisse sert à savoir, à tout moment, qui doit combien.

**Fiche de caisse d'un livreur** (Caisse > Livreurs > Paul) :

```
Paul — jeudi 14 novembre
──────────────────────────────────────
Commandes reçues               14
Livrées                        11
Échecs                          2
Annulées                        1

Montant collecté          148 400 F
Déjà remis                 50 000 F
──────────────────────────────────────
Reste à remettre           98 400 F

Colis à rendre : 3 articles  [voir]
```

- **Enregistrer un versement** : le caissier saisit le montant reçu. Plusieurs versements par jour possibles. Chaque versement produit un reçu dans l'app du livreur.
- **Écart** : si le livreur remet moins que dû au moment de solder sa journée, le caissier enregistre l'écart avec un motif. Le propriétaire décide : à récupérer plus tard (le reste dû est reporté au lendemain) ou passé en perte.
- **Colis rendus** : le caissier (ou le gestionnaire de stock) coche les articles réellement rapportés. Un article non rendu reste « chez le livreur » et apparaît en alerte.
- Pas de plafond de cash, pas de clôture obligatoire : un livreur peut transporter un produit à 1 000 000 F. Le système suit, il ne bloque pas.

**Vue « Caisse du jour »** : tous les livreurs sur une ligne chacun (collecté, remis, reste, colis à rendre), total en bas.

Les écritures d'argent ne se modifient jamais : une erreur se corrige par une écriture inverse, visible dans l'historique (11.7).

---

### 8.7 Relevés et reversements aux partenaires (V1)

#### 8.7.1 Ce que l'agence doit au partenaire

```
Net d'une commande livrée   = montant collecté − frais de livraison
Net d'un échec              = − frais de livraison
Net d'une annulation        = 0
Net d'un retour             = − frais du retour
Stockage                    = − frais mensuels (une fois par mois, à la date anniversaire)
Solde à reverser            = Σ nets − reversements déjà faits + paiements reçus du partenaire
```

Le solde peut être **négatif** (expéditions, échecs, stockage) : c'est une créance de l'agence sur le partenaire (8.7.4).

#### 8.7.2 Le relevé du soir

Le relevé est **calculé à la demande** et **généré dans le navigateur** quand l'utilisateur l'ouvre : aucune tâche serveur ne le prépare, aucun fichier n'est stocké. À l'heure choisie (20 h par défaut), le back-office affiche simplement un rappel « Relevés du jour à envoyer » avec la liste des partenaires actifs dans la journée. Format, celui que les agences envoient déjà :

```
KANGA SHOP — Relevé du jeudi 14 novembre 2026
MTJ Livraison

Commandes reçues     12   Livrées  9   Échecs  2   Annulées  1

N°         Produit          Lieu           Collecté   Frais    Net
MTJ-1254   Powerbank × 1    Jouvence        13 900    1 000   12 900
MTJ-1255   Powerbank × 1    Bonamoussadi    12 900    1 500   11 400
...
MTJ-1262   Écouteurs × 1    Odza (échec)         0    1 000   -1 000

Total collecté                                      148 000
Frais de livraison                                   12 500
Net du jour                                         135 500
Solde des jours précédents                                0
À REVERSER                                          135 500
Numéro de reversement : Orange Money 6XX XX XX 12 (Kanga)

Généré avec Koeda — [lien]
```

- Bouton **Partager sur WhatsApp** : ouvre WhatsApp sur la conversation du partenaire avec le résumé texte du relevé ; sur téléphone, le PDF peut être joint directement par le menu de partage du système.
- **PDF** avec le logo de l'agence, généré dans le navigateur au clic, jamais stocké. Mention « Généré avec Koeda » et lien vers le site public (`PUBLIC_SITE_URL`).
- Le relevé reste consultable dans la fiche du partenaire, numéroté : seuls son numéro, sa date et ses totaux sont enregistrés ; le document est régénéré à l'identique à partir de ces données.

V1.1 : envoi automatique par WhatsApp à l'heure choisie.

#### 8.7.3 Enregistrer un reversement

Comme aujourd'hui, l'agence paie **à la main** depuis son téléphone, puis l'enregistre :

1. **Reversements > À faire** : partenaires avec un solde positif, le plus ancien en haut, numéro de reversement affiché avec bouton copier.
2. **Marquer comme reversé** : montant (pré-rempli avec le solde, modifiable pour un paiement partiel), moyen (Orange Money, MTN, espèces…), référence de transaction facultative, capture d'écran facultative.
3. Le solde se met à jour. Un **reçu de reversement** (PDF) peut être généré dans le navigateur et partagé sur WhatsApp.

#### 8.7.4 Solde négatif : ce que le partenaire doit à l'agence

Le solde d'un partenaire devient négatif quand ses frais (expéditions, échecs, stockage, retours) dépassent ce que l'agence a collecté pour lui. C'est une **créance** de l'agence.

- Le solde négatif est affiché en rouge sur la fiche du partenaire, dans le relevé du soir (« Vous devez 4 000 F à MTJ Livraison ») et dans la liste « Partenaires débiteurs » de l'écran Reversements.
- **Déduction automatique** : tant que le solde est négatif, les montants collectés pour ce partenaire le remboursent d'abord ; le reversement suivant ne porte que sur le reste.
- **Paiement du partenaire** : bouton **Enregistrer un paiement reçu** (montant, moyen, référence facultative). Reçu PDF partageable.
- **Attente** : rien à faire, le solde reste reporté. Rappel facultatif dans le relevé du soir.

#### 8.7.5 Contestations

Le partenaire (via son espace ou par WhatsApp à l'agence) conteste une ligne : « cette commande a été livrée, pas annulée ». L'agence ouvre une **contestation** sur la commande, la traite avec l'historique complet des statuts sous les yeux, et la clôt avec une réponse et, si besoin, une correction tracée.

---

### 8.8 Stock des partenaires (V1)

Activé partenaire par partenaire.

#### 8.8.1 Produits

- Nom (celui du partenaire), variante facultative (couleur, taille), prix habituel (pré-rempli dans « montant à collecter » quand la quantité est 1), photo facultative, seuil d'alerte.
- Toujours affiché avec le nom du partenaire. Aucun code technique visible.
- **Étiquette imprimable** facultative : nom du partenaire en gros + nom du produit + QR code (pour V1.1). Elle évite de confondre sur l'étagère deux produits identiques de partenaires différents.

#### 8.8.2 Quantités

| Quantité | Définition |
|---|---|
| En dépôt | Sur l'étagère |
| Chez les livreurs | Sortie avec une commande lancée, pas encore livrée ni rendue |
| **Disponible** | En dépôt − quantités des commandes en attente |
| Livrée (période) | Sortie définitivement |

#### 8.8.3 Mouvements

Les quantités ne se tapent jamais directement : elles découlent des mouvements.

| Mouvement | Déclencheur | Effet |
|---|---|---|
| Réception | Le partenaire dépose de la marchandise | En dépôt + |
| Sortie | Commande **lancée** | En dépôt −, chez le livreur + |
| Livraison | Commande **livrée** | Chez le livreur − |
| Rendu | Article coché « rendu » après un échec ou une annulation | Chez le livreur −, en dépôt + |
| Retour client | Commande de type Retour livrée vers le dépôt | En dépôt + |
| Restitution | Le partenaire reprend sa marchandise | En dépôt − |
| Perte / casse | Constat avec motif | − |
| Ajustement | Écart d'inventaire | ± |

**Bon de réception** à chaque dépôt (PDF, partageable sur WhatsApp au partenaire) : la base de toute discussion ultérieure.

#### 8.8.4 Vérification au retour du livreur

C'est la contrepartie de l'absence de preuve de livraison : quand le livreur rentre, la fiche de caisse liste les articles qui doivent revenir (échecs, annulations). Ce qui est déclaré « livré » doit avoir quitté l'étagère, et ce qui est déclaré « non livré » doit y revenir. Un écart se voit tout de suite.

#### 8.8.5 Inventaire sans tout recompter

- **Inventaire du jour** : une courte liste de produits à recompter, proposée automatiquement (ceux qui ont bougé ou eu un écart). Quelques minutes par jour suffisent.
- **Inventaire d'un partenaire** : tous ses produits, par exemple à sa demande.
- Le système affiche l'écart et demande un motif.

---

### 8.9 Espace partenaire ( fin du MVP)

Dans tout ce document, **partenaire** et **e-commerçant** désignent la même entité : le client de l'agence de livraison (e-commerçant, restaurant, boutique…).

Le cœur du produit est l'agence, qui paie l'abonnement. L'espace partenaire est un **plus**, jamais une obligation : une agence fonctionne entièrement sans que ses partenaires se connectent. Il est développé **après le cœur agence, à la fin du MVP**.

Contenu : un espace web très simple (installable sur l'écran d'accueil), en **trois écrans** :

1. **Mes commandes** : en cours, terminées aujourd'hui, avec le statut en temps réel et le motif des échecs. Bouton **Nouvelle commande** : les mêmes champs que le bon WhatsApp (produit, quantité, montant à collecter, téléphone, lieu, heure). La commande arrive dans le pipeline de l'agence, « À affecter », avec un son.
2. **Mon argent** : relevé du jour en direct, relevés passés, reversements reçus, solde.
3. **Mon stock et mes chiffres** : stock disponible par produit, bons de réception, taux de livraison, taux d'échec, taux d'annulation.

Un partenaire qui travaille avec plusieurs agences choisit l'agence en haut de l'écran.

Le partenaire ne voit pas les frais d'une commande avant qu'elle soit terminée (livrée ou échec) : décision du 20/11, à revoir après le pilote si les agences le demandent.

---

### 8.10 Tableau de bord, statistiques et rapports (V1)

#### 8.10.1 Tableau de bord du jour

- **Pipeline** : en attente (dont en retard), en cours, livrées, échecs, annulées.
- **Argent** : montant collecté aujourd'hui · remis par les livreurs · reste chez les livreurs · à reverser aux partenaires.
- **Revenus du jour** : frais de livraison facturés (livrées + échecs) · dont frais versés aux agences de voyage · **marge du jour**.
- **Livreurs** : une ligne par livreur (en cours, livrées, échecs, reste à remettre).
- **Stock** : produits sous le seuil, articles chez les livreurs depuis plus de 48 h.
- Chaque chiffre est comparé au même jour de la semaine précédente.

#### 8.10.2 Statistiques (conservées pour toujours)

Les chiffres sont gardés **depuis la création du compte**, même après effacement du détail des commandes (8.13) :

- par jour, semaine, mois, année : commandes reçues, livrées, échecs, annulées, taux ;
- par partenaire : les indicateurs de 8.2.2 ;
- par livreur : commandes, taux de livraison, taux d'échec ;
- par lieu de livraison : volume et taux d'échec (les quartiers qui posent problème) ;
- argent : collecté, frais facturés, frais d'expédition versés, reversé, écarts.

Filtres par période, export CSV et PDF.

---

### 8.11 Notifications (V1)

| Événement | Destinataire | Canal |
|---|---|---|
| Commande lancée | Livreur | Push avec son distinctif (Style Shopify) |
| Commande retirée ou modifiée | Livreur | Push |
| Commande envoyée par un partenaire | Back-office | Son + badge + notification navigateur si onglet caché |
| Commande en attente depuis plus de 30 min, heure de livraison atteinte | Back-office | Bandeau rouge + son |
| Livrée / échec / annulée | Back-office (et partenaire s'il a un espace) | Temps réel |
| Rappel arrivé à échéance | Utilisateur | Son + notification navigateur |
| Écart de caisse, colis non rendu | Propriétaire, caissier | Interne |
| Heure du relevé du soir atteinte | Caissier, propriétaire | Rappel dans le back-office (calculé dans le navigateur) |
| Réponse du support | Utilisateur | Interne + WhatsApp |
| Abonnement : échéance, paiement reçu, échec | Propriétaire | Interne + e-mail + WhatsApp |

Le son du back-office demande une première interaction (règle des navigateurs) : un bouton « Activer les sons » s'affiche à l'ouverture si besoin.

#### 8.11.1 Centre de notifications

- Une **cloche** dans la barre du haut, avec le nombre de notifications non lues.
- Chaque notification **mène à la section concernée** : la commande, la fiche de caisse du livreur, le relevé, la page Abonnement, la conversation de support.
- **Balayer** une notification (geste vers la gauche sur mobile, croix au survol sur ordinateur) la supprime.
- **Corbeille rouge** : supprime toutes les notifications, après confirmation.
- Les annonces de la plateforme (centre d'alertes, 8.17.8) y sont rangées après fermeture de leur pop-up.
- Les textes sont **traduits à l'affichage** : une notification créée en français s'affiche en anglais si l'utilisateur change de langue.
- Notifications push du back-office par **Web Push** (clés VAPID dans les variables d'environnement), en plus du son dans l'onglet ouvert.
- Les notifications de plus de 30 jours sont effacées automatiquement.
- **Création d'une commande** (décision du 28/11/2026) : la personne qui crée voit un message de confirmation ; les autres membres qui voient les commandes reçoivent la notification (cloche, son, Web Push) ; le livreur à qui elle est lancée la reçoit dans son application, avec son et message, même si c'est sa première commande de la journée.


---

### 8.12 Journal d'activité (V1)

Toute action sensible est enregistrée et ne peut être ni modifiée ni supprimée, même par le propriétaire : création, modification, annulation, affectation, lancement, changement de statut, modification d'un montant ou de frais, versement d'un livreur, écart, reversement, mouvement de stock, changement de permissions, connexion, fermeture de session.

```
14/11 09:14  Jean        Commande MTJ-1254 créée (collage WhatsApp)
14/11 09:16  Jean        Affectée à Paul
14/11 09:40  Jean        Lancée
14/11 11:15  Paul        Livrée — 13 900 F (hors ligne, reçue à 11:21)
14/11 18:43  Sandra      Versement de Paul : 98 400 F
```

---

### 8.13 Archivage et conservation (V1)

Version **simple**, sans tâche inutile.

**Archivage quotidien (5 h, heure locale de l'agence)** : ce n'est pas une tâche serveur, c'est un **filtre**. Le pipeline n'affiche que les commandes terminées depuis le dernier 5 h local ; les commandes **Livrées, Échecs et Annulées** plus anciennes apparaissent dans les **archives**. Les commandes encore « En attente » ou « En cours » **restent dans le pipeline**, quel que soit leur âge (minuteur rouge après 24 h).

**Archives** : Paramètres > Archives. Liste groupée par date, recherche, filtres (date, partenaire, produit, livreur, statut). Consultation et export (export généré dans le navigateur).

**Après 90 jours**, une seule tâche de nuit **supprime automatiquement tout ce qui n'est ni financier ni critique** : téléphone et nom du client, lieu, notes, texte des motifs, historique détaillé des statuts, rappels, notifications, pièces devenues inutiles. On ne garde que **le strict nécessaire** :

- les statistiques agrégées (8.10.2) ;
- les lignes d'argent : numéro de commande, date, partenaire, livreur, produit, quantité, montant collecté, frais, statut. Elles sont nécessaires aux relevés, aux reversements et à la comptabilité [À VÉRIFIER : durée de conservation comptable exigée par l'OHADA, généralement 10 ans pour les pièces justificatives] ;
- le journal d'activité des opérations sensibles (8.12), sans données personnelles.

Cette règle concilie trois objectifs : un pipeline toujours léger, une base qui ne grossit pas indéfiniment, et des chiffres complets depuis le premier jour.

---

### 8.14 Support intégré (V1)

Version **simple** pour le lancement : un chat et une FAQ. L'objectif est d'attaquer vite le marché, de recueillir les retours et d'améliorer ensuite.

Un bouton **Support** toujours visible ouvre un panneau de chat. Il est aussi offert aux **partenaires** (espace partenaire) et aux **livreurs** (app, Réglages › Support Koeda) : chacun a sa propre conversation avec l'équipe Koeda, rattachée à l'agence, et la console indique qui écrit (décision du 29/11/2026).

**Côté agence**
- Zone de saisie avec envoi de **texte, images, PDF et captures d'écran** (10 Mo maximum par fichier).
- Pendant la frappe, des **questions fréquentes** correspondantes s'affichent ; un clic montre la réponse.
- Les réponses sont données **par l'équipe Koeda depuis la console**.
- Historique des conversations, statut (ouverte, en attente de réponse, résolue).
- Notification interne et WhatsApp quand l'équipe répond.

**Côté console admin**
- Boîte de réception de toutes les conversations, avec le nom de l'agence, son abonnement, son activité récente.
- Réponse avec texte et fichiers ; réponses enregistrées réutilisables.
- **Éditeur de FAQ** : questions, réponses, catégories, langue (fr/en), ordre ; publication immédiate sans redéploiement.
- Repérage des questions fréquentes sans réponse pour enrichir la FAQ.

**Plus tard** (après les premiers retours) : un assistant automatique répondant à partir de la FAQ et de la documentation seulement, jamais à partir des données de commandes de l'agence.

---

### 8.15 Abonnement et paiement via KPay (V1)

#### 8.15.1 Formules (hypothèse à tester)


# Grille d'abonnements — Koeda

| Critères | **Essentiel** | **Pro** (Recommendé)| **Business** |
| :--- | :--- | :--- | :--- |
| **Profil d'agence** | Gérant seul avec sa petite flotte | Agence structurée avec personnel dédié | Agence multi-villes / gros volume |
| **Prix mensuel (Cameroun)** | **9 900 FCFA** / mois | **19 900 FCFA** / mois | **39 900 FCFA** / mois |
| **Commandes / jour** | **Illimitées** | **Illimitées** | **Illimitées** |
| **Livreurs actifs** | **Jusqu'à 3 livreurs** | **Jusqu'à 12 livreurs** | **Illimités** |
| **Utilisateurs back-office** | **1** (Propriétaire uniquement) | **Jusqu'à 5** (Permissions à la carte) | **Illimités** (Permissions à la carte) |
| **Partenaires & Stock** | **Illimités** | **Illimités** | **Illimités** |
| **Expéditions & Retours** | **Inclus** | **Inclus** | **Inclus** |
| **Caisse & Relevés PDF** | **Inclus** | **Inclus** | **Inclus** |
| **Espace Partenaire (Web)** | Jusqu'à 3 partenaires connectés | **Illimité** | **Illimité** |
| **Personnalisation** | Logo de l'agence sur les PDF | Logo de l'agence sur les PDF | Logo de l'agence sur les PDF + **rapports personnalisés** |
| **Antennes / Multi-villes** | 1 ville | 1 ville | **Multi-villes** (caisses et stocks séparés par ville) |
| **Support & Assistance** | Chat intégré + FAQ | Chat prioritaire + WhatsApp | Gestionnaire dédié + onboarding équipe |
Listes des ensembles des autres fonctionalitées que chaque abonnement ont en  commun tous inclus dans l'app| -|-|-|  


**Pas de marque blanche (décision du 20/11)** : l'app livreur, l'espace partenaire et la console portent toujours le logo Koeda ; le nom de l'agence n'apparaît qu'en texte. Le logo de l'agence figure seulement sur ses documents (relevés, reçus, bons).

**Mention « Généré avec Koeda » toujours affichée, dans toutes les formules** sur les documents, rapports et exports, avec un lien vers le site public lu dans `PUBLIC_SITE_URL` (le lien peut changer).
Le nombre de commandes n'est **pas limité** : c'est le nombre de livreurs qui reflète la taille de l'agence, et il est simple à comprendre. Les prix sont définis **par pays et dans la devise du pays** (table de configuration) pour tenir compte des écarts de pouvoir d'achat.

Essai gratuit de **14 jours** sans moyen de paiement. Remise pour un paiement de 12 mois (-20%).

#### 8.15.2 Paiement

- **Abonnement > Payer** ouvre le paiement avec les moyens disponibles dans le pays de l'agence (Orange Money, MTN MoMo, Moov, Wave, Airtel, carte bancaire…).
- La confirmation arrive par **webhook** signé ; l'abonnement est prolongé automatiquement et une facture PDF est émise.
- Le paiement Mobile Money n'est pas prélevé automatiquement chaque mois : l'agence paie à chaque échéance, avec des rappels.
- **Aucun paiement manuel.** Si KPay ne couvre pas les moyens locaux d'un pays : paiement par carte bancaire **via KPay**, facturé **en USD** ; le prix reste affiché en devise locale à titre indicatif.
[Kpay.site
](https://kpay.site/)

#### 8.15.3 Échéance et impayé

Rappels à J-7, J0 ( a partir de J0 afficher un bandau d'alerte abonnment expire/période d'esssais terminer, avec un CTA pour s'abonner/renouveller ), J+3 (interne, e-mail, WhatsApp). À J+7 : **Bloquage des interfaces** (on floute et bloque toutes les interfaces  plus aucune action n'est possible). On affiche un appel a l'action (vous avez profité de l'intégralité de votre de forfait et expiré votre période de grace) pour s'abonner/renouveller (redirection vers page d'abonnement sur cette page toujours mettre en avant le forfait annuel avec -20% ). Données conservées.

#### 8.15.4 Messages WhatsApp de la plateforme

Le numéro WhatsApp du propriétaire sert à :
- les messages liés au service (échéance, paiement reçu, réponse du support, code de connexion si besoin) ;
- les offres et annonces, **uniquement si la case d'accord a été cochée**.

**Au lancement** : les messages liés au service partent **par e-mail (SendPulse) et en notification dans l'app**. L'équipe peut ouvrir une conversation WhatsApp d'un clic depuis la console (lien `wa.me` pré-rempli, gratuit). L'API WhatsApp Business (modèles validés par Meta, coût par message) viendra plus tard.

#### 8.15.5 Règles de calcul de l'abonnement

| Règle | Détail |
|---|---|
| Essai | **14 jours** dès la création du compte, sans moyen de paiement (+7 jours pour une agence parrainée, 8.16.1) |
| Durées proposées | 1, 3, 6 et 12 mois. **Un mois = 30 jours.** Le paiement annuel est toujours mis en avant (−20 %). |
| Paiement confirmé | Enregistre la formule, la date de souscription, la date d'échéance, et active aussitôt les limites de la formule |
| Renouvellement anticipé | Les jours restants s'ajoutent : payer 30 jours quand il en reste 10 donne 40 jours |
| Rappels | J-7 pour un abonnement mensuel, **J-14** pour un abonnement de plusieurs mois, puis J0 et J+3 (8.15.3) |
| Grâce | 7 jours après l'échéance, puis blocage des interfaces (8.15.3). L'app livreur garde les commandes déjà lancées visibles et leurs actions en file d'attente, pour ne jamais bloquer un livreur au milieu d'une livraison. |
| Passer à une formule supérieure | Immédiat. La valeur des jours restants de l'ancienne formule est convertie en jours de la nouvelle, au prorata des prix. |
| Passer à une formule inférieure | Prend effet à la prochaine échéance. Si l'agence dépasse la limite de la nouvelle formule (ex. 8 livreurs actifs pour une limite de 3), elle choisit qui suspendre avant la bascule. |
| Remboursement | **Aucun.** Un abonnement payé n'est pas remboursé ; c'est écrit dans les conditions d'utilisation. |
| Prix appliqué | Celui en vigueur au moment du paiement. Un changement de prix ne touche jamais un abonnement en cours. |

#### 8.15.6 Page Abonnement de l'agence

**Paramètres > Abonnement** (propriétaire seulement) :

- formule, statut (essai, actif, grâce, bloqué), date d'échéance, **temps restant** en jours ;
- boutons **Renouveler** et **Changer de formule** ;
- souscription en 4 étapes : formule → durée (avec champ **code d'affiliation**, 8.16.2) → moyen de paiement → confirmation. Le montant est recalculé côté serveur à chaque étape : le navigateur ne décide jamais du prix ;
- historique des paiements (date, montant, moyen, référence KPay, statut) ;
- **factures PDF** générées dans le navigateur à la demande, à partir de l'instantané enregistré (jamais stockées en fichier) ;
- **carte Parrainage** (8.16.1), toujours visible sur cette page :

```
┌──────────────────────────────────────────────────────────────────┐
│ Parrainage                                                       │
│                                                                  │
│ Invitez d'autres agences de livraison : elles reçoivent 7 jours  │
│ d'essai en plus, et vous gagnez 14 jours gratuits dès leur       │
│ premier paiement.                                                │
│                                                                  │
│ ┌──────────────────────────────────────────────┐ ┌────────────┐  │
│ │ https://koeda.nerix.site/inscription?ref=735WDXM│ │ ⧉ Copier │  │
│ └──────────────────────────────────────────────┘ └────────────┘  │
│ [ Partager sur WhatsApp ]                                        │
│                                                                  │
│ Filleuls inscrits : 0 · abonnés : 0 · jours gagnés : 0           │
└──────────────────────────────────────────────────────────────────┘
```

La même carte apparaît, en version compacte, sur l'écran de blocage de fin d'abonnement (« Invitez une agence : 14 jours offerts dès son premier paiement »).

#### 8.15.7 Fiabilité des paiements

- **Jamais de confirmation simulée** : un abonnement n'est prolongé que sur un statut venu de KPay (webhook signé, puis relecture du paiement chez KPay pour confirmer).
- Webhook falsifié : refusé et journalisé. Webhook rejoué : aucun double effet (pas de double prolongation, pas de double facture).
- Paiement Mobile Money en attente de validation sur le téléphone : écran d'attente, puis résultat. Bouton **Reprendre le paiement** si l'utilisateur a quitté la page.
- Développement en **mode test KPay** (numéros de test documentés par KPay pour réussite, échec et attente), puis passage aux clés de production.
- Factures : numérotation continue, **instantané** des informations au moment du paiement (nom de l'agence, formule, montant, devise), jamais recalculé ensuite. Seul l'instantané (données) est enregistré ; le PDF est généré dans le navigateur.
- Pays où KPay ne propose pas de moyen local : paiement par carte via KPay, **facturé en USD**, devise locale affichée à titre indicatif (8.15.2).

---

### 8.16 Parrainage (V1) et affiliation

- **Agence parraine agence** : lien unique. Quand l'agence filleule paie pour la première fois, la marraine gagne **14 jours** offerts.
- **Créateurs de contenu et médias** : lien d'affiliation (`?ref=CODE`), tableau de bord des inscriptions et paiements générés, commission sur le premier abonnement.

Deux programmes distincts, à ne pas confondre :

| | **Parrainage** (8.16.1) | **Affiliation** (8.16.2) |
|---|---|---|
| Pour qui | Toute agence cliente | Créateurs de contenu, médias, consultants, revendeurs, choisis par nous |
| Récompense | Des **jours d'abonnement** | Une **commission en argent** |
| Où | Carte sur la page Abonnement | Espace affilié dédié |
| Création | Automatique, un lien par agence | Par l'administration seulement |

#### 8.16.1 Parrainage entre agences

- Chaque agence a un **lien unique** (`/inscription?ref=CODE`), affiché dans la carte Parrainage de la page Abonnement (8.15.6), avec **Copier** et **Partager sur WhatsApp** (message pré-rempli).
- **L'agence filleule** reçoit **7 jours d'essai en plus** (21 jours au lieu de 14).
- **L'agence marraine** gagne **14 jours gratuits** au **premier paiement confirmé** de sa filleule. Les jours s'ajoutent à son échéance (ou à la fin de son essai).
- Compteurs visibles par la marraine : filleuls inscrits · filleuls abonnés · jours gagnés. Pas de liste nominative des filleuls (ce sont d'autres entreprises).
- Le lien est retenu **60 jours** (cookie) entre le premier clic et l'inscription.
- Valeurs par défaut (7 jours, 14 jours) **réglables depuis la console** ; un changement ne s'applique qu'aux nouveaux parrainages.

#### 8.16.2 Programme d'affiliation

**Construit après le lancement** (décision du 20/11) : ni maquettes ni code avant le pilote. Les sections 8.16.2 à 8.16.4 décrivent la cible.

L'affiliation n'est **pas le canal d'acquisition principal du MVP** : la priorité est le produit et la vente directe aux agences. Le programme est prêt, activé au moment voulu depuis la console.

Remises, pour que ce soit clair : code d'affiliation = **−10 %** ; paiement annuel = **−20 %** ; paiement annuel **avec** code = **−30 %** au total.

| Règle | Détail |
|---|---|
| Affiliés | Créés et modifiés par l'administration : prénom, nom, téléphone, e-mail, pays, **code unique** (modifiable), taux personnalisé facultatif |
| Lien | `/?ref=CODE`, retenu 60 jours |
| Saisie du code | À la **première souscription** uniquement, à l'étape Durée (bouton **Appliquer**, code vérifié avant le paiement), ou pré-rempli par le lien. Jamais lors d'un renouvellement. |
| Activation | Le champ de code peut être activé ou désactivé globalement depuis la console |
| Avantage de l'agence | −10 % sur une première souscription de moins de 12 mois ; **−30 % au total** sur 12 mois (au lieu de −20 %) |
| Commission | Taux global (10 % par défaut) ou personnalisé, sur le **montant réellement payé hors frais et taxes**, **premier abonnement uniquement** |
| Disponibilité | « En attente » pendant 14 jours après le paiement confirmé, puis « Disponible » |
| Versement | **Manuel**, hors Koeda (Mobile Money, virement, espèces). L'administration enregistre le versement (montant, date, moyen, référence) et les soldes se mettent à jour. |
| Seuil de versement | Un seul, réglable (ex. 50 USD converti au taux du jour dans la devise des commissions) |
| Suspendre | Le code n'est plus accepté ; l'affilié garde l'accès à son espace (bandeau « code suspendu ») |
| Geler | L'affilié n'accède plus à son espace : page « compte gelé » qui l'invite à contacter l'assistance |
| Supprimer | Deux étapes : confirmation, puis saisie de « SUPPRIMER ». Les données personnelles sont effacées ; commissions et versements restent dans l'historique comptable (« Affilié supprimé »). |

**Exemple** (prix Pro 19 900 F/mois) : 12 mois = 238 800 F ; −30 % avec code = 167 160 F payés. Commission 10 % = 16 716 F.

#### 8.16.3 Espace affilié

- Portail hébergé sur le **site public** (Hostinger), à l'adresse `/affilies`, mais **application à part** dans le même dépôt GitHub : son propre code, son propre déploiement.
- Le site public n'a **aucun accès à la base de données**. Le portail appelle l'API de l'application sur le VPS (sous-domaine `api.`), qui héberge l'authentification et applique les droits. CORS limité au domaine du site public ; cookies de session sur le domaine parent, `HttpOnly` et `Secure`.
- Connexion par **code e-mail** (pas de mot de passe). Le code n'est envoyé qu'aux e-mails d'affiliés enregistrés.
- Contenu, en lecture seule : lien et code, nombre d'agences inscrites et abonnées, commissions (en attente, disponibles, versées), historique des versements.
- On l'appelle **espace affilié**, jamais « espace partenaire » : dans Koeda, « partenaire » désigne l'e-commerçant (8.9).

#### 8.16.4 Règles communes et anti-abus

- **Une seule source par agence** : un parrainage d'agence ou une affiliation. Un code d'affiliation saisi à la souscription l'emporte sur un lien de parrainage.
- **Auto-parrainage refusé** : même e-mail, même téléphone, même numéro WhatsApp ou même appareil que la marraine.
- Aucune récompense avant un **paiement réellement confirmé** par KPay.
- Plafond de jours gagnés par parrainage : 365 jours par an et par agence (réglable).
- Les montants XAF et XOF sont additionnés sous « FCFA » (même valeur). Les autres devises ne sont jamais additionnées sans conversion documentée.
- Toute modification (taux, jours offerts, statut d'un affilié, versement) est enregistrée dans le journal d'audit.


---

### 8.17 Console d'administration de la plateforme (V1)

**Périmètre du lancement (décision du 20/11) : console essentielle.** Vue d'ensemble (indicateurs simples), agences et fiche agence, abonnements et paiements, contrôle KPay de base, prolonger l'essai / offrir des jours, tarifs, parrainage, support + FAQ, erreurs et santé des services, maintenance, suppression définitive, journal des actions, administrateurs. **Après le pilote** : analytique avancée (MRR, cohortes, LTV/CAC, risque de départ), centre d'alertes, retours d'onboarding détaillés, affiliation, pilotage technique fin (files, fonctions activables), lecture des journaux détaillés. Les sections ci-dessous décrivent la cible complète.

- **Agences** : formule, pays, statut, activité des 7 derniers jours, dernier paiement ; suspension, réactivation, prolongation manuelle.
- **Paiements** : historique KPay, factures (aucun paiement manuel).
- **Support** : boîte de réception, FAQ, réponses enregistrées (8.14).
- **Référentiels** : pays, devises, fuseaux, moyens de paiement par pays, prix des formules par pays, motifs par défaut, traductions.
- **Modèles de documents** (8.18).
- **Messages WhatsApp** : envoi d'une annonce à un groupe d'agences (filtre par pays, formule, statut), uniquement aux agences qui ont donné leur accord pour les messages commerciaux.
- **Santé technique** : notifications push échouées, synchronisations en erreur, tâches planifiées, espace disque, dernière sauvegarde.
- **Accès à une agence pour le support** : seulement avec l'accord de l'agence (bouton « Autoriser le support pendant 24 h »), en lecture, journalisé.

#### 8.17.1 Organisation de la console

Barre latérale en trois groupes :

| Groupe | Écrans |
|---|---|
| **Pilotage** | Vue d'ensemble · Agences · Comptes · Retours d'onboarding |
| **Revenus** | Analytique · Abonnements et paiements · Parrainage · Affiliation |
| **Plateforme** | Centre d'alertes · Support et FAQ · Monitoring · Maintenance · Réglages (tarifs, référentiels, modèles de documents, administrateurs) · Journal |

Barre du haut : **recherche globale** (raccourci ⌘K / Ctrl+K : agence, compte, e-mail, téléphone, référence de paiement, facture), notifications de l'administration, sélecteur de période, profil.

Sur mobile, les tableaux deviennent des listes de cartes.

#### 8.17.2 Accès et sécurité de la console

- **Code envoyé par e-mail à chaque connexion** d'un administrateur, en plus du mot de passe.
- Rôles : **super admin** (tout) et **support** (lecture seule, plus réponses dans le support). Réglages > Administrateurs : inviter, changer de rôle, retirer.
- La console est servie sur un sous-domaine distinct, et n'a accès qu'aux fonctions dont elle a besoin (rôle de base de données dédié, sans droit d'écriture sur les paiements ni les factures).

#### 8.17.3 Vue d'ensemble

- Filtres de période : aujourd'hui, 7 jours, 30 jours, 12 mois, depuis le lancement.
- Indicateurs avec leur **variation réelle** sur la période précédente, chacun cliquable vers sa liste : inscriptions, agences actives, essais en cours, abonnés payants, revenu encaissé du mois, commandes traitées par toutes les agences.
- Graphique de croissance, carte et classement des pays, activité récente (inscriptions, paiements, demandes de support), **alertes priorisées** (webhooks refusés, sauvegarde manquée, tâche planifiée en échec, paiement en attente depuis plus de 24 h).

#### 8.17.4 Agences et fiche agence

Tableau filtrable (pays, formule, statut d'abonnement, activité, date d'inscription), export CSV.

Fiche d'une agence, en onglets :

| Onglet | Contenu |
|---|---|
| Informations | Nom, pays, devise, fuseau, propriétaire, e-mail, téléphone, WhatsApp, date d'inscription, réponses d'onboarding, source (UTM, parrain ou affilié) |
| Activité | Commandes lancées et livrées (7 et 30 jours), livreurs actifs, utilisateurs, partenaires, dernière connexion du propriétaire. **Chiffres agrégés uniquement.** |
| Abonnement | Statut, formule, échéance, jours offerts, bouton **Offrir des jours** (8.17.5) |
| Paiements | Historique KPay, références, factures PDF générées dans le navigateur |
| Support | Conversations, bouton **Écrire à l'agence** (ouvre le chat de support de l'agence) |
| Historique | Actions de l'administration sur ce compte |

- **Notes internes** : invisibles de l'agence.
- **Export des données** (droit d'accès et de portabilité) : archive CSV complète, journalisée.
- **Suspendre / réactiver**, avec motif.
- Les données opérationnelles (commandes, clients finaux, partenaires) ne sont **jamais** visibles sans l'accord de l'agence (« Autoriser le support pendant 24 h », 8.17). Restio montre les dernières commandes d'un restaurant ; Koeda ne le fait pas, parce que ces commandes contiennent les téléphones des clients finaux.

#### 8.17.5 Abonnements et paiements

- Onglet **Abonnements** : indicateurs (essais, actifs, en grâce, bloqués, échéances des 7 prochains jours), recherche, filtres.
- Onglet **Paiements** : références KPay, montants, devise, statut (initié, en attente, réussi, échoué), période, **export CSV journalisé**.
- **Offrir des jours** : 1 à 365 jours, ajoutés depuis l'échéance (ou depuis aujourd'hui si elle est passée), **motif obligatoire**, journalisé, sans double effet en cas de double clic.
- **Prolonger l'essai** : pendant ou juste après l'essai de 14 jours, bouton avec raccourcis **+14 jours** et **+30 jours** (ou durée libre), pour les agences pilotes qui testent et font des retours. Possible en lot sur plusieurs agences choisies. Motif obligatoire (ex. « agence pilote »), journalisé. L'agence voit sa nouvelle date de fin dans la page Abonnement.
- Distinction stricte : **paiement initié ≠ paiement encaissé**. Le revenu ne compte que les paiements réussis.

#### 8.17.6 Contrôle KPay

- Bouton **Vérifier maintenant** : relit chez KPay les paiements des 30 derniers jours et ceux encore en attente (200 au plus par passage).
- **Contrôle de nuit automatique** par le worker.
- Écrans : écarts (payé chez KPay mais pas chez nous, ou l'inverse), paiements bloqués en attente, webhooks refusés.
- Un écart se corrige par une action tracée, jamais par une modification directe.

#### 8.17.7 Tarifs

**Réglages > Tarifs** :

- prix par formule, par pays et par devise (FCFA pour les zones CEMAC et UEMOA ; devise locale pour les autres pays d'Afrique quand KPay la prend en charge, sinon USD) ;
- remise annuelle, durées proposées, durée d'essai, jours du parrainage, taux d'affiliation par défaut ;
- frais de paiement éventuellement répercutés à l'agence (0 % par défaut) ;
- **historique** de chaque changement, lu dans le journal d'audit ;
- les valeurs des variables d'environnement ne servent que de **valeurs de départ** ;
- un changement ne s'applique **qu'aux nouveaux paiements**.

#### 8.17.8 Centre d'alertes

Pour parler aux agences dans l'application.

- **Ciblage** : toutes les agences, par pays, par formule, par statut d'abonnement, ou agences choisies une à une. La liste des destinataires est **figée à l'envoi**.
- **Contenu** : titre, texte, image facultative (JPG, PNG ou WebP, 2 Mo maximum), lien ou bouton facultatif.
- **Affichage** : pop-up à la prochaine ouverture, puis rangement dans le centre de notifications (8.11.1). Push en plus si l'agence a autorisé les notifications.
- **Programmation** : date de début et date de fin, brouillon, aperçu avant envoi, traduction automatique proposée dans les langues actives (relue avant envoi).
- **Statistiques** : vues, clics, fermetures.
- Actions : **Modifier** (le texte se met à jour partout), **Arrêter**, **Relancer** un message terminé (pop-up réaffiché, statistiques cumulées).
- Canal WhatsApp facultatif, uniquement pour les agences qui ont accepté les messages commerciaux (7.1).

#### 8.17.9 Retours d'onboarding

- Un graphique par question du questionnaire (7.6), par version de la question.
- Filtres par période et par pays, **export CSV**.

#### 8.17.10 Analytique : revenus et croissance

**Revenus**
- Encaissé brut, commissions KPay, **net** : trois chiffres séparés.
- MRR et ARR, décomposés en nouveau, expansion (formule supérieure), contraction, perdu, réactivé.
- NRR et GRR, revenu moyen par agence (ARPA), rétention par cohorte d'inscription.
- LTV / CAC. Le CAC demande que nous **saisissions nos dépenses d'acquisition** dans la console, par mois et par canal.

**Croissance**
- Inscriptions et **entonnoir d'activation** propre à Koeda : compte créé → premier livreur activé → première commande lancée → première commande livrée → premier relevé envoyé → premier paiement.
- **Délai d'activation** : de l'inscription à la première commande livrée.
- Engagement : agences actives par jour, semaine, mois. Définition proposée d'une **agence active** : au moins 5 commandes lancées sur les 7 derniers jours [À VÉRIFIER pendant le pilote].
- Classements des agences et des pays, canaux d'acquisition (paramètres UTM enregistrés à l'inscription + réponse « Comment avez-vous connu Koeda ? »), parrainage et affiliation.
- **Risque de départ**, calculé pour chaque agence : baisse des commandes sur 7 jours comparée aux 7 jours précédents, propriétaire non connecté depuis 7 jours, livreurs inactifs, échéance proche sans paiement.
- **Motifs de départ** : une question « Pourquoi ne renouvelez-vous pas ? » s'affiche à l'expiration (choix + texte libre, facultative).

#### 8.17.11 Monitoring, erreurs et journaux

**Santé**
- Santé des services sur 30 jours : base de données, authentification, KPay, temps réel, worker (files en retard), envoi des push FCM, stockage, dernière sauvegarde, espace disque, mémoire et CPU du VPS.
- Temps de réponse de l'API (médiane et 95e centile) et taux d'erreur sur 24 h, par route.

**Erreurs** (8.19)
- Liste des erreurs **regroupées** : une même erreur répétée 300 fois forme un seul groupe, avec son nombre d'occurrences, la première et la dernière date, les agences et les versions touchées (web, app livreur).
- Détail d'un groupe : message, pile d'appels, requête concernée (sans données personnelles), code de référence montré à l'utilisateur.
- Statut : nouvelle, en cours, résolue, ignorée. Une erreur résolue qui revient est rouverte automatiquement.
- Alerte immédiate (notification admin + e-mail) pour toute nouvelle erreur, et pour un pic d'erreurs.

**Journaux de l'application** (après le pilote ; au lancement, **seules les erreurs et la santé des services sont en base**, les journaux détaillés restent dans Coolify avec rotation, pour ne pas charger le serveur)
- Lecture des journaux **depuis la console**, sans connexion au serveur : application, API, worker, temps réel, app livreur (journaux envoyés au retour du réseau).
- Filtres : niveau (info, avertissement, erreur), service, agence, utilisateur, période, **identifiant de requête** (le même identifiant relie tous les journaux d'une action, du clic à la base).
- Recherche plein texte, défilement en direct, export CSV (journalisé).
- Conservation 30 jours. **Aucun secret ni donnée personnelle dans les journaux** : téléphones, noms et montants des clients finaux sont masqués à l'écriture.

#### 8.17.11 bis Pilotage technique de l'application

Pour gérer l'application sans intervenir sur le serveur :

- **Tâches planifiées** : liste, dernière exécution, durée, résultat ; bouton **Lancer maintenant** (archivage, relevés, contrôle KPay, agrégats).
- **Files de travail** : tâches en échec avec leur erreur ; **Relancer** ou **Abandonner**, une par une ou en lot.
- **Fonctions activables** : activer ou couper une fonctionnalité pour toutes les agences, un pays ou une agence (par exemple tester l'espace partenaire chez une agence pilote).
- **Versions** : version de l'application en ligne, version minimale de l'app livreur acceptée, publication d'une mise à jour à distance de l'app livreur (8.5.1), retour à la version précédente.
- **Sessions** : déconnecter toutes les sessions d'une agence ou d'un livreur (incident de sécurité).
- Chaque action est journalisée (8.17.14).

#### 8.17.12 Maintenance

- **Activation immédiate** depuis la console, rétablissement depuis la console.
- **Portée** : toute la plateforme, un service (back-office, espace partenaire, app livreur, paiements) ou une fonctionnalité.
- Message (dans les langues actives), début, fin prévue, aperçu de la page.
- Page de maintenance dédiée ; la console reste accessible aux administrateurs.
- **Canal de secours indépendant** : la page d'état est servie par le site public (hébergé ailleurs que le VPS), pour rester visible même si le serveur principal est en panne.
- App livreur pendant une maintenance : les commandes déjà reçues restent visibles et les actions sont mises en file d'attente (8.5.7). On ne bloque jamais un livreur avec un client devant lui.
- Historique : auteur, motif, portée, durée. Cas prévus : attaque, incident de sécurité, urgence, indisponibilité d'un prestataire.

#### 8.17.13 Suppression définitive d'une agence

Sur demande (7.9), sans risque de fausse manipulation : trois validations, puis un délai annulable.

1. **Demande** (super admin, fiche agence) : motif obligatoire, export des données proposé avant de continuer. L'agence est **suspendue aussitôt** ; rien n'est encore effacé.
2. **Confirmation tapée** : saisir le nom exact de l'agence.
3. **Code e-mail** : un nouveau code est envoyé à l'administrateur et exigé avant de programmer la suppression.
4. **Délai de 7 jours** : la demande est visible avec un bouton **Annuler** (qui réactive l'agence intacte). Passé ce délai, la tâche de nuit exécute la suppression.

**Exécution** (une seule transaction, rejouable sans double effet) :

| Supprimé | Conservé |
|---|---|
| Agence, utilisateurs, livreurs, fiches partenaires de cette agence, commandes, clients finaux, stock, relevés, caisses, fichiers (logo, PDF), sessions et identités de connexion | Paiements d'abonnement et **factures** (instantané, obligation comptable), commissions de parrainage et d'affiliation, journal d'audit (identifiants et action seulement, aucune donnée personnelle) |

Les **comptes partenaires** globaux (7.5) ne sont pas supprimés : seul leur rattachement à cette agence disparaît.

#### 8.17.14 Journal des actions de l'administration

- Chaque action de la console est enregistrée avec son **auteur réel** : prix, jours offerts, messages envoyés, suspensions, exports, accès support, suppressions, versements d'affiliés.
- Filtres par auteur, type d'action, agence, période. Export CSV (lui-même journalisé).
- Réservé aux super admins. Personne ne peut le modifier.

#### 8.17.15 Règles d'affichage des chiffres

- **Aucune statistique fictive.** Une donnée absente donne un **état vide explicite** (« Pas encore de paiement sur cette période »), jamais un zéro trompeur ni un exemple inventé.
- Ne pas confondre : agence inscrite et agence active ; commande créée et commande livrée ; **montants collectés par les agences** et **revenus de Koeda** ; paiement initié et paiement encaissé ; connexion et usage.
- Devises : XAF et XOF additionnés sous « FCFA » ; toute autre addition passe par une conversion documentée (taux et date affichés).


---

### 8.18 Modèles de documents (V1)

Relevé du soir, reçu de versement d'un livreur, reçu de reversement, bon de réception de stock, facture d'abonnement.

- Tous les documents sont **générés dans le navigateur, sur action de l'utilisateur**, à partir des données fournies par l'API. **Aucun fichier n'est stocké** : seules les données le sont.
- Les modèles sont **gérés par nous**, livrés avec l'application (mise en page, textes fr/en). Les agences ne les modifient pas en V1, ce qui garantit des documents propres et homogènes.
- Chaque document affiche le **nom et le logo de l'agence**, le nom du partenaire, le détail des produits, les montants.
- En pied de page, **toujours, dans toutes les formules** : la mention cliquable « Généré avec Koeda » qui renvoie vers notre site. L'adresse vient d'une variable d'environnement (`PUBLIC_SITE_URL`), jamais du code, car elle peut changer. L'adresse n'est pas écrite en clair : le lien est porté par le mot « Koeda » (décision du 20/11).
- Après chaque enregistrement qui produit un document (bon de réception, versement d'un livreur, reversement, paiement reçu), le document s'ouvre avec trois actions : **Partager sur WhatsApp**, **Télécharger le PDF**, **Imprimer**.

---

### 8.19 Gestion des erreurs

Principe : l'utilisateur comprend toujours ce qui se passe et sait quoi faire ensuite ; l'équipe voit chaque erreur avant que l'agence ne la signale.

**Côté utilisateur**
- **Jamais de page d'erreur brute** du framework (pas de « 404 » technique de Next.js). Chaque erreur a une page explicative dans la langue de l'utilisateur, avec un bouton utile.
- **Liens invalides ou expirés** (invitation d'un utilisateur, lien de partage de l'app livreur, lien de relevé PDF, lien de parrainage d'une agence supprimée, ancien lien d'affilié) : page qui explique pourquoi le lien ne marche plus, bouton vers l'accueil de Koeda, invitation à contacter l'agence ou l'assistance. Aucune redirection silencieuse.
- **Erreur serveur** : message clair (« Nous n'avons pas pu enregistrer la commande ») + **code de référence** court (ex. `KOE-7F3A2`), affiché et copiable, que le support retrouve dans la console (8.17.11). Bouton **Signaler au support** qui ouvre le chat avec le code déjà joint.
- **Formulaires** : une erreur ne vide jamais le formulaire. Le champ en faute est signalé à côté, en mots simples.
- **Réseau absent** : actions optimistes et file d'attente (app livreur), bandeau « Hors ligne » et bouton **Réessayer** (web).
- **Session expirée** : retour à la connexion, puis à la page où l'utilisateur se trouvait.
- **Agence bloquée ou suspendue** : écran dédié qui dit pourquoi et comment régulariser (page Abonnement ou support), jamais une erreur de permission.
- **Maintenance** : page de maintenance (8.17.12).

**Côté système**
- Erreurs classées : **attendue** (validation, droits, stock insuffisant : message à l'utilisateur, pas d'alerte), **externe** (KPay, FCM, e-mail indisponibles : nouvelle tentative automatique avec délai croissant, puis alerte), **inattendue** (bug : alerte immédiate à l'équipe).
- Un format d'erreur unique pour toute l'API : code machine, message traduisible, code de référence. Jamais de pile d'appels renvoyée au navigateur.
- Chaque requête porte un **identifiant** propagé dans tous les journaux (API, worker, temps réel) et renvoyé à l'interface.
- Les erreurs de l'app livreur et du navigateur sont remontées au serveur (en différé si hors ligne), avec la version de l'app et le modèle de téléphone.
- Aucune opération d'argent ou de stock à moitié faite : tout se fait en transaction, et une action rejouée n'a jamais de double effet.
- Toutes les erreurs arrivent dans la console (8.17.11). Sentry peut compléter, mais la console reste la référence.

### 8.20 Gestion RH et paie simple (V1)

Décision du 20/11 : une gestion **simple**, sans règle fiscale à maintenir.

- **Fiche employé** pour chaque membre de l'équipe et chaque livreur : salaire fixe mensuel (facultatif), date d'entrée, notes internes. Seul le propriétaire (ou la permission dédiée) la voit.
- **Primes** ponctuelles : montant, motif, date. Écriture en ajout seulement, corrigée par une écriture inverse.
- **Commission des livreurs** (paramètre facultatif de l'agence, désactivé par défaut) : **montant fixe par livraison réussie** (ex. 200 F). Le livreur voit ses commissions dans « Mon activité », jamais les frais de livraison.
- **Récapitulatif de paie du mois** par employé : salaire + primes + commissions = net à payer. Calculé et **généré dans le navigateur** à la demande (PDF signé « Généré avec Koeda »), jamais stocké. Le paiement se fait hors de Koeda ; l'agence peut le marquer « payé ».
- **Navigation** : section Pilotage › **Équipe et RH**, avec un sous-menu : Équipe et permissions, Salaires et primes (fiches employés, commission), Paie du mois, Journal d'activité (8.12). Les Paramètres ne contiennent plus l'équipe ni la paie.
- **Hors périmètre** : cotisations sociales, retenues, bulletins de paie officiels, déclarations.

---

## 9. Règles de calcul de référence

Ces formules font foi pour le développement et les tests. Elles remplacent celles de la version 1.0 (plus de frais à la charge du client, de commission COD ni de seuil).

**Ce que le livreur doit remettre**
```
dû_livreur(jour) = Σ montant collecté des commandes Livrées par ce livreur
reste_à_remettre = dû_livreur (jours non soldés compris) − Σ versements enregistrés
```

**Ce que l'agence doit au partenaire**
```
Livrée   : + montant collecté − frais
Échec    : − frais
Annulée  : 0
Retour   : − frais du retour
Stockage : − frais mensuels, une fois par mois à la date anniversaire (si la date de début est passée)
Solde    = Σ des lignes ci-dessus − Σ reversements enregistrés + Σ paiements reçus du partenaire
           (solde négatif = créance de l'agence sur le partenaire)
```

**Revenus et marge de l'agence**
```
revenus = Σ frais des Livrées + Σ frais des Échecs + Σ frais de stockage
dépenses directes = Σ « dont frais payés à l'agence de voyage » des expéditions
marge = revenus − dépenses directes − pertes validées (écarts de caisse, articles perdus)
```
Les salaires et charges fixes ne sont pas suivis en V1 : le tableau de bord parle de **marge**, pas de bénéfice net.

**Exemple chiffré**

| Commande | Issue | Collecté | Frais | Net partenaire |
|---|---|---|---|---|
| A — Powerbank, Jouvence | Livrée | 13 900 | 1 000 | 12 900 |
| B — Powerbank, Bonamoussadi | Livrée | 12 900 | 1 500 | 11 400 |
| C — Écouteurs, Odza | Échec (client injoignable) | 0 | 1 000 | −1 000 |
| D — Montre, Bastos | Annulée par le client | 0 | 0 | 0 |
| E — Sac, Bali (expédition Douala, rien collecté, dont 2 000 à l'agence de voyage) | Livrée | 0 | 3 000 | −3 000 |
| **Total** | | **26 800** | **6 500** | **20 300** |

Le livreur doit remettre 26 800 F. L'agence doit 20 300 F au partenaire. Revenus : 6 500 F ; dépenses directes : 2 000 F ; marge : 4 500 F.

**Arrondis** : montants entiers dans l'unité de la devise. Pour les devises à décimales, arrondi au centime à chaque ligne.

---

## 10. Design et expérience utilisateur

### 10.1 Principes

1. **Lisible en plein soleil.** Contraste élevé (ratio 4,5:1 minimum, 7:1 pour les montants et les boutons d'action dans l'app livreur). Pas de gris clair sur blanc pour une information utile.
2. **Le montant est roi.** Partout où il y a de l'argent, le montant est le plus gros élément de l'écran, formaté avec espace comme séparateur de milliers : `125 000 (dévise)`.
3. **Le statut se lit en couleur et en mot.** Chaque statut a une couleur et un libellé, jamais la couleur seule (daltonisme, écrans délavés).
4. **Un écran, une tâche.** Le dispatcher dispatche, le caissier clôture, le livreur livre.
5. **Français simple.** Pas de jargon logistique ni anglais. « Non livrée » plutôt que « Échec de POD ». «Montant à reverser » plutôt que « Remittance ».
6. **Réseau lent par défaut.** Squelettes de chargement, actions optimistes (l'interface réagit tout de suite, la synchronisation suit), optimier le systeme pour la vitesse meme en cas de faible connexion internet ou de baterie épuiser, indicateur discret quand le réseau manque (stocker les donnees en cache) éviter absolument de demander les memes données au serveur comme le logo par exemple.
7. **Saisie au clavier pour le back-office.** Le dispatcher passe sa journée à saisir : raccourcis (`N` nouvelle commande, `/` recherche, `A` affecter), navigation à la tabulation, autocomplétion partout.

### 10.2 Couleurs des statuts et des minuteurs

| Élément | Couleur | Libellé |
|---|---|---|
| En attente › À affecter | Ambre | À affecter |
| En attente › Prête à lancer | Orange | Prête |
| En cours | Bleu ciel (distinct de l'indigo des boutons) | En cours |
| Livrée | Vert | Livrée |
| Échec | Rouge | Échec |
| Annulée | Gris | Annulée |
| Badge Reportée | Violet | Reportée |
| Minuteur d'attente | Gris → orange après 30 min | « 42 min », « 3 h » |
| Heure de livraison | Neutre → orange à 60 min → rouge à l'heure | « 15 h » |

### 10.3 Système de design

- **Web (back-office et espace partenaire)** : Tailwind CSS et composants shadcn/ui (accessibles, personnalisables, sans dépendance lourde). [hugeicons](https://hugeicons.com/).
- **Mobile (livreur)** : composants Native(Capacitor) avec les mêmes jetons de design (couleurs, espacements, rayons, typographies) partagés depuis un paquet commun du monorepo.
- **Typographie** : **Geist Sans partout** (web, app livreur, documents), auto-hébergée ; chiffres tabulaires pour les colonnes de montants.
- **Marque premium et minimaliste** : l'agence charge son logo et choisit sa couleur principale. Ils apparaissent dans l'espace partenaire, les relevés PDF(avec toujours notre signature ), les reçus et l'app livreur. C'est un argument de vente : le partenaire voit la marque de son agence, pas celle du logiciel.
- Thème : **clair et sombre** dans l'app livreur dès la V1, **par défaut celui du téléphone** ; web en **thème clair uniquement** pour l'instant (mode sombre plus tard).

### 10.4 Écrans clés à maquetter

**Back-office (web, ordinateur en priorité, utilisable sur téléphone)**
1. Pipeline des commandes (écran d'accueil du dispatcher).
2. Nouvelle commande : zone de collage en haut, formulaire en dessous, boutons Créer / Créer et lancer.
3. Panneau latéral de détail d'une commande avec historique.
4. Tableau de bord du jour.
5. Partenaires : liste classée, fiche, statistiques, relevés.
6. Livreurs : liste, ajout avec code d'activation, partage de l'app, suspension.
7. Caisse du jour et fiche de caisse d'un livreur.
8. Reversements à faire.
9. Stock d'un partenaire, bon de réception, inventaire du jour.
10. Paramètres : utilisateurs et permissions, zones et tarifs, motifs, sessions, archives, abonnement.
11. Panneau de support.

**App livreur (Android et iOS)**
1. Connexion : numéro + code.
2. Accueil : À livrer / Terminées.
3. Fiche commande.
4. Livrée, Annulée, Échec (avec case Reporter).
5. Mon activité.
6. Aide au réglage de la batterie (premier lancement).

**Inscription et onboarding**
1. Création de compte (ordre des champs de 7.1, sélecteur de langue).
2. Onboarding en 4 étapes.

**Espace partenaire** : Mes commandes · Mon argent · Mon stock et mes chiffres.

**Console admin** : agences, paiements, support et FAQ, référentiels, modèles de documents.

### 10.5 Le standard « premium léger »

L'exigence d'une interface **premium** sur des téléphones modestes se traduit par des règles concrètes :

- typographie soignée et hiérarchie nette plutôt qu'effets visuels ;
- animations de 150 à 200 ms, uniquement sur l'opacité et les déplacements (jamais d'animation coûteuse en calcul) ;
- pas d'ombres lourdes ni de flous en arrière-plan sur mobile ;
- listes virtualisées (seules les lignes visibles sont dessinées) ;
- icônes vectorielles, aucune image décorative ;
- retour tactile (vibration courte) sur les boutons d'issue ;
- thème clair et sombre dans l'app livreur dès la V1, qui suit par défaut le réglage du téléphone (confort le soir, économie de batterie sur les écrans OLED).

### 10.6 États à prévoir pour chaque écran

Chargement, vide (avec une action utile : « Aucune commande aujourd'hui. Créez-en une ou collez un message WhatsApp »), erreur réseau (avec « Réessayer »), hors ligne (app livreur), permissions insuffisantes.

### 10.7 Accessibilité et langue

- Cibles tactiles de 44 × 44 px minimum sur le web mobile, 56 px dans l'app livreur.
- Textes agrandissables sans casser la mise en page.
- Interface en français et en anglais dès la V1, sélecteur toujours visible. Tous les textes passent par les fichiers de traduction.

---

## 11. Architecture technique

### 11.1 Choix d'hébergement : le VPS plutôt que Neon

Le porteur dispose d'un **VPS Hostinger KVM 2** payé jusqu'en 2028 : **2 vCPU AMD EPYC, 8 Go de RAM, 100 Go NVMe, 8 To de bande passante**, accès root, IP dédiée, sauvegardes hebdomadaires gratuites (confirmé le 20/11/2026). Ses ressources sont limitées : **le serveur ne fait que l'essentiel**, les fichiers vont dans Neon Object Storage, et tout ce qui peut être produit dans le navigateur l'est. Tout héberger dessus reste le bon choix pour le MVP :

- **coût fixe déjà payé**, contre une facturation à l'usage chez Neon qui grimpe avec l'activité, et un plan gratuit qui suspend la base quand un quota est dépassé ;
- **un serveur Node.js permanent**, ce qui simplifie le temps réel (WebSocket), les tâches planifiées et les files de travail, là où une architecture serverless demande des services externes pour chacun ;
- **PostgreSQL standard** : si le VPS devient trop petit, la base se déplace vers un serveur plus gros ou vers un Postgres managé (Neon compris) sans changer une ligne de code.

Le prix à payer : **le serveur est un point unique de défaillance**. Les sauvegardes hors du serveur et une procédure de restauration testée ne sont donc pas une option (11.10).

**Emplacement** : le VPS a été migré **au Brésil** par le porteur : latence mesurée inférieure à 220 ms vers l'Afrique centrale, contre plus de 500 ms depuis la France.

### 11.2 Vue d'ensemble

```
                         Internet (HTTPS, domaine du porteur)
                                       │
                           ┌───────────▼────────────┐
                           │  Coolify (Traefik)     │  certificats SSL automatiques
                           └──┬────────┬─────────┬──┘
                              │        │         │
         ┌────────────────────▼─┐  ┌───▼──────┐  ┌▼──────────────────┐
         │ web (Next.js)        │  │ realtime │  │ api livreur       │
         │ site public, back-   │  │ WebSocket│  │ (même code API,   │
         │ office, espace       │  │ (Node)   │  │ servie par web)   │
         │ partenaire, console, │  └───▲──────┘  └───────────────────┘
         │ API (Hono)           │      │
         └──────────┬───────────┘      │  NOTIFY / outbox
                    │                  │
             ┌──────▼──────────────────┴─────┐
             │ PostgreSQL 17                 │
             │ données + files de tâches     │
             └──────▲────────────────────────┘
                    │
             ┌──────┴─────────────┐
             │ worker (Node)      │──► Push FCM vers les livreurs
             │ pg-boss            │──► e-mails, WhatsApp
             │ tâches planifiées  │──► purge 90 j, agrégats, rappels
             └────────────────────┘──► sauvegardes vers Neon Object Storage

   Documents (relevés, reçus, factures, rapports) : générés dans le navigateur, jamais sur le serveur

   App livreur (iOS, Android) ──HTTPS + WebSocket──► web / realtime
                                ◄── Push FCM (Google) ── worker
```

### 11.3 Choix techniques (Koeda.nerix.site)

| Couche | Choix | Pourquoi |
|---|---|---|
| Langage | TypeScript partout | Types et règles partagés entre web, serveur et mobile |
| Monorepo | npm workspaces + Turborepo, hébergé sur GitHub | Une seule base de code pour les trois apps |
| Déploiement | **Coolify** sur le VPS (application, console, API, worker, temps réel, base) et hébergement Hostinger pour le site public, déploiement automatique à chaque push sur `main` (production) et `develop` (préproduction) | Déjà prévu par le porteur ; gère SSL, domaines, variables d'environnement, bases, sauvegardes, tâches planifiées |
| Web | Next.js (App Router), mode `standalone`, Tailwind CSS, shadcn/ui | Quatre applications distinctes dans le même dépôt GitHub, déployées séparément (11.13) : **site public + portail des affiliés** sur l'hébergement Hostinger, sans aucun accès à la base ; **application** (back-office, espace partenaire, API, authentification) et **console d'administration** sur le VPS. La console est une application séparée, sur son propre sous-domaine, mais sur le même VPS et le même réseau privé que la base. |
| API | Hono montée dans Next.js, validation Zod, contrat OpenAPI | Une API typée servie au web et à l'app livreur |
| Base de données | **PostgreSQL 17** géré par Coolify sur le VPS, **sur un réseau privé, jamais exposé à Internet**. Version choisie explicitement dans Coolify (qui propose 18 par défaut) : la plus éprouvée, pas la plus récente. | Gratuit, standard, aucune limite artificielle. Seuls les services du VPS (application, console, worker, temps réel) y accèdent. |
| ORM | Drizzle | Léger, SQL lisible, migrations versionnées |
| Authentification | **Better Auth** (open source), tables dans notre base, **hébergé dans l'application** sur le VPS | Google, Apple, e-mail + mot de passe, vérification e-mail par code, liste et révocation des sessions ; plugin maison pour le code d'activation des livreurs ; connexion par code e-mail pour les affiliés. La console et le portail des affiliés passent par ce même service d'authentification, avec leurs propres règles d'accès. |
| Temps réel | Service `realtime` Node (Socket.IO ou `ws`), alimenté par PostgreSQL `LISTEN/NOTIFY` | Pas de service payant externe ; une seule instance suffit largement pour le MVP |
| Files et tâches planifiées | **pg-boss** (files de tâches dans PostgreSQL) dans le service `worker` | Pas de Redis à maintenir ; tâches fiables, relancées en cas d'échec |
| Fichiers | **Neon Object Storage** (compatible S3), **jamais sur le VPS** | Logos, captures du support, preuves de reversement, APK, fichiers de mise à jour de l'app, sauvegardes ; ne remplit pas le disque du VPS ; survit à une panne du serveur. Aucun document généré n'y est stocké. |
| App livreur | **Capacitor**, **Android et iOS dès la V1**, interface légère sans framework lourd côté mobile, SQLite (`@capacitor-community/sqlite`), notifications push FCM (APNs pour iOS) avec canaux Android ; session par jeton Better Auth (plugin Bearer) | Application < 10 Mo, démarrage 0,1 s visé, son personnalisé sur notification, hors ligne, Android 8 à 17 |
| Mises à jour mobile | **Mécanisme maison, gratuit, sans service externe** : manifeste signé (clé publique embarquée), téléchargement des seuls fichiers modifiés depuis notre stockage, vérification des empreintes, application au démarrage ou immédiate, retour automatique à la version précédente en cas d'échec (8.5.1) | Aucune limite de mises à jour ; nouvelle version de l'app seulement si la partie native change |
| PDF et documents | **Générés dans le navigateur, sur action de l'utilisateur**, à partir des données servies par l'API ; jamais stockés ; signés « Généré avec Koeda » + `PUBLIC_SITE_URL` | Relevés, reçus, bons, factures, rapports, exports. Aucune charge pour le serveur. |
| Paiement des abonnements | **KPay** via webhook signé | Moyens locaux par pays (8.15) |
| E-mails | Sendpulse | Codes de vérification, factures, rappels. Pas de serveur d'e-mail auto-hébergé : la délivrabilité serait mauvaise. |
| WhatsApp sortant | Au lancement : liens `wa.me` pré-remplis (agences et console, gratuit) ; API WhatsApp Business plus tard | Abonnements, support, annonces |
| Support | Chat + FAQ, réponses depuis la console ; assistant automatique plus tard | 8.14 |
| Anti-robot | Cloudflare Turnstile | Gratuit, invisible |
| Supervision | Uptime Kuma (installé via Coolify) + Sentry (formule gratuite) | Alerte si le site tombe ; erreurs web et mobile |
| Intégration continue | GitHub Actions : vérification des types, tests, migrations sur base jetable ; build de l'APK Capacitor (Gradle) | Rien ne part en production sans tests verts |

### 11.4 Services sur le VPS et budget de ressources

| Service | Rôle | Mémoire réservée (indicatif) |
|---|---|---|
| Coolify + Traefik | Déploiement, proxy, SSL | ~1,5 Go |
| PostgreSQL | Base de données + files pg-boss | 2 Go (`shared_buffers` ≈ 1 Go) |
| web (Next.js) | Site, back-office, API | 1 Go |
| realtime | WebSocket | 256 Mo |
| worker | Tâches, push, e-mails, planification (aucun PDF) | 512 Mo |
| préproduction (web + base réduite) | Tests avant mise en ligne | 1 Go |
| Uptime Kuma | Supervision | 128 Mo |
| **Marge** | Pics, mises à jour | ~1,5 Go |

Avec 2 vCPU, ce dimensionnement tient confortablement **plusieurs centaines d'agences de la cible** (20 à 150 commandes par jour chacune). Seuils de vigilance : CPU moyen > 60 %, mémoire > 80 %, disque > 70 %. Au-delà : passer au plan KVM 4, ou sortir la base sur un serveur dédié.

**Tâches planifiées du worker**

| Tâche | Fréquence | Détail |
|---|---|---|
| Purge à 90 jours | Chaque nuit | Supprime tout ce qui n'est ni financier ni critique (8.13) |
| Frais de stockage | Chaque jour | Ajoute les frais mensuels des partenaires à leur date anniversaire |
| Agrégats statistiques | Chaque nuit | Tables de statistiques permanentes |
| Rappels d'abonnement | Chaque jour | E-mail et WhatsApp à J-7 (J-14 pour plusieurs mois), J0, J+3 ; blocage à J+7. Les bandeaux dans l'app sont calculés dans le navigateur. |

Pas de tâche pour l'archivage de 5 h (c'est un filtre, 8.13) ni pour les relevés du soir (générés à la demande, 8.7.2).
| Outbox | En continu | Push, temps réel, e-mails, WhatsApp |
| Sauvegardes | Chaque nuit + journaux en continu | 11.10 |

### 11.5 Temps réel

| Besoin | Solution | Délai visé |
|---|---|---|
| Le livreur reçoit une commande, même app fermée | **Push FCM en haute priorité** (APNs pour iOS) | Le plus vite possible : < 250 ms visés côté serveur ; le délai de Google et Apple n'est pas garanti, il est mesuré |
| L'app livreur ouverte se met à jour | WebSocket vers `realtime` ; à défaut, interrogation toutes les 30 s | < 250 ms |
| Le back-office voit les statuts changer, entend les nouvelles commandes | WebSocket vers `realtime`, avec repli automatique sur interrogation toutes les 15 s | < 250 ms |
| Le partenaire suit ses commandes | Idem | < 250 ms |

Toujours avec la solution la plus simple, sans consommer de ressources inutilement (messages minimaux, aucune interrogation quand le WebSocket fonctionne).

**Chemin d'un événement** : une action (ex. Lancer) écrit la commande **et** une ligne dans la table `outbox`, dans la même transaction. Le worker lit l'outbox et distribue : push au livreur, `NOTIFY` vers `realtime`, qui pousse aux écrans abonnés de **cette agence uniquement**. En cas d'échec d'un envoi, nouvelle tentative avec délai croissant : rien ne se perd.

Les messages temps réel ne contiennent que l'identifiant et le nouveau statut ; l'écran recharge le détail par l'API, qui applique les permissions.

### 11.6 Notifications sonores du livreur

- Canal Android `nouvelle_commande`, importance haute, **son personnalisé** embarqué dans l'app, vibration.
- Android interdit de changer le son d'un canal après sa création : le son définitif doit être choisi **avant la première diffusion**.
- Messages FCM en priorité haute avec bloc `notification` (affiché même si l'app est fermée).
- Premier lancement : écran guidé pour **désactiver l'optimisation de batterie** et autoriser le démarrage automatique, avec les étapes propres aux marques courantes (Tecno, Itel, Infinix, Samsung, Xiaomi). [À VÉRIFIER sur les téléphones des livreurs du pilote.]
- Filet de sécurité : à chaque ouverture de l'app, et toutes les 30 s tant qu'elle est au premier plan, l'app récupère ses commandes. Une notification perdue ne fait jamais perdre une commande.

### 11.7 Sécurité et isolement des données

- Chaque table métier porte `agency_id`. **Sécurité au niveau des lignes (RLS) de PostgreSQL** activée : l'API déclare l'agence et l'utilisateur en début de transaction, et la base refuse toute ligne d'une autre agence, même en cas d'erreur de code.
- Politiques supplémentaires pour les livreurs (leurs commandes seulement, sans les frais) et les partenaires (leurs données seulement).
- Better Auth gère les sessions (cookies sécurisés pour le web, jetons dans le stockage sécurisé du téléphone pour l'app livreur) et leur révocation.
- Codes d'activation des livreurs : 6 chiffres, hachés, usage unique, **10 minutes**, renvoyables, 5 essais.
- Webhooks KPay : signature vérifiée, traitement idempotent (un même paiement n'est jamais compté deux fois).
- Serveur : accès SSH par clé uniquement, pare-feu (ports 22, 80, 443 seulement), base non exposée sur Internet, mises à jour de sécurité automatiques, fail2ban.
- Secrets (clés KPay, FCM, API) dans les variables d'environnement de Coolify, jamais dans le dépôt.

### 11.8 Modèle de données (principales tables)

| Domaine | Tables |
|---|---|
| Référentiels | `countries`, `currencies`, `timezones`, `payment_methods_by_country`, `plan_prices_by_country`, `translations` |
| Comptes | `users` (identifiant interne, e-mail et téléphone modifiables), `sessions`, `accounts` (Google, Apple), `verifications` (tables Better Auth) |
| Agence | `agencies` (pays, devise, fuseau), `agency_branches` (V1.1), `agency_settings`, `memberships` (utilisateur ↔ agence), `permission_templates`, `member_permissions`, `subscriptions`, `subscription_payments`, `invoices` |
| Livreurs | `drivers` (rattaché à une agence), `driver_activation_codes`, `driver_devices` (jeton FCM) |
| Partenaires | `partner_accounts` (compte global), `agency_partners` (fiche par agence : nom affiché, numéros de reversement, stock activé, frais de stockage), `partner_links` (rattachement compte ↔ fiches) |
| Zones | `zones`, `zone_places` (quartiers et variantes) |
| Motifs | `reasons` (type annulation / échec) |
| Commandes | `orders` (type, montant à collecter, frais, frais d'expédition, heure, statut, livreur), `order_items`, `order_events` (historique), `reminders`, `disputes` |
| Clients | `customers` (téléphone par agence), `customer_flags` (liste noire) |
| Argent | `ledger_entries` (écritures en ajout seulement), `driver_handovers` (versements des livreurs), `cash_discrepancies`, `statements` (relevés), `payouts` (reversements), `partner_payments` (paiements reçus des partenaires débiteurs) |
| Stock | `products`, `stock_movements` (ajout seulement), `goods_receipts`, `inventory_counts` |
| Statistiques | `stats_daily_agency`, `stats_daily_partner`, `stats_daily_driver`, `stats_daily_place` (conservées pour toujours) |
| Support | `support_conversations`, `support_messages`, `support_attachments`, `faq_entries` |
| Système | `outbox`, `notifications`, `audit_log`, `files`, `idempotency_keys`, `sync_conflicts`, `document_templates`, `pgboss.*` |

Règles :
- identifiants **UUID v7** (triables dans le temps, générables hors ligne sur le téléphone) ;
- montants en `bigint` dans l'unité mineure + code devise de l'agence ;
- `ledger_entries` et `stock_movements` en ajout seulement (droits SQL + déclencheur de refus) ;
- les soldes sont calculés à partir des écritures et mis en cache dans des tables recalculables ;
- la purge des 90 jours **vide des colonnes** (téléphone, nom, lieu, notes), elle ne supprime pas la ligne de commande, pour que les écritures d'argent restent rattachées.

**Tables ajoutées le 19 novembre** :

| Domaine | Tables |
|---|---|
| Onboarding | `onboarding_questions` (versionnées, traduites), `onboarding_answers` |
| Notifications | `notifications` (lien vers la cible, lu, supprimé), `push_subscriptions` (Web Push) |
| Abonnement | `subscription_events` (essai, paiement, prolongation, jours offerts, changement de formule), `invoices` (instantané), `billing_settings` (tarifs, historisés) |
| Parrainage | `referral_codes`, `referrals` (marraine, filleule, statut, jours gagnés) |
| Affiliation | `affiliates`, `affiliate_referrals`, `affiliate_commissions` (en attente, disponible, versée), `affiliate_payouts` |
| Console | `admin_users`, `admin_roles`, `admin_audit_log`, `admin_notes`, `alerts`, `alert_targets`, `alert_stats`, `maintenance_windows`, `deletion_requests` (étapes : demandée, confirmée, programmée, exécutée, annulée), `acquisition_spend`, `churn_feedback` |
| Monitoring | `health_checks`, `error_groups`, `error_events` (30 jours). Pas de table de journaux : journaux détaillés dans Coolify (décision du 20/11). `api_metrics` après le pilote. |
| Pilotage technique | `feature_flags`, `app_releases` (versions et mises à jour à distance de l'app livreur) |

### 11.9 Intégrations externes

| Interface | V1 | Plus tard |
|---|---|---|
| `PushProvider` | FCM APNs (iOS)|  |
| `SubscriptionPaymentProvider` | KPay + paiement par carte pour les pays non pris en charge | Autres agrégateurs si un pays n'est pas couvert |
| `PayoutProvider` | Saisie manuelle des reversements | Reversement automatique par API |
| `MessagingProvider` | Liens WhatsApp pré-remplis (sans coût) + API WhatsApp Business pour les messages de la plateforme | Relevés envoyés automatiquement |
| `EmailProvider` | Sendpulse | |
| `StorageProvider` | Neon Object Storage (compatible S3) | |
| `AIProvider` | — | Assistant du support, analyse des messages WhatsApp désordonnés |

Chaque interface a un connecteur par prestataire : en changer ne touche pas au reste du code.

### 11.10 Sauvegardes et reprise après incident

Le VPS étant un serveur unique, c'est le point le plus important de l'architecture.

- **Sauvegarde complète de PostgreSQL chaque nuit**, envoyée automatiquement par Coolify vers **Neon Object Storage**, chiffrée, conservée 30 jours (plus une sauvegarde mensuelle conservée 12 mois).
- **Archivage continu des journaux PostgreSQL** (WAL, avec wal-g ou pgBackRest) vers le même stockage : en cas de panne, on perd au plus quelques minutes de données.
- Fichiers déjà hors du VPS (Neon Object Storage).
- **Restauration testée une fois par mois** sur la préproduction. Une sauvegarde jamais restaurée n'est pas une sauvegarde.
- Objectifs : perte de données maximale 5 minutes, remise en service en moins de 4 heures sur un nouveau VPS (procédure écrite : installer Coolify, restaurer la base, redéployer depuis GitHub).
- Les sauvegardes hebdomadaires gratuites de Hostinger (incluses dans le plan) viennent en complément, pas en remplacement.

### 11.11 Coûts mensuels prévisibles

| Poste | Coût |
|---|---|
| VPS Hostinger KVM 2 | Déjà payé jusqu'en 2028 |
| Nom de domaine | Déjà acquis |
| Neon Object Storage (fichiers + sauvegardes) | [À VÉRIFIER : quota gratuit et tarif] |
| Compte développeur Apple (app iOS) | [À VÉRIFIER : tarif annuel] |
| E-mails transactionnels | Sendpulse (15000 emails/mois)  |
| FCM | Gratuit |
| Sentry, Uptime Kuma, Coolify | Gratuit |
| App mobile | APK hébergé dans notre stockage ; iOS sur l'App Store |
| Capacitor, mises à jour de l'app (mécanisme maison) | Gratuit |
| WhatsApp Business | Par message envoyé, selon le pays et le type [À VÉRIFIER sur la grille Meta] |
| KPay | Commission par paiement d'abonnement  |

### 11.12 Qualité et tests

- Tests unitaires sur les règles métier : statuts, calculs de la section 9, stock, archivage, purge, créneaux horaires.
- **Tests de l'analyseur de messages WhatsApp** sur un corpus réel (annexe C), enrichi à chaque message mal reconnu pendant le pilote.
- Tests de bout en bout : coller → créer → affecter → lancer → livré sur le téléphone → versement → relevé → reversement.
- App livreur testée sur au moins trois téléphones Android réels d'entrée de gamme (dont un Android 8) et sur iPhone, en 3G simulée et en mode avion.
- Environnements : local (Docker Compose), préproduction (Coolify, branche `develop`), production (branche `main`).

### 11.13 Dépôt, applications et hébergement (décision du 19 novembre)

Un seul dépôt GitHub, plusieurs applications **complètement séparées**, chacune déployée seule :

| Dossier | Application | Hébergement | Accès à la base |
|---|---|---|---|
| `apps/site` | Site public, page de téléchargement de l'app livreur, page d'état (maintenance), **portail des affiliés** | Hostinger (hébergement web) | **Aucun**. Appels à l'API uniquement. |
| `apps/app` | Back-office des agences, espace partenaire, API, authentification (Better Auth) | VPS (Coolify) | Oui, réseau privé |
| `apps/admin` | Console d'administration | VPS (Coolify), sous-domaine distinct | Oui, réseau privé, rôle de base dédié |
| `apps/driver` | App livreur (Capacitor, Android et iOS) | APK téléchargé depuis le site public, App Store pour iOS ; fichiers de mise à jour servis depuis Neon Object Storage | Aucun. Appels à l'API uniquement. |
| `apps/worker` | Tâches, push, e-mails, contrôles (aucun PDF) | VPS | Oui, réseau privé |
| `apps/realtime` | WebSocket | VPS | Oui (écoute `NOTIFY`) |
| `packages/*` | Règles métier, schémas, traductions, interface commune | — | — |

Règles :
- **La base n'a aucun port ouvert sur Internet** ; le pare-feu ne laisse passer que 22 (SSH par clé), 80 et 443 vers Traefik.
- Le site public peut tomber ou être piraté sans exposer une seule donnée : il ne détient aucun secret de base.
- Chaque application a ses propres variables d'environnement ; un secret n'est donné qu'à l'application qui en a besoin.
- Recherche de la vitesse maximale partout : rendu serveur ou statique, JavaScript minimal par page, images optimisées, cache HTTP, compression, polices locales.

---

## 12. Exigences non fonctionnelles

| Exigence | Cible |
|---|---|
| Disponibilité | 100 % par mois sur 6 h – 22 h |
| Délai d'arrivée d'une commande lancée sur le téléphone du livreur | Le plus vite possible : < 250 ms visés côté serveur, délai de FCM / APNs mesuré |
| Mise à jour d'un statut chez l'agence | < 250 ms après réception par le serveur |
| Pipeline | Affichage < 0.5 s avec 300 commandes |
| Premier affichage du back-office | < 0.5 s en 4G au Cameroun |
| App livreur | < 10 Mo ; démarrage 0,1 s visé ; < 10 Mo de données par jour |
| Charge du serveur | Minimale : documents, rapports et exports produits dans le navigateur ; aucune tâche planifiée non essentielle |
| Hors ligne livreur | Une journée d'actions conservée sans réseau |
| Intégrité financière | Contrôle automatique quotidien de la cohérence des écritures, alerte en cas d'anomalie |
| Traçabilité | 100 % des actions sensibles journalisées |
| Conservation | Pipeline filtré chaque jour à 5 h ; après 90 jours, tout ce qui n'est ni financier ni critique est supprimé ; chiffres et lignes d'argent conservés pour toujours |
| Sauvegarde | Perte maximale 5 min ; reprise < 4 h |
| Capacité | Plusieurs centaines d'agences de la cible sur le VPS actuel, sans changement d'architecture |

---

## 13. Données personnelles et réglementation

### 13.1 Le statut des agences

- **Cameroun** : titre d'exploitation du MINPOSTEL pour l'activité de courrier et colis. Fin 2020, seuls 25 opérateurs privés étaient en règle.
- **Côte d'Ivoire** : licence ou autorisation de l'ARTCI ; identification des coursiers par La Poste depuis 2026.
- **Autres pays** : [À VÉRIFIER] pays par pays, au fur et à mesure de l'ouverture commerciale.

Le logiciel ne contrôle pas la licence de ses clients.

### 13.2 Protection des données personnelles

- **Rôles** : l'agence est responsable de ses données (clients finaux, livreurs, partenaires) ; la plateforme est sous-traitante. Conditions d'utilisation et politique de confidentialité acceptées à l'inscription (7.1).
- **Minimisation** : le téléphone et le lieu du client final, rien d'autre d'obligatoire.
- **Effacement automatique** du détail personnel 90 jours après archivage (8.13). C'est un vrai argument de conformité.
- **Consentement distinct** pour les messages WhatsApp commerciaux.
- **Hébergement au Brésil** (VPS) et fichiers chez Neon : vérifier pour chaque pays si la loi encadre le transfert de données hors du territoire, et le mentionner dans la politique de confidentialité. [À VÉRIFIER]
- La liste noire de clients reste interne à chaque agence.
- L'assistant du support ne reçoit jamais de données de commandes.

### 13.3 Argent

La plateforme ne détient ni ne transfère jamais l'argent des agences ni des partenaires : elle enregistre ce que les agences font elles-mêmes. Seuls les abonnements transitent par KPay, vers le compte de la plateforme.

---

## 14. Plan de réalisation

### 14.1 Phase 0 — Fondations (2 semaines)

1. **Serveur** : Coolify installé, domaine et sous-domaines (`app.`, `api.`, `rt.`, `staging.`), PostgreSQL 17, sauvegardes vers Neon Object Storage **et une restauration testée**, supervision.
2. **Notification sonore** : prototype Capacitor + FCM sur 5 téléphones réels de livreurs (dont Tecno, Itel, Infinix, un Android 8) et un iPhone, app fermée, écran éteint.
3. **Mises à jour sans réinstallation** : prototype du mécanisme maison (manifeste signé, application au démarrage, retour arrière) et mesure du démarrage (objectif 0,1 s).
4. **Authentification** : Better Auth avec Google, Apple, e-mail + code ; plugin code d'activation livreur ; jeton Bearer pour l'app ; liste et révocation des sessions.
5. **KPay** : identification du bon prestataire, compte de test, paiement de bout en bout en mode test.
6. **Latence** : mesure depuis Douala et Yaoundé vers le VPS, en 3G et 4G.

### 14.2 Phase 1 — MVP (8 à 10 semaines)

| Lot | Contenu |
|---|---|
| 1. Socle | Monorepo, schéma, RLS, inscription (pays, devise, fuseau, langues), onboarding, utilisateurs et permissions, sessions |
| 2. Commandes | Formulaire, **analyseur WhatsApp**, pipeline, minuteurs, heures, statuts, report, recherche |
| 3. App livreur | Android et iOS : connexion par code, réception sonore, fiche, Livrée / Annulée / Échec, hors ligne, Mon activité, partage de l'app, page de téléchargement, mises à jour sans réinstallation |
| 4. Argent | Caisse des livreurs, relevés PDF (générés dans le navigateur) + WhatsApp, reversements, contestations |
| 5. Partenaires et stock | Fiches, classement, statistiques, produits, mouvements, bons de réception, inventaire |
| 6. Expéditions et retours | Types de commande, frais d'expédition, marge |
| 7. Pilotage | Tableau de bord, statistiques permanentes, archivage 5 h (filtre), purge 90 j, journal, gestion RH et commissions facultatives |
| 8. Plateforme | Abonnement KPay, parrainage, console admin, support (chat + FAQ), modèles de documents, messages WhatsApp |
| 9. Espace partenaire | Trois écrans facultatifs (8.9), en dernier |

Ordre : 1 → 2 → 3 → 4, puis le reste. Le pilote peut démarrer dès la fin du lot 4.

### 14.3 Phase 2 — Pilote (4 à 6 semaines)

- 2 à 3 agences de la cible (agences établies de 4 à 12 livreurs, une ville, plus une petite agence pour tester l'Essentiel), dont une avec du stock et une qui fait des expéditions.
- Gratuit pendant le pilote contre un point hebdomadaire.
- **À mesurer** : taux d'échec réel et motifs ; temps de saisie (collage contre saisie manuelle) ; taux de reconnaissance de l'analyseur WhatsApp ; écarts de caisse ; téléphones des livreurs ; prix acceptable.

### 14.4 Indicateurs de réussite du MVP

| Indicateur | Cible |
|---|---|
| Commandes passées par le logiciel | > 90 % des commandes de l'agence |
| Commandes créées par collage WhatsApp sans correction | > 70 % |
| Livreurs qui utilisent l'app chaque jour | 100 % |
| Relevés envoyés depuis le logiciel | > 90 % des soirs |
| Agences pilotes prêtes à payer | Au moins 2 sur 3 |

---

## 15. Risques principaux

| Risque | Probabilité | Impact | Réponse |
|---|---|---|---|
| Les agences restent sur WhatsApp + cahier | Élevée | Élevé | Collage WhatsApp plus rapide que la recopie ; relevé du soir prêt en un clic ; aucune obligation pour les partenaires |
| L'analyseur reconnaît mal les vrais messages | Moyenne | Élevé | Corpus de test réel, enrichi pendant le pilote ; champs incertains signalés ; repli par modèle de langage en V1.1 |
| Panne ou perte du VPS | Faible | Très élevé | Sauvegardes externes continues, restauration testée chaque mois, procédure de reprise écrite |
| VPS saturé en cas de succès | Moyenne | Moyen | Seuils de vigilance ; passage KVM 4 ; base déplaçable sans changement de code |
| Notifications bloquées par l'économie de batterie | Moyenne | Élevé | Tests phase 0 ; écran de réglage guidé ; récupération automatique à l'ouverture |
| Livreur qui déclare « livrée » sans livrer | Moyenne | Élevé | Contrôle du cash et des colis au retour ; partenaire informé en temps réel ; journal non modifiable |
| KPay mal identifié ou pays non couverts | Moyenne | Moyen | Vérification en phase 0 ; paiement par carte via KPay facturé en USD (aucun paiement manuel) ; interface de paiement interchangeable |
| Prix trop élevé | Moyenne | Élevé | Formule Essentiel dans la fourchette déclarée, Pro mise en avant ; prix par pays ; essai gratuit |
| Effacement à 90 jours contraire aux obligations comptables | Moyenne | Moyen | Lignes d'argent conservées ; avis d'un expert-comptable |
| Échantillon terrain réduit | Certaine | Moyen | Pilote et entretiens avant d'élargir |

---

## 16. Points à personnaliser et éléments à vérifier

### 16.1 À compléter par le porteur

- Nom du produit, signature, sous-domaines.
- Ton histoire de vendeur qui travaille avec des agences : à écrire avec tes mots pour les présentations.
- Prix des formules par pays.
- Le son de notification de l'app livreur.
- Contenu initial de la FAQ (les 20 questions que les agences poseront en premier).
- Textes des conditions d'utilisation et de la politique de confidentialité (à faire relire).
- Agences pilotes.

### 16.2 À vérifier

| Élément | Comment |
|---|---|
| Quel « KPay » exactement, pays couverts, frais, conditions | Site et commercial du prestataire |
| Transfert de données vers le Brésil (VPS) et vers Neon, pays par pays | Juriste |
| Licence de la version gratuite de Hugeicons | Site Hugeicons, avant installation |
| Quota gratuit et tarif de Neon Object Storage | Documentation et tarifs Neon |
| Version iOS minimale acceptée par Capacitor 8 ; règles de l'App Store pour les mises à jour de la couche web ; tarif du compte développeur Apple | Documentation Capacitor et Apple |
| Durée de conservation comptable (OHADA) | Expert-comptable |
| Transfert de données hors du pays d'origine | Lois de chaque pays, juriste |
| Coût des messages WhatsApp Business par pays | Grille officielle Meta |
| Coût de l'assistant du support | Tarifs du fournisseur choisi |
| Affichage des frais au partenaire avant la fin d'une commande | Agences du pilote |
| Comportement des notifications sur les téléphones des livreurs | Phase 0 |
| Délai de validation de l'App Store (iOS) | Première soumission |
| Quel produit KPay exactement (kpay.site) : pays, devises, frais, mode test, retrait Mobile Money | Documentation et commercial KPay |
| Conversion de la valeur restante lors d'un changement de formule | Simulation sur cas réels avant développement |
| Définition d'une « agence active » (5 commandes lancées sur 7 jours ?) | Données du pilote |
| Montants du parrainage (7 jours / 30 jours) et de l'affiliation (−10 %, −30 %, 10 %) rentables avec les prix Koeda | Simulation financière |
| Délai légal de conservation des factures d'abonnement après suppression d'un compte | Expert-comptable |

---

## 17. Décisions

### 17.1 Tranchées le 17 novembre 2026

| Question | Décision |
|---|---|
| Espace partenaire dans la V1 ? | Oui, **facultatif**, trois écrans, développé à la fin du MVP (8.9) |
| Que devient une commande « Reporter » ? | **Simple trace** ; ressaisie le jour venu, avec un bouton Dupliquer (8.3.6) |
| Que garder après 90 jours ? | Effacer les données personnelles ; **garder les lignes d'argent** et les statistiques (8.13) |
| Qui encaisse pour une expédition ? | **Personne** : rien n'est collecté, les frais deviennent une créance sur le partenaire (8.4.1, 8.7.4) |

### 17.2 Encore ouvertes

| # | Question | Proposition du document |
|---|---|---|
| 1 | « Créer et lancer » en un clic pour les commandes déjà confirmées ? | Oui, en plus de « Créer » (8.3.2) |
| 2 | Mention « Généré avec [Produit] » masquable dans les formules supérieures ? | **Tranché le 20/11 : non, toujours affichée** (8.18) |
| 3 | Formules limitées par nombre de livreurs plutôt que par nombre de commandes ? | Oui (8.15.1) |
| 4 | Le partenaire voit-il les frais d'une commande avant qu'elle soit terminée ? | **Tranché le 20/11 : non, après la fin** ; à revoir après le pilote (8.9) |

### 17.3 Incohérences relevées dans le document (19 novembre 2026)

Ces points étaient à trancher pour que les développeurs ne reçoivent pas deux consignes contraires.

**Tranchés le 19 novembre 2026** (et reportés dans le texte) :

| # | Décision |
|---|---|
| 1 | App livreur en **Capacitor** : très légère, fiable sur les anciens Android, excellente sur les récents |
| 2 | Code d'activation : **10 minutes**, renvoyable |
| 4 | Console d'administration **sur le VPS**, application séparée ; **base privée**, jamais exposée à Internet |
| 7 | **Pays d'Afrique uniquement** pour l'instant |
| 11 | Vitesse et légèreté **maximales** : les cibles de la section 12 restent l'objectif, mesurées en continu dans la console |
| — | Essai gratuit ramené à **14 jours** |
| 5 | Formules : **Essentiel / Pro / Business** partout |
| 8 | Langues : **français et anglais** au MVP, autres langues plus tard |
| 9 | Système ouvert **24 h/24** pour recevoir les commandes ; créneaux de livraison 7 h – 18 h par défaut |
| 10 | App livreur : thème clair et sombre dès la V1, **thème du téléphone par défaut** |
| 12 | Cible : agences établies de 4 à 12 livreurs (**Pro**, mise en avant) ; Essentiel pour les débutants (1 à 3 livreurs) ; Business pour les grandes agences |
| — | Affiliation : −10 % (−30 % avec l'annuel), pas le canal principal du MVP |
| — | Console : **prolonger l'essai** (+14, +30 jours ou libre) pour les agences pilotes |
| — | Portail des affiliés sur le site public (Hostinger), application à part, authentification hébergée par l'application |

**Tranchés le 20 novembre 2026** : 3 (mécanisme maison, aucune limite de nombre ; seule la partie native exige une nouvelle version, 8.5.1), 6 (mention toujours affichée), 10 (sombre dans l'app livreur dès la V1, pas sur le web pour l'instant), 11 (cibles 0,1 s, < 10 Mo, < 250 ms, mesurées), 13 (gestion RH en V1, commission des livreurs facultative), 14 (pas de simulateur de prix dans l'app). Voir « Décisions du 20 novembre 2026 » en tête du document.

Plus aucun point de ce tableau n'est ouvert.

| # | Point | Où | Ce qui coince | Proposition |
|---|---|---|---|---|
| 1 | Technologie de l'app livreur | 1, 4, 10.3, 11.3, 14.1 | « PWA + Capacitor » (1, 10.3), « Expo (React Native) + Capacitor » (11.3), « Android native, iOS en V2 » (4), « prototype Expo » (14.1). Expo et Capacitor sont deux choix différents, on n'utilise pas les deux. | Choisir **Capacitor** si l'objectif est un APK de moins de 10 Mo et des mises à jour sans store (le code web se met à jour à distance, seul le code natif demande un nouvel APK). Le son personnalisé fonctionne aussi en Capacitor, via les canaux de notification Android. |
| 2 | Durée du code d'activation livreur | 7.4, 11.7 | 10 minutes (7.4) contre 24 heures (11.7) | 10 minutes, renvoyable (7.4), et corriger 11.7 |
| 3 | Mises à jour sans jamais réinstaller | 7.4 | Possible pour l'interface et la logique (couche web), pas pour un changement du code natif (nouvelle permission, nouveau son) | L'app vérifie au démarrage et propose le nouvel APK quand c'est nécessaire, téléchargé depuis notre site |
| 4 | Console admin sur Vercel | 11.3, 11.7 | Si la console lit la base du VPS depuis Vercel, la base doit être exposée sur Internet, contraire à 11.7 | La console appelle une **API d'administration** sur le VPS (authentifiée, IP de Vercel autorisée), jamais la base directement |
| 5 | Noms des formules | 8.15.1, 8.18 | Essentiel / Pro / Business (8.15.1) contre Croissance / Réseau (8.18) | Garder Essentiel / Pro / Business partout |
| 6 | Mention « Généré avec Koeda » | 8.15.1, 8.18, 10.3, 17.2 | Supprimée en Pro (8.15.1), « toujours notre signature » (10.3), « non tranché » (17.2) | À trancher une fois |
| 7 | Couverture géographique | 0, 1, 6.1 | « Tous les pays du monde » (0) contre « pays d'Afrique uniquement » (1, 6.1) | Si le monde entier : liste complète des pays, prix USD/EUR hors Afrique (8.17.7) |
| 8 | Langues | 0, 1, 10.7 | « Français, anglais et autres langues populaires » (0) contre « français et anglais » (1, 10.7) | Restio a ajouté l'espagnol sans difficulté ; prévoir `fr`, `en`, puis langues ajoutées par simples fichiers |
| 9 | Plage des créneaux | 8.1.3, 8.3.4 | 3 h – 18 h (8.1.3) contre 7 h – 18 h (8.3.4) | 7 h – 18 h par défaut, modifiable |
| 10 | Mode sombre de l'app livreur | 10.3, 10.5 | V1.1 (10.3) contre V1 (10.5) | À trancher |
| 11 | Disponibilité « 100 % » et push « < 1 s pour 100 % » | 11.5, 12 | Aucun serveur unique ne garantit 100 %, et FCM (Google) ne garantit pas de délai | Cibles réalistes : 99,5 % et < 3 s pour 95 % des push, mesurées dans le monitoring |
| 12 | Cible du MVP | 1, 3.2, 14.3 | 1 à 20 livreurs (1) contre 1 à 10 (3.2, 14.3) | À aligner |
| 13 | Gestion RH | 0 | « Salaires, rôles, charges, primes » dans le tableau des changements, mais aucune section ne le décrit, et 4 place les commissions en V2 | Soit une section dédiée, soit le retirer du tableau |
| 14 | Prix des formules | 8.15.1, 11.4 | 9 900 F l'Essentiel ; vérifier que la commission KPay et la TVA éventuelle laissent une marge | Simulation à faire avec la grille de frais KPay négociée |

## Annexe A — Glossaire

| Terme | Sens dans ce document |
|---|---|
| Agence | Entreprise de livraison cliente du logiciel ; elle paie l'abonnement |
| Partenaire | Client de l'agence : e-commerçant, restaurant, boutique… |
| Client final | Personne qui reçoit le colis |
| Montant à collecter | Total que le livreur encaisse auprès du client final |
| Frais de livraison | Ce que l'agence facture au partenaire pour une commande ; déduit du montant collecté |
| Échec | Le livreur s'est déplacé, la livraison n'a pas eu lieu ; frais facturés |
| Annulation | Commande abandonnée ; rien n'est facturé |
| Expédition | Livraison vers une autre ville via une agence de voyage |
| Pipeline | Écran principal : En attente → En cours → Terminées |
| Lancer | Envoyer la commande au livreur |
| Relevé | Récapitulatif des commandes d'un partenaire avec le net à reverser |
| Reversement | Argent envoyé par l'agence au partenaire |
| Versement | Argent remis par le livreur à la caisse de l'agence |
| Outbox | Table où chaque événement est inscrit avant d'être distribué, pour qu'aucun ne se perde |
| RLS | Sécurité au niveau des lignes : chaque agence ne voit que ses données |
| Coolify | Outil de déploiement installé sur le VPS |

## Annexe B — Sources principales

- Enquête terrain du porteur de projet (4 réponses, Douala et Yaoundé, septembre 2026) et précisions du 17 novembre 2026.
- Rapport de recherche « Logiciel livraison Afrique francophone » (16 novembre 2026).
- Documentation Better Auth, Coolify, Capacitor (Push Notifications, SQLite), Firebase Cloud Messaging, pg-boss.
- Caractéristiques publiques des plans VPS Hostinger (KVM 2 : 2 vCPU, 8 Go, 100 Go NVMe selon Hostinger et les comparatifs de 2026).

## Annexe C — Cas de test de l'analyseur WhatsApp

| # | Entrée | Résultat attendu |
|---|---|---|
| 1 | `Nombre de commande : 1` / `Produit : Powerbank` / `Montant total : 13 900 FCFA` / `Heure de livraison :` / `Lieu de livraison : jouvence` / `Téléphone : +237 6 58 56 06 86` | Quantité 1 · produit « Powerbank » · montant 13 900 · heure vide · lieu « Jouvence » · téléphone +237658560686 |
| 2 | `Nombre de commande : 1` / `Produit : Powerbank` / `Montant total : 12. 9 00 FCFA` / `Heure de livraison :` / `Lieu de livraison: Bonamoussadi` / `Téléphone :+237 6 99 94 91 01` | Quantité 1 · « Powerbank » · **12 900** (séparateurs parasites ignorés) · lieu « Bonamoussadi » (deux-points collé) · +237699949101 (pas d'espace après les deux-points) |
| 3 | Les messages 1 et 2 collés ensemble | **Deux** fiches de commande |
| 4 | `Montant : 15k` | 15 000 |
| 5 | `Tel: 699949101` (agence au Cameroun) | +237699949101 |
| 6 | `Heure de livraison : 15h30` | Créneau 15 h (arrondi à l'heure pleine précédente), signalé pour vérification |
| 7 | Montant absent | Champ vide, mis en évidence, validation impossible |
| 8 | Lieu « biyem assi » avec une zone contenant « Biyem-Assi » à 1 000 F | Lieu reconnu, frais pré-remplis à 1 000 |

Le corpus sera complété avec les vrais messages des agences du pilote (anonymisés).
