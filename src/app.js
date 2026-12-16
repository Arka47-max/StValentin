'use strict';

const path = require('path');
const express = require('express');
const { createStore } = require('./store');
const { validerFormulaire } = require('./validation');
const { genererDeclaration, scoreSlop } = require('./slop');
const { lireRapport } = require('./rapport');
const views = require('./views');

function createApp({
  dataFile = path.join(__dirname, '..', 'data', 'declarations.json'),
  rapportFile = path.join(__dirname, '..', 'rapport-tests.txt'),
  rng = Math.random,
} = {}) {
  const app = express();
  const store = createStore(dataFile);

  app.use(express.urlencoded({ extended: false }));
  app.use(express.json());
  app.use(express.static(path.join(__dirname, '..', 'public')));
  // three.js servi depuis node_modules (pas de CDN)
  app.use('/vendor/three', express.static(path.dirname(require.resolve('three'))));

  app.get('/', (req, res) => {
    const toutes = store.toutes();
    const total = toutes.length;
    const likes = toutes.reduce((s, d) => s + (d.likes || 0), 0);
    const slopMoyen = total ? Math.round(toutes.reduce((s, d) => s + (d.score || 0), 0) / total) : 0;
    res.send(views.accueil({ total, likes, slopMoyen }));
  });

  app.get('/generateur', (req, res) => res.send(views.generateur()));

  app.post('/generateur', (req, res) => {
    const { ok, erreurs, valeurs } = validerFormulaire(req.body);
    if (!ok) return res.status(400).send(views.generateur({ valeurs: req.body, erreurs }));
    const texte = genererDeclaration(valeurs, rng);
    const resultat = store.ajouter({ ...valeurs, texte, score: scoreSlop(texte) });
    res.status(201).send(views.generateur({ valeurs, resultat }));
  });

  app.get('/mur', (req, res) => res.send(views.mur(store.toutes())));

  app.post('/mur/:id/like', (req, res) => {
    if (!store.liker(req.params.id)) return res.status(404).send(views.introuvable());
    res.redirect(303, '/mur');
  });

  app.get('/jeu', (req, res) => res.send(views.jeu()));

  // Rapport des tests unitaires, généré pendant le déploiement (voir Dockerfile)
  app.get('/tests', (req, res) => res.send(views.tests(lireRapport(rapportFile))));

  // Petite API JSON, pratique pour tester
  app.get('/api/declarations', (req, res) => res.json(store.toutes()));

  app.use((req, res) => res.status(404).send(views.introuvable()));

  return app;
}

module.exports = { createApp };
