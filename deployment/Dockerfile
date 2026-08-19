FROM node:22.18.0-bookworm-slim AS build

WORKDIR /app
RUN corepack enable

COPY package.json yarn.lock lerna.json ./
COPY client/package.json client/package.json
COPY server/package.json server/package.json
RUN yarn install --frozen-lockfile --non-interactive

COPY tsconfig.base.json vitest.workspace.ts ./
COPY client ./client
COPY server ./server
RUN yarn build

FROM node:22.18.0-bookworm-slim AS runtime

ENV NODE_ENV=production \
    PORT=3000 \
    DB_PATH=/data/presight.sqlite

WORKDIR /app
RUN corepack enable

COPY package.json yarn.lock ./
COPY client/package.json client/package.json
COPY server/package.json server/package.json
RUN yarn install --frozen-lockfile --non-interactive --production=true && \
    yarn cache clean && \
    mkdir -p /data && \
    chown node:node /data

COPY --from=build --chown=node:node /app/server/dist ./server/dist
COPY --from=build --chown=node:node /app/client/dist ./client/dist

USER node
EXPOSE 3000

CMD ["node", "server/dist/server.js"]
