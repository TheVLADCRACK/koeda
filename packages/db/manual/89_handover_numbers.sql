-- Reçus de versement (D-15) : numérote une fois les versements enregistrés avant l'arrivée du numéro,
-- dans l'ordre d'enregistrement, puis cale le compteur de l'agence. Idempotent : ne touche que les lignes sans numéro.
-- La table est en ajout seulement et sous RLS forcée : les deux protections sont levées pour cette seule écriture,
-- dans la transaction du script, puis rétablies.
DO $$
BEGIN
  ALTER TABLE app.cash_handovers NO FORCE ROW LEVEL SECURITY;
  ALTER TABLE app.money_counters NO FORCE ROW LEVEL SECURITY;
  IF EXISTS (SELECT 1 FROM app.cash_handovers WHERE number IS NULL) THEN
    ALTER TABLE app.cash_handovers DISABLE TRIGGER cash_handovers_append_only;
    UPDATE app.cash_handovers h SET number = n.rn
      FROM (SELECT id, coalesce((SELECT max(number) FROM app.cash_handovers x WHERE x.agency_id = c.agency_id), 0)
                     + row_number() OVER (PARTITION BY agency_id ORDER BY created_at, id) AS rn
              FROM app.cash_handovers c WHERE number IS NULL) n
      WHERE h.id = n.id;
    INSERT INTO app.money_counters (agency_id, handover)
      SELECT agency_id, max(number) FROM app.cash_handovers GROUP BY agency_id
      ON CONFLICT (agency_id) DO UPDATE SET handover = greatest(app.money_counters.handover, EXCLUDED.handover);
    ALTER TABLE app.cash_handovers ENABLE TRIGGER cash_handovers_append_only;
  END IF;
  ALTER TABLE app.cash_handovers FORCE ROW LEVEL SECURITY;
  ALTER TABLE app.money_counters FORCE ROW LEVEL SECURITY;
END $$;
