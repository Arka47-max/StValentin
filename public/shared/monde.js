// Le monde du Slop Tycoon ∞ : partagé entre le serveur (require) et le navigateur (<script>).
// Toutes les positions sont déterministes : tout le monde voit le même monde.
(function (racine) {
  'use strict';

  function createRng(seed) {
    let a = seed >>> 0;
    return function () {
      a = (a + 0x6d2b79f5) >>> 0;
      let t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  const SEED = 14022026;
  const DEMI_Y = 1; // demi-hauteur du joueur (voir moteur.js)
  const HUB = { id: 'hub', x: 0, y: 0, z: 0, sx: 30, sy: 1, sz: 30, type: 'normal', role: 'hub' };
  const SPAWN = { x: 0, y: 0.5 + DEMI_Y, z: 5 };

  const PARCELLES = [
    // sens : 1 = tapis au nord, boutons au sud ; -1 = l'inverse (le tapis est toujours au fond)
    { x: -40, z: -20, sens: 1 }, { x: 40, z: -20, sens: 1 },
    { x: -40, z: 0, sens: 1 }, { x: 40, z: 0, sens: 1 },
    { x: -40, z: 20, sens: -1 }, { x: 40, z: 20, sens: -1 },
    { x: -15, z: 45, sens: -1 }, { x: 15, z: 45, sens: -1 },
  ];
  const MAX_DROPPERS = 8;

  // ─── Obby infini ───────────────────────────────────────────
  const OBBY_DEBUT_Z = -12.5; // checkpoint 0 « virtuel », dans le hub
  const OBBY_PAS_Z = 45;      // distance entre deux checkpoints
  const OBBY_PAS_Y = 6;       // hauteur gagnée par étape
  const PLATEFORMES_PAR_SEGMENT = 8;

  /** Centre de la plateforme du checkpoint n (n = 0 : départ dans le hub). */
  function centreCheckpoint(n) {
    if (n <= 0) return { x: 0, y: 0, z: OBBY_DEBUT_Z };
    return { x: 0, y: n * OBBY_PAS_Y, z: OBBY_DEBUT_Z - n * OBBY_PAS_Z };
  }

  /** Position de réapparition (pieds sur la plateforme) au checkpoint n. */
  function spawnCheckpoint(n) {
    if (n <= 0) return { ...SPAWN };
    const c = centreCheckpoint(n);
    return { x: c.x, y: c.y + 0.5 + DEMI_Y, z: c.z };
  }

  /** Numéro du segment (1, 2, …) qui contient la profondeur z. */
  function segmentPourZ(z) {
    return Math.max(1, Math.floor((OBBY_DEBUT_Z - z) / OBBY_PAS_Z) + 1);
  }

  /** Plateformes entre le checkpoint n-1 et le checkpoint n (inclus). */
  function plateformesSegment(n) {
    const rng = createRng(SEED + n * 7919);
    const depart = centreCheckpoint(n - 1);
    const arrivee = centreCheckpoint(n);
    const d = Math.min(1, (n - 1) / 12); // difficulté 0 → 1
    const plats = [];
    let x = 0;
    for (let k = 1; k <= PLATEFORMES_PAR_SEGMENT; k++) {
      const t = k / (PLATEFORMES_PAR_SEGMENT + 1);
      const z = depart.z + (arrivee.z - depart.z) * t;
      const y = depart.y + (arrivee.y - depart.y) * t + (rng() - 0.5) * 0.5;
      x = Math.max(-6, Math.min(6, x + (rng() - 0.5) * 4));
      if (k === PLATEFORMES_PAR_SEGMENT) x = Math.max(-2.5, Math.min(2.5, x));
      const s = 3.4 - 1.5 * d + rng() * 0.6;
      const r = rng();
      const p = { id: `o${n}-${k}`, x, y, z, sx: s, sy: 1, sz: s, type: 'normal', role: 'obby', etape: n, segment: n };
      if (n >= 2 && r < 0.12 + 0.2 * d) {
        p.type = 'mobile';
        p.mouvement = { amplitude: 1.5 + 1.5 * d, vitesse: 0.9 + rng() * 0.6, phase: rng() * Math.PI * 2 };
      }
      plats.push(p);
      if (n >= 2 && p.type === 'normal' && rng() < 0.3 + 0.2 * d) {
        const cote = x > 0 ? -1 : 1; // la fausse plateforme rouge part vers le centre
        plats.push({ id: `o${n}-${k}f`, x: x + cote * (s + 1.4), y, z, sx: s * 0.8, sy: 1, sz: s * 0.8, type: 'mortel', role: 'obby', etape: n, segment: n });
      }
    }
    plats.push({ id: `cp${n}`, ...arrivee, sx: 5, sy: 1, sz: 5, type: 'checkpoint', role: 'checkpoint', etape: n, segment: n });
    for (const p of plats) { p.dx = 0; p.dz = 0; p.base = { x: p.x, y: p.y, z: p.z }; }
    return plats;
  }

  // ─── Parcelles (tycoon) ────────────────────────────────────
  const ACTIONS = ['dropper', 'upgrader', 'tapis', 'renaissance'];

  function zonesParcelle(i) {
    const { x, z, sens } = PARCELLES[i];
    const zone = (action, zx, zz) => ({
      id: `z${i}-${action}`, x: zx, y: 1, z: zz, sx: 2.5, sy: 1, sz: 2.5, type: 'zone', role: 'zone', action, parcelle: i,
    });
    return [
      zone('collecter', x + 7.5, z - 2 * sens),
      ...ACTIONS.map((a, k) => zone(a, x - 6 + k * 4, z + 5 * sens)),
    ];
  }

  function positionDropper(i, k) {
    const { x, z, sens } = PARCELLES[i];
    return { x: x - 5.25 + k * 1.5, y: 5, z: z - 6 * sens };
  }

  function spawnParcelle(i) {
    const { x, z, sens } = PARCELLES[i];
    return { x, y: 0.5 + DEMI_Y, z: z + 8 * sens };
  }

  function plateformesParcelle(i) {
    const { x, z, sens } = PARCELLES[i];
    const plats = [
      { id: `p${i}-sol`, x, y: 0, z, sx: 20, sy: 1, sz: 20, type: 'normal', role: 'parcelle', parcelle: i },
      { id: `p${i}-tapis`, x, y: 0.8, z: z - 6 * sens, sx: 12, sy: 0.6, sz: 2, type: 'normal', role: 'tapis', parcelle: i },
      { id: `p${i}-collecteur`, x: x + 7.5, y: 1.5, z: z - 6 * sens, sx: 2.5, sy: 2, sz: 2.5, type: 'normal', role: 'collecteur', parcelle: i },
    ];
    // Pont vers le hub (il doit toucher le hub ET la parcelle)
    if (Math.abs(x) > 30) {
      const pz = Math.max(-12.5, Math.min(12.5, z));
      plats.push({ id: `p${i}-pont`, x: Math.sign(x) * 22.5, y: 0, z: pz, sx: 15.2, sy: 1, sz: 4, type: 'normal', role: 'pont', parcelle: i });
    } else {
      plats.push({ id: `p${i}-pont`, x: Math.sign(x) * 10, y: 0, z: 25, sx: 4, sy: 1, sz: 20.2, type: 'normal', role: 'pont', parcelle: i });
    }
    return plats.concat(zonesParcelle(i));
  }

  function plateformesFixes() {
    const plats = [{ ...HUB }];
    for (let i = 0; i < PARCELLES.length; i++) plats.push(...plateformesParcelle(i));
    for (const p of plats) { p.dx = 0; p.dz = 0; p.base = { x: p.x, y: p.y, z: p.z }; }
    return plats;
  }

  /** Le joueur (position du centre) est-il dans la zone ? marge en unités. */
  function dansZone(pos, zone, marge = 1.5) {
    return (
      Math.abs(pos.x - zone.x) <= zone.sx / 2 + marge &&
      Math.abs(pos.z - zone.z) <= zone.sz / 2 + marge &&
      Math.abs(pos.y - (zone.y + 0.5)) <= 2.5
    );
  }

  const api = {
    createRng, SEED, HUB, SPAWN, PARCELLES, MAX_DROPPERS, ACTIONS, PLATEFORMES_PAR_SEGMENT,
    OBBY_PAS_Z, OBBY_PAS_Y,
    centreCheckpoint, spawnCheckpoint, segmentPourZ, plateformesSegment,
    zonesParcelle, positionDropper, spawnParcelle, plateformesParcelle, plateformesFixes, dansZone,
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else racine.Monde = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
