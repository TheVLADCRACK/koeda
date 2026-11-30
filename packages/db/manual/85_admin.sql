-- Lot 5 : console d'administration (CDC § 8.17.2, DATABASE.md § 4). Rejoué à chaque migration.
-- koeda_admin_ops lit les agences (sans les données des clients finaux), n'écrit que l'essai / les jours offerts,
-- les tarifs et le schéma ops ; aucun droit d'écriture sur les paiements ni les factures.

REVOKE ALL ON SCHEMA admin, ops FROM PUBLIC;
GRANT USAGE ON SCHEMA admin, ops, app, ref, auth TO koeda_admin_ops;
GRANT USAGE ON SCHEMA ops TO koeda_app;

-- Comptes et sessions de la console (Better Auth) ; journal et notes.
GRANT SELECT, INSERT, UPDATE, DELETE ON admin."user", admin.session, admin.account, admin.verification, admin.two_factor TO koeda_admin_ops;
GRANT SELECT, INSERT ON admin.audit_log, admin.agency_notes TO koeda_admin_ops;
-- Demandes de suppression (C-22) : jamais effacées, seulement annulées ou marquées exécutées.
GRANT SELECT, INSERT, UPDATE ON admin.deletion_requests TO koeda_admin_ops;
DROP TRIGGER IF EXISTS audit_log_append_only ON admin.audit_log;
CREATE TRIGGER audit_log_append_only BEFORE UPDATE OR DELETE ON admin.audit_log FOR EACH ROW EXECUTE FUNCTION app.refuse_change();

-- Exploitation : la console écrit, l'application lit (suspension, maintenance) ou déclare ses erreurs.
GRANT SELECT, INSERT, UPDATE, DELETE ON ops.suspensions, ops.maintenance TO koeda_admin_ops;
GRANT SELECT, UPDATE (status) ON ops.error_groups TO koeda_admin_ops;
GRANT SELECT ON ops.suspensions, ops.maintenance TO koeda_app;
GRANT SELECT, INSERT ON ops.error_groups TO koeda_app;
GRANT UPDATE (count, agencies, last_request_id, last_at, status, stack) ON ops.error_groups TO koeda_app;

-- Référentiels : lecture ; tarifs historisés (insertion d'un nouveau prix seulement).
GRANT SELECT ON ALL TABLES IN SCHEMA ref TO koeda_admin_ops;
GRANT INSERT ON ref.plan_prices TO koeda_admin_ops;

-- Comptes des agences : identité et dernière activité, jamais les mots de passe.
GRANT SELECT (id, name, email, email_verified, first_name, last_name, country_code, phone, whatsapp, marketing_opt_in, locale, created_at) ON auth."user" TO koeda_admin_ops;
GRANT SELECT (id, user_id, updated_at, expires_at, user_agent) ON auth.session TO koeda_admin_ops;
-- Incident de sécurité (C-10, C-11, décision du 29/11) : couper les sessions d'un compte, chaque fois journalisé.
GRANT DELETE ON auth.session TO koeda_admin_ops;
-- App livreur : version et activité des téléphones (jamais le jeton), fermeture des sessions.
GRANT SELECT (id, agency_id, driver_id, device, app_version, last_seen_at, revoked_at, created_at) ON app.driver_sessions TO koeda_admin_ops;
GRANT UPDATE (revoked_at) ON app.driver_sessions TO koeda_admin_ops;
DROP POLICY IF EXISTS admin_read ON app.driver_sessions;
CREATE POLICY admin_read ON app.driver_sessions FOR SELECT TO koeda_admin_ops USING (true);
DROP POLICY IF EXISTS admin_revoke ON app.driver_sessions;
CREATE POLICY admin_revoke ON app.driver_sessions FOR UPDATE TO koeda_admin_ops USING (true) WITH CHECK (true);

-- Données des agences : lecture des tables utiles à la console, rien sur les clients finaux.
GRANT SELECT ON app.agencies, app.members, app.drivers, app.partners, app.partner_links, app.onboarding_answers, app.statements,
  app.subscriptions, app.subscription_events, app.subscription_payments, app.invoices, app.referrals, app.referral_codes TO koeda_admin_ops;
GRANT SELECT (id, agency_id, partner_id, driver_id, type, status, origin, amount_to_collect, fee, created_at, launched_at, closed_at) ON app.orders TO koeda_admin_ops;
GRANT UPDATE (trial_ends_at, paid_until, updated_at) ON app.subscriptions TO koeda_admin_ops;
GRANT INSERT ON app.subscription_events TO koeda_admin_ops;

DO $$
DECLARE t text;
BEGIN
  FOREACH t IN ARRAY ARRAY['agencies', 'members', 'drivers', 'partners', 'partner_links', 'onboarding_answers', 'statements', 'orders',
    'subscriptions', 'subscription_events', 'subscription_payments', 'invoices', 'referrals', 'referral_codes'] LOOP
    EXECUTE format('DROP POLICY IF EXISTS admin_read ON app.%I', t);
    EXECUTE format('CREATE POLICY admin_read ON app.%I FOR SELECT TO koeda_admin_ops USING (true)', t);
  END LOOP;
END $$;
DROP POLICY IF EXISTS admin_update ON app.subscriptions;
CREATE POLICY admin_update ON app.subscriptions FOR UPDATE TO koeda_admin_ops USING (true) WITH CHECK (true);
DROP POLICY IF EXISTS admin_insert ON app.subscription_events;
CREATE POLICY admin_insert ON app.subscription_events FOR INSERT TO koeda_admin_ops WITH CHECK (true);

-- Garde-fous : la console ne peut ni écrire un paiement ou une facture, ni contourner la RLS.
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'koeda_admin_ops' AND (rolsuper OR rolbypassrls)) THEN
    RAISE EXCEPTION 'koeda_admin_ops ne doit pas contourner la RLS';
  END IF;
  IF has_table_privilege('koeda_admin_ops', 'app.subscription_payments', 'INSERT, UPDATE, DELETE')
     OR has_table_privilege('koeda_admin_ops', 'app.invoices', 'INSERT, UPDATE, DELETE') THEN
    RAISE EXCEPTION 'koeda_admin_ops ne doit pas écrire les paiements ni les factures';
  END IF;
END $$;

-- Questionnaire d'onboarding (C-26) : nouvelle version publiée depuis la console ; l'ancienne est désactivée, jamais modifiée.
GRANT SELECT, INSERT ON ref.onboarding_questions TO koeda_admin_ops;
GRANT UPDATE (active) ON ref.onboarding_questions TO koeda_admin_ops;
