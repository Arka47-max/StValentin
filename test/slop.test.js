'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { genererDeclaration, scoreSlop, createRng, TONS } = require('../src/slop');

const base = { prenom: 'Camille', qualite: 'sourire', ton: 'poetique', niveau: 5 };

test('genererDeclaration contient le prénom ou la qualité', () => {
  const t = genererDeclaration(base, createRng(1));
  assert.ok(t.includes('sourire'));
});

test('genererDeclaration est déterministe avec la même graine', () => {
  assert.equal(genererDeclaration(base, createRng(42)), genererDeclaration(base, createRng(42)));
});

test('genererDeclaration fonctionne pour tous les tons', () => {
  for (const ton of Object.keys(TONS)) {
    const t = genererDeclaration({ ...base, ton }, createRng(7));
    assert.ok(t.length > 50, `texte trop court pour ${ton}`);
  }
});

test('genererDeclaration refuse un ton inconnu', () => {
  assert.throws(() => genererDeclaration({ ...base, ton: 'sincere' }), /Ton inconnu/);
});

test('plus de slop = plus d’emojis', () => {
  const peu = genererDeclaration({ ...base, niveau: 1 }, createRng(3));
  const beaucoup = genererDeclaration({ ...base, niveau: 10 }, createRng(3));
  const compte = (s) => (s.match(/\p{Extended_Pictographic}/gu) || []).length;
  assert.ok(compte(beaucoup) > compte(peu));
});

test('scoreSlop : 0 pour un texte sobre, borné à 100', () => {
  assert.equal(scoreSlop('Je t’aime.'), 0);
  assert.equal(scoreSlop('tapisserie synergie paradigme '.repeat(5) + '✨'.repeat(50)), 100);
});

test('scoreSlop détecte les mots-clés', () => {
  assert.equal(scoreSlop('Une riche tapisserie'), 12);
});
