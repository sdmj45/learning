-- Synchronisation multi-appareils : une seule ligne par compte (instantané compressé), et un compteur de lignes écrites par jour (UTC)
-- pour rester sous le quota gratuit de D1. Création seule : rien d'existant n'est modifié.
CREATE TABLE IF NOT EXISTS sync_state (
  user_id INTEGER PRIMARY KEY,
  rev INTEGER NOT NULL,
  updated_at INTEGER NOT NULL,
  data TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS sync_usage (
  day INTEGER PRIMARY KEY,
  rows INTEGER NOT NULL DEFAULT 0
);
