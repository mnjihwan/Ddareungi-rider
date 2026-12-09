/**
 * Origin of the rider API for browser calls, taken from `VITE_API_BASE_URL` at build time.
 *
 * Empty (the default) keeps same-origin requests to `/api`: the Vite proxy in development and nginx in front of the
 * static files in the EC2 setup. A static host without a reverse proxy (Cloudflare Pages) sets the backend's HTTPS
 * origin, e.g. `https://api.example.com`; the backend must then list the page's origin in `APP_CORS_ALLOWED_ORIGINS`.
 * Like the mobile app's `EXPO_PUBLIC_API_BASE_URL`, the value is the server origin only: request paths keep `/api`.
 */

const LOOPBACK_HOSTS = new Set(["localhost", "127.0.0.1", "[::1]"]);

export interface ApiOriginOptions {
  /** `false` for deployable builds: plain `http` is then accepted only for loopback hosts (local previews). */
  allowInsecure?: boolean;
}

/**
 * Normalizes `raw` to a bare origin (`scheme://host[:port]`) or `""` for same-origin requests.
 * Throws on anything else (relative values, paths, query strings, credentials, non-http schemes) so that a mistyped
 * setting fails the build instead of shipping a site whose every API call goes to the wrong place.
 */
export function parseApiOrigin(raw: string | null | undefined, { allowInsecure = true }: ApiOriginOptions = {}): string {
  const value = (raw ?? "").trim();
  if (!value) return "";
  let url: URL;
  try {
    url = new URL(value);
  } catch {
    throw new Error(`VITE_API_BASE_URL must be an absolute http(s) origin such as https://api.example.com: "${value}"`);
  }
  if (url.protocol !== "https:" && url.protocol !== "http:") {
    throw new Error(`VITE_API_BASE_URL must use https (or http for local tests): "${value}"`);
  }
  if (url.username || url.password || url.search || url.hash || url.pathname !== "/") {
    throw new Error(`VITE_API_BASE_URL must be an origin without credentials, path, query or fragment: "${value}"`);
  }
  if (url.protocol === "http:" && !allowInsecure && !LOOPBACK_HOSTS.has(url.hostname)) {
    throw new Error(`VITE_API_BASE_URL must use https outside local tests (an https page cannot call http): "${value}"`);
  }
  return url.origin;
}

/** Joins the configured origin with an absolute API path such as `/api/v1`. */
export function apiUrl(origin: string, path: `/${string}`): string {
  return `${origin}${path}`;
}

// `?.` keeps this module importable outside Vite (node tests), where import.meta.env is undefined.
// vite.config.ts already rejected invalid values, so this cannot throw in a built bundle.
export const API_ORIGIN = parseApiOrigin(import.meta.env?.VITE_API_BASE_URL as string | undefined);
