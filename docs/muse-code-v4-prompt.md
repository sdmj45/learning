# Couyaya — Code de la route : lot d'images v4 (à confier à Muse)

Public : adultes (préparation à l'épreuve théorique). Style : même famille que le pack v3 (scènes 3D semi-réalistes, routes françaises, aucun texte ni plaque lisible hors texte faisant partie d'un panneau ; pas de canard, pas de style enfantin). Livrer en WebP. Noms de fichiers **exactement** comme ci-dessous (préfixe `v4-`). Si un code officiel est douteux, garder le nom proposé et ajouter une ligne dans un README (nom du fichier = symbole officiel réellement dessiné).

Formats : **S** = panneau 512×512 fond transparent, dessiné net et symétrique (comme le pack v3) ; **D** = schéma vu de dessus 1200×800, fond route gris clair, voitures simples colorées marquées A / B / C (lettres grandes, lisibles), flèches de trajectoire fines ; **P** = scène conducteur 1600×1000 (comme code-scene-XX) ; **I** = icône 512×512 transparent.

## 1. Panneaux manquants (S, symbole officiel exact)
| Fichier | Contenu |
|---|---|
| v4-sign-A13b | Passage pour piétons (danger) |
| v4-sign-B21b | Direction obligatoire tout droit |
| v4-sign-B21a1 | Direction obligatoire à gauche |
| v4-sign-A1b | Virage dangereux à gauche |
| v4-sign-A2a | Succession de virages, premier à droite |
| v4-sign-A4 | Chaussée rétrécie |
| v4-sign-A7a | Descente dangereuse (pente 10 %) |
| v4-sign-A15a | Chaussée glissante |
| v4-sign-A15b | Chutes de pierres |
| v4-sign-A16 | Débouché de cyclistes |
| v4-sign-A17 | Passage d'animaux domestiques |
| v4-sign-A18 | Passage d'animaux sauvages |
| v4-sign-A20 | Passage à niveau avec barrières |
| v4-sign-A21 | Circulation dans les deux sens |
| v4-sign-AB5 | Feux tricolores (danger) |
| v4-sign-AB25 | Carrefour à sens giratoire |
| v4-sign-B3 | Interdiction de dépasser |
| v4-sign-B6d | Arrêt et stationnement interdits |
| v4-sign-B7a | Interdit aux véhicules de plus de 3,5 t |
| v4-sign-B8 | Interdit aux véhicules dont la largeur dépasse… (ex. 2 m) |
| v4-sign-B9a | Accès interdit aux piétons |
| v4-sign-B9b | Accès interdit aux cyclistes |
| v4-sign-B10 | Accès interdit aux véhicules à moteur |
| v4-sign-B15 | Priorité par rapport à la circulation venant en sens inverse (rouge + noir) |
| v4-sign-B14-30 | Limitation de vitesse 30 |
| v4-sign-B14-80 | Limitation de vitesse 80 |
| v4-sign-B14-110 | Limitation de vitesse 110 |
| v4-sign-B14-130 | Limitation de vitesse 130 |
| v4-sign-B30 | Vitesse minimale obligatoire (ex. 50) |
| v4-sign-B22a | Piste ou bande cyclable obligatoire |
| v4-sign-B52 | Entrée d'une zone à vitesse limitée (zone 30) |
| v4-sign-B53 | Sortie de zone à vitesse limitée |
| v4-sign-C20a | Passage pour piétons (carré bleu) |
| v4-sign-C107 | Route à accès réglementé (autoroute, carré bleu) |
| v4-sign-C108 | Fin de route à accès réglementé |
| v4-sign-CE1 | Panneau d'entrée d'agglomération (nom fictif « Ville »), format rectangulaire |
| v4-sign-CE2 | Panneau de sortie d'agglomération (barré) |

## 2. Feux et agent (S / I)
| Fichier | Contenu |
|---|---|
| v4-light-red / v4-light-amber / v4-light-green | Feu tricolore, une couleur allumée (boîtier noir) |
| v4-light-amber-flash | Feu orange clignotant |
| v4-light-arrow-green | Feu rouge avec flèche verte clignotante (cédez-le-passage cycliste/tourne-à-droite) |
| v4-cop-stop-front / v4-cop-stop-side / v4-cop-go / v4-cop-slow | Agent de la circulation : face (arrêt), côté (arrêt), bras tendu de côté (passage), bras levé (attention / arrêt imminent) |

## 3. Marquages au sol (D, vue de dessus, 3 courtes illustrations par image)
| Fichier | Contenu |
|---|---|
| v4-mark-axis-continuous | Ligne axiale continue |
| v4-mark-axis-dashed | Ligne discontinue (dépassement possible) |
| v4-mark-axis-double | Ligne continue + discontinue côte à côte (sens du dépassement permis par la discontinue) |
| v4-mark-edge | Ligne de rive discontinue (bande d'arrêt d'urgence) et continue |
| v4-mark-arrows | Flèches de sélection (tout droit, tourner à droite, tourner à gauche, rabattement) |
| v4-mark-zebra | Passage piétons (bandes), avec ligne d'arrêt |
| v4-mark-stop-line | Ligne d'arrêt (continue) avant Stop et triangle de cédez blanc |
| v4-mark-hatched | Zébra / zone hachurée à ne pas franchir |
| v4-mark-kerb-yellow | Bordure jaune continue / discontinue (stationnement) |
| v4-mark-cyclelane | Bande cyclable avec pictogramme vélo |

## 4. Schémas de priorité (D, véhicules A/B/C)
Un carrefour par fichier, flèches indiquant la trajectoire voulue. Aucun panneau sauf précision.
| Fichier | Contenu |
|---|---|
| v4-prio-right-1 | Carrefour sans panneau, B arrive de droite, A va tout droit |
| v4-prio-right-2 | Carrefour sans panneau : A tourne à gauche, B arrive en face tout droit |
| v4-prio-right-3 | Trois véhicules A (tout droit), B (de droite), C (en face tournant à gauche) |
| v4-prio-stop | A face à un Stop, B arrive à gauche |
| v4-prio-cedez | A face à un Cédez-le-passage, B arrive à droite |
| v4-prio-roundabout | Giratoire : A entre, B déjà engagé à gauche de A |
| v4-prio-roundabout-exit | Giratoire à 2 voies : A sort, B à l'intérieur sans clignotant |
| v4-prio-tram | Tramway sur site propre traversant, A arrive sans panneau |
| v4-prio-ped-turn | A tourne à droite, piéton engagé sur le passage de la rue transversale |
| v4-prio-emergency | Ambulance sirène+gyrophare derrière A sur route à 2 voies |
| v4-prio-merge | Voie d'insertion autoroute : A sur la voie d'accélération, B sur la voie de droite |
| v4-prio-narrow | Chaussée rétrécie : A côté obstacle, B arrive en face |

## 5. Distances et dépassement (D/P)
| Fichier | Contenu |
|---|---|
| v4-dist-safe | Voiture suivant à 2 secondes (schéma avec repère « 2 s ») |
| v4-dist-braking | Schéma distance de réaction + distance de freinage pour 50 / 90 / 130 km/h (barres) |
| v4-dist-braking-wet | Même schéma sur chaussée mouillée |
| v4-overtake-clear | Dépassement possible : route droite, ligne discontinue, rien en face (P) |
| v4-overtake-blind | Dépassement interdit : sommet de côte ou virage sans visibilité, ligne continue (P) |
| v4-overtake-cyclist | Dépasser un cycliste : voiture à ~1,5 m latéral hors agglomération (D) |
| v4-overtake-cyclist-town | Même chose en ville, 1 m (D) |

## 6. Scènes conducteur (P) supplémentaires
| Fichier | Scène |
|---|---|
| v4-scene-schoolbus | Car scolaire arrêté, feux de détresse, enfants qui descendent |
| v4-scene-bus-lane | Couloir de bus + cycliste sur bande cyclable à droite |
| v4-scene-tunnel-light | Sortie de tunnel en plein soleil (éblouissement) |
| v4-scene-nightcyclist | Cycliste sans éclairage de nuit sur route éclairée par les phares |
| v4-scene-parked-door | Voiture garée avec portière qui s'ouvre côté chaussée |
| v4-scene-hazard-stop | Voiture en panne avec feux de détresse, triangle posé à l'arrière |
| v4-scene-truck-blind | Camion devant, rétroviseur côté droit, voiture dans l'angle mort |
| v4-scene-motorbike-filter | Moto qui remonte la file entre deux voies |
| v4-scene-wetroad | Route mouillée reflets, voiture devant freine |
| v4-scene-zone30 | Rue résidentielle, entrée de zone 30, piétons partout |
| v4-scene-rail | Passage à niveau, feux rouges clignotants, barrière en mouvement |
| v4-scene-roadwork | Chantier avec homme au drapeau / feu de chantier alternatif |
| v4-scene-slow-vehicle | Tracteur agricole lent devant sur route de campagne |
| v4-scene-ice | Route de montagne verglacée, virage |
| v4-scene-sunset | Soleil bas devant, pare-soleil baissé |
| v4-scene-uturn | Autoroute : voiture arrêtée sur la bande d'arrêt d'urgence |
| v4-scene-ped-crossing-night | Passage piétons de nuit, piéton en vêtements sombres |

## 7. Intérieur / mécanique / équipements (I, tableau de bord)
Icônes de voyants du tableau de bord (fond transparent, forme standard ISO, couleur d'origine) :
`v4-tell-oil` (pression d'huile, rouge), `v4-tell-battery` (batterie, rouge), `v4-tell-coolant` (température liquide de refroidissement, rouge), `v4-tell-brake` (frein, rouge), `v4-tell-abs` (ABS, orange), `v4-tell-esp` (ESP, orange), `v4-tell-airbag` (airbag, rouge), `v4-tell-belt` (ceinture, rouge), `v4-tell-engine` (défaut moteur, orange), `v4-tell-tyre` (pression des pneus, orange), `v4-tell-fuel` (carburant, orange), `v4-tell-highbeam` (feux de route, bleu), `v4-tell-fog` (antibrouillard avant, vert), `v4-tell-fogrear` (antibrouillard arrière, orange), `v4-tell-hazard` (feux de détresse, rouge), `v4-tell-lowbeam` (feux de croisement, vert), `v4-tell-dpf` (filtre à particules, orange).

Vue d'ensemble (P ou D) :
| Fichier | Contenu |
|---|---|
| v4-eq-headrest | Réglage correct de l'appui-tête (au niveau des yeux/haut du crâne) |
| v4-eq-belt | Ceinture bien placée (épaule + bassin) vs mal placée |
| v4-eq-childseat | Siège enfant dos à la route sur siège avant avec airbag désactivé / sièges groupes 0+, 1, 2, 3 (4 petites illustrations) |
| v4-eq-mirrors | Réglage des rétroviseurs : angle mort réduit |
| v4-eq-triangle | Triangle de présignalisation posé à 30 m derrière la voiture (D) |
| v4-eq-tyre-tread | Mesure de la profondeur de sculpture, témoin d'usure |
| v4-eq-tyre-pressure | Étiquette de pression dans la portière |
| v4-eq-lights | Éclairage : feux de position, croisement, route (3 faisceaux, D) |
| v4-eq-vest | Gilet de sécurité + triangle dans le coffre |

## 8. Premiers secours (D / I, style pictogramme clair)
| Fichier | Contenu |
|---|---|
| v4-aid-protect | Protéger : balisage de l'accident, triangle, feux, arrêt du moteur |
| v4-aid-alert | Alerter : téléphone, 15 / 18 / 112 |
| v4-aid-pls | Position latérale de sécurité |
| v4-aid-cpr | Massage cardiaque (mains au centre du thorax) |
| v4-aid-aed | Défibrillateur automatisé externe (DAE) pictogramme |
| v4-aid-bleeding | Compression directe d'une hémorragie |
| v4-aid-helmet | Ne pas retirer le casque d'un motard (sauf obstruction) |
| v4-aid-burn | Brûlure : refroidir à l'eau |
| v4-aid-sos-box | Borne d'appel d'urgence sur autoroute |

## 9. Environnement (D / I)
`v4-env-ecodrive` (courbe de régime / rapport engagé), `v4-env-tyre-eco` (pression et consommation), `v4-env-critair` (vignette Crit'Air 1 à 5, 6 vignettes en ligne), `v4-env-roofbox` (coffre de toit : surconsommation), `v4-env-idle` (moteur coupé à l'arrêt).

## Rappels
- Fond transparent pour S et I ; D sans texte parasite (seules les lettres A/B/C et chiffres demandés).
- Aucune marque réelle. Aucun logo.
- Ajouter un README listant chaque fichier et son sens, comme pour les packs précédents.
