-- Worker (apps/worker, pg-boss) : rôle koeda_worker, droits ciblés seulement (docs/DATABASE.md § 5).
-- pg-boss crée et gère son propre schéma « pgboss ».
DO $$ BEGIN EXECUTE format('GRANT CREATE ON DATABASE %I TO koeda_worker', current_database()); END $$;

-- Paiements en attente : identifiants seulement ; la relecture chez le prestataire passe par l'application.
GRANT SELECT (id, status, created_at) ON app.subscription_payments TO koeda_worker;
DROP POLICY IF EXISTS worker_pending ON app.subscription_payments;
CREATE POLICY worker_pending ON app.subscription_payments FOR SELECT TO koeda_worker USING (status IN ('initiated', 'pending'));

-- Suppressions d'agence dues (C-22) : lecture des demandes programmées, effacement par la fonction ci-dessous.
GRANT USAGE ON SCHEMA admin TO koeda_worker;
GRANT SELECT (id, status, execute_at) ON admin.deletion_requests TO koeda_worker;

-- Le propriétaire des tables est soumis à la RLS forcée : accès limité à l'effacement lancé par le worker
-- (une suppression avec WHERE exige aussi la lecture).
DROP POLICY IF EXISTS erasure ON app.agencies;
CREATE POLICY erasure ON app.agencies TO koeda_owner USING (current_setting('app.erasing', true) = 'on' AND session_user = 'koeda_worker');
DROP POLICY IF EXISTS erasure ON app.members;
CREATE POLICY erasure ON app.members FOR SELECT TO koeda_owner USING (current_setting('app.erasing', true) = 'on' AND session_user = 'koeda_worker');

/*
 * Effacement d'une agence, 7 jours après la demande confirmée (DATABASE.md § 7) : suppression en cascade ;
 * restent les paiements et les factures (agence mise à NULL) et le journal de la console (identifiants seulement).
 * Les comptes des membres de l'agence sont supprimés avec elle. Rejouable : une demande déjà traitée est ignorée.
 */
CREATE OR REPLACE FUNCTION admin.execute_deletion(p_request uuid) RETURNS text
LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, pg_temp AS $$
DECLARE
  r admin.deletion_requests%ROWTYPE;
  users uuid[];
BEGIN
  IF session_user <> 'koeda_worker' THEN RAISE EXCEPTION 'Réservé au worker'; END IF;
  SELECT * INTO r FROM admin.deletion_requests WHERE id = p_request FOR UPDATE;
  IF NOT FOUND OR r.status <> 'scheduled' OR r.execute_at IS NULL OR r.execute_at > now() OR r.agency_id IS NULL THEN
    RETURN 'skipped';
  END IF;
  PERFORM set_config('app.erasing', 'on', true);
  SELECT coalesce(array_agg(user_id), '{}') INTO users FROM app.members WHERE agency_id = r.agency_id;
  DELETE FROM app.agencies WHERE id = r.agency_id;
  DELETE FROM auth."user" WHERE id = ANY (users);
  UPDATE admin.deletion_requests SET status = 'done', executed_at = now() WHERE id = p_request;
  INSERT INTO admin.audit_log (id, actor_id, actor_name, kind, agency_id, data)
    VALUES (gen_random_uuid(), NULL, 'Tâche de nuit', 'deletion.executed', r.agency_id, jsonb_build_object('request', p_request, 'name', r.agency_name, 'accounts', cardinality(users)));
  PERFORM set_config('app.erasing', '', true);
  RETURN 'done';
END $$;
REVOKE ALL ON FUNCTION admin.execute_deletion(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION admin.execute_deletion(uuid) TO koeda_worker;

-- Monitoring (C-18) : le worker teste les services et relève la charge ; l'application cumule les durées de ses routes.
GRANT USAGE ON SCHEMA ops TO koeda_worker;
GRANT SELECT, INSERT, UPDATE, DELETE ON ops.health_checks, ops.host_metrics TO koeda_worker;
GRANT DELETE ON ops.route_stats TO koeda_worker;
GRANT SELECT ON ops.payment_routing TO koeda_worker;
GRANT SELECT, INSERT, UPDATE ON ops.route_stats TO koeda_app;
GRANT SELECT ON ops.health_checks, ops.host_metrics, ops.route_stats TO koeda_admin_ops;
-- Durées des routes : histogramme additionné case par case (même nombre de cases).
CREATE OR REPLACE FUNCTION ops.add_buckets(a integer[], b integer[]) RETURNS integer[] LANGUAGE sql IMMUTABLE AS $$
  SELECT array_agg(coalesce(x, 0) + coalesce(y, 0) ORDER BY i) FROM unnest(a, b) WITH ORDINALITY AS t(x, y, i)
$$;
GRANT EXECUTE ON FUNCTION ops.add_buckets(integer[], integer[]) TO koeda_app;

-- Journaux (C-35) : l'application et le worker écrivent, le worker purge après 30 jours, la console lit.
GRANT INSERT ON ops.app_logs TO koeda_app, koeda_worker;
GRANT USAGE ON SEQUENCE ops.app_logs_id_seq TO koeda_app, koeda_worker;
GRANT DELETE ON ops.app_logs TO koeda_worker;
GRANT SELECT ON ops.app_logs TO koeda_admin_ops;
