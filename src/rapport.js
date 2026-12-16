'use strict';

const fs = require('fs');

/**
 * Lit le texte produit par `npm run rapport` (scripts/rapport-tests.js)
 * et en extrait les chiffres à afficher sur la page /tests.
 */
function parserRapport(texte) {
  // Les codes de couleur ANSI (sortie console) sont ignorés
  const lignes = String(texte).replace(/\x1b\[[0-9;]*m/g, '').split(/\r?\n/);
  const chercher = (regex) => {
    for (const l of lignes) {
      const m = l.match(regex);
      if (m) return m;
    }
    return null;
  };
  const nombre = (nom) => {
    const m = chercher(new RegExp(`^ℹ ${nom} (\\d+(?:\\.\\d+)?)`));
    return m ? Number(m[1]) : 0;
  };

  // Liste des tests : on s'arrête au résumé (la section « failing tests » répète les échecs)
  const resultats = [];
  for (const l of lignes) {
    if (l.startsWith('ℹ tests')) break;
    const m = l.match(/^(✔|✖) (.+?)(?: \(([\d.]+)ms\))?$/);
    if (m && m[2] !== 'failing tests:') resultats.push({ ok: m[1] === '✔', nom: m[2], ms: m[3] ? Number(m[3]) : null });
  }

  // Tableau de couverture : uniquement les lignes de fichiers avec des chiffres
  const fichiers = [];
  let couverture = null;
  for (const l of lignes) {
    const m = l.match(/^ℹ\s+(.+?)\s*\|\s*([\d.]+)\s*\|\s*([\d.]+)\s*\|\s*([\d.]+)\s*\|/);
    if (!m) continue;
    const entree = { fichier: m[1].trim(), lignes: Number(m[2]), branches: Number(m[3]), fonctions: Number(m[4]) };
    if (entree.fichier === 'all files') couverture = entree;
    else fichiers.push(entree);
  }

  const date = chercher(/^\s*Date\s*:\s*(.+)$/);
  const node = chercher(/^\s*Node\s*:\s*(.+)$/);
  const tests = nombre('tests');
  const echecs = nombre('fail');
  return {
    date: date ? date[1].trim() : null,
    node: node ? node[1].trim() : null,
    tests,
    reussis: nombre('pass'),
    echecs,
    dureeMs: nombre('duration_ms'),
    vert: tests > 0 && echecs === 0,
    couverture,
    fichiers,
    resultats,
  };
}

/** Lit le fichier du rapport ; null s'il n'a pas encore été généré. */
function lireRapport(fichier) {
  try {
    const texte = fs.readFileSync(fichier, 'utf8');
    return { texte, ...parserRapport(texte) };
  } catch (err) {
    if (err.code === 'ENOENT') return null;
    throw err;
  }
}

module.exports = { parserRapport, lireRapport };
