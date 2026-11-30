---
title: Livrer sans réseau : garder la trace des courses quand la connexion coupe
slug: livrer-sans-reseau
category: livreurs
keyword: livrer sans réseau
keywords: mode hors ligne, coupure internet, application hors connexion, synchronisation
seoTitle: Livrer sans réseau : garder la trace de chaque course
seoDescription: Coupures de réseau, zones blanches, forfait épuisé : comment livrer sans réseau sans perdre la trace des courses ni de l'argent encaissé par vos livreurs.
excerpt: Livrer sans réseau arrive tous les jours : un sous-sol, un quartier mal couvert, un forfait épuisé. L'enjeu n'est pas d'éviter les coupures, mais de ne rien perdre pendant qu'elles durent.
tags: hors ligne, application, livreurs
coverAlt: Illustration d'un trajet en pointillés reliant plusieurs points, comme une liaison interrompue
photo: phone no signal street
notes: À vérifier : description du fonctionnement hors ligne fidèle à l'application (actions mises en file et envoyées au retour du réseau).
---
Un livreur valide sa course devant le client. L'écran tourne, rien ne se passe : pas de réseau. Il range son téléphone et repart. Le soir, l'agence ne trouve aucune trace de la livraison, le partenaire réclame sa commande, et le livreur jure qu'il l'a livrée. Livrer sans réseau est une réalité quotidienne ; ce qui fait la différence, c'est ce que les outils et les habitudes font de ces coupures.

## Pourquoi on doit souvent livrer sans réseau

Les coupures ont plusieurs origines :

- les zones mal couvertes, en périphérie ou dans certains quartiers denses ;
- les immeubles, les sous-sols, les marchés couverts ;
- le forfait de données épuisé en fin de mois ;
- les coupures plus larges du réseau mobile, parfois pendant des heures ;
- la batterie faible qui pousse le livreur à couper les données.

Aucune agence ne contrôle ces causes. Elle peut seulement s'organiser pour qu'elles ne coûtent rien.

## Ce qu'une coupure peut faire perdre

Quand l'application dépend du réseau pour chaque action, une coupure provoque :

- **des courses non validées**, qui restent « en cours » dans le pipeline ;
- **des encaissements non enregistrés**, qui faussent la caisse du soir ;
- **des échecs non signalés**, que le dispatcher découvre trop tard pour organiser une nouvelle tentative ;
- **des doublons**, quand le livreur appuie plusieurs fois et que tout arrive d'un coup au retour du réseau.

Chacune de ces pertes finit en discussion le soir, parfois en litige avec un partenaire.

## Le mode hors ligne : comment il doit fonctionner

Une application conçue pour le terrain enregistre chaque action sur le téléphone, même sans connexion, puis l'envoie dès que le réseau revient. Pour le livreur, rien ne change : il valide, il passe à la course suivante.

Ce fonctionnement suppose quelques garanties :

1. **L'action est enregistrée immédiatement** sur le téléphone, avec son heure réelle.
2. **L'envoi se fait automatiquement** au retour du réseau, sans que le livreur ait à y penser.
3. **Une même action n'est jamais comptée deux fois**, même si le livreur a appuyé plusieurs fois ou si l'envoi a été répété.
4. **Le livreur voit ce qui reste à envoyer**, pour savoir si ses actions sont bien parties.

Le troisième point est le plus important pour l'argent : un encaissement compté deux fois crée un faux écart de caisse, aussi pénible qu'un encaissement perdu.

> [!info] Demandez à l'éditeur de votre application comment elle gère les coupures. Une réponse vague (« ça marche avec le réseau ») est un signal d'alerte pour une agence qui travaille dans des zones mal couvertes.

## Les bonnes habitudes du livreur

Même avec une bonne application, quelques réflexes limitent les problèmes :

- **valider la course devant le client**, même sans réseau, plutôt que d'attendre d'en retrouver ;
- **ne pas désinstaller ou vider les données** de l'application tant que des actions sont en attente ;
- **garder la batterie** au-dessus d'un certain niveau, avec une batterie externe si besoin ;
- **prévenir le dispatcher** par un simple appel quand il entre dans une zone connue pour les coupures, en cas de tournée longue.

Ces habitudes se transmettent pendant la formation. Notre guide pour [former un livreur](/blog/former-un-livreur) les intègre au programme de la première semaine.

## Ce que fait le dispatcher pendant une coupure

Quand un livreur ne donne plus de nouvelles, le dispatcher voit ses courses figées dans le [pipeline de commandes](/blog/pipeline-de-commandes). Plutôt que de paniquer :

1. il vérifie si le livreur est dans une zone connue pour les coupures ;
2. il tente un appel, qui passe souvent même quand les données ne passent pas ;
3. il attend le retour des données avant de conclure à un problème.

Avec l'habitude, l'équipe sait quels quartiers posent problème et à quelles heures. Le suivi décrit dans l'article sur la manière de [suivre ses livreurs](/blog/suivre-ses-livreurs) s'adapte à ces zones.

## La caisse du soir après une journée de coupures

Le soir, avant de compter l'argent, vérifiez que toutes les actions du livreur sont arrivées. Si son téléphone indique des actions en attente, laissez-le se connecter au réseau de l'agence quelques instants. La caisse ne se fait qu'une fois tout synchronisé, sinon les chiffres seront faux.

C'est une étape de quelques secondes, mais elle évite des écarts fantômes. L'article sur la [caisse du soir](/blog/caisse-du-soir) en fait la première étape du contrôle.

## Le cas des livreurs sans forfait

Certains livreurs ont des forfaits limités et coupent leurs données pour économiser. Une application qui fonctionne hors ligne leur convient mieux, puisqu'elle n'a besoin du réseau que par moments.

Pensez aussi à participer au forfait de vos livreurs : quelques centaines de francs par semaine coûtent moins cher qu'une journée de suivi impossible.

## L'application livreur de Koeda

L'application livreur de Koeda fonctionne quand le réseau coupe : les actions du livreur sont gardées sur le téléphone et envoyées dès que la connexion revient, sans doublon. Le livreur continue sa tournée normalement. Vous pouvez la télécharger depuis la page [application livreur](/livreur), et l'article sur l'[application livreur](/blog/application-livreur) détaille les autres fonctions à exiger.

[[cta:apk|Téléchargez l'application livreur de Koeda et testez-la en mode avion.]]

## Questions fréquentes

### Le livreur peut-il valider une course en mode avion ?
Avec une application conçue pour fonctionner hors ligne, oui. L'action est enregistrée et envoyée au retour du réseau.

### Que se passe-t-il si le téléphone s'éteint avant l'envoi ?
Les actions enregistrées sur le téléphone restent généralement en mémoire et partent au redémarrage. Vérifiez ce point avec l'éditeur de votre application.

### Comment savoir si toutes les actions sont arrivées ?
L'application doit indiquer les actions en attente. Faites la caisse seulement quand ce compteur est revenu à zéro.
