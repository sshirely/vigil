import { describe, it, expect } from "vitest";
import fc from "fast-check";
import { normalizeUrl, extractLinksFromMarkdown } from "../extractor";

describe("extractor properties", () => {
  // Feature: vigil, Property 1: URL round-trip parsing
  // **Validates: Requirements 2.1, 2.2**
  it("normalizeUrl is idempotent for http/https URLs", () => {
    fc.assert(
      fc.property(
        fc.webUrl().filter((u) => /^https?:\/\//i.test(u)),
        (url) => {
          const first = normalizeUrl(url);
          if (first === null) return true; // not accepted as valid; skip
          expect(normalizeUrl(first)).toBe(first);
          return true;
        },
      ),
      { numRuns: 100 },
    );
  });

  // Feature: vigil, Property 2: Extraction count cap
  // **Validates: Requirements 2.5**
  it("caps links at 60 and counts the rest as discarded", () => {
    fc.assert(
      fc.property(fc.integer({ min: 61, max: 150 }), (n) => {
        const md = Array.from({ length: n }, (_, i) => `[l${i}](http://example.com/p${i})`).join("\n\n");
        const result = extractLinksFromMarkdown(md);
        expect(result.links.length).toBe(60);
        expect(result.discardedCount).toBe(n - 60);
        return true;
      }),
      { numRuns: 100 },
    );
  });

  // Feature: vigil, Property 3: Scheme exclusion
  // **Validates: Requirements 2.7**
  it("never emits mailto, tel, javascript, data or fragment links", () => {
    const seg = fc.stringMatching(/^[a-z0-9]{1,8}$/);
    const valid = fc
      .tuple(fc.constantFrom("http", "https"), seg, seg)
      .map(([s, h, p]) => `${s}://${h}.example.com/${p}`);
    const excluded = fc
      .tuple(fc.constantFrom("mailto:", "tel:", "javascript:", "data:", "#"), seg)
      .map(([s, v]) => `${s}${v}`);
    const entry = fc.oneof(
      valid.map((u) => ({ u, ok: true })),
      excluded.map((u) => ({ u, ok: false })),
    );

    fc.assert(
      fc.property(fc.array(entry, { minLength: 1, maxLength: 30 }), (entries) => {
        const md = entries.map((e, i) => `[l${i}](${e.u})`).join("\n\n");
        const result = extractLinksFromMarkdown(md);
        const expected = new Set(entries.filter((e) => e.ok).map((e) => new URL(e.u).href));
        for (const l of result.links) {
          expect(l.url).toMatch(/^https?:\/\//);
          expect(l.originalUrl).not.toMatch(/^(mailto:|tel:|javascript:|data:|#)/i);
        }
        expect(new Set(result.links.map((l) => l.url))).toEqual(expected);
        return true;
      }),
      { numRuns: 100 },
    );
  });
});

