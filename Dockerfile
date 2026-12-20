# ============================================================================
# LORN — Çok Aşamalı, Root Olmayan Üretim Konteyneri (Node.js 22 Alpine)
# Docker ve Podman ile tam uyumludur.
# ============================================================================

FROM node:22-alpine AS base
RUN apk add --no-cache libc6-compat openssl

# 1. Aşama: Bağımlılık Kurulumu
FROM base AS deps
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci

# 2. Aşama: PostgreSQL 16 Prisma İstemcisi ve Next.js Standalone Derlemesi
FROM base AS builder
WORKDIR /app
COPY --from=deps /app/node_modules ./node_modules
COPY . .

ENV NEXT_TELEMETRY_DISABLED=1
ENV NODE_ENV=production
ENV NEXT_PUBLIC_APP_URL="https://lorn.ornekalanadi.edu.tr"
ENV DATABASE_URL="postgresql://lorn_build:build_only@localhost:5432/lorn_build?schema=public"
ENV AUTH_SECRET="lorn-container-build-time-placeholder-secret-32chars"
ENV AI_PROVIDER="local"

RUN node scripts/sync-postgres-schema.mjs \
  && npx prisma generate --schema=prisma/schema.postgresql.prisma \
  && npx next build

# 3. Aşama: Güvenli ve Minimal Çalışma Zamanı (Non-Root USER nextjs)
FROM base AS runner
WORKDIR /app

ENV NODE_ENV=production
ENV NEXT_TELEMETRY_DISABLED=1
ENV PORT=3000
ENV HOSTNAME="0.0.0.0"

RUN addgroup --system --gid 1001 nodejs \
  && adduser --system --uid 1001 nextjs \
  && mkdir -p /app/storage/uploads /app/public

COPY --from=builder --chown=nextjs:nodejs /app/.next/standalone ./
COPY --from=builder --chown=nextjs:nodejs /app/.next/static ./.next/static
COPY --from=builder --chown=nextjs:nodejs /app/public ./public
COPY --from=builder --chown=nextjs:nodejs /app/prisma ./prisma
COPY --from=builder --chown=nextjs:nodejs /app/node_modules/prisma ./node_modules/prisma
COPY --from=builder --chown=nextjs:nodejs /app/node_modules/@prisma ./node_modules/@prisma
COPY --from=builder --chown=nextjs:nodejs /app/node_modules/.bin ./node_modules/.bin
COPY --from=builder --chown=nextjs:nodejs /app/deploy/docker-entrypoint.sh ./deploy/docker-entrypoint.sh

RUN chmod +x ./deploy/docker-entrypoint.sh \
  && chown -R nextjs:nodejs /app/storage

USER nextjs

EXPOSE 3000

HEALTHCHECK --interval=30s --timeout=5s --start-period=20s --retries=3 \
  CMD wget -qO- http://127.0.0.1:3000/api/health || exit 1

ENTRYPOINT ["./deploy/docker-entrypoint.sh"]

