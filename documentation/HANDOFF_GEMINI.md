# CHANNEL 10 : brief graphique complet (à donner à un générateur d'images)

Ce document se suffit à lui-même. Il décrit le jeu, le style, et **la liste exacte des images à produire** avec leurs formats. Les images de référence sont dans le ZIP joint (`reference-channel10.zip`).

---

## 1. Le jeu en bref

- Jeu de plateforme 2D en coopération (1 à 4 joueurs), vu de côté, dans un navigateur.
- Présenté comme une « chaîne de télé » : chaque épisode est un monde.
  - **Épisode 1, « Hiver »** : forêt enneigée, village, forteresse, donjon, lac gelé, muraille.
  - **Épisode 2, « Bella Ciao »** : casse d'une banque nationale dans l'esprit *La Casa de Papel*. Six zones : entrée, hall, salle des lasers, imprimerie, chambre forte, tunnel d'évasion.
- **Quatre héros**, les mêmes dans tous les épisodes : **Aya, Naïl, Anna, Tom**. Seule la tenue change d'un épisode à l'autre.
- Énigmes de coopération :
  - pousser et porter des caisses ;
  - plaques de pression ;
  - leviers ;
  - échelles ;
  - courte échelle ;
  - drapeaux de checkpoint.

## 2. Direction artistique

**Le style de référence est celui de l'épisode 1** (dossiers `ep01/` et `characters/` du ZIP). Tout ce qui est produit doit sembler sortir de la même main :

- dessin animé 2D, contour sombre net, aplats de couleur avec un ombrage doux, lumière venant du haut à gauche ;
- héros aux proportions « cartoon » mais pas « chibi » : tête modérément grosse, environ 1/4 de la hauteur ;
- objets lisibles en petit : silhouettes simples, contrastes forts, peu de petits détails.

**Épisode 2, ambiance casse :**

- matériaux : acier, béton, marbre de banque, verre ;
- couleurs : rouge vif des combinaisons, or des lingots, vert des billets, bleu-gris froid pour les murs, éclairage d'alarme rouge ;
- **aucune neige, aucun bois rustique** (ce sont les marqueurs de l'épisode 1).

**À éviter partout :**

- style photo ou 3D ;
- dégradés très détaillés ;
- texte ou logo dans l'image ;
- ombre portée au sol ;
- décor derrière un objet ou un personnage.

## 3. Règles techniques communes

- **PNG à fond transparent.** Si l'outil ne sait pas faire de transparence, utiliser un fond **uni vert vif (#00FF00)**, sans ombre ni dégradé, et ne jamais employer ce vert dans le dessin. Le fond sera retiré ensuite.
- **Une image par fichier**, pas de planche, sauf indication contraire.
- Vue de côté ou de face légèrement plongeante, comme dans les références.
- **Noms de fichiers exactement comme indiqué** : le jeu charge les images par leur nom.

---

## 4. Épisode 2 : liste à produire (priorité)

### 4.1 Héros en tenue de casse (priorité 1)

Les quatre héros de l'épisode 1 (voir `characters/<héros>/` dans le ZIP) : **mêmes visages, coiffures, couleurs de peau, proportions**. Nouvelle tenue :

- combinaison rouge à capuche ;
- bottes noires ;
- masque blanc stylisé (masque de carnaval souriant, pas le visage d'une personne réelle), relevé sur le front ou tenu à la main pour que le visage reste visible.

**Format de chaque image :**

- 256 × 256 px ;
- personnage tourné **vers la droite** ;
- pieds posés sur la ligne **y = 220**, centrés en x ≈ 128 ;
- environ 160 px de haut et au plus 130 px de large.

Les poses suivent celles de l'épisode 1 au même numéro (`characters/<héros>/<anim>-NN.png`).

| Animation | Images | Contenu |
| --- | --- | --- |
| `idle` | 3 | attente, respiration (conseillé) |
| `walk` | 4 | marche |
| `run` | 5 | course |
| `jump` | 5 | impulsion, montée, sommet |
| `fall` | 4 | chute, bras levés |
| `lever` | 3 | tire un levier devant soi (**sans dessiner le levier**) |
| `carry` | 4 | marche en portant une caisse devant soi (**sans dessiner la caisse**, bras tendus) |
| `down` | 4 | à terre, en attente d'aide |
| `cheer` | 5 | victoire, bras levé |
| `climb` | 4 | grimpe à une échelle, de dos ou de trois quarts (facultatif) |

S'y ajoute `portrait.png` : buste, même cadrage que `characters/<héros>/portrait.png`.

Fichiers : `<héros>/ep02/<animation>/00.png, 01.png, …` et `<héros>/ep02/portrait.png`.

`<héros>` vaut `aya`, `nail`, `lea` ou `tom`.

**Une tenue n'apparaît en jeu que si toutes les animations obligatoires sont fournies.** Seules `idle` et `climb` sont facultatives. Il vaut mieux livrer un héros complet que quatre héros à moitié.

**Conseil de méthode :**

- générer d'abord une **fiche de personnage** par héros (face, profil, dos) et la valider ;
- puis générer chaque animation **en donnant cette fiche et l'image de l'épisode 1 au même numéro** comme références ;
- vérifier, à chaque image, que le visage et les couleurs restent identiques.

### 4.2 Objets de gameplay (priorité 1)

Dossier `levels/02-heist/props/`. Les deux états d'un objet ont **la même largeur et le même pied**. Objet posé sur le bas de l'image, taille indicative 200 à 300 px.

| Fichier | Contenu | Contrainte de forme |
| --- | --- | --- |
| `crate.png` | caisse ou malle métallique renforcée, portable | **carrée**, affichée en 70 × 70 |
| `flag-off.png` / `flag-on.png` | checkpoint : mât en acier, drapeau rouge au repos, puis déployé avec un éclat doré | haut et étroit (environ 2 × 3), comme le `checkpoint-*` de l'épisode 1 |
| `lever-off.png` / `lever-on.png` | levier sur socle, poignée baissée puis levée, voyant allumé | plus large que haut, comme `lever-*` de l'épisode 1 |
| `pressure-up.png` / `pressure-down.png` | plaque au sol, relevée puis enfoncée et éclairée | très plate (environ 5 × 2) |
| `door-closed.png` / `door-open.png` | porte blindée de sécurité | haute et étroite, affichée en environ 115 × 200 |
| `gate-lowered.png` / `gate-raised.png` | grille de sécurité baissée puis levée | haute et étroite |
| `portal.png` | sortie de zone : trappe ou ascenseur lumineux | à peu près carrée, affichée en environ 220 × 220 |

### 4.3 Objets d'ambiance (priorité 2)

Dossier `levels/02-heist/props/`, mêmes règles que les objets de gameplay :

- `laser-off.png` / `laser-on.png` : émetteur de laser ;
- `camera-normal.png` / `camera-alert.png` : caméra de surveillance ;
- `panel-off.png` / `panel-on.png` : boîtier électrique ou terminal ;
- `vent-closed.png` / `vent-open.png` : grille d'aération ;
- `loot-bag.png`, `cash.png`, `gold-bar.png` : sac de butin, liasse, lingot.

### 4.4 Terrain (priorité 2)

Dossier `levels/02-heist/terrain/` :

- `ladder.png` : échelle de service en acier, 100 × 256. **Barreaux réguliers et identiques sur toute la hauteur**, car elle est étirée verticalement.
- `bridge-small.png`, `bridge-medium.png`, `bridge-long.png` : passerelles métalliques sur lesquelles on marche. Largeurs relatives d'environ 1 / 1,5 / 3,5. **Plancher plat et bien visible.**
- `desk.png`, `cash-pallet.png`, `gold-pile.png` : bureau de banque, palette de billets, tas de lingots.

### 4.5 Ennemis (priorité 3)

Dossier `levels/02-heist/enemies/`. Ils sont actuellement en une seule pose chacun :

- vigile (`guard`) ;
- chien (`dog`) ;
- drone (`drone`).

Format : 256 × 256, tourné vers la droite, pieds sur y = 220. Poses :

- `guard-idle`, `guard-walk`, `guard-attack`, `guard-hit`, `guard-knocked-out` ;
- `dog-idle`, `dog-run`, `dog-bark`, `dog-knocked-out` ;
- `drone-idle`, `drone-alert`.

Pour animer, on peut fournir plusieurs images par pose : `guard-walk/00.png…` (4 images de marche suffisent). Le pipeline sera alors adapté.

### 4.6 Fonds (facultatif)

Les six fonds actuels de l'épisode 2 sont dans `ep02/backgrounds/` du ZIP. Ils peuvent être refaits au même format :

- **1774 × 887 px**, JPEG ou PNG opaque ;
- peu contrastés, sans sol au premier plan, car le jeu dessine le sol par-dessus ;
- les noms à garder sont ceux des fichiers actuels (`02-01-entree`, `02-02-hall`, …).

---

## 5. Épisode 1 : refaire les quatre héros (décidé)

Le lot de l'épisode 2 est complet et réussi : **il devient la référence des héros pour toute la série**. Les quatre héros de l'épisode 1 sont refaits dans ce style pour que les visages soient les mêmes d'un épisode à l'autre. Seule la tenue change.

**Ce qui ne change pas** : les objets, le terrain, les ennemis et les fonds de l'épisode 1. On n'y touche pas.

### 5.1 Les héros en tenue d'hiver

Mêmes personnes que dans l'épisode 2 : **mêmes visages, coiffures, couleurs de peau et de cheveux, proportions et trait**. On enlève seulement la combinaison rouge, le masque et le bandeau, et on met la tenue de Winter is Coming :

| Héros | Tenue d'hiver (reprendre l'épisode 1 actuel) |
|---|---|
| **Aya** | Pourpoint de cuir brun, col et manchettes de fourrure claire, cape bordeaux, épée courte à la main, bottes fourrées. |
| **Naïl** | Pourpoint de cuir sombre, grand col de fourrure, cape gris-bleu foncé, épée dans le dos, bottes fourrées. |
| **Anna** (ex-Léa) | Capuche verte bordée de fourrure, tresse rousse sur l'épaule, cape verte, arc et carquois dans le dos. |
| **Tom** | Pourpoint de cuir, gros col et manchettes de fourrure, cape brune, marteau de guerre dans le dos, bottes fourrées. |

Dans les animations, l'arme reste **dans le dos ou à la ceinture** (sauf l'épée d'Aya, tenue basse) : les mains doivent rester libres pour porter une caisse, tirer un levier et grimper.

### 5.2 Animations à produire, par héros

Exactement le même découpage que l'épisode 2 : **41 images par héros**, 164 au total.

| Dossier | Images | Pose |
|---|---|---|
| `idle` | 3 | debout, respiration |
| `walk` | 4 | marche |
| `run` | 5 | course |
| `jump` | 5 | impulsion → montée |
| `fall` | 4 | chute, bras écartés |
| `lever` | 3 | tire un levier vers le bas |
| `carry` | 4 | marche en portant une caisse **à deux mains devant lui** |
| `down` | 4 | tombe et reste à terre (attend d'être réanimé) |
| `cheer` | 5 | victoire, bras levés |
| `climb` | 4 | grimpe à une échelle, **vu de dos** |

### 5.3 Règles de format (identiques à l'épisode 2)

- **256 × 256 px**, PNG, **fond transparent**.
- Personnage **tourné vers la droite** (sauf `climb`, de dos).
- **Pieds sur la même ligne dans toutes les images** : à 220 px du haut, comme dans l'épisode 2. Tête vers 60 px du haut.
- **Même taille de personnage que l'épisode 2** : poser une image de l'épisode 2 à côté pour comparer.
- **Rien d'autre dans l'image** : pas de texte ni d'étiquette (par exemple « cheer (5) »), pas d'ombre au sol, pas de bout de l'image voisine.

### 5.4 Portraits en pied (pour les deux épisodes)

Les écrans « Qui joue ? », le salon et la page d'accueil montrent les héros **en pied**. Pour l'instant, ceux de Bella Ciao sont agrandis depuis la pose du jeu et sont un peu flous. Il faut donc produire **8 portraits** :

- 4 héros en tenue d'hiver (`ep01`) ;
- 4 héros en tenue de casse (`ep02`), qui remplacent les bustes sur carreau blanc.

Pour chaque portrait :

- **en pied**, de la tête aux bottes, pose de trois-quarts, tourné vers la droite ;
- **au moins 540 × 720 px** (portrait 3:4), personnage sur toute la hauteur ;
- **fond transparent**, sans cadre ni carreau ;
- le visage doit être bien lisible : le jeu en tire aussi une petite bulle ronde pour le HUD.

### 5.5 Méthode conseillée

1. Commencer par **un seul héros** (Aya) : `idle` + `run` + portrait. Me les envoyer : je vérifie en jeu, à côté de l'épisode 2.
2. Si c'est bon, faire les 41 images d'Aya, puis les trois autres héros.
3. Joindre à chaque demande :
   - l'image **de l'épisode 2** de la même pose (pour le visage, le corps et le cadrage) ;
   - l'image **de l'épisode 1 actuel** (pour la tenue).

Consigne type :

> Même personnage, même visage, même coiffure, mêmes proportions et même style de dessin que la première image jointe (épisode 2). Remplace uniquement la tenue par celle de la deuxième image (épisode 1) : [description de la tenue au § 5.1]. Pose : **[pose]**. Vue de côté, tourné vers la droite. Image 256 × 256, fond transparent, pieds à 220 px du haut, rien d'autre dans l'image.

---

## 6. Modèle de consigne pour le générateur

> Illustration de jeu vidéo de plateforme 2D, style dessin animé identique à l'image de référence jointe (même trait de contour sombre, même ombrage doux, même palette saturée). Sujet : **[objet / héros + pose]**. Vue de côté, tourné vers la droite. Objet seul, centré, posé sur le bas de l'image, **fond transparent** (sinon fond uni #00FF00). Pas d'ombre au sol, pas de texte, pas de décor. Ambiance casse de banque : acier, rouge vif, accents dorés, pas de neige. Format **[256 × 256 / carré / haut et étroit…]**.

Pour les héros, joindre à chaque fois :

- la fiche du personnage validée ;
- l'image de l'épisode 1 de la même pose.

## 7. Livraison

Renvoyer les images en respectant l'arborescence ci-dessous. Elles seront :

- détourées si besoin ;
- mises à l'échelle par le pipeline du jeu (`npm run assets`) ;
- vérifiées en jeu.

```
characters/<héros>/ep01/<animation>/NN.png    (héros de l'épisode 1 refaits, § 5)
characters/<héros>/ep01/portrait.png           (portrait en pied, § 5.4)
characters/<héros>/ep02/<animation>/NN.png
characters/<héros>/ep02/portrait.png           (portrait en pied, § 5.4)
levels/02-heist/props/<nom>.png
levels/02-heist/terrain/<nom>.png
levels/02-heist/enemies/<nom>.png
levels/02-heist/backgrounds/<nom>.png
characters/<héros>/ep03/<animation>/NN.png    (détenus, § 8.1)
characters/<héros>/ep03/portrait.png
levels/03-escape/props|terrain|enemies|backgrounds/<nom>.png
```

---

## 8. Épisode 3 « The Escape »

Liste complète et consignes : [IMAGES_EP03.md](IMAGES_EP03.md).
