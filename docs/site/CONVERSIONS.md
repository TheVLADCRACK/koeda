# Statistiques, pixels et conversions

## Mesure d'audience sans cookie

- Le navigateur envoie un signal (`navigator.sendBeacon` → `POST /api/collect`) : page vue, puis durée et profondeur de lecture à la sortie, et les événements `signup_click` (avec l'emplacement : héros, en-tête, menu, barre collante, tarifs, article, simulateur…), `whatsapp_click`, `demo_request`, `apk_download`, `simulation`, `share`.
- Visiteur = `SHA-256(sel du jour ‖ IP ‖ navigateur)`. Le sel est aléatoire, stocké dans `settings`, détruit chaque nuit : deux journées ne peuvent pas être reliées, l'IP n'est jamais enregistrée.
- Exclus : robots connus, IP de `ANALYTICS_EXCLUDED_IPS`, administrateurs qui ont coché « Ne pas me compter » (cookie `koeda_nostats` sur leur appareil).
- Données brutes 395 jours, puis agrégats quotidiens (`analytics_daily`) conservés.

## Identifiant de visite `kv`

Au premier affichage, le site tire un identifiant aléatoire de 32 caractères (aucune donnée personnelle) et garde avec lui les UTM de la page d'arrivée, **en `sessionStorage`** (effacé à la fermeture de l'onglet). C'est mentionné dans la politique de confidentialité et la page Cookies — **à valider par le porteur**.
Au clic sur « Créer mon compte », le lien vers `APP_URL/signup` reçoit `lang`, `plan` (depuis les tarifs), `kv`, `from` (emplacement) et les `utm_*`.

## Confirmation des inscriptions par l'application

1. `apps/app` (page d'inscription) garde `kv` et `plan` dans des cookies de 7 jours (`koeda_kv`, `koeda_plan`).
2. À la **création réelle de l'agence** (`POST /api/onboarding/agency`), l'app appelle `POST {SITE}/api/conversions/signup` (`apps/app/lib/site-conversion.ts`), délai 4 s, jamais bloquant.
3. Corps JSON : `eventId` (`signup-<id d'agence>`), `kv`, `occurredAt`, `plan`, `country`. **Jamais** de nom, d'e-mail, de téléphone ni d'identifiant d'utilisateur.
4. En-têtes : `x-koeda-timestamp` (millisecondes) et `x-koeda-signature` = HMAC-SHA256(`SITE_CONVERSION_SECRET`, `timestamp + "." + corps brut`), en hexadécimal.
5. Le site vérifie la signature (comparaison à temps constant), la fenêtre de 5 minutes, et l'unicité de `eventId` (rejeu ignoré). Il rattache la conversion à la première page vue et au clic d'inscription de ce `kv` (page, emplacement, source, campagne, article), puis envoie `CompleteRegistration` aux API de conversion.

**Désactiver** : vider `SITE_CONVERSION_URL` ou `SITE_CONVERSION_SECRET` dans le `.env` de l'app (rien n'est envoyé), ou changer le secret côté site (toutes les requêtes sont refusées).

## Pixels et API de conversion

- Réglés dans l'admin > Pixels (les valeurs du `.env` servent de défaut). Jetons chiffrés AES-256-GCM, jamais renvoyés au navigateur.
- **Aucun pixel avant consentement** : ils ne sont chargés qu'après « Tout accepter » ou l'acceptation des cookies publicitaires. Retrait du consentement : la page se recharge sans pixel.
- Chaque conversion porte **le même identifiant** côté navigateur (`eventID` Meta, `event_id` TikTok, `client_dedup_id` Snapchat, `event_id` GA4) et côté serveur → déduplication.
- Événements : `PageView`, `ViewContent` (simulation), `Lead` (demande de démo, clic WhatsApp), `CompleteRegistration` (inscription confirmée par l'app), `Download` (APK).
- Serveur : Meta Conversions API, TikTok Events API, Snapchat Conversions API, LinkedIn Conversions API (règle de conversion à renseigner), GA4 Measurement Protocol. Google Ads côté serveur demande l'API Google Ads (OAuth) : la conversion passe par le gtag du navigateur.
- Journal des 30 derniers envois (réponse de la plateforme, jetons masqués) dans l'admin ; bouton « Envoyer un événement de test ».
