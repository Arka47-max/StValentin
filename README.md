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
| `/tests` | **Rapport des tests unitaires** (généré à chaque déploiement) |
| `/jeu` | **Slop Tycoon ∞** : tycoon + obby infini en 3D, **multijoueur** en temps réel |
| `/valentine.html` | Bonus : la page « Veux-tu être ma Valentine ? » |
| `/api/declarations` | Les déclarations en JSON |
| `/ws` | WebSocket du multijoueur |

## Stack

- Node.js + Express
- **Pas de base de données** : tout est stocké dans `data/declarations.json` et `data/joueurs.json`
- Jeu 3D avec three.js (servi depuis `node_modules`, pas de CDN) et multijoueur avec WebSocket (`ws`)
- Tests unitaires avec `node:test` + `supertest`

```
server.js            # point d'entrée (lit PORT)
src/app.js           # routes Express
src/slop.js          # générateur de slop + score de slop
src/validation.js    # validation du formulaire
src/store.js         # lecture / écriture du fichier JSON
src/views.js         # HTML des pages
src/rapport.js       # lecture du rapport des tests pour la page /tests
src/economie.js      # économie du tycoon : prix, revenus, renaissance (testé)
src/multijoueur.js   # serveur WebSocket : joueurs, parcelles, sauvegarde JSON
public/shared/monde.js  # le monde (hub, parcelles, obby infini), partagé serveur/navigateur
public/js/moteur.js  # physique : déplacements, collisions, zones (testé)
public/js/jeu.js     # rendu 3D three.js, réseau, contrôles, HUD
test/*.test.js       # tests unitaires
scripts/rapport-tests.js  # rapport des tests en ligne de commande
```

## Lancer en local

```bash
npm install
npm start      # http://localhost:3000
npm test       # 110 tests
npm run rapport  # rapport détaillé + couverture du code (enregistré dans rapport-tests.txt)
```

Sous Windows, double-cliquer sur `rapport-tests.cmd` lance les tests et affiche le rapport.

## Le jeu : Slop Tycoon ∞

- **Tycoon** : chaque joueur reçoit une parcelle (8 max). Ses droppers font tomber des LoveCoins sur un
  tapis roulant ; on marche sur le bouton vert pour **collecter** la banque.
- **Boutons d’achat** : Dropper +1, Upgrader IA ×2, Tapis turbo, et **Renaissance IA** (remise à zéro
  contre un multiplicateur permanent : progression infinie).
- **Obby infini** : généré à l’infini, de plus en plus dur ; chaque checkpoint paie de plus en plus.
- **Multijoueur** : on voit les autres joueurs en direct, leurs parcelles, leurs emotes slop.
- **Sauvegarde** : la progression est gardée dans `data/joueurs.json` (un jeton dans le navigateur
  permet de la retrouver).
- **Anti-triche** : le serveur calcule l’argent, vérifie qu’on est bien sur le bouton ou le checkpoint.
- Contrôles : **ZQSD / WASD / flèches**, **Espace** pour sauter, **clic glissé** et **molette** pour la caméra,
  boutons tactiles sur mobile.

## Rapport des tests sur le site

Pendant le déploiement, le `Dockerfile` lance `npm run rapport`. Le rapport obtenu
(`rapport-tests.txt`) est affiché sur la page **/tests** : verdict, couverture du code
et détail de chaque test. Un test rouge n’empêche pas le déploiement, mais il apparaît en rouge sur la page.

## Déployer sur Render

1. Créer un compte sur https://render.com (« Sign in with GitHub »).
2. **New → Web Service**, puis choisir ce repo.
3. Branche : `main`. Language : `Docker` (le `Dockerfile` du repo est utilisé) ou `Node`
   avec Build Command `npm install` et Start Command `npm start`. Plan : `Free`.
4. **Deploy** et la magie opère ✨ (URL du type `https://lovegpt-3000.onrender.com`).

⚠️ Sur le plan gratuit, le disque de Render est éphémère : les déclarations
et la progression des joueurs sont perdues à chaque redéploiement ou mise en veille (on revient aux données de `data/declarations.json` du repo).
Pour un projet d’école, c’est parfait.
