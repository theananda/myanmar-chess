# Build from the repository root: docker build .
FROM node:22-alpine
WORKDIR /app/server
COPY server/package.json server/package-lock.json ./
RUN npm ci --omit=dev
COPY server/*.js ./
COPY sittuyin/js/engine.js /app/sittuyin/js/engine.js
USER node
CMD ["node", "server.js"]
