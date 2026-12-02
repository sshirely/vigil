import { describe, it, expect, vi } from "vitest";
import { applyMuteToggle, isTypingTarget } from "../MuteButton";

function fakeStore() {
  let muted = false;
  return {
    getState: () => ({ muted }),
    subscribe: () => () => {},
    setMuted: (m: boolean) => {
      muted = m;
    },
  };
}

describe("applyMuteToggle", () => {
  it("mutes then restores, driving the engine when present", () => {
    const store = fakeStore();
    const engine = { setMute: vi.fn() };
    expect(applyMuteToggle(store, () => engine)).toBe(true);
    expect(engine.setMute).toHaveBeenLastCalledWith(true);
    expect(applyMuteToggle(store, () => engine)).toBe(false);
    expect(engine.setMute).toHaveBeenLastCalledWith(false);
    expect(store.getState().muted).toBe(false);
  });

  it("tracks state in the store when no engine exists yet", () => {
    const store = fakeStore();
    expect(applyMuteToggle(store, () => null)).toBe(true);
    expect(store.getState().muted).toBe(true);
    expect(applyMuteToggle(store)).toBe(false);
  });
});

describe("isTypingTarget", () => {
  it("detects text-entry elements only", () => {
    expect(isTypingTarget({ tagName: "INPUT" })).toBe(true);
    expect(isTypingTarget({ tagName: "textarea" })).toBe(true);
    expect(isTypingTarget({ tagName: "DIV", isContentEditable: true })).toBe(true);
    expect(isTypingTarget({ tagName: "BUTTON" })).toBe(false);
    expect(isTypingTarget(null)).toBe(false);
  });
});
