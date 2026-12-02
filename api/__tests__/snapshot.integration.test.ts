import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { http, HttpResponse, delay } from "msw";
import { setupServer } from "msw/node";
import { GET, clearSnapshotCache } from "../snapshot";

const WAYBACK = "https://archive.org/wayback/available";
let hits: URL[] = [];
let userAgents: (string | null)[] = [];

const server = setupServer();
beforeAll(() => server.listen({ onUnhandledRequest: "error" }));
afterEach(() => server.resetHandlers());
afterAll(() => server.close());
beforeEach(() => {
  hits = [];
  userAgents = [];
  clearSnapshotCache();
});

function call(url: string) {
  return GET(new Request(`http://localhost/api/snapshot?url=${encodeURIComponent(url)}`));
}

function useWayback(body: unknown) {
  server.use(
    http.get(WAYBACK, ({ request }) => {
      hits.push(new URL(request.url));
      userAgents.push(request.headers.get("user-agent"));
      return HttpResponse.json(body as Record<string, unknown>);
    }),
  );
}

describe("GET /api/snapshot", () => {
  it("returns the archive URL and timestamp when a snapshot exists", async () => {
    useWayback({
      url: "https://example.com",
      archived_snapshots: {
        closest: {
          available: true,
          status: "200",
          timestamp: "20230101120000",
          url: "https://web.archive.org/web/20230101120000/https://example.com",
        },
      },
    });
    const res = await call("https://example.com");
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({
      url: "https://example.com",
      archiveUrl: "https://web.archive.org/web/20230101120000/https://example.com",
      timestamp: "20230101120000",
    });
    expect(hits[0].searchParams.get("url")).toBe("https://example.com");
    expect(hits[0].searchParams.get("timestamp")).toMatch(/^\d{14}$/);
    expect(userAgents[0]).toBe("Vigil/1.0 (link revival tool)");
  });

  it("returns null archiveUrl and timestamp when no snapshot exists", async () => {
    useWayback({ url: "https://gone.example", archived_snapshots: {} });
    const res = await call("https://gone.example");
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({
      url: "https://gone.example",
      archiveUrl: null,
      timestamp: null,
    });
  });

  it("caches successful responses", async () => {
    useWayback({ archived_snapshots: {} });
    await call("https://cached.example");
    await call("https://cached.example");
    expect(hits).toHaveLength(1);
  });

  it("returns 504 WAYBACK_TIMEOUT after 6 s and does not cache the failure", async () => {
    server.use(
      http.get(WAYBACK, async () => {
        await delay(7000);
        return HttpResponse.json({ archived_snapshots: {} });
      }),
    );
    const res = await call("https://slow.example");
    expect(res.status).toBe(504);
    expect(await res.json()).toEqual({
      error: "WAYBACK_TIMEOUT",
      message: "Archive could not be reached",
    });

    useWayback({ archived_snapshots: {} });
    const retry = await call("https://slow.example");
    expect(retry.status).toBe(200);
  }, 15000);

  it("returns 504 on network failure without leaking details", async () => {
    server.use(http.get(WAYBACK, () => HttpResponse.error()));
    const res = await call("https://down.example");
    expect(res.status).toBe(504);
    expect(await res.json()).toEqual({
      error: "WAYBACK_TIMEOUT",
      message: "Archive could not be reached",
    });
  });

  it("returns 400 when url is missing", async () => {
    const res = await GET(new Request("http://localhost/api/snapshot"));
    expect(res.status).toBe(400);
  });
});
