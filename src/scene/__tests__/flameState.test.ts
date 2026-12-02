import { describe, expect, it } from "vitest";
import { flameTarget } from "../flameState";

describe("flameTarget", () => {
  it("matches the design table", () => {
    expect(flameTarget("Pending")).toMatchObject({ color: "#f2a93b", emissiveIntensity: 0.3, opacity: 0.6 });
    expect(flameTarget("Checking")).toEqual(flameTarget("Pending"));
    expect(flameTarget("Alive")).toMatchObject({ color: "#f2a93b", emissiveIntensity: 1, opacity: 1 });
    expect(flameTarget("Unknown")).toMatchObject({ emissiveIntensity: 0.5, opacity: 0.8 });
    expect(flameTarget("Dead")).toMatchObject({ emissiveIntensity: 0, opacity: 0, visible: false });
    expect(flameTarget("Reviving")).toMatchObject({
      color: "#7fd6ff",
      emissiveIntensity: 0.3,
      opacity: 0.7,
      pulsing: true,
    });
    expect(flameTarget("Resurrected")).toMatchObject({
      color: "#7fd6ff",
      emissiveIntensity: 1,
      opacity: 1,
      pulsing: false,
    });
  });

  it("sets halo and smoke opacity per status", () => {
    expect(flameTarget("Pending")).toMatchObject({ haloOpacity: 0.08, smokeOpacity: 0 });
    expect(flameTarget("Checking")).toMatchObject({ haloOpacity: 0.08, smokeOpacity: 0 });
    expect(flameTarget("Alive")).toMatchObject({ haloOpacity: 0.35, smokeOpacity: 0 });
    expect(flameTarget("Unknown")).toMatchObject({ haloOpacity: 0.18, smokeOpacity: 0 });
    expect(flameTarget("Dead")).toMatchObject({ haloOpacity: 0, smokeOpacity: 0.25 });
    expect(flameTarget("Reviving")).toMatchObject({ haloOpacity: 0.2, smokeOpacity: 0 });
    expect(flameTarget("Resurrected")).toMatchObject({ haloOpacity: 0.35, smokeOpacity: 0 });
  });

  it("halo is never brighter than a healthier status and unlit only when Dead", () => {
    expect(flameTarget("Unknown").haloOpacity).toBeLessThan(flameTarget("Alive").haloOpacity);
    expect(flameTarget("Pending").haloOpacity).toBeLessThan(flameTarget("Unknown").haloOpacity);
  });
});
