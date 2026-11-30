# Guide de l'administration du blog

Adresse : `/blog/admin`. Fonctionne sur téléphone (barre du bas + « Plus ») et sur ordinateur (barre latérale).

## Connexion

1. Votre adresse doit figurer dans `ADMIN_EMAILS` (fichier `.env` du site), puis le compte est créé avec `npm run admin:create -- --email … --name …`.
2. Choisissez votre mot de passe sur « Mot de passe oublié » (code à 6 chiffres reçu par e-mail, 12 caractères minimum).
3. À chaque connexion : e-mail + mot de passe, puis code à 6 chiffres envoyé par e-mail (10 minutes, 5 essais). Après 3 échecs, une vérification anti-robot s'ajoute.
4. Retirer une adresse de `ADMIN_EMAILS` coupe l'accès immédiatement (vérifié à chaque requête). « Compte et sessions » liste les sessions et permet de déconnecter un appareil à distance.

## Écrire un article

- **Nouvel article** → titre, chapeau, texte. Barre d'outils : H2, H3, gras, italique, lien, listes, citation, code, image (médiathèque, texte alternatif obligatoire), tableau, encadrés (Info, Conseil, Attention), blocs d'appel à l'action (Créer mon compte, Simulateur, WhatsApp, Télécharger l'app), rédaction assistée par IA (si la clé est configurée).
- Enregistrement automatique 3 s après la dernière frappe (« Enregistré il y a X s »).
- Panneaux : **Publication** (publier, programmer, brouillon, archiver, aperçu mobile/ordinateur, article de test), **Score SEO** (liste en direct, cannibalisation), **Référencement** (mot-clé, titre SEO, méta-description, adresse, canonique, ne pas indexer, aperçus Google et WhatsApp), **Classement** (catégorie, étiquettes, couverture 1200 × 630), **FAQ**, **Liens internes suggérés**, **Relecture** (commentaires à résoudre avant publication), **Historique des versions** (comparer, restaurer), **Notes internes**.

## Autres écrans

Catégories (ordre par glisser-déposer ou flèches, textes SEO), Médiathèque (envoi 8 Mo max, WebP automatique, EXIF/GPS supprimés, source et licence, usages, suppression bloquée si utilisée), Demandes (statuts, WhatsApp en un clic), APK livreur (envoi, publication, retrait, vérification des en-têtes), Redirections et liens (404 réelles, liens cassés, redirections manuelles), Pixels et conversions, Intégrations (IA, Search Console, e-mail ; clés chiffrées, bouton « Tester »), Statistiques (7/30/90 jours ou période libre, comparaison, export CSV), Compte et sessions.
