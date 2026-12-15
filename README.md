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
| `/valentine.html` | Bonus : la page « Veux-tu être ma Valentine ? » |
| `/api/declarations` | Les données en JSON |

## Stack

- Node.js + Express
- **Pas de base de données** : tout est stocké dans `data/declarations.json`
- Tests unitaires avec `node:test` + `supertest`

```
server.js            # point d'entrée (lit PORT)
src/app.js           # routes Express
src/slop.js          # générateur de slop + score de slop
src/validation.js    # validation du formulaire
src/store.js         # lecture / écriture du fichier JSON
src/views.js         # HTML des pages
test/*.test.js       # tests unitaires
```

## Lancer en local

```bash
npm install
npm start      # http://localhost:3000
npm test       # 27 tests
```

## Déployer sur Render

1. Créer un compte sur https://render.com (« Sign in with GitHub »).
2. **New → Web Service**, puis choisir ce repo.
3. Branche : `main`. Language : `Docker` (le `Dockerfile` du repo est utilisé) ou `Node`
   avec Build Command `npm install` et Start Command `npm start`. Plan : `Free`.
4. **Deploy** et la magie opère ✨ (URL du type `https://lovegpt-3000.onrender.com`).

⚠️ Sur le plan gratuit, le disque de Render est éphémère : les déclarations ajoutées
sont perdues à chaque redéploiement ou mise en veille (on revient aux données de `data/declarations.json` du repo).
Pour un projet d’école, c’est parfait.
