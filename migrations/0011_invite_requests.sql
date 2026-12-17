-- Demandes de code d'invitation reçues par le formulaire /contact (sujets « invite » et « invite-code »).
-- Traitées depuis /admin : « Approuver » crée le code et l'envoie, « Refuser » clôt la demande.
CREATE TABLE IF NOT EXISTS invite_requests (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  email TEXT NOT NULL,
  name TEXT NOT NULL DEFAULT '',
  message TEXT NOT NULL DEFAULT '',
  product TEXT NOT NULL DEFAULT 'learn',
  status TEXT NOT NULL DEFAULT 'pending',
  created_at INTEGER NOT NULL,
  handled_at INTEGER,
  invite_code TEXT
);
CREATE INDEX IF NOT EXISTS invite_requests_status ON invite_requests (status, created_at);
