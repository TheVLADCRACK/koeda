-- Lot 5c : centre de notifications et Web Push (CDC § 8.11). Rejoué à chaque migration.
-- Chacun ne voit que SES notifications ; n'importe quel membre peut en créer pour un collègue de la même agence.

GRANT SELECT, INSERT, DELETE ON app.notifications, app.push_subscriptions TO koeda_app;
GRANT UPDATE (read_at) ON app.notifications TO koeda_app;
GRANT SELECT, INSERT, UPDATE ON app.notification_prefs TO koeda_app;

DO $$
DECLARE t text;
BEGIN
  FOREACH t IN ARRAY ARRAY['notifications', 'notification_prefs', 'push_subscriptions'] LOOP
    EXECUTE format('ALTER TABLE app.%I ENABLE ROW LEVEL SECURITY', t);
    EXECUTE format('ALTER TABLE app.%I FORCE ROW LEVEL SECURITY', t);
    EXECUTE format('DROP POLICY IF EXISTS agency_isolation ON app.%I', t);
    EXECUTE format('DROP POLICY IF EXISTS own_rows ON app.%I', t);
    EXECUTE format('DROP POLICY IF EXISTS agency_insert ON app.%I', t);
    -- Lecture, modification, suppression : ses propres lignes.
    EXECUTE format('CREATE POLICY own_rows ON app.%I TO koeda_app USING (agency_id = current_setting(''app.agency_id'')::uuid AND user_id = current_setting(''app.actor_id'')::uuid)', t);
    -- Création : dans son agence (notifications envoyées aux collègues).
    EXECUTE format('CREATE POLICY agency_insert ON app.%I FOR INSERT TO koeda_app WITH CHECK (agency_id = current_setting(''app.agency_id'')::uuid)', t);
  END LOOP;
END $$;

-- Envoi Web Push : le serveur relit les abonnements des destinataires de l'agence (jamais exposés au navigateur).
DROP POLICY IF EXISTS agency_push_read ON app.push_subscriptions;
CREATE POLICY agency_push_read ON app.push_subscriptions FOR SELECT TO koeda_app USING (agency_id = current_setting('app.agency_id')::uuid);
DROP POLICY IF EXISTS agency_push_delete ON app.push_subscriptions;
CREATE POLICY agency_push_delete ON app.push_subscriptions FOR DELETE TO koeda_app USING (agency_id = current_setting('app.agency_id')::uuid); -- abonnements expirés
-- Préférences des destinataires : lues par le serveur pour choisir les canaux.
DROP POLICY IF EXISTS agency_prefs_read ON app.notification_prefs;
CREATE POLICY agency_prefs_read ON app.notification_prefs FOR SELECT TO koeda_app USING (agency_id = current_setting('app.agency_id')::uuid);

-- Console : réponse du support → notification à l'auteur de la conversation.
GRANT INSERT ON app.notifications TO koeda_admin_ops;
DROP POLICY IF EXISTS admin_insert ON app.notifications;
CREATE POLICY admin_insert ON app.notifications FOR INSERT TO koeda_admin_ops WITH CHECK (true);
