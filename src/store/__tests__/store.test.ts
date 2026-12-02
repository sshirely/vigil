import { afterEach, describe, expect, it, vi } from "vitest";
import { createVigilStore, EMPTY_MESSAGE, NO_LINKS_MESSAGE } from "../store";

const noDelay = () => Promise.resolve();
const make = () => createVigilStore({ delay: noDelay });

function ndjson(lines: object[]): Response {
  return new Response(lines.map((l) => JSON.stringify(l)).join("\n") + "\n");
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("store", () => {
  it("starts with the empty-state message", () => {
    expect(make().getState().keeper.message).toBe(EMPTY_MESSAGE);
  });

  it("loads the sample without network and resolves statuses", () => {
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    const s = make();
    s.getState().loadSample();
    const st = s.getState();
    expect(fetchMock).not.toHaveBeenCalled();
    expect(st.links).toHaveLength(6);
    expect(st.links.filter((l) => l.status === "Dead")).toHaveLength(3);
    expect(st.phase).toBe("done");
    expect(st.listViewVisible).toBe(true);
  });

  it("revives from cached snapshots in sample mode, and reports no archive", async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    const s = make();
    s.getState().loadSample();
    await s.getState().relightAll();
    const st = s.getState();
    expect(fetchMock).not.toHaveBeenCalled();
    expect(st.links.filter((l) => l.status === "Resurrected")).toHaveLength(2);
    expect(st.links.filter((l) => l.status === "Dead")).toHaveLength(1);
    expect(st.keeper.message).toContain("2 resurrected");
    expect(st.keeper.message).toContain("1 with no archive");
  });

  it("scans markdown and applies streamed results", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () =>
        ndjson([
          { url: "https://a.example/", status: "Alive", httpStatus: 200 },
          { url: "https://b.example/", status: "Dead", httpStatus: 404 },
        ]),
      ),
    );
    const s = make();
    s.getState().setInputText("[a](https://a.example/) [b](https://b.example/)");
    await s.getState().submitInput();
    const st = s.getState();
    expect(st.phase).toBe("done");
    expect(st.links.map((l) => l.status)).toEqual(["Alive", "Dead"]);
    expect(st.batchesDone).toBe(1);
  });

  it("reports no links found", async () => {
    const s = make();
    s.getState().setInputText("just words");
    await s.getState().submitInput();
    expect(s.getState().keeper.message).toBe(NO_LINKS_MESSAGE);
  });

  it("shows a fallback with retry on FETCH_FAILED", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => new Response(JSON.stringify({ error: "FETCH_FAILED" }), { status: 502 })),
    );
    const s = make();
    s.getState().setInputText("https://example.com/page");
    await s.getState().submitInput();
    const k = s.getState().keeper;
    expect(k.message).toContain("Paste the Markdown");
    expect(k.retryAction).toBeTypeOf("function");
  });

  it("revives a dead link via /api/snapshot, and returns to Dead with a retry on error", async () => {
    const s = make();
    s.getState().setScanLinks([{ id: "1", url: "https://x.example/", originalUrl: "x", status: "Dead" }]);
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => new Response("{}", { status: 504 })),
    );
    await s.getState().reviveLink("https://x.example/");
    expect(s.getState().links[0].status).toBe("Dead");
    expect(s.getState().keeper.retryAction).toBeTypeOf("function");

    vi.stubGlobal(
      "fetch",
      vi.fn(async () =>
        new Response(
          JSON.stringify({ url: "https://x.example/", archiveUrl: "https://web.archive.org/web/1/x", timestamp: "1" }),
        ),
      ),
    );
    await s.getState().reviveLink("https://x.example/");
    expect(s.getState().links[0].status).toBe("Resurrected");
    expect(s.getState().links[0].archiveUrl).toContain("web.archive.org");
  });
});
