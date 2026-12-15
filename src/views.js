'use strict';

const { TONS } = require('./slop');

function escapeHtml(s) {
  return String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

function layout(titre, page, contenu) {
  const lien = (href, label, cle) => `<a href="${href}"${page === cle ? ' class="actif"' : ''}>${label}</a>`;
  return `<!DOCTYPE html>
<html lang="fr">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${escapeHtml(titre)} · LoveGPT 3000</title>
<link rel="stylesheet" href="/style.css">
</head>
<body>
<header>
  <a class="logo" href="/">💘 LoveGPT <span>3000</span></a>
  <nav>
    ${lien('/', 'Accueil', 'accueil')}
    ${lien('/generateur', 'Générateur', 'generateur')}
    ${lien('/mur', 'Le Mur', 'mur')}
    ${lien('/valentine.html', 'Bonus 💝', 'bonus')}
  </nav>
</header>
<main>
${contenu}
</main>
<footer>Propulsé par 0 % d’intelligence et 100 % d’artificiel ✨ · Aucune donnée n’a été entraînée pendant la réalisation de ce site.</footer>
</body>
</html>`;
}

function accueil(stats) {
  return layout('Accueil', 'accueil', `
<section class="hero">
  <p class="badge">✨ Nouveau : modèle LoveGPT-3000-Turbo-Ultra-Max ✨</p>
  <h1>Révolutionnez votre <span class="grad">Saint-Valentin</span> grâce à l’IA</h1>
  <p class="lead">Dans un monde en perpétuelle mutation, il est important de noter que l’amour mérite lui aussi sa transformation digitale. LoveGPT 3000 exploite la puissance de l’IA générative pour créer des déclarations <em>disruptives</em>, <em>synergiques</em> et profondément <em>authentiques™</em>.</p>
  <a class="btn" href="/generateur">Générer ma déclaration 🚀</a>
</section>
<section class="stats">
  <div><strong>${stats.total}</strong><span>déclarations générées</span></div>
  <div><strong>${stats.likes}</strong><span>cœurs distribués</span></div>
  <div><strong>${stats.slopMoyen}%</strong><span>de slop moyen</span></div>
</section>
<section class="cartes">
  <article><h3>🧠 Réseau de neurones romantique</h3><p>Entraîné sur 0 lettres d’amour et 12 posts LinkedIn.</p></article>
  <article><h3>🔮 Horoscope quantique</h3><p>Vos sentiments en superposition, enfin mesurés.</p></article>
  <article><h3>📊 Synergie affective</h3><p>Alignez vos OKR sentimentaux avec votre crush.</p></article>
</section>`);
}

function generateur({ valeurs = {}, erreurs = {}, resultat = null } = {}) {
  const v = { prenom: '', qualite: '', ton: 'poetique', niveau: 7, ...valeurs };
  const err = (k) => (erreurs[k] ? `<p class="erreur">${escapeHtml(erreurs[k])}</p>` : '');
  const options = Object.entries(TONS)
    .map(([k, label]) => `<option value="${k}"${v.ton === k ? ' selected' : ''}>${escapeHtml(label)}</option>`)
    .join('');

  const bloc = resultat
    ? `<article class="resultat">
  <h2>💌 Votre déclaration, générée avec amour (et des GPU)</h2>
  <p class="texte">${escapeHtml(resultat.texte)}</p>
  <p class="score">Score de slop : <strong>${resultat.score}%</strong></p>
  <a class="btn secondaire" href="/mur">Voir sur le Mur →</a>
</article>`
    : '';

  return layout('Générateur', 'generateur', `
<h1>Générateur de déclarations</h1>
<p class="lead">Entrez votre prompt. Notre IA s’occupe du reste (et du cringe).</p>
${bloc}
<form method="post" action="/generateur" class="formulaire" novalidate>
  <label>Prénom de votre crush
    <input name="prenom" maxlength="40" value="${escapeHtml(v.prenom)}" placeholder="Camille" required>
  </label>
  ${err('prenom')}
  <label>Sa plus grande qualité
    <input name="qualite" maxlength="60" value="${escapeHtml(v.qualite)}" placeholder="sourire" required>
  </label>
  ${err('qualite')}
  <label>Ton de la déclaration
    <select name="ton">${options}</select>
  </label>
  ${err('ton')}
  <label><span>Niveau de slop : <output id="niv">${escapeHtml(v.niveau)}</output>/10</span>
    <input type="range" name="niveau" min="1" max="10" value="${escapeHtml(v.niveau)}" oninput="niv.value=this.value">
  </label>
  ${err('niveau')}
  <button class="btn" type="submit">Générer avec l’IA ✨</button>
</form>`);
}

function mur(declarations) {
  const items = declarations.length
    ? declarations.map((d) => `
<article class="carte-decl">
  <header><strong>Pour ${escapeHtml(d.prenom)}</strong><span class="tag">${escapeHtml(TONS[d.ton] || d.ton)}</span></header>
  <p>${escapeHtml(d.texte)}</p>
  <footer>
    <span>Slop : ${Number(d.score) || 0}%</span>
    <form method="post" action="/mur/${encodeURIComponent(d.id)}/like"><button type="submit">💖 ${Number(d.likes) || 0}</button></form>
  </footer>
</article>`).join('')
    : '<p class="vide">Aucune déclaration pour l’instant. Le silence est, lui aussi, une forme de tapisserie.</p>';

  return layout('Le Mur', 'mur', `
<h1>Le Mur des déclarations</h1>
<p class="lead">Toutes les déclarations générées, sauvegardées précieusement dans un fichier JSON. Le futur, c’est maintenant.</p>
<div class="grille">${items}</div>`);
}

function introuvable() {
  return layout('404', '', '<h1>404 — Même l’IA n’a pas trouvé cette page</h1><p><a class="btn" href="/">Retour à l’accueil</a></p>');
}

module.exports = { escapeHtml, accueil, generateur, mur, introuvable };
