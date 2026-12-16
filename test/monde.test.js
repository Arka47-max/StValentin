'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('path');
const { pathToFileURL } = require('url');
const Monde = require('../public/shared/monde');

const chargerMoteur = () => import(pathToFileURL(path.join(__dirname, '..', 'public', 'js', 'moteur.js')).href);

function boites(a, b) {
  return Math.abs(a.x - b.x) < (a.sx + b.sx) / 2 && Math.abs(a.y - b.y) < (a.sy + b.sy) / 2 && Math.abs(a.z - b.z) < (a.sz + b.sz) / 2;
}

/** Fait marcher un bot vers une suite de points ; renvoie la position finale. */
function marcher(m, plats, depart, points) {
  const j = m.creerJoueur(depart);
  for (const cible of points) {
    for (let t = 0; t < 10; t += 1 / 60) {
      const dx = cible.x - j.pos.x, dz = cible.z - j.pos.z;
      if (Math.hypot(dx, dz) < 0.3) break;
      const ev = m.pas(j, { avant: 1, cote: 0, saut: false, yaw: Math.atan2(-dx, -dz) }, 1 / 60, plats);
      if (ev.mort) return null;
    }
  }
  return j.pos;
}

test('les segments de l’obby sont déterministes et infinis', () => {
  assert.deepEqual(Monde.plateformesSegment(3), Monde.plateformesSegment(3));
  assert.notDeepEqual(Monde.plateformesSegment(3), Monde.plateformesSegment(4));
  const loin = Monde.plateformesSegment(500);
  assert.equal(loin.at(-1).type, 'checkpoint');
  assert.equal(loin.at(-1).etape, 500);
});

test('segmentPourZ et centreCheckpoint sont cohérents', () => {
  for (const n of [1, 2, 10, 99]) {
    const debut = Monde.centreCheckpoint(n - 1).z - 1;
    const fin = Monde.centreCheckpoint(n).z + 1;
    assert.equal(Monde.segmentPourZ(debut), n);
    assert.equal(Monde.segmentPourZ(fin), n);
  }
  assert.equal(Monde.segmentPourZ(100), 1);
});

test('les ids des plateformes sont uniques', () => {
  const ids = [...Monde.plateformesFixes(), ...Monde.plateformesSegment(1), ...Monde.plateformesSegment(2)].map((p) => p.id);
  assert.equal(new Set(ids).size, ids.length);
});

test('les parcelles ne se chevauchent pas et ne touchent pas l’obby', () => {
  const sols = Monde.plateformesFixes().filter((p) => p.role === 'parcelle');
  for (let a = 0; a < sols.length; a++) {
    for (let b = a + 1; b < sols.length; b++) assert.ok(!boites(sols[a], sols[b]), `parcelles ${a} et ${b}`);
  }
  for (let n = 1; n <= 3; n++) {
    for (const p of Monde.plateformesSegment(n)) {
      for (const s of Monde.plateformesFixes()) assert.ok(!boites(p, s), `${p.id} touche ${s.id}`);
    }
  }
});

test('un bot peut marcher du spawn jusqu’à chaque parcelle et ses boutons', async () => {
  const m = await chargerMoteur();
  const plats = Monde.plateformesFixes();
  for (let i = 0; i < Monde.PARCELLES.length; i++) {
    const pont = plats.find((p) => p.id === `p${i}-pont`);
    const proche = { x: pont.x - Math.sign(pont.x) * (pont.sx / 2 - 1), z: pont.z - Math.sign(pont.z || 1) * (pont.sz / 2 - 1) };
    const loin = { x: pont.x + Math.sign(pont.x) * (pont.sx / 2 - 1), z: pont.z + Math.sign(pont.z || 1) * (pont.sz / 2 - 1) };
    const pts = Math.abs(pont.x) > 15 ? [{ x: 0, z: pont.z }, { x: proche.x, z: pont.z }, { x: loin.x, z: pont.z }]
      : [{ x: pont.x, z: 0 }, { x: pont.x, z: proche.z }, { x: pont.x, z: loin.z }];
    const zone = Monde.zonesParcelle(i).find((z) => z.action === 'dropper');
    const fin = marcher(m, plats, Monde.SPAWN, [...pts, Monde.spawnParcelle(i), zone]);
    assert.ok(fin, `le bot est tombé en allant à la parcelle ${i}`);
    assert.ok(Monde.dansZone(fin, zone), `parcelle ${i} : bot en ${JSON.stringify(fin)}`);
  }
});

test('chaque saut de l’obby est faisable (bot, 25 segments)', async () => {
  const m = await chargerMoteur();
  const echecs = [];
  for (let n = 1; n <= 25; n++) {
    const segment = Monde.plateformesSegment(n);
    const precedent = n === 1 ? [{ ...Monde.HUB, base: Monde.HUB, dx: 0, dz: 0 }] : Monde.plateformesSegment(n - 1);
    const plats = [...precedent, ...segment];
    const chemin = [precedent.at(-1), ...segment.filter((p) => p.type !== 'mortel')];
    for (let k = 1; k < chemin.length; k++) {
      const a = chemin[k - 1], b = chemin[k];
      const top = a.y + a.sy / 2 + m.DEMI.y + 1e-4;
      const x0 = Math.max(a.x - a.sx / 2 + 0.5, Math.min(a.x + a.sx / 2 - 0.5, b.x));
      const z0 = a.role === 'hub' ? Monde.centreCheckpoint(0).z - 1.5 : a.z - a.sz / 2 + 0.5;
      const j = m.creerJoueur({ x: x0, y: top, z: z0 });
      m.pas(j, { avant: 0, cote: 0, saut: false, yaw: 0 }, 1 / 60, plats);
      let ok = false;
      for (let t = 0; t < 2; t += 1 / 60) {
        const dx = b.x - j.pos.x, dz = b.z + b.sz / 2 - 1 - j.pos.z;
        const ev = m.pas(j, { avant: 1, cote: 0, saut: t < 0.02, yaw: Math.atan2(-dx, -dz) }, 1 / 60, plats);
        if (ev.mort) break;
        if (j.sol === b) { ok = true; break; }
      }
      if (!ok) echecs.push(b.id);
    }
  }
  assert.deepEqual(echecs, []);
});

test('dansZone tolère une petite marge', () => {
  const zone = Monde.zonesParcelle(0)[0];
  assert.ok(Monde.dansZone({ x: zone.x, y: 1.5, z: zone.z }, zone));
  assert.ok(Monde.dansZone({ x: zone.x + 2, y: 1.5, z: zone.z }, zone));
  assert.ok(!Monde.dansZone({ x: zone.x + 10, y: 1.5, z: zone.z }, zone));
  assert.ok(!Monde.dansZone({ x: zone.x, y: 40, z: zone.z }, zone));
});

test('monde.js fonctionne aussi comme script de navigateur (globalThis.Monde)', () => {
  const vm = require('vm');
  const fs = require('fs');
  const code = fs.readFileSync(path.join(__dirname, '..', 'public', 'shared', 'monde.js'), 'utf8');
  const contexte = vm.createContext({});
  vm.runInContext(code, contexte);
  assert.equal(typeof contexte.Monde.plateformesSegment, 'function');
  assert.equal(contexte.Monde.PARCELLES.length, 8);
});

test('les droppers sont au-dessus du tapis, et le spawn sur la parcelle', () => {
  const fixes = Monde.plateformesFixes();
  for (let i = 0; i < Monde.PARCELLES.length; i++) {
    const tapis = fixes.find((p) => p.id === `p${i}-tapis`);
    const solParcelle = fixes.find((p) => p.id === `p${i}-sol`);
    for (let k = 0; k < Monde.MAX_DROPPERS; k++) {
      const d = Monde.positionDropper(i, k);
      assert.ok(Math.abs(d.x - tapis.x) <= tapis.sx / 2 && Math.abs(d.z - tapis.z) <= tapis.sz / 2, `dropper ${k} parcelle ${i}`);
      assert.ok(d.y > tapis.y + 2);
    }
    const s = Monde.spawnParcelle(i);
    assert.ok(Math.abs(s.x - solParcelle.x) < 10 && Math.abs(s.z - solParcelle.z) < 10, `spawn parcelle ${i}`);
    for (const z of Monde.zonesParcelle(i)) {
      assert.ok(Math.abs(z.x - solParcelle.x) < 10 && Math.abs(z.z - solParcelle.z) < 10, `${z.id} hors parcelle`);
    }
  }
});

test('l’obby devient plus dur : plateformes plus petites, pièges plus nombreux', () => {
  const stats = (debut) => {
    const plats = [];
    for (let n = debut; n < debut + 10; n++) plats.push(...Monde.plateformesSegment(n));
    const chemin = plats.filter((p) => p.role === 'obby' && p.type !== 'mortel');
    return {
      taille: chemin.reduce((s, p) => s + p.sx, 0) / chemin.length,
      pieges: plats.filter((p) => p.type === 'mortel' || p.type === 'mobile').length,
    };
  };
  const facile = stats(1);
  const dur = stats(30);
  assert.ok(dur.taille < facile.taille - 0.5, `${dur.taille} vs ${facile.taille}`);
  assert.ok(dur.pieges > facile.pieges);
});

test('le checkpoint 0 est le spawn du hub', () => {
  assert.deepEqual(Monde.spawnCheckpoint(0), Monde.SPAWN);
  assert.deepEqual(Monde.spawnCheckpoint(-5), Monde.SPAWN);
  assert.equal(Monde.spawnCheckpoint(2).y, 2 * Monde.OBBY_PAS_Y + 1.5);
});
