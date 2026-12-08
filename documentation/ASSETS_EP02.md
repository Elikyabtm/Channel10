Sprites héros : assets/characters/<nom>/ep02/<animation>/NN.png. PNG RGBA 256×256, ancrage bas (128,220). 3 idle, 4 walk, 4 run, 4 jump par héros. Les poses de saut sont alignées au pied ; déplacement vertical géré par le moteur. Portrait = pose idle. Ennemis : poses individuelles et sources. Terrains et props repris du pack précédent ; vérifier leurs contours et collisions. Les visuels streaming ne sont pas inclus.


## Intégration (décembre 2026)

Traitement par `tools/prepare_assets.py` (sources dans `art/source/levels/02-heist` et `art/source/characters/<héros>/ep02`) :
- **Transparence** : fragments parasites retirés au pixel près (morceaux collés au bord, petits îlots et leur halo) sur camera-alert (×2), loot-bag (marque rouge), radio-on, guard-hit, poussière de dog-run, dog-bark (×2).
- **Dimensions** : héros 256 px ramenés à 138 px (échelle 0,54) pour avoir la même taille à l'écran que la tenue de l'épisode 1 ; pied aligné (ligne 119). Ennemis mis à l'échelle (garde 96 px, chien 62 px, drone 46 px) sur un canevas commun ancré au pied.
- **Fonds** convertis en JPEG ; props et terrains recadrés.
- **Animations** : les héros n'ont que attente, marche, course et saut. Les autres poses (chute, échelle, portage, levier, piratage, accroupi, à terre) reprennent ces images (accroupi : image tassée en code). Les ennemis n'ont qu'une pose par état : la marche est suggérée par un balancement en code.
- **Remplacements** : le terminal et le panneau de sécurité utilisent panel-off / panel-on (le panneau est teinté et marqué d'un éclair) ; le levier est celui de l'épisode 1 sans neige (voir plus bas) ; le dépôt de butin, les sols (béton, marbre, métal, terre), les cônes de vision et les gyrophares de la police sont dessinés en code.
- **Dérivés de l'épisode 1** (décembre 2026, à la demande du propriétaire) : le drapeau de checkpoint et le levier de l'épisode 1, débarrassés de la neige (congères du socle retirées, mât et embouts en acier), générés par `derive_heist_flag` dans le pipeline (`ep02/props/flag-*.png`, `ep02/props/lever-*.png`). Le talkie-walkie (radio-off/on) n'est plus utilisé comme checkpoint.
- **Héros** : remplacés par le nouveau lot (voir plus bas), désormais affichés en jeu.
- **Objets et décors** (caisse, drapeau, levier, plaques, portes, échelle, passerelles) : à redessiner dans le style de l'épisode 1. Voir [BRIEF_DECORS_EP02.md](BRIEF_DECORS_EP02.md). Un `flag-*.png` ou un `lever-*.png` fourni dans `art/source/levels/02-heist/props/` remplace la version dérivée de l'épisode 1.
- **Non fournis** : visuels de la plateforme de streaming (affiches, bannières) et dossier « rejected ». Le visuel provisoire de l'épisode dans le catalogue est le fond du coffre.

## Nouveau lot (décembre 2026)

Lot complet fourni par le propriétaire (`CHANNEL10_EP02_assets.zip`, 209 images) et importé avec `tools/import_ep02_ai.py` :
- **Héros** : les 4 héros en tenue de casse, toutes les animations (attente 3, marche 4, course 5, saut 5, chute 4, levier 3, portage 4, à terre 4, victoire 5, échelle 4) et un portrait. La tenue est complète : elle est donc affichée dans l'épisode 2 (règle de `skins.ts`).
- **Objets, terrain et ennemis** redessinés. Le drapeau et le levier fournis remplacent les versions dérivées de l'épisode 1.

**Nettoyages faits à l'import :**
- **Héros** : on ne garde que la silhouette principale. Cela efface l'étiquette « cheer (5) » sur la première image de victoire, les traits et voiles gris au-dessus des poses à terre, et des éclats en bord d'image.
- **Fragments voisins effacés** : un morceau de queue sur dog-bark, un morceau sur guard-knocked-out, et les arcs de la plaque voisine sur pressure-up et pressure-down.
- **laser-on** : le rayon dessiné est retiré (le jeu dessine le sien).
- **Pipeline** : il retire aussi un éclat collé au bord sur camera-alert et sur lever-on.

**Mise à l'échelle en jeu**, alignée sur les proportions de l'épisode 1 (héros d'environ 86 px) :
- levier de 54 px de haut ;
- dalle large de la zone de pression + 6 px ;
- terminal de 54 px et panneau de 48 px de large ;
- sortie de 170 px de haut ;
- passerelles écrasées au plus à 40 % en hauteur.

Le plancher des passerelles a été remesuré (`CATWALK_DECK` : 61, 61, 64).

**Restent inchangés** : la caisse (70 px, comme dans l'épisode 1) et les portes et grilles, étirées au rectangle de jeu (environ 115 × 200).

Les anciens fichiers radio-* et *-source.png restent dans les sources, mais le jeu ne les utilise plus.

**Portraits** : comme dans l'épisode 1, les portraits de sélection sont les héros **en pied sur fond transparent**, sur la même toile de 360 × 480. Ils sont tirés de la pose d'attente (`idle/00.png`) par `npm run assets`. Les bustes fournis sur carreau blanc (`ep02/portrait.png`) ne sont plus utilisés.

**Ennemis et éléments dessinés en code (plan Bella Ciao)** :
- **Garde** : sa pose fait maintenant 86 px de haut (92 px d'image) et sa boîte de jeu 40 × 82 px, à la taille du héros (34 × 80). Il marche sur deux poses (marche et repos alternées, 4 images/s) au lieu de glisser sur une pose fixe. Le chien fait de même, à 8 images/s.
- **Caisse portée** : dans l'épisode 2, elle est dessinée à 52 px devant le héros, au niveau des mains, et retournée selon sa direction. Dans l'épisode 1, elle reste comme avant.
- **Tapis roulants** : bande sombre à chevrons jaunes qui défilent dans le sens du tapis (texture générée `belt-r` / `belt-l`).
- **Fragment de télécommande** : socle et télécommande flottante dessinés en code, cachés une fois le fragment pris.
- **Levier temporisé** : barre de temps au-dessus du levier.
- **Terminal de mémoire** : points d'interrogation à la place des flèches.
- **Terminal miroir** : flèches sur fond violet et titre « Code inversé ».

Aucune image n'a encore été fournie pour ces éléments ; ils peuvent être remplacés par des dessins plus tard.
