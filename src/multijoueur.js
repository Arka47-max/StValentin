'use strict';

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { WebSocketServer, WebSocket } = require('ws');
const eco = require('./economie');
const Monde = require('../public/shared/monde');
const { validerPseudo } = require('./validation');

const COULEURS = ['#ff4f9a', '#7c3aed', '#00b0ff', '#00c853', '#ffab00', '#ff6d00', '#e040fb', '#1de9b6'];
const EMOTES = [
  '✨ Synergie !', 'Agree? 👇', '💯 Big aura', 'Skill issue 💀',
  'Je suis ravi·e d’annoncer… 🎉', '🌹 Rizz +1', 'En tant qu’IA… 🤖', '📈 Croissance B2B',
];
const SLOP_ACHAT = ['Investissement disruptif 🚀', 'Ton portefeuille vibre à 528 Hz 🔮', 'Croissance exponentielle débloquée 📈', 'Synergie financière ✨'];

const nombre = (v) => (typeof v === 'number' && Number.isFinite(v) ? Math.max(-1e6, Math.min(1e6, v)) : null);
const pick = (a) => a[Math.floor(Math.random() * a.length)];

/**
 * Serveur multijoueur : état partagé en mémoire, sauvegardé dans un fichier JSON.
 * @param {object} options
 * @param {string} options.fichier  fichier JSON de sauvegarde des joueurs
 * @param {boolean} [options.auto=true]  lance les minuteries (désactivé dans les tests)
 */
function createMultijoueur({ fichier, auto = true, tickMs = 1000, diffusionMs = 100, sauvegardeMs = 15000 } = {}) {
  let sauvegardes = {};
  try {
    sauvegardes = JSON.parse(fs.readFileSync(fichier, 'utf8'));
  } catch (err) {
    if (err.code !== 'ENOENT') throw err;
  }

  const clients = new Map(); // id → client
  const parcelles = Array(Monde.PARCELLES.length).fill(null); // index → id client
  const minuteries = [];
  let wss = null;

  function envoyer(client, msg) {
    if (client.ws.readyState === WebSocket.OPEN) client.ws.send(JSON.stringify(msg));
  }

  function diffuserA(tous, msg) {
    const texte = JSON.stringify(msg);
    for (const c of tous) if (c.ws.readyState === WebSocket.OPEN) c.ws.send(texte);
  }

  function joueursConnectes() {
    return [...clients.values()].filter((c) => c.pseudo);
  }

  function info(client, texte, genre = 'info') {
    envoyer(client, { t: 'info', texte, genre });
  }

  function envoyerMoi(client) {
    const e = client.etat;
    envoyer(client, {
      t: 'moi',
      argent: Math.floor(e.argent),
      banque: Math.floor(e.banque),
      niveaux: { droppers: e.droppers, upgrader: e.upgrader, tapis: e.tapis, renaissances: e.renaissances },
      prix: eco.prix(e),
      revenu: eco.revenuParSeconde(e),
      record: e.record,
      parcelle: client.parcelle,
    });
  }

  function sauvegarder() {
    fs.mkdirSync(path.dirname(fichier), { recursive: true });
    const tmp = `${fichier}.tmp`;
    fs.writeFileSync(tmp, JSON.stringify(sauvegardes, null, 2));
    fs.renameSync(tmp, fichier);
  }

  function classement(n = 10) {
    return Object.values(sauvegardes)
      .sort((a, b) => b.etat.gagneTotal - a.etat.gagneTotal)
      .slice(0, n)
      .map((s) => ({ pseudo: s.pseudo, total: Math.floor(s.etat.gagneTotal), record: s.etat.record, renaissances: s.etat.renaissances }));
  }

  function etatMonde() {
    return {
      t: 'monde',
      joueurs: joueursConnectes().map((c) => ({ id: c.id, pseudo: c.pseudo, couleur: c.couleur, ...c.pos })),
      parcelles: parcelles.map((id) => {
        const c = id && clients.get(id);
        if (!c) return null;
        const e = c.etat;
        return { id: c.id, pseudo: c.pseudo, couleur: c.couleur, droppers: e.droppers, upgrader: e.upgrader, tapis: e.tapis, renaissances: e.renaissances };
      }),
      top: classement(),
    };
  }

  // ─── Actions des joueurs ────────────────────────────────────
  function rejoindre(client, msg) {
    if (client.pseudo) return;
    const v = validerPseudo(msg.pseudo);
    if (!v.ok) return envoyer(client, { t: 'erreur', erreur: v.erreur });

    let token = typeof msg.token === 'string' && Object.hasOwn(sauvegardes, msg.token) ? msg.token : null;
    if (token && joueursConnectes().some((c) => c.token === token)) {
      return envoyer(client, { t: 'erreur', erreur: 'Tu es déjà connecté·e dans un autre onglet 👀' });
    }
    if (!token) {
      token = crypto.randomUUID();
      sauvegardes[token] = { pseudo: v.pseudo, etat: eco.etatInitial() };
    }
    const save = sauvegardes[token];
    save.pseudo = v.pseudo;
    save.etat = { ...eco.etatInitial(), ...save.etat };

    client.token = token;
    client.pseudo = v.pseudo;
    client.etat = save.etat;
    client.couleur = COULEURS[parseInt(token.slice(0, 8), 16) % COULEURS.length];
    const libre = parcelles.indexOf(null);
    client.parcelle = libre === -1 ? null : libre;
    if (libre !== -1) parcelles[libre] = client.id;
    client.pos = client.parcelle === null ? { ...Monde.SPAWN, ry: 0 } : { ...Monde.spawnParcelle(client.parcelle), ry: 0 };

    envoyer(client, { t: 'bienvenue', id: client.id, token, parcelle: client.parcelle, couleur: client.couleur, emotes: EMOTES });
    envoyerMoi(client);
    if (client.parcelle === null) info(client, 'Toutes les parcelles sont prises 😭 Tu peux quand même grimper l’obby infini !');
    diffuserA(joueursConnectes().filter((c) => c !== client), { t: 'info', texte: `${client.pseudo} a rejoint le métavers ✨`, genre: 'violet' });
  }

  function zoneDeLaParcelle(client, action) {
    if (client.parcelle === null) return null;
    return Monde.zonesParcelle(client.parcelle).find((z) => z.action === action);
  }

  function acheter(client, msg) {
    const zone = zoneDeLaParcelle(client, msg.item);
    if (!zone) return info(client, 'Il te faut une parcelle pour acheter ça.', 'noir');
    if (!Monde.dansZone(client.pos, zone)) return info(client, 'Marche sur le bouton pour acheter 👣', 'noir');
    const r = eco.acheter(client.etat, msg.item);
    if (!r.ok) return info(client, r.raison, 'noir');
    info(client, msg.item === 'renaissance'
      ? `🌀 RENAISSANCE IA ! Multiplicateur ×${1 + client.etat.renaissances}`
      : `${eco.LIBELLES[msg.item]} acheté ! ${pick(SLOP_ACHAT)}`, 'rose');
    envoyerMoi(client);
  }

  function collecter(client) {
    const zone = zoneDeLaParcelle(client, 'collecter');
    if (!zone || !Monde.dansZone(client.pos, zone)) return;
    const montant = eco.collecter(client.etat);
    if (montant > 0) envoyer(client, { t: 'gain', montant, raison: 'Collecte' });
    envoyerMoi(client);
  }

  function checkpoint(client, msg) {
    const n = msg.n;
    const e = client.etat;
    if (!Number.isInteger(n) || n <= e.record || n - e.record > 3) return;
    const cible = Monde.spawnCheckpoint(n);
    if (Math.hypot(client.pos.x - cible.x, client.pos.y - cible.y, client.pos.z - cible.z) > 6) return;
    let total = 0;
    for (let k = e.record + 1; k <= n; k++) total += eco.recompenseCheckpoint(k, e);
    e.record = n;
    e.argent += total;
    e.gagneTotal += total;
    envoyer(client, { t: 'gain', montant: total, raison: `Checkpoint ${n}` });
    envoyerMoi(client);
  }

  function emote(client, msg) {
    const maintenant = Date.now();
    if (!Number.isInteger(msg.i) || !EMOTES[msg.i] || maintenant - (client.derniereEmote || 0) < 1000) return;
    client.derniereEmote = maintenant;
    diffuserA(joueursConnectes(), { t: 'emote', id: client.id, texte: EMOTES[msg.i] });
  }

  function position(client, msg) {
    const x = nombre(msg.x), y = nombre(msg.y), z = nombre(msg.z), ry = nombre(msg.ry);
    if (x === null || y === null || z === null) return;
    client.pos = { x, y, z, ry: ry ?? 0 };
  }

  function recevoir(client, brut) {
    let msg;
    try { msg = JSON.parse(brut); } catch { return; }
    if (!msg || typeof msg !== 'object') return;
    if (msg.t === 'rejoindre') return rejoindre(client, msg);
    if (!client.pseudo) return;
    if (msg.t === 'pos') return position(client, msg);
    if (msg.t === 'acheter') return acheter(client, msg);
    if (msg.t === 'collecter') return collecter(client);
    if (msg.t === 'checkpoint') return checkpoint(client, msg);
    if (msg.t === 'emote') return emote(client, msg);
  }

  function quitter(client) {
    clients.delete(client.id);
    if (client.parcelle !== null && client.parcelle !== undefined) parcelles[client.parcelle] = null;
    if (client.pseudo) {
      diffuserA(joueursConnectes(), { t: 'info', texte: `${client.pseudo} a quitté le métavers 👋`, genre: 'noir' });
      sauvegarder();
    }
  }

  // ─── Boucles ────────────────────────────────────────────────
  function tick(secondes = tickMs / 1000) {
    for (const c of joueursConnectes()) {
      if (c.parcelle === null) continue;
      eco.produire(c.etat, secondes);
      envoyerMoi(c);
    }
  }

  function diffuser() {
    if (clients.size) diffuserA(joueursConnectes(), etatMonde());
  }

  function attacher(server) {
    wss = new WebSocketServer({ server, path: '/ws', maxPayload: 4096 });
    wss.on('connection', (ws) => {
      const client = { id: crypto.randomUUID().slice(0, 8), ws, pseudo: null, parcelle: null, pos: { ...Monde.SPAWN, ry: 0 } };
      clients.set(client.id, client);
      ws.on('message', (data) => recevoir(client, data.toString()));
      ws.on('close', () => quitter(client));
      ws.on('error', () => ws.close());
    });
    if (auto) {
      minuteries.push(setInterval(tick, tickMs), setInterval(diffuser, diffusionMs), setInterval(sauvegarder, sauvegardeMs));
    }
    return wss;
  }

  function fermer() {
    minuteries.forEach(clearInterval);
    for (const c of clients.values()) c.ws.terminate();
    if (wss) wss.close();
    sauvegarder();
  }

  return { attacher, fermer, tick, diffuser, sauvegarder, classement, clients, parcelles, EMOTES };
}

module.exports = { createMultijoueur, EMOTES };
