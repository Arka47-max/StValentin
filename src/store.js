'use strict';

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

/** Petit « stockage » dans un fichier JSON (pas de base de données). */
function createStore(fichier) {
  function lire() {
    try {
      const data = JSON.parse(fs.readFileSync(fichier, 'utf8'));
      return Array.isArray(data) ? data : [];
    } catch (err) {
      if (err.code === 'ENOENT') return [];
      throw err;
    }
  }

  function ecrire(liste) {
    fs.mkdirSync(path.dirname(fichier), { recursive: true });
    const tmp = `${fichier}.tmp`;
    fs.writeFileSync(tmp, JSON.stringify(liste, null, 2));
    fs.renameSync(tmp, fichier);
  }

  return {
    toutes() {
      return lire().sort((a, b) => b.date.localeCompare(a.date));
    },
    trouver(id) {
      return lire().find((d) => d.id === id) || null;
    },
    ajouter(declaration) {
      const liste = lire();
      const entree = { id: crypto.randomUUID(), date: new Date().toISOString(), likes: 0, ...declaration };
      liste.push(entree);
      ecrire(liste);
      return entree;
    },
    liker(id) {
      const liste = lire();
      const d = liste.find((x) => x.id === id);
      if (!d) return null;
      d.likes += 1;
      ecrire(liste);
      return d;
    },
  };
}

module.exports = { createStore };
