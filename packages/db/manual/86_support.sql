-- Lot 5b : support intégré (CDC § 8.14). Rejoué à chaque migration.

-- Agence : ses conversations et messages (RLS par agence, messages en ajout seulement).
GRANT SELECT, INSERT ON app.support_conversations, app.support_messages TO koeda_app;
GRANT UPDATE (status, unread_by_agency, last_message_at) ON app.support_conversations TO koeda_app;
GRANT SELECT ON ops.faq_entries TO koeda_app;
GRANT UPDATE (views) ON ops.faq_entries TO koeda_app;

DO $$
DECLARE t text;
BEGIN
  FOREACH t IN ARRAY ARRAY['support_conversations', 'support_messages'] LOOP
    EXECUTE format('ALTER TABLE app.%I ENABLE ROW LEVEL SECURITY', t);
    EXECUTE format('ALTER TABLE app.%I FORCE ROW LEVEL SECURITY', t);
    EXECUTE format('DROP POLICY IF EXISTS agency_isolation ON app.%I', t);
    EXECUTE format('CREATE POLICY agency_isolation ON app.%I TO koeda_app USING (agency_id = current_setting(''app.agency_id'')::uuid) WITH CHECK (agency_id = current_setting(''app.agency_id'')::uuid)', t);
    -- Console : toutes les conversations (lecture, réponse, statut).
    EXECUTE format('DROP POLICY IF EXISTS admin_support ON app.%I', t);
    EXECUTE format('CREATE POLICY admin_support ON app.%I TO koeda_admin_ops USING (true) WITH CHECK (true)', t);
  END LOOP;
END $$;
DROP TRIGGER IF EXISTS support_messages_append_only ON app.support_messages;
CREATE TRIGGER support_messages_append_only BEFORE UPDATE OR DELETE ON app.support_messages FOR EACH ROW EXECUTE FUNCTION app.refuse_change();

-- Console : lit et répond ; FAQ et réponses enregistrées.
GRANT SELECT, INSERT ON app.support_conversations, app.support_messages TO koeda_admin_ops;
GRANT UPDATE (status, unread_by_agency, last_message_at) ON app.support_conversations TO koeda_admin_ops;
GRANT SELECT, INSERT, UPDATE, DELETE ON ops.faq_entries, admin.saved_replies TO koeda_admin_ops;

-- FAQ de départ (insertion seulement : les modifications faites dans la console ne sont jamais écrasées).
INSERT INTO ops.faq_entries (id, category, position, question, answer) VALUES
  ('01a2e000-0000-7000-8000-000000000001', 'Livreurs', 1,
   '{"fr": "Comment ajouter un livreur ?", "en": "How do I add a driver?"}',
   '{"fr": "Réseau › Livreurs › Ajouter un livreur : saisissez son nom et son numéro, puis donnez-lui le code d''activation affiché pour l''app livreur.", "en": "Network › Drivers › Add a driver: enter the name and number, then give the driver the activation code shown for the driver app."}'),
  ('01a2e000-0000-7000-8000-000000000002', 'Relevés', 2,
   '{"fr": "Comment partager un relevé sur WhatsApp ?", "en": "How do I share a statement on WhatsApp?"}',
   '{"fr": "Argent › Relevés › choisissez le partenaire › Partager sur WhatsApp. Sans WhatsApp sur cet ordinateur, utilisez Télécharger le PDF puis joignez-le dans WhatsApp Web.", "en": "Money › Statements › pick the partner › Share on WhatsApp. Without WhatsApp on this computer, use Download PDF and attach it in WhatsApp Web."}'),
  ('01a2e000-0000-7000-8000-000000000003', 'Abonnement', 3,
   '{"fr": "Comment renouveler mon abonnement ?", "en": "How do I renew my subscription?"}',
   '{"fr": "Paramètres › Abonnement › Choisir ma formule, puis payez par Mobile Money ou carte. Les jours restants s''ajoutent à la nouvelle période.", "en": "Settings › Subscription › Choose my plan, then pay by Mobile Money or card. Remaining days are added to the new period."}')
ON CONFLICT DO NOTHING;
