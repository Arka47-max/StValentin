'use strict';

const { createStore } = require('./store');

const MAX_COEURS = 50;
const MAX_TEMPS = 3600;
const MAX_MORTS = 9999;

/** Même formule que public/js/moteur.js : le serveur recalcule le score. */
function calculerScore({ coeurs, temps, morts }) {
  const bonusTemps = Math.max(0, 3000 - Math.floor(temps) * 10);
  return Math.max(0, coeurs * 100 + bonusTemps - morts * 25);
}

function validerScore(body = {}) {
  const erreurs = {};
  const pseudo = String(body.pseudo ?? '').trim();
  const coeurs = Number(body.coeurs);
  const temps = Number(body.temps);
  const morts = Number(body.morts);

  if (!pseudo) erreurs.pseudo = 'Il faut un pseudo pour entrer dans la légende.';
  else if (pseudo.length > 20) erreurs.pseudo = 'Pseudo trop long (20 caractères max).';
  else if (!/^[\p{L}\p{N}_ .-]+$/u.test(pseudo)) erreurs.pseudo = 'Lettres, chiffres, espaces, _ . et - uniquement.';

  if (!Number.isInteger(coeurs) || coeurs < 0 || coeurs > MAX_COEURS) erreurs.coeurs = 'Nombre de cœurs invalide.';
  if (!Number.isFinite(temps) || temps < 5 || temps > MAX_TEMPS) erreurs.temps = 'Temps invalide (speedrun trop suspect 🤨).';
  if (!Number.isInteger(morts) || morts < 0 || morts > MAX_MORTS) erreurs.morts = 'Nombre de chutes invalide.';

  return { ok: Object.keys(erreurs).length === 0, erreurs, valeurs: { pseudo, coeurs, temps, morts } };
}

function createScores(fichier) {
  const store = createStore(fichier);
  return {
    ajouter(valeurs) {
      return store.ajouter({ ...valeurs, score: calculerScore(valeurs) });
    },
    top(n = 10) {
      return store
        .toutes()
        .sort((a, b) => b.score - a.score || a.temps - b.temps)
        .slice(0, n)
        .map(({ pseudo, score, coeurs, temps, morts, date }) => ({ pseudo, score, coeurs, temps, morts, date }));
    },
  };
}

module.exports = { calculerScore, validerScore, createScores, MAX_COEURS };
