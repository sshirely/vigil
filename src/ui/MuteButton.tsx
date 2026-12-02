import { useCallback, useEffect, useSyncExternalStore } from "react";
import { toggleMute } from "../core/audioMap";
import { CONFIG } from "../core/config";

/** Minimal store surface the button needs (satisfied by GameStore). */
export interface MuteStore {
  getState(): { muted: boolean };
  subscribe(listener: () => void): () => void;
  setMuted(muted: boolean): void;
}

/** Minimal engine surface (satisfied by AudioEngine). */
export interface MuteEngine {
  setMute(muted: boolean): void;
}

/** True when a key event originates from a text-entry element. */
export function isTypingTarget(target: unknown): boolean {
  const t = target as { tagName?: string; isContentEditable?: boolean } | null;
  if (!t || typeof t.tagName !== "string") return false;
  const tag = t.tagName.toUpperCase();
  return tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT" || t.isContentEditable === true;
}

/**
 * Flip mute in the store and, if the engine exists, on the engine.
 * With no engine the store flag is enough: the engine applies it when created.
 */
export function applyMuteToggle(store: MuteStore, getEngine?: () => MuteEngine | null | undefined): boolean {
  const next = toggleMute(CONFIG.VOLUME_CAP, store.getState().muted).muted;
  store.setMuted(next);
  getEngine?.()?.setMute(next);
  return next;
}

export interface MuteButtonProps {
  store: MuteStore;
  /** Returns the engine if it has been created; may return null before Enter. */
  getEngine?: () => MuteEngine | null | undefined;
  /** Where to listen for the M key. Defaults to window. */
  keyTarget?: Pick<Window, "addEventListener" | "removeEventListener"> | null;
}

export function MuteButton({ store, getEngine, keyTarget }: MuteButtonProps) {
  const muted = useSyncExternalStore(
    store.subscribe,
    () => store.getState().muted,
    () => store.getState().muted,
  );

  const toggle = useCallback(() => {
    applyMuteToggle(store, getEngine);
  }, [store, getEngine]);

  useEffect(() => {
    const target = keyTarget === undefined ? (typeof window === "undefined" ? null : window) : keyTarget;
    if (!target) return;
    const onKey = (e: Event) => {
      const ev = e as KeyboardEvent;
      if (ev.key !== "m" && ev.key !== "M") return;
      if (ev.ctrlKey || ev.metaKey || ev.altKey || ev.repeat) return;
      if (isTypingTarget(ev.target)) return;
      toggle();
    };
    target.addEventListener("keydown", onKey);
    return () => target.removeEventListener("keydown", onKey);
  }, [keyTarget, toggle]);

  return (
    <button
      type="button"
      aria-pressed={muted}
      aria-label="Mute sound"
      title="Mute (M)"
      onClick={toggle}
      className="fixed right-3 top-3 z-50 flex min-h-[44px] min-w-[44px] items-center justify-center rounded border border-amber-200 bg-ink px-3 font-display text-amber-200 hover:bg-amber-200/10 focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-200"
    >
      {muted ? "Sound off" : "Sound on"}
    </button>
  );
}

export default MuteButton;
