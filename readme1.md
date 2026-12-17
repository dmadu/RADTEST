# RAD

RAD is a single Docker image that hosts a stateless Sails.js (TypeScript) REST API under `/api` and serves the built React SPA from the same origin. Users sign in with Microsoft Entra ID (federated with UTS Okta) using MSAL (Auth Code + PKCE); the SPA calls the API with `Authorization: Bearer <access token>`. There is no database, no session and no server-side state.

See [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) for the approved architecture.

## Repository layout

- `backend/` - Sails.js 1.5 API (TypeScript, actions2 only).
- `frontend/` - React 18 + Vite 5 SPA.
- `Dockerfile` - multi-stage build (frontend build, backend build, runtime on `node:20-alpine`).
- `.github/workflows/ci.yml` - pull request CI pipeline.
- `.env.example` - every environment variable, documented, with no real values.

## Prerequisites

- Node.js 20 (see `.nvmrc`; run `nvm use`).
- npm (bundled with Node 20).
- Docker (for building and running the image).

## Setup

```bash
nvm use
npm ci
cp .env.example .env   # fill in values for local development only; never commit .env
```

The project uses npm workspaces (`backend`, `frontend`). Install once at the repository root.

## Environment variables

All variables are documented in `.env.example`. They are read only in `backend/lib/env.ts` (and `backend/config/`) and exposed to the app through `sails.config.custom`. A missing required variable stops the lift with `Missing required environment variable: NAME`.

Key variables: `PORT` (default 1337), `NODE_ENV`, `LOG_LEVEL`, `ENTRA_TENANT_ID`, `ENTRA_API_CLIENT_ID`, `ENTRA_API_AUDIENCE`, `ENTRA_CLIENT_SECRET`, `ENTRA_SPA_CLIENT_ID`, `ENTRA_API_SCOPE`, `DIRECTLINE_SECRET`, `DIRECTLINE_ENDPOINT`, `GRAPH_BASE_URL`.

Secrets are never placed in the frontend bundle, never logged and never committed.

## Development

- Backend: `npm run dev --workspace=backend` (if available) or build and run `node dist/app.js` from `backend/`.
- Frontend: `npm run dev --workspace=frontend`; the Vite dev server proxies `/api` to `http://localhost:1337`.

## Mandatory convention: actions2 only

Every backend controller must be an actions2 action in `backend/api/controllers/<area>/<verb>.ts` (with `friendlyName`, `description`, `inputs`, `exits`, `fn`). Classic controllers are forbidden. Blueprints are disabled; every route is declared explicitly in `backend/config/routes.ts`. Logic shared by more than one action belongs in `backend/api/helpers`.

## Scripts

Each workspace provides `lint`, `typecheck`, `test` and `build`. The root scripts run them for both workspaces:

```bash
npm run lint
npm run typecheck
npm test
npm run build
```

Per workspace:

```bash
npm run <script> --workspace=backend
npm run <script> --workspace=frontend
```

## Docker

```bash
docker build -t rad .
docker run --env-file .env -p 1337:1337 rad
```

The runtime runs as `USER node`, exposes port 1337 and has a `HEALTHCHECK` on `GET /api/health`.

## Continuous Integration

CI is defined in `.github/workflows/ci.yml` and runs on GitHub Actions.

### Trigger

The workflow runs on every `pull_request`. It has a single job on `ubuntu-latest` using Node 20 (matching `.nvmrc`), with npm caching keyed on the root `package-lock.json`. Workflow permissions are limited to `contents: read`.

### Step order

1. Checkout and set up Node 20.
2. `npm ci` at the repository root (installs both workspaces from the lockfile).
3. Backend lint, Backend typecheck, Backend test.
4. Frontend lint, Frontend typecheck, Frontend test (non-watch; `CI=true` is set for the job).
5. Backend build, Frontend build.
6. Docker build: `docker build -t rad:ci .` (the image is not pushed and no registry login happens).

Each step is named separately so the failing step is obvious in the PR checks. No step uses `continue-on-error`; any non-zero exit fails the job and marks the PR as failing.

### No secrets

The workflow references no GitHub secrets, no `.env` file and no real Entra, Direct Line or Graph credentials. Backend tests set their environment from `backend/test/support/env-fixtures.ts` and validate tokens signed by the local keypair in `backend/test/support/test-tokens.ts`, with `backend/lib/jwks.ts` stubbed to a local JWKS, so no request is made to `login.microsoftonline.com`. External HTTP and MSAL calls are stubbed with sinon.

### Reproducing CI locally

From a clean clone, with no `.env` file present:

```bash
nvm use
npm ci
npm run lint
npm run typecheck
CI=true npm test
npm run build
docker build -t rad:ci .
```

To run the exact per-workspace steps the pipeline runs:

```bash
npm run lint --workspace=backend
npm run typecheck --workspace=backend
npm run test --workspace=backend
npm run lint --workspace=frontend
npm run typecheck --workspace=frontend
CI=true npm run test --workspace=frontend
npm run build --workspace=backend
npm run build --workspace=frontend
docker build -t rad:ci .
```

Optionally validate the workflow syntax with `actionlint .github/workflows/ci.yml`.
