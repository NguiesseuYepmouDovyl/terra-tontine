# ─────────── Étape 1 : build ───────────
FROM node:22-alpine AS builder
WORKDIR /app

# OpenSSL : requis par les moteurs Prisma sur Alpine (détection libssl).
RUN apk add --no-cache openssl libc6-compat

# Dépendances (cache optimisé)
COPY package*.json ./
COPY prisma ./prisma
RUN npm ci

# Génération du client Prisma + build NestJS
COPY . .
RUN npx prisma generate
RUN npm run build

# Élagage des dépendances de dev (prisma CLI reste : c'est une dépendance de prod)
RUN npm prune --omit=dev

# ─────────── Étape 2 : runtime ───────────
FROM node:22-alpine AS runner
WORKDIR /app
ENV NODE_ENV=production

# OpenSSL pour les moteurs Prisma au runtime
RUN apk add --no-cache openssl libc6-compat

# Utilisateur non-root
RUN addgroup -S nodejs && adduser -S nestjs -G nodejs

COPY --from=builder /app/node_modules ./node_modules
COPY --from=builder /app/dist ./dist
COPY --from=builder /app/prisma ./prisma
COPY --from=builder /app/package.json ./package.json

# L'utilisateur non-root doit pouvoir lire (et au besoin écrire) dans /app
RUN chown -R nestjs:nodejs /app
USER nestjs
EXPOSE 3000

# Initialise le schéma (migrations si présentes, sinon db push) puis démarre l'API
CMD ["sh", "-c", "if ls prisma/migrations/*/migration.sql >/dev/null 2>&1; then npx prisma migrate deploy; else npx prisma db push --skip-generate --accept-data-loss; fi && node dist/main.js"]
