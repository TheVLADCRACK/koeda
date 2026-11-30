-- Tables en ajout seulement (docs/DATABASE.md § 1) : refus de toute modification ou suppression,
-- en plus des droits. Seule la purge à 90 jours du worker (lot 7) passera par une fonction dédiée.
CREATE OR REPLACE FUNCTION app.refuse_change() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  -- Seule exception : l'effacement d'une agence par le worker (admin.execute_deletion, manual/83_worker.sql).
  IF current_setting('app.erasing', true) = 'on' AND session_user = 'koeda_worker' THEN
    RETURN COALESCE(NEW, OLD);
  END IF;
  RAISE EXCEPTION 'Table en ajout seulement : % refusé sur %', TG_OP, TG_TABLE_NAME;
END $$;

DROP TRIGGER IF EXISTS order_events_append_only ON app.order_events;
CREATE TRIGGER order_events_append_only BEFORE UPDATE OR DELETE ON app.order_events
  FOR EACH ROW EXECUTE FUNCTION app.refuse_change();

-- Lot 4 : mouvements d'argent et colis rendus, en ajout seulement (en plus des droits).
DO $$
DECLARE t text;
BEGIN
  FOREACH t IN ARRAY ARRAY['cash_handovers', 'partner_transfers', 'parcel_returns'] LOOP
    EXECUTE format('DROP TRIGGER IF EXISTS %I ON app.%I', t || '_append_only', t);
    EXECUTE format('CREATE TRIGGER %I BEFORE UPDATE OR DELETE ON app.%I FOR EACH ROW EXECUTE FUNCTION app.refuse_change()', t || '_append_only', t);
  END LOOP;
END $$;

-- Un écart ne se modifie pas : seule la décision du propriétaire s'ajoute, une seule fois.
CREATE OR REPLACE FUNCTION app.discrepancy_decide_once() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF TG_OP = 'DELETE' OR OLD.decision IS NOT NULL
     OR NEW.amount <> OLD.amount OR NEW.reason <> OLD.reason OR NEW.driver_id <> OLD.driver_id OR NEW.created_at <> OLD.created_at THEN
    RAISE EXCEPTION 'Écart de caisse : seule la décision peut être ajoutée, une seule fois';
  END IF;
  RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS cash_discrepancies_decide_once ON app.cash_discrepancies;
CREATE TRIGGER cash_discrepancies_decide_once BEFORE UPDATE OR DELETE ON app.cash_discrepancies
  FOR EACH ROW EXECUTE FUNCTION app.discrepancy_decide_once();

-- Lot 6 : mouvements de stock, bons de réception et tarifs de stockage, en ajout seulement.
DO $$
DECLARE t text;
BEGIN
  FOREACH t IN ARRAY ARRAY['stock_movements', 'goods_receipts', 'storage_fees'] LOOP
    EXECUTE format('DROP TRIGGER IF EXISTS %I ON app.%I', t || '_append_only', t);
    EXECUTE format('CREATE TRIGGER %I BEFORE UPDATE OR DELETE ON app.%I FOR EACH ROW EXECUTE FUNCTION app.refuse_change()', t || '_append_only', t);
  END LOOP;
END $$;

-- Lot 7 : primes, paies payées et journal d'activité, en ajout seulement.
DO $$
DECLARE t text;
BEGIN
  FOREACH t IN ARRAY ARRAY['bonuses', 'payroll_payments', 'activity_log'] LOOP
    EXECUTE format('DROP TRIGGER IF EXISTS %I ON app.%I', t || '_append_only', t);
    EXECUTE format('CREATE TRIGGER %I BEFORE UPDATE OR DELETE ON app.%I FOR EACH ROW EXECUTE FUNCTION app.refuse_change()', t || '_append_only', t);
  END LOOP;
END $$;
