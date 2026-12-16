'use strict';

// Rapport des tests en ligne de commande : détail de chaque test + couverture du code.
// Usage : npm run rapport   (ou double-clic sur rapport-tests.cmd sous Windows)
// Le rapport est aussi enregistré dans rapport-tests.txt.

const { spawn } = require('child_process');
const fs = require('fs');
const path = require('path');

const racine = path.join(__dirname, '..');
const fichierRapport = path.join(racine, 'rapport-tests.txt');
const [majeur, mineur] = process.versions.node.split('.').map(Number);

const args = ['--test', '--test-reporter=spec', '--experimental-test-coverage'];
// Exclure les fichiers de test de la couverture (option disponible à partir de Node 22.5)
if (majeur > 22 || (majeur === 22 && mineur >= 5)) args.push('--test-coverage-exclude=test/**');

const ligne = '═'.repeat(64);
const entete = [
  ligne,
  '  💘 LoveGPT 3000 — Rapport des tests unitaires',
  `  Date   : ${new Date().toLocaleString('fr-FR')}`,
  `  Node   : ${process.version}`,
  `  Commande : node ${args.join(' ')}`,
  ligne,
  '',
].join('\n');

process.stdout.write(entete);
let sortie = '';
const debut = Date.now();
const enfant = spawn(process.execPath, args, { cwd: racine, env: { ...process.env, FORCE_COLOR: '1' } });

for (const flux of [enfant.stdout, enfant.stderr]) {
  flux.on('data', (morceau) => {
    process.stdout.write(morceau);
    sortie += morceau;
  });
}

enfant.on('close', (code) => {
  const propre = sortie.replace(/\x1b\[[0-9;]*m/g, ''); // enlever les couleurs pour le fichier
  const nombre = (nom) => Number((propre.match(new RegExp(`ℹ ${nom} (\\d+)`)) || [])[1] || 0);
  const total = (propre.match(/all files\s*\|\s*([\d.]+)\s*\|\s*([\d.]+)\s*\|\s*([\d.]+)/) || []);
  const resume = [
    '',
    ligne,
    '  📋 RÉSUMÉ',
    `  Tests      : ${nombre('tests')}`,
    `  ✔ Réussis  : ${nombre('pass')}`,
    `  ✖ Échoués  : ${nombre('fail')}`,
    `  Durée      : ${((Date.now() - debut) / 1000).toFixed(1)} s`,
    total.length ? `  Couverture : ${total[1]} % des lignes · ${total[2]} % des branches · ${total[3]} % des fonctions` : '',
    `  Verdict    : ${code === 0 ? '✅ TOUT EST VERT' : '❌ DES TESTS ÉCHOUENT'}`,
    `  Rapport enregistré dans : rapport-tests.txt`,
    ligne,
    '',
  ].filter(Boolean).join('\n');
  process.stdout.write(resume);
  fs.writeFileSync(fichierRapport, entete + propre + resume);
  process.exit(code);
});
