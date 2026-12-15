-- Gestion des forfaits (ajout de colonnes seulement). stripe_price_id est réservé au futur paiement.
ALTER TABLE plans ADD COLUMN price_note TEXT NOT NULL DEFAULT '';
ALTER TABLE plans ADD COLUMN public INTEGER NOT NULL DEFAULT 0;
ALTER TABLE plans ADD COLUMN active INTEGER NOT NULL DEFAULT 1;
ALTER TABLE plans ADD COLUMN stripe_price_id TEXT;
ALTER TABLE plans ADD COLUMN features TEXT NOT NULL DEFAULT '{}';
-- Gratuit : le socle ; Bêta (forfait des comptes existants) garde tout ce qui existe déjà ; Premium/Famille/Ultimate : voir docs/accounts.md.
UPDATE plans SET price_note = 'Gratuit', public = 1, active = 1, features = '{"max_children":1,"weekly_email":0,"cloud_backup":0,"multi_device_sync":0,"ai_explain":0,"ai_generate":0,"export_pdf":0,"exclusive_skins":0,"priority_support":0}' WHERE id = 'free';
UPDATE plans SET price_note = 'Test en cours', public = 0, active = 1, features = '{"max_children":99,"weekly_email":1,"cloud_backup":1,"multi_device_sync":0,"ai_explain":0,"ai_generate":0,"export_pdf":0,"exclusive_skins":0,"priority_support":0}' WHERE id = 'beta';
UPDATE plans SET price_note = '', public = 0, active = 0, features = '{"max_children":99,"weekly_email":1,"cloud_backup":1,"multi_device_sync":0,"ai_explain":0,"ai_generate":0,"export_pdf":0,"exclusive_skins":0,"priority_support":0}' WHERE id = 'pro';
UPDATE plans SET price_note = '', public = 0, active = 1, features = '{"max_children":99,"weekly_email":1,"cloud_backup":1,"multi_device_sync":1,"ai_explain":1,"ai_generate":1,"export_pdf":1,"exclusive_skins":1,"priority_support":1}' WHERE id = 'admin';
INSERT OR IGNORE INTO plans (id, name, monthly_tokens, price_note, public, active, features) VALUES ('premium', 'Premium', 100000, '4,99 €/mois', 1, 1, '{"max_children":2,"weekly_email":1,"cloud_backup":1,"multi_device_sync":0,"ai_explain":0,"ai_generate":0,"export_pdf":0,"exclusive_skins":0,"priority_support":0}');
INSERT OR IGNORE INTO plans (id, name, monthly_tokens, price_note, public, active, features) VALUES ('famille', 'Famille', 300000, '9,99 €/mois', 1, 1, '{"max_children":4,"weekly_email":1,"cloud_backup":1,"multi_device_sync":1,"ai_explain":1,"ai_generate":0,"export_pdf":0,"exclusive_skins":1,"priority_support":0}');
INSERT OR IGNORE INTO plans (id, name, monthly_tokens, price_note, public, active, features) VALUES ('ultimate', 'Ultimate', 900000, '19,99 €/mois', 1, 1, '{"max_children":99,"weekly_email":1,"cloud_backup":1,"multi_device_sync":1,"ai_explain":1,"ai_generate":1,"export_pdf":1,"exclusive_skins":1,"priority_support":1}');
