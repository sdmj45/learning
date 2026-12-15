# Licences des éléments utilisés (inventaire du 2026-12-15)

Vérifié d'après `package.json`, `static/` et le code. À rejouer avant toute ouverture publique et à chaque ajout d'élément.

| Élément | Où | Licence | Remarque |
|---|---|---|---|
| Fluent Emoji (icônes 3D) | `static/fluent/` (75 fichiers) | MIT (Microsoft) | `static/fluent/LICENSE.txt` fourni |
| three.js | dépendance | MIT | canard 3D |
| Svelte / SvelteKit / Vite | dépendances | MIT | |
| Dexie | dépendance | Apache-2.0 | IndexedDB |
| Zod, yaml | dépendances | MIT / ISC | |
| Tesseract.js | dépendance (OCR local) | Apache-2.0 | données de langue téléchargées à l'usage |
| transformers.js + onnxruntime-web | dépendances (reconnaissance locale) | Apache-2.0 / MIT | |
| Whisper tiny.en (poids Xenova/whisper-tiny.en) | téléchargé depuis Hugging Face à l'usage | MIT (OpenAI) | non redistribué dans le dépôt |
| Logo et mascotte Couyaya | `static/couyaya-logo.png`, `static/icon-*.png`, canard 3D/2D | propriété de l'éditeur | logo : confirmer qu'il a bien été créé/acquis avec droits commerciaux (généré par IA ?) |
| Musique | `src/lib/music.ts` | composée pour l'application, synthétisée par le navigateur | aucun fichier tiers |
| Voix | synthèse vocale du navigateur ; `static/audio/` (macOS, non publié) | — | audio pré-généré exclu du déploiement |
| Textes/exercices | `content/` | rédigés pour le projet | inspirés des programmes officiels, non copiés |
| Android APK | `static/download/couyaya.apk` | à documenter | contenu/origine à confirmer par l'éditeur |

À faire côté éditeur : confirmer l'origine du logo (droits d'usage commercial si l'appli devient payante) et de l'APK.
