'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');
const request = require('supertest');
const { createApp } = require('../src/app');
const { createRng } = require('../src/slop');

function nouvelleApp() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'lovegpt-app-'));
  const dataFile = path.join(dir, 'data.json');
  const scoresFile = path.join(dir, 'scores.json');
  return { app: createApp({ dataFile, scoresFile, rng: createRng(1) }), dataFile, scoresFile };
}

test('les 3 pages répondent 200', async () => {
  const { app } = nouvelleApp();
  for (const url of ['/', '/generateur', '/mur', '/jeu']) {
    const res = await request(app).get(url);
    assert.equal(res.status, 200, url);
    assert.match(res.text, /LoveGPT/);
  }
});

test('la page bonus statique est servie', async () => {
  const { app } = nouvelleApp();
  await request(app).get('/valentine.html').expect(200);
});

test('POST valide crée une déclaration dans le JSON', async () => {
  const { app, dataFile } = nouvelleApp();
  const res = await request(app)
    .post('/generateur')
    .type('form')
    .send({ prenom: 'Camille', qualite: 'sourire', ton: 'quantique', niveau: '8' });
  assert.equal(res.status, 201);
  assert.match(res.text, /Score de slop/);
  const data = JSON.parse(fs.readFileSync(dataFile, 'utf8'));
  assert.equal(data.length, 1);
  assert.equal(data[0].prenom, 'Camille');

  const mur = await request(app).get('/mur');
  assert.match(mur.text, /Pour Camille/);
});

test('POST invalide renvoie 400 et n’écrit rien', async () => {
  const { app, dataFile } = nouvelleApp();
  const res = await request(app).post('/generateur').type('form').send({ prenom: '', ton: 'x', niveau: '99' });
  assert.equal(res.status, 400);
  assert.match(res.text, /obligatoire/);
  assert.equal(fs.existsSync(dataFile), false);
});

test('le HTML est échappé (pas de XSS)', async () => {
  const { app } = nouvelleApp();
  await request(app).post('/generateur').type('form')
    .send({ prenom: 'Zoé', qualite: '<img src=x onerror=alert(1)>', ton: 'poetique', niveau: '5' })
    .expect(201);
  const mur = await request(app).get('/mur');
  assert.doesNotMatch(mur.text, /<img src=x/);
  assert.match(mur.text, /&lt;img/);
});

test('liker une déclaration incrémente le compteur', async () => {
  const { app } = nouvelleApp();
  await request(app).post('/generateur').type('form')
    .send({ prenom: 'Léo', qualite: 'humour', ton: 'linkedin', niveau: '3' });
  const [d] = (await request(app).get('/api/declarations')).body;
  await request(app).post(`/mur/${d.id}/like`).expect(303);
  const [apres] = (await request(app).get('/api/declarations')).body;
  assert.equal(apres.likes, 1);
});

test('liker un id inconnu renvoie 404', async () => {
  const { app } = nouvelleApp();
  await request(app).post('/mur/inconnu/like').expect(404);
});

test('une page inconnue renvoie 404', async () => {
  const { app } = nouvelleApp();
  await request(app).get('/nimporte-quoi').expect(404);
});

test('les fichiers du jeu et three.js sont servis', async () => {
  const { app } = nouvelleApp();
  for (const url of ['/js/jeu.js', '/js/moteur.js', '/vendor/three/three.module.js']) {
    const res = await request(app).get(url);
    assert.equal(res.status, 200, url);
    assert.match(res.headers['content-type'], /javascript/);
  }
});

test('POST /api/scores enregistre un score recalculé par le serveur', async () => {
  const { app, scoresFile } = nouvelleApp();
  const res = await request(app).post('/api/scores')
    .send({ pseudo: 'Sacha', coeurs: 10, temps: 100, morts: 2, score: 999999 });
  assert.equal(res.status, 201);
  assert.equal(res.body.score, 1000 + 2000 - 50); // le score envoyé par le client est ignoré
  const data = JSON.parse(fs.readFileSync(scoresFile, 'utf8'));
  assert.equal(data[0].pseudo, 'Sacha');

  const top = await request(app).get('/api/scores');
  assert.equal(top.body[0].score, 2950);
  const page = await request(app).get('/jeu');
  assert.match(page.text, /Sacha — 2950/);
});

test('POST /api/scores invalide renvoie 400 avec les erreurs', async () => {
  const { app, scoresFile } = nouvelleApp();
  const res = await request(app).post('/api/scores').send({ pseudo: '', coeurs: 'x', temps: 1, morts: -3 });
  assert.equal(res.status, 400);
  assert.deepEqual(Object.keys(res.body.erreurs).sort(), ['coeurs', 'morts', 'pseudo', 'temps']);
  assert.equal(fs.existsSync(scoresFile), false);
});

test('le pseudo est échappé dans la page du jeu', async () => {
  const { app, scoresFile } = nouvelleApp();
  fs.writeFileSync(scoresFile, JSON.stringify([{ id: '1', date: '2026-01-01', pseudo: '<script>x</script>', score: 5, temps: 10 }]));
  const page = await request(app).get('/jeu');
  assert.doesNotMatch(page.text, /<script>x<\/script>/);
});
