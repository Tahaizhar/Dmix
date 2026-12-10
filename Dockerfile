# DMIX - Node 22 (built-in SQLite database), no npm dependencies needed
FROM node:22-alpine
LABEL org.opencontainers.image.title="D·MIX" org.opencontainers.image.description="Do it yourself: mix free music in the browser"

WORKDIR /app
ENV NODE_ENV=production PORT=3000 DB_PATH=/app/data/dmix.db

COPY package.json ./
COPY server ./server
COPY scripts ./scripts
COPY public ./public

# music/ = downloaded starter pack, data/ = SQLite database (both mounted from your project folder)
RUN mkdir -p music data && chown -R node:node /app
USER node

EXPOSE 3000
HEALTHCHECK --interval=30s --timeout=3s CMD wget -qO- http://localhost:3000/api/health || exit 1
CMD ["node", "--disable-warning=ExperimentalWarning", "server/server.js"]
