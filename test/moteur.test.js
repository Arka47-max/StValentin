'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('path');
const { pathToFileURL } = require('url');

const charger = () => import(pathToFileURL(path.join(__dirname, '..', 'public', 'js', 'moteur.js')).href);
const repos = { avant: 0, cote: 0, saut: false, yaw: 0 };
const sol = (extra = {}) => ({ x: 0, y: 0, z: 0, sx: 10, sy: 1, sz: 10, type: 'normal', dx: 0, dz: 0, ...extra });

function simuler(m, joueur, plats, entree, secondes) {
  const evs = [];
  for (let t = 0; t < secondes; t += 1 / 60) evs.push(m.pas(joueur, entree, 1 / 60, plats));
  return evs;
}

test('le joueur tombe puis se pose sur le sol', async () => {
  const m = await charger();
  const j = m.creerJoueur({ x: 0, y: 5, z: 0 });
  simuler(m, j, [sol()], repos, 1);
  assert.equal(j.auSol, true);
  assert.ok(Math.abs(j.pos.y - (0.5 + m.DEMI.y)) < 0.01);
});

test('sauter seulement depuis le sol (pas de double saut)', async () => {
  const m = await charger();
  const j = m.creerJoueur({ x: 0, y: 1.6, z: 0 });
  simuler(m, j, [sol()], repos, 0.3);
  assert.equal(m.pas(j, { ...repos, saut: true }, 1 / 60, [sol()]).saut, true);
  assert.ok(j.vel.y > 10);
  assert.equal(m.pas(j, { ...repos, saut: true }, 1 / 60, [sol()]).saut, false);
});

test('avancer déplace vers -z quand la caméra regarde devant', async () => {
  const m = await charger();
  const j = m.creerJoueur({ x: 0, y: 1.6, z: 0 });
  simuler(m, j, [sol()], { ...repos, avant: 1 }, 0.3);
  assert.ok(j.pos.z < -1);
});

test('un mur bloque le déplacement', async () => {
  const m = await charger();
  const mur = sol({ z: -3, y: 2, sx: 10, sy: 4, sz: 1 });
  const j = m.creerJoueur({ x: 0, y: 1.6, z: 0 });
  simuler(m, j, [sol(), mur], { ...repos, avant: 1 }, 1);
  assert.ok(j.pos.z > -3 + 0.5, `z=${j.pos.z}`);
});

test('tomber dans le vide = mort, puis respawn', async () => {
  const m = await charger();
  const j = m.creerJoueur({ x: 0, y: 0, z: 0 });
  assert.ok(simuler(m, j, [], repos, 3).some((e) => e.mort));
  m.respawn(j);
  assert.deepEqual(j.pos, { x: 0, y: 0, z: 0 });
});

test('toucher une plateforme rouge est mortel', async () => {
  const m = await charger();
  const j = m.creerJoueur({ x: 0, y: 3, z: 0 });
  assert.ok(simuler(m, j, [sol({ type: 'mortel' })], repos, 1).some((e) => e.mort));
});

test('les zones sont traversables et signalées', async () => {
  const m = await charger();
  const zone = { id: 'z', x: 0, y: 1, z: 0, sx: 2.5, sy: 1, sz: 2.5, type: 'zone', action: 'collecter' };
  const j = m.creerJoueur({ x: 0, y: 1.6, z: 0 });
  const evs = simuler(m, j, [sol(), zone], repos, 0.2);
  assert.equal(evs.at(-1).zones[0], zone);
  assert.ok(Math.abs(j.pos.y - 1.5) < 0.01); // la zone n'est pas solide
});

test('un checkpoint met à jour le point de réapparition', async () => {
  const m = await charger();
  const cp = sol({ x: 5, z: 5, sx: 4, sz: 4, type: 'checkpoint', etape: 2 });
  const j = m.creerJoueur({ x: 5, y: 2, z: 5 });
  assert.ok(simuler(m, j, [cp], repos, 0.5).some((e) => e.checkpoint));
  assert.equal(j.etape, 2);
  assert.equal(j.checkpoint.x, 5);
});

test('une plateforme mobile emporte le joueur', async () => {
  const m = await charger();
  const p = sol({ sx: 4, sz: 4, type: 'mobile', mouvement: { amplitude: 1, vitesse: 1, phase: 0 } });
  p.base = { x: 0, y: 0, z: 0 };
  const j = m.creerJoueur({ x: 0, y: 1.6, z: 0 });
  simuler(m, j, [p], repos, 0.2);
  for (let t = 0; t < 1; t += 1 / 60) {
    m.majPlateformes([p], t);
    m.pas(j, repos, 1 / 60, [p]);
  }
  assert.ok(Math.abs(j.pos.x - p.x) < 0.05, `joueur ${j.pos.x} / plateforme ${p.x}`);
  assert.ok(j.pos.x > 0.5);
});

test('se cogner la tête contre un plafond arrête la montée', async () => {
  const m = await charger();
  const plafond = sol({ y: 4, sy: 1 }); // dessous du plafond à y = 3.5
  const plats = [sol(), plafond];
  const j = m.creerJoueur({ x: 0, y: 1.6, z: 0 });
  simuler(m, j, plats, repos, 0.2);
  m.pas(j, { ...repos, saut: true }, 1 / 60, plats);
  let hauteurMax = 0;
  for (let t = 0; t < 1; t += 1 / 60) {
    m.pas(j, repos, 1 / 60, plats);
    hauteurMax = Math.max(hauteurMax, j.pos.y);
  }
  assert.ok(hauteurMax <= 3.5 - m.DEMI.y + 0.01, `tête à ${hauteurMax + m.DEMI.y}`);
  assert.equal(j.auSol, true); // retombé au sol
});

test('directionDeplacement : diagonale normalisée et rotation de la caméra', async () => {
  const m = await charger();
  const diag = m.directionDeplacement(1, 1, 0);
  assert.ok(Math.abs(Math.hypot(diag.x, diag.z) - 1) < 1e-9);
  const tourne = m.directionDeplacement(1, 0, Math.PI / 2); // caméra tournée d'un quart de tour
  assert.ok(Math.abs(tourne.x + 1) < 1e-9 && Math.abs(tourne.z) < 1e-9);
  const immobile = m.directionDeplacement(0, 0, 1);
  assert.ok(immobile.x === 0 && immobile.z === 0); // 0 ou -0, peu importe
});

test('un gros dt est limité (pas de traversée des plateformes)', async () => {
  const m = await charger();
  const j = m.creerJoueur({ x: 0, y: 1.6, z: 0 });
  m.pas(j, repos, 5, [sol()]); // 5 secondes d'un coup (onglet en arrière-plan)
  assert.ok(j.pos.y > 0.5, `y=${j.pos.y}`);
});

test('un checkpoint déjà passé ne se redéclenche pas', async () => {
  const m = await charger();
  const cp = sol({ type: 'checkpoint', etape: 1 });
  const j = m.creerJoueur({ x: 0, y: 1.6, z: 0 }, 3);
  assert.ok(!simuler(m, j, [cp], repos, 0.5).some((e) => e.checkpoint));
  assert.equal(j.etape, 3);
});
