-- RLS (docs/DATABASE.md § 6). Une valeur non fixée fait échouer la requête.
-- app.agency_id : agence de la session ; app.actor_id : utilisateur connecté (sert à retrouver son agence).

ALTER TABLE app.agencies ENABLE ROW LEVEL SECURITY;
ALTER TABLE app.agencies FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS agency_isolation ON app.agencies;
CREATE POLICY agency_isolation ON app.agencies TO koeda_app
  USING (id = current_setting('app.agency_id')::uuid)
  WITH CHECK (id = current_setting('app.agency_id')::uuid);

ALTER TABLE app.members ENABLE ROW LEVEL SECURITY;
ALTER TABLE app.members FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS member_isolation ON app.members;
DROP POLICY IF EXISTS member_read ON app.members;
DROP POLICY IF EXISTS member_insert ON app.members;
DROP POLICY IF EXISTS member_update ON app.members;
DROP POLICY IF EXISTS member_delete ON app.members;
CREATE POLICY member_read ON app.members FOR SELECT TO koeda_app
  USING (agency_id = current_setting('app.agency_id')::uuid OR user_id = current_setting('app.actor_id')::uuid);
CREATE POLICY member_insert ON app.members FOR INSERT TO koeda_app
  WITH CHECK (agency_id = current_setting('app.agency_id')::uuid);
CREATE POLICY member_update ON app.members FOR UPDATE TO koeda_app
  USING (agency_id = current_setting('app.agency_id')::uuid)
  WITH CHECK (agency_id = current_setting('app.agency_id')::uuid);
-- Le propriétaire ne peut jamais être retiré (transfert de propriété : par le support, CDC § 5.1).
CREATE POLICY member_delete ON app.members FOR DELETE TO koeda_app
  USING (agency_id = current_setting('app.agency_id')::uuid AND NOT is_owner);

ALTER TABLE app.onboarding_answers ENABLE ROW LEVEL SECURITY;
ALTER TABLE app.onboarding_answers FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS answer_isolation ON app.onboarding_answers;
CREATE POLICY answer_isolation ON app.onboarding_answers TO koeda_app
  USING (agency_id = current_setting('app.agency_id')::uuid)
  WITH CHECK (agency_id = current_setting('app.agency_id')::uuid);

ALTER TABLE app.role_templates ENABLE ROW LEVEL SECURITY;
ALTER TABLE app.role_templates FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS template_isolation ON app.role_templates;
CREATE POLICY template_isolation ON app.role_templates TO koeda_app
  USING (agency_id = current_setting('app.agency_id')::uuid)
  WITH CHECK (agency_id = current_setting('app.agency_id')::uuid);

-- Invitations : l'agence voit les siennes ; la personne invitée retrouve la sienne par l'empreinte de son jeton
-- (app.invite_token, absent par défaut : son absence n'ouvre rien).
ALTER TABLE app.invitations ENABLE ROW LEVEL SECURITY;
ALTER TABLE app.invitations FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS invitation_access ON app.invitations;
CREATE POLICY invitation_access ON app.invitations TO koeda_app
  USING (agency_id = current_setting('app.agency_id')::uuid OR token_hash = current_setting('app.invite_token', true))
  WITH CHECK (agency_id = current_setting('app.agency_id')::uuid OR token_hash = current_setting('app.invite_token', true));

-- Lot 2a : isolation par agence, même politique pour chaque table.
DO $$
DECLARE t text;
BEGIN
  FOREACH t IN ARRAY ARRAY['partners', 'partner_payout_numbers', 'drivers', 'zones', 'zone_places', 'reasons'] LOOP
    EXECUTE format('ALTER TABLE app.%I ENABLE ROW LEVEL SECURITY', t);
    EXECUTE format('ALTER TABLE app.%I FORCE ROW LEVEL SECURITY', t);
    EXECUTE format('DROP POLICY IF EXISTS agency_isolation ON app.%I', t);
    EXECUTE format(
      'CREATE POLICY agency_isolation ON app.%I TO koeda_app
         USING (agency_id = current_setting(''app.agency_id'')::uuid)
         WITH CHECK (agency_id = current_setting(''app.agency_id'')::uuid)', t);
  END LOOP;
END $$;

-- Lot 2b : commandes.
DO $$
DECLARE t text;
BEGIN
  FOREACH t IN ARRAY ARRAY['orders', 'order_items', 'order_events', 'order_counters'] LOOP
    EXECUTE format('ALTER TABLE app.%I ENABLE ROW LEVEL SECURITY', t);
    EXECUTE format('ALTER TABLE app.%I FORCE ROW LEVEL SECURITY', t);
    EXECUTE format('DROP POLICY IF EXISTS agency_isolation ON app.%I', t);
    EXECUTE format(
      'CREATE POLICY agency_isolation ON app.%I TO koeda_app
         USING (agency_id = current_setting(''app.agency_id'')::uuid)
         WITH CHECK (agency_id = current_setting(''app.agency_id'')::uuid)', t);
  END LOOP;
END $$;

-- Lot 2d : liste noire par agence ; rappels par agence et par utilisateur (personne ne voit ceux d'un collègue).
ALTER TABLE app.customer_flags ENABLE ROW LEVEL SECURITY;
ALTER TABLE app.customer_flags FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS agency_isolation ON app.customer_flags;
CREATE POLICY agency_isolation ON app.customer_flags TO koeda_app
  USING (agency_id = current_setting('app.agency_id')::uuid)
  WITH CHECK (agency_id = current_setting('app.agency_id')::uuid);

ALTER TABLE app.reminders ENABLE ROW LEVEL SECURITY;
ALTER TABLE app.reminders FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS own_reminders ON app.reminders;
CREATE POLICY own_reminders ON app.reminders TO koeda_app
  USING (agency_id = current_setting('app.agency_id')::uuid AND user_id = current_setting('app.actor_id')::uuid)
  WITH CHECK (agency_id = current_setting('app.agency_id')::uuid AND user_id = current_setting('app.actor_id')::uuid);

-- Lot 3 : codes d'activation des livreurs, par agence.
ALTER TABLE app.driver_activation_codes ENABLE ROW LEVEL SECURITY;
ALTER TABLE app.driver_activation_codes FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS agency_isolation ON app.driver_activation_codes;
CREATE POLICY agency_isolation ON app.driver_activation_codes TO koeda_app
  USING (agency_id = current_setting('app.agency_id')::uuid)
  WITH CHECK (agency_id = current_setting('app.agency_id')::uuid);

-- Lot 4 : argent, par agence.
DO $$
DECLARE t text;
BEGIN
  FOREACH t IN ARRAY ARRAY['cash_handovers', 'cash_discrepancies', 'parcel_returns', 'partner_transfers', 'statements', 'disputes', 'money_counters'] LOOP
    EXECUTE format('ALTER TABLE app.%I ENABLE ROW LEVEL SECURITY', t);
    EXECUTE format('ALTER TABLE app.%I FORCE ROW LEVEL SECURITY', t);
    EXECUTE format('DROP POLICY IF EXISTS agency_isolation ON app.%I', t);
    EXECUTE format(
      'CREATE POLICY agency_isolation ON app.%I TO koeda_app
         USING (agency_id = current_setting(''app.agency_id'')::uuid)
         WITH CHECK (agency_id = current_setting(''app.agency_id'')::uuid)', t);
  END LOOP;
END $$;

-- Lot 6 : stock, par agence.
DO $$
DECLARE t text;
BEGIN
  FOREACH t IN ARRAY ARRAY['products', 'stock_movements', 'goods_receipts', 'storage_fees'] LOOP
    EXECUTE format('ALTER TABLE app.%I ENABLE ROW LEVEL SECURITY', t);
    EXECUTE format('ALTER TABLE app.%I FORCE ROW LEVEL SECURITY', t);
    EXECUTE format('DROP POLICY IF EXISTS agency_isolation ON app.%I', t);
    EXECUTE format(
      'CREATE POLICY agency_isolation ON app.%I TO koeda_app
         USING (agency_id = current_setting(''app.agency_id'')::uuid)
         WITH CHECK (agency_id = current_setting(''app.agency_id'')::uuid)', t);
  END LOOP;
END $$;

-- Lot 7 : RH et journal, par agence.
DO $$
DECLARE t text;
BEGIN
  FOREACH t IN ARRAY ARRAY['employee_files', 'bonuses', 'payroll_payments', 'activity_log'] LOOP
    EXECUTE format('ALTER TABLE app.%I ENABLE ROW LEVEL SECURITY', t);
    EXECUTE format('ALTER TABLE app.%I FORCE ROW LEVEL SECURITY', t);
    EXECUTE format('DROP POLICY IF EXISTS agency_isolation ON app.%I', t);
    EXECUTE format(
      'CREATE POLICY agency_isolation ON app.%I TO koeda_app
         USING (agency_id = current_setting(''app.agency_id'')::uuid)
         WITH CHECK (agency_id = current_setting(''app.agency_id'')::uuid)', t);
  END LOOP;
END $$;
