# syntax=docker/dockerfile:1
#
# RAD production image (Phase 1)
# ------------------------------
# A single image that runs the stateless, database-free Sails.js (TypeScript)
# API and serves the built React SPA from the same origin.
#
# There are three self-contained stages, so the image can later be split:
#   1. frontend-build : Vite build of the SPA (frontend/dist). This stage could
#                       feed a static web server image (nginx, Static Web Apps).
#   2. backend-build  : tsc build of the Sails app into backend/dist, which
#                       keeps the Sails layout (app.js, api/, config/, lib/,
#                       .sailsrc).
#   3. runtime        : backend production dependencies, backend/dist and the
#                       SPA copied into backend/public. Without the public copy
#                       it becomes an API-only container.
#
# No secrets, .env files or app settings (ENTRA_*, DIRECTLINE_*, ...) are baked
# into the image. All configuration is injected at runtime, for example with
# `docker run --env-file .env`. backend/lib/env.ts (requireEnv) fails fast at
# lift when a required variable is missing.

# ---------------------------------------------------------------------------
# Stage 1: frontend build (React + Vite)
# ---------------------------------------------------------------------------
FROM node:20-alpine AS frontend-build
WORKDIR /app

# Workspace manifests first so the `npm ci` layer is cached until a
# package.json or the lockfile changes.
COPY package.json package-lock.json ./
COPY backend/package.json ./backend/package.json
COPY frontend/package.json ./frontend/package.json
RUN npm ci --no-audit --no-fund

# Sources (.dockerignore keeps out .env files, node_modules, dist and .git).
COPY . .

# Use the existing workspace build script. Output: /app/frontend/dist
RUN npm run build -w frontend \
 && test -f frontend/dist/index.html \
 && test -d frontend/dist/assets

# ---------------------------------------------------------------------------
# Stage 2: backend build (Sails + TypeScript via tsc)
# ---------------------------------------------------------------------------
FROM node:20-alpine AS backend-build
WORKDIR /app

COPY package.json package-lock.json ./
COPY backend/package.json ./backend/package.json
COPY frontend/package.json ./frontend/package.json
RUN npm ci --no-audit --no-fund

COPY . .

# Use the existing workspace build script. Output: /app/backend/dist with the
# Sails layout. The build script is expected to emit dist/.sailsrc. As a safety
# net, copy it when it is missing, then confirm that dist is runnable.
RUN npm run build -w backend \
 && if [ ! -f backend/dist/.sailsrc ] && [ -f backend/.sailsrc ]; then cp backend/.sailsrc backend/dist/.sailsrc; fi \
 && test -f backend/dist/app.js \
 && test -f backend/dist/.sailsrc

# ---------------------------------------------------------------------------
# Stage 3: runtime (production dependencies + compiled backend + built SPA)
# ---------------------------------------------------------------------------
FROM node:20-alpine AS runtime

# Non-secret default only. Every other setting is injected at runtime.
ENV NODE_ENV=production

WORKDIR /app

# Install only the backend production dependencies into the hoisted
# /app/node_modules. typescript, mocha, eslint, vite and other dev tooling are
# not installed. All workspace manifests are needed so `npm ci` can validate
# the lockfile.
COPY package.json package-lock.json ./
COPY backend/package.json ./backend/package.json
COPY frontend/package.json ./frontend/package.json
RUN npm ci --omit=dev --workspace=backend --no-audit --no-fund --ignore-scripts \
 && npm cache clean --force

# Compiled backend in the Sails layout: /app/backend/dist
COPY --from=backend-build --chown=node:node /app/backend/dist ./backend/dist

# Built SPA: /app/backend/public. config/http.ts serves /assets/* from here and
# spa/serve-index returns public/index.html for GET / and GET /dashboard.
COPY --from=frontend-build --chown=node:node /app/frontend/dist ./backend/public

# Guard against configuration files reaching the image.
RUN test ! -e /app/.env && test ! -e /app/backend/.env && test ! -e /app/backend/dist/.env

# Run from the backend directory so `node dist/app.js` lifts Sails with
# appPath=dist and resolves modules from the hoisted /app/node_modules.
WORKDIR /app/backend
USER node

EXPOSE 1337

# Healthy only when GET /api/health on 127.0.0.1:${PORT:-1337} returns 2xx.
# A non-2xx response, a connection error or a timeout marks it unhealthy.
# Uses Node 20 native fetch, so no extra packages are needed.
HEALTHCHECK --interval=30s --timeout=5s --start-period=20s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:' + (process.env.PORT || 1337) + '/api/health', { signal: AbortSignal.timeout(4000) }).then((r) => process.exit(r.ok ? 0 : 1)).catch(() => process.exit(1))"

CMD ["node", "dist/app.js"]
