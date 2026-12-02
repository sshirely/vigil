import type { HttpErrorType, LinkStatus } from "./types";

/**
 * Pure classification of a link check response.
 * Alive: 2xx. Dead: 404, 410, NXDOMAIN, TCP_REFUSED.
 * Everything else (TIMEOUT, 429, 5xx, 403, REDIRECT_LIMIT, SSRF_BLOCKED, ...) is Unknown.
 */
export function classifyResponse(
  statusCode: number | null,
  errorType: HttpErrorType | null,
): LinkStatus {
  if (errorType === "NXDOMAIN" || errorType === "TCP_REFUSED") return "Dead";
  if (errorType !== null) return "Unknown";
  if (statusCode !== null) {
    if (statusCode >= 200 && statusCode < 300) return "Alive";
    if (statusCode === 404 || statusCode === 410) return "Dead";
  }
  return "Unknown";
}
