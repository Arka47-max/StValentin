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
  const rapportFile = path.join(dir, 'rapport-tests.txt');
  return { app: createApp({ dataFile, rapportFile, rng: createRng(1) }), dataFile, rapportFile };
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

test('/api/declarations renvoie du JSON trié du plus récent au plus ancien', async () => {
  const { app } = nouvelleApp();
  for (const prenom of ['Un', 'Deux']) {
    await request(app).post('/generateur').type('form').send({ prenom, qualite: 'humour', ton: 'poetique', niveau: '5' });
    await new Promise((r) => setTimeout(r, 5));
  }
  const res = await request(app).get('/api/declarations').expect('Content-Type', /json/);
  assert.deepEqual(res.body.map((d) => d.prenom), ['Deux', 'Un']);
});

test('l’accueil affiche les statistiques calculées depuis le JSON', async () => {
  const { app, dataFile } = nouvelleApp();
  fs.writeFileSync(dataFile, JSON.stringify([
    { id: 'a', date: '2026-02-14', likes: 3, score: 40 },
    { id: 'b', date: '2026-02-13', likes: 2, score: 60 },
  ]));
  const res = await request(app).get('/');
  assert.match(res.text, /<strong>2<\/strong><span>déclarations/);
  assert.match(res.text, /<strong>5<\/strong><span>cœurs/);
  assert.match(res.text, /<strong>50%<\/strong>/);
});

test('un formulaire invalide garde les valeurs déjà saisies', async () => {
  const { app } = nouvelleApp();
  const res = await request(app).post('/generateur').type('form')
    .send({ prenom: 'Léa', qualite: '', ton: 'quantique', niveau: '9' });
  assert.equal(res.status, 400);
  assert.match(res.text, /value="Léa"/);
  assert.match(res.text, /<option value="quantique" selected>/);
});

test('le menu indique la page active', async () => {
  const { app } = nouvelleApp();
  const res = await request(app).get('/mur');
  assert.match(res.text, /<a href="\/mur" class="actif">/);
});

test('escapeHtml échappe les 5 caractères dangereux', () => {
  const { escapeHtml } = require('../src/views');
  assert.equal(escapeHtml(`<a href="x" onclick='y'>&</a>`), '&lt;a href=&quot;x&quot; onclick=&#39;y&#39;&gt;&amp;&lt;/a&gt;');
  assert.equal(escapeHtml(null), '');
});

test('/tests explique comment générer le rapport s’il n’existe pas', async () => {
  const { app } = nouvelleApp();
  const res = await request(app).get('/tests').expect(200);
  assert.match(res.text, /pas encore été généré/);
  assert.match(res.text, /npm run rapport/);
});

test('/tests affiche le verdict, la couverture et chaque test', async () => {
  const { app, rapportFile } = nouvelleApp();
  fs.writeFileSync(rapportFile, [
    '  Date   : 16/12/2026 13:21:42',
    '✔ un test vert (1.2ms)',
    '✖ un test <rouge> (3.4ms)',
    'ℹ tests 2', 'ℹ pass 1', 'ℹ fail 1', 'ℹ duration_ms 1500',
    'ℹ  app.js            | 100.00 |    89.47 |  100.00 |',
    'ℹ all files          |  97.50 |    90.00 |   95.00 |',
  ].join('\n'));
  const res = await request(app).get('/tests').expect(200);
  assert.match(res.text, /DES TESTS ÉCHOUENT/);
  assert.match(res.text, /<li class="ok"><span>✔<\/span> un test vert/);
  assert.match(res.text, /<li class="ko"><span>✖<\/span> un test &lt;rouge&gt;/); // nom échappé
  assert.match(res.text, /<code>app\.js<\/code>/);
  assert.match(res.text, /97\.5 %/);
  assert.match(res.text, /<a href="\/tests" class="actif">/);
});

test('/tests est vert quand tout passe', async () => {
  const { app, rapportFile } = nouvelleApp();
  fs.writeFileSync(rapportFile, '✔ ok (1ms)\nℹ tests 1\nℹ pass 1\nℹ fail 0\n');
  const res = await request(app).get('/tests');
  assert.match(res.text, /TOUT EST VERT/);
});
