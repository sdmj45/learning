-- Alertes de quota (ajout de colonnes seulement). warned : 1 = alerte 80 % envoyée, 2 = alerte 100 % envoyée (par mois).
ALTER TABLE ai_tokens ADD COLUMN warned INTEGER NOT NULL DEFAULT 0;
ALTER TABLE users ADD COLUMN quota_mail INTEGER NOT NULL DEFAULT 1;
