'use strict';

const http = require('http');
const path = require('path');
const { createApp } = require('./src/app');
const { createMultijoueur } = require('./src/multijoueur');

const PORT = process.env.PORT || 3000;

const server = http.createServer(createApp());
const multijoueur = createMultijoueur({ fichier: path.join(__dirname, 'data', 'joueurs.json') });
multijoueur.attacher(server);

server.listen(PORT, () => {
  console.log(`💘 LoveGPT 3000 en ligne sur http://localhost:${PORT}`);
});

// Sauvegarde des joueurs avant l'arrêt (redéploiement Render)
for (const signal of ['SIGTERM', 'SIGINT']) {
  process.on(signal, () => {
    multijoueur.fermer();
    server.close(() => process.exit(0));
    setTimeout(() => process.exit(0), 2000).unref();
  });
}
