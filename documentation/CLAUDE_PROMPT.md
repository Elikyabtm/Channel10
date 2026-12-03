# Prompt à transmettre à Claude Code
Tu es lead développeur de CHANNEL 10. Lis GAME_DESIGN.md et ASSETS.md et inspecte les fichiers fournis avant de coder. Construis un véritable jeu de plateforme 2D cartoon en ligne, pas une maquette, sans 3D. Interface en français.

Architecture : monorepo npm workspaces, apps/web (Next.js, TypeScript, Phaser 3 chargé côté client uniquement), apps/server (Node, Colyseus, simulation autoritaire), packages/shared (types, protocole, géométrie des niveaux). Client Vercel, serveur WebSocket persistant Railway; ne pas héberger le serveur temps réel dans une fonction Vercel. Vérifie les versions compatibles. Pas de secrets dans le client. Fournis .env.example, README et commandes locales. Supabase optionnel après prototype pour profils et progression; ne bloque pas les parties invitées.

Phase 1 : implémente un parcours test jouable, caméra latérale, collisions, gravité, saut, coyote time, contrôles ZQSD/WASD/flèches, espace, E interaction, F entraide. Utilise les assets fournis et inspecte leur alpha; si un sprite est inutilisable, utilise une texture provisoire clairement signalée, sans prétendre qu'il est final. Les fonds sont décoratifs; terrain et hitboxes séparés.

Phase 2 : lobby privé avec code, choix unique des quatre avatars, état prêt, hôte, lancement 2 à 4 joueurs. Serveur valide les entrées, vitesse, sauts, collisions, interactions et progression; tick fixe, snapshots, interpolation distante, prédiction/réconciliation locale si nécessaire. Même géométrie côté client/serveur; Phaser Arcade Physics ne doit pas constituer une seconde autorité divergente. Reconnexion, départ de joueur, transfert hôte, délai de grâce et réinitialisation propre. Limiter les messages, valider les entrées. Pas de faux multijoueur ni bots par défaut.

Phase 3 : boutons simultanés, leviers persistants, caisse transportable, aide à franchir un obstacle, checkpoints et réanimation. Prévoir un chemin valide pour 2, 3 et 4 joueurs et éviter les softlocks.

Phase 4 : réaliser les six zones du premier épisode décrites dans GAME_DESIGN.md. Froid et chaleur partagée, pont-levis, pièges, glace fragile, poursuite finale. Configurations de niveaux data-driven. Portail validé par serveur; fragment et progression enregistrés. Les épisodes 2 à 10 restent verrouillés et indiqués à venir, sans faux niveaux.

Phase 5 : logo SVG, TV rétro et UI codés (ne pas aplatir les maquettes), HUD, menus, pause locale sans figer les autres, écran résultats, effets Phaser, son optionnel avec réglage. Accessibilité clavier, responsive desktop, performance, chargement des textures.

Tests : build/typecheck, tests simulation et règles de coopération, tests 2/3/4 clients réels dans des contextes navigateur distincts, déconnexion/reconnexion, mort/checkpoint, victoire, latence, collisions et impossibilité de débloquer un niveau par simple message client. Documente les tests effectivement exécutés et les limites. Commence par les phases 1 et 2, puis avance par incréments vérifiables. Ne prétends pas avoir déployé sans preuve.
