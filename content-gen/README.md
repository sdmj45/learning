# Pipeline de génération de contenu

- `lines.yaml` : lignes de contenu (primaire, plus tard collège, code de la route…) avec `autoMerge` (fusion + mise en ligne automatiques si tout est vert, à confirmer avec le propriétaire pour chaque nouvelle ligne).
- `gaps/<ligne>.yaml` : lacunes du programme, dans l'ordre de priorité. Une entrée = notion + activité + modèles (`items`, `sort`, `classify`, `match`) à générer.
- `progress.json` : modules faits / échecs (2 essais maximum par module).
- `gen.py` : pour chaque lacune : génération Gemini → contrôle de structure → seconde passe indépendante (le modèle résout sans voir la réponse ; les éléments en désaccord sont retirés) → écriture dans `content/` via `lib.py` → `npm run validate`. Limite de débit/quota (429) : arrêt propre, reprise le lendemain.
- Workflow `.github/workflows/gen-content.yml` : déclenchement manuel (ligne, niveau, matière, nombre) et chaque jour à 04:17 UTC. Secret requis : `GEMINI_CONTENT_KEY`. Réglage requis : Settings > Actions > General > « Allow GitHub Actions to create and approve pull requests ».
- Ajouter une ligne : entrée dans `lines.yaml` + `gaps/<ligne>.yaml`. Anglais pas encore géré (chaînes `en.yaml`).
- Essai local : `GEMINI_CONTENT_KEY=… python3 content-gen/gen.py --max 1` (modifie `content/`, à relire avec `git diff`).
