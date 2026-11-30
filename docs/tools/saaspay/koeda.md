# SasPay dans Koeda

Relais de KPay pour les abonnements (décision du 30/11/2026). Référence de l'API : `SKILL.md` et `https://docs.saspay.me/api-reference/openapi.json`.

- **Flux** : page hébergée `POST /checkout-sessions/` (le client y choisit opérateur ou carte), expiration 30 min, `metadata.payment_id` = notre identifiant. Statut relu par `GET /checkout-sessions/{id}/status/` : payé seulement si `PAID` et transaction `SUCCESS`.
- **Aiguillage** (`apps/app/lib/payment-router.ts`) : KPay d'abord dans ses 12 pays ; SasPay hors de ces pays, sur panne KPay, et 10 min après 3 pannes en 5 min. Réglage forcé dans la console (`/billing/control`).
- **Environnement** : `SASPAY_API_KEY` (`sk_test_…` → sandbox, `sk_live_…` → production ; clé de test refusée en production), `SASPAY_WEBHOOK_SECRET`, `SASPAY_CUSTOMER_EMAIL` (adresse fixe envoyée pour chaque transaction).
- **Webhook à créer dans le tableau de bord SasPay** : URL `<BETTER_AUTH_URL>/api/saspay/webhook`, événement `transaction.success` ; copier le secret de signature (affiché une seule fois) dans `SASPAY_WEBHOOK_SECRET`.
- **Non vérifié** : aucun paiement de test réel (clés non fournies au 30/11/2026).
