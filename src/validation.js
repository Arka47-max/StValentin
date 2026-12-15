'use strict';

const { TONS } = require('./slop');

/**
 * Valide les données du formulaire.
 * @returns {{ ok: boolean, erreurs: Record<string,string>, valeurs: object }}
 */
function validerFormulaire(body = {}) {
  const erreurs = {};
  const prenom = String(body.prenom ?? '').trim();
  const qualite = String(body.qualite ?? '').trim();
  const ton = String(body.ton ?? '');
  const niveau = Number(body.niveau);

  if (!prenom) erreurs.prenom = 'Le prénom est obligatoire (même l’IA a besoin d’un prompt).';
  else if (prenom.length > 40) erreurs.prenom = 'Prénom trop long (40 caractères max).';
  else if (!/^[\p{L}][\p{L}\s'’-]*$/u.test(prenom)) erreurs.prenom = 'Lettres, espaces, tirets et apostrophes uniquement.';

  if (!qualite) erreurs.qualite = 'Donne au moins une qualité à sublimer.';
  else if (qualite.length > 60) erreurs.qualite = 'Qualité trop longue (60 caractères max).';

  if (!Object.hasOwn(TONS, ton)) erreurs.ton = 'Choisis un ton dans la liste.';

  if (!Number.isInteger(niveau) || niveau < 1 || niveau > 10) {
    erreurs.niveau = 'Le niveau de slop doit être un entier entre 1 et 10.';
  }

  return {
    ok: Object.keys(erreurs).length === 0,
    erreurs,
    valeurs: { prenom, qualite, ton, niveau },
  };
}

/** Pseudo du jeu : 1 à 16 caractères, lettres, chiffres, espaces, _ . - */
function validerPseudo(valeur) {
  const pseudo = String(valeur ?? '').trim();
  if (!pseudo) return { ok: false, pseudo, erreur: 'Il faut un pseudo pour entrer dans le métavers.' };
  if (pseudo.length > 16) return { ok: false, pseudo, erreur: 'Pseudo trop long (16 caractères max).' };
  if (!/^[\p{L}\p{N}_ .-]+$/u.test(pseudo)) return { ok: false, pseudo, erreur: 'Lettres, chiffres, espaces, _ . et - uniquement.' };
  return { ok: true, pseudo };
}

module.exports = { validerFormulaire, validerPseudo };
