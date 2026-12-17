# Architecture

## Overview
RAD is a single Docker image that hosts a stateless Sails.js (TypeScript) REST API under /api and serves the built React SPA from the same origin. The SPA signs users in with MSAL (Auth Code + PKCE) against the UTS Entra tenant, which is federated to Okta, and calls the API with `Authorization: Bearer <access token>`. The API validates tokens with jose and reads static data from sails.config (config/rad.ts). It calls Microsoft Graph as the user through MSAL-node OBO, and calls the Direct Line tokens/generate API so the Web Chat bubble can talk to the Copilot Studio agent. There is no database, no session and no server-side state.

## Technology Stack
- Node.js 20 LTS; TypeScript 5.4 (strict) for backend and frontend; npm workspaces (root package.json with workspaces backend, frontend).
- Sails.js 1.5.x: backend MVC and actions2. Hooks disabled: session, orm, sockets, pubsub, grunt, views, i18n. Blueprints are off.
- jose 5.x: Entra access token verification (createRemoteJWKSet, jwtVerify).
- @azure/msal-node 2.x: ConfidentialClientApplication.acquireTokenOnBehalfOf for Graph and other downstream APIs.
- Native fetch (Node 20): calls to Direct Line and Graph. No HTTP client library.
- React 18 + Vite 5: SPA build. react-router-dom 6: client routing.
- @azure/msal-browser 3.x + @azure/msal-react 2.x: Entra sign-in and token acquisition.
- botframework-webchat 4.18.x (createDirectLine, ReactWebChat): Copilot chat UI. It is lazy-loaded.
- Backend tests: Mocha 10 + supertest + sinon, using ts-node for test files. Frontend tests: Vitest 1 + @testing-library/react.
- ESLint 8 + @typescript-eslint + Prettier 3; nodemon + tsc -w for backend dev.
- Docker: multi-stage build on node:20-alpine. GitHub Actions for CI.

## Folder Structure
- readme.md - kept. Extend it with setup, env vars and the mandatory actions2 convention (classic controllers are forbidden).
- .env.example - every env var documented, with no real values. .dockerignore and .gitignore exclude .env.
- Dockerfile - stages: frontend build, backend tsc build, runtime with production deps. The runtime runs as USER node, exposes 1337 and has a HEALTHCHECK on GET /api/health.
- .github/workflows/ci.yml - on PR: npm ci, then lint, typecheck and test for both workspaces, then docker build. Any failing step fails the PR.
- backend/ - Sails app. tsc compiles app.ts, api/, config/ and lib/ into backend/dist/, which keeps the Sails layout. `node dist/app.js` lifts Sails with appPath=dist.
- backend/api/controllers/<area>/<verb>.ts - actions2 actions only (health/, client-config/, dashboard/, projects/, tasks/, copilot/, me/, spa/).
- backend/api/helpers/ - actions2 helpers (verify-access-token, rad-config, validate-rad-config, acquire-obo-token, call-graph, generate-direct-line-token, placeholder-data).
- backend/api/policies/ - isAuthenticated.ts, hasRequiredRole.ts.
- backend/api/responses/ - unauthorized.ts, forbidden.ts, notFound.ts, badGateway.ts, serverError.ts (JSON error format).
- backend/config/ - routes.ts, policies.ts, blueprints.ts, custom.ts (env-backed settings), rad.ts (RAD data), http.ts (static assets), security.ts, bootstrap.ts, .sailsrc (hooks off).
- backend/lib/ - non-Sails modules: env.ts, jwks.ts, msal-client.ts.
- backend/types/ - sails.d.ts (Sails globals, req.me augmentation) and domain types (domain.ts).
- backend/test/ - integration/ (supertest against lifted app) and unit/. test/support/ holds lift-app.ts and test-tokens.ts (local jose keypair).
- backend/public/ - built frontend copied here in the Docker image. Gitignored.
- frontend/src/ - main.tsx, App.tsx, auth/, api/, layouts/, pages/ (HomePage, DashboardPage), chat/, components/, content/strings.ts.
- frontend/vite.config.ts - dev proxy /api -> http://localhost:1337.

## Data Model
- No database or ORM. Types live in backend/types/domain.ts and are mirrored in frontend/src/api/types.ts.
- UserIdentity (req.me, from token claims): oid, tid, name, email (preferred_username|email|upn), roles: string[] (union of roles and groups claims, deduplicated), rawToken (used for OBO only, never logged or returned).
- Category: id, name, description; has many NewsSource, Tool, KnowledgeBaseEntry.
- NewsSource: id, name, url, categoryId; belongs to Category.
- Tool: id, name, description, url, categoryId; belongs to Category.
- KnowledgeBaseEntry: id, title, summary, url, categoryId; belongs to Category.
- RadConfig (sails.config.rad): categories: Category[], newsSources, tools, knowledgeBase. validate-rad-config checks unique ids, required fields and valid categoryId references.
- Project (placeholder, static from helper placeholder-data): id, name, description, status ('active'|'archived'), updatedAt (ISO); has many Task.
- Task (placeholder): id, projectId, title, status ('todo'|'in_progress'|'done'), dueDate (ISO|null); belongs to Project.
- DashboardData: user {oid, name, email, roles}, welcomeName.
- DirectLineTokenResponse: token, conversationId (optional), expiresIn (seconds). Direct Line userId = 'dl_' + oid.
- GraphProfile (/api/me): id, displayName, mail, userPrincipalName, jobTitle, officeLocation.
- ClientConfig (public): tenantId, spaClientId, apiScope, apiBaseUrl ('/api').

## API Conventions
- All API routes start with /api/, use kebab-case nouns, and are each declared in config/routes.ts as 'VERB /api/...': { action: '<area>/<verb>' }. Blueprints rest, shortcuts and actions are false.
- Endpoints: GET /api/health (public); GET /api/client-config (public, no secrets); GET /api/dashboard; GET /api/projects; GET /api/projects/:id; GET /api/tasks?projectId=; GET /api/tasks/:id; POST /api/copilot/token; GET /api/me.
- SPA routes are explicit in routes.ts: 'GET /' and 'GET /dashboard' map to spa/serve-index, which returns public/index.html. config/http.ts serves only /assets/* statically. Any other URL returns 404, so every new client route must be added to routes.ts.
- Responses are JSON only. A single resource is a bare object, and a list is {items: [...]}. Inputs are declared in actions2 `inputs` with types. Validation failure returns 400.
- Error body is always {error: {code, message}}. code is one of: unauthorized (401), forbidden (403), not_found (404), bad_request (400), upstream_error (502 for Graph, OBO or Direct Line failures), server_error (500). Error bodies contain no stack traces, tokens or secrets.
- Auth: config/policies.ts sets '*': ['isAuthenticated','hasRequiredRole']. Only health/*, client-config/* and spa/* are set to true (public). The token is read only from the `Authorization: Bearer` header. No cookies or sessions are used.
- Token rules: RS256. Issuer must be https://login.microsoftonline.com/{ENTRA_TENANT_ID}/v2.0. Audience must be in ENTRA_API_AUDIENCE (comma list; the app registration uses accessTokenAcceptedVersion=2). exp and nbf are checked with 60s clock tolerance. JWKS comes from https://login.microsoftonline.com/{tid}/discovery/v2.0/keys.
- Role enforcement: sails.config.custom.auth.roleRequirements maps action identity (e.g. 'projects/list') to required roles (any-of). Missing role returns 403. The default map is empty.

## Coding Standards
- Backend files are kebab-case (actions/helpers) per Sails convention. Policies and responses are camelCase. React components are PascalCase.tsx; hooks are useX.ts. No `any`; use strict TS.
- Every controller is an actions2 action (friendlyName, description, inputs, exits, fn). Exits map to responseType (unauthorized|forbidden|notFound|badGateway). Logic shared by more than one action goes into api/helpers, never copied.
- Read config only through sails.config: secrets/env via sails.config.custom (built by lib/env.ts requireEnv, which throws 'Missing required environment variable: NAME' at lift), RAD data via sails.helpers.radConfig(). No process.env outside lib/env.ts and config/.
- Downstream failures (OBO, Graph, Direct Line) are logged and returned as 502 upstream_error. OBO must never fall back to client-credentials/app-only tokens.
- Logging only via sails.log (level from LOG_LEVEL). Never log tokens, the Authorization header, secrets or full claims; log oid and route only.
- Frontend: user-facing text (welcome, auth errors, chat errors) lives only in frontend/src/content/strings.ts. Raw MSAL/HTTP codes are never the primary message. Interactive elements are keyboard-accessible with aria-labels, and the chat bubble toggle has aria-expanded.
- Tests: each action has a supertest integration test for 200 and 401. Required tests: 403 for role cases; 404 for blueprint-style URLs (/user, /user/find, /user/create); a check that no Set-Cookie header is sent. Auth tests cover valid, expired, tampered, wrong-aud and wrong-iss tokens, signed by test-tokens.ts with lib/jwks.ts stubbed to a local JWKS. External HTTP and MSAL are stubbed with sinon.
- Each workspace provides the scripts lint, typecheck, test and build; root scripts run both. The frontend bundle never contains secrets.

## Shared Components
- backend/lib/env.ts - requireEnv/optionalEnv. Vars: PORT(1337), NODE_ENV, LOG_LEVEL, ENTRA_TENANT_ID, ENTRA_API_CLIENT_ID, ENTRA_API_AUDIENCE, ENTRA_CLIENT_SECRET, ENTRA_SPA_CLIENT_ID, ENTRA_API_SCOPE, DIRECTLINE_SECRET, DIRECTLINE_ENDPOINT (default https://directline.botframework.com/v3/directline), GRAPH_BASE_URL (default
