import { describe, it, expect, beforeAll, afterAll, afterEach } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { http, HttpResponse } from "msw";
import { setupServer } from "msw/node";
import { POST } from "../check-links";

const server = setupServer();
beforeAll(() => server.listen({ onUnhandledRequest: "error" }));
afterEach(() => server.resetHandlers());
afterAll(() => server.close());

/** Same call the Gravekeeper agent makes: POST { urls: [url] }, parse NDJSON. */
async function gravekeeper(url: string) {
  const res = await POST(
    new Request("http://localhost/api/check-links", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ urls: [url] }),
    }),
  );
  const lines = (await res.text()).split("\n").filter(Boolean).map((l) => JSON.parse(l));
  return lines.find((l) => l.url === url);
}

describe("Gravekeeper agent definition", () => {
  const agent = JSON.parse(
    readFileSync(resolve(__dirname, "../../.kiro/agents/gravekeeper.json"), "utf8"),
  );

  it("has required name, description and check-links invocation", () => {
    expect(agent.name).toBe("Gravekeeper");
    expect(agent.description).toBe("Check whether a URL is alive, dead, or unknown");
    expect(agent.prompt).toContain("/api/check-links");
    expect(agent.prompt).toContain("VIGIL_BASE_URL");
    expect(agent.prompt).toContain('"url": string');
  });
});

describe("Gravekeeper single-URL check", () => {
  it("returns Alive for a known-alive URL and Dead for a known-dead URL", async () => {
    server.use(
      http.all("http://alive.test/", () => new HttpResponse(null, { status: 200 })),
      http.all("http://dead.test/", () => new HttpResponse(null, { status: 404 })),
    );
    expect((await gravekeeper("http://alive.test/"))?.status).toBe("Alive");
    expect((await gravekeeper("http://dead.test/"))?.status).toBe("Dead");
  });
});
