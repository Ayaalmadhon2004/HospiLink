import type { IncomingHttpHeaders } from 'http';

/**
 * In production the session cookie is SameSite=None, so the browser attaches it to requests made by ANY website.
 * CORS only hides the response of such a request: it stops neither a form post nor a WebSocket upgrade.
 * A request is trusted when it has no Origin (not a browser page), comes from this API's own host,
 * or from an origin listed in CORS_ORIGINS.
 */
export const isTrustedOrigin = (headers: IncomingHttpHeaders, allowedOrigins: readonly string[]): boolean => {
  const { origin, host } = headers;
  if (!origin) return true;
  if (allowedOrigins.includes(origin)) return true;
  return URL.canParse(origin) && new URL(origin).host === host;
};
