import * as THREE from 'three';
import { majPlateformes, creerJoueur, pas, respawn } from './moteur.js';

const Monde = globalThis.Monde; // chargé par /shared/monde.js

// ─── Textes slop ───────────────────────────────────────────────
const SLOP_MORT = [
  'Il est important de noter que tu es tombé·e. 💀',
  'Skill issue détecté par notre IA. 🤖',
  'En tant que modèle de langage, je ne peux pas te rattraper.',
  'Ratio + tombé·e dans le vide 💔',
  'Ce saut était une riche tapisserie d’échecs. 🧵',
  '−67 aura. 📉',
];
const SLOP_SAUT = ['✨ Plongeons au cœur de ce saut ✨', '🚀 Saut disruptif', 'Synergie verticale 📈', 'Big aura move 💯'];
const pick = (a) => a[Math.floor(Math.random() * a.length)];

function formater(n) {
  const unites = ['', 'K', 'M', 'Md', 'T', 'Qa', 'Qi'];
  let i = 0;
  let v = Math.floor(n);
  while (Math.abs(v) >= 1000 && i < unites.length - 1) { v /= 1000; i++; }
  if (i === 0) return String(v);
  return `${v.toFixed(v < 10 ? 2 : v < 100 ? 1 : 0)}${unites[i]}`;
}

// ─── DOM ───────────────────────────────────────────────────────
const $ = (id) => document.getElementById(id);
const conteneur = $('jeu');
const toasts = $('toasts');

function toast(texte, classe = '') {
  const el = document.createElement('div');
  el.className = `toast ${classe}`;
  el.textContent = texte;
  toasts.appendChild(el);
  setTimeout(() => el.remove(), 2400);
  while (toasts.children.length > 4) toasts.firstChild.remove();
}

// ─── Sons (WebAudio, aucun fichier) ────────────────────────────
let audio;
function bip(freq, duree = 0.12, type = 'square', volume = 0.05) {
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
const sonArgent = () => [880, 1175].forEach((f, i) => setTimeout(() => bip(f, 0.1, 'sine', 0.06), i * 70));

// ─── Scène ─────────────────────────────────────────────────────
const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;
conteneur.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = degrade(['#ffd1e8', '#e9d5ff', '#bfe3ff']);
scene.fog = new THREE.Fog('#f5dcff', 50, 160);
const camera = new THREE.PerspectiveCamera(65, 16 / 9, 0.1, 400);

scene.add(new THREE.HemisphereLight('#fff0f6', '#b18cff', 1.4));
const soleil = new THREE.DirectionalLight('#ffffff', 2.2);
soleil.castShadow = true;
soleil.shadow.mapSize.set(2048, 2048);
Object.assign(soleil.shadow.camera, { left: -30, right: 30, top: 30, bottom: -30, near: 1, far: 90 });
scene.add(soleil, soleil.target);

function degrade(couleurs) {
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

const cacheTextures = new Map();
function damier(couleur, rx = 1, rz = 1) {
  const cle = `${couleur}|${rx.toFixed(2)}|${rz.toFixed(2)}`;
  if (cacheTextures.has(cle)) return cacheTextures.get(cle);
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const ctx = c.getContext('2d');
  ctx.fillStyle = couleur;
  ctx.fillRect(0, 0, 64, 64);
  ctx.fillStyle = 'rgba(255,255,255,.18)';
  ctx.fillRect(0, 0, 32, 32);
  ctx.fillRect(32, 32, 32, 32);
  ctx.strokeStyle = 'rgba(0,0,0,.1)';
  ctx.lineWidth = 2;
  ctx.strokeRect(1, 1, 62, 62);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.magFilter = THREE.NearestFilter;
  t.repeat.set(rx, rz);
  cacheTextures.set(cle, t);
  return t;
}

/** Panneau de texte (sprite) qui fait toujours face à la caméra. */
function panneau(lignes, { fond = 'rgba(45,27,46,.8)', couleur = '#fff', largeur = 4 } = {}) {
  const c = document.createElement('canvas');
  c.width = 512; c.height = 128 * lignes.length;
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, depthWrite: false }));
  sprite.scale.set(largeur, largeur * c.height / c.width, 1);
  sprite.userData.ecrire = (nouvelles) => {
    const ctx = c.getContext('2d');
    ctx.clearRect(0, 0, c.width, c.height);
    ctx.fillStyle = fond;
    ctx.beginPath();
    ctx.roundRect(8, 8, c.width - 16, c.height - 16, 40);
    ctx.fill();
    ctx.fillStyle = couleur;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    nouvelles.forEach((l, i) => {
      ctx.font = `bold ${i === 0 ? 64 : 54}px system-ui, sans-serif`;
      ctx.fillText(l, c.width / 2, 64 + i * 128, c.width - 40);
    });
    tex.needsUpdate = true;
  };
  sprite.userData.ecrire(lignes);
  return sprite;
}

// ─── Monde fixe : hub, parcelles, ponts ────────────────────────
const fixes = Monde.plateformesFixes();
const PASTELS = ['#ff8fb8', '#c69cff', '#8fd3ff', '#9ff0c4', '#ffd88f', '#ffb3e6'];
const COULEUR_ZONE = { collecter: '#00e676', dropper: '#ff4f9a', upgrader: '#7c3aed', tapis: '#00b0ff', renaissance: '#ffb300' };

function materiau(p) {
  if (p.type === 'mortel') return new THREE.MeshStandardMaterial({ color: '#ff1744', emissive: '#ff0033', emissiveIntensity: 0.9 });
  if (p.type === 'checkpoint') return new THREE.MeshStandardMaterial({ color: '#ff4f9a', emissive: '#ff2d7a', emissiveIntensity: 0.35 });
  if (p.type === 'mobile') return new THREE.MeshStandardMaterial({ color: '#4dd0ff', emissive: '#00b0ff', emissiveIntensity: 0.25 });
  if (p.role === 'tapis') return new THREE.MeshStandardMaterial({ map: damier('#3a3a4a', 6, 1), roughness: 0.6 });
  if (p.role === 'collecteur') return new THREE.MeshStandardMaterial({ color: '#00e676', emissive: '#00c853', emissiveIntensity: 0.4 });
  if (p.role === 'hub') return new THREE.MeshStandardMaterial({ map: damier('#ffffff', 15, 15), roughness: 0.9 });
  if (p.role === 'parcelle') return new THREE.MeshStandardMaterial({ map: damier('#9ff0c4', 10, 10), roughness: 0.9 });
  if (p.role === 'pont') return new THREE.MeshStandardMaterial({ map: damier('#e9d5ff', p.sx / 2, p.sz / 2), roughness: 0.9 });
  const hash = [...p.id].reduce((h, ch) => h + ch.charCodeAt(0), 0);
  return new THREE.MeshStandardMaterial({ map: damier(PASTELS[hash % PASTELS.length], p.sx / 2, p.sz / 2), roughness: 0.8 });
}

function creerMaillage(p) {
  let m;
  if (p.type === 'zone') {
    // Bouton plat et lumineux, non solide
    m = new THREE.Mesh(
      new THREE.BoxGeometry(p.sx, 0.15, p.sz),
      new THREE.MeshStandardMaterial({ color: COULEUR_ZONE[p.action], emissive: COULEUR_ZONE[p.action], emissiveIntensity: 0.5 }),
    );
    m.position.set(p.x, 0.58, p.z);
  } else {
    m = new THREE.Mesh(new THREE.BoxGeometry(p.sx, p.sy, p.sz), materiau(p));
    m.position.set(p.x, p.y, p.z);
    m.castShadow = p.type !== 'mortel' && p.role !== 'hub' && p.role !== 'parcelle';
  }
  m.receiveShadow = true;
  scene.add(m);
  return m;
}
fixes.forEach(creerMaillage);

// Panneaux du hub
const panneauHub = panneau(['💘 SLOP TYCOON ∞', '🧗 Obby infini : tout droit ↑'], { fond: 'rgba(255,79,154,.85)', largeur: 9 });
panneauHub.position.set(0, 11, -15);
scene.add(panneauHub);

// Décor de chaque parcelle
const decorParcelles = Monde.PARCELLES.map((pc, i) => {
  const droppers = [];
  for (let k = 0; k < Monde.MAX_DROPPERS; k++) {
    const pos = Monde.positionDropper(i, k);
    const d = new THREE.Group();
    const corps = new THREE.Mesh(new THREE.BoxGeometry(1.1, 1.4, 1.1), new THREE.MeshStandardMaterial({ color: '#7c3aed', metalness: 0.3, roughness: 0.4 }));
    const bec = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.25, 0.6, 8), new THREE.MeshStandardMaterial({ color: '#ffd23f', emissive: '#ffb300', emissiveIntensity: 0.4 }));
    bec.position.y = -1;
    const pied = new THREE.Mesh(new THREE.BoxGeometry(0.2, 4.5, 0.2), new THREE.MeshStandardMaterial({ color: '#c69cff' }));
    pied.position.set(0, -2, -1.1 * pc.sens);
    corps.castShadow = true;
    d.add(corps, bec, pied);
    d.position.set(pos.x, pos.y, pos.z);
    d.visible = false;
    scene.add(d);
    droppers.push(d);
  }
  // Arches d'upgrader au-dessus du tapis (une par niveau)
  const arches = [];
  for (let u = 0; u < 6; u++) {
    const arche = new THREE.Mesh(
      new THREE.TorusGeometry(1.3, 0.12, 8, 24, Math.PI),
      new THREE.MeshStandardMaterial({ color: '#00e5ff', emissive: '#00e5ff', emissiveIntensity: 0.8 }),
    );
    arche.position.set(pc.x + 1 + u * 0.6, 1.1, pc.z - 6 * pc.sens);
    arche.rotation.y = Math.PI / 2;
    arche.visible = false;
    scene.add(arche);
    arches.push(arche);
  }
  // Enseigne sur le bord extérieur, pour ne pas gêner la caméra des voisins
  const enseigne = panneau(['🏗️ Parcelle libre', 'Connecte-toi pour la prendre'], { largeur: 6 });
  enseigne.position.set(Math.abs(pc.x) > 30 ? pc.x + Math.sign(pc.x) * 9 : pc.x, 5, Math.abs(pc.x) > 30 ? pc.z : pc.z + 9);
  scene.add(enseigne);
  const panneauBanque = panneau(['🏦 0'], { fond: 'rgba(0,200,83,.85)', largeur: 3 });
  panneauBanque.position.set(pc.x + 7.5, 4, pc.z - 6 * pc.sens);
  panneauBanque.visible = false;
  scene.add(panneauBanque);
  const prix = {};
  for (const z of Monde.zonesParcelle(i)) {
    const s = panneau(z.action === 'collecter' ? ['💰 Collecter'] : ['…', '…'], { fond: `${COULEUR_ZONE[z.action]}dd`, largeur: 3.4 });
    s.position.set(z.x, z.action === 'collecter' ? 2.2 : 2.8, z.z);
    s.visible = false;
    scene.add(s);
    prix[z.action] = s;
  }
  return { droppers, arches, enseigne, panneauBanque, prix, etat: null, cleEtat: '' };
});

// ─── Obby infini : segments chargés autour du joueur ───────────
const segments = new Map(); // n → { plats, maillages, panneau }
let plateformes = [...fixes];

function majSegments(z) {
  const courant = Monde.segmentPourZ(z);
  const voulus = new Set();
  for (let n = Math.max(1, courant - 1); n <= courant + 2; n++) voulus.add(n);
  let change = false;
  for (const [n, seg] of segments) {
    if (voulus.has(n)) continue;
    for (const m of [...seg.maillages, seg.panneau]) {
      scene.remove(m);
      m.geometry?.dispose();
      m.material.map?.dispose();
      m.material.dispose();
    }
    segments.delete(n);
    change = true;
  }
  for (const n of voulus) {
    if (segments.has(n)) continue;
    const plats = Monde.plateformesSegment(n);
    const maillages = plats.map(creerMaillage);
    const cp = plats[plats.length - 1];
    const s = panneau([`🏁 Checkpoint ${n}`], { fond: 'rgba(255,79,154,.85)', largeur: 4 });
    s.position.set(cp.x, cp.y + 5, cp.z);
    scene.add(s);
    segments.set(n, { plats, maillages, panneau: s });
    change = true;
  }
  if (change) plateformes = fixes.concat(...[...segments.values()].map((s) => s.plats));
}

// ─── Drops : cubes cosmétiques sur les tapis ───────────────────
const MAX_DROPS = 500;
const drops = new THREE.InstancedMesh(
  new THREE.BoxGeometry(0.45, 0.45, 0.45),
  new THREE.MeshStandardMaterial({ color: '#ffffff', emissive: '#ff2d7a', emissiveIntensity: 0.25 }),
  MAX_DROPS,
);
drops.castShadow = true;
drops.count = 0;
drops.frustumCulled = false;
scene.add(drops);
const listeDrops = [];
const minuteursDrop = Monde.PARCELLES.map(() => new Array(Monde.MAX_DROPPERS).fill(0).map(() => Math.random()));
const matrice = new THREE.Matrix4();
const couleurDrop = new THREE.Color();

function majDrops(dt) {
  decorParcelles.forEach((dec, i) => {
    const e = dec.etat;
    if (!e) return;
    const cadence = 1 + 0.5 * e.tapis;
    for (let k = 0; k < e.droppers; k++) {
      minuteursDrop[i][k] -= dt * cadence;
      if (minuteursDrop[i][k] > 0) continue;
      minuteursDrop[i][k] += 1;
      if (listeDrops.length >= MAX_DROPS) continue;
      const p = Monde.positionDropper(i, k);
      listeDrops.push({ i, x: p.x, y: p.y - 1.3, z: p.z, vy: 0, vitesse: 2 + e.tapis, rot: Math.random() * 6 });
    }
  });
  let n = 0;
  for (let j = listeDrops.length - 1; j >= 0; j--) {
    const d = listeDrops[j];
    const dec = decorParcelles[d.i];
    const pc = Monde.PARCELLES[d.i];
    if (!dec.etat || d.x > pc.x + 6.3) { listeDrops.splice(j, 1); continue; }
    if (d.y > 1.35) {
      d.vy -= 20 * dt;
      d.y = Math.max(1.35, d.y + d.vy * dt);
    } else {
      d.x += d.vitesse * dt;
    }
    d.rot += dt * 3;
    // Passer sous les arches d'upgrader transforme le cube en lingot doré
    const ameliore = dec.etat.upgrader > 0 && d.x > pc.x + 1;
    matrice.makeRotationY(d.rot).setPosition(d.x, d.y, d.z);
    drops.setMatrixAt(n, matrice);
    drops.setColorAt(n, couleurDrop.set(ameliore ? '#ffd23f' : '#ff4f9a'));
    n++;
  }
  drops.count = n;
  drops.instanceMatrix.needsUpdate = true;
  if (drops.instanceColor) drops.instanceColor.needsUpdate = true;
}

// ─── Avatars en blocs ──────────────────────────────────────────
const textureVisage = (() => {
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
})();

function creerAvatar(couleur, pseudo) {
  const avatar = new THREE.Group();
  const peau = new THREE.MeshStandardMaterial({ color: '#ffd9b8' });
  const haut = new THREE.MeshStandardMaterial({ color: couleur });
  const bas = new THREE.MeshStandardMaterial({ color: '#2d1b2e' });
  const visage = new THREE.MeshStandardMaterial({ map: textureVisage });
  const bloc = (w, h, d, mat, x, y, z) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    m.position.set(x, y, z);
    m.castShadow = true;
    return m;
  };
  const membre = (mat, x, y, l) => {
    const pivot = new THREE.Group();
    pivot.position.set(x, y, 0);
    pivot.add(bloc(0.4, l, 0.4, mat, 0, -l / 2, 0));
    return pivot;
  };
  const tete = bloc(0.7, 0.7, 0.7, [peau, peau, peau, peau, visage, peau], 0, 0.65, 0);
  const torse = bloc(0.9, 0.85, 0.45, haut, 0, -0.1, 0);
  const membres = {
    brasG: membre(haut, -0.66, 0.3, 0.8), brasD: membre(haut, 0.66, 0.3, 0.8),
    jambeG: membre(bas, -0.22, -0.52, 0.48), jambeD: membre(bas, 0.22, -0.52, 0.48),
  };
  avatar.add(tete, torse, ...Object.values(membres));
  const etiquette = panneau([pseudo], { largeur: 2.6 });
  etiquette.position.y = 1.7;
  avatar.add(etiquette);
  avatar.userData = { membres, phase: 0, bulle: null };
  scene.add(avatar);
  return avatar;
}

function animerAvatar(avatar, vitesse, auSol, dt) {
  const { membres } = avatar.userData;
  if (vitesse > 0.5) avatar.userData.phase += dt * 12;
  const swing = auSol && vitesse > 0.5 ? Math.sin(avatar.userData.phase) * 0.8 : 0;
  membres.jambeG.rotation.x = auSol ? swing : -0.5;
  membres.jambeD.rotation.x = auSol ? -swing : 0.4;
  membres.brasG.rotation.x = auSol ? -swing : -2.6;
  membres.brasD.rotation.x = auSol ? swing : -2.6;
}

function bulle(avatar, texte) {
  avatar.userData.bulle?.removeFromParent();
  const b = panneau([texte], { fond: 'rgba(255,255,255,.95)', couleur: '#2d1b2e', largeur: 4 });
  b.position.y = 2.6;
  avatar.add(b);
  avatar.userData.bulle = b;
  setTimeout(() => { if (avatar.userData.bulle === b) { b.removeFromParent(); avatar.userData.bulle = null; } }, 3500);
}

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
let pitch = 0.45;
let distance = 11;
let glisse = null;
renderer.domElement.addEventListener('pointerdown', (e) => { glisse = { x: e.clientX, y: e.clientY }; });
addEventListener('pointerup', () => { glisse = null; });
addEventListener('pointermove', (e) => {
  if (!glisse) return;
  yaw -= (e.clientX - glisse.x) * 0.006;
  pitch = Math.max(0.05, Math.min(1.3, pitch + (e.clientY - glisse.y) * 0.004));
  glisse = { x: e.clientX, y: e.clientY };
});
renderer.domElement.addEventListener('wheel', (e) => {
  e.preventDefault();
  distance = Math.max(5, Math.min(30, distance + Math.sign(e.deltaY) * 1.5));
}, { passive: false });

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

// ─── Joueur local ──────────────────────────────────────────────
const joueur = creerJoueur(Monde.SPAWN);
let monAvatar = null;
let orientation = 0;
let zonesActives = new Set();

// ─── Réseau ────────────────────────────────────────────────────
let ws = null;
let monId = null;
let maParcelle = null;
let moi = null; // dernier état « moi » reçu
let enJeu = false;
let pseudoChoisi = '';
const autres = new Map(); // id → { avatar, cible, vitesse, auSol }

function envoyer(msg) {
  if (ws && ws.readyState === WebSocket.OPEN) ws.send(JSON.stringify(msg));
}

function connecter() {
  const url = `${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/ws`;
  ws = new WebSocket(url);
  ws.addEventListener('open', () => {
    envoyer({ t: 'rejoindre', pseudo: pseudoChoisi, token: localStorage.getItem('slop-token') || undefined });
  });
  ws.addEventListener('message', (e) => recevoir(JSON.parse(e.data)));
  ws.addEventListener('close', () => {
    if (!enJeu) return;
    enJeu = false;
    toast('Connexion perdue… reconnexion au cloud émotionnel ☁️', 'noir');
    setTimeout(connecter, 2000);
  });
}

function recevoir(msg) {
  switch (msg.t) {
    case 'erreur':
      $('message-connexion').textContent = msg.erreur;
      $('ecran-debut').hidden = false;
      ws.close();
      break;
    case 'bienvenue': {
      const premiere = !monAvatar;
      monId = msg.id;
      maParcelle = msg.parcelle;
      localStorage.setItem('slop-token', msg.token);
      localStorage.setItem('slop-pseudo', pseudoChoisi);
      enJeu = true;
      $('ecran-debut').hidden = true;
      $('message-connexion').textContent = '';
      if (premiere) {
        monAvatar = creerAvatar(msg.couleur, pseudoChoisi);
        afficherEmotes(msg.emotes);
      }
      teleporter('base');
      toast(maParcelle === null
        ? 'Bienvenue ! Toutes les parcelles sont prises 😭 Va grimper l’obby !'
        : 'Bienvenue sur ta parcelle ! Dans un monde où l’argent tombe du ciel… ✨', 'violet');
      bip(440, 0.2, 'triangle');
      break;
    }
    case 'moi': {
      const avant = moi;
      moi = msg;
      joueur.etape = Math.max(joueur.etape, msg.record);
      majHud();
      if (avant && msg.niveaux.renaissances > avant.niveaux.renaissances) teleporter('base');
      break;
    }
    case 'gain':
      toast(`+${formater(msg.montant)} 💸 ${msg.raison}`, 'rose');
      sonArgent();
      break;
    case 'info':
      toast(msg.texte, msg.genre);
      if (msg.genre === 'rose') bip(660, 0.25, 'triangle', 0.07);
      break;
    case 'emote': {
      const av = msg.id === monId ? monAvatar : autres.get(msg.id)?.avatar;
      if (av) bulle(av, msg.texte);
      break;
    }
    case 'monde':
      majMonde(msg);
      break;
  }
}

function majMonde(msg) {
  const vus = new Set();
  for (const j of msg.joueurs) {
    if (j.id === monId) continue;
    vus.add(j.id);
    let a = autres.get(j.id);
    if (!a) {
      a = { avatar: creerAvatar(j.couleur, j.pseudo), cible: { ...j }, vitesse: 0, auSol: true };
      a.avatar.position.set(j.x, j.y, j.z);
      autres.set(j.id, a);
    }
    a.vitesse = Math.hypot(j.x - a.cible.x, j.z - a.cible.z) * 10;
    a.auSol = Math.abs(j.y - a.cible.y) < 0.05;
    a.cible = j;
  }
  for (const [id, a] of autres) {
    if (!vus.has(id)) { a.avatar.removeFromParent(); autres.delete(id); }
  }

  msg.parcelles.forEach((p, i) => {
    const dec = decorParcelles[i];
    const cle = p ? `${p.id}|${p.droppers}|${p.upgrader}|${p.tapis}|${p.renaissances}` : '';
    dec.etat = p;
    if (cle === dec.cleEtat) return;
    dec.cleEtat = cle;
    dec.droppers.forEach((d, k) => { d.visible = !!p && k < p.droppers; });
    dec.arches.forEach((a, k) => { a.visible = !!p && k < p.upgrader; });
    dec.enseigne.userData.ecrire(p
      ? [`🏭 ${p.pseudo}`, `${p.droppers} droppers · ×${2 ** p.upgrader * (1 + p.renaissances)}`]
      : ['🏗️ Parcelle libre', 'Connecte-toi pour la prendre']);
  });

  $('hud-en-ligne').textContent = msg.joueurs.length;
  $('classement').replaceChildren(...msg.top.map((s, i) => {
    const li = document.createElement('li');
    li.textContent = `${['🥇', '🥈', '🥉'][i] || `#${i + 1}`} ${s.pseudo} — ${formater(s.total)} 💸 · 🧗${s.record}${s.renaissances ? ` · 🌀${s.renaissances}` : ''}`;
    return li;
  }));
  $('en-ligne').replaceChildren(...msg.joueurs.map((j) => {
    const li = document.createElement('li');
    li.textContent = j.pseudo + (j.id === monId ? ' (toi)' : '');
    li.style.setProperty('--c', j.couleur);
    return li;
  }));
}

const NOMS = { dropper: 'Dropper +1', upgrader: 'Upgrader ×2', tapis: 'Tapis turbo', renaissance: 'Renaissance 🌀' };
function majHud() {
  if (!moi) return;
  $('hud-argent').textContent = formater(moi.argent);
  $('hud-revenu').textContent = formater(moi.revenu);
  $('hud-banque').textContent = formater(moi.banque);
  $('hud-record').textContent = moi.record;
  $('hud-multi').textContent = 2 ** moi.niveaux.upgrader * (1 + moi.niveaux.renaissances);
  if (maParcelle === null) return;
  const dec = decorParcelles[maParcelle];
  dec.panneauBanque.visible = true;
  dec.panneauBanque.userData.ecrire([`🏦 ${formater(moi.banque)}`]);
  for (const [action, sprite] of Object.entries(dec.prix)) {
    sprite.visible = true;
    if (action === 'collecter') continue;
    const p = moi.prix[action];
    const cle = `${action}|${p}`;
    if (sprite.userData.cle === cle) continue;
    sprite.userData.cle = cle;
    sprite.userData.ecrire([NOMS[action], p === null ? 'MAX 💯' : `💸 ${formater(p)}`]);
  }
}

function afficherEmotes(liste) {
  $('emotes').replaceChildren(...liste.map((texte, i) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.textContent = texte;
    b.addEventListener('click', () => { envoyer({ t: 'emote', i }); b.blur(); });
    return b;
  }));
}

const formPseudo = $('form-pseudo');
formPseudo.pseudo.value = localStorage.getItem('slop-pseudo') || '';
formPseudo.addEventListener('submit', (e) => {
  e.preventDefault();
  pseudoChoisi = formPseudo.pseudo.value.trim();
  if (!pseudoChoisi) { $('message-connexion').textContent = 'Il faut un pseudo pour entrer dans le métavers.'; return; }
  $('message-connexion').textContent = 'Connexion au cloud émotionnel…';
  connecter();
});

function teleporter(ou) {
  let cible;
  if (ou === 'obby' && moi && moi.record > 0) {
    cible = Monde.spawnCheckpoint(moi.record);
    toast(`Téléportation au checkpoint ${moi.record} 🧗`);
  } else if (ou === 'obby') {
    cible = { x: 0, y: 1.5, z: -10 };
    toast('L’obby commence ici. Bonne chance, champion·ne 🧗');
  } else {
    cible = maParcelle === null ? { ...Monde.SPAWN } : Monde.spawnParcelle(maParcelle);
  }
  joueur.checkpoint = { ...cible };
  respawn(joueur);
  yaw = 0;
  zonesActives = new Set();
}
document.querySelectorAll('[data-tp]').forEach((b) => b.addEventListener('click', () => {
  if (enJeu) teleporter(b.dataset.tp);
  b.blur();
}));

// ─── Boucle ────────────────────────────────────────────────────
let dernier = performance.now();
let horloge = 0;
let dernierEnvoi = 0;
const envoyerPosition = () => envoyer({
  t: 'pos', x: +joueur.pos.x.toFixed(2), y: +joueur.pos.y.toFixed(2), z: +joueur.pos.z.toFixed(2), ry: +orientation.toFixed(2),
});

function boucle(maintenant) {
  const dt = Math.min(0.05, (maintenant - dernier) / 1000);
  dernier = maintenant;
  horloge += dt;

  majSegments(joueur.pos.z);
  majPlateformes(plateformes, horloge);
  for (const seg of segments.values()) {
    seg.plats.forEach((p, k) => { if (p.mouvement) seg.maillages[k].position.x = p.x; });
  }

  if (enJeu) {
    const ev = pas(joueur, lireEntree(), dt, plateformes);
    if (ev.saut) {
      bip(330, 0.08, 'square', 0.03);
      if (Math.random() < 0.08) toast(pick(SLOP_SAUT));
    }
    if (ev.mort) {
      toast(pick(SLOP_MORT), 'noir');
      bip(160, 0.3, 'sawtooth', 0.05);
      respawn(joueur);
    }
    if (ev.checkpoint) {
      envoyerPosition();
      envoyer({ t: 'checkpoint', n: joueur.etape });
    }
    // Boutons de la parcelle : une action quand on entre dans la zone
    const dansZones = new Set(ev.zones.filter((z) => z.parcelle === maParcelle).map((z) => z.action));
    for (const action of dansZones) {
      if (zonesActives.has(action)) continue;
      envoyerPosition();
      envoyer(action === 'collecter' ? { t: 'collecter' } : { t: 'acheter', item: action });
    }
    zonesActives = dansZones;

    if (maintenant - dernierEnvoi > 100) {
      dernierEnvoi = maintenant;
      envoyerPosition();
    }
  } else if (!monAvatar) {
    yaw += dt * 0.15; // la caméra tourne doucement dans le menu
  }

  if (monAvatar) {
    const vitesse = Math.hypot(joueur.vel.x, joueur.vel.z);
    if (enJeu && vitesse > 0.1) {
      const cible = Math.atan2(joueur.vel.x, joueur.vel.z);
      let d = cible - orientation;
      d = Math.atan2(Math.sin(d), Math.cos(d));
      orientation += d * Math.min(1, dt * 12);
    }
    monAvatar.position.set(joueur.pos.x, joueur.pos.y, joueur.pos.z);
    monAvatar.rotation.y = orientation;
    animerAvatar(monAvatar, vitesse, joueur.auSol, dt);
  }

  // Interpolation des autres joueurs
  for (const a of autres.values()) {
    const p = a.avatar.position;
    const k = Math.min(1, dt * 12);
    p.x += (a.cible.x - p.x) * k;
    p.y += (a.cible.y - p.y) * k;
    p.z += (a.cible.z - p.z) * k;
    let d = (a.cible.ry || 0) - a.avatar.rotation.y;
    d = Math.atan2(Math.sin(d), Math.cos(d));
    a.avatar.rotation.y += d * k;
    animerAvatar(a.avatar, a.vitesse, a.auSol, dt);
  }

  majDrops(dt);

  // Caméra à la 3e personne
  const cible = new THREE.Vector3(joueur.pos.x, joueur.pos.y + 1, joueur.pos.z);
  camera.position.set(
    cible.x + Math.sin(yaw) * Math.cos(pitch) * distance,
    cible.y + Math.sin(pitch) * distance,
    cible.z + Math.cos(yaw) * Math.cos(pitch) * distance,
  );
  camera.lookAt(cible);
  soleil.position.set(cible.x + 12, cible.y + 30, cible.z + 10);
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
requestAnimationFrame(boucle);
