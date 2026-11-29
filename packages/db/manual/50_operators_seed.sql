-- Opérateurs Mobile Money du catalogue KPay (docs/tools/k-pay/kpay-context-en-node.md, « Provider catalogue »).
-- Insertion seulement : les modifications faites depuis la console ne sont jamais écrasées.
INSERT INTO ref.mobile_money_operators (code, country_code, name) VALUES
  ('MTN_MOMO_BEN', 'BJ', 'MTN Mobile Money'),
  ('MOOV_BEN', 'BJ', 'Moov Money'),
  ('MTN_MOMO_CMR', 'CM', 'MTN Mobile Money'),
  ('ORANGE_CMR', 'CM', 'Orange Money'),
  ('MTN_MOMO_CIV', 'CI', 'MTN Mobile Money'),
  ('ORANGE_CIV', 'CI', 'Orange Money'),
  ('VODACOM_MPESA_COD', 'CD', 'Vodacom M-Pesa'),
  ('AIRTEL_COD', 'CD', 'Airtel Money'),
  ('ORANGE_COD', 'CD', 'Orange Money'),
  ('AIRTEL_GAB', 'GA', 'Airtel Money'),
  ('MPESA_KEN', 'KE', 'M-Pesa'),
  ('AIRTEL_COG', 'CG', 'Airtel Money'),
  ('MTN_MOMO_COG', 'CG', 'MTN Mobile Money'),
  ('AIRTEL_RWA', 'RW', 'Airtel Money'),
  ('MTN_MOMO_RWA', 'RW', 'MTN Mobile Money'),
  ('FREE_SEN', 'SN', 'Free Money'),
  ('ORANGE_SEN', 'SN', 'Orange Money'),
  ('ORANGE_SLE', 'SL', 'Orange Money'),
  ('AIRTEL_OAPI_UGA', 'UG', 'Airtel Money'),
  ('MTN_MOMO_UGA', 'UG', 'MTN Mobile Money'),
  ('AIRTEL_OAPI_ZMB', 'ZM', 'Airtel Money'),
  ('MTN_MOMO_ZMB', 'ZM', 'MTN Mobile Money'),
  ('ZAMTEL_ZMB', 'ZM', 'Zamtel')
ON CONFLICT (code) DO NOTHING;
