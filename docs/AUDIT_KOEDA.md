# AUDIT_KOEDA.md

Mémoire persistante de la mission d'audit (23/11/2026). **À consulter en premier à chaque reprise ; ne pas recommencer depuis le début.**

## Substitutions d'outils (rien n'a été inventé)

- « Desktop Agent » demandé dans la mission → remplacé par le volet navigateur intégré (`mcp__Claude_Browser__*`), seul outil de navigation disponible dans cette session. Mêmes vérifications possibles (navigation réelle, clics, captures, lecture du DOM).
- « Skill de sécurité Cloudflare » → aucun skill nommé ainsi n'est installé dans cette session (vérifié dans la liste des skills disponibles). Audit mené sur les bonnes pratiques OWASP directement, sans ce skill.
- Playwright / Lighthouse : non installés dans le dépôt (aucune dépendance `playwright` ou `lighthouse`) ; non ajoutés sans validation (règle « ne pas ajouter de dépendance sans justification »). Les vérifications se sont faites avec le navigateur intégré et des mesures DOM directes.

## Phase 0 — Inventaire (terminé)

- Architecture : monorepo npm/Turborepo, `apps/{app,admin,driver}` + `packages/{core,db,ui,i18n}` (voir `CLAUDE.md`, `docs/TECHNICAL.md`).
- Référence visuelle : `maquettes/maquette.html` (back-office A-01–A-48, console C-01–C-35, espace partenaire P-01–P-10, app livreur D-00–D-15), toutes validées par le porteur sauf C-29–C-35 (après pilote) et affiliation (pas de maquette).
- Référence fonctionnelle : `docs/CAHIER DES CHARGES KOEDA.md`, **fait foi en cas de conflit** avec toute autre consigne.
- Git : dépôt initialisé, rien commité (normal — le porteur commit lui-même, jamais Claude).

## Phase 1 — Comptes de test (terminé, vérifiés par connexion réelle aujourd'hui)

Mots de passe de test **réinitialisés aujourd'hui** (les anciens n'étaient plus retrouvables, hachés). Mot de passe unique pour les comptes `apps/app` : `KoedaTest2026!`. Mot de passe admin inchangé (déjà connu).

| Compte | Mot de passe | Rôle | Espace | Vérifié |
|---|---|---|---|---|
| `support.test@koeda.test` | `KoedaTest2026!` | Propriétaire (agence « Support Test Livraison ») | Back-office complet | ✅ connecté, tableau de bord réel |
| `armel.partenaire@koeda.test` | `KoedaTest2026!` | Partenaire (« Kanga Shop », agence « Awa Express Livraison ») | Espace partenaire `/p` | ✅ connecté, commandes réelles |
| `console.test@koeda.test` | `Test-10f333636d8e306e` | `super_admin` | Console `/` (localhost:3001) | ✅ connecté avec code OTP (lu en base, `admin.verification`) |
| App livreur (Paul Essomba, `+237690334455`) | — | Livreur actif, agence « Support Test Livraison » | App Capacitor / web | ✅ session déjà active (jeton persistant), données réelles affichées |
| `awa.ndiaye@koeda.test` | `KoedaTest2026!` | Propriétaire (« Awa Express Livraison ») | Back-office | ✅ connexion API vérifiée le 28/11 |
| `moussa@koeda.test` | `KoedaTest2026!` | Membre (modèle personnalisé), même agence | Back-office | ✅ connexion API vérifiée le 28/11 |
| `fatou@koeda.test`, `test1@koeda.test`, `onb2a@koeda.test` | `KoedaTest2026!` | Comptes d'onboarding/tests divers | Back-office | ✅ connexion API vérifiée le 28/11 |

**Revérification du 28/11/2026** : les 7 comptes `apps/app` se connectent (`POST /api/auth/sign-in/email` → 200) ; `console.test@koeda.test` passe l'étape mot de passe (→ demande du code OTP). Données fictives intactes (27 commandes, 9 partenaires, 8 livreurs…), rien n'a été réinitialisé.

**Si « aucun compte ne marche »** (cause constatée le 28/11) :
1. **Docker arrêté → PostgreSQL injoignable** : toute connexion renvoie une erreur 500. Lancer Docker Desktop ; le conteneur `koeda-db-1` redémarre seul (`restart: unless-stopped`) et les données restent dans le volume `koeda_koeda-db`.
2. **Port 3000 pris par un autre serveur** (ex. `php -S 127.0.0.1:3000` d'un autre projet) : `localhost:3000` tombe sur cet autre serveur. Contourner par `http://[::1]:3000` ne suffit pas, car Next 16 refuse alors le client de développement : la page ne s'hydrate pas, le bouton œil et le bouton « Se connecter » restent inertes. Libérer le port : `lsof -nP -iTCP:3000 -sTCP:LISTEN`, puis arrêter le processus étranger.
3. **Erreur 429** : limite de fréquence de Better Auth après plusieurs essais rapprochés ; attendre une dizaine de secondes.

**Important** : `admin.user` contient aussi `vladimirdjiedeu@gmail.com` (`super_admin`) — **ce n'est pas un compte de test, c'est votre compte réel**. Il n'a pas été touché et ne doit jamais être présenté comme compte de démonstration.

## Phase 2 — Audit fonctionnel ciblé (partiel)

- Connexion / déconnexion back-office : ✅ fonctionnelle (bouton de déconnexion testé).
- Connexion espace partenaire : ✅ fonctionnelle.
- Connexion console avec code OTP e-mail (pas d'envoi réel, code lu en base car SendPulse non configuré) : ✅ fonctionnelle.
- App livreur : session persistante confirmée, données de commandes affichées en direct.
- **NON TESTÉ** : onboarding complet, CRUD détaillé par écran, permissions par rôle en détail, états vides/erreurs systématiques, le reste des 48+35+10+16 écrans un par un.

## Phase 3 — Audit visuel vs maquettes (un point réel trouvé)

- **Bandeau de notifications** (`apps/app/components/shell/notification-banner.tsx`) : comportement conforme au **CDC § 7.8**, qui exige un bandeau **permanent et cliquable** tant que les notifications ne sont pas autorisées — **sans croix de fermeture**. La consigne de cette mission (section 7) demandait une croix de fermeture et une réapparition après 24 h, ce qui **contredit le CDC**. Le CDC fait foi : **aucun changement appliqué**, point soumis à votre arbitrage (voir Décisions en attente).
- Le code déclenche bien la demande native `Notification.requestPermission()` (pas un faux écran explicatif), enregistre l'abonnement Web Push si accordée, et affiche l'aide par navigateur si refusée — conforme sur tous les autres points de la section 7.
- **NON TESTÉ** : comparaison pixel par écran du reste de l'application (fait au lot « app livreur » lors d'une session précédente, voir `CLAUDE.md` journal du 22/11 ; pas refait ici pour le back-office/console/partenaire).

## Phase 4 — Responsive (NON TESTÉ dans cette mission)

Non réalisé faute de temps dans cette passe. Fait précédemment pour l'app livreur uniquement (360/375/393/412, clair/sombre, sans débordement).

## Phase 5 — Qualité (terminé)

- `npm run lint` : ✅ 0 erreur (7 workspaces).
- `npm run typecheck` : ✅ 0 erreur (6 tâches Turborepo réussies).
- `npm test` : ✅ 109/109 tests passés, 25 fichiers (après redémarrage de Docker Desktop, tombé en panne deux fois pendant cette session — aucun lien avec le code).
- `npm audit` : 4 vulnérabilités modérées, dev uniquement (`drizzle-kit`/`esbuild`), voir `SECURITY_AUDIT.md`.

## Phase 6 — Sécurité (rapport livré, aucune correction appliquée)

Voir `SECURITY_AUDIT.md`. Deux anomalies (S1 en-têtes HTTP manquants, S2 dépendance dev modérée). **Audit statique et vérifications ciblées uniquement** — pas de test d'intrusion actif (rien n'est en ligne).

## Phase 7 — Séparation des applications (observé, pas vérifié en profondeur)

- `apps/app` et `apps/admin` : secrets Better Auth distincts (`BETTER_AUTH_SECRET` ≠ `ADMIN_AUTH_SECRET`), rôles PostgreSQL distincts (`koeda_app` RLS complète vs `koeda_admin_ops` lecture étendue/écriture limitée), ports distincts (3000/3001) — confirmé par lecture de `ENVIRONMENT.md` et des schémas.
- **NON TESTÉ** : aucun VPS/Coolify n'existe encore, donc l'isolation réseau réelle (ports exposés, domaines) n'a pas pu être vérifiée en conditions réelles.

## Phase 8 — Documentation et déploiement (partiel)

- `ENVIRONMENT.md` : ✅ créé.
- `SECURITY_AUDIT.md` : ✅ créé.
- `DEPLOYMENT.md` et script de déploiement : **PAS ENCORE FAITS** — prochain point de reprise.

## Décisions tranchées par le porteur le 23/11

1. **Bandeau de notifications** : croix de fermeture ajoutée ; accepter, refuser ou fermer masquent le bandeau de la même façon. CDC § 7.8 et `docs/TECHNICAL.md` mis à jour pour refléter la décision (remplace le bandeau permanent).
2. **Icône de notification** (`Notification03Icon`, cloche simple) : remplacée par `BellRingIcon` partout (5 fichiers), jugée pas assez illustrative. `DESIGN.md` mis à jour.
3. **S1 (en-têtes de sécurité HTTP)** : corrigé, voir `SECURITY_AUDIT.md`.
4. **S2 (`drizzle-kit`/`esbuild`)** : correctif testé et annulé (casse `drizzle-kit generate`), voir `SECURITY_AUDIT.md`.

## Corrections supplémentaires du 23/11 (retours directs du porteur, en direct dans l'app)

- **Icône de la cloche de notifications** : `Notification03Icon` → `BellRingIcon` (5 fichiers), jugée pas assez illustrative.
- **Bug confirmé** : « Créer et lancer » sans livreur semblait cliquable (opacité désactivée à 85 % au lieu des 45 % de DESIGN.md) — corrigé et vérifié par un vrai essai de création sans livreur (`SUPP-00011 créée.` sans livreur assigné).
- **« Nouvelle commande »** : ce n'est pas une page de navigation permanente dans la maquette (A-13 n'a que Tableau de bord / Pipeline / Archives). Lien retiré du menu, une croix (haut) et un bouton Annuler (bas) ramènent en arrière.
- **Bouton « Sons activés »** retiré (jugé inutile) ; le son reste toujours actif.
- **Notices et bannières** (`Banner`, 11 écrans) : disparaissent seules après 2 s + croix de fermeture, sauf les avertissements qui demandent une action (doublon, liste noire, stock), qui restent affichés jusqu'à la décision de l'utilisateur.
- **Confirmations « Marquer en échec » / « Annuler la commande »** : icône + halo rouge, titre centré, bouton « Annuler » — conforme à la maquette 19 (confirmation destructive) et à A-17.
- Lint, typecheck et les 109 tests repassés après chaque lot de changements : tout au vert.

## Points soulevés non traités (ambiguïté ou hors cadre immédiat)

- **Barre de recherche ⌘K** (visible dans la maquette, sous le nom de l'agence, dans le menu latéral) : absente du back-office actuel. C'est une fonctionnalité à part entière (que chercher : commandes, partenaires, livreurs ? résultats, raccourcis clavier...), pas juste un déplacement de bouton — non construite faute d'un périmètre validé.
- **Onglets Livraison / Expédition / Retour** sur « Nouvelle commande » : une capture annotée d'une croix dessus a été reçue, mais ces onglets existent bien dans la maquette A-15 au même endroit. Possible visée imprécise de l'annotation ou un autre besoin (CDC fait foi en cas de conflit avec une maquette) — non retiré, à clarifier.
- **Résumé affiché dans « Marquer en échec »** : la maquette montre le nom du client (`Sérum éclat × 1 · Bépanda · Serge Tchouta`), l'app montre le montant et le livreur (`Plateau poulet DG × 1 · Akwa · Rue Joss · 6500 FCFA · Paul Essomba`) — différence de contenu, pas seulement de style ; non changé, à valider.

## Phase 15 — Lot de retours directs du porteur (23/11, suite de session)

Retours donnés en direct dans l'app (16 captures annotées + dictée), traités dans l'ordre effort/risque croissant :

- **Onglets Livraison/Expédition/Retour trop larges** (« Nouvelle commande ») : cause réelle = `.stack-16` (grille CSS) étire `.seg2` par défaut (`justify-items: stretch`) ; corrigé avec `justify-self: start` sur `.seg2`. Les onglets eux-mêmes sont conservés (pas retirés).
- **Caisse / Relevés — « Changer de jour »** : remplacé le widget natif du navigateur par un petit calendrier maison (`day-picker.tsx`, partagé par `cash-day.tsx`, `cash-driver.tsx`, `statements.tsx`), limité aux 60 derniers jours. Bug trouvé et corrigé en testant (date invalide si `day` contenait déjà `-01`).
- **Relevés — empilement responsive** : `.pgh` en `≤760px` centre maintenant son dernier enfant au lieu de l'étirer.
- **Reversements — bouton d'annulation du reçu** : le bouton rouge dit désormais « Confirmer » (au lieu de dupliquer « Annuler »).
- **Paramètres › Mon compte** reconstruit pour suivre la maquette A-48 (carte Profil unique : nom en un seul champ, téléphone, e-mail ; carte Connexion et sécurité : mot de passe, Google/Apple si configurés, appareils) ; le bouton « Changer d'e-mail » garde sa position et son mécanisme (code à 6 chiffres) inchangés, comme demandé. Liaison Google/Apple ajoutée (`authClient.linkSocial`/`unlinkAccount`, déjà configurés dans Better Auth — aucune nouvelle dépendance) ; non testée en conditions réelles faute d'identifiants OAuth en local (les deux lignes restent masquées tant que `GOOGLE_CLIENT_ID`/`APPLE_CLIENT_ID` ne sont pas renseignés, donc rien d'inventé n'est montré à l'utilisateur). **Changement de photo volontairement NON construit** : aucun stockage de fichiers n'existe encore dans le code (`Neon Object Storage` non branché) ; l'ajouter maintenant aurait été une fonctionnalité hors périmètre de cette demande.
- **Abonnement — « Voir tout ce qui est inclus »** : état `open` remonté au parent, toutes les cartes de formule s'ouvrent ensemble pour permettre la comparaison.
- **Paramètres › Notifications** reconstruit sur la maquette A-47 : interrupteurs `.tgl` (au lieu de cases à cocher natives), pastille « Activées/Bloquées ». En vérifiant la maquette colonne par colonne, la matrice de canaux disponibles par évènement ne correspondait pas (ex. « Écart de caisse » : son manquant, e-mail présent à tort) ; corrigée pour coller exactement à A-47.
- **Motifs** : case à cocher + texte « Proposé » remplacés par un interrupteur `.tgl` seul (boutons Modifier conservés, jugés pertinents par le porteur).
- **Paramètres › Général créé** (A-30, manquait entièrement) : identité de l'agence (nom/ville modifiables via un petit dialogue ; pays/devise/fuseau non éditables ici, risque sur les données historiques), plage d'heures de livraison, rappel du relevé du soir, seuil d'alerte, préfixe des commandes, son des nouvelles commandes (réglage par agence, décision confirmée par QCM), langue (par utilisateur, déjà géré par le cookie `NEXT_LOCALE`, remis en forme façon maquette). **Migration de base de données** : 5 colonnes ajoutées à `agencies` (`delivery_hour_start/end`, `statement_reminder_hour`, `wait_alert_minutes`, `order_sound_enabled`) + contraintes `CHECK`, validée par QCM avant écriture puis appliquée en local (`npm run db:migrate`, migration `0019_damp_jimmy_woo.sql`, purement additive). Nouvelle route `PATCH /api/agency` (propriétaire uniquement, pas de permission dédiée créée — à visiter si le CDC en définit une). Page et lien de menu réservés aux propriétaires (`m.member.isOwner`) faute de permission `settings.general` existante.
- **Sélecteur de langue retiré de la barre du haut** (back-office authentifié uniquement) : l'icône de support prend sa place ; conservé sur les pages de connexion/inscription et dans la barre mobile.
- **Déconnexion** : confirmation déjà ajoutée plus tôt dans la session (`SignOutButton`), réutilisée telle quelle dans Mon compte.
- `/settings` redirige maintenant vers `/settings/general` pour les propriétaires, vers `/settings/account` pour les autres membres.
- Lint, typecheck (tous les packages) et les 109 tests : au vert après ce lot.

**NON TESTÉ** : la liaison Google/Apple (aucun identifiant OAuth en local) ; le responsive 360–1920px de ces écrans (seul ~800px a été vérifié dans le navigateur) ; validation croisée heures de livraison/alerte avec le reste du produit (pipeline, rappels) qui ne lit pas encore ces nouveaux réglages — ils sont stockés mais pas encore consommés ailleurs.

## Phase 16 — Revue écran par écran contre les maquettes, en cours (23/11)

- **Équipe et RH (A-33–A-36)** : le sous-menu était une barre horizontale (`.subnav`), pas le rail d'icônes de la maquette. Reconstruit avec `.setgrid.ionly`/`.setnav.ionly` (réutilise le composant de Paramètres, nouvelle variante icône-seule avec infobulle au survol) ; fil d'ariane « Pilotage / Équipe et RH » ajouté aux 4 écrans.
- **Paie du mois (A-34)** : bouton « Ajouter une prime » manquant (ajouté, dialogue réutilisant l'API existante) ; lien « Modifier » manquant sur la commission (ajouté, réutilise le dialogue de Salaires et primes) ; aucun état vide quand personne n'a de salaire/prime (ajouté).
- **Fiche partenaire (A-20)** : aucun bouton de retour. Fil d'ariane cliquable « Réseau / Partenaires » ajouté (classe `.crumb`, absente du CSS, ajoutée). Même correctif sur la fiche de caisse d'un livreur (A-24). Les onglets Commandes/Relevés/Reversements/Stock de la maquette restent non construits (notés dès l'origine comme un lot à part) — **à confirmer avec le porteur si ce lot démarre maintenant**.
- **Bug financier corrigé** : le relevé d'un partenaire en solde négatif affichait « VOUS DEVEZ À [NOM DE L'AGENCE] » — sens inversé (laissait croire que l'agence devait de l'argent au partenaire, alors que c'est l'inverse). Corrigé en « [PARTENAIRE] DOIT » ; propagé à l'écran, au PDF et au partage WhatsApp (une seule fonction `totals()` alimente les trois).
- **Relevés, responsive mobile** : le détail du relevé se plaçait à côté de la liste des partenaires au lieu d'en dessous, car un style en ligne (`gridTemplateColumns`) écrasait toujours la règle mobile (`@media max-width:760px`), quelle que soit la largeur d'écran. Même bug trouvé et corrigé sur 4 autres écrans qui partagent le même composant (`new-order.tsx`, `money.tsx` ×2, `stock-view.tsx`, `stats-view.tsx`) : remplacé par des classes CSS (`.left3`, `.st-grid`) qui respectent le point de rupture mobile.
- **Menu « ⋯ » des livreurs** : vérifié après correctif — Modifier/Nouveau code/Suspendre/Supprimer s'affichent proprement, pas de chevauchement constaté dans ce test (à reconfirmer sur un poste large comme celui du porteur si le problème persiste).
- **Données fictives ajoutées** (accord du porteur, en local uniquement) : 4 partenaires (pharmacie, restaurant, boutique avec stock, partenaire archivé), 4 livreurs (actif, suspendu, en attente), 3 fiches salariales, 3 numéros de reversement, 5 produits avec réceptions de stock (Fraîcheur Market, Mbeuk Pharma) pour tester Équipe et RH, Partenaires, Livreurs et Stock avec des écrans remplis plutôt que vides.

## Prochain point de reprise

1. Continuer la revue écran par écran (Partenaires, Livreurs, Caisse, Stock, Statistiques, Console, espace partenaire) — seuls Équipe et RH, Paie du mois, Fiche partenaire et Relevés ont été comparés en détail aujourd'hui.
2. Décider avec le porteur si les onglets Commandes/Relevés/Reversements/Stock de la fiche partenaire (A-20) se construisent maintenant.
3. `DEPLOYMENT.md` + script de déploiement (§12 de la mission) — non commencé.
4. Audit responsive complet (360→1920) — seuls mobile (375px) et ~800px ont été vérifiés.
5. Faire consommer par le reste du produit les nouveaux réglages de `Paramètres · Général` (plage horaire, heure du rappel, seuil d'alerte) — stockés mais pas encore branchés ailleurs.
6. `README.md` racine (comment fonctionne l'app, captures d'écran) — demandé plus tôt dans la session, pas encore fait.

## Phase 17 — Corrections et alignement sur les maquettes (28-29/11)

Demandes du porteur du 28/11, traitées dans l'ordre : composants communs, bugs, notifications, écrans par espace. Décisions prises par formulaire : SSE gardé (pas de WebSocket), Stock = liste des partenaires d'abord, file du livreur la plus ancienne en haut, frais d'agence de voyage acceptés même au-delà des frais facturés (marge négative), indicatif sélectionnable dans l'app livreur (Cameroun par défaut), liste d'e-mails admin de la console reportée.

**Bugs corrigés (vérifiés)**
- Frais d'agence de voyage bloquants : contrainte de base et contrôle d'API retirés (migration `0020`).
- Code livreur collé (« 382 914 ») : seuls 5 chiffres entraient (limite de 6 caractères appliquée avant le retrait de l'espace).
- Bon de réception : « ce produit existe déjà » à chaque envoi — compteur des numéros de bon resté à 0 alors que les bons 1 et 2 existaient (données fictives) ; compteur recalé, message d'erreur réservé au vrai doublon de nom. Formulaire refait selon A-28 (quantités −/+, aperçu du bon, Annuler + Enregistrer).
- Support : « destroy is not a function » — un effet renvoyait la promesse de `scrollIntoView()` des navigateurs récents ; corrigé. Envoi et réception testés.
- Commande reportée dupliquée : quitte « Reportées récemment ».
- « Créer et lancer » n'écrivait pas la sortie de stock ; corrigé et données de test rattrapées.
- App livreur : la première commande de la journée arrivait sans son ni message ; corrigé. Réception en direct vérifiée (commande créée au back-office → affichée chez le livreur sans recharger).
- Menu « ⋯ » coupé dans les tableaux : position fixe, il sort du tableau.
- Prénom/Nom collés à l'inscription : le champ débordait de sa colonne.

**Alignement sur les maquettes** : Nouvelle commande (A-15, deux colonnes, type en haut à droite, croix conservée), pipeline (compteurs encadrés, pastille rouge), tableau de bord (icônes des indicateurs), relevés (bandeau pleine largeur, « MONTANT DÛ »), reversements (numéro copiable), caisse livreur (A-24), partenaires (A-19 : Type, Statut, Exporter), fiche partenaire (A-20), formulaire partenaire (deux colonnes), livreurs (A-21/A-22 : statuts, colonne Application, panneau d'ajout, code copiable), stock (liste puis A-27), statistiques (A-44), équipe (matrice A-33), paramètres (langue, e-mail), app livreur (file, indicatif). Fils d'ariane ajoutés. Fond flouté et copie animée partout.

**Tests** : lint et types au vert ; 110/110 tests (dont mise en forme du numéro du livreur).

**NON TESTÉ / reste à faire**
- Push sur le téléphone du livreur application fermée : passe par Firebase (FCM), non branché — projet Firebase et `google-services.json` à fournir par le porteur.
- Bouton « Partager l'application » (Livreurs) : affiché seulement si `PUBLIC_SITE_URL` est renseigné (lien `/livreur` du site public, pas encore construit).
- Champ téléphone de l'app livreur : compilé et testé unitairement, pas vu à l'écran (déconnexion du livreur de test évitée).
- Boutons Google/Apple des maquettes A-01/A-02 : masqués tant que les identifiants OAuth ne sont pas fournis.
- Capture d'écran du reversement (A-26) : pas de stockage de fichiers branché.
- `allowedDevOrigins` : pris en compte au prochain redémarrage des serveurs de développement.
- Note du bon de réception de test n° 3 contenant un libellé de test : table en ajout seulement, laissée telle quelle (base locale).
- Liste d'e-mails admin de la console (`ADMIN_EMAILS`) : plan validé, développement reporté à la demande du porteur.

## Phase 18 — Refonte livreur, onboarding, partenaire, console (29/11, en cours)

**Fait et vérifié dans le navigateur**
- Maquettes de l'app livreur refaites (D-00 à D-15, D-04 gardé) d'après la référence du porteur : indigo Koeda, clair par défaut et sombre en option, boutons selon DESIGN.md § 5.1 (Livrée = principal, Échec = destructif en contour, Annulée = secondaire), commande reçue = « En route », recherche et filtres sur Commandes, options inutiles retirées (son, œil, mode silencieux). Générateur : `maquettes/refonte_livreur.py`. Itinéraire retiré, barre d'origine rétablie, boutons et champs rayon 12 ; **validées le 29/11 et codées** (`apps/driver`, styles `src/v2.css`).
- Flou derrière toutes les fenêtres : la règle existait mais le compilateur CSS ne gardait que `-webkit-backdrop-filter` (ignoré par Chrome) ; ordre corrigé partout.
- Pastille rouge du Pipeline = commandes en attente (en direct).
- Copie animée sur tous les boutons « Copier » (reversements, fiche partenaire, lien d'invitation, numéro de l'espace partenaire).
- Onboarding : étape « Vos livreurs » (A-08) ajoutée (migration `0021`, `onboarding_drivers_at`), 6 étapes, « Retour » sur les étapes facultatives, « FR » court, textes A-07 alignés, A-09 à plat (opérateur en liste), A-10 refait (tuiles reconnu / à vérifier / à saisir, « Créer la commande »).
- Espace partenaire : cloche réelle (notifications livrée / échec, `notifyPartnerClosed`, règle RLS `80_partner.sql`), compteur « Mes commandes », onglet « Toutes », « Mon argent » selon P-06 (grande carte, numéro copiable, derniers reversements).
- Support pour les partenaires et les livreurs (migration `0022`, RLS partenaire, test `partner.test.ts`), auteur affiché dans la console.
- Console : menu complet (Comptes, Retours d'onboarding, Analytique, Affiliation « Plus tard », Centre d'alertes ; compteurs support et erreurs), recherche sous le logo, palette ⌘K (C-04) sur fond flouté avec groupes, surlignage et clavier.

- Console refaite d'après les maquettes (29/11) : coque (icônes identiques, période, cloche d'alertes, menu mobile), C-01/C-02, C-03, C-05, C-06 à C-10, C-11 (nouvelle, coupure de sessions journalisée : droits `85_admin.sql`), C-12, C-13, C-14 (lecture seule tant que le worker manque), C-15.

- Console C-16 à C-35 faite (29/11) : support en boîte de réception, FAQ en tiroir et questions sans réponse, monitoring (santé, erreurs, détail), maintenance par partie et programmable, suppression définitive (sans l'effacement, attendu du worker), journal filtrable, réglages en 5 sections, analytique, centre d'alertes (vérifié de bout en bout), retours d'onboarding, pilotage technique et journaux (en attente du worker).

**Reste à faire** : effacement réel des agences et tâches planifiées (worker) ; push, image et WhatsApp du centre d'alertes ; éditeur de versions du questionnaire ; factures PDF de la fiche agence ; pages console manquantes (Comptes C-11, Paiements/KPay C-13–C-14 à vérifier, Suppression C-22, Réglages C-24–C-28 à vérifier, C-29 à C-35), Vue d'ensemble C-03 (icônes, courbe, pays), comparaison écran par écran C-05 à C-28 ; espace partenaire P-01, P-02, P-04, P-05, P-07, P-08, P-09 ; dépôt du logo (A-06, stockage non branché) ; nettoyage du projet (code et dépendances inutiles), formatage, optimisation, sécurité ; tests de bout en bout.
