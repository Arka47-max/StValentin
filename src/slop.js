'use strict';

// Le « modèle de langage » de LoveGPT 3000 : des templates et du hasard.

const TONS = {
  poetique: 'Poétique ✨',
  linkedin: 'LinkedIn 🚀',
  corporate: 'Corporate synergique 📊',
  quantique: 'Horoscope quantique 🔮',
};

const INTROS = [
  'Dans un monde en perpétuelle mutation, où les algorithmes redéfinissent nos paradigmes,',
  'Plongeons ensemble au cœur de la riche tapisserie de l’amour moderne :',
  'Il est important de noter que,',
  'À l’ère de l’intelligence artificielle, une vérité demeure :',
  'Alors que le soleil se couche sur l’horizon infini de nos cœurs connectés,',
];

const CORPS = {
  poetique: [
    '{prenom}, ton {qualite} illumine mon âme comme un coucher de soleil généré en 4K.',
    'Chaque battement de mon cœur est une ode à ton {qualite}, tissée de fils d’étoiles numériques.',
    'Tel un phare dans la tempête, ton {qualite} guide mon navire émotionnel vers des rivages enchanteurs.',
  ],
  linkedin: [
    'Je suis ravi·e d’annoncer que je suis tombé·e amoureux·se de {prenom}. 🎉 Son {qualite} m’a appris 5 leçons sur le leadership.',
    'Ce que le {qualite} de {prenom} m’a appris sur la croissance B2B ? Tout. Agree? 👇',
    '{prenom} ne cherche pas un partenaire. {prenom} construit un écosystème. Et son {qualite} est le KPI ultime.',
  ],
  corporate: [
    'Notre relation est une synergie disruptive, portée par le {qualite} de {prenom} et une roadmap émotionnelle ambitieuse.',
    'Après un audit approfondi, le {qualite} de {prenom} a été identifié comme notre principal levier de création de valeur affective.',
    'Alignons nos OKR sentimentaux : objectif Q1, maximiser l’impact du {qualite} de {prenom}.',
  ],
  quantique: [
    'Les astres, intriqués quantiquement, révèlent que le {qualite} de {prenom} vibre à 528 Hz.',
    'Mercure est rétrograde, mais le {qualite} de {prenom} reste en superposition d’adorable et d’irrésistible.',
    'Selon le chat de Schrödinger, {prenom} est à la fois mon crush et mon âme sœur, grâce à son {qualite}.',
  ],
};

const CONCLUSIONS = [
  'En conclusion, l’amour n’est pas une destination, c’est un voyage. ✨',
  'En somme, ensemble, nous pouvons repousser les limites du possible. 🚀',
  'N’hésite pas si tu as d’autres questions sur nos sentiments ! 😊',
  'En tant que modèle de langage, je ne peux pas aimer, mais si je le pouvais, ce serait toi. 💖',
];

const EMOJIS = ['✨', '🚀', '💖', '🌹', '🔥', '💯', '🦄', '🌈', '💫', '🥰'];

// Générateur pseudo-aléatoire déterministe (mulberry32) pour des tests reproductibles.
function createRng(seed) {
  let a = seed >>> 0;
  return function rng() {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function pick(arr, rng) {
  return arr[Math.floor(rng() * arr.length)];
}

function fill(template, vars) {
  return template.replace(/\{(\w+)\}/g, (_, k) => vars[k] ?? '');
}

/**
 * Génère une déclaration d'amour bien slop.
 * @param {{prenom:string, qualite:string, ton:string, niveau:number}} input
 * @param {() => number} [rng]
 */
function genererDeclaration({ prenom, qualite, ton, niveau }, rng = Math.random) {
  if (!TONS[ton]) throw new Error(`Ton inconnu : ${ton}`);
  const n = Math.min(10, Math.max(1, Math.round(niveau)));
  const vars = { prenom, qualite };

  const phrases = [pick(INTROS, rng)];
  const nbCorps = Math.ceil(n / 4); // 1 à 3 phrases
  const pool = [...CORPS[ton]];
  for (let i = 0; i < nbCorps && pool.length; i++) {
    const idx = Math.floor(rng() * pool.length);
    phrases.push(fill(pool.splice(idx, 1)[0], vars));
  }
  phrases.push(pick(CONCLUSIONS, rng));

  const emojis = Array.from({ length: n }, () => pick(EMOJIS, rng)).join('');
  // Après une intro qui finit par « , » ou « : », on enchaîne en minuscule.
  if (/[,:]$/.test(phrases[0]) && !phrases[1].startsWith(prenom)) {
    phrases[1] = phrases[1][0].toLowerCase() + phrases[1].slice(1);
  }
  return `${phrases.join(' ')} ${emojis}`;
}

/** Score de slop totalement scientifique (0–100). */
function scoreSlop(texte) {
  const motsCles = ['tapisserie', 'synergie', 'paradigme', 'important de noter', 'plongeons', 'en conclusion', 'en somme', 'disruptive', 'écosystème', 'quantique'];
  const bas = texte.toLowerCase();
  const mots = motsCles.filter((m) => bas.includes(m)).length;
  const emojis = (texte.match(/\p{Extended_Pictographic}/gu) || []).length;
  return Math.min(100, mots * 12 + emojis * 4);
}

module.exports = { TONS, genererDeclaration, scoreSlop, createRng };
