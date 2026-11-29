# Firebase Cloud Messaging (FCM) et Web Push (VAPID) : référence

**Date de consultation : 20/11/2026**

## Sources

FCM :
- https://firebase.google.com/docs/cloud-messaging
- https://firebase.google.com/docs/cloud-messaging/llms.txt
- https://firebase.google.com/docs/cloud-messaging/send-message
- https://firebase.google.com/docs/reference/fcm/rest/v1/projects.messages/send
- https://firebase.google.com/docs/reference/fcm/rest/v1/projects.messages
- https://firebase.google.com/docs/reference/fcm/rest/v1/ErrorCode
- https://firebase.google.com/docs/cloud-messaging/send/v2-api
- https://firebase.google.com/docs/cloud-messaging/auth-server
- https://firebase.google.com/docs/admin/setup
- https://firebase.google.com/docs/cloud-messaging/customize-messages/set-message-type
- https://firebase.google.com/docs/cloud-messaging/customize-messages/setting-message-priority
- https://firebase.google.com/docs/cloud-messaging/android-message-priority
- https://firebase.google.com/docs/cloud-messaging/throttling-and-quotas
- https://firebase.google.com/docs/cloud-messaging/scale-fcm
- https://firebase.google.com/docs/cloud-messaging/manage-tokens
- https://firebase.google.com/docs/android/setup

Web Push :
- https://developer.mozilla.org/en-US/docs/Web/API/Push_API
- https://github.com/web-push-libs/web-push

Page en échec : `https://firebase.google.com/docs/cloud-messaging/concept-options` (HTTP 404), remplacée par les pages de priorité, type de message, quotas et montée en charge.

## 1. Architecture

- Deux composants : un environnement de confiance (serveur d'application) qui construit et envoie les messages, et les applications clientes qui les reçoivent.
- Envoi via le **Firebase Admin SDK** ou le **protocole HTTP v1**.
- Ciblage : appareil unique, groupe d'appareils (déprécié, suppression annoncée le 29/09/2027), topic.
- Taille maximale : 4096 octets (2048 pour un topic).
- Identifiant de cible : `fid` (Firebase Installation ID) recommandé ; `token` déprécié mais accepte encore les FID pendant la transition.

## 2. API HTTP v1

```
POST https://fcm.googleapis.com/v1/{parent=projects/*}/messages:send
```

- `parent` : `projects/{project_id}`.
- Corps : `validate_only` (test sans livraison) et `message` (obligatoire).
- Réponse : `name` au format `projects/{project}/messages/{id}`.
- Scopes : `https://www.googleapis.com/auth/firebase.messaging` ou `https://www.googleapis.com/auth/cloud-platform`.
- Permission IAM : `cloudmessaging.messages.create`.

```json
{
  "message": {
    "token": "bk3RNwTe3H0:CI2k_HHwgIpoDKCIZvvDMExUdFQ3P1...",
    "notification": {
      "title": "FCM Message",
      "body": "This is an FCM notification message!"
    }
  }
}
```

En-têtes : `Authorization: Bearer <access_token>`, `Content-Type: application/json`.

### Objet Message
- Cibles exclusives : `token` (déprécié), `fid`, `topic` (sans `/topics/`), `condition`.
- Blocs : `data` (map string → string), `notification` (`title`, `body`, `image`), `android`, `webpush`, `apns`, `fcm_options`, `android_v2` (exclusif avec `android` ; les deux ensemble sont rejetés).

### AndroidConfig
- `collapse_key` : 4 clés actives maximum.
- `priority` : `NORMAL` ou `HIGH` (les exemples JSON utilisent `"high"` / `"normal"`).
- `ttl` : Duration (ex. `"3s"`), 4 semaines maximum et par défaut ; `0` = envoi immédiat.
- `restricted_package_name`, `data`, `notification`, `fcm_options`, `direct_boot_ok`, `bandwidth_constrained_ok`, `restricted_satellite_ok`.

### AndroidNotification
- `channel_id` : le canal doit être créé par l'application avant la réception ; sinon FCM utilise celui du manifeste.
- `sound` : `"default"` ou le nom d'un fichier de `/res/raw/`.
- Autres : `title`, `body`, `icon`, `color`, `tag`, `click_action`, `image`, `notification_priority`, `visibility` (`PRIVATE`, `PUBLIC`, `SECRET`), `proxy` (`ALLOW`, `DENY`, `IF_PRIORITY_LOWERED`), `default_sound`, `sticky`.
- `notification_priority` n'agit que jusqu'à Android 7.1 ; à partir d'Android 8.0, c'est l'importance du canal qui compte.

### Exemple haute priorité Android

```json
{
  "message": {
    "notification": {
      "body": "Purchase exceeding $500 detected",
      "title": "Credit card purchase"
    },
    "data": {
      "purchaser": "Your child",
      "items": "Gravity Defier Sneakers"
    },
    "android": {
      "priority": "high"
    },
    "apns": {
      "headers": {
        "apns-priority": "5"
      }
    }
  }
}
```

### Admin SDK Node.js

```
npm install firebase-admin --save
```

Node.js 22 ou plus requis pour le SDK Admin.

```javascript
import { initializeApp, applicationDefault } from 'firebase-admin/app';

initializeApp({
  // The credential is configured to be the sender project's service
  // account key via the environment variable GOOGLE_APPLICATION_CREDENTIALS
  credential: applicationDefault(),
  projectId: '<TARGET_PROJECT_ID>',
});
```

Envoi à un appareil :

```javascript
// This installation ID comes from the client FCM SDKs.
const fid = 'YOUR_REGISTERED_FID';

const message = {
  data: {
    score: '850',
    time: '2:45'
  },
  fid: fid
};

getMessaging().send(message)
  .then((response) => {
    // Response is a message ID string.
    console.log('Successfully sent message:', response);
  })
  .catch((error) => {
    console.log('Error sending message:', error);
  });
```

- Import de `getMessaging` (depuis `firebase-admin/messaging`) : absent des extraits lus.

Multicast (500 FID ou jetons maximum par appel) :

```javascript
const fids = [
  'YOUR_REGISTERED_FID_1',
  // ...
  'YOUR_REGISTERED_FID_N'
];

const message = {
  data: {score: '850', time: '2:45'},
  fids: fids,
};

getMessaging().sendEachForMulticast(message)
  .then((response) => {
    console.log(response.successCount + ' messages were sent successfully');
    if (response.failureCount > 0) {
      const failedFids = [];
      response.responses.forEach((resp, idx) => {
        if (!resp.success) {
          failedFids.push(fids[idx]);
        }
      });
      console.log('List of FIDs that caused failures: ' + failedFids);
    }
  });
```

- L'ordre de `responses` suit l'ordre des cibles.
- `sendEach(messages)` : 500 messages maximum, cibles mixtes.

## 3. Authentification

- Application Default Credentials (ADC), ou fichier JSON de compte de service via `GOOGLE_APPLICATION_CREDENTIALS` (recommandé), ou jeton OAuth2 court pour les appels REST sans SDK.
- Clé : console Firebase > Paramètres > Comptes de service > « Generate New Private Key ».

```bash
export GOOGLE_APPLICATION_CREDENTIALS="KEY_FILE_PATH"
```

```javascript
admin.initializeApp({
  credential: admin.credential.applicationDefault(),
});
```

Jeton OAuth2 sans SDK (extrait ; `google` et `SCOPES` ne sont pas définis dans l'extrait) :

```javascript
function getAccessToken() {
  return new Promise(function(resolve, reject) {
    const key = require('../placeholders/service-account.json');
    const jwtClient = new google.auth.JWT(
      key.client_email,
      null,
      key.private_key,
      SCOPES,
      null
    );
    jwtClient.authorize(function(err, tokens) {
      if (err) {
        reject(err);
        return;
      }
      resolve(tokens.access_token);
    });
  });
}
```

Le SDK Admin gère l'autorisation automatiquement.

## 4. Notification ou data

- **Notification** : clé `notification` ; affichée automatiquement par le SDK si l'application est en arrière-plan ; toujours collapsible.
- **Data** : paires clé-valeur traitées par l'application. Clés réservées : `from`, `message_type`, préfixes `google.`, `gcm.`, `gcm.notification.`.
- En arrière-plan, un message notification + data n'affiche que la notification ; les données arrivent au toucher.
- Le chiffrement de la connexion n'est pas un chiffrement de bout en bout.
- iOS : un message data doit être en priorité normale (`"apns-priority": "5"`), sinon `INVALID_ARGUMENT`.

## 5. Priorité et dépriorisation Android

- **Normal** (défaut) : livraison immédiate hors veille ; peut être retardée en Doze.
- **High** : livraison immédiate tentée, peut réveiller l'appareil ; réservé aux messages qui produisent une interaction visible.
- Côté client : quelques secondes dans `onMessageReceived` ; afficher la notification tout de suite, sans appel réseau ; travail long via `WorkManager`.
- **Dépriorisation** : des messages `high` sans notification visible peuvent être rétrogradés en `normal` ou délégués à Google Play services. FCM observe **7 jours** de comportement, par instance d'application. Notifications désactivées par l'utilisateur : messages dépriorisés. Vérifier que les notifications sont activées avant d'envoyer en `high`.
- **Délégation (proxy, bêta)** : par défaut sur Android Q+ (Google Play services ≥ 19054000) pour HTTP v1. Désactivation : par message `proxy` = `DENY`, par instance `setNotificationDelegationEnabled(...)`, ou dans le manifeste. Les notifications déléguées ne sont pas comptées dans les métriques (baisse pouvant atteindre 15 %).
- Mesure : `getPriority()` et `getOriginalPriority()` de `RemoteMessage`.

### AndroidConfigV2 (préversion)
- Champ `android_v2` : `remote_notification` (urgent) ou `background_sync` (différable).
- Exemple : `"android_v2": { "ttl": "86400s", "collapse_key": "app_state_sync", "background_sync": {} }`.
- Callbacks `onNotificationReceived` et `onBackgroundSyncReceived` ; SDK `firebase-messaging` 26.1.0-eap01 requis.

## 6. Jetons et enregistrements

- Enregistrement obsolète : plus d'un mois sans connexion (seuil recommandé).
- Android : inactif **270 jours** = expiré et invalide.
- Les FID sont gérés par Firebase Installations et peuvent changer.

| Code | HTTP | Signification |
|---|---|---|
| `UNREGISTERED` | 404 | Jeton plus valide : le supprimer côté serveur |
| `INVALID_ARGUMENT` | 400 | Paramètres invalides (jeton mal formé, message trop gros, clé réservée, TTL…) |
| `SENDER_ID_MISMATCH` | 403 | Expéditeur différent de celui du jeton |
| `QUOTA_EXCEEDED` | 429 | Quota dépassé |
| `UNAVAILABLE` | 503 | Serveur surchargé : `Retry-After` et backoff |
| `INTERNAL` | 500 | Erreur interne : backoff |
| `THIRD_PARTY_AUTH_ERROR` | 401 | Identifiants APNs ou Web Push invalides |
| `THIRD_PARTY_PERMISSION_DENIED` | 403 | Service Web Push tiers refuse l'envoi |
| `UNSPECIFIED_ERROR` | — | Sans détail |

- `INVALID_ARGUMENT` ne signifie un jeton invalide que si le payload est entièrement valide.

Purge (extrait de la doc) :

```javascript
getMessaging().send(message)
  .then((response) => {
    // Response is a message ID string.
  })
  .catch((error) => {
    // Delete registration for user if error code is UNREGISTERED or INVALID_ARGUMENT.
    if (error.errorCode == "messaging/registration-token-not-registered") {
```

- Correspondance complète entre codes SDK et codes REST : non trouvée.

Bonnes pratiques :
- Stocker le FID (ou jeton) côté serveur avec un horodatage mis à jour à chaque envoi depuis l'application.
- Auto-initialisation (recommandée) : `onRegistered()` appelé au démarrage et lors des changements de FID.
- Jetons hérités : rafraîchissement environ mensuel, pas plus d'une fois par semaine.
- Contrôle quotidien avec une fenêtre de 30 jours pour supprimer les enregistrements périmés.

```kotlin
override fun onRegistered(installationId: String) {
    Log.d(TAG, "Registered installation ID: $installationId")

    // Send the Firebase Installation ID (FID) to your app server. Your app
    // server should save the FID and update the timestamp upon receipt.
    sendRegistrationToServer(installationId)
}
```

## 7. Quotas et réessais

- **600 000 messages par minute par projet** (HTTP v1) ; dépassement : `429 RESOURCE_EXHAUSTED`.
- Hausse jusqu'à +25 % via la console Google Cloud sous conditions.
- Par appareil Android : **240 messages/minute**, **5 000/heure**.
- Messages collapsibles : rafale de 20 par application et appareil, un message rechargé toutes les 3 minutes.
- TTL : 0 à 2 419 200 secondes.
- Réessais : timeout minimal 10 s ; 400/401/403/404 : ne pas réessayer ; 429 : attendre `retry-after` (60 s par défaut) ; 500 : backoff exponentiel avec jitter ; abandon après 60 minutes d'échecs ; `QUOTA_EXCEEDED` : délai initial d'au moins 1 minute.

## 8. Client Android (google-services.json)

Prérequis : API 24 minimum, Android Gradle Plugin ≥ 7.3.0, `compileSdkVersion` ≥ 28, AndroidX.

1. Placer `google-services.json` à la racine du module `app`.
2. `build.gradle.kts` racine :

```kotlin
plugins {
  id("com.android.application") version "7.3.0" apply false
  // ...
  id("com.google.gms.google-services") version "4.6.0" apply false
}
```

3. Module `app` :

```kotlin
plugins {
  id("com.android.application")
  id("com.google.gms.google-services")
}
```

4. Dépendances :

```groovy
dependencies {
  implementation(platform("com.google.firebase:firebase-bom:35.2.0"))
  implementation("com.google.firebase:firebase-messaging")
}
```

Version `firebase-messaging` sans BoM : 26.0.2. Avec Capacitor, voir `capacitor.md` (le plugin gère le SDK, seul `google-services.json` est requis).

## 9. Web Push standard (VAPID)

### Concepts (MDN)
- Un service worker actif s'abonne via `PushManager.subscribe()` ; l'objet `PushSubscription` contient `endpoint` et les clés de chiffrement.
- Réception dans l'événement `push` ; `pushsubscriptionchange` signale un abonnement invalidé.
- L'`endpoint` est une URL de capacité : la garder secrète. Protéger la gestion des abonnements contre le CSRF.
- Firefox limite les push sans notification visible.

### Bibliothèque web-push

```
npm install web-push --save
```

```javascript
const vapidKeys = webpush.generateVAPIDKeys();

// Prints 2 URL Safe Base64 Encoded Strings
console.log(vapidKeys.publicKey, vapidKeys.privateKey);
```

- Générer les clés une seule fois et les conserver. CLI : `web-push generate-vapid-keys [--json]`.

```javascript
webpush.setVapidDetails(
  'mailto:user@example.org',
  process.env.VAPID_PUBLIC_KEY,
  process.env.VAPID_PRIVATE_KEY
);
```

- `subject` : URI `https:` ou `mailto:` réelle (un placeholder peut être rejeté par Apple avec `403 BadJwtToken`).

Abonnement navigateur :

```javascript
registration.pushManager.subscribe({
  userVisibleOnly: true,
  applicationServerKey: '<Your Public Key from generateVAPIDKeys()>'
});
```

Envoi :

```javascript
const webpush = require('web-push');

const pushSubscription = {
  endpoint: '.....',
  keys: {
    auth: '.....',
    p256dh: '.....'
  }
};

webpush.sendNotification(pushSubscription, 'Your Push Payload Text');
```

- `sendNotification(pushSubscription, payload, options)` ; payload chaîne ou `Buffer`.
- Options : `vapidDetails`, `TTL` (4 semaines par défaut), `urgency` (`very-low`, `low`, `normal`, `high`), `topic` (32 caractères max), `headers`, `contentEncoding` (`aes128gcm`, `aesgcm`), `timeout`, `proxy`, `agent`.
- La promesse expose `statusCode`, `headers`, `body` : c'est là qu'on lit 404/410.
- Purge des abonnements sur 404/410 : non documentée par MDN ni web-push ; à implémenter côté application.

## 10. Non vérifié

- Limites des topics.
- Import de `getMessaging`, code d'erreur par destinataire dans `sendEachForMulticast`.
- Correspondance `messaging/registration-token-not-registered` ↔ `UNREGISTERED`.
- Spécification VAPID (RFC 8292), page `android/receive-messages`, `onNewToken`.
- Page `projects.messages` lue partiellement (tronquée).
