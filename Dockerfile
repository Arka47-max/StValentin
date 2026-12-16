FROM node:22-alpine
WORKDIR /app
COPY package*.json ./
RUN npm ci
COPY . .
# Les tests unitaires tournent pendant le déploiement : le rapport est affiché sur /tests.
# Un test rouge n'empêche pas le déploiement, il apparaît en rouge sur la page.
RUN npm run rapport || echo "Des tests echouent : voir la page /tests"
RUN npm prune --omit=dev
ENV NODE_ENV=production
EXPOSE 3000
CMD ["node", "server.js"]
