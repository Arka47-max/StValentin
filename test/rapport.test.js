'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { parserRapport, lireRapport } = require('../src/rapport');

const EXEMPLE = `════════
  💘 LoveGPT 3000 — Rapport des tests unitaires
  Date   : 16/12/2026 13:21:42
  Node   : v22.23.5
════════
✔ les 3 pages répondent 200 (35.6ms)
✔ chaque saut de l’obby est faisable (bot, 25 segments) (42.1ms)
✖ un test rouge (1.5ms)
ℹ tests 3
ℹ suites 0
ℹ pass 2
ℹ fail 1
ℹ duration_ms 2820.13
✖ failing tests:
✖ un test rouge (1.5ms)
ℹ file               | line % | branch % | funcs % | uncovered lines
ℹ src                |        |          |         |
ℹ  app.js            | 100.00 |    89.47 |  100.00 |
ℹ  store.js          |  96.08 |    84.21 |  100.00 | 15-16
ℹ all files          |  99.91 |    96.56 |   99.11 |
`;

test('parserRapport extrait les compteurs, la date et la version de Node', () => {
  const r = parserRapport(EXEMPLE);
  assert.equal(r.tests, 3);
  assert.equal(r.reussis, 2);
  assert.equal(r.echecs, 1);
  assert.equal(r.dureeMs, 2820.13);
  assert.equal(r.date, '16/12/2026 13:21:42');
  assert.equal(r.node, 'v22.23.5');
  assert.equal(r.vert, false);
});

test('parserRapport liste chaque test une seule fois, parenthèses comprises', () => {
  const r = parserRapport(EXEMPLE);
  assert.deepEqual(r.resultats.map((x) => [x.ok, x.nom, x.ms]), [
    [true, 'les 3 pages répondent 200', 35.6],
    [true, 'chaque saut de l’obby est faisable (bot, 25 segments)', 42.1],
    [false, 'un test rouge', 1.5],
  ]);
});

test('parserRapport lit le tableau de couverture (sans les dossiers)', () => {
  const r = parserRapport(EXEMPLE);
  assert.deepEqual(r.fichiers.map((f) => f.fichier), ['app.js', 'store.js']);
  assert.deepEqual(r.fichiers[1], { fichier: 'store.js', lignes: 96.08, branches: 84.21, fonctions: 100 });
  assert.deepEqual(r.couverture, { fichier: 'all files', lignes: 99.91, branches: 96.56, fonctions: 99.11 });
});

test('un rapport sans échec est vert ; un rapport vide ne l’est pas', () => {
  assert.equal(parserRapport('ℹ tests 5\nℹ pass 5\nℹ fail 0').vert, true);
  const vide = parserRapport('');
  assert.equal(vide.vert, false);
  assert.equal(vide.couverture, null);
  assert.deepEqual(vide.resultats, []);
});

test('parserRapport accepte les fins de ligne Windows', () => {
  const r = parserRapport(EXEMPLE.replace(/\n/g, '\r\n'));
  assert.equal(r.resultats.length, 3);
  assert.equal(r.couverture.lignes, 99.91);
});

test('parserRapport ignore les codes de couleur de la console', () => {
  const colore = '\x1b[32m✔ vert (1ms)\x1b[39m\n\x1b[34mℹ tests 1\x1b[39m\nℹ pass 1\nℹ fail 0';
  const r = parserRapport(colore);
  assert.equal(r.resultats[0].nom, 'vert');
  assert.equal(r.tests, 1);
});

test('lireRapport : null si le fichier n’existe pas, sinon le texte et les chiffres', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'rapport-'));
  assert.equal(lireRapport(path.join(dir, 'absent.txt')), null);
  const f = path.join(dir, 'rapport-tests.txt');
  fs.writeFileSync(f, EXEMPLE);
  const r = lireRapport(f);
  assert.equal(r.texte, EXEMPLE);
  assert.equal(r.tests, 3);
});

test('le vrai script de rapport produit un texte que le parseur comprend', () => {
  // Format réel de la sortie « spec » de node:test
  const { execFileSync } = require('child_process');
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'rapport-reel-'));
  fs.writeFileSync(path.join(dir, 'a.test.js'), "require('node:test')('un test qui passe', () => {});\n");
  const env = { ...process.env };
  delete env.NODE_TEST_CONTEXT; // sinon le node:test enfant parle au node:test parent au lieu d'écrire le rapport
  const sortie = execFileSync(process.execPath, ['--test', '--test-reporter=spec', 'a.test.js'], { cwd: dir, encoding: 'utf8', env });
  const r = parserRapport(sortie);
  assert.equal(r.tests, 1);
  assert.equal(r.vert, true);
  assert.equal(r.resultats[0].nom, 'un test qui passe');
});
