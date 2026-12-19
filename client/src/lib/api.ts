/**
 * Single source of truth for the API origin.
 *
 * The UI can be hosted statically (Netlify) while the API and the realtime
 * endpoints live on Render. Relative `fetch('/api/...')` calls hit the static
 * host there and fail with 404, so every raw API call goes through apiUrl().
 */
const FALLBACK_API_ORIGIN = "https://connectlive-jce9.onrender.com";

function readEnvUrl(value: unknown): string {
  return typeof value === "string" ? value.trim().replace(/\/$/, "") : "";
}

export const apiOrigin: string = (() => {
  const configured = readEnvUrl(import.meta.env.VITE_API_URL);
  if (configured) return configured;
  try {
    const host = window.location.hostname;
    if (host.endsWith("netlify.app") || host.endsWith("pages.dev")) {
      return FALLBACK_API_ORIGIN;
    }
  } catch {
    /* no window */
  }
  return "";
})();

/** Absolute URL for an `/api/...` path. */
export function apiUrl(path: string): string {
  const normalized = path.startsWith("/") ? path : `/${path}`;
  return `${apiOrigin}${normalized}`;
}

/** POST JSON to an API path, throwing on non-2xx so callers can show a real error. */
export async function postJSON<T = unknown>(path: string, body: unknown): Promise<T> {
  const response = await fetch(apiUrl(path), {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  const text = await response.text();
  if (!text) return undefined as T;
  try {
    return JSON.parse(text) as T;
  } catch {
    return text as unknown as T;
  }
}
