-- Données de démonstration LOCALES (npm run db:demo) : remplit la console et les écrans comme sur les maquettes.
-- Jamais en production : lancé par le superutilisateur du conteneur Docker local seulement. Rejouable :
-- identifiants fixes (md5) et ON CONFLICT DO NOTHING. Repérables par les adresses @demo.koeda.test.
\set ON_ERROR_STOP on
BEGIN;

CREATE TEMP TABLE demo_ag AS
SELECT i,
       md5('demo-agency-' || i)::uuid AS id,
       md5('demo-owner-' || i)::uuid AS owner,
       (ARRAY['MTJ Livraison','Rapide 237','Abidjan Go Delivery','Kin Express','Dakar Coursier','Lomé Livraison Pro','Garoua Express','Cotonou Speed','Brazza Colis','Libreville Express','Yopougon Delivery','Douala Flash'])[i] AS name,
       (ARRAY['CM','CM','CI','CD','SN','TG','CM','BJ','CG','GA','CI','CM'])[i] AS country,
       (ARRAY['XAF','XAF','XOF','CDF','XOF','XOF','XAF','XOF','XAF','XAF','XOF','XAF'])[i] AS currency,
       (ARRAY['Africa/Douala','Africa/Douala','Africa/Abidjan','Africa/Kinshasa','Africa/Dakar','Africa/Lome','Africa/Douala','Africa/Porto-Novo','Africa/Brazzaville','Africa/Libreville','Africa/Abidjan','Africa/Douala'])[i] AS tz,
       (ARRAY['Douala','Yaoundé','Abidjan','Kinshasa','Dakar','Lomé','Garoua','Cotonou','Brazzaville','Libreville','Abidjan','Douala'])[i] AS city,
       (ARRAY['MTJ','R237','AGD','KIN','DKC','LLP','GRE','CTS','BZC','LBE','YOP','DFL'])[i] AS prefix,
       (ARRAY['+237658560686','+237699124578','+2250707123456','+243812345678','+221771234567','+22890123456','+237677889900','+22997505050','+242061234567','+24107123456','+2250505123456','+237691112233'])[i] AS phone,
       (ARRAY['pro','business','pro','essentiel','pro','essentiel','pro','business','essentiel','pro','essentiel','pro'])[i] AS plan,
       now() - ((130 - i * 9) || ' days')::interval AS created
FROM generate_series(1, 12) i;

INSERT INTO auth."user" (id, name, email, email_verified, phone, whatsapp, created_at, updated_at)
SELECT owner, 'Propriétaire ' || name, 'owner' || i || '@demo.koeda.test', true, phone, phone, created, created FROM demo_ag
ON CONFLICT DO NOTHING;

INSERT INTO app.agencies (id, name, country_code, currency_code, timezone, city, order_prefix, created_at, updated_at)
SELECT id, name, country, currency, tz, city, prefix, created, created FROM demo_ag
ON CONFLICT DO NOTHING;

INSERT INTO app.members (id, agency_id, user_id, is_owner, created_at, updated_at)
SELECT md5('demo-member-' || i)::uuid, id, owner, true, created, created FROM demo_ag ON CONFLICT DO NOTHING;

-- Sessions : dernière connexion du propriétaire (signal « propriétaire absent » pour 2 agences).
INSERT INTO auth.session (id, user_id, token, expires_at, created_at, updated_at, user_agent)
SELECT md5('demo-session-' || i)::uuid, owner, md5('demo-token-' || i), now() + interval '20 days', now() - interval '30 days',
       now() - (CASE WHEN i IN (6, 9) THEN 12 ELSE i % 3 END || ' days')::interval, 'Mozilla/5.0 (Windows NT 10.0) Chrome/131.0'
FROM demo_ag ON CONFLICT DO NOTHING;

-- Abonnements : 8 payantes, 2 en essai, 1 en grâce, 1 bloquée.
INSERT INTO app.subscriptions (agency_id, plan, trial_ends_at, paid_until, last_months, updated_at)
SELECT id, plan, created + interval '14 days',
       CASE WHEN i <= 8 THEN now() + ((i * 3 + 2) || ' days')::interval WHEN i = 11 THEN now() - interval '3 days' WHEN i = 12 THEN now() - interval '12 days' END,
       CASE WHEN i <= 8 OR i >= 11 THEN 1 END, now()
FROM demo_ag ON CONFLICT DO NOTHING;
UPDATE app.subscriptions s SET trial_ends_at = now() + interval '6 days' FROM demo_ag a WHERE s.agency_id = a.id AND a.i IN (9, 10);

-- Paiements mensuels réussis (KPay surtout, SasPay en relais), quelques échecs et un paiement bloqué.
CREATE TEMP TABLE demo_pay AS
SELECT md5('demo-pay-' || a.i || '-' || m)::uuid AS id, a.i, a.plan, a.currency, m, a.created + interval '14 days' + (m * 30 || ' days')::interval AS at,
       (CASE a.plan WHEN 'essentiel' THEN 9900 WHEN 'pro' THEN 19900 ELSE 39900 END) AS price
FROM demo_ag a, generate_series(0, 4) m
WHERE (a.i <= 8 OR a.i >= 11) AND a.created + interval '14 days' + (m * 30 || ' days')::interval < now();

INSERT INTO app.subscription_payments (id, agency_id, plan, months, amount, currency_code, method, provider, status, kpay_id, kpay_reference, client_request_id, created_at, checked_at, confirmed_at)
SELECT p.id, p.id_ag, p.plan, 1, p.price, p.cur, (ARRAY['mtn','orange','card'])[1 + (p.i + p.m) % 3], CASE WHEN (p.i + p.m) % 5 = 0 THEN 'saspay' ELSE 'kpay' END,
       'succeeded', 'demo-' || p.i || '-' || p.m, 'KP-' || (86000 + p.i * 37 + p.m * 11), md5('demo-req-' || p.i || '-' || p.m)::uuid, p.at, p.at, p.at + interval '2 minutes'
FROM (SELECT id, (SELECT id FROM demo_ag WHERE demo_ag.i = demo_pay.i) AS id_ag, plan, price, CASE WHEN currency = 'XOF' THEN 'XOF' ELSE 'XAF' END AS cur, i, m, at FROM demo_pay) p
ON CONFLICT DO NOTHING;

INSERT INTO app.subscription_payments (id, agency_id, plan, months, amount, currency_code, method, provider, status, failure, kpay_id, kpay_reference, client_request_id, created_at, checked_at)
SELECT md5('demo-pay-x-' || i)::uuid, id, plan, 1, CASE plan WHEN 'essentiel' THEN 9900 WHEN 'pro' THEN 19900 ELSE 39900 END, CASE WHEN currency = 'XOF' THEN 'XOF' ELSE 'XAF' END,
       'mtn', 'kpay', CASE WHEN i = 3 THEN 'pending' ELSE 'failed' END, CASE WHEN i = 3 THEN NULL ELSE 'Solde insuffisant' END,
       'demo-x-' || i, 'KP-' || (88400 + i), md5('demo-req-x-' || i)::uuid, now() - (CASE WHEN i = 3 THEN 26 ELSE i * 5 END || ' hours')::interval, now() - interval '1 hour'
FROM demo_ag WHERE i IN (3, 6, 11, 12) ON CONFLICT DO NOTHING;

INSERT INTO app.invoices (id, agency_id, payment_id, number, snapshot, created_at)
SELECT md5('demo-inv-' || p.id)::uuid, p.agency_id, p.id, 'DEMO-' || to_char(p.confirmed_at, 'YYYY') || '-' || lpad((row_number() OVER (ORDER BY p.confirmed_at))::text, 4, '0'),
       jsonb_build_object('agency', jsonb_build_object('name', a.name, 'city', a.city, 'country', a.country_code), 'plan', p.plan, 'months', 1, 'amount', p.amount, 'currency', p.currency_code,
                          'method', p.method, 'reference', p.kpay_reference, 'paidAt', p.confirmed_at, 'until', p.confirmed_at + interval '30 days'), p.confirmed_at
FROM app.subscription_payments p JOIN app.agencies a ON a.id = p.agency_id
WHERE p.kpay_id LIKE 'demo-%' AND p.status = 'succeeded' ON CONFLICT DO NOTHING;

INSERT INTO app.subscription_events (id, agency_id, kind, plan, days, payment_id, reason, created_at)
SELECT md5('demo-ev-trial-' || i)::uuid, id, 'trial_started', 'pro', 14, NULL, NULL, created FROM demo_ag
UNION ALL
SELECT md5('demo-ev-paid-' || p.id)::uuid, p.agency_id, 'paid', p.plan, NULL, p.id, NULL, p.confirmed_at FROM app.subscription_payments p WHERE p.kpay_id LIKE 'demo-%' AND p.status = 'succeeded'
UNION ALL
SELECT md5('demo-ev-gift-' || i)::uuid, id, 'days_offered', NULL, 7, NULL, 'geste commercial', now() - interval '4 days' FROM demo_ag WHERE i = 2
ON CONFLICT DO NOTHING;

-- Partenaires et livreurs.
INSERT INTO app.partners (id, agency_id, display_name, phone, whatsapp, type, created_at, updated_at)
SELECT md5('demo-partner-' || a.i || '-' || k)::uuid, a.id, (ARRAY['Kanga Shop','Mbeuk Pharma','Chez Tantine','Jouvence Mode'])[k], '+2376' || lpad((50000000 + a.i * 100 + k)::text, 8, '0'),
       '+2376' || lpad((50000000 + a.i * 100 + k)::text, 8, '0'), (ARRAY['shop','pharmacy','restaurant','ecommerce'])[k], a.created, a.created
FROM demo_ag a, generate_series(1, 4) k ON CONFLICT DO NOTHING;

INSERT INTO app.drivers (id, agency_id, name, phone, status, created_at, updated_at)
SELECT md5('demo-driver-' || a.i || '-' || k)::uuid, a.id, (ARRAY['Paul','Jean','Sandra','Moussa','Awa'])[k], '+2376' || lpad((70000000 + a.i * 100 + k)::text, 8, '0'),
       CASE WHEN a.i = 10 AND k > 1 THEN 'pending' ELSE 'active' END, a.created + interval '1 day', a.created
FROM demo_ag a, generate_series(1, 5) k ON CONFLICT DO NOTHING;

-- Commandes des 60 derniers jours (moins pour les agences en essai) ; ~92 % livrées, 5 % échecs, 3 % annulées.
INSERT INTO app.orders (id, agency_id, number, partner_id, driver_id, type, status, amount_to_collect, fee, place, customer_phone, origin, client_request_id, created_at, updated_at, launched_at, closed_at)
SELECT md5('demo-order-' || a.i || '-' || n)::uuid, a.id, n, md5('demo-partner-' || a.i || '-' || (1 + n % 4))::uuid, md5('demo-driver-' || a.i || '-' || (1 + n % 4))::uuid, 'delivery',
       CASE WHEN at > now() - interval '3 hours' THEN 'in_progress' WHEN n % 33 = 0 THEN 'cancelled' WHEN n % 19 = 0 THEN 'failed' ELSE 'delivered' END,
       (5 + n % 30) * 500, 1000, (ARRAY['Akwa','Bonapriso','Makepe','Kotto','Bonamoussadi','Deido'])[1 + n % 6], '+2376' || lpad((99000000 + n)::text, 8, '0'),
       (ARRAY['paste','form','partner'])[1 + n % 3], md5('demo-oreq-' || a.i || '-' || n)::uuid, at, at, at + interval '20 minutes',
       CASE WHEN at > now() - interval '3 hours' THEN NULL ELSE at + interval '2 hours' END
FROM demo_ag a, LATERAL (SELECT n, greatest(a.created, now() - interval '60 days') + ((now() - greatest(a.created, now() - interval '60 days')) * n / (CASE WHEN a.i IN (9, 10) THEN 25 WHEN a.i = 12 THEN 40 ELSE 120 + a.i * 17 END + 1)) AS at
                         FROM generate_series(1, CASE WHEN a.i IN (9, 10) THEN 25 WHEN a.i = 12 THEN 40 ELSE 120 + a.i * 17 END) n) o
ON CONFLICT DO NOTHING;
-- Agence 6 : activité en baisse sur 7 jours (agence à risque).
DELETE FROM app.orders o USING demo_ag a WHERE a.i = 6 AND o.agency_id = a.id AND o.created_at > now() - interval '7 days' AND o.number % 3 <> 0 AND o.status = 'delivered';
INSERT INTO app.order_counters (agency_id, last) SELECT a.id, coalesce(max(o.number), 0) FROM demo_ag a LEFT JOIN app.orders o ON o.agency_id = a.id GROUP BY a.id
ON CONFLICT (agency_id) DO UPDATE SET last = greatest(app.order_counters.last, excluded.last);

-- Questionnaire d'onboarding, parrainages.
INSERT INTO app.onboarding_answers (agency_id, question_id, option_key, created_at)
SELECT a.id, q.id, (q.options -> ((a.i * 7 + q.position) % jsonb_array_length(q.options)) ->> 'key'), a.created + interval '10 minutes'
FROM demo_ag a, ref.onboarding_questions q WHERE q.active ON CONFLICT DO NOTHING;
INSERT INTO app.referrals (id, referrer_agency_id, referred_agency_id, days_earned, rewarded_at, created_at)
SELECT md5('demo-ref-' || r.i)::uuid, (SELECT id FROM demo_ag WHERE i = 1), r.id, CASE WHEN r.i <= 8 THEN 14 END, CASE WHEN r.i <= 8 THEN r.created + interval '15 days' END, r.created
FROM demo_ag r WHERE r.i IN (7, 9, 11) ON CONFLICT DO NOTHING;

-- Support : conversations ouvertes, en attente et résolues.
INSERT INTO app.support_conversations (id, agency_id, subject, status, unread_by_agency, last_message_at, created_at)
SELECT md5('demo-conv-' || i)::uuid, id, (ARRAY['Le relevé ne part pas sur WhatsApp','Comment ajouter un livreur ?','Paiement débité mais abonnement non activé','Changer le numéro de reversement','Exporter les commandes du mois','Erreur à l''impression du reçu'])[1 + i % 6],
       (ARRAY['open','open','waiting','resolved'])[1 + i % 4], false, now() - (i * 47 || ' minutes')::interval, now() - (i * 47 + 30 || ' minutes')::interval
FROM demo_ag WHERE i <= 8 ON CONFLICT DO NOTHING;
INSERT INTO app.support_messages (id, agency_id, conversation_id, author, author_name, body, created_at)
SELECT md5('demo-msg-' || i || '-' || k)::uuid, id, md5('demo-conv-' || i)::uuid, CASE WHEN k = 2 THEN 'koeda' ELSE 'agency' END, CASE WHEN k = 2 THEN 'Équipe Koeda' ELSE 'Propriétaire ' || name END,
       CASE k WHEN 1 THEN 'Bonjour, j''ai un souci depuis ce matin, pouvez-vous m''aider ?' WHEN 2 THEN 'Bonjour, nous regardons tout de suite. Pouvez-vous nous envoyer une capture ?' ELSE 'Voici la capture, merci.' END,
       now() - (i * 47 + 30 - k * 9 || ' minutes')::interval
FROM demo_ag, generate_series(1, 3) k WHERE i <= 8 ON CONFLICT DO NOTHING;

-- Monitoring (C-18) : 30 jours de tests par service, charge du serveur, durées des routes sur 24 h, erreurs.
INSERT INTO ops.health_checks (service, day, ok, total, last_ok, last_note, last_at)
SELECT s, (now() at time zone 'Africa/Douala')::date - d, 1440 - CASE WHEN (s = 'payments' AND d IN (0, 11)) OR (s = 'realtime' AND d = 18) OR (s = 'push' AND d IN (21, 22)) THEN 18 + d ELSE (d * 7 + length(s)) % 2 END, 1440,
       true, CASE s WHEN 'database' THEN '3 ms' WHEN 'auth' THEN '41 ms' ELSE NULL END, now()
FROM unnest(ARRAY['database','auth','payments','realtime','worker','push','storage','email']) s, generate_series(0, 29) d
ON CONFLICT DO NOTHING;
INSERT INTO ops.host_metrics (at, cpu, memory, disk, cores, memory_gb)
SELECT date_trunc('minute', now()) - (m || ' minutes')::interval, 25 + (m * 7) % 14, 55 + (m * 3) % 6, 41, 2, 4 FROM generate_series(0, 120) m
ON CONFLICT DO NOTHING;
INSERT INTO ops.route_stats (hour, route, count, errors, buckets)
SELECT date_trunc('hour', now()) - (h || ' hours')::interval, r.route, r.n, CASE WHEN h % 9 = 0 THEN r.e ELSE 0 END, r.b
FROM generate_series(0, 23) h, (VALUES
  ('POST /orders/paste', 120, 1, ARRAY[0,4,20,40,30,14,6,4,2,0,0]),
  ('GET /statements/:id', 60, 0, ARRAY[2,10,25,12,6,3,2,0,0,0,0]),
  ('POST /driver/sync', 300, 2, ARRAY[30,120,80,40,15,8,5,2,0,0,0]),
  ('GET /orders', 400, 0, ARRAY[120,180,70,20,6,3,1,0,0,0,0]),
  ('POST /billing/pay', 8, 0, ARRAY[0,0,0,1,2,3,1,1,0,0,0])) AS r(route, n, e, b)
ON CONFLICT DO NOTHING;
INSERT INTO ops.error_groups (id, fingerprint, code, source, route, message, count, agencies, status, first_at, last_at)
VALUES (md5('demo-err-1')::uuid, 'demo-1', 'KOE-7F3A2', 'api', 'POST /api/orders/paste', 'TypeError: Cannot read properties of undefined (reading ''place'')', 14, ARRAY[md5('demo-agency-2')::uuid], 'new', now() - interval '2 days', now() - interval '25 minutes'),
       (md5('demo-err-2')::uuid, 'demo-2', 'KOE-1C9B0', 'driver', 'POST /api/driver/sync', 'Délai dépassé en synchronisant la file du livreur', 6, ARRAY[md5('demo-agency-4')::uuid], 'new', now() - interval '5 hours', now() - interval '1 hour'),
       (md5('demo-err-3')::uuid, 'demo-3', 'KOE-55D21', 'web', 'GET /statements', 'Échec de génération du PDF (police manquante)', 3, '{}', 'resolved', now() - interval '9 days', now() - interval '8 days')
ON CONFLICT DO NOTHING;

-- Journal de la console et message du centre d'alertes.
INSERT INTO admin.audit_log (id, actor_id, actor_name, kind, agency_id, data, created_at)
SELECT md5('demo-audit-' || k)::uuid, NULL, (ARRAY['Marc Ewane','Sandra Nkolo'])[1 + k % 2], (ARRAY['agency.days_offered','agency.note','maintenance.started','export','agency.suspended','price.changed'])[1 + k % 6],
       md5('demo-agency-' || (1 + k % 12))::uuid, jsonb_build_object('days', 7, 'reason', 'Démo'), now() - (k * 5 || ' hours')::interval
FROM generate_series(1, 18) k ON CONFLICT DO NOTHING;
INSERT INTO ops.announcements (id, title, body, cta, cta_url, target, agency_ids, status, starts_at, created_by, created_at)
SELECT md5('demo-ann-1')::uuid, '{"fr":"Nouveau : relevés sur WhatsApp en un clic","en":"New: one-tap WhatsApp statements"}', '{"fr":"Envoyez le relevé du soir à vos partenaires directement depuis la caisse.","en":"Send the evening statement to your partners right from the cash desk."}',
       '{"fr":"Découvrir","en":"Discover"}', '/statements', '{"kind":"all","values":[]}', array_agg(id), 'live', now() - interval '2 days', 'Marc Ewane', now() - interval '2 days'
FROM demo_ag ON CONFLICT DO NOTHING;
INSERT INTO app.announcement_events (id, agency_id, user_id, announcement_id, kind, created_at)
SELECT md5('demo-annev-' || a.i || k)::uuid, a.id, a.owner, md5('demo-ann-1')::uuid, k, now() - interval '1 day' FROM demo_ag a, unnest(ARRAY['view','click']) k WHERE k = 'view' OR a.i % 2 = 0 ON CONFLICT DO NOTHING;

INSERT INTO ops.app_logs (at, level, service, request_id, message)
SELECT now() - (k * 37 || ' seconds')::interval, l, svc, CASE WHEN svc = 'api' THEN 'req_' || substr(md5('demo-log-' || k), 1, 8) END, msg
FROM generate_series(1, 60) k,
     LATERAL (SELECT (ARRAY['info','info','info','warn','info','error'])[1 + k % 6] AS l, (ARRAY['api','api','worker','api','api','api'])[1 + k % 6] AS svc,
             (ARRAY['POST /orders/paste 201 140ms','PATCH /orders/:id 200 88ms','relecture des paiements count=3 failed=0','GET /statements/:id 200 2310ms','POST /cash/handover 201 95ms','POST /orders 500 5004ms KOE-7F3A2'])[1 + k % 6] AS msg) x
WHERE NOT EXISTS (SELECT 1 FROM ops.app_logs WHERE message LIKE '%KOE-7F3A2' AND service = 'api');

COMMIT;
\echo 'Données de démonstration chargées (base locale).'
