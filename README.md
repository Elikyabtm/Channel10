# CHANNEL 10

Jeu de plateforme 2D cartoon, **en solo ou en coopération en ligne de 2 à 4 joueurs**. L'interface reprend les codes d'une plateforme de streaming ; chaque épisode est une chaîne.
Épisodes jouables : **1. Winter is Coming** et **2. Bella Ciao** (6 zones chacun). L'épisode N s'ouvre quand l'épisode N-1 est terminé (vérifié par le serveur). Épisodes 3 à 10 : affichés « à venir ». Chaque épisode a ses propres mécaniques ; voir [documentation/GAME_DESIGN.md](documentation/GAME_DESIGN.md).

## Architecture

```
apps/web        Next.js 15.5 + React 19 + Phaser 3 (client uniquement, ssr:false) — déployable sur Vercel
apps/server     Node + Colyseus 0.16 — serveur temps réel AUTORITAIRE (WebSocket persistant, Railway)
packages/shared Simulation déterministe partagée : physique, règles coop, niveaux, protocole,
                systèmes propres aux épisodes (src/systems : alerte, détection, lasers, piratage…)
tools/          prepare_assets.py : découpe/nettoyage des assets sources -> apps/web/public/assets
art/source      Assets originaux (non servis)        art/checks : planches de contrôle visuelles
tests/e2e       Tests navigateurs réels (Playwright) contre un vrai serveur
documentation/  Game design, assets, cahier des charges
```

**Réseau.** Le serveur simule le monde à 60 Hz (`packages/shared/src/world.ts`) et consomme au plus une entrée par joueur et par tick (file bornée). Les clients n'envoient que des *entrées* (bits de touches numérotés), jamais de positions ni d'événements de jeu. Le serveur diffuse un instantané toutes les 3 ticks (20 Hz).
Côté client : prédiction locale du joueur avec le **même code** que le serveur (`stepPlayerMovement`), réconciliation par rejeu des entrées non acquittées, lissage de l'erreur visuelle, interpolation des autres entités (110 ms de retard). Phaser ne fait que le rendu : aucune physique Arcade.

**Autorité.** Plaques, leviers, caisses, ponts, glace, ennemis, dégâts, chaleur, checkpoints, réanimation, portail de fin de zone et victoire sont décidés par le serveur. La progression (fragments, étoiles, temps) n'est enregistrée qu'à la victoire validée par la simulation serveur. Les messages inconnus sont ignorés, le débit est limité (90 msg/s, expulsion code 4002 en cas d'abus).

**Salon.** Salon privé à code de 5 caractères, avatars uniques (Aya, Naïl, Anna, Tom), état prêt, hôte (transfert automatique), lancement de 2 à 4 joueurs. Déconnexion : délai de grâce de 30 s (le joueur est « absent », son personnage est figé), reprise automatique même après rechargement de la page (jeton en `sessionStorage`). S'il reste moins de 2 joueurs, retour propre au salon.

**Interface.** Accueil façon plateforme de streaming :
- barre du haut : Accueil, Épisodes, Multijoueur, Options, Compte ;
- grande bannière de l'épisode à la une (« Jouer en solo », « Jouer à plusieurs », « Plus d'infos ») ;
- rangées « Les 10 chaînes » (classement), zones de l'épisode 1 et héros ;
- fenêtre d'épisode : résumé, record et liste des zones ;
- solo : écran « Qui joue ? » (choix du héros, puis pseudo).

Les textes des épisodes sont dans `apps/web/src/lib/catalog.ts`. Tant que les visuels définitifs manquent, l'épisode 1 utilise un décor du jeu et les autres un dégradé. Pour ajouter une image : la déposer dans `apps/web/public/assets/ui/` (par exemple `ep02-affiche.png`) et l'inscrire dans `UI_ART`.

**Solo.** « Solo » : pseudo et personnage sur un seul écran, puis « Jouer ». La partie démarre directement, sans salon : le client crée un salon d'un seul joueur et le lance aussitôt. Ce salon solo est privé : personne ne peut le rejoindre. Il est simulé par le même serveur autoritaire, donc le fragment gagné est enregistré.
- Le monde reçoit l'interrupteur virtuel `$solo` (`SOLO_SWITCH`), et les niveaux s'en servent dans leurs conditions pour leurs variantes solo, par exemple `active: { any: [{ on: 'lv1' }, { on: SOLO_SWITCH }] }`.
- Pas d'état « à terre » : une mort renvoie directement au checkpoint.
- La pause fige la simulation serveur, et la partie est aussi figée pendant une déconnexion.

**Checkpoints.** Drapeaux et braseros allumés servent de points de reprise (jamais en arrière). Mourir avec la torche la rend au joueur à sa réapparition. Une torche tombée revient au dernier brasero allumé. Le menu pause propose « Revenir au dernier checkpoint » (message `cp`, validé par la simulation : vivant, hors poursuite, une fois toutes les 3 s).

**Invités et comptes.** Aucun compte requis : un identifiant de profil anonyme est stocké en `localStorage`.
Les comptes (menu « Compte », e-mail et mot de passe via Supabase Auth, avec « mot de passe oublié ») sont facultatifs. Avec un compte, la progression suit le joueur d'un appareil à l'autre.
- Le client envoie son jeton d'accès en rejoignant un salon. Le serveur le vérifie auprès de Supabase (`GET /auth/v1/user`, résultat gardé 1 min) et refuse un jeton invalide. Une victoire est alors enregistrée sous `user:<id>` au lieu du profil invité.
- À la connexion, la progression invitée de l'appareil est fusionnée dans le compte (`POST /progress/claim`), sans rien perdre.
- La progression reste dans le fichier du serveur (`DATA_DIR`). Supabase ne sert qu'à l'identité : ni table ni clé secrète.

## Commandes locales

Prérequis : Node ≥ 20.9 (testé avec Node 22), npm 10.

```bash
npm install
```

```bash
npm run dev
```

Ouvre le client sur http://localhost:3000 et le serveur sur ws://localhost:2567. Pour jouer à plusieurs en local, ouvrez plusieurs fenêtres (dont une en navigation privée, pour avoir un profil distinct).

```bash
npm run typecheck
```

```bash
npm test
```

Tests unitaires de simulation/coop (vitest) et tests serveur avec de vrais clients Colyseus.

```bash
npm run test:e2e
```

Tests en navigateurs réels ; nécessite `npm run dev` (ou les builds de production) déjà lancé. Options : `--only=<texte>`, `BASE_URL=…`.
Le test des comptes est ignoré si le serveur n'a pas de Supabase. Pour le lancer sans vrai projet, utiliser le faux Supabase fourni :

```bash
node tests/e2e/fake-supabase.mjs
```

```bash
SUPABASE_URL=http://localhost:54329 SUPABASE_ANON_KEY=cle-publique-test NEXT_PUBLIC_SUPABASE_URL=http://localhost:54329 NEXT_PUBLIC_SUPABASE_ANON_KEY=cle-publique-test npm run dev
```

```bash
npm run build
```

```bash
npm run assets
```

Régénère `apps/web/public/assets` et `manifest.json` depuis `art/source` (Python 3 + Pillow).

### Contrôles

| Action | Touches |
| --- | --- |
| Bouger | Q/D, A/D, ← / → |
| Sauter | Espace, Z/W, ↑ |
| Grimper / descendre | Z/W/↑, S/↓ (échelles) ; S + Espace traverse une plateforme |
| Interagir (levier, caisse, torche, terminal, panneau, butin, conduit) | E |
| Se cacher (épisode 2, derrière un bureau ou une palette) | S/↓ maintenu, immobile |

**Téléphone et tablette** : commandes à l'écran dès que l'appareil est tactile (ou avec `?touch=1`) : stick à gauche (bouger, grimper, s'accroupir, flèches du piratage), boutons **Saut**, **E** (agir) et **F** (aider) à droite. Le jeu se joue en paysage : en portrait, une invite demande de tourner le téléphone ; en plein écran, Android garde le paysage. Les astuces remplacent les touches du clavier par les commandes tactiles.
| Pirater un terminal (épisode 2) | flèches dans l'ordre affiché ; E ou saut pour abandonner |
| Coopération (courte échelle) | F |
| Pause locale (ne fige pas les autres), retour à l'accueil | Échap, P ou bouton « ☰ Menu » en haut à droite |
| Plein écran | automatique à la première touche ou au premier clic ; bouton en haut à droite, menu pause ; Échap pour sortir |
| Manette (disposition standard) | stick gauche ou croix : bouger / grimper / pirater ; A : sauter ; X ou B : interagir ; Y : entraide ; Start : pause |

Options d'accessibilité : intensité des tremblements de caméra (0 à 100 %) et « Réduire les flashs » (teinte légère au lieu des éclairs plein écran ; dans tous les cas, au plus 3 éclairs par seconde).

### Aperçu développeur

`http://localhost:3000/?dev=1&zone=N` (N = 0 à 5) lance la zone N de l'épisode 1 hors ligne via « Entraînement » ; ajouter `&ep=2` ou `&ep=3` pour les épisodes 2 et 3. Avec `?dev=1`, le menu affiche cette entrée « Entraînement », un outil de développement absent du menu public : il permet de tester sans serveur. Uniquement pour l'inspection visuelle : en ligne, le serveur impose l'ordre des zones.
`?server=wss://hote` force l'URL du serveur temps réel (utilisé par le test de latence).

## Déploiement

> Déployé le 3 décembre 2026 : client sur Vercel, serveur sur Railway. Les réglages ci-dessous sont ceux qui ont fonctionné.

**Serveur → Railway** (service Node persistant, jamais une fonction Vercel) :
- Réglages à saisir dans l'interface Railway (Settings du service ; Root Directory vide)
- Build : `npm run build -w @channel10/server`
- Start : `npm start -w @channel10/server`
- Healthcheck Path : `/health` ; Serverless désactivé (les parties WebSocket doivent rester ouvertes)
- Variables (voir `apps/server/.env.example`) : `PORT=8080` (même port que celui du domaine public), `ALLOWED_ORIGINS=https://votre-app.vercel.app`, `DATA_DIR=/data` avec un **volume** monté sur `/data` pour conserver la progression.
- Contrôle : `GET /health` renvoie `{"ok":true, …, "version":"<commit>", "features":["solo","checkpoint","episodes"], "unlockAll":false}` (plus `"accounts"` si les comptes sont configurés). Sans `"episodes"`, le serveur déployé ne connaît pas encore l'épisode 2 : le redéployer.
- `UNLOCK_ALL_EPISODES=1` (facultatif, démonstration ou tests) ouvre tous les épisodes jouables sans avoir terminé le précédent. À laisser vide en production.

**Comptes → Supabase** (facultatif ; sans ces variables, tout le monde joue en invité). Guide détaillé, e-mails compris : [documentation/COMPTES.md](documentation/COMPTES.md).
1. Créer un projet sur supabase.com (offre gratuite).
2. Authentication → Sign In / Providers : laisser « Email » activé. Garder « Confirm email » pour exiger la confirmation de l'adresse.
3. Authentication → URL Configuration : « Site URL » = l'adresse Vercel du jeu, pour que le lien de confirmation y ramène.
4. Project Settings → API Keys : copier l'URL du projet et la clé publique (`anon` ou `publishable`). Jamais la clé `service_role` / `secret`.
5. Vercel : `NEXT_PUBLIC_SUPABASE_URL` et `NEXT_PUBLIC_SUPABASE_ANON_KEY`. Railway : `SUPABASE_URL` et `SUPABASE_ANON_KEY`, mêmes valeurs. Redéployer les deux.
6. Contrôle : `/health` contient `"accounts"` dans `features`.

**Client → Vercel** :
- Root directory : `apps/web` (Vercel détecte Next.js ; les workspaces npm sont installés depuis la racine).
- Variables : `NEXT_PUBLIC_SERVER_URL=wss://votre-serveur.up.railway.app`, et pour les comptes les deux variables Supabase ci-dessus. Aucune n'est secrète.
- Garder « Include files outside the root directory » activé (le client importe `packages/shared`). `apps/web` déclare lui-même `typescript` : sans lui, Next.js ignore `tsconfig.json` et l'alias `@/` ne se résout pas.
- Sans serveur temps réel joignable, le menu et l'entraînement solo fonctionnent ; le multijoueur affiche une erreur de connexion.

## Ajouter un épisode

Un épisode n'est pas un changement de décor : il réutilise des systèmes existants et en apporte au moins un nouveau. Le plan des épisodes 3 à 10 (systèmes réutilisés, mécaniques nouvelles, hausse de difficulté) est dans `packages/shared/src/levels/roadmap.ts`.

1. **Systèmes.** Les mécaniques propres à un épisode sont des modules `EpisodeSystem` (`packages/shared/src/systems/`) branchés sur la simulation par des points d'entrée : `reset`, `checkpointReset` (alarme), `interact` (E), `busyInput` (touches d'un joueur occupé, ex. piratage), `freezes`, `drop`, `step`, `snapshot` (état diffusé aux clients dans `snapshot.sys`). Les règles pures (cônes de vision, lasers, séquences de piratage…) sont dans `systems/rules.ts`, partagées avec le client. Un nouveau système s'inscrit dans `systems/registry.ts`.
2. **Zones.** `packages/shared/src/levels/epXX/zones.ts`, décrites par le `ZoneBuilder` (`ground`, `block`, `plat`, `pit`, `add(...)` pour les entités). Les conditions (`on`/`all`/`any`/`not`, `$solo`, `$p2`…`$p4` selon l'effectif) relient interrupteurs, terminaux et panneaux aux portes, lasers et échelles.
3. **Inscription.** `levels/index.ts` : `systems` (liste des systèmes actifs), `art` (préfixe des images de décor, ex. `ep02`), `skin` (tenue des héros), puis `available: true` dans `EPISODES` (`constants.ts`).
4. **Assets.** `art/source/levels/NN-nom/…` et `art/source/characters/<héros>/epNN/…`, découpe déclarée dans `tools/prepare_assets.py`, puis `npm run assets`. Les tenues apparaissent dans `manifest.json` sous `skins.epNN` ; le client choisit automatiquement la tenue de l'épisode (même héros, vêtements différents) et reprend les poses manquantes à partir des poses existantes.
5. **Solo.** Chaque obstacle qui exige plusieurs joueurs a une variante solo ; l'épisode doit être terminable seul.
6. **Tests.** Un test par mécanique nouvelle et un parcours complet en solo, à 2, 3 et 4 joueurs avec de vraies entrées (`test/pilot.ts`), sans alarme ni téléportation.

Le rendu d'un nouveau type d'entité (ex. caméra, laser) s'ajoute dans `apps/web/src/game/PlayScene.ts`, et sa jauge éventuelle dans `GameView.tsx`.

## Tests et limites

Voir [TESTS.md](TESTS.md) pour la liste des tests réellement exécutés, leurs résultats et les limites connues.
