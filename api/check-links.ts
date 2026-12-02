import pLimit from "p-limit";
import { classifyResponse } from "../src/core/classifier";
import type { CheckLinksResult, HttpErrorType } from "../src/core/types";
import { assertSafe, SsrfBlockedError } from "./ssrf-guard";

const MAX_URLS = 10;
const CONCURRENCY = 6;
const MAX_REDIRECTS = 5;
const TIMEOUT_MS = 6000;
const USER_AGENT = "Vigil/1.0 (link revival tool)";
const REDIRECT_STATUSES = new Set([301, 302, 303, 307, 308]);

class RedirectLimitError extends Error {
  constructor() {
    super("REDIRECT_LIMIT");
  }
}

/** Request one URL, following redirects manually with an SSRF check on every hop. */
async function requestFollowing(
  startUrl: string,
  method: "HEAD" | "GET",
  signal: AbortSignal,
): Promise<number> {
  let current = startUrl;
  for (let hop = 0; ; hop++) {
    await assertSafe(current);
    const res = await fetch(current, {
      method,
      redirect: "manual",
      signal,
      headers: { "User-Agent": USER_AGENT },
    });
    const location = res.headers.get("location");
    if (REDIRECT_STATUSES.has(res.status) && location) {
      void res.body?.cancel().catch(() => undefined);
      if (hop >= MAX_REDIRECTS) throw new RedirectLimitError();
      current = new URL(location, current).toString();
      continue;
    }
    void res.body?.cancel().catch(() => undefined);
    return res.status;
  }
}

function errorTypeOf(err: unknown): HttpErrorType | null {
  if (err instanceof SsrfBlockedError) return "SSRF_BLOCKED";
  if (err instanceof RedirectLimitError) return "REDIRECT_LIMIT";
  const e = err as { name?: string; code?: string; cause?: { code?: string } };
  if (e?.name === "TimeoutError" || e?.name === "AbortError") return "TIMEOUT";
  const code = e?.cause?.code ?? e?.code;
  if (code === "ENOTFOUND" || code === "EAI_AGAIN") return "NXDOMAIN";
  if (code === "ECONNREFUSED") return "TCP_REFUSED";
  if (err instanceof TypeError && !e?.cause) return "SSRF_BLOCKED"; // invalid URL
  return null;
}

export async function checkOne(url: string): Promise<CheckLinksResult> {
  const signal = AbortSignal.timeout(TIMEOUT_MS);
  try {
    let status = await requestFollowing(url, "HEAD", signal);
    if (status >= 400) status = await requestFollowing(url, "GET", signal);
    return { url, status: classifyResponse(status, null) as CheckLinksResult["status"], httpStatus: status };
  } catch (err) {
    const error = errorTypeOf(err);
    if (error === null) return { url, status: "Unknown" };
    return { url, status: classifyResponse(null, error) as CheckLinksResult["status"], error };
  }
}

export default { fetch: (request: Request): Promise<Response> => POST(request) };

export async function POST(request: Request): Promise<Response> {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "INVALID_JSON" }, { status: 400 });
  }
  const urls = (body as { urls?: unknown } | null)?.urls;
  if (
    !Array.isArray(urls) ||
    urls.length === 0 ||
    urls.length > MAX_URLS ||
    !urls.every((u) => typeof u === "string")
  ) {
    return Response.json({ error: "INVALID_URLS" }, { status: 400 });
  }

  const limit = pLimit(CONCURRENCY);
  const encoder = new TextEncoder();
  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      await Promise.all(
        (urls as string[]).map((u) =>
          limit(async () => {
            const result = await checkOne(u);
            controller.enqueue(encoder.encode(JSON.stringify(result) + "\n"));
          }),
        ),
      );
      controller.close();
    },
  });
  return new Response(stream, {
    headers: { "Content-Type": "application/x-ndjson", "Cache-Control": "no-store" },
  });
}

