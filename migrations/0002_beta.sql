-- Test privé : avis, sauvegarde chiffrée, rapport hebdomadaire. Création seule : rien d'existant n'est modifié.
CREATE TABLE IF NOT EXISTS feedback (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  created_at INTEGER NOT NULL,
  user_id INTEGER,
  email TEXT NOT NULL DEFAULT '',
  rating INTEGER NOT NULL,
  message TEXT NOT NULL DEFAULT '',
  image TEXT
);
-- Le contenu est chiffré sur l'appareil du parent (AES-GCM) : le serveur ne peut pas le lire.
CREATE TABLE IF NOT EXISTS backups (
  user_id INTEGER PRIMARY KEY,
  updated_at INTEGER NOT NULL,
  data TEXT NOT NULL
);
-- Rapport hebdomadaire : seulement si le parent l'active ; `summary` = résumé de la semaine envoyé par l'appareil.
CREATE TABLE IF NOT EXISTS report_prefs (
  user_id INTEGER PRIMARY KEY,
  weekly INTEGER NOT NULL DEFAULT 0,
  token TEXT NOT NULL,
  summary TEXT,
  summary_at INTEGER,
  last_sent INTEGER NOT NULL DEFAULT 0
);
