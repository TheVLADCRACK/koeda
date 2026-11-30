---
title: Application livreur : ce qu'elle doit faire (et ne pas faire)
slug: application-livreur
category: livreurs
keyword: application livreur
keywords: appli coursier, application de livraison Android, suivi des courses
seoTitle: Application livreur : les fonctions vraiment utiles
seoDescription: Ce qu'une application livreur doit faire pour une agence en Afrique : courses, appel client, encaissement, hors ligne, sans exposer vos marges.
excerpt: Une application livreur réussie se fait oublier : le livreur l'ouvre, voit ses courses, appelle, encaisse, valide. Tout le reste est du bruit sur un petit écran en plein soleil.
tags: application, livreurs, outils
coverAlt: Illustration d'un trajet de livraison suivi étape par étape, comme dans une application
photo: smartphone delivery app hand
notes: À vérifier : liste des fonctions identique à l'application actuelle (activation par numéro et code, hors ligne, frais masqués) ; version Android minimale.
---
Le livreur passe sa journée dehors, sur une moto, avec un téléphone souvent modeste et une batterie qui doit tenir jusqu'au soir. L'application livreur qu'on lui donne doit tenir compte de tout cela. Trop d'applications sont conçues comme des tableaux de bord de bureau, réduits sur un petit écran. Le livreur n'en a pas besoin : il a besoin de savoir où aller, qui appeler et combien encaisser.

## Ce qu'une application livreur doit faire

### Montrer les courses du jour, dans l'ordre

À l'ouverture, le livreur voit ses courses : celles à récupérer, celles en cours, celles terminées. Pour chaque course, l'essentiel en gros caractères : le quartier, le repère, le nom du client, le montant à encaisser.

### Permettre d'appeler le client d'un geste

Le livreur appelle le client plusieurs fois par course : avant de partir, en approchant, devant le portail. Un bouton d'appel direct évite de recopier un numéro, source d'erreurs et de temps perdu.

### Enregistrer l'encaissement

Une fois le colis remis, le livreur indique ce qu'il a encaissé, et comment : espèces ou Mobile Money. Ce chiffre alimente directement la caisse du soir. L'article sur la [caisse du soir](/blog/caisse-du-soir) explique pourquoi c'est décisif.

### Gérer les échecs

Client injoignable, refus, montant insuffisant : le livreur choisit un motif dans une liste courte. Le dispatcher voit l'échec immédiatement et décide de la suite.

### Fonctionner quand le réseau coupe

Les coupures sont fréquentes dans certains quartiers. L'application doit enregistrer les actions même sans connexion et les envoyer dès que le réseau revient. Sinon, le livreur valide sa course, perd le réseau, et l'agence ne le sait pas. Notre article sur la manière de [livrer sans réseau](/blog/livrer-sans-reseau) détaille ce point.

## Ce qu'elle ne doit pas faire

### Afficher ce que le livreur n'a pas à voir

Le livreur n'a pas besoin de connaître vos frais de livraison, vos marges ou ce que vous facturez au partenaire. Ces informations, une fois connues, créent des discussions inutiles (« Tu factures 2 000 F et tu me donnes 500 F ? »). Il voit le montant à encaisser auprès du client, rien de plus.

### Demander un mot de passe compliqué

Un mot de passe oublié, c'est un livreur bloqué un matin. Une connexion par numéro de téléphone et code, envoyé par l'agence, est plus simple et plus sûre pour ce public.

### Être lourde

Un téléphone d'entrée de gamme a peu de mémoire. Une application trop lourde ralentit le téléphone, mange la batterie et finit désinstallée.

> [!tip] Testez l'application sur le téléphone le plus modeste de votre équipe, en plein soleil, avec un gant ou une main occupée. Si elle reste utilisable, elle conviendra à tout le monde.

## La lisibilité en plein soleil

C'est un détail qui ne l'est pas. Un écran clair, des textes fins et des couleurs pâles deviennent illisibles dehors à midi. Une application livreur bien conçue utilise des contrastes forts, de gros caractères et des boutons larges, utilisables d'une main.

## Installer l'application

Beaucoup d'applications de livraison pour les agences africaines sont distribuées hors du Play Store, sous forme de fichier APK. C'est plus rapide à mettre à jour, mais l'installation demande d'autoriser une source inconnue sur le téléphone. Le guide pour [installer une APK](/blog/installer-une-apk) explique les étapes à envoyer à vos livreurs.

## Ce que l'application change pour l'agence

Quand chaque livreur met à jour ses courses depuis son téléphone :

- le [pipeline de commandes](/blog/pipeline-de-commandes) reste juste toute la journée ;
- le dispatcher appelle beaucoup moins ;
- la caisse du soir est préparée à l'avance, livreur par livreur ;
- les partenaires voient l'avancement sans téléphoner.

L'application n'est pas un outil de surveillance : c'est un outil qui évite de reconstruire la journée le soir.

## Choisir une application livreur

Posez ces questions avant de choisir :

1. Fonctionne-t-elle sans réseau ?
2. Est-elle lisible au soleil, sur un petit téléphone ?
3. Masque-t-elle vos frais et vos marges ?
4. La connexion est-elle simple pour le livreur ?
5. Est-elle reliée à votre caisse et à vos relevés, ou faut-il tout ressaisir ?

L'application livreur de Koeda a été conçue autour de ces critères. Vos livreurs la téléchargent depuis la page [application livreur](/livreur).

[[cta:apk]]

## Ce que l'application livreur apporte au livreur lui-même

On présente souvent l'application comme un outil de contrôle pour l'agence. Elle est aussi utile au livreur.

Elle lui évite de noter les adresses sur un papier ou de chercher les messages dans un groupe WhatsApp. Elle garde la trace de ce qu'il a encaissé, ce qui le protège en cas de contestation le soir : il peut montrer chaque course, chaque montant, chaque échec avec son motif. Elle lui permet aussi de connaître sa journée à l'avance et d'organiser son trajet.

Présentée ainsi, l'application est mieux acceptée. Les livreurs qui l'ont adoptée sont souvent ceux qui la défendent ensuite auprès des nouveaux.

Pensez aussi aux mises à jour. Une application qui évolue corrige des erreurs et ajoute des fonctions, mais chaque mise à jour doit être simple à installer. Prévenez les livreurs quand une nouvelle version sort, et vérifiez lors de la caisse du soir que tout le monde l'a installée. Une équipe qui travaille sur des versions différentes finit par avoir des comportements différents, ce qui complique le suivi.

## Les erreurs à éviter au lancement

Le jour où l'agence adopte une application livreur, trois erreurs reviennent souvent. La première : l'imposer sans l'expliquer, par un simple message dans le groupe. La deuxième : garder en parallèle l'ancien fonctionnement, par appels et messages, ce qui laisse aux livreurs le choix de ne pas l'utiliser. La troisième : ne pas vérifier le premier soir que toutes les courses ont bien été validées. Une semaine de rigueur au départ suffit généralement pour que l'application devienne une habitude.

## Questions fréquentes

### L'application fonctionne-t-elle sur iPhone ?
Cela dépend de l'éditeur. Beaucoup de livreurs utilisent Android ; vérifiez ce que propose l'outil choisi avant de l'imposer à toute l'équipe.

### Le livreur peut-il voir les courses des autres ?
Il ne devrait voir que les siennes. C'est plus clair pour lui et plus sûr pour l'agence.

### Que se passe-t-il si le livreur change de téléphone ?
Il installe l'application sur le nouveau téléphone et se reconnecte avec son numéro et un nouveau code fourni par l'agence.
