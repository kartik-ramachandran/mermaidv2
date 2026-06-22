# Render-service image. Build context is the REPO ROOT (it needs @mermaid2/core),
# e.g.  docker build -f services/render-service/Dockerfile -t mermaid2-render .
FROM node:22-slim AS base
RUN corepack enable
WORKDIR /app

# Workspace manifests first for better layer caching.
COPY pnpm-workspace.yaml package.json ./
COPY packages/core/package.json ./packages/core/package.json
COPY services/render-service/package.json ./services/render-service/package.json
RUN pnpm install --filter @mermaid2/render-service... --no-frozen-lockfile

# Then the sources.
COPY packages/core ./packages/core
COPY services/render-service ./services/render-service

ENV PORT=5191
EXPOSE 5191
CMD ["pnpm", "--filter", "@mermaid2/render-service", "start"]
