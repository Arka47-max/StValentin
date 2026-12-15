'use strict';

const { createApp } = require('./src/app');

const PORT = process.env.PORT || 3000;

createApp().listen(PORT, () => {
  console.log(`💘 LoveGPT 3000 en ligne sur http://localhost:${PORT}`);
});
