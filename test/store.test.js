'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { createStore } = require('../src/store');

function fichierTemp() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'lovegpt-'));
  return path.join(dir, 'sous-dossier', 'data.json');
}

test('un fichier inexistant donne une liste vide', () => {
  assert.deepEqual(createStore(fichierTemp()).toutes(), []);
});

test('ajouter écrit dans le fichier JSON', () => {
  const f = fichierTemp();
  const store = createStore(f);
  const d = store.ajouter({ prenom: 'Léa', texte: 'coucou' });
  assert.ok(d.id);
  assert.equal(d.likes, 0);
  const contenu = JSON.parse(fs.readFileSync(f, 'utf8'));
  assert.equal(contenu.length, 1);
  assert.equal(contenu[0].prenom, 'Léa');
});

test('trouver et liker une déclaration', () => {
  const store = createStore(fichierTemp());
  const d = store.ajouter({ prenom: 'Tom' });
  assert.equal(store.trouver(d.id).prenom, 'Tom');
  store.liker(d.id);
  store.liker(d.id);
  assert.equal(store.trouver(d.id).likes, 2);
});

test('liker un id inconnu renvoie null', () => {
  assert.equal(createStore(fichierTemp()).liker('nope'), null);
});

test('toutes() trie de la plus récente à la plus ancienne', () => {
  const f = fichierTemp();
  fs.mkdirSync(path.dirname(f), { recursive: true });
  fs.writeFileSync(f, JSON.stringify([
    { id: 'a', date: '2026-02-13T10:00:00.000Z' },
    { id: 'b', date: '2026-02-14T10:00:00.000Z' },
  ]));
  assert.deepEqual(createStore(f).toutes().map((d) => d.id), ['b', 'a']);
});

test('un fichier JSON qui n’est pas une liste donne une liste vide', () => {
  const f = fichierTemp();
  fs.mkdirSync(path.dirname(f), { recursive: true });
  fs.writeFileSync(f, '{"pas":"une liste"}');
  assert.deepEqual(createStore(f).toutes(), []);
});

test('un fichier JSON corrompu fait une erreur (on ne l’écrase pas en silence)', () => {
  const f = fichierTemp();
  fs.mkdirSync(path.dirname(f), { recursive: true });
  fs.writeFileSync(f, '{oups');
  assert.throws(() => createStore(f).toutes(), SyntaxError);
  assert.equal(fs.readFileSync(f, 'utf8'), '{oups');
});
