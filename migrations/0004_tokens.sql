-- Quotas d'IA en jetons (création et ajout de colonnes seulement ; aucune donnée existante n'est modifiée).
CREATE TABLE IF NOT EXISTS plans (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  monthly_tokens INTEGER NOT NULL
);
INSERT OR IGNORE INTO plans (id, name, monthly_tokens) VALUES ('free', 'Gratuit', 0);
INSERT OR IGNORE INTO plans (id, name, monthly_tokens) VALUES ('beta', 'Bêta', 200000);
INSERT OR IGNORE INTO plans (id, name, monthly_tokens) VALUES ('pro', 'Avancé', 1000000);
INSERT OR IGNORE INTO plans (id, name, monthly_tokens) VALUES ('admin', 'Administrateur', 5000000);
ALTER TABLE users ADD COLUMN plan TEXT NOT NULL DEFAULT 'beta';
ALTER TABLE users ADD COLUMN extra_tokens INTEGER NOT NULL DEFAULT 0;
CREATE TABLE IF NOT EXISTS ai_tokens (
  user_id INTEGER NOT NULL,
  month TEXT NOT NULL,
  input INTEGER NOT NULL DEFAULT 0,
  output INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (user_id, month)
);
