'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { validerFormulaire } = require('../src/validation');

const valide = { prenom: 'Jean-Éloïse', qualite: 'humour', ton: 'linkedin', niveau: '7' };

test('accepte un formulaire valide', () => {
  const r = validerFormulaire(valide);
  assert.equal(r.ok, true);
  assert.deepEqual(r.erreurs, {});
  assert.equal(r.valeurs.niveau, 7);
});

test('nettoie les espaces', () => {
  assert.equal(validerFormulaire({ ...valide, prenom: '  Léa  ' }).valeurs.prenom, 'Léa');
});

test('refuse un prénom vide, trop long ou invalide', () => {
  assert.ok(validerFormulaire({ ...valide, prenom: '' }).erreurs.prenom);
  assert.ok(validerFormulaire({ ...valide, prenom: 'a'.repeat(41) }).erreurs.prenom);
  assert.ok(validerFormulaire({ ...valide, prenom: '<script>' }).erreurs.prenom);
});

test('refuse une qualité manquante ou trop longue', () => {
  assert.ok(validerFormulaire({ ...valide, qualite: '   ' }).erreurs.qualite);
  assert.ok(validerFormulaire({ ...valide, qualite: 'x'.repeat(61) }).erreurs.qualite);
});

test('refuse un ton inconnu', () => {
  assert.ok(validerFormulaire({ ...valide, ton: 'toString' }).erreurs.ton);
});

test('refuse un niveau hors bornes ou non entier', () => {
  for (const niveau of ['0', '11', '5.5', 'abc', undefined]) {
    assert.ok(validerFormulaire({ ...valide, niveau }).erreurs.niveau, `niveau=${niveau}`);
  }
});

test('un body vide renvoie toutes les erreurs', () => {
  const r = validerFormulaire();
  assert.equal(r.ok, false);
  assert.deepEqual(Object.keys(r.erreurs).sort(), ['niveau', 'prenom', 'qualite', 'ton']);
});
