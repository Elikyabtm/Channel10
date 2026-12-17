# CHANNEL 10 : prompts des images de présentation

> **Déjà livrées (intégrées au site) :** épisodes 01 et 02, les quatre images chacun. Sources dans `art/source/ui/`, préparées par `python3 tools/prepare_ui_art.py` (JPEG redimensionnés, logos détourés en WebP), inscrites dans `UI_ART` (`apps/web/src/lib/catalog.ts`). Le logo remplace le titre texte de l'accueil, de la fiche épisode et du bas des affiches (sauf l'affiche de Bella Ciao, qui le contient déjà).

Prompts prêts à copier-coller dans le générateur d'images, pour les images du site (accueil, rangées d'épisodes, fiche d'épisode). Chaque prompt est complet : on peut l'envoyer seul.

**À chaque demande, joindre les images de référence des héros** : les portraits et une pose de `art/source/characters/<héros>/ep02/`. Ce sont les visages officiels.

**Fichiers attendus par épisode** (NN = 01 à 10), à m'envoyer ; je les place dans `apps/web/public/assets/ui/` et je les branche sur le site :

- `epNN-banniere.png` : 2560 × 1100 ;
- `epNN-vignette.png` : 1280 × 720 ;
- `epNN-affiche.png` : 800 × 1200 ;
- `epNN-titre.png` : 1400 × 400, fond transparent.

Si le générateur ne sort pas la taille exacte, choisir le format le plus proche (21:9, 16:9 ou 2:3) : le site recadre.

**Priorité** : épisodes 01 et 02, puis les autres dans l'ordre.

---

## Épisode 01 — Winter is Coming

### `ep01-banniere.png`

```text
Illustration de jeu vidéo, cartoon 2D peint, contours sombres épais et propres, couleurs riches, éclairage doux et cinématographique, profondeur atmosphérique (brume, rayons de lumière). Personnages en style chibi (grosse tête, petit corps), expressifs, mêmes visages que les images de référence jointes. Ambiance d'aventure fun, jamais gore. Les 4 héros, toujours les mêmes : Aya (fille, peau mate, longs cheveux bruns bouclés en queue de cheval haute, boucles d'oreilles dorées) ; Naïl (garçon, peau brune, cheveux noirs bouclés attachés en petit chignon, courte barbe, boucle d'oreille dorée) ; Anna (fille, peau claire et taches de rousseur, longs cheveux roux ondulés avec une grosse tresse sur l'épaule) ; Tom (garçon costaud, cheveux blonds en bataille, barbe courte, petite cicatrice en X sur la joue). Ici, ils portent : tenues d'hiver médiévales : pourpoints de cuir, cols et manchettes de fourrure, capes (Aya bordeaux avec une épée courte, Naïl gris-bleu avec une épée dans le dos, Anna verte avec un arc, Tom brune avec un marteau de guerre). Scène : un royaume médiéval enneigé au crépuscule : un immense mur de glace bleutée au loin, des torches qui crépitent, des flocons, des loups de glace aux yeux lumineux qui surgissent de la forêt de sapins. Les héros courent sur un pont de pierre givré, torche à la main. Palette : bleu glacier, blanc, touches orange chaud des torches. Cadrage : Les 4 héros en action dans la moitié droite de l'image. Le tiers gauche reste plus calme et plus sombre (dégradé vers le noir sur le bord gauche et en bas), sans élément important : le titre et les boutons du site s'y afficheront. Format 2560 × 1100 (bannière très large). Aucun texte, aucun logo, aucun personnage, acteur, costume emblématique ou symbole d'une série existante : on s'inspire d'une ambiance, on ne copie rien.
```

### `ep01-vignette.png`

```text
Illustration de jeu vidéo, cartoon 2D peint, contours sombres épais et propres, couleurs riches, éclairage doux et cinématographique, profondeur atmosphérique (brume, rayons de lumière). Personnages en style chibi (grosse tête, petit corps), expressifs, mêmes visages que les images de référence jointes. Ambiance d'aventure fun, jamais gore. Les 4 héros, toujours les mêmes : Aya (fille, peau mate, longs cheveux bruns bouclés en queue de cheval haute, boucles d'oreilles dorées) ; Naïl (garçon, peau brune, cheveux noirs bouclés attachés en petit chignon, courte barbe, boucle d'oreille dorée) ; Anna (fille, peau claire et taches de rousseur, longs cheveux roux ondulés avec une grosse tresse sur l'épaule) ; Tom (garçon costaud, cheveux blonds en bataille, barbe courte, petite cicatrice en X sur la joue). Ici, ils portent : tenues d'hiver médiévales : pourpoints de cuir, cols et manchettes de fourrure, capes (Aya bordeaux avec une épée courte, Naïl gris-bleu avec une épée dans le dos, Anna verte avec un arc, Tom brune avec un marteau de guerre). Scène : un royaume médiéval enneigé au crépuscule : un immense mur de glace bleutée au loin, des torches qui crépitent, des flocons, des loups de glace aux yeux lumineux qui surgissent de la forêt de sapins. Les héros courent sur un pont de pierre givré, torche à la main. Palette : bleu glacier, blanc, touches orange chaud des torches. Cadrage : Même ambiance, cadrage plus serré pour une petite carte : les 4 héros bien lisibles au centre, décor reconnaissable derrière eux, bas de l'image un peu plus sombre. Format 1280 × 720 (16:9). Aucun texte, aucun logo, aucun personnage, acteur, costume emblématique ou symbole d'une série existante : on s'inspire d'une ambiance, on ne copie rien.
```

### `ep01-affiche.png`

```text
Illustration de jeu vidéo, cartoon 2D peint, contours sombres épais et propres, couleurs riches, éclairage doux et cinématographique, profondeur atmosphérique (brume, rayons de lumière). Personnages en style chibi (grosse tête, petit corps), expressifs, mêmes visages que les images de référence jointes. Ambiance d'aventure fun, jamais gore. Les 4 héros, toujours les mêmes : Aya (fille, peau mate, longs cheveux bruns bouclés en queue de cheval haute, boucles d'oreilles dorées) ; Naïl (garçon, peau brune, cheveux noirs bouclés attachés en petit chignon, courte barbe, boucle d'oreille dorée) ; Anna (fille, peau claire et taches de rousseur, longs cheveux roux ondulés avec une grosse tresse sur l'épaule) ; Tom (garçon costaud, cheveux blonds en bataille, barbe courte, petite cicatrice en X sur la joue). Ici, ils portent : tenues d'hiver médiévales : pourpoints de cuir, cols et manchettes de fourrure, capes (Aya bordeaux avec une épée courte, Naïl gris-bleu avec une épée dans le dos, Anna verte avec un arc, Tom brune avec un marteau de guerre). Scène : un royaume médiéval enneigé au crépuscule : un immense mur de glace bleutée au loin, des torches qui crépitent, des flocons, des loups de glace aux yeux lumineux qui surgissent de la forêt de sapins. Les héros courent sur un pont de pierre givré, torche à la main. Palette : bleu glacier, blanc, touches orange chaud des torches. Cadrage : Affiche de série : les 4 héros au centre, en pied ou à mi-corps, en pose héroïque, l'élément le plus marquant du décor au-dessus d'eux. Haut de l'image un peu dégagé. Format 800 × 1200 (affiche verticale 2:3). Aucun texte, aucun logo, aucun personnage, acteur, costume emblématique ou symbole d'une série existante : on s'inspire d'une ambiance, on ne copie rien.
```

### `ep01-titre.png`

```text
Lettrage du titre « Winter is Coming » pour un jeu vidéo cartoon : lettres épaisses et arrondies, contour sombre, léger relief, couleurs inspirées de la palette bleu glacier, blanc, touches orange chaud des torches, un petit détail décoratif lié au thème de l'épisode intégré aux lettres. Uniquement le texte « Winter is Coming », bien orthographié, centré, sur fond transparent. Format 1400 × 400. Aucun logo ni typographie d'une série existante.
```

---

## Épisode 02 — Bella Ciao

### `ep02-banniere.png`

```text
Illustration de jeu vidéo, cartoon 2D peint, contours sombres épais et propres, couleurs riches, éclairage doux et cinématographique, profondeur atmosphérique (brume, rayons de lumière). Personnages en style chibi (grosse tête, petit corps), expressifs, mêmes visages que les images de référence jointes. Ambiance d'aventure fun, jamais gore. Les 4 héros, toujours les mêmes : Aya (fille, peau mate, longs cheveux bruns bouclés en queue de cheval haute, boucles d'oreilles dorées) ; Naïl (garçon, peau brune, cheveux noirs bouclés attachés en petit chignon, courte barbe, boucle d'oreille dorée) ; Anna (fille, peau claire et taches de rousseur, longs cheveux roux ondulés avec une grosse tresse sur l'épaule) ; Tom (garçon costaud, cheveux blonds en bataille, barbe courte, petite cicatrice en X sur la joue). Ici, ils portent : combinaisons rouges de cambrioleurs avec capuche, masques blancs souriants stylisés relevés sur le front (dessin original, sans moustache). Scène : le casse d'une imprimerie de billets : un coffre-fort géant entrouvert, des faisceaux laser rouges, des liasses de billets qui volent, des lingots d'or. Aya pirate un terminal, Naïl esquive un laser, Anna porte un sac de billets, Tom pousse la porte du coffre. Palette : rouge vif, acier, or, lumières de sécurité. Cadrage : Les 4 héros en action dans la moitié droite de l'image. Le tiers gauche reste plus calme et plus sombre (dégradé vers le noir sur le bord gauche et en bas), sans élément important : le titre et les boutons du site s'y afficheront. Format 2560 × 1100 (bannière très large). Aucun texte, aucun logo, aucun personnage, acteur, costume emblématique ou symbole d'une série existante : on s'inspire d'une ambiance, on ne copie rien.
```

### `ep02-vignette.png`

```text
Illustration de jeu vidéo, cartoon 2D peint, contours sombres épais et propres, couleurs riches, éclairage doux et cinématographique, profondeur atmosphérique (brume, rayons de lumière). Personnages en style chibi (grosse tête, petit corps), expressifs, mêmes visages que les images de référence jointes. Ambiance d'aventure fun, jamais gore. Les 4 héros, toujours les mêmes : Aya (fille, peau mate, longs cheveux bruns bouclés en queue de cheval haute, boucles d'oreilles dorées) ; Naïl (garçon, peau brune, cheveux noirs bouclés attachés en petit chignon, courte barbe, boucle d'oreille dorée) ; Anna (fille, peau claire et taches de rousseur, longs cheveux roux ondulés avec une grosse tresse sur l'épaule) ; Tom (garçon costaud, cheveux blonds en bataille, barbe courte, petite cicatrice en X sur la joue). Ici, ils portent : combinaisons rouges de cambrioleurs avec capuche, masques blancs souriants stylisés relevés sur le front (dessin original, sans moustache). Scène : le casse d'une imprimerie de billets : un coffre-fort géant entrouvert, des faisceaux laser rouges, des liasses de billets qui volent, des lingots d'or. Aya pirate un terminal, Naïl esquive un laser, Anna porte un sac de billets, Tom pousse la porte du coffre. Palette : rouge vif, acier, or, lumières de sécurité. Cadrage : Même ambiance, cadrage plus serré pour une petite carte : les 4 héros bien lisibles au centre, décor reconnaissable derrière eux, bas de l'image un peu plus sombre. Format 1280 × 720 (16:9). Aucun texte, aucun logo, aucun personnage, acteur, costume emblématique ou symbole d'une série existante : on s'inspire d'une ambiance, on ne copie rien.
```

### `ep02-affiche.png`

```text
Illustration de jeu vidéo, cartoon 2D peint, contours sombres épais et propres, couleurs riches, éclairage doux et cinématographique, profondeur atmosphérique (brume, rayons de lumière). Personnages en style chibi (grosse tête, petit corps), expressifs, mêmes visages que les images de référence jointes. Ambiance d'aventure fun, jamais gore. Les 4 héros, toujours les mêmes : Aya (fille, peau mate, longs cheveux bruns bouclés en queue de cheval haute, boucles d'oreilles dorées) ; Naïl (garçon, peau brune, cheveux noirs bouclés attachés en petit chignon, courte barbe, boucle d'oreille dorée) ; Anna (fille, peau claire et taches de rousseur, longs cheveux roux ondulés avec une grosse tresse sur l'épaule) ; Tom (garçon costaud, cheveux blonds en bataille, barbe courte, petite cicatrice en X sur la joue). Ici, ils portent : combinaisons rouges de cambrioleurs avec capuche, masques blancs souriants stylisés relevés sur le front (dessin original, sans moustache). Scène : le casse d'une imprimerie de billets : un coffre-fort géant entrouvert, des faisceaux laser rouges, des liasses de billets qui volent, des lingots d'or. Aya pirate un terminal, Naïl esquive un laser, Anna porte un sac de billets, Tom pousse la porte du coffre. Palette : rouge vif, acier, or, lumières de sécurité. Cadrage : Affiche de série : les 4 héros au centre, en pied ou à mi-corps, en pose héroïque, l'élément le plus marquant du décor au-dessus d'eux. Haut de l'image un peu dégagé. Format 800 × 1200 (affiche verticale 2:3). Aucun texte, aucun logo, aucun personnage, acteur, costume emblématique ou symbole d'une série existante : on s'inspire d'une ambiance, on ne copie rien.
```

### `ep02-titre.png`

```text
Lettrage du titre « Bella Ciao » pour un jeu vidéo cartoon : lettres épaisses et arrondies, contour sombre, léger relief, couleurs inspirées de la palette rouge vif, acier, or, lumières de sécurité, un petit détail décoratif lié au thème de l'épisode intégré aux lettres. Uniquement le texte « Bella Ciao », bien orthographié, centré, sur fond transparent. Format 1400 × 400. Aucun logo ni typographie d'une série existante.
```

---

## Épisode 03 — The Escape

### `ep03-banniere.png`

```text
Illustration de jeu vidéo, cartoon 2D peint, contours sombres épais et propres, couleurs riches, éclairage doux et cinématographique, profondeur atmosphérique (brume, rayons de lumière). Personnages en style chibi (grosse tête, petit corps), expressifs, mêmes visages que les images de référence jointes. Ambiance d'aventure fun, jamais gore. Les 4 héros, toujours les mêmes : Aya (fille, peau mate, longs cheveux bruns bouclés en queue de cheval haute, boucles d'oreilles dorées) ; Naïl (garçon, peau brune, cheveux noirs bouclés attachés en petit chignon, courte barbe, boucle d'oreille dorée) ; Anna (fille, peau claire et taches de rousseur, longs cheveux roux ondulés avec une grosse tresse sur l'épaule) ; Tom (garçon costaud, cheveux blonds en bataille, barbe courte, petite cicatrice en X sur la joue). Ici, ils portent : uniformes de détenus orange un peu trop grands, manches retroussées, bandana. Scène : l'évasion d'une prison de nuit : un tunnel de terre étayé de planches débouche dans une chapelle aux vitraux colorés, des crochets pendent du plafond, de l'eau d'égout au premier plan. Les héros s'enfuient en file indienne, reliés les uns aux autres par une longue chaîne attachée à leurs chevilles (chaîne de forçats), l'un d'eux tient une grosse pince coupe-boulons, un autre porte un boulet en fonte dans les bras. Palette : bleu nuit, jaune des projecteurs, orange des uniformes. Cadrage : Les 4 héros en action dans la moitié droite de l'image. Le tiers gauche reste plus calme et plus sombre (dégradé vers le noir sur le bord gauche et en bas), sans élément important : le titre et les boutons du site s'y afficheront. Format 2560 × 1100 (bannière très large). Aucun texte, aucun logo, aucun personnage, acteur, costume emblématique ou symbole d'une série existante : on s'inspire d'une ambiance, on ne copie rien.
```

### `ep03-vignette.png`

```text
Illustration de jeu vidéo, cartoon 2D peint, contours sombres épais et propres, couleurs riches, éclairage doux et cinématographique, profondeur atmosphérique (brume, rayons de lumière). Personnages en style chibi (grosse tête, petit corps), expressifs, mêmes visages que les images de référence jointes. Ambiance d'aventure fun, jamais gore. Les 4 héros, toujours les mêmes : Aya (fille, peau mate, longs cheveux bruns bouclés en queue de cheval haute, boucles d'oreilles dorées) ; Naïl (garçon, peau brune, cheveux noirs bouclés attachés en petit chignon, courte barbe, boucle d'oreille dorée) ; Anna (fille, peau claire et taches de rousseur, longs cheveux roux ondulés avec une grosse tresse sur l'épaule) ; Tom (garçon costaud, cheveux blonds en bataille, barbe courte, petite cicatrice en X sur la joue). Ici, ils portent : uniformes de détenus orange un peu trop grands, manches retroussées, bandana. Scène : l'évasion d'une prison de nuit : un tunnel de terre étayé de planches débouche dans une chapelle aux vitraux colorés, des crochets pendent du plafond, de l'eau d'égout au premier plan. Les héros s'enfuient en file indienne, reliés les uns aux autres par une longue chaîne attachée à leurs chevilles (chaîne de forçats), l'un d'eux tient une grosse pince coupe-boulons, un autre porte un boulet en fonte dans les bras. Palette : bleu nuit, jaune des projecteurs, orange des uniformes. Cadrage : Même ambiance, cadrage plus serré pour une petite carte : les 4 héros bien lisibles au centre, décor reconnaissable derrière eux, bas de l'image un peu plus sombre. Format 1280 × 720 (16:9). Aucun texte, aucun logo, aucun personnage, acteur, costume emblématique ou symbole d'une série existante : on s'inspire d'une ambiance, on ne copie rien.
```

### `ep03-affiche.png`

```text
Illustration de jeu vidéo, cartoon 2D peint, contours sombres épais et propres, couleurs riches, éclairage doux et cinématographique, profondeur atmosphérique (brume, rayons de lumière). Personnages en style chibi (grosse tête, petit corps), expressifs, mêmes visages que les images de référence jointes. Ambiance d'aventure fun, jamais gore. Les 4 héros, toujours les mêmes : Aya (fille, peau mate, longs cheveux bruns bouclés en queue de cheval haute, boucles d'oreilles dorées) ; Naïl (garçon, peau brune, cheveux noirs bouclés attachés en petit chignon, courte barbe, boucle d'oreille dorée) ; Anna (fille, peau claire et taches de rousseur, longs cheveux roux ondulés avec une grosse tresse sur l'épaule) ; Tom (garçon costaud, cheveux blonds en bataille, barbe courte, petite cicatrice en X sur la joue). Ici, ils portent : uniformes de détenus orange un peu trop grands, manches retroussées, bandana. Scène : l'évasion d'une prison de nuit : un tunnel de terre étayé de planches débouche dans une chapelle aux vitraux colorés, des crochets pendent du plafond, de l'eau d'égout au premier plan. Les héros s'enfuient en file indienne, reliés les uns aux autres par une longue chaîne attachée à leurs chevilles (chaîne de forçats), l'un d'eux tient une grosse pince coupe-boulons, un autre porte un boulet en fonte dans les bras. Palette : bleu nuit, jaune des projecteurs, orange des uniformes. Cadrage : Affiche de série : les 4 héros au centre, en pied ou à mi-corps, en pose héroïque, l'élément le plus marquant du décor au-dessus d'eux. Haut de l'image un peu dégagé. Format 800 × 1200 (affiche verticale 2:3). Aucun texte, aucun logo, aucun personnage, acteur, costume emblématique ou symbole d'une série existante : on s'inspire d'une ambiance, on ne copie rien.
```

### `ep03-titre.png`

```text
Lettrage du titre « The Escape » pour un jeu vidéo cartoon : lettres épaisses et arrondies, contour sombre, léger relief, couleurs inspirées de la palette bleu nuit, jaune des projecteurs, orange des uniformes, un petit détail décoratif lié au thème de l'épisode intégré aux lettres (un maillon de chaîne brisé). Uniquement le texte « The Escape », bien orthographié, centré, sur fond transparent. Format 1400 × 400. Aucun logo ni typographie d'une série existante.
```

---

## Épisode 04 — The Other Side

### `ep04-banniere.png`

```text
Illustration de jeu vidéo, cartoon 2D peint, contours sombres épais et propres, couleurs riches, éclairage doux et cinématographique, profondeur atmosphérique (brume, rayons de lumière). Personnages en style chibi (grosse tête, petit corps), expressifs, mêmes visages que les images de référence jointes. Ambiance d'aventure fun, jamais gore. Les 4 héros, toujours les mêmes : Aya (fille, peau mate, longs cheveux bruns bouclés en queue de cheval haute, boucles d'oreilles dorées) ; Naïl (garçon, peau brune, cheveux noirs bouclés attachés en petit chignon, courte barbe, boucle d'oreille dorée) ; Anna (fille, peau claire et taches de rousseur, longs cheveux roux ondulés avec une grosse tresse sur l'épaule) ; Tom (garçon costaud, cheveux blonds en bataille, barbe courte, petite cicatrice en X sur la joue). Ici, ils portent : tenues de jeunes des années 80 : vestes en jean, sweats colorés, talkies-walkies, vélos. Scène : une petite ville des années 80 coupée en deux : en haut, une rue paisible avec guirlandes lumineuses et vélos ; en bas, son reflet inversé, sombre, envahi de lianes rouges et de particules flottantes. Les héros se tiennent au milieu, à la frontière entre les deux mondes. Palette : néons chauds en haut, rouge et bleu froid en bas. Cadrage : Les 4 héros en action dans la moitié droite de l'image. Le tiers gauche reste plus calme et plus sombre (dégradé vers le noir sur le bord gauche et en bas), sans élément important : le titre et les boutons du site s'y afficheront. Format 2560 × 1100 (bannière très large). Aucun texte, aucun logo, aucun personnage, acteur, costume emblématique ou symbole d'une série existante : on s'inspire d'une ambiance, on ne copie rien.
```

### `ep04-vignette.png`

```text
Illustration de jeu vidéo, cartoon 2D peint, contours sombres épais et propres, couleurs riches, éclairage doux et cinématographique, profondeur atmosphérique (brume, rayons de lumière). Personnages en style chibi (grosse tête, petit corps), expressifs, mêmes visages que les images de référence jointes. Ambiance d'aventure fun, jamais gore. Les 4 héros, toujours les mêmes : Aya (fille, peau mate, longs cheveux bruns bouclés en queue de cheval haute, boucles d'oreilles dorées) ; Naïl (garçon, peau brune, cheveux noirs bouclés attachés en petit chignon, courte barbe, boucle d'oreille dorée) ; Anna (fille, peau claire et taches de rousseur, longs cheveux roux ondulés avec une grosse tresse sur l'épaule) ; Tom (garçon costaud, cheveux blonds en bataille, barbe courte, petite cicatrice en X sur la joue). Ici, ils portent : tenues de jeunes des années 80 : vestes en jean, sweats colorés, talkies-walkies, vélos. Scène : une petite ville des années 80 coupée en deux : en haut, une rue paisible avec guirlandes lumineuses et vélos ; en bas, son reflet inversé, sombre, envahi de lianes rouges et de particules flottantes. Les héros se tiennent au milieu, à la frontière entre les deux mondes. Palette : néons chauds en haut, rouge et bleu froid en bas. Cadrage : Même ambiance, cadrage plus serré pour une petite carte : les 4 héros bien lisibles au centre, décor reconnaissable derrière eux, bas de l'image un peu plus sombre. Format 1280 × 720 (16:9). Aucun texte, aucun logo, aucun personnage, acteur, costume emblématique ou symbole d'une série existante : on s'inspire d'une ambiance, on ne copie rien.
```

### `ep04-affiche.png`

```text
Illustration de jeu vidéo, cartoon 2D peint, contours sombres épais et propres, couleurs riches, éclairage doux et cinématographique, profondeur atmosphérique (brume, rayons de lumière). Personnages en style chibi (grosse tête, petit corps), expressifs, mêmes visages que les images de référence jointes. Ambiance d'aventure fun, jamais gore. Les 4 héros, toujours les mêmes : Aya (fille, peau mate, longs cheveux bruns bouclés en queue de cheval haute, boucles d'oreilles dorées) ; Naïl (garçon, peau brune, cheveux noirs bouclés attachés en petit chignon, courte barbe, boucle d'oreille dorée) ; Anna (fille, peau claire et taches de rousseur, longs cheveux roux ondulés avec une grosse tresse sur l'épaule) ; Tom (garçon costaud, cheveux blonds en bataille, barbe courte, petite cicatrice en X sur la joue). Ici, ils portent : tenues de jeunes des années 80 : vestes en jean, sweats colorés, talkies-walkies, vélos. Scène : une petite ville des années 80 coupée en deux : en haut, une rue paisible avec guirlandes lumineuses et vélos ; en bas, son reflet inversé, sombre, envahi de lianes rouges et de particules flottantes. Les héros se tiennent au milieu, à la frontière entre les deux mondes. Palette : néons chauds en haut, rouge et bleu froid en bas. Cadrage : Affiche de série : les 4 héros au centre, en pied ou à mi-corps, en pose héroïque, l'élément le plus marquant du décor au-dessus d'eux. Haut de l'image un peu dégagé. Format 800 × 1200 (affiche verticale 2:3). Aucun texte, aucun logo, aucun personnage, acteur, costume emblématique ou symbole d'une série existante : on s'inspire d'une ambiance, on ne copie rien.
```

### `ep04-titre.png`

```text
Lettrage du titre « The Other Side » pour un jeu vidéo cartoon : lettres épaisses et arrondies, contour sombre, léger relief, couleurs inspirées de la palette néons chauds en haut, rouge et bleu froid en bas, un petit détail décoratif lié au thème de l'épisode intégré aux lettres. Uniquement le texte « The Other Side », bien orthographié, centré, sur fond transparent. Format 1400 × 400. Aucun logo ni typographie d'une série existante.
```

---

## Épisode 05 — Player 456

### `ep05-banniere.png`

```text
Illustration de jeu vidéo, cartoon 2D peint, contours sombres épais et propres, couleurs riches, éclairage doux et cinématographique, profondeur atmosphérique (brume, rayons de lumière). Personnages en style chibi (grosse tête, petit corps), expressifs, mêmes visages que les images de référence jointes. Ambiance d'aventure fun, jamais gore. Les 4 héros, toujours les mêmes : Aya (fille, peau mate, longs cheveux bruns bouclés en queue de cheval haute, boucles d'oreilles dorées) ; Naïl (garçon, peau brune, cheveux noirs bouclés attachés en petit chignon, courte barbe, boucle d'oreille dorée) ; Anna (fille, peau claire et taches de rousseur, longs cheveux roux ondulés avec une grosse tresse sur l'épaule) ; Tom (garçon costaud, cheveux blonds en bataille, barbe courte, petite cicatrice en X sur la joue). Ici, ils portent : survêtements de sport bleu ciel avec dossards numérotés (numéros inventés, pas de 456). Scène : une arène de jeux d'enfants géants et dangereux : décor pastel très coloré, escaliers en couleurs vives, un pont de dalles de verre suspendu au-dessus du vide, une immense poupée-robot originale qui se retourne au loin. Les héros sautent de dalle en dalle, figés en plein mouvement. Palette : pastels (rose, menthe, jaune), lumière vive, tension. Cadrage : Les 4 héros en action dans la moitié droite de l'image. Le tiers gauche reste plus calme et plus sombre (dégradé vers le noir sur le bord gauche et en bas), sans élément important : le titre et les boutons du site s'y afficheront. Format 2560 × 1100 (bannière très large). Aucun texte, aucun logo, aucun personnage, acteur, costume emblématique ou symbole d'une série existante : on s'inspire d'une ambiance, on ne copie rien.
```

### `ep05-vignette.png`

```text
Illustration de jeu vidéo, cartoon 2D peint, contours sombres épais et propres, couleurs riches, éclairage doux et cinématographique, profondeur atmosphérique (brume, rayons de lumière). Personnages en style chibi (grosse tête, petit corps), expressifs, mêmes visages que les images de référence jointes. Ambiance d'aventure fun, jamais gore. Les 4 héros, toujours les mêmes : Aya (fille, peau mate, longs cheveux bruns bouclés en queue de cheval haute, boucles d'oreilles dorées) ; Naïl (garçon, peau brune, cheveux noirs bouclés attachés en petit chignon, courte barbe, boucle d'oreille dorée) ; Anna (fille, peau claire et taches de rousseur, longs cheveux roux ondulés avec une grosse tresse sur l'épaule) ; Tom (garçon costaud, cheveux blonds en bataille, barbe courte, petite cicatrice en X sur la joue). Ici, ils portent : survêtements de sport bleu ciel avec dossards numérotés (numéros inventés, pas de 456). Scène : une arène de jeux d'enfants géants et dangereux : décor pastel très coloré, escaliers en couleurs vives, un pont de dalles de verre suspendu au-dessus du vide, une immense poupée-robot originale qui se retourne au loin. Les héros sautent de dalle en dalle, figés en plein mouvement. Palette : pastels (rose, menthe, jaune), lumière vive, tension. Cadrage : Même ambiance, cadrage plus serré pour une petite carte : les 4 héros bien lisibles au centre, décor reconnaissable derrière eux, bas de l'image un peu plus sombre. Format 1280 × 720 (16:9). Aucun texte, aucun logo, aucun personnage, acteur, costume emblématique ou symbole d'une série existante : on s'inspire d'une ambiance, on ne copie rien.
```

### `ep05-affiche.png`

```text
Illustration de jeu vidéo, cartoon 2D peint, contours sombres épais et propres, couleurs riches, éclairage doux et cinématographique, profondeur atmosphérique (brume, rayons de lumière). Personnages en style chibi (grosse tête, petit corps), expressifs, mêmes visages que les images de référence jointes. Ambiance d'aventure fun, jamais gore. Les 4 héros, toujours les mêmes : Aya (fille, peau mate, longs cheveux bruns bouclés en queue de cheval haute, boucles d'oreilles dorées) ; Naïl (garçon, peau brune, cheveux noirs bouclés attachés en petit chignon, courte barbe, boucle d'oreille dorée) ; Anna (fille, peau claire et taches de rousseur, longs cheveux roux ondulés avec une grosse tresse sur l'épaule) ; Tom (garçon costaud, cheveux blonds en bataille, barbe courte, petite cicatrice en X sur la joue). Ici, ils portent : survêtements de sport bleu ciel avec dossards numérotés (numéros inventés, pas de 456). Scène : une arène de jeux d'enfants géants et dangereux : décor pastel très coloré, escaliers en couleurs vives, un pont de dalles de verre suspendu au-dessus du vide, une immense poupée-robot originale qui se retourne au loin. Les héros sautent de dalle en dalle, figés en plein mouvement. Palette : pastels (rose, menthe, jaune), lumière vive, tension. Cadrage : Affiche de série : les 4 héros au centre, en pied ou à mi-corps, en pose héroïque, l'élément le plus marquant du décor au-dessus d'eux. Haut de l'image un peu dégagé. Format 800 × 1200 (affiche verticale 2:3). Aucun texte, aucun logo, aucun personnage, acteur, costume emblématique ou symbole d'une série existante : on s'inspire d'une ambiance, on ne copie rien.
```

### `ep05-titre.png`

```text
Lettrage du titre « Player 456 » pour un jeu vidéo cartoon : lettres épaisses et arrondies, contour sombre, léger relief, couleurs inspirées de la palette pastels (rose, menthe, jaune), lumière vive, tension, un petit détail décoratif lié au thème de l'épisode intégré aux lettres. Uniquement le texte « Player 456 », bien orthographié, centré, sur fond transparent. Format 1400 × 400. Aucun logo ni typographie d'une série existante.
```

---

## Épisode 06 — Don't Look Back

### `ep06-banniere.png`

```text
Illustration de jeu vidéo, cartoon 2D peint, contours sombres épais et propres, couleurs riches, éclairage doux et cinématographique, profondeur atmosphérique (brume, rayons de lumière). Personnages en style chibi (grosse tête, petit corps), expressifs, mêmes visages que les images de référence jointes. Ambiance d'aventure fun, jamais gore. Les 4 héros, toujours les mêmes : Aya (fille, peau mate, longs cheveux bruns bouclés en queue de cheval haute, boucles d'oreilles dorées) ; Naïl (garçon, peau brune, cheveux noirs bouclés attachés en petit chignon, courte barbe, boucle d'oreille dorée) ; Anna (fille, peau claire et taches de rousseur, longs cheveux roux ondulés avec une grosse tresse sur l'épaule) ; Tom (garçon costaud, cheveux blonds en bataille, barbe courte, petite cicatrice en X sur la joue). Ici, ils portent : tenues de survie : vestes usées, sacs à dos, bandages, lampes frontales. Scène : une ville abandonnée envahie de zombies cartoon (verts, maladroits, pas effrayants) : barricades de planches, voitures renversées, herbes folles. Les héros escortent un petit groupe de survivants vers un abri éclairé, Tom tient une barricade. Palette : vert-de-gris, ciel orangé, lumière chaude de l'abri. Cadrage : Les 4 héros en action dans la moitié droite de l'image. Le tiers gauche reste plus calme et plus sombre (dégradé vers le noir sur le bord gauche et en bas), sans élément important : le titre et les boutons du site s'y afficheront. Format 2560 × 1100 (bannière très large). Aucun texte, aucun logo, aucun personnage, acteur, costume emblématique ou symbole d'une série existante : on s'inspire d'une ambiance, on ne copie rien.
```

### `ep06-vignette.png`

```text
Illustration de jeu vidéo, cartoon 2D peint, contours sombres épais et propres, couleurs riches, éclairage doux et cinématographique, profondeur atmosphérique (brume, rayons de lumière). Personnages en style chibi (grosse tête, petit corps), expressifs, mêmes visages que les images de référence jointes. Ambiance d'aventure fun, jamais gore. Les 4 héros, toujours les mêmes : Aya (fille, peau mate, longs cheveux bruns bouclés en queue de cheval haute, boucles d'oreilles dorées) ; Naïl (garçon, peau brune, cheveux noirs bouclés attachés en petit chignon, courte barbe, boucle d'oreille dorée) ; Anna (fille, peau claire et taches de rousseur, longs cheveux roux ondulés avec une grosse tresse sur l'épaule) ; Tom (garçon costaud, cheveux blonds en bataille, barbe courte, petite cicatrice en X sur la joue). Ici, ils portent : tenues de survie : vestes usées, sacs à dos, bandages, lampes frontales. Scène : une ville abandonnée envahie de zombies cartoon (verts, maladroits, pas effrayants) : barricades de planches, voitures renversées, herbes folles. Les héros escortent un petit groupe de survivants vers un abri éclairé, Tom tient une barricade. Palette : vert-de-gris, ciel orangé, lumière chaude de l'abri. Cadrage : Même ambiance, cadrage plus serré pour une petite carte : les 4 héros bien lisibles au centre, décor reconnaissable derrière eux, bas de l'image un peu plus sombre. Format 1280 × 720 (16:9). Aucun texte, aucun logo, aucun personnage, acteur, costume emblématique ou symbole d'une série existante : on s'inspire d'une ambiance, on ne copie rien.
```

### `ep06-affiche.png`

```text
Illustration de jeu vidéo, cartoon 2D peint, contours sombres épais et propres, couleurs riches, éclairage doux et cinématographique, profondeur atmosphérique (brume, rayons de lumière). Personnages en style chibi (grosse tête, petit corps), expressifs, mêmes visages que les images de référence jointes. Ambiance d'aventure fun, jamais gore. Les 4 héros, toujours les mêmes : Aya (fille, peau mate, longs cheveux bruns bouclés en queue de cheval haute, boucles d'oreilles dorées) ; Naïl (garçon, peau brune, cheveux noirs bouclés attachés en petit chignon, courte barbe, boucle d'oreille dorée) ; Anna (fille, peau claire et taches de rousseur, longs cheveux roux ondulés avec une grosse tresse sur l'épaule) ; Tom (garçon costaud, cheveux blonds en bataille, barbe courte, petite cicatrice en X sur la joue). Ici, ils portent : tenues de survie : vestes usées, sacs à dos, bandages, lampes frontales. Scène : une ville abandonnée envahie de zombies cartoon (verts, maladroits, pas effrayants) : barricades de planches, voitures renversées, herbes folles. Les héros escortent un petit groupe de survivants vers un abri éclairé, Tom tient une barricade. Palette : vert-de-gris, ciel orangé, lumière chaude de l'abri. Cadrage : Affiche de série : les 4 héros au centre, en pied ou à mi-corps, en pose héroïque, l'élément le plus marquant du décor au-dessus d'eux. Haut de l'image un peu dégagé. Format 800 × 1200 (affiche verticale 2:3). Aucun texte, aucun logo, aucun personnage, acteur, costume emblématique ou symbole d'une série existante : on s'inspire d'une ambiance, on ne copie rien.
```

### `ep06-titre.png`

```text
Lettrage du titre « Don't Look Back » pour un jeu vidéo cartoon : lettres épaisses et arrondies, contour sombre, léger relief, couleurs inspirées de la palette vert-de-gris, ciel orangé, lumière chaude de l'abri, un petit détail décoratif lié au thème de l'épisode intégré aux lettres. Uniquement le texte « Don't Look Back », bien orthographié, centré, sur fond transparent. Format 1400 × 400. Aucun logo ni typographie d'une série existante.
```

---

## Épisode 07 — The Last Card

### `ep07-banniere.png`

```text
Illustration de jeu vidéo, cartoon 2D peint, contours sombres épais et propres, couleurs riches, éclairage doux et cinématographique, profondeur atmosphérique (brume, rayons de lumière). Personnages en style chibi (grosse tête, petit corps), expressifs, mêmes visages que les images de référence jointes. Ambiance d'aventure fun, jamais gore. Les 4 héros, toujours les mêmes : Aya (fille, peau mate, longs cheveux bruns bouclés en queue de cheval haute, boucles d'oreilles dorées) ; Naïl (garçon, peau brune, cheveux noirs bouclés attachés en petit chignon, courte barbe, boucle d'oreille dorée) ; Anna (fille, peau claire et taches de rousseur, longs cheveux roux ondulés avec une grosse tresse sur l'épaule) ; Tom (garçon costaud, cheveux blonds en bataille, barbe courte, petite cicatrice en X sur la joue). Ici, ils portent : tenues de ville modernes (sweat, veste, baskets), une montre-bracelet lumineuse au poignet. Scène : une ville déserte et silencieuse, des cartes à jouer géantes plantées dans le sol comme des monolithes, des énigmes lumineuses dans le ciel, un grand compte à rebours (sans chiffres lisibles) sur un écran. Les héros examinent une carte, chacun tient un indice. Palette : violet, cyan, néons sur fond sombre. Cadrage : Les 4 héros en action dans la moitié droite de l'image. Le tiers gauche reste plus calme et plus sombre (dégradé vers le noir sur le bord gauche et en bas), sans élément important : le titre et les boutons du site s'y afficheront. Format 2560 × 1100 (bannière très large). Aucun texte, aucun logo, aucun personnage, acteur, costume emblématique ou symbole d'une série existante : on s'inspire d'une ambiance, on ne copie rien.
```

### `ep07-vignette.png`

```text
Illustration de jeu vidéo, cartoon 2D peint, contours sombres épais et propres, couleurs riches, éclairage doux et cinématographique, profondeur atmosphérique (brume, rayons de lumière). Personnages en style chibi (grosse tête, petit corps), expressifs, mêmes visages que les images de référence jointes. Ambiance d'aventure fun, jamais gore. Les 4 héros, toujours les mêmes : Aya (fille, peau mate, longs cheveux bruns bouclés en queue de cheval haute, boucles d'oreilles dorées) ; Naïl (garçon, peau brune, cheveux noirs bouclés attachés en petit chignon, courte barbe, boucle d'oreille dorée) ; Anna (fille, peau claire et taches de rousseur, longs cheveux roux ondulés avec une grosse tresse sur l'épaule) ; Tom (garçon costaud, cheveux blonds en bataille, barbe courte, petite cicatrice en X sur la joue). Ici, ils portent : tenues de ville modernes (sweat, veste, baskets), une montre-bracelet lumineuse au poignet. Scène : une ville déserte et silencieuse, des cartes à jouer géantes plantées dans le sol comme des monolithes, des énigmes lumineuses dans le ciel, un grand compte à rebours (sans chiffres lisibles) sur un écran. Les héros examinent une carte, chacun tient un indice. Palette : violet, cyan, néons sur fond sombre. Cadrage : Même ambiance, cadrage plus serré pour une petite carte : les 4 héros bien lisibles au centre, décor reconnaissable derrière eux, bas de l'image un peu plus sombre. Format 1280 × 720 (16:9). Aucun texte, aucun logo, aucun personnage, acteur, costume emblématique ou symbole d'une série existante : on s'inspire d'une ambiance, on ne copie rien.
```

### `ep07-affiche.png`

```text
Illustration de jeu vidéo, cartoon 2D peint, contours sombres épais et propres, couleurs riches, éclairage doux et cinématographique, profondeur atmosphérique (brume, rayons de lumière). Personnages en style chibi (grosse tête, petit corps), expressifs, mêmes visages que les images de référence jointes. Ambiance d'aventure fun, jamais gore. Les 4 héros, toujours les mêmes : Aya (fille, peau mate, longs cheveux bruns bouclés en queue de cheval haute, boucles d'oreilles dorées) ; Naïl (garçon, peau brune, cheveux noirs bouclés attachés en petit chignon, courte barbe, boucle d'oreille dorée) ; Anna (fille, peau claire et taches de rousseur, longs cheveux roux ondulés avec une grosse tresse sur l'épaule) ; Tom (garçon costaud, cheveux blonds en bataille, barbe courte, petite cicatrice en X sur la joue). Ici, ils portent : tenues de ville modernes (sweat, veste, baskets), une montre-bracelet lumineuse au poignet. Scène : une ville déserte et silencieuse, des cartes à jouer géantes plantées dans le sol comme des monolithes, des énigmes lumineuses dans le ciel, un grand compte à rebours (sans chiffres lisibles) sur un écran. Les héros examinent une carte, chacun tient un indice. Palette : violet, cyan, néons sur fond sombre. Cadrage : Affiche de série : les 4 héros au centre, en pied ou à mi-corps, en pose héroïque, l'élément le plus marquant du décor au-dessus d'eux. Haut de l'image un peu dégagé. Format 800 × 1200 (affiche verticale 2:3). Aucun texte, aucun logo, aucun personnage, acteur, costume emblématique ou symbole d'une série existante : on s'inspire d'une ambiance, on ne copie rien.
```

### `ep07-titre.png`

```text
Lettrage du titre « The Last Card » pour un jeu vidéo cartoon : lettres épaisses et arrondies, contour sombre, léger relief, couleurs inspirées de la palette violet, cyan, néons sur fond sombre, un petit détail décoratif lié au thème de l'épisode intégré aux lettres. Uniquement le texte « The Last Card », bien orthographié, centré, sur fond transparent. Format 1400 × 400. Aucun logo ni typographie d'une série existante.
```

---

## Épisode 08 — Nevermore

### `ep08-banniere.png`

```text
Illustration de jeu vidéo, cartoon 2D peint, contours sombres épais et propres, couleurs riches, éclairage doux et cinématographique, profondeur atmosphérique (brume, rayons de lumière). Personnages en style chibi (grosse tête, petit corps), expressifs, mêmes visages que les images de référence jointes. Ambiance d'aventure fun, jamais gore. Les 4 héros, toujours les mêmes : Aya (fille, peau mate, longs cheveux bruns bouclés en queue de cheval haute, boucles d'oreilles dorées) ; Naïl (garçon, peau brune, cheveux noirs bouclés attachés en petit chignon, courte barbe, boucle d'oreille dorée) ; Anna (fille, peau claire et taches de rousseur, longs cheveux roux ondulés avec une grosse tresse sur l'épaule) ; Tom (garçon costaud, cheveux blonds en bataille, barbe courte, petite cicatrice en X sur la joue). Ici, ils portent : uniformes de pensionnat gothique bordeaux et noirs, cravates, cape courte. Scène : un pensionnat gothique au clair de lune : tours pointues, vitraux, corbeaux perchés partout, une bibliothèque dont un rayonnage pivote sur un passage secret. Les héros mènent l'enquête avec une loupe, une bougie et une vieille carte. Palette : bleu nuit, bordeaux, lueur dorée des bougies. Cadrage : Les 4 héros en action dans la moitié droite de l'image. Le tiers gauche reste plus calme et plus sombre (dégradé vers le noir sur le bord gauche et en bas), sans élément important : le titre et les boutons du site s'y afficheront. Format 2560 × 1100 (bannière très large). Aucun texte, aucun logo, aucun personnage, acteur, costume emblématique ou symbole d'une série existante : on s'inspire d'une ambiance, on ne copie rien.
```

### `ep08-vignette.png`

```text
Illustration de jeu vidéo, cartoon 2D peint, contours sombres épais et propres, couleurs riches, éclairage doux et cinématographique, profondeur atmosphérique (brume, rayons de lumière). Personnages en style chibi (grosse tête, petit corps), expressifs, mêmes visages que les images de référence jointes. Ambiance d'aventure fun, jamais gore. Les 4 héros, toujours les mêmes : Aya (fille, peau mate, longs cheveux bruns bouclés en queue de cheval haute, boucles d'oreilles dorées) ; Naïl (garçon, peau brune, cheveux noirs bouclés attachés en petit chignon, courte barbe, boucle d'oreille dorée) ; Anna (fille, peau claire et taches de rousseur, longs cheveux roux ondulés avec une grosse tresse sur l'épaule) ; Tom (garçon costaud, cheveux blonds en bataille, barbe courte, petite cicatrice en X sur la joue). Ici, ils portent : uniformes de pensionnat gothique bordeaux et noirs, cravates, cape courte. Scène : un pensionnat gothique au clair de lune : tours pointues, vitraux, corbeaux perchés partout, une bibliothèque dont un rayonnage pivote sur un passage secret. Les héros mènent l'enquête avec une loupe, une bougie et une vieille carte. Palette : bleu nuit, bordeaux, lueur dorée des bougies. Cadrage : Même ambiance, cadrage plus serré pour une petite carte : les 4 héros bien lisibles au centre, décor reconnaissable derrière eux, bas de l'image un peu plus sombre. Format 1280 × 720 (16:9). Aucun texte, aucun logo, aucun personnage, acteur, costume emblématique ou symbole d'une série existante : on s'inspire d'une ambiance, on ne copie rien.
```

### `ep08-affiche.png`

```text
Illustration de jeu vidéo, cartoon 2D peint, contours sombres épais et propres, couleurs riches, éclairage doux et cinématographique, profondeur atmosphérique (brume, rayons de lumière). Personnages en style chibi (grosse tête, petit corps), expressifs, mêmes visages que les images de référence jointes. Ambiance d'aventure fun, jamais gore. Les 4 héros, toujours les mêmes : Aya (fille, peau mate, longs cheveux bruns bouclés en queue de cheval haute, boucles d'oreilles dorées) ; Naïl (garçon, peau brune, cheveux noirs bouclés attachés en petit chignon, courte barbe, boucle d'oreille dorée) ; Anna (fille, peau claire et taches de rousseur, longs cheveux roux ondulés avec une grosse tresse sur l'épaule) ; Tom (garçon costaud, cheveux blonds en bataille, barbe courte, petite cicatrice en X sur la joue). Ici, ils portent : uniformes de pensionnat gothique bordeaux et noirs, cravates, cape courte. Scène : un pensionnat gothique au clair de lune : tours pointues, vitraux, corbeaux perchés partout, une bibliothèque dont un rayonnage pivote sur un passage secret. Les héros mènent l'enquête avec une loupe, une bougie et une vieille carte. Palette : bleu nuit, bordeaux, lueur dorée des bougies. Cadrage : Affiche de série : les 4 héros au centre, en pied ou à mi-corps, en pose héroïque, l'élément le plus marquant du décor au-dessus d'eux. Haut de l'image un peu dégagé. Format 800 × 1200 (affiche verticale 2:3). Aucun texte, aucun logo, aucun personnage, acteur, costume emblématique ou symbole d'une série existante : on s'inspire d'une ambiance, on ne copie rien.
```

### `ep08-titre.png`

```text
Lettrage du titre « Nevermore » pour un jeu vidéo cartoon : lettres épaisses et arrondies, contour sombre, léger relief, couleurs inspirées de la palette bleu nuit, bordeaux, lueur dorée des bougies, un petit détail décoratif lié au thème de l'épisode intégré aux lettres. Uniquement le texte « Nevermore », bien orthographié, centré, sur fond transparent. Format 1400 × 400. Aucun logo ni typographie d'une série existante.
```

---

## Épisode 09 — Blood Moon

### `ep09-banniere.png`

```text
Illustration de jeu vidéo, cartoon 2D peint, contours sombres épais et propres, couleurs riches, éclairage doux et cinématographique, profondeur atmosphérique (brume, rayons de lumière). Personnages en style chibi (grosse tête, petit corps), expressifs, mêmes visages que les images de référence jointes. Ambiance d'aventure fun, jamais gore. Les 4 héros, toujours les mêmes : Aya (fille, peau mate, longs cheveux bruns bouclés en queue de cheval haute, boucles d'oreilles dorées) ; Naïl (garçon, peau brune, cheveux noirs bouclés attachés en petit chignon, courte barbe, boucle d'oreille dorée) ; Anna (fille, peau claire et taches de rousseur, longs cheveux roux ondulés avec une grosse tresse sur l'épaule) ; Tom (garçon costaud, cheveux blonds en bataille, barbe courte, petite cicatrice en X sur la joue). Ici, ils portent : tenues de chasseurs de nuit : manteaux longs, lanternes, symboles protecteurs brodés. Scène : une petite ville et sa forêt sous une énorme lune rouge, un manoir sur la colline, des cercles de symboles magiques lumineux au sol, des silhouettes de vampires cartoon (élégants, pas effrayants) dans les arbres, et à l'horizon les premiers rayons du soleil. Les héros forment un cercle protecteur, lanternes levées. Palette : rouge profond, noir, or du soleil levant. Cadrage : Les 4 héros en action dans la moitié droite de l'image. Le tiers gauche reste plus calme et plus sombre (dégradé vers le noir sur le bord gauche et en bas), sans élément important : le titre et les boutons du site s'y afficheront. Format 2560 × 1100 (bannière très large). Aucun texte, aucun logo, aucun personnage, acteur, costume emblématique ou symbole d'une série existante : on s'inspire d'une ambiance, on ne copie rien.
```

### `ep09-vignette.png`

```text
Illustration de jeu vidéo, cartoon 2D peint, contours sombres épais et propres, couleurs riches, éclairage doux et cinématographique, profondeur atmosphérique (brume, rayons de lumière). Personnages en style chibi (grosse tête, petit corps), expressifs, mêmes visages que les images de référence jointes. Ambiance d'aventure fun, jamais gore. Les 4 héros, toujours les mêmes : Aya (fille, peau mate, longs cheveux bruns bouclés en queue de cheval haute, boucles d'oreilles dorées) ; Naïl (garçon, peau brune, cheveux noirs bouclés attachés en petit chignon, courte barbe, boucle d'oreille dorée) ; Anna (fille, peau claire et taches de rousseur, longs cheveux roux ondulés avec une grosse tresse sur l'épaule) ; Tom (garçon costaud, cheveux blonds en bataille, barbe courte, petite cicatrice en X sur la joue). Ici, ils portent : tenues de chasseurs de nuit : manteaux longs, lanternes, symboles protecteurs brodés. Scène : une petite ville et sa forêt sous une énorme lune rouge, un manoir sur la colline, des cercles de symboles magiques lumineux au sol, des silhouettes de vampires cartoon (élégants, pas effrayants) dans les arbres, et à l'horizon les premiers rayons du soleil. Les héros forment un cercle protecteur, lanternes levées. Palette : rouge profond, noir, or du soleil levant. Cadrage : Même ambiance, cadrage plus serré pour une petite carte : les 4 héros bien lisibles au centre, décor reconnaissable derrière eux, bas de l'image un peu plus sombre. Format 1280 × 720 (16:9). Aucun texte, aucun logo, aucun personnage, acteur, costume emblématique ou symbole d'une série existante : on s'inspire d'une ambiance, on ne copie rien.
```

### `ep09-affiche.png`

```text
Illustration de jeu vidéo, cartoon 2D peint, contours sombres épais et propres, couleurs riches, éclairage doux et cinématographique, profondeur atmosphérique (brume, rayons de lumière). Personnages en style chibi (grosse tête, petit corps), expressifs, mêmes visages que les images de référence jointes. Ambiance d'aventure fun, jamais gore. Les 4 héros, toujours les mêmes : Aya (fille, peau mate, longs cheveux bruns bouclés en queue de cheval haute, boucles d'oreilles dorées) ; Naïl (garçon, peau brune, cheveux noirs bouclés attachés en petit chignon, courte barbe, boucle d'oreille dorée) ; Anna (fille, peau claire et taches de rousseur, longs cheveux roux ondulés avec une grosse tresse sur l'épaule) ; Tom (garçon costaud, cheveux blonds en bataille, barbe courte, petite cicatrice en X sur la joue). Ici, ils portent : tenues de chasseurs de nuit : manteaux longs, lanternes, symboles protecteurs brodés. Scène : une petite ville et sa forêt sous une énorme lune rouge, un manoir sur la colline, des cercles de symboles magiques lumineux au sol, des silhouettes de vampires cartoon (élégants, pas effrayants) dans les arbres, et à l'horizon les premiers rayons du soleil. Les héros forment un cercle protecteur, lanternes levées. Palette : rouge profond, noir, or du soleil levant. Cadrage : Affiche de série : les 4 héros au centre, en pied ou à mi-corps, en pose héroïque, l'élément le plus marquant du décor au-dessus d'eux. Haut de l'image un peu dégagé. Format 800 × 1200 (affiche verticale 2:3). Aucun texte, aucun logo, aucun personnage, acteur, costume emblématique ou symbole d'une série existante : on s'inspire d'une ambiance, on ne copie rien.
```

### `ep09-titre.png`

```text
Lettrage du titre « Blood Moon » pour un jeu vidéo cartoon : lettres épaisses et arrondies, contour sombre, léger relief, couleurs inspirées de la palette rouge profond, noir, or du soleil levant, un petit détail décoratif lié au thème de l'épisode intégré aux lettres. Uniquement le texte « Blood Moon », bien orthographié, centré, sur fond transparent. Format 1400 × 400. Aucun logo ni typographie d'une série existante.
```

---

## Épisode 10 — The Last Hope

### `ep10-banniere.png`

```text
Illustration de jeu vidéo, cartoon 2D peint, contours sombres épais et propres, couleurs riches, éclairage doux et cinématographique, profondeur atmosphérique (brume, rayons de lumière). Personnages en style chibi (grosse tête, petit corps), expressifs, mêmes visages que les images de référence jointes. Ambiance d'aventure fun, jamais gore. Les 4 héros, toujours les mêmes : Aya (fille, peau mate, longs cheveux bruns bouclés en queue de cheval haute, boucles d'oreilles dorées) ; Naïl (garçon, peau brune, cheveux noirs bouclés attachés en petit chignon, courte barbe, boucle d'oreille dorée) ; Anna (fille, peau claire et taches de rousseur, longs cheveux roux ondulés avec une grosse tresse sur l'épaule) ; Tom (garçon costaud, cheveux blonds en bataille, barbe courte, petite cicatrice en X sur la joue). Ici, ils portent : combinaisons de survie futuristes usées, masques respiratoires rabattus autour du cou, compteurs de radiations au poignet. Scène : une Terre dévastée : forêt aux plantes fluorescentes, ruines, un bunker ouvert, et au loin une fusée qui décolle dans une colonne de lumière. Les héros courent vers la fusée en portant des caisses de ressources. Palette : vert radioactif, orange du ciel, blanc éclatant de la fusée. Cadrage : Les 4 héros en action dans la moitié droite de l'image. Le tiers gauche reste plus calme et plus sombre (dégradé vers le noir sur le bord gauche et en bas), sans élément important : le titre et les boutons du site s'y afficheront. Format 2560 × 1100 (bannière très large). Aucun texte, aucun logo, aucun personnage, acteur, costume emblématique ou symbole d'une série existante : on s'inspire d'une ambiance, on ne copie rien.
```

### `ep10-vignette.png`

```text
Illustration de jeu vidéo, cartoon 2D peint, contours sombres épais et propres, couleurs riches, éclairage doux et cinématographique, profondeur atmosphérique (brume, rayons de lumière). Personnages en style chibi (grosse tête, petit corps), expressifs, mêmes visages que les images de référence jointes. Ambiance d'aventure fun, jamais gore. Les 4 héros, toujours les mêmes : Aya (fille, peau mate, longs cheveux bruns bouclés en queue de cheval haute, boucles d'oreilles dorées) ; Naïl (garçon, peau brune, cheveux noirs bouclés attachés en petit chignon, courte barbe, boucle d'oreille dorée) ; Anna (fille, peau claire et taches de rousseur, longs cheveux roux ondulés avec une grosse tresse sur l'épaule) ; Tom (garçon costaud, cheveux blonds en bataille, barbe courte, petite cicatrice en X sur la joue). Ici, ils portent : combinaisons de survie futuristes usées, masques respiratoires rabattus autour du cou, compteurs de radiations au poignet. Scène : une Terre dévastée : forêt aux plantes fluorescentes, ruines, un bunker ouvert, et au loin une fusée qui décolle dans une colonne de lumière. Les héros courent vers la fusée en portant des caisses de ressources. Palette : vert radioactif, orange du ciel, blanc éclatant de la fusée. Cadrage : Même ambiance, cadrage plus serré pour une petite carte : les 4 héros bien lisibles au centre, décor reconnaissable derrière eux, bas de l'image un peu plus sombre. Format 1280 × 720 (16:9). Aucun texte, aucun logo, aucun personnage, acteur, costume emblématique ou symbole d'une série existante : on s'inspire d'une ambiance, on ne copie rien.
```

### `ep10-affiche.png`

```text
Illustration de jeu vidéo, cartoon 2D peint, contours sombres épais et propres, couleurs riches, éclairage doux et cinématographique, profondeur atmosphérique (brume, rayons de lumière). Personnages en style chibi (grosse tête, petit corps), expressifs, mêmes visages que les images de référence jointes. Ambiance d'aventure fun, jamais gore. Les 4 héros, toujours les mêmes : Aya (fille, peau mate, longs cheveux bruns bouclés en queue de cheval haute, boucles d'oreilles dorées) ; Naïl (garçon, peau brune, cheveux noirs bouclés attachés en petit chignon, courte barbe, boucle d'oreille dorée) ; Anna (fille, peau claire et taches de rousseur, longs cheveux roux ondulés avec une grosse tresse sur l'épaule) ; Tom (garçon costaud, cheveux blonds en bataille, barbe courte, petite cicatrice en X sur la joue). Ici, ils portent : combinaisons de survie futuristes usées, masques respiratoires rabattus autour du cou, compteurs de radiations au poignet. Scène : une Terre dévastée : forêt aux plantes fluorescentes, ruines, un bunker ouvert, et au loin une fusée qui décolle dans une colonne de lumière. Les héros courent vers la fusée en portant des caisses de ressources. Palette : vert radioactif, orange du ciel, blanc éclatant de la fusée. Cadrage : Affiche de série : les 4 héros au centre, en pied ou à mi-corps, en pose héroïque, l'élément le plus marquant du décor au-dessus d'eux. Haut de l'image un peu dégagé. Format 800 × 1200 (affiche verticale 2:3). Aucun texte, aucun logo, aucun personnage, acteur, costume emblématique ou symbole d'une série existante : on s'inspire d'une ambiance, on ne copie rien.
```

### `ep10-titre.png`

```text
Lettrage du titre « The Last Hope » pour un jeu vidéo cartoon : lettres épaisses et arrondies, contour sombre, léger relief, couleurs inspirées de la palette vert radioactif, orange du ciel, blanc éclatant de la fusée, un petit détail décoratif lié au thème de l'épisode intégré aux lettres. Uniquement le texte « The Last Hope », bien orthographié, centré, sur fond transparent. Format 1400 × 400. Aucun logo ni typographie d'une série existante.
```
