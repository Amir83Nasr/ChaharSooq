FROM node:26.8.1-bookworm-slim AS base
WORKDIR /app
ENV NEXT_TELEMETRY_DISABLED=1
# Node 26 no longer bundles Corepack; install the pnpm version pinned in
# package.json directly so the image and CI use the same package manager.
COPY package.json ./
RUN npm install -g "$(node -p "require('./package.json').packageManager")"

FROM base AS deps
COPY package.json pnpm-workspace.yaml pnpm-lock.yaml turbo.json ./
COPY apps/web/package.json apps/web/
COPY packages/ui/package.json packages/ui/
COPY packages/typescript-config/package.json packages/typescript-config/
RUN --mount=type=cache,id=pnpm-store,target=/root/.local/share/pnpm/store \
  npm_config_fetch_retries=5 \
  pnpm install --frozen-lockfile --network-concurrency=2 \
    --fetch-timeout=600000 --config.fetch-min-speed-ki-bps=1

# Local development image: the deps layer (including dev tools) plus source.
# compose.local.yml bind-mounts the repo over /app and runs `next dev`, so host
# edits are picked up without rebuilding this image.
FROM deps AS web-dev
ENV API_URL_INTERNAL=http://api:8000 \
    NEXT_PUBLIC_API_URL=http://localhost:8000 \
    HOSTNAME=0.0.0.0 PORT=3000
COPY . .
EXPOSE 3000
CMD ["pnpm", "--filter", "web", "dev"]

# next.config.ts reads API_URL_INTERNAL when it builds the /api/* rewrite,
# so the value must be present at build time as well as at runtime. Next also
# serializes it into the standalone server output.
FROM deps AS web-build
ARG API_URL_INTERNAL=http://localhost:8000
ENV API_URL_INTERNAL=${API_URL_INTERNAL} NEXT_OUTPUT_STANDALONE=1
# Only the inputs the Next build reads. Copying the whole repo made a backend-only
# change invalidate this layer and rebuild the web image for nothing.
COPY apps/web ./apps/web
COPY packages/ui ./packages/ui
COPY packages/typescript-config ./packages/typescript-config
RUN --mount=type=cache,target=/app/apps/web/.next/cache \
  pnpm --filter web build

# Standalone output contains only the traced runtime files (including the
# monorepo workspace packages), so the runtime image never installs dev
# dependencies or ships the Next.js build toolchain.
FROM node:26.8.1-bookworm-slim AS web
WORKDIR /app
ENV NODE_ENV=production NEXT_TELEMETRY_DISABLED=1 \
  HOSTNAME=0.0.0.0 PORT=3000

COPY --from=web-build --chown=node:node /app/apps/web/.next/standalone ./
COPY --from=web-build --chown=node:node /app/apps/web/.next/static ./apps/web/.next/static
COPY --from=web-build --chown=node:node /app/apps/web/public ./apps/web/public

# OCI image metadata. The release workflow passes the real values as build
# arguments; the defaults mark an image that was built outside the release
# pipeline. `revision` is the link from a published image back to a commit,
# so it must never be left at its default in a released image.
# These arguments change on every release, so they must sit after every heavy
# layer: metadata must not invalidate the cached build output.
ARG VCS_REF=unknown
ARG BUILD_DATE=unknown
ARG VERSION=unknown
ARG SOURCE=unknown
LABEL org.opencontainers.image.title="chaharsooq-web" \
  org.opencontainers.image.description="ChaharSooq Next.js admin panel" \
  org.opencontainers.image.vendor="ChaharSooq" \
  org.opencontainers.image.licenses="MIT" \
  org.opencontainers.image.revision="${VCS_REF}" \
  org.opencontainers.image.version="${VERSION}" \
  org.opencontainers.image.created="${BUILD_DATE}" \
  org.opencontainers.image.source="${SOURCE}"

# Run as non-root (the base image ships a `node` user, UID/GID 1000).
USER node
EXPOSE 3000
HEALTHCHECK --interval=30s --timeout=5s --start-period=20s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:3000/login').then((r)=>{if(r.status>=500)process.exit(1)}).catch(()=>process.exit(1))"
CMD ["node", "apps/web/server.js"]
