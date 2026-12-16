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

test('le niveau de slop est borné entre 1 et 10', () => {
  const compte = (s) => (s.match(/\p{Extended_Pictographic}/gu) || []).length;
  const zero = genererDeclaration({ ...base, ton: 'corporate', niveau: 0 }, createRng(5));
  const enorme = genererDeclaration({ ...base, ton: 'corporate', niveau: 99 }, createRng(5));
  assert.ok(compte(zero) >= 1);
  assert.ok(compte(enorme) <= 10 + 3); // 10 emojis de slop + ceux des phrases
});

test('après une virgule ou deux-points, la phrase continue en minuscule', () => {
  for (const ton of Object.keys(TONS)) {
    for (let seed = 0; seed < 40; seed++) {
      const t = genererDeclaration({ ...base, ton }, createRng(seed));
      assert.doesNotMatch(t, /[,:] (?!Camille)[A-ZÀ-Ý]/u, t);
    }
  }
});

test('createRng donne des nombres entre 0 et 1', () => {
  const rng = createRng(123);
  for (let i = 0; i < 1000; i++) {
    const v = rng();
    assert.ok(v >= 0 && v < 1);
  }
});
