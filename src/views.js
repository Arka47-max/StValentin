'use strict';

const { TONS } = require('./slop');

function escapeHtml(s) {
  return String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

function layout(titre, page, contenu, { mainClass = '', head = '' } = {}) {
  const lien = (href, label, cle) => `<a href="${href}"${page === cle ? ' class="actif"' : ''}>${label}</a>`;
  return `<!DOCTYPE html>
<html lang="fr">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${escapeHtml(titre)} · LoveGPT 3000</title>
<link rel="stylesheet" href="/style.css">
${head}
</head>
<body>
<header>
  <a class="logo" href="/">💘 LoveGPT <span>3000</span></a>
  <nav>
    ${lien('/', 'Accueil', 'accueil')}
    ${lien('/generateur', 'Générateur', 'generateur')}
    ${lien('/mur', 'Le Mur', 'mur')}
    ${lien('/jeu', 'Jeu 🎮', 'jeu')}
    ${lien('/tests', 'Tests ✅', 'tests')}
    ${lien('/valentine.html', 'Bonus 💝', 'bonus')}
  </nav>
</header>
<main${mainClass ? ` class="${mainClass}"` : ''}>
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
  <div class="ctas">
    <a class="btn" href="/generateur">Générer ma déclaration 🚀</a>
    <a class="btn secondaire" href="/jeu">Jouer au Slop Tycoon ∞ 🎮</a>
  </div>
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

function jeu() {
  const head = `<script src="/shared/monde.js"></script>
<script type="importmap">{"imports":{"three":"/vendor/three/three.module.js"}}</script>
<script type="module" src="/js/jeu.js"></script>`;

  return layout('Slop Tycoon ∞', 'jeu', `
<div class="jeu-entete">
  <h1>Slop Tycoon <span class="grad">∞</span></h1>
  <p class="lead">Ta parcelle, tes droppers, tes LoveCoins. Améliore ton usine à amour, grimpe l’obby infini pour des récompenses exponentielles, et flexe ton aura devant les autres joueurs en direct.</p>
</div>
<div class="jeu-zone">
  <div id="jeu" class="jeu-canvas">
    <div class="hud">
      <span>💸 <b id="hud-argent">0</b></span>
      <span>📈 <b id="hud-revenu">0</b>/s</span>
      <span>🏦 Banque <b id="hud-banque">0</b></span>
      <span>🧗 Record <b id="hud-record">0</b></span>
      <span>🌀 ×<b id="hud-multi">1</b></span>
      <span>🟢 <b id="hud-en-ligne">0</b> en ligne</span>
    </div>
    <div class="hud-actions">
      <button type="button" data-tp="base">🏠 Ma base</button>
      <button type="button" data-tp="obby">🧗 Obby</button>
    </div>
    <div id="emotes" class="emotes"></div>
    <div id="toasts" class="toasts" aria-live="polite"></div>
    <div class="tactile">
      <button data-tactile="gauche" aria-label="Gauche">◀</button>
      <button data-tactile="avant" aria-label="Avancer">▲</button>
      <button data-tactile="arriere" aria-label="Reculer">▼</button>
      <button data-tactile="droite" aria-label="Droite">▶</button>
      <button data-tactile="saut" class="saut" aria-label="Sauter">SAUT</button>
    </div>
    <div id="ecran-debut" class="ecran">
      <div class="ecran-boite">
        <p class="badge">✨ Métavers multijoueur propulsé par la blockchain de l’amour ✨</p>
        <h2>Rejoins le Slop Tycoon ∞</h2>
        <ul class="aide">
          <li><kbd>ZQSD</kbd> / <kbd>WASD</kbd> / flèches : se déplacer · <kbd>Espace</kbd> : sauter</li>
          <li>Clic glissé : caméra · molette : zoom</li>
          <li>💸 Marche sur les boutons de ta parcelle pour acheter</li>
          <li>🟩 Le bouton vert collecte la banque de tes droppers</li>
          <li>🧗 L’obby infini paie à chaque checkpoint 🟪 · 🟥 = mortel</li>
        </ul>
        <form id="form-pseudo" class="formulaire-score" novalidate>
          <label>Ton pseudo <input name="pseudo" maxlength="16" required placeholder="xX_Cupidon_Xx" autocomplete="nickname"></label>
          <button class="btn" type="submit">▶ Jouer</button>
        </form>
        <p id="message-connexion" class="erreur"></p>
      </div>
    </div>
  </div>
  <aside class="classement">
    <h2>🏆 Les plus riches</h2>
    <ol id="classement"><li>Connexion au cloud émotionnel…</li></ol>
    <h2>🟢 En ligne</h2>
    <ul id="en-ligne" class="en-ligne"></ul>
    <p class="petit">Progression sauvegardée dans <code>data/joueurs.json</code>. La blockchain, mais en mieux.</p>
  </aside>
</div>`, { mainClass: 'large', head });
}

function tests(rapport) {
  if (!rapport) {
    return layout('Tests', 'tests', `
<h1>Rapport des tests unitaires</h1>
<p class="lead">Le rapport n’a pas encore été généré. Il est créé automatiquement pendant le déploiement,
ou à la main avec <code>npm run rapport</code>.</p>`);
  }

  const pct = (v) => `${Number(v).toFixed(1)} %`;
  const barre = (v) => `<span class="barre"><span style="width:${Math.max(0, Math.min(100, Number(v) || 0))}%"></span></span>`;
  const cov = rapport.couverture;
  const carte = (valeur, libelle, classe = '') => `<div class="${classe}"><strong>${escapeHtml(valeur)}</strong><span>${escapeHtml(libelle)}</span></div>`;

  const lignesCouverture = rapport.fichiers.map((f) => `
    <tr><td><code>${escapeHtml(f.fichier)}</code></td>
      <td>${barre(f.lignes)} ${pct(f.lignes)}</td><td>${pct(f.branches)}</td><td>${pct(f.fonctions)}</td></tr>`).join('');

  const listeTests = rapport.resultats.map((r) => `
    <li class="${r.ok ? 'ok' : 'ko'}"><span>${r.ok ? '✔' : '✖'}</span> ${escapeHtml(r.nom)}${r.ms !== null ? ` <small>${r.ms.toFixed(1)} ms</small>` : ''}</li>`).join('');

  return layout('Tests', 'tests', `
<h1>Rapport des tests unitaires</h1>
<p class="lead">Les ${rapport.tests} tests sont lancés automatiquement à chaque déploiement.
Il est important de noter que ce rapport est 100 % authentique™ (même s’il est très vert ✨).</p>
<p class="verdict ${rapport.vert ? 'vert' : 'rouge'}">${rapport.vert ? '✅ TOUT EST VERT' : '❌ DES TESTS ÉCHOUENT'}</p>
<section class="stats">
  ${carte(rapport.tests, 'tests')}
  ${carte(rapport.reussis, 'réussis ✔')}
  ${carte(rapport.echecs, 'échoués ✖', rapport.echecs ? 'rouge' : '')}
  ${carte(`${(rapport.dureeMs / 1000).toFixed(1)} s`, 'durée')}
  ${cov ? carte(pct(cov.lignes), 'des lignes couvertes') : ''}
</section>
<p class="petit">Généré le ${escapeHtml(rapport.date || '?')} · Node ${escapeHtml(rapport.node || '?')}</p>

${cov ? `<h2>Couverture du code</h2>
<div class="table-scroll"><table class="couverture">
  <thead><tr><th>Fichier</th><th>Lignes</th><th>Branches</th><th>Fonctions</th></tr></thead>
  <tbody>${lignesCouverture}</tbody>
  <tfoot><tr><th>Total</th><th>${barre(cov.lignes)} ${pct(cov.lignes)}</th><th>${pct(cov.branches)}</th><th>${pct(cov.fonctions)}</th></tr></tfoot>
</table></div>` : ''}

<h2>Détail des ${rapport.resultats.length} tests</h2>
<ul class="liste-tests">${listeTests}</ul>

<details class="brut"><summary>Voir le rapport brut (sortie de la commande)</summary>
<pre>${escapeHtml(rapport.texte)}</pre>
</details>`);
}

function introuvable() {
  return layout('404', '', '<h1>404 — Même l’IA n’a pas trouvé cette page</h1><p><a class="btn" href="/">Retour à l’accueil</a></p>');
}

module.exports = { escapeHtml, accueil, generateur, mur, jeu, tests, introuvable };
