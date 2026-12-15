# Paquets de questions par classe

L'application ne contient plus les questions des modèles déclaratifs (`items`, `sort`, `classify`, `match` dans `content/<matière>/templates.yaml`) ni leurs textes (`q.<id>`, `hint.<id>.n`, `solution.<id>`, `<id>.…`). Ils sont découpés au build en un paquet par **matière + classe de la notion** (`french.CP`, `science.CM1`…) et téléchargés à la demande.

- Reste dans l'application : concepts, activités, chaînes d'interface, modèles « en code » (maths, tout-petits) et, pour chaque modèle déclaratif, sa famille de réponse (`kinds`) et son identité de question (`stubKey`), pour varier les séries et compter les étoiles sans télécharger.
- Découpe : `scripts/packs.mjs` (analyse) + plugin `packs` de `vite.config.ts` (modules virtuels `virtual:packs` et `virtual:pack/<matière>.<classe>`). Ajouter du contenu (par exemple le collège) : déclarer le modèle et ses textes comme avant, avec un concept qui a une classe ; le paquet se crée tout seul. Une notion sans classe va dans `<matière>.any`, chargé avec toute classe.
- Chargeur : `src/lib/content/packs.svelte.ts` (`ensureTemplates`, `ensureGrade`, `ensureAll`, état `packStatus`). Les modèles chargés rejoignent le registre (`src/modules/index.ts`) et leurs chaînes les langues (`locales.fr`, `locales.en`).
- Quand : la mise en page enfant télécharge d'avance les paquets de la classe de l'enfant (matières activées ; refait si la classe change) ; une page de jeu télécharge ce dont son niveau a besoin (autre classe, niveaux sans fin) en affichant « Téléchargement… » ; en cas d'échec : bouton « Réessayer » (deux échecs : rechargement de la page). La liste des questions des parents charge tout.
- Hors ligne : `src/service-worker.ts` ne précache pas les paquets (liste `content-packs.json` émise au build) mais garde en cache ceux déjà reçus.
- Tests : `tests/setup.ts` charge tous les paquets avant les tests ; `tests/packs.test.ts` vérifie que rien ne se perd.
