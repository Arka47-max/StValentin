'use strict';

// Économie du Slop Tycoon ∞ — fonctions pures, calculées côté serveur uniquement.

const MAX = { droppers: 8, upgrader: 6, tapis: 5 };

function etatInitial() {
  return { argent: 0, banque: 0, droppers: 1, upgrader: 0, tapis: 0, renaissances: 0, record: 0, gagneTotal: 0 };
}

function prix(e) {
  return {
    dropper: e.droppers < MAX.droppers ? Math.round(15 * 1.6 ** e.droppers) : null,
    upgrader: e.upgrader < MAX.upgrader ? Math.round(100 * 5 ** e.upgrader) : null,
    tapis: e.tapis < MAX.tapis ? Math.round(60 * 3 ** e.tapis) : null,
    renaissance: Math.round(50000 * 6 ** e.renaissances),
  };
}

/** Multiplicateur « Renaissance IA » : +100 % par renaissance. */
function multiplicateur(e) {
  return (1 + e.renaissances) * 2 ** e.upgrader;
}

/** Drops par seconde et par dropper. */
function cadence(e) {
  return 1 + 0.5 * e.tapis;
}

function revenuParSeconde(e) {
  return e.droppers * cadence(e) * multiplicateur(e);
}

/** Les droppers remplissent la banque de la parcelle. */
function produire(e, secondes) {
  const gain = revenuParSeconde(e) * secondes;
  e.banque += gain;
  return gain;
}

/** On marche sur le collecteur : la banque passe dans le portefeuille. */
function collecter(e) {
  const montant = Math.floor(e.banque);
  e.banque -= montant;
  e.argent += montant;
  e.gagneTotal += montant;
  return montant;
}

const LIBELLES = {
  dropper: 'Dropper +1',
  upgrader: 'Upgrader IA ×2',
  tapis: 'Tapis turbo',
  renaissance: 'Renaissance IA',
};

function acheter(e, item) {
  if (!Object.hasOwn(LIBELLES, item)) return { ok: false, raison: 'Objet inconnu.' };
  const p = prix(e)[item];
  if (p === null) return { ok: false, raison: `${LIBELLES[item]} : niveau max atteint 💯` };
  if (e.argent < p) return { ok: false, raison: `Pas assez de LoveCoins (il faut ${p}).` };
  e.argent -= p;
  if (item === 'dropper') e.droppers++;
  else if (item === 'upgrader') e.upgrader++;
  else if (item === 'tapis') e.tapis++;
  else {
    e.renaissances++;
    Object.assign(e, { argent: 0, banque: 0, droppers: 1, upgrader: 0, tapis: 0 });
  }
  return { ok: true, prix: p };
}

/** Récompense pour atteindre le checkpoint n de l'obby infini. */
function recompenseCheckpoint(n, e) {
  return Math.round(25 * 1.18 ** (n - 1) * (1 + e.renaissances));
}

/** Formate un nombre façon jeu idle : 1.2K, 3.4M, 5.6Md… */
function formater(n) {
  const unites = ['', 'K', 'M', 'Md', 'T', 'Qa', 'Qi'];
  let i = 0;
  let v = Math.floor(n);
  while (Math.abs(v) >= 1000 && i < unites.length - 1) { v /= 1000; i++; }
  if (i === 0) return String(v);
  return `${v.toFixed(v < 10 ? 2 : v < 100 ? 1 : 0)}${unites[i]}`;
}

module.exports = {
  MAX, LIBELLES, etatInitial, prix, multiplicateur, cadence, revenuParSeconde,
  produire, collecter, acheter, recompenseCheckpoint, formater,
};
