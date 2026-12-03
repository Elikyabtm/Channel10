# CHANNEL 10 — Ten worlds. One way out.
Jeu navigateur 2D cartoon en vue latérale, coopération en ligne 2 à 4 joueurs ou partie solo, progression linéaire. Des amis aspirés par une télévision doivent réunir dix fragments de télécommande pour échapper à The Director. Avatars Aya, Naïl, Léa, Tom.

## Épisodes
1. Winter is Coming (Game of Thrones) : froid, torches, ponts, glace, poursuite.
2. Bella Ciao (La Casa de Papel) : butin, lasers fictifs, coopération.
3. The Escape (Prison Break) : gardiens, cachettes, diversion.
4. The Other Side (Stranger Things) : dimensions parallèles.
5. Player 456 (Squid Game) : mémoire, timing, plateformes.
6. Don't Look Back (The Walking Dead) : bruit, barricades, sauvetage.
7. The Last Card (Alice in Borderland) : indices distribués, logique, chrono.
8. Nevermore (Wednesday) : enquête, passages secrets.
9. Blood Moon (The Vampire Diaries) : capacités complémentaires des humains et des vampires, protections magiques, lumière du soleil, rituel final.
10. The Last Hope (The 100) : survie post-apocalyptique, radiations, gestion des ressources, coopération, fuite finale vers l'espace avant Praimfaya.

Progression linéaire : chaque épisode terminé rapporte un fragment de télécommande et débloque la chaîne suivante. The Director reste l'antagoniste de toute la série ; le dixième fragment, récupéré à la fin de The Last Hope, complète la télécommande et permet de quitter la télévision.

Priorité de développement : l'épisode 1 d'abord (finition, équilibrage 2-4 joueurs), puis les épisodes suivants dans l'ordre.

## Épisode 1
Forêt : tutoriel, sauts, caisse et entraide. Village : froid et torche partagée. Forteresse : leviers et pont-levis. Souterrains : pièges et patrouilles. Lac : glace fragile. Mur : poursuite et portail. Checkpoints entre zones. Victoire quand tous les joueurs actifs atteignent le portail. Mort : réanimation possible puis checkpoint; équipe éliminée : reprise de zone. Adapter les mécanismes à 2, 3 ou 4 joueurs sans blocage.

**Torche, braseros et checkpoints (épisode 1).**
- Un brasero allumé réchauffe et sert de point de reprise (seulement s'il est plus avancé que le checkpoint actuel). Au Village, les trois braseros ouvrent aussi la porte.
- Un joueur qui meurt avec la torche la retrouve en réapparaissant, sauf si un coéquipier l'a ramassée entre-temps.
- Une torche tombée dans l'eau ou le vide revient au dernier brasero allumé avec elle, sinon à sa place de départ.
- Menu pause : « Revenir au dernier checkpoint » pour un joueur bloqué. Validé par le serveur : joueur vivant, hors poursuite, au plus une fois toutes les 3 s. La torche suit le joueur, une caisse portée est posée.
- Ennemis : l'épisode 1 garde des ennemis simples (un saut suffit, sauf les guerriers de glace : deux). Des ennemis plus résistants sont prévus pour les épisodes suivants.

## Mode solo
Le jeu se joue aussi seul, sans bot ni coéquipier contrôlé par l'ordinateur.
- **Mêmes niveaux :** chaque obstacle qui exige plusieurs joueurs a une variante solo, décrite dans les données du niveau. Par exemple, l'échelle de corde est déjà déroulée au lieu de demander une courte échelle, et une seule plaque suffit au lieu de deux.
- **Mort :** personne ne peut relever le joueur. Sans cœurs, il revient directement au checkpoint et garde les leviers déjà activés. Dans la poursuite, s'il est rattrapé par le front de glace, la zone recommence.
- **Pause :** elle fige vraiment la partie.
- **Progression :** une victoire en solo rapporte le fragment comme en coop.

## Interface
TV rétro violet sombre, logo SVG, menus HTML/CSS, lobby avec code, sélection avatar, dix chaînes verrouillées progressivement, HUD, pause locale, résultats, transitions glitch. Voir references/ui-concept.png (maquette, pas interface à intégrer comme image).

Les références aux séries sont provisoires pour un prototype privé; avant publication, obtenir les droits nécessaires ou remplacer les éléments protégés par des univers originaux.
