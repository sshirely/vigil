import { describe, it, expect } from "vitest";
import { summarize, formatSummary } from "../SummaryBar";

describe("summarize", () => {
  it("counts Alive, Dead, Resurrected and ignores others", () => {
    const links = [
      { status: "Alive" },
      { status: "Alive" },
      { status: "Dead" },
      { status: "Resurrected" },
      { status: "Unknown" },
      { status: "Pending" },
    ] as const;
    const s = summarize([...links]);
    expect(s).toEqual({ lit: 2, snuffed: 1, relit: 1 });
    expect(formatSummary(s)).toBe("2 lit, 1 snuffed, 1 relit");
  });

  it("handles empty list", () => {
    expect(formatSummary(summarize([]))).toBe("0 lit, 0 snuffed, 0 relit");
  });
});
