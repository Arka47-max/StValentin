'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('path');
const { pathToFileURL } = require('url');

const charger = () => import(pathToFileURL(path.join(__dirname, '..', 'public', 'js', 'moteur.js')).href);

const repos = { avant: 0, cote: 0, saut: false, yaw: 0 };

function simuler(m, joueur, niveau, entree, secondes) {
  const evs = [];
  for (let t = 0; t < secondes; t += 1 / 60) evs.push(m.pas(joueur, entree, 1 / 60, niveau));
  return evs;
}

test('le niveau est déterministe', async () => {
  const m = await charger();
  assert.deepEqual(m.creerNiveau(1), m.creerNiveau(1));
  assert.notDeepEqual(m.creerNiveau(1), m.creerNiveau(2));
});

test('le niveau contient un spawn, des checkpoints, une fin et des cœurs', async () => {
  const m = await charger();
  const n = m.creerNiveau();
  const types = n.plateformes.map((p) => p.type);
  assert.equal(types.filter((t) => t === 'fin').length, 1);
  assert.equal(types.filter((t) => t === 'checkpoint').length, m.NB_ETAPES); // spawn + 5 étapes
  assert.ok(types.includes('mortel'));
  assert.ok(types.includes('mobile'));
  assert.ok(n.coeurs.length > 0);
});

test('tous les sauts du parcours sont faisables', async () => {
  const m = await charger();
  for (const seed of [1, 2, 3, 14022026]) {
    const chemin = m.creerNiveau(seed).plateformes.filter((p) => p.chemin);
    for (let i = 1; i < chemin.length; i++) {
      const a = chemin[i - 1], b = chemin[i];
      const trouZ = (a.z - a.sz / 2) - (b.z + b.sz / 2);
      const montee = b.y - a.y;
      assert.ok(trouZ > 0 && trouZ <= 3.8, `trou de ${trouZ} (seed ${seed})`);
      assert.ok(montee <= 1.2, `montée de ${montee} (seed ${seed})`);
    }
  }
});

test('le joueur tombe puis se pose sur le spawn', async () => {
  const m = await charger();
  const n = m.creerNiveau();
  const j = m.creerJoueur({ x: 0, y: 5, z: 0 });
  simuler(m, j, n, repos, 1);
  assert.equal(j.auSol, true);
  assert.ok(Math.abs(j.pos.y - (0.5 + m.DEMI.y)) < 0.01);
});

test('sauter donne une vitesse verticale seulement depuis le sol', async () => {
  const m = await charger();
  const n = m.creerNiveau();
  const j = m.creerJoueur(n.spawn);
  simuler(m, j, n, repos, 0.5);
  const ev = m.pas(j, { ...repos, saut: true }, 1 / 60, n);
  assert.equal(ev.saut, true);
  assert.ok(j.vel.y > 10);
  const ev2 = m.pas(j, { ...repos, saut: true }, 1 / 60, n);
  assert.equal(ev2.saut, false); // pas de double saut
});

test('avancer déplace le joueur vers -z quand la caméra regarde devant', async () => {
  const m = await charger();
  const n = m.creerNiveau();
  const j = m.creerJoueur(n.spawn);
  simuler(m, j, n, { ...repos, avant: 1 }, 0.3);
  assert.ok(j.pos.z < -1);
});

test('tomber dans le vide = mort, puis respawn au checkpoint', async () => {
  const m = await charger();
  const n = { plateformes: [], coeurs: [] };
  const j = m.creerJoueur({ x: 0, y: 0, z: 0 });
  const evs = simuler(m, j, n, repos, 3);
  assert.ok(evs.some((e) => e.mort));
  m.respawn(j);
  assert.deepEqual(j.pos, { x: 0, y: 0, z: 0 });
});

test('toucher une plateforme rouge est mortel', async () => {
  const m = await charger();
  const n = { plateformes: [{ x: 0, y: 0, z: 0, sx: 4, sy: 1, sz: 4, type: 'mortel', dx: 0, dz: 0 }], coeurs: [] };
  const j = m.creerJoueur({ x: 0, y: 3, z: 0 });
  const evs = simuler(m, j, n, repos, 1);
  assert.ok(evs.some((e) => e.mort));
});

test('ramasser un cœur', async () => {
  const m = await charger();
  const n = {
    plateformes: [{ x: 0, y: 0, z: 0, sx: 10, sy: 1, sz: 10, type: 'normal', dx: 0, dz: 0 }],
    coeurs: [{ x: 0, y: 1.5, z: -2, pris: false }],
  };
  const j = m.creerJoueur({ x: 0, y: 1.5, z: 0 });
  const total = simuler(m, j, n, { ...repos, avant: 1 }, 0.5).reduce((s, e) => s + e.coeurs, 0);
  assert.equal(total, 1);
  assert.equal(n.coeurs[0].pris, true);
});

test('un checkpoint met à jour le point de réapparition', async () => {
  const m = await charger();
  const n = { plateformes: [{ x: 5, y: 0, z: 5, sx: 4, sy: 1, sz: 4, type: 'checkpoint', etape: 2, dx: 0, dz: 0 }], coeurs: [] };
  const j = m.creerJoueur({ x: 5, y: 2, z: 5 });
  const evs = simuler(m, j, n, repos, 0.5);
  assert.ok(evs.some((e) => e.checkpoint));
  assert.equal(j.etape, 2);
  assert.equal(j.checkpoint.x, 5);
});

test('une plateforme mobile emporte le joueur', async () => {
  const m = await charger();
  const p = { x: 0, y: 0, z: 0, sx: 4, sy: 1, sz: 4, type: 'mobile', dx: 0, dz: 0, mouvement: { amplitude: 1, vitesse: 1, phase: 0 } };
  p.base = { x: 0, y: 0, z: 0 };
  const n = { plateformes: [p], coeurs: [] };
  const j = m.creerJoueur({ x: 0, y: 1.6, z: 0 });
  simuler(m, j, n, repos, 0.2);
  for (let t = 0; t < 1; t += 1 / 60) {
    m.majPlateformes(n, t);
    m.pas(j, repos, 1 / 60, n);
  }
  assert.ok(Math.abs(j.pos.x - p.x) < 0.05, `joueur ${j.pos.x} / plateforme ${p.x}`);
  assert.ok(j.pos.x > 0.5);
});

test('calculerScore est identique côté client et serveur', async () => {
  const m = await charger();
  const { calculerScore } = require('../src/scores');
  for (const cas of [{ coeurs: 0, temps: 0, morts: 0 }, { coeurs: 12, temps: 95.4, morts: 3 }, { coeurs: 0, temps: 999, morts: 50 }]) {
    assert.equal(m.calculerScore(cas), calculerScore(cas));
  }
  assert.equal(m.calculerScore({ coeurs: 0, temps: 999, morts: 50 }), 0);
});
