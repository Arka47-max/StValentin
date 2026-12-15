import * as THREE from 'three';
import {
  creerNiveau, majPlateformes, creerJoueur, pas, respawn, calculerScore, NB_ETAPES,
} from './moteur.js';

// ─── Textes slop ───────────────────────────────────────────────
const SLOP_MORT = [
  'Il est important de noter que tu es tombé·e. 💀',
  'Skill issue détecté par notre IA. 🤖',
  'En tant que modèle de langage, je ne peux pas te rattraper.',
  'Ratio + friendzone + tombé·e dans le vide 💔',
  'Ce saut était une riche tapisserie d’échecs. 🧵',
  '−67 aura. 📉',
];
const SLOP_SAUT = ['✨ Plongeons au cœur de ce saut ✨', '🚀 Saut disruptif', 'Synergie verticale activée 📈', 'Big aura move 💯'];
const SLOP_COEUR = ['+100 aura 💖', 'Cœur collecté avec authenticité™', 'Ton crush a liké ta story 🥰', 'Rizz +1 🌹'];
const SLOP_CHECKPOINT = ['Checkpoint ! Tu as atteint un nouveau paradigme 🏁', 'Étape validée. Agree? 👇', 'Sauvegarde dans le cloud émotionnel ☁️'];
const pick = (a) => a[Math.floor(Math.random() * a.length)];

// ─── DOM ───────────────────────────────────────────────────────
const conteneur = document.getElementById('jeu');
const hud = {
  coeurs: document.getElementById('hud-coeurs'),
  temps: document.getElementById('hud-temps'),
  morts: document.getElementById('hud-morts'),
  etape: document.getElementById('hud-etape'),
  aura: document.getElementById('hud-aura'),
};
const toasts = document.getElementById('toasts');
const ecranDebut = document.getElementById('ecran-debut');
const ecranFin = document.getElementById('ecran-fin');

function toast(texte, classe = '') {
  const el = document.createElement('div');
  el.className = `toast ${classe}`;
  el.textContent = texte;
  toasts.appendChild(el);
  setTimeout(() => el.remove(), 2200);
  while (toasts.children.length > 4) toasts.firstChild.remove();
}

// ─── Sons (WebAudio, aucun fichier) ────────────────────────────
let audio;
function bip(freq, duree = 0.12, type = 'square', volume = 0.06) {
  try {
    audio ??= new AudioContext();
    const o = audio.createOscillator();
    const g = audio.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, audio.currentTime);
    o.frequency.exponentialRampToValueAtTime(freq * 1.6, audio.currentTime + duree);
    g.gain.setValueAtTime(volume, audio.currentTime);
    g.gain.exponentialRampToValueAtTime(0.0001, audio.currentTime + duree);
    o.connect(g).connect(audio.destination);
    o.start();
    o.stop(audio.currentTime + duree);
  } catch { /* pas de son, pas grave */ }
}

// ─── Scène ─────────────────────────────────────────────────────
const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;
conteneur.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = texteDegrade(['#ffd1e8', '#e9d5ff', '#bfe3ff']);
scene.fog = new THREE.Fog('#f5dcff', 30, 110);

const camera = new THREE.PerspectiveCamera(65, 16 / 9, 0.1, 300);

scene.add(new THREE.HemisphereLight('#fff0f6', '#b18cff', 1.4));
const soleil = new THREE.DirectionalLight('#ffffff', 2.2);
soleil.castShadow = true;
soleil.shadow.mapSize.set(2048, 2048);
Object.assign(soleil.shadow.camera, { left: -25, right: 25, top: 25, bottom: -25, near: 1, far: 80 });
scene.add(soleil, soleil.target);

function texteDegrade(couleurs) {
  const c = document.createElement('canvas');
  c.width = 2; c.height = 256;
  const ctx = c.getContext('2d');
  const g = ctx.createLinearGradient(0, 0, 0, 256);
  couleurs.forEach((col, i) => g.addColorStop(i / (couleurs.length - 1), col));
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 2, 256);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

// Texture en damier « générée par IA »
function textureDamier(couleur) {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const ctx = c.getContext('2d');
  ctx.fillStyle = couleur;
  ctx.fillRect(0, 0, 64, 64);
  ctx.fillStyle = 'rgba(255,255,255,.18)';
  ctx.fillRect(0, 0, 32, 32);
  ctx.fillRect(32, 32, 32, 32);
  ctx.strokeStyle = 'rgba(0,0,0,.12)';
  ctx.lineWidth = 2;
  ctx.strokeRect(1, 1, 62, 62);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.magFilter = THREE.NearestFilter;
  return t;
}

const PASTELS = ['#ff8fb8', '#c69cff', '#8fd3ff', '#9ff0c4', '#ffd88f', '#ffb3e6'];
const MATERIAUX = {
  mortel: new THREE.MeshStandardMaterial({ color: '#ff1744', emissive: '#ff0033', emissiveIntensity: 0.9 }),
  checkpoint: new THREE.MeshStandardMaterial({ color: '#ff4f9a', emissive: '#ff2d7a', emissiveIntensity: 0.35 }),
  fin: new THREE.MeshStandardMaterial({ color: '#ffd23f', emissive: '#ffb300', emissiveIntensity: 0.5, metalness: 0.6, roughness: 0.3 }),
  mobile: new THREE.MeshStandardMaterial({ color: '#4dd0ff', emissive: '#00b0ff', emissiveIntensity: 0.25 }),
};

// ─── Niveau ────────────────────────────────────────────────────
const niveau = creerNiveau();
const maillages = [];
for (const p of niveau.plateformes) {
  let mat = MATERIAUX[p.type];
  if (!mat) {
    const tex = textureDamier(PASTELS[p.id % PASTELS.length]);
    tex.repeat.set(p.sx / 2, p.sz / 2);
    mat = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.8 });
  }
  const m = new THREE.Mesh(new THREE.BoxGeometry(p.sx, p.sy, p.sz), mat);
  m.position.set(p.x, p.y, p.z);
  m.castShadow = p.type !== 'mortel';
  m.receiveShadow = true;
  scene.add(m);
  maillages.push({ p, m });
}

// Cœurs à ramasser
const formeCoeur = new THREE.Shape();
formeCoeur.moveTo(0, -0.5);
formeCoeur.bezierCurveTo(-0.9, 0.1, -0.5, 0.75, 0, 0.35);
formeCoeur.bezierCurveTo(0.5, 0.75, 0.9, 0.1, 0, -0.5);
const geoCoeur = new THREE.ExtrudeGeometry(formeCoeur, { depth: 0.25, bevelEnabled: true, bevelSize: 0.06, bevelThickness: 0.06 });
geoCoeur.center();
const matCoeur = new THREE.MeshStandardMaterial({ color: '#ff2d6f', emissive: '#ff0055', emissiveIntensity: 0.6 });
const coeursMesh = niveau.coeurs.map((c) => {
  const m = new THREE.Mesh(geoCoeur, matCoeur);
  m.position.set(c.x, c.y, c.z);
  m.castShadow = true;
  scene.add(m);
  return m;
});

// Le cœur géant doré au sommet
const fin = niveau.plateformes.find((p) => p.type === 'fin');
const coeurGeant = new THREE.Mesh(geoCoeur, MATERIAUX.fin);
coeurGeant.scale.setScalar(4);
coeurGeant.position.set(fin.x, fin.y + 5, fin.z - 2);
scene.add(coeurGeant);

// Nuages décoratifs
const matNuage = new THREE.MeshStandardMaterial({ color: '#ffffff', transparent: true, opacity: 0.85 });
for (let i = 0; i < 40; i++) {
  const g = new THREE.Group();
  for (let j = 0; j < 4; j++) {
    const b = new THREE.Mesh(new THREE.BoxGeometry(3 + Math.random() * 3, 1.2, 2 + Math.random() * 2), matNuage);
    b.position.set(j * 2 - 3, Math.random() * 0.6, Math.random() * 1.5);
    g.add(b);
  }
  g.position.set((Math.random() - 0.5) * 120, -12 + Math.random() * 30, 20 - Math.random() * 200);
  scene.add(g);
}

// ─── Avatar en blocs ───────────────────────────────────────────
function textureVisage() {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#ffd9b8';
  ctx.fillRect(0, 0, 64, 64);
  ctx.fillStyle = '#2d1b2e';
  ctx.fillRect(18, 22, 7, 9);
  ctx.fillRect(39, 22, 7, 9);
  ctx.strokeStyle = '#2d1b2e';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(32, 36, 12, 0.2 * Math.PI, 0.8 * Math.PI);
  ctx.stroke();
  ctx.fillStyle = 'rgba(255,80,130,.45)';
  ctx.fillRect(10, 36, 8, 5);
  ctx.fillRect(46, 36, 8, 5);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.magFilter = THREE.NearestFilter;
  return t;
}

const avatar = new THREE.Group();
const peau = new THREE.MeshStandardMaterial({ color: '#ffd9b8' });
const haut = new THREE.MeshStandardMaterial({ color: '#ff4f9a' });
const bas = new THREE.MeshStandardMaterial({ color: '#7c3aed' });
const visage = new THREE.MeshStandardMaterial({ map: textureVisage() });
function bloc(w, h, d, mat, x, y, z) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  m.position.set(x, y, z);
  m.castShadow = true;
  return m;
}
const tete = bloc(0.7, 0.7, 0.7, [peau, peau, peau, peau, visage, peau], 0, 0.65, 0); // face avant = +z
const torse = bloc(0.9, 0.85, 0.45, haut, 0, -0.1, 0);
function membre(mat, x, y, longueur) {
  const pivot = new THREE.Group();
  pivot.position.set(x, y, 0);
  pivot.add(bloc(0.4, longueur, 0.4, mat, 0, -longueur / 2, 0));
  return pivot;
}
const brasG = membre(peau, -0.66, 0.3, 0.8);
const brasD = membre(peau, 0.66, 0.3, 0.8);
const jambeG = membre(bas, -0.22, -0.52, 0.48);
const jambeD = membre(bas, 0.22, -0.52, 0.48);
avatar.add(tete, torse, brasG, brasD, jambeG, jambeD);
scene.add(avatar);

// ─── Entrées ───────────────────────────────────────────────────
const touches = new Set();
const CLES_JEU = ['KeyW', 'KeyA', 'KeyS', 'KeyD', 'KeyZ', 'KeyQ', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'];
addEventListener('keydown', (e) => {
  if (e.target.closest('input, textarea, select')) return;
  if (CLES_JEU.includes(e.code)) e.preventDefault();
  touches.add(e.code);
});
addEventListener('keyup', (e) => touches.delete(e.code));
addEventListener('blur', () => touches.clear());

let yaw = 0;
let pitch = 0.35;
let glisse = null;
renderer.domElement.addEventListener('pointerdown', (e) => { glisse = { x: e.clientX, y: e.clientY }; });
addEventListener('pointerup', () => { glisse = null; });
addEventListener('pointermove', (e) => {
  if (!glisse) return;
  yaw -= (e.clientX - glisse.x) * 0.006;
  pitch = Math.max(0.05, Math.min(1.2, pitch + (e.clientY - glisse.y) * 0.004));
  glisse = { x: e.clientX, y: e.clientY };
});

// Boutons tactiles
const tactile = {};
document.querySelectorAll('[data-tactile]').forEach((b) => {
  const k = b.dataset.tactile;
  const on = (e) => { e.preventDefault(); tactile[k] = true; };
  const off = (e) => { e.preventDefault(); tactile[k] = false; };
  b.addEventListener('pointerdown', on);
  b.addEventListener('pointerup', off);
  b.addEventListener('pointerleave', off);
  b.addEventListener('pointercancel', off);
});

function lireEntree() {
  const t = (...codes) => codes.some((c) => touches.has(c));
  const avant = (t('KeyW', 'KeyZ', 'ArrowUp') || tactile.avant ? 1 : 0) - (t('KeyS', 'ArrowDown') || tactile.arriere ? 1 : 0);
  const cote = (t('KeyD', 'ArrowRight') || tactile.droite ? 1 : 0) - (t('KeyA', 'KeyQ', 'ArrowLeft') || tactile.gauche ? 1 : 0);
  return { avant, cote, saut: t('Space') || !!tactile.saut, yaw };
}

// ─── État de la partie ─────────────────────────────────────────
let joueur = creerJoueur(niveau.spawn);
let etat = 'menu'; // menu | jeu | fin
let temps = 0;
let morts = 0;
let coeurs = 0;
let aura = 0;
let horloge = 0;
let orientation = 0;
let phaseMarche = 0;

function demarrer() {
  niveau.coeurs.forEach((c, i) => { c.pris = false; coeursMesh[i].visible = true; });
  joueur = creerJoueur(niveau.spawn);
  temps = 0; morts = 0; coeurs = 0; aura = 0; yaw = 0;
  etat = 'jeu';
  ecranDebut.hidden = true;
  ecranFin.hidden = true;
  toast('Bienvenue dans l’Obby. Dans un monde où les plateformes flottent… ✨');
  bip(440, 0.2, 'triangle');
}
document.querySelectorAll('[data-action="jouer"]').forEach((b) => b.addEventListener('click', demarrer));

function terminer() {
  etat = 'fin';
  const score = calculerScore({ coeurs, temps, morts });
  document.getElementById('fin-score').textContent = score;
  document.getElementById('fin-detail').textContent =
    `${coeurs} cœur(s) · ${temps.toFixed(1)} s · ${morts} chute(s) · ${aura} aura`;
  const form = document.getElementById('form-score');
  form.dataset.coeurs = coeurs;
  form.dataset.temps = temps.toFixed(2);
  form.dataset.morts = morts;
  form.hidden = false;
  document.getElementById('form-message').textContent = '';
  ecranFin.hidden = false;
  [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => bip(f, 0.25, 'triangle', 0.08), i * 140));
}

function majHud() {
  hud.coeurs.textContent = `${coeurs}/${niveau.coeurs.length}`;
  hud.temps.textContent = `${temps.toFixed(1)} s`;
  hud.morts.textContent = morts;
  hud.etape.textContent = `${joueur.etape}/${NB_ETAPES}`;
  hud.aura.textContent = aura;
}

// ─── Boucle ────────────────────────────────────────────────────
let dernier = performance.now();
function boucle(maintenant) {
  const dt = Math.min(0.05, (maintenant - dernier) / 1000);
  dernier = maintenant;
  horloge += dt;

  majPlateformes(niveau, horloge);
  for (const { p, m } of maillages) m.position.set(p.x, p.y, p.z);

  if (etat === 'jeu') {
    temps += dt;
    const entree = lireEntree();
    const ev = pas(joueur, entree, dt, niveau);
    if (ev.saut) {
      bip(330, 0.1);
      if (Math.random() < 0.15) toast(pick(SLOP_SAUT));
    }
    if (ev.coeurs) {
      coeurs += ev.coeurs;
      aura += 100 * ev.coeurs;
      niveau.coeurs.forEach((c, i) => { if (c.pris) coeursMesh[i].visible = false; });
      toast(pick(SLOP_COEUR), 'rose');
      bip(880, 0.15, 'sine', 0.08);
    }
    if (ev.checkpoint) {
      toast(pick(SLOP_CHECKPOINT), 'violet');
      aura += 67;
      bip(600, 0.3, 'triangle', 0.08);
    }
    if (ev.mort) {
      morts++;
      aura = Math.max(0, aura - 67);
      toast(pick(SLOP_MORT), 'noir');
      bip(160, 0.3, 'sawtooth', 0.05);
      respawn(joueur);
    }
    if (ev.fin) terminer();

    // Orientation et animation de marche de l'avatar
    const vitesse = Math.hypot(joueur.vel.x, joueur.vel.z);
    if (vitesse > 0.1) {
      const cible = Math.atan2(joueur.vel.x, joueur.vel.z);
      let d = cible - orientation;
      d = Math.atan2(Math.sin(d), Math.cos(d));
      orientation += d * Math.min(1, dt * 12);
      phaseMarche += dt * 12;
    }
    const swing = joueur.auSol && vitesse > 0.1 ? Math.sin(phaseMarche) * 0.8 : joueur.auSol ? 0 : -0.5;
    jambeG.rotation.x = swing;
    jambeD.rotation.x = joueur.auSol ? -swing : 0.4;
    brasG.rotation.x = joueur.auSol ? -swing : -2.6;
    brasD.rotation.x = joueur.auSol ? swing : -2.6;
    majHud();
  } else {
    yaw += dt * 0.25; // la caméra tourne lentement dans les menus
  }

  avatar.position.set(joueur.pos.x, joueur.pos.y, joueur.pos.z);
  avatar.rotation.y = orientation;

  for (const m of coeursMesh) m.rotation.y += dt * 2.5;
  coeurGeant.rotation.y += dt * 0.8;
  coeurGeant.position.y = fin.y + 5 + Math.sin(horloge * 2) * 0.4;

  // Caméra à la 3e personne
  const dist = 9;
  const cible = new THREE.Vector3(joueur.pos.x, joueur.pos.y + 1, joueur.pos.z);
  camera.position.set(
    cible.x + Math.sin(yaw) * Math.cos(pitch) * dist,
    cible.y + Math.sin(pitch) * dist,
    cible.z + Math.cos(yaw) * Math.cos(pitch) * dist,
  );
  camera.lookAt(cible);
  soleil.position.set(cible.x + 10, cible.y + 25, cible.z + 8);
  soleil.target.position.copy(cible);

  renderer.render(scene, camera);
  requestAnimationFrame(boucle);
}

function redimensionner() {
  const w = conteneur.clientWidth;
  const h = conteneur.clientHeight;
  renderer.setSize(w, h);
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
}
new ResizeObserver(redimensionner).observe(conteneur);
redimensionner();
majHud();
requestAnimationFrame(boucle);

// ─── Envoi du score ────────────────────────────────────────────
const form = document.getElementById('form-score');
form.addEventListener('submit', async (e) => {
  e.preventDefault();
  const message = document.getElementById('form-message');
  const pseudo = form.pseudo.value.trim();
  try {
    const res = await fetch('/api/scores', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ pseudo, coeurs: Number(form.dataset.coeurs), temps: Number(form.dataset.temps), morts: Number(form.dataset.morts) }),
    });
    const data = await res.json();
    message.classList.toggle('erreur', !res.ok);
    if (!res.ok) {
      message.textContent = Object.values(data.erreurs || {}).join(' ') || 'Erreur inconnue.';
      return;
    }
    message.textContent = `Score de ${data.score} enregistré dans le JSON sacré ✨`;
    form.hidden = true;
    afficherClassement();
  } catch {
    message.classList.add('erreur');
    message.textContent = 'Le serveur est en pause café ☕ Réessaie.';
  }
});

async function afficherClassement() {
  const liste = document.getElementById('classement');
  const scores = await (await fetch('/api/scores')).json();
  liste.replaceChildren(...scores.map((s, i) => {
    const li = document.createElement('li');
    li.textContent = `${['🥇', '🥈', '🥉'][i] || `#${i + 1}`} ${s.pseudo} — ${s.score}`;
    return li;
  }));
}
