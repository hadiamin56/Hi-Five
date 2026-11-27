/// <reference types="astro/client" />
interface ImportMetaEnv {
  readonly PUBLIC_SITE_URL?: string; readonly PUBLIC_API_URL?: string; readonly PUBLIC_ADMIN_ORIGIN?: string;
  readonly PUBLIC_TURNSTILE_SITE_KEY?: string; readonly PUBLIC_SENTRY_DSN?: string; readonly PUBLIC_PLAUSIBLE_DOMAIN?: string;
}
