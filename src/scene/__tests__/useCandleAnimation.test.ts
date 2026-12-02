import { describe, expect, it } from "vitest";
import {
  EXTINGUISH_MS,
  RELIGHT_MS,
  prefersReducedMotion,
  stepToward,
  transitionMsFor,
} from "../useCandleAnimation";

describe("stepToward", () => {
  it("moves linearly toward the target", () => {
    expect(stepToward(1, 0, 750, 1500)).toBeCloseTo(0.5);
    expect(stepToward(0, 1, 400, 800)).toBeCloseTo(0.5);
  });
  it("does not overshoot", () => {
    expect(stepToward(0.9, 1, 5000, 800)).toBe(1);
    expect(stepToward(0.1, 0, 5000, 1500)).toBe(0);
  });
  it("stays put at target and handles zero duration", () => {
    expect(stepToward(0.5, 0.5, 16, 800)).toBe(0.5);
    expect(stepToward(0, 1, 16, 0)).toBe(1);
  });
});

describe("transitionMsFor", () => {
  it("uses 1500ms for Dead and 800ms otherwise", () => {
    expect(transitionMsFor("Dead")).toBe(EXTINGUISH_MS);
    expect(EXTINGUISH_MS).toBe(1500);
    expect(transitionMsFor("Resurrected")).toBe(RELIGHT_MS);
    expect(RELIGHT_MS).toBe(800);
  });
});

describe("prefersReducedMotion", () => {
  it("returns false when matchMedia is unavailable", () => {
    expect(prefersReducedMotion()).toBe(false);
  });
});
