import { assertSafe, SsrfBlockedError } from "./ssrf-guard";

const MAX_BYTES = 2 * 1024 * 1024; // 2 MB
const TIMEOUT_MS = 6000;
const USER_AGENT = "Vigil/1.0 (link revival tool)";

type ErrorCode = "INVALID_URL" | "SSRF_BLOCKED" | "FETCH_FAILED";

function json(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json" },
  });
}

function errorResponse(code: ErrorCode): Response {
  switch (code) {
    case "INVALID_URL":
      return json(400, { error: code, message: "Scheme not supported" });
    case "SSRF_BLOCKED":
      return json(403, { error: code, message: "Request blocked" });
    default:
      return json(502, { error: code, message: "Could not retrieve the page" });
  }
}

/** Read up to MAX_BYTES of the body; throws if the limit is exceeded. */
async function readCapped(res: Response): Promise<string> {
  if (!res.body) return "";
  const reader = res.body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    total += value.byteLength;
    if (total > MAX_BYTES) {
      void reader.cancel().catch(() => undefined);
      throw new Error("BODY_TOO_LARGE");
    }
    chunks.push(value);
  }
  const buf = new Uint8Array(total);
  let off = 0;
  for (const c of chunks) {
    buf.set(c, off);
    off += c.byteLength;
  }
  return new TextDecoder().decode(buf);
}

const MAX_REDIRECTS = 5;

export async function handleExtract(request: Request): Promise<Response> {
  if (request.method !== "POST") {
    return json(405, { error: "METHOD_NOT_ALLOWED", message: "Use POST" });
  }

  let url: unknown;
  try {
    url = ((await request.json()) as { url?: unknown })?.url;
  } catch {
    return errorResponse("INVALID_URL");
  }
  if (typeof url !== "string") return errorResponse("INVALID_URL");

  let parsed: URL;
  try {
    parsed = new URL(url);
  } catch {
    return errorResponse("INVALID_URL");
  }
  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
    return errorResponse("INVALID_URL");
  }

  try {
    const signal = AbortSignal.timeout(TIMEOUT_MS);
    let current = parsed.toString();
    for (let hop = 0; hop <= MAX_REDIRECTS; hop++) {
      await assertSafe(current); // before every request and redirect hop
      const res = await fetch(current, {
        redirect: "manual",
        signal,
        headers: { "User-Agent": USER_AGENT, Accept: "text/html,*/*;q=0.8" },
      });
      if (res.status >= 300 && res.status < 400) {
        const loc = res.headers.get("location");
        if (!loc) return errorResponse("FETCH_FAILED");
        current = new URL(loc, current).toString();
        continue;
      }
      if (!res.ok) return errorResponse("FETCH_FAILED");
      return json(200, { html: await readCapped(res) });
    }
    return errorResponse("FETCH_FAILED");
  } catch (err) {
    if (err instanceof SsrfBlockedError) return errorResponse("SSRF_BLOCKED");
    return errorResponse("FETCH_FAILED");
  }
}

export default {
  fetch: handleExtract,
};

export async function POST(request: Request): Promise<Response> {
  return handleExtract(request);
}
