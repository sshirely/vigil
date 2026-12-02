import { describe, expect, it } from "vitest";
import {
  ARC_CENTER_Z,
  FRONT_RADIUS,
  MAX_CANDLES,
  ROW_CAPACITY,
  ROW_GAP,
  candlePosition,
  rowCount,
} from "../CandleTable";

describe("candlePosition", () => {
  it("keeps MAX_CANDLES at 60 (5 arc rows)", () => {
    expect(MAX_CANDLES).toBe(60);
    expect(rowCount(MAX_CANDLES)).toBe(5);
  });

  it("places every candle on its row's arc and sits on the table plane", () => {
    for (let i = 0; i < MAX_CANDLES; i++) {
      const [x, y, z] = candlePosition(i, MAX_CANDLES);
      const radius = FRONT_RADIUS + Math.floor(i / ROW_CAPACITY) * ROW_GAP;
      expect(y).toBe(0);
      expect(Math.hypot(x, z - ARC_CENTER_Z)).toBeCloseTo(radius, 6);
      expect(z).toBeLessThan(ARC_CENTER_Z);
    }
  });

  it("is symmetric about x=0 and curved (edges nearer the camera than the middle)", () => {
    const first = candlePosition(0, 12);
    const last = candlePosition(11, 12);
    expect(first[0]).toBeCloseTo(-last[0], 6);
    expect(first[2]).toBeGreaterThan(candlePosition(5, 12)[2]);
  });

  it("puts a single candle straight ahead and gives all candles distinct spots", () => {
    expect(candlePosition(0, 1)).toEqual([0, 0, ARC_CENTER_Z - FRONT_RADIUS]);
    const keys = new Set(
      Array.from({ length: MAX_CANDLES }, (_, i) => candlePosition(i, MAX_CANDLES).join(",")),
    );
    expect(keys.size).toBe(MAX_CANDLES);
  });
});
