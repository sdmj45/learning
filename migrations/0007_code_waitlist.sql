-- Liste d'attente « Code de la route » (page publique /code) : e-mail + consentement horodaté. Aucune autre donnée.
CREATE TABLE IF NOT EXISTS code_waitlist (
  email TEXT PRIMARY KEY,
  lang TEXT NOT NULL DEFAULT 'fr',
  created_at INTEGER NOT NULL
);
