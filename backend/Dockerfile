FROM node:24-bookworm-slim
WORKDIR /app
RUN apt-get update && apt-get install -y --no-install-recommends openssl ca-certificates && rm -rf /var/lib/apt/lists/*
COPY package.json package-lock.json ./
COPY backend/package.json backend/package.json
COPY frontend/package.json frontend/package.json
RUN npm ci --workspace backend --include-workspace-root=false
COPY --chown=node:node backend/ backend/
RUN npm run prisma:generate --workspace backend && npm run test --workspace backend -- --runInBand && npm run build --workspace backend
ENV NODE_ENV=production
WORKDIR /app/backend
USER node
EXPOSE 3001
CMD ["npm", "run", "start:prod"]
