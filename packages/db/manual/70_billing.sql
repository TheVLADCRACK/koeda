-- Lot 8 : abonnements KPay et parrainage (CDC § 8.15, § 8.16). Rejoué à chaque migration.

-- Prix en vigueur (FCFA ; XAF et XOF ont la même valeur). Insertion seulement : la console les historise.
INSERT INTO ref.plan_prices (plan, currency_code, monthly, valid_from) VALUES
  ('essentiel', 'XAF', 9900, '2026-01-01'), ('pro', 'XAF', 19900, '2026-01-01'), ('business', 'XAF', 39900, '2026-01-01'),
  ('essentiel', 'XOF', 9900, '2026-01-01'), ('pro', 'XOF', 19900, '2026-01-01'), ('business', 'XOF', 39900, '2026-01-01')
ON CONFLICT DO NOTHING;
GRANT SELECT ON ref.plan_prices TO koeda_app, koeda_worker;

-- Droits : le statut d'un paiement ne change que par les colonnes KPay ; montant, formule et durée sont figés.
GRANT SELECT, INSERT, UPDATE ON app.subscriptions, app.invoice_counters TO koeda_app;
GRANT SELECT, INSERT ON app.subscription_events, app.invoices, app.referral_codes TO koeda_app;
GRANT SELECT, INSERT ON app.subscription_payments, app.referrals TO koeda_app;
GRANT UPDATE (status, provider, kpay_id, kpay_reference, failure, checked_at, confirmed_at) ON app.subscription_payments TO koeda_app;
GRANT UPDATE (days_earned, rewarded_at) ON app.referrals TO koeda_app;

DO $$
DECLARE t text;
BEGIN
  FOREACH t IN ARRAY ARRAY['subscriptions', 'subscription_events', 'invoices'] LOOP
    EXECUTE format('ALTER TABLE app.%I ENABLE ROW LEVEL SECURITY', t);
    EXECUTE format('ALTER TABLE app.%I FORCE ROW LEVEL SECURITY', t);
    EXECUTE format('DROP POLICY IF EXISTS agency_isolation ON app.%I', t);
    EXECUTE format(
      'CREATE POLICY agency_isolation ON app.%I TO koeda_app
         USING (agency_id = current_setting(''app.agency_id'')::uuid)
         WITH CHECK (agency_id = current_setting(''app.agency_id'')::uuid)', t);
  END LOOP;
  FOREACH t IN ARRAY ARRAY['subscription_payments', 'invoice_counters', 'referral_codes', 'referrals'] LOOP
    EXECUTE format('ALTER TABLE app.%I ENABLE ROW LEVEL SECURITY', t);
    EXECUTE format('ALTER TABLE app.%I FORCE ROW LEVEL SECURITY', t);
  END LOOP;
END $$;

-- Webhook KPay : le paiement est retrouvé par son externalId (app.kpay_payment), puis l'agence est fixée.
DROP POLICY IF EXISTS payment_access ON app.subscription_payments;
CREATE POLICY payment_access ON app.subscription_payments TO koeda_app
  USING (agency_id = current_setting('app.agency_id')::uuid OR id::text = current_setting('app.kpay_payment', true))
  WITH CHECK (agency_id = current_setting('app.agency_id')::uuid);

-- Compteur global des factures : aucune donnée d'agence.
DROP POLICY IF EXISTS counter_access ON app.invoice_counters;
CREATE POLICY counter_access ON app.invoice_counters TO koeda_app USING (true) WITH CHECK (true);

-- Lien de parrainage : la marraine est retrouvée par son code (app.ref_code), en lecture seulement.
DROP POLICY IF EXISTS code_access ON app.referral_codes;
CREATE POLICY code_access ON app.referral_codes TO koeda_app
  USING (agency_id = current_setting('app.agency_id')::uuid OR code = current_setting('app.ref_code', true))
  WITH CHECK (agency_id = current_setting('app.agency_id')::uuid);

-- Parrainage visible par la marraine et la filleule.
DROP POLICY IF EXISTS referral_access ON app.referrals;
CREATE POLICY referral_access ON app.referrals TO koeda_app
  USING (current_setting('app.agency_id')::uuid IN (referrer_agency_id, referred_agency_id))
  WITH CHECK (current_setting('app.agency_id')::uuid IN (referrer_agency_id, referred_agency_id));

DO $$
DECLARE t text;
BEGIN
  FOREACH t IN ARRAY ARRAY['subscription_events', 'invoices'] LOOP
    EXECUTE format('DROP TRIGGER IF EXISTS %I ON app.%I', t || '_append_only', t);
    EXECUTE format('CREATE TRIGGER %I BEFORE UPDATE OR DELETE ON app.%I FOR EACH ROW EXECUTE FUNCTION app.refuse_change()', t || '_append_only', t);
  END LOOP;
END $$;

-- Aiguillage KPay / SasPay (décision du 30/11) : une seule ligne ; l'application ne pose que la panne KPay,
-- la console choisit le mode.
INSERT INTO ops.payment_routing (id) VALUES (1) ON CONFLICT DO NOTHING;
GRANT USAGE ON SCHEMA ops TO koeda_app;
GRANT SELECT, UPDATE (kpay_down_until, kpay_down_reason) ON ops.payment_routing TO koeda_app;
GRANT SELECT, UPDATE (mode, kpay_down_until, kpay_down_reason, updated_by, updated_at) ON ops.payment_routing TO koeda_admin_ops;
