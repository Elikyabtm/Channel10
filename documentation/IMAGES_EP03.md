# Épisode 3 « The Escape » : images à générer

Liste complète, dans l'ordre de priorité, avec une consigne prête à copier-coller pour chaque lot.
Elle remplace la première version (gardiens, caméras, projecteurs) : l'épisode est refait autour de la chaîne et de la prison.

## L'épisode en bref

Évasion d'une prison. Dans les zones 1 à 3, les quatre héros sont **enchaînés par les chevilles** (chaîne de forçats) ; en solo, la chaîne relie le héros à un **boulet**. Fin de la zone 3 : une pince coupe la chaîne. Zones 4 à 6 : libres.

| Zone | Lieu | Ce qu'on y fait |
| --- | --- | --- |
| 1. Le transfert | quai de déchargement du fourgon, de nuit | marcher enchaînés, pont de chaîne, barreaux arrachés à deux |
| 2. Le puits | blanchisserie en sous-sol, grand puits de service | poulie à contrepoids, trappe étroite |
| 3. La chapelle | chapelle de la prison, vitraux, bancs | crochets au plafond, balancier, pince coupe-boulons |
| 4. Le tunnel | tunnel creusé sous la cour | creuser la terre, étayer, éboulements |
| 5. Le vestiaire | vestiaire et couloir des gardiens | uniforme volé, portes à badge, 3ᵉ fragment |
| 6. Les égouts | égouts qui se remplissent | l'eau monte : grimper jusqu'à la rivière |

**Ambiance :** béton gris-bleu, rouille, orange des uniformes, lumière jaune des lampes. Fun, jamais violent ni gore. **Aucune arme.**

**La chaîne elle-même est dessinée par le jeu** (elle s'étire, pend, se tend) : ne jamais la dessiner sur les héros. Seul un **anneau de fer à la cheville droite** fait partie de la tenue.

## Règles techniques (toutes les images)

- PNG à **fond transparent** (sinon fond uni #00FF00, je détoure) ; pas d'ombre au sol, pas de texte, pas de cadre.
- Vue de côté, objets posés sur le bas de l'image.
- Même style que les héros de l'épisode 2 : contour sombre épais, ombrage doux, couleurs saturées, cartoon.
- Les deux états d'un même objet (fermé / ouvert…) ont **exactement la même taille et le même cadrage**.

---

## Lot 1 — Les héros en détenus (priorité 1)

Mêmes personnes que l'épisode 2 : visages, coiffures, proportions identiques. Seule la tenue change.

| Héros | Tenue |
| --- | --- |
| Aya | combinaison orange manches retroussées, bandana noué dans les cheveux, baskets usées |
| Naïl | combinaison orange ouverte sur un débardeur blanc, bonnet gris |
| Anna | combinaison orange un peu trop grande, ceinturée, tresse sur l'épaule |
| Tom | combinaison orange aux manches arrachées, bandeau |

Pour les quatre : un numéro de détenu inventé sur la poitrine (3 chiffres au plus), **anneau de fer à la cheville droite**, mains libres.

**Animations** (256 × 256, tourné vers la droite, pieds sur la ligne y = 220) :

| Dossier | Images | Remarque |
| --- | --- | --- |
| `idle` | 3 | |
| `walk` | 4 | |
| `run` | 5 | |
| `jump` | 5 | |
| `fall` | 4 | |
| `lever` | 3 | |
| `carry` | 4 | **bras tendus devant, mains vides** (le jeu dessine l'objet porté) |
| `down` | 4 | à terre, sonné |
| `cheer` | 5 | victoire |
| `climb` | 4 | sert aussi pour grimper la chaîne et se balancer : mains au-dessus de la tête, comme agrippées à une corde |
| `dig` | 4 | **nouveau** : creuser devant soi avec une cuillère, accroupi |
| `pull` | 4 | **nouveau** : tirer de toutes ses forces vers l'arrière, penché, pieds plantés |

Soit 49 images par héros. Plus **un portrait en pied** par héros, au moins 540 × 720, fond transparent.

Fichiers : `characters/<héros>/ep03/<animation>/00.png, 01.png…` et `characters/<héros>/ep03/portrait.png`.

> **Consigne à copier-coller :** Illustration de jeu vidéo de plateforme 2D, style dessin animé identique à l'image de référence jointe (même personne, même visage, même coiffure, mêmes proportions, même trait et même ombrage). Sujet : **[héros]**, pose **[animation], image [N] sur [M]**. Tenue : **[description du tableau]**, combinaison de détenu orange, anneau de fer à la cheville droite, **pas de chaîne**, mains libres. Vue de côté, tourné vers la droite, pieds sur la ligne y = 220 d'une image 256 × 256. Personnage seul, fond transparent, pas d'ombre au sol, pas de texte.

Joindre à chaque fois l'image de l'épisode 2 de la même pose.

---

## Lot 2 — Objets des énigmes (priorité 1)

Dossier `levels/03-escape/props/`.

| Fichier | Contenu | Forme / taille indicative |
| --- | --- | --- |
| `ball.png` | boulet en fonte avec un gros anneau sur le dessus | **carré**, 256 × 256, anneau centré en haut |
| `cutter.png` | grosse pince coupe-boulons, manches rouges | 2 × 1, environ 300 × 150 |
| `bars-intact.png` / `bars-torn.png` | grille de barreaux scellée dans le mur, puis arrachée et tordue, avec un anneau où accrocher la chaîne | haute et étroite, 160 × 300 |
| `hook.png` | gros crochet de fer fixé au plafond (vu de côté), avec sa plaque | 1 × 1,5, 160 × 240 |
| `pulley.png` | poulie de puits suspendue (roue et support) | carré, 200 × 200 |
| `lift-platform.png` | plateau de monte-charge en bois cerclé de fer, vu de côté | très plat, 300 × 80 |
| `trapdoor-closed.png` / `trapdoor-open.png` | trappe étroite dans le sol, fermée puis ouverte | très plate, 200 × 80 |
| `spoon.png` | cuillère de cantine tordue (outil pour creuser) | petit, 128 × 128 |
| `dirt.png` / `dirt-cracked.png` | bloc de terre tassée avec cailloux, intact puis fissuré | **carré**, 256 × 256, **les bords doivent se raccorder** (blocs posés côte à côte) |
| `beam.png` | étai : poutre de bois verticale avec une planche en haut | haute et étroite, 80 × 300 |
| `uniform.png` | uniforme de gardien suspendu à un cintre (casquette au-dessus), sans insigne réel | haut et étroit, 160 × 260 |
| `guard-cap.png` | casquette de gardien seule, vue de côté (posée sur la tête du héros déguisé) | petit, 128 × 80 |
| `badge-door-locked.png` / `badge-door-open.png` | porte de sécurité avec un lecteur de badge, voyant rouge puis vert | haute et étroite, 180 × 300 |
| `fragment.png` | fragment de télécommande sur un petit socle (comme celui des épisodes 1 et 2) | carré, 200 × 200 |
| `flag-off.png` / `flag-on.png` | checkpoint : gyrophare éteint puis allumé vert sur un poteau | haut et étroit, 120 × 280 |
| `lever-off.png` / `lever-on.png` | levier sur boîtier mural, baissé puis levé | plus large que haut, 200 × 160 |
| `pressure-up.png` / `pressure-down.png` | dalle de sol métallique, relevée puis enfoncée et éclairée | très plate, 200 × 80 |
| `crate.png` | chariot ou panier de linge, portable | **carré**, 256 × 256 |
| `portal.png` | sortie de zone : trou dans le mur, bouche d'égout ouverte | carré, 256 × 256 |

> **Consigne à copier-coller :** Illustration de jeu vidéo de plateforme 2D, style dessin animé identique à l'image de référence jointe (même trait de contour sombre, même ombrage doux, même palette saturée). Sujet : **[contenu du tableau]**. Vue de côté. Objet seul, centré, posé sur le bas de l'image, fond transparent, pas d'ombre au sol, pas de texte, pas de décor. Ambiance prison : fer, béton, rouille, lumière jaune. Format **[taille du tableau]**.

---

## Lot 3 — Terrain et décor (priorité 2)

Dossier `levels/03-escape/terrain/`.

| Fichier | Contenu |
| --- | --- |
| `ladder.png` | échelle de service en fer, 100 × 256, **barreaux réguliers et identiques sur toute la hauteur** (elle est étirée) |
| `catwalk-small.png`, `catwalk-medium.png`, `catwalk-long.png` | passerelles grillagées, largeurs relatives 1 / 1,5 / 3,5, plancher plat bien visible |
| `water.png` | surface d'eau d'égout verdâtre, **tuile horizontale 512 × 128 qui se raccorde à gauche et à droite** |
| `water-deep.png` | eau trouble sous la surface, tuile 512 × 512 qui se raccorde dans les deux sens |
| `washer.png` | machine à laver industrielle (décor) |
| `pew.png` | banc de chapelle en bois (décor) |
| `altar.png` | autel simple avec des cierges (décor, aucun symbole religieux précis) |
| `lockers.png` | rangée de casiers métalliques (décor) |
| `pipes.png` | tuyaux d'égout et vanne (décor) |
| `rubble.png` | tas de terre et de cailloux après un éboulement (décor) |

---

## Lot 4 — Personnages non joueurs (priorité 2)

Dossier `levels/03-escape/enemies/`, 256 × 256, tournés vers la droite, pieds sur y = 220.

- **Gardien** (zone 5 seulement, il contrôle les uniformes) : casquette, uniforme bleu marine, lampe torche, **sans arme**. Poses `guard-idle`, `guard-walk` (4 images), `guard-suspicious` (il plisse les yeux), `guard-alert` (il siffle).
- **Rat** (tunnel et égouts, il fait tomber de la terre en passant) : `rat-run` (4 images).

---

## Lot 5 — Fonds (priorité 3)

Dossier `levels/03-escape/backgrounds/`, **1774 × 887 px**, JPEG ou PNG opaque, peu contrastés, **sans sol au premier plan** (le jeu dessine le sol).

| Fichier | Contenu |
| --- | --- |
| `03-01-transfert.png` | quai de déchargement de la prison de nuit, fourgon cellulaire, gyrophares, grillages |
| `03-02-puits.png` | sous-sol de la blanchisserie : grand puits de service, machines, vapeur, chaînes et poulies |
| `03-03-chapelle.png` | chapelle de la prison : vitraux colorés abstraits, poutres, crochets au plafond, bancs |
| `03-04-tunnel.png` | tunnel de terre étayé de planches, lampes accrochées, racines |
| `03-05-vestiaire.png` | vestiaire des gardiens : casiers, bancs, couloir carrelé, néons |
| `03-06-egouts.png` | égouts voûtés en briques, tuyaux, lumière de la lune au bout du tunnel |

> **Consigne à copier-coller :** Décor de fond pour jeu vidéo de plateforme 2D cartoon, même style que l'image de référence jointe. Lieu : **[contenu du tableau]**. Vue de côté, perspective légère, couleurs un peu désaturées et peu contrastées pour que les personnages ressortent devant, pas de sol au premier plan (le bas de l'image reste flou et sombre), aucun personnage, aucun texte. Format 1774 × 887.

---

## Images de présentation

Bannière, vignette, affiche et titre : prompts dans [PROMPTS_PRESENTATION.md](PROMPTS_PRESENTATION.md), épisode 03.

## Méthode conseillée

1. Commencer par **Aya** (attente, course, échelle, creuser, tirer, portrait) et `ball.png`, `cutter.png`, `bars-*.png`. Me les envoyer : je vérifie en jeu avant que tu lances le reste.
2. Puis les trois autres héros, puis le lot 2, puis les fonds.
3. Livraison : un ZIP qui respecte les dossiers indiqués (`characters/…`, `levels/03-escape/…`), ou les images une par une dans la conversation avec leur nom.
