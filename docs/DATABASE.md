# DATABASE.md — Koeda (tables, rôles PostgreSQL, droits)

> PostgreSQL 17 sur le VPS, **réseau privé uniquement**. Schéma Drizzle dans `packages/db/src/schema/*`, migrations dans `packages/db/migrations`, puis fichiers `packages/db/manual/*.sql` (rôles, droits, RLS, déclencheurs, assertions). Toute nouvelle table exige : ses droits par rôle, sa politique RLS, ses assertions. Ce fichier est mis à jour à chaque migration.

> **État réel de la base (21/11/2026, lot 7)** : `app.agencies` (nom, pays, devise, fuseau, ville, préfixe de commande, fin d'onboarding), `app.members` (utilisateur, propriétaire, permissions ; un utilisateur = une agence, un seul propriétaire par agence), `app.onboarding_answers` (liées à la version de la question), `app.role_templates` (modèles de l'agence), `app.invitations` (empreinte du jeton, 7 jours, une seule en attente par adresse) ; `app.members.role_label` (modèle de départ, affichage seulement) ; `app.partners`, `app.partner_payout_numbers` (2 au plus, opérateur KPay ou libellé libre), `app.drivers` (pending, active, suspended, deleted), `app.zones`, `app.zone_places` (`normalized` unique par agence), `app.reasons` (motif livré par clé ou libellé, masquable) ; `ref.mobile_money_operators` (23) ; `app.orders` (numéro par agence, type, statut, livreur, montants en unités mineures, heure du jour, client, origine, `client_request_id` unique, `launched_at`, `closed_at`), `app.order_items` (texte libre), `app.order_events` (ajout seulement, déclencheur de refus ; types : created, assigned, reassigned, launched, delivered, failed, cancelled, corrected, edited — `edited` porte un JSON `{field, from, to}` sans valeur pour lieu, téléphone et note), `app.order_counters` ; `app.customer_flags` (téléphone E.164 unique par agence, motif, auteur ; retrait = suppression) ; `app.reminders` (commande, utilisateur, échéance, fait le ; RLS : agence **et** auteur) ; index `orders_agency_closed` (archives) ; `app.driver_activation_codes` (empreinte HMAC, expiration 10 min, essais, utilisé le, remplacé le) ; canal `LISTEN/NOTIFY` `koeda_events` (temps réel) ; argent (lot 4) : `app.cash_handovers`, `app.partner_transfers` (payout / payment, reçu numéroté), `app.parcel_returns` en ajout seulement, `app.cash_discrepancies` (décision une seule fois), `app.statements` (numéro, jour, totaux), `app.disputes`, `app.money_counters` ; index `orders_agency_driver` ; stock (lot 6) : `app.products`, `app.stock_movements` (ajout seulement), `app.goods_receipts`, `app.storage_fees` (ajout seulement), `app.partners.stock_enabled`, `app.order_items.product_id`, `app.money_counters.goods_receipt` ; RH et journal (lot 7) : `app.employee_files`, `app.bonuses`, `app.payroll_payments`, `app.activity_log` (ces trois derniers en ajout seulement), `app.agencies.driver_commission` ; `ref.currencies`, `ref.countries` (54), `ref.timezones` (55), `ref.cities` (76), `ref.onboarding_questions` (5 questions, version 1, libellés fr/en) ; `auth.user` (prénom, nom, pays, téléphone et WhatsApp en E.164 vérifiés par `CHECK`, consentements, langue), `auth.session`, `auth.account`, `auth.verification`, `auth.login_failures`. RLS forcée sur toutes les tables `app` : `agency_id = app.agency_id` ; sur `app.members`, lecture aussi de sa propre ligne (`user_id = app.actor_id`) et suppression interdite du propriétaire ; sur `app.invitations`, accès aussi par l'empreinte du jeton (`app.invite_token`, absent par défaut). Droits (lot 2a en plus) : partenaires, livreurs et motifs sans DELETE ; numéros de reversement, zones et quartiers avec DELETE. Droits : `koeda_app` lit `ref`, lit et écrit `auth`, `app.agencies`, `app.members` (DELETE sauf propriétaire), `app.role_templates`, `app.invitations` (sans DELETE), insère les réponses ; `koeda_worker` lit `ref` et `auth.user`. Abonnements (lot 8, schéma `app` et non `billing`, pour réutiliser RLS et droits) : `ref.plan_prices` (historisé), `app.subscriptions` (une par agence, dates seulement), `app.subscription_events` et `app.invoices` (ajout seulement), `app.subscription_payments` (UPDATE limité aux colonnes KPay ; lecture aussi par `app.kpay_payment` pour le webhook), `app.invoice_counters` (global), `app.referral_codes` (lecture aussi par `app.ref_code`), `app.referrals` (visible par marraine et filleule). Espace partenaire (lot 9) : `app.partner_links` (fiche partenaire ↔ compte ; lecture aussi par le compte), `app.partner_invitations` (empreinte du jeton, lecture par `app.partner_invite`), fonction `app.partner_scope()` et politique restrictive `partner_scope` sur toutes les tables `app`. Console (lot 5a) : schéma `admin` (`user`, `session`, `account`, `verification`, `two_factor`, `audit_log` en ajout seulement, `agency_notes`), schéma `ops` (`suspensions`, `maintenance`, `error_groups`), rôle `koeda_admin_ops`. Support (lot 5b) : `app.support_conversations` (`partner_id` ou `driver_id` depuis le 29/11 : conversation d'un partenaire ou d'un livreur ; les deux vides = équipe de l'agence ; portée partenaire RLS sur ses propres conversations), `app.support_messages` (ajout seulement ; RLS agence + console), `ops.faq_entries`, `admin.saved_replies`. Notifications (lot 5c) : `app.notifications`, `app.notification_prefs`, `app.push_subscriptions` (RLS agence et utilisateur ; création pour un collègue de la même agence). App livreur : `app.driver_sessions` (empreinte du jeton Bearer, appareil, version, jeton push, vu le, révoquée le ; lecture aussi par `app.driver_token` ; un seul téléphone actif par livreur : une nouvelle activation révoque les autres) ; politique `activation_lookup` sur les codes (`app.driver_activation`). Reçus de versement : `app.cash_handovers.number` (unique par agence) et compteur `app.money_counters.handover` ; `manual/89_handover_numbers.sql` numérote une fois les versements antérieurs. Paramètres Général (23/11) : `app.agencies.delivery_hour_start`/`delivery_hour_end` (plage d'heures proposée à la création, `CHECK` début < fin), `statement_reminder_hour`, `wait_alert_minutes`, `order_sound_enabled` (migration purement additive, valeurs par défaut). Console (29/11) : `admin.deletion_requests` (suppression en 3 validations, une demande ouverte par agence), `ops.maintenance.scope` étendu (`backoffice`, `partner`, `driver`), `ops.announcements` (messages ciblés, destinataires figés) et `app.announcement_events` (vue, clic, fermeture, une fois par utilisateur ; RLS agence et utilisateur) ; droits `koeda_admin_ops` : DELETE sur `auth.session`, lecture et fermeture de `app.driver_sessions` (jamais le jeton). Paiements (30/11) : `app.subscription_payments.provider` (`kpay` ou `saspay` ; `kpay_id` et `kpay_reference` portent l'identifiant du prestataire retenu), moyen `checkout` (choisi sur la page SasPay), `agency_id` mis à NULL à la suppression de l'agence (migrations `0026`, `0027`) ; `ops.payment_routing` (une ligne : mode `auto`/`kpay`/`saspay`, panne KPay jusqu'à) ; questionnaire versionné depuis la console (INSERT et UPDATE `active` pour `koeda_admin_ops`). Worker (`manual/83_worker.sql`) : `koeda_worker` crée son schéma `pgboss`, lit les identifiants des paiements en attente (politique `worker_pending`) et les demandes de suppression échues ; `admin.execute_deletion(uuid)` (SECURITY DEFINER, appelable par le seul worker) efface l'agence en cascade et les comptes de ses membres, garde paiements, factures et journal de la console ; `app.refuse_change()` laisse passer cet effacement seulement (réglage `app.erasing` + session `koeda_worker`). Monitoring (30/11) : `ops.health_checks` (service, jour, tests réussis / total), `ops.host_metrics` (charge par minute), `ops.route_stats` (heure, route, histogramme des durées ; fonction `ops.add_buckets`), `ops.app_logs` (niveau, service, identifiant de requête, message sans donnée personnelle) ; écrits par l'application et le worker, lus par la console, purgés à 30 jours. Le reste de ce document est la cible.

## 1. Conventions

| Règle | Détail |
|---|---|
| Identifiants | `uuid` v7 (triables, générables hors ligne) |
| Montants | `bigint` en unité mineure + `currency char(3)` (devise de l'agence). XAF/XOF : 0 décimale. |
| Dates | `timestamptz` en UTC ; affichage dans le fuseau de l'agence |
| Téléphones | E.164 (`text`, vérifié par `libphonenumber` côté code + `CHECK (phone ~ '^\+[1-9][0-9]{6,14}$')`) |
| Multi-agence | Toute table métier porte `agency_id uuid not null` + RLS |
| Historique | `created_at`, `updated_at` ; suppression logique (`archived_at`, `deleted_at`) pour les référentiels |
| Ajout seulement | `ledger_entries`, `stock_movements`, `order_events`, `audit_log`, `admin_audit_log` : aucun `UPDATE`/`DELETE` (droits + déclencheur de refus). Seule exception : la fonction de purge à 90 jours du worker supprime `order_events` des commandes concernées (§ 7) |
| Idempotence | `idempotency_keys (scope, key)` unique, conservé 7 jours ; actions livreur : `client_action_id` unique |
| Soldes | Calculés depuis les écritures, mis en cache dans des tables recalculables (`balances_*`) |

## 2. Schémas

| Schéma | Contenu |
|---|---|
| `auth` | Tables Better Auth (`user`, `session`, `account`, `verification`) |
| `ref` | Référentiels plateforme (pays, devises, fuseaux, moyens de paiement, prix) |
| `app` | Données des agences (multi-agence, RLS) |
| `billing` | Abonnements, paiements, factures, parrainage, affiliation |
| `admin` | Console : administrateurs, journal, alertes, maintenance, notes |
| `ops` | Technique : outbox, journaux, erreurs, santé, drapeaux, versions |
| `pgboss` | Files de tâches |

## 3. Tables principales

### 3.1 Référentiels (`ref`)

| Table | Colonnes clés |
|---|---|
| `countries` | `code` (ISO 3166-1), `name_fr`, `name_en`, `dial_code`, `currency`, `default_timezone`, `has_multiple_timezones`, `is_active` (Afrique uniquement au MVP) |
| `currencies` | `code` (ISO 4217), `minor_units`, `symbol`, `format` |
| `timezones` | `country_code`, `tz` |
| `payment_methods_by_country` | `country_code`, `method` (orange_money, mtn_momo, moov, wave, airtel, card…), `usage` (subscription / payout), `kpay_supported` |
| `plan_prices_by_country` | `plan` (essentiel, pro, business), `country_code`, `currency`, `monthly_price`, `valid_from` (historisé) |

### 3.2 Comptes et agences (`auth`, `app`)

| Table | Colonnes clés |
|---|---|
| `auth.user` | `id`, `email` (modifiable), `email_verified`, `name`, `phone`, `whatsapp`, `locale`, `marketing_consent`, `marketing_consent_at` |
| `auth.session` | `id`, `user_id`, `expires_at`, `ip`, `user_agent`, `device_label`, `last_seen_at` |
| `agencies` | `id`, `name`, `country_code`, `currency`, `timezone`, `logo_file_id`, `order_prefix`, `owner_user_id`, `status` (active, suspended, deleted_pending), `utm_source`, `referred_by` |
| `agency_settings` | `agency_id`, `slot_start` (7), `slot_end` (18), `statement_hour` (20), `pending_alert_minutes` (30), `sound_enabled` |
| `agency_branches` | `agency_id`, `city`, `name` (Business, multi-villes) |
| `memberships` | `agency_id`, `user_id`, `is_owner`, `status` |
| `permission_templates` | `agency_id` (null = modèle plateforme), `name`, `permissions text[]` |
| `member_permissions` | `membership_id`, `permission` |
| `onboarding_questions` / `onboarding_answers` | `question_id`, `version`, `texts jsonb` (fr, en), `options jsonb` / `agency_id`, `question_version`, `answer` |

### 3.3 Livreurs

| Table | Colonnes clés |
|---|---|
| `drivers` | `id`, `agency_id`, `name`, `phone`, `status` (pending_activation, active, suspended, deleted), `created_by` |
| `driver_activation_codes` | `driver_id`, `code_hash`, `expires_at` (10 min), `attempts`, `used_at` |
| `driver_devices` | `driver_id`, `fcm_token`, `platform`, `app_version`, `bundle_version`, `last_seen_at`, `revoked_at` |

### 3.4 Partenaires et zones

| Table | Colonnes clés |
|---|---|
| `partner_accounts` | Compte global : `id`, `user_id` |
| `agency_partners` | `id`, `agency_id`, `partner_account_id` (null tant que non relié), `display_name` (unique par agence), `phone`, `type`, `stock_enabled`, `storage_fee_monthly`, `storage_fee_from`, `payout_frequency`, `notes`, `status` |
| `partner_payout_numbers` | `agency_partner_id`, `operator`, `number`, `holder_name`, `is_default` |
| `zones` / `zone_places` | `agency_id`, `name`, `fee` / `zone_id`, `place`, `normalized` (recherche tolérante) |
| `reasons` | `agency_id` (null = défaut), `kind` (cancel, failure), `label`, `is_hidden` |

### 3.5 Commandes

| Table | Colonnes clés |
|---|---|
| `orders` | `id`, `agency_id`, `number` (préfixe + séquence par agence), `agency_partner_id`, `type` (delivery, shipment, return), `status` (pending, in_progress, delivered, cancelled, failed), `pending_stage` (to_assign, ready), `driver_id`, `amount_to_collect`, `amount_collected`, `fee`, `shipment_cost` (part agence de voyage), `delivery_hour` (0–23, nullable), `place`, `customer_phone`, `customer_name`, `note`, `rescheduled_text`, `origin` (paste, form, partner, import), `launched_at`, `closed_at` (sert aussi de repère d'archivage, aucune colonne dédiée), `pii_purged_at` |
| `order_items` | `order_id`, `product_id` (nullable), `label`, `quantity`, `unit_price` |
| `order_events` | `order_id`, `from_status`, `to_status`, `actor_type`, `actor_id`, `reason_id`, `text`, `device`, `client_action_id`, `occurred_at` (heure réelle), `received_at` |
| `customers` / `customer_flags` | `agency_id`, `phone` / `customer_id`, `reason`, `created_by` (liste noire) |
| `reminders` | `order_id`, `user_id`, `due_at`, `done_at` |
| `disputes` | `order_id`, `opened_by`, `status`, `resolution` |
| `sync_conflicts` | `order_id`, `driver_id`, `payload`, `resolved_by` |

Index : `orders (agency_id, status, created_at desc)`, `(agency_id, driver_id, status)`, `(agency_id, customer_phone)`, `(agency_id, agency_partner_id, created_at)`, `(agency_id, closed_at)`.

### 3.6 Argent

| Table | Colonnes clés |
|---|---|
| `ledger_entries` | `agency_id`, `account` (driver_cash:{id}, partner:{id}, revenue, shipment_cost, losses), `amount` (signé), `order_id`, `ref_type`, `ref_id`, `created_by` — **ajout seulement** |
| `driver_handovers` | `agency_id`, `driver_id`, `amount`, `received_by` (versements) |
| `cash_discrepancies` | `driver_id`, `amount`, `reason`, `decision` (carry_over, loss), `decided_by` |
| `statements` | `agency_partner_id`, `period_date`, `number`, `totals jsonb`, `generated_at` — données seulement : le PDF est régénéré dans le navigateur, jamais stocké |
| `payouts` | `agency_partner_id`, `amount`, `method`, `reference`, `proof_file_id`, `confirmed_by_partner_at`, `contested_at` |
| `partner_payments` | `agency_partner_id`, `amount`, `method`, `reference` (le partenaire paie sa créance) |

### 3.7 Stock

| Table | Colonnes clés |
|---|---|
| `products` | `agency_id`, `agency_partner_id`, `name`, `variant`, `default_price`, `alert_threshold`, `photo_file_id` |
| `stock_movements` | `product_id`, `kind` (receipt, out, delivered, returned, customer_return, restitution, loss, adjustment), `quantity` (signée), `order_id`, `driver_id`, `reason`, `created_by` — **ajout seulement** |
| `goods_receipts` / `inventory_counts` | bons de réception / comptages et écarts |

### 3.8 Statistiques permanentes

`stats_daily_agency`, `stats_daily_partner`, `stats_daily_driver`, `stats_daily_place` : une ligne par jour et par clé (reçues, livrées, échecs, annulées, collecté, frais, frais d'expédition). Jamais purgées.

### 3.9 Support, notifications

`support_conversations`, `support_messages`, `support_attachments`, `faq_entries` (fr/en, catégorie, ordre) · `notifications` (cible, lien, lu, supprimé ; purge 30 j) · `push_subscriptions` (Web Push).

### 3.10 Facturation (`billing`)

| Table | Colonnes clés |
|---|---|
| `subscriptions` | `agency_id`, `plan`, `status` (trial, active, grace, blocked), `trial_ends_at`, `current_period_end`, `days_offered_total` |
| `subscription_events` | `subscription_id`, `kind` (trial_started, trial_extended, paid, days_offered, plan_changed, blocked), `days`, `reason`, `actor` |
| `subscription_payments` | `agency_id`, `kpay_reference` (unique), `amount`, `currency`, `duration_months`, `status` (initiated, pending, succeeded, failed), `raw_last_status`, `verified_at` |
| `invoices` | `payment_id`, `number` (séquence continue), `snapshot jsonb` (instantané immuable), `agency_id` (mis à NULL après suppression d'agence) — le PDF est généré dans le navigateur à partir de l'instantané |
| `billing_settings` | Paramètres (essai, remises, jours de parrainage, taux d'affiliation…), historisés |
| `referral_codes` / `referrals` | `agency_id`, `code` / `referrer_agency_id`, `referred_agency_id`, `status`, `days_earned` |
| `affiliates`, `affiliate_referrals`, `affiliate_commissions`, `affiliate_payouts` (**après le lancement**) | Code unique, taux, statut (active, suspended, frozen, deleted) ; commissions `pending → available → paid` |

### 3.11 Console et technique (`admin`, `ops`)

Au lancement : `admin_users`, `admin_roles` (super_admin, support), `admin_audit_log`, `admin_notes`, `maintenance_windows`, `deletion_requests` (requested, confirmed, scheduled, executed, cancelled ; `execute_after`), `churn_feedback` · `outbox`, `error_groups`, `error_events` (30 j), `health_checks`, `app_releases`, `idempotency_keys`, `files`.

Après le pilote : `alerts`, `alert_targets`, `alert_stats`, `acquisition_spend`, `feature_flags`, `api_metrics`. **Pas de table `app_logs`** : les journaux détaillés restent dans Coolify (rotation). Pas de `document_templates` : les modèles de documents sont livrés avec l'application et générés dans le navigateur.

### 3.12 RH et paie simple (`app`)

| Table | Colonnes clés |
|---|---|
| `staff_profiles` | `agency_id`, `membership_id` ou `driver_id`, `monthly_salary` (nullable), `hired_on`, `notes` |
| `staff_bonuses` | `agency_id`, `staff_profile_id`, `amount`, `reason`, `date`, `created_by` — **ajout seulement** |
| `agency_settings` (ajout) | `driver_commission_enabled` (faux par défaut), `driver_commission_per_delivery` |
| `payroll_marks` | `agency_id`, `staff_profile_id`, `month`, `paid_at`, `paid_by` (le récapitulatif lui-même est calculé et généré dans le navigateur) |

Noms et colonnes à confirmer au lot RH.

## 4. Rôles PostgreSQL

| Rôle | Utilisé par | Principe |
|---|---|---|
| `koeda_owner` | Migrations uniquement (CI / opérateur) | Propriétaire des objets. Jamais utilisé par une application. |
| `koeda_app` | `apps/app` | Lecture/écriture sur `app`, lecture de `ref`, écriture limitée sur `billing` (initiation de paiement), **soumis à la RLS** |
| `koeda_worker` | `apps/worker` | Tâches système essentielles uniquement (purge à 90 jours, agrégats, frais de stockage, rappels d'abonnement, outbox, contrôles KPay, confirmation des paiements) ; RLS contournée seulement via des fonctions `SECURITY DEFINER` ciblées |
| `koeda_realtime` | `apps/realtime` | `LISTEN` + lecture de `ops.outbox` ; rien d'autre |
| `koeda_admin_ops` | `apps/admin` | Lecture des agrégats et des fiches ; écritures via fonctions dédiées (offrir des jours, suspendre, alertes, flags) ; **aucun droit d'écriture sur `subscription_payments` ni `invoices`** ; aucune lecture des données personnelles des clients finaux |
| `koeda_backup` | Sauvegardes | Lecture seule, réplication/WAL |

## 5. Matrice des droits (résumé)

| Objet | app | worker | realtime | admin_ops |
|---|---|---|---|---|
| `ref.*` | R | R | — | R + W (référentiels, prix) |
| `app.*` (données agences) | RW sous RLS | RW (fonctions ciblées) | — | R agrégats seulement |
| `app.ledger_entries`, `stock_movements`, `order_events` | INSERT, SELECT | INSERT, SELECT | — | — |
| `billing.subscriptions` | R | RW | — | via fonctions |
| `billing.subscription_payments`, `invoices` | INSERT (initiation), R | RW | — | **R seulement** |
| `admin.*` | — | R | — | RW |
| `ops.outbox` | INSERT | RW | R | — |
| `ops.error_*` | INSERT | INSERT | INSERT | R + W (statut d'erreur) |
| `auth.*` | RW (Better Auth) | R | — | R ; DELETE via fonction de suppression définitive |

## 6. RLS

Chaque requête de `koeda_app` s'exécute dans une transaction qui fixe :

```sql
SET LOCAL app.agency_id = '<uuid>';
SET LOCAL app.actor_type = 'member' | 'driver' | 'partner';
SET LOCAL app.actor_id   = '<uuid>';
```

Politiques types :
- membre : `agency_id = current_setting('app.agency_id')::uuid` ;
- livreur : en plus `driver_id = actor_id` sur `orders` ; colonnes de frais exclues via une **vue dédiée** `driver_orders_v` ;
- partenaire : `agency_partner_id` appartenant à son `partner_account_id`.

Une valeur non fixée fait échouer la requête (pas de valeur par défaut permissive).

## 7. Tâches de conservation

| Tâche | Règle |
|---|---|
| Archivage | **Aucune tâche** : simple filtre. Une commande terminée (`closed_at` renseigné) avant le dernier 5 h local de l'agence est « archivée » |
| Purge à 90 jours | Une tâche de nuit, 90 jours après `closed_at`, supprime tout ce qui n'est ni financier ni critique : vide `customer_phone`, `customer_name`, `place`, `note`, `rescheduled_text`, textes des motifs ; supprime `order_events` (via une fonction dédiée du worker, seule exception à l'ajout seulement), `reminders`, pièces devenues inutiles. Garde montants, frais, partenaire, livreur, produit, quantité, statut, dates, écritures d'argent et statistiques |
| Notifications | Effacées après 30 jours |
| Erreurs | 30 jours (`error_events`) ; journaux détaillés hors base, rotation par Coolify |
| Suppression d'agence | Après 7 jours annulables : suppression en cascade ; conservés : paiements, factures (instantané), commissions, journal (identifiants seulement) |

## 8. Migrations

1. Modifier `packages/db/src/schema/*.ts`, `npm run db:generate`, relire le SQL.
2. Ajouter droits, RLS et assertions dans `manual/`.
3. Appliquer sur la base de **préproduction** (copie anonymisée), vérifier les assertions.
4. Sauvegarde de la production, puis application. **Jamais de migration destructive sans sauvegarde vérifiée et accord du porteur.**

## 9. Sauvegardes

Sauvegarde complète chaque nuit (Coolify → Neon Object Storage, chiffrée, 30 jours + mensuelle 12 mois) ; archivage continu des WAL (wal-g ou pgBackRest) ; restauration testée chaque mois sur la préproduction.
