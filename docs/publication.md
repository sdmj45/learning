# Préparation à la publication

## Déjà fait dans le code
- Page de présentation (`/decouvrir`, et à la place du formulaire pour un nouveau visiteur sur `/`).
- Mentions légales, confidentialité, conditions d'utilisation (`/mentions-legales`, `/confidentialite`, `/conditions`) ; liens en bas de la présentation, du formulaire de création et de l'espace parents.
- Guide « Pour bien démarrer » dans l'espace parents (temps de jeu, code de récupération, matières, installation, sauvegarde).
- Code de récupération du code parent (sans e-mail ni compte).
- Reconnaissance vocale locale (aucun audio envoyé en mode local).
- Listes de contrôle : `docs/a-verifier.md` (contenu), `docs/licences.md` (licences).

## À faire par l'éditeur avant d'ouvrir
1. `src/lib/legal.ts` est rempli en mode **éditeur non professionnel** (marque Couyaya + contact@couyaya.com, identité communiquée à l'hébergeur — LCEN art. 6 III-2). **Vérifiez que votre identité est bien enregistrée dans votre compte Cloudflare.** Dès qu'il y a une activité commerciale (offre payante, auto-entrepreneur), il faudra afficher l'identité complète (nom, adresse, SIRET) et mettre à jour ce fichier.
2. **Faire relire les pages légales** par un juriste (textes rédigés par l'assistant, version de départ, non validée).
3. Contrôler `docs/a-verifier.md` (programmes, niveaux) et faire relire un échantillon de questions.
4. Confirmer l'origine/licence du logo et de l'APK (`docs/licences.md`).
5. Tester sur plusieurs appareils (tablette Android, iPhone, ordinateur) : micro, installation, hors-ligne.
6. Si un statut commercial est prévu : auto-entrepreneur / TVA / CGV (autre étape, avec les options payantes).

## Décisions en attente (voir échange avec le propriétaire)
- Comptes, invitations, connexion par e-mail et IA gérée côté serveur : code écrit, à configurer par le propriétaire (voir `docs/accounts.md`). Offre payante : plus tard.
- Clé Gemini : la version publiée ne contient aucune clé ; avec les comptes configurés, l'IA passe par le serveur.

## Désactiver l'ancienne adresse learnnest.pages.dev
Les deux adresses servent le même projet Cloudflare Pages `learnnest` ; ni le code ni ce dépôt ne peuvent la retirer. Dans le tableau de bord Cloudflare :
1. Workers & Pages → projet `learnnest` → **Custom domains** : vérifier que `learn.couyaya.com` y figure.
2. Le domaine `*.pages.dev` d'un projet ne se supprime pas seul : pour le rendre inaccessible, ajoutez une règle d'accès (Cloudflare Access) ou une règle de redirection `learnnest.pages.dev/*` → `https://learn.couyaya.com/$1` (Rules → Redirect Rules), ou créez un second projet de redirection.
3. Vérifier ensuite dans un navigateur que l'ancienne adresse redirige.
