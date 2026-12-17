# Build Plan

## Phase 1: Foundation: scaffold, stateless Sails runtime, config, token auth, Docker and CI

Goal: A single Docker image runs the stateless, database-free Sails TypeScript API and serves the placeholder React SPA. GET /api/health and GET /api/client-config respond. Protected routes reject requests that lack a valid Entra Bearer token (401) or a required role (403). CI lints, typechecks, tests and builds the image on every PR.

- **1.1 Initialise npm workspaces and the Sails.js TypeScript backend with an actions2 health action** (stories: S42 1. Initialise repository and Sails.js TypeScript backend with MVC and actions2, S44 3. Configure a stateless, database-free Sails runtime)
  Create the root package.json with workspaces backend and frontend, plus root scripts (lint, typecheck, test, build) that run both workspaces.

In backend/, scaffold a Sails 1.5 app in strict TypeScript:
- app.ts, tsconfig compiling app.ts, api/, config/ and lib/ into dist/ with the Sails layout preserved; `node dist/app.js` lifts with appPath=dist.
- The folders api/controllers, api/helpers, api/policies, api/responses, config/, lib/, types/ and test/.
- .sailsrc disabling the session, orm, sockets, pubsub, grunt, views and i18n hooks.
- types/sails.d.ts declaring the Sails globals.
- The actions2 action api/controllers/health/check.ts, with friendlyName, description, inputs, exits and fn, returning JSON {status:'ok'}.
- config/routes.ts with 'GET /api/health': {action:'health/check'}, and health/* set to true in config/policies.ts.
- ESLint 8 + @typescript-eslint + Prettier 3 config, with no `any` allowed.
- nodemon + tsc -w dev script.
- Backend scripts lint, typecheck, test (Mocha + ts-node) and build.

Add .gitignore (node_modules, dist, backend/public, .env). Extend readme.md with the repo structure, setup steps and the mandatory actions2 convention (classic controllers are forbidden).
- **1.2 Disable blueprints, add JSON error responses and the integration test harness** (stories: S43 2. Disable Sails blueprints and declare all routes explicitly, S44 3. Configure a stateless, database-free Sails runtime)
  Add config/blueprints.ts setting rest, shortcuts and actions to false.

Add the custom responses unauthorized.ts, forbidden.ts, notFound.ts, badGateway.ts and serverError.ts in api/responses. Each emits {error:{code,message}} with the codes unauthorized, forbidden, not_found, upstream_error and server_error, and never includes stacks or secrets. Make 400 validation failures return bad_request in the same format.

Add config/security.ts and config/http.ts with a middleware order that never sets cookies. Confirm that no session store or datastore is configured.

Create test/support/lift-app.ts, which lifts Sails once for Mocha with test env values. Add integration tests for:
- GET /api/health returns 200.
- GET /user, GET /user/find and POST /user/create return 404 JSON.
- No Set-Cookie header (for example sails.sid) appears on any response.
- The app boots without any database.
- **1.3 Environment-based configuration and the public client-config endpoint** (stories: S46 5. Implement environment-based configuration)
  Implement backend/lib/env.ts with requireEnv and optionalEnv. requireEnv throws 'Missing required environment variable: NAME'. The vars and defaults are:
- PORT (default 1337), NODE_ENV, LOG_LEVEL
- ENTRA_TENANT_ID, ENTRA_API_CLIENT_ID, ENTRA_API_AUDIENCE (comma list), ENTRA_CLIENT_SECRET, ENTRA_SPA_CLIENT_ID, ENTRA_API_SCOPE
- DIRECTLINE_SECRET, DIRECTLINE_ENDPOINT (default https://directline.botframework.com/v3/directline)
- GRAPH_BASE_URL (default https://graph.microsoft.com/v1.0)
- The configurable Graph/OBO scopes

Build config/custom.ts from env.ts so that values are exposed as sails.config.custom, with custom.auth.roleRequirements defaulting to {}. Wire sails.log to LOG_LEVEL. No process.env access is allowed outside lib/env.ts and config/.

Add the public action client-config/get, routed as GET /api/client-config. It returns ClientConfig {tenantId, spaClientId, apiScope, apiBaseUrl:'/api'} with no secrets. Set client-config/* to true in policies.

Create .env.example documenting every variable without real values. Add tests for:
- The missing-variable error from env.ts.
- client-config returns 200 and contains no secret fields.
- **1.4 Entra access-token validation with jose and the isAuthenticated policy** (stories: S55 7. Validate Entra access tokens in Sails with jose)
  Add backend/lib/jwks.ts, which provides a cached createRemoteJWKSet for https://login.microsoftonline.com/{tid}/discovery/v2.0/keys and is stubbable in tests.

Add the helper api/helpers/verify-access-token.ts, which uses jwtVerify with:
- algorithm RS256
- issuer https://login.microsoftonline.com/{ENTRA_TENANT_ID}/v2.0
- audience from the ENTRA_API_AUDIENCE list
- 60s clock tolerance

It maps the verified claims to UserIdentity {oid, tid, name, email (preferred_username|email|upn), roles (deduplicated union of the roles and groups claims), rawToken}.

Add api/policies/isAuthenticated.ts. It reads the token only from the Authorization: Bearer header and sets req.me (augment the request type in types/sails.d.ts). It returns res.unauthorized() for missing, malformed or invalid tokens, and logs only the oid and route. Add UserIdentity to types/domain.ts.

Set config/policies.ts to '*': ['isAuthenticated','hasRequiredRole'], with health/*, client-config/* and spa/* set to true. Create a placeholder hasRequiredRole pass-through to be completed in 1.5.

Add test/support/test-tokens.ts, which generates a local jose RS256 keypair and signs tokens. Add tests that stub lib/jwks.ts to a local JWKS and use a test-only protected action to cover the valid, missing, malformed, expired, tampered, wrong-aud and wrong-iss cases.
- **1.5 Role-based access policy hasRequiredRole with configurable mapping** (stories: S56 8. Extract role claims and enforce role-based access with HTTP 403)
  Implement api/policies/hasRequiredRole.ts. It looks up the current action identity (for example 'projects/list') in sails.config.custom.auth.roleRequirements, which holds any-of role lists. It compares that list with req.me.roles and returns res.forbidden() with {error:{code:'forbidden'}} when no listed role is present. When no requirement exists for the action, the request proceeds.

Put the matching logic in a small reusable helper so it can be unit-tested. Add:
- Unit tests for the role normalisation from the roles and groups claims and for the any-of matching.
- Integration tests that override roleRequirements to assert both 403 and pass-through.

Document the mapping in the readme.
- **1.6 Scaffold the React + Vite frontend with routing, API client and SPA serving** (stories: S45 4. Scaffold the React frontend application)
  In frontend/, create a React 18 + Vite 5 strict TypeScript app containing:
- main.tsx and App.tsx with react-router-dom 6 placeholder routes: / for HomePage and /dashboard for DashboardPage, in pages/.
- layouts/.
- content/strings.ts for all user-facing text.
- api/types.ts mirroring the backend domain types.
- api/client.ts as the shared fetch-based API client, whose base URL comes from config (VITE_API_BASE_URL, default '/api').
- vite.config.ts with a dev proxy from /api to http://localhost:1337.
- ESLint, Prettier, Vitest 1 and @testing-library/react set up, with the scripts lint, typecheck, test and build.
- A smoke test.

In the backend, add the public action spa/serve-index, which returns public/index.html. Map 'GET /' and 'GET /dashboard' to it in routes.ts. Configure config/http.ts to serve only /assets/* statically from public/; every other unknown URL returns 404. Add tests for the SPA routes and the 404 behaviour, using a fixture index.html.
- **1.7 Multi-stage Dockerfile and containerised runtime** (stories: S47 6. Create Dockerfile and containerised runtime)
  Create a Dockerfile on node:20-alpine with three stages:
- Frontend Vite build.
- Backend tsc build into dist/.
- Runtime with production dependencies only, where the built frontend is copied into backend/public.

The runtime stage runs as USER node, exposes 1337 and has a HEALTHCHECK on GET /api/health. It runs `node dist/app.js`. No secrets or .env are baked in; all configuration is injected at runtime.

Add .dockerignore excluding .env, node_modules and dist. No database service is defined in any artefact.

Document docker build/run with --env-file in the readme, and note that the single image is designed so it can later be split into separate frontend and API containers.
- **1.8 GitHub Actions CI pipeline** (stories: S48 7. Set up continuous integration pipeline)
  Create .github/workflows/ci.yml, triggered on pull_request. It runs on Node 20:
1. npm ci
2. lint, typecheck and test for both the backend and frontend workspaces
3. build for both workspaces
4. docker build of the image

Any failing step fails the job, so the PR is marked as failing. Tests must use the test env values and stubbed JWKS, not real secrets. Add a CI section to the readme.

Done when:
- From the repo root, `npm ci`, `npm run lint`, `npm run typecheck`, `npm test` and `npm run build` all pass for the backend and frontend workspaces.
- Running `node dist/app.js` with a populated .env lifts Sails with no database. GET /api/health returns 200 JSON.
- Starting the backend without a required env var fails with 'Missing required environment variable: NAME'.
- config/blueprints.ts sets rest, shortcuts and actions to false. Tests assert 404 for GET /user, GET /user/find and POST /user/create, and assert that no Set-Cookie header is sent.
- The session, orm, sockets, pubsub, grunt, views and i18n hooks are disabled in .sailsrc. No datastore is configured.
- isAuthenticated tests cover missing, malformed, valid, expired, tampered, wrong-aud and wrong-iss tokens. Every failure returns 401 with the body {error:{code:'unauthorized',message}}.
- Unit and integration tests for hasRequiredRole cover the 403 and pass-through cases through custom.auth.roleRequirements.
- `docker build` succeeds. The container runs as the node user, exposes 1337, passes its HEALTHCHECK on /api/health, and serves / and /dashboard (index.html) and /assets/*.
- The readme documents setup, the env vars and the mandatory actions2 convention. .env.example lists every variable with no real values.
- .github/workflows/ci.yml runs lint, typecheck, test and docker build on PRs, and any failing step fails the PR.

## Phase 2: Frontend Entra sign-in, user context and protected routes

Goal: A UTS user opens RAD, clicks Login, signs in through the UTS Entra tenant (federated to Okta) and lands on a guarded /dashboard placeholder. Failed or cancelled sign-ins show a readable error with a retry control. API calls carry a Bearer token acquired silently through MSAL.

- **2.1 Initialise MSAL (Auth Code + PKCE) from environment configuration** (stories: S49 1. Configure MSAL in React for Entra ID sign-in (Authorization Code with PKCE))
  Create frontend/src/auth/msalConfig.ts and the bootstrap in main.tsx:
- Obtain tenantId, spaClientId and apiScope from Vite env config (VITE_ENTRA_TENANT_ID, VITE_ENTRA_SPA_CLIENT_ID, VITE_ENTRA_API_SCOPE). Fall back to GET /api/client-config when they are absent, so the same image works in every environment.
- Build a PublicClientApplication with the UTS tenant authority and redirect flow, which uses PKCE by default in msal-browser 3.
- Wrap the app in MsalProvider.
- Call handleRedirectPromise on load.
- Configure the login request so it includes the RAD API scope, so the API access token is obtained after sign-in.

Keep logout, refresh and timeout behaviour at MSAL defaults. Add the frontend vars to .env.example with no secrets.
- **2.2 Authenticated user context and the useCurrentUser hook** (stories: S51 3. Expose signed-in user identity and profile claims in the frontend)
  Create auth/UserContext.tsx and auth/useCurrentUser.ts. They derive from the active MSAL account and its idTokenClaims:
- oid
- tid
- name
- email (preferred_username, email or upn)
- roles: the deduplicated union of the roles and groups claims, where present
- isAuthenticated

The context reports an unauthenticated state when there is no account. Set the active account after redirect handling. Add Vitest tests with a mocked MSAL instance for the authenticated and unauthenticated cases.
- **2.3 Home page with login control** (stories: S50 2. Build home page with login action)
  Implement pages/HomePage.tsx. It shows welcome copy and a visible, keyboard-accessible Login button with an aria-label, with all text taken from content/strings.ts. The button calls loginRedirect with the API scope.

Authenticated users are redirected to /dashboard, and after a successful redirect the app navigates to /dashboard. Do not render the chat bubble on this page. Add component tests for both the unauthenticated and authenticated rendering.
- **2.4 Authentication failure error display with retry** (stories: S52 4. Display an authentication failure error with retry)
  Capture errors from handleRedirectPromise and from MSAL events, including user cancellation (user_cancelled), into the auth state.

Create components/AuthError.tsx, which shows a generic readable message from content/strings.ts (raw codes may appear only as secondary detail) and a retry button that restarts loginRedirect. Render it on the home page. The user stays unauthenticated, so the dashboard and protected API calls remain inaccessible.

Add tests for the cancelled and generic error states and for the retry click.
- **2.5 Reusable route guard and authenticated layout** (stories: S53 5. Protect frontend routes for authenticated users only)
  Create the reusable route guard components/RequireAuth.tsx. It triggers loginRedirect for unauthenticated users while showing a loading or redirecting state, and renders its children when authenticated.

Create layouts/AuthenticatedLayout.tsx, which uses an Outlet and will later host the chat bubble. Wrap /dashboard in RequireAuth inside AuthenticatedLayout in App.tsx.

Add tests for redirect-on-unauthenticated and for render-when-authenticated.
- **2.6 Attach Bearer access tokens in the shared API client** (stories: S54 6. Attach Bearer access tokens to all API requests from React)
  Extend frontend/src/api/client.ts so that every request:
1. Calls acquireTokenSilent for the RAD API scope with the active account.
2. Sets the header Authorization: Bearer <token>.
3. Sends credentials 'omit', so no cookies are used.
4. Parses the JSON body, including {error:{code,message}} error bodies, into a typed ApiError.

On InteractionRequiredAuthError, call loginRedirect. Expose typed get and post functions plus a useApi hook. Add Vitest tests with mocked MSAL and fetch covering the header, the absence of cookies and the interaction-required redirect.

Done when:
- MSAL uses the authority https://login.microsoftonline.com/{tenantId}, the SPA client ID and redirect-based Auth Code + PKCE. The app renders no credential form.
- Unauthenticated users see the home page with a keyboard-accessible Login button with an aria-label. Authenticated users who open / are sent to /dashboard.
- Opening /dashboard while unauthenticated triggers login through the reusable RequireAuth guard.
- Cancelled or failed sign-ins show a message from content/strings.ts, not a raw MSAL code, together with a retry control that restarts sign-in.
- The useCurrentUser hook exposes oid, name, email/UPN and roles/groups, or an unauthenticated state.
- The API client attaches an Authorization: Bearer header from acquireTokenSilent, uses no cookies (credentials omitted), and redirects to login on InteractionRequiredAuthError.
- Vitest tests for the guard, user context, error display and API client pass. Lint, typecheck, build and CI all pass.
- The production bundle contains no secrets.

## Phase 3: Dashboard and core REST API

Goal: After sign-in the user lands on /dashboard, which shows a personalised welcome loaded from GET /api/dashboard. Authenticated placeholder endpoints for projects and tasks are available.

- **3.1 Domain types and the placeholder-data helper**
  Add to backend/types/domain.ts:
- Project {id, name, description, status 'active'|'archived', updatedAt}
- Task {id, projectId, title, status 'todo'|'in_progress'|'done', dueDate|null}
- DashboardData {user {oid, name, email, roles}, welcomeName}

Mirror these types in frontend/src/api/types.ts.

Implement the actions2 helper api/helpers/placeholder-data.ts. It returns static placeholder projects and tasks, with every task's projectId referencing a valid project. Add a unit test.
- **3.2 GET /api/dashboard action** (stories: S58 2. Implement dashboard REST endpoint and consume it from React)
  Implement the actions2 action api/controllers/dashboard/get.ts, routed as 'GET /api/dashboard': {action:'dashboard/get'} and protected by the default policies. It returns DashboardData built from req.me (oid, name, email, roles and welcomeName) and never includes rawToken.

Add supertest tests for:
- 200 with a valid token.
- 401 with no token and with an invalid token.
- 403 when roleRequirements['dashboard/get'] is set and the token lacks the role.
- **3.3 Dashboard page with welcome message consuming the API** (stories: S57 1. Build dashboard page with welcome message, S58 2. Implement dashboard REST endpoint and consume it from React)
  Implement pages/DashboardPage.tsx under RequireAuth and AuthenticatedLayout:
- Call GET /api/dashboard through the shared API client (useApi).
- Render loading and error states.
- Show a welcome message personalised with welcomeName.

All text lives in content/strings.ts so the wording is easy to change. Ensure the post-login redirect lands on /dashboard. Add Vitest tests for the loading, success and error states.
- **3.4 Projects REST endpoints** (stories: S59 3. Implement projects REST endpoints)
  Implement the actions2 actions projects/list (GET /api/projects returns {items: Project[]}) and projects/get (GET /api/projects/:id, which takes id as a typed input and returns a Project or the notFound exit). Both read from the placeholder-data helper and are declared explicitly in routes.ts. Add supertest tests for 200, 401 and 404.
- **3.5 Tasks REST endpoints** (stories: S60 4. Implement tasks REST endpoints)
  Implement the actions2 actions:
- tasks/list: GET /api/tasks, with an optional typed projectId input that filters the results. It returns {items: Task[]}.
- tasks/get: GET /api/tasks/:id. It returns a Task or the notFound exit.

Both use the placeholder-data helper, and the routes are declared in routes.ts. Add supertest tests for 200, the filtered list, 401 and 404.

Done when:
- GET /api/dashboard, /api/projects, /api/projects/:id, /api/tasks?projectId= and /api/tasks/:id are declared in routes.ts and implemented as actions2 actions.
- Each of these actions has supertest tests for 200 and 401. The :id routes return 404 {error:{code:'not_found'}} for unknown ids.
- Lists return {items:[...]} and single resources return bare objects. No database is used.
- A test sets a roleRequirements entry for one of these actions and asserts 403.
- The dashboard page shows a loading state, an error state and the welcome text with the user's name, all from content/strings.ts.
- All lint, typecheck, test and build steps pass, and docker build succeeds.

## Phase 4: Copilot chat integration

Goal: Signed-in users have a collapsible Copilot chat bubble on every authenticated page. It uses a server-issued Direct Line token bound to dl_<oid>, and the dashboard 'Start with an Idea' button opens the chat with focus in the message box.

- **4.1 Direct Line token helper and the POST /api/copilot/token action** (stories: S61 1. Issue Direct Line tokens to authenticated users from the backend)
  Implement the helper api/helpers/generate-direct-line-token.ts. It uses native fetch to POST {DIRECTLINE_ENDPOINT}/tokens/generate with Authorization: Bearer DIRECTLINE_SECRET (read from sails.config.custom) and body {user:{id:'dl_'+oid}}. It returns a DirectLineTokenResponse {token, conversationId, expiresIn} and throws an upstream error on failure.

Implement the actions2 action copilot/token, routed as 'POST /api/copilot/token' and protected by the default policies. It returns only the allowed fields and maps failures to the badGateway exit (502 upstream_error). Log only the oid and route.

Add sinon-stubbed tests for 200 (including the user id and no secret in the body), 401 and 502.
- **4.2 Collapsible chat bubble with shared open state** (stories: S62 2. Build collapsible Copilot chat bubble on authenticated pages)
  Create chat/ChatContext.tsx, which provides open state and the functions open(), close() and toggle(), along with a useChat hook.

Create chat/ChatBubble.tsx: a fixed bottom-right toggle button with an aria-label and aria-expanded, and a panel that is collapsed by default. Mount ChatProvider and ChatBubble once in layouts/AuthenticatedLayout.tsx, not on the home page. Strings live in content/strings.ts.

Add tests for the collapsed default state, the manual toggle and programmatic open.
- **4.3 Connect the bubble to Copilot through Web Chat and Direct Line** (stories: S63 3. Connect the chat bubble to Copilot via Direct Line with the user's Entra identity)
  Create chat/CopilotChat.tsx, which lazy-loads botframework-webchat with React.lazy. When the bubble is first opened, it:
1. Calls POST /api/copilot/token through the shared API client.
2. Creates a connection with createDirectLine({token}).
3. Renders ReactWebChat with userID 'dl_' + oid, matching the bound id.

Keep the Direct Line instance in ChatContext so the conversation is resumed rather than recreated. Watch the connectionStatus to show a readable error and retry from strings.ts when the token request fails or the connection drops.

Add tests with mocked Web Chat and API covering token fetch on open and the error state.
- **4.4 'Start with an Idea' dashboard button** (stories: S64 4. Add 'Start with an Idea' button to the dashboard)
  Add a 'Start with an Idea' button to DashboardPage, with its label and aria-label taken from strings.ts. Clicking it calls useChat().open(), which starts or resumes the conversation, and moves focus into the Web Chat send box once it is ready, for example through a focus request flag in ChatContext. It sends no starter prompt. Add a test asserting that the bubble expands and a focus request is made.

Done when:
- POST /api/copilot/token returns only {token, conversationId?, expiresIn}. The Direct Line userId is 'dl_' + oid, and the secret is never present in any response or bundle.
- Supertest tests cover 200 (with stubbed fetch), 401, and 502 upstream_error when Direct Line fails.
- The bubble is collapsed on load, sits bottom-right, toggles with an aria-expanded button, and is mounted only in AuthenticatedLayout, not on the home page.
- Web Chat is lazy-loaded and connects with createDirectLine using the token. Token or connection failures show a readable error from strings.ts.
- The 'Start with an Idea' button expands the bubble, starts or resumes the conversation, and focuses the send box.
- All lint, typecheck, test and build steps pass, and docker build succeeds.

## Phase 5: RAD configuration data and downstream Graph via OBO

Goal: News sources, tools, knowledge base entries and categories are maintained in config/rad.ts and validated at startup. Signed-in users can call GET /api/me, which returns their Microsoft Graph profile obtained on-behalf-of them.

- **5.1 RAD config file, radConfig helper and startup validation** (stories: S65 1. Define RAD configuration file for news sources, tools, knowledge base and categories)
  Add Category, NewsSource, Tool, KnowledgeBaseEntry and RadConfig to types/domain.ts.

Create config/rad.ts with sample categories, newsSources, tools and knowledgeBase, documenting the structure in comments and in the readme.

Add two actions2 helpers:
- radConfig, which returns the typed sails.config.rad.
- validate-rad-config, which checks unique ids, required fields and valid categoryId references.

Call the validation in config/bootstrap.ts and log a clear error via sails.log on invalid config. Add unit tests for the valid case and for each invalid case. No UI is built.
- **5.2 MSAL-node confidential client and the acquire-obo-token helper** (stories: S66 2. Implement on-behalf-of token exchange with @azure/msal-node)
  Add backend/lib/msal-client.ts, a lazily created ConfidentialClientApplication using ENTRA_API_CLIENT_ID, the tenant authority and ENTRA_CLIENT_SECRET from sails.config.custom.

Add the actions2 helper api/helpers/acquire-obo-token.ts. It takes the user's rawToken and a configurable scopes input (defaults from custom config), calls acquireTokenOnBehalfOf, and returns the access token. On failure it logs the oid only and throws an upstream error that maps to 502. It never falls back to client credentials.

Add sinon unit tests for the success and failure paths, asserting that acquireTokenByClientCredential is never called.
- **5.3 call-graph helper and the GET /api/me action** (stories: S67 3. Call Microsoft Graph as the signed-in user via OBO)
  Add the actions2 helper api/helpers/call-graph.ts. It uses native fetch against GRAPH_BASE_URL with a delegated Bearer token and throws an upstream error on non-2xx responses.

Implement the actions2 action me/get, routed as 'GET /api/me' and protected by the default policies. It acquires an OBO token for the Graph scopes, calls /me, and maps the result to GraphProfile. OBO or Graph failures go to the badGateway exit (502 upstream_error), with no app-only fallback. Add GraphProfile to domain types and mirror it in frontend/src/api/types.ts.

Add supertest tests with stubbed MSAL and fetch for 200, 401, 502 on OBO failure and 502 on Graph failure.

Done when:
- config/rad.ts defines categories, newsSources, tools and knowledgeBase, and the structure is documented. sails.helpers.radConfig() is the only accessor.
- Invalid RAD config (duplicate ids, missing fields or a bad categoryId) logs a clear error at lift. Unit tests cover validate-rad-config.
- The acquire-obo-token helper uses ConfidentialClientApplication.acquireTokenOnBehalfOf with configurable scopes. Unit tests cover the success and failure paths and assert that no client-credentials call is ever made.
- GET /api/me returns a GraphProfile {id, displayName, mail, userPrincipalName, jobTitle, officeLocation}. Tests cover 200, 401, and 502 for both OBO failure and Graph failure, using stubs.
- No tokens or secrets appear in logs or responses.
- All lint, typecheck, test and build steps pass, and docker build succeeds.
