# Activer les comptes joueurs (Supabase)

Les comptes sont facultatifs. Sans eux, tout le monde joue en invité et la progression reste sur l'appareil.
Avec eux, un joueur crée un compte (pseudo, e-mail, mot de passe) et retrouve ses fragments sur tous ses appareils.

Les noms de menus Supabase ci-dessous sont ceux de fin 2026 ; ils peuvent légèrement changer.

## 1. Créer le projet
1. Sur https://supabase.com : « Start your project », se connecter (avec GitHub, par exemple).
2. « New project » : un nom (`channel10`), un mot de passe de base de données (à garder pour soi ; le jeu ne s'en sert pas) et une région proche des joueurs (Europe, par exemple).
3. Attendre 1 à 2 minutes que le projet soit prêt.

## 2. Régler la connexion par e-mail
- **Authentication → Sign In / Providers → Email** : activé (c'est le réglage par défaut).
  - « Confirm email » activé : le joueur doit cliquer sur un lien reçu par e-mail avant de pouvoir se connecter.
  - Désactivé : connexion immédiate après la création du compte.
- **Authentication → URL Configuration** :
  - « Site URL » : l'adresse Vercel du jeu, par exemple `https://channel10.vercel.app`.
  - « Redirect URLs » : ajouter la même adresse, plus `http://localhost:3000` pour le développement.
  - Les liens « confirmer mon adresse » et « mot de passe oublié » ramènent à ces adresses. Une adresse absente de la liste est refusée.

## 3. Les e-mails (confirmation et mot de passe oublié)
**Important :** le service d'e-mail fourni par défaut par Supabase sert uniquement aux essais. Il n'envoie qu'aux adresses des membres de l'équipe du projet, et seulement quelques e-mails par heure.
- Pour tester seul avec ta propre adresse, il suffit.
- Pour de vrais joueurs, il faut brancher un service d'envoi (SMTP) dans **Authentication → Emails → SMTP Settings**. Options gratuites : Brevo (sans nom de domaine), ou Resend (nom de domaine à vérifier).
- Sans SMTP, tu peux désactiver « Confirm email » : l'inscription marche alors sans e-mail. Le **mot de passe oublié**, lui, a toujours besoin d'envoyer un e-mail.

Les textes des e-mails se modifient dans **Authentication → Emails → Templates** : « Confirm signup » et « Reset password ». On peut les traduire en français.

## 4. Récupérer les deux valeurs publiques
**Project Settings → API Keys** (ou bouton « Connect ») :
- **Project URL** : `https://xxxxxxxx.supabase.co`.
- **Clé publique** : `anon` (ancienne) ou `publishable` (`sb_publishable_…`).
- **Ne jamais utiliser** la clé `service_role` ni la clé `secret` : le jeu n'en a pas besoin.

## 5. Les donner au jeu
- **Vercel** (Settings → Environment Variables), puis redéployer :
  - `NEXT_PUBLIC_SUPABASE_URL` = Project URL
  - `NEXT_PUBLIC_SUPABASE_ANON_KEY` = clé publique
  - Ces deux valeurs sont prévues pour être publiques : l'avertissement de Vercel sur le préfixe `NEXT_PUBLIC_` peut être ignoré.
- **Railway** (service → Variables), puis redéployer :
  - `SUPABASE_URL` = Project URL
  - `SUPABASE_ANON_KEY` = clé publique

## 6. Vérifier
1. Ouvre `https://<serveur>.up.railway.app/health` : `features` doit contenir `"accounts"`.
2. Sur le jeu : menu **Compte** → **Créer un compte**. Si « Confirm email » est actif, clique sur le lien reçu par e-mail.
3. Connecte-toi : le menu affiche « Connecté : pseudo ».
4. Teste **Mot de passe oublié ?** :
   - saisis ton e-mail, puis « Recevoir le lien » ;
   - ouvre le lien reçu : l'écran « Nouveau mot de passe » s'ouvre ;
   - choisis un nouveau mot de passe, puis enregistre.
5. Dans Supabase, **Authentication → Users** liste les comptes créés.

## Fonctionnement
- **Inscription et connexion.** Elles se font directement entre le navigateur et Supabase. Le jeu ne voit jamais le mot de passe.
- **Vérification par le serveur.** En rejoignant une partie, le navigateur envoie son jeton de connexion au serveur de jeu. Le serveur le fait vérifier par Supabase (`/auth/v1/user`), et refuse l'entrée si le jeton est faux ou expiré.
- **Enregistrement des victoires.** Une victoire validée par le serveur est enregistrée sur le compte. Les fragments sont stockés par le serveur de jeu (fichier sur le volume Railway), pas dans Supabase.
- **Progression invitée.** À la première connexion depuis un appareil, la progression gagnée en invité sur cet appareil est ajoutée au compte.
- **Mot de passe oublié.** Supabase envoie un lien à usage unique qui ramène sur le jeu. L'écran « Nouveau mot de passe » s'ouvre alors tout seul. Par sécurité, le message est le même que l'adresse existe ou non.
