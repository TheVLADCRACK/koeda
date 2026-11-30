-- Centre d'alertes (C-31, C-32, CDC § 8.17.8). Rejoué à chaque migration.

-- Messages : écrits par la console, lus par l'application (chaque agence filtre sur agency_ids).
GRANT SELECT, INSERT, UPDATE ON ops.announcements TO koeda_admin_ops;
GRANT SELECT ON ops.announcements TO koeda_app;

-- Statistiques (vue, clic, fermeture) : écrites par l'utilisateur de l'agence, en ajout seulement ; lues par la console.
GRANT SELECT, INSERT ON app.announcement_events TO koeda_app;
GRANT SELECT ON app.announcement_events TO koeda_admin_ops;
ALTER TABLE app.announcement_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE app.announcement_events FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS agency_isolation ON app.announcement_events;
CREATE POLICY agency_isolation ON app.announcement_events TO koeda_app
  USING (agency_id = current_setting('app.agency_id')::uuid AND user_id = current_setting('app.actor_id')::uuid)
  WITH CHECK (agency_id = current_setting('app.agency_id')::uuid AND user_id = current_setting('app.actor_id')::uuid);
DROP POLICY IF EXISTS admin_read ON app.announcement_events;
CREATE POLICY admin_read ON app.announcement_events FOR SELECT TO koeda_admin_ops USING (true);
