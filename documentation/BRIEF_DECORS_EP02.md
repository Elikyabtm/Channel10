# Brief : objets et décors de l'épisode 2 dans le style de l'épisode 1

## Pourquoi

Les objets de l'épisode 2 (caisse, plaques, portes…) ont un autre trait et d'autres proportions que ceux de l'épisode 1. Le drapeau de checkpoint et le levier sont pour l'instant **dérivés automatiquement** de ceux de l'épisode 1 (neige retirée, bois passé en acier). Ce sont des solutions d'attente.

Objectif : **même trait, mêmes volumes, même éclairage que l'épisode 1**, dans la direction artistique du casse (Casa de Papel) : acier, béton, rouge vif, accents dorés, pas de neige ni de bois rustique.

Références de style :

- objets de l'épisode 1 : `apps/web/public/assets/ep01/props/` ;
- versions actuelles de l'épisode 2 : `apps/web/public/assets/ep02/props/` et `ep02/terrain/`.

Le ZIP de références contient ces trois dossiers.

## Règles communes

- PNG RGBA, **fond transparent**, un objet par fichier, pas de planche.
- Vue de face, légèrement plongeante, comme dans l'épisode 1.
- Objet **posé sur le bas de l'image** : le pipeline recadre les marges transparentes, et le jeu aligne le bas de l'image sur le sol.
- Pas d'ombre portée au sol, pas de texte, pas de décor autour.
- Taille indicative : celle des sources de l'épisode 1, environ **200 à 300 px** de côté. Le jeu redimensionne, mais **les proportions comptent** (voir « Taille en jeu »).
- Les deux états d'un même objet (`-off` / `-on`, `-up` / `-down`…) ont **la même largeur et le même pied**, pour éviter un saut à l'écran lors du changement d'état.

## Liste des objets

Dépôt : `art/source/levels/02-heist/props/` (objets) et `art/source/levels/02-heist/terrain/` (échelle, passerelles, mobilier). **Garder exactement les noms de fichiers** : ce sont les clés utilisées par le jeu.

### Prioritaires (gameplay)

| Fichier | Contenu | Taille en jeu |
| --- | --- | --- |
| `props/crate.png` | caisse métallique ou malle de transport renforcée, portable par un héros | forcée en carré 70 × 70 : **dessiner une caisse carrée** |
| `props/flag-off.png` | checkpoint inactif : mât en acier, drapeau rouge replié ou au repos | hauteur ramenée à 110 px, largeur proportionnelle |
| `props/flag-on.png` | checkpoint activé : drapeau déployé, éclat doré comme dans l'épisode 1 | idem |
| `props/lever-off.png` | levier mural ou au sol, poignée baissée | largeur ramenée à 84 px |
| `props/lever-on.png` | même levier, poignée levée, voyant vert ou rouge allumé | idem |
| `props/pressure-up.png` | plaque de pression au sol, non enfoncée | largeur = largeur de la plaque + 20 px (environ 110 px), hauteur proportionnelle |
| `props/pressure-down.png` | même plaque, enfoncée et éclairée | idem |
| `props/door-closed.png` | porte de sécurité ou blindée, fermée | étirée au rectangle de la porte (environ 115 × 200 px, jusqu'à 135 × 240 pour la chambre forte) : **dessiner une porte haute et étroite** |
| `props/door-open.png` | même porte, ouverte | idem |
| `props/gate-lowered.png` | grille, herse ou barrière laser physique, fermée | étirée au rectangle de la grille : forme haute et étroite |
| `terrain/ladder.png` | échelle de service en acier | étirée en 56 px de large × hauteur de l'échelle : **barreaux réguliers, sans haut ni bas marqués**, pour supporter l'étirement |
| `props/portal.png` | sortie de zone : trappe, ascenseur ou issue lumineuse | étirée en environ 220 × 220 px (300 × 280 pour la sortie finale) : forme à peu près carrée |

### Secondaires (ambiance et objets du casse)

| Fichier | Contenu |
| --- | --- |
| `props/gate-raised.png` | grille levée (même largeur que `gate-lowered`) |
| `props/laser-off.png`, `laser-on.png` | émetteur de laser |
| `props/camera-normal.png`, `camera-alert.png` | caméra de surveillance |
| `props/panel-off.png`, `panel-on.png` | boîtier électrique ou terminal |
| `props/radio-off.png`, `radio-on.png` | talkie-walkie |
| `props/vent-closed.png`, `vent-open.png` | grille d'aération |
| `props/loot-bag.png`, `cash.png`, `gold-bar.png` | butin |
| `terrain/desk.png`, `cash-pallet.png`, `gold-pile.png` | mobilier et décor posé au sol |

### Passerelles (attention)

`terrain/bridge-small.png`, `bridge-medium.png`, `bridge-long.png` : passerelles métalliques sur lesquelles on marche.

Le jeu aligne le **plancher** de la passerelle sur la plateforme physique. Le décalage entre le haut de l'image et le plancher est écrit à la main dans `apps/web/src/game/PlayScene.ts`, constante `CATWALK_DECK`, en pixels de l'image après le pipeline. Les valeurs actuelles sont 4, 50 et 53. **Si les passerelles sont redessinées, il faut remesurer ces trois valeurs.** Sinon les héros marcheront au-dessus ou au-dessous du plancher.

## Intégration

1. Déposer les fichiers dans les dossiers ci-dessus, en remplaçant les anciens.
2. Lancer :

   ```bash
   npm run assets
   ```

3. Vérifier en jeu (épisode 2, zones 1 à 6) les points suivants :
   - les caisses sont posées au sol ;
   - les drapeaux passent bien de l'état `off` à l'état `on` ;
   - les portes et les grilles remplissent leur ouverture ;
   - les héros marchent bien sur le plancher des passerelles.

Un `flag-*.png` ou un `lever-*.png` fourni **remplace automatiquement** la version dérivée de l'épisode 1. Un fichier absent garde la version dérivée. On peut donc livrer les objets un par un.
