-- Assertions : la migration échoue si l'une d'elles est fausse.
DO $$
DECLARE missing text;
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname IN ('koeda_app', 'koeda_worker') AND (rolsuper OR rolbypassrls)) THEN
    RAISE EXCEPTION 'koeda_app ou koeda_worker peut contourner la RLS';
  END IF;

  SELECT string_agg(c.relname, ', ') INTO missing
  FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
  WHERE n.nspname = 'app' AND c.relkind = 'r' AND NOT (c.relrowsecurity AND c.relforcerowsecurity);
  IF missing IS NOT NULL THEN
    RAISE EXCEPTION 'Tables du schéma app sans RLS forcée : %', missing;
  END IF;
END $$;
