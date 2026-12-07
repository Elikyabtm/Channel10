Sprites héros : assets/characters/<nom>/ep02/<animation>/NN.png. PNG RGBA 256×256, ancrage bas (128,220). 3 idle, 4 walk, 4 run, 4 jump par héros. Les poses de saut sont alignées au pied ; déplacement vertical géré par le moteur. Portrait = pose idle. Ennemis : poses individuelles et sources. Terrains et props repris du pack précédent ; vérifier leurs contours et collisions. Les visuels streaming ne sont pas inclus.


## Intégration (décembre 2026)

Traitement par `tools/prepare_assets.py` (sources dans `art/source/levels/02-heist` et `art/source/characters/<héros>/ep02`) :
- **Transparence** : fragments parasites retirés au pixel près (morceaux collés au bord, petits îlots et leur halo) sur camera-alert (×2), loot-bag (marque rouge), radio-on, guard-hit, poussière de dog-run, dog-bark (×2).
- **Dimensions** : héros 256 px ramenés à 138 px (échelle 0,54) pour avoir la même taille à l'écran que la tenue de l'épisode 1 ; pied aligné (ligne 119). Ennemis mis à l'échelle (garde 96 px, chien 62 px, drone 46 px) sur un canevas commun ancré au pied.
- **Fonds** convertis en JPEG ; props et terrains recadrés.
- **Animations** : les héros n'ont que attente, marche, course et saut. Les autres poses (chute, échelle, portage, levier, piratage, accroupi, à terre) reprennent ces images (accroupi : image tassée en code). Les ennemis n'ont qu'une pose par état : la marche est suggérée par un balancement en code.
- **Remplacements** : le terminal et le panneau de sécurité utilisent panel-off / panel-on (le panneau est teinté et marqué d'un éclair) ; le levier est celui de l'épisode 1 sans neige (voir plus bas) ; le dépôt de butin, les sols (béton, marbre, métal, terre), les cônes de vision et les gyrophares de la police sont dessinés en code.
- **Dérivés de l'épisode 1** (décembre 2026, à la demande du propriétaire) : le drapeau de checkpoint et le levier de l'épisode 1, débarrassés de la neige (congères du socle retirées, mât et embouts en acier), générés par `derive_heist_flag` dans le pipeline (`ep02/props/flag-*.png`, `ep02/props/lever-*.png`). Le talkie-walkie (radio-off/on) n'est plus utilisé comme checkpoint.
- **Héros** : la tenue ep02 actuelle n'est pas affichée en jeu, car elle est dans un autre style et incomplète. Voir [BRIEF_PERSONNAGES_EP02.md](BRIEF_PERSONNAGES_EP02.md).
- **Objets et décors** (caisse, drapeau, levier, plaques, portes, échelle, passerelles) : à redessiner dans le style de l'épisode 1. Voir [BRIEF_DECORS_EP02.md](BRIEF_DECORS_EP02.md). Un `flag-*.png` ou un `lever-*.png` fourni dans `art/source/levels/02-heist/props/` remplace la version dérivée de l'épisode 1.
- **Non fournis** : visuels de la plateforme de streaming (affiches, bannières) et dossier « rejected ». Le visuel provisoire de l'épisode dans le catalogue est le fond du coffre.
