# CLI-TODO — ce qu'il reste à faire sur votre ordinateur (2026-12-15)

> **Pour le Claude Code CLI qui lit ce fichier** : exécutez les étapes **dans l'ordre**, une à la fois. Après chaque étape, vérifiez le critère de réussite avant de passer à la suivante. Si une étape échoue, appliquez la ligne « Si ça échoue » ; si ça ne suffit pas, arrêtez-vous et expliquez le problème à l'utilisateur.
>
> **Règles** : ne jamais écrire de clé, jeton ou phrase secrète dans un fichier, un commit, un log ou une réponse. Quand une valeur secrète est demandée, **demandez à l'utilisateur de la saisir lui-même** dans le terminal (`! commande` dans Claude Code, ou un `read -s`). Ne rien supprimer côté Cloudflare/GitHub sans le dire. Repère : 🖥️ = faisable en CLI ; 🌐 = **action manuelle de l'utilisateur dans un navigateur** (le CLI ne peut pas la faire : dites-le clairement à l'utilisateur et attendez qu'il confirme).

Variables utilisées ci-dessous : projet Pages `learnnest`, base D1 `couyaya`, site `https://learn.couyaya.com`, dépôt `sdmj45/learning`.

---

## 0. Prérequis

🖥️ Vérifier les outils :
```bash
node -v        # 22 ou plus
npx wrangler --version
gh --version
git status     # doit être propre et sur la branche main
```
🖥️ Connexions :
```bash
npx wrangler whoami      # doit afficher le compte Cloudflare ; sinon : npx wrangler login
gh auth status           # doit être connecté à github.com ; sinon : gh auth login
```
**Réussi si** les trois outils répondent et que `wrangler whoami` / `gh auth status` montrent un compte connecté.
**Si ça échoue** : `npx wrangler login` / `gh auth login` (ouvre le navigateur : l'utilisateur doit valider 🌐).

## 1. Récupérer le code

🖥️
```bash
git checkout main && git pull --ff-only origin main
npm ci && npm test && npm run build
```
**Réussi si** les tests passent (≈ 350) et le build se termine sans erreur.
**Si ça échoue** : `git status` (changements locaux ? les montrer à l'utilisateur, ne pas les écraser) ; `rm -rf node_modules && npm ci`.

## 2. Comptes, base D1, secrets de base, déploiement (`setup-accounts.sh`)

Ce script crée la base D1 `couyaya` (ou réutilise l'existante), décommente la liaison dans `wrangler.toml`, applique **les six migrations** (`0001_init.sql` … `0006_quota_alerts.sql`), définit les secrets `ADMIN_EMAILS`, `ADMIN_SECRET`, `GATE=on`, puis **commit + push sur main** (ce qui déclenche le déploiement GitHub Actions).

🌐 Demander à l'utilisateur : son **e-mail d'administrateur** et une **phrase secrète d'administrateur de 16 caractères minimum** (à noter dans son gestionnaire de mots de passe). Il peut les saisir à l'invite du script (recommandé : `! bash scripts/setup-accounts.sh` dans Claude Code) ou les passer par l'environnement `ADMIN_EMAIL=… ADMIN_SECRET=… bash scripts/setup-accounts.sh` (ne pas afficher la valeur).

🖥️
```bash
bash scripts/setup-accounts.sh
```
Attendre la fin du déploiement :
```bash
gh run watch "$(gh run list --workflow=Deploy --limit 1 --json databaseId --jq '.[0].databaseId')" --exit-status
curl -s https://learn.couyaya.com/api/status
```
**Réussi si** `curl` renvoie `{"accounts":true,"gate":true,"mail":false}` (mail devient `true` à l'étape 4).
**Si ça échoue** :
- `wrangler` demande de se connecter → `npx wrangler login`, relancer (le script est relançable sans risque).
- « Identifiant de base introuvable » → `npx wrangler d1 list`, sinon `npx wrangler d1 create couyaya`, coller l'`id` dans `wrangler.toml`, relancer.
- Déploiement « Unknown internal error » → `gh run rerun --failed "$(gh run list --workflow=Deploy --limit 1 --json databaseId --jq '.[0].databaseId')"` (une seule fois).
- `/api/status` renvoie `"gate":false` → le déploiement n'est pas fini ou `GATE` n'est pas `on` : `npx wrangler pages secret list --project-name learnnest`.
- Plus de détails : `docs/accounts.md` (section « Dépannage »).

**Vérifier les tables** :
```bash
npx wrangler d1 execute couyaya --remote --command "SELECT name FROM sqlite_master WHERE type='table' ORDER BY name"
```
**Réussi si** la liste contient : `ai_usage, backups, feedback, invites, login_codes, report_prefs, sessions, users` (et, après la section sécurité, `rate_limits`).

## 3. Clé Gemini (IA de diagnostic)

🌐 L'utilisateur crée une clé sur https://aistudio.google.com/apikey (« Create API key »). **Ne pas relier de compte de facturation** : sans facturation, l'offre gratuite s'applique et rien n'est jamais facturé (voir l'étape 11 pour le plafond de dépense si une facturation est liée).

🖥️ (l'utilisateur colle la clé à l'invite)
```bash
npx wrangler pages secret put GEMINI_API_KEY --project-name learnnest
```
**Réussi si** `npx wrangler pages secret list --project-name learnnest` liste `GEMINI_API_KEY`. (Le test réel se fait à la section « Vérifications ».)
**Si ça échoue** : vérifier `--project-name learnnest` ; sinon ajouter le secret dans Cloudflare → Pages → learnnest → Settings → Variables and Secrets 🌐.

## 4. Envoi d'e-mails (Resend) — contact, codes de connexion, rapport hebdomadaire

🌐 **Dans le navigateur** (le CLI ne peut pas le faire) :
1. Créer un compte sur https://resend.com (gratuit).
2. *Domains* → *Add domain* → `couyaya.com` (région UE si proposée). Resend affiche des enregistrements DNS (SPF, DKIM, MX d'envoi).
3. Si `couyaya.com` est géré par Cloudflare : *Add records automatically* (connexion Cloudflare) ou copier les enregistrements dans Cloudflare → DNS (laisser **DNS only**, nuage gris).
4. Attendre l'état **Verified** (quelques minutes).
5. *API Keys* → *Create API key* (permission *Sending access*, domaine `couyaya.com`) → copier la clé (`re_…`).

🖥️ (l'utilisateur colle chaque valeur à l'invite)
```bash
npx wrangler pages secret put MAIL_FROM      --project-name learnnest   # saisir exactement : Couyaya <no-reply@couyaya.com>
npx wrangler pages secret put RESEND_API_KEY --project-name learnnest
```
Redéployer pour que les secrets soient pris en compte :
```bash
gh workflow run Deploy && sleep 5 && gh run watch "$(gh run list --workflow=Deploy --limit 1 --json databaseId --jq '.[0].databaseId')" --exit-status
curl -s https://learn.couyaya.com/api/status
```
**Réussi si** `"mail":true`.
**Attention (changement de comportement)** : dès que le mail est actif, la connexion des parents se fait **par code reçu par e-mail** ; le « code d'invitation comme clé personnelle » ne marche plus pour eux. L'administrateur peut toujours entrer avec sa phrase secrète (liste « Administrateur » sur `/connexion`).
**Si ça échoue** : domaine non « Verified » → revoir les enregistrements DNS ; erreur 403 de Resend → l'adresse `no-reply@couyaya.com` doit appartenir au domaine vérifié ; la clé doit commencer par `re_`.

## 5. Rapport hebdomadaire : `CRON_SECRET` des deux côtés

Cloudflare Pages n'a pas de tâche planifiée : un workflow GitHub Actions (`.github/workflows/weekly-report.yml`, lundi 07:00 UTC) appelle `POST /api/cron/weekly` avec le secret. **La même valeur** doit exister dans Cloudflare **et** dans GitHub.

🖥️
```bash
CRON=$(openssl rand -hex 32)
printf %s "$CRON" | npx wrangler pages secret put CRON_SECRET --project-name learnnest
printf %s "$CRON" | gh secret set CRON_SECRET --repo sdmj45/learning
unset CRON
```
Redéployer (comme à l'étape 4), puis tester :
```bash
gh workflow run "Rapport hebdomadaire" && sleep 15 && gh run list --workflow="Rapport hebdomadaire" --limit 1
```
**Réussi si** le run est `completed success` (réponse `{"sent":0}` ou `{"sent":N}` ; `skipped: mail non configuré` si l'étape 4 n'est pas faite).
**Si ça échoue** : `403 Interdit` → les deux valeurs diffèrent : refaire les deux commandes ci-dessus avec une nouvelle valeur.

## 6. Mesure d'audience (Cloudflare Web Analytics, sans cookie)

🌐 Cloudflare → *Analytics & Logs* → *Web Analytics* → *Add a site* → hostname `learn.couyaya.com` → **installation manuelle** → copier la valeur `token` dans le script proposé (`data-cf-beacon='{"token": "…"}'`). Ce jeton est **public** (pas un secret).

🖥️
```bash
gh variable set CF_BEACON_TOKEN --repo sdmj45/learning     # l'utilisateur colle le jeton
gh workflow run Deploy
```
**Réussi si** après déploiement, `curl -s https://learn.couyaya.com/ | grep -c cloudflareinsights` vaut 0 (le script est ajouté par le navigateur, pas dans le HTML) — vérifier plutôt dans le navigateur (onglet Réseau) 🌐 : requête vers `static.cloudflareinsights.com/beacon.min.js` sur `/decouvrir`, et **aucune** sur `/parent` ou `/enfant/...`.

## 7. Redirection de l'ancienne adresse `learnnest.pages.dev`

Le dépôt contient un middleware (`functions/_middleware.ts`) qui redirige tout hôte `*.pages.dev` vers `https://learn.couyaya.com`. Rien à configurer, mais il faut le vérifier après déploiement :

🖥️
```bash
curl -sI https://learnnest.pages.dev/decouvrir | head -3
```
**Réussi si** la réponse est `301` avec `location: https://learn.couyaya.com/decouvrir`.
**Si ça échoue** : le déploiement n'est pas terminé, ou le fichier `_routes.json` exclut le chemin ; relire `functions/_middleware.ts` et `static/_routes.json`. Le domaine `*.pages.dev` d'un projet ne peut pas être supprimé : la redirection est la solution.

## 8. Cloudflare Email Routing : faire arriver `contact@couyaya.com` dans votre boîte

🌐 Cloudflare → site `couyaya.com` → *Email* → *Email Routing* → *Get started* / activer. Cloudflare propose d'ajouter ses enregistrements MX et SPF : accepter. *Routing rules* → *Create address* : `contact` → destination = **l'adresse e-mail personnelle de l'utilisateur** → cliquer le lien de vérification reçu dans cette boîte.
**Réussi si** un e-mail envoyé à `contact@couyaya.com` depuis une autre adresse arrive dans la boîte de l'utilisateur.
**Notes** : le formulaire « Nous contacter » (étape 4) envoie à cette adresse. Resend envoie depuis `no-reply@couyaya.com` : si un conflit d'enregistrements MX apparaît sur la racine, utiliser un sous-domaine d'envoi dans Resend (`send.couyaya.com`) et `MAIL_FROM=Couyaya <no-reply@send.couyaya.com>`.

## 9. Protéger `/admin` avec Cloudflare Access (gratuit)

🌐 Cloudflare → *Zero Trust* (créer l'équipe si demandé, offre gratuite jusqu'à 50 utilisateurs) → *Access* → *Applications* → *Add an application* → **Self-hosted** :
- Application domain : `learn.couyaya.com`, chemin `admin` — puis ajouter un **second chemin** `api/admin` (même application, plusieurs destinations).
- Policy : *Allow* → *Include* → *Emails* → **l'e-mail de l'administrateur uniquement**.
- Méthode de connexion : *One-time PIN* (code par e-mail).
**Réussi si** ouvrir `https://learn.couyaya.com/admin` dans une fenêtre privée demande d'abord un code Access, et qu'un autre e-mail est refusé. `curl -s -o /dev/null -w "%{http_code}\n" https://learn.couyaya.com/api/admin/overview` ne doit plus renvoyer 401 de l'application mais une redirection/403 d'Access (302/403).
**Si ça échoue** : vérifier que les deux chemins sont bien dans l'application ; l'application `/api/admin/*` est aussi protégée par la vérification d'administrateur du code (double protection).

## 10. Dépendances et secrets : Dependabot et secret scanning

Le dépôt contient `.github/dependabot.yml`. 🖥️ Activer les alertes côté GitHub :
```bash
gh api -X PUT repos/sdmj45/learning/vulnerability-alerts                 # alertes Dependabot
gh api -X PUT repos/sdmj45/learning/automated-security-fixes            # mises à jour de sécurité automatiques
gh api -X PATCH repos/sdmj45/learning -f 'security_and_analysis[secret_scanning][status]=enabled' \
   -f 'security_and_analysis[secret_scanning_push_protection][status]=enabled'
gh api repos/sdmj45/learning --jq '.security_and_analysis'
```
**Réussi si** la dernière commande montre `secret_scanning` et `secret_scanning_push_protection` à `enabled`.
**Si ça échoue** : sur un dépôt **privé** sans GitHub Advanced Security, le secret scanning n'est pas disponible : l'indiquer à l'utilisateur 🌐 (Settings → Code security) ; Dependabot reste gratuit.
🖥️ Audit des dépendances à la main :
```bash
npm audit --omit=dev
```
**Réussi si** « found 0 vulnerabilities » ou uniquement des vulnérabilités `dev` sans correctif. Sinon : `npm audit fix` (sans `--force`), relancer `npm test && npm run build`, commit et push seulement si tout passe.

## 11. Plafond de dépense Google (IA)

🌐 (l'interface Google change souvent : en cas de doute, la règle est « jamais de dépense non plafonnée »)
- Si **aucun compte de facturation** n'est lié au projet de la clé : rien à faire (gratuit, quotas limités).
- Si une facturation est liée : Google Cloud Console → *Billing* → *Budgets & alerts* → créer un budget (ex. 5 €) avec alertes à 50 / 90 / 100 % ; et *APIs & Services* → *Quotas* → *Generative Language API* → réduire les requêtes par jour.
Le serveur limite déjà chaque compte à `AI_DAILY_LIMIT` (30 par défaut) appels par jour, et l'IA n'est active que pour les comptes que l'administrateur a activés.

## 12. Vérifications finales (à faire avec l'utilisateur)

🖥️ Contrôles automatiques :
```bash
node scripts/smoke.mjs https://learn.couyaya.com        # 13+ vérifications, doit finir sans échec
curl -s https://learn.couyaya.com/api/status             # {"accounts":true,"gate":true,"mail":true}
curl -sI https://learn.couyaya.com/ | grep -i -E "content-security-policy|x-frame-options|strict-transport|x-content-type"
```
🌐 Parcours manuel (sur ordinateur, puis sur la **tablette**) :
1. **Connexion admin** : `/connexion` → liste « Administrateur » → e-mail + phrase secrète. ✔ arrive sur l'application ; `/admin` s'ouvre (après Access, étape 9).
2. **Créer une invitation** dans `/admin`, la tester avec un autre e-mail (fenêtre privée) : le code reçu par e-mail permet d'entrer (si l'étape 4 est faite).
3. **Activer l'IA pour son propre compte** : `/admin` → case « IA » à côté de son e-mail. Parent → Avancé → « Préparer un document » → photo d'un devoir → analyser. ✔ des notions sont proposées ; un compte sans IA reçoit « IA non activée ».
4. **Avis** : Parent → « Donner mon avis » → envoyer avec une capture. ✔ visible dans `/admin` → « Avis des testeurs ».
5. **Sauvegarde en ligne** : Parent → « Sauvegarde en ligne chiffrée » → phrase secrète (8 caractères min.) → « Sauvegarder maintenant » ; puis, dans un autre navigateur connecté au même compte, « Restaurer ». ✔ message de restauration. Noter la phrase sur papier.
6. **Rapport hebdomadaire** : Parent → « Rapport hebdomadaire » → activer. Puis déclencher à la main : `gh workflow run "Rapport hebdomadaire"`. ✔ l'e-mail arrive (peut être dans les indésirables) avec un lien de désabonnement qui fonctionne.
7. **Contact** : `/contact` → envoyer un message. ✔ il arrive dans la boîte (étapes 4 et 8).
8. **Partage** : Parent → « Partager Couyaya » → le lien ouvre `/decouvrir`.
9. **Tablette (Huawei, sans GMS)** : installer l'application (menu ⋮ de Chrome → Installer) ; vérifier l'icône, la police, un exercice, **la lecture à voix haute et le micro de « Répéter »** (mode local Whisper : le modèle d'environ 40 Mo se télécharge une fois — noter la durée et si ça marche), la dictée (`fr-dictee`) et l'écoute (`en-listen`), et l'affichage en portrait 800×1280.
10. **Sécurité** : un compte non administrateur ouvrant `/admin` doit être refusé ; depuis une fenêtre privée sans connexion, `/parent` doit rediriger vers `/connexion` (GATE).

Fin : indiquer à l'utilisateur ce qui a réussi, ce qui a échoué et ce qui reste (étapes 🌐 non confirmées).

---

## Annexe — aide-mémoire des secrets et variables

| Nom | Où | Rôle |
|---|---|---|
| `ADMIN_EMAILS`, `ADMIN_SECRET` | Cloudflare Pages (secrets) | administrateur ; défini à l'étape 2 |
| `GATE` = `on` | Cloudflare Pages (secret) | exige un compte ; étape 2 |
| `GEMINI_API_KEY` | Cloudflare Pages (secret) | IA ; étape 3 |
| `MAIL_FROM`, `RESEND_API_KEY` | Cloudflare Pages (secrets) | e-mails ; étape 4 |
| `CRON_SECRET` | Cloudflare Pages **et** GitHub (secrets) | rapport hebdomadaire ; étape 5 |
| `CF_BEACON_TOKEN` | GitHub (variable, publique) | audience ; étape 6 |
| `CLOUDFLARE_API_TOKEN`, `CLOUDFLARE_ACCOUNT_ID` | GitHub (secrets) | déploiement (déjà en place) |

Voir aussi : `docs/accounts.md` (comptes, D1), `docs/publication.md`, `docs/a-verifier.md` (relecture juridique), `docs/rgpd-registre.md`.

## Annexe sécurité (après le déploiement)
1. 🖥️ Si vous aviez déjà lancé le script avant la migration 0003 : `npx wrangler d1 execute couyaya --remote --file migrations/0003_security.sql`.
2. 🖥️ En-têtes : `curl -sI https://learn.couyaya.com/ | grep -iE "content-security|strict-transport|x-frame"` doit afficher les trois. Redirection : `curl -sI https://learnnest.pages.dev/ | grep -i location` doit pointer vers learn.couyaya.com.
3. 🌐 Ouvrir le site, la reconnaissance vocale/OCR et l'import d'une photo : si quelque chose est bloqué, ouvrir la console (F12) et chercher « Content Security Policy » ; me donner l'hôte bloqué.
4. 🖥️ Facultatif : `npx wrangler pages secret put AI_GLOBAL_DAILY_LIMIT` (500 par défaut) pour plafonner le coût total de l'IA.
5. 🌐 Phrase secrète admin : au moins 16 caractères (non imposé par le serveur) ; protéger `/admin` et `/api/admin` avec Cloudflare Access (étape déjà listée).

## Annexe quotas de jetons (IA)
1. 🖥️ Si le script a déjà tourné sans cette migration : `npx wrangler d1 execute couyaya --remote --file migrations/0004_tokens.sql` (à lancer **une seule fois** : elle ajoute des colonnes).
2. 🌐 `/admin` → Utilisateurs : choisir le forfait (Gratuit 0, Bêta 200 000, Avancé 1 000 000, Administrateur 5 000 000 jetons/mois) et un bonus « + » par compte. Les administrateurs ont au moins 5 000 000.
3. 🌐 Google AI Studio / Cloud : fixer un plafond de dépense mensuel (garde-fou si le code échoue).
4. Limite par appel : 2048 jetons en sortie, image ≤ 2 Mo. Les limites par nombre d'appels restent actives.

## Annexe forfaits et avantages
1. 🖥️ Si le script a déjà tourné : `npx wrangler d1 execute couyaya --remote --file migrations/0004_tokens.sql` (si pas encore fait) puis `--file migrations/0005_plans.sql`. Chacune **une seule fois** (elles ajoutent des colonnes).
2. 🌐 `/admin` → Forfaits : Gratuit, Premium (4,99 €), Famille (9,99 €), Ultimate (19,99 €) sont créés ; modifiez jetons, prix affiché, avantages (enfants max, rapport hebdo, sauvegarde, etc.), « public », « actif ». Les comptes existants restent sur « Bêta » (enfants illimités, rapport, sauvegarde) : rien n'est perdu. Le prix est un simple texte ; aucun paiement n'est branché (`stripe_price_id` est réservé).
3. 🌐 Attribuer un forfait à un compte : `/admin` → Utilisateurs → colonne Forfait.

## Annexe alertes de quota
1. 🖥️ Si le script a déjà tourné : `npx wrangler d1 execute couyaya --remote --file migrations/0006_quota_alerts.sql` (une seule fois ; ajoute des colonnes).
2. Les e-mails d'alerte (80 % puis 100 %, une fois par seuil et par mois) partent par Resend, donc seulement quand `RESEND_API_KEY` et `MAIL_FROM` sont configurés. Le parent peut les désactiver dans la section IA de l'espace parents.
3. 🌐 `/admin` → Utilisateurs : la colonne « Jetons ce mois » affiche ⚠️ à partir de 80 % et ⛔ à 100 %.
