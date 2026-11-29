-- App livreur (CDC § 8.5). Rejoué à chaque migration.
-- Jeton Bearer : retrouvé par son empreinte (app.driver_token) avant de connaître l'agence ;
-- activation : codes encore valables lisibles sans agence (app.driver_activation = on), le temps de la vérification.

GRANT SELECT, INSERT ON app.driver_sessions TO koeda_app;
GRANT UPDATE (last_seen_at, revoked_at, push_token, app_version) ON app.driver_sessions TO koeda_app;

ALTER TABLE app.driver_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE app.driver_sessions FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS session_access ON app.driver_sessions;
CREATE POLICY session_access ON app.driver_sessions TO koeda_app
  USING (agency_id = current_setting('app.agency_id')::uuid OR token_hash = current_setting('app.driver_token', true))
  WITH CHECK (agency_id = current_setting('app.agency_id')::uuid);

DROP POLICY IF EXISTS activation_lookup ON app.driver_activation_codes;
CREATE POLICY activation_lookup ON app.driver_activation_codes FOR SELECT TO koeda_app
  USING (current_setting('app.driver_activation', true) = 'on' AND used_at IS NULL AND replaced_at IS NULL AND expires_at > now());
DROP POLICY IF EXISTS activation_lookup ON app.drivers;
CREATE POLICY activation_lookup ON app.drivers FOR SELECT TO koeda_app
  USING (current_setting('app.driver_activation', true) = 'on' AND status IN ('pending', 'active'));
