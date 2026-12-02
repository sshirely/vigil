import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { http, HttpResponse } from "msw";
import { setupServer } from "msw/node";

// Stub DNS resolution only: real SSRF logic still runs for IP literals.
vi.mock("node:dns", () => ({
  promises: {
    resolve4: async () => ["93.184.216.34"],
    resolve6: async () => [],
  },
}));

import { handleExtract } from "../extract";

const server = setupServer();
beforeAll(() => server.listen({ onUnhandledRequest: "error" }));
afterEach(() => server.resetHandlers());
afterAll(() => server.close());

const call = (body: unknown) =>
  handleExtract(
    new Request("http://localhost/api/extract", {
      method: "POST",
      body: typeof body === "string" ? body : JSON.stringify(body),
    }),
  );

describe("/api/extract", () => {
  it("returns the HTML body and sends the Vigil User-Agent", async () => {
    let ua: string | null = null;
    server.use(
      http.get("https://example.test/page", ({ request }) => {
        ua = request.headers.get("user-agent");
        return HttpResponse.html("<html><a href='/x'>x</a></html>");
      }),
    );
    const res = await call({ url: "https://example.test/page" });
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ html: "<html><a href='/x'>x</a></html>" });
    expect(ua).toBe("Vigil/1.0 (link revival tool)");
  });

  it("rejects non-http schemes with INVALID_URL (400)", async () => {
    const res = await call({ url: "ftp://example.test/file" });
    expect(res.status).toBe(400);
    expect((await res.json()).error).toBe("INVALID_URL");
  });

  it("rejects malformed input with INVALID_URL (400)", async () => {
    expect((await call({ url: "not a url" })).status).toBe(400);
    expect((await call("{bad json")).status).toBe(400);
  });

  it("blocks private addresses with SSRF_BLOCKED (403) and leaks no IP", async () => {
    const res = await call({ url: "http://169.254.169.254/latest/meta-data" });
    expect(res.status).toBe(403);
    const text = await res.text();
    expect(JSON.parse(text).error).toBe("SSRF_BLOCKED");
    expect(text).not.toContain("169.254");
  });

  it("returns FETCH_FAILED (502) on upstream error", async () => {
    server.use(http.get("https://example.test/down", () => new HttpResponse(null, { status: 500 })));
    const res = await call({ url: "https://example.test/down" });
    expect(res.status).toBe(502);
    expect((await res.json()).error).toBe("FETCH_FAILED");
  });

  it("returns FETCH_FAILED (502) when the body exceeds 2 MB", async () => {
    server.use(
      http.get("https://example.test/big", () => HttpResponse.text("a".repeat(2 * 1024 * 1024 + 1))),
    );
    const res = await call({ url: "https://example.test/big" });
    expect(res.status).toBe(502);
  });

  it("re-checks redirect hops against the SSRF guard", async () => {
    server.use(
      http.get(
        "https://example.test/redir",
        () => new HttpResponse(null, { status: 302, headers: { location: "http://127.0.0.1/admin" } }),
      ),
    );
    const res = await call({ url: "https://example.test/redir" });
    expect(res.status).toBe(403);
  });
});
