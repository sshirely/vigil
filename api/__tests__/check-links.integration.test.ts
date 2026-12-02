import { describe, it, expect, beforeAll, afterAll, afterEach } from "vitest";
import { http, HttpResponse, delay } from "msw";
import { setupServer } from "msw/node";
import { POST } from "../check-links";

const server = setupServer();
beforeAll(() => server.listen({ onUnhandledRequest: "error" }));
afterEach(() => server.resetHandlers());
afterAll(() => server.close());

async function run(urls: string[]) {
  const res = await POST(
    new Request("http://localhost/api/check-links", {
      method: "POST",
      body: JSON.stringify({ urls }),
    }),
  );
  const text = await res.text();
  const lines = text.split("\n").filter(Boolean).map((l) => JSON.parse(l));
  return { res, lines: Object.fromEntries(lines.map((l) => [l.url, l])) };
}

describe("POST /api/check-links", () => {
  it("classifies 200/404/410/500 and falls back to GET after HEAD failure", async () => {
    const seen: string[] = [];
    server.use(
      http.all("http://ok.test/", ({ request }) => {
        seen.push(`${request.method}:${request.headers.get("user-agent")}`);
        return new HttpResponse(null, { status: 200 });
      }),
      http.all("http://gone.test/", () => new HttpResponse(null, { status: 410 })),
      http.all("http://missing.test/", () => new HttpResponse(null, { status: 404 })),
      http.all("http://err.test/", () => new HttpResponse(null, { status: 500 })),
      http.head("http://headfail.test/", () => new HttpResponse(null, { status: 405 })),
      http.get("http://headfail.test/", () => new HttpResponse("hi", { status: 200 })),
    );
    const urls = [
      "http://ok.test/",
      "http://gone.test/",
      "http://missing.test/",
      "http://err.test/",
      "http://headfail.test/",
    ];
    const { res, lines } = await run(urls);
    expect(res.headers.get("content-type")).toContain("ndjson");
    expect(lines["http://ok.test/"]).toMatchObject({ status: "Alive", httpStatus: 200 });
    expect(lines["http://gone.test/"]).toMatchObject({ status: "Dead", httpStatus: 410 });
    expect(lines["http://missing.test/"]).toMatchObject({ status: "Dead", httpStatus: 404 });
    expect(lines["http://err.test/"]).toMatchObject({ status: "Unknown", httpStatus: 500 });
    expect(lines["http://headfail.test/"]).toMatchObject({ status: "Alive", httpStatus: 200 });
    expect(seen[0]).toBe("HEAD:Vigil/1.0 (link revival tool)");
  });

  it("classifies 429 and 403 as Unknown with their HTTP status", async () => {
    server.use(
      http.all("http://rate.test/", () => new HttpResponse(null, { status: 429 })),
      http.all("http://forbidden.test/", () => new HttpResponse(null, { status: 403 })),
    );
    const { lines } = await run(["http://rate.test/", "http://forbidden.test/"]);
    expect(lines["http://rate.test/"]).toMatchObject({ status: "Unknown", httpStatus: 429 });
    expect(lines["http://forbidden.test/"]).toMatchObject({ status: "Unknown", httpStatus: 403 });
  });

  it("reports TIMEOUT as Unknown when the target does not answer within 6 s", async () => {
    server.use(
      http.all("http://slow.test/", async () => {
        await delay(8000);
        return new HttpResponse(null, { status: 200 });
      }),
    );
    const { lines } = await run(["http://slow.test/"]);
    expect(lines["http://slow.test/"]).toMatchObject({ status: "Unknown", error: "TIMEOUT" });
  }, 15000);

  it("follows redirects manually and reports REDIRECT_LIMIT after 5 hops", async () => {
    server.use(
      http.all("http://r.test/final", () => new HttpResponse(null, { status: 200 })),
      http.all("http://r.test/start", () =>
        new HttpResponse(null, { status: 301, headers: { location: "/final" } }),
      ),
      http.all("http://r.test/loop", () =>
        new HttpResponse(null, { status: 302, headers: { location: "/loop" } }),
      ),
    );
    const { lines } = await run(["http://r.test/start", "http://r.test/loop"]);
    expect(lines["http://r.test/start"]).toMatchObject({ status: "Alive", httpStatus: 200 });
    expect(lines["http://r.test/loop"]).toMatchObject({ status: "Unknown", error: "REDIRECT_LIMIT" });
  });

  it("blocks private IPs, including via redirect, as SSRF_BLOCKED", async () => {
    server.use(
      http.all("http://evil.test/", () =>
        new HttpResponse(null, { status: 302, headers: { location: "http://169.254.169.254/" } }),
      ),
    );
    const { lines } = await run(["http://127.0.0.1/", "http://evil.test/", "ftp://x.test/"]);
    expect(lines["http://127.0.0.1/"]).toMatchObject({ status: "Unknown", error: "SSRF_BLOCKED" });
    expect(lines["http://evil.test/"]).toMatchObject({ status: "Unknown", error: "SSRF_BLOCKED" });
    expect(lines["ftp://x.test/"]).toMatchObject({ status: "Unknown", error: "SSRF_BLOCKED" });
  });

  it("rejects more than 10 URLs", async () => {
    const urls = Array.from({ length: 11 }, (_, i) => `http://a${i}.test/`);
    const res = await POST(
      new Request("http://localhost/api/check-links", { method: "POST", body: JSON.stringify({ urls }) }),
    );
    expect(res.status).toBe(400);
  });
});
