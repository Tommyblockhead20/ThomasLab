FROM node:24-bookworm-slim AS builder
WORKDIR /app/PartyGame
COPY PartyGame/package.json PartyGame/package-lock.json ./
RUN npm ci --no-audit --no-fund
COPY PartyGame/ ./
RUN npm run build

FROM node:24-bookworm-slim
ENV NODE_ENV=production
WORKDIR /app/PartyGame
COPY PartyGame/package.json PartyGame/package-lock.json ./
RUN npm ci --omit=dev --no-audit --no-fund
COPY --from=builder /app/PartyGame/build ./build
COPY --from=builder /app/PartyGame/game/server/data ./game/server/data
COPY --from=builder /app/party /app/party
RUN mkdir -p /data && chown node:node /data
USER node
EXPOSE 3002/tcp
CMD ["node", "build/server/index.js"]
