-- Accès par produit (learn = Couyaya Learn, code = Code de la route) : base des futurs abonnements séparés.
-- Un abonnement ajoutera simplement une ligne avec expires_at = fin de période. Les comptes existants gardent l'accès aux deux produits.
CREATE TABLE IF NOT EXISTS product_access (
  user_id INTEGER NOT NULL,
  product TEXT NOT NULL,
  source TEXT NOT NULL DEFAULT 'invite',
  expires_at INTEGER,
  created_at INTEGER NOT NULL,
  PRIMARY KEY (user_id, product)
);
ALTER TABLE invites ADD COLUMN products TEXT NOT NULL DEFAULT 'learn,code';
INSERT OR IGNORE INTO product_access (user_id, product, source, expires_at, created_at) SELECT id, 'learn', 'migration', NULL, created_at FROM users;
INSERT OR IGNORE INTO product_access (user_id, product, source, expires_at, created_at) SELECT id, 'code', 'migration', NULL, created_at FROM users;
