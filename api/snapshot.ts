import type { SnapshotResult } from "../src/core/types";

const WAYBACK_ENDPOINT = "https://archive.org/wayback/available";
const TIMEOUT_MS = 6000;
const USER_AGENT = "Vigil/1.0 (link revival tool)";

// Warm-instance cache; only successful responses are stored.
const cache = new Map<string, SnapshotResult>();

interface WaybackAvailabilityResponse {
  archived_snapshots?: {
    closest?: { available?: boolean; url?: string; timestamp?: string; status?: string };
  };
}

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

function timestampNow(): string {
  return new Date().toISOString().replace(/[-:T]/g, "").slice(0, 14);
}

function timeoutResponse(): Response {
  return json({ error: "WAYBACK_TIMEOUT", message: "Archive could not be reached" }, 504);
}

export async function fetchSnapshot(url: string): Promise<SnapshotResult> {
  const cached = cache.get(url);
  if (cached) return cached;

  const endpoint = `${WAYBACK_ENDPOINT}?url=${encodeURIComponent(url)}&timestamp=${timestampNow()}`;
  const res = await fetch(endpoint, {
    headers: { "User-Agent": USER_AGENT, Accept: "application/json" },
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  if (!res.ok) throw new Error("Wayback request failed");

  const data = (await res.json()) as WaybackAvailabilityResponse;
  const closest = data.archived_snapshots?.closest;
  const found = closest?.available !== false && !!closest?.url;
  const result: SnapshotResult = {
    url,
    archiveUrl: found ? closest!.url! : null,
    timestamp: found ? closest!.timestamp ?? null : null,
  };
  cache.set(url, result);
  return result;
}

export function clearSnapshotCache(): void {
  cache.clear();
}

export async function GET(request: Request): Promise<Response> {
  const target = new URL(request.url).searchParams.get("url");
  if (!target) {
    return json({ error: "INVALID_URL", message: "A url query parameter is required" }, 400);
  }
  try {
    new URL(target);
  } catch {
    return json({ error: "INVALID_URL", message: "That doesn't look like a valid URL" }, 400);
  }

  try {
    return json(await fetchSnapshot(target));
  } catch {
    return timeoutResponse();
  }
}

export default { fetch: GET };
