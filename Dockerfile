# ---- Stage 1: Build ----
FROM node:20-alpine AS builder

WORKDIR /app

COPY package*.json ./
RUN npm ci

COPY . .

RUN npx prisma generate

# ---- Stage 2: Runtime ----
FROM node:20-alpine

WORKDIR /app

# Créer un user non-root nommé kedi
RUN addgroup -S kedi && adduser -S kedi -G kedi

# Copier les fichiers depuis le builder
COPY --from=builder /app /app

# Supprimer les dépendances dev
RUN npm prune --omit=dev

# Donner les permissions au user kedi
RUN chown -R kedi:kedi /app

# Installer nano pour l'édition de fichiers dans le conteneur
RUN apk add --no-cache nano

# Utiliser le user kedi
USER kedi

ENV NODE_ENV=production


CMD ["node", "src/server.js"]