-- Lot 9 : espace partenaire (CDC § 7.5, § 8.9). Rejoué à chaque migration.
-- app.partner_id (fixé pour les requêtes d'un partenaire) limite chaque table à SES lignes, en plus de l'agence.

GRANT SELECT, INSERT, DELETE ON app.partner_links TO koeda_app;
GRANT SELECT, INSERT, UPDATE ON app.partner_invitations TO koeda_app;

ALTER TABLE app.partner_links ENABLE ROW LEVEL SECURITY;
ALTER TABLE app.partner_links FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS link_access ON app.partner_links;
-- Le partenaire retrouve ses agences par son compte (app.actor_id) ; seule l'agence crée ou retire un lien.
CREATE POLICY link_access ON app.partner_links TO koeda_app
  USING (agency_id = current_setting('app.agency_id')::uuid OR user_id = current_setting('app.actor_id')::uuid)
  WITH CHECK (agency_id = current_setting('app.agency_id')::uuid);

ALTER TABLE app.partner_invitations ENABLE ROW LEVEL SECURITY;
ALTER TABLE app.partner_invitations FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS invitation_access ON app.partner_invitations;
CREATE POLICY invitation_access ON app.partner_invitations TO koeda_app
  USING (agency_id = current_setting('app.agency_id')::uuid OR token_hash = current_setting('app.partner_invite', true))
  WITH CHECK (agency_id = current_setting('app.agency_id')::uuid);

-- Portée partenaire : politique restrictive (s'ajoute à l'isolation par agence) sur toutes les tables de l'agence.
CREATE OR REPLACE FUNCTION app.partner_scope() RETURNS uuid LANGUAGE sql STABLE AS
  $$ SELECT nullif(current_setting('app.partner_id', true), '')::uuid $$;

DO $$
DECLARE
  t text;
  cond text;
BEGIN
  FOR t IN SELECT tablename FROM pg_tables WHERE schemaname = 'app' LOOP
    cond := CASE
      -- Lignes du partenaire
      WHEN t IN ('orders', 'products', 'goods_receipts', 'storage_fees', 'partner_transfers', 'statements', 'disputes', 'partner_payout_numbers') THEN 'partner_id = app.partner_scope()'
      WHEN t = 'partners' THEN 'id = app.partner_scope()'
      -- Rattachées à ses commandes ou à ses produits (sous-requêtes elles-mêmes filtrées)
      WHEN t IN ('order_items', 'order_events') THEN 'order_id IN (SELECT id FROM app.orders)'
      WHEN t = 'stock_movements' THEN 'product_id IN (SELECT id FROM app.products)'
      WHEN t = 'drivers' THEN 'id IN (SELECT driver_id FROM app.orders)'
      -- Réglages communs de l'agence, nécessaires à l'affichage et à la création de commande
      WHEN t IN ('agencies', 'reasons', 'order_counters', 'partner_links', 'partner_invitations') THEN 'true'
      -- Ses notifications (livrée, échec) : la règle own_rows limite déjà à ses propres lignes
      WHEN t = 'notifications' THEN 'true'
      -- Support : ses propres conversations avec l'équipe Koeda, jamais celles de l'agence
      WHEN t = 'support_conversations' THEN 'partner_id = app.partner_scope()'
      WHEN t = 'support_messages' THEN 'conversation_id IN (SELECT id FROM app.support_conversations)'
      ELSE 'false'
    END;
    EXECUTE format('DROP POLICY IF EXISTS partner_scope ON app.%I', t);
    EXECUTE format('CREATE POLICY partner_scope ON app.%I AS RESTRICTIVE TO koeda_app USING (app.partner_scope() IS NULL OR %s) WITH CHECK (app.partner_scope() IS NULL OR %s)', t, cond, cond);
  END LOOP;
END $$;
GRANT EXECUTE ON FUNCTION app.partner_scope() TO koeda_app;
