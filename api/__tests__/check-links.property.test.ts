import { describe, it, expect } from "vitest";
import fc from "fast-check";
import { chunkUrls } from "../../src/core/batch";

describe("check-links batching", () => {
  // Feature: vigil, Property 5: Batch size invariant
  // **Validates: Requirements 3.1**
  it("every batch has at most 10 URLs and each URL lands in exactly one batch", () => {
    fc.assert(
      fc.property(fc.array(fc.webUrl(), { minLength: 1, maxLength: 100 }), (urls) => {
        const batches = chunkUrls(urls);
        expect(batches.every((b) => b.length >= 1 && b.length <= 10)).toBe(true);
        const flat = batches.flat();
        expect(flat.length).toBe(urls.length);
        expect(flat).toEqual(urls);
      }),
      { numRuns: 100 },
    );
  });
});
