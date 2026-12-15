'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { calculerScore, validerScore, createScores } = require('../src/scores');

const valide = { pseudo: 'xX_Cupidon_Xx', coeurs: 10, temps: 120.5, morts: 4 };

test('calculerScore : cœurs + bonus temps − chutes', () => {
  assert.equal(calculerScore({ coeurs: 10, temps: 120.5, morts: 4 }), 1000 + (3000 - 1200) - 100);
  assert.equal(calculerScore({ coeurs: 0, temps: 400, morts: 0 }), 0);
});

test('validerScore accepte un score valide', () => {
  const r = validerScore(valide);
  assert.equal(r.ok, true);
  assert.equal(r.valeurs.pseudo, 'xX_Cupidon_Xx');
});

test('validerScore refuse les valeurs louches', () => {
  assert.ok(validerScore({ ...valide, pseudo: '' }).erreurs.pseudo);
  assert.ok(validerScore({ ...valide, pseudo: 'a'.repeat(21) }).erreurs.pseudo);
  assert.ok(validerScore({ ...valide, pseudo: '<b>hack</b>' }).erreurs.pseudo);
  assert.ok(validerScore({ ...valide, coeurs: 999 }).erreurs.coeurs);
  assert.ok(validerScore({ ...valide, coeurs: 1.5 }).erreurs.coeurs);
  assert.ok(validerScore({ ...valide, temps: 1 }).erreurs.temps);
  assert.ok(validerScore({ ...valide, temps: 'vite' }).erreurs.temps);
  assert.ok(validerScore({ ...valide, morts: -1 }).erreurs.morts);
});

test('le classement est trié par score puis par temps, limité', () => {
  const f = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'scores-')), 'scores.json');
  const s = createScores(f);
  s.ajouter({ pseudo: 'Lent', coeurs: 5, temps: 200, morts: 0 });
  s.ajouter({ pseudo: 'Rapide', coeurs: 5, temps: 60, morts: 0 });
  s.ajouter({ pseudo: 'Champion', coeurs: 20, temps: 60, morts: 0 });
  assert.deepEqual(s.top().map((x) => x.pseudo), ['Champion', 'Rapide', 'Lent']);
  assert.equal(s.top(2).length, 2);
  assert.equal(JSON.parse(fs.readFileSync(f, 'utf8')).length, 3);
});
