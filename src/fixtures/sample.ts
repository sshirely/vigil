import type { CheckLinksResult, SnapshotResult } from "../core/types";

export interface SampleFixture {
  markdown: string;
  cachedResults: CheckLinksResult[];
  cachedSnapshots: Record<string, SnapshotResult>;
}

const markdown = `# Lighthouse Keeper's Reading List

A small collection of notes for people who tend lamps.

- [Harbor almanac](https://example.com/harbor/almanac)
- [Tide tables](https://example.org/tides/tables)
- [Lamp oil recipes](https://example.com/lamps/oil-recipes)
- [Old signal codes](https://example.net/signals/old-codes)
- [Fog horn field guide](https://example.org/fog/horn-guide)
- [Keeper's logbook archive](https://example.com/logbook/archive)
`;

export const sampleFixture: SampleFixture = {
  markdown,
  cachedResults: [
    { url: "https://example.com/harbor/almanac", status: "Alive", httpStatus: 200 },
    { url: "https://example.org/tides/tables", status: "Alive", httpStatus: 200 },
    { url: "https://example.com/lamps/oil-recipes", status: "Dead", httpStatus: 404 },
    { url: "https://example.net/signals/old-codes", status: "Dead", httpStatus: 410 },
    { url: "https://example.org/fog/horn-guide", status: "Dead", error: "NXDOMAIN" },
    { url: "https://example.com/logbook/archive", status: "Alive", httpStatus: 200 },
  ],
  cachedSnapshots: {
    "https://example.com/lamps/oil-recipes": {
      url: "https://example.com/lamps/oil-recipes",
      archiveUrl:
        "https://web.archive.org/web/20190412083015/https://example.com/lamps/oil-recipes",
      timestamp: "20190412083015",
    },
    "https://example.net/signals/old-codes": {
      url: "https://example.net/signals/old-codes",
      archiveUrl:
        "https://web.archive.org/web/20170930121140/https://example.net/signals/old-codes",
      timestamp: "20170930121140",
    },
  },
};

export default sampleFixture;
