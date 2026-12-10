# DMIX dataset image
# Downloads free, remixable Creative Commons songs (ccMixter, and Jamendo if
# JAMENDO_CLIENT_ID is set) and records every song's artist, license and BPM
# in the DMIX database. Songs and database live in Docker volumes, not in the
# code folder.
#
# Used by docker-compose:  docker compose --profile dataset run --rm dataset
# More songs / a style:     docker compose --profile dataset run --rm dataset --count 20 --q house

FROM node:22-alpine

WORKDIR /app
ENV NODE_ENV=production DB_PATH=/app/data/dmix.db

COPY package.json ./
COPY server/sources.js server/db.js ./server/
COPY scripts/fetch-music.js ./scripts/

# Created and owned here so the empty Docker volumes start with the right owner
RUN mkdir -p music data && chown -R node:node /app
USER node

VOLUME ["/app/music", "/app/data"]
ENTRYPOINT ["node", "--disable-warning=ExperimentalWarning", "scripts/fetch-music.js"]
CMD ["--per-genre", "3"]
