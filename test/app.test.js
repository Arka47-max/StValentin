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
  return { app: createApp({ dataFile, rng: createRng(1) }), dataFile };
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
  for (const url of ['/js/jeu.js', '/js/moteur.js', '/shared/monde.js', '/vendor/three/three.module.js']) {
    const res = await request(app).get(url);
    assert.equal(res.status, 200, url);
    assert.match(res.headers['content-type'], /javascript/);
  }
});

test('la page du jeu charge le monde, three.js et le formulaire de pseudo', async () => {
  const { app } = nouvelleApp();
  const res = await request(app).get('/jeu');
  assert.match(res.text, /\/shared\/monde\.js/);
  assert.match(res.text, /importmap/);
  assert.match(res.text, /id="form-pseudo"/);
});
