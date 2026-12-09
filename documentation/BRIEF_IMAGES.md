# CHANNEL 10 — Où en est le projet + commande d'images

Document à donner tel quel à un générateur d'images (ChatGPT). Mis à jour le 3 décembre 2026.

---

## 1. Le projet en bref

**CHANNEL 10 — « Ten worlds. One way out. »**

Jeu de plateforme 2D cartoon dans le navigateur, en vue de côté, jouable seul ou en coopération en ligne de 2 à 4 joueurs.

Quatre amis (Aya, Naïl, Anna, Tom) sont aspirés dans une télévision. Ils doivent traverser 10 « chaînes », chacune un épisode inspiré d'une série, pour réunir 10 fragments de télécommande et échapper à **The Director**, l'antagoniste.

**Les 10 épisodes :**
1. Winter is Coming
2. Bella Ciao
3. The Escape
4. The Other Side
5. Player 456
6. Don't Look Back
7. The Last Card
8. Nevermore
9. Blood Moon
10. The Last Hope

**Ce qui est fait et en ligne :**
- Épisode 1, **Winter is Coming**, complet en 6 zones : Forêt, Village, Forteresse, Souterrains, Lac gelé, Mur (poursuite). Il contient :
  - énigmes à plusieurs : caisses, plaques, leviers, courte échelle ;
  - froid, torche et braseros ;
  - ennemis : loups, squelettes, guerriers de glace ;
  - checkpoints.
- Mode solo, multijoueur en ligne avec salons privés à code, et comptes joueurs facultatifs (e-mail, mot de passe oublié).
- Interface actuelle : accueil **façon plateforme de streaming**, avec des visuels provisoires. Les images de la commande A les remplaceront.

**Prochaines étapes :**
1. Remplacer les visuels provisoires de l'interface par les images de la commande A.
2. Créer l'épisode 2, **Bella Ciao** (braquage).

---

## 2. Règles importantes pour toutes les images

**Interdits** (droits d'auteur et marques) :
- Aucun personnage, acteur, visage, costume emblématique, logo ou nom de série réel. Par exemple : pas de masque de Dalí, pas de blason de maison, pas de logo Netflix ni de « N » rouge.
- On s'**inspire d'une ambiance** (hiver médiéval, braquage…), on ne copie rien.
- Le titre du jeu est **CHANNEL 10** ; les épisodes portent nos propres titres (« Bella Ciao », etc.).

**Style visuel** (à respecter pour que tout aille ensemble) :
- Cartoon 2D peint, contours sombres épais et propres, couleurs riches, éclairage doux.
- Personnages en style **chibi** (grosse tête, petit corps), expressifs, regard en coin.
- Décors détaillés et peints, profondeur atmosphérique (brume, lumière), sans personnage.
- Ambiance d'aventure fun, pas d'horreur gore.

**Formats :**
- PNG. Objets, personnages et éléments d'interface sur **fond transparent**. Sinon, sur fond uni très différent de l'objet (vert vif, par exemple) : il sera détouré ensuite.
- Décors : image pleine, sans transparence.
- Un fichier par image, nommé comme dans les listes ci-dessous.
- Pas de texte dans les images, sauf le logo.

**Les 4 héros** (une image de référence de chaque personnage peut être jointe) :
- **Aya** : longs cheveux bruns bouclés, queue de cheval avec perles dorées, cape rouge.
- **Naïl**, **Anna** et **Tom** : joindre leur image actuelle pour garder la même apparence.

---

## 3. Commande A : interface façon plateforme de streaming (prioritaire)

L'idée : la page d'accueil ressemble à une plateforme de séries.
- Fond très sombre.
- Grande bannière de l'épisode mis en avant, avec boutons « Jouer » et « Infos ».
- Rangées horizontales de vignettes, une par épisode (« Continuer », « Tous les épisodes »).
- Écran « Qui joue ? » avec les 4 héros en grosses icônes de profil.

| Fichier | Taille | Contenu |
| --- | --- | --- |
| `logo-channel10.png` | 1600 × 500, transparent | Logo du jeu « CHANNEL 10 » : lettres épaisses cartoon, effet néon ou écran cathodique, petite antenne de télé ou chiffre « 10 » stylisé. |
| `profil-aya.png`, `profil-nail.png`, `profil-lea.png`, `profil-tom.png` | 512 × 512 | Icône de profil carrée de chaque héros : buste, fond coloré uni propre à chacun (Aya violet, Naïl bleu, Anna vert, Tom orange). |
| `director.png` | 1024 × 1024, transparent | **The Director**, l'antagoniste : silhouette mystérieuse avec une tête en forme de vieille télévision ou de caméra, long manteau, mains gantées. Inquiétant mais cartoon. |
| `fragment.png` | 512 × 512, transparent | Un fragment de télécommande brillant (cristal violet avec un bouton), pour le compteur « 3 / 10 fragments ». |

Pour **chaque épisode** de 1 à 10, quatre images :
- `epNN-banniere.png` (NN = 01 à 10) : **2560 × 1100**. Grande image d'ambiance de l'épisode, avec les 4 héros en action. **Le tiers gauche doit rester plus calme et sombre**, car le titre et les boutons s'y affichent.
- `epNN-vignette.png` : **1280 × 720** (16:9). La même ambiance, cadrée pour une petite carte.
- `epNN-affiche.png` : **800 × 1200** (2:3). Affiche verticale de l'épisode, héros au centre.
- `epNN-titre.png` : **1400 × 400**, transparent. Le titre de l'épisode en lettrage stylisé.

Prompts prêts à copier-coller pour ces images : [PROMPTS_PRESENTATION.md](PROMPTS_PRESENTATION.md).

Les dix ambiances :

| N° | Titre | Ambiance (sans rien copier de la série) |
| --- | --- | --- |
| 01 | Winter is Coming | Royaume médiéval enneigé, grand mur de glace, torches, loups de glace. |
| 02 | Bella Ciao | Braquage d'une imprimerie de billets : combinaisons de cambrioleurs aux couleurs vives, coffre-fort, lasers, billets qui volent. |
| 03 | The Escape | Évasion d'une prison : projecteurs, grillages, tunnel creusé, gardiens. |
| 04 | The Other Side | Petite ville des années 80 et son monde à l'envers sombre : lumières de Noël, vélos, lianes rouges. |
| 05 | Player 456 | Jeux d'enfants géants et dangereux : décor coloré, poupée géante, ponts de verre. |
| 06 | Don't Look Back | Survie dans une ville envahie de zombies cartoon : barricades, voitures abandonnées. |
| 07 | The Last Card | Ville déserte, cartes à jouer géantes, énigmes, compte à rebours. |
| 08 | Nevermore | Pensionnat gothique, corbeaux, passages secrets, enquête au clair de lune. |
| 09 | Blood Moon | Petite ville et forêt sous une lune rouge, manoir, symboles magiques, lever de soleil. |
| 10 | The Last Hope | Terre dévastée, forêt radioactive, bunker, fusée qui décolle vers l'espace. |

**Ordre de priorité :**
1. logo ;
2. les 4 profils ;
3. épisodes 01 et 02 (bannière, vignette, affiche, titre) ;
4. fragment ;
5. Director ;
6. les autres épisodes.

---

## 4. Commande B : épisode 2 « Bella Ciao » (images du jeu)

**Mêmes règles que l'épisode 1 :**
- Décors : 6 images de fond, peintes, **1774 × 887**, sans personnage. Le bas de l'image doit être assez simple : le sol jouable est dessiné par-dessus.
- Objets et terrain : PNG transparents séparés, vus de côté, avec un sol plat sous l'objet. Taille indicative : 150 à 500 px de large.

**Les 6 zones :**

| Fichier | Zone | Contenu |
| --- | --- | --- |
| `02-01-entree.png` | L'arrivée | Parking souterrain et quai de livraison de nuit, camion, néons. |
| `02-02-hall.png` | Le grand hall | Hall de marbre d'une banque nationale (imaginaire), colonnes, caméras, grand escalier. |
| `02-03-lasers.png` | La salle des lasers | Couloir high-tech sombre, rayons laser rouges, grilles au sol. |
| `02-04-imprimerie.png` | L'imprimerie | Grandes machines à imprimer les billets, tapis roulants, piles de billets, vapeur. |
| `02-05-coffre.png` | Le coffre | Salle du coffre-fort géant, lingots d'or, porte ronde massive. |
| `02-06-tunnel.png` | La fuite | Tunnel d'évasion creusé à la main, rails de wagonnet, alarme rouge qui tourne (zone de poursuite). |

**Objets et terrain :**
- Plateformes : passerelle métallique (petite, moyenne, longue), caisse de transport, palette de billets, bureau, pile de lingots.
- Échelle métallique ; conduit d'aération (ouvert et fermé).
- Porte blindée (fermée, ouverte) ; grille qui descend du plafond.
- Panneau de commande (éteint, allumé) : remplace le levier.
- Dalle de pression au sol (relevée, enfoncée).
- Émetteur laser (éteint, allumé) : boîtier mural.
- Caméra de surveillance (normale, alarme rouge).
- Sac de butin, liasse de billets et lingot d'or : objets à ramasser.
- Checkpoint : un poste de radio ou un talkie-walkie (éteint, allumé).
- Sortie de zone : portail lumineux en forme d'écran de télé.

**Ennemis** (un fichier par pose, ou une planche de poses alignées sur fond transparent) :
- Gardien de sécurité (chibi, uniforme, lampe torche) : repos, marche, attaque, touché, assommé.
- Chien de garde : repos, course, aboiement, assommé.
- Drone de sécurité volant : vol, alerte.

**Héros :** si possible, les 4 héros en **tenue de cambrioleur** (combinaison colorée, masque discret) : repos, marche, course, saut. Facultatif : sinon ils gardent leur tenue actuelle.

---

## 5. Comment me livrer les images

Envoie les fichiers à Claude Code ou dépose-les dans le dépôt :
- interface : `art/source/ui/` ;
- épisode 2 : `art/source/levels/02-heist/` ;
- héros en tenue : `art/source/characters/<nom>/ep02/`.

Je me charge du détourage, du redimensionnement et de l'intégration.
