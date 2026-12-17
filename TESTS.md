# Tests exécutés et limites

Environnement : conteneur Linux, Node 22, Chromium headless (Playwright). Dernière exécution complète : 17 décembre 2026 (épisode 3 refait avec ses propres mécaniques).

## Résultats

| Suite | Commande | Résultat |
| --- | --- | --- |
| Typage (shared, server, web) | `npm run typecheck` | OK, 0 erreur |
| Build production | `npm run build` | OK. Serveur bundlé en `dist/index.js` et démarré (`/health` répond) ; Next.js compile sans avertissement |
| Simulation, règles coop et solo, systèmes des épisodes 2 et 3, parcours complets des épisodes 1, 2 et 3 | `npm test -w @channel10/shared` | **112 / 112** (dont la chaîne de forçats, les 11 tests des mécaniques de l'épisode 3 et son parcours complet, solo à 4 joueurs) |
| Serveur Colyseus, vrais clients, comptes, verrou des épisodes | `npm test -w @channel10/server` | **24 / 24** |
| Navigateurs réels, serveurs de dev, `UNLOCK_ALL_EPISODES=1`, sans Supabase (épisode 3 refait) | `npm run test:e2e` | **20 / 20**, 2 tests des comptes ignorés |
| Navigateurs réels, serveurs de dev, `UNLOCK_ALL_EPISODES=1`, sans Supabase (première version de l'épisode 3) | `npm run test:e2e` | **19 / 19** (exécution précédente ; le test de l'accueil a été corrigé puis relancé seul : 1 / 1), 2 tests des comptes ignorés |
| Navigateurs réels, serveurs de dev, `UNLOCK_ALL_EPISODES=1`, sans Supabase (avec manette simulée et nouvelles mécaniques de l'épisode 2) | `npm run test:e2e` | **17 / 17** (exécution précédente, dont téléphone tactile émulé), 2 tests des comptes ignorés |
| Navigateurs réels, serveurs de dev, `UNLOCK_ALL_EPISODES=1`, sans Supabase (avec manette simulée) | `npm run test:e2e` | **14 / 14** (exécution précédente), 2 tests des comptes ignorés |
| Navigateurs réels, serveurs de dev, épisodes verrouillés, faux Supabase | `npm run test:e2e` | **13 / 13**, 2 tests de l'épisode 2 en ligne ignorés (ils exigent l'épisode 2 ouvert) |
| Navigateurs réels, serveurs de dev, sans Supabase (nouvelle interface) | `npm run test:e2e` | **10 / 10**, 2 tests des comptes ignorés |
| Navigateurs réels, avec le faux Supabase (nouvelle interface, avant le test des carrousels) | `npm run test:e2e` | **11 / 11** |
| Navigateurs réels, serveurs de dev, sans Supabase | `npm run test:e2e` | **9 / 9**, 2 tests des comptes ignorés (exécution précédente, ancienne interface) |
| Navigateurs réels, builds de production (`next start` + `node dist/index.js`) | `npm run test:e2e` | **9 / 9** (exécution précédente, avant les comptes) |

### Simulation (`packages/shared/test`)

- **Physique** : stabilité au sol, saut variable (≈ 148 px), coyote time, pas de traversée de mur à pleine vitesse, plateformes traversables par le bas, échelles, vitesse bornée par la simulation.
- **Coopération** :
  - tenir sur la tête d'un coéquipier ;
  - courte échelle (F) indispensable pour le mur de 300 px ;
  - levier persistant qui déroule une échelle ;
  - caisse : porter, poser, pousser et s'en servir de marche ;
  - plaques simultanées ;
  - solution **à 2 joueurs** de la forteresse (caisse sur une plaque + joueur sur l'autre) ;
  - pont-levis.
- **Froid et chaleur** : torche, braseros qui ouvrent la herse, gel loin de la chaleur.
- **Glace fragile** : cède plus vite à deux, puis se reforme.
- **Dégâts et réapparition** :
  - à terre, puis réanimation ;
  - mort, puis checkpoint ;
  - équipe éliminée, puis zone réinitialisée.
- **Sortie de zone** :
  - tous les joueurs actifs sont requis ;
  - un joueur absent ne bloque pas.
- **Anti-blocage** : une caisse ou une torche tombée dans le vide réapparaît.
- **Ennemis et poursuite** : le front de glace avance, puis réapparition près d'un coéquipier ; écrasement d'un squelette.
- **Fin** : victoire au portail du Mur ; entraînement jouable en solo.

### Torche, braseros et checkpoints (`packages/shared/test/checkpoints.test.ts`, 7 tests)

- Allumer un brasero en fait le point de reprise ; un brasero en arrière ne remplace pas un checkpoint plus avancé.
- Mourir avec la torche : elle revient au joueur à sa réapparition, sauf si un coéquipier l'a ramassée.
- Une torche tombée dans le vide revient au dernier brasero allumé.
- « Revenir au dernier checkpoint » : la torche est conservée, la demande est refusée si elle est répétée en moins de 3 s, si le joueur est mort ou pendant la poursuite.

### Zone 6 plus difficile (`packages/shared/test/wall-ice.test.ts`)

- La glace de la poursuite cède après 0,5 s debout dessus, en solo comme à 4 joueurs. Elle tient encore à 0,4 s.
- Le parcours complet (solo, 2, 3, 4 joueurs) franchit la crevasse et l'escalier de glace sans s'arrêter, avec le front à 210 px/s. Un joueur parfait garde environ 8 à 10 s d'avance sur le front ; une chute dans la crevasse coûte la zone en solo.
- Limite : pas encore joué à la main ; la durée (30 ticks) et la vitesse du front sont à ajuster en jouant.

### Torche lâchée en l'air (`packages/shared/test/torch-drop.test.ts`)

Défaut signalé par le propriétaire du projet : dans la zone 2 de l'épisode 1, en solo, la herse ne s'ouvrait « parfois » pas.

- **Cause trouvée** : une torche lâchée en l'air (E pendant un saut, ou coup reçu) restait suspendue là où elle avait été lâchée. Au-dessus du vide, elle était hors d'atteinte, et sans torche on ne pouvait plus allumer les braseros.
- **Correction** : une torche libre tombe désormais jusqu'au sol ou jusqu'à une plateforme. Si elle tombe dans le vide, elle revient à son dernier brasero.
- **Le test** lâche la torche en plein saut, au-dessus du sol puis au-dessus du vide.
- **Test exploratoire** (300 parties aléatoires en solo, non gardé dans la suite) : chutes dans le vide, morts, retours au checkpoint et torche lâchée entre les braseros. La herse s'est ouverte à chaque fois. La logique des braseros n'était donc pas en cause.

### Parcours complet de l'épisode 1 (`packages/shared/test/playthrough.test.ts`)

L'épisode entier est joué dans la simulation, de la Forêt jusqu'à la victoire au portail du Mur, **en solo et à 2, 3 et 4 joueurs**. Le test n'utilise que de vraies entrées clavier (bits de touches), tick par tick, sans téléportation ni modification de l'état.
- Un pilote de test (`test/pilot.ts`, absent du jeu) marche, saute les obstacles, attend les pics, monte sur la tête d'un coéquipier, grimpe aux échelles et saute sur les ennemis.
- Les joueurs 1 et 2 résolvent les énigmes : caisse, courte échelle, leviers, torche et braseros, plaques, pont-levis. Les joueurs 3 et 4 suivent l'équipe.
- En solo, le parcours passe par les variantes solo (échelles déjà déroulées, une seule plaque).
- Résultat des parcours à plusieurs : aucune mort, aucune élimination, 3 étoiles. Durée simulée : 186 s à 2 joueurs, 217 s à 3, 244 s à 4.

Ce test a révélé deux défauts de niveau, corrigés :
1. **Zone 3, rempart :** après la courte échelle, le porteur restait bloqué à gauche du rempart de 300 px. Le levier du pont-levis déroule maintenant aussi une échelle.
2. **Zone 4, derniers pics :** la fenêtre sans pics (50 ticks) était plus courte que le temps de traversée (51 ticks). La période passe de 100 à 120 ticks, soit 70 ticks sans pics.

### Mode solo (`packages/shared/test/solo.test.ts`, serveur, navigateur)

- **Simulation :**
  - l'interrupteur `$solo` n'existe qu'en solo ;
  - en solo une plaque ouvre la herse de la forteresse, en coop il en faut deux ;
  - une mort renvoie au checkpoint sans réinitialiser la zone, et le levier activé est conservé ;
  - rattrapé par le front de glace, la zone recommence.
- **Serveur :**
  - le salon solo se lance à 1 joueur et personne ne peut le rejoindre ;
  - un salon normal refuse de démarrer seul ;
  - la pause fige la simulation ;
  - une victoire solo enregistre le fragment.
- **Navigateur :** menu « Solo », choix du personnage, « Jouer » qui démarre directement la partie (personnage conservé), déplacement confirmé par le serveur, pause qui fige la partie, retour à l'accueil.

### Comptes joueurs (`apps/server/test/accounts.test.ts`, navigateur)

Un faux Supabase local répond comme l'API réelle (`/auth/v1/user`, `/auth/v1/token`, `/auth/v1/signup`). Aucun vrai projet Supabase n'a été utilisé.
- **Serveur (6 tests) :**
  - `/health` annonce `accounts` ;
  - un jeton invalide est refusé à l'entrée du salon ;
  - sans jeton, on joue en invité ;
  - une victoire avec un compte est enregistrée sur le compte et lisible via `/progress/me` (401 sans jeton ou avec un faux) ;
  - la progression invitée est fusionnée dans le compte, sans perte et de façon idempotente ;
  - le jeton est mis en cache, sans appel Supabase à chaque requête.
- **Navigateur :**
  - création de compte (message de confirmation par e-mail) ;
  - mauvais mot de passe (message en français) ;
  - connexion, puis pseudo affiché dans le menu, progression du compte lue par le serveur ;
  - partie solo lancée avec le compte, puis déconnexion ;
  - mot de passe oublié : demande du lien, ouverture du lien dans un nouvel onglet, refus de deux mots de passe différents, nouveau mot de passe enregistré, ancien refusé, connexion avec le nouveau.

### Robustesse réseau (`apps/server/test`)

Un test d'un saut dans le navigateur échouait environ une fois sur cinq. Cause : quand la file d'entrées d'un joueur dépassait 8 entrées, ce qui arrive en rafale sur un réseau irrégulier, le serveur jetait les plus anciennes, et un appui bref (saut, E, F) pouvait disparaître.

**Correction :** les appuis contenus dans une entrée jetée sont reportés sur la suivante. Un test serveur envoie 16 entrées d'un coup, avec le saut dans la première. Il échoue sans la correction et passe avec. Le test navigateur du saut est ensuite passé 6 fois sur 6.

Ce test a ensuite échoué à chaque fois, sans régression du jeu. Le saut est variable : relâcher la touche tôt donne un petit saut. Or le test faisait un appui instantané, et le petit saut obtenu n'atteignait pas toujours les 60 px attendus. Le test tient maintenant Espace 250 ms, comme un joueur, et observe la hauteur à chaque image : 4 fois sur 4, puis dans la suite complète.

### Serveur (`apps/server/test`), avec de vrais clients `colyseus.js`

- **Salon** :
  - code à 5 caractères, avatars uniques, 5e joueur refusé ;
  - un avatar déjà pris est refusé ;
  - lancement réservé à l'hôte, avec 2 joueurs prêts au minimum ;
  - impossible de rejoindre une partie lancée.
- **Entrées** :
  - acquittement des numéros de séquence ;
  - inonder d'entrées ne fait pas aller plus vite ;
  - un flot abusif est expulsé (code 4002).
- **Triche** : des messages forgés (`victory`, `zone`, `complete`, `episode` indisponible) restent sans effet.
- **Victoire** : validée par la simulation serveur ; le résultat est diffusé et le fragment enregistré.
- **Départs et reconnexion** :
  - reconnexion dans le délai de grâce ;
  - transfert d'hôte ;
  - en cours de partie, retour au salon s'il reste moins de 2 joueurs ;
  - à 3 joueurs, la partie continue à 2.

### Navigateurs réels (`tests/e2e/run.mjs`), un contexte isolé par joueur

**Plein écran et fragment de l'épisode 1** (test ajouté) :
- la partie passe en plein écran à la première touche ;
- le bouton du HUD en sort puis y revient ;
- au Lac gelé, E prend le fragment de télécommande et la herse de sortie se lève ;
- aucune erreur console.

Limite : le plein écran est testé dans Chromium sans affichage, pas dans Safari ni Firefox. Safari passe par le préfixe `webkit`, non testé.

1. 2, 3 et 4 clients : création du salon, saisie du code, prêts, lancement. Chaque joueur se déplace et un **autre** client voit ce déplacement via le serveur. Aucune erreur console.
2. Saut à l'Espace, puis chute dans une fosse : mort, puis réapparition au départ.
3. Rechargement de la page en pleine partie : le joueur apparaît « absent » chez l'autre, puis reprend sa session et redevient actif.
4. Latence réelle de 150 ms dans chaque sens (proxy TCP) :
   - la prédiction locale fait bouger le joueur avant toute réponse serveur ;
   - positions convergentes entre clients (écart < 12 px) ;
   - 4 à 5 corrections de réconciliation sur le test.
5. Messages forgés depuis la console du navigateur : la zone et la phase sont inchangées, aucun fragment n'est enregistré.
6. Partie solo en ligne : lancement seul, déplacement, pause qui fige la partie, « Revenir au dernier checkpoint » (le serveur replace le joueur), retour à l'accueil.
7. Entraînement hors ligne (outil de développement `?dev=1`) : déplacement aux flèches, pause.

**Carrousels de l'accueil.** Défaut signalé par le propriétaire du projet : les rangées ne défilaient pas. Chaque rangée prenait la largeur de toutes ses cartes (2657 px pour un écran de 1440 px), donc il n'y avait rien à faire défiler, et les cartes de droite étaient coupées. Corrigé, avec un test navigateur en 1440 px et en téléphone : flèches, trackpad ou glissement, ouverture et fermeture de la fenêtre d'épisode. Ce test échoue sans la correction.

Contrôle visuel de l'interface façon streaming : captures en 1440 × 900 et en téléphone 390 × 844 de l'accueil, des rangées, de la fenêtre d'épisode, de « Qui joue ? », des pages Épisodes et Multijoueur, du salon et du compte. Aucune erreur dans la console.

Contrôle visuel manuel : captures des 6 zones via `?dev=1&zone=N`, pour vérifier le terrain, les props, les échelles, la herse, la glace, les ennemis, l'obscurité du souterrain et le front de glace de la poursuite.

### Épisode 2 — Bella Ciao

**Systèmes (`packages/shared/test/heist.test.ts`, 25 tests)** :
- architecture : chaque épisode déclare ses systèmes ; l'épisode 1 n'en charge aucun ; interrupteurs virtuels selon l'effectif ;
- détection : cône de caméra arrêté par les murs, lampe du garde seulement devant lui, faisceau du drone, flair du chien (même caché), cachettes ;
- alerte : montée, paliers, baisse après un délai, pas de baisse dans le coffre ; alarme = retour au poste radio, acquis conservés, butin porté remis en place ;
- lasers clignotants et coupés par dalle ou terminal ; piratage (bonne séquence, joueur immobilisé, erreur qui relance une séquence, séquences déterministes, terminal temporisé) ;
- coffre en solo (après retour de test « trop dur ») : 4 flèches au lieu de 5, terminaux ouverts 30 s, alerte qui redescend à mi-vitesse ; à plusieurs, rien ne change ; le nouveau poste radio avant les terminaux est hors de vue du garde et de la caméra ;
- panneaux synchronisés adaptés à l'effectif, fenêtre triplée en solo ; butin (ralentissement, dépôt adapté à l'effectif, pas de conduit chargé) ; conduits ; poursuite policière.

**Nouvelles mécaniques (`packages/shared/test/heist-mechanics.test.ts`, 8 tests, dans les vraies zones)** :
- terminal de mémoire : séquence montrée puis masquée, tapée de tête, elle coupe les lasers ;
- terminal miroir : la flèche affichée est une erreur (alerte), l'inverse réussit ;
- grille cyclique : ouverte exactement `activeTicks` par période, fermée sinon, et jamais refermée sur un joueur ;
- levier temporisé : la grille retombe après le délai, doublé en solo ; le délai part au client dans l'instantané ;
- tapis roulant : entraîne le joueur immobile (≈ 90 px/s), franchissable à contre-sens ;
- fragment de télécommande : alarme sans retour au checkpoint, sortie ouverte, ne se reprend pas ;
- drone de la fuite : quand il éclaire un joueur, la police accélère ; le bonus retombe hors de vue.

Défaut trouvé par ces tests et corrigé : un tapis posé sur le sol plein n'entraînait personne, car le sol était résolu avant lui. Les tapis passent désormais en premier dans les collisions.

**Parcours complets (`packages/shared/test/heist-playthrough.test.ts`)** : les six zones jouées avec de vraies entrées clavier, **en solo et à 2, 3 et 4 joueurs**, de l'arrivée au portail du tunnel, **sans aucune alarme involontaire**. Le pilote :
- attend les caméras, contourne ou assomme les gardes ;
- pirate les terminaux, y compris le terminal miroir du coffre ;
- synchronise les panneaux et porte le butin ;
- passe les lasers clignotants.

Ajouts depuis le plan Bella Ciao :
- le dernier joueur passe par le conduit et ouvre au levier la porte verrouillée de l'autre côté ;
- le pilote vérifie les checkpoints `cp1` puis `cp2` ;
- l'équipe attend accroupie que la grille cyclique s'ouvre ;
- dans l'imprimerie, l'équipe traverse les tapis roulants ;
- au coffre, l'équipe prend le fragment : l'alarme sonne sans retour au checkpoint ;
- dans la fuite, l'équipe passe sous les drones, le levier temporisé et la grille cyclique.

**Serveur** : un profil neuf ne peut pas choisir l'épisode 2 (message « Terminez d'abord l'épisode 1… ») ; après une victoire à l'épisode 1, il le lance, la simulation charge les systèmes et la victoire rapporte le fragment 2.

**Navigateur** (`tests/e2e/run.mjs`) :
- aperçu `?dev=1&ep=2` : tenue Bella Ciao affichée, jauge d'alerte, cachette (accroupi = caché), piratage d'un terminal en tapant les flèches dans la fenêtre de piratage ;
- aperçu `?dev=1&ep=2`, nouvelles mécaniques (captures `ep02-*.png`) :
  - garde à la hauteur du héros (82 px contre 80) ;
  - caisse dessinée dans les mains ;
  - terminal de mémoire : code affiché puis masqué par des points d'interrogation, tapé au clavier, lasers coupés ;
  - tapis roulant qui entraîne le héros immobile ;
  - terminal miroir piraté au clavier en tapant l'inverse ;
  - fragment pris : alarme, écran rouge, porte de sortie ouverte ;
- solo en ligne : choix de l'épisode dans « Qui joue ? », portraits en tenue, Anna en tenue dans le jeu, déplacement validé par le serveur ;
- 2 clients : l'hôte choisit Bella Ciao dans le salon, les deux joueurs le voient, tenues et jauge des deux côtés, déplacement synchronisé ;
- accueil : l'épisode 2 est marqué verrouillé tant que l'épisode 1 n'est pas terminé, et jouable si le serveur ouvre tout.

**Contrôle visuel** : captures des six zones via `?dev=1&ep=2&zone=N` (sols, passerelles, caméras et cônes, lasers, terminaux et panneaux, butin, dépôt, conduits, gardes, obscurité du tunnel).

### Épisode 3 — The Escape

**Chaîne de forçats** (`packages/shared/test/chain.test.ts`, 8 tests) : distance limitée et coéquipier traîné ; rien ne change dans une zone sans chaîne ; un joueur qui tombe dans une fosse reste pendu, grimpe (Haut) et saute depuis la chaîne ; le coéquipier qui recule le hisse ; si tout le monde tombe, c'est la chute ; quatre joueurs en ligne ; solo : boulet traîné, porté (E), qui retient au-dessus du vide ; la pince coupe la chaîne.

**Mécaniques** (`packages/shared/test/escape.test.ts`, 11 tests) : barreaux arrachés à deux (et pas sans personne à l'anneau), en solo avec le boulet ; monte-charge (la caisse lève le pont, deux joueurs le tiennent, trois l'enfoncent) ; terre creusée avec E maintenu (pas si on lâche trop tôt) ; plafond fissuré qui blesse, sauf avec un étai ; gardien qui renvoie au checkpoint un détenu sans uniforme et laisse passer le faux gardien ; lecteur de badge ; un seul uniforme ; montée des eaux et noyade ; crochet refusé tant qu'on est enchaîné, puis balancement et lâcher vers le haut.

**Parcours complet** (`packages/shared/test/ep03-play.test.ts`) : les six zones jouées avec de vraies entrées, en solo, à 2, 3 et 4 joueurs, jusqu'à la victoire, sans mort aux passages difficiles et sans être repéré. Zones 1 à 3 enchaînés (fossés sautés ensemble, mur à échelle, pilier, barreaux, contrepoids du puits, pince), puis libres (crochets de la nef, terre et étais du tunnel, uniforme et badge, fragment, crochets des égouts sous l'eau qui monte). Réglages trouvés grâce à ce test : position des crochets et des piliers (un balancement porte à environ 180 px au-delà du crochet), plateau du contrepoids contre le mur du fond (au milieu du chemin, les joueurs enchaînés y tombaient), poids d'une caisse à 2, et un bug corrigé : on ne pouvait pas lâcher un crochet avec Saut.

**Navigateurs réels** :
- aperçu `?dev=1&ep=3` : boulet enchaîné, traîné en courant, repris avec E (« poser le boulet ») ;
- aperçu `?dev=1&ep=3&zone=N` : terre creusée avec E maintenu (invite « maintenir pour creuser »), uniforme enfilé puis passage devant le gardien, eau qui monte dans les égouts, monte-charge du puits ; captures `ep03-tunnel.png`, `ep03-vestiaire.png`, `ep03-egouts.png`, `ep03-puits.png` ;
- 2 clients : l'hôte choisit The Escape dans le salon ; le joueur qui court entraîne l'autre, la distance reste limitée par la chaîne chez les deux clients.

## Limites connues

- **Manette** : testée uniquement avec une manette simulée (API Gamepad remplacée dans le navigateur), pas avec une vraie manette. La disposition « standard » est supposée ; une manette non standard peut avoir d'autres numéros de boutons. Pas de réassignation des touches.
- **Téléphone** : testé dans Chromium avec l'émulation Pixel 7 (paysage : stick, bouton Saut, astuces tactiles ; portrait : invite à tourner). Pas encore essayé sur un vrai téléphone, ni dans Safari iOS (sur iPhone, Safari ne permet pas le plein écran d'une page ni le verrouillage du paysage : la barre du navigateur reste visible). Le jeu garde le format 16:9 : sur un écran très allongé, des bandes noires restent sur les côtés ; le stick et les boutons s'y placent.
- **Sensations (caméra, tremblements, étirement, flashs réduits)** : vérifiées par capture d'écran et sans erreur console ; le ressenti reste à juger manette ou clavier en main.

- **Déploiement.** Client sur Vercel et serveur sur Railway (`channel10-production.up.railway.app`), mis en place par le propriétaire du projet le 3 décembre 2026, qui a confirmé que le jeu fonctionne en ligne. Ce fonctionnement n'a pas pu être vérifié depuis l'environnement de développement, dont le réseau bloque l'accès à Railway ; aucun test automatisé n'a été lancé contre la version en ligne.
- **Parcours complet prouvé dans la simulation, pas dans le navigateur.** Le test de parcours joue la simulation partagée, celle qu'exécute le serveur, mais sans réseau ni rendu. Dans le navigateur, les tests couvrent les déplacements synchronisés, la mort et la réapparition, la reconnexion et la latence, mais pas l'épisode entier.
- **Difficulté non mesurée.** Le pilote joue « parfaitement ». Le parcours prouve qu'une solution existe, pas que l'épisode est agréable ou équilibré pour des humains. L'épisode n'a pas encore été joué de bout en bout par des humains.
- **Rôles fixes à 3 et 4 joueurs.** Les joueurs 3 et 4 suivent l'équipe sans résoudre d'énigme. Le parcours prouve qu'ils ne bloquent pas la progression, pas que toutes les répartitions de rôles fonctionnent.
- **Persistance minimale.** La progression est un fichier JSON (`DATA_DIR/progress.json`), indexé par l'identifiant invité ou par le compte.
- **Comptes : tests automatiques avec un faux Supabase uniquement.** Le propriétaire du projet a activé un vrai projet Supabase, avec l'envoi d'e-mails par Brevo, et a confirmé le 3 décembre 2026 que « tout fonctionne ». Aucun test automatisé n'a tourné contre ce vrai projet : le réseau de développement ne peut pas l'atteindre. Les limites d'envoi et l'expiration des jetons n'ont donc pas été vérifiées. Pas de connexion Google pour l'instant.
- **Latence simulée.** Le test de latence passe par un proxy local ; aucune mesure sur un vrai réseau distant, ni avec perte de paquets.
- **Rendu headless.** En headless, le rendu tourne vers 20 images/s, ce qui ne reflète pas la fluidité réelle. La simulation reste à pas fixe de 60 Hz quel que soit le taux d'affichage.
- **Assets.**
  - Certaines poses viennent d'un découpage automatique des planches ; voir `art/checks/animations-contact.png`.
  - La herse, le pont-levis, le mur de glace de la poursuite et les particules sont dessinés en code faute d'asset dédié.
  - Les sons sont synthétisés (WebAudio), sans fichiers audio.
- **Épisode 2.**
  - Parcours complet prouvé dans la simulation seulement. Dans le navigateur, seuls sont testés : le début de partie, la cachette, les trois modes de piratage, le tapis roulant, la caisse portée et le fragment. Pas encore joué de bout en bout par des humains : la difficulté (fenêtres des caméras et des grilles cycliques, durée des piratages, vitesse des tapis) reste à régler.
  - Pas de plateformes mobiles ni d'allié au talkie-walkie (voir `documentation/GAME_DESIGN.md`).
  - Le garde et le chien marchent sur deux poses (marche et repos alternées) ; la caisse portée est dessinée par le jeu devant le héros, faute de pose dédiée « porter ».
  - Pas d'image fournie pour le terminal, le dépôt, les sols ni la police : remplacements décrits dans `documentation/ASSETS_EP02.md`.
  - Les nouveautés (épisode 2, choix d'épisode, `/health` avec `"episodes"`) ne sont pas encore déployées : il faut redéployer Railway puis Vercel.
- **Épisode 3.**
  - Parcours complet prouvé dans la simulation seulement. Dans le navigateur sont testés : la chaîne, le boulet, l'entraînement d'un coéquipier, creuser, l'uniforme, l'eau et l'affichage du monte-charge ; pas les barreaux ni les crochets à la main. Pas encore joué par des humains : longueur de la chaîne, portée des crochets, vitesse de l'eau et durée des barreaux restent à régler.
  - En ligne, chaque écran prévoit son propre joueur (chaîne et crochet compris) ; les autres et le boulet sont figés à leur dernière position connue. De petits à-coups sont possibles quand la chaîne est tendue (testé seulement en local, sans vraie latence).
  - Images provisoires : décors et gardien de l'épisode 2 ; boulet, pince, chaîne, barreaux, monte-charge, terre, étais, uniforme, lecteur, crochets et eau dessinés par le jeu. Liste des vraies images : `documentation/IMAGES_EP03.md`.
  - Pas encore déployé : il faut redéployer Railway puis Vercel.
