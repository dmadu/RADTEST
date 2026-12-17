/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** Entra tenant ID (public, build-time). Empty -> /api/client-config fallback. */
  readonly VITE_ENTRA_TENANT_ID?: string;
  /** SPA app registration client ID (public, build-time). */
  readonly VITE_ENTRA_SPA_CLIENT_ID?: string;
  /** RAD API scope, e.g. api://<api-client-id>/access_as_user (public, build-time). */
  readonly VITE_ENTRA_API_SCOPE?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
