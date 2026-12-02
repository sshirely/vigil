import { describe, it } from "vitest";
import * as fc from "fast-check";
import { classifyResponse } from "../classifier";

describe("classifier properties", () => {
  // Feature: vigil, Property 4: Unknown never reclassified as Dead
  // **Validates: Requirements 3.9**
  it("Property 4: Unknown never reclassified as Dead", () => {
    fc.assert(
      fc.property(
        fc.constantFrom(null, 429, 500, 502, 503, 504, 403, 408),
        fc.constantFrom("TIMEOUT" as const, "REDIRECT_LIMIT" as const),
        (code, err) => {
          // Status-code-only inputs (no error) and error-only inputs
          return (
            classifyResponse(code, null) !== "Dead" &&
            classifyResponse(null, err) !== "Dead" &&
            classifyResponse(code, err) !== "Dead"
          );
        },
      ),
      { numRuns: 100 },
    );
  });
});

describe("classifier totality", () => {
  const errors = fc.constantFrom(
    null,
    "NXDOMAIN" as const,
    "TCP_REFUSED" as const,
    "TIMEOUT" as const,
    "SSRF_BLOCKED" as const,
    "REDIRECT_LIMIT" as const,
  );
  const allowed = ["Alive", "Dead", "Unknown"];

  // Feature: vigil, Property 10: Status classification is total
  // **Validates: Requirements 3.4, 3.5, 3.6, 3.7, 3.8, 3.9**
  it("Property 10: returns Alive/Dead/Unknown and is stable (numeric status code)", () => {
    fc.assert(
      fc.property(fc.integer({ min: 100, max: 599 }), errors, (code, err) => {
        const a = classifyResponse(code, err);
        const b = classifyResponse(code, err);
        return allowed.includes(a) && a === b;
      }),
      { numRuns: 200 },
    );
  });

  // Feature: vigil, Property 10: Status classification is total
  // **Validates: Requirements 3.4, 3.5, 3.6, 3.7, 3.8, 3.9**
  it("Property 10: returns Alive/Dead/Unknown and is stable (null status code)", () => {
    fc.assert(
      fc.property(errors, (err) => {
        const a = classifyResponse(null, err);
        const b = classifyResponse(null, err);
        return allowed.includes(a) && a === b;
      }),
      { numRuns: 100 },
    );
  });
});
