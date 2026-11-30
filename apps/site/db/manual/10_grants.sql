-- Rôle applicatif site_app : lecture/écriture des données, aucun droit sur le schéma (DDL) ni sur neon_auth.
GRANT USAGE ON SCHEMA public TO site_app;
GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO site_app;
GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO site_app;
REVOKE CREATE ON SCHEMA public FROM site_app;
-- Le journal des envois et les conversions ne sont jamais modifiés par l'application (ajout seulement).
REVOKE UPDATE, DELETE ON conversion_events, conversion_dispatch_log, admin_login_log FROM site_app;
GRANT DELETE ON conversion_dispatch_log, admin_login_log TO site_app; -- purge de rétention seulement
-- Migrations Drizzle : invisibles pour l'application.
REVOKE ALL ON SCHEMA drizzle FROM site_app;
