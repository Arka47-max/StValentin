// Moteur du Slop Obby d'Amour 3000 : niveau, physique et score.
// Aucun lien avec three.js : ce fichier est testé directement avec node:test.

export const GRAVITE = 32;
export const SAUT = 12.5;
export const VITESSE = 8;
export const DEMI = { x: 0.45, y: 1, z: 0.45 }; // demi-taille du joueur (hauteur 2)
export const NB_ETAPES = 6;
export const PLATEFORMES_PAR_ETAPE = 6;
export const Y_MORT = -30;

export function createRng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Génère le parcours. Chaque plateforme est une boîte centrée en (x,y,z) de taille (sx,sy,sz).
 * type : normal | mobile | mortel | checkpoint | fin
 */
export function creerNiveau(seed = 14022026) {
  const rng = createRng(seed);
  const plateformes = [];
  const coeurs = [];
  let id = 0;

  const ajouter = (p) => {
    const plat = { id: id++, etape: 0, chemin: false, dx: 0, dz: 0, ...p };
    plat.base = { x: plat.x, y: plat.y, z: plat.z };
    plateformes.push(plat);
    return plat;
  };

  const spawn = ajouter({ x: 0, y: 0, z: 0, sx: 10, sy: 1, sz: 10, type: 'checkpoint', chemin: true });
  let precedente = spawn;

  for (let etape = 1; etape <= NB_ETAPES; etape++) {
    for (let i = 0; i < PLATEFORMES_PAR_ETAPE; i++) {
      const derniere = i === PLATEFORMES_PAR_ETAPE - 1;
      const difficulte = (etape - 1) / (NB_ETAPES - 1); // 0 → 1
      const ecart = 1.8 + rng() * (1 + difficulte);       // trou entre deux plateformes
      const montee = (rng() - 0.35) * 1.4;                 // -0.49 → +0.91
      const decalX = (rng() - 0.5) * 4;

      let type = 'normal';
      let sx = 3.4 - difficulte * 1.2 + rng();
      let sz = sx;
      const r = rng();
      if (derniere) {
        type = etape === NB_ETAPES ? 'fin' : 'checkpoint';
        sx = sz = etape === NB_ETAPES ? 8 : 5;
      } else if (etape >= 2 && r < 0.25) {
        type = 'mobile';
      } else if (etape >= 2 && r < 0.45) {
        sz = 8; // longue plateforme avec un laser à sauter
      }

      const y = precedente.y + (derniere ? 0 : montee);
      const z = precedente.z - precedente.sz / 2 - ecart - sz / 2;
      const x = derniere ? 0 : Math.max(-6, Math.min(6, precedente.x + decalX));

      const plat = ajouter({ x, y, z, sx, sy: 1, sz, type, etape, chemin: true });

      if (type === 'mobile') {
        plat.mouvement = { amplitude: 2 + difficulte * 1.5, vitesse: 1 + rng() * 0.6, phase: rng() * Math.PI * 2 };
      }
      if (sz === 8 && type === 'normal') {
        // Le laser de la friendzone : une barre mortelle à sauter.
        ajouter({ x, y: y + 0.5 + 0.25, z, sx, sy: 0.5, sz: 0.4, type: 'mortel', etape });
      }
      if (type === 'normal' && rng() < 0.35) {
        // Une fausse plateforme rouge à côté (les red flags, c'est mortel).
        const cote = rng() < 0.5 ? -1 : 1;
        ajouter({ x: x + cote * (sx + 1.2), y, z, sx: sx * 0.8, sy: 1, sz: sz * 0.8, type: 'mortel', etape });
      }
      if (!derniere && i % 2 === 0) {
        coeurs.push({ x, y: y + 2, z, pris: false });
      }
      precedente = plat;
    }
  }

  return {
    plateformes,
    coeurs,
    spawn: { x: 0, y: spawn.y + spawn.sy / 2 + DEMI.y, z: 0 },
  };
}

/** Met à jour la position des plateformes mobiles au temps t (secondes). */
export function majPlateformes(niveau, t) {
  for (const p of niveau.plateformes) {
    if (!p.mouvement) continue;
    const { amplitude, vitesse, phase } = p.mouvement;
    const nx = p.base.x + amplitude * Math.sin(t * vitesse + phase);
    p.dx = nx - p.x;
    p.x = nx;
  }
}

export function creerJoueur(spawn) {
  return {
    pos: { ...spawn },
    vel: { x: 0, y: 0, z: 0 },
    auSol: false,
    sol: null,
    checkpoint: { ...spawn },
    etape: 0,
  };
}

function chevauche(pos, b) {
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
 * @returns événements : { mort, checkpoint, fin, coeurs, saut }
 */
export function pas(joueur, entree, dt, niveau) {
  const ev = { mort: false, checkpoint: false, fin: false, coeurs: 0, saut: false };
  dt = Math.min(dt, 1 / 30);
  const { pos, vel } = joueur;

  // Une plateforme mobile emporte le joueur avec elle.
  if (joueur.auSol && joueur.sol) {
    pos.x += joueur.sol.dx;
    pos.z += joueur.sol.dz;
  }

  const dir = directionDeplacement(entree.avant || 0, entree.cote || 0, entree.yaw || 0);
  vel.x = dir.x * VITESSE;
  vel.z = dir.z * VITESSE;

  if (entree.saut && joueur.auSol) {
    vel.y = SAUT;
    ev.saut = true;
  }
  vel.y -= GRAVITE * dt;

  const solides = niveau.plateformes.filter((p) => p.type !== 'mortel');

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

  if (niveau.plateformes.some((p) => p.type === 'mortel' && chevauche(pos, p)) || pos.y < Y_MORT) {
    ev.mort = true;
  }

  for (const c of niveau.coeurs) {
    if (!c.pris && Math.hypot(c.x - pos.x, c.y - pos.y, c.z - pos.z) < 1.4) {
      c.pris = true;
      ev.coeurs++;
    }
  }

  const sol = joueur.sol;
  if (sol && sol.type === 'checkpoint' && sol.etape > joueur.etape) {
    joueur.etape = sol.etape;
    joueur.checkpoint = { x: sol.x, y: sol.y + sol.sy / 2 + DEMI.y, z: sol.z };
    ev.checkpoint = true;
  }
  if (sol && sol.type === 'fin') ev.fin = true;

  return ev;
}

export function respawn(joueur) {
  joueur.pos = { ...joueur.checkpoint };
  joueur.vel = { x: 0, y: 0, z: 0 };
  joueur.auSol = false;
  joueur.sol = null;
}

/** Même formule que côté serveur (src/scores.js). */
export function calculerScore({ coeurs, temps, morts }) {
  const bonusTemps = Math.max(0, 3000 - Math.floor(temps) * 10);
  return Math.max(0, coeurs * 100 + bonusTemps - morts * 25);
}
