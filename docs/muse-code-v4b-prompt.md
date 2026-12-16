# Couyaya — Code de la route : images à refaire ou à ajouter (v4b)

Même style, mêmes formats et mêmes noms que le lot v4 (préfixe `v4-`) ; **remplacer** le fichier de même nom. Raison indiquée pour chaque image. Pour les panneaux : symbole officiel exact (IISR), dessin net, aucun texte masqué par une barre.

## Panneaux à refaire (S 512×512, transparent)
| Fichier | Problème / ce qu'il faut |
|---|---|
| v4-sign-B8 | Le texte « 2 m » est coupé par la barre rouge. Refaire : disque rouge barré, largeur « 2 m » avec flèches horizontales, texte entièrement lisible au-dessus de la barre ou barre plus fine |
| v4-sign-B7a | Camion peu lisible, « 3,5 t » à moitié masqué. Refaire : camion simple de profil, « 3,5 t » bien lisible, barre rouge sous le texte |
| v4-sign-B10 | Doit montrer une voiture ET une moto (accès interdit aux véhicules à moteur), pas une voiture seule |
| v4-sign-CE2 | Sortie d'agglomération : la barre diagonale doit être **rouge** (comme le cadre), pas noire |
| v4-sign-B15 | Vérifier : cédez le passage à la circulation venant en sens inverse = flèche **noire** montante (la nôtre) à droite petite, flèche **rouge** descendante (en face) grande selon le symbole officiel exact ; sinon me dire quel symbole est dessiné |
| v4-sign-B21a1 | Obligation de tourner à gauche : flèche courbe vers la gauche (pas une flèche droite) |
| v4-sign-A2a | Succession de virages, premier à droite : forme en S nette, premier virage vers la droite |
| v4-sign-A7a | Descente dangereuse : « 10 % » entièrement dans le triangle, sans chevauchement du bord |
| v4-sign-A4 | Chaussée rétrécie : confirmer le code officiel (symétrique = A3 ?) ; renommer le fichier si besoin |
| v4-sign-A20 / A21 | Confirmer les codes officiels dessinés (barrières / double sens) et corriger les noms |

## Schémas à refaire en UNE illustration par fichier (D 1200×800)
Les fichiers v4-mark-* contiennent 3 panneaux côte à côte, ambigus. Refaire chacun en **un seul** schéma net, grande ligne, route vue de dessus :
`v4-mark-axis-continuous` (ligne continue seule, voiture A qui la longe), `v4-mark-axis-dashed` (discontinue, A prête à dépasser), `v4-mark-axis-double` (une continue + une discontinue côte à côte ; la voiture A du côté de la discontinue), `v4-mark-edge` (ligne de rive discontinue = bande d'arrêt d'urgence à droite), `v4-mark-stop-line` (ligne d'arrêt continue devant un Stop), `v4-mark-zebra` (passage piéton, ligne d'arrêt devant), `v4-mark-hatched` (zone hachurée à ne pas franchir), `v4-mark-kerb-yellow` (bordure jaune continue seule, puis un second fichier `v4-mark-kerb-yellow-dashed` en jaune discontinue), `v4-mark-arrows` (flèches de sélection : une seule voie avec flèche tourner à droite), `v4-mark-cyclelane` (bande cyclable verte avec vélo).

## Priorités à refaire (D)
`v4-prio-right-3` (A tout droit, B à droite, C en face qui tourne à gauche : flèches claires et UNE couleur par véhicule), `v4-prio-roundabout-exit` (giratoire : A sort, B dans l'anneau, sans trajectoires confuses), `v4-prio-narrow` (chaussée rétrécie : un obstacle orange côté de A, B arrive en face), `v4-prio-merge` (voie d'accélération : A sur la bretelle, B sur la voie de droite), `v4-prio-emergency` (ambulance avec gyrophare derrière A ; flèche pour se ranger à droite).

## Autres à refaire
| Fichier | Problème |
|---|---|
| v4-cop-* (4 fichiers) | Poses ambiguës. Refaire : agent de face bras levés (arrêt pour tous), de profil bras tendus (arrêt de face et de dos, passage sur les côtés), bras tendu d'un seul côté (passage), poses nettes et lisibles |
| v4-tell-fog / v4-tell-fogrear | Symboles peu précis ; refaire : antibrouillard avant (vert, lampe avec rayons horizontaux et ligne ondulée à droite), arrière (orange, rayons à gauche) |
| v4-tell-dpf | Symbole peu clair ; refaire le voyant FAP (boîte avec points) en orange |
| v4-aid-helmet | Casque barré peu clair ; refaire : casque de moto + flèche de retrait barrée |
| v4-aid-burn | Peu lisible ; refaire : bras sous un filet d'eau |
| v4-env-idle | Peu lisible ; refaire : voiture à l'arrêt avec « moteur coupé » |
| v4-eq-headrest / v4-eq-mirrors / v4-eq-lights | Peu explicites ; refaire avec légendes visuelles (appui-tête : ligne au haut du crâne, rétroviseurs : zones de vue et angle mort en rouge, feux : trois faisceaux avec noms) |
| v4-overtake-blind | Doit montrer clairement un sommet de côte ou un virage sans visibilité avec ligne continue |

## À ajouter
| Fichier | Contenu |
|---|---|
| v4-mark-stop-line-yield | Triangles blancs de cédez-le-passage sur la chaussée |
| v4-scene-zone-rencontre | Rue en zone de rencontre (panneau 20 km/h) piétons sur la chaussée |
| v4-scene-contresens | Route à double sens, voiture en face qui dépasse, piège « dépassement dangereux » |
| v4-sign-A9 | Dos d'âne / cassis (symbole officiel) |
| v4-sign-B17 | Interdiction de faire demi-tour |
| v4-sign-C13 | Impasse |
| v4-sign-B28 | Interdiction d'accès aux véhicules transportant des matières dangereuses |
