-- Invitation envoyée par e-mail depuis /admin : destinataire et date, pour ne pas l'envoyer deux fois.
ALTER TABLE invites ADD COLUMN sent_to TEXT;
ALTER TABLE invites ADD COLUMN sent_at INTEGER;
