import { create } from "zustand";
import { chunkUrls } from "../core/batch";
import { extractLinksFromHtml, extractLinksFromMarkdown } from "../core/extractor";
import type { CheckLinksResult, LinkRecord, SnapshotResult } from "../core/types";
import { sampleFixture } from "../fixtures/sample";
import type { ScanState } from "./types";

export const EMPTY_MESSAGE = "Paste a page or some Markdown. I'll count the candles.";
export const NO_LINKS_MESSAGE = "I found no links in there. Try a different page?";
export const REVIVAL_INTERVAL_MS = 1000;

export type LinkUpdate = Partial<Omit<LinkRecord, "id" | "url">>;

export interface VigilStore extends ScanState {
  lastRevivalAt: number;
  sampleMode: boolean;
  webglAvailable: boolean;
  setInputText: (text: string) => void;
  submitInput: () => Promise<void>;
  loadSample: () => void;
  setScanLinks: (links: LinkRecord[], discardedCount?: number) => void;
  updateLinkStatus: (url: string, update: LinkUpdate) => void;
  reviveLink: (url: string) => Promise<void>;
  relightAll: () => Promise<void>;
  toggleListView: () => void;
  setWebglUnavailable: () => void;
  openExportModal: () => void;
  closeExportModal: () => void;
}

export interface StoreDeps {
  delay: (ms: number) => Promise<void>;
  now: () => number;
}

const defaultDeps: StoreDeps = {
  delay: (ms) => new Promise((r) => setTimeout(r, ms)),
  now: () => Date.now(),
};

type ReviveOutcome = "resurrected" | "none" | "error";

const URL_INPUT_RE = /^https?:\/\/\S+$/i;
export function isUrlInput(text: string): boolean {
  return URL_INPUT_RE.test(text.trim());
}

export const WEBGL_MESSAGE = "Your browser can't light candles in 3D. Here's the list instead.";

const initialState = (): ScanState & {
  lastRevivalAt: number;
  sampleMode: boolean;
  webglAvailable: boolean;
} => ({
  webglAvailable: true,
  phase: "idle",
  inputText: "",
  inputUrl: null,
  links: [],
  discardedCount: 0,
  batchesTotal: 0,
  batchesDone: 0,
  relightProgress: null,
  keeper: { message: EMPTY_MESSAGE },
  listViewVisible: true,
  exportModalOpen: false,
  lastRevivalAt: 0,
  sampleMode: false,
});

export function createVigilStore(overrides: Partial<StoreDeps> = {}) {
  const deps: StoreDeps = { ...defaultDeps, ...overrides };

  return create<VigilStore>((set, get) => {
    const keeper = (message: string, retryAction?: () => void) =>
      set({ keeper: retryAction ? { message, retryAction } : { message } });

    const applyResult = (r: CheckLinksResult) => {
      get().updateLinkStatus(r.url, {
        status: r.status,
        httpStatus: r.httpStatus,
        error: r.error,
      });
    };

    const readStream = async (res: Response, onResult: (r: CheckLinksResult) => void) => {
      const handle = (line: string) => {
        const t = line.trim();
        if (!t) return;
        try {
          onResult(JSON.parse(t) as CheckLinksResult);
        } catch {
          /* ignore malformed line */
        }
      };
      if (!res.body) {
        (await res.text()).split("\n").forEach(handle);
        return;
      }
      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let buf = "";
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        buf += decoder.decode(value, { stream: true });
        const lines = buf.split("\n");
        buf = lines.pop() ?? "";
        lines.forEach(handle);
      }
      buf += decoder.decode();
      handle(buf);
    };

    const checkBatches = async (links: LinkRecord[]) => {
      const batches = chunkUrls(links.map((l) => l.url));
      set({ phase: "checking", batchesTotal: batches.length, batchesDone: 0 });
      keeper(`Lighting ${links.length} candles. Hold still.`);
      for (let i = 0; i < batches.length; i++) {
        const urls = batches[i];
        urls.forEach((u) => get().updateLinkStatus(u, { status: "Checking" }));
        const seen = new Set<string>();
        try {
          const res = await fetch("/api/check-links", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ urls }),
          });
          if (!res.ok) throw new Error("check failed");
          await readStream(res, (r) => {
            seen.add(r.url);
            applyResult(r);
          });
        } catch {
          /* fall through: unresolved links become Unknown */
        }
        urls
          .filter((u) => !seen.has(u))
          .forEach((u) => get().updateLinkStatus(u, { status: "Unknown" }));
        set({ batchesDone: i + 1 });
        keeper(`Batch ${i + 1} of ${batches.length} checked. Still watching.`);
      }
      const all = get().links;
      const dead = all.filter((l) => l.status === "Dead").length;
      set({ phase: "done", listViewVisible: true });
      keeper(
        dead > 0
          ? `Done. ${all.length} links, ${dead} gone dark. Revive them one by one, or relight them all.`
          : `Done. ${all.length} links, and every candle is burning. Export the report?`,
      );
    };

    const fetchSnapshot = async (url: string): Promise<SnapshotResult> => {
      const res = await fetch(`/api/snapshot?url=${encodeURIComponent(url)}`);
      if (!res.ok) throw new Error("snapshot failed");
      return (await res.json()) as SnapshotResult;
    };

    const doRevive = async (url: string, announce: boolean): Promise<ReviveOutcome> => {
      const link = get().links.find((l) => l.url === url);
      if (!link || (link.status !== "Dead" && link.status !== "Reviving")) return "error";

      if (!get().sampleMode) {
        const wait = get().lastRevivalAt + REVIVAL_INTERVAL_MS - deps.now();
        if (get().lastRevivalAt > 0 && wait > 0) await deps.delay(wait);
      }
      get().updateLinkStatus(url, { status: "Reviving" });
      set({ lastRevivalAt: deps.now() });

      let snap: SnapshotResult | null = null;
      try {
        snap = get().sampleMode
          ? (sampleFixture.cachedSnapshots[url] ?? { url, archiveUrl: null, timestamp: null })
          : await fetchSnapshot(url);
      } catch {
        get().updateLinkStatus(url, { status: "Dead" });
        if (announce) {
          keeper("The archive didn't respond. Try again?", () => void get().reviveLink(url));
        }
        return "error";
      }

      if (snap.archiveUrl) {
        get().updateLinkStatus(url, {
          status: "Resurrected",
          archiveUrl: snap.archiveUrl,
          archiveTimestamp: snap.timestamp ?? undefined,
          revivedAt: deps.now(),
        });
        if (announce) keeper("It lives again. The archive remembered. Export the report?");
        return "resurrected";
      }
      get().updateLinkStatus(url, { status: "Dead" });
      if (announce) keeper("No archive remembers that one. Try another candle?");
      return "none";
    };

    return {
      ...initialState(),

      setInputText: (text) => set({ inputText: text }),

      submitInput: async () => {
        const text = get().inputText.trim();
        if (!text) {
          keeper(EMPTY_MESSAGE);
          return;
        }
        if (/^(?!https?:)([a-z][a-z0-9+.-]*:\/\/|(javascript|data|vbscript|file|mailto):)\S*$/i.test(text)) {
          keeper("That scheme isn't one I know. Try http or https.");
          return;
        }
        const isUrl = isUrlInput(text);
        set({
          links: [],
          discardedCount: 0,
          batchesTotal: 0,
          batchesDone: 0,
          relightProgress: null,
          sampleMode: false,
          inputUrl: isUrl ? text : null,
          phase: isUrl ? "fetching_page" : "extracting",
          listViewVisible: true,
        });
        keeper("Scan started. Climbing the stairs.");

        let extraction;
        if (isUrl) {
          try {
            const res = await fetch("/api/extract", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ url: text }),
            });
            if (!res.ok) {
              let code = "";
              try {
                code = ((await res.json()) as { error?: string }).error ?? "";
              } catch {
                /* ignore */
              }
              set({ phase: "idle" });
              if (code === "INVALID_URL") {
                keeper("That scheme isn't one I know. Try http or https.");
              } else if (code === "SSRF_BLOCKED") {
                keeper("I can't follow that path. It leads somewhere I shouldn't go.");
              } else {
                keeper(
                  "The page didn't answer. Paste the Markdown directly and I'll work with that.",
                  () => void get().submitInput(),
                );
              }
              return;
            }
            const { html } = (await res.json()) as { html: string };
            set({ phase: "extracting" });
            extraction = extractLinksFromHtml(html, text);
          } catch {
            set({ phase: "idle" });
            keeper(
              "The page didn't answer. Paste the Markdown directly and I'll work with that.",
              () => void get().submitInput(),
            );
            return;
          }
        } else {
          extraction = extractLinksFromMarkdown(text);
        }

        if (extraction.links.length === 0) {
          set({ phase: "idle", links: [], discardedCount: extraction.discardedCount });
          keeper(NO_LINKS_MESSAGE);
          return;
        }
        get().setScanLinks(extraction.links, extraction.discardedCount);
        await checkBatches(extraction.links);
      },

      loadSample: () => {
        const extraction = extractLinksFromMarkdown(sampleFixture.markdown);
        set({
          inputText: sampleFixture.markdown,
          inputUrl: null,
          sampleMode: true,
          relightProgress: null,
          batchesTotal: 1,
          batchesDone: 1,
          phase: "extracting",
        });
        get().setScanLinks(extraction.links, extraction.discardedCount);
        sampleFixture.cachedResults.forEach(applyResult);
        const dead = get().links.filter((l) => l.status === "Dead").length;
        set({ phase: "done", listViewVisible: true });
        keeper(`Sample loaded. ${get().links.length} links, ${dead} gone dark. Try reviving one.`);
      },

      setScanLinks: (links, discardedCount = 0) => set({ links, discardedCount }),

      updateLinkStatus: (url, update) =>
        set((s) => ({
          links: s.links.map((l) => (l.url === url ? { ...l, ...update } : l)),
        })),

      reviveLink: async (url) => {
        await doRevive(url, true);
      },

      relightAll: async () => {
        const targets = get().links.filter((l) => l.status === "Dead").map((l) => l.url);
        if (targets.length === 0) return;
        const total = targets.length;
        let resurrected = 0;
        let none = 0;
        let failed = 0;
        set({ relightProgress: { done: 0, total } });
        for (let i = 0; i < total; i++) {
          if (i > 0) await deps.delay(REVIVAL_INTERVAL_MS);
          const outcome = await doRevive(targets[i], false);
          if (outcome === "resurrected") resurrected++;
          else if (outcome === "none") none++;
          else failed++;
          set({ relightProgress: { done: i + 1, total } });
          keeper(`${i + 1} of ${total} links processed.`);
        }
        set({ relightProgress: null });
        keeper(
          `Relit ${total}: ${resurrected} resurrected, ${none} with no archive, ${failed} failed on the network. Export the report?`,
        );
      },

      toggleListView: () =>
        set((s) => (s.webglAvailable ? { listViewVisible: !s.listViewVisible } : {})),
      setWebglUnavailable: () => {
        set({ webglAvailable: false, listViewVisible: true });
        keeper(WEBGL_MESSAGE);
      },
      openExportModal: () => set({ exportModalOpen: true }),
      closeExportModal: () => set({ exportModalOpen: false }),
    };
  });
}

export const useVigilStore = createVigilStore();
