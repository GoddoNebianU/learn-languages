/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** SSO host origin (lernu.cc gateway). */
  readonly VITE_LERNU_ORIGIN?: string;
  /** This app's public origin, used as the absolute ?redirect= target. */
  readonly VITE_PUBLIC_BASE_URL?: string;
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
