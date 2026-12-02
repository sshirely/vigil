import { describe, it, expect } from "vitest";
import fc from "fast-check";
import { generateFixedMarkdown } from "../exporter";
import { extractLinksFromMarkdown } from "../extractor";
import type { LinkRecord } from "../types";

describe("exporter properties", () => {
  // Feature: vigil, Property 9: Alive links unchanged in export
  // **Validates: Requirements 9.7**
  it("leaves every Alive link URL unchanged in the fixed Markdown", () => {
    fc.assert(
      fc.property(
        fc.uniqueArray(fc.integer({ min: 0, max: 100000 }), { minLength: 1, maxLength: 60 }),
        fc.array(fc.constantFrom("host-a.com", "example.org", "sub.site.io"), {
          minLength: 60,
          maxLength: 60,
        }),
        (ids, hosts) => {
          const urls = ids.map((n, i) => `https://${hosts[i]}/page-${n}`);
          const md = urls.map((u, i) => `[link ${i}](${u})`).join("\n\n");

          const links: LinkRecord[] = urls.map((u, i) => ({
            id: `id-${i}`,
            url: u,
            originalUrl: u,
            status: "Alive",
            // An archive URL must be ignored for Alive links.
            archiveUrl: `https://web.archive.org/web/20200101000000/${u}`,
          }));

          const fixed = generateFixedMarkdown(md, links);
          const after = extractLinksFromMarkdown(fixed).links.map((l) => l.url);
          const before = extractLinksFromMarkdown(md).links.map((l) => l.url);

          expect(fixed).toBe(md);
          expect(after).toEqual(before);
          for (const u of urls) expect(after).toContain(new URL(u).href);
        },
      ),
      { numRuns: 100 },
    );
  });
});

describe("exporter round-trip properties", () => {
  // Feature: vigil, Property 8: Export round-trip archive URL substitution
  // **Validates: Requirements 9.6, 9.7**
  it("replaces every Resurrected link with a web.archive.org URL after re-extraction", () => {
    const ts = fc
      .date({ min: new Date("2000-01-01T00:00:00Z"), max: new Date("2030-01-01T00:00:00Z"), noInvalidDate: true })
      .map((d) => d.toISOString().replace(/\D/g, "").slice(0, 14));

    fc.assert(
      fc.property(
        fc.uniqueArray(fc.integer({ min: 0, max: 100000 }), { minLength: 1, maxLength: 60 }),
        fc.array(fc.constantFrom("host-a.com", "example.org", "sub.site.io"), {
          minLength: 60,
          maxLength: 60,
        }),
        fc.array(ts, { minLength: 60, maxLength: 60 }),
        fc.array(fc.constantFrom("http", "https"), { minLength: 60, maxLength: 60 }),
        (ids, hosts, stamps, schemes) => {
          const urls = ids.map((n, i) => `${schemes[i]}://${hosts[i]}/page-${n}`);
          const md = urls.map((u, i) => `[link ${i}](${u})`).join("\n\n");

          const links: LinkRecord[] = urls.map((u, i) => ({
            id: `id-${i}`,
            url: new URL(u).href,
            originalUrl: u,
            status: "Resurrected",
            archiveUrl: `https://web.archive.org/web/${stamps[i]}/${u}`,
            archiveTimestamp: stamps[i],
          }));

          const fixed = generateFixedMarkdown(md, links);
          const after = extractLinksFromMarkdown(fixed).links.map((l) => l.url);

          expect(after).toHaveLength(urls.length);
          for (const u of after) {
            expect(u).toMatch(/^https:\/\/web\.archive\.org\/web\/\d{14}\/https?:\/\//);
          }
        },
      ),
      { numRuns: 100 },
    );
  });
});
