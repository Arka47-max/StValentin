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
    <a class="btn secondaire" href="/jeu">Jouer à l’Obby d’Amour 🎮</a>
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

function jeu(top) {
  const classement = top.length
    ? top.map((s, i) => `<li>${['🥇', '🥈', '🥉'][i] || `#${i + 1}`} ${escapeHtml(s.pseudo)} — ${Number(s.score) || 0}</li>`).join('')
    : '<li>Personne encore. Sois le/la premier·e à entrer dans la légende ✨</li>';

  const head = `<script type="importmap">{"imports":{"three":"/vendor/three/three.module.js"}}</script>
<script type="module" src="/js/jeu.js"></script>`;

  return layout('Slop Obby d’Amour 3000', 'jeu', `
<div class="jeu-entete">
  <h1>Slop Obby d’Amour <span class="grad">3000</span></h1>
  <p class="lead">Grimpe jusqu’au cœur géant doré. Évite les red flags 🚩 et les lasers de la friendzone. Ramasse des cœurs pour farmer de l’aura.</p>
</div>
<div class="jeu-zone">
  <div id="jeu" class="jeu-canvas">
    <div class="hud">
      <span>❤️ <b id="hud-coeurs">0</b></span>
      <span>⏱ <b id="hud-temps">0.0 s</b></span>
      <span>💀 <b id="hud-morts">0</b></span>
      <span>🏁 <b id="hud-etape">0</b></span>
      <span>✨ Aura <b id="hud-aura">0</b></span>
    </div>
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
        <p class="badge">✨ Propulsé par un moteur physique génératif ✨</p>
        <h2>Prêt·e à grimper vers l’amour ?</h2>
        <ul class="aide">
          <li><kbd>ZQSD</kbd> / <kbd>WASD</kbd> / flèches : se déplacer</li>
          <li><kbd>Espace</kbd> : sauter</li>
          <li>Clic glissé : tourner la caméra</li>
          <li>🟥 Rouge = mortel · 🟦 Bleu = bouge · 🟪 Rose = checkpoint</li>
        </ul>
        <button class="btn" data-action="jouer">▶ Jouer</button>
      </div>
    </div>
    <div id="ecran-fin" class="ecran" hidden>
      <div class="ecran-boite">
        <h2>💖 Tu as atteint le cœur géant ! 💖</h2>
        <p>Score : <strong id="fin-score" class="gros">0</strong></p>
        <p id="fin-detail"></p>
        <form id="form-score" class="formulaire-score">
          <label>Ton pseudo <input name="pseudo" maxlength="20" required placeholder="xX_Cupidon_Xx"></label>
          <button class="btn" type="submit">Enregistrer mon score 🏆</button>
        </form>
        <p id="form-message" class="erreur"></p>
        <button class="btn secondaire" data-action="jouer">↻ Rejouer</button>
      </div>
    </div>
  </div>
  <aside class="classement">
    <h2>🏆 Classement</h2>
    <ol id="classement">${classement}</ol>
    <p class="petit">Stocké dans <code>data/scores.json</code>. La blockchain, mais en mieux.</p>
  </aside>
</div>`, { mainClass: 'large', head });
}

function introuvable() {
  return layout('404', '', '<h1>404 — Même l’IA n’a pas trouvé cette page</h1><p><a class="btn" href="/">Retour à l’accueil</a></p>');
}

module.exports = { escapeHtml, accueil, generateur, mur, jeu, introuvable };
