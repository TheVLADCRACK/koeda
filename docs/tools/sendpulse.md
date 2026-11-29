# SendPulse : référence API pour l'envoi d'e-mails transactionnels (SMTP)

**Date de consultation : 20/11/2026**

## Sources lues

- https://sendpulse.com/integrations/api (présentation, authentification, limites de requêtes, codes d'erreur généraux)
- https://sendpulse.com/integrations/api/smtp (endpoints SMTP : envoi, liste, statistiques, désinscriptions, domaines, expéditeurs)
- https://sendpulse.com/integrations/api/bulk-email (listes, campagnes, modèles, expéditeurs, contacts, liste noire, webhooks API)
- https://sendpulse.com/integrations/api/webhooks (endpoints de gestion des webhooks, liste des actions)
- https://sendpulse.com/knowledge-base/smtp/setup-smtp-server (mise en route SMTP, ports, DKIM/SPF, expéditeurs, désinscription, dépannage)
- https://sendpulse.com/knowledge-base/smtp/limits (limites horaires, quotas, domaines, taille des messages)
- https://sendpulse.com/knowledge-base/smtp/smtp-webhooks (webhooks transactionnels, contenu déplacé)
- https://sendpulse.com/knowledge-base/smtp/smtp-errors-codes (codes d'erreur SMTP)

Sources les plus précises pour les schémas, non lues, à consulter en priorité : `https://api.sendpulse.com/.well-known/openapi/smtp.yaml`, `https://api.sendpulse.com/.well-known/openapi/bulk-email.yaml`, `https://api.sendpulse.com/llms.txt`.

---

## 1. Présentation

- L'API REST SendPulse est servie sur `https://api.sendpulse.com`, en HTTPS, et renvoie du JSON.
- Le service SMTP transactionnel est accessible de deux façons : (a) l'API REST, endpoint `POST /smtp/emails` ; (b) un relais SMTP classique (section 4).
- Le service SMTP ne fonctionne que si le compte SMTP est activé au préalable (plan de démonstration « SMTP Test » dans le nouveau parcours).
- Les appels API inter-domaines (depuis un navigateur) ne sont pas autorisés : les appels partent du backend.
- SDK officiel Node.js (non examiné) : https://github.com/sendpulse/sendpulse-rest-api-node.js

### Plan de démonstration « SMTP Test »
- 50 e-mails au total (ne se réinitialise pas), 10 par heure.
- Expéditeur forcé : `devtest@sendpulseemail.com`, nom « SP test ». Le champ `from` fourni est remplacé.
- Préfixe ajouté à chaque objet : « For development purposes only ».
- Passage automatique au plan gratuit dès qu'un domaine est authentifié et qu'une adresse expéditrice sur ce domaine est ajoutée. Retour au plan Test impossible.

---

## 2. Authentification

### 2.1 Clé API statique
- Générée dans **Settings > API > API keys** (ou **Account settings > API > API keys** selon les pages).
- Valide jusqu'à révocation. Maximum 5 clés. Restriction possible à des adresses IP.
- En-tête : `Authorization: Bearer <clé>`.
- La clé ne peut plus être affichée après génération : la copier immédiatement.

### 2.2 OAuth 2.0 « client credentials »
- Identifiants : **Settings > API > Client credentials** (Client ID, Client Secret).

```http
POST https://api.sendpulse.com/oauth/access_token
Content-Type: application/json

{
  "grant_type": "client_credentials",
  "client_id": "<CLIENT_ID>",
  "client_secret": "<CLIENT_SECRET>"
}
```

Réponse :

```json
{
  "access_token": "<JETON>",
  "token_type": "Bearer",
  "expires_in": 3600
}
```

- **Durée de validité : 3600 secondes (1 heure).**
- **Renouvellement** : la doc indique de demander un nouveau jeton uniquement après expiration. En pratique : mettre le jeton en cache et le redemander à l'expiration (marge de sécurité : recommandation non documentée par SendPulse).
- Non trouvé dans la documentation : code HTTP exact si le jeton expire, révocation d'un jeton OAuth, format du corps d'erreur 401.

---

## 3. Envoi d'un e-mail

### 3.1 Endpoint
- `POST https://api.sendpulse.com/smtp/emails`
- Corps JSON avec un objet racine `email`.
- En-têtes : `Authorization: Bearer <jeton>`, `Content-Type: application/json`.

### 3.2 Champs de l'objet `email`

| Champ | Type | Statut (doc) | Rôle |
|---|---|---|---|
| `subject` | string | requis | Objet |
| `from` | `{name, email}` | requis | Expéditeur ; doit figurer dans la liste des expéditeurs (sinon 422 « Sender is not valid ») |
| `to` | tableau `{name, email}` | requis | Destinataires |
| `html` | string (Base64) | requis* | Version HTML encodée en Base64 |
| `text` | string | requis* | Version texte |
| `template` | `{id, variables}` | requis* | Modèle enregistré + variables |
| `auto_plain_text` | boolean | indiqué « required » dans le tableau | Génère la partie texte (défaut `false`) ; absent des exemples, à vérifier |
| `reply_to` | `{name, email}` | optionnel | Adresse de réponse |
| `cc` | tableau `{name, email}` | optionnel | Copie |
| `bcc` | tableau `{name, email}` | optionnel | Copie cachée |
| `attachments` | `{nomFichier: contenuTexte}` | optionnel | Pièces jointes en texte |
| `attachments_binary` | `{nomFichier: contenuBase64}` | optionnel | Pièces jointes en Base64 |

\* Soit `html` et/ou `text`, soit `template`.

Limite : « up to 50 recipients during one sendout » (erreur 550 5.5.3). Limite du tableau `to` par appel API : non trouvé.

### 3.3 Exemples JSON

Contenu direct :

```json
{
  "email": {
    "html": "PHA+RXhhbXBsZSB0ZXh0PC9wPg==",
    "text": "Example text",
    "subject": "Example subject",
    "from": { "name": "Example name", "email": "sender@example.com" },
    "to": [ { "name": "Recipient1 name", "email": "recipient1@example.com" } ],
    "reply_to": { "name": "Reply name", "email": "reply@example.com" }
  }
}
```

Modèle avec variables (adapté pour un code de vérification) :

```json
{
  "email": {
    "subject": "Votre code de vérification",
    "template": {
      "id": 123456,
      "variables": { "name": "George", "code": "123456" }
    },
    "from": { "name": "Mike", "email": "mike.johnson@domain.com" },
    "to": [ { "email": "recipient1@example.com", "name": "George" } ]
  }
}
```

Réponse :

```json
{ "result": true, "id": "pzkic9-0afezp-fc" }
```

`id` sert ensuite aux endpoints de consultation (section 6).

Appel Node.js (illustratif, construit à partir des endpoints documentés) :

```ts
const res = await fetch("https://api.sendpulse.com/smtp/emails", {
  method: "POST",
  headers: {
    Authorization: `Bearer ${token}`,
    "Content-Type": "application/json",
  },
  body: JSON.stringify({ email: { /* champs ci-dessus */ } }),
});
```

### 3.4 Pièces jointes
- `attachments` : `{"file1.txt": "file1 text content"}`.
- `attachments_binary` : `{"file1.txt": "bXkgdGV4dA=="}`.
- Taille : voir section 7 (plan gratuit : au-delà de 1 Mo, non envoyé).
- Nombre maximal et types autorisés pour SMTP : non trouvé.

### 3.5 Modèles (templates)
- `POST https://api.sendpulse.com/template` : `name` (optionnel), `body` (HTML Base64, requis), `lang` (optionnel : `ru`, `en`, `ua`, `tr`, `es`, `pt`). Réponse : `{"result": true, "real_id": 1042220}`.
- `POST https://api.sendpulse.com/template/edit/{id}` : `body` (Base64, requis), `lang` (langue de création).
- `GET https://api.sendpulse.com/template/{template_id}` : détail.
- `GET https://api.sendpulse.com/templates` (système) ou `GET https://api.sendpulse.com/templates/?owner=me` (du compte).
- `GET https://api.sendpulse.com/template/slug/{name_slug}` : recherche par nom système.
- `template.id` accepte `id` (chaîne hexadécimale) ou `real_id` (entier).
- Variables : objet `{"nom": "valeur"}` dans `template.variables`. Syntaxe des variables dans le HTML du modèle : non trouvée (seule `{{unsubscribe_url}}` est citée).

---

## 4. SMTP relais

- Paramètres dans **SMTP > Dashboard > Connection using server settings** : SMTP server, Port, Login, Password.
- Ports : **2525** ou **465** (SSL) ; **587** (TLS).
- Login et mot de passe SMTP distincts de la clé API.
- **Hôte SMTP : non trouvé dans les pages lues** (`smtp-pulse.com` non confirmé) : relever la valeur dans le tableau de bord.
- Restriction aux IP autorisées : **SMTP > Settings > General > Connection from white-listed IPs only**.

---

## 5. Webhooks et événements

### 5.1 Webhooks de la section Email (API)
- Liste : `GET https://api.sendpulse.com/v2/email-service/webhook`
- Détail : `GET https://api.sendpulse.com/v2/email-service/webhook/{id}`
- Création : `POST https://api.sendpulse.com/v2/email-service/webhook/` avec `url` et `actions` (ex. `["delivered"]`), en `x-www-form-urlencoded`.
- Modification : `PUT .../webhook/{id}` ; suppression : `DELETE .../webhook/{id}`.
- Actions : `new_emails`, `delete`, `unsubscribe`, `task_status_update`, `open`, `delivered`, `redirect`, `spam`, `hard_bounces`, `soft_bounces`.

### 5.2 Webhooks transactionnels (SMTP)
- Déplacés vers **Account settings > Webhooks** (mise à jour du 10/11/2026).
- Nouveau format : un événement par requête, objet JSON dans le corps (l'ancien format plaçait l'événement dans l'élément `"0"` d'un tableau).
- Non trouvé : liste des types d'événements SMTP, schéma JSON, politique de relance, signature des requêtes, IP source.

---

## 6. Statuts de livraison

### 6.1 Consultation
- `GET https://api.sendpulse.com/smtp/emails` : `limit`, `offset`, `from`, `to`, `sender`, `recipient`, `country`.
- `GET https://api.sendpulse.com/smtp/emails/total`.
- `GET https://api.sendpulse.com/smtp/emails/{id}`.
- `POST https://api.sendpulse.com/smtp/emails/info` avec `emails` (500 identifiants maximum).
- Champs : `id`, `sender`, `total_size`, `sender_ip`, `smtp_answer_code`, `smtp_answer_subcode`, `smtp_answer_data`, `used_ip`, `recipient`, `subject`, `send_date`, `tracking` (`click`, `open`, `link[]`, `client_info[]`).

### 6.2 Rebonds
- `GET https://api.sendpulse.com/smtp/bounces/day` (`date` `YYYY-MM-DD`, `limit`, `offset`) : 24 dernières heures seulement.
- `GET https://api.sendpulse.com/smtp/bounces/day/total`.

### 6.3 Non trouvé
- Liste complète des statuts par destinataire (livré, différé, rejeté) pour un envoi SMTP.

---

## 7. Limites et quotas

### 7.1 Appels API

| Plan | Requêtes/minute | Requêtes/jour |
|---|---|---|
| Free | 1 000 | 500 000 |
| Standard | 2 000 | 1 000 000 |
| Enterprise | 3 000 | 3 000 000 |

- Dépassement : HTTP **429**. Code interne `2020202020` : plus de 10 requêtes par seconde.
- En-têtes `Retry-After` / `X-RateLimit-*` : non trouvés.

### 7.2 Envoi SMTP (page limits, 03/11/2026)

| Plan | E-mails/heure | Domaines authentifiés |
|---|---|---|
| Free | 50 | 2 |
| Subscription 25 000 | 2 500 | 5 |
| Subscription 50 000 | 5 000 | 5 |
| Subscription 100 000 | 8 000 | illimité |
| Subscription 200 000 | 10 000 | illimité |
| Subscription 300 000 | 15 000 | illimité |
| Subscription 500 000 et plus | 20 000 | illimité |
| Pay As You Go 10 000 / 25 000 | 4 000 | illimité |
| Pay As You Go 50 000 / 100 000 | 6 000 | illimité |
| Pay As You Go 200 000 | 10 000 | illimité |
| Pay As You Go 300 000 | 15 000 | illimité |
| Pay As You Go 500 000 | 25 000 | illimité |

- Plan gratuit : 400 e-mails par jour, 3 adresses expéditrices.
- Taille (plan payant) : jusqu'à 1 Mo = 1 e-mail ; 1 à 25 Mo = 2 ; au-delà, non envoyé.
- Historique SMTP conservé 1 an.
- **Incohérence** : la page setup indique « 12,000 emails per month, up to 50 per hour » pour le gratuit, la page limits 400 par jour. Vérifier dans le tableau de bord ou via `GET /user/balance/detail`.
- Seuils de taux de rebond : page `/knowledge-base/smtp/bounce-limits` non lue.

---

## 8. DNS du domaine expéditeur

### 8.1 Procédure
1. **SMTP > Settings > Domain settings** > **Authenticated domain** > **Activate**.
2. Saisir le domaine, **Generate SPF and DKIM records**.
3. Ajouter les enregistrements dans la zone DNS.
4. Vérification : plusieurs heures possibles.
5. Ajouter une adresse expéditrice sur ce domaine (**Sender emails > Add sender address**) ; activée immédiatement si le domaine est authentifié.

### 8.2 Enregistrements
- **SPF** : exemple de la doc `v=spf1 include:mxsspf.sendpulse.com +a +mx -all` ; publier la valeur générée dans le tableau de bord.
- **DKIM** : généré dans le tableau de bord ; nom et format non repris.
- **DMARC** : procédure non trouvée (le contrôle `check_dmarc` existe dans l'API).
- **CNAME de suivi** (plan Pro et plus) : **Own domain for tracking**.

### 8.3 API
- `GET https://api.sendpulse.com/v2/email-service/smtp/sender_domains` : `service_value`, `status`, `checks` (`check_dkim`, `check_spf`, `check_dmarc`, `all_checks`, `spf_txt_needed`).
- `POST https://api.sendpulse.com/v2/email-service/smtp/sender_domains/{domaine}`.

### 8.4 Expéditeurs
- `GET` / `POST` / `DELETE https://api.sendpulse.com/senders`.
- Activation par code : `POST https://api.sendpulse.com/senders/{email}/code` ; envoi du code : `GET .../senders/{email}/code` (nouvel envoi bloqué 15 minutes).
- `GET https://api.sendpulse.com/smtp/senders` ; IP d'envoi : `GET https://api.sendpulse.com/smtp/ips`.

---

## 9. Désinscriptions

- Variable `{{unsubscribe_url}}` dans le lien (la doc donne `<a href="/{{unsubscribe_url}}">` : le `/` initial est à vérifier).
- `POST https://api.sendpulse.com/smtp/unsubscribe` : `emails` = `[{"email": "...", "comment": "..."}]`.
- `DELETE https://api.sendpulse.com/smtp/unsubscribe` : `emails` = tableau de chaînes.
- `GET https://api.sendpulse.com/smtp/unsubscribe` (`date`, `limit`, `offset`) : `email`, `unsubscribe_by_link`, `unsubscribe_by_user`, `spam_complaint`, `date`.
- `GET https://api.sendpulse.com/smtp/unsubscribe/search?email=<adresse>`.
- `POST https://api.sendpulse.com/smtp/resubscribe` : `email`, `sender`, `lang` ; 5 demandes maximum par 24 heures.

---

## 10. Erreurs

### 10.1 HTTP
- **422** « Sending quota or bandwidth exceeded » ; **422** « Sender is not valid ».
- **429** « Too many requests ».
- **400** « Specified SMTP user doesn't exist ».
- Format du corps d'erreur JSON : non trouvé.

### 10.2 Codes API utiles
10 expéditeur manquant · 11 destinataires introuvables · 13 contenu vide · 704 expéditeur introuvable · 707 solde épuisé · 720 objet vide · 721 message vide · 904 adresse en liste noire · 905 quota de l'adresse expéditrice atteint · 906 syntaxe d'adresse.

### 10.3 Codes SMTP

| Code | Message | Signification |
|---|---|---|
| 451 4.9.5 | Sending from your account is currently limited | Taux d'erreurs trop élevé, limite abaissée |
| 451 4.9.5 | Too many messages in a short amount of time | Limite horaire atteinte |
| 501 5.5.2 | Syntax error / Bad recipient address syntax | Paramètres ou adresse mal formés |
| 535 5.7.9 | You need to confirm your email address | Expéditeur non vérifié |
| 535 5.7.9 | Your profile not confirmed | Identifiants SMTP incorrects |
| 550 | Service temporary unavailable | Réessayer plus tard |
| 550 5.5.3 | Too many recipients | Plus de 50 destinataires |
| 550 5.7.1 | Sender domain does not match confirmed domains | MAIL FROM ≠ From |
| 552 5.3.4 | Message exceeds fixed maximum message size | Taille dépassée |
| 554 5.7.1 | Delivery not authorized | IP non autorisée |
| 554 5.9.1 | Account expired | Abonnement expiré |
| 554 5.9.2 | Sender domain is not valid | Domaine non confirmé |
| 554 5.9.3 | Bandwidth Limit Exceeded / Sending quota exceeded | Limite du plan dépassée |

Expéditeur `devtest@sendpulseemail.com` ou préfixe « For development purposes only » : compte encore en plan Test.

---

## 11. Sécurité (backend Node.js/TypeScript)

- **Doc** : pas d'appel depuis le navigateur ; identifiants côté serveur uniquement.
- **Doc** : clé API affichée une seule fois ; restriction IP possible (clés et relais SMTP) ; une clé par intégration (5 maximum).
- **Recommandation** : `SENDPULSE_CLIENT_ID` et `SENDPULSE_CLIENT_SECRET` (ou la clé API) en variables d'environnement, validées au démarrage, jamais dans les logs.
- **Recommandation** : jeton OAuth en cache mémoire, renouvelé à l'expiration (3600 s), jamais journalisé.
- **Recommandation** : ne journaliser que l'`id` renvoyé, pas le contenu (codes, factures).
- **Recommandation** : 429 et 451 traités par la file d'attente avec backoff.
- **Recommandation** : webhooks entrants protégés par un secret dans l'URL ou un contrôle d'IP (aucune signature documentée).

---

## 12. Non trouvé ou non vérifié

- Hôte SMTP exact ; STARTTLS ou SSL implicite par port.
- Valeurs DKIM, procédure DMARC.
- Événements webhook SMTP (liste, schéma, relance, signature).
- Statuts de livraison détaillés par e-mail.
- Format du corps d'erreur HTTP ; en-têtes de limitation.
- Syntaxe des variables dans le HTML d'un modèle.
- Nombre maximal de destinataires par appel, de pièces jointes, types autorisés.
- Quota gratuit (400/jour ou 12 000/mois).
- Pages non lues : `send-email-with-template`, `unsubscribe-link`, `bounce-limits`, `statistics`, `how-can-you-configure-dkim-sendpulse-smtp`, `how-create-spf-record`, `email-authentication`, `app-directory/outgoing-webhooks`, `app-directory/webhook-request-log`, spécifications OpenAPI.
