import { useEffect, useLayoutEffect, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import type { Mesh, MeshBasicMaterial, MeshStandardMaterial } from "three";
import type { LinkStatus } from "../core/types";
import { flameTarget } from "./flameState";

/** Duration of a full-scale (0 -> 1) change when a candle is extinguished. */
export const EXTINGUISH_MS = 1500;
/** Duration of a full-scale (0 -> 1) change for every other transition (relight). */
export const RELIGHT_MS = 800;

const PULSE_AMPLITUDE = 0.15;
const PULSE_PERIOD_S = 1.2;
const EPSILON = 0.001;
/** Resting height of the smoke wisp above the candle origin (local units). */
export const SMOKE_BASE_Y = 0.85;
/** Smoke wisp upward drift: height (local units) and loop period (s). */
export const SMOKE_DRIFT_HEIGHT = 0.35;
export const SMOKE_DRIFT_PERIOD_S = 4;

/**
 * Moves `current` linearly toward `target`. A change of 1.0 takes
 * `transitionMs`; the result never overshoots the target.
 */
export function stepToward(
  current: number,
  target: number,
  deltaMs: number,
  transitionMs: number,
): number {
  if (transitionMs <= 0 || deltaMs < 0) return target;
  const maxStep = deltaMs / transitionMs;
  const diff = target - current;
  if (Math.abs(diff) <= maxStep) return target;
  return current + Math.sign(diff) * maxStep;
}

/** Transition duration for a status: Dead extinguishes slowly, everything else relights. */
export function transitionMsFor(status: LinkStatus): number {
  return status === "Dead" ? EXTINGUISH_MS : RELIGHT_MS;
}

/** Reads the OS-level reduced-motion preference; false when unavailable. */
export function prefersReducedMotion(): boolean {
  return (
    typeof window !== "undefined" &&
    typeof window.matchMedia === "function" &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches
  );
}

export interface CandleAnimation {
  meshRef: React.RefObject<Mesh>;
  materialRef: React.RefObject<MeshStandardMaterial>;
  haloMeshRef: React.RefObject<Mesh>;
  haloMaterialRef: React.RefObject<MeshBasicMaterial>;
  smokeMeshRef: React.RefObject<Mesh>;
  smokeMaterialRef: React.RefObject<MeshBasicMaterial>;
  color: string;
}

/**
 * Animates a flame mesh/material, its glow halo and the smoke wisp imperatively
 * each frame. Attach the refs; do not pass emissiveIntensity/opacity as props.
 * `reducedMotionOverride` (scene-level gate) forces the static state when true
 * (no transitions, pulse or smoke drift).
 */
export function useCandleAnimation(
  status: LinkStatus,
  reducedMotionOverride?: boolean,
): CandleAnimation {
  const meshRef = useRef<Mesh>(null);
  const materialRef = useRef<MeshStandardMaterial>(null);
  const haloMeshRef = useRef<Mesh>(null);
  const haloMaterialRef = useRef<MeshBasicMaterial>(null);
  const smokeMeshRef = useRef<Mesh>(null);
  const smokeMaterialRef = useRef<MeshBasicMaterial>(null);
  const target = flameTarget(status);
  const current = useRef({
    emissiveIntensity: target.emissiveIntensity,
    opacity: target.opacity,
    halo: target.haloOpacity,
    smoke: target.smokeOpacity,
  });
  const reducedRef = useRef(false);

  useEffect(() => {
    reducedRef.current = reducedMotionOverride ?? prefersReducedMotion();
    if (reducedMotionOverride !== undefined || typeof window.matchMedia !== "function") return;
    const mql = window.matchMedia("(prefers-reduced-motion: reduce)");
    const onChange = () => {
      reducedRef.current = mql.matches;
    };
    mql.addEventListener?.("change", onChange);
    return () => mql.removeEventListener?.("change", onChange);
  }, [reducedMotionOverride]);

  const applyGlow = (halo: number, smoke: number, driftY: number) => {
    if (haloMaterialRef.current) haloMaterialRef.current.opacity = halo;
    if (haloMeshRef.current) haloMeshRef.current.visible = halo > EPSILON;
    if (smokeMaterialRef.current) smokeMaterialRef.current.opacity = smoke;
    if (smokeMeshRef.current) {
      smokeMeshRef.current.visible = smoke > EPSILON;
      smokeMeshRef.current.position.y = SMOKE_BASE_Y + driftY;
    }
  };

  const applyStatic = () => {
    const t = flameTarget(status);
    current.current = {
      emissiveIntensity: t.emissiveIntensity,
      opacity: t.opacity,
      halo: t.haloOpacity,
      smoke: t.smokeOpacity,
    };
    if (materialRef.current) {
      materialRef.current.emissiveIntensity = t.emissiveIntensity;
      materialRef.current.opacity = t.opacity;
    }
    if (meshRef.current) meshRef.current.visible = t.visible;
    applyGlow(t.haloOpacity, t.smokeOpacity, 0);
  };

  // Initial state, and immediate jump whenever reduced motion is active.
  useLayoutEffect(() => {
    if (reducedMotionOverride ?? prefersReducedMotion()) applyStatic();
    else if (materialRef.current && meshRef.current) {
      materialRef.current.emissiveIntensity = current.current.emissiveIntensity;
      materialRef.current.opacity = current.current.opacity;
      meshRef.current.visible = target.visible || current.current.opacity > EPSILON;
      applyGlow(current.current.halo, current.current.smoke, 0);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [status, reducedMotionOverride]);

  useFrame((state, deltaSeconds) => {
    if (reducedRef.current) return;
    const mat = materialRef.current;
    const mesh = meshRef.current;
    if (!mat || !mesh) return;
    const t = flameTarget(status);
    const ms = transitionMsFor(status);
    const dMs = deltaSeconds * 1000;
    const c = current.current;
    c.emissiveIntensity = stepToward(c.emissiveIntensity, t.emissiveIntensity, dMs, ms);
    c.opacity = stepToward(c.opacity, t.opacity, dMs, ms);
    const pulse = t.pulsing
      ? PULSE_AMPLITUDE * Math.sin((state.clock.elapsedTime * 2 * Math.PI) / PULSE_PERIOD_S)
      : 0;
    mat.emissiveIntensity = Math.max(0, c.emissiveIntensity + pulse);
    mat.opacity = c.opacity;
    mesh.visible = t.visible || c.opacity > EPSILON;

    // Halo tracks the flame; smoke only appears once the flame has settled out.
    c.halo = stepToward(c.halo, t.haloOpacity, dMs, ms);
    c.smoke = stepToward(c.smoke, c.opacity <= EPSILON ? t.smokeOpacity : 0, dMs, ms);
    const haloPulse = t.pulsing ? pulse * 0.5 : 0;
    const drift =
      ((state.clock.elapsedTime % SMOKE_DRIFT_PERIOD_S) / SMOKE_DRIFT_PERIOD_S) * SMOKE_DRIFT_HEIGHT;
    applyGlow(Math.max(0, c.halo + haloPulse), c.smoke, drift);
  });

  return {
    meshRef,
    materialRef,
    haloMeshRef,
    haloMaterialRef,
    smokeMeshRef,
    smokeMaterialRef,
    color: target.color,
  };
}
