/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** Optional absolute origin of the auth API (defaults to same origin). */
  readonly VITE_BETTER_AUTH_URL?: string;
  /** Build-time fallbacks until GET /api/lang/capabilities exists. */
  readonly VITE_ENABLE_SIGNUP?: string;
  readonly VITE_ENABLE_USER_PROFILE?: string;
  readonly VITE_ENABLE_SOCIAL?: string;
  readonly VITE_ENABLE_EMAIL?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
