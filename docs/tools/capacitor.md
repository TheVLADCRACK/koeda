# Capacitor : référence (Capacitor v8)

**Date de consultation : 20/11/2026**
**Version documentée :** 8 (une v9 existe sous `/docs/next/`, non traitée).

## Sources lues

- https://capacitorjs.com/docs
- https://capacitorjs.com/docs/getting-started
- https://capacitorjs.com/docs/getting-started/environment-setup
- https://capacitorjs.com/docs/config
- https://capacitorjs.com/docs/basics/workflow
- https://capacitorjs.com/docs/android
- https://capacitorjs.com/docs/android/configuration
- https://capacitorjs.com/docs/android/deploying-to-google-play
- https://capacitorjs.com/docs/apis/push-notifications
- https://capacitorjs.com/docs/guides/push-notifications-firebase
- https://capacitorjs.com/docs/apis/preferences
- https://capacitorjs.com/docs/apis/geolocation
- https://capacitorjs.com/docs/apis/app
- https://capacitorjs.com/docs/guides/deploying-updates
- https://capacitorjs.com/docs/guides/security
- https://github.com/capacitor-community/sqlite (README)

URLs en 404 : `/docs/getting-started/installing`, `/docs/guides/live-updates`.

---

## 1. Installation dans une app web existante

Prérequis : un `package.json`, un dossier d'assets compilés (`dist`, `www`…), un `index.html` à sa racine avec une balise `<head>` (sinon les plugins ne fonctionnent pas).

```
npm i @capacitor/core
npm i -D @capacitor/cli
npx cap init
npm i @capacitor/android
npx cap add android
npx cap sync
```

- `npx cap init` demande le nom et l'identifiant de l'app et crée la configuration ; vérifier `webDir` si la première synchronisation échoue.
- Nouvelle app : `npm init @capacitor/app@latest`.

## 2. `capacitor.config.ts`

Exemple officiel : `import { CapacitorConfig } from '@capacitor/cli';` puis un objet avec `appId: 'com.company.appname'`, `appName: 'My Capacitor App'`, `webDir: 'www'`, exporté par défaut. Un `capacitor.config.json` est possible.

Options principales :
- `appId` (domaine inversé), `appName`, `webDir`.
- `loggingBehavior` : `'none' | 'debug' | 'production'` (défaut `debug` ; `production` peut exposer des informations sur l'appareil).
- `server.url` : live reload, « not intended for use in production ».
- `server.cleartext` (défaut `false`), `server.androidScheme` (défaut `https`), `server.errorPath`, `server.allowNavigation`.
- `plugins` : configuration par plugin ; `includePlugins` : liste blanche.
- `android.path` (défaut `android`), `android.minWebViewVersion` (défaut `60`, minimum `55`), `android.allowMixedContent` (défaut `false`), `android.flavor`, `android.useLegacyBridge` (défaut `false`).
- `android.buildOptions` : `keystorePath`, `keystorePassword`, `keystoreAlias`, `keystoreAliasPassword` ; `releaseType` `'AAB' | 'APK'` (défaut `AAB`) ; `signingType` `'apksigner' | 'jarsigner'` (défaut `jarsigner`).
- Variables d'environnement : `CAPACITOR_ANDROID_STUDIO_PATH`, `CAPACITOR_COCOAPODS_PATH`.

Remarque : les mots de passe du keystore ne doivent pas être commités (la page Security interdit les secrets dans le code) ; l'emplacement recommandé n'est pas précisé.

## 3. Plateforme Android

```
npm install @capacitor/android
npx cap add android
npx cap open android
npx cap run android
```

- `npx cap open android` ouvre Android Studio ; `npx cap run android` demande une cible (appareil ou émulateur API 24+). La WebView système ne se met pas à jour sur émulateur.

## 4. Workflow

1. Build web (`npm run build`).
2. `npx cap sync` : copie le bundle web et met à jour les dépendances natives.
3. `npx cap run android` (ou Android Studio).
4. `npx cap open android`.
5. `npx cap build android` : produit un AAB, APK ou IPA signé.
6. Mise à jour : `npm i @capacitor/core @capacitor/ios @capacitor/android` puis `npm i -D @capacitor/cli` (mêmes versions pour Core, Android et iOS).

## 5. Android : prérequis, SDK, release, permissions

- **Node.js 22 ou plus.**
- **Android Studio 2025.2.1 minimum** pour Capacitor 8.
- SDK : au moins une plateforme API 24+ (dernière stable : Android 16, API 36). JDK fourni par Android Studio.
- WebView : Chrome 60+ (Google Chrome sur Android 7 à 9, Android System WebView à partir d'Android 10).
- **API 24+ (Android 7 ou plus) supportée**, environ 99 % du marché. Valeur Gradle `minSdkVersion` : non trouvée dans les pages lues. `targetSdk` : page `/docs/android/setting-target-sdk` non lue.
- Release : `npx cap build android` + `android.buildOptions`. Procédure Android Studio « Generate Signed Bundle / APK » : non trouvée.
- Permissions : `android/app/src/main/AndroidManifest.xml`, dans `<manifest>`, ex. `<uses-permission android:name="android.permission.ACCESS_NETWORK_STATE" />`.
- `applicationId` dans `android/app/build.gradle` ; `app_name` et `custom_url_scheme` dans `strings.xml`.

## 6. `@capacitor/push-notifications`

```
npm install @capacitor/push-notifications
npx cap sync
```

### FCM
- Le plugin embarque le SDK FCM : « There is no need to add the Firebase SDK to your app or edit your app manifest ».
- Placer `google-services.json` dans `android/app/`. Le nom de package Firebase doit correspondre à l'`appId`.
- `variables.gradle` : `firebaseMessagingVersion` (défaut `25.0.1`).
- Android 13 (SDK 33) : appeler `checkPermissions()` puis `requestPermissions()`.
- Icône : `<meta-data android:name="com.google.firebase.messaging.default_notification_icon" android:resource="@mipmap/push_icon_name" />` (blanche sur fond transparent).

### Canaux Android
- À partir d'Android 8.0 (API 26).
- Ordre de choix du canal : `channelId` du message, puis `com.google.firebase.messaging.default_notification_channel_id` du manifeste, puis canal de secours Firebase. Pour les deux premiers, le canal doit avoir été créé avec `createChannel(...)`.
- `createChannel(channel: Channel) => Promise<void>` ; aussi `deleteChannel({ id })`, `listChannels()`.
- `Channel` : `id`, `name`, `description`, `sound` (« relative to the android app res/raw directory » ; les canaux d'importance ≥ 3 devraient avoir un son), `importance` (0 à 5, défaut 3), `visibility` (`-1 | 0 | 1`), `lights`, `lightColor`, `vibration`.
- Exemple complet avec son personnalisé : non trouvé.

### Événements
- `registration` : `token.value` = jeton FCM sur Android.
- `registrationError` : `error.error`.
- `pushNotificationReceived` : `PushNotificationSchema` (`title`, `subtitle`, `body`, `id`, `tag`, `badge`, `data`, `click_action`, `link`, `group`, `groupSummary`). Non déclenché sur Android si l'app est tuée et le message data-only (il faut un service `FirebaseMessagingService`).
- `pushNotificationActionPerformed` : `actionId`, `inputValue` (iOS), `notification`.

### Méthodes
- `requestPermissions()`, `checkPermissions()` (toujours accordé sur Android ≤ 12).
- `register()` (ne demande pas la permission), `unregister()`.
- `getDeliveredNotifications()`, `removeDeliveredNotifications(...)`, `removeAllDeliveredNotifications()`, `removeAllListeners()`.

```
let permStatus = await PushNotifications.checkPermissions();
if (permStatus.receive === 'prompt') { permStatus = await PushNotifications.requestPermissions(); }
if (permStatus.receive !== 'granted') { throw new Error('User denied permissions!'); }
await PushNotifications.register();
```

- Premier plan : `plugins.PushNotifications.presentationOptions: ["badge", "sound", "alert", "banner", "list"]`.
- Limites : pas de silent push iOS ; images Android automatiques (https, < 300 Ko).

## 7. `@capacitor/preferences`

```
npm install @capacitor/preferences
npx cap sync
```

- Clé/valeur léger, préféré à `localStorage` (que l'OS peut vider). `SharedPreferences` sur Android, `UserDefaults` sur iOS ; supprimé à la désinstallation.
- Chaînes uniquement (`JSON.stringify` / `JSON.parse`).

```
await Preferences.set({ key: 'name', value: 'Max', });
const { value } = await Preferences.get({ key: 'name' });
await Preferences.remove({ key: 'name' });
```

- Méthodes : `configure`, `get`, `set`, `remove`, `clear`, `keys`, `migrate`, `removeOld`.
- « This API is _not_ meant to be used as a local database ».
- **Non chiffré** : ne pas y stocker de jeton sensible.

## 8. `@capacitor/geolocation`

```
npm install @capacitor/geolocation
npx cap sync
```

- `getCurrentPosition`, `watchPosition` (renvoie un id), `clearWatch`, `checkPermissions`, `requestPermissions`.
- Manifeste :

```
<uses-permission android:name="android.permission.ACCESS_COARSE_LOCATION" />
<uses-permission android:name="android.permission.ACCESS_FINE_LOCATION" />
<uses-feature android:name="android.hardware.location.gps" />
```

- `PositionOptions` : `enableHighAccuracy` (false), `timeout` (10000 ms), `maximumAge` (0), `minimumUpdateInterval` (5000 ms, Android), `interval`, `enableLocationFallback` (true).
- Erreurs : `OS-PLUG-GLOC-0003` permission refusée, `-0007` localisation désactivée, `-0010` délai dépassé, `-0018` permissions absentes du manifeste.

## 9. `@capacitor/app`

```
npm install @capacitor/app
npx cap sync
```

- Méthodes : `exitApp`, `getInfo`, `getState`, `getLaunchUrl`, `minimizeApp` (Android), `getAppLanguage`, `toggleBackButtonHandler` (Android), `removeAllListeners`.
- Événements : `appStateChange` (`onResume`/`onStop` sur Android), `pause`, `resume`, `appUrlOpen`, `appRestoredResult`, `backButton` (Android : désactive le comportement par défaut, appeler `window.history.back()` ou `App.exitApp()` ; `canGoBack` fourni).
- `plugins.App.disableBackButtonHandler` (défaut false).
- Schéma d'URL Android : `<intent-filter>` avec `<data android:scheme="@string/custom_url_scheme" />`.

## 10. Mises à jour hors store

- Aucun mécanisme OTA intégré à Capacitor. Seul service cité : **Ionic Appflow** (live deploy).
- La doc indique que les stores autorisent les mises à jour de contenu web ne nécessitant pas de mise à jour binaire.
- Solution open source ou gratuite : non trouvée.

## 11. Sécurité

- Aucun secret dans le code de l'app ; opérations sensibles côté serveur.
- Jetons persistés : en mémoire, ou Keystore Android / Keychain iOS via un plugin dédié. Aucun plugin Capacitor officiel de stockage sécurisé (solutions citées : Identity Vault, Ionic Secure Storage, commerciales).
- Schémas d'URL personnalisés non sûrs pour des données sensibles ; OAuth2 avec PKCE.
- Endpoints `https://` uniquement.
- CSP : `<meta http-equiv="Content-Security-Policy" content="default-src 'self' foo.com"/>`.
- Mixed content désactivé par défaut sur Android.

## 12. `@capacitor-community/sqlite`

Licence MIT ; mainteneur : Robin Genz (Capawesome).

- **Utilise SQLCipher même pour les bases non chiffrées** (peut relever de la réglementation américaine sur l'export de cryptographie).

```
npm install --save @capacitor-community/sqlite
npx cap sync
```

- Config `plugins.CapacitorSQLite` : `androidIsEncryption`, `androidBiometric`, `iosIsEncryption`, etc.
- Méthodes : `createConnection`, `closeConnection`, `open`, `close`, `execute`, `executeSet`, `run`, `query`, `transaction`, `beginTransaction`, `commitTransaction`, `rollbackTransaction`, `importFromJson`, `exportToJson`, `createSyncTable`, `setSyncDate`, `getSyncDate`, `setEncryptionSecret`, `changeEncryptionSecret`, `clearEncryptionSecret`, `checkEncryptionSecret`…
- Web : `jeep-sqlite` + IndexedDB ; copier `sql-wasm.wasm` depuis `node_modules/sql.js/dist/`.
- Android (README) : JDK 21, AGP 8.7.2, `minSdkVersion = 23`, `compileSdkVersion = 35`, `targetSdkVersion = 35` ; `android:allowBackup="false"` et `android:dataExtractionRules="@xml/data_extraction_rules"` ; en cas d'erreur `build-data.properties`, `exclude 'build-data.properties'` dans `packagingOptions`.
- Compatibilité avec Capacitor 8 : non trouvée (le README renvoie à des guides Capacitor 5, à vérifier).

## 13. Non trouvé ou non vérifié

- Génération pas à pas d'un APK signé dans Android Studio.
- Exemple complet de canal avec son personnalisé.
- `minSdkVersion` Gradle exact.
- Exemple d'usage de geolocation.
- Plugin officiel de stockage sécurisé ; live updates gratuits.
- Pages non lues : `setting-target-sdk`, `splash-screens-and-icons`, `android/troubleshooting`, `ios/*`, `docs/API.md` du plugin SQLite.
