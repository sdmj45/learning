# Prompts Muse (images et animations Couyaya)

Règles communes à tous les prompts : style **clay / pâte à modeler 3D**, doux et arrondi, lumière studio chaude, ombres douces ; fond **transparent** ; même personnage que les images existantes de `static/clay/` (le canard Couyaya jaune) ; aucun texte, aucune marque ; format **WebP avec alpha** ; livrer dans `static/clay/` avec le nom indiqué. Ne jamais redessiner `static/couyaya-logo.png`.

## 1. Formes de croissance de Couyaya
```
Four growth stages of the same cute clay-style yellow duck mascot "Couyaya", seen from the front, standing, same face and same colours in all four. Stage 1 "baby": tiny, very round, big head, short legs. Stage 2 "kid": slightly taller, small tuft of feathers. Stage 3 "young": taller, confident pose, slightly longer wings. Stage 4 "legend": majestic, tall, small golden sparkle feathers on the head, proud pose. Soft 3D plasticine/clay look, smooth rounded shapes, warm studio light, subtle fingerprint texture. Transparent background, no text. Output 4 separate images, 768x768 px, WebP with alpha: growth-baby.webp, growth-kid.webp, growth-young.webp, growth-legend.webp.
```

## 2. Animations d'actions de Couyaya
```
Sprite sheet of the same clay-style yellow duck mascot "Couyaya" performing four actions, one sheet per action, 8 frames each laid out in a single horizontal row, every frame 384x384 px, transparent background, consistent character and scale, smooth loopable motion, soft clay look, warm studio light, no text. Sheets: action-dance.webp (joyful dance, side-to-side wiggle with raised wings), action-flip.webp (backflip, full rotation), action-spin.webp (spinning like a top with motion blur on the wings only), action-jump.webp (big jump, squash and stretch, landing bounce). Output WebP with alpha, 3072x384 px per sheet.
```

## 3. Effets visuels de bonne réponse
```
Four celebration particle sprites for a children's learning game, clay / plasticine 3D style, soft glossy pastel colours, transparent background, no text, each on a 512x512 px canvas, centred, WebP with alpha: fx-stars.webp (a burst of 9 small golden clay stars of different sizes), fx-rainbow.webp (a thick smooth clay rainbow arc with two small white clouds at the ends), fx-fireworks.webp (three clay-style firework bursts in red, blue and gold, radial sparks), fx-hearts.webp (a bunch of 8 pink and red glossy clay hearts of different sizes). Warm studio light, subtle fingerprint texture.
```

## 4. Thèmes de carte (arrière-plans de l'île)
```
Four seamless-feeling top-down-ish world map backgrounds for a children's learning game, clay / plasticine 3D diorama style, soft rounded hills, winding path from bottom to top, empty central area so level buttons stay readable, no text, no characters. Themes: map-night.webp (deep indigo night, moon, tiny glowing stars, fireflies), map-ice.webp (pale blue snowy hills, ice crystals, igloo), map-candy.webp (pink and mint candy land, lollipop trees, cookie rocks), map-gold.webp (luxurious warm gold and cream, sparkling gold coins and crystals). Size 1600x2400 px portrait, WebP, fully opaque, slightly lower contrast in the centre.
```

## 5. Maison de Couyaya : meubles et pièces
```
Set of clay / plasticine 3D furniture icons for a duck's house in a children's game, soft rounded shapes, pastel colours, warm studio light, transparent background, no text, each 512x512 px centred, WebP with alpha: home-bed.webp (cosy bed with a duvet), home-plant.webp (potted green plant), home-sofa.webp (yellow sofa), home-picture.webp (framed landscape painting), home-books.webp (small bookcase), home-piano.webp (little piano), home-mirror.webp (round magic mirror with sparkles), home-fountain.webp (small garden fountain), home-carousel.webp (mini carousel with ponies), home-pool.webp (tiny swimming pool with a ring), home-wheel.webp (miniature Ferris wheel), home-castle.webp (small fairy-tale castle). Also 4 room backgrounds 1200x800 px opaque WebP: room-living.webp, room-garden.webp, room-sky.webp, room-space.webp, same clay diorama style, empty floor space in the foreground.
```

## 6. Objets premium (prix élevés)
```
Four premium cosmetic items for the clay-style yellow duck mascot "Couyaya", each shown alone, clay / plasticine 3D, glossy precious materials, glowing details, transparent background, no text, 768x768 px, WebP with alpha: acc-wings-gem.webp (a pair of crystal gem wings that attach to the back), acc-cape-stars.webp (a deep blue cape covered in tiny golden stars), pet-throne.webp (a golden royal throne with red velvet cushion, front view), pet-mount.webp (a small mythical winged unicorn companion, standing, three-quarter view). Same art direction as the existing diamond crown, baby dragon and magic castle images.
```

## 7. Décors et auras de saison
```
Four seasonal scene backgrounds and four matching aura glows for a children's game, clay / plasticine 3D diorama style, soft warm light, no text, no characters. Scenes (opaque WebP, 1200x800 px): scene-spring.webp (cherry blossom trees, petals falling), scene-summer.webp (sunny beach, turquoise sea, palm tree), scene-autumn.webp (orange and red leaves, pumpkins, mushrooms), scene-winter.webp (snow-covered pine trees, snowman, soft snowfall). Auras (transparent WebP with alpha, 768x768 px, a soft ring of particles meant to sit behind a mascot, empty centre): aura-spring.webp (pink petals), aura-summer.webp (golden sun sparkles), aura-autumn.webp (swirling leaves), aura-winter.webp (snowflakes).
```

## 8. Cadres d'avatar
```
Five circular avatar frames for a children's game, clay / plasticine 3D style, empty transparent centre so a portrait shows through, transparent outside, no text, 512x512 px, WebP with alpha: frame-bronze.webp (warm bronze braided rope ring), frame-silver.webp (polished silver ring with tiny stars), frame-gold.webp (shiny gold ring with small leaves), frame-rainbow.webp (smooth rainbow-coloured ring with a soft glow), frame-diamond.webp (faceted diamond-studded ring with sparkles). Increasing richness from bronze to diamond, same ring thickness (about 12% of the width) so they can be swapped.
```

## Statut d'intégration (2026-12-15)
Lot 1 intégré : fx-*, frame-*, map-* (thèmes), home-*, room-*, scene-* et aura-* (objets de saison), pet-mount, pet-throne.
Lot 2 (refaits) : action-* en 8 images (planches 2560x320 reconstruites à partir des images 01–08) remplacent l'animation CSS pendant un mouvement acheté ; acc-wings-gem et acc-cape-stars sont des habits « dans le dos » (derrière Couyaya, ancrés sur les 7 étapes).
Non intégrés : growth-* (propres et lisses, mais Couyaya garde ses 7 étapes `couyaya-1..7` qui portent béret et lunettes et sur lesquelles les accessoires sont ancrés).

## Jeux d'esprit pour les 5 ans (paquet « puzzle », intégré)
Images dans `static/games/` (68 fichiers, chargés à la demande et mis en cache à la première utilisation, pas précachés). Jeux : mémo (`memory-01..12` + `memory-back`, activité `e21-toddler-memoire`, 3 à 6 paires selon le niveau), ombres (`shadow-01..12`, modèle `toddler-shadow-img`), suites logiques (`token-*`, `e22-toddler-regles`), labyrinthe (`maze-duck`, `maze-goal`, 3 fonds ; `toddler-maze-img`), différences (`diff-01..06-a/b`, zones du fichier README du paquet, `e23-toddler-differences`), puzzle (`puzzle-01..06`, 2×2 à 3×3 ; `toddler-puzzle-img`).
- Non utilisés : `shadow-XX-sil.webp` (les ombres sont dessinées à partir de l'image en couleur par un filtre CSS, au même contour : même rendu, moitié moins de fichiers à charger). Gardés dans le dépôt au cas où.
- Dans `diff-05`, le ballon vert garde une ficelle bleue (signalé par Muse) : sans effet sur le jeu.

## Pack château (2026-12-16)
- Utilisés (`static/castle/`, 25 fichiers, chargés à la demande) : castle-1…5, room-hall/bedroom/kitchen/library/throne, garden-base, deco-* (8), build-01…06 (animation à chaque agrandissement).
- Non utilisés : part-* (16 pièces : murs, toits, drapeaux, pont, douves, porte, fenêtres, tours). Les cinq étapes du château sont des images complètes ; superposer des pièces à un emplacement précis les désaligne. À reprendre pour un mode « atelier » où l'enfant assemble sa propre tour. Non copiés dans static/ (≈1,9 Mo économisés).
- Les meubles existants (home-*) restent placés dans les salles ; les anciennes données (owned, rooms) sont conservées, le placement est stocké dans `child.layout`.

## Code de la route — images (pack Muse v2, corrigé)
- Le pack v1 a été remplacé par v2 : noms de fichiers = codes officiels. Les 30 scènes sont inchangées.
- Utilisées : scènes 01,02,03,04,08,10,13,14,17,19,21,27,28 ; panneaux A13a, A1a, AB3a, AB4, AB6, B1, B14-50, B21-1, B2a, B34, B6a1, C12.
- AB7 et B31 ajoutés dans le second envoi v2 (questions rétablies).
- Non utilisées : AB1/AB2 (distinction à vérifier avant d'écrire la question), B33, B14-90, A14, C1a, J5, M9z, scènes 05,06,07,09,11,12,15,16,18,20,22,24,25,26,29,30 (pas encore de question), scène 23 (panneau vierge).

## Code de la route — pack v4
Utilisées : panneaux A13b, A15a, A15b, A16, A17, A18, A1b, A20, A21, AB5, AB25, B3, B6d, B9a, B9b, B14-130, B22a, B21b, B30, C20a ; feux amber, amber-flash, red ; voyants oil, battery, coolant, brake, abs, airbag, belt, engine, esp, fuel, hazard, highbeam, lowbeam, tyre ; schémas prio-right-1/2, stop, cedez, roundabout, ped-turn, tram ; dist-braking, dist-braking-wet, dist-safe, overtake-cyclist(-town) ; eq-triangle, eq-vest ; aid-aed, aid-alert, aid-pls, aid-cpr, aid-bleeding, aid-protect ; env-critair ; scènes tunnel-light, nightcyclist, parked-door, hazard-stop, ice, sunset, truck-blind, slow-vehicle, wetroad, ped-crossing-night, motorbike-filter, schoolbus, rail.
À refaire ou ajouter : voir `docs/muse-code-v4b-prompt.md` (B8, B7a, B10, CE2, B15, B21a1, A2a, A7a, marquages mark-*, cop-*, etc.).

## Code de la route — pack v4b
Intégrées : panneaux A2a, A3, A7a, A9, A20, A21, B10, B15, B17, B21a1, B28, C13, CE2 ; voyants fog, fogrear, dpf ; marquages continuous, dashed, double, hatched, kerb-yellow(-dashed), stop-line(-yield), zebra, arrows, cyclelane ; priorités emergency, merge, narrow ; agent cop-slow, cop-stop-side ; eq-lights, eq-mirrors ; overtake-blind, scène contresens et zone-rencontre ; aid-burn ; env-idle.
Codes IISR : Muse signale que plusieurs noms de fichiers ne sont pas les codes officiels (B8=B11, B7a=B8, B10=B7a, CE2=EB20, B21a1=B21-2, A2a=A1c, A7a=A16, A20=A7, A21=A18, A9=A2b, B17=B2c, B28=B18c, A4→A3). Les codes ne sont jamais affichés dans l'app ; à renommer avant tout affichage.
Restent à refaire : voir `docs/muse-code-v4c-prompt.md`.

## Code de la route — pack v4c
Intégrées : B8 (3,5 t), B11 (2 m), mark-edge (BAU), prio-oncoming-left, eq-headrest, cop-go, cop-stop-front. À refaire : aid-helmet, prio-roundabout-exit, différenciation cop-stop-front / cop-go (voir `docs/muse-code-v4d-prompt.md`). Les anciens noms B7a/B8 de v4/v4b sont remplacés (B8 = poids, B11 = largeur).

## Code de la route — pack v4d
Intégrées : aid-helmet, prio-roundabout-exit, cop-go, cop-stop-front (versions refaites). Plus rien à redessiner pour l'instant ; voir `docs/muse-code-v4b-prompt.md` pour les idées d'images non encore demandées.
- v5（验证报告后的重画清单）：docs/muse-code-v5-prompt.md
- v6（v5 核对后）：docs/muse-code-v6-prompt.md；v5 图已接入为 static/code-img/v5-*.webp
- v7（第二轮核查后）：docs/muse-code-v7-prompt.md（sg-b7b、sg-b18c、usa-007）
- v7 接入完成（B7b、B18c、usa-007）；B7a/B7b 依据：B7a=汽车+摩托（轻便摩托除外），B7b=汽车+摩托+轻便摩托，均有红斜杠。未用旧图已清理。
- GS icônes (remplacer les émojis) : docs/muse-gs-icons-prompt.md ; paquet de relecture contenu : content-gen/export_content_review.py
