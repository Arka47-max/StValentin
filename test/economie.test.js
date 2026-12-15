'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const eco = require('../src/economie');

test('état initial : 1 dropper, 0 LoveCoin', () => {
  const e = eco.etatInitial();
  assert.equal(e.droppers, 1);
  assert.equal(e.argent, 0);
  assert.equal(eco.revenuParSeconde(e), 1);
});

test('les droppers remplissent la banque, la collecte vide la banque', () => {
  const e = eco.etatInitial();
  eco.produire(e, 10);
  assert.equal(e.banque, 10);
  assert.equal(eco.collecter(e), 10);
  assert.equal(e.argent, 10);
  assert.equal(e.banque, 0);
  assert.equal(e.gagneTotal, 10);
});

test('acheter : refusé sans argent, accepté sinon', () => {
  const e = eco.etatInitial();
  const p = eco.prix(e).dropper;
  assert.equal(eco.acheter(e, 'dropper').ok, false);
  e.argent = p;
  assert.equal(eco.acheter(e, 'dropper').ok, true);
  assert.equal(e.droppers, 2);
  assert.equal(e.argent, 0);
  assert.ok(eco.prix(e).dropper > p); // le prix augmente
});

test('un objet inconnu est refusé', () => {
  const e = { ...eco.etatInitial(), argent: 1e9 };
  assert.equal(eco.acheter(e, 'argent-infini').ok, false);
  assert.equal(eco.acheter(e, 'toString').ok, false);
});

test('les améliorations augmentent le revenu', () => {
  const e = { ...eco.etatInitial(), argent: 1e9 };
  const r0 = eco.revenuParSeconde(e);
  eco.acheter(e, 'upgrader');
  assert.equal(eco.revenuParSeconde(e), r0 * 2);
  eco.acheter(e, 'tapis');
  assert.equal(eco.revenuParSeconde(e), r0 * 2 * 1.5);
});

test('niveau max : le prix devient null et l’achat est refusé', () => {
  const e = { ...eco.etatInitial(), argent: 1e12 };
  while (eco.acheter(e, 'dropper').ok);
  assert.equal(e.droppers, eco.MAX.droppers);
  assert.equal(eco.prix(e).dropper, null);
});

test('la renaissance remet à zéro mais multiplie les gains', () => {
  const e = { ...eco.etatInitial(), droppers: 8, upgrader: 3, record: 12 };
  e.argent = eco.prix(e).renaissance;
  assert.equal(eco.acheter(e, 'renaissance').ok, true);
  assert.equal(e.renaissances, 1);
  assert.equal(e.droppers, 1);
  assert.equal(e.argent, 0);
  assert.equal(e.record, 12); // le record de l'obby est conservé
  assert.equal(eco.revenuParSeconde(e), 2);
  assert.ok(eco.prix(e).renaissance > 50000);
});

test('les récompenses de l’obby grandissent à chaque checkpoint', () => {
  const e = eco.etatInitial();
  const r1 = eco.recompenseCheckpoint(1, e);
  const r10 = eco.recompenseCheckpoint(10, e);
  assert.equal(r1, 25);
  assert.ok(r10 > r1 * 4);
  assert.equal(eco.recompenseCheckpoint(1, { ...e, renaissances: 2 }), 75);
});

test('formater façon jeu idle', () => {
  assert.equal(eco.formater(999), '999');
  assert.equal(eco.formater(1234), '1.23K');
  assert.equal(eco.formater(56789), '56.8K');
  assert.equal(eco.formater(3_400_000), '3.40M');
  assert.equal(eco.formater(7e9), '7.00Md');
});
