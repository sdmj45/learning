# Pipeline de génération de contenu

- `lines.yaml` : lignes de contenu (primaire, plus tard collège, code de la route…) avec `autoMerge` (fusion + mise en ligne automatiques si tout est vert, à confirmer avec le propriétaire pour chaque nouvelle ligne).
- `gaps/<ligne>.yaml` : lacunes du programme, dans l'ordre de priorité. Une entrée = notion + activité + modèles (`items`, `sort`, `classify`, `match`) à générer.
- `progress.json` : modules faits / échecs (2 essais maximum par module).
- `gen.py` : pour chaque lacune : génération Gemini → contrôle de structure → seconde passe indépendante (le modèle résout sans voir la réponse ; les éléments en désaccord sont retirés) → écriture dans `content/` via `lib.py` → `npm run validate`. Limite de débit/quota (429) : arrêt propre, reprise le lendemain.
- Workflow `.github/workflows/gen-content.yml` : déclenchement manuel (ligne, niveau, matière, nombre) et chaque jour à 04:17 UTC. Secret requis : `GEMINI_CONTENT_KEY`. Réglage requis : Settings > Actions > General > « Allow GitHub Actions to create and approve pull requests ».
- Ajouter une ligne : entrée dans `lines.yaml` + `gaps/<ligne>.yaml`. Anglais pas encore géré (chaînes `en.yaml`).
- Essai local : `GEMINI_CONTENT_KEY=… python3 content-gen/gen.py --max 1` (modifie `content/`, à relire avec `git diff`).

## Code de la route
`gen_code.py` (workflow `gen-code.yml`, tous les jours ou à la demande) génère des questions originales trilingues par thème (objectifs et sous-sujets : `gaps/code.yaml`), les fait vérifier par une seconde passe indépendante, puis les ajoute à `content/code/questions.yaml` avec `review: pending` (non affichées dans l'app). La PR n'est jamais fusionnée automatiquement. Paquet de relecture pour un autre AI : `python3 content-gen/export_review.py <dossier>`.
