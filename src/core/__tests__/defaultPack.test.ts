import { describe, it, expect } from "vitest";
import pack from "../../data/defaultPack.json";

// Validates: Requirements 6.2
describe("defaultPack.json", () => {
  it("has a non-empty title", () => {
    expect(typeof pack.title).toBe("string");
    expect(pack.title.trim().length).toBeGreaterThan(0);
  });

  it("has exactly 40 questions with unique ids", () => {
    expect(pack.questions).toHaveLength(40);
    const ids = pack.questions.map((q) => q.id);
    expect(new Set(ids).size).toBe(40);
  });

  it("has well-formed questions", () => {
    for (const q of pack.questions) {
      expect(typeof q.id).toBe("string");
      expect(q.id.length).toBeGreaterThan(0);
      expect(typeof q.text).toBe("string");
      expect(q.text.trim().length).toBeGreaterThan(0);
      expect(q.options).toHaveLength(4);
      for (const o of q.options) {
        expect(typeof o).toBe("string");
        expect(o.trim().length).toBeGreaterThan(0);
      }
      expect(Number.isInteger(q.correctIndex)).toBe(true);
      expect(q.correctIndex).toBeGreaterThanOrEqual(0);
      expect(q.correctIndex).toBeLessThanOrEqual(3);
    }
  });
});
