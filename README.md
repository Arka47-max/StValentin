# 💘 LoveGPT 3000

> Dans un monde en perpétuelle mutation, il est important de noter que l’amour mérite lui aussi sa transformation digitale. ✨🚀

Générateur de déclarations d’amour **100 % IA slop** pour la Saint-Valentin.
(Aucune vraie IA : des templates + du hasard, comme les vrais.)

## Pages

| URL | Contenu |
|---|---|
| `/` | Accueil + statistiques |
| `/generateur` | **Formulaire** : prénom, qualité, ton, niveau de slop (1–10) |
| `/mur` | Toutes les déclarations générées, avec bouton 💖 |
| `/jeu` | **Slop Obby d’Amour 3000** : jeu de parcours 3D (three.js) + classement |
| `/valentine.html` | Bonus : la page « Veux-tu être ma Valentine ? » |
| `/api/declarations` | Les déclarations en JSON |
| `/api/scores` | `GET` : top 10 · `POST` : enregistrer un score |

## Stack

- Node.js + Express
- **Pas de base de données** : tout est stocké dans `data/declarations.json` et `data/scores.json`
- Jeu 3D avec three.js, servi depuis `node_modules` (pas de CDN)
- Tests unitaires avec `node:test` + `supertest`

```
server.js            # point d'entrée (lit PORT)
src/app.js           # routes Express
src/slop.js          # générateur de slop + score de slop
src/validation.js    # validation du formulaire
src/store.js         # lecture / écriture du fichier JSON
src/views.js         # HTML des pages
src/scores.js        # classement du jeu (validation + calcul du score)
public/js/moteur.js  # moteur du jeu : niveau, physique, score (testé)
public/js/jeu.js     # rendu 3D three.js, contrôles, HUD
test/*.test.js       # tests unitaires
```

## Lancer en local

```bash
npm install
npm start      # http://localhost:3000
npm test       # 47 tests
```

## Le jeu

- **ZQSD / WASD / flèches** : se déplacer · **Espace** : sauter · **clic glissé** : caméra
- Boutons tactiles sur mobile
- 🟥 rouge = mortel (red flags, lasers de la friendzone) · 🟦 bleu = plateforme mobile · 🟪 rose = checkpoint
- Score = cœurs × 100 + bonus de temps − chutes × 25, **recalculé par le serveur**

## Déployer sur Render

1. Créer un compte sur https://render.com (« Sign in with GitHub »).
2. **New → Web Service**, puis choisir ce repo.
3. Branche : `main`. Language : `Docker` (le `Dockerfile` du repo est utilisé) ou `Node`
   avec Build Command `npm install` et Start Command `npm start`. Plan : `Free`.
4. **Deploy** et la magie opère ✨ (URL du type `https://lovegpt-3000.onrender.com`).

⚠️ Sur le plan gratuit, le disque de Render est éphémère : les déclarations
et les scores sont perdus à chaque redéploiement ou mise en veille (on revient aux données de `data/declarations.json` du repo).
Pour un projet d’école, c’est parfait.
