import type { LinkStatus } from "../core/types";

export const AMBER = "#f2a93b";
export const GHOST_BLUE = "#7fd6ff";
export const SMOKE_GREY = "#9a9a9a";

export interface FlameTarget {
  color: string;
  emissiveIntensity: number;
  opacity: number;
  /** False when the flame is fully extinguished (Dead, settled). */
  visible: boolean;
  /** True when emissiveIntensity should pulse around its value (Reviving). */
  pulsing: boolean;
  /** Opacity of the additive glow halo around the flame (0 when unlit). Shares the flame colour. */
  haloOpacity: number;
  /** Opacity of the grey smoke wisp; non-zero only for Dead (shown once the flame has settled out). */
  smokeOpacity: number;
}

/** Settled flame target per link status (design: Flame States). */
export function flameTarget(status: LinkStatus): FlameTarget {
  switch (status) {
    case "Pending":
    case "Checking":
      return { color: AMBER, emissiveIntensity: 0.3, opacity: 0.6, visible: true, pulsing: false, haloOpacity: 0.08, smokeOpacity: 0 };
    case "Alive":
      return { color: AMBER, emissiveIntensity: 1.0, opacity: 1.0, visible: true, pulsing: false, haloOpacity: 0.35, smokeOpacity: 0 };
    case "Unknown":
      return { color: AMBER, emissiveIntensity: 0.5, opacity: 0.8, visible: true, pulsing: false, haloOpacity: 0.18, smokeOpacity: 0 };
    case "Dead":
      return { color: AMBER, emissiveIntensity: 0, opacity: 0, visible: false, pulsing: false, haloOpacity: 0, smokeOpacity: 0.25 };
    case "Reviving":
      return { color: GHOST_BLUE, emissiveIntensity: 0.3, opacity: 0.7, visible: true, pulsing: true, haloOpacity: 0.2, smokeOpacity: 0 };
    case "Resurrected":
      return { color: GHOST_BLUE, emissiveIntensity: 1.0, opacity: 1.0, visible: true, pulsing: false, haloOpacity: 0.35, smokeOpacity: 0 };
  }
}
