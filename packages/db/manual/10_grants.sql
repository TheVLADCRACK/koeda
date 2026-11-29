-- Droits par rôle (docs/DATABASE.md § 4 et § 5). Idempotent.
REVOKE ALL ON SCHEMA public FROM PUBLIC;
REVOKE ALL ON SCHEMA app FROM PUBLIC;
GRANT USAGE ON SCHEMA app TO koeda_app, koeda_worker;

GRANT SELECT, INSERT, UPDATE ON app.agencies TO koeda_app;

-- Référentiels : lecture seule pour les applications (écriture par la console, lot 5).
REVOKE ALL ON SCHEMA ref FROM PUBLIC;
GRANT USAGE ON SCHEMA ref TO koeda_app, koeda_worker;
GRANT SELECT ON ALL TABLES IN SCHEMA ref TO koeda_app, koeda_worker;

-- Better Auth (comptes, sessions, codes) et compteur d'échecs de connexion.
REVOKE ALL ON SCHEMA auth FROM PUBLIC;
GRANT USAGE ON SCHEMA auth TO koeda_app, koeda_worker;
GRANT SELECT, INSERT, UPDATE, DELETE ON auth.user, auth.session, auth.account, auth.verification, auth.login_failures TO koeda_app;
GRANT SELECT ON auth.user TO koeda_worker;

-- Lot 1b : agence, membres, questionnaire.
GRANT SELECT, INSERT, UPDATE ON app.members TO koeda_app;
GRANT SELECT, INSERT ON app.onboarding_answers TO koeda_app;

-- Lot 1c : équipe, modèles personnalisés, invitations.
GRANT DELETE ON app.members TO koeda_app; -- retrait d'un employé ; le propriétaire est protégé par la RLS
GRANT SELECT, INSERT, UPDATE, DELETE ON app.role_templates TO koeda_app;
GRANT SELECT, INSERT, UPDATE ON app.invitations TO koeda_app;

-- Lot 2a : partenaires, livreurs, zones, motifs. Rien ne se supprime sauf quartiers, zones et numéros de reversement.
GRANT SELECT, INSERT, UPDATE ON app.partners, app.drivers, app.reasons TO koeda_app;
GRANT SELECT, INSERT, UPDATE, DELETE ON app.partner_payout_numbers, app.zones, app.zone_places TO koeda_app;

-- Lot 2b : commandes. Une commande ne se supprime jamais ; l'historique est en ajout seulement.
GRANT SELECT, INSERT, UPDATE ON app.orders, app.order_counters TO koeda_app;
GRANT SELECT, INSERT, UPDATE, DELETE ON app.order_items TO koeda_app;
GRANT SELECT, INSERT ON app.order_events TO koeda_app;

-- Lot 2d : liste noire (retrait = suppression de la ligne) et rappels (annulables).
GRANT SELECT, INSERT, DELETE ON app.customer_flags TO koeda_app;
GRANT SELECT, INSERT, UPDATE, DELETE ON app.reminders TO koeda_app;

-- Lot 3 : codes d'activation des livreurs (jamais supprimés ; un nouveau code remplace l'ancien).
GRANT SELECT, INSERT, UPDATE ON app.driver_activation_codes TO koeda_app;

-- Lot 4 : argent. Versements, reversements et colis rendus en ajout seulement ; écarts : décision une seule fois ;
-- relevés : totaux mis à jour au renvoi du même jour ; contestations : clôture.
GRANT SELECT, INSERT ON app.cash_handovers, app.partner_transfers, app.parcel_returns TO koeda_app;
GRANT SELECT, INSERT, UPDATE ON app.cash_discrepancies, app.statements, app.disputes, app.money_counters TO koeda_app;

-- Lot 6 : stock. Mouvements et tarifs de stockage en ajout seulement ; produits modifiables (nom, seuil, archivage).
GRANT SELECT, INSERT, UPDATE ON app.products TO koeda_app;
GRANT SELECT, INSERT ON app.stock_movements, app.goods_receipts, app.storage_fees TO koeda_app;

-- Lot 7 : RH et journal. Primes, paies payées et journal en ajout seulement ; fiches employés modifiables.
GRANT SELECT, INSERT, UPDATE ON app.employee_files TO koeda_app;
GRANT SELECT, INSERT ON app.bonuses, app.payroll_payments, app.activity_log TO koeda_app;
