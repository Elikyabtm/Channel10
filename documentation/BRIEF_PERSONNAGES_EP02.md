# Brief : héros de l'épisode 2 dans le style de l'épisode 1

## Pourquoi

Les héros actuels de l'épisode 2 ne sont pas dans le même style que ceux de l'épisode 1 : tête plus grosse, proportions « chibi », autre trait. Il leur manque aussi la moitié des animations : chute, levier, portage, à terre et victoire. En jeu, le personnage changeait donc de style d'une pose à l'autre.

**En attendant les nouveaux dessins, l'épisode 2 utilise les héros de l'épisode 1 tels quels.** Une tenue d'épisode n'est affichée que si elle contient toutes les animations listées ci-dessous (règle dans `apps/web/src/lib/skins.ts`). Dès que les nouveaux dessins sont ajoutés et le pipeline relancé, ils remplacent automatiquement les héros de base dans l'épisode 2.

## Ce qu'il faut dessiner

Les quatre héros de l'épisode 1 (Aya, Naïl, Anna, Tom), **mêmes visages, coiffures, proportions et trait que dans l'épisode 1**. Seule la tenue change : combinaison rouge à capuche, bottes noires, masque blanc relevé sur la tête ou tenu à la main. Pas de neige, pas de fourrure, pas de cape.

Références de style (images actuelles de l'épisode 1) : `apps/web/public/assets/characters/<héros>/<animation>-NN.png`.

### Animations par héros

Le nombre d'images est celui de l'épisode 1. La pose de chaque image doit reprendre celle de l'épisode 1 au même numéro, pour garder le même rythme.

| Dossier | Images | Contenu |
| --- | --- | --- |
| `idle` | 3 | attente, légère respiration (facultatif mais conseillé) |
| `walk` | 4 | marche |
| `run` | 5 | course |
| `jump` | 5 | impulsion → montée → sommet |
| `fall` | 4 | chute, bras levés |
| `lever` | 3 | tire un levier placé devant soi. **Ne pas dessiner le levier**, il est dessiné par le jeu. |
| `carry` | 4 | marche en portant une caisse ou un sac devant soi. **Ne pas dessiner la caisse**, seulement les bras tendus. |
| `down` | 4 | à terre, en attente de réanimation |
| `cheer` | 5 | victoire, bras levé |
| `climb` | 4 | grimpe à une échelle, vu de dos ou de trois quarts (facultatif : sinon la marche est reprise) |

En plus : un `portrait.png` (buste, même cadrage que `characters/<héros>/portrait.png`), utilisé dans l'interface.

Total : 33 à 37 images et un portrait par héros, soit environ 140 images pour les quatre.

### Format

- PNG RGBA à fond transparent, **256 × 256 px** par image. Une image par fichier, pas de planche.
- **Pieds sur la ligne y = 220**, centrés horizontalement (x ≈ 128).
- Personnage d'environ **160 px de haut** (des pieds au haut de la tête) et d'au plus 130 px de large. Le pipeline réduit à 54 %, soit environ 86 px à l'écran, comme les héros de l'épisode 1.
- Personnage tourné vers la droite. Le jeu le retourne pour aller à gauche.
- Pas d'ombre portée au sol, pas de décor, pas de texte.

### Emplacement des fichiers

```
art/source/characters/<héros>/ep02/<animation>/00.png, 01.png, …
art/source/characters/<héros>/ep02/portrait.png
```

`<héros>` vaut `aya`, `nail`, `lea` ou `tom`. Remplacer le contenu actuel du dossier `ep02`.

### Intégration

```
npm run assets
```

Le pipeline nettoie, met à l'échelle et écrit les images et le manifeste. Il produit aussi une planche de contrôle (`contact`) pour vérifier les poses.
