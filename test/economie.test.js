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

test('prix exacts des premiers achats', () => {
  const e = eco.etatInitial();
  assert.deepEqual(eco.prix(e), { dropper: 24, upgrader: 100, tapis: 60, renaissance: 50000 });
});

test('la collecte garde les centimes dans la banque', () => {
  const e = eco.etatInitial();
  e.banque = 10.75;
  assert.equal(eco.collecter(e), 10);
  assert.ok(Math.abs(e.banque - 0.75) < 1e-9);
});

test('upgrader et tapis ont aussi un niveau max', () => {
  const e = { ...eco.etatInitial(), argent: 1e15 };
  while (eco.acheter(e, 'upgrader').ok);
  while (eco.acheter(e, 'tapis').ok);
  assert.equal(e.upgrader, eco.MAX.upgrader);
  assert.equal(e.tapis, eco.MAX.tapis);
  assert.match(eco.acheter(e, 'tapis').raison, /max/);
});

test('la renaissance n’a pas de maximum et coûte de plus en plus cher', () => {
  const e = eco.etatInitial();
  let precedent = 0;
  for (let r = 0; r < 5; r++) {
    const p = eco.prix(e).renaissance;
    assert.ok(p > precedent);
    precedent = p;
    e.argent = p;
    assert.equal(eco.acheter(e, 'renaissance').ok, true);
  }
  assert.equal(e.renaissances, 5);
  assert.equal(eco.multiplicateur(e), 6);
});

test('formater : zéro, négatifs, très grands nombres', () => {
  assert.equal(eco.formater(0), '0');
  assert.equal(eco.formater(12.9), '12');
  assert.equal(eco.formater(-1500), '-1.50K');
  assert.match(eco.formater(1e30), /Qi$/);
});
