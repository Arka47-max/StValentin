// Moteur physique du Slop Tycoon ∞ : déplacements, collisions, zones.
// Aucun lien avec three.js : ce fichier est testé directement avec node:test.

export const GRAVITE = 32;
export const SAUT = 12.5;
export const VITESSE = 9;
export const DEMI = { x: 0.45, y: 1, z: 0.45 }; // demi-taille du joueur (hauteur 2)
export const Y_MORT = -30;

const NON_SOLIDES = new Set(['mortel', 'zone']);

/** Met à jour la position des plateformes mobiles au temps t (secondes). */
export function majPlateformes(plateformes, t) {
  for (const p of plateformes) {
    if (!p.mouvement) continue;
    const { amplitude, vitesse, phase } = p.mouvement;
    const nx = p.base.x + amplitude * Math.sin(t * vitesse + phase);
    p.dx = nx - p.x;
    p.x = nx;
  }
}

export function creerJoueur(spawn, etape = 0) {
  return {
    pos: { ...spawn },
    vel: { x: 0, y: 0, z: 0 },
    auSol: false,
    sol: null,
    checkpoint: { ...spawn },
    etape,
  };
}

export function chevauche(pos, b) {
  return (
    Math.abs(pos.x - b.x) < DEMI.x + b.sx / 2 &&
    Math.abs(pos.y - b.y) < DEMI.y + b.sy / 2 &&
    Math.abs(pos.z - b.z) < DEMI.z + b.sz / 2
  );
}

/** Direction de déplacement à partir de l'entrée et de l'angle de la caméra. */
export function directionDeplacement(avant, cote, yaw) {
  const fx = -Math.sin(yaw), fz = -Math.cos(yaw);
  const rx = Math.cos(yaw), rz = -Math.sin(yaw);
  let x = fx * avant + rx * cote;
  let z = fz * avant + rz * cote;
  const n = Math.hypot(x, z);
  if (n > 1) { x /= n; z /= n; }
  return { x, z };
}

/**
 * Avance la simulation d'un pas.
 * @param entree {avant, cote, saut, yaw}
 * @returns { mort, checkpoint, saut, zones }
 */
export function pas(joueur, entree, dt, plateformes) {
  const ev = { mort: false, checkpoint: false, saut: false, zones: [] };
  dt = Math.min(dt, 1 / 30);
  const { pos, vel } = joueur;

  // Une plateforme mobile emporte le joueur avec elle.
  if (joueur.auSol && joueur.sol) {
    pos.x += joueur.sol.dx || 0;
    pos.z += joueur.sol.dz || 0;
  }

  const dir = directionDeplacement(entree.avant || 0, entree.cote || 0, entree.yaw || 0);
  vel.x = dir.x * VITESSE;
  vel.z = dir.z * VITESSE;

  if (entree.saut && joueur.auSol) {
    vel.y = SAUT;
    ev.saut = true;
  }
  vel.y -= GRAVITE * dt;

  const solides = plateformes.filter((p) => !NON_SOLIDES.has(p.type));

  // Axe Y d'abord (atterrissage), puis X et Z.
  joueur.auSol = false;
  joueur.sol = null;
  pos.y += vel.y * dt;
  for (const b of solides) {
    if (!chevauche(pos, b)) continue;
    if (vel.y <= 0) {
      pos.y = b.y + b.sy / 2 + DEMI.y + 1e-4;
      joueur.auSol = true;
      joueur.sol = b;
    } else {
      pos.y = b.y - b.sy / 2 - DEMI.y - 1e-4;
    }
    vel.y = 0;
  }

  for (const axe of ['x', 'z']) {
    pos[axe] += vel[axe] * dt;
    const s = axe === 'x' ? 'sx' : 'sz';
    for (const b of solides) {
      if (!chevauche(pos, b)) continue;
      pos[axe] = vel[axe] > 0 ? b[axe] - b[s] / 2 - DEMI[axe] - 1e-4 : b[axe] + b[s] / 2 + DEMI[axe] + 1e-4;
    }
  }

  for (const p of plateformes) {
    if (p.type === 'mortel' && chevauche(pos, p)) ev.mort = true;
    else if (p.type === 'zone' && chevauche(pos, p)) ev.zones.push(p);
  }
  if (pos.y < Y_MORT) ev.mort = true;

  const sol = joueur.sol;
  if (sol && sol.type === 'checkpoint' && sol.etape > joueur.etape) {
    joueur.etape = sol.etape;
    joueur.checkpoint = { x: sol.x, y: sol.y + sol.sy / 2 + DEMI.y, z: sol.z };
    ev.checkpoint = true;
  }

  return ev;
}

export function respawn(joueur) {
  joueur.pos = { ...joueur.checkpoint };
  joueur.vel = { x: 0, y: 0, z: 0 };
  joueur.auSol = false;
  joueur.sol = null;
}
