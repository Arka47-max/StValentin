'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');
const http = require('http');
const WebSocket = require('ws');
const { createMultijoueur } = require('../src/multijoueur');
const Monde = require('../public/shared/monde');

/** Démarre un serveur de test sur un port libre, sans minuteries. */
async function demarrer(fichier = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'mj-')), 'joueurs.json')) {
  const server = http.createServer();
  const mj = createMultijoueur({ fichier, auto: false });
  mj.attacher(server);
  await new Promise((r) => server.listen(0, r));
  const url = `ws://localhost:${server.address().port}/ws`;
  const fermer = () => new Promise((r) => { mj.fermer(); server.close(r); });
  return { mj, url, fichier, fermer };
}

/** Client de test : garde tous les messages reçus et permet d'en attendre un. */
async function client(url) {
  const ws = new WebSocket(url);
  const messages = [];
  const attentes = [];
  ws.on('message', (d) => {
    const msg = JSON.parse(d);
    const a = attentes.find((x) => x.filtre(msg));
    if (a) { attentes.splice(attentes.indexOf(a), 1); a.resoudre(msg); } else messages.push(msg);
  });
  await new Promise((r) => ws.on('open', r));
  return {
    ws,
    messages,
    envoyer: (m) => ws.send(JSON.stringify(m)),
    attendre: (filtre) => {
      const deja = messages.find(filtre);
      if (deja) { messages.splice(messages.indexOf(deja), 1); return Promise.resolve(deja); }
      return new Promise((resoudre, rejeter) => {
        attentes.push({ filtre, resoudre });
        setTimeout(() => rejeter(new Error('message attendu non reçu')), 2000);
      });
    },
    vider: () => messages.splice(0),
  };
}

async function rejoindre(url, pseudo, token) {
  const c = await client(url);
  c.envoyer({ t: 'rejoindre', pseudo, token });
  const bienvenue = await c.attendre((m) => m.t === 'bienvenue');
  const moi = await c.attendre((m) => m.t === 'moi');
  return { c, bienvenue, moi };
}

const pause = (ms) => new Promise((r) => setTimeout(r, ms));

test('rejoindre avec un pseudo invalide renvoie une erreur', async () => {
  const s = await demarrer();
  const c = await client(s.url);
  c.envoyer({ t: 'rejoindre', pseudo: '<script>' });
  const msg = await c.attendre((m) => m.t === 'erreur');
  assert.match(msg.erreur, /uniquement/);
  c.ws.close();
  await s.fermer();
});

test('rejoindre donne un token, une parcelle et l’état de départ', async () => {
  const s = await demarrer();
  const { c, bienvenue, moi } = await rejoindre(s.url, 'Camille');
  assert.ok(bienvenue.token);
  assert.equal(bienvenue.parcelle, 0);
  assert.equal(moi.argent, 0);
  assert.equal(moi.niveaux.droppers, 1);
  assert.ok(bienvenue.emotes.length > 0);
  c.ws.close();
  await s.fermer();
});

test('deux joueurs se voient dans l’état du monde', async () => {
  const s = await demarrer();
  const a = await rejoindre(s.url, 'Alice');
  const b = await rejoindre(s.url, 'Bob');
  assert.equal(b.bienvenue.parcelle, 1);
  b.c.envoyer({ t: 'pos', x: 3, y: 1.5, z: 4, ry: 1 });
  await pause(50);
  s.mj.diffuser();
  const monde = await a.c.attendre((m) => m.t === 'monde');
  const bob = monde.joueurs.find((j) => j.pseudo === 'Bob');
  assert.deepEqual([bob.x, bob.z], [3, 4]);
  assert.equal(monde.parcelles[0].pseudo, 'Alice');
  assert.equal(monde.parcelles[1].pseudo, 'Bob');
  a.c.ws.close(); b.c.ws.close();
  await s.fermer();
});

test('les droppers produisent, et il faut être sur le bouton pour collecter', async () => {
  const s = await demarrer();
  const { c } = await rejoindre(s.url, 'Léo');
  s.mj.tick(5);
  const apres = await c.attendre((m) => m.t === 'moi' && m.banque === 5);
  assert.equal(apres.argent, 0);

  c.envoyer({ t: 'collecter' }); // loin du bouton : rien ne se passe
  const zone = Monde.zonesParcelle(0).find((z) => z.action === 'collecter');
  c.envoyer({ t: 'pos', x: zone.x, y: 1.5, z: zone.z });
  c.envoyer({ t: 'collecter' });
  const gain = await c.attendre((m) => m.t === 'gain');
  assert.equal(gain.montant, 5);
  const moi = await c.attendre((m) => m.t === 'moi' && m.argent === 5);
  assert.equal(moi.banque, 0);
  c.ws.close();
  await s.fermer();
});

test('acheter : refusé sans argent ou loin du bouton', async () => {
  const s = await demarrer();
  const { c } = await rejoindre(s.url, 'Zoé');
  const zone = Monde.zonesParcelle(0).find((z) => z.action === 'dropper');
  c.envoyer({ t: 'acheter', item: 'dropper' });
  assert.match((await c.attendre((m) => m.t === 'info')).texte, /bouton/);
  c.envoyer({ t: 'pos', x: zone.x, y: 1.5, z: zone.z });
  c.envoyer({ t: 'acheter', item: 'dropper' });
  assert.match((await c.attendre((m) => m.t === 'info')).texte, /Pas assez/);
  c.ws.close();
  await s.fermer();
});

test('un checkpoint de l’obby paie une fois, et seulement si on y est', async () => {
  const s = await demarrer();
  const { c } = await rejoindre(s.url, 'Sacha');
  c.envoyer({ t: 'checkpoint', n: 1 }); // pas sur le checkpoint : refusé
  await pause(50);
  assert.ok(!c.messages.some((m) => m.t === 'gain'));

  const cp = Monde.spawnCheckpoint(1);
  c.envoyer({ t: 'pos', ...cp });
  c.envoyer({ t: 'checkpoint', n: 1 });
  const gain = await c.attendre((m) => m.t === 'gain');
  assert.equal(gain.montant, 25);
  const moi = await c.attendre((m) => m.t === 'moi' && m.record === 1);
  assert.equal(moi.argent, 25);

  c.vider();
  c.envoyer({ t: 'checkpoint', n: 1 }); // déjà payé
  const loin = Monde.spawnCheckpoint(50);
  c.envoyer({ t: 'pos', ...loin });
  c.envoyer({ t: 'checkpoint', n: 50 }); // trop loin du record : refusé
  await pause(50);
  assert.ok(!c.messages.some((m) => m.t === 'gain'));
  c.ws.close();
  await s.fermer();
});

test('la progression est sauvegardée dans le JSON et restaurée avec le token', async () => {
  const s = await demarrer();
  const { c, bienvenue } = await rejoindre(s.url, 'Inès');
  s.mj.tick(42);
  await c.attendre((m) => m.t === 'moi' && m.banque === 42);
  c.ws.close();
  await pause(100);
  const json = JSON.parse(fs.readFileSync(s.fichier, 'utf8'));
  assert.equal(json[bienvenue.token].pseudo, 'Inès');
  assert.equal(json[bienvenue.token].etat.banque, 42);
  await s.fermer();

  // Nouveau serveur, même fichier : on retrouve sa progression
  const s2 = await demarrer(s.fichier);
  const retour = await rejoindre(s2.url, 'Inès2', bienvenue.token);
  assert.equal(retour.bienvenue.token, bienvenue.token);
  assert.equal(retour.moi.banque, 42);
  retour.c.ws.close();
  await s2.fermer();
});

test('la parcelle est libérée quand le joueur part', async () => {
  const s = await demarrer();
  const a = await rejoindre(s.url, 'Alice');
  assert.equal(s.mj.parcelles[0], a.bienvenue.id);
  a.c.ws.close();
  await pause(100);
  assert.equal(s.mj.parcelles[0], null);
  await s.fermer();
});

test('les emotes sont diffusées et limitées', async () => {
  const s = await demarrer();
  const a = await rejoindre(s.url, 'Alice');
  const b = await rejoindre(s.url, 'Bob');
  a.c.envoyer({ t: 'emote', i: 0 });
  a.c.envoyer({ t: 'emote', i: 1 }); // trop rapide : ignorée
  a.c.envoyer({ t: 'emote', i: 999 }); // inexistante
  const e = await b.c.attendre((m) => m.t === 'emote');
  assert.equal(e.texte, s.mj.EMOTES[0]);
  await pause(50);
  assert.equal(b.c.messages.filter((m) => m.t === 'emote').length, 0);
  a.c.ws.close(); b.c.ws.close();
  await s.fermer();
});

test('les messages mal formés sont ignorés sans planter', async () => {
  const s = await demarrer();
  const { c } = await rejoindre(s.url, 'Robuste');
  c.ws.send('pas du json');
  c.envoyer(null);
  c.envoyer({ t: 'pos', x: 'a', y: null, z: {} });
  c.envoyer({ t: 'acheter', item: '__proto__' });
  c.envoyer({ t: 'checkpoint', n: 'x' });
  await pause(50);
  s.mj.diffuser();
  const monde = await c.attendre((m) => m.t === 'monde');
  assert.equal(monde.joueurs.length, 1);
  c.ws.close();
  await s.fermer();
});

test('le même joueur ne peut pas se connecter dans deux onglets', async () => {
  const s = await demarrer();
  const a = await rejoindre(s.url, 'Alice');
  const doublon = await client(s.url);
  doublon.envoyer({ t: 'rejoindre', pseudo: 'Alice', token: a.bienvenue.token });
  assert.match((await doublon.attendre((m) => m.t === 'erreur')).erreur, /autre onglet/);
  a.c.ws.close(); doublon.ws.close();
  await s.fermer();
});

test('un token inconnu crée un nouveau joueur', async () => {
  const s = await demarrer();
  const { c, bienvenue } = await rejoindre(s.url, 'Pirate', 'token-invente');
  assert.notEqual(bienvenue.token, 'token-invente');
  c.ws.close();
  await s.fermer();
});

test('au-delà de 8 joueurs, plus de parcelle mais on peut jouer', async () => {
  const s = await demarrer();
  const joueurs = [];
  for (let i = 0; i < 8; i++) joueurs.push(await rejoindre(s.url, `J${i}`));
  assert.deepEqual(joueurs.map((j) => j.bienvenue.parcelle), [0, 1, 2, 3, 4, 5, 6, 7]);
  const neuvieme = await rejoindre(s.url, 'J8');
  assert.equal(neuvieme.bienvenue.parcelle, null);
  assert.match((await neuvieme.c.attendre((m) => m.t === 'info')).texte, /parcelles sont prises/);
  neuvieme.c.envoyer({ t: 'acheter', item: 'dropper' });
  assert.match((await neuvieme.c.attendre((m) => m.t === 'info')).texte, /parcelle/);
  s.mj.tick(10); // pas de parcelle : pas de production
  assert.equal(s.mj.clients.get(neuvieme.bienvenue.id).etat.banque, 0);
  [...joueurs, neuvieme].forEach((j) => j.c.ws.close());
  await s.fermer();
});

test('acheter avec assez d’argent : dropper puis renaissance', async () => {
  const s = await demarrer();
  const { c, bienvenue } = await rejoindre(s.url, 'Riche');
  const etat = s.mj.clients.get(bienvenue.id).etat;
  const zones = Monde.zonesParcelle(0);
  const sur = (action) => {
    const z = zones.find((x) => x.action === action);
    c.envoyer({ t: 'pos', x: z.x, y: 1.5, z: z.z });
  };

  etat.argent = 24;
  sur('dropper');
  c.envoyer({ t: 'acheter', item: 'dropper' });
  assert.match((await c.attendre((m) => m.t === 'info')).texte, /Dropper \+1 acheté/);
  const moi = await c.attendre((m) => m.t === 'moi' && m.niveaux.droppers === 2);
  assert.equal(moi.argent, 0);
  assert.equal(moi.revenu, 2);

  etat.argent = 50000;
  sur('renaissance');
  c.envoyer({ t: 'acheter', item: 'renaissance' });
  assert.match((await c.attendre((m) => m.t === 'info')).texte, /RENAISSANCE IA/);
  const apres = await c.attendre((m) => m.t === 'moi' && m.niveaux.renaissances === 1);
  assert.equal(apres.niveaux.droppers, 1);
  assert.equal(apres.revenu, 2); // ×2 grâce à la renaissance
  c.ws.close();
  await s.fermer();
});

test('plusieurs checkpoints d’un coup (max 3) sont tous payés', async () => {
  const s = await demarrer();
  const { c } = await rejoindre(s.url, 'Grimpeur');
  c.envoyer({ t: 'pos', ...Monde.spawnCheckpoint(3) });
  c.envoyer({ t: 'checkpoint', n: 3 });
  const gain = await c.attendre((m) => m.t === 'gain');
  assert.equal(gain.montant, 25 + 30 + 35); // 25 × 1,18^k arrondi
  c.ws.close();
  await s.fermer();
});

test('le classement trie par LoveCoins gagnés', async () => {
  const s = await demarrer();
  const a = await rejoindre(s.url, 'Petit');
  const b = await rejoindre(s.url, 'Grand');
  s.mj.clients.get(a.bienvenue.id).etat.gagneTotal = 10;
  s.mj.clients.get(b.bienvenue.id).etat.gagneTotal = 5000;
  assert.deepEqual(s.mj.classement().map((x) => x.pseudo), ['Grand', 'Petit']);
  assert.ok(!('token' in s.mj.classement()[0])); // le token reste secret
  a.c.ws.close(); b.c.ws.close();
  await s.fermer();
});

test('les autres joueurs sont prévenus des arrivées et des départs', async () => {
  const s = await demarrer();
  const a = await rejoindre(s.url, 'Alice');
  const b = await rejoindre(s.url, 'Bob');
  assert.match((await a.c.attendre((m) => m.t === 'info')).texte, /Bob a rejoint/);
  b.c.ws.close();
  assert.match((await a.c.attendre((m) => m.t === 'info')).texte, /Bob a quitté/);
  a.c.ws.close();
  await s.fermer();
});

test('le token n’apparaît jamais dans l’état du monde', async () => {
  const s = await demarrer();
  const { c, bienvenue } = await rejoindre(s.url, 'Secret');
  s.mj.diffuser();
  const monde = await c.attendre((m) => m.t === 'monde');
  assert.ok(!JSON.stringify(monde).includes(bienvenue.token));
  c.ws.close();
  await s.fermer();
});

test('en mode automatique, les minuteries produisent et diffusent toutes seules', async () => {
  const fichier = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'mj-auto-')), 'joueurs.json');
  const server = http.createServer();
  const mj = createMultijoueur({ fichier, tickMs: 50, diffusionMs: 30, sauvegardeMs: 80 });
  mj.attacher(server);
  await new Promise((r) => server.listen(0, r));
  const { c } = await rejoindre(`ws://localhost:${server.address().port}/ws`, 'Auto');
  await c.attendre((m) => m.t === 'monde');
  await c.attendre((m) => m.t === 'moi' && m.banque >= 1);
  await pause(120);
  assert.ok(fs.existsSync(fichier)); // sauvegarde périodique
  c.ws.close();
  await new Promise((r) => { mj.fermer(); server.close(r); });
});

test('un fichier de sauvegarde corrompu empêche le démarrage (pas d’écrasement)', () => {
  const fichier = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'mj-corrompu-')), 'joueurs.json');
  fs.writeFileSync(fichier, '{pas du json');
  assert.throws(() => createMultijoueur({ fichier, auto: false }), SyntaxError);
  assert.equal(fs.readFileSync(fichier, 'utf8'), '{pas du json');
});
