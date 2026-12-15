#!/usr/bin/env bash
# Active le mode « test privé » (invitation seule) : base D1, secrets, redéploiement.
# À lancer UNE fois sur votre ordinateur, dans le dépôt, connecté à Cloudflare (npx wrangler login) : bash scripts/setup-accounts.sh
set -euo pipefail
cd "$(dirname "$0")/.."
PROJECT=learnnest
DB=couyaya

git pull --ff-only origin main

# ADMIN_EMAIL et ADMIN_SECRET peuvent être fournis par l'environnement (sinon le script les demande).
: "${ADMIN_EMAIL:=}"
: "${ADMIN_SECRET:=}"
[ -n "$ADMIN_EMAIL" ] || read -r -p "Votre e-mail d'administrateur : " ADMIN_EMAIL
[ -n "$ADMIN_SECRET" ] || { read -r -s -p "Phrase secrète d'administrateur (à retenir, longue, 16 caractères minimum) : " ADMIN_SECRET; echo; }
[ ${#ADMIN_SECRET} -ge 16 ] || { echo "Phrase secrète trop courte (16 caractères minimum)."; exit 1; }

# 1. Base D1 : réutilise celle qui existe, sinon la crée.
ID=$(npx wrangler d1 list --json 2>/dev/null | node -e 'let s="";process.stdin.on("data",d=>s+=d).on("end",()=>{try{const x=JSON.parse(s).find(d=>d.name==="'"$DB"'");console.log(x?x.uuid:"")}catch{console.log("")}})')
if [ -z "$ID" ]; then
  OUT=$(npx wrangler d1 create "$DB")
  echo "$OUT"
  ID=$(echo "$OUT" | grep -Eo '[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}' | head -1)
fi
[ -n "$ID" ] || { echo "Identifiant de base introuvable"; exit 1; }
echo "Base D1 : $ID"

# 2. Liaison dans wrangler.toml (décommente le bloc et colle l'identifiant).
if grep -q '^# \[\[d1_databases\]\]' wrangler.toml; then
  sed -i.bak -e '/^# \[\[d1_databases\]\]/,$ s/^# //' -e "s/REMPLACER-PAR-L-IDENTIFIANT/$ID/" wrangler.toml
  rm -f wrangler.toml.bak
fi

# 3. Tables (création seule, rien n'est supprimé).
npx wrangler d1 execute "$DB" --remote --file migrations/0001_init.sql
npx wrangler d1 execute "$DB" --remote --file migrations/0002_beta.sql
npx wrangler d1 execute "$DB" --remote --file migrations/0003_security.sql
npx wrangler d1 execute "$DB" --remote --file migrations/0004_tokens.sql
npx wrangler d1 execute "$DB" --remote --file migrations/0005_plans.sql
npx wrangler d1 execute "$DB" --remote --file migrations/0006_quota_alerts.sql

# 4. Secrets du projet Pages.
put() { printf %s "$2" | npx wrangler pages secret put "$1" --project-name "$PROJECT"; }
put ADMIN_EMAILS "$ADMIN_EMAIL"
put ADMIN_SECRET "$ADMIN_SECRET"
put GATE on
echo "Ajoutez plus tard (quand Resend est prêt) : MAIL_FROM, RESEND_API_KEY, et GEMINI_API_KEY pour l'IA."

# 5. Publier : le push sur main déclenche le déploiement automatique (GitHub Actions).
git add wrangler.toml
git commit -m "Active la base D1 des comptes" || true
git push origin main
echo "Terminé. Attendez la fin du déploiement (onglet Actions), puis ouvrez /connexion."
