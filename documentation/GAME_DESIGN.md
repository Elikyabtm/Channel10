# CHANNEL 10 — Ten worlds. One way out.
Jeu navigateur 2D cartoon en vue latérale, coopération en ligne 2 à 4 joueurs ou partie solo, progression linéaire. Des amis aspirés par une télévision doivent réunir dix fragments de télécommande pour échapper à The Director. Avatars Aya, Naïl, Anna, Tom.

## Épisodes
1. Winter is Coming (Game of Thrones) : froid, torches, ponts, glace, poursuite.
2. Bella Ciao (La Casa de Papel) : butin, lasers fictifs, coopération.
3. The Escape (Prison Break) : enchaînés ensemble, barreaux, contrepoids, crochets, tunnel, déguisement, montée des eaux.
4. The Other Side (Stranger Things) : dimensions parallèles.
5. Player 456 (Squid Game) : mémoire, timing, plateformes.
6. Don't Look Back (The Walking Dead) : bruit, barricades, sauvetage.
7. The Last Card (Alice in Borderland) : indices distribués, logique, chrono.
8. Nevermore (Wednesday) : enquête, passages secrets.
9. Blood Moon (The Vampire Diaries) : capacités complémentaires des humains et des vampires, protections magiques, lumière du soleil, rituel final.
10. The Last Hope (The 100) : survie post-apocalyptique, radiations, gestion des ressources, coopération, fuite finale vers l'espace avant Praimfaya.

Progression linéaire : chaque épisode terminé rapporte un fragment de télécommande et débloque la chaîne suivante. The Director reste l'antagoniste de toute la série ; le dixième fragment, récupéré à la fin de The Last Hope, complète la télécommande et permet de quitter la télévision.

Priorité de développement : épisodes 1, 2 et 3 jouables ; les épisodes suivants dans l'ordre.

## Épisode 1
Forêt : tutoriel, sauts, caisse et entraide. Village : froid et torche partagée. Forteresse : leviers et pont-levis. Souterrains : pièges et patrouilles. Lac : glace fragile, puis le premier **fragment de télécommande** sur la rive : le prendre (E, même torche en main) lève la herse de sortie et réveille le Roi de glace (début de la poursuite à la zone suivante). Mur : poursuite et portail. Le front de glace avance plus vite (210 px/s) ; la grande crevasse et l'escalier vers le rempart sont en **glace qui cède en une demi-seconde** (le poids ne s'additionne pas à plusieurs) : il faut enchaîner les sauts sans s'arrêter. Deux squelettes et deux loups. Checkpoints entre zones. Victoire quand tous les joueurs actifs atteignent le portail. Mort : réanimation possible puis checkpoint; équipe éliminée : reprise de zone. Adapter les mécanismes à 2, 3 ou 4 joueurs sans blocage.

**Torche, braseros et checkpoints (épisode 1).**
- Un brasero allumé réchauffe et sert de point de reprise (seulement s'il est plus avancé que le checkpoint actuel). Au Village, les trois braseros ouvrent aussi la porte.
- Un joueur qui meurt avec la torche la retrouve en réapparaissant, sauf si un coéquipier l'a ramassée entre-temps.
- Une torche lâchée en l'air (saut, coup reçu) tombe jusqu'au sol ou à une plateforme ; tombée dans l'eau ou le vide, elle revient au dernier brasero allumé avec elle, sinon à sa place de départ.
- Menu pause : « Revenir au dernier checkpoint » pour un joueur bloqué. Validé par le serveur : joueur vivant, hors poursuite, au plus une fois toutes les 3 s. La torche suit le joueur, une caisse portée est posée.
- Ennemis : l'épisode 1 garde des ennemis simples (un saut suffit, sauf les guerriers de glace : deux). Des ennemis plus résistants sont prévus pour les épisodes suivants.

## Épisode 2 — Bella Ciao (infiltration)
Braquage d'une banque-imprimerie. **Le cœur du jeu reste celui de l'épisode 1** : caisses à porter et à poser comme marche ou sur une dalle, leviers, échelles, courte échelle, checkpoints en drapeau. Chaque zone garde au moins une de ces énigmes (vérifié par un test). S'y ajoute un nouvel axe de difficulté, **ne pas être vu**, à dose modérée : en moyenne une épreuve d'infiltration par zone. Les ennemis repèrent, l'erreur d'un joueur a une conséquence collective (l'alarme) et plusieurs épreuves sont chronométrées.

**Systèmes** (`packages/shared/src/systems/heist.ts`, chacun activable par n'importe quel épisode) :
- **Alerte** : jauge commune 0–100. Paliers à 40 (méfiance : caméras et gardes plus vifs) et 70 (alerte rouge : gardes plus rapides, vue plus longue). Redescend après 2,5 s sans être vu, sauf dans le coffre. À 100 : **alarme**, toute l'équipe revient au dernier drapeau (checkpoint). Ce qui est acquis (terminaux piratés, panneaux synchronisés, butin déposé) le reste ; le butin porté retourne à sa place ; l'alerte repart à 25.
- **Détection** : caméras (cône qui balaie, arrêté par les murs), gardes (lampe devant eux, on peut les assommer en leur sautant dessus par derrière), drones (faisceau vertical, inoffensifs mais vigilants), chiens (flairent à courte distance, même cachés ; on ne peut pas les assommer, il faut les sauter).
- **Cachettes** : accroupi (S/↓) et immobile derrière un bureau ou une palette = invisible aux caméras, gardes et drones. Les conduits cachent aussi des chiens.
- **Lasers** : fixes, clignotants, ou coupés par une dalle, un terminal ou un panneau. Les toucher blesse et fait monter l'alerte.
- **Piratage** : E sur un terminal, puis une séquence de flèches à taper dans un temps limité (plus long en solo). Une erreur relance une autre séquence et fait monter l'alerte. Certains terminaux se referment au bout de 15 s. Trois modes : **flèches** (classique), **mémoire** (la séquence est montrée 2,5 s puis masquée ; la première touche la masque aussi ; le temps d'observation s'ajoute au chrono) et **miroir** (taper l'inverse de chaque flèche affichée).
- **Obstacles temporisés** : grilles à cycle (`clock` : ouvertes une partie de chaque période, de façon déterministe ; une grille ne se referme jamais sur un joueur), leviers temporisés (`hold` : la grille retombe après le délai, doublé en solo ; le client affiche une barre de temps au-dessus du levier), lasers clignotants.
- **Tapis roulants** (`belt` sur un sol ou une passerelle) : entraînent le joueur à la vitesse indiquée ; on peut marcher à contre-sens. Calculés dans la physique partagée, donc identiques côté serveur et dans la prédiction du client.
- **Fragment de télécommande** (`relic`) : E pour le prendre ; déclenche l'**alarme scénarisée** (alerte bloquée à 100, sans retour au checkpoint) et ouvre la sortie.
- **Drones et poursuite** : pendant une alarme, un drone qui éclaire quelqu'un accélère la police (×1,3) tant qu'il le voit.
- **Panneaux de sécurité** : à activer ensemble dans une courte fenêtre. Le nombre de panneaux suit l'effectif (les panneaux « 3 joueurs » ou « 4 joueurs » n'existent pas pour une équipe plus petite) ; en solo la fenêtre est triplée pour courir de l'un à l'autre.
- **Butin** : sacs, liasses, lingots. Porter ralentit et réduit le saut (lingot > sac > liasse) ; impossible de passer un conduit chargé. Le nombre d'objets à déposer suit l'effectif.
- **Conduits** : E pour passer d'un conduit à l'autre sans être vu ; ils offrent des itinéraires alternatifs.

**Zones** (difficulté croissante) :
Répartition visée : environ 60 % de mécaniques de l'épisode 1 (caisses, leviers, dalles, échelles, courte échelle, checkpoints, réanimation, vies), 30 % de mécaniques de braquage, 10 % d'événements (alarme du fragment, poursuite).
1. **L'arrivée** (parking) — *apprendre la détection et les terminaux* : une caisse à poser contre le quai de chargement pour y monter, une caméra, une cachette, un garde, le premier terminal (3 flèches), un conduit de contournement.
2. **Le grand hall** — *infiltration, coopération, chemins séparés* : échelle vers le balcon (chemin du haut) ou sol du hall (garde, chien et **drone**, qui n'éclaire que le sol sous le balcon), panneaux synchronisés (2 à 4 selon l'effectif), puis une caisse à poser sur une dalle pour garder la porte de sortie ouverte.
3. **La salle des lasers** (sombre) — *précision et synchronisation* : lasers clignotants **ou** terminal de mémoire qui les coupe 12 s ; énigme combinée : caisse sur la dalle (le rideau laser se coupe), porte verrouillée de l'autre côté qu'un joueur ouvre au levier après être passé par le **conduit** ; drone et cachettes ; **grille cyclique** ; puis un mur de 300 px : courte échelle jusqu'au levier qui coupe la grille finale et déroule une échelle (déjà là en solo).
4. **L'imprimerie** — *tapis roulants et butin* : un tapis au sol et deux passerelles-tapis (sens opposés), butin à rapporter au chariot (3 objets en solo comme à deux, 4 à trois, 5 à quatre), un garde contourné par les conduits, un laser, une caisse pour atteindre le sac de l'étagère.
5. **Le coffre** — *grand piratage collectif* : l'alerte ne redescend plus (très lentement en solo) ; un garde, un drapeau juste avant les terminaux ; deux terminaux temporisés à ouvrir ensemble (l'un **de mémoire**, l'autre **en miroir**), un levier qui garde la porte ouverte, panneaux, lingots à charger dans le monte-charge, puis le **deuxième fragment de télécommande** : le prendre déclenche l'alarme et ouvre la sortie.
6. **La fuite** (tunnel, sombre) — *poursuite* : l'alarme sonne, la police avance derrière l'équipe ; chiens, **deux drones** qui guident la police, lasers, un **levier temporisé** (la grille retombe après 5 s, 10 s en solo), une **grille cyclique**, puis le portail à atteindre ensemble.

**Limites connues** : pas de plateformes mobiles (leur position dépendrait du tick serveur et décalerait la prédiction du client ; les tapis roulants les remplacent dans l'imprimerie) ; pas d'allié au talkie-walkie ; aucune classe ni inventaire (choix de conception).

**Tenues** : les quatre héros gardent leur visage, leur coiffure et leur silhouette ; seuls la combinaison rouge et le masque doivent changer (`characters/<héros>/ep02`). Les dessins fournis jusqu'ici n'étaient pas dans le style de l'épisode 1 et n'avaient que 4 animations sur 8 : une tenue n'est donc affichée que si elle couvre toutes les animations du héros de base, sinon l'épisode montre les héros de l'épisode 1. Liste des dessins à produire : [BRIEF_PERSONNAGES_EP02.md](BRIEF_PERSONNAGES_EP02.md).

**Solo** : entièrement terminable seul (fenêtres de panneaux allongées, panneaux d'équipe ignorés, butin du coffre réduit, temps de piratage allongé, séquences de 5 flèches ramenées à 4, terminaux temporisés ouverts 30 s au lieu de 15, alerte du coffre qui redescend à mi-vitesse). Ces réglages viennent d'un retour de test : le coffre était trop dur seul. Vérifié par un parcours complet automatisé, sans alarme.

## Épisode 3 — The Escape (enchaînés)
Inspiré des jeux où l'équipe est attachée ensemble : pendant les trois premières zones (jusqu'au milieu de la troisième), les héros sont reliés par une **chaîne de forçats** aux chevilles. Une pince coupe-boulons les libère au milieu de la chapelle ; la fin de l'épisode se joue libre. L'épisode n'emprunte aucune mécanique de Bella Ciao : ni gardien à éviter caché, ni caméra, ni terminal, ni panneau, ni conduit, ni tapis roulant, ni poursuite.

**Règles de la chaîne** (`packages/shared/src/chain.ts`, partagées par le serveur et la prédiction du client) :
- chaîne de 180 px entre voisins, en ligne dans l'ordre des places du salon ;
- détendue : aucun effet ; tendue : on ne peut plus s'éloigner, celui qui tire traîne l'autre (à demi-vitesse) ;
- un joueur au sol retient celui qui tombe : il pend au bout, se balance, grimpe (Haut), descend (Bas) ou saute depuis la chaîne ;
- celui qui est en haut d'un mur hisse les autres en avançant ;
- un joueur qui saute garde son élan et entraîne celui qui est au sol : on saute les fossés ensemble ;
- si tout le monde tombe, c'est la chute.

**Solo** : la chaîne relie le joueur à un **boulet**. Il se traîne (il ralentit), se porte avec E (90 % de la vitesse, saut complet) pour sauter un fossé, retient le joueur au-dessus du vide, se hisse en haut d'un mur et sert de point d'ancrage pour arracher les barreaux. Il disparaît quand la chaîne est coupée.

**Mécaniques** (`packages/shared/src/systems/chain.ts` et `systems/escape.ts`) :
- **Barreaux** : l'un s'agrippe à l'anneau (F maintenu, collé aux barreaux), son voisin de chaîne recule jusqu'à tendre la chaîne et maintient F : les barreaux cèdent en 1,5 s. En solo, le boulet posé contre l'anneau tient lieu d'équipier.
- **Monte-charge à contrepoids** : deux plateaux reliés par un câble ; le plus lourd descend, l'autre monte. Un joueur ou le boulet pèse 1, une caisse 2.
- **Crochets** (zones libres) : sauter, E en l'air pour s'accrocher, Gauche / Droite pour se balancer, Saut pour lâcher avec un élan vers le haut.
- **Terre** : collé à un bloc de terre, E maintenu un peu plus d'une seconde pour le creuser.
- **Plafond fissuré** : il gronde puis s'effondre sur qui passe dessous (un cœur perdu) ; un étai posé dessous le retient.
- **Uniforme de gardien** : un seul pour l'équipe. Un gardien voit devant lui (230 px) : un détenu sans uniforme renvoie l'équipe au checkpoint. Le faux gardien passe et badge au lecteur, qui ouvre la passerelle aux autres. L'uniforme est perdu en mourant.
- **Montée des eaux** : l'eau monte dès qu'un joueur s'avance ; la tête sous l'eau plus de 2/3 de seconde, on se noie.

| Zone | Contenu |
|---|---|
| 1. Le transfert | Marcher enchaînés, fossé sauté ensemble, mur à échelle (la chaîne hisse les autres), fossé coupé par un pilier, barreaux du quai à arracher. |
| 2. Le puits | Une caisse sur le plateau du fond fait monter le pont du puits (deux personnes dessus, pas plus), puis deux barreaux à arracher. |
| 3. La chapelle | Barreaux, la pince coupe la chaîne, puis la nef effondrée traversée de crochet en crochet, avec deux piliers. |
| 4. Le tunnel | Quatre blocs de terre à creuser, deux plafonds fissurés à étayer. |
| 5. Le vestiaire | L'uniforme, le gardien du couloir, le badge qui ouvre la passerelle aux autres, le troisième fragment de télécommande, qui ouvre la sortie. |
| 6. Les égouts | L'eau monte : escalader les blocs et franchir deux grands trous aux crochets jusqu'à la bouche d'égout. |

**Abandonné pendant la conception** : le pont de chaîne, la poulie entre deux joueurs et la trappe étroite. Avec 180 px de chaîne, ces passages étaient impossibles à deux.

**Images** : provisoires (décors et gardien de l'épisode 2 ; boulet, pince, chaîne, barreaux, monte-charge, terre, étais, uniforme, crochets et eau dessinés par le jeu). Liste à générer : [IMAGES_EP03.md](IMAGES_EP03.md).

## Suite de la série
Chaque épisode réutilise des systèmes existants et en ajoute de nouveaux (plan détaillé : `packages/shared/src/levels/roadmap.ts`). L'épisode 10 reprend les compétences des neuf autres, en plus difficile.

## Mode solo
Le jeu se joue aussi seul, sans bot ni coéquipier contrôlé par l'ordinateur.
- **Mêmes niveaux :** chaque obstacle qui exige plusieurs joueurs a une variante solo, décrite dans les données du niveau. Par exemple, l'échelle de corde est déjà déroulée au lieu de demander une courte échelle, et une seule plaque suffit au lieu de deux.
- **Mort :** personne ne peut relever le joueur. Sans cœurs, il revient directement au checkpoint et garde les leviers déjà activés. Dans la poursuite, s'il est rattrapé par le front de glace, la zone recommence.
- **Pause :** elle fige vraiment la partie.
- **Progression :** une victoire en solo rapporte le fragment comme en coop.

## Interface
TV rétro violet sombre, logo SVG, menus HTML/CSS, lobby avec code, sélection avatar, dix chaînes verrouillées progressivement, HUD, pause locale, résultats, transitions glitch.

**Plein écran** : la partie passe en plein écran à la première touche ou au premier clic (le navigateur exige une action du joueur). Un bouton du HUD et une entrée du menu pause basculent à tout moment ; Échap en sort, comme partout. L'option « Plein écran automatique en jeu » (Options) le désactive. On quitte le plein écran en quittant la partie. Voir references/ui-concept.png (maquette, pas interface à intégrer comme image).

Les références aux séries sont provisoires pour un prototype privé; avant publication, obtenir les droits nécessaires ou remplacer les éléments protégés par des univers originaux.
