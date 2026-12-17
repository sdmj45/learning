# Comptes, invitations et IA gérée par le serveur

## Principe
- Les **progrès des enfants restent sur l'appareil**. Le serveur ne stocke que : e-mail du parent, invitations, sessions, usage de l'IA (`migrations/0001_init.sql`, tables nouvelles, rien n'est modifié ni supprimé).
- Serveur = Cloudflare **Pages Functions** (`functions/api/[[path]].ts` → `src/server/api.ts`) + **D1**, dans le projet Pages existant `learnnest`. Gratuit pour une bêta.
- Connexion par **code à 6 chiffres envoyé par e-mail** (Resend), sans mot de passe. Première inscription : **code d'invitation** obligatoire (sauf e-mails dans `ADMIN_EMAILS`).
- **IA** : la clé Gemini n'existe que côté serveur (`GEMINI_API_KEY`). Seuls les comptes avec « IA » activée (case dans `/admin`) peuvent appeler `/api/ai/diagnose` ; plafond de 30 appels/jour/compte (`AI_DAILY_LIMIT`). Les administrateurs ont l'IA d'office.
- **Portail** (`GATE=on`) : sans compte, l'application redirige vers `/connexion` ; la présentation et les pages légales restent publiques. C'est un portail d'interface : l'application est une page statique, il ne protège pas son code, mais il contrôle l'accès pratique, la gestion des utilisateurs et l'IA (protégée côté serveur, elle).
- **Tant que rien n'est configuré** (pas de D1, pas de `GATE`), l'application reste ouverte et se comporte comme avant (IA : clé saisie dans l'espace parents).

## Portail provisoire (actif sans aucune configuration)
Tant que le serveur n'impose pas son portail (`GATE=on`), `src/lib/softGate.ts` demande un **code d'invitation** à tout nouveau visiteur (empreintes seulement dans le code ; les codes en clair ne sont pas dans le dépôt). Un appareil qui a déjà une famille, ou qui a saisi un code valide, passe. La présentation et les pages légales restent publiques. C'est une barrière d'interface (l'application est statique) ; pour ajouter des codes il faut modifier `INVITE_HASHES` : `printf 'couyaya-invite:CODESANSTIRET' | shasum -a 256`. Quand `GATE=on`, le serveur (e-mail + invitation) remplace ce portail : **le parent doit alors avoir un compte avant de créer une famille**.

## Fermer l'accès tout de suite (sans Resend)
Tant que `RESEND_API_KEY` / `MAIL_FROM` ne sont pas définis, l'application fonctionne en **mode invitation seule** : on entre avec son e-mail + son **code d'invitation** (qui sert aussi à se reconnecter). L'administrateur entre avec son e-mail (dans `ADMIN_EMAILS`) + la **phrase secrète** `ADMIN_SECRET` (liste « Administrateur » sur `/connexion`), puis crée les invitations dans `/admin`. Dès que Resend est configuré, la connexion passe automatiquement au code reçu par e-mail.

## En une commande
`bash scripts/setup-accounts.sh` (sur votre ordinateur, connecté à Cloudflare) fait les étapes 1 à 4 ci-dessous puis pousse sur `main`, ce qui déploie. Il demande votre e-mail d'administrateur et votre phrase secrète.

## Mise en route (commandes pour le propriétaire)
```bash
# 1. Base de données
npx wrangler d1 create couyaya            # note le database_id affiché
#    puis, dans wrangler.toml, décommentez le bloc [[d1_databases]] et collez l'identifiant (commit + push)

# 2. Schéma (création de tables uniquement)
npx wrangler d1 execute couyaya --remote --file migrations/0001_init.sql
npx wrangler d1 execute couyaya --remote --file migrations/0002_beta.sql   # avis, sauvegarde chiffrée, rapport hebdomadaire
npx wrangler d1 execute couyaya --remote --file migrations/0003_security.sql   # limitation de débit partagée (table rate_limits)
npx wrangler d1 execute couyaya --remote --file migrations/0008_invite_sent.sql   # marque « envoyé » des invitations (ALTER TABLE : à exécuter une seule fois)

# 3. Secrets du projet Pages (chaque commande demande la valeur)
npx wrangler pages secret put ADMIN_EMAILS   --project-name learnnest   # votre e-mail (plusieurs : séparés par des virgules)
npx wrangler pages secret put MAIL_FROM      --project-name learnnest   # ex. Couyaya <no-reply@couyaya.com>
npx wrangler pages secret put RESEND_API_KEY --project-name learnnest
npx wrangler pages secret put ADMIN_SECRET   --project-name learnnest   # phrase secrète admin (sans e-mail)
npx wrangler pages secret put GEMINI_API_KEY --project-name learnnest
npx wrangler pages secret put GATE           --project-name learnnest   # « on » quand vous voulez fermer l'accès (invitation)

# 4. Déployer : push sur main (GitHub Actions) ou `npm run deploy`
```
Resend (gratuit) : créer un compte → *Domains* → ajouter `couyaya.com` → ajouter les enregistrements DNS demandés (SPF, DKIM) dans Cloudflare DNS → créer une clé API.

## Premier usage
1. Allez sur `/connexion`, entrez votre e-mail d'administrateur (pas d'invitation nécessaire), saisissez le code reçu.
2. Espace parents → « Administration » (`/admin`) : créez des invitations (nombre, utilisations par code, note) et activez l'IA par utilisateur. Vos propres comptes familiaux : donnez-leur l'IA depuis cette page.
3. Transmettez le code d'invitation ; la personne l'entre sur `/connexion` (ou `/connexion?invite=XXXX-XXXX`).

## Limites connues / à faire
- Pas de synchronisation des progrès entre appareils (prévu plus tard) ; changer d'appareil = exporter/importer une sauvegarde.
- Suppression de compte en libre-service : Parent → « Supprimer mon compte » (`POST /api/account/delete`, e-mail à retaper, administrateurs exclus). Registre : `docs/rgpd-registre.md`.
- Paiement (Stripe) non fait ; l'IA est pour l'instant réservée par l'administrateur.
- Testé : logique de l'API contre un faux D1 (SQLite) et le flux de connexion dans le navigateur avec un serveur simulé ; **non testé** : vrai D1, envoi Resend, vrai Gemini.

## Dépannage de `scripts/setup-accounts.sh`
Le script peut être relancé sans risque (il réutilise la base existante, ne recrée rien).
- `wrangler` demande de se connecter → `npx wrangler login`, puis relancez.
- « Identifiant de base introuvable » → `npx wrangler d1 list` ; si `couyaya` n'apparaît pas : `npx wrangler d1 create couyaya`, copiez l'`id`, collez-le dans `wrangler.toml` (bloc `[[d1_databases]]` décommenté), relancez.
- Erreur à l'étape migration → `npx wrangler d1 execute couyaya --remote --file migrations/0001_init.sql` (idempotent : `CREATE TABLE IF NOT EXISTS`).
- Erreur sur `pages secret put` → vérifiez `--project-name learnnest` ; ajoutez les secrets dans Cloudflare → Pages → learnnest → Settings → Variables and Secrets.
- Après le push, le déploiement échoue avec « Unknown internal error » → relancez le job dans GitHub Actions (erreur Cloudflare passagère).
- Le site reste ouvert après le script → `GATE` n'est pas `on` en production, ou le déploiement n'est pas terminé : ouvrez `/api/status` (doit répondre `"gate":true`).
- Connexion impossible sans Resend → utilisez le mode sans e-mail (secret `ADMIN_SECRET`, voir plus haut).


## Test privé : avis, sauvegarde en ligne, rapport hebdomadaire, audience, contact
- **Migration** `migrations/0002_beta.sql` (tables `feedback`, `backups`, `report_prefs` ; création seule). Sans elle, ces trois fonctions répondent en erreur ; le reste fonctionne.
- **Avis** : Parent → « Donner mon avis » (note, message, capture réduite) → `/admin` → « Avis des testeurs ».
- **Sauvegarde en ligne** (compte requis) : le contenu est chiffré sur l'appareil (PBKDF2 250 000 itérations + AES-GCM) ; le serveur ne stocke qu'un blob ≤ 1,5 Mo (limite D1 ≈ 2 Mo par ligne ; au-delà, l'export fichier reste disponible). Restauration = **fusion** (`mergeData`), rien n'est effacé. Phrase perdue = sauvegarde perdue.
- **Rapport hebdomadaire** : désactivé par défaut ; l'appareil envoie un résumé (prénoms saisis, totaux, matières) au plus toutes les 12 h. `.github/workflows/weekly-report.yml` (lundi 07:00 UTC) appelle `POST /api/cron/weekly` avec l'en-tête `x-cron-secret`. Nécessite Resend (`MAIL_FROM`, `RESEND_API_KEY`) ; sinon rien n'est envoyé. Chaque courriel contient un lien de désabonnement. (Pages Functions n'a pas de Cron Trigger : d'où GitHub Actions.)
- **Secrets à ajouter** : `CRON_SECRET` à la fois dans Cloudflare Pages (`npx wrangler pages secret put CRON_SECRET --project-name learnnest`) et dans GitHub (Settings → Secrets and variables → Actions → *Secrets*), même valeur.
- **Audience** : Cloudflare Web Analytics, sans cookie, chargée seulement sur les pages publiques. Cloudflare → *Analytics & Logs* → *Web Analytics* → *Add a site* → `learn.couyaya.com` (choisir l'installation manuelle) → copier le `token` du script → GitHub → Settings → Secrets and variables → Actions → onglet *Variables* → `CF_BEACON_TOKEN` = ce token → relancer le déploiement. Sans variable, aucun script n'est chargé.
- **Contact** : `POST /api/contact` envoie à `contact@couyaya.com` (ou `CONTACT_TO`) via Resend ; sans Resend, la page propose un lien `mailto:`.

## Sécurité (migration 0003)
- `migrations/0003_security.sql` : table `rate_limits` (création seule). Sans elle, la limitation de débit se désactive sans casser le reste.
- Limites : connexion 30 appels/10 min/IP ; avis 10/h/IP + 500/jour au total ; contact 5/h/IP + 100/jour ; IA 6/min/compte, `AI_DAILY_LIMIT` (30/compte/jour) et `AI_GLOBAL_DAILY_LIMIT` (500/jour au total, variable optionnelle).
- Les requêtes POST/PUT/DELETE dont l'en-tête `Origin` n'est pas le site sont refusées ; corps JSON > 2,7 Mo refusé.
- `functions/_middleware.ts` : redirection `*.pages.dev` → learn.couyaya.com (301) + en-têtes sur `/api/*`. `scripts/headers.mjs` (postbuild) écrit `build/_headers` (CSP avec empreinte du script d'amorçage, HSTS, nosniff, anti-iframe) et `build/_routes.json`.
- Si la reconnaissance locale (OCR/Whisper) ou une image est bloquée par la CSP, regarder la console du navigateur et ajouter l'hôte dans `scripts/headers.mjs`.

## Quotas de jetons (migration 0004)
Tables `plans`, `ai_tokens` + colonnes `users.plan` (défaut `beta`) et `users.extra_tokens`. Chaque appel IA lit `usageMetadata` de Gemini (entrée ; sortie + réflexion) et l'ajoute au mois courant (UTC). Avant l'appel : refus 429 si le quota (forfait + bonus) est atteint. Sans la migration, aucun quota n'est appliqué. `/api/me` renvoie `quota {used, limit, percent}` ; la page parents affiche « x % utilisé » (rappel à 80 %). `/api/admin/users/plan` change le forfait et le bonus.

## Forfaits et avantages (migration 0005)
Colonnes ajoutées à `plans` : `price_note`, `public`, `active`, `stripe_price_id` (réservé), `features` (JSON : `max_children`, `weekly_email`, `cloud_backup`, `multi_device_sync`, `ai_explain`, `ai_generate`, `export_pdf`, `exclusive_skins`, `priority_support`). Forfaits : `free`, `beta` (défaut des comptes existants : tout l'existant), `pro` (désactivé), `admin`, `premium`, `famille`, `ultimate`. Les administrateurs ont tous les avantages. Appliqués maintenant : sauvegarde en ligne (403 sinon), rapport hebdomadaire (403 sinon), nombre d'enfants (côté appareil, via `/api/me`). Sans la migration, les comptes gardent les fonctions existantes. Les autres avantages sont des interrupteurs prêts à l'emploi (voir docs/backlog.md).

## Alertes de quota (migration 0006)
`ai_tokens.warned` (bits 1 = 80 %, 2 = 100 %, remis à zéro chaque mois puisque la ligne est par mois) et `users.quota_mail` (1 par défaut). Après chaque appel IA, `quotaAlert` envoie l'e-mail de seuil si Resend est prêt. `/api/me` renvoie `quota.remainingCalls` (jetons restants ÷ moyenne par appel du mois, 3000 par défaut), `resetAt` (1er du mois suivant, UTC) et `mail`. `PUT /api/me/prefs {quotaMail}` active/désactive les alertes.

## Connexion admin par Cloudflare Access (facultatif)
Si `/admin` et `/api/admin` sont protégés par une application Access, ouvrir `/admin` suffit : le serveur vérifie le jeton `Cf-Access-Jwt-Assertion` (RS256, émetteur, AUD, expiration) et, si l'e-mail est dans `ADMIN_EMAILS`, crée la session (`POST /api/admin/session`).
- Variables (Pages → secrets) : `ACCESS_TEAM_DOMAIN` (ex. `xxx.cloudflareaccess.com`) et `ACCESS_AUD` (étiquette AUD de l'application Access). Sans les deux, l'endpoint répond 404 et rien ne change.
- Secours : `/admin` propose aussi la connexion par phrase secrète (déroulant « Connexion de secours »).

## Anti-robots : Cloudflare Turnstile (facultatif)
Contrôle sur la demande de code (`/api/auth/request`) et le formulaire de contact (`/api/contact`). Désactivé tant que les deux variables ne sont pas définies.
- `TURNSTILE_SITEKEY` (clé publique, renvoyée par `/api/status` dans `captcha`) et `TURNSTILE_SECRET` (secret Pages).
- Le serveur vérifie le jeton via `siteverify` ; échec → 400 sans lire la base ni envoyer d'e-mail. Les limites de débit restent actives.
- Le navigateur charge `challenges.cloudflare.com` (CSP : script, frame, connect) uniquement sur `/connexion` et `/contact`.

## Accès par produit (learn / code)
Migration `0009_product_access.sql` : table `product_access (user_id, product, source, expires_at)` + colonne `invites.products` (défaut `learn,code`). Les comptes existants reçoivent les deux produits. Un produit = une ligne ; un futur abonnement n'aura qu'à écrire la ligne avec `expires_at` = fin de période (l'accès s'arrête seul). `/api/me` renvoie `products`. Un code peut ouvrir Learn, Code ou les deux (choix à la création dans /admin) ; un compte existant ajoute un produit en saisissant un autre code ; /admin permet d'activer/retirer chaque produit par compte. Sans la migration, tout reste ouvert (comportement d'avant). Portail provisoire (avant GATE=on) : `LEARN_ONLY_HASHES` / `CODE_ONLY_HASHES` dans `src/lib/softGate.ts` ; les 6 codes actuels ouvrent les deux.
Commande : `npx wrangler d1 execute couyaya --remote --file migrations/0009_product_access.sql` (à exécuter une seule fois, après 0008).

## Synchronisation multi-appareils (migration 0010)
- Facultative, **activée par défaut après information affichée une fois** (désactivable dans l'espace parents) (« Synchroniser mes tablettes »). Les appareils restent la référence ; le serveur garde **une seule ligne par compte** (`sync_state`, instantané gzip+base64 `cys1.…`, sans le code parent) et un compteur de lignes écrites par jour UTC (`sync_usage`).
- Fusion côté appareil (`mergeData`) : union des essais, correction/test d'entrée le plus récent, séance la plus longue ; suppressions propagées par des « tombstones » (`syncTomb.ts`). Fiche d'un profil déjà présent (mot de passe, mascotte, boutique, réglages) : la version au `updatedAt` le plus récent l'emporte en entier (`updatedAt` posé par des hooks Dexie sur `children`, conservé pendant la fusion) ; sans date des deux côtés, le local reste. Nouvelle tablette : créer la famille (code parent) puis activer la synchro.
- Fréquence : envoi 30 s après l'activité, au plus toutes les 10 min, plus à la fermeture de la page ; rien si rien n'a changé (empreinte). Serveur : 409 si une autre tablette a écrit (l'appareil relit, fusionne, réessaie), 429 si < 2 min.
- Quota D1 (gratuit : 100 000 lignes écrites/jour pour tout le compte) : budget `SYNC_DAILY_ROWS` (défaut 60 000, 2 lignes par envoi ≈ 30 000 envois/jour). À 70 % → intervalle minimal 30 min côté serveur (60 min côté appareil) ; à 90 % → pause (503), les données restent sur l'appareil et partent le lendemain. /admin affiche l'usage des 14 derniers jours.
- Commande (une seule fois, puis noter dans `d1_migrations`) : `npx wrangler d1 execute couyaya --remote --file migrations/0010_sync.sql`.

## Demandes de code d'invitation (migration 0011)
- `/contact` (sujets « invite » / « invite-code ») enregistre aussi la demande dans `invite_requests` (une seule demande en attente par e-mail ; l'e-mail de notification à l'éditeur reste inchangé).
- `/admin` → onglet « 📨 Demandes » : « Approuver et envoyer » (choix Learn / Code / les deux, langue fr/en/zh) crée un code à 1 utilisation, envoie l'e-mail via Resend **depuis `Couyaya <contact@couyaya.com>`** (reply-to identique), puis marque la demande « envoyée » et le code (`sent_to`/`sent_at`). Si l'envoi échoue, le code est supprimé. « Refuser » propose un e-mail de refus poli.
- Prérequis : domaine couyaya.com vérifié dans Resend (+ `RESEND_API_KEY`). Écritures D1 : 1 par demande, 3 à l'approbation.
- Commande (une fois, puis noter dans `d1_migrations`) : `npx wrangler d1 execute couyaya --remote --file migrations/0011_invite_requests.sql`.

## Gabarit des courriels
Tous les e-mails sortants passent par `sendMail()` (`src/server/api.ts`) : corps HTML au gabarit `src/server/emailLayout.ts` (tableaux + styles en ligne, logo `https://learn.couyaya.com/couyaya-logo.png` = `static/couyaya-logo.png`, ne pas le remplacer) + texte brut en alternative. Code d'invitation / de connexion mis en évidence, bouton d'action facultatif. Pour un nouvel e-mail, appeler `sendMail`, jamais `fetch` Resend directement.
